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
      size = 2.4; rough = .5; const base = id === 'oak' ? '#c6a57c' : '#7a5439';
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
    t.repeat.set(1 / size, 1 / size); return new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: 0, envMapIntensity: .8 });
  });
}
const paint = (hex, rough = .55, metal = 0, x = {}) => memo('p' + hex + rough + metal + JSON.stringify(x), () => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, ...x }));
// kemasan: cat rata atau kayu
export function finish(id, k = 1) {
  const f = finishOf(id); if (!f.wood) return paint(k === 1 ? f.hex : shade(f.hex, k), .5);
  return memo('w' + id + k, () => { seed = 11; const t = canvas(1024, (g, n) => { for (let i = 0; i < 4; i++) grain(g, i * n / 4, 0, n / 4 + 1, n, shade(f.hex, k), true); }); return new THREE.MeshStandardMaterial({ map: t, roughness: .5 }); });
}
const fabric = (id, k = 1) => { const hex = shade(finishOf(id).hex, k); return memo('t' + hex, () => {
  seed = 5; const t = memo('weave', () => { const q = canvas(256, (g, n) => { g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 4) { const v = 90 + rand() * 90 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + (y / 4 % 2) * 2, y, 3, 3); } }); q.colorSpace = THREE.NoColorSpace; q.repeat.set(3, 3); return q; });
  return new THREE.MeshStandardMaterial({ color: hex, roughness: .95, bumpMap: t, bumpScale: 1.2 }); }); };
const METAL = () => paint('#b9bbbe', .28, .9), DARK = () => paint('#1d1d20', .4, .4), WHITE = () => paint('#f7f6f3', .25), STONE = () => paint('#e6e3dd', .22), GLASS = () => paint('#cfe3e8', .05, 0, { transparent: true, opacity: .22 });
export const glow = c => memo('g' + c, () => new THREE.MeshStandardMaterial({ color: '#fff4de', emissive: '#ffd9a0', emissiveIntensity: c }));

/* ---------- bentuk ---------- */
function kit(g) {
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  return {
    add,
    // y = bahagian bawah kotak
    box(w, h, d, mat, x = 0, y = 0, z = 0) {
      w = Math.max(1, w); h = Math.max(1, h); d = Math.max(1, d); const geo = new THREE.BoxGeometry(w, h, d);
      if (mat.map) { const u = geo.attributes.uv, o = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], s = (x * 7 + y * 3) % 1000 / 1000; for (let i = 0; i < 24; i++) { const [a, b] = o[i >> 2]; const wide = a > b * 1.6 && h < 120; const p = u.getX(i) * a / 1000, q = u.getY(i) * b / 1000; wide ? u.setXY(i, q + s, p) : u.setXY(i, p + s, q); } }
      return add(geo, mat, x, y + h / 2, z);
    },
    soft(w, h, d, r, mat, x = 0, y = 0, z = 0) { return add(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2 - 1, h / 2 - 1, d / 2 - 1)), mat, x, y + h / 2, z); },
    cyl(r0, r1, h, mat, x = 0, y = 0, z = 0, n = 32) { return add(new THREE.CylinderGeometry(r1, r0, h, n), mat, x, y + h / 2, z); },
    ball(r, mat, x, y, z, sy = 1) { const m = add(new THREE.SphereGeometry(r, 24, 16), mat, x, y, z); m.scale.y = sy; return m; },
  };
}
function handle(k, vertical, len, x, y, z) { vertical ? k.box(12, len, 12, DARK(), x, y, z + 14) : k.box(len, 12, 12, DARK(), x, y, z + 14); }

const BUILD = {
  cabinet(k, { w, h, d }, it) {
    const m = finish(it.color), dark = finish(it.color, .82), { bays, fronts, y0, y1 } = cabinetParts(it), P = PANEL, G = 3, zf = d / 2;
    if (y0) k.box(w - 4, y0, d - 50, paint('#2a2a2c', .7), 0, 0, -25);
    k.box(w, P, d - P, dark, 0, y0, -P / 2); k.box(w, P, d - P, m, 0, y1 - P, -P / 2); k.box(w - 2, y1 - y0, 8, dark, 0, y0, -d / 2 + 4);
    k.box(P, y1 - y0, d, m, -w / 2 + P / 2, y0, 0); k.box(P, y1 - y0, d, m, w / 2 - P / 2, y0, 0);
    bays.slice(1).forEach(b => k.box(P, y1 - y0 - 2 * P, d - P - 2, dark, -w / 2 + b.x, y0 + P, -P / 2 - 1));
    if (it.top) k.box(w, it.top, d + 15, STONE(), 0, y1, 7);
    for (const f of fronts) {
      const x = -w / 2 + f.x + f.w / 2;
      if (f.t === 'shelf') { if (!f.hidden) k.box(f.w, f.h, d - 40, m, x, f.y, -10); continue; }
      if (f.t === 'open') { books(k, f, x, it, d); continue; }
      k.box(f.w - G, f.h - G, P, m, x, f.y + G / 2, zf - P / 2 + 1);
      if (f.t === 'drawer') handle(k, false, Math.min(160, f.w * .4), x, f.y + f.h * .75, zf);
      else { const hx = f.hinge === 'l' ? f.x + f.w - 40 : f.x + 40, hh = Math.min(180, f.h * .3), low = it.z > 1000, tall = f.h > 1300; handle(k, true, hh, -w / 2 + hx, tall ? f.y + 950 - y0 : low ? f.y + 40 : f.y + f.h - 40 - hh, zf); }
    }
  },
  sofa(k, { w, h, d }, it, def) {
    const m = fabric(it.color), m2 = fabric(it.color, 1.06), arm = Math.min(180, w * .16), leg = 90, seat = h * .5, n = def.seats || 1, iw = w - 2 * arm;
    k.soft(w - 20, seat - leg - 110, d - 20, 30, m, 0, leg, 0); k.soft(w - 2 * arm + 20, h - leg - 30, 190, 60, m, 0, leg, -d / 2 + 97);
    for (const s of [-1, 1]) k.soft(arm, h * .74 - leg, d, 55, m, s * (w - arm) / 2, leg, 0);
    for (let i = 0; i < n; i++) { const x = -iw / 2 + iw * (i + .5) / n; k.soft(iw / n - 6, 140, d - 210, 45, m2, x, seat - 125, 85); const b = k.soft(iw / n - 14, h - seat + 20, 170, 65, m2, x, seat - 5, -d / 2 + 245); b.rotation.x = -.16; }
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(14, 20, leg, finish('walnut'), x * (w / 2 - 80), 0, z * (d / 2 - 80), 12);
    if (n > 1) { const c = k.soft(420, 420, 130, 60, fabric('terakota'), -iw / 2 + 230, seat + 10, -d / 2 + 390); c.rotation.set(-.3, .25, 0); const c2 = k.soft(400, 400, 120, 60, fabric('krim', .96), iw / 2 - 230, seat + 10, -d / 2 + 390); c2.rotation.set(-.3, -.2, 0); }
  },
  sofaL(k, { w, h, d }, it) {
    const s = Math.min(950, d), c = Math.min(950, w / 2), m = fabric(it.color), m2 = fabric(it.color, 1.06), arm = 170, leg = 90, seat = h * .5, z0 = -d / 2 + s / 2, iw = w - c - arm;
    k.soft(w - 20, seat - leg - 110, s - 20, 30, m, 0, leg, z0); k.soft(c - 20, seat - leg - 110, d - 20, 30, m, w / 2 - c / 2, leg, 0);
    k.soft(w - 40, h - leg - 30, 190, 60, m, 0, leg, -d / 2 + 97); k.soft(arm, h * .74 - leg, s, 55, m, -w / 2 + arm / 2, leg, z0); k.soft(arm, h * .74 - leg, s, 55, m, w / 2 - arm / 2, leg, z0);
    for (let i = 0; i < 2; i++) { const x = -w / 2 + arm + iw * (i + .5) / 2; k.soft(iw / 2 - 6, 140, s - 210, 45, m2, x, seat - 125, z0 + 85); const b = k.soft(iw / 2 - 14, h - seat + 20, 170, 65, m2, x, seat - 5, -d / 2 + 245); b.rotation.x = -.16; }
    const cw = c - arm; k.soft(cw - 6, 140, d - 210, 45, m2, w / 2 - arm - cw / 2, seat - 125, 85); k.soft(arm + 10, 140, d - s + 10, 40, m2, w / 2 - arm / 2 - 4, seat - 126, d / 2 - (d - s) / 2 - 8);
    const b = k.soft(cw - 14, h - seat + 20, 170, 65, m2, w / 2 - arm - cw / 2, seat - 5, -d / 2 + 245); b.rotation.x = -.16; const p = k.soft(420, 420, 130, 60, fabric('sage'), -w / 2 + arm + 230, seat + 10, -d / 2 + 390); p.rotation.set(-.3, .25, 0);
  },
  table(k, { w, h, d }, it) { const m = finish(it.color); k.soft(w, 32, d, 8, m, 0, h - 32, 0); k.box(w - 160, 50, d - 160, finish(it.color, .85), 0, h - 82, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = k.cyl(16, 26, h - 32, m, x * (w / 2 - 80), 0, z * (d / 2 - 80), 16); l.rotation.z = x * .05; } if (h < 500) { k.box(230, 30, 170, paint('#8f9c8f'), -w * .2, h, 0); k.cyl(35, 45, 90, paint('#d9cdbd'), w * .2, h, 20); } else { k.cyl(60, 130, 60, paint('#e6ddd0'), 0, h, 0); } },
  round(k, { w, h, d }, it) { const m = finish(it.color), r = Math.min(w, d) / 2; k.cyl(r - 6, r, 30, m, 0, h - 30, 0, 64); k.cyl(45, 40, h - 50, finish(it.color, .8), 0, 20, 0); k.cyl(r * .55, r * .5, 22, finish(it.color, .8), 0, 0, 0, 48); k.cyl(38, 55, 130, paint('#cdbfae'), r * .1, h, 0); },
  chair(k, { w, h, d }, it) { const m = fabric(it.color), leg = finish('walnut'), s = h * .55; k.soft(w, 60, d - 40, 25, m, 0, s - 40, 20); const b = k.soft(w - 20, h - s - 30, 45, 22, m, 0, s + 30, -d / 2 + 40); b.rotation.x = -.12; for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(12, 17, s - 35, leg, x * (w / 2 - 40), 0, z * (d / 2 - 50), 12); for (const x of [-1, 1]) k.box(20, h - s, 18, leg, x * (w / 2 - 50), s - 40, -d / 2 + 25); },
  stool(k, { w, h, d }, it) { const m = finish(it.color), r = Math.min(w, d) / 2; k.cyl(r, r, 40, m, 0, h - 40, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; k.cyl(10, 13, h - 40, DARK(), Math.cos(a) * r * .72, 0, Math.sin(a) * r * .72, 10); } const t = k.add(new THREE.TorusGeometry(r * .72, 8, 8, 40), DARK(), 0, h * .3, 0); t.rotation.x = Math.PI / 2; },
  tv(k, { w, h, d }) { k.soft(w, h, d, 6, DARK()); k.box(w - 24, h - 24, 2, paint('#0a0b0e', .08, .3), 0, 12, d / 2); },
  bed(k, { w, h, d }, it) {
    const m = fabric(it.color), sheet = fabric('putih'), cover = fabric(it.color === 'putih' ? 'kelabu' : 'putih', .97), throwM = fabric('sage'), wood = finishOf(it.color).wood ? finish(it.color) : m;
    k.soft(w, h, 90, 30, wood, 0, 0, -d / 2 + 45); k.soft(w, 230, d - 80, 25, wood, 0, 60, 40); k.box(w - 120, 60, d - 200, DARK(), 0, 0, 20);
    k.soft(w - 50, 230, d - 130, 60, sheet, 0, 270, 40); k.soft(w - 10, 190, d - 760, 60, cover, 0, 340, 330); k.soft(w + 2, 200, 420, 60, throwM, 0, 342, d / 2 - 320);
    const two = w > 1300, pw = two ? w / 2 - 110 : w - 200; for (const s of two ? [-1, 1] : [0]) { const a = k.soft(pw, 170, 420, 80, sheet, s * (w / 4 - 10), 480, -d / 2 + 330); a.rotation.x = .3; if (two) { const b = k.soft(pw * .7, 150, 330, 70, throwM, s * (w / 4 - 10), 530, -d / 2 + 480); b.rotation.x = .75; } }
  },
  desk(k, { w, h, d }, it) { const m = finish(it.color); k.soft(w, 30, d, 6, m, 0, h - 30, 0); k.box(w - 80, 110, d - 60, finish(it.color, .9), 0, h - 140, -20); k.box(w - 86, 100, 6, m, 0, h - 135, d / 2 - 46); handle(k, false, 140, 0, h - 85, d / 2 - 46); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(36, h - 30, 36, DARK(), x * (w / 2 - 40), 0, z * (d / 2 - 40)); if (it.type === 'desk') { k.box(560, 340, 18, DARK(), 0, h + 110, -d / 2 + 130); k.box(540, 320, 2, paint('#26303f', .15), 0, h + 120, -d / 2 + 140); k.box(40, 120, 20, DARK(), 0, h, -d / 2 + 120); k.box(200, 10, 140, DARK(), 0, h, -d / 2 + 130); } else { const c = k.cyl(260, 260, 14, paint('#dfe8ea', .04, .95), 0, h + 40, -d / 2 + 60, 48); c.rotation.x = Math.PI / 2; c.position.y = h + 300; } },
  office(k, { w, h, d }, it) { const m = fabric(it.color), s = h * .43; k.soft(w - 90, 80, d - 100, 35, m, 0, s, 20); const b = k.soft(w - 130, h - s - 120, 60, 28, m, 0, s + 120, -d / 2 + 70); b.rotation.x = -.1; k.box(50, 200, 20, DARK(), 0, s, -d / 2 + 60); k.cyl(25, 25, s - 80, DARK(), 0, 80, 0); for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4, r = Math.min(w, d) / 2 - 40, q = k.box(r, 28, 40, DARK(), Math.cos(a) * r / 2, 55, Math.sin(a) * r / 2); q.rotation.y = -a; k.ball(28, DARK(), Math.cos(a) * r, 28, Math.sin(a) * r); } for (const x of [-1, 1]) { k.box(40, 25, 240, DARK(), x * (w / 2 - 25), s + 220, 0); k.box(25, 220, 30, DARK(), x * (w / 2 - 25), s + 10, 0); } },
  mirror(k, { w, h, d }) { k.soft(w, h, d, 8, DARK()); k.box(w - 30, h - 30, 2, paint('#dfe8ea', .03, 1, { envMapIntensity: 1.6 }), 0, 15, d / 2); },
  fridge(k, { w, h, d }, it) { const m = paint(finishOf(it.color).hex, .32, .55); k.soft(w, h, d - 40, 14, m, 0, 0, -20); k.soft(w - 4, h * .62, 40, 12, m, 0, h * .37, d / 2 - 22); k.soft(w - 4, h * .36, 40, 12, m, 0, 6, d / 2 - 22); k.box(18, 500, 24, METAL(), -w / 2 + 50, h * .42, d / 2 + 8); k.box(18, 300, 24, METAL(), -w / 2 + 50, h * .12, d / 2 + 8); },
  hob(k, { w, h, d }, it) { const m = finish(it.color); k.box(w, h - 140, d - 20, m, 0, 100, -10); k.box(w - 20, 100, d - 60, paint('#2a2a2c'), 0, 0, -20); k.box(w, 40, d + 15, STONE(), 0, h - 40, 7); k.box(w - 20, h - 260, 20, paint('#151518', .12, .3), 0, 120, d / 2 - 10); k.box(w - 120, 16, 24, METAL(), 0, h - 220, d / 2 + 14); k.box(w - 60, 10, d - 90, paint('#0e0e10', .1), 0, h, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(70, 66, 14, DARK(), x * w * .22, h + 8, z * d * .19); },
  hood(k, { w, h, d }) { const m = METAL(); k.box(w, 70, d, m); k.box(w * .4, h - 70, d * .5, m, 0, 70, -d * .25); k.box(w * .6, 4, 60, glow(.6), 0, -3, 40); },
  sink(k, { w, h, d }, it) { const m = finish(it.color), bath = it.type === 'basin', y0 = bath ? 300 : 100; k.box(w, h - y0 - 40, d - 20, m, 0, y0, -10); if (!bath) k.box(w - 20, 100, d - 60, paint('#2a2a2c'), 0, 0, -20); for (const s of [-1, 1]) { k.box(w / 2 - 4, h - y0 - 46, 18, m, s * w / 4, y0 + 2, d / 2 - 11); handle(k, true, 140, s * 40, h - 230, d / 2 - 2); } k.box(w, 40, d + (bath ? 0 : 15), STONE(), 0, h - 40, bath ? 0 : 7); if (bath) k.cyl(w * .2, w * .27, 110, WHITE(), 0, h, 20, 48); else { k.box(w * .6, 4, d * .6, paint('#8d9094', .3, .8), 0, h, 20); k.box(w * .54, 4, d * .5, paint('#5e6165', .35, .8), 0, h + 1, 20); } k.cyl(14, 12, 270, METAL(), 0, h, -d / 2 + 70); k.box(20, 18, 170, METAL(), 0, h + 255, -d / 2 + 145); },
  toilet(k, { w, h, d }) { const m = WHITE(); k.soft(w, h - 380, d * .27, 25, m, 0, 380, -d / 2 + d * .135); k.soft(w * .7, 380, d * .6, 50, m, 0, 0, -d * .08); const b = k.cyl(w * .3, w * .46, 180, m, 0, 210, d * .16, 40); b.scale.z = 1.25; const l = k.cyl(w * .47, w * .47, 28, m, 0, 392, d * .16, 40); l.scale.z = 1.25; k.cyl(22, 22, 8, METAL(), 0, h, -d / 2 + d * .135); },
  shower(k, { w, h, d }) { k.box(w, 40, d, WHITE()); for (const [a, b, x, z] of [[8, d - 20, w / 2 - 6, 0], [w - 20, 8, 0, d / 2 - 6]]) { const g = k.box(a, h - 40, b, GLASS(), x, 40, z); g.castShadow = false; } for (const [x, z] of [[1, 1], [1, -1], [-1, 1]]) k.box(16, h - 40, 16, DARK(), x * (w / 2 - 8), 40, z * (d / 2 - 8)); k.box(18, h - 200, 18, METAL(), 0, 150, -d / 2 + 30); k.box(16, 16, 260, METAL(), 0, h - 66, -d / 2 + 150); k.cyl(110, 110, 14, METAL(), 0, h - 90, -d / 2 + 270); },
  pendant(k, { w, h, d }, it) { const r = Math.min(w, d) / 2, sh = Math.min(260, h * .5), m = memo('ds' + it.color, () => { const q = finish(it.color).clone(); q.side = THREE.DoubleSide; return q; }); k.cyl(4, 4, h - sh, DARK(), 0, sh, 0, 8); k.cyl(50, 50, 24, DARK(), 0, h - 24, 0); const g = k.add(new THREE.CylinderGeometry(r * .28, r, sh, 40, 1, true), m, 0, sh / 2, 0); g.castShadow = false; k.ball(r * .28, null, 0, sh * .4, 0).name = 'mentol'; },
  floorlamp(k, { w, h, d }) { const r = Math.min(w, d) / 2; k.cyl(r * .75, r * .75, 22, DARK()); k.cyl(10, 10, h - 250, DARK(), 0, 20, 0, 12); const s = k.add(new THREE.CylinderGeometry(r * .75, r, 290, 40, 1, true), null, 0, h - 150, 0); s.name = 'mentol'; s.castShadow = false; },
  downlight(k, { w, h, d }, it) { const r = Math.min(w, d) / 2; k.cyl(r, r, h - 6, finish(it.color), 0, 6, 0); k.cyl(r * .85, r * .85, 6, null).name = 'mentol'; },
  rug(k, { w, h, d }, it) { k.box(w, h, d, fabric(it.color)); k.box(w - 160, 2, d - 160, fabric(it.color, .9), 0, h, 0); k.box(w - 200, 2, d - 200, fabric(it.color), 0, h + 1, 0); },
  rugR(k, { w, h, d }, it) { const r = Math.min(w, d) / 2; k.cyl(r, r, h, fabric(it.color), 0, 0, 0, 64); k.cyl(r - 80, r - 80, 2, fabric(it.color, .9), 0, h, 0, 64); k.cyl(r - 110, r - 110, 2, fabric(it.color), 0, h + 1, 0, 64); },
  plant(k, { w, h, d }, it) {
    const r = Math.min(w, d) / 2, ph = Math.min(380, h * .3); k.cyl(r * .42, r * .58, ph, finish(it.color)); k.cyl(r * .53, r * .53, 8, paint('#3b2b20', 1), 0, ph - 6, 0); seed = 3;
    const leaf = memo('leaf' + 1, () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.32, .35, 0, 1); s.quadraticCurveTo(-.32, .35, 0, 0); const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -.28 * p.getY(i) ** 2 + .25 * Math.abs(p.getX(i))); g.computeVertexNormals(); return g; });
    for (let i = 0; i < 30; i++) { const t = i / 30, a = i * 2.4, L = (h - ph) * (.36 - t * .1), y = ph + (h - ph) * t * .7, m = new THREE.Mesh(leaf, paint(i % 3 ? '#4d7348' : '#6a8f55', .6, 0, { side: THREE.DoubleSide })); const s = Math.min(L, r * 1.35); m.scale.set(s * .95, s, s); m.rotation.set(.95 - t * .75, a, 0, 'YXZ'); m.position.set(Math.sin(a) * 20, y, Math.cos(a) * 20); m.castShadow = true; m.userData.shared = true; k.addMesh(m); }
    k.cyl(12, 9, (h - ph) * .75, paint('#6b5a3c', .9), 0, ph, 0, 8);
  },
  curtain(k, { w, h, d }, it) {
    const m = memo('c' + it.color, () => { const q = fabric(it.color).clone(); q.side = THREE.DoubleSide; return q; }), pw = w * .2;
    for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(pw, h - 50, 60, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) / pw * Math.PI * 12) * d * .28); g.computeVertexNormals(); k.add(g, m, s * (w - pw) / 2, (h - 50) / 2 + 5, 0); }
    const rod = k.cyl(12, 12, w, DARK(), 0, 0, 0, 12); rod.rotation.z = Math.PI / 2; rod.position.y = h - 25;
  },
  art(k, { w, h, d }, it) {
    k.box(w, h, d, finish('oak')); const f = finishOf(it.color).hex;
    const t = memo('a' + it.color + Math.round(w / h * 10), () => { const q = canvas(512, (g, n) => { g.fillStyle = '#f1ebe0'; g.fillRect(0, 0, n, n); const E = (c, x, y, a, b) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * n, y * n, a * n * h / Math.max(w, h), b * n * w / Math.max(w, h), 0, 0, 7); g.fill(); }; E(f, .62, .36, .2, .2); E(shade(f, .6), .32, .92, .42, .4); E(shade('#93a08a', .9), .82, 1, .42, .36); }); return new THREE.MeshStandardMaterial({ map: q, roughness: .8 }); });
    k.add(new THREE.PlaneGeometry(w - 40, h - 40), t, 0, h / 2, d / 2 + 1);
  },
};
function books(k, f, x, it, d) { // hiasan kecil dalam rak terbuka
  const n = it.bays[f.bay].n, C = ['#b5654a', '#93a08a', '#2c3b57', '#d8cbb6', '#7c6a58', '#c9a35a']; seed = 21 + f.bay * 7 + Math.round(f.w);
  for (let i = 0; i <= n; i++) {
    const y = f.y + f.h * i / (n + 1) + 9 + (i ? 0 : 10), room = f.h / (n + 1) - 50, z = -10; if (room < 90) continue; let at = x - f.w / 2 + 50; const end = x + f.w / 2 - 60;
    if ((i + f.bay) % 3 === 2) { k.cyl(45, 60, Math.min(190, room), paint('#cdbfae'), x + f.w * .18, y, z); continue; }
    for (let j = 0, m = 4 + rand() * 6; j < m && at < end - 40; j++) { const b = 22 + rand() * 26, h = Math.min(room, 170 + rand() * 90); k.box(b, h, Math.min(170, d * .55), paint(C[rand() * C.length | 0], .8), at + b / 2, y, z); at += b + 1; }
  }
}
export function buildItem(it, bulb) {
  const g = new THREE.Group(), k = kit(g), def = defOf(it.type); k.addMesh = m => g.add(m); BUILD[def.b](k, it, it, def);
  g.traverse(o => { if (o.name === 'mentol') { o.material = bulb; o.castShadow = false; } }); return g;
}
