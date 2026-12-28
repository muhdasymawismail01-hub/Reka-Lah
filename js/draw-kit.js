// Asas semua lukisan tukang: kertas, lebar huruf, pen, garis ukuran, nombor barang dan jadual.
// Helaian ialah senarai primitif dalam mm kertas (A3 landskap). x ke kanan, y ke bawah.
import { inside, sat } from './model.js';
import { t as tr, addEN } from './i18n.js'; // tr: kerana t sudah dipakai untuk sudut dan teks

export const PW = 420,
  PH = 297,
  MX = 12,
  TB = 22; // kertas, jidar, tinggi kotak tajuk
export const INK = '#16181d',
  DIM = '#7a2e86',
  SOFT = '#6f7178',
  GHOST = '#c3c5ca',
  DASH = [1.2, 0.8];
const SCALES = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 300],
  RAD = Math.PI / 180;
addEN({ 'Ikut lukisan': 'As shown' });

/* ---------- teks ---------- */
// lebar huruf Helvetica (per 1000), aksara 32..126
const AFM = [
  '278278355556556889667191333333389584278333278278',
  '556'.repeat(10),
  '278278584584584556',
  '1015',
  '667667722722667611778722278500667556833722778667778722667611722667944667667611278278278469556',
  '333556556500556556278556556222222500222833556556556556333500278556500722500500500334260334584',
]
  .flatMap(s => s.match(/1015|.../g))
  .map(Number);
const charWidth = c => AFM[c.charCodeAt(0) - 32] || 600;
export const tw = (s, size, b) => (([...String(s)].reduce((w, c) => w + charWidth(c), 0) * size) / 1000) * (b ? 1.08 : 1);

// Pecahkan teks ikut lebar; tiada perkataan yang hilang.
export function wrap(s, size, max, b) {
  const L = [],
    fits = q => tw(q, size, b) <= max;
  let cur = '';
  for (let word of String(s).split(/\s+/).filter(Boolean)) {
    if (cur && fits(cur + ' ' + word)) {
      cur += ' ' + word;
      continue;
    }
    if (cur) L.push(cur);
    while (!fits(word)) {
      let n = word.length;
      while (n > 1 && !fits(word.slice(0, n))) n--;
      L.push(word.slice(0, n));
      word = word.slice(n);
    }
    cur = word;
  }
  if (cur) L.push(cur);
  return L;
}

/* ---------- geometri kecil ---------- */
export const square = ([x, y], r) => [
  [x - r, y - r],
  [x + r, y - r],
  [x + r, y + r],
  [x - r, y + r],
];
export const gapOf = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export function box(pts) {
  const X = pts.map(q => q[0]),
    Y = pts.map(q => q[1]);
  return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
}
// Sama seperti sat() dalam model.js, tetapi poligon yang jauh ditolak awal dengan kotaknya (ribuan semakan setiap helaian).
const bounds = new WeakMap(),
  boundsOf = p => bounds.get(p) || (bounds.set(p, box(p)), bounds.get(p));
export function touch(a, b, m = 0) {
  const p = boundsOf(a),
    q = boundsOf(b);
  return p[0] < q[2] + 1 && q[0] < p[2] + 1 && p[1] < q[3] + 1 && q[1] < p[3] + 1 && sat(a, b, m);
}
// Skala piawai pertama yang muat.
export function pick(ok) {
  const q = SCALES.find(ok);
  if (q) return q;
  let s = 350;
  while (!ok(s) && s < 1e5) s += 50;
  return s;
}

/* ---------- rantaian ukuran ---------- */
// Titik rantaian: bundar, tersusun; titik rapat (≤2 mm) digabung tetapi kedua-dua hujung dikekalkan.
export function stops(vals) {
  const v = [...new Set(vals.map(Math.round))].sort((a, b) => a - b),
    out = [];
  v.forEach((q, i) => {
    if (!out.length || q - out.at(-1) > 2) out.push(q);
    else if (i === v.length - 1 && out.length > 1) out[out.length - 1] = q;
  });
  return out;
}
// Aras nombor: 0 = muat atas garisnya sendiri; 1, 2, … = dinaikkan supaya tak bertindih.
export function levels(vals, s) {
  const v = stops(vals),
    used = [];
  const lv = v.slice(1).map((q, i) => {
    const mm = q - v[i],
      w = tw(mm, 2.4),
      c = (q + v[i]) / 2 / s;
    if (w + 1 <= mm / s) return 0;
    let k = 1;
    while (used.some(u => u.k === k && Math.abs(u.c - c) < (u.w + w) / 2 + 0.7)) k++;
    used.push({ k, c, w });
    return k;
  });
  const max = Math.max(0, ...lv);
  return { v, lv, max, depth: 5.6 + max * 2.7 };
}

/* ---------- pen ---------- */
// Tiga lapisan: garisan, kemudian ukuran dan nota berlatar putih, kemudian nombor barang.
export function pen() {
  const o = [],
    dims = [],
    tags = [];
  const put = (L, x, y, s, size, { c = INK, a = 'start', b = false, r = 0 }) =>
    L.push({ k: 'text', x, y, s: String(s), size, c, a, b: !!b, r });
  return {
    boxes: [], // ruang yang sudah ada teks; dielak oleh placeTag dan planNames
    all: () => [...o, ...dims, ...tags],
    line: (x1, y1, x2, y2, w = 0.18, c = INK, dash) => o.push({ k: 'line', x1, y1, x2, y2, w, c, dash }),
    poly: (pts, w = 0.18, c = INK, fill, dash) => o.push({ k: 'poly', pts, w, c, fill, dash }),
    rect(x, y, w, h, lw = 0.18, c = INK, fill, dash) {
      this.poly(
        [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ],
        lw,
        c,
        fill,
        dash,
      );
    },
    image: (x, y, w, h, src) => o.push({ k: 'image', x, y, w, h, src }),
    circle: (x, y, r, w = 0.18, c = INK, fill) => o.push({ k: 'circle', x, y, r, w, c, fill }),
    text: (x, y, s, size = 3, opt = {}) => put(o, x, y, s, size, opt),
    note(x, y, s, size, opt = {}) {
      const w = tw(s, size, opt.b) / 2 + 0.4,
        t = (opt.r || 0) * RAD,
        e = [Math.cos(t), Math.sin(t)],
        u = [e[1], -e[0]];
      const m = opt.a === 'middle' ? 0 : opt.a === 'end' ? 0.4 - w : w - 0.4;
      const B = [
        [-w, -0.3],
        [w, -0.3],
        [w, size * 0.76],
        [-w, size * 0.76],
      ].map(([i, j]) => [x + e[0] * (i + m) + u[0] * j, y + e[1] * (i + m) + u[1] * j]);
      dims.push({ k: 'poly', pts: B, w: 0, c: '#ffffff', fill: '#ffffff' });
      put(dims, x, y, s, size, opt);
      this.boxes.push(B);
    },
    // Bulatan bernombor. from = titik barang jika nombor terpaksa diletak di luar; code = kod kecil di bawah nombor.
    tag(x, y, n, from, code) {
      const R = code ? 3 : 2.6;
      if (from) {
        const L = gapOf([x, y], from) || 1,
          [x2, y2] = from;
        tags.unshift(
          { k: 'line', x1: x + ((x2 - x) * R) / L, y1: y + ((y2 - y) * R) / L, x2, y2, w: 0.15, c: INK },
          { k: 'circle', x: x2, y: y2, r: 0.45, w: 0.1, c: INK, fill: INK },
        );
      }
      tags.push({ k: 'circle', x, y, r: R, w: 0.25, c: INK, fill: '#ffffff' });
      put(tags, x, y + (code ? 0.1 : 0.95), n, String(n).length > 2 ? 2.1 : 2.7, { a: 'middle', b: 1 });
      if (code) put(tags, x, y + 1.9, code, 1.7, { a: 'middle' });
    },
    // Garis ukuran p→q di sebelah n. gap = ruang bebas pertama dari objek; pulangkan ruang bebas seterusnya.
    dim(p, q, n, gap, label, lv = 0, max = lv) {
      const L = gapOf(p, q);
      if (L < 0.01) return gap;
      const d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
      let r = (Math.atan2(d[1], d[0]) * 180) / Math.PI;
      if (r > 89.9) r -= 180;
      if (r <= -90.1) r += 180;
      const t = r * RAD,
        u = [Math.sin(t), -Math.cos(t)],
        off = gap + (u[0] * n[0] + u[1] * n[1] > 0 ? 1.2 : 4 + max * 2.7);
      const g = Math.min(1.5, off / 2),
        to = (a, m) => [a[0] + n[0] * m, a[1] + n[1] * m],
        P = to(p, off),
        Q = to(q, off);
      for (const [a, A] of [
        [p, P],
        [q, Q],
      ]) {
        this.line(...to(a, g), ...to(A, 1.2), 0.1, DIM);
        this.line(A[0] - (d[0] + n[0]) * 0.8, A[1] - (d[1] + n[1]) * 0.8, A[0] + (d[0] + n[0]) * 0.8, A[1] + (d[1] + n[1]) * 0.8, 0.3, DIM);
      }
      this.line(...P, ...Q, 0.13, DIM);
      const k = 0.8 + lv * 2.7,
        m = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2],
        at = [m[0] + u[0] * k, m[1] + u[1] * k];
      if (lv) this.line(...m, ...at, 0.1, DIM);
      this.note(...at, label, 2.4, { a: 'middle', r, c: DIM });
      return gap + 5.6 + max * 2.7;
    },
    chain(vals, at, n, gap, s) {
      const { v, lv, max, depth } = levels(vals, s);
      lv.forEach((k, i) => this.dim(at(v[i]), at(v[i + 1]), n, gap, v[i + 1] - v[i], k, max));
      return gap + depth;
    },
  };
}

// Letak nombor n: dalam bentuk kalau boleh; kalau tidak, di tepi dengan garis penunjuk.
// taken = pusat nombor lain, tak akan bertindih. ok(q) = tempat yang disukai. code = kod kecil bawah nombor.
export function placeTag(P, taken, c, shape, n, ok = () => true, code = '') {
  const thin = Math.min(...shape.map((a, i) => gapOf(a, shape[(i + 1) % shape.length]))) < 4.5;
  const space = code ? 6.8 : 6,
    half = code ? 2.8 : 2.4;
  let best = c,
    cost = 1e9;
  for (let r = 0; r < 34 && r <= cost; r += 1.9)
    for (let i = 0; i < (r ? 16 : 1); i++) {
      // lebih jauh daripada kos terbaik tak mungkin lebih baik
      const a = (i * Math.PI) / 8,
        q = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r],
        B = square(q, half);
      if (taken.some(t => gapOf(t, q) < space)) continue;
      const v =
        r +
        (inside(q, shape) ? 0 : 5) +
        (thin && touch(B, shape, 0) ? 12 : 0) +
        (ok(q) ? 0 : 40) +
        (P.boxes.some(b => touch(b, B, 0)) ? 15 : 0);
      if (v < cost - 0.01) {
        cost = v;
        best = q;
      }
    }
  taken.push(best);
  let k = 0;
  if (code) while (k < 1 && inside([c[0] + (best[0] - c[0]) * k, c[1] + (best[1] - c[1]) * k], shape)) k += 0.02; // penunjuk berhenti di tepi simbol
  P.tag(...best, n, inside(best, shape) && !thin ? null : [c[0] + (best[0] - c[0]) * k, c[1] + (best[1] - c[1]) * k], code);
}

/* ---------- cari ruang kosong ---------- */
const VAL = 2.4; // saiz huruf ukuran
const crowded = (P, B, avoid) => avoid.some(z => touch(z, B, 0)) || P.boxes.some(z => touch(z, B, 0));
// Tengah kotak w × h yang bebas di dalam poligon I dan di luar hole, paling dekat dengan near; null kalau tiada.
export function freeSpot(P, I, w, h, near, avoid = [], hole = null) {
  const [X0, Y0, X1, Y1] = box(I),
    N = 36,
    third = [-0.5, -0.17, 0.17, 0.5];
  let best = null,
    far = Infinity;
  for (let i = 1; i < N; i++)
    for (let j = 1; j < N; j++) {
      const q = [X0 + ((X1 - X0) * i) / N, Y0 + ((Y1 - Y0) * j) / N],
        v = gapOf(q, near);
      if (v >= far) continue;
      const pts = third.flatMap(a => [-0.5, 0, 0.5].map(b => [q[0] + a * w, q[1] + b * h]));
      if (!pts.every(z => inside(z, I) && !(hole && inside(z, hole)))) continue;
      if (crowded(P, [pts[0], pts[9], pts[11], pts[2]], avoid)) continue;
      best = q;
      far = v;
    }
  return best;
}
// Ukuran a→b di dalam lukisan. Nilai digelongsorkan ke tempat bebas; shift = anjakan garis (mm kertas) ke arah n.
// Pulangkan kawasan garis untuk dielak oleh teks lain, atau null kalau tiada tempat untuk nilai.
export function measure(P, a, b, value, avoid = [], n = [0, 0], shift = [0]) {
  const L = gapOf(a, b);
  if (L < 0.02) return null;
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
    w = tw(value, VAL) + 1,
    out = (w / 2 + 1) / L,
    turn = d[0] < -0.01 || (Math.abs(d[0]) <= 0.01 && d[1] > 0) ? -1 : 1, // teks sentiasa boleh dibaca dari bawah atau kanan
    e = [d[0] * turn, d[1] * turn],
    u = [e[1], -e[0]];
  const spots = w < L - 1 ? [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8] : [1 + out, -out];
  for (const k of shift)
    for (const f of spots) {
      const to = (t, m = 0) => [a[0] + n[0] * k + d[0] * L * t + u[0] * m, a[1] + n[1] * k + d[1] * L * t + u[1] * m],
        c = to(f, 0.8),
        half = w / 2 / L;
      if (Math.min(f, 1 - f) > 0 && half > Math.min(f, 1 - f)) continue;
      if (crowded(P, [to(f - half, 0.4), to(f + half, 0.4), to(f + half, 0.9 + VAL * 0.8), to(f - half, 0.9 + VAL * 0.8)], avoid)) continue;
      if (k) for (const q of [a, b]) P.line(q[0], q[1], q[0] + n[0] * (k + 0.8), q[1] + n[1] * (k + 0.8), 0.1, DIM);
      const from = to(Math.min(0, f - half)),
        end = to(Math.max(1, f + half));
      P.line(...from, ...end, 0.13, DIM);
      for (const q of [to(0), to(1)]) {
        const m = [(d[0] + u[0]) * 0.8, (d[1] + u[1]) * 0.8];
        P.line(q[0] - m[0], q[1] - m[1], q[0] + m[0], q[1] + m[1], 0.3, DIM);
      }
      P.note(...c, value, VAL, { a: 'middle', r: Math.atan2(e[1], e[0]) / RAD, c: DIM });
      return [to(0, -0.5), to(1, -0.5), to(1, 0.5), to(0, 0.5)];
    }
  return null;
}
// Teks di ruang kosong poligon I dengan garis penunjuk ke pt. false kalau tiada ruang.
export function callout(P, I, pt, text, avoid = [], c = INK) {
  const w = tw(text, 2.6, 1) + 1.4,
    q = freeSpot(P, I, w, 3.6, pt, avoid);
  if (!q) return false;
  const [dx, dy] = [pt[0] - q[0], pt[1] - q[1]],
    k = Math.min(1, w / 2 / Math.abs(dx || 1e-9), 1.6 / Math.abs(dy || 1e-9));
  P.line(q[0] + dx * k, q[1] + dy * k, ...pt, 0.15, c);
  P.note(q[0], q[1] + 0.9, text, 2.6, { a: 'middle', b: 1, c });
  return true;
}
// Lajur petunjuk di kanan. y bergerak ke bawah setiap kali sesuatu ditulis.
export function sidebar(P, x, y, W) {
  return {
    y,
    head(t) {
      this.y += 3;
      P.text(x, this.y, t, 3.4, { b: 1, c: DIM });
      this.y += 5.4;
    },
    // draw(x tengah simbol, y tengah) kemudian teks di sebelahnya
    row(draw, t) {
      draw(x + 5, this.y - 1);
      for (const q of wrap(t, 2.6, W - 13)) {
        P.text(x + 13, this.y, q, 2.6);
        this.y += 3.5;
      }
      this.y += 2;
    },
    pair(name, value) {
      P.text(x, this.y, name, 2.6, { c: SOFT });
      for (const q of wrap(value, 2.8, W - 32, 1)) {
        P.text(x + 32, this.y, q, 2.8, { b: 1 });
        this.y += 3.6;
      }
      this.y += 1.4;
    },
    para(t) {
      for (const q of wrap(t, 2.6, W)) {
        P.text(x, this.y, q, 2.6);
        this.y += 3.5;
      }
      this.y += 1;
    },
  };
}

/* ---------- helaian ---------- */
// Jadual bersambung. sections = [{ head, note, col: [[tajuk, lebar mm], …], data: [[sel, …], …] }]; jumlah lebar ≤ 396.
// Baris panjang dipecahkan, helaian ditambah ikut keperluan.
export function tableSheets(title, sections) {
  const out = [],
    bottom = PH - MX - TB;
  let P, y;
  const page = () => {
    P = pen();
    y = MX + 8;
    out.push(P);
  };
  const heads = col => {
    let x = MX;
    for (const [t, w] of col) {
      P.text(x + 1.5, y, t, 2.9, { b: 1 });
      x += w;
    }
    y += 2.5;
    P.line(MX, y, PW - MX, y, 0.4);
  };
  const row = (cells, col) => {
    const L = cells.map((t, k) => wrap(t, 2.9, col[k][1] - 3)),
      h = Math.max(1, ...L.map(c => c.length)) * 3.9 + 4.2;
    if (y + h > bottom) {
      page();
      heads(col);
    }
    let x = MX;
    L.forEach((c, k) => {
      c.forEach((t, j) => P.text(x + 1.5, y + 5.2 + j * 3.9, t, 2.9));
      x += col[k][1];
    });
    y += h;
    P.line(MX, y, PW - MX, y, 0.08, SOFT);
  };
  page();
  sections.forEach(({ head, note, col, data }, i) => {
    if (i) {
      y += 14;
      if (y + 25 > bottom) page();
    }
    if (head) {
      P.text(MX + 1.5, y, head, 4, { b: 1, c: DIM });
      y += 7;
    }
    heads(col);
    data.forEach(q => row(q, col));
    for (const t of note ? wrap(note, 2.7, PW - 2 * MX - 3) : []) {
      y += 5;
      if (y > bottom) page();
      P.text(MX + 1.5, y, t, 2.7, { c: SOFT });
    }
  });
  return out.map(P => ({ title, scale: '–', o: P.all() }));
}

export const WHOLE = PH - TB - 2 * MX - 2,
  HALF = (WHOLE - 3) / 2; // tinggi satu lukisan: sehelai penuh atau separuh
// Dua lukisan sehelai; yang terlalu padat (tall) atau yang tinggal satu dapat sehelai penuh. draw(p, q, P, X0, Y0, W, H)
export function pairSheets(p, list, title, draw, tall = () => false) {
  const pages = [];
  for (const q of list) {
    const big = tall(q),
      last = pages.at(-1);
    if (big || !last || last.big || last.L.length > 1) pages.push({ big, L: [q] });
    else last.L.push(q);
  }
  return pages.map(({ L }) => {
    const P = pen(),
      H = L.length < 2 ? WHOLE : HALF;
    L.forEach((q, j) => draw(p, q, P, MX + 2, MX - 1 + j * (HALF + 3), PW - 2 * MX - 4, H));
    return { title: title(L), scale: tr('Ikut lukisan'), o: P.all() };
  });
}
