// Lukisan tukang. Setiap helaian ialah senarai primitif dalam mm kertas (A3 landskap).
// Senarai yang sama dilukis ke skrin (toSVG) dan ke PDF (toPDF), jadi kedua-duanya sentiasa sama.
import { rooms, openingsOnFace, openingCenter, faceItems, wallGaps, wallDir, toWorld, cabinetParts, wallLen, corners, inside, sat } from './model.js';
import { defOf, symbol, finishOf, BAYS } from './catalog.js';

export const PW = 420, PH = 297;
const MX = 12, TB = 22, SCALES = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 300];
const INK = '#16181d', DIM = '#7a2e86', SOFT = '#8b8d94';
const tw = (s, size) => String(s).length * size * .52;

function pen() {
  const o = [];
  return {
    o,
    line: (x1, y1, x2, y2, w = .18, c = INK, dash) => o.push({ k: 'line', x1, y1, x2, y2, w, c, dash }),
    poly: (pts, w = .18, c = INK, fill, dash) => o.push({ k: 'poly', pts, w, c, fill, dash }),
    rect(x, y, w, h, lw = .18, c = INK, fill, dash) { this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], lw, c, fill, dash); },
    circle: (x, y, r, w = .18, c = INK, fill) => o.push({ k: 'circle', x, y, r, w, c, fill }),
    text: (x, y, s, size = 3, opt = {}) => o.push({ k: 'text', x, y, s: String(s), size, c: opt.c || INK, a: opt.a || 'start', b: !!opt.b, r: opt.r || 0 }),
    // garis ukuran dari p ke q, dianjak sejauh off ke arah n
    dim(p, q, n, off, label, up = 0) {
      const P = [p[0] + n[0] * off, p[1] + n[1] * off], Q = [q[0] + n[0] * off, q[1] + n[1] * off], L = Math.hypot(Q[0] - P[0], Q[1] - P[1]); if (L < .4) return;
      const d = [(Q[0] - P[0]) / L, (Q[1] - P[1]) / L], g = Math.min(1.5, off / 2);
      for (const [a, A] of [[p, P], [q, Q]]) { this.line(a[0] + n[0] * g, a[1] + n[1] * g, A[0] + n[0] * 1.2, A[1] + n[1] * 1.2, .1, DIM); this.line(A[0] - d[0] * .8 - n[0] * .8, A[1] - d[1] * .8 - n[1] * .8, A[0] + d[0] * .8 + n[0] * .8, A[1] + d[1] * .8 + n[1] * .8, .3, DIM); }
      this.line(P[0], P[1], Q[0], Q[1], .13, DIM);
      let r = Math.atan2(d[1], d[0]) * 180 / Math.PI; if (r > 89.9) r -= 180; if (r <= -90.1) r += 180;
      const t = r * Math.PI / 180, u = [Math.sin(t), -Math.cos(t)], k = .8 + up * 2.7;
      this.text((P[0] + Q[0]) / 2 + u[0] * k, (P[1] + Q[1]) / 2 + u[1] * k, label, 2.4, { a: 'middle', r, c: DIM });
    },
    // rantaian ukuran; nombor yang sempit dinaikkan berselang supaya tak bertindih
    chain(vals, at, n, off, s) {
      const v = [...new Set(vals.map(Math.round))].sort((a, b) => a - b).filter((q, i, l) => !i || q - l[i - 1] > 2); let up = 0;
      for (let i = 1; i < v.length; i++) { const mm = v[i] - v[i - 1], tight = mm / s < tw(mm, 2.4) + 1; up = tight ? up % 2 + 1 : 0; this.dim(at(v[i - 1]), at(v[i]), n, off, mm, up); }
    },
  };
}
const pick = (wmm, hmm, W, H) => SCALES.find(s => wmm / s <= W && hmm / s <= H) || Math.ceil(Math.max(wmm / W, hmm / H) / 50) * 50;

function tag(P, x, y, n) { P.circle(x, y, 2.6, .25, INK, '#ffffff'); P.text(x, y + .95, n, 2.7, { a: 'middle', b: 1 }); }

function planSheet(p, num) {
  const P = pen(), pts = p.walls.flatMap(w => [w.a, w.b]), X = pts.map(q => q[0]), Y = pts.map(q => q[1]);
  const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), W = PW - 2 * MX, H = PH - TB - 2 * MX;
  const s = pick(x1 - x0, y1 - y0, W - 50, H - 48), ox = MX + (W - (x1 - x0) / s) / 2, oy = MX + (H - (y1 - y0) / s) / 2;
  const at = q => [ox + (q[0] - x0) / s, oy + (q[1] - y0) / s], R = rooms(p);
  for (const it of p.items) if (defOf(it.type).flat) drawTop(P, it, at, s, SOFT);
  for (const it of p.items) if (!defOf(it.type).flat) drawTop(P, it, at, s, defOf(it.type).hang ? SOFT : INK);
  for (const w of p.walls) { // dinding, dipotong pada bukaan
    const d = wallDir(w), n = [-d[1], d[0]], L = wallLen(w), h = w.t / 2, joined = e => p.walls.some(v => v !== w && [v.a, v.b].some(q => Math.hypot(q[0] - e[0], q[1] - e[1]) < 2));
    const q = (u, v) => at([w.a[0] + d[0] * u + n[0] * v, w.a[1] + d[1] * u + n[1] * v]);
    const O = p.openings.filter(o => o.wall === w.id).sort((a, b) => a.pos - b.pos); let u = joined(w.a) ? -h : 0; const end = L + (joined(w.b) ? h : 0);
    for (const o of [...O, null]) { const e = o ? o.pos - o.w / 2 : end; if (e > u) P.poly([q(u, -h), q(e, -h), q(e, h), q(u, h)], .1, '#33353c', '#33353c'); if (o) u = o.pos + o.w / 2; }
    for (const o of O) {
      const a = o.pos - o.w / 2, b = o.pos + o.w / 2;
      if (o.kind === 'window') { P.poly([q(a, -h), q(b, -h), q(b, h), q(a, h)], .2, INK, '#ffffff'); P.line(...q(a, 0), ...q(b, 0), .2); }
      else { const v = o.swing ? -1 : 1, e = o.flip ? b : a, k = o.flip ? -1 : 1, arc = []; for (let i = 0; i <= 12; i++) { const t = i * Math.PI / 24; arc.push(q(e + k * Math.cos(t) * o.w, v * (h + Math.sin(t) * o.w))); } P.line(...q(e, v * h), ...arc.at(-1), .3); for (let i = 1; i < arc.length; i++) P.line(...arc[i - 1], ...arc[i], .12); }
    }
  }
  const taken = [];
  for (const r of R) for (const f of r.faces) {
    const out = [-f.n[0], -f.n[1]], m = [(f.p[0] + f.q[0]) / 2, (f.p[1] + f.q[1]) / 2], t = p.walls.find(w => w.id === f.walls[0]).t;
    const c = at([m[0] + f.n[0] * 7 * s * .8, m[1] + f.n[1] * 7 * s * .8]);
    P.poly([[c[0] + out[0] * 5, c[1] + out[1] * 5], [c[0] + f.d[0] * 2.6, c[1] + f.d[1] * 2.6], [c[0] - f.d[0] * 2.6, c[1] - f.d[1] * 2.6]], .1, DIM, DIM);
    taken.push(c); P.circle(...c, 2.8, .2, DIM, '#ffffff'); P.text(c[0], c[1] + 1, f.label, 2.9, { a: 'middle', b: 1, c: DIM });
    const shared = R.some(q => q !== r && q.faces.some(g => g.walls.some(w => f.walls.includes(w)))); if (shared) continue;
    const pt = u => at([f.p[0] + f.d[0] * u, f.p[1] + f.d[1] * u]), O = openingsOnFace(p, f), base = t / s;
    if (O.length) P.chain([0, f.len, ...O.flatMap(({ o, s: u }) => [u - o.w / 2, u + o.w / 2])], pt, out, base + 6, s);
    P.dim(pt(0), pt(f.len), out, base + (O.length ? 15 : 8), f.len);
  }
  // nombor barang dan nama bilik
  p.items.forEach((it, i) => { let c = at([it.x, it.y]); while (taken.some(t => Math.hypot(t[0] - c[0], t[1] - c[1]) < 5.4)) c = [c[0] + 5.5, c[1]]; taken.push(c); tag(P, ...c, i + 1); });
  for (const r of R) {
    // cari ruang kosong paling dekat dengan tengah bilik untuk nama
    const w = Math.max(tw(r.name, 3.8), 24), m = at(r.c), I = r.inner.map(at), solid = p.items.filter(i => !defOf(i.type).flat).map(i => corners(i).map(at));
    let c = m, best = 1e9;
    for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) {
      const X = I.map(q => q[0]), Y = I.map(q => q[1]), q = [Math.min(...X) + (Math.max(...X) - Math.min(...X)) * i / 30, Math.min(...Y) + (Math.max(...Y) - Math.min(...Y)) * j / 30];
      const B = [[q[0] - w / 2 - 1, q[1] - 5], [q[0] + w / 2 + 1, q[1] - 5], [q[0] + w / 2 + 1, q[1] + 6], [q[0] - w / 2 - 1, q[1] + 6]]; if (!B.every(z => inside(z, I))) continue;
      const score = Math.hypot(q[0] - m[0], q[1] - m[1]) + 200 * solid.filter(z => sat(z, B, 0)).length + 100 * taken.filter(t => Math.abs(t[0] - q[0]) < w / 2 + 3 && Math.abs(t[1] - q[1]) < 8).length;
      if (score < best) { best = score; c = q; }
    }
    P.rect(c[0] - w / 2 - 1, c[1] - 4.4, w + 2, 9.6, 0, '#ffffff', '#ffffff');
    P.text(c[0], c[1], r.name, 3.8, { a: 'middle', b: 1 }); P.text(c[0], c[1] + 4, (r.area / 1e6).toFixed(1) + ' m²', 2.8, { a: 'middle' });
  }
  return { title: 'Pelan lantai', scale: '1:' + s, o: P.o, num };
}
function drawTop(P, it, at, s, c) {
  const w = (x, y) => at(toWorld(it, x, y)), dash = it.z > 1000 ? [1.2, .8] : undefined;
  for (const [k, ...a] of symbol(it)) {
    if (k === 'r') P.poly([w(a[0], a[1]), w(a[0] + a[2], a[1]), w(a[0] + a[2], a[1] + a[3]), w(a[0], a[1] + a[3])], .16, c, undefined, dash);
    if (k === 'p') P.poly(a[0].map(q => w(...q)), .16, c);
    if (k === 'c') P.circle(...w(a[0], a[1]), a[2] / s, .16, c);
    if (k === 'l') P.line(...w(a[0], a[1]), ...w(a[2], a[3]), .12, c, dash);
  }
}
// Muka kabinet pada kertas. X,Y = penjuru kiri bawah.
function drawCabinet(P, it, X, Y, s, detail) {
  const { fronts, bays, y0, y1 } = cabinetParts(it), r = (x, y, w, h, ...a) => P.rect(X + x / s, Y - (y + h) / s, w / s, h / s, ...a);
  r(0, 0, it.w, it.h, .3, INK, '#ffffff');
  if (y0) P.line(X, Y - y0 / s, X + it.w / s, Y - y0 / s); if (it.top) P.line(X, Y - y1 / s, X + it.w / s, Y - y1 / s, .3);
  for (const f of fronts) {
    if (f.t === 'shelf') { if (!f.hidden) r(f.x, f.y, f.w, f.h, .12); else if (detail) P.line(X + f.x / s, Y - f.y / s, X + (f.x + f.w) / s, Y - f.y / s, .12, SOFT, [1.2, .8]); continue; }
    r(f.x, f.y, f.w, f.h, .2, INK, f.t === 'open' ? '#f0eef2' : undefined);
    if (f.t === 'door') { // garis putus-putus menuju engsel
      const a = f.hinge === 'l' ? f.x : f.x + f.w, b = f.hinge === 'l' ? f.x + f.w : f.x, m = Y - (f.y + f.h / 2) / s;
      P.line(X + b / s, Y - f.y / s, X + a / s, m, .1, SOFT, [1.2, .8]); P.line(X + b / s, Y - (f.y + f.h) / s, X + a / s, m, .1, SOFT, [1.2, .8]);
    }
    if (f.t === 'drawer') P.line(X + (f.x + f.w * .35) / s, Y - (f.y + f.h * .75) / s, X + (f.x + f.w * .65) / s, Y - (f.y + f.h * .75) / s, .3);
  }
  return bays;
}
function elevation(p, f, P, X0, Y0, W, H) {
  const s = pick(f.len, p.height, W - 95, H - 35), X = X0 + 16, Y = Y0 + 12 + p.height / s, x = v => X + v / s, y = v => Y - v / s;
  P.text(X0, Y0 + 4, `Dinding ${f.label}`, 4.4, { b: 1, c: DIM }); P.text(X0 + 27, Y0 + 4, `${f.room.name} · 1:${s}`, 3);
  P.rect(X, y(p.height), f.len / s, p.height / s, .45); P.line(X - 4, Y, x(f.len) + 4, Y, .7);
  const E = [0, f.len], V = [0, p.height], I = faceItems(p, f), clip = v => Math.max(0, Math.min(f.len, v));
  for (const { o, s: c } of openingsOnFace(p, f)) {
    const a = c - o.w / 2; P.rect(x(a), y(o.sill + o.h), o.w / s, o.h / s, .3, INK, o.kind === 'window' ? '#eaf3f6' : '#ffffff');
    if (o.kind === 'window') { P.line(x(c), y(o.sill), x(c), y(o.sill + o.h)); V.push(o.sill); } else P.circle(x(a + o.w * .9), y(1000), .5);
    P.text(x(c), y(o.sill + o.h / 2) + 1, o.kind === 'window' ? 'Tingkap' : 'Pintu', 2.6, { a: 'middle', c: SOFT }); E.push(a, a + o.w); V.push(o.sill + o.h);
  }
  const key = []; // langsir dilukis garis luar sahaja supaya tingkap masih nampak
  for (const { it, s0, s1, front } of [...I].sort((a, b) => a.it.z - b.it.z)) {
    const a = clip(s0), b = clip(s1), w = b - a, thin = defOf(it.type).b === 'curtain';
    if (it.bays && front && a === s0 && b === s1) { const B = drawCabinet(P, it, x(a), y(it.z), s, false); if (B.length > 1) P.chain([...B.map(q => a + q.x), b], v => [x(v), y(it.z + it.h)], [0, -1], 3, s); }
    else P.rect(x(a), y(it.z + it.h), w / s, it.h / s, .25, thin ? SOFT : INK, thin ? undefined : '#ffffff', thin ? [1.5, 1] : undefined);
    E.push(a, b); V.push(it.z, it.z + it.h); key.push([p.items.indexOf(it) + 1, it, (a + b) / 2]);
  }
  const used = []; for (const [n, it, c] of key) { let q = [x(c), y(it.z + it.h / 2)]; while (used.some(u => Math.hypot(u[0] - q[0], u[1] - q[1]) < 5.6)) q = [q[0], q[1] + 5.7]; used.push(q); tag(P, ...q, n); }
  P.chain(E, v => [x(v), Y], [0, 1], 7, s); P.dim([x(0), Y], [x(f.len), Y], [0, 1], 14, f.len);
  P.chain(V, v => [x(f.len), y(v)], [1, 0], 8, s); P.dim([X, y(0)], [X, y(p.height)], [-1, 0], 8, p.height);
  let ky = y(p.height) + 2; const kx = x(f.len) + 22;
  for (const [n, it] of key) { if (ky > Y0 + H - 6) break; tag(P, kx, ky, n); P.text(kx + 4.5, ky, it.name.slice(0, 32), 2.8, { b: 1 }); P.text(kx + 4.5, ky + 3.4, `${it.w} × ${it.h} × ${it.d}${it.z ? ' · dari lantai ' + it.z : ''}`, 2.5); ky += 8.4; }
  if (!key.length) P.text(kx - 2, ky, 'Tiada barang pada dinding ini', 2.8, { c: SOFT });
}
function cabinetDetail(p, it, P, X0, Y0, W, H) {
  const s = pick(it.w + it.d, it.h, W - 125, H - 38), X = X0 + 16, Y = Y0 + 16 + it.h / s, n = p.items.indexOf(it) + 1, S = X + it.w / s + 40;
  tag(P, X0 + 3, Y0 + 3, n); P.text(X0 + 8, Y0 + 4.2, it.name, 4.4, { b: 1 }); P.text(X0 + 11 + tw(it.name, 4.8), Y0 + 4.2, `Kabinet · 1:${s}`, 3);
  const B = drawCabinet(P, it, X, Y, s, true), { fronts, y0, y1 } = cabinetParts(it);
  P.chain([...B.map(b => b.x), it.w], v => [X + v / s, Y], [0, 1], 6, s); P.dim([X, Y], [X + it.w / s, Y], [0, 1], 13, it.w);
  const lv = [0, y0, y1, it.h], last = Math.max(0, ...B.map(b => b.i)), edges = i => fronts.filter(f => f.bay === i && f.t !== 'shelf').flatMap(f => [f.y, f.y + f.h]);
  P.chain([...lv, ...edges(last)], v => [X + it.w / s, Y - v / s], [1, 0], 7, s); P.dim([X, Y], [X, Y - it.h / s], [-1, 0], 8, it.h);
  for (const f of fronts) if (f.t === 'drawer' && f.bay !== last && f.h / s > 4) P.text(X + (f.x + f.w) / s - 1, Y - f.y / s - 1, Math.round(f.h), 2.2, { a: 'end', c: DIM });
  B.forEach(b => P.text(X + (b.x + b.w / 2) / s, Y - it.h / s - 2, b.i + 1, 3, { a: 'middle', b: 1, c: DIM }));
  P.text(S, Y0 + 12, 'Sisi', 2.8, { c: SOFT }); P.rect(S, Y - it.h / s, it.d / s, it.h / s, .3); // depan di sebelah kanan
  if (y0) { P.line(S, Y - y0 / s, S + it.d / s, Y - y0 / s); P.line(S + (it.d - 50) / s, Y, S + (it.d - 50) / s, Y - y0 / s); }
  P.line(S + (it.d - 18) / s, Y - y0 / s, S + (it.d - 18) / s, Y - y1 / s); if (it.top) P.line(S, Y - y1 / s, S + it.d / s, Y - y1 / s, .3);
  P.dim([S, Y], [S + it.d / s, Y], [0, 1], 6, it.d);
  let tx = S + it.d / s + 14, ty = Y0 + 16; const row = (a, b) => { P.text(tx, ty, a, 2.7, { c: SOFT }); P.text(tx + 22, ty, b, 2.7); ty += 4.6; };
  row('Kemasan', finishOf(it.color).name); row('Kaki', y0 ? y0 + ' mm' : 'Tiada'); if (it.top) row('Kepak atas', it.top + ' mm'); row('Dari lantai', it.z + ' mm');
  B.forEach(b => { const q = it.bays[b.i], t = BAYS[q.k]; row(`Bahagian ${b.i + 1}`, `${b.w} mm · ${[[q.n, t.n], [q.m, t.m]].filter(([c, l]) => l && c).map(([c, l]) => `${c} ${l.toLowerCase()}`).join(', ') || 'kosong'}`); });
  if (it.note) row('Nota', it.note.slice(0, 46));
}
// Dua jarak yang berserenjang, supaya kedudukan barang boleh ditanda di lantai
export function fixPoint(p, it) {
  const g = wallGaps(p, it).sort((a, b) => a.gap - b.gap), a = g[0]; if (!a) return [];
  const b = g.find(q => Math.abs(q.f.d[0] * a.f.d[0] + q.f.d[1] * a.f.d[1]) < .7); return b ? [a, b] : [a];
}
function scheduleSheets(p) {
  const col = [['No.', 12], ['Barang', 72], ['L × T × D (mm)', 48], ['Dari lantai', 26], ['Kemasan', 42], ['Kedudukan (jarak ke dinding, mm)', 86], ['Nota', 110]], per = 26, out = [];
  for (let i = 0; i < p.items.length; i += per) {
    const P = pen(); let y = MX + 8, x = MX; col.forEach(([t, w]) => { P.text(x + 1.5, y, t, 2.9, { b: 1 }); x += w; }); P.line(MX, y + 2.5, PW - MX, y + 2.5, .4);
    p.items.slice(i, i + per).forEach((it, j) => {
      y += 8.6; x = MX; const g = fixPoint(p, it).map(q => `${q.f.label}: ${Math.max(0, q.gap)}`).join('  ·  ');
      [i + j + 1, it.name.slice(0, 40), `${it.w} × ${it.h} × ${it.d}`, it.z || '–', finishOf(it.color).name, g || 'Di luar bilik', it.note.slice(0, 66)].forEach((t, k) => { P.text(x + 1.5, y, t, 2.9); x += col[k][1]; });
      P.line(MX, y + 2.8, PW - MX, y + 2.8, .08, SOFT);
    });
    out.push({ title: 'Senarai barang', scale: '–', o: P.o });
  }
  return out;
}
export function sheets(p, date = '') {
  const out = []; if (p.walls.length) out.push(planSheet(p));
  const F = rooms(p).flatMap(r => r.faces).filter(f => f.len > 300), half = (PH - TB - 20) / 2;
  const pairs = (L, title, draw) => { for (let i = 0; i < L.length; i += 2) { const P = pen(), part = L.slice(i, i + 2); part.forEach((q, j) => draw(p, q, P, MX + 2, MX + 2 + j * half, PW - 2 * MX - 4, half - 1)); out.push({ title: title(part), scale: 'Ikut lukisan', o: P.o }); } };
  pairs(F, q => 'Pandangan dinding ' + q.map(f => f.label).join(' & '), elevation);
  pairs(p.items.filter(i => i.bays), () => 'Butiran kabinet', cabinetDetail);
  out.push(...scheduleSheets(p));
  out.forEach((q, i) => {
    const P = pen(), y = PH - MX - TB + 4, cell = (x, l, t, b) => { P.text(x, y + 6, l, 2.4, { c: SOFT }); P.text(x, y + 13, t, 3.8, { b }); };
    P.rect(MX - 4, MX - 4, PW - 2 * MX + 8, PH - 2 * MX + 8, .5); P.line(MX - 4, y, PW - MX + 4, y, .5);
    cell(MX, 'Projek', p.name.slice(0, 42), 1); cell(118, 'Client', (p.client || '–').slice(0, 26)); cell(182, 'Lukisan', q.title, 1); cell(270, 'Skala (A3)', q.scale); cell(305, 'Tarikh', date || '–'); cell(PW - 32, 'Helaian', `${i + 1} / ${out.length}`, 1);
    P.text(MX, y + 18.5, 'Semua ukuran dalam mm. Sahkan ukuran di tapak sebelum memotong. Jangan ukur terus dari kertas.', 2.5, { c: SOFT }); q.o.push(...P.o);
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
  const latin = s => s.replace(/–/g, '-').replace(/[^\x20-\xff]/g, '?');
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
