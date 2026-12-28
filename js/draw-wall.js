// Pandangan dinding pada kertas, dilihat dari dalam bilik. Dikongsi oleh pandangan dinding dan pandangan wiring.
import { doorName, doorStyle, oneSided, swings } from './doors.js';
import { rooms, openingsOnFace, faceItems, wallDir, corners, inside } from './model.js';
import { defOf, nameOf } from './catalog.js';
import { t as tr, addEN } from './i18n.js';
import { INK, DIM, SOFT, DASH, HALF, MX, PW, freeSpot, tw, wrap, square, pick, levels, placeTag, pairSheets } from './draw-kit.js';
import { stubs } from './draw-plan.js';
import { hinge, drawCabinet } from './draw-cabinet.js';
import { wallFinish, finishNote, gridNote, drawSkin, LOW } from './draw-finish.js';

const KW = 62; // lebar satu lajur petunjuk
addEN({
  'Pandangan dinding {0}': 'Wall elevation {0}',
  'Dinding {0}': 'Wall {0}',
  Tingkap: 'Window',
  Pintu: 'Door',
  'buka ke dalam': 'opens in',
  'buka ke luar': 'opens out',
  'dari lantai {0}': '{0} above floor',
  'nampak sisi': 'side view',
  'serong, lihat pelan': 'angled, see plan',
  'Tiada barang pada dinding ini': 'No items on this wall',
});
const dot = (a, b) => a[0] * b[0] + a[1] * b[1],
  overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);

/* ---------- data ---------- */
// Barang pada muka f. a, b = kiri dan kanan; z0, z1 = bawah dan atas; out = jarak menonjol dari dinding.
function wallItem(p, f, { it, s0, s1, front }) {
  const deg = it.rot - (Math.atan2(f.d[1], f.d[0]) * 180) / Math.PI,
    t = ((deg % 90) + 90) % 90;
  const slant = Math.min(t, 90 - t) > 1; // serong: lebar pada dinding bukan lebar sebenar
  const clip = v => Math.max(0, Math.min(f.len, v)),
    a = clip(s0),
    b = clip(s1),
    def = defOf(it.type);
  return {
    it,
    n: p.items.indexOf(it) + 1,
    a,
    b,
    z0: it.z,
    z1: it.z + it.h,
    slant,
    thin: def.b === 'curtain',
    up: !!def.hang || it.z >= 700,
    out: Math.max(...corners(it).map(q => dot([q[0] - f.p[0], q[1] - f.p[1]], f.n))),
    whole: front && !slant && it.bays && Math.abs(a - s0) < 4 && Math.abs(b - s1) < 4,
    side: !front && !slant && Math.abs(Math.sin((deg * Math.PI) / 180)) > 0.7,
  };
}
function wallOpening(p, f, { o, s }) {
  const d = wallDir(p.walls.find(q => q.id === o.wall)),
    v = o.swing ? -1 : 1;
  return {
    o,
    a: s - o.w / 2,
    b: s + o.w / 2,
    z0: o.sill,
    z1: o.sill + o.h,
    up: o.kind === 'window' && o.sill >= 700,
    left: dot(d, f.d) > 0 !== o.flip,
    inward: dot([-d[1] * v, d[0] * v], f.n) > 0,
  };
}
function keyEntry({ it, n, side, slant }) {
  const info = [
    `${it.w} × ${it.h} × ${it.d}`,
    it.z && tr('dari lantai {0}', it.z),
    side ? tr('nampak sisi') : slant && tr('serong, lihat pelan'),
  ];
  return { n, name: nameOf(it.name), info: info.filter(Boolean).join(' · ') };
}
// Semua yang nampak pada muka f. low/high = titik rantaian bawah/atas (dari kiri); vi/vo = rantaian tinggi kanan/kiri (dari lantai).
// Pemanggil boleh tambah titik dan petunjuk sendiri sebelum wallLayout. items = false: barang dilukis tetapi tidak diukur.
export function wallData(p, f, items = true) {
  const I = faceItems(p, f)
    .filter(q => q.front || q.s1 - q.s0 >= 150)
    .map(q => wallItem(p, f, q))
    .sort((a, b) => a.out - b.out);
  const O = openingsOnFace(p, f).map(q => wallOpening(p, f, q)),
    S = stubs(p, f),
    E = items ? I.filter(q => !q.slant) : [];
  const ends = L => L.flatMap(q => [q.a, q.b]),
    heights = L => L.flatMap(q => [q.z0, q.z1]),
    all = [...E, ...O];
  const key = items ? [...I].sort((a, b) => a.n - b.n).map(keyEntry) : [];
  return {
    p,
    f,
    len: f.len,
    ht: p.height,
    I,
    O,
    S,
    key,
    vi: heights(E),
    vo: heights(O),
    low: [...ends(all.filter(q => !q.up)), ...S.flat()],
    high: ends(all.filter(q => q.up)),
  };
}
// Susun petunjuk dalam lajur setinggi H; pulangkan bilangan lajur.
function keyCols(key, H) {
  let c = 0,
    y = 0;
  for (const k of key) {
    k.L = wrap(k.name, 2.8, KW - 9, 1);
    k.M = wrap(k.info, 2.5, KW - 9);
    const h = k.L.length * 3.3 + k.M.length * 3.1 + 2;
    if (y && y + h > H) {
      c++;
      y = 0;
    }
    k.c = c;
    k.y = y;
    y += h;
  }
  return c + 1;
}
// Skala dan kedudukan. x(mm dari kiri) dan y(mm dari lantai) memberi mm kertas. pad = ruang tambahan { t, r } di atas dan kanan.
export function wallLayout(D, X0, Y0, W, H, pad = { t: 0, r: 0 }) {
  const { len, ht, key } = D,
    cols = keyCols(key, H - 12),
    depth = (v, m, s) => (v.length ? levels([0, m, ...v], s).depth : 0);
  const margins = s => ({
    l: depth(D.vo, ht, s) + 7.6,
    r: depth(D.vi, ht, s) + 3 + pad.r,
    t: depth(D.high, len, s) + 10 + pad.t,
    b: depth(D.low, len, s) + 8.5,
  });
  const s = pick(s => {
    const m = margins(s);
    return m.l + len / s + m.r + 5 + cols * KW <= W && m.t + ht / s + m.b <= H;
  });
  const m = margins(s),
    X = X0 + m.l,
    Y = Y0 + m.t + ht / s;
  return { ...D, s, X0, Y0, x: v => X + v / s, y: v => Y - v / s, kx: X + len / s + m.r + 5 };
}

/* ---------- lukisan ---------- */
function openingNote(P, { x, y, s }, { o, a, b, z0, z1, inward }) {
  const window = o.kind === 'window',
    L = [tr(window ? 'Tingkap' : doorName(o)), `${o.w} × ${o.h}`],
    cy = y((z0 + z1) / 2) + (window ? 0 : (o.h / s) * 0.28);
  if (swings(o) || doorStyle(o) === 'lipat') L.push(tr(inward ? 'buka ke dalam' : 'buka ke luar'));
  L.forEach((t, i) => {
    if (tw(t, 2.4) < o.w / s - 1) P.note(x((a + b) / 2), cy + (i - (L.length - 1) / 2) * 3 + 0.9, t, 2.4, { a: 'middle', c: SOFT });
  });
}
// Pintu bukan berengsel: garis panel; gelangsar dengan anak panah arah gerak.
function doorFace(P, { x, y }, { o, a, b, z0, z1 }) {
  const n = { gelangsar: 2, lipat: oneSided(o) ? 2 : 4 }[doorStyle(o)] || 1;
  for (let i = 1; i < n; i++) P.line(x(a + (o.w * i) / n), y(z0), x(a + (o.w * i) / n), y(z1), 0.2);
  if (doorStyle(o) !== 'gelangsar') return;
  const h = y(z0 + 1100);
  for (const [from, to] of [
    [a + o.w * 0.15, a + o.w * 0.35],
    [b - o.w * 0.15, b - o.w * 0.35],
  ]) {
    const k = Math.sign(to - from);
    P.line(x(from), h, x(to), h, 0.2);
    for (const v of [-1, 1]) P.line(x(to), h, x(to) - k * 1.4, h + v * 0.8, 0.2);
  }
}
// Dinding, pintu, tingkap dan sekatan sahaja. sub = teks tambahan selepas nama bilik.
export function wallFrame(P, C, sub = '') {
  const { f, len, ht, I, O, S, s, x, y, X0, Y0 } = C,
    title = tr('Dinding {0}', f.label);
  P.text(X0, Y0 + 4, title, 4.4, { b: 1, c: DIM });
  P.text(X0 + tw(title, 4.4, 1) + 4, Y0 + 4, `${nameOf(f.room.name)}${sub} · 1:${s}`, 3);
  P.rect(x(0), y(ht), len / s, ht / s, 0.45);
  for (const q of O) {
    const { o, a, b, z0, z1, left } = q,
      window = o.kind === 'window',
      c = x((a + b) / 2);
    P.rect(x(a), y(z1), o.w / s, o.h / s, 0.3, INK, window ? '#eaf3f6' : '#ffffff');
    if (window) P.line(c, y(z0), c, y(z1));
    else if (!swings(o)) doorFace(P, C, q);
    else {
      hinge(P, x(a), y(z1), o.w / s, o.h / s, left);
      P.circle(x(left ? b - 70 : a + 70), y(z0 + 1000), 0.5, 0.25);
    }
    if (!I.some(i => !i.thin && overlap(i.a, i.b, a, b) > 50 && overlap(i.z0, i.z1, z0, z1) > 50)) openingNote(P, C, q);
  }
  for (const [a, b] of S) P.rect(x(a), y(ht), (b - a) / s, ht / s, 0.2, INK, '#c9cace');
  P.line(x(0) - 3, y(0), x(len) + 3, y(0), 0.7);
}
// Lebar setiap bahagian di atas kabinet, jika ada ruang; kalau tiada, lebar ada pada butiran kabinet.
function bayChain(P, { I, O, ht, s, x, y }, q, bays) {
  const v = [...bays.map(b => q.a + b.x), q.a + q.it.w],
    over = o => o !== q && !o.thin && o.z1 > q.z1 + 5 && overlap(o.a, o.b, q.a, q.b) > 5;
  const room = Math.min(ht - q.z1, ...[...I, ...O].filter(over).map(o => Math.max(0, o.z0 - q.z1))) / s;
  if (levels(v, s).depth <= room) P.chain(v, v => [x(v), y(q.z1)], [0, -1], 0, s);
}
export function wallItems(P, C, ghost) {
  const { I, O, ht, s, x, y, len } = C,
    loose = q => q.thin || q.slant;
  const rect = (q, ...a) => P.rect(x(q.a), y(q.z1), (q.b - q.a) / s, (q.z1 - q.z0) / s, ...a);
  const hits = (p, q) => overlap(p.a, p.b, q.a, q.b) > 5 && overlap(p.z0, p.z1, q.z0, q.z1) > 5;
  for (const q of I) {
    if (q.whole) {
      const bays = drawCabinet(P, q.it, x(q.a), y(q.it.z), s, false, ghost);
      if (bays.length > 1 && !ghost) bayChain(P, C, q, bays);
    } else if (loose(q))
      rect(q, 0.25, ghost || SOFT, undefined, [1.5, 1]); // langsir dan barang serong: garis luar sahaja
    else rect(q, 0.25, ghost || INK, '#ffffff');
  }
  // apa yang terlindung di belakang barang lain ditunjuk dengan garis putus-putus
  I.forEach((q, i) => {
    if (I.slice(i + 1).some(o => !loose(o) && hits(o, q))) rect(q, 0.15, ghost || SOFT, undefined, DASH);
  });
  for (const o of O) if (I.some(q => !loose(q) && hits(q, o))) rect(o, 0.15, SOFT, undefined, DASH);
  P.rect(x(0), y(ht), len / s, ht / s, 0.45);
  P.line(x(0) - 3, y(0), x(len) + 3, y(0), 0.7); // garisan dinding di atas barang
}
// Rantaian ukuran di empat sisi dan petunjuk di kanan.
export function wallDims(P, { len, ht, low, high, vi, vo, key, s, x, y, kx, Y0 }, empty = tr('Tiada barang pada dinding ini')) {
  let g = low.length ? P.chain([0, len, ...low], v => [x(v), y(0)], [0, 1], 1.5, s) : 1.5;
  P.dim([x(0), y(0)], [x(len), y(0)], [0, 1], g, len);
  if (high.length) P.chain([0, len, ...high], v => [x(v), y(ht)], [0, -1], 1, s);
  g = vo.length ? P.chain([0, ht, ...vo], v => [x(0), y(v)], [-1, 0], 1, s) : 1;
  P.dim([x(0), y(0)], [x(0), y(ht)], [-1, 0], g, ht);
  if (vi.length) P.chain([0, ht, ...vi], v => [x(len), y(v)], [1, 0], 1, s);
  for (const k of key) {
    const a = kx + k.c * KW,
      b = Y0 + 11 + k.y;
    P.tag(a + 2.6, b + 0.6, k.n);
    k.L.forEach((t, i) => P.text(a + 7, b + i * 3.3, t, 2.8, { b: 1 }));
    k.M.forEach((t, i) => P.text(a + 7, b + k.L.length * 3.3 + i * 3.1, t, 2.5));
  }
  if (!key.length) P.text(kx, Y0 + 11, empty, 2.8, { c: SOFT });
}
// Untuk placeTag: nombor disukai di dalam dinding.
export function inWall({ x, y, len, ht }, half = 2.6) {
  const R = [
    [x(0), y(ht)],
    [x(len), y(ht)],
    [x(len), y(0)],
    [x(0), y(0)],
  ];
  return c => square(c, half).every(z => inside(z, R));
}
const outline = ({ x, y }, a, b, z0, z1) => [
  [x(a), y(z1)],
  [x(b), y(z1)],
  [x(b), y(z0)],
  [x(a), y(z0)],
];
// Aras siling yang turun, ditulis di tempat kosong di bawah garisnya; tingginya juga ada pada rantaian kiri.
function ceilingLabel(P, C, low) {
  const things = [...C.I, ...C.O].map(q => outline(C, q.a, q.b, q.z0, q.z1)),
    text = tr('Siling kapur +{0}', low),
    q = freeSpot(P, outline(C, 0, C.len, 0, low), tw(text, 2.4) + 2, 3.4, [C.x(C.len), C.y(low)], things);
  if (q) P.note(q[0], q[1] + 0.9, text, 2.4, { a: 'middle', c: DIM });
}
function elevation(p, f, P, X0, Y0, W, H) {
  const D = wallData(p, f),
    fin = wallFinish(p, f),
    { low } = fin,
    note = fin.skin || low < p.height ? wrap(finishNote(p, f, fin), 2.8, PW - 2 * MX - 4) : [],
    down = note.length * 3.7; // nota kemasan di bawah tajuk; lukisan dan petunjuk turun sebanyak ini
  if (fin.skin && fin.top < p.height) D.vo.push(fin.top);
  if (low < p.height) D.vo.push(low);
  const C = wallLayout(D, X0, Y0 + down, W, H - down),
    used = [];
  const every = drawSkin(P, C, fin);
  if (low < p.height) P.poly(outline(C, 0, C.len, low, p.height), 0.3, INK, LOW);
  wallFrame(P, { ...C, Y0 }, gridNote(every));
  note.forEach((t, i) => P.text(X0, Y0 + 8.2 + i * 3.7, t, 2.8));
  wallItems(P, C);
  wallDims(P, C);
  if (low < p.height) ceilingLabel(P, C, low);
  for (const q of C.I) {
    const shape = outline(C, q.a, q.b, q.z0, q.z1);
    placeTag(P, used, [C.x((q.a + q.b) / 2), C.y((q.z0 + q.z1) / 2)], shape, q.n, inWall(C));
  }
}
export const denseWall = D => keyCols(D.key, HALF - 12) > 2; // petunjuk terlalu panjang untuk separuh helaian
export function wallSheets(p) {
  const F = rooms(p)
      .flatMap(r => r.faces)
      .filter(f => f.len > 300),
    title = q => tr('Pandangan dinding {0}', q.map(f => f.label).join(' & '));
  return pairSheets(p, F, title, elevation, f => denseWall(wallData(p, f)));
}
