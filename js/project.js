// Projek: buat baru, baca fail dari luar, dan contoh.
import { uid, clone, clamp, sub, dot, along, round } from './geometry.js';
import { t, addEN } from './i18n.js';
import { DOORS } from './doors.js';
import { defOf, BAYS, FINISHES, FLOORS } from './catalog.js';
import { allFaces } from './rooms.js';
import { T, wallLen, wallDir, wallById, addWall, clampOpening, onSplit } from './walls.js';
import { readCeil, readSkins, readTile } from './surfaces.js';
import { GRIPS, GRIP_COLOURS } from './cabinet.js';
import { readMats } from './mats.js';
import { onShotSplit, readShots } from './shots.js';
import { newItem, snapItem } from './items.js';
import { parseElec, onWallSplit } from './wiring.js';
import { parsePipe, onPipeSplit } from './pipe.js';

addEN({
  'Fail ini bukan fail projek.': 'This is not a project file.', 'Fail projek ini terlalu besar.': 'This project file is too large.',
});
onSplit((...split) => { onWallSplit(...split); onPipeSplit(...split); onShotSplit(...split); });
const WALL_COLOR = '#f4f1ea', MAX_LIST = 2000;

export function emptyProject(name = 'Projek baru') {
  return {
    v: 1, id: uid(), name, client: '', height: 2700, wallColor: WALL_COLOR, light: 'siang',
    walls: [], openings: [], items: [], rooms: [], cams: [],
  };
}
// Bilik segi empat dengan ukuran DALAMAN w × d.
export function rectProject(name, w, d, h) {
  const p = emptyProject(name), o = T / 2, P = [[-o, -o], [w + o, -o], [w + o, d + o], [-o, d + o]];
  p.height = h;
  P.forEach((a, i) => addWall(p, a, P[(i + 1) % 4]));
  return p;
}

/* ---------- baca fail ---------- */
// Fail dari luar tidak dipercayai: hanya medan yang dikenali disalin, setiap satu disemak dan dihadkan.
const num = (v, d, lo = -1e6, hi = 1e6) => Number.isFinite(+v) ? clamp(+v, lo, hi) : d;
const int = (v, d, lo, hi) => Math.round(num(v, d, lo, hi));
const str = (v, d = '', n = 300) => typeof v === 'string' ? v.slice(0, n) : d;
const hex = (v, d) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d;
const oneOf = (list, v, d) => list.some(q => q.id === v) ? v : d;
const point = a => round([num(a?.[0], 0), num(a?.[1], 0)]);
const vec3 = (a, d) => [0, 1, 2].map(k => num(a?.[k], d));
function list(a) {
  if (a?.length > MAX_LIST) throw new Error(t('Fail projek ini terlalu besar.'));
  return Array.isArray(a) ? a.filter(x => x && typeof x === 'object') : [];
}
const readBay = b => ({
  k: Object.hasOwn(BAYS, b.k) && !BAYS[b.k].fixed ? b.k : 'pintu', n: int(b.n, 1, 0, 12), m: int(b.m, 0, 0, 12), w: num(b.w, 0, 0, 6000),
});

function readItem(i, id, colour) {
  const def = defOf(i.type), it = {
    id: id(i.id), type: i.type, name: str(i.name, def.name, 80),
    x: num(i.x, 0), y: num(i.y, 0), rot: num(i.rot, 0), z: num(i.z, 0, 0, 6000),
    w: num(i.w, 500, 10, 12000), d: num(i.d, 500, 10, 12000), h: num(i.h, 500, 5, 6000),
    color: hex(i.color, colour(i.color) || 'putih'), note: str(i.note),
  };
  if (Number.isInteger(i.style) && i.style >= 0 && i.style < 20) it.style = i.style; // styleOf() menyemak had setiap jenis
  const bays = list(i.bays).slice(0, 20).map(readBay);
  if (oneOf(GRIPS, i.grip)) it.grip = i.grip;
  if (oneOf(GRIP_COLOURS, i.gripc)) it.gripc = i.gripc;
  if (def.leg) { // kabinet sudut: dua bahagian tetap
    const { m } = bays[1] || def.bays[1];
    Object.assign(it, { leg: num(i.leg, def.leg, 100, 2000), kick: num(i.kick, 0, 0, 500), top: num(i.top, 0, 0, 200), bays: [{ ...def.bays[0] }, { ...def.bays[1], m }] });
  } else if (bays.length) Object.assign(it, { kick: num(i.kick, 0, 0, 500), top: num(i.top, 0, 0, 200), bays });
  else if (def.b === 'cabinet') Object.assign(it, { kick: 0, top: 0, bays: clone(def.bays) });
  return it;
}
const optional = (key, value) => value && { [key]: value };
const readWall = (w, id, colour) => ({
  id: id(w.id), a: point(w.a), b: point(w.b), t: num(w.t, T, 50, 500), ...(hex(w.color) && { color: w.color }),
  ...optional('skin', readSkins(w.skin, colour)),
});
const readOpening = (o, id) => ({
  id: id(o.id), wall: o.wall, kind: o.kind === 'door' ? 'door' : 'window', pos: num(o.pos, 0),
  w: num(o.w, 900, 200, 8000), h: num(o.h, 2100, 200, 6000), sill: num(o.sill, 0, 0, 5000), flip: !!o.flip, swing: !!o.swing,
  ...(o.kind === 'door' && oneOf(DOORS, o.style, null) && { style: o.style }),
});
const readRoom = (r, ids) => ({
  x: num(r.x, 0), y: num(r.y, 0), name: str(r.name, '', 60), floor: ids.get(r.floor) || oneOf(FLOORS, r.floor, 'oak'),
  ...optional('tile', readTile(r.tile)), ...optional('ceil', readCeil(r.ceil)),
});
const readCam = (c, id) => ({
  id: id(c.id), name: str(c.name, 'Sudut', 60), mode: c.mode === 'jalan' ? 'jalan' : 'orbit',
  pos: vec3(c.pos, 1), target: vec3(c.target, 0),
  ...(Number.isFinite(c.aspect) && { aspect: num(c.aspect, 1.5, .3, 4) }),
});

// report.lost = bilangan dinding, bukaan dan barang yang tidak dapat dibaca.
export function parseProject(text, report = {}) {
  let o;
  try { o = JSON.parse(text); } catch { /* disemak di bawah */ }
  if (o?.v !== 1 || !Array.isArray(o.walls) || !Array.isArray(o.items)) throw new Error(t('Fail ini bukan fail projek.'));
  const used = new Set();
  const id = v => { // unik dan selamat untuk atribut
    const ok = typeof v === 'string' && /^[\w-]{1,40}$/.test(v) && !used.has(v) ? v : uid();
    used.add(ok);
    return ok;
  };
  const p = Object.assign(emptyProject(), {
    id: id(o.id), name: str(o.name, 'Projek'), client: str(o.client), height: num(o.height, 2700, 1800, 6000),
    wallColor: hex(o.wallColor, WALL_COLOR), light: o.light === 'malam' ? 'malam' : 'siang',
  });
  const { mats, ids } = readMats(o.mats), colour = v => ids.get(v) || oneOf(FINISHES, v, undefined);
  if (mats.length) p.mats = mats;
  p.walls = list(o.walls).map(w => readWall(w, id, colour)).filter(w => wallLen(w) > 10);
  p.openings = list(o.openings).filter(q => wallById(p, q.wall)).map(q => readOpening(q, id));
  p.items = list(o.items).filter(i => defOf(i.type)).map(i => readItem(i, id, colour));
  p.rooms = list(o.rooms).map(r => readRoom(r, ids));
  p.cams = list(o.cams).map(c => readCam(c, id));
  p.openings.forEach(q => clampOpening(p, q));
  report.lost = ['walls', 'openings', 'items'].reduce((n, k) => n + (o[k]?.length || 0) - p[k].length, 0);
  const elec = parseElec(o.elec, p);
  if (elec) p.elec = elec;
  const pipe = parsePipe(o.pipe, p);
  if (pipe) p.pipe = pipe;
  const shots = readShots(o.shots, p, id);
  if (shots.length) p.shots = shots;
  return p;
}

/* ---------- contoh ---------- */
export function sampleProject() {
  const p = rectProject('Contoh: Apartmen Seri', 6000, 4500, 2700);
  p.client = 'Client contoh';
  addWall(p, [6050, -50], [9750, -50]); addWall(p, [9750, -50], [9750, 4550]); addWall(p, [9750, 4550], [6050, 4550]);
  p.rooms.push({ x: 3000, y: 2000, name: 'Ruang tamu', floor: 'oak' }, { x: 8000, y: 2000, name: 'Bilik tidur', floor: 'walnut' });

  const faces = allFaces(p), face = label => faces.find(f => f.label === label);
  const opening = (label, s, o) => { // s = jarak pusat dari kiri dinding
    const f = face(label), w = wallById(p, f.walls[0]), pos = Math.round(dot(sub(along(f.p, f.d, s), w.a), wallDir(w)));
    p.openings.push({ id: uid(), wall: w.id, sill: 0, flip: false, swing: false, pos, ...o });
  };
  const onWall = (type, label, s, extra) => {
    const f = face(label), it = Object.assign(newItem(p, type, 0, 0), extra);
    p.items.push(Object.assign(it, snapItem(p, it, ...along(along(f.p, f.d, s), f.n, it.d / 2))));
  };
  const free = (type, x, y, rot = 0, extra) => p.items.push(Object.assign(newItem(p, type, x, y), { rot }, extra));

  // Ruang tamu: A atas, B kanan (dinding kongsi), C bawah, D kiri
  opening('D', 2300, { kind: 'window', w: 2000, h: 1500, sill: 800 });
  opening('C', 900, { kind: 'door', w: 900, h: 2100 });
  opening('B', 3700, { kind: 'door', w: 900, h: 2100, swing: true });
  opening('F', 2200, { kind: 'window', w: 1800, h: 1300, sill: 900 });
  onWall('tvcab', 'A', 1500, { w: 2400 });
  onWall('tv', 'A', 1500);
  onWall('shelf', 'A', 3200, { w: 800, d: 400, color: 'walnut' });
  onWall('curtain', 'D', 2300, { w: 2500 });
  free('sofa3', 1500, 3250, 180, { color: 'sage' });
  free('rug', 1500, 2350);
  free('coffeeR', 1500, 2100);
  free('armchair', 3200, 2350, 90);
  free('plant', 330, 4170);
  free('floorlamp', 2880, 3250);
  free('dining', 4700, 1500, 90, { w: 1400, d: 800 });
  free('pendant', 4700, 1500);
  for (const [x, y, rot] of [[4150, 1200, 270], [4150, 1800, 270], [5250, 1200, 90], [5250, 1800, 90]]) free('chair', x, y, rot);
  onWall('art', 'C', 4500, { w: 1200, h: 800, z: 1250 });
  // Bilik tidur: E atas, F kanan, G bawah, H kiri
  onWall('wardrobe', 'E', 1800, { w: 3600, color: 'oak' });
  onWall('bedQ', 'G', 1700);
  onWall('night', 'G', 600);
  onWall('night', 'G', 2800);
  onWall('curtain', 'F', 2200, { w: 2200, color: 'putih' });
  free('downlight', 7900, 2300);
  p.cams = [
    { id: uid(), name: 'Keseluruhan', mode: 'orbit', pos: [4.7, 9.2, 9.8], target: [4.6, 0, 2.3] },
    { id: uid(), name: 'Dari pintu masuk', mode: 'jalan', pos: [5.3, 1.55, 4.1], target: [2.2, 1.05, 1] },
    { id: uid(), name: 'Bilik tidur', mode: 'jalan', pos: [9.4, 1.55, 4.1], target: [7.2, .95, .8] },
  ];
  return p;
}
