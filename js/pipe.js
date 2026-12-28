// Paip & aircond: titik, sistem, laluan dan semakan. Tulen: tiada DOM atau three.js. Cadangan automatik ada dalam pipe-auto.js.
// Laluan guna enjin yang sama dengan wiring (wall-net.js): lurus ikut dinding pada satu aras, kemudian menegak ke titik.
// Bukan di sini: saiz paip, tekanan, kelulusan, kapasiti aircond (HP), pematuhan. Itu keputusan tukang paip dan kontraktor aircond berlesen.
//
// p.pipe = { drop, fall, acfall, points }   drop = aras larian air dan gas di bawah siling; fall, acfall = jatuh 1:N buangan dan air aircond
//   titik = { id, kind, note, wall, side, pos, h } pada dinding, atau { id, kind, note, x, y } di lantai atau atas siling
//           hot: paip air panas juga · out: id unit luar untuk unit dalam ('' = yang terdekat)
import { uid, dist, inside } from './geometry.js';
import { rooms } from './rooms.js';
import { corners } from './items.js';
import { defOf, nameOf } from './catalog.js';
import { ceilingAt } from './surfaces.js';
import { t, addEN } from './i18n.js';
import { ELAUN, HARD, clashes, drillRisks, elecFaces, elecOnFace, faceInfo, kindName } from './wiring.js';
import * as net from './wall-net.js';

const { clampN, isFree } = net;

/* ---------- sistem dan jenis titik ---------- */
export const SYSTEMS = {
  sejuk: { name: 'Air sejuk', code: 'AS', color: '#1565c0' },
  panas: { name: 'Air panas', code: 'AP', color: '#c62828' },
  buang: { name: 'Air buangan', code: 'AB', color: '#6d4c41' },
  gas: { name: 'Paip gas aircond', code: 'GA', color: '#2e7d32' },
  longkang: { name: 'Paip air aircond', code: 'LA', color: '#d96b00' },
};
export const WATER = ['sejuk', 'panas', 'buang'],
  COOLING = ['gas', 'longkang'];
// h: tinggi biasa dari lantai ke tengah titik (boleh diubah, bukan peraturan) · w, hh: saiz pada dinding · on: dinding, lantai atau siling
const K = (name, code, sys, h, w, hh, x = {}) => ({ name, code, sys, h, w, hh, on: 'dinding', ...x });
const TAP = { tap: 1, canHot: 1 };
export const PIPES = {
  meter: K('Meter / bekalan masuk', 'M', 'sejuk', 600, 300, 200),
  tangki: K('Tangki air', 'TK', 'sejuk', 0, 900, 900, { on: 'siling' }),
  injap: K('Injap tutup', 'IT', 'sejuk', 1700, 120, 120),
  pemanas: K('Pemanas air', 'PN', 'sejuk', 1700, 260, 400, { tap: 1 }),
  ksinki: K('Paip sinki dapur', 'KS', 'sejuk', 500, 80, 80, TAP),
  kbasin: K('Paip sinki basuh muka', 'KB', 'sejuk', 550, 80, 80, TAP),
  kshower: K('Paip shower', 'KH', 'sejuk', 1100, 160, 160, TAP),
  kwc: K('Paip tandas', 'KW', 'sejuk', 200, 80, 80, { tap: 1 }),
  kmesin: K('Paip mesin basuh', 'KM', 'sejuk', 1100, 80, 80, { tap: 1 }),
  bsinki: K('Buangan sinki dapur', 'BS', 'buang', 450, 100, 100),
  bbasin: K('Buangan sinki basuh muka', 'BB', 'buang', 450, 100, 100),
  bmesin: K('Buangan mesin basuh', 'BM', 'buang', 600, 100, 100),
  bshower: K('Buangan shower', 'BH', 'buang', 0, 150, 150, { on: 'lantai' }),
  bwc: K('Buangan tandas', 'BW', 'buang', 0, 200, 200, { on: 'lantai' }),
  perangkap: K('Perangkap lantai', 'PL', 'buang', 0, 150, 150, { on: 'lantai' }),
  tegak: K('Paip buangan tegak', 'PB', 'buang', 150, 150, 300),
  dalam: K('Unit dalam aircond', 'AD', 'gas', 2350, 850, 290),
  luar: K('Unit luar aircond', 'AL', 'gas', 600, 800, 550),
  hujung: K('Hujung paip air aircond', 'HA', 'longkang', 150, 80, 80),
};
export const pipeName = k => t(PIPES[k].name);
export const sysName = id => t(SYSTEMS[id].name);
export const label = q => PIPES[q.kind].code + (q.hot ? '+' : '');
export const size = q => ({ w: PIPES[q.kind].w, h: PIPES[q.kind].hh });
// Sistem yang menyentuh titik ini: sinki dengan air panas ada dua, unit dalam ada gas dan air.
export function systemsOf(q) {
  if (q.kind === 'pemanas') return ['sejuk', 'panas'];
  if (q.kind === 'dalam') return ['gas', 'longkang'];
  return [PIPES[q.kind].sys, ...(q.hot ? ['panas'] : [])];
}

/* ---------- simbol ---------- */
// Simbol pelan: (0,0) pada muka dinding, +y ke dalam bilik (titik lantai dan siling: 0,0 di tengah). u = saiz simbol.
export function planPipe({ kind, hot }, u = 200) {
  const r = u / 2,
    box = (w, d) => ['r', -w / 2, 0, w, d],
    cross = (x, y0, y1) => [
      ['l', -x, y0, x, y1],
      ['l', -x, y1, x, y0],
    ];
  if (PIPES[kind].tap && kind !== 'pemanas')
    return [['c', 0, r, r * 0.6], ['l', 0, 0, 0, r * 0.4], ...(hot ? [['l', -r * 0.6, r, r * 0.6, r]] : [])];
  if (['bsinki', 'bbasin', 'bmesin'].includes(kind)) return [box(u * 0.8, u * 0.8), ['c', 0, u * 0.4, u * 0.18]];
  return {
    meter: () => [box(u * 1.2, u * 0.7), ['c', 0, u * 0.35, u * 0.22]],
    tangki: () => [['r', -r, -r, u, u], ...cross(r, -r, r)],
    injap: () => [...cross(r, u * 0.15, u * 0.75), ['l', -r, u * 0.15, -r, u * 0.75], ['l', r, u * 0.15, r, u * 0.75]],
    pemanas: () => [box(u * 0.9, u * 0.6), ['l', -u * 0.45, u * 0.3, u * 0.45, u * 0.3]],
    bshower: () => [['c', 0, 0, r * 0.8], ...cross(r * 0.55, -r * 0.55, r * 0.55)],
    bwc: () => [
      ['c', 0, 0, r * 0.9],
      ['c', 0, 0, r * 0.5],
    ],
    perangkap: () => [
      ['r', -r * 0.8, -r * 0.8, u * 0.8, u * 0.8],
      ['c', 0, 0, r * 0.5],
    ],
    tegak: () => [
      ['c', 0, r, r],
      ['c', 0, r, r * 0.6],
    ],
    dalam: () => [box(u * 1.8, u * 0.55), ['l', -u * 0.9, u * 0.38, u * 0.9, u * 0.38]],
    luar: () => [box(u * 1.4, u * 0.8), ['c', 0, u * 0.4, u * 0.3], ...cross(u * 0.2, u * 0.2, u * 0.6)],
    hujung: () => [
      ['l', 0, 0, 0, u],
      ['l', 0, u, -r * 0.4, u * 0.7],
      ['l', 0, u, r * 0.4, u * 0.7],
    ],
  }[kind]();
}
// Simbol pandangan dinding: saiz sebenar mm, (0,0) di tengah titik, +y ke atas.
export function elevPipe(q) {
  const { w, h } = size(q),
    [x, y] = [w / 2, h / 2],
    round = ['meter', 'luar', 'tegak'].includes(q.kind) || PIPES[q.kind].sys === 'buang',
    crossed = ['injap', 'luar'].includes(q.kind);
  return [
    ['r', -x, -y, w, h],
    ...(PIPES[q.kind].tap || round ? [['c', 0, 0, Math.min(x, y) * 0.65]] : []),
    ...(crossed
      ? [
          ['l', -x, -y, x, y],
          ['l', -x, y, x, -y],
        ]
      : []),
    ...(q.kind === 'dalam' ? [['l', -x, -y * 0.5, x, -y * 0.5]] : []),
    ...(q.kind === 'hujung' ? [['l', 0, y, 0, -y]] : []),
    ...(q.hot ? [['l', -x, 0, x, 0]] : []),
  ];
}

const LIMITS = { drop: [50, 1000], fall: [10, 200], acfall: [10, 200] };
export const TYPICAL = { drop: 250, fall: 40, acfall: 100 };
const FLOOR = -100, // aras paip buangan di bawah lantai, untuk paparan
  NEAR = 150, // paip atau unit dianggap terlalu dekat dengan titik elektrik
  CLEAR = 150, // ruang atas unit dalam
  LONG = { buang: 6000, longkang: 10000 }, // laluan saliran yang patut disemak semula
  DIRECT = 2000; // pemanas sedekat ini terus ke paip pada dinding yang sama
export { CLEAR, NEAR, LONG };

/* ---------- data ---------- */
export const defaultPipe = () => ({ ...TYPICAL, points: [] });
export function newPipePoint(kind, at = {}, x = {}) {
  const k = PIPES[kind],
    r = Math.round;
  const where =
    k.on === 'dinding'
      ? { wall: at.wall, side: at.side === -1 ? -1 : 1, pos: r(at.pos || 0), h: r(at.h ?? k.h) }
      : { x: r(at.x || 0), y: r(at.y || 0) };
  return {
    id: uid(),
    kind,
    ...where,
    note: x.note || '',
    ...(k.canHot && x.hot && { hot: true }),
    ...(kind === 'dalam' && { out: x.out || '' }),
  };
}
// Bersihkan data dari luar. Pulangkan undefined kalau projek tiada data paip. p mesti sudah ada dinding yang bersih.
export function parsePipe(raw, p) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const num = (v, d, lo, hi) =>
    ['number', 'string'].includes(typeof v) && v !== '' && Number.isFinite(+v) ? Math.round(clampN(+v, lo, hi)) : d;
  const seen = new Set(),
    walls = new Set(p.walls.map(w => w.id));
  const id = v => {
    const ok = typeof v === 'string' && /^[\w-]{1,40}$/.test(v) && !seen.has(v) ? v : uid();
    seen.add(ok);
    return ok;
  };
  const read = q => {
    const known = q && typeof q === 'object' && typeof q.kind === 'string' && Object.hasOwn(PIPES, q.kind),
      k = known && PIPES[q.kind];
    if (!k || (k.on === 'dinding' && !walls.has(q.wall))) return [];
    const at =
      k.on === 'dinding'
        ? { wall: q.wall, side: q.side, pos: num(q.pos, 0, 0, 1e6), h: num(q.h, k.h, 0, 6000) }
        : { x: num(q.x, 0, -1e6, 1e6), y: num(q.y, 0, -1e6, 1e6) };
    const x = {
      note: typeof q.note === 'string' ? q.note.slice(0, 300) : '',
      hot: q.hot === true,
      out: typeof q.out === 'string' ? q.out : '',
    };
    return [{ ...newPipePoint(q.kind, at, x), id: id(q.id) }];
  };
  const own = Object.fromEntries(Object.entries(TYPICAL).map(([k, d]) => [k, num(raw[k], d, ...LIMITS[k])])),
    points = Array.isArray(raw.points) ? raw.points.slice(0, 600).flatMap(read) : [];
  return cleanPipe({ ...p, pipe: { ...own, points } });
}
// Panggil selepas model memecahkan dinding pada jarak s.
export const onPipeSplit = (p, oldId, newId, s) => net.splitPoints(p.pipe?.points || [], oldId, newId, s);
// Panggil selepas dinding atau tinggi berubah. Titik kekal di dalam dinding; yang hilang dinding dibuang.
export function cleanPipe(p) {
  const d = p.pipe;
  if (!d) return d;
  const G = net.graph(p);
  for (const k of Object.keys(TYPICAL)) d[k] = clampN(d[k], ...LIMITS[k]);
  d.points = d.points.filter(q => isFree(q) || G.of(q));
  const outer = new Set(d.points.filter(q => q.kind === 'luar').map(q => q.id));
  for (const q of d.points) {
    if (q.out && !outer.has(q.out)) q.out = '';
    if (!isFree(q)) net.fitPoint(p, q, size(q).w, size(q).h);
  }
  return d;
}

/* ---------- kedudukan ---------- */
export const pipePos = (p, q) => net.pointPos(p, q, PIPES[q.kind].on === 'siling' ? p.height : 0);
export const pipeFaces = p => net.pointFaces(p, p.pipe?.points || [], 'L');
export const pipeFace = (p, q, F = pipeFaces(p)) => net.faceOf(p, q, F);
// Unit dalam diletak dengan ruang di atasnya, walaupun siling bilik itu diturunkan.
export function usualHeight(p, kind, [x, y]) {
  const k = PIPES[kind];
  return kind === 'dalam' ? Math.min(k.h, ceilingAt(p, [x, y]) - CLEAR - k.hh / 2) : Math.min(k.h, p.height - k.hh / 2);
}
export function snapPipe(p, kind, x, y, ignore = '') {
  const k = PIPES[kind];
  if (k.on !== 'dinding') return net.snapFree(p, x, y, []);
  const at = net.snapWall(p, x, y, k),
    pos = at && net.pointPos(p, at);
  const old = p.pipe?.points.find(q => q.id === ignore);
  return at && { ...at, h: Math.round(old ? old.h : usualHeight(p, kind, [pos.x + pos.n[0] * 150, pos.y + pos.n[1] * 150])) };
}

/* ---------- rangkaian setiap sistem ---------- */
const byRoom = (p, list) => {
  const out = new Map();
  for (const q of list) {
    const r = net.pointRoom(p, q);
    if (r) out.set(r, [...(out.get(r) || []), q]);
  }
  return out;
};
const ids = list => list.map(q => q.id);
// Unit luar bagi setiap unit dalam: yang dipilih, atau yang terdekat dan belum dipakai.
export function outdoorOf(p) {
  const P = p.pipe.points,
    units = P.filter(q => q.kind === 'luar'),
    out = new Map(),
    inner = P.filter(q => q.kind === 'dalam');
  for (const q of inner) if (q.out) out.set(q.id, q.out);
  for (const q of inner.filter(q => !q.out)) {
    const a = pipePos(p, q),
      far = u => {
        const b = pipePos(p, u);
        return Math.hypot(a.x - b.x, a.y - b.y) + ([...out.values()].includes(u.id) ? 1e6 : 0);
      };
    const best = units.reduce((b, u) => (!b || far(u) < far(b) ? u : b), null);
    if (best) out.set(q.id, best.id);
  }
  return out;
}
// Larian air sejuk: meter ke tangki, agihan ke setiap injap, dan cabang selepas injap untuk bilik itu.
function coldRuns(p, P) {
  const of = k => P.filter(q => q.kind === k),
    taps = P.filter(q => PIPES[q.kind].tap),
    tanks = of('tangki'),
    meters = of('meter'),
    valves = byRoom(p, of('injap')),
    served = byRoom(p, taps),
    behind = new Set();
  const branches = [...valves]
    .filter(([r]) => served.has(r))
    .map(([r, V]) => {
      served.get(r).forEach(q => behind.add(q));
      return { id: 'sejuk:' + V[0].id, system: 'sejuk', part: 'cabang', room: r, roots: ids(V), ends: ids(served.get(r)) };
    });
  const main = { id: 'sejuk:utama', system: 'sejuk', part: 'utama', roots: ids(meters), ends: meters.length ? ids(tanks) : [] },
    spread = { id: 'sejuk', system: 'sejuk', part: 'agihan', roots: ids(tanks.length ? tanks : meters) };
  spread.ends = ids([...of('injap'), ...taps.filter(q => !behind.has(q))]);
  return [main, spread, ...branches];
}
// Buangan: sinki basuh muka, shower dan mesin basuh ke perangkap lantai bilik itu jika ada; tandas dan sinki dapur terus ke paip tegak.
const TO_TRAP = ['bbasin', 'bshower', 'bmesin'];
function wasteRuns(p, P) {
  const outlets = P.filter(q => PIPES[q.kind].sys === 'buang' && !['perangkap', 'tegak'].includes(q.kind)),
    traps = P.filter(q => q.kind === 'perangkap'),
    trapped = byRoom(p, traps),
    near = byRoom(
      p,
      outlets.filter(q => TO_TRAP.includes(q.kind)),
    ),
    caught = new Set();
  const small = [...trapped]
    .filter(([r]) => near.has(r))
    .map(([r, T]) => {
      near.get(r).forEach(q => caught.add(q));
      return { id: 'buang:' + T[0].id, system: 'buang', part: 'perangkap', room: r, roots: ids(T), ends: ids(near.get(r)) };
    });
  const stacks = ids(P.filter(q => q.kind === 'tegak'));
  return [
    { id: 'buang', system: 'buang', part: 'agihan', roots: stacks, ends: ids([...traps, ...outlets.filter(q => !caught.has(q))]) },
    ...small,
  ];
}
// Paip panas pada dinding yang sama dengan pemanas: turun dari pemanas, kemudian mendatar terus ke paip, tanpa naik ke aras siling.
function directHot(p, P) {
  const G = net.graph(p),
    heaters = P.filter(q => q.kind === 'pemanas'),
    out = [];
  for (const q of P.filter(q => q.hot)) {
    const clear = a => {
      const [s0, s1] = [a.pos, q.pos].sort((m, n) => m - n),
        [z0, z1] = [a.h, q.h].sort((m, n) => m - n);
      return !p.openings.some(o => o.wall === q.wall && s1 > o.pos - o.w / 2 && s0 < o.pos + o.w / 2 && z1 > o.sill && z0 < o.sill + o.h);
    };
    const gap = a => Math.abs(a.pos - q.pos),
      near = heaters.filter(a => a.wall === q.wall && a.side === q.side && gap(a) <= DIRECT && clear(a)).sort((a, b) => gap(a) - gap(b))[0];
    if (near) out.push({ q, from: near, h: G.of(q) });
  }
  return out;
}
function directSegs(D, inset) {
  return D.flatMap(({ q, from, h }) => {
    const P = (pos, z) => [...net.at(h, pos, inset), z],
      base = { wall: h.w.id, side: h.side },
      segs = [{ a: P(from.pos, from.h), b: P(from.pos, q.h), kind: 'turun', ...base }];
    if (from.pos !== q.pos) segs.push({ a: P(from.pos, q.h), b: P(q.pos, q.h), kind: 'mendatar', low: true, ...base });
    return segs;
  });
}
const strip = ({ note, hot, out, ...q }) => q;
// Paip air setiap unit dalam bermula dari bawah unit itu dan mesti sentiasa turun ke hujung terdekat.
// Aras terendahnya bergantung pada panjang laluan, jadi dicuba semula sehingga jatuhnya cukup.
function drainNet(p, P, { id, roots, ends }) {
  const unit = P.find(q => q.id === ends[0]),
    Z = unit.h - size(unit).h / 2,
    points = P.filter(q => q === unit || roots.includes(q.id)).map(strip);
  let fall = 0,
    V;
  for (let i = 0; i < 6; i++) {
    V = net.solveNet(p, { Z, H: Z, fixed: true, low: Z - fall, points, runs: [{ id, roots, ends }] });
    const need = V.out[0].cut.length ? 0 : Math.ceil(net.distanceTo(V, V.out[0], unit.id) / p.pipe.acfall);
    if (need <= fall) break;
    fall = need;
  }
  return V;
}

let memo = {};
function solveAll(p) {
  const key = JSON.stringify([p.walls, p.openings, p.height, p.rooms, p.pipe]);
  if (memo.key === key && memo.walls === p.walls) return memo.val;
  const P = p.pipe.points,
    link = outdoorOf(p),
    direct = directHot(p, P),
    done = new Set(direct.map(d => d.q.id));
  const outlets = ids(P.filter(q => q.kind === 'hujung')),
    perUnit = (system, rootsOf) =>
      P.filter(q => q.kind === 'dalam').map(q => ({
        id: system + ':' + q.id,
        system,
        part: 'unit',
        room: net.pointRoom(p, q),
        roots: rootsOf(q),
        ends: [q.id],
      }));
  const gas = perUnit('gas', q => (link.has(q.id) ? [link.get(q.id)] : [])),
    drains = perUnit('longkang', () => outlets);
  const hot = {
      id: 'panas',
      system: 'panas',
      part: 'agihan',
      roots: ids(P.filter(q => q.kind === 'pemanas')),
      ends: ids(P.filter(q => q.hot && !done.has(q.id))),
    },
    above = [...coldRuns(p, P), hot, ...gas],
    below = wasteRuns(p, P);
  const plan = ({ id, roots, ends }) => ({ id, roots, ends }),
    part = (Z, H, runs) => {
      const used = new Set(runs.flatMap(r => [...r.roots, ...r.ends]));
      return net.solveNet(p, { Z, H, points: P.filter(q => used.has(q.id)).map(strip), runs: runs.map(plan) });
    };
  const nets = [part(p.height - p.pipe.drop, p.height, above), part(FLOOR, FLOOR, below), ...drains.map(r => drainNet(p, P, r))],
    info = new Map([...above, ...below, ...drains].map(r => [r.id, r]));
  const runs = nets.flatMap(V => V.out.map(r => ({ V, r, G: r.G, info: info.get(r.id) })));
  if (direct.length)
    runs.push({
      G: new Set(direct.map(d => ({ k: 'dinding', h: d.h }))),
      info: { id: 'panas:terus', system: 'panas', part: 'terus' },
      direct,
    });
  memo = { key, walls: p.walls, val: runs };
  return runs;
}
// Laluan setiap larian: { id, system, part, room, lane, Z, points, to, cut, segs, length, arrows, falls }.
//   gap dan rise menganjak larian selari untuk paparan (seperti wiring); systems = tapis sistem; length sentiasa ukuran sebenar
//   falls = [{ id, run, drop }] jarak ke hujung saliran dan jatuh pada kecerunan yang dipilih; arrows = arah jatuh
export function pipeRoutes(p, { gap = 0, rise = 0, systems = Object.keys(SYSTEMS) } = {}) {
  if (!p.pipe) return [];
  const runs = solveAll(p).filter(q => systems.includes(q.info.system)),
    lanes = net.lanesOf(runs);
  return runs.map(({ V, r, info, direct }, i) => {
    const lane = lanes[i],
      inset = gap * (lane + 1),
      base = { ...info, lane };
    if (direct)
      return {
        ...base,
        Z: p.height - p.pipe.drop,
        points: direct.map(d => d.q.id),
        to: [],
        cut: [],
        segs: directSegs(direct, gap && inset),
        length: Math.round(net.lengthOf(directSegs(direct, 0))),
        arrows: [],
        falls: [],
      };
    const real = net.emit(p, V, r),
      slope = { buang: p.pipe.fall, longkang: p.pipe.acfall }[info.system],
      drains = slope ? r.T.filter(q => !r.cut.includes(q.id)) : [];
    return {
      ...base,
      to: r.used, // punca atau hujung saliran yang benar-benar digunakan
      Z: V.Z,
      points: r.T.map(q => q.id),
      cut: r.cut,
      segs: gap || rise ? net.emit(p, V, r, inset, info.system === 'buang' ? 0 : rise * lane) : real,
      length: Math.round(net.lengthOf(real)),
      arrows: slope ? net.flowOf(p, r, inset) : [],
      falls: drains.map(q => {
        const run = Math.round(net.distanceTo(V, r, q.id));
        return { id: q.id, run, drop: Math.ceil(run / slope) };
      }),
    };
  });
}
// Titik dan paip pada satu muka: s dari kiri, h dari lantai. Paip buangan bawah lantai tidak nampak; hanya bahagian menegaknya ditunjuk.
export function pipeOnFace(p, f, { rise = 0, systems } = {}) {
  if (!p.pipe) return { points: [], lines: [] };
  const G = net.graph(p),
    here = q => !isFree(q.pt) && net.onFace(f, G.of(q.pt)),
    wanted = q => !systems || systemsOf(q.pt).some(s => systems.includes(s));
  const points = p.pipe.points
    .map((pt, i) => ({ pt, no: i + 1 }))
    .filter(q => here(q) && wanted(q))
    .map(q => ({ ...q, s: net.faceOf(p, q.pt, [f]).s, h: q.pt.h, w: size(q.pt).w, hh: size(q.pt).h, label: label(q.pt) }))
    .sort((a, b) => a.s - b.s);
  const lines = net
    .runsOnFace(p, f, pipeRoutes(p, { systems }), { rise })
    .filter(q => q.run.system !== 'buang' || q.kind === 'turun')
    .map(q => ({ ...q, h0: Math.max(0, q.h0), h1: Math.max(0, q.h1), system: q.run.system }));
  return { points, lines };
}

/* ---------- peraturan kedudukan (dikongsi oleh semakan dan cadangan) ---------- */
// Barang yang memang dilayan oleh titik itu, jadi titik di belakangnya boleh dicapai.
const SERVE = {
  ksinki: ['sink', 'basecab'],
  bsinki: ['sink', 'basecab'],
  kbasin: ['basin'],
  bbasin: ['basin'],
};
export const isMachine = it => ['washer', 'dishwasher'].includes(it.type) || /mesin basuh|washing/i.test(it.name); // projek lama: daripada nama
const PAIRED = ['aircond', 'pemanas']; // titik elektrik untuk alat itu sendiri memang dekat
const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
// Barang yang menutup titik selebar w × hh di { s, h }.
export function hiddenBy(X, kind, { s, h, w, hh }) {
  const own = SERVE[kind] || [],
    serves = it => own.includes(it.type) || (['kmesin', 'bmesin'].includes(kind) && isMachine(it));
  const covers = ({ it, s0, s1 }) =>
    overlap(s - w / 2, s + w / 2, s0, s1) > w / 4 && overlap(h - hh / 2, h + hh / 2, it.z, it.z + it.h) > 5;
  const blocks = ({ it }) => (HARD(it) || ['hood', 'tv', 'mirror', 'art'].includes(it.type)) && !serves(it);
  return X.I.find(q => covers(q) && blocks(q))?.it || null;
}
export const underLeaf = (X, { s, h, w, hh }) =>
  X.doors.some(d => d.into && overlap(s - w / 2, s + w / 2, ...d.leaf) > 0 && h - hh / 2 < d.o.h);
const boxOf = q => [q.s - q.w / 2, q.s + q.w / 2, q.h - q.hh / 2, q.h + q.hh / 2];
const lineBox = q => [Math.min(q.s0, q.s1), Math.max(q.s0, q.s1), Math.min(q.h0, q.h1), Math.max(q.h0, q.h1)];
const gapBetween = (A, B) => Math.hypot(Math.max(0, A[0] - B[1], B[0] - A[1]), Math.max(0, A[2] - B[3], B[2] - A[3]));
// Titik elektrik pada muka f yang mesti dijauhi oleh paip dan unit.
export function electricOn(p, f) {
  return elecOnFace(p, f).points.filter(q => !PAIRED.includes(q.pt.kind));
}
export const tooNear = (q, e) => gapBetween(boxOf(q), boxOf(e)) < NEAR;
export const above = (q, e) => overlap(q.s - q.w / 2, q.s + q.w / 2, e.s - e.w / 2, e.s + e.w / 2) > 0 && q.h > e.h;
// Barang yang menghalang aliran udara unit dalam: pada muka yang sama dan bertindih dengan unit atau ruang 200 mm di bawahnya.
export const blocksAir = ({ it, s0, s1 }, q) =>
  it.type !== 'ac' &&
  overlap(q.s - q.w / 2, q.s + q.w / 2, s0, s1) > 5 && overlap(q.h - q.hh / 2 - 200, q.h + q.hh / 2, it.z, it.z + it.h) > 5;
const isBalcony = r => /balkoni|balcony|yard|laman|teres|terrace/i.test(r?.name || '');

/* ---------- semakan ---------- */
const PARTNER = {
  ksinki: ['bsinki'],
  kbasin: ['bbasin'],
  kwc: ['bwc'],
  kshower: ['bshower', 'perangkap'],
  kmesin: ['bmesin', 'perangkap'],
};
// Setiap amaran: { ids (titik), items (barang), level: 'ralat' | 'amaran' | 'nota', code, msg }. msg dalam bahasa semasa.
export function pipeChecks(p) {
  const P = p.pipe?.points || [];
  if (!P.length) return [];
  const out = [],
    no = new Map(P.map((q, i) => [q.id, i + 1]));
  const add = (level, code, points, msg, items = []) => out.push({ level, code, ids: ids(points), items: ids(items), msg }),
    nm = q => t('{0} (no. {1})', pipeName(q.kind), no.get(q.id));
  const C = { p, P, add, nm, of: k => P.filter(q => q.kind === k), find: id => P.find(q => q.id === id) };
  checkSystems(C);
  checkFalls(C);
  checkRooms(C);
  for (const f of new Set([...pipeFaces(p), ...elecFaces(p).filter(f => f.extra)])) checkFace(C, f);
  checkFree(C);
  return out;
}
function checkSystems({ p, P, add, of, find, nm }) {
  const taps = P.filter(q => PIPES[q.kind].tap),
    waste = P.filter(q => PIPES[q.kind].sys === 'buang' && q.kind !== 'tegak'),
    inner = of('dalam'),
    hot = P.filter(q => q.hot),
    missing = new Set();
  const need = (system, list, have, code, msg) => {
    if (!list.length || have.length) return;
    missing.add(system);
    add('ralat', code, list, msg);
  };
  need(
    'sejuk',
    taps,
    [...of('meter'), ...of('tangki')],
    'tiadameter',
    t('Belum ada meter atau bekalan masuk. Letak dahulu supaya laluan air boleh dijana.'),
  );
  need('panas', hot, of('pemanas'), 'tiadapemanas', t('{0} titik perlukan air panas tetapi belum ada pemanas air.', hot.length));
  need('buang', waste, of('tegak'), 'tiadategak', t('Belum ada paip buangan tegak, jadi laluan buangan tidak dapat dijana.'));
  need('gas', inner, of('luar'), 'tiadaluar', t('Unit dalam aircond belum ada unit luar.'));
  need('longkang', inner, of('hujung'), 'tiadahujung', t('Belum ada hujung paip air aircond. Air dari unit dalam perlukan tempat keluar.'));
  if (!rooms(p).length)
    add('nota', 'tiadabilik', [], t('Tiada bilik tertutup. Laluan mengikut dinding yang ada sahaja; semak semula selepas pelan siap.'));
  for (const r of pipeRoutes(p)) {
    if (!r.cut.length || missing.has(r.system)) continue;
    const cut = r.cut.map(find);
    if (r.system === 'longkang')
      add(
        'ralat',
        'naik',
        cut,
        t(
          '{0}: paip air tidak boleh sampai ke hujungnya tanpa naik semula. Alihkan hujung paip atau naikkan unit.',
          cut.map(nm).join(', '),
        ),
      );
    else
      add(
        'ralat',
        'putus',
        cut,
        t('{0} titik {1} tidak bersambung: dindingnya terpisah atau titik berada di luar bilik.', cut.length, sysName(r.system)),
      );
  }
  const link = [...outdoorOf(p)];
  for (const id of new Set(link.map(e => e[1]))) {
    const list = link.filter(e => e[1] === id);
    if (list.length > 1)
      add(
        'nota',
        'kongsi',
        [find(id), ...list.map(e => find(e[0]))],
        t('{0} melayan {1} unit dalam. Sahkan dengan kontraktor bahawa model itu jenis multi-split.', nm(find(id)), list.length),
      );
  }
}
function checkFalls({ p, add, find, nm }) {
  for (const r of pipeRoutes(p)) {
    const slope = r.system === 'buang' ? p.pipe.fall : p.pipe.acfall;
    for (const { id, run, drop } of r.falls)
      if (run > LONG[r.system])
        add(
          'amaran',
          'panjang',
          [find(id)],
          t('{0}: laluan saliran {1} mm, perlu jatuh kira-kira {2} mm pada 1:{3}. Cuba dekatkan.', nm(find(id)), run, drop, slope),
        );
    if (r.system !== 'longkang' || !r.falls.length) continue;
    const low = r.Z - Math.max(...r.falls.map(f => f.drop));
    for (const q of r.to.map(find).filter(q => q.h > low))
      add('ralat', 'naik', [q], t('{0} terlalu tinggi: air mesti jatuh ke {1} mm dari lantai atau lebih rendah.', nm(q), Math.floor(low)));
  }
}
function checkRooms({ p, P, add, nm }) {
  const G = net.graph(p),
    served = byRoom(
      p,
      P.filter(q => PIPES[q.kind].tap),
    ),
    all = byRoom(p, P);
  for (const [r, list] of served) {
    if (!all.get(r).some(q => q.kind === 'injap'))
      add('amaran', 'tiadainjap', list, t('{0} belum ada injap tutup air untuk baiki tanpa menutup seluruh rumah.', nameOf(r.name)));
    for (const q of list) {
      const wants = PARTNER[q.kind];
      if (wants && !all.get(r).some(z => wants.includes(z.kind)))
        add('amaran', 'tiadabuangan', [q], t('{0} belum ada titik buangan dalam bilik yang sama.', nm(q)));
    }
  }
  for (const q of P) {
    const r = net.pointRoom(p, q);
    if (q.kind === 'luar' && r && !isBalcony(r))
      add('amaran', 'luardalam', [q], t('{0} berada di dalam {1}. Unit luar perlu udara terbuka.', nm(q), nameOf(r.name)));
    if (!r && G.R.length && !['luar', 'meter', 'hujung', 'tegak', 'tangki', 'injap'].includes(q.kind))
      add('amaran', 'luar', [q], t('{0} berada di luar bilik.', nm(q)));
  }
}
function checkFace(C, f) {
  const { p, add, nm } = C,
    X = faceInfo(p, f),
    E = pipeOnFace(p, f),
    where = t('Dinding {0}', f.label);
  E.points.forEach((q, i) => {
    const n = nm(q.pt);
    for (const z of clashes(X, q, E.points.slice(i + 1))) {
      if (z.code === 'bukaan')
        add(
          'ralat',
          'bukaan',
          [q.pt],
          z.o.kind === 'door'
            ? t('{0} berada pada pintu ({1}). Alihkan.', n, where)
            : t('{0} berada pada tingkap ({1}). Alihkan.', n, where),
        );
      if (z.code === 'bawah' && q.pt.kind !== 'luar' && !systemsOf(q.pt).includes('buang'))
        add(
          'nota',
          'bawah',
          [q.pt],
          t('{0} di bawah tingkap ({1}): paip turun di sebelah tingkap, kemudian mendatar pada tinggi titik.', n, where),
        );
      if (z.code === 'tindih') add('ralat', 'tindih', [q.pt, z.r.pt], t('{0} bertindih dengan {1} ({2}).', n, nm(z.r.pt), where));
    }
    if (q.pt.kind === 'dalam') return checkUnit(C, f, X, q, where);
    const it = hiddenBy(X, q.pt.kind, q);
    if (it)
      add(
        'amaran',
        'sorok',
        [q.pt],
        t('{0} terlindung di belakang {1} ({2}). Sediakan pintu servis atau alihkan.', n, nameOf(it.name), where),
        [it],
      );
    if (['injap', 'meter'].includes(q.pt.kind) && underLeaf(X, q))
      add('nota', 'daun', [q.pt], t('{0} berada di belakang daun pintu bila pintu dibuka ({1}).', n, where));
  });
  checkElectric(C, f, E, where);
  for (const { it, ss, text } of drillRisks(X, E.lines))
    add(
      'nota',
      'gerudi',
      E.points.filter(q => ss.some(s => Math.abs(q.s - s) < 2)).map(q => q.pt),
      t('Ada paip di belakang {0} ({1}). Jangan gerudi pada {2}.', nameOf(it.name), where, text),
      [it],
    );
}
function checkUnit({ p, add, nm }, f, X, q, where) {
  const n = nm(q.pt),
    at = pipePos(p, q.pt),
    room = Math.round(ceilingAt(p, [at.x + at.n[0] * 150, at.y + at.n[1] * 150]) - q.h - q.hh / 2);
  if (room < 0) add('ralat', 'siling', [q.pt], t('{0} masuk ke dalam siling. Rendahkan {1} mm.', n, CLEAR - room));
  else if (room < CLEAR)
    add('amaran', 'ruangatas', [q.pt], t('{0} hanya ada {1} mm ruang di atas. Nilai biasa {2} mm; ikut manual pengeluar.', n, room, CLEAR));
  for (const z of X.I) {
    const { it } = z,
      { b } = defOf(it.type);
    if (b === 'bed' && z.front && above(q, { s: (z.s0 + z.s1) / 2, w: z.s1 - z.s0, h: 0 }))
      add('nota', 'katil', [q.pt], t('{0} betul-betul di atas kepala katil ({1}). Angin dan titisan air boleh mengganggu.', n, where), [
        it,
      ]);
    if (!blocksAir(z, q)) continue;
    if (b === 'curtain')
      add('nota', 'langsir', [q.pt], t('{0} bertindih dengan {1} ({2}). Pastikan langsir tidak menutup unit.', n, nameOf(it.name), where), [
        it,
      ]);
    else
      add(
        'amaran',
        'halang',
        [q.pt],
        t('{0} terhalang oleh {1} ({2}). Udara tak boleh keluar dan servis susah.', n, nameOf(it.name), where),
        [it],
      );
  }
  if (underLeaf(X, q)) add('amaran', 'daun', [q.pt], t('{0} akan terlindung di belakang daun pintu bila pintu dibuka ({1}).', n, where));
  for (const e of electricOn(p, f))
    if (e.pt.kind === 'db' && above(q, e))
      add('amaran', 'atasdb', [q.pt], t('{0} berada di atas papan agihan (DB). Air boleh menitis; alihkan salah satu.', n));
}
function checkElectric({ p, add, nm, find }, f, E, where) {
  for (const e of electricOn(p, f)) {
    const name = t('{0} (wiring no. {1})', kindName(e.pt.kind), e.no),
      points = E.points.filter(q => tooNear(q, e)).map(q => q.pt),
      near = E.lines.filter(q => q.kind !== 'siling' && gapBetween(lineBox(q), boxOf(e)) < NEAR);
    if (points.length)
      add(
        'amaran',
        'elektrik',
        points,
        t('{0} kurang {1} mm dari {2} ({3}). Jauhkan air dari elektrik.', points.map(nm).join(', '), NEAR, name, where),
      );
    const others = new Map(near.filter(q => !q.run.points.some(id => points.includes(find(id)))).map(q => [q.system, q.run]));
    for (const [system, run] of others)
      add(
        'amaran',
        'elektrik',
        run.points.map(find),
        t('{0} lalu kurang {1} mm dari {2} ({3}). Alihkan paip atau titik elektrik.', sysName(system), NEAR, name, where),
      );
  }
}
function checkFree({ p, P, add, nm }) {
  const F = P.filter(isFree);
  F.forEach((q, i) => {
    const xy = [q.x, q.y],
      cover = PIPES[q.kind].on === 'lantai' && p.items.find(it => HARD(it) && it.z < 300 && inside(xy, corners(it)));
    if (cover)
      add('amaran', 'sorok', [q], t('{0} berada di bawah {1}. Sediakan pintu servis atau alihkan.', nm(q), nameOf(cover.name)), [cover]);
    for (const r of F.slice(i + 1))
      if (PIPES[q.kind].on === PIPES[r.kind].on && dist(xy, [r.x, r.y]) < (size(q).w + size(r).w) / 2)
        add('ralat', 'tindih', [q, r], t('{0} terlalu dekat dengan {1}.', nm(q), nm(r)));
  });
}

/* ---------- jadual ---------- */
function runName(r) {
  const s = sysName(r.system),
    room = r.room && nameOf(r.room.name);
  if (r.part === 'utama') return t('{0}: meter ke tangki', s);
  if (r.part === 'perangkap') return t('{0}: ke perangkap lantai, {1}', s, room);
  if (r.part === 'cabang') return t('{0}: selepas injap, {1}', s, room);
  if (r.part === 'terus') return t('{0}: terus dari pemanas', s);
  if (r.system === 'sejuk') return t('{0}: agihan utama', s);
  return room ? `${s}: ${room}` : s;
}
export function placeText(p, q, F = pipeFaces(p)) {
  const a = pipeFace(p, q, F);
  if (a) return t('Dinding {0}: {1} dari kiri', a.f.label, a.s);
  const g = net.freeGaps(p, q).map(z => `${z.f.label}: ${z.gap}`);
  return g.length ? g.join('  ·  ') : t('Di luar bilik');
}
export const heightText = q => ({ dinding: q.h, lantai: t('Lantai'), siling: t('Atas siling') })[PIPES[q.kind].on];
// Baris jadual titik dan laluan dalam bahasa semasa.
export function pipeSchedule(p, systems = Object.keys(SYSTEMS)) {
  const F = pipeFaces(p),
    link = outdoorOf(p),
    no = new Map(p.pipe.points.map((q, i) => [q.id, i + 1]));
  const points = p.pipe.points
    .map((q, i) => ({ q, no: i + 1 }))
    .filter(({ q }) => systemsOf(q).some(s => systems.includes(s)))
    .map(({ q, no: n }) => {
      const r = net.pointRoom(p, q),
        pair = link.has(q.id) && t('ke unit luar no. {0}', no.get(link.get(q.id)));
      return {
        no: n,
        label: label(q),
        name: pipeName(q.kind),
        room: r ? nameOf(r.name) : t('Luar bilik'),
        place: placeText(p, q, F),
        h: heightText(q),
        systems: systemsOf(q).map(sysName).join(' · '),
        note: [pair, t(q.note)].filter(Boolean).join(' · '),
      };
    });
  const runs = pipeRoutes(p, { systems }).map(r => ({
    system: r.system,
    name: runName(r),
    from: r.points.map(id => no.get(id)).join(', '),
    cut: r.cut.length,
    length: r.length,
    total: Math.ceil((r.length * (1 + ELAUN)) / 100) * 100,
    drop: r.falls.length ? Math.max(...r.falls.map(f => f.drop)) : null,
    slope: { buang: p.pipe.fall, longkang: p.pipe.acfall }[r.system],
  }));
  return { points, runs };
}

addEN({
  'Air sejuk': 'Cold water',
  'Air panas': 'Hot water',
  'Air buangan': 'Waste water',
  'Paip gas aircond': 'Refrigerant pipes',
  'Paip air aircond': 'Air-cond drain',
  'Meter / bekalan masuk': 'Meter / incoming supply',
  'Tangki air': 'Water tank',
  'Injap tutup': 'Isolation valve',
  'Pemanas air': 'Water heater',
  'Paip sinki dapur': 'Kitchen sink supply',
  'Paip sinki basuh muka': 'Basin supply',
  'Paip shower': 'Shower supply',
  'Paip tandas': 'WC supply',
  'Paip mesin basuh': 'Washing machine supply',
  'Buangan sinki dapur': 'Kitchen sink waste',
  'Buangan sinki basuh muka': 'Basin waste',
  'Buangan mesin basuh': 'Washing machine waste',
  'Buangan shower': 'Shower waste',
  'Buangan tandas': 'WC waste',
  'Perangkap lantai': 'Floor trap',
  'Paip buangan tegak': 'Discharge stack',
  'Unit dalam aircond': 'Air-cond indoor unit',
  'Unit luar aircond': 'Air-cond outdoor unit',
  'Hujung paip air aircond': 'Air-cond drain outlet',
  'Belum ada meter atau bekalan masuk. Letak dahulu supaya laluan air boleh dijana.':
    'No meter or incoming supply yet. Place it first so the water routes can be generated.',
  '{0} titik perlukan air panas tetapi belum ada pemanas air.': 'Points needing hot water: {0}, but there is no water heater yet.',
  'Belum ada paip buangan tegak, jadi laluan buangan tidak dapat dijana.':
    'No discharge stack yet, so the waste routes cannot be generated.',
  'Unit dalam aircond belum ada unit luar.': 'The indoor unit has no outdoor unit yet.',
  'Belum ada hujung paip air aircond. Air dari unit dalam perlukan tempat keluar.':
    'No air-cond drain outlet yet. Water from the indoor unit needs somewhere to go.',
  '{0}: paip air tidak boleh sampai ke hujungnya tanpa naik semula. Alihkan hujung paip atau naikkan unit.':
    '{0}: the drain cannot reach its outlet without running uphill. Move the outlet or raise the unit.',
  '{0} titik {1} tidak bersambung: dindingnya terpisah atau titik berada di luar bilik.':
    'Points not connected ({1}): {0}. Their wall is separate, or they are outside any room.',
  '{0} melayan {1} unit dalam. Sahkan dengan kontraktor bahawa model itu jenis multi-split.':
    '{0} serves {1} indoor units. Confirm with the contractor that the model is a multi-split type.',
  '{0}: laluan saliran {1} mm, perlu jatuh kira-kira {2} mm pada 1:{3}. Cuba dekatkan.':
    '{0}: the drain run is {1} mm and needs to fall about {2} mm at 1:{3}. Try to shorten it.',
  '{0} terlalu tinggi: air mesti jatuh ke {1} mm dari lantai atau lebih rendah.':
    '{0} is too high: the water must fall to {1} mm above the floor or lower.',
  '{0} belum ada injap tutup air untuk baiki tanpa menutup seluruh rumah.':
    '{0} has no isolation valve yet, so repairs would need the whole home shut off.',
  '{0} belum ada titik buangan dalam bilik yang sama.': '{0} has no waste point in the same room yet.',
  '{0} berada di dalam {1}. Unit luar perlu udara terbuka.': '{0} is inside {1}. The outdoor unit needs open air.',
  '{0} di bawah tingkap ({1}): paip turun di sebelah tingkap, kemudian mendatar pada tinggi titik.':
    '{0} is below a window ({1}): the pipe drops beside the window, then runs level with the point.',
  '{0} terlindung di belakang {1} ({2}). Sediakan pintu servis atau alihkan.':
    '{0} is hidden behind {1} ({2}). Provide an access panel or move it.',
  '{0} berada di belakang daun pintu bila pintu dibuka ({1}).': '{0} is behind the door when it is open ({1}).',
  '{0} masuk ke dalam siling. Rendahkan {1} mm.': '{0} goes into the ceiling. Lower it by {1} mm.',
  '{0} hanya ada {1} mm ruang di atas. Nilai biasa {2} mm; ikut manual pengeluar.':
    "{0} has only {1} mm clear above. Typical value {2} mm; follow the maker's manual.",
  '{0} betul-betul di atas kepala katil ({1}). Angin dan titisan air boleh mengganggu.':
    '{0} is right above the bed head ({1}). Draughts and drips can be a nuisance.',
  '{0} bertindih dengan {1} ({2}). Pastikan langsir tidak menutup unit.':
    '{0} overlaps {1} ({2}). Make sure the curtain does not cover the unit.',
  '{0} terhalang oleh {1} ({2}). Udara tak boleh keluar dan servis susah.':
    '{0} is blocked by {1} ({2}). Air cannot get out and servicing is difficult.',
  '{0} berada di atas papan agihan (DB). Air boleh menitis; alihkan salah satu.':
    '{0} is above the distribution board (DB). Water could drip; move one of them.',
  '{0} (wiring no. {1})': '{0} (wiring no. {1})',
  '{0} kurang {1} mm dari {2} ({3}). Jauhkan air dari elektrik.': '{0} is less than {1} mm from {2} ({3}). Keep water away from electrics.',
  '{0} lalu kurang {1} mm dari {2} ({3}). Alihkan paip atau titik elektrik.':
    '{0} passes less than {1} mm from {2} ({3}). Move the pipe or the electrical point.',
  '{0} berada di bawah {1}. Sediakan pintu servis atau alihkan.': '{0} is under {1}. Provide an access panel or move it.',
  '{0}: agihan utama': '{0}: main distribution',
  '{0}: meter ke tangki': '{0}: meter to tank',
  '{0}: ke perangkap lantai, {1}': '{0}: to floor trap, {1}',
  '{0}: selepas injap, {1}': '{0}: after valve, {1}',
  '{0}: terus dari pemanas': '{0}: straight from heater',
  Lantai: 'Floor',
  'Atas siling': 'Above ceiling',
  'ke unit luar no. {0}': 'to outdoor unit no. {0}',
});
