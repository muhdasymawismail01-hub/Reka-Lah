// Lukisan tukang. Setiap helaian ialah senarai primitif dalam mm kertas (A3 landskap).
// Senarai yang sama dilukis ke skrin (toSVG) dan ke PDF (toPDF), jadi kedua-duanya sentiasa sama.
import { rooms, openingsOnFace, faceItems, wallGaps, wallDir, toWorld, cabinetParts, wallLen, corners, inside, sat } from './model.js';
import { defOf, symbol, finishOf } from './catalog.js';
import { t as tr, addEN } from './i18n.js'; // tr: kerana t sudah dipakai untuk teks dan sudut dalam fail ini

addEN({
  'Projek': 'Project', 'Client': 'Client', 'Tajuk lukisan': 'Drawing title', 'Skala (A3)': 'Scale (A3)', 'Tarikh': 'Date', 'Helaian': 'Sheet', 'Ikut lukisan': 'As shown', 'Projek baru': 'New project', 'Bilik {0}': 'Room {0}', 'Warna {0}': 'Colour {0}',
  'Semua ukuran dalam mm. Skala betul hanya jika dicetak pada A3, 100%. Sahkan ukuran di tapak sebelum memotong. Jangan ukur terus dari kertas.': 'All dimensions in mm. Scale is correct only when printed on A3 at 100%. Verify all dimensions on site before cutting. Do not scale from this drawing.',
  'Pelan lantai': 'Floor plan', 'Pandangan dinding {0}': 'Wall elevation {0}', 'Butiran kabinet': 'Cabinet details', 'Senarai barang': 'Item schedule', 'Dinding yang tidak menutup bilik diukur ke garis tengah dinding.': 'Walls that do not enclose a room are dimensioned to the wall centre line.',
  'Dinding {0}': 'Wall {0}', 'Tingkap': 'Window', 'Pintu': 'Door', 'buka ke dalam': 'opens in', 'buka ke luar': 'opens out', 'dari lantai {0}': '{0} above floor', 'nampak sisi': 'side view', 'serong, lihat pelan': 'angled, see plan', 'Tiada barang pada dinding ini': 'No items on this wall',
  'Kabinet · 1:{0}': 'Cabinet · 1:{0}', 'Ukuran': 'Size', '{0} mm (L × T × D)': '{0} mm (W × H × D)', 'Kemasan': 'Finish', 'Kaki': 'Plinth', '{0} mm, undur {1} mm dari depan': '{0} mm, set back {1} mm from front', 'Tiada': 'None', 'Kepak atas': 'Worktop', '{0} mm, lebih {1} mm di depan': '{0} mm, {1} mm front overhang', 'Dari lantai': 'Above floor', 'Bahagian {0}': 'Bay {0}',
  '{0} pintu, lebar {1}': 'doors: {0}, width {1}', '{0} laci, tinggi {1}': 'drawers: {0}, height {1}', '{0} rak pada {1}': 'shelves: {0} at {1}', '{0} rak dalam pada {1}': 'inner shelves: {0} at {1}', 'kosong': 'open', 'Nota': 'Notes', 'Sisi (depan di kanan)': 'Side (front on right)',
  'Rak: tinggi permukaan atas rak dari bawah kabinet.': 'Shelves: height to top of shelf from underside of cabinet.', 'Lebar bahagian: ke tengah panel pembahagi.': 'Bay widths: to centre of dividing panels.',
  'No.': 'No.', 'Barang': 'Item', 'L × T × D (mm)': 'W × H × D (mm)', 'Kedudukan (jarak ke dinding, mm)': 'Position (distance to wall, mm)', 'masuk dinding {0}': '{0} into wall', 'Di luar bilik': 'Outside room', 'pusing {0}°': 'rotated {0}°',
});
// Nama lalai diterjemah; nama yang ditaip pengguna tiada dalam kamus dan kekal. 'Bilik 3' dan 'Warna #aabbcc' dijana dengan nilai di hujung.
export const nameOf = s => { const m = /^(Bilik|Warna) (\d+|#[0-9a-f]+)$/i.exec(s); return m ? tr(m[1] + ' {0}', m[2]) : tr(s); };

export const PW = 420, PH = 297;
const MX = 12, TB = 22, SCALES = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 300];
export const INK = '#16181d', DIM = '#7a2e86', SOFT = '#6f7178', GHOST = '#c3c5ca';
const DASH = [1.2, .8], PLINTH = 50, OVER = 15, DOOR = 18; // sama seperti furniture.js: kaki undur, kepak lebih di depan, tebal pintu
// lebar huruf Helvetica (per 1000), aksara 32..126
const AFM = ('278278355556556889667191333333389584278333278278' + '556'.repeat(10) + '278278584584584556').match(/.../g).concat('1015', ('667667722722667611778722278500667556833722778667778722667611722667944667667611278278278469556' + '333556556500556556278556556222222500222833556556556556333500278556500722500500500334260334584').match(/.../g)).map(Number);
const chW = c => AFM[c.charCodeAt(0) - 32] || 600;
export const tw = (s, size, b) => [...String(s)].reduce((w, c) => w + chW(c), 0) * size / 1000 * (b ? 1.08 : 1);
// pecahkan teks ikut lebar; tiada perkataan yang hilang
export function wrap(s, size, max, b) {
  const L = []; let cur = '';
  for (let word of String(s).split(/\s+/).filter(Boolean)) {
    if (cur && tw(cur + ' ' + word, size, b) <= max) { cur += ' ' + word; continue; }
    if (cur) L.push(cur);
    while (tw(word, size, b) > max) { let n = word.length; while (n > 1 && tw(word.slice(0, n), size, b) > max) n--; L.push(word.slice(0, n)); word = word.slice(n); }
    cur = word;
  }
  if (cur) L.push(cur); return L;
}
// titik rantaian: bundar, tersusun; titik rapat (≤2 mm) digabung tetapi kedua-dua hujung dikekalkan
function stops(vals) {
  const v = [...new Set(vals.map(Math.round))].sort((a, b) => a - b), out = [];
  v.forEach((q, i) => { if (!out.length || q - out.at(-1) > 2) out.push(q); else if (i === v.length - 1 && out.length > 1) out[out.length - 1] = q; }); return out;
}
// aras nombor: 0 = muat atas garisnya sendiri; 1, 2, … = dinaikkan supaya tak bertindih
function levels(vals, s) {
  const v = stops(vals), used = []; let max = 0;
  const lv = v.slice(1).map((q, i) => {
    const mm = q - v[i], w = tw(mm, 2.4), c = (q + v[i]) / 2 / s; if (w + 1 <= mm / s) return 0;
    let k = 1; while (used.some(u => u.k === k && Math.abs(u.c - c) < (u.w + w) / 2 + .7)) k++; used.push({ k, c, w }); max = Math.max(max, k); return k;
  });
  return { v, lv, max, depth: 5.6 + max * 2.7 };
}

export function pen() {
  const o = [], dims = [], tags = [], put = (L, x, y, s, size, opt) => L.push({ k: 'text', x, y, s: String(s), size, c: opt.c || INK, a: opt.a || 'start', b: !!opt.b, r: opt.r || 0 });
  return {
    boxes: [], all: () => [...o, ...dims, ...tags],
    line: (x1, y1, x2, y2, w = .18, c = INK, dash) => o.push({ k: 'line', x1, y1, x2, y2, w, c, dash }),
    poly: (pts, w = .18, c = INK, fill, dash) => o.push({ k: 'poly', pts, w, c, fill, dash }),
    rect(x, y, w, h, lw = .18, c = INK, fill, dash) { this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], lw, c, fill, dash); },
    circle: (x, y, r, w = .18, c = INK, fill) => o.push({ k: 'circle', x, y, r, w, c, fill }),
    text: (x, y, s, size = 3, opt = {}) => put(o, x, y, s, size, opt),
    // teks berlatar putih, sentiasa di atas semua garisan
    note(x, y, s, size, opt = {}) {
      const w = tw(s, size, opt.b) / 2 + .4, t = (opt.r || 0) * Math.PI / 180, e = [Math.cos(t), Math.sin(t)], u = [e[1], -e[0]], m = opt.a === 'middle' ? 0 : opt.a === 'end' ? .4 - w : w - .4;
      const B = [[-w, -.3], [w, -.3], [w, size * .76], [-w, size * .76]].map(([i, j]) => [x + e[0] * (i + m) + u[0] * j, y + e[1] * (i + m) + u[1] * j]);
      dims.push({ k: 'poly', pts: B, w: 0, c: '#ffffff', fill: '#ffffff' }); put(dims, x, y, s, size, opt); this.boxes.push(B);
    },
    tag(x, y, n, from) { // bulatan bernombor; from = titik barang jika nombor terpaksa diletak di luar
      if (from) { const L = Math.hypot(from[0] - x, from[1] - y) || 1; tags.unshift({ k: 'line', x1: x + (from[0] - x) * 2.6 / L, y1: y + (from[1] - y) * 2.6 / L, x2: from[0], y2: from[1], w: .15, c: INK }, { k: 'circle', x: from[0], y: from[1], r: .45, w: .1, c: INK, fill: INK }); }
      tags.push({ k: 'circle', x, y, r: 2.6, w: .25, c: INK, fill: '#ffffff' }); put(tags, x, y + .95, n, String(n).length > 2 ? 2.1 : 2.7, { a: 'middle', b: 1 });
    },
    // Garis ukuran p→q di sebelah n. gap = ruang bebas pertama dari objek; pulangkan ruang bebas seterusnya.
    dim(p, q, n, gap, label, lv = 0, max = lv) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .01) return gap;
      const d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; let r = Math.atan2(d[1], d[0]) * 180 / Math.PI; if (r > 89.9) r -= 180; if (r <= -90.1) r += 180;
      const t = r * Math.PI / 180, u = [Math.sin(t), -Math.cos(t)], off = gap + (u[0] * n[0] + u[1] * n[1] > 0 ? 1.2 : 4 + max * 2.7);
      const P = [p[0] + n[0] * off, p[1] + n[1] * off], Q = [q[0] + n[0] * off, q[1] + n[1] * off], g = Math.min(1.5, off / 2);
      for (const [a, A] of [[p, P], [q, Q]]) { this.line(a[0] + n[0] * g, a[1] + n[1] * g, A[0] + n[0] * 1.2, A[1] + n[1] * 1.2, .1, DIM); this.line(A[0] - (d[0] + n[0]) * .8, A[1] - (d[1] + n[1]) * .8, A[0] + (d[0] + n[0]) * .8, A[1] + (d[1] + n[1]) * .8, .3, DIM); }
      this.line(...P, ...Q, .13, DIM);
      const k = .8 + lv * 2.7, m = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2]; if (lv) this.line(...m, m[0] + u[0] * k, m[1] + u[1] * k, .1, DIM);
      this.note(m[0] + u[0] * k, m[1] + u[1] * k, label, 2.4, { a: 'middle', r, c: DIM }); return gap + 5.6 + max * 2.7;
    },
    chain(vals, at, n, gap, s) { const { v, lv, max, depth } = levels(vals, s); lv.forEach((k, i) => this.dim(at(v[i]), at(v[i + 1]), n, gap, v[i + 1] - v[i], k, max)); return gap + depth; },
  };
}
const pick = ok => { const q = SCALES.find(ok); if (q) return q; let s = 350; while (!ok(s) && s < 1e5) s += 50; return s; };
const square = ([x, y], r) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
// Letak nombor: dalam barang kalau boleh; kalau tidak, di tepi dengan garis penunjuk.
export function placeTag(P, taken, c, shape, n, ok = () => true) {
  const thin = Math.min(...shape.map((a, i) => { const b = shape[(i + 1) % shape.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); })) < 4.5; let best = c, cost = 1e9;
  for (let r = 0; r < 34; r += 1.9) for (let i = 0; i < (r ? 16 : 1); i++) {
    const a = i * Math.PI / 8, q = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; if (taken.some(t => Math.hypot(t[0] - q[0], t[1] - q[1]) < 6)) continue;
    const v = r + (inside(q, shape) ? 0 : 5) + (thin && sat(square(q, 2.4), shape, 0) ? 12 : 0) + (ok(q) ? 0 : 40) + (P.boxes.some(b => sat(b, square(q, 2.4), 0)) ? 15 : 0); if (v < cost - .01) { cost = v; best = q; }
  }
  taken.push(best); P.tag(...best, n, inside(best, shape) && !thin ? null : c);
}

/* ---------- pelan ---------- */
const swingOf = (w, o) => { // [engsel, ...lengkung daun] dalam mm bilik; sama arah dengan scene.js dan plan.js
  const d = wallDir(w), n = [-d[1], d[0]], h = w.t / 2, v = o.swing ? -1 : 1, k = o.flip ? -1 : 1, e = o.pos - k * o.w / 2, q = (u, y) => [w.a[0] + d[0] * u + n[0] * y, w.a[1] + d[1] * u + n[1] * y];
  return [q(e, v * h), ...Array.from({ length: 19 }, (_, i) => { const t = i * Math.PI / 36; return q(e + k * Math.cos(t) * o.w, v * (h + Math.sin(t) * o.w)); })];
};
const looseWalls = p => { const F = new Set(rooms(p).flatMap(r => r.faces.flatMap(f => f.walls))); return p.walls.filter(w => !F.has(w.id)); };
// sekatan yang bercantum pada muka f, sebagai julat dari kiri
function stubs(p, f) {
  return looseWalls(p).flatMap(w => [[w, w.a, w.b], [w, w.b, w.a]]).flatMap(([w, a, b]) => {
    const r = [a[0] - f.p[0], a[1] - f.p[1]], u = r[0] * f.d[0] + r[1] * f.d[1], k = r[0] * f.n[0] + r[1] * f.n[1], L = wallLen(w), sn = ((b[0] - a[0]) * f.n[0] + (b[1] - a[1]) * f.n[1]) / L;
    return k <= 0 && k > -251 && u > 0 && u < f.len && sn > .5 ? [[Math.round(u - w.t / 2 / sn), Math.round(u + w.t / 2 / sn)]] : [];
  });
}
const box = pts => [Math.min(...pts.map(q => q[0])), Math.min(...pts.map(q => q[1])), Math.max(...pts.map(q => q[0])), Math.max(...pts.map(q => q[1]))];
// Skala dan kedudukan pelan pada kertas. at([x,y]) menukar mm bilik kepada mm kertas; reserve = lebar kosong di kanan untuk petunjuk.
export function planLayout(p, reserve = 0) {
  const doors = p.openings.filter(o => o.kind === 'door').map(o => swingOf(p.walls.find(w => w.id === o.wall), o)), ends = p.walls.flatMap(w => [w.a, w.b]);
  const A = box(ends), C = box([...ends, ...doors.flat(), ...p.items.flatMap(corners)]), W = PW - 2 * MX - reserve, H = PH - TB - 2 * MX;
  const ext = s => [Math.min(A[0] / s - 24, C[0] / s - 6), Math.min(A[1] / s - 22, C[1] / s - 4), Math.max(A[2] / s + 24, C[2] / s + 6), Math.max(A[3] / s + 22, C[3] / s + 4)];
  const s = pick(s => { const e = ext(s); return e[2] - e[0] <= W && e[3] - e[1] <= H; }), e = ext(s), ox = MX + (W - e[2] - e[0]) / 2, oy = MX + (H - e[3] - e[1]) / 2, at = q => [ox + q[0] / s, oy + q[1] / s];
  return { p, s, at, R: rooms(p), A, taken: [], solid: [...p.items.filter(i => !defOf(i.type).flat).map(i => corners(i).map(at)), ...doors.map(D => D.map(at))] };
}
export function planItems(P, { p, at, s }, color) {
  const top = (it, c) => {
    const w = (x, y) => at(toWorld(it, x, y)), dash = it.z > 1000 ? DASH : undefined;
    for (const [k, ...a] of symbol(it)) {
      if (k === 'r') P.poly([w(a[0], a[1]), w(a[0] + a[2], a[1]), w(a[0] + a[2], a[1] + a[3]), w(a[0], a[1] + a[3])], .16, c, undefined, dash);
      if (k === 'p') P.poly(a[0].map(q => w(...q)), .16, c);
      if (k === 'c') P.circle(...w(a[0], a[1]), a[2] / s, .16, c);
      if (k === 'l') P.line(...w(a[0], a[1]), ...w(a[2], a[3]), .12, c, dash);
    }
  };
  for (const it of p.items) if (defOf(it.type).flat) top(it, color || SOFT);
  for (const it of p.items) if (!defOf(it.type).flat) top(it, color || (defOf(it.type).hang ? SOFT : INK));
}
// Dinding, pintu dan tingkap sahaja.
export function planWalls(P, { p, at }, BLOCK = '#33353c') {
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2;
  p.walls.forEach((w, i) => { // penjuru: isi bahagian luar supaya sudut serong pun tertutup
    for (const v of p.walls.slice(i + 1)) for (const a of [0, 1]) for (const b of [0, 1]) {
      const c = a ? w.b : w.a; if (!near(c, b ? v.b : v.a)) continue;
      const d1 = wallDir(w).map(q => a ? -q : q), d2 = wallDir(v).map(q => b ? -q : q), cr = d1[0] * d2[1] - d1[1] * d2[0]; if (Math.abs(cr) < .17) continue;
      const g = Math.sign(cr), m1 = [d1[1] * g, -d1[0] * g], m2 = [-d2[1] * g, d2[0] * g], h1 = w.t / 2, h2 = v.t / 2, k = m1[0] * m2[0] + m1[1] * m2[1], z = 1 - k * k, f = (h1 - k * h2) / z, j = (h2 - k * h1) / z;
      P.poly([c, [c[0] + m1[0] * h1, c[1] + m1[1] * h1], [c[0] + m1[0] * f + m2[0] * j, c[1] + m1[1] * f + m2[1] * j], [c[0] + m2[0] * h2, c[1] + m2[1] * h2]].map(at), .1, BLOCK, BLOCK);
    }
  });
  for (const w of p.walls) {
    const d = wallDir(w), n = [-d[1], d[0]], L = wallLen(w), h = w.t / 2, q = (u, v) => at([w.a[0] + d[0] * u + n[0] * v, w.a[1] + d[1] * u + n[1] * v]);
    const O = p.openings.filter(o => o.wall === w.id).sort((a, b) => a.pos - b.pos); let u = 0;
    for (const o of [...O, null]) { const e = o ? o.pos - o.w / 2 : L; if (e > u) P.poly([q(u, -h), q(e, -h), q(e, h), q(u, h)], .1, BLOCK, BLOCK); if (o) u = o.pos + o.w / 2; }
    for (const o of O) {
      const a = o.pos - o.w / 2, b = o.pos + o.w / 2;
      if (o.kind === 'window') { P.poly([q(a, -h), q(b, -h), q(b, h), q(a, h)], .2, INK, '#ffffff'); P.line(...q(a, 0), ...q(b, 0), .2); }
      else { const [z, ...arc] = swingOf(w, o).map(at); P.line(...z, ...arc.at(-1), .3); for (let i = 1; i < arc.length; i++) P.line(...arc[i - 1], ...arc[i], .12); }
    }
  }
}
// Huruf dinding (A, B, …), di tempat yang tiada barang.
export function planLetters(P, { at, R, taken, solid }) {
  for (const r of R) for (const f of r.faces) {
    const I = r.inner.map(at); let c, cost = 1e9;
    for (const k of [5.6, 10, 15]) for (const t of [.5, .42, .58, .34, .66, .26, .74, .18, .82, .1, .9]) {
      const m = at([f.p[0] + f.d[0] * f.len * t, f.p[1] + f.d[1] * f.len * t]), q = [m[0] + f.n[0] * k, m[1] + f.n[1] * k];
      const v = Math.abs(t - .5) * 10 + k + 30 * solid.filter(z => sat(z, square(q, 3), 0)).length + (taken.some(z => Math.hypot(z[0] - q[0], z[1] - q[1]) < 6) ? 200 : 0) + (inside(q, I) ? 0 : 90); if (v < cost) { cost = v; c = q; }
    }
    P.poly([[c[0] - f.n[0] * 5, c[1] - f.n[1] * 5], [c[0] + f.d[0] * 2.6, c[1] + f.d[1] * 2.6], [c[0] - f.d[0] * 2.6, c[1] - f.d[1] * 2.6]], .1, DIM, DIM);
    taken.push(c); P.circle(...c, 2.8, .2, DIM, '#ffffff'); P.text(c[0], c[1] + 1, f.label, f.label.length > 1 ? 2.4 : 2.9, { a: 'middle', b: 1, c: DIM });
  }
}
export function planDims(P, { p, s, at, R, A }) {
  const outer = [], inner = [], seen = new Set(), on = f => u => at([f.p[0] + f.d[0] * u, f.p[1] + f.d[1] * u]), cuts = f => [...openingsOnFace(p, f).flatMap(({ o, s: u }) => [u - o.w / 2, u + o.w / 2]), ...stubs(p, f).flat()];
  for (const r of R) for (const f of r.faces) (R.some(q => q !== r && q.faces.some(g => g.walls.some(w => f.walls.includes(w)))) ? inner : outer).push([r, f]);
  for (const [, f] of outer) {
    const out = [-f.n[0], -f.n[1]], O = cuts(f); let g = p.walls.find(w => w.id === f.walls[0]).t / s + 2;
    if (O.length) g = P.chain([0, f.len, ...O], on(f), out, g, s); P.dim(on(f)(0), on(f)(f.len), out, g, f.len);
  }
  for (const [r, f] of inner) { // dinding dikongsi: diukur dari dalam bilik, sekali sahaja
    const span = R.indexOf(r) + '/' + f.len, known = seen.has(span) || outer.some(([q, g]) => q === r && g.len === f.len && Math.abs(g.d[0] * f.d[0] + g.d[1] * f.d[1]) > .99), fresh = openingsOnFace(p, f).filter(({ o }) => !seen.has(o.id));
    if (known && !fresh.length) continue; fresh.forEach(({ o }) => seen.add(o.id)); seen.add(span); P.chain([0, f.len, ...cuts(f)], on(f), f.n, 9, s);
  }
  for (const w of looseWalls(p)) { // dinding yang tidak menutup bilik
    const d = wallDir(w), L = Math.round(wallLen(w)), O = p.openings.filter(o => o.wall === w.id).flatMap(o => [o.pos - o.w / 2, o.pos + o.w / 2]), pt = u => at([w.a[0] + d[0] * u, w.a[1] + d[1] * u]);
    let n = [-d[1], d[0]]; if (n[0] * (A[0] + A[2] - w.a[0] - w.b[0]) + n[1] * (A[1] + A[3] - w.a[1] - w.b[1]) > 0) n = n.map(q => -q);
    let g = w.t / 2 / s + 1; if (O.length) g = P.chain([0, L, ...O], pt, n, g, s); P.dim(pt(0), pt(L), n, g, L);
  }
}
// Nama dan luas bilik, di ruang kosong paling dekat dengan tengah; kalau sempit, dikecilkan atau dipecahkan.
export function planNames(P, { at, R, taken, solid }) {
  for (const r of R) {
    const m = at(r.c), I = r.inner.map(at), [X0, Y0, X1, Y1] = box(I), ar = (r.area / 1e6).toFixed(1) + ' m²'; let best = null;
    for (const [size, max] of [[3.8, 200], [3.8, 34], [3, 26], [2.5, 20]]) {
      const L = wrap(nameOf(r.name), size, max, 1), lh = size * 1.2, w = Math.max(...L.map(t => tw(t, size, 1)), tw(ar, 2.8)) / 2 + 1, h = (L.length * lh + 4.6) / 2;
      for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) {
        const q = [X0 + (X1 - X0) * i / 30, Y0 + (Y1 - Y0) * j / 30], B = [[q[0] - w, q[1] - h], [q[0] + w, q[1] - h], [q[0] + w, q[1] + h], [q[0] - w, q[1] + h]]; if (!B.every(z => inside(z, I))) continue;
        const v = Math.hypot(q[0] - m[0], q[1] - m[1]) + 200 * [...solid, ...P.boxes, ...taken.map(t => square(t, 3))].filter(z => sat(z, B, 0)).length; if (!best || v < best.v) best = { v, q, L, size, lh, h };
      }
      if (best?.v < 200) break; if (!best && size === 2.5) best = { q: m, L, size, lh, h };
    }
    const { q, L, size, lh, h } = best; L.forEach((t, i) => P.note(q[0], q[1] - h + lh * (i + .8), t, size, { a: 'middle', b: 1 })); P.note(q[0], q[1] + h - 1, ar, 2.8, { a: 'middle' });
  }
}
function planSheet(p) {
  const P = pen(), C = planLayout(p); planItems(P, C); planWalls(P, C); planLetters(P, C); planDims(P, C);
  p.items.forEach((it, i) => { const I = C.R.find(r => inside([it.x, it.y], r.inner))?.inner.map(C.at); placeTag(P, C.taken, C.at([it.x, it.y]), corners(it).map(C.at), i + 1, q => !I || square(q, 2.6).every(z => inside(z, I))); });
  if (looseWalls(p).length) P.text(MX, PH - MX - TB + 2, tr('Dinding yang tidak menutup bilik diukur ke garis tengah dinding.'), 2.5, { c: SOFT });
  planNames(P, C); return { title: tr('Pelan lantai'), scale: '1:' + C.s, o: P.all() };
}

/* ---------- pandangan dinding ---------- */
// garis putus-putus bertemu di sebelah engsel
function hinge(P, x, y, w, h, left, c = SOFT) { const a = left ? x : x + w, b = left ? x + w : x; P.line(b, y, a, y + h / 2, .1, c, DASH); P.line(b, y + h, a, y + h / 2, .1, c, DASH); }
// Muka kabinet pada kertas. X,Y = penjuru kiri bawah.
function drawCabinet(P, it, X, Y, s, detail, ghost) {
  const { fronts, bays, y0, y1 } = cabinetParts(it), r = (x, y, w, h, ...a) => P.rect(X + x / s, Y - (y + h) / s, w / s, h / s, ...a), ink = ghost || INK, soft = ghost || SOFT;
  r(0, 0, it.w, it.h, .3, ink, '#ffffff');
  if (y0) P.line(X, Y - y0 / s, X + it.w / s, Y - y0 / s, .18, ink); if (it.top) P.line(X, Y - y1 / s, X + it.w / s, Y - y1 / s, .3, ink);
  for (const f of fronts) {
    if (f.t === 'shelf') { if (!f.hidden) r(f.x, f.y, f.w, f.h, .12, ink); else if (detail) for (const y of [f.y, f.y + f.h]) P.line(X + f.x / s, Y - y / s, X + (f.x + f.w) / s, Y - y / s, .12, soft, DASH); continue; }
    r(f.x, f.y, f.w, f.h, .2, ink, f.t === 'open' && !ghost ? '#f0eef2' : undefined);
    if (f.t === 'door') hinge(P, X + f.x / s, Y - (f.y + f.h) / s, f.w / s, f.h / s, f.hinge === 'l', soft);
    if (f.t === 'drawer') P.line(X + (f.x + f.w * .35) / s, Y - (f.y + f.h * .75) / s, X + (f.x + f.w * .65) / s, Y - (f.y + f.h * .75) / s, .3, ink);
  }
  return bays;
}
const KW = 62; // lebar satu lajur petunjuk
// Semua yang nampak pada muka f. low/high = titik rantaian bawah/atas (dari kiri); vi/vo = rantaian tinggi kanan/kiri (dari lantai).
// Pemanggil boleh tambah titik dan petunjuk sendiri sebelum wallLayout.
export function wallData(p, f, items = true) {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1], clip = v => Math.max(0, Math.min(f.len, v)), deg = Math.atan2(f.d[1], f.d[0]) * 180 / Math.PI;
  const I = faceItems(p, f).filter(q => q.front || q.s1 - q.s0 >= 150).map(({ it, s0, s1, front }) => {
    const t = (((it.rot - deg) % 90) + 90) % 90, slant = Math.min(t, 90 - t) > 1, a = clip(s0), b = clip(s1); // serong: lebar pada dinding bukan lebar sebenar
    return { it, n: p.items.indexOf(it) + 1, a, b, z0: it.z, z1: it.z + it.h, out: Math.max(...corners(it).map(q => dot([q[0] - f.p[0], q[1] - f.p[1]], f.n))), slant, whole: front && !slant && it.bays && Math.abs(a - s0) < 4 && Math.abs(b - s1) < 4, side: !front && !slant && Math.abs(Math.sin((it.rot - deg) * Math.PI / 180)) > .7, up: !!defOf(it.type).hang || it.z >= 700, thin: defOf(it.type).b === 'curtain' };
  }).sort((a, b) => a.out - b.out);
  const O = openingsOnFace(p, f).map(({ o, s }) => { const w = p.walls.find(q => q.id === o.wall), d = wallDir(w), v = o.swing ? -1 : 1; return { o, a: s - o.w / 2, b: s + o.w / 2, z0: o.sill, z1: o.sill + o.h, up: o.kind === 'window' && o.sill >= 700, left: (dot(d, f.d) > 0) !== o.flip, inward: dot([-d[1] * v, d[0] * v], f.n) > 0 }; });
  const S = stubs(p, f), ends = L => L.flatMap(q => [q.a, q.b]), E = items ? I.filter(q => !q.slant) : [];
  const key = items ? [...I].sort((a, b) => a.n - b.n).map(q => ({ n: q.n, name: nameOf(q.it.name), info: [`${q.it.w} × ${q.it.h} × ${q.it.d}`, q.it.z && tr('dari lantai {0}', q.it.z), q.side ? tr('nampak sisi') : q.slant && tr('serong, lihat pelan')].filter(Boolean).join(' · ') })) : [];
  return { p, f, len: f.len, ht: p.height, I, O, S, key, low: [...ends([...E, ...O].filter(q => !q.up)), ...S.flat()], high: ends([...E, ...O].filter(q => q.up)), vi: E.flatMap(q => [q.z0, q.z1]), vo: O.flatMap(q => [q.z0, q.z1]) };
}
// Susun petunjuk dalam lajur setinggi H; pulangkan bilangan lajur.
function keyCols(key, H) { let c = 0, y = 0; for (const k of key) { k.L = wrap(k.name, 2.8, KW - 9, 1); k.M = wrap(k.info, 2.5, KW - 9); const h = k.L.length * 3.3 + k.M.length * 3.1 + 2; if (y + h > H && y) { c++; y = 0; } k.c = c; k.y = y; y += h; } return c + 1; }
// Skala dan kedudukan. x(mm dari kiri) dan y(mm dari lantai) memberi mm kertas.
export function wallLayout(D, X0, Y0, W, H) {
  const { len, ht, key } = D, cols = keyCols(key, H - 12), full = (v, m, s) => v.length ? levels([0, m, ...v], s).depth : 0, side = s => ({ l: full(D.vo, ht, s) + 7.6, r: full(D.vi, ht, s) + 3, t: full(D.high, len, s) + 10, b: full(D.low, len, s) + 8.5 });
  const s = pick(s => { const m = side(s); return m.l + len / s + m.r + 5 + cols * KW <= W && m.t + ht / s + m.b <= H; }), m = side(s), X = X0 + m.l, Y = Y0 + m.t + ht / s;
  return { ...D, s, X0, Y0, x: v => X + v / s, y: v => Y - v / s, kx: X + len / s + m.r + 5 };
}
// Dinding, pintu, tingkap dan sekatan sahaja.
export function wallFrame(P, { f, len, ht, I, O, S, s, x, y, X0, Y0 }, sub = '') {
  const t = tr('Dinding {0}', f.label); P.text(X0, Y0 + 4, t, 4.4, { b: 1, c: DIM }); P.text(X0 + tw(t, 4.4, 1) + 4, Y0 + 4, `${nameOf(f.room.name)}${sub} · 1:${s}`, 3); P.rect(x(0), y(ht), len / s, ht / s, .45);
  for (const { o, a, b, z0, z1, left, inward } of O) {
    P.rect(x(a), y(z1), o.w / s, o.h / s, .3, INK, o.kind === 'window' ? '#eaf3f6' : '#ffffff'); const L = [tr(o.kind === 'window' ? 'Tingkap' : 'Pintu'), `${o.w} × ${o.h}`];
    if (o.kind === 'window') P.line(x((a + b) / 2), y(z0), x((a + b) / 2), y(z1)); else { hinge(P, x(a), y(z1), o.w / s, o.h / s, left); P.circle(x(left ? b - 70 : a + 70), y(z0 + 1000), .5, .25); L.push(tr(inward ? 'buka ke dalam' : 'buka ke luar')); }
    if (!I.some(q => !q.thin && Math.min(q.b, b) - Math.max(q.a, a) > 50 && Math.min(q.z1, z1) - Math.max(q.z0, z0) > 50)) L.forEach((t, i) => { if (tw(t, 2.4) < o.w / s - 1) P.note(x((a + b) / 2), y((z0 + z1) / 2) + (i - (L.length - 1) / 2) * 3 + .9 + (o.kind === 'door' ? o.h / s * .28 : 0), t, 2.4, { a: 'middle', c: SOFT }); });
  }
  for (const [a, b] of S) P.rect(x(a), y(ht), (b - a) / s, ht / s, .2, INK, '#c9cace');
  P.line(x(0) - 3, y(0), x(len) + 3, y(0), .7);
}
// Barang pada dinding. ghost = warna pudar, untuk lukisan yang menunjukkan perkara lain di atasnya.
export function wallItems(P, { I, O, ht, s, x, y, len }, ghost) {
  const hits = (p, q) => Math.min(p.b, q.b) - Math.max(p.a, q.a) > 5 && Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) > 5;
  for (const q of I) { // langsir dan barang serong dilukis garis luar sahaja
    const { it, a, b } = q, soft = q.thin || q.slant;
    if (!q.whole) { P.rect(x(a), y(q.z1), (b - a) / s, it.h / s, .25, ghost || (soft ? SOFT : INK), soft ? undefined : '#ffffff', soft ? [1.5, 1] : undefined); continue; }
    const B = drawCabinet(P, it, x(a), y(it.z), s, false, ghost); if (B.length < 2 || ghost) continue;
    const v = [...B.map(q => a + q.x), a + it.w], above = [...I, ...O].filter(o => o !== q && !o.thin && o.z1 > q.z1 + 5 && Math.min(o.b, b) - Math.max(o.a, a) > 5).map(o => Math.max(0, o.z0 - q.z1)), room = Math.min(ht - q.z1, ...above) / s;
    if (levels(v, s).depth <= room) P.chain(v, v => [x(v), y(q.z1)], [0, -1], 0, s); // jika tiada ruang, lebar ada pada butiran kabinet
  }
  // apa yang terlindung di belakang barang lain ditunjuk dengan garis putus-putus
  I.forEach((q, i) => { if (I.slice(i + 1).some(o => !o.thin && !o.slant && hits(o, q))) P.rect(x(q.a), y(q.z1), (q.b - q.a) / s, q.it.h / s, .15, ghost || SOFT, undefined, DASH); });
  O.forEach(o => { if (I.some(q => !q.thin && !q.slant && hits(q, o))) P.rect(x(o.a), y(o.z1), o.o.w / s, o.o.h / s, .15, SOFT, undefined, DASH); });
  P.rect(x(0), y(ht), len / s, ht / s, .45); P.line(x(0) - 3, y(0), x(len) + 3, y(0), .7); // garisan dinding di atas barang
}
// Rantaian ukuran di empat sisi dan petunjuk di kanan.
export function wallDims(P, { len, ht, low, high, vi, vo, key, s, x, y, kx, Y0 }, empty = tr('Tiada barang pada dinding ini')) {
  let g = 1.5; if (low.length) g = P.chain([0, len, ...low], v => [x(v), y(0)], [0, 1], g, s); P.dim([x(0), y(0)], [x(len), y(0)], [0, 1], g, len);
  if (high.length) P.chain([0, len, ...high], v => [x(v), y(ht)], [0, -1], 1, s);
  g = 1; if (vo.length) g = P.chain([0, ht, ...vo], v => [x(0), y(v)], [-1, 0], g, s); P.dim([x(0), y(0)], [x(0), y(ht)], [-1, 0], g, ht);
  if (vi.length) P.chain([0, ht, ...vi], v => [x(len), y(v)], [1, 0], 1, s);
  for (const k of key) { const a = kx + k.c * KW, b = Y0 + 11 + k.y; P.tag(a + 2.6, b + .6, k.n); k.L.forEach((t, i) => P.text(a + 7, b + i * 3.3, t, 2.8, { b: 1 })); k.M.forEach((t, i) => P.text(a + 7, b + k.L.length * 3.3 + i * 3.1, t, 2.5)); }
  if (!key.length) P.text(kx, Y0 + 11, empty, 2.8, { c: SOFT });
}
function elevation(p, f, P, X0, Y0, W, H) {
  const C = wallLayout(wallData(p, f), X0, Y0, W, H), { x, y, len, ht } = C, R = [[x(0), y(ht)], [x(len), y(ht)], [x(len), y(0)], [x(0), y(0)]], used = [];
  wallFrame(P, C); wallItems(P, C); wallDims(P, C);
  for (const q of C.I) placeTag(P, used, [x((q.a + q.b) / 2), y((q.z0 + q.z1) / 2)], [[x(q.a), y(q.z1)], [x(q.b), y(q.z1)], [x(q.b), y(q.z0)], [x(q.a), y(q.z0)]], q.n, c => square(c, 2.6).every(z => inside(z, R)));
}

/* ---------- butiran kabinet ---------- */
const IW = 100;
function cabData(it) {
  const { bays, fronts, y0, y1 } = cabinetParts(it), rows = [], row = (a, b) => rows.push([a, wrap(b, 2.7, IW - 25)]), tops = i => fronts.filter(f => f.bay === i && f.t === 'shelf').map(f => Math.round(f.y + f.h)).sort((a, b) => a - b);
  row(tr('Ukuran'), tr('{0} mm (L × T × D)', `${it.w} × ${it.h} × ${it.d}`)); row(tr('Kemasan'), nameOf(finishOf(it.color).name)); row(tr('Kaki'), y0 ? tr('{0} mm, undur {1} mm dari depan', y0, PLINTH) : tr('Tiada')); if (it.top) row(tr('Kepak atas'), tr('{0} mm, lebih {1} mm di depan', it.top, OVER)); row(tr('Dari lantai'), it.z + ' mm');
  bays.forEach(b => {
    const F = fronts.filter(f => f.bay === b.i), D = F.filter(f => f.t === 'door'), L = F.filter(f => f.t === 'drawer'), T = tops(b.i);
    row(tr('Bahagian {0}', b.i + 1), `${b.w} mm · ${[D.length && tr('{0} pintu, lebar {1}', D.length, +D[0].w.toFixed(1)), L.length && tr('{0} laci, tinggi {1}', L.length, +L[0].h.toFixed(1)), T.length && tr(F.some(f => f.hidden) ? '{0} rak dalam pada {1}' : '{0} rak pada {1}', T.length, T.join(', '))].filter(Boolean).join(' · ') || tr('kosong')}`);
  });
  if (it.note) row(tr('Nota'), it.note);
  const groups = []; // bahagian dengan pembahagian tinggi yang sama berkongsi satu rantaian
  bays.forEach(b => { const v = stops([0, y0, y1, it.h, ...fronts.filter(f => f.bay === b.i && f.t !== 'shelf').flatMap(f => [f.y, f.y + f.h])]), g = groups.find(g => g.v.join() === v.join()); g ? g.n.push(b.i + 1) : groups.push({ v, n: [b.i + 1] }); });
  return { rows, lines: rows.reduce((n, r) => n + r[1].length, 0), groups, bays, fronts, y0, y1, tops };
}
function cabinetDetail(p, it, P, X0, Y0, W, H) {
  const { rows, lines, groups, bays, fronts, y0, y1, tops } = cabData(it), name = wrap(nameOf(it.name), 4.4, W - 40, 1), head = 11 + (name.length - 1) * 5, title = g => groups.length > 1 ? 'B' + g.n.join(',') : '';
  const cw = (g, s) => Math.max(levels(g.v, s).depth, tw(title(g), 2.4, 1)) + 2, colsW = s => groups.reduce((n, g) => n + cw(g, s), 0), BW = s => levels([...bays.map(b => b.x), it.w], s).depth;
  const s = pick(s => 8 + it.w / s + colsW(s) + 12 + (it.d + OVER) / s + 8 + IW <= W && head + 5 + it.h / s + BW(s) + 7 <= H), X = X0 + 8, Y = Y0 + head + 5 + it.h / s, x = v => X + v / s, y = v => Y - v / s;
  P.tag(X0 + 3, Y0 + 3, p.items.indexOf(it) + 1); name.forEach((t, i) => P.text(X0 + 8, Y0 + 4.2 + i * 5, t, 4.4, { b: 1 })); P.text(X0 + 11 + tw(name.at(-1), 4.4, 1), Y0 + 4.2 + (name.length - 1) * 5, tr('Kabinet · 1:{0}', s), 3);
  drawCabinet(P, it, X, Y, s, true);
  let g = P.chain([...bays.map(b => b.x), it.w], v => [x(v), Y], [0, 1], 1, s); if (bays.length > 1) P.dim([X, Y], [x(it.w), Y], [0, 1], g, it.w);
  P.dim([X, Y], [X, y(it.h)], [-1, 0], 1, it.h);
  let cx = x(it.w); for (const q of groups) { const w = cw(q, s); P.chain(q.v, v => [cx, y(v)], [1, 0], 1, s); P.text(cx + w / 2 + .5, y(it.h) - 2, title(q), 2.4, { a: 'middle', b: 1, c: DIM }); cx += w; }
  if (bays.length > 1) bays.forEach(b => P.text(x(b.x + b.w / 2), y(it.h) - 2, 'B' + (b.i + 1), Math.min(3, b.w / s * .5), { a: 'middle', b: 1, c: DIM }));
  for (const b of bays) { const T = tops(b.i); if (Math.min(9, ...T.map((t, i) => i ? (t - T[i - 1]) / s : 9)) > 2.6) T.forEach(t => { if (tw(t, 2.2) + 2 < (b.w - 36) / s) P.note(x(b.x + 18) + .8, y(t) - .6, t, 2.2, { c: DIM }); }); }
  // sisi: belakang di kiri, depan di kanan
  const S = cx + 12, sx = v => S + v / s; P.text(S, y(it.h) - 7.5, tr('Sisi (depan di kanan)'), 2.6, { c: SOFT }); P.poly([[0, 0], [0, it.h], [it.d, it.h], [it.d, y0], ...(y0 ? [[it.d - PLINTH, y0], [it.d - PLINTH, 0]] : [])].map(([a, b]) => [sx(a), y(b)]), .3);
  if (y0) P.line(S, y(y0), sx(it.d), y(y0)); if (fronts.some(f => f.t === 'door' || f.t === 'drawer')) P.line(sx(it.d - DOOR), y(y0), sx(it.d - DOOR), y(y1));
  if (it.top) { P.rect(S, y(it.h), (it.d + OVER) / s, it.top / s, .3, INK, '#ffffff'); P.dim([S, y(it.h)], [sx(it.d + OVER), y(it.h)], [0, -1], 0, it.d + OVER); }
  g = 1; if (y0) g = P.chain([0, it.d - PLINTH, it.d], v => [sx(v), Y], [0, 1], g, s); P.dim([S, Y], [sx(it.d), Y], [0, 1], g, it.d);
  const tx = X0 + W - IW, foot = [fronts.some(f => f.t === 'shelf') && tr('Rak: tinggi permukaan atas rak dari bawah kabinet.'), bays.length > 1 && tr('Lebar bahagian: ke tengah panel pembahagi.')].filter(Boolean), lh = Math.min(4.4, (H - 12) / (lines + foot.length)); let ty = Y0 + 11;
  for (const [a, L] of rows) { P.text(tx, ty, a, 2.7, { c: SOFT }); L.forEach(t => { P.text(tx + 23, ty, t, 2.7); ty += lh; }); }
  foot.forEach(t => { P.text(tx, ty + 1, t, 2.4, { c: SOFT }); ty += lh; });
}

/* ---------- senarai barang ---------- */
// Dua jarak yang berserenjang, supaya kedudukan barang boleh ditanda di lantai
export function fixPoint(p, it) {
  const g = wallGaps(p, it).sort((a, b) => a.gap - b.gap), a = g[0]; if (!a) return [];
  const b = g.find(q => Math.abs(q.f.d[0] * a.f.d[0] + q.f.d[1] * a.f.d[1]) < .7); return b ? [a, b] : [a];
}
// Jadual: col = [[tajuk, lebar mm], …] (jumlah ≤ 396), data = baris sel. Baris panjang dipecahkan, helaian ditambah ikut keperluan.
export function tableSheets(title, col, data) {
  const out = [], bottom = PH - MX - TB; let P, y;
  const page = () => { P = pen(); y = MX + 8; let x = MX; col.forEach(([t, w]) => { P.text(x + 1.5, y, t, 2.9, { b: 1 }); x += w; }); y += 2.5; P.line(MX, y, PW - MX, y, .4); out.push(P); };
  page();
  for (const row of data) {
    const cell = row.map((t, k) => wrap(t, 2.9, col[k][1] - 3)), h = Math.max(1, ...cell.map(c => c.length)) * 3.9 + 4.2; if (y + h > bottom) page();
    let x = MX; cell.forEach((L, k) => { L.forEach((t, j) => P.text(x + 1.5, y + 5.2 + j * 3.9, t, 2.9)); x += col[k][1]; }); y += h; P.line(MX, y, PW - MX, y, .08, SOFT);
  }
  return out.map(P => ({ title, scale: '–', o: P.all() }));
}
const scheduleSheets = p => tableSheets(tr('Senarai barang'), [['No.', 12], ['Barang', 72], ['L × T × D (mm)', 42], ['Dari lantai', 22], ['Kemasan', 36], ['Kedudukan (jarak ke dinding, mm)', 62], ['Nota', 150]].map(([t, w]) => [tr(t), w]), p.items.map((it, i) => {
  const g = fixPoint(p, it).map(q => `${q.f.label}: ${q.gap < -3 ? tr('masuk dinding {0}', -q.gap) : Math.max(0, q.gap)}`).join(' · ') || tr('Di luar bilik'), r = Math.round((it.rot % 360 + 360) % 360 * 10) / 10;
  return [i + 1, nameOf(it.name), `${it.w} × ${it.h} × ${it.d}`, it.z || '–', nameOf(finishOf(it.color).name), g + (r % 90 ? ' · ' + tr('pusing {0}°', r) : ''), it.note];
}));

/* ---------- set helaian ---------- */
const WHOLE = PH - TB - 2 * MX - 2, HALF = (WHOLE - 3) / 2;
// Dua lukisan sehelai; yang terlalu padat (tall) atau yang tinggal satu dapat satu helaian penuh. draw(p, q, P, X0, Y0, W, H)
export function pairSheets(p, list, title, draw, tall = () => false) {
  const page = []; for (const q of list) { const big = tall(q); if (big || !page.length || page.at(-1).big || page.at(-1).L.length > 1) page.push({ big, L: [q] }); else page.at(-1).L.push(q); }
  return page.map(({ big, L }) => { const P = pen(); L.forEach((q, j) => draw(p, q, P, MX + 2, MX - 1 + j * (HALF + 3), PW - 2 * MX - 4, L.length < 2 ? WHOLE : HALF)); return { title: title(L), scale: tr('Ikut lukisan'), o: P.all() }; });
}
export const wallFaces = p => rooms(p).flatMap(r => r.faces).filter(f => f.len > 300);
export const denseWall = D => keyCols(D.key, HALF - 12) > 2;
// extra = helaian tambahan (title, scale, o) yang dimasukkan sebelum bingkai dan nombor helaian dilukis.
export function sheets(p, date = '', extra = []) {
  const out = []; if (p.walls.length) out.push(planSheet(p));
  out.push(...pairSheets(p, wallFaces(p), q => tr('Pandangan dinding {0}', q.map(f => f.label).join(' & ')), elevation, f => denseWall(wallData(p, f))));
  out.push(...pairSheets(p, p.items.filter(i => i.bays), () => tr('Butiran kabinet'), cabinetDetail, it => cabData(it).lines * 4.4 + 21 > HALF));
  if (p.items.length) out.push(...scheduleSheets(p)); out.push(...extra);
  out.forEach((q, i) => {
    const P = pen(), y = PH - MX - TB + 4, cell = (x, l, t, w, b) => { let size = 3.8, L; do L = wrap(t, size, w, b); while (L.length * size * 1.12 > 9.8 && (size -= .2) > 1.4); P.text(x, y + 4.4, l, 2.4, { c: SOFT }); L.forEach((t, i) => P.text(x, y + 4.4 + (L.length > 1 ? 1 : 2.6) + size * (1 + i * 1.12), t, size, { b })); };
    P.rect(MX - 4, MX - 4, PW - 2 * MX + 8, PH - 2 * MX + 8, .5); P.line(MX - 4, y, PW - MX + 4, y, .5);
    cell(MX, tr('Projek'), p.name === 'Projek baru' ? tr(p.name) : p.name, 100, 1); cell(118, tr('Client'), p.client || '–', 60); cell(182, tr('Tajuk lukisan'), q.title, 84, 1); cell(270, tr('Skala (A3)'), q.scale, 32); cell(305, tr('Tarikh'), date || '–', 60); cell(PW - 32, tr('Helaian'), `${i + 1} / ${out.length}`, 26, 1);
    P.text(MX, y + 19.4, tr('Semua ukuran dalam mm. Skala betul hanya jika dicetak pada A3, 100%. Sahkan ukuran di tapak sebelum memotong. Jangan ukur terus dari kertas.'), 2.5, { c: SOFT }); q.o.push(...P.all());
  });
  return out;
}

const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), f2 = n => +n.toFixed(2);
export function toSVG(sh) {
  const st = q => `stroke="${q.w ? q.c : 'none'}" stroke-width="${q.w}" fill="${q.fill || 'none'}"${q.dash ? ` stroke-dasharray="${q.dash}"` : ''}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" role="img" aria-label="${esc(sh.title)}"><rect width="${PW}" height="${PH}" fill="#fff"/>` + sh.o.map(q =>
    q.k === 'line' ? `<line x1="${f2(q.x1)}" y1="${f2(q.y1)}" x2="${f2(q.x2)}" y2="${f2(q.y2)}" ${st(q)}/>` :
    q.k === 'poly' ? `<polygon points="${q.pts.map(a => a.map(f2)).join(' ')}" ${st(q)}/>` :
    q.k === 'circle' ? `<circle cx="${f2(q.x)}" cy="${f2(q.y)}" r="${f2(q.r)}" ${st(q)}/>` :
    `<text x="${f2(q.x)}" y="${f2(q.y)}" font-family="Helvetica,Arial,sans-serif" font-size="${q.size}" fill="${q.c}" text-anchor="${q.a}"${q.b ? ' font-weight="700"' : ''}${q.r ? ` transform="rotate(${f2(q.r)} ${f2(q.x)} ${f2(q.y)})"` : ''}>${esc(q.s)}</text>`).join('') + '</svg>';
}
export function toPDF(list, jsPDF) {
  const d = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3', compress: true });
  // fon asas PDF hanya ada huruf Latin; aksara lain ditukar supaya tak jadi simbol rosak
  const latin = s => s.replace(/[–—−]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/•/g, '·').replace(/[^\x20-\xff]/g, '?');
  list.forEach((sh, i) => {
    if (i) d.addPage('a3', 'landscape');
    for (const q of sh.o) {
      if (q.k === 'text') {
        d.setFont('helvetica', q.b ? 'bold' : 'normal'); d.setFontSize(q.size * 72 / 25.4); d.setTextColor(q.c); const t = latin(q.s), w = q.a === 'start' ? 0 : d.getTextWidth(t) / (q.a === 'middle' ? 2 : 1), r = q.r * Math.PI / 180;
        d.text(t, q.x - Math.cos(r) * w, q.y - Math.sin(r) * w, { angle: -q.r }); continue;
      }
      d.setLineDashPattern(q.dash || [], 0); if (q.w) { d.setLineWidth(q.w); d.setDrawColor(q.c); } if (q.fill) d.setFillColor(q.fill);
      const mode = q.fill && q.w ? 'FD' : q.fill ? 'F' : 'S';
      if (q.k === 'line') d.line(q.x1, q.y1, q.x2, q.y2);
      if (q.k === 'circle') d.circle(q.x, q.y, q.r, mode);
      if (q.k === 'poly') d.lines(q.pts.slice(1).map((a, j) => [a[0] - q.pts[j][0], a[1] - q.pts[j][1]]), ...q.pts[0], [1, 1], mode, true);
    }
  });
  return d;
}
