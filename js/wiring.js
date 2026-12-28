// Pelan wiring: titik elektrik, laluan konduit, semakan dan jadual. Fail ini tulen (tiada DOM / three.js).
// Laluan sentiasa mendatar pada SATU aras dekat siling, kemudian menegak ke titik – sesiapa boleh agak di mana paip sebelum menebuk.
// Bukan di sini: saiz kabel, rating MCB, kiraan beban, pematuhan. Itu keputusan wireman berdaftar.
import { uid, dist, inside, sub, dot, cross } from './geometry.js';
import { swings } from './doors.js';
import { wallLen, wallDir, openingsOnFace } from './walls.js';
import { rooms, allFaces } from './rooms.js';
import { faceItems, wallGaps, corners } from './items.js';
import { defOf } from './catalog.js';
import { t, addEN } from './i18n.js';


const same = (a, b) => Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1, clampN = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));

/* ---------- jenis titik ---------- */
// h: tinggi asal dari lantai ke tengah titik (boleh diubah, bukan peraturan) · w,hh: saiz plat · on: dinding atau siling
const K = (name, code, h, w, hh, x = {}) => ({ name, code, h, w, hh, on: 'dinding', ...x });
export const KINDS = {
  db: K('Papan agihan (DB)', 'DB', 1800, 350, 250),
  suis: K('Suis lampu', 'S', 1200, 86, 86, { gangs: 4 }),
  suiswh: K('Suis pemanas air', 'SW', 1200, 86, 86),
  soket: K('Soket 13A', 'SK', 300, 86, 86, { gangs: 2, gang: 2 }),
  soketk: K('Soket kaunter', 'KK', 1100, 86, 86, { gangs: 2, gang: 2 }),
  tv: K('Titik TV / data', 'TV', 300, 86, 86),
  aircond: K('Titik aircond', 'AC', 2250, 86, 86),
  pemanas: K('Titik pemanas air', 'PA', 2050, 86, 86),
  dapur: K('Isolator dapur elektrik', 'DP', 1100, 86, 86),
  hood: K('Titik hood', 'HD', 2250, 86, 86),
  lampud: K('Lampu dinding', 'LD', 1800, 120, 120, { lamp: 1 }),
  lampu: K('Lampu siling', 'L', 0, 200, 200, { on: 'siling', lamp: 1 }),
  kipas: K('Kipas siling', 'F', 0, 1200, 1200, { on: 'siling', lamp: 1 }),
};
export const COLORS = ['#c62828', '#1565c0', '#2e7d32', '#d96b00', '#6a1b9a', '#00838f', '#ad1457', '#5d4037', '#85841b', '#37474f', '#3f51b5', '#00695c'];
export const ELAUN = 0.1; // tambahan pada anggaran panjang konduit: sisa potong dan selekoh. Nilai biasa, bukan standard.
const DROP = 150, isCeil = q => KINDS[q.kind].on === 'siling';
export const plate = q => { const k = KINDS[q.kind]; return { w: q.gang > (q.kind === 'suis' ? 2 : 1) ? 146 : k.w, h: k.hh }; };
export const label = q => KINDS[q.kind].code + (KINDS[q.kind].gangs ? q.gang : '');
// Nama untuk paparan. Data simpan nama Melayu; terjemahan hanya di sini, jadi p.elec tak berubah bila bahasa ditukar.
export const kindName = k => t(KINDS[k].name);
export const pointName = q => KINDS[q.kind].gangs ? t(KINDS[q.kind].name + ' {0} gang', q.gang) : kindName(q.kind);
const numbered = s => { const m = /^(Litar|Bilik) (\d+)$/.exec(s); return m ? t(m[1] === 'Litar' ? 'Litar {0}' : 'Bilik {0}', m[2]) : t(s); };
export const circuitName = c => c.name.split(' – ').map(numbered).join(' – '); // nama yang ditaip pengguna kekal

// Simbol pelan: (0,0) pada muka dinding, +y ke dalam bilik (siling: 0,0 di tengah). u = saiz simbol dalam mm model, biasanya 4 mm kertas × skala.
export function planSymbol(q, u = 200) {
  const o = [], R = (...a) => o.push(['r', ...a]), C = (...a) => o.push(['c', ...a]), L = (...a) => o.push(['l', ...a]), r = u / 2, k = q.kind;
  const arc = q => { for (let i = 0; i < 8; i++) { const [a, b] = [i, i + 1].map(j => j * Math.PI / 8); L(Math.cos(a) * q, Math.sin(a) * q, Math.cos(b) * q, Math.sin(b) * q); } };
  if (k === 'db') { R(-u * .8, 0, u * 1.6, r); L(-u * .8, r, u * .8, 0); }
  else if (k === 'suis' || k === 'suiswh') { C(0, r * .5, r * .5); L(0, r, 0, u * 1.2); for (let i = 0; i < (q.gang || 1); i++) L(0, u * (1.2 - i * .17), r * .6, u * (1.2 - i * .17)); if (k === 'suiswh') L(-r * .5, r * .5, r * .5, r * .5); }
  else if (k === 'soket' || k === 'soketk') { L(-r, 0, r, 0); arc(r); if (q.gang > 1) arc(r * .55); if (k === 'soketk') L(0, r, 0, u * .85); }
  else if (k === 'lampu') { C(0, 0, r); L(-r * .7, -r * .7, r * .7, r * .7); L(-r * .7, r * .7, r * .7, -r * .7); }
  else if (k === 'kipas') { C(0, 0, r * .3); for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 - Math.PI / 2; L(Math.cos(a) * r * .3, Math.sin(a) * r * .3, Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5); } C(0, 0, r * 1.5); }
  else if (k === 'lampud') { arc(r); L(-r, 0, r, 0); L(0, 0, 0, r); }
  else {
    R(-r, 0, u, u * .7); if (k === 'aircond') L(-r, u * .45, r, u * .45); if (k === 'pemanas') C(0, u * .35, u * .2); if (k === 'tv') L(0, 0, 0, u * .7);
    if (k === 'dapur') { L(-r, 0, r, u * .7); L(-r, u * .7, r, 0); } if (k === 'hood') { L(-r, u * .7, 0, 0); L(r, u * .7, 0, 0); }
  }
  return o;
}
// Simbol pandangan dinding: saiz sebenar mm, (0,0) di tengah titik, +y ke atas.
export function elevSymbol(q) {
  const { w, h } = plate(q), o = [['r', -w / 2, -h / 2, w, h]], C = (...a) => o.push(['c', ...a]), L = (...a) => o.push(['l', ...a]), n = q.gang || 1, k = q.kind;
  if (k === 'suis') for (let i = 1; i < n; i++) L(-w / 2 + w * i / n, -h / 2, -w / 2 + w * i / n, h / 2);
  if (k === 'soket' || k === 'soketk') for (let i = 0; i < n; i++) { const x = -w / 2 + w * (i + .5) / n; L(x, 8, x, 26); L(x - 14, -14, x - 6, -14); L(x + 6, -14, x + 14, -14); }
  if (k === 'db') { L(-w / 2 + 25, 0, w / 2 - 25, 0); for (let i = 0; i < 7; i++) L(-w / 2 + 40 + i * 45, -30, -w / 2 + 40 + i * 45, 30); }
  if (k === 'suiswh' || k === 'dapur') { L(-w / 2, 0, w / 2, 0); C(0, h * .28, 7); }
  if (k === 'tv' || k === 'pemanas') C(0, 0, 18);
  if (k === 'aircond' || k === 'hood') { L(-w / 2, -h / 2, w / 2, h / 2); L(-w / 2, h / 2, w / 2, -h / 2); }
  if (k === 'lampud') C(0, 0, w / 2 - 15);
  return o;
}

/* ---------- data ---------- */
export function defaultElec() {
  return { drop: DROP, circuits: [{ id: uid(), name: 'Lampu & kipas', color: COLORS[0] }, { id: uid(), name: 'Soket', color: COLORS[1] }], points: [] };
}
export function newPoint(kind, at = {}, circuit = '') {
  const k = KINDS[kind], where = k.on === 'siling' ? { x: Math.round(at.x || 0), y: Math.round(at.y || 0) } : { wall: at.wall, side: at.side === -1 ? -1 : 1, pos: Math.round(at.pos || 0), h: Math.round(at.h ?? k.h) };
  return { id: uid(), kind, ...where, gang: at.gang || k.gang || 1, circuit, note: at.note || '' };
}
// Bersihkan data dari luar. Pulangkan undefined kalau projek tiada data elektrik. p mesti sudah ada dinding yang bersih.
export function parseElec(raw, p) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const num = (v, d, lo, hi) => (typeof v === 'number' || typeof v === 'string') && v !== '' && Number.isFinite(+v) ? Math.round(clampN(+v, lo, hi)) : d;
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', seen = new Set(), list = (a, n) => Array.isArray(a) ? a.filter(x => x && typeof x === 'object').slice(0, n) : [];
  const id = v => { const q = typeof v === 'string' && /^[\w-]{1,40}$/.test(v) && !seen.has(v) ? v : uid(); seen.add(q); return q; };
  const e = { drop: num(raw.drop, DROP, 50, 1000), circuits: [], points: [] };
  e.circuits = list(raw.circuits, 60).map((c, i) => ({ id: id(c.id), name: str(c.name, 60) || 'Litar ' + (i + 1), color: typeof c.color === 'string' && /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : COLORS[i % COLORS.length] }));
  const cs = new Set(e.circuits.map(c => c.id)), ws = new Set(p.walls.map(w => w.id));
  for (const q of list(raw.points, 600)) {
    if (typeof q.kind !== 'string' || !Object.hasOwn(KINDS, q.kind)) continue;
    const k = KINDS[q.kind], ceil = k.on === 'siling'; if (!ceil && !ws.has(q.wall)) continue;
    e.points.push({ id: id(q.id), kind: q.kind, ...(ceil ? { x: num(q.x, 0, -1e6, 1e6), y: num(q.y, 0, -1e6, 1e6) } : { wall: q.wall, side: q.side === -1 ? -1 : 1, pos: num(q.pos, 0, 0, 1e6), h: num(q.h, k.h, 0, 6000) }),
      gang: num(q.gang, k.gang || 1, 1, k.gangs || 1), circuit: cs.has(q.circuit) ? q.circuit : '', note: str(q.note, 300), ...(Array.isArray(q.ctl) && q.ctl.length && { ctl: q.ctl.filter(v => typeof v === 'string').slice(0, 60) }) });
  }
  return cleanElec({ ...p, elec: e });
}
// Panggil selepas model memecahkan dinding pada jarak s: titik selepas s berpindah ke dinding baru.
export function onWallSplit(p, oldId, newId, s) {
  for (const q of p.elec?.points || []) if (q.wall === oldId && q.pos > s) { q.wall = newId; q.pos = Math.round(q.pos - s); }
}
// Panggil selepas dinding, tinggi atau litar berubah. Titik kekal di dalam dinding; yang hilang dinding dibuang.
export function cleanElec(p) {
  const e = p.elec; if (!e) return e;
  const G = graph(p), cs = new Set(e.circuits.map(c => c.id));
  e.drop = clampN(e.drop, 50, 1000); e.points = e.points.filter(q => isCeil(q) || G.of(q));
  const lamps = new Set(e.points.filter(q => KINDS[q.kind].lamp).map(q => q.id));
  for (const q of e.points) {
    if (q.circuit && !cs.has(q.circuit)) q.circuit = '';
    if (q.ctl) { q.ctl = q.ctl.filter(i => lamps.has(i)); if (!q.ctl.length) delete q.ctl; }
    if (isCeil(q)) continue;
    const h = G.of(q), s = plate(q), m = s.w / 2; // di sambungan segaris plat boleh merentas; di penjuru tidak
    q.pos = Math.round(clampN(q.pos, h.lo + (h.softLo ? 0 : m), h.hi - (h.softHi ? 0 : m))); q.h = Math.round(clampN(q.h, s.h / 2, p.height - s.h / 2));
  }
  return e;
}

/* ---------- graf muka dinding ---------- */
// Setiap dinding ada dua muka. Muka disambung di penjuru dengan cara sama seperti rooms(), jadi laluan menyusur dinding bilik.
let gm = {};
function graph(p) {
  const key = JSON.stringify([p.walls, p.rooms]); if (gm.key === key && gm.walls === p.walls) return gm.val; // undo memberi objek dinding baharu
  const R = rooms(p), H = p.walls.flatMap(w => { const d = wallDir(w), L = wallLen(w); return [1, -1].map(side => ({ w, side, L, d, n: [-d[1] * side, d[0] * side], a: side > 0 ? w.a : w.b, b: side > 0 ? w.b : w.a, dir: [d[0] * side, d[1] * side] })); });
  const ang = v => Math.atan2(v[1], v[0]), map = new Map(H.map(h => [h.w.id + '|' + h.side, h]));
  for (const h of H) {
    const back = ang([-h.dir[0], -h.dir[1]]); let turn = 9;
    for (const c of H) if (same(c.a, h.b)) { let u = back - ang(c.dir); while (u <= 1e-6) u += 2 * Math.PI; if (u < turn) { turn = u; h.next = c; } }
  }
  for (const h of H) h.next.prev = h; for (const h of H) h.prev ||= H.find(c => c.w === h.w && c !== h);
  // kedudukan penjuru (mm dari w.a) apabila garis dianjak sejauh inset dari muka
  const cut = (h, q, inset, end) => {
    const k = cross(h.dir, q.dir), c = end ? h.b : h.a, base = end === h.side > 0 ? h.L : 0; if (Math.abs(k) < .05) return base;
    const o = g => [c[0] + g.n[0] * (g.w.t / 2 + inset), c[1] + g.n[1] * (g.w.t / 2 + inset)]; return base + cross(sub(o(q), o(h)), q.dir) / k * h.side;
  };
  for (const h of H) {
    h.ends = inset => { const u = [cut(h, h.prev, inset, false), cut(h, h.next, inset, true)]; return h.side > 0 ? u : u.reverse(); };
    [h.lo, h.hi] = h.ends(0); if (h.lo > h.hi) h.lo = h.hi = (h.lo + h.hi) / 2;
    const soft = q => q.w !== h.w && Math.abs(cross(h.dir, q.dir)) < .05; [h.softLo, h.softHi] = h.side > 0 ? [soft(h.prev), soft(h.next)] : [soft(h.next), soft(h.prev)];
    const m = at(h, (h.lo + h.hi) / 2, 25); h.room = R.find(r => inside(m, r.poly)) || null;
  }
  const val = { H, R, of: q => map.get(q.wall + '|' + q.side), key: k => map.get(k) }; gm = { key, walls: p.walls, val }; return val;
}
function at(h, pos, inset = 0) { const k = h.w.t / 2 + inset; return [h.w.a[0] + h.d[0] * pos + h.n[0] * k, h.w.a[1] + h.d[1] * pos + h.n[1] * k]; }

export function pointPos(p, q) {
  if (isCeil(q)) return { x: q.x, y: q.y, h: p.height, n: [0, 0], wall: null };
  const h = graph(p).of(q); if (!h) return null; const [x, y] = at(h, q.pos); return { x, y, h: q.h, n: h.n, wall: h.w };
}
export function pointRoom(p, q) { const G = graph(p); return isCeil(q) ? G.R.find(r => inside([q.x, q.y], r.poly)) || null : G.of(q)?.room || null; }
// Tempat paling dekat dengan kursor: muka dinding, atau siling (sejajar dengan tengah bilik dan lampu lain).
export function snapPoint(p, kind, x, y, ignore = '') {
  const G = graph(p), r10 = v => Math.round(v / 10) * 10;
  if (KINDS[kind].on === 'siling') {
    const o = [r10(x), r10(y)], r = G.R.find(q => inside([x, y], q.inner)), S = [...(r ? [r.c] : []), ...(p.elec?.points || []).filter(q => isCeil(q) && q.id !== ignore).map(q => [q.x, q.y])];
    [x, y].forEach((v, i) => { let near = 121; for (const s of S) if (Math.abs(s[i] - v) < near && dist(s, [x, y]) < 4000) { near = Math.abs(s[i] - v); o[i] = Math.round(s[i]); } });
    return { x: o[0], y: o[1] };
  }
  let best = null;
  for (const h of G.H) {
    const q = sub([x, y], h.w.a), pos = clampN(dot(q, h.d), h.lo, h.hi), out = !h.room && G.R.length; // muka luar rumah hanya kalau kursor jelas di luar
    const gap = dist(at(h, pos), [x, y]) + (dot(q, h.n) < 0 ? 60 : 0) + (out ? 150 : 0); if (!best || gap < best.gap) best = { h, pos, gap };
  }
  if (!best) return null; const { h } = best, m = KINDS[kind].w / 2;
  return { wall: h.w.id, side: h.side, pos: Math.round(clampN(r10(best.pos), h.lo + m, h.hi - m)), h: Math.round(Math.min(KINDS[kind].h, p.height - KINDS[kind].hh / 2)) };
}

/* ---------- laluan ---------- */
const SIDE = 75; // jarak paip dari tepi bukaan apabila terpaksa turun di sebelah tingkap
const spans = (p, w) => p.openings.filter(o => o.wall === w.id).map(o => ({ o, s0: o.pos - o.w / 2, s1: o.pos + o.w / 2, z0: o.sill, z1: o.sill + o.h }));
// Cara paip turun ke titik: terus, di sebelah tingkap (low), atau tak boleh (stop) kerana titik berada dalam bukaan.
function dropOf(p, h, q, Z) {
  const O = spans(p, h.w), m = Math.min(q.h, Z), M = Math.max(q.h, Z), hit = u => O.find(o => u > o.s0 - 10 && u < o.s1 + 10 && o.z0 < M && o.z1 > m), b = hit(q.pos);
  if (!b) return { pos: q.pos, to: q.h };
  if (q.h < b.z0) { const c = [b.s0 - SIDE, b.s1 + SIDE].filter(u => u >= h.lo + 10 && u <= h.hi - 10 && !hit(u)).sort((u, v) => Math.abs(u - q.pos) - Math.abs(v - q.pos)); if (c.length) return { pos: c[0], to: q.h, low: q.pos }; }
  return { pos: q.pos, to: Math.min(Z, b.z1), stop: true };
}
const OUT = 5, THRU = 400, JUMP = 600, SHARE = .9; // kos: elak luar rumah, elak tembus dinding, elak lompat bukaan, suka kongsi laluan litar lain
let sm = {};
function solve(p) {
  const e = p.elec, key = JSON.stringify([p.walls, p.openings, p.height, p.rooms, e]); if (sm.key === key && sm.walls === p.walls) return sm.val;
  const G = graph(p), Z = p.height - e.drop, N = [], W = p.walls, live = e.points.filter(q => !isCeil(q) && G.of(q) && (q.circuit || q.kind === 'db'));
  // bukaan setinggi aras laluan (contoh pintu penuh ke siling): paip naik dan melintas atas siling
  const tall = new Map(W.map(w => [w, spans(p, w).filter(o => o.z1 > Z - 20 && o.z0 < Z + 20).map(o => [o.s0 - SIDE, o.s1 + SIDE])])), inTall = (w, u) => tall.get(w).some(([a, b]) => u > a + 1 && u < b - 1);
  const S = new Map(G.H.map(h => [h, new Map()]));
  const st = (h, pos, end) => { pos = clampN(pos, h.lo, h.hi); const k = Math.round(pos), m = S.get(h); let n = m.get(k); if (!n) { n = { i: N.length, h, pos, adj: [] }; N.push(n); m.set(k, n); } if (end) n.end ||= end; return n; };
  const link = (a, b, cost, x) => { const g = { a, b, cost, ...x, used: new Set() }; a.adj.push(g); b.adj.push(g); };
  const clear = (a, b) => !W.some(w => { const r = sub(b, a), s = sub(w.b, w.a), k = cross(r, s); if (Math.abs(k) < 1e-6) return false; const u = cross(sub(w.a, a), s) / k, v = cross(sub(w.a, a), r) / k; return u > 0 && u < 1 && v >= 0 && v <= 1; });
  const ray = (o, d, skip) => { let best = null; for (const h of G.H) { const k = dot(h.n, d); if (k > -.2 || h.w === skip) continue; const len = dot(sub(at(h, 0), o), h.n) / k, u = dot(sub([o[0] + d[0] * len, o[1] + d[1] * len], h.w.a), h.d); if (len > 1 && u >= h.lo && u <= h.hi && (!best || len < best.len)) best = { h, pos: u, len }; } return best; };
  for (const h of G.H) { st(h, h.lo, 'lo'); st(h, h.hi, 'hi'); for (const [a, b] of tall.get(h.w)) { st(h, a); st(h, b); } }
  const term = new Map(); for (const q of live) { const h = G.of(q), d = dropOf(p, h, q, Z); term.set(q.id, { q, d, n: st(h, d.pos) }); }
  // titik siling: larian serenjang dari dinding yang nampak titik itu; kalau tiada, sinar ikut arah dinding terdekat
  const C = e.points.filter(q => isCeil(q) && q.circuit), later = [];
  for (const q of C) {
    const c = [q.x, q.y], n = { i: N.length, c, own: q.circuit, adj: [] }, away = h => dist(at(h, clampN(dot(sub(c, h.w.a), h.d), h.lo, h.hi)), c); N.push(n); term.set(q.id, { q, n }); let F = [];
    for (const h of G.H) { const r = sub(c, h.w.a), u = dot(r, h.d), k = dot(r, h.n) - h.w.t / 2; if (k > 0 && u > h.lo + 20 && u < h.hi - 20 && !inTall(h.w, u) && clear(c, at(h, u, 5))) F.push({ h, pos: u, len: k }); }
    n.ax = G.H.reduce((b, h) => { const v = away(h); return v < b[0] ? [v, h.d] : b; }, [Infinity, [1, 0]])[1];
    if (!F.length) F = [n.ax, [-n.ax[1], n.ax[0]]].flatMap(d => [ray(c, d), ray(c, [-d[0], -d[1]])]).filter(f => f && !inTall(f.h.w, f.pos));
    for (const f of F) later.push([st(f.h, f.pos), n, f.len + e.drop]);
  }
  for (let i = 0; i < C.length; i++) for (let j = 0; j < i; j++) {
    const a = term.get(C[i].id).n, b = term.get(C[j].id).n; if (a.own !== b.own || dist(a.c, b.c) > 8000) continue;
    const u = dot(sub(b.c, a.c), a.ax), bend = [[a.c[0] + a.ax[0] * u, a.c[1] + a.ax[1] * u], [b.c[0] - a.ax[0] * u, b.c[1] - a.ax[1] * u]].find(m => clear(a.c, m) && clear(m, b.c));
    if (bend) link(a, b, dist(a.c, bend) + dist(bend, b.c) + 1, { k: 'cc', bend });
  }
  // kumpulan dinding yang tak bersentuh (partition berdiri sendiri): sambung melalui siling
  const grp = new Map(W.map(w => [w, w])), root = w => { while (grp.get(w) !== w) w = grp.get(w); return w; };
  for (const h of G.H) grp.set(root(h.w), root(h.next.w));
  if (new Set(W.map(root)).size > 1) for (const h of G.H) for (const [u, d] of [[(h.lo + h.hi) / 2, h.n], [h.lo, [-h.d[0], -h.d[1]]], [h.hi, h.d]]) { const f = ray(at(h, u), d, h.w); if (f && root(f.h.w) !== root(h.w) && !inTall(h.w, u) && !inTall(f.h.w, f.pos)) later.push([st(h, u), st(f.h, f.pos), f.len + 2 * e.drop + JUMP]); }
  for (const [a, b, cost] of later) link(a, b, cost, { k: 'siling' });
  // tembus dinding: di stesen sedia ada, atau dekat penjuru
  for (const w of W) {
    const a = G.key(w.id + '|1'), b = G.key(w.id + '|-1'), lo = Math.max(a.lo, b.lo), hi = Math.min(a.hi, b.hi); if (hi - lo < 1) continue;
    const U = [...(hi - lo > 300 ? [lo + 150, hi - 150] : [(lo + hi) / 2]), ...[...S.get(a).values(), ...S.get(b).values()].filter(n => !n.end).map(n => n.pos)];
    for (const u of new Set(U.map(Math.round))) if (u >= lo && u <= hi && !inTall(w, u)) link(st(a, u), st(b, u), w.t + THRU, { k: 'tembus' });
  }
  const sorted = h => [...S.get(h).values()].sort((a, b) => a.pos - b.pos);
  for (const h of G.H) {
    const L = sorted(h), M = sorted(h.next), E = L.at(h.side > 0 ? -1 : 0), B = M.at(h.next.side > 0 ? 0 : -1);
    for (let i = 1; i < L.length; i++) { const jump = inTall(h.w, (L[i].pos + L[i - 1].pos) / 2); link(L[i - 1], L[i], (L[i].pos - L[i - 1].pos) * (!h.room && G.R.length ? OUT : 1) + (jump ? JUMP : 0), { k: 'dinding', h, jump }); }
    link(E, B, dist(at(h, E.pos), at(h.next, B.pos)), { k: 'bucu' });
    // simpang T: larian lurus menembusi hujung partition, tanpa membelok ke atas partition itu
    for (const g of G.H) if (g !== h.next && g.w !== h.w && same(g.a, h.b) && dot(g.dir, h.dir) > .999 && g.w.t === h.w.t) { const O = sorted(g).at(g.side > 0 ? 0 : -1); if (dot(sub(at(g, O.pos), at(h, E.pos)), h.dir) > 1) link(E, O, dist(at(h, E.pos), at(g, O.pos)) + THRU, { k: 'tembus', t: 1 }); }
  }
  // setiap litar: pokok yang tumbuh dari DB, sentiasa ambil titik terdekat supaya titik berkongsi laluan utama
  const db = e.points.find(q => q.kind === 'db' && G.of(q)), out = [];
  for (const c of e.circuits) {
    const T = e.points.filter(q => q.circuit === c.id && q.kind !== 'db' && term.has(q.id)); if (!T.length) continue;
    const r = { c, T, G: new Set(), cut: [] }; out.push(r); if (!db) { r.cut = T.map(q => q.id); continue; }
    const start = term.get(db.id).n, tree = new Set([start]), left = new Set(T.map(q => term.get(q.id).n)); left.delete(start);
    while (left.size) {
      const D = new Float64Array(N.length).fill(Infinity), from = [], done = new Uint8Array(N.length), Q = heap(); for (const n of tree) { D[n.i] = 0; Q.push(0, n); }
      let hit = null;
      for (let q; (q = Q.pop());) {
        const n = q[1]; if (done[n.i]) continue; done[n.i] = 1; if (left.has(n)) { hit = n; break; }
        for (const g of n.adj) { const m = g.a === n ? g.b : g.a; if (done[m.i] || (m.own && m.own !== c.id)) continue; const v = D[n.i] + g.cost * (g.used.size ? SHARE : 1); if (v < D[m.i] - 1e-6) { D[m.i] = v; from[m.i] = g; Q.push(v, m); } }
      }
      if (!hit) break;
      for (let n = hit; !tree.has(n);) { const g = from[n.i]; tree.add(n); left.delete(n); r.G.add(g); n = g.a === n ? g.b : g.a; }
    }
    for (const g of r.G) g.used.add(c.id);
    r.cut = T.filter(q => left.has(term.get(q.id).n)).map(q => q.id);
  }
  // lorong paparan: dua litar yang berkongsi mana-mana muka dinding tak guna lorong sama
  out.forEach((r, i) => { r.faces = new Set([...r.G].filter(g => g.k === 'dinding').map(g => g.h)); const bad = new Set(out.slice(0, i).filter(q => [...r.faces].some(h => q.faces.has(h))).map(q => q.lane)); r.lane = 0; while (bad.has(r.lane)) r.lane++; });
  const val = { out, term, db, Z, H: p.height }; sm = { key, walls: p.walls, val }; return val;
}
function heap() {
  const h = [];
  return {
    push(k, v) { let i = h.push([k, v]) - 1; while (i) { const j = (i - 1) >> 1; if (h[j][0] <= h[i][0]) break; [h[i], h[j]] = [h[j], h[i]]; i = j; } },
    pop() { const top = h[0], l = h.pop(); if (h.length) { h[0] = l; for (let i = 0; ;) { let j = 2 * i + 1; if (j >= h.length) break; if (j + 1 < h.length && h[j + 1][0] < h[j][0]) j++; if (h[i][0] <= h[j][0]) break; [h[i], h[j]] = [h[j], h[i]]; i = j; } } return top; },
  };
}
// Tukar pokok litar kepada segmen 3D [x, y, tinggi]. inset dan rise hanya untuk paparan.
function emit(V, r, inset, rise) {
  const segs = [], Z = V.Z - rise, put = (a, b, kind, h, x) => { if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > .5) segs.push({ a, b, wall: h?.w.id || null, side: h?.side || 0, kind, ...x }); };
  const lim = new Map(), ends = h => { if (!lim.has(h)) lim.set(h, h.ends(inset)); return lim.get(h); };
  const pos = n => { if (!inset) return n.pos; const a = ends(n.h); if (n.end) return a[n.end === 'lo' ? 0 : 1]; const b = ends(V.twin(n.h)); return clampN(n.pos, Math.max(a[0], b[0]), Math.min(a[1], b[1])); };
  const P = (n, z) => [...at(n.h, pos(n), inset), z], F = (n, z) => [...at(n.h, n.pos, inset), z], up = new Map(), reach = (n, z) => { const u = up.get(n) || [Z, Z]; up.set(n, [Math.min(u[0], z), Math.max(u[1], z)]); };
  const run = new Map(), along = (h, a, b) => run.set(h, [...(run.get(h) || []), [Math.min(a, b), Math.max(a, b)]]);
  for (const g of r.G) {
    if (g.k === 'dinding') { if (g.jump) { reach(g.a, V.H); reach(g.b, V.H); put(P(g.a, V.H), P(g.b, V.H), 'siling', g.h); } else along(g.h, pos(g.a), pos(g.b)); }
    if (g.k === 'bucu') { const a = P(g.a, Z), b = P(g.b, Z), n = g.a.h.n, k = dot(sub(b, a), n), m = [a[0] + n[0] * k, a[1] + n[1] * k, Z]; put(a, m, 'mendatar', g.a.h); put(m, b, 'mendatar', g.a.h); } // tebal berbeza: langkah bersiku
    if (g.k === 'tembus') { const u = pos(g.a), w = pos(g.b); put(P(g.a, Z), g.t ? P(g.b, Z) : [...at(g.b.h, u, inset), Z], 'tembus', g.a.h, { to: { wall: g.b.h.w.id, side: g.b.h.side } }); if (!g.t && Math.abs(u - w) > .5) along(g.b.h, u, w); }
    if (g.k === 'cc') { const m = [...g.bend, V.H]; put([...g.a.c, V.H], m, 'siling'); put(m, [...g.b.c, V.H], 'siling'); }
    if (g.k === 'siling') { // dinding ke lampu atau ke dinding lain: garis lurus antara kedudukan sebenar, disambung ke lorong paparan
      const foot = n => { if (n.c) return [...n.c, V.H]; reach(n, V.H); put(P(n, V.H), F(n, V.H), 'siling', n.h); const o = [...at(n.h, n.pos), V.H]; put(F(n, V.H), o, 'siling', n.h); return o; }; put(foot(g.a), foot(g.b), 'siling');
    }
  }
  for (const [h, L] of run) { L.sort((a, b) => a[0] - b[0]); let c = null; for (const q of [...L, null]) { if (c && q && q[0] <= c[1] + .5) { c[1] = Math.max(c[1], q[1]); continue; } if (c) put([...at(h, c[0], inset), Z], [...at(h, c[1], inset), Z], 'mendatar', h); c = q; } }
  if (V.db && r.cut.length < r.T.length) for (const q of [V.db, ...r.T.filter(q => !r.cut.includes(q.id))]) {
    const { n, d } = V.term.get(q.id); if (!d) continue; reach(n, d.to); if (d.low !== undefined) put(P(n, d.to), [...at(n.h, d.low, inset), d.to], 'mendatar', n.h, { low: true });
  }
  for (const [n, [a, b]] of up) { if (a < Z) put(P(n, Z), P(n, a), 'turun', n.h); if (b > Z) put(P(n, Z), P(n, b), 'turun', n.h); }
  return segs;
}
const lenOf = segs => segs.reduce((s, q) => s + Math.hypot(q.a[0] - q.b[0], q.a[1] - q.b[1], q.a[2] - q.b[2]), 0);
// Laluan setiap litar. kind: 'mendatar' | 'turun' (menegak) | 'siling' | 'tembus' (menembusi dinding pada aras).
// gap > 0 (mm model) menganjak litar selari supaya semua nampak; length sentiasa ukuran sebenar. cut: id titik yang tak sampai ke DB.
export function routes(p, { gap = 0, rise = 0 } = {}) {
  if (!p.elec) return []; const V = solve(p), G = graph(p); V.twin = h => G.key(h.w.id + '|' + -h.side);
  return V.out.map(r => { const real = emit(V, r, 0, 0); return { circuit: p.elec.circuits.find(c => c.id === r.c.id), lane: r.lane, points: r.T.map(q => q.id), cut: r.cut, segs: gap || rise ? emit(V, r, gap * (r.lane + 1), rise * r.lane) : real, length: Math.round(lenOf(real)) }; });
}

/* ---------- muka dinding ---------- */
const onFace = (f, h) => !!h && f.walls.includes(h.w.id) && dot(f.n, h.n) > .5;
// Semua muka bilik, ditambah muka partition (atau dinding tanpa bilik) yang ada titik – supaya setiap titik ada pandangan dinding.
export function elecFaces(p) {
  const F = allFaces(p).slice(); if (!p.elec) return F; const G = graph(p), has = new Set(p.elec.points.filter(q => !isCeil(q)).map(q => q.wall + '|' + q.side)); let k = 0;
  for (const h of G.H) if (has.has(h.w.id + '|' + h.side) && !F.some(f => onFace(f, h))) { const a = at(h, h.lo), b = at(h, h.hi), [s, q] = h.side > 0 ? [a, b] : [b, a]; F.push({ p: s, q, d: h.dir, n: h.n, walls: [h.w.id], len: Math.round(dist(s, q)), label: 'P' + ++k, room: h.room || { name: 'Luar bilik' }, extra: true }); }
  return F;
}
export function pointFace(p, q, F = elecFaces(p)) {
  if (isCeil(q)) return null; const h = graph(p).of(q), f = F.find(g => onFace(g, h)); return f ? { f, s: Math.round(dot(sub(at(h, q.pos), f.p), f.d)) } : null;
}
// Titik dan konduit pada satu muka: s dari kiri, h dari lantai (sama seperti faceItems / openingsOnFace).
// rise > 0 menganjak litar selari untuk paparan sahaja.
export function elecOnFace(p, f, { rise = 0 } = {}) {
  if (!p.elec) return { points: [], conduits: [] };
  const G = graph(p), col = new Map(p.elec.circuits.map(c => [c.id, c])), s = q => dot(sub(q, f.p), f.d), Z = p.height - p.elec.drop;
  const points = p.elec.points.map((pt, i) => ({ pt, no: i + 1 })).filter(q => !isCeil(q.pt) && onFace(f, G.of(q.pt))).map(q => { const z = plate(q.pt); return { ...q, s: Math.round(s(at(G.of(q.pt), q.pt.pos))), h: q.pt.h, w: z.w, hh: z.h, label: label(q.pt), circuit: col.get(q.pt.circuit) || null }; }).sort((a, b) => a.s - b.s);
  const C = routes(p).flatMap(r => r.segs.filter(q => q.wall && (onFace(f, G.key(q.wall + '|' + q.side)) || (q.to && onFace(f, G.of(q.to))))).map(q => ({ circuit: r.circuit, kind: q.kind, s0: s(q.a), h0: q.a[2], s1: s(q.b), h1: q.b[2], ...(q.low && { low: true }) })));
  for (const q of C) if (q.kind === 'tembus') q.s0 = q.s1 = clampN(q.s0, 0, f.len); // satu tanda pada muka ini
  const conduits = []; // gabung larian segaris yang terpecah di sambungan dinding
  for (const q of C.map(q => q.s0 > q.s1 ? { ...q, s0: q.s1, s1: q.s0, h0: q.h1, h1: q.h0 } : q).sort((a, b) => a.s0 - b.s0)) { const m = q.kind === 'mendatar' && conduits.find(c => c.kind === q.kind && c.circuit === q.circuit && Math.abs(c.h0 - q.h0) < 1 && q.s0 <= c.s1 + 1); if (m) m.s1 = Math.max(m.s1, q.s1); else conduits.push(q); }
  if (rise) {
    const ids = p.elec.circuits.filter(c => conduits.some(q => q.circuit === c)), V = conduits.filter(q => q.kind === 'turun'), seen = new Set(), move = [], lvl = v => Math.abs(v - Z) < 1;
    for (const v of V) { if (seen.has(v)) continue; const g = V.filter(q => !seen.has(q) && Math.abs(q.s0 - v.s0) < rise), cs = ids.filter(c => g.some(q => q.circuit === c)); for (const q of g) { seen.add(q); q.ds = (cs.indexOf(q.circuit) - (cs.length - 1) / 2) * rise; move.push([q.circuit, q.s0, q.ds]); } }
    for (const q of conduits) {
      const z = Z - ids.indexOf(q.circuit) * rise; if (lvl(q.h0)) q.h0 = z; if (lvl(q.h1)) q.h1 = z;
      if (q.kind === 'turun') { q.s0 += q.ds; q.s1 = q.s0; delete q.ds; } else if (q.kind === 'mendatar') { const { s0, s1 } = q; for (const [c, u, ds] of move) if (c === q.circuit) { if (Math.abs(s0 - u) < 1) q.s0 = u + ds; if (Math.abs(s1 - u) < 1) q.s1 = u + ds; } }
    }
  }
  return { points, conduits };
}

/* ---------- peraturan kedudukan (dikongsi oleh checks dan autoPoints) ---------- */
const WET = 300, SHOWER = 600, HIGH = 2000; // nilai berhati-hati, boleh diubah; bukan pengganti peraturan
const HARD = it => (!!it.bays && it.type !== 'night') || ['bed', 'fridge', 'hob', 'sink'].includes(defOf(it.type).b), SCREW = ['tv', 'wallcab', 'art', 'mirror', 'hood'];
const SERVE = { soket: ['tv', 'tvcab', 'fridge'], tv: ['tv', 'tvcab'], hood: ['hood'], dapur: ['hob'], pemanas: ['shower'], lampud: ['mirror'] };
const isSoket = k => ['soket', 'soketk', 'tv'].includes(k), isSuis = k => k === 'suis' || k === 'suiswh', hung = it => SCREW.includes(it.type);
const boxGap = (it, q) => { const C = corners(it); return inside(q, C) ? 0 : Math.min(...C.map((a, i) => { const d = sub(C[(i + 1) % 4], a), u = clampN(dot(sub(q, a), d) / (dot(d, d) || 1), 0, 1); return dist(q, [a[0] + d[0] * u, a[1] + d[1] * u]); })); };
function faceInfo(p, f) {
  const G = graph(p), O = openingsOnFace(p, f);
  // pintu yang berayun ke muka ini: daun terbuka menutup dinding di sebelah engsel. e = arah engsel dari tengah pintu
  const doors = O.filter(q => q.o.kind === 'door').map(({ o, s }) => { const w = p.walls.find(v => v.id === o.wall), e = (o.flip ? 1 : -1) * Math.sign(dot(wallDir(w), f.d)), h = s + e * o.w / 2; return { o, s, e, f, into: onFace(f, G.key(w.id + '|' + (o.swing ? -1 : 1))), leaf: swings(o) ? [Math.min(h, h + e * o.w), Math.max(h, h + e * o.w)] : [s, s] }; });
  return { f, O, I: faceItems(p, f), doors };
}
// Masalah untuk titik q pada jarak q.s. others: titik lain pada muka sama { s, h, w, hh, pt }.
function faults(p, X, q, others) {
  const { f, O, I, doors } = X, { w, h: hh } = plate(q), s = q.s, a = s - w / 2, b = s + w / 2, lo = q.h - hh / 2, hi = q.h + hh / 2, out = [], add = (code, x = {}) => out.push({ code, ...x });
  const xy = [f.p[0] + f.d[0] * s, f.p[1] + f.d[1] * s], here = it => !!f.room.inner && inside([it.x, it.y], f.room.inner);
  for (const { o, s: c } of O) if (b > c - o.w / 2 && a < c + o.w / 2) { if (hi > o.sill && lo < o.sill + o.h) add('bukaan', { o }); else if (hi <= o.sill && Math.abs(s - c) < o.w / 2 + 10) add('bawah', { o }); }
  for (const r of others) if (b > r.s - r.w / 2 && a < r.s + r.w / 2 && hi > r.h - r.hh / 2 && lo < r.h + r.hh / 2) add('tindih', { r });
  for (const { it, s0, s1 } of I) if (s > s0 && s < s1 && q.h > it.z && q.h < it.z + it.h && defOf(it.type).b !== 'curtain' && !(SERVE[q.kind] || []).includes(it.type) && (q.kind === 'db' || HARD(it) || hung(it) || (isSuis(q.kind) && it.type !== 'shower'))) add('sorok', { it });
  if (isSoket(q.kind) || isSuis(q.kind)) for (const it of p.items) {
    if (['sink', 'basin'].includes(it.type) && here(it) && q.h > it.z + it.h - 300 && boxGap(it, xy) < WET - .5) add('basah', { it, m: WET });
    if (it.type === 'shower' && here(it)) { if (boxGap(it, xy) < SHOWER) add('basah', { it, m: SHOWER }); else if (isSoket(q.kind)) add('bilikair', { it }); }
  }
  if (q.kind === 'db') { if (q.h > HIGH) add('tinggi'); if (p.items.some(it => it.type === 'shower' && here(it))) add('dbair'); }
  if (isSuis(q.kind) || q.kind === 'db') for (const d of doors) if (d.into && b > d.leaf[0] && a < d.leaf[1] && lo < d.o.h) add('daun', { o: d.o });
  return out;
}

/* ---------- semakan ---------- */
// Setiap amaran: { ids (titik), items (barang), level: 'ralat' | 'amaran' | 'nota', code, msg }. msg dalam bahasa semasa.
export function checks(p) {
  const e = p.elec; if (!e || !e.points.length) return [];
  const out = [], add = (level, code, ids, msg, items = []) => out.push({ level, code, ids, items, msg }), F = elecFaces(p), no = new Map(e.points.map((q, i) => [q.id, i + 1]));
  const nm = q => t('{0} (no. {1})', kindName(q.kind), no.get(q.id)), dbs = e.points.filter(q => q.kind === 'db');
  if (!dbs.length) add('ralat', 'tiadadb', [], t('Belum ada papan agihan (DB). Letak DB dahulu supaya laluan boleh dijana.'));
  if (dbs.length > 1) add('amaran', 'banyakdb', dbs.map(q => q.id), t('Ada lebih daripada satu DB. Semua laluan dikira dari DB pertama.'));
  if (!rooms(p).length) add('nota', 'tiadabilik', [], t('Tiada bilik tertutup. Laluan mengikut dinding yang ada sahaja; semak semula selepas pelan siap.'));
  if (dbs.length) for (const r of routes(p)) if (r.cut.length) add('ralat', 'putus', r.cut, t('{0} titik dalam litar {1} tidak bersambung dengan DB: dindingnya terpisah atau titik berada di luar bilik.', r.cut.length, circuitName(r.circuit)));
  for (const f of F) {
    const X = faceInfo(p, f), E = elecOnFace(p, f), where = t('Dinding {0}', f.label);
    E.points.forEach((q, i) => { for (const z of faults(p, X, { ...q.pt, s: q.s }, E.points.slice(i + 1))) {
      const n = nm(q.pt), id = [q.pt.id], it = z.it && t(z.it.name), I = z.it ? [z.it.id] : [];
      if (z.code === 'bukaan') add('ralat', 'bukaan', id, z.o.kind === 'door' ? t('{0} berada pada pintu ({1}). Alihkan.', n, where) : t('{0} berada pada tingkap ({1}). Alihkan.', n, where));
      if (z.code === 'bawah') add('nota', 'bawah', id, t('{0} di bawah tingkap ({1}): paip turun di sebelah tingkap, kemudian mendatar pada tinggi titik. Lebih kemas jika titik dialih ke sebelah tingkap.', n, where));
      if (z.code === 'tindih') add('ralat', 'tindih', [q.pt.id, z.r.pt.id], t('{0} bertindih dengan {1} ({2}).', n, nm(z.r.pt), where));
      if (z.code === 'sorok') add('amaran', q.pt.kind === 'db' ? 'dbsorok' : 'sorok', id, t('{0} terlindung di belakang {1} ({2}). Susah dicapai untuk baiki.', n, it, where), I);
      if (z.code === 'basah') add('amaran', 'basah', id, t('{0} kurang {1} mm dari {2}. Jauhkan dari air.', n, z.m, it), I);
      if (z.code === 'bilikair') add('amaran', 'basah', id, t('{0} berada dalam bilik yang ada shower. Pindahkan ke luar, atau sahkan dengan wireman berdaftar.', n), I);
      if (z.code === 'tinggi') add('amaran', 'dbtinggi', id, t('DB lebih tinggi daripada {0} mm. Susah dicapai tanpa tangga.', HIGH));
      if (z.code === 'dbair') add('amaran', 'dbair', id, t('DB berada dalam bilik yang ada shower. Pindahkan ke tempat kering.'));
      if (z.code === 'daun') add('amaran', 'daun', id, t('{0} akan terlindung di belakang daun pintu bila pintu dibuka ({1}).', n, where));
    } });
    // paip di belakang benda yang akan diskru pada dinding
    for (const { it, s0, s1 } of X.I) if (hung(it)) {
      const top = it.z + it.h, hit = E.conduits.filter(c => c.kind === 'turun' ? c.s0 > s0 - 20 && c.s0 < s1 + 20 && Math.min(c.h0, c.h1) < top - 1 && Math.max(c.h0, c.h1) > it.z + 1 : c.kind === 'mendatar' && c.s1 > s0 && c.s0 < s1 && c.h0 > it.z && c.h0 < top + 1); if (!hit.length) continue;
      const list = (k, v) => [...new Set(hit.filter(c => c.kind === k).map(c => Math.round(c[v])))], ss = list('turun', 's0'), hh = list('mendatar', 'h0');
      const text = [ss.length && t('garis menegak {0} mm dari kiri', ss.join(', ')), hh.length && t('garis mendatar {0} mm dari lantai', hh.join(', '))].filter(Boolean).join(t(' dan '));
      add('nota', 'gerudi', E.points.filter(q => ss.some(s => Math.abs(q.s - s) < 2)).map(q => q.pt.id), t('Ada paip di belakang {0} ({1}). Jangan gerudi pada {2}.', t(it.name), where, text), [it.id]);
    }
  }
  const C = e.points.filter(isCeil);
  C.forEach((q, i) => { if (rooms(p).length && !pointRoom(p, q)) add('amaran', 'luar', [q.id], t('{0} berada di luar bilik.', nm(q))); for (const r of C.slice(i + 1)) if (dist([q.x, q.y], [r.x, r.y]) < (KINDS[q.kind].w + KINDS[r.kind].w) / 2) add('amaran', 'tindih', [q.id, r.id], t('{0} terlalu dekat dengan {1}.', nm(q), nm(r))); });
  const free = e.points.filter(q => q.kind !== 'db' && !q.circuit); if (free.length) add('amaran', 'tiadalitar', free.map(q => q.id), t('{0} titik belum ada litar, jadi laluannya tidak dilukis.', free.length));
  for (const q of e.points) if (q.kind === 'suis' && !lampsOf(p, q).length) add('nota', 'suiskosong', [q.id], t('{0} tiada lampu untuk dikawal dalam bilik ini.', nm(q)));
  return out;
}
// Lampu/kipas yang dikawal satu suis: senarai ctl jika ditetapkan; jika tidak, semua lampu bilik itu yang tiada suis khusus.
export function lampsOf(p, q) {
  const L = p.elec.points.filter(l => KINDS[l.kind].lamp); if (q.ctl?.length) return L.filter(l => q.ctl.includes(l.id));
  const r = pointRoom(p, q), taken = new Set(p.elec.points.flatMap(l => l.ctl || [])); return r ? L.filter(l => !taken.has(l.id) && pointRoom(p, l) === r) : [];
}

/* ---------- cadangan automatik ---------- */
// Pulangkan elec baru (tidak mengubah p). Hanya titik permulaan; designer dan wireman ubah selepas itu.
export function autoPoints(p) {
  const e = { drop: p.elec?.drop || DROP, circuits: [], points: [] }, tmp = { ...p, elec: e }, R = rooms(p), info = new Map(allFaces(p).map(f => [f, faceInfo(p, f)])), pts = new Map([...info.keys()].map(f => [f, []])), Z = p.height - e.drop;
  const cir = name => { let c = e.circuits.find(q => q.name === name); if (!c) e.circuits.push(c = { id: uid(), name, color: COLORS[0] }); return c.id; };
  const own = (name, room) => { const n = `${name} – ${room}`; let k = n, i = 2; while (e.circuits.some(c => c.name === k)) k = `${n} – ${i++}`; return cir(k); }; // litar khas untuk satu titik
  const inRoom = (it, r) => inside([it.x, it.y], r.inner), wet = r => /bilik air|tandas|toilet|bath|mandi/i.test(r.name) || p.items.some(it => ['shower', 'toilet'].includes(it.type) && inRoom(it, r));
  // cari tempat bebas terdekat dengan s; dir = arah dicuba dahulu; room = lebar kosong yang diperlukan (unit aircond)
  const put = (kind, f, s, x = {}) => {
    const X = info.get(f), P = pts.get(f), q = newPoint(kind, x, x.circuit || ''), { w, h: hh } = plate(q), half = (x.room || w) / 2; q.h = Math.round(Math.min(q.h, Z - 60));
    const ok = (u, strict) => u - half >= 40 && u + half <= f.len - 40 && !faults(tmp, X, { ...q, s: u }, P.map(r => ({ ...r, w: r.w + 40, hh: r.hh + 40 }))).length
      && !P.some(r => (r.pt.kind === 'db' || kind === 'db') && Math.abs(r.s - u) < (r.w + w) / 2 + 60) // tiada paip lain di belakang DB
      && !X.O.some(({ o, s: c }) => Math.abs(c - u) < o.w / 2 + half + 40 && q.h + 150 > o.sill && q.h - 150 < o.sill + o.h)
      && !X.I.some(({ it, s0, s1 }) => HARD(it) && !(SERVE[kind] || []).includes(it.type) && u + w / 2 + 20 > s0 && u - w / 2 - 20 < s1 && q.h + hh / 2 > it.z && q.h - hh / 2 < it.z + it.h) // seluruh plat bebas
      && !(x.room && X.I.some(({ it, s0, s1 }) => u + half > s0 && u - half < s1 && it.z + it.h > q.h - 200))
      && !(['soketk', 'dapur'].includes(kind) && X.I.some(({ it, s0, s1 }) => it.type === 'hob' && u > s0 - 100 && u < s1 + 100))
      && !(strict && X.I.some(({ it, s0, s1 }) => hung(it) && u > s0 - 40 && u < s1 + 40 && it.z + it.h > q.h && it.z < Z));
    for (const strict of [true, false]) for (let d = 0; d <= (x.max ?? 2500); d += 50) for (const g of d ? [x.dir || 1, -(x.dir || 1)] : [1]) {
      const u = Math.round(s + d * g); if (!ok(u, strict)) continue;
      const xy = [f.p[0] + f.d[0] * u, f.p[1] + f.d[1] * u], v = p.walls.find(a => { if (!f.walls.includes(a.id)) return false; const m = dot(sub(xy, a.a), wallDir(a)); return m >= -.5 && m <= wallLen(a) + .5; }); if (!v) continue;
      const dv = wallDir(v); Object.assign(q, { wall: v.id, side: dot([-dv[1], dv[0]], f.n) > 0 ? 1 : -1, pos: Math.round(dot(sub(xy, v.a), dv)) }); const h = graph(p).of(q); if (q.pos < h.lo + (h.softLo ? 0 : w / 2) || q.pos > h.hi - (h.softHi ? 0 : w / 2)) continue; /* hujung partition di sini */ e.points.push(q); P.push({ pt: q, s: u, h: q.h, w, hh }); return q;
    }
    return null;
  };
  const faceFor = it => [...info].flatMap(([f, X]) => X.I.filter(q => q.it === it).map(q => ({ f, ...q }))).sort((a, b) => b.front - a.front || Math.abs(a.k) - Math.abs(b.k))[0];
  const LP = 'Lampu & kipas', SK = 'Soket', KD = 'Soket dapur', lamps = new Map();
  // 1. lampu: guna lampu dalam rekaan; kalau tiada, satu di tengah bilik
  for (const r of R) {
    const L = p.items.filter(it => ['pendant', 'downlight'].includes(it.type) && inRoom(it, r)).map(it => ({ x: it.x, y: it.y, note: it.name })); if (!L.length) L.push({ x: r.c[0], y: r.c[1] });
    lamps.set(r, L.map(q => newPoint('lampu', q, cir(LP)))); e.points.push(...lamps.get(r));
  }
  // 2. suis di sebelah pembuka pintu. Pintu antara dua bilik memberi suis kepada bilik yang lebih kecil (yang dimasuki).
  const doors = p.openings.filter(o => o.kind === 'door').map(o => [...info.values()].flatMap(X => X.doors.filter(d => d.o === o)).sort((a, b) => a.f.room.area - b.f.room.area)).filter(S => S.length), lit = new Set(), front = d => /tamu|living|masuk|foyer/i.test(d.f.room.name);
  const main = doors.filter(S => S.length === 1 && !wet(S[0].f.room)).sort(([a], [b]) => front(b) - front(a) || b.f.room.area - a.f.room.area)[0];
  const beside = (kind, d, x) => put(kind, d.f, d.s - d.e * (d.o.w / 2 + 150), { dir: -d.e, max: 1500, ...x });
  const lampSw = (d, r, x) => { const q = beside('suis', d, { gang: clampN(lamps.get(r).length, 1, 4), circuit: cir(LP), ...x }); if (q) lit.add(r); return q; };
  for (const S of main ? [main, ...doors.filter(q => q !== main)] : doors) {
    const r = S[0].f.room; if (lit.has(r)) continue;
    if (wet(r) && S[1]) { const q = lampSw(S[1], r, { note: r.name }); if (q) q.ctl = lamps.get(r).map(l => l.id); } else lampSw(S[0], r); // bilik air: suis di luar
  }
  for (const r of R) if (!lit.has(r)) { const d = doors.flat().find(q => q.f.room === r); if (!(d && lampSw(d, r))) put('suis', r.faces[0], 300, { circuit: cir(LP) }); }
  // 3. DB dekat pintu masuk
  const m = main?.[0]; for (const [f, s, dir] of [...(m ? [[m.f, m.s - m.e * (m.o.w / 2 + 500), -m.e]] : []), ...R.filter(r => !wet(r)).flatMap(r => r.faces.map(f => [f, 400, 1]))]) if (put('db', f, s, { dir, max: f.len })) break;
  // 4. titik ikut perabot
  const near = (kind, a, x) => put(kind, a.f, a.s1 + 120, { dir: 1, max: 500, ...x }) || put(kind, a.f, a.s0 - 120, { dir: -1, max: 500, ...x });
  for (const it of p.items) {
    const r = R.find(q => inRoom(it, q)), a = r && faceFor(it), b = defOf(it.type).b, top = it.z + it.h, note = it.name; if (!r) continue;
    if (it.type === 'floorlamp') { const k = f => dot(sub([it.x, it.y], f.p), f.n), f = r.faces.filter(q => { const u = dot(sub([it.x, it.y], q.p), q.d); return u >= 0 && u <= q.len; }).sort((u, v) => k(u) - k(v))[0]; if (f) put('soket', f, dot(sub([it.x, it.y], f.p), f.d), { gang: 1, circuit: cir(SK), note }); }
    if (!a) continue; const { f, s0, s1 } = a, mid = (s0 + s1) / 2;
    if (b === 'bed') for (const g of [-1, 1]) { const u = g < 0 ? s0 - 225 : s1 + 225, n = info.get(f).I.find(q => q.it.type === 'night' && u > q.s0 && u < q.s1); put('soket', f, u, { h: n ? n.it.z + n.it.h + 150 : 650, dir: g, max: 400, circuit: cir(SK), note }); }
    if (b === 'tv') { const low = info.get(f).I.find(q => q.it.type === 'tvcab' && q.s0 < s1 && q.s1 > s0), h = low ? low.it.z + low.it.h + 150 : 400; near('soket', a, { h, circuit: cir(SK), note }); near('tv', a, { h, circuit: cir('TV / data'), note }); }
    if (b === 'desk') put('soket', f, mid, { h: top + 150, circuit: cir(SK), note });
    if (it.type === 'basecab') { const n = Math.max(1, Math.round(it.w / 1200)); for (let i = 0; i < n; i++) put('soketk', f, s0 + (s1 - s0) * (i + .5) / n, { h: top + 240, max: it.w / n / 2, circuit: cir(KD) }); }
    if (b === 'fridge') near('soketk', a, { gang: 1, circuit: cir(KD), note }) || put('soketk', f, mid, { h: top + 150, gang: 1, max: 300, circuit: cir(KD), note });
    if (b === 'hob') { const q = near('dapur', a, { note: 'Jika dapur elektrik' }); if (q) q.circuit = own('Dapur elektrik', r.name); }
    if (b === 'hood') put('hood', f, mid, { h: top + 80, max: 400, circuit: cir(KD), note });
  }
  // 5. aircond (bilik tidur & ruang tamu; dinding luar dahulu) dan pemanas air  6. sekurang-kurangnya dua soket setiap bilik kering
  const outer = f => !R.some(r => inside([(f.p[0] + f.q[0]) / 2 - f.n[0] * 400, (f.p[1] + f.q[1]) / 2 - f.n[1] * 400], r.poly)), long = r => [...r.faces].sort((a, b) => b.len - a.len), bedOn = f => info.get(f).I.some(q => defOf(q.it.type).b === 'bed' && q.front); // elak unit di atas kepala katil
  for (const r of R) {
    if (wet(r)) {
      const sh = p.items.find(it => it.type === 'shower' && inRoom(it, r)), a = sh && faceFor(sh), f = a?.f || long(r).find(q => !openingsOnFace(p, q).length), q = f && put('pemanas', f, a ? (a.s0 + a.s1) / 2 : f.len / 2); if (!q) continue;
      q.circuit = own('Pemanas air', r.name); const z = doors.find(S => S.some(d => d.f.room === r))?.find(d => d.f.room !== r); if (z) beside('suiswh', z, { circuit: q.circuit, note: r.name }); continue;
    }
    if (/tidur|bedroom|tamu|living/i.test(r.name) || p.items.some(it => defOf(it.type).b === 'bed' && inRoom(it, r))) for (const f of long(r).sort((a, b) => outer(b) - outer(a) || bedOn(a) - bedOn(b))) { const q = put('aircond', f, f.len / 2, { room: 900, max: f.len / 2 }); if (q) { q.circuit = own('Aircond', r.name); break; } }
    const n = f => pts.get(f).filter(q => isSoket(q.pt.kind)).length; let have = e.points.filter(q => (q.kind === 'soket' || q.kind === 'soketk') && pointRoom(p, q) === r).length;
    for (const f of long(r).sort((a, b) => n(a) - n(b))) if (have < 2 && put('soket', f, 400, { circuit: cir(SK) })) have++;
  }
  e.circuits = e.circuits.filter(c => e.points.some(q => q.circuit === c.id)).map((c, i) => ({ ...c, color: COLORS[i % COLORS.length] }));
  return cleanElec(tmp);
}

/* ---------- jadual ---------- */
// Baris dan tajuk sedia dipapar dalam bahasa semasa. place: jarak dari kiri dinding, atau dua jarak ke dinding untuk titik siling.
export function schedule(p) {
  const heads = { points: ['No.', 'Kod', 'Titik', 'Bilik', 'Kedudukan (mm)', 'Tinggi (mm)', 'Litar', 'Mengawal no.', 'Nota'].map(h => t(h)), circuits: ['Litar', 'Bilangan titik', 'Anggaran laluan (mm)', 'Dengan elaun (mm)'].map(h => t(h)) };
  const e = p.elec; if (!e) return { heads, points: [], circuits: [], elaun: ELAUN, note: '' };
  const F = elecFaces(p), cn = new Map(e.circuits.map(c => [c.id, c])), R = new Map(routes(p).map(r => [r.circuit.id, r])), no = new Map(e.points.map((q, i) => [q.id, i + 1]));
  const points = e.points.map((q, i) => {
    const r = pointRoom(p, q), a = pointFace(p, q, F), c = cn.get(q.circuit); let place = t('Di luar bilik');
    if (a) place = t('Dinding {0}: {1} dari kiri', a.f.label, a.s);
    else if (r) { const g = wallGaps(p, { x: q.x, y: q.y, rot: 0, w: 0, d: 0 }).sort((u, v) => u.gap - v.gap), b = g.find(z => Math.abs(dot(z.f.d, g[0].f.d)) < .7); place = [g[0], b].filter(Boolean).map(z => `${z.f.label}: ${z.gap}`).join('  ·  ') || t('Siling'); }
    return { no: i + 1, id: q.id, label: label(q), name: pointName(q), room: r ? numbered(r.name) : '–', place, h: isCeil(q) ? t('Siling') : q.h, circuit: c ? circuitName(c) : q.kind === 'db' ? '–' : t('Belum ditetapkan'), color: c?.color || null, kawal: q.kind === 'suis' ? lampsOf(p, q).map(l => no.get(l.id)) : [], note: t(q.note) };
  });
  const circuits = e.circuits.map(c => { const len = R.get(c.id)?.length || 0; return { id: c.id, name: circuitName(c), color: c.color, count: e.points.filter(q => q.circuit === c.id && q.kind !== 'db').length, length: len, total: Math.ceil(len * (1 + ELAUN) / 100) * 100, cut: R.get(c.id)?.cut.length || 0 }; });
  return { heads, points, circuits, elaun: ELAUN, note: t('Panjang ialah anggaran laluan konduit ditambah {0}% untuk sisa dan selekoh, bukan panjang kabel. Saiz kabel, MCB dan beban ditentukan oleh wireman berdaftar.', ELAUN * 100) };
}

addEN({
  'Papan agihan (DB)': 'Distribution board (DB)', 'Suis lampu': 'Light switch', 'Suis lampu {0} gang': '{0}-gang light switch', 'Suis pemanas air': 'Water heater switch', 'Soket 13A': '13A socket outlet', 'Soket 13A {0} gang': '{0}-gang 13A socket outlet',
  'Soket kaunter': 'Countertop 13A socket outlet', 'Soket kaunter {0} gang': '{0}-gang countertop 13A socket outlet', 'Titik TV / data': 'TV / data point', 'Titik aircond': 'Air-cond point', 'Titik pemanas air': 'Water heater point',
  'Isolator dapur elektrik': 'Electric cooker isolator', 'Titik hood': 'Cooker hood point', 'Lampu dinding': 'Wall light', 'Lampu siling': 'Ceiling light', 'Kipas siling': 'Ceiling fan',
  'Lampu & kipas': 'Lights & fans', 'Soket': '13A sockets', 'Soket dapur': 'Kitchen sockets', 'TV / data': 'TV / data', 'Aircond': 'Air-cond', 'Pemanas air': 'Water heater', 'Dapur elektrik': 'Electric cooker', 'Jika dapur elektrik': 'If the cooker is electric',
  'Litar {0}': 'Circuit {0}', 'Bilik {0}': 'Room {0}', '{0} (no. {1})': '{0} (no. {1})', 'Dinding {0}': 'Wall {0}', 'Dinding {0}: {1} dari kiri': 'Wall {0}: {1} from left', 'Luar bilik': 'Outside', 'Di luar bilik': 'Outside room', 'Siling': 'Ceiling', 'Belum ditetapkan': 'Not assigned', ' dan ': ' and ',
  'No.': 'No.', 'Kod': 'Code', 'Titik': 'Point', 'Bilik': 'Room', 'Kedudukan (mm)': 'Position (mm)', 'Tinggi (mm)': 'Height (mm)', 'Litar': 'Circuit', 'Mengawal no.': 'Controls no.', 'Nota': 'Notes', 'Bilangan titik': 'No. of points', 'Anggaran laluan (mm)': 'Estimated run (mm)', 'Dengan elaun (mm)': 'With allowance (mm)',
  'Belum ada papan agihan (DB). Letak DB dahulu supaya laluan boleh dijana.': 'No distribution board (DB) yet. Place the DB first so the routes can be generated.',
  'Ada lebih daripada satu DB. Semua laluan dikira dari DB pertama.': 'There is more than one DB. All routes start from the first one.',
  'Tiada bilik tertutup. Laluan mengikut dinding yang ada sahaja; semak semula selepas pelan siap.': 'No enclosed room. Routes only follow the walls that exist; check again once the plan is complete.',
  '{0} titik dalam litar {1} tidak bersambung dengan DB: dindingnya terpisah atau titik berada di luar bilik.': 'Points not connected to the DB in circuit {1}: {0}. Their wall is separate, or they are outside any room.',
  '{0} berada pada pintu ({1}). Alihkan.': '{0} is on a door ({1}). Move it.', '{0} berada pada tingkap ({1}). Alihkan.': '{0} is on a window ({1}). Move it.',
  '{0} di bawah tingkap ({1}): paip turun di sebelah tingkap, kemudian mendatar pada tinggi titik. Lebih kemas jika titik dialih ke sebelah tingkap.': '{0} is below a window ({1}): the conduit drops beside the window, then runs level with the point. Moving the point beside the window is tidier.',
  '{0} bertindih dengan {1} ({2}).': '{0} overlaps {1} ({2}).', '{0} terlindung di belakang {1} ({2}). Susah dicapai untuk baiki.': '{0} is hidden behind {1} ({2}). Hard to reach for repairs.',
  '{0} kurang {1} mm dari {2}. Jauhkan dari air.': '{0} is less than {1} mm from {2}. Keep it away from water.', '{0} berada dalam bilik yang ada shower. Pindahkan ke luar, atau sahkan dengan wireman berdaftar.': '{0} is in a room with a shower. Move it outside, or confirm with a registered wireman.',
  'DB lebih tinggi daripada {0} mm. Susah dicapai tanpa tangga.': 'The DB is higher than {0} mm. Hard to reach without a ladder.', 'DB berada dalam bilik yang ada shower. Pindahkan ke tempat kering.': 'The DB is in a room with a shower. Move it somewhere dry.',
  '{0} akan terlindung di belakang daun pintu bila pintu dibuka ({1}).': '{0} will be hidden behind the door when it is open ({1}).',
  'garis menegak {0} mm dari kiri': 'the vertical line {0} mm from the left', 'garis mendatar {0} mm dari lantai': 'the horizontal line {0} mm above the floor', 'Ada paip di belakang {0} ({1}). Jangan gerudi pada {2}.': 'There is conduit behind {0} ({1}). Do not drill on {2}.',
  '{0} berada di luar bilik.': '{0} is outside any room.', '{0} terlalu dekat dengan {1}.': '{0} is too close to {1}.', '{0} titik belum ada litar, jadi laluannya tidak dilukis.': 'Points without a circuit: {0}. Their routes are not drawn.', '{0} tiada lampu untuk dikawal dalam bilik ini.': '{0} has no light to control in this room.',
  'Panjang ialah anggaran laluan konduit ditambah {0}% untuk sisa dan selekoh, bukan panjang kabel. Saiz kabel, MCB dan beban ditentukan oleh wireman berdaftar.': 'Length is the estimated conduit run plus {0}% for offcuts and bends, not cable length. Cable size, MCBs and loads are decided by the registered wireman.',
});
