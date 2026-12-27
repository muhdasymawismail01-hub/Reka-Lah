// Bina model 3D setiap barang secara prosedur. Unit dalam kumpulan: mm (skala 0.001 di scene.js).
// Asalan: tengah tapak barang; y ke atas; depan ke arah +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './../vendor/RoundedBoxGeometry.js';
import { defOf, finishOf } from './catalog.js';
import { cabinetParts, PANEL } from './model.js';

/* ---------- tekstur ---------- */
let seed = 1; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const shade = (hex, k) => { const c = new THREE.Color(hex); const h = {}; c.getHSL(h); return '#' + c.setHSL(h.h, h.s, Math.min(1, Math.max(0, h.l * k))).getHexString(); };
function canvas(n, draw) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function grain(g, x, y, w, h, base, vertical) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = shade(base, .92 + rand() * .16); g.fillRect(x, y, w, h);
  const [L, S] = vertical ? [h, w] : [w, h];
  for (let i = 0; i < S / 2.2; i++) {
    g.strokeStyle = shade(base, .7 + rand() * .35); g.globalAlpha = .1 + rand() * .22; g.lineWidth = .5 + rand() * 1.8; g.beginPath(); const p = rand() * S, a = rand() * 5, f = 1 + rand() * 2;
    for (let t = 0; t <= L; t += L / 24) { const q = p + Math.sin(t / L * Math.PI * f) * a; vertical ? g.lineTo(x + q, y + t) : g.lineTo(x + t, y + q); } g.stroke();
  }
  g.restore();
}
const cache = new Map(), memo = (k, f) => cache.has(k) ? cache.get(k) : (cache.set(k, f()), cache.get(k));
export function floorMaterial(id) {
  return memo('f' + id, () => {
    seed = 7; let size = 2, rough = .55, t;
    if (id === 'oak' || id === 'walnut') {
      size = 2.4; rough = .5; const base = id === 'oak' ? '#bfa684' : '#7a5439';
      t = canvas(2048, (g, n) => { const R = 12, h = n / R; for (let r = 0; r < R; r++) { let x = -(r * 5 % 7) / 7 * n; while (x < n) { const w = n * .5; grain(g, x, r * h, w, h, base); if (x + w > n) grain(g, x - n, r * h, w, h, base); g.fillStyle = shade(base, .5); g.globalAlpha = .55; g.fillRect(x, r * h, 2, h); g.fillRect(0, r * h, n, 2); g.globalAlpha = 1; x += w; } } });
    } else if (id === 'karpet') { size = 1; rough = 1; t = canvas(512, (g, n) => { g.fillStyle = '#b9b2a8'; g.fillRect(0, 0, n, n); for (let i = 0; i < 26000; i++) { g.fillStyle = rand() > .5 ? '#cbc5bb' : '#a29b91'; g.globalAlpha = .5; g.fillRect(rand() * n, rand() * n, 2, 2); } }); }
    else {
      const [base, grout, k] = { jubinputih: ['#eceae5', '#cfccc5', 2], jubinkelabu: ['#a9aaaa', '#8b8c8c', 2], marmar: ['#efedea', '#dcd9d4', 2], simen: ['#aba9a5', '', 1] }[id] || ['#dddddd', '#bbbbbb', 2];
      size = 1.2; rough = id === 'simen' ? .8 : .22;
      t = canvas(1024, (g, n) => {
        g.fillStyle = base; g.fillRect(0, 0, n, n);
        for (let i = 0; i < 260; i++) { const x = rand() * n, y = rand() * n, r = 30 + rand() * 120; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { if (x + dx + r < 0 || x + dx - r > n || y + dy + r < 0 || y + dy - r > n) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(60,60,70,.045)'); q.addColorStop(1, 'rgba(120,120,120,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); } }
        if (id === 'marmar') for (let i = 0; i < 16; i++) { g.strokeStyle = i % 3 ? '#b9b6b2' : '#8f8c8a'; g.globalAlpha = .4; g.lineWidth = .6 + rand() * 2.2; let x = rand() * n, y = rand() * n, a = .7 + rand() * .5; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 26; j++) { a += (rand() - .5) * .6; x += Math.cos(a) * 22; y += Math.sin(a) * 22; g.lineTo(x, y); } g.stroke(); }
        g.globalAlpha = 1; if (grout) { g.fillStyle = grout; for (let i = 0; i < k; i++) { g.fillRect(0, i * n / k, n, 4); g.fillRect(i * n / k, 0, 4, n); } }
      });
    }
    t.repeat.set(1 / size, 1 / size); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: id === 'karpet' ? 2 : .6, roughness: rough, metalness: 0, envMapIntensity: .8 });
  });
}
const paint = (hex, rough = .55, metal = 0, x = {}) => memo('p' + hex + rough + metal + JSON.stringify(x), () => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, ...x }));
// kemasan: cat rata atau kayu
export function finish(id, k = 1) {
  const f = finishOf(id), tone = { oak: '#be9d75', jati: '#8f6644' }[id] || f.hex; if (!f.wood) return paint(k === 1 ? f.hex : shade(f.hex, k), .5);
  return memo('w' + id + k, () => { seed = 11; const t = canvas(1024, (g, n) => { for (let i = 0; i < 4; i++) grain(g, i * n / 4, 0, n / 4 + 1, n, shade(tone, k), true); }); return new THREE.MeshStandardMaterial({ map: t, roughness: .5 }); });
}
const fabric = (id, k = 1) => { const hex = shade(finishOf(id).hex, k); return memo('t' + hex, () => {
  seed = 5; const t = memo('weave', () => { const q = canvas(256, (g, n) => { g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 4) { const v = 90 + rand() * 90 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + (y / 4 % 2) * 2, y, 3, 3); } }); q.colorSpace = THREE.NoColorSpace; q.repeat.set(4, 4); return q; });
  return new THREE.MeshStandardMaterial({ color: hex, roughness: .95, bumpMap: t, bumpScale: .9, envMapIntensity: .7 }); }); };
const METAL = () => paint('#d3d5d8', .3, .85, { envMapIntensity: 1.7 }), DARK = () => paint('#1d1d20', .4, .4), WHITE = () => paint('#f7f6f3', .25), MIRROR = () => paint('#eef3f4', .04, 1, { envMapIntensity: 2 }), STONE = () => paint('#e6e3dd', .22), GLASS = () => paint('#cfe3e8', .05, 0, { transparent: true, opacity: .16, depthWrite: false });
export const glow = c => memo('g' + c, () => new THREE.MeshStandardMaterial({ color: '#fff4de', emissive: '#ffd9a0', emissiveIntensity: c }));

/* ---------- bentuk ---------- */
// UV ikut ukuran sebenar (1 unit = 1 m) supaya urat kayu dan tenunan tidak meregang; urat ikut sisi panjang papan
function realUV(geo, w, h, d, s) {
  const u = geo.attributes.uv, o = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], n = u.count / 6;
  for (let i = 0; i < u.count; i++) { const f = Math.min(5, i / n | 0), [a, b] = o[f], p = u.getX(i) * a / 1000, q = u.getY(i) * b / 1000; (f === 2 || f === 3 ? w > d : a > b * 1.6 && h < 260) ? u.setXY(i, q + s, p + s * .7) : u.setXY(i, p + s, q + s * .7); }
}
function kit(g) {
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const min = v => Math.max(1, v), off = (x, y) => Math.abs(x * 7 + y * 3) % 1000 / 1000;
  const round = (w, h, d, r, mat, x, y, z, seg) => { [w, h, d] = [w, h, d].map(v => Math.max(6, v)); const geo = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1, h / 2 - 1, d / 2 - 1)); if (mat.map || mat.bumpMap) realUV(geo, w, h, d, off(x, y)); return add(geo, mat, x, y + h / 2, z); };
  const soft = (w, h, d, r, mat, x = 0, y = 0, z = 0) => round(w, h, d, r, mat, x, y, z, 4);
  return {
    add, soft,
    bev: (w, h, d, mat, x = 0, y = 0, z = 0, r = 2.5) => round(w, h, d, r, mat, x, y, z, 1), // papan dengan serong halus yang menangkap cahaya
    // y = bahagian bawah kotak
    box(w, h, d, mat, x = 0, y = 0, z = 0) { w = min(w); h = min(h); d = min(d); const geo = new THREE.BoxGeometry(w, h, d); if (mat.map || mat.bumpMap) realUV(geo, w, h, d, off(x, y)); return add(geo, mat, x, y + h / 2, z); },
    // kusyen bersandar: dasar di y, belakang tidak melepasi zb, puncak tidak melepasi y + h
    lean(w, h, d, r, mat, x, y, zb, a) { const c = Math.cos(a), s = Math.sin(a), H = Math.max(40, (h - d * s) / c), m = soft(w, H, d, r, mat, x); m.position.y = y + (H * c + d * s) / 2; m.position.z = zb + (d * c + H * s) / 2; m.rotation.x = -a; return m; },
    cyl(r0, r1, h, mat, x = 0, y = 0, z = 0, n = 32) { h = min(h); return add(new THREE.CylinderGeometry(min(r1), min(r0), h, n), mat, x, y + h / 2, z); },
    ball(r, mat, x, y, z, sy = 1) { const m = add(new THREE.SphereGeometry(r, 24, 16), mat, x, y, z); m.scale.y = sy; return m; },
    // bentuk larik: P = [[jejari, tinggi], …]
    lathe(P, mat, x = 0, y = 0, z = 0, n = 40) { return add(new THREE.LatheGeometry(P.map(q => new THREE.Vector2(...q)), n), mat, x, y, z); },
    // papan mendatar w × d dengan lubang ow × od berpusat di zc; satu jejaring tanpa sambungan
    ring(w, d, ow, od, y, h, mat, z = 0, zc = z) { const R = (S, a, b, c) => { S.moveTo(-a / 2, c - b / 2); S.lineTo(a / 2, c - b / 2); S.lineTo(a / 2, c + b / 2); S.lineTo(-a / 2, c + b / 2); S.closePath(); return S; }, S = R(new THREE.Shape(), w, d, -z); S.holes.push(R(new THREE.Path(), ow, od, -zc)); const g = new THREE.ExtrudeGeometry(S, { depth: h, bevelEnabled: false }), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) / 1000, u.getX(i) / 1000); g.rotateX(-Math.PI / 2); return add(g, mat, 0, y, 0); },
  };
}
const CLAY = c => paint(c, .75, 0, { side: THREE.DoubleSide });
function vase(k, x, y, z, s = 1, twig = true) {
  k.lathe([[0, 0], [38, 0], [62, 45], [66, 85], [48, 130], [26, 158], [30, 178], [24, 178], [20, 158], [0, 150]].map(q => q.map(v => v * s)), CLAY('#d9cbb8'), x, y, z);
  if (twig) for (let i = 0; i < 5; i++) { // ranting kering
    const a = i * 1.3, t = .12 + (i % 3) * .09, h = (210 + i % 2 * 70) * s, X = Math.sin(a) * t, Z = Math.cos(a) * t, m = k.cyl(2.5, 1.5, h, paint('#8b7350', .9), x + X * h / 2, y + 150 * s, z + Z * h / 2, 6);
    m.rotation.set(Z, 0, -X); for (const u of [.72, .86, 1]) k.ball(10 * s, paint('#c8a97a', .95), x + X * h * u + (u - .86) * 60 * s, y + 150 * s + h * u, z + Z * h * u, 1.7);
  }
}
const bowl = (k, x, y, z, r) => k.lathe([[0, 0], [r * .4, 0], [r * .8, r * .22], [r, r * .48], [r * .96, r * .48], [r * .74, r * .26], [r * .35, r * .08], [0, r * .07]], CLAY('#e9e2d6'), x, y, z);
function handle(k, vertical, len, x, y, z) { vertical ? k.box(12, len, 12, DARK(), x, y, z + 14) : k.box(len, 12, 12, DARK(), x, y, z + 14); }

const sofaLegs = (k, w, d, h, z0 = 0) => { for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(14, 20, h + 4, finish('walnut'), x * (w / 2 - Math.min(70, w * .2)), 0, z0 + z * (d / 2 - Math.min(70, d * .2)), 12); };

const BUILD = {
  cabinet(k, { w, h, d }, it) {
    const m = finish(it.color), dark = finish(it.color, .82), { bays, fronts, y0, y1 } = cabinetParts(it), P = PANEL, G = 3, zf = d / 2;
    if (y0) k.box(w - 4, y0, d - 50, paint('#2a2a2c', .7), 0, 0, -25);
    k.box(w, P, d - P, dark, 0, y0, -P / 2); k.box(w, P, d - P, m, 0, y1 - P, -P / 2); k.box(w - 2, y1 - y0, 8, dark, 0, y0, -d / 2 + 4);
    k.box(P, y1 - y0, d, m, -w / 2 + P / 2, y0, 0); k.box(P, y1 - y0, d, m, w / 2 - P / 2, y0, 0);
    bays.slice(1).forEach(b => k.box(P, y1 - y0 - 2 * P, d - P - 2, dark, -w / 2 + b.x, y0 + P, -P / 2 - 1));
    if (it.top) k.bev(w, it.top, d + 15, STONE(), 0, y1, 7, 4);
    for (const f of fronts) {
      const x = -w / 2 + f.x + f.w / 2;
      if (f.t === 'shelf') { if (!f.hidden) k.box(f.w, f.h, d - 40, m, x, f.y, -10); continue; }
      if (f.t === 'open') { // tepi panel diteruskan ke hadapan supaya tiada takuk di sebelah pintu
        const zl = zf - P / 2, x0 = x - f.w / 2, x1 = x + f.w / 2; if (f.x > 1) k.box(P / 2, f.h, P, m, x0 + P / 4, f.y, zl); if (f.x + f.w < w - 1) k.box(P / 2, f.h, P, m, x1 - P / 4, f.y, zl);
        if (f.y + f.h > y1 - 2) k.box(f.w - P, P, P, m, x, y1 - P, zl); k.box(f.w - P, P, P, m, x, f.y, zl); books(k, f, x, it, d); continue;
      }
      k.bev(f.w - G, f.h - G, P, m, x, f.y + G / 2, zf - P / 2 + 1);
      if (f.t === 'drawer') handle(k, false, Math.min(160, f.w * .4), x, f.y + f.h * .75, zf);
      else { const hx = f.hinge === 'l' ? f.x + f.w - 40 : f.x + 40, hh = Math.min(180, f.h * .3), low = it.z > 1000, tall = f.h > 1300; handle(k, true, hh, -w / 2 + hx, tall ? f.y + 950 - y0 : low ? f.y + 40 : f.y + f.h - 40 - hh, zf); }
    }
  },
  sofa(k, { w, h, d }, it, def) {
    const m = fabric(it.color), m2 = fabric(it.color, 1.06), arm = Math.min(180, w * .16), leg = Math.min(90, h * .11), seat = h * .52, n = Math.max(1, Math.min(8, def.seats > 1 ? Math.round((w - 2 * arm) / 640) : 1)), iw = w - 2 * arm, bt = Math.min(150, d * .17), cu = Math.min(150, h * .18), base = seat - cu;
    k.soft(w - 20, base - leg, d - 20, 24, m, 0, leg, 0); k.soft(iw + 20, h * .86 - leg, bt, 50, m, 0, leg, -d / 2 + bt / 2);
    for (const s of [-1, 1]) k.soft(arm, h * .74 - leg, d, 48, m, s * (w - arm) / 2, leg, 0);
    for (let i = 0; i < n; i++) { const x = -iw / 2 + iw * (i + .5) / n; k.soft(iw / n - 5, cu, d - bt - 6, 42, m2, x, base, bt / 2 + 3); k.lean(iw / n - 10, h - seat + 8, Math.min(180, d * .2), 62, m2, x, seat - 8, -d / 2 + bt - 6, .13); }
    sofaLegs(k, w, d, leg);
    if (def.seats > 1 && iw > 1100) { const z = -d / 2 + bt + Math.min(180, d * .2) - 10, c = k.lean(400, 380, 120, 58, fabric('terakota'), -iw / 2 + 225, seat - 6, z, .3); c.rotation.y = .16; const c2 = k.lean(380, 360, 115, 56, fabric('krim', .96), iw / 2 - 215, seat - 6, z, .3); c2.rotation.y = -.14; }
  },
  sofaL(k, { w, h, d }, it) {
    const s = Math.min(950, d), c = Math.min(950, w / 2), m = fabric(it.color), m2 = fabric(it.color, 1.06), arm = Math.min(170, w * .12), leg = Math.min(90, h * .11), seat = h * .52, z0 = -d / 2 + s / 2, iw = w - c - arm, bt = Math.min(150, s * .17), cu = Math.min(150, h * .18), base = seat - cu, cw = c - arm, ct = Math.min(180, s * .2), n = Math.max(1, Math.round(iw / 760));
    k.soft(w - c, base - leg, s - 20, 24, m, -c / 2 + 14, leg, z0); k.soft(c - 10, base - leg, d - 10, 24, m, w / 2 - c / 2 - 5, leg, 0);
    k.soft(w - 40, h * .86 - leg, bt, 50, m, 0, leg, -d / 2 + bt / 2); for (const q of [-1, 1]) k.soft(arm, h * .74 - leg, s, 48, m, q * (w - arm) / 2, leg, z0);
    for (let i = 0; i < n; i++) { const x = -w / 2 + arm + iw * (i + .5) / n; k.soft(iw / n - 5, cu, s - bt - 6, 42, m2, x, base, z0 + bt / 2 + 3); k.lean(iw / n - 10, h - seat + 8, ct, 62, m2, x, seat - 8, -d / 2 + bt - 6, .13); }
    const xc = w / 2 - arm - cw / 2; k.lean(cw - 10, h - seat + 8, ct, 62, m2, xc, seat - 8, -d / 2 + bt - 6, .13);
    if (d - s > 60) { k.soft(cw - 5, cu, s - bt - 3, 42, m2, xc, base, z0 + bt / 2); k.soft(c - 8, cu, d - s - 4, 42, m2, w / 2 - c / 2 - 3, base, d / 2 - (d - s) / 2 - 3); } else k.soft(cw - 5, cu, d - bt - 6, 42, m2, xc, base, bt / 2 + 3);
    sofaLegs(k, w, s, leg, z0); if (d - s > 200) for (const x of [w / 2 - 60, w / 2 - c + 60]) k.cyl(14, 20, leg + 4, finish('walnut'), x, 0, d / 2 - 60, 12);
    if (iw > 700) { const p = k.lean(400, 380, 120, 58, fabric('sage'), -w / 2 + arm + 225, seat - 6, -d / 2 + bt + ct - 10, .3); p.rotation.y = .16; }
  },
  table(k, { w, h, d }, it) {
    const m = finish(it.color), low = h < 500, ix = Math.min(80, w * .15), iz = Math.min(80, d * .15), ap = Math.min(55, h * .2); k.soft(w, 32, d, 8, m, 0, h - 32, 0); k.box(w - 2 * ix, ap, d - 2 * iz, finish(it.color, .85), 0, h - 31 - ap, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = k.cyl(15, 25, h - 31, m, x * (w / 2 - ix), 0, z * (d / 2 - iz), 16); l.rotation.z = x * .04; l.rotation.x = -z * .04; }
    if (w < 700 || d < 400) return;
    if (low) { k.bev(250, 28, 180, paint('#8f9c8f', .8), -w * .2, h, 0); k.bev(215, 24, 160, paint('#e4d9c6', .8), -w * .2 + 6, h + 28, 4).rotation.y = .12; bowl(k, w * .2, h, 10, 95); } else { bowl(k, -110, h, 0, 130); vase(k, 120, h, -20, .9); }
  },
  round(k, { w, h, d }, it) {
    const m = finish(it.color), dk = finish(it.color, .8), r = Math.min(w, d) / 2; k.lathe([[0, 0], [r - 16, 0], [r - 3, 12], [r, 22], [r - 4, 30], [r - 5, 30]], m, 0, h - 30, 0, 72); const t = k.add(new THREE.CircleGeometry(r - 5, 72), m, 0, h, 0); t.rotation.x = -Math.PI / 2; const u = t.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * r / 500, u.getX(i) * r / 500);
    k.lathe([[0, 0], [r * .56, 0], [r * .56, 14], [r * .5, 22], [r * .16, 34], [Math.min(48, r * .13), 80], [Math.min(42, r * .11), h * .6], [r * .2, h - 30]], dk, 0, 0, 0, 48); if (r > 300) h < 500 ? (bowl(k, -r * .28, h, r * .1, 95), vase(k, r * .3, h, -r * .1, .75)) : vase(k, 0, h, 0, 1.1);
  },
  chair(k, { w, h, d }, it) {
    const m = fabric(it.color), leg = finish('walnut'), s = h * .56, ix = w / 2 - 38; k.soft(w, 62, d - 45, 26, m, 0, s - 40, 20); k.lean(w - 30, h - s - 60, 46, 22, m, 0, s + 60, -d / 2 + 2, .11);
    for (const x of [-1, 1]) { k.cyl(12, 17, s - 30, leg, x * ix, 0, d / 2 - 45, 12); const q = k.cyl(12, 13, h * .8, leg, x * (ix - 8), 0, -d / 2 + 48, 12); q.rotation.x = -.03; k.box(16, 22, d - 100, leg, x * ix, s - 62, 0); }
  },
  stool(k, { w, h, d }, it) { const m = finish(it.color), r = Math.min(w, d) / 2; k.cyl(r, r, 40, m, 0, h - 40, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; k.cyl(10, 13, h - 40, DARK(), Math.cos(a) * r * .72, 0, Math.sin(a) * r * .72, 10); } const t = k.add(new THREE.TorusGeometry(r * .72, 8, 8, 40), DARK(), 0, h * .3, 0); t.rotation.x = Math.PI / 2; },
  tv(k, { w, h, d }) { k.soft(w, h, d - 1, 5, DARK()); k.box(w - 16, h - 24, 2, paint('#12151b', .14, 0, { envMapIntensity: 1.1 }), 0, 14, d / 2 - 1); },
  bed(k, { w, h, d }, it) {
    const m = fabric(it.color), sheet = fabric('putih'), cover = fabric(it.color === 'putih' ? 'kelabu' : 'putih', .97), throwM = fabric('sage'), wood = finishOf(it.color).wood ? finish(it.color) : m, q = Math.min(1, h / 850), D = d - 90, z0 = 45;
    k.soft(w, h, 90, 28, wood, 0, 0, -d / 2 + 45); k.soft(w, 230 * q, D + 20, 22, wood, 0, 70 * q, 35); k.box(w - 120, 80 * q, D - 120, DARK(), 0, 0, z0 - 10);
    if (!finishOf(it.color).wood && w > 900) for (let i = 1, n = Math.round(w / 330); i < n; i++) k.box(5, h - 300 * q - 50, 3, fabric(it.color, .72), -w / 2 + w * i / n, 300 * q, -d / 2 + 90); // jahitan kepala katil
    const ph = Math.min(620, D * .32); k.soft(w - 50, 230 * q, D - 40, 58, sheet, 0, 280 * q, z0 - 10); k.soft(w - 12, 190 * q, D - ph - 20, 60, cover, 0, 345 * q, d / 2 - (D - ph - 20) / 2 - 24); k.soft(w - 16, 60 * q, 150, 30, sheet, 0, 492 * q, -d / 2 + 90 + ph + 60); k.soft(w, 197 * q, Math.min(420, D * .2), 58, throwM, 0, 342 * q, d / 2 - 90 - Math.min(420, D * .2) / 2);
    if (d < 1200) return; const two = w > 1300, pw = two ? w / 2 - 90 : w - 180, y = 495 * q;
    for (const s of two ? [-1, 1] : [0]) { const x = s * (w / 4 - 8); k.lean(pw, 330 * q, 150, 72, sheet, x, y, -d / 2 + 88, .55); if (two) k.lean(pw * .66, 290 * q, 120, 58, throwM, x, y, -d / 2 + 262, .6); }
  },
  desk(k, { w, h, d }, it) {
    const m = finish(it.color), zb = -d / 2, brass = paint('#b89b6a', .35, .7); k.soft(w, 30, d, 6, m, 0, h - 30, 0); k.box(w - 76, 110, d - 60, finish(it.color, .9), 0, h - 140, -10); const n = w > 1700 ? 2 : 1, fw = (w - 80) / n; for (let i = 0; i < n; i++) { const x = -w / 2 + 40 + fw * (i + .5); k.bev(fw - 6, 102, 8, m, x, h - 136, d / 2 - 38); handle(k, false, Math.min(140, fw * .4), x, h - 88, d / 2 - 36); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.bev(34, h - 30, 34, DARK(), x * (w / 2 - 19), 0, z * (d / 2 - 22));
    if (w < 600 || d < 350) return;
    if (it.type === 'desk') { k.soft(600, 350, 16, 5, DARK(), 0, h + 105, zb + 130); k.box(584, 328, 2, paint('#1f2a3a', .2, .2), 0, h + 119, zb + 139); k.box(46, 150, 14, METAL(), 0, h + 4, zb + 116); k.soft(210, 10, 150, 4, METAL(), 0, h, zb + 130); k.soft(400, 14, 125, 5, paint('#e6e4df', .6), 0, h, zb + 360); k.soft(62, 24, 100, 10, paint('#e6e4df', .5), 270, h, zb + 360); if (w > 1100) vase(k, -w / 2 + 150, h, zb + 150, .8); }
    else { // cermin bulat di atas kaki kecil
      const r = Math.min(270, w * .3), y = h + r + 45, c = k.cyl(r, r, 16, brass, 0, 0, 0, 64), g = k.cyl(r - 10, r - 10, 3, MIRROR(), 0, 0, 0, 64); for (const [q, z] of [[c, 60], [g, 69]]) { q.rotation.x = Math.PI / 2; q.position.set(0, y, zb + z); }
      k.box(28, 60, 14, brass, 0, h, zb + 60); k.soft(240, 14, 100, 5, brass, 0, h, zb + 65); k.cyl(24, 24, 85, CLAY('#c98f76'), w * .3, h, zb + 120, 24); k.cyl(18, 18, 120, paint('#e9e2d6', .4), w * .3 + 58, h, zb + 105, 24);
    }
  },
  office(k, { w, h, d }, it) { const m = fabric(it.color), s = h * .43, r = Math.min(w, d) / 2 - 30; k.soft(w - 100, 85, d - 110, 38, m, 0, s, 25); k.lean(w - 140, h - s - 90, 62, 28, m, 0, s + 90, -d / 2 + 12, .12); const p = k.box(60, 230, 16, DARK(), 0, s + 10, -d / 2 + 62); p.rotation.x = -.08; k.box(60, 18, 160, DARK(), 0, s - 6, -d / 2 + 130); k.cyl(24, 24, s - 80, METAL(), 0, 80, 0); k.cyl(44, 34, 60, DARK(), 0, 50, 0); for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4 + .3, q = k.box(r, 26, 38, DARK(), Math.cos(a) * r / 2, 56, Math.sin(a) * r / 2); q.rotation.y = -a; k.ball(28, DARK(), Math.cos(a) * r, 28, Math.sin(a) * r); } for (const x of [-1, 1]) { k.soft(55, 26, 250, 10, DARK(), x * (w / 2 - 30), s + 215, 0); k.box(22, 215, 34, DARK(), x * (w / 2 - 34), s + 5, 0); k.box(60, 18, 34, DARK(), x * (w / 2 - 55), s + 5, 0); } },
  mirror(k, { w, h, d }) { k.soft(w, h, d - 1, 8, DARK()); k.box(w - 30, h - 30, 2, MIRROR(), 0, 15, d / 2 - 1); },
  fridge(k, { w, h, d }, it) { const m = paint(finishOf(it.color).hex, .38, .3, { envMapIntensity: 1.2 }), lo = h * .36; k.box(w - 40, 30, d - 90, DARK(), 0, 0, -20); k.soft(w, h - 25, d - 60, 14, m, 0, 25, -30); k.soft(w - 2, h - lo - 12, 54, 12, m, 0, lo + 10, d / 2 - 27); k.soft(w - 2, lo - 28, 54, 12, m, 0, 28, d / 2 - 27); for (const [y, l] of [[lo + 60, Math.min(480, h * .27)], [lo - 60 - h * .15, h * .15]]) { k.bev(16, l, 12, METAL(), -w / 2 + 48, y, d / 2 + 26); for (const q of [y + 20, y + l - 32]) k.box(12, 12, 24, METAL(), -w / 2 + 48, q, d / 2 + 10); } },
  hob(k, { w, h, d }, it) {
    const m = finish(it.color), R = Math.min(w, d); k.box(w, h - 140, d - 20, m, 0, 100, -10); k.box(w - 20, 100, d - 60, paint('#2a2a2c'), 0, 0, -20); k.bev(w, 40, d + 15, STONE(), 0, h - 40, 7, 4);
    k.bev(w - 8, h - 268, 20, paint('#17171a', .16, .3), 0, 112, d / 2 - 11); k.bev(w - 8, 92, 20, METAL(), 0, h - 148, d / 2 - 11); for (let i = 0; i < 4; i++) { const q = k.cyl(18, 16, 22, DARK(), 0, 0, 0, 20); q.rotation.x = Math.PI / 2; q.position.set((i - 1.5) * w * .19, h - 100, d / 2 + 10); }
    k.box(w - 120, 14, 14, METAL(), 0, h - 210, d / 2 + 26); for (const s of [-1, 1]) k.box(12, 14, 28, METAL(), s * (w / 2 - 70), h - 210, d / 2 + 12); k.bev(w - 60, 8, d - 90, paint('#0e0e10', .12), 0, h, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const X = x * w * .22, Z = z * d * .19; k.cyl(R * .055, R * .05, 14, METAL(), X, h + 8, Z); const t = k.add(new THREE.TorusGeometry(R * .115, 5, 8, 32), DARK(), X, h + 22, Z); t.rotation.x = Math.PI / 2; for (const a of [0, Math.PI / 2]) k.box(R * .23, 6, 7, DARK(), X, h + 19, Z).rotation.y = a; }
  },
  hood(k, { w, h, d }) { // badan nipis, corong condong, cerobong ke atas
    const m = METAL(), cw = Math.min(300, w * .5), cd = Math.min(270, d * .55), t = Math.min(160, h * .3), z = -d / 2 + cd / 2; k.bev(w, 45, d, m); const g = new THREE.BoxGeometry(w - 4, t, d - 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, Math.sign(p.getX(i)) * cw / 2); p.setZ(i, z + Math.sign(p.getZ(i)) * cd / 2); } const n = g.toNonIndexed(); n.computeVertexNormals(); g.dispose(); k.add(n, m, 0, 45 + t / 2, 0); k.box(cw, h - 45 - t, cd, m, 0, 45 + t, z);
    k.box(w - 80, 3, d - 80, paint('#6d7075', .5, .6), 0, -2, 0); for (const s of [-1, 1]) k.cyl(28, 28, 3, null, s * w * .28, -4, d * .3).name = 'mentol'; k.box(Math.min(120, w * .4), 10, 3, DARK(), 0, 18, d / 2);
  },
  sink(k, { w, h, d }, it) {
    const m = finish(it.color), bath = it.type === 'basin', y0 = Math.min(bath ? 300 : 100, h * .4);
    if (!bath) k.box(w - 20, y0, d - 60, paint('#2a2a2c'), 0, 0, -20);
    if (bath) { k.box(w, h - y0 - 40, d - 20, m, 0, y0, -10); k.bev(w, 40, d, STONE(), 0, h - 40, 0, 4); const r = Math.min(w * .3, d * .36); k.lathe([[0, 0], [r * .62, 0], [r * .86, 50], [r, 115], [r - 8, 118], [r * .8, 60], [r * .5, 24], [0, 20]], paint('#f7f6f3', .2, 0, { side: THREE.DoubleSide }), 0, h, d * .06, 56); k.cyl(18, 18, 3, METAL(), 0, h + 21, d * .06, 20); }
    else { // besen betul-betul berlubang
      const ow = Math.min(w * .7, 760), od = d * .6, z = 20, B = 170, st = paint('#b9bcc0', .34, .75, { envMapIntensity: 1.4 }); k.ring(w - 2, d - 21, ow + 20, od + 20, y0, h - y0 - 41, m, -10, z); for (const q of [-1, 1]) k.box(18, h - y0 - 40, d - 20, m, q * (w / 2 - 9), y0, -10); k.ring(w, d + 15, ow, od, h - 40, 40, STONE(), 7, z); k.ring(ow + 18, od + 18, ow - 6, od - 6, h - B - 36, B + 24, st, z); k.box(ow, 4, od, st, 0, h - B - 38, z); k.cyl(38, 38, 4, DARK(), 0, h - B - 34, z, 24); k.ring(ow + 26, od + 26, ow - 6, od - 6, h, 3, st, z);
    }
    for (const s of [-1, 1]) { k.bev(w / 2 - 4, h - y0 - 46, 18, m, s * w / 4, y0 + 2, d / 2 - 11); handle(k, true, 140, s * 40, h - 230, d / 2 - 2); }
    const zt = -d / 2 + (bath ? 45 : 50), th = bath ? 250 : 300; k.cyl(24, 24, 8, METAL(), 0, h, zt, 24); k.cyl(13, 12, th, METAL(), 0, h, zt, 20); const a = k.add(new THREE.TorusGeometry(70, 11, 12, 24, Math.PI), METAL(), 0, h + th, zt + 70); a.rotation.y = -Math.PI / 2; k.cyl(11, 11, 40, METAL(), 0, h + th - 40, zt + 140, 16); k.box(60, 9, 14, METAL(), 34, h + 60, zt);
  },
  toilet(k, { w, h, d }) {
    const m = WHITE(), r = w * .47, zs = Math.min(1.35, d * .3 / r), z = d / 2 - r * 1.03 * zs, td = d * .26, sh = Math.min(400, h * .52), sc = q => { q.scale.z = zs; };
    k.soft(w * .62, sh - 30, z + d / 2 - 20, 40, m, 0, 0, (z - d / 2) / 2 + 6); // badan rapat ke dinding
    sc(k.lathe([[0, 0], [r * .62, 0], [r * .64, 40], [r * .66, sh * .4], [r * .82, sh * .68], [r * .97, sh * .88], [r, sh], [0, sh]], m, 0, 0, z, 56));
    sc(k.lathe([[0, 0], [r * 1.02, 0], [r * 1.03, 10], [r * 1.01, 20], [0, 20]], m, 0, sh + 3, z, 56)); sc(k.lathe([[0, 0], [r * .99, 0], [r, 8], [r * .95, 20], [r * .6, 26], [0, 28]], m, 0, sh + 27, z, 56));
    k.soft(w * .96, h - sh - 34, td, 28, m, 0, sh - 4, -d / 2 + td / 2); k.soft(w, 34, td + 6, 12, m, 0, h - 36, -d / 2 + td / 2 + 3); k.cyl(24, 24, 5, METAL(), 0, h - 3, -d / 2 + td / 2, 24);
  },
  shower(k, { w, h, d }) {
    const y = 40, H = h - y, zb = -d / 2, L = Math.min(300, d * .4), hx = w * .08; k.soft(w, y, d, 10, WHITE()); k.cyl(45, 45, 3, METAL(), 0, y, 0, 28);
    for (const [a, b, x, z] of [[8, d - 24, w / 2 - 8, 0], [w - 24, 8, 0, d / 2 - 8]]) { const g = k.box(a, H - 12, b, GLASS(), x, y, z); g.castShadow = false; g.userData.glass = true; }
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1]]) k.box(16, H, 16, DARK(), x * (w / 2 - 8), y, z * (d / 2 - 8)); for (const q of [y, h - 16]) { k.box(w, 16, 16, DARK(), 0, q, d / 2 - 8); k.box(16, 16, d, DARK(), w / 2 - 8, q, 0); }
    k.box(16, H, 16, DARK(), hx, y, d / 2 - 8); k.box(14, 300, 14, METAL(), hx - 70, 900, d / 2 + 12); for (const q of [915, 1175]) k.box(12, 12, 20, METAL(), hx - 70, q, d / 2 + 2);
    k.cyl(10, 10, h - 950, METAL(), 0, 900, zb + 40, 16); k.box(18, 18, L, METAL(), 0, h - 62, zb + 30 + L / 2); k.cyl(115, 115, 10, METAL(), 0, h - 84, zb + 30 + L, 40); k.box(230, 46, 46, METAL(), 0, 960, zb + 26); k.cyl(20, 26, 130, METAL(), 90, 1150, zb + 70, 20).rotation.x = .5;
  },
  pendant(k, { w, h, d }, it) { const r = Math.min(w, d) / 2, sh = Math.min(260, h * .5, r * 1.2), m = memo('ds' + it.color, () => { const q = finish(it.color).clone(); q.side = THREE.DoubleSide; return q; }); k.cyl(4, 4, h - sh - 20, DARK(), 0, sh, 0, 8); k.cyl(55, 52, 22, DARK(), 0, h - 22, 0); k.cyl(r * .16, r * .1, 34, DARK(), 0, sh - 6, 0, 24); k.lathe(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI / 2; return [r * (.1 + .9 * Math.cos(a)), sh * Math.sin(a) ** 1.15]; }), m, 0, 0, 0, 56).castShadow = false; k.cyl(r * .86, r * .84, 8, null, 0, sh * .18, 0, 40).name = 'mentol'; },
  floorlamp(k, { w, h, d }) { const r = Math.min(w, d) / 2, sh = Math.min(290, h * .3); k.cyl(r * .72, r * .7, 20, DARK()); k.cyl(9, 9, h - sh * .6, DARK(), 0, 18, 0, 12); k.lathe([[r, 0], [r * .74, sh]], null, 0, h - sh, 0, 48).name = 'mentol'; },
  downlight(k, { w, h, d }, it) { const r = Math.min(w, d) / 2; k.cyl(r, r, h - 6, finish(it.color), 0, 6, 0); k.cyl(r * .85, r * .85, 6, null).name = 'mentol'; },
  rug(k, { w, h, d }, it) { // jalur tepi ditenun, bukan permukaan bertindih
    const m = fabric(it.color), e = fabric(it.color, .62), i = Math.min(110, w * .08, d * .08), t = 14, n = Math.min(160, Math.round(d / 22)), Q = [k.box(w - 46, h, d, m)];
    for (const s of [-1, 1]) { Q.push(k.box(w - 2 * i, 3, t, e, 0, h - 1, s * (d / 2 - i)), k.box(t, 3, d - 2 * i, e, s * (w / 2 - i - 7), h - 1, 0)); for (let j = 0; j < n; j++) Q.push(k.box(30, 3, 6, fabric('krim', .92), s * (w / 2 - 15), 1, -d / 2 + d * (j + .5) / n)); }
    Q.forEach(o => { o.castShadow = false; });
  },
  rugR(k, { w, h, d }, it) { const r = Math.min(w, d) / 2, e = fabric(it.color, .62); k.cyl(r, r, h, fabric(it.color), 0, 0, 0, 72).castShadow = false; for (const q of [r - 60, r - 100, r * .5]) if (q > 40) { const o = k.add(new THREE.RingGeometry(q - 12, q, 72), e, 0, h + 2, 0); o.rotation.x = -Math.PI / 2; o.castShadow = false; } },
  plant(k, { w, h, d }, it) {
    const r = Math.min(w, d) / 2, ph = Math.min(380, h * .28), pr = Math.min(r * .62, ph * .55); k.lathe([[0, 0], [pr * .72, 0], [pr * .78, 8], [pr, ph], [pr * .92, ph], [pr * .9, ph - 30], [0, ph - 30]], memo('ps' + it.color, () => { const q = finish(it.color).clone(); q.side = THREE.DoubleSide; return q; })); k.cyl(pr * .9, pr * .9, 6, paint('#3b2b20', 1), 0, ph - 34, 0);
    // semua daun digabung dalam satu geometri: satu panggilan lukis setiap pokok
    const leaf = memo('daun', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(.2, .12, .36, .5, 0, 1); s.bezierCurveTo(-.36, .5, -.2, .12, 0, 0); const g = new THREE.ShapeGeometry(s, 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -.42 * p.getY(i) ** 2 + .3 * Math.abs(p.getX(i))); return g.toNonIndexed(); });
    const S = leaf.attributes.position, N = 64, P = new Float32Array(S.count * 3 * N), C = new Float32Array(P.length), M = new THREE.Matrix4(), v = new THREE.Vector3(), c = new THREE.Color(), A = h - ph; seed = 3; let o = 0;
    for (let i = 0; i < N; i++) {
      const t = i / N, b = i % 3 * 2.1 + .4, off = pr * .35 + t * r * .2, a = i * 2.4 + rand() * .6, L = Math.min(r * .99 - off, A * .3) * (.72 + .28 * Math.sin(t * 2.6)), tilt = 1.55 - t * 1.25 - rand() * .2, y = ph + A * (.2 + t * .66);
      M.compose(new THREE.Vector3(Math.sin(b) * off, y, Math.cos(b) * off), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, a, 0, 'YXZ')), new THREE.Vector3(L * 1.05, L, L)); c.set(['#3f6b40', '#537f4a', '#6f9457', '#476f48'][rand() * 4 | 0]);
      for (let j = 0; j < S.count; j++) { v.fromBufferAttribute(S, j).applyMatrix4(M); const e = .95 + .35 * S.getY(j); P.set([v.x, Math.min(h, v.y), v.z], o); C.set([c.r * e, c.g * e, c.b * e], o); o += 3; }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); k.add(g, paint('#ffffff', .55, 0, { side: THREE.DoubleSide, vertexColors: true }), 0, 0, 0);
    for (let i = 0; i < 3; i++) { const b = i * 2.1 + .4, q = k.cyl(9, 6, A * .88, paint('#6b5a3c', .9), Math.sin(b) * pr * .42, ph - 32, Math.cos(b) * pr * .42, 8); q.rotation.set(Math.cos(b) * .06, 0, -Math.sin(b) * .06); }
  },
  curtain(k, { w, h, d }, it) {
    const m = memo('c' + it.color, () => { const q = fabric(it.color).clone(); q.side = THREE.DoubleSide; return q; }), pw = Math.max(60, w * .2), n = Math.max(2, Math.round(pw / 72)), A = d * .3;
    for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(pw, h - 45, n * 10, 4), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const v = u.getY(i), q = u.getX(i); p.setZ(i, (Math.sin(q * Math.PI * 2 * n) + .25 * Math.sin(q * 9 + s)) * A * (1 - .25 * v)); p.setX(i, p.getX(i) * (1 - .06 * v)); u.setXY(i, q * pw / 600, v * h / 1000); } g.computeVertexNormals(); k.add(g, m, s * (w - pw) / 2, (h - 45) / 2 + 8, 0).receiveShadow = false; }
    const rod = k.cyl(12, 12, w, DARK(), 0, 0, 0, 12); rod.rotation.z = Math.PI / 2; rod.position.y = h - 25; for (const s of [-1, 1]) k.ball(20, DARK(), s * (w / 2 - 20), h - 25, 0);
  },
  art(k, { w, h, d }, it) {
    k.bev(w, h, d, finish('oak')); const f = finishOf(it.color).hex;
    const t = memo('a' + it.color + Math.max(1, Math.min(16, Math.round(w / h * 4))), () => { const q = canvas(512, (g, n) => { g.fillStyle = '#f1ebe0'; g.fillRect(0, 0, n, n); const E = (c, x, y, a, b) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * n, y * n, a * n * h / Math.max(w, h), b * n * w / Math.max(w, h), 0, 0, 7); g.fill(); }; E(f, .62, .36, .2, .2); E(shade(f, .6), .32, .92, .42, .4); E(shade('#93a08a', .9), .82, 1, .42, .36); }); return new THREE.MeshStandardMaterial({ map: q, roughness: .8 }); });
    k.add(new THREE.PlaneGeometry(w - 40, h - 40), t, 0, h / 2, d / 2 + 1);
  },
};
function books(k, f, x, it, d) { // hiasan kecil dalam rak terbuka
  const n = it.bays[f.bay].n, C = ['#b5654a', '#93a08a', '#2c3b57', '#d8cbb6', '#7c6a58', '#c9a35a']; seed = 21 + f.bay * 7 + Math.round(f.w);
  for (let i = 0; i <= n; i++) {
    const y = f.y + f.h * i / (n + 1) + 9 + (i ? 0 : 10), room = f.h / (n + 1) - 50, z = -10; if (room < 90) continue; let at = x - f.w / 2 + 50; const end = x + f.w / 2 - 60;
    if ((i + f.bay) % 3 === 2) { if (f.w > 220) { vase(k, x + f.w * .18, y, z, Math.min(1, room / 185), room > 420); if (f.w > 420) { k.bev(190, 26, 140, paint(C[i % 6], .8), x - f.w * .2, y, z); k.bev(165, 22, 125, paint(C[(i + 2) % 6], .8), x - f.w * .2 + 5, y + 26, z); } } continue; }
    for (let j = 0, m = 4 + rand() * 6; j < m && at < end - 40; j++) { const b = 22 + rand() * 26, h = Math.min(room, 170 + rand() * 90); k.box(b, h, Math.min(170, d * .55), paint(C[rand() * C.length | 0], .8), at + b / 2, y, z); at += b + 1; }
  }
}
export function buildItem(it, bulb) {
  const g = new THREE.Group(), k = kit(g), def = defOf(it.type); BUILD[def.b](k, it, it, def);
  g.traverse(o => { if (o.name === 'mentol') { o.material = bulb; o.castShadow = false; o.userData.bulb = true; } }); return g;
}
