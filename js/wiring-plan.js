// Wiring pada pelan: ubah titik dan litar, dan sambungkan enjin wiring kepada lapisan titik (lihat point-layer.js).
import { createPointLayer } from './point-layer.js';
import {
  KINDS,
  COLORS,
  routes,
  planSymbol,
  pointPos,
  pointRoom,
  pointFace,
  snapPoint,
  newPoint,
  defaultElec,
  cleanElec,
  label,
} from './wiring.js';
import { clashMarks } from './clash.js';
import { t, addEN } from './i18n.js';
export { freeGaps as ceilingGaps } from './wall-net.js';

/* ---------- ubah data ---------- */
const COMMON = {
  // litar yang dikongsi banyak titik
  lampu: 'Lampu & kipas',
  kipas: 'Lampu & kipas',
  lampud: 'Lampu & kipas',
  suis: 'Lampu & kipas',
  soket: 'Soket',
  soketk: 'Soket dapur',
  hood: 'Soket dapur',
  tv: 'TV / data',
};
const OWN = { aircond: 'Aircond', pemanas: 'Pemanas air', suiswh: 'Pemanas air', dapur: 'Dapur elektrik' }; // satu litar satu alat
const PARTNER = { pemanas: 'suiswh', suiswh: 'pemanas' };
const isCeiling = kind => KINDS[kind].on === 'siling';

export function addCircuit(p, name) {
  const all = p.elec.circuits,
    taken = s => all.some(c => c.name === s),
    base = name.slice(0, 54);
  let free = base;
  for (let i = 2; taken(free); i++) free = `${base} – ${i}`;
  const color = COLORS.find(c => !all.some(k => k.color === c)) || COLORS[all.length % COLORS.length];
  const c = { id: newPoint('db').id, name: free, color };
  all.push(c);
  return c.id;
}
// Litar yang munasabah untuk titik baru; dicipta jika belum ada.
export function circuitFor(p, kind, room = null) {
  const { circuits, points } = p.elec,
    uses = (c, k) => points.some(q => q.circuit === c.id && (!k || q.kind === k));
  if (kind === 'db') return '';
  if (COMMON[kind]) {
    const last = points.findLast(q => q.kind === kind && q.circuit),
      named = circuits.find(c => c.name === COMMON[kind]);
    return last?.circuit || named?.id || addCircuit(p, COMMON[kind]);
  }
  const pair = PARTNER[kind] && circuits.find(c => uses(c, PARTNER[kind]) && !uses(c, kind));
  if (pair) return pair.id;
  const name = room?.name ? `${OWN[kind]} – ${room.name}` : OWN[kind];
  return circuits.find(c => c.name === name.slice(0, 54) && !uses(c))?.id || addCircuit(p, name);
}
export function addPoint(p, kind, at) {
  p.elec ||= defaultElec();
  const q = newPoint(kind, at);
  q.circuit = circuitFor(p, kind, pointRoom(p, q));
  p.elec.points.push(q);
  cleanElec(p);
  return q.id;
}
export function movePoint(p, id, at) {
  const q = p.elec?.points.find(k => k.id === id);
  if (!q) return;
  Object.assign(q, isCeiling(q.kind) ? at : { ...at, h: q.h });
  cleanElec(p);
}
export function removePoint(p, id) {
  if (p.elec) {
    p.elec.points = p.elec.points.filter(q => q.id !== id);
    cleanElec(p);
  }
}

const WIRING = {
  key: 'elec',
  kinds: KINDS,
  once: ['db'],
  wide: ['kipas'],
  pos: pointPos,
  face: pointFace,
  snap: snapPoint,
  add: addPoint,
  move: movePoint,
  remove: removePoint,
  noWall: () => t('Lukis dinding dahulu.'),
  symbol: planSymbol,
  label,
  shown: (q, hidden) => !hidden.has(q.circuit),
  colour: (p, q) => p.elec.circuits.find(c => c.id === q.circuit)?.color,
  reveal: (q, hidden) => hidden.delete(q.circuit),
  marks: clashMarks,
  runs: (p, gap, hidden) =>
    routes(p, { gap })
      .filter(r => !hidden.has(r.circuit.id))
      .map(r => ({ color: r.circuit.color, segs: r.segs })),
};
export const createWiringLayer = opts => createPointLayer(WIRING, opts);

addEN({ 'Lukis dinding dahulu.': 'Draw the walls first.' });
