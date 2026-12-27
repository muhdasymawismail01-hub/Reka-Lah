// Bina model 3D setiap barang secara prosedur. Unit dalam kumpulan: mm (skala 0.001 di scene.js).
// Asalan: tengah tapak barang; y ke atas; depan ke arah +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './../vendor/RoundedBoxGeometry.js';
import { defOf, finishOf } from './catalog.js';
import { cabinetParts, PANEL } from './model.js';
import { styleOf } from './styles.js';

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
const METAL = () => paint('#d3d5d8', .3, .85, { envMapIntensity: 1.7 }), DARK = () => paint('#1d1d20', .4, .4), WHITE = () => paint('#f7f6f3', .25), BRASS = () => paint('#b89b6a', .35, .7), MIRROR = () => paint('#eef3f4', .04, 1, { envMapIntensity: 2 }), STONE = () => paint('#e6e3dd', .22), GLASS = () => paint('#cfe3e8', .05, 0, { transparent: true, opacity: .16, depthWrite: false });
const CANE = () => memo('rotan', () => { seed = 9; const t = canvas(256, (g, n) => { g.fillStyle = '#7d5a33'; g.fillRect(0, 0, n, n); const c = n / 8; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = (x + y) % 2, q = v ? g.createLinearGradient(x * c, 0, x * c + c, 0) : g.createLinearGradient(0, y * c, 0, y * c + c), b = 1 - rand() * .14; q.addColorStop(0, shade('#a67c4a', b)); q.addColorStop(.5, shade('#dcb983', b)); q.addColorStop(1, shade('#a67c4a', b)); g.fillStyle = q; v ? g.fillRect(x * c + 3, y * c - 2, c - 6, c + 4) : g.fillRect(x * c - 2, y * c + 3, c + 4, c - 6); } }); t.repeat.set(8, 8); return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1, roughness: .75, side: THREE.DoubleSide }); });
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

// semua daun satu pokok digabung dalam satu geometri: satu panggilan lukis. L = [[kedudukan], [condong, arah, piuh], [lebar, panjang], warna]
const LEAF = () => memo('daun', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(.2, .12, .36, .5, 0, 1); s.bezierCurveTo(-.36, .5, -.2, .12, 0, 0); const g = new THREE.ShapeGeometry(s, 7), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -.42 * p.getY(i) ** 2 + .3 * Math.abs(p.getX(i))); return g.toNonIndexed(); });
function leaves(k, L, r, h) {
  const S = LEAF().attributes.position, P = new Float32Array(S.count * 3 * L.length), C = new Float32Array(P.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), v = new THREE.Vector3(), c = new THREE.Color(); let o = 0;
  for (const [pos, rot, [a, b], hex] of L) { M.compose(new THREE.Vector3(...pos), Q.setFromEuler(new THREE.Euler(...rot, 'YXZ')), new THREE.Vector3(a, b, b)); c.set(hex); for (let j = 0; j < S.count; j++) { v.fromBufferAttribute(S, j).applyMatrix4(M); const e = .95 + .35 * S.getY(j), q = Math.min(1, r / Math.hypot(v.x, v.z)); P.set([v.x * q, Math.min(h, v.y), v.z * q], o); C.set([c.r * e, c.g * e, c.b * e], o); o += 3; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); k.add(g, paint('#ffffff', .55, 0, { side: THREE.DoubleSide, vertexColors: true }), 0, 0, 0);
}
function pot(k, r, h, it) { k.lathe([[0, 0], [r * .72, 0], [r * .78, 8], [r, h], [r * .92, h], [r * .9, h - 30], [0, h - 30]], memo('ps' + it.color, () => { const q = finish(it.color).clone(); q.side = THREE.DoubleSide; return q; })); k.cyl(r * .9, r * .9, 6, paint('#3b2b20', 1), 0, h - 34, 0); }
const sofaLegs = (k, w, d, h, z0 = 0) => { for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(14, 20, h + 4, finish('walnut'), x * (w / 2 - Math.min(70, w * .2)), 0, z0 + z * (d / 2 - Math.min(70, d * .2)), 12); };

const BUILD = {
  cabinet(k, { w, h, d }, it) {
    const m = finish(it.color), dark = finish(it.color, .82), { bays, fronts, y0, y1 } = cabinetParts(it), P = PANEL, G = 3, zf = d / 2, st = styleOf(it);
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
      const W = f.w - G, Hf = f.h - G, yb = f.y + G / 2, tall = f.h > 1300, low = it.z > 1000;
      if (st === 2) { // alur gelap di tepi yang dibuka, saiz muka kekal
        const g = Math.min(24, Math.min(W, Hf) * .2), v = f.t === 'door' && tall, up = f.t === 'drawer' || !low, side = f.hinge === 'l' ? 1 : -1, gm = paint('#1f1d1c', .8);
        v ? (k.bev(W - g, Hf, P, m, x - side * g / 2, yb, zf - P / 2 + 1), k.box(g, Hf, 4, gm, x + side * (W - g) / 2, yb, zf - P + 3)) : (k.bev(W, Hf - g, P, m, x, yb + (up ? 0 : g), zf - P / 2 + 1), k.box(W, g, 4, gm, x, up ? yb + Hf - g : yb, zf - P + 3)); continue;
      }
      if (st === 1) { // bingkai timbul dengan panel dalam yang rendah
        const r = Math.min(62, W * .2, Hf * .24), t = 9, z = zf + 1 - t / 2; k.box(W - 2, Hf - 2, P - t, m, x, yb + 1, zf + 1 - t - (P - t) / 2); for (const q of [-1, 1]) { k.bev(r, Hf, t, m, x + q * (W - r) / 2, yb, z, 1.5); k.bev(W - 2 * r, r, t, m, x, q < 0 ? yb : yb + Hf - r, z, 1.5); }
        const kn = f.t === 'drawer' ? [x, f.y + f.h / 2] : [-w / 2 + (f.hinge === 'l' ? f.x + f.w - r / 2 - 2 : f.x + r / 2 + 2), tall ? f.y + 1000 - y0 : low ? f.y + 90 : f.y + f.h - 90], b = k.cyl(7, 14, 24, BRASS(), 0, 0, 0, 20); b.rotation.x = Math.PI / 2; b.position.set(kn[0], kn[1], zf + 13); continue;
      }
      k.bev(W, Hf, P, m, x, yb, zf - P / 2 + 1);
      if (f.t === 'drawer') handle(k, false, Math.min(160, f.w * .4), x, f.y + f.h * .75, zf);
      else { const hx = f.hinge === 'l' ? f.x + f.w - 40 : f.x + 40, hh = Math.min(180, f.h * .3); handle(k, true, hh, -w / 2 + hx, tall ? f.y + 950 - y0 : low ? f.y + 40 : f.y + f.h - 40 - hh, zf); }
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
    const st = styleOf(it), zh = -d / 2 + 45;
    if (st === 1) { // rangka kayu, kepala katil rotan, kaki nampak
      const f = finishOf(it.color).wood ? wood : finish('oak'), n = w > 1300 ? 3 : 2, y0 = 300 * q, ph = h - y0 - 70, pw = (w - 70 * (n + 1)) / n; for (const [y, t] of [[y0, 70], [h - 70, 70]]) k.soft(w, t, 60, 14, f, 0, y, zh); for (let i = 0; i <= n; i++) k.box(70, ph, 56, f, -w / 2 + 35 + i * (pw + 70), y0 + 35, zh); for (let i = 0; i < n; i++) k.box(pw + 6, ph, 24, CANE(), -w / 2 + 70 + pw / 2 + i * (pw + 70), y0 + 35, zh);
      for (const x of [-1, 1]) { k.box(70, y0 + 20, 60, f, x * (w / 2 - 35), 0, zh); k.cyl(18, 28, 175 * q, f, x * (w / 2 - 60), 0, d / 2 - 70, 16); } k.soft(w, 130 * q, D + 20, 16, f, 0, 170 * q, 35);
    } else if (st === 2) { // kepala katil tinggi berbutang dengan sayap sisi
      const u = fabric(it.color), e = fabric(it.color, .8), nx = Math.max(3, Math.round(w / 300)), y0 = 470 * q, ny = Math.max(1, Math.round((h - y0) / 210)); k.soft(w, h, 80, 34, u, 0, 0, -d / 2 + 40); for (const x of [-1, 1]) k.soft(70, h, 150, 32, u, x * (w / 2 - 35), 0, -d / 2 + 75); k.soft(w, 60, 110, 28, u, 0, h - 60, -d / 2 + 55);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx - j % 2; i++) k.ball(11, e, -w / 2 + 70 + (w - 140) * (i + .5 + j % 2 / 2) / nx, y0 + (h - y0 - 60) * (j + .5) / ny, -d / 2 + 79);
      k.soft(w, 250 * q, D + 20, 40, u, 0, 60 * q, 35); for (const x of [-1, 1]) for (const z of [-d / 2 + 90, d / 2 - 70]) k.lathe([[0, 0], [16, 0], [24, 25 * q], [18, 40 * q], [30, 70 * q], [0, 70 * q]], finish('walnut'), x * (w / 2 - 70), 0, z, 20);
    } else { k.soft(w, h, 90, 28, wood, 0, 0, zh); k.soft(w, 230 * q, D + 20, 22, wood, 0, 70 * q, 35); k.box(w - 120, 80 * q, D - 120, DARK(), 0, 0, z0 - 10); }
    if (!st && !finishOf(it.color).wood && w > 900) for (let i = 1, n = Math.round(w / 330); i < n; i++) k.box(5, h - 300 * q - 50, 3, fabric(it.color, .72), -w / 2 + w * i / n, 300 * q, -d / 2 + 90); // jahitan kepala katil
    const ph = Math.min(620, D * .32); k.soft(w - 50, 230 * q, D - 40, 58, sheet, 0, 280 * q, z0 - 10); k.soft(w - 12, 190 * q, D - ph - 20, 60, cover, 0, 345 * q, d / 2 - (D - ph - 20) / 2 - 24); k.soft(w - 16, 60 * q, 150, 30, sheet, 0, 492 * q, -d / 2 + 90 + ph + 60); k.soft(w, 197 * q, Math.min(420, D * .2), 58, throwM, 0, 342 * q, d / 2 - 90 - Math.min(420, D * .2) / 2);
    if (d < 1200) return; const two = w > 1300, pw = two ? w / 2 - 90 : w - 180, y = 495 * q;
    for (const s of two ? [-1, 1] : [0]) { const x = s * (w / 4 - 8); k.lean(pw, 330 * q, 150, 72, sheet, x, y, -d / 2 + 88, .55); if (two) k.lean(pw * .66, 290 * q, 120, 58, throwM, x, y, -d / 2 + 262, .6); }
  },
  desk(k, { w, h, d }, it) {
    const m = finish(it.color), zb = -d / 2, brass = BRASS(); k.soft(w, 30, d, 6, m, 0, h - 30, 0); k.box(w - 76, 110, d - 60, finish(it.color, .9), 0, h - 140, -10); const n = w > 1700 ? 2 : 1, fw = (w - 80) / n; for (let i = 0; i < n; i++) { const x = -w / 2 + 40 + fw * (i + .5); k.bev(fw - 6, 102, 8, m, x, h - 136, d / 2 - 38); handle(k, false, Math.min(140, fw * .4), x, h - 88, d / 2 - 36); }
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
    const r = Math.min(w, d) / 2, ph = Math.min(380, h * .28), pr = Math.min(r * .62, ph * .55); pot(k, pr, ph, it);
    const A = h - ph, L0 = []; seed = 3;
    for (let i = 0, N = 64; i < N; i++) { const t = i / N, b = i % 3 * 2.1 + .4, off = pr * .35 + t * r * .2, a = i * 2.4 + rand() * .6, L = Math.min(r * .99 - off, A * .3) * (.72 + .28 * Math.sin(t * 2.6)), tilt = 1.55 - t * 1.25 - rand() * .2; L0.push([[Math.sin(b) * off, ph + A * (.2 + t * .66), Math.cos(b) * off], [tilt, a, 0], [L * 1.05, L], ['#3f6b40', '#537f4a', '#6f9457', '#476f48'][rand() * 4 | 0]]); }
    leaves(k, L0, r, h);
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

/* ---------- gaya lain (indeks 1 dan 2 dalam styles.js) ---------- */
const uvBy = (m, a, b) => { const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a / 1000, u.getY(i) * b / 1000); return m; }; // tekstur ikut ukuran pada bentuk melengkung
const roll = (k, r, len, m, x, y, z, ax) => { const q = k.add(new THREE.CapsuleGeometry(r, Math.max(1, len - 2 * r), 6, 20), m, x, y, z); q.rotation[ax === 'x' ? 'z' : 'x'] = Math.PI / 2; return q; };
const PAIR = [-1, 1], legs4 = f => { for (const x of PAIR) for (const z of PAIR) f(x, z); };
const TURN = (h, r) => [[0, 0], [r * .5, 0], [r * .62, h * .05], [r * .45, h * .1], [r * .7, h * .4], [r, h * .62], [r * .55, h * .7], [r * .95, h * .75], [r * .95, h], [0, h]]; // kaki larik
// tempat duduk dan sandaran biasa untuk sofa lurus: ruang dalam iw, belakang mula di zb
function cushions(k, it, def, iw, d, h, seat, cu, zb, r = 42) { const m = fabric(it.color, 1.06), n = Math.max(1, Math.min(8, def.seats > 1 ? Math.round(iw / 640) : 1)), ct = Math.min(170, d * .19); for (let i = 0; i < n; i++) { const x = -iw / 2 + iw * (i + .5) / n; k.soft(iw / n - 5, cu, d / 2 - zb - 6, r, m, x, seat - cu, (d / 2 + zb) / 2); k.lean(iw / n - 10, h - seat + 6, ct, 58, m, x, seat - 6, zb, .15); } }
// sofa L: susunan kusyen dikongsi oleh semua gaya
function cushionsL(k, it, w, d, h, s, c, arm, seat, cu, bt) { const m = fabric(it.color, 1.06), iw = w - c - arm, cw = c - arm, ct = Math.min(170, s * .2), n = Math.max(1, Math.round(iw / 760)), zb = -d / 2 + bt, B = seat - cu, put = (cx, q) => { k.soft(q - 5, cu, s - bt - 6, 42, m, cx, B, -d / 2 + (s + bt) / 2); k.lean(q - 10, h - seat + 6, ct, 58, m, cx, seat - 6, zb, .15); }; for (let i = 0; i < n; i++) put(-w / 2 + arm + iw * (i + .5) / n, iw / n); put(w / 2 - arm - cw / 2, cw); if (d - s > 30) k.soft(c - 8, cu, d - s - 2, 42, m, w / 2 - c / 2 - 2, B, d / 2 - (d - s) / 2 - 2); }
const canes = (k, r, y, h, seg = 48) => uvBy(k.add(new THREE.CylinderGeometry(r, r, h, seg, 1, true), CANE(), 0, y + h / 2, 0), 2 * Math.PI * r, h);
const top = (k, w, d, h, t, m) => k.soft(w, t, d, 6, m, 0, h - t, 0);
const deco = (k, w, d, h, low) => { if (w < 700 || d < 400) return; if (low) { k.bev(250, 28, 180, paint('#8f9c8f', .8), -w * .2, h, 0); bowl(k, w * .2, h, 10, 95); } else { bowl(k, -110, h, 0, 130); vase(k, 120, h, -20, .9); } };

const ALT = {
  sofa: [, (k, { w, h, d }, it, def) => { // rangka kayu nipis, kusyen longgar
    const f = finish('oak'), t = Math.min(50, w * .08), seat = h * .52, cu = Math.min(150, h * .19), B = seat - cu, ay = h * .72; k.bev(w - 2 * t, 60, d - 60, f, 0, B - 60, 0); k.bev(w - 2 * t, 46, 26, f, 0, h * .84 - 46, -d / 2 + 24); k.bev(w - 2 * t, 46, 26, f, 0, h * .66 - 46, -d / 2 + 24);
    for (const x of PAIR) { const X = x * (w - t) / 2; k.soft(t + 14 > w / 4 ? t : t + 14, 32, d, 14, f, x * (w - t - 14) / 2, ay - 32, 0); k.cyl(13, 20, ay - 20, f, X, 0, d / 2 - 60, 16); k.cyl(13, 20, h * .84, f, X, 0, -d / 2 + 34, 16); }
    cushions(k, it, def, w - 2 * t - 8, d, h, seat, cu, -d / 2 + 40, 36);
  }, (k, { w, h, d }, it, def) => { // lengan dan belakang bergulung, berbutang
    const m = fabric(it.color), e = fabric(it.color, .72), R = Math.min(85, w * .09), leg = Math.min(80, h * .1), seat = h * .52, cu = Math.min(140, h * .17), iw = w - 4 * R, ay = h * .78, bt = Math.min(170, d * .2); k.soft(w - 24, seat - cu - leg, d - 20, 20, m, 0, leg, 0); k.soft(iw + 2 * R, h - leg - R, bt, 40, m, 0, leg, -d / 2 + bt / 2 + 8); roll(k, R, w - R, m, 0, h - R, -d / 2 + R, 'x');
    for (const x of PAIR) { k.soft(2 * R - 24, ay - R - leg, d - 20, 24, m, x * (w / 2 - R), leg, 0); roll(k, R, d, m, x * (w / 2 - R), ay - R, 0, 'z'); const b = k.cyl(R * .5, R * .5, 6, e, 0, 0, 0, 24); b.rotation.x = Math.PI / 2; b.position.set(x * (w / 2 - R), ay - R, d / 2 - 1); }
    const n = Math.max(1, Math.min(8, def.seats > 1 ? Math.round(iw / 640) : 1)), z0 = -d / 2 + bt + 8; for (let i = 0; i < n; i++) k.soft(iw / n - 4, cu, d / 2 - z0 - 4, 34, fabric(it.color, 1.06), -iw / 2 + iw * (i + .5) / n, seat - cu, (d / 2 + z0) / 2);
    const nx = Math.max(2, Math.round(iw / 190)); for (let j = 0; j < 2; j++) for (let i = 0; i < nx - j; i++) k.ball(12, e, -iw / 2 + iw * (i + .5 + j / 2) / nx, seat + (h - 2 * R - seat) * (j ? .28 : .78) + 10, z0); legs4((x, z) => k.lathe(TURN(leg, 30), finish('walnut'), x * (w / 2 - 60), 0, z * (d / 2 - 60), 20));
  }],
  armchair: [, (k, { w, h, d }, it) => { // tempurung rotan melengkung
    const s = h * .46, A = 1.18 * Math.PI, g = new THREE.CylinderGeometry(w / 2 - 8, w / 2 - 34, h, 48, 6, true, Math.PI - A / 2, A), p = g.attributes.position, sz = (d - 16) / (w - 16), lip = [], y0 = h * .2; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / h + .5, c = Math.max(0, -p.getZ(i) / Math.hypot(p.getX(i), p.getZ(i))), H = h * (.66 + .33 * c ** 1.3); p.setY(i, y0 + v * (H - y0)); p.setZ(i, p.getZ(i) * sz); if (i <= 48) lip.push(new THREE.Vector3(p.getX(i), p.getY(i) - 5, p.getZ(i))); } g.computeVertexNormals(); uvBy(k.add(g, CANE(), 0, 0, 0), A * w / 2, h * .7);
    const f = finish('oak'); k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lip), 60, 13, 10), f, 0, 0, 0); for (const q of [lip[0], lip[48]]) k.cyl(13, 13, q.y, f, q.x, 0, q.z, 14); for (const x of PAIR) k.cyl(13, 15, h * .3, f, x * w * .27, 0, -d * .3, 14);
    const ring = k.cyl(w / 2 - 40, w / 2 - 40, 34, f, 0, s - 150, 0, 48); ring.scale.z = sz; const c = k.lathe([[0, 0], [w * .4, 0], [w * .43, 25], [w * .43, 80], [w * .4, 110], [0, 118]], fabric(it.color), 0, s - 116, 8, 48); c.scale.z = sz * .98; k.lean(w * .6, h * .4, 130, 58, fabric(it.color, 1.06), 0, s - 4, -d / 2 + 62, .2);
  }, (k, { w, h, d }, it) => { // sandaran tinggi bersayap
    const m = fabric(it.color), e = fabric(it.color, .72), leg = h * .16, s = h * .5, a = Math.min(120, w * .16), iw = w - 2 * a; k.soft(w - 40, s - 110 - leg, d - 40, 22, m, 0, leg, 0); k.soft(iw - 4, 125, d - 130, 45, fabric(it.color, 1.06), 0, s - 115, 55); k.lean(w - 60, h - s + 40, 130, 50, m, 0, s - 40, -d / 2 + 4, .1);
    for (const x of PAIR) { const X = x * (w - a) / 2; k.soft(a, h * .22, d - 60, 30, m, X, s - 115, 20); roll(k, a / 2, d - 60, m, X, s + h * .2 - 60, 20, 'z'); const q = k.soft(a * .62, h - s - h * .06, d * .36, 30, m, x * (w / 2 - a * .5), s + h * .04, -d * .27); q.rotation.y = x * .12; }
    for (const [x, y] of [[-1, .35], [0, .35], [1, .35], [-.5, .65], [.5, .65]]) k.ball(10, e, x * iw * .28, s + (h - s) * y + 30, -d / 2 + 150 - y * 55); legs4((x, z) => k.lathe(TURN(leg, 26), finish('walnut'), x * (w / 2 - 65), 0, z * (d / 2 - 65), 20));
  }],
  sofaL: [, (k, { w, h, d }, it) => { // pelantar kayu rendah, lengan nipis
    const f = finish('oak'), s = Math.min(950, d), c = Math.min(950, w / 2), t = Math.min(56, w * .06), seat = h * .5, cu = Math.min(160, h * .2), B = seat - cu, z0 = (s - d) / 2; k.bev(w, 62, s, f, 0, B - 62, z0); if (d - s > 30) k.bev(c, 62, d - s + 4, f, (w - c) / 2, B - 62, s / 2 - 2); k.bev(w - 2 * t, h * .8 - B, 30, f, 0, B, -d / 2 + 17);
    for (const x of PAIR) { k.bev(t, h * .7 - B, s - 20, f, x * (w - t) / 2, B, z0 - 10); for (const z of PAIR) k.cyl(14, 22, B - 60, f, x * (w / 2 - 70), 0, z0 + z * (s / 2 - 70), 16); } if (d - s > 200) for (const x of [w / 2 - 70, w / 2 - c + 70]) k.cyl(14, 22, B - 60, f, x, 0, d / 2 - 70, 16); cushionsL(k, it, w, d, h, s, c, t, seat, cu, 36);
  }, (k, { w, h, d }, it) => {
    const m = fabric(it.color), s = Math.min(950, d), c = Math.min(950, w / 2), R = Math.min(80, w * .05), leg = Math.min(80, h * .1), seat = h * .52, cu = Math.min(150, h * .18), z0 = (s - d) / 2, H = seat - cu - leg, bt = Math.min(165, s * .2), ay = h * .76; k.soft(w - 24, H, s - 20, 20, m, 0, leg, z0); if (d - s > 30) k.soft(c - 20, H, d - 20, 20, m, (w - c) / 2 - 8, leg, 0); k.soft(w - 60, h * .86 - R - leg, bt, 36, m, 0, leg, -d / 2 + bt / 2 + 6); roll(k, R, w - R, m, 0, h * .88 - R, -d / 2 + R, 'x');
    for (const x of PAIR) { k.soft(2 * R - 20, ay - R - leg, s - 20, 24, m, x * (w / 2 - R), leg, z0); roll(k, R, s, m, x * (w / 2 - R), ay - R, z0, 'z'); const b = k.cyl(R * .5, R * .5, 6, fabric(it.color, .72), 0, 0, 0, 24); b.rotation.x = Math.PI / 2; b.position.set(x * (w / 2 - R), ay - R, z0 + s / 2 - 1); for (const z of PAIR) k.lathe(TURN(leg, 30), finish('walnut'), x * (w / 2 - 60), 0, z0 + z * (s / 2 - 60), 20); }
    if (d - s > 200) for (const x of [w / 2 - 70, w / 2 - c + 70]) k.lathe(TURN(leg, 30), finish('walnut'), x, 0, d / 2 - 60, 20); cushionsL(k, it, w, d, h, s, c, 2 * R, seat, cu, bt);
  }],
  chair: [, (k, { w, h, d }, it) => { // bingkai kayu, sandaran anyaman
    const f = finish(finishOf(it.color).wood ? it.color : 'oak'), s = h * .56, t = 30, y0 = s + 70, bh = h - y0; k.soft(w, 26, d - 40, 10, f, 0, s - 60, 20); k.soft(w - 30, 48, d - 75, 20, fabric(it.color), 0, s - 38, 22); const B = [k.box(w - 2 * t, bh - 2 * t, 10, CANE(), 0, y0 + t, 0), k.bev(w, t, 26, f, 0, h - t, 0), k.bev(w, t, 26, f, 0, y0, 0)]; B.forEach(q => { q.position.z = -d / 2 + 22; });
    for (const x of PAIR) { k.bev(t, h - 2, 28, f, x * (w - t) / 2, 0, -d / 2 + 22); k.cyl(13, 17, s - 58, f, x * (w / 2 - 30), 0, d / 2 - 32, 16); k.box(14, 20, d - 70, f, x * (w / 2 - 24), s * .4, 0); }
  }, (k, { w, h, d }, it) => { // besi hitam dengan tempat duduk papan
    const m = finish(it.color), s = h * .56, D = DARK(); k.soft(w - 20, 26, d - 50, 12, m, 0, s - 26, 15); const b = k.soft(w - 30, Math.min(170, h * .22), 20, 9, m, 0, h - Math.min(170, h * .22), 0); b.position.z = -d / 2 + 18; b.rotation.x = -.06;
    for (const x of PAIR) { const X = x * (w / 2 - 12); k.box(22, h - 40, 22, D, X, 0, -d / 2 + 34); k.box(22, s - 26, 22, D, X, 0, d / 2 - 14); k.box(22, 22, d - 50, D, X, s - 48, 10); k.box(18, 18, d - 50, D, X, s * .3, 10); } for (const z of [-d / 2 + 34, d / 2 - 14]) k.box(w - 30, 20, 20, D, 0, s - 47, z);
  }],
  dining: [, (k, { w, h, d }, it) => { // papan tebal di atas rangka besi U
    const D = DARK(), x0 = Math.min(220, w * .16), t = Math.min(50, d * .1); top(k, w, d, h, 48, finish(it.color)); for (const x of PAIR) { const X = x * (w / 2 - x0); for (const z of PAIR) k.box(t, h - 48, 28, D, X, 0, z * (d / 2 - 70)); k.box(t, 28, d - 120, D, X, 0, 0); k.box(t, 14, d - 120, D, X, h - 62, 0); } k.box(w - 2 * x0, 26, 26, D, 0, h - 88, 0); deco(k, w, d, h);
  }, (k, { w, h, d }, it) => { // kaki larik, rel bawah meja berukir
    const m = finish(it.color), ix = Math.min(75, w * .14), iz = Math.min(75, d * .14), H = h - 34; top(k, w, d, h, 24, m); k.bev(w - 40, 14, d - 40, m, 0, h - 36, 0, 4); k.bev(w - 2 * ix, Math.min(100, h * .14), d - 2 * iz, finish(it.color, .92), 0, H - Math.min(100, h * .14), 0); legs4((x, z) => { const X = x * (w / 2 - ix), Z = z * (d / 2 - iz); k.bev(76, H * .2, 76, m, X, H * .8, Z); k.lathe(TURN(H * .8, 40), m, X, 0, Z, 28); }); deco(k, w, d, h);
  }],
  coffee: [, (k, { w, h, d }, it) => { const m = finish(it.color), D = DARK(); top(k, w, d, h, 36, m); k.bev(w - 60, 22, d - 60, m, 0, h * .24, 0); legs4((x, z) => k.box(24, h - 36, 24, D, x * (w / 2 - 22), 0, z * (d / 2 - 22))); for (const z of PAIR) { k.box(w - 40, 20, 20, D, 0, h - 56, z * (d / 2 - 22)); k.box(w - 40, 18, 18, D, 0, h * .24 - 18, z * (d / 2 - 22)); } if (w > 700 && d > 400) for (const [i, c] of [[0, '#b5654a'], [1, '#e4d9c6'], [2, '#2c3b57']]) k.bev(260 - i * 15, 24, 190, paint(c, .8), w * .16, h * .24 + 22 + i * 25, 0); deco(k, w, d, h, true); },
    (k, { w, h, d }, it) => { // badan rotan dalam bingkai kayu
      const m = finish(it.color), t = 34, y0 = Math.min(70, h * .18), H = h - y0 - 30; top(k, w, d, h, 32, m); k.box(w - 60, H, d - 60, CANE(), 0, y0, 0); for (const y of [y0, h - 32 - t]) { for (const z of PAIR) k.box(w - 36, t, 24, m, 0, y, z * (d / 2 - 30)); for (const x of PAIR) k.box(24, t, d - 36, m, x * (w / 2 - 30), y, 0); } legs4((x, z) => k.bev(t, h - 30, t, m, x * (w / 2 - 33), 0, z * (d / 2 - 33))); deco(k, w, d, h, true);
    }],
  diningR: [, (k, { w, h, d }, it) => { const m = finish(it.color), r = Math.min(w, d) / 2; disc(k, r, h, m); k.cyl(r * .62, r * .62, 60, finish(it.color, .88), 0, h - 88, 0, 48); for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2, q = k.cyl(16, 28, h - 30, m, Math.sin(a) * r * .62, 0, Math.cos(a) * r * .62, 18); q.rotation.set(-Math.cos(a) * .13, 0, Math.sin(a) * .13); } if (r > 300) vase(k, 0, h, 0, 1.1); }],
  coffeeR: [, (k, { w, h, d }, it) => { const m = finish(it.color), r = Math.min(w, d) / 2, R = r - 34; disc(k, r, h, m); canes(k, R, 30, h - 60); for (const y of [0, h - 62]) k.cyl(R + 8, R + 8, 34, m, 0, y, 0, 56); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.cyl(9, 9, h - 60, m, Math.sin(a) * (R + 4), 30, Math.cos(a) * (R + 4), 10); } if (r > 300) { bowl(k, -r * .28, h, r * .1, 95); vase(k, r * .3, h, -r * .1, .75); } }],
  stool: [, (k, { w, h, d }, it) => { // kusyen dan sandaran rendah, kaki kayu
    const f = finish('oak'), r = Math.min(w, d) / 2, s = h - Math.min(190, h * .26), m = finishOf(it.color).wood ? fabric('krim') : fabric(it.color), lf = finishOf(it.color).wood ? finish(it.color) : f; k.lathe([[0, 0], [r * .82, 0], [r * .9, 18], [r * .9, 48], [r * .8, 66], [0, 72]], m, 0, s - 66, 0, 40); k.cyl(r * .72, r * .72, 16, lf, 0, s - 80, 0, 36);
    const g = new THREE.TorusGeometry(r * .82, Math.min(26, r * .14), 12, 32, Math.PI); g.rotateX(-Math.PI / 2); for (const [y, q] of [[h - 28, m], [s + 34, lf]]) { const b = k.add(y > s + 40 ? g : new THREE.TorusGeometry(r * .82, 9, 10, 32, Math.PI).rotateX(-Math.PI / 2), q, 0, y, 0); b.scale.y = y > s + 40 ? 1.05 : 1; } for (const a of [-1.25, 0, 1.25]) k.cyl(8, 8, h - s - 20, lf, Math.sin(a) * r * .82, s - 10, -Math.cos(a) * r * .82, 10);
    for (let i = 0; i < 4; i++) { const a = (i + .5) * Math.PI / 2, q = k.cyl(10, 15, s - 78, lf, Math.sin(a) * r * .68, 0, Math.cos(a) * r * .68, 14); q.rotation.set(-Math.cos(a) * .07, 0, Math.sin(a) * .07); } const t = k.add(new THREE.TorusGeometry(r * .72, 7, 8, 40), BRASS(), 0, s * .34, 0); t.rotation.x = Math.PI / 2;
  }],
  desk: [, (k, { w, h, d }, it) => { // kabinet laci di kanan, kaki kayu di kiri
    const m = finish(it.color), pw = Math.min(420, w * .32), x = w / 2 - pw / 2 - 20, H = h - 32, n = 3, y0 = Math.min(90, h * .12); top(k, w, d, h, 32, m); k.bev(pw, H - y0, d - 40, finish(it.color, .9), x, y0, -6); for (let i = 0; i < n; i++) { const fh = (H - y0) / n; k.bev(pw - 4, fh - 5, 16, m, x, y0 + fh * i + 2, d / 2 - 22); const b = k.cyl(7, 13, 22, BRASS(), 0, 0, 0, 18); b.rotation.x = Math.PI / 2; b.position.set(x, y0 + fh * (i + .5), d / 2 - 5); }
    for (const z of PAIR) { k.cyl(16, 24, y0 + 2, m, x - pw / 2 + 40, 0, z * (d / 2 - 60), 16); k.cyl(16, 24, y0 + 2, m, x + pw / 2 - 40, 0, z * (d / 2 - 60), 16); const q = k.cyl(16, 26, H + 2, m, -w / 2 + 60, 0, z * (d / 2 - 60), 16); q.rotation.z = -.05; } k.box(w - pw - 100, 60, 22, finish(it.color, .9), -pw / 2 + 10, H - 60, -d / 2 + 60); k.box(26, 60, d - 120, finish(it.color, .9), -w / 2 + 62, H - 60, 0);
    if (w < 1000 || d < 450) return; const zb = -d / 2, X = -pw * .4; k.soft(330, 14, 230, 5, METAL(), X, h, zb + 330); const l = k.soft(330, 215, 9, 4, METAL(), X, h, 0), g = k.box(312, 192, 1, paint('#1f2a3a', .2, .2), X, h, 0); for (const [q, o] of [[l, 0], [g, 6]]) { q.rotation.x = -.25; q.position.set(X, h + 118 - o * .25, zb + 190 + o); } k.box(280, 1, 100, DARK(), X, h + 14, zb + 300);
    vase(k, w / 2 - 110, h, zb + 130, .8); k.bev(200, 28, 150, paint('#b5654a', .8), x - 20, h, 20); k.bev(180, 24, 140, paint('#e4d9c6', .8), x - 16, h + 28, 24);
  }],
  office: [, (k, { w, h, d }, it) => { // sandaran tinggi berjalur, lengan berkusyen
    const m = finishOf(it.color).wood ? finish(it.color) : paint(finishOf(it.color).hex, .42), s = h * .42, r = Math.min(w, d) / 2 - 30, bh = h - s - 90; k.soft(w - 110, 110, d - 90, 46, m, 0, s - 10, 25); for (let i = 0; i < 4; i++) k.lean(w - 130 - i * 8, bh * .27, 95, 44, m, 0, s + 85 + i * bh * .243, -d / 2 + 34 - i * 10, .1); const p = k.soft(w - 160, h - s - 110, 30, 12, DARK(), 0, s + 90, -d / 2 + 22); p.rotation.x = -.09; k.box(90, 120, 30, METAL(), 0, s + 10, -d / 2 + 60); k.box(70, 20, 150, DARK(), 0, s - 28, -d / 2 + 130);
    k.cyl(26, 26, s - 90, METAL(), 0, 70, 0); for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4 + .3, q = k.bev(r, 30, 46, METAL(), Math.cos(a) * r / 2, 54, Math.sin(a) * r / 2); q.rotation.y = -a; k.ball(28, DARK(), Math.cos(a) * r, 28, Math.sin(a) * r); } for (const x of PAIR) { k.soft(66, 50, 290, 22, m, x * (w / 2 - 33), s + 180, 0); k.bev(20, 200, 44, METAL(), x * (w / 2 - 33), s - 5, 0); k.box(90, 16, 44, METAL(), x * (w / 2 - 70), s - 10, 0); }
  }],
  plant: [, (k, { w, h, d }, it) => { // palma: pelepah melengkung keluar dari pangkal
    const r = Math.min(w, d) / 2, ph = Math.min(360, h * .24), pr = Math.min(r * .6, ph * .62), A = h - ph, L = [], N = 13; pot(k, pr, ph, it); seed = 8;
    for (let i = 0; i < N; i++) {
      const a = i * 2.4, t = i / (N - 1), H = A * (.98 - t * .5), R = r * (.5 + .36 * t), x0 = Math.sin(a) * pr * .25, z0 = Math.cos(a) * pr * .25, P = u => [x0 + Math.sin(a) * R * u ** 1.9, ph - 30 + (H + 30) * (1 - (1 - u) ** 1.7) - H * .22 * u ** 4, z0 + Math.cos(a) * R * u ** 1.9], C = new THREE.CatmullRomCurve3([0, .2, .4, .6, .8, 1].map(u => new THREE.Vector3(...P(u)))); k.add(new THREE.TubeGeometry(C, 14, Math.min(6, r * .03), 5), paint('#7f8f4a', .7), 0, 0, 0);
      const M = 15; for (let j = 0; j < M; j++) { const u = .34 + .66 * j / (M - 1), l = Math.min(r * .62, A * .24) * (.55 + .45 * Math.sin(Math.PI * Math.min(1, (u - .2) / .85))), c = ['#4a7a3f', '#5d8f4b', '#73a35a'][rand() * 3 | 0]; for (const s of PAIR) L.push([P(u), [1.05 - .3 * u + rand() * .15, a + s * (1.05 - .55 * u), 0], [l * .3, l], c]); }
    } leaves(k, L, r, h * .995);
  }, (k, { w, h, d }, it) => { // pokok bulat: batang tunggal, atau semak rendah apabila h kecil
    const r = Math.min(w, d) / 2, ph = Math.min(300, h * .22), R = Math.min(r * .97, (h - ph) * .5), cy = h - R, pr = Math.min(r * .8, Math.max(ph * .7, R * .62)), L = []; pot(k, pr, ph, it); seed = 5; if (cy - R > ph - 20) { const q = k.cyl(11, 17, cy - ph + 40, paint('#6b5a3c', .9), 0, ph - 34, 0, 12); q.rotation.z = .01; } k.ball(R * .74, paint('#35572f', .9), 0, cy, 0);
    const N = 230; for (let i = 0; i < N; i++) { const v = 1 - 2 * (i + .5) / N, a = i * 2.39996, q = Math.sqrt(1 - v * v), l = R * .3; L.push([[Math.sin(a) * q * R * .72, cy + v * R * .72, Math.cos(a) * q * R * .72], [Math.acos(v) * .92 + .1, a + (rand() - .5) * .5, 0], [l * 1.15, l], ['#4c7a42', '#5b8c4b', '#79a35c', '#41693b'][rand() * 4 | 0]]); } leaves(k, L, r, h);
  }],
  pendant: [, (k, { w, h, d }) => { const r = Math.min(w, d) / 2, sh = Math.min(330, h * .5, r * 1.5); cord(k, h, sh); const P = Array.from({ length: 15 }, (_, i) => { const a = i / 14; return [r * (.99 - .84 * a ** 2.2), sh * a]; }); uvBy(k.lathe(P, CANE(), 0, 0, 0, 56), 2 * Math.PI * r, sh * 1.4).castShadow = false; for (const [q, y] of [[P[0][0], 5], [P[14][0], sh - 4]]) { const t = k.add(new THREE.TorusGeometry(q - 5, 7, 8, 48), finish('oak'), 0, y, 0); t.rotation.x = Math.PI / 2; } k.ball(Math.min(65, r * .3), null, 0, sh * .45, 0).name = 'mentol'; k.cyl(20, 14, sh * .3, DARK(), 0, sh * .66, 0, 16); },
    (k, { w, h, d }) => { const r = Math.min(w / 2, d / 2, h * .32); cord(k, h, 2 * r); k.add(new THREE.SphereGeometry(r, 40, 28), null, 0, r, 0).name = 'mentol'; k.cyl(r * .34, r * .24, 40, BRASS(), 0, 2 * r - 14, 0, 28); }],
  floorlamp: [, (k, { w, h, d }) => { const r = Math.min(w, d) / 2, sh = Math.min(300, h * .24), f = finish('oak'), H = h - sh * .75; for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + .5, x = Math.sin(a) * (r - 14), z = Math.cos(a) * (r - 14), c = new THREE.LineCurve3(new THREE.Vector3(x, 0, z), new THREE.Vector3(x * .08, H, z * .08)); k.add(new THREE.TubeGeometry(c, 1, 12, 12), f, 0, 0, 0); } k.cyl(34, 34, 44, BRASS(), 0, H - 34, 0, 24); k.lathe([[r * .94, 0], [r * .94, sh]], null, 0, h - sh, 0, 48).name = 'mentol'; for (const y of [h - sh, h - 6]) { const t = k.add(new THREE.TorusGeometry(r * .94, 4, 6, 48), DARK(), 0, y + 3, 0); t.rotation.x = Math.PI / 2; } },
    (k, { w, h, d }) => { // tiub bercahaya dalam rangka rotan
      const r = Math.min(w, d) / 2 - 8, y0 = h * .16, H = h - y0, f = memo('rotanrata', () => new THREE.MeshStandardMaterial({ color: '#b98a52', roughness: .7 })); k.lathe([[r * .72, 0], [r * .72, H - 40]], null, 0, y0 + 20, 0, 40).name = 'mentol'; const R = v => r * (.8 + .2 * Math.sin(v * Math.PI)), n = Math.max(4, Math.round(H / 110)); for (let i = 0; i <= n; i++) { const t = k.add(new THREE.TorusGeometry(R(i / n), i % n ? 4 : 8, 6, 40), f, 0, y0 + 8 + (H - 16) * i / n, 0); t.rotation.x = Math.PI / 2; }
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .25, .5, .75, 1].map(v => new THREE.Vector3(Math.sin(a) * R(v), y0 + 8 + (H - 16) * v, Math.cos(a) * R(v)))), 10, 4, 5), f, 0, 0, 0); } for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; k.cyl(11, 13, y0 + 8, DARK(), Math.sin(a) * r * .75, 0, Math.cos(a) * r * .75, 12); }
    }],
  rug: [, (k, { w, h, d }, it) => { const n = Math.max(3, Math.min(25, 2 * Math.round(w / 340) + 1)), t = w / n; for (let i = 0; i < n; i++) k.box(t, h, d, i % 2 ? fabric(it.color === 'krim' || it.color === 'putih' ? 'kelabu' : 'krim', .95) : fabric(it.color), -w / 2 + t * (i + .5), 0, 0).castShadow = false; }],
  rugR: [, (k, { w, h, d }, it) => { const r = Math.min(w, d) / 2, n = Math.max(3, Math.min(30, Math.round(r / 42))), t = r / n; k.cyl(r - 2, r - 2, h - 4, fabric(it.color, .7), 0, 0, 0, 64).castShadow = false; for (let i = 0; i < n; i++) { const q = k.add(new THREE.TorusGeometry(t * (i + .5), t / 2, 6, 64), fabric(it.color, i % 4 === 3 ? .6 : 1), 0, h - 5, 0); q.rotation.x = Math.PI / 2; q.scale.z = 10 / t; q.castShadow = false; } }],
  curtain: [, (k, s, it, def) => { const { w, h, d } = s; BUILD.curtain(k, s, it, def); const m = memo('nipis', () => new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 1, transparent: true, opacity: .64, side: THREE.DoubleSide, depthWrite: false })), n = Math.max(6, Math.round(w / 95)), g = new THREE.PlaneGeometry(w - 20, h - 60, n * 6, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(g.attributes.uv.getX(i) * Math.PI * 2 * n) * d * .07); g.computeVertexNormals(); const q = k.add(g, m, 0, (h - 60) / 2 + 15, -d * .4); q.castShadow = q.receiveShadow = false; }],
  mirror: [, (k, { w, h, d }) => { const S = i => { const a = w / 2 - i, s = new THREE.Shape(), y = Math.max(i, h - w / 2); s.moveTo(-a, i); s.lineTo(a, i); s.lineTo(a, y); s.absellipse(0, y, a, h - i - y, 0, Math.PI, false); s.lineTo(-a, i); return s; }, ex = (i, t, m, z) => k.add(new THREE.ExtrudeGeometry(S(i), { depth: t, bevelEnabled: false, curveSegments: 40 }), m, 0, 0, z); ex(0, d - 2, BRASS(), -d / 2); ex(Math.min(16, w * .06), 2, MIRROR(), d / 2 - 2); }],
  art: [, (k, { w, h, d }, it) => { const n = 3, side = w >= h * .6, L = side ? w : h, g = Math.min(50, L * .04), s = (L - 2 * g) / n, f = finishOf(it.color).hex; for (let i = 0; i < n; i++) { const o = (i - 1) * (s + g), [a, b, x, y] = side ? [s, h, o, 0] : [w, s, 0, (h - s) / 2 + o]; k.bev(a, b, d, DARK(), x, y, 0); const p = k.add(new THREE.PlaneGeometry(a - 24, b - 24), botani(f, i), x, y + b / 2, d / 2 + 1), q = p.geometry.attributes.uv, r = (a - 24) / (b - 24), U = Math.max(.5, r); for (let j = 0; j < q.count; j++) q.setXY(j, .5 + (q.getX(j) - .5) * U, .5 + (q.getY(j) - .5) * U / r); } }],
};
const cord = (k, h, y) => { k.cyl(4, 4, h - y, DARK(), 0, y - 2, 0, 8); k.cyl(55, 52, 22, DARK(), 0, h - 22, 0); };
function disc(k, r, h, m) { k.lathe([[0, 0], [r - 16, 0], [r - 3, 12], [r, 22], [r - 4, 30], [r - 5, 30]], m, 0, h - 30, 0, 72); const t = k.add(new THREE.CircleGeometry(r - 5, 72), m, 0, h, 0), u = t.geometry.attributes.uv; t.rotation.x = -Math.PI / 2; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * r / 500, u.getX(i) * r / 500); }
const botani = (hex, i) => memo('b' + hex + i, () => { const m = new THREE.MeshStandardMaterial({ roughness: .8, map: canvas(512, (g, n) => { // cetakan dahan, satu corak bagi setiap bingkai
  g.fillStyle = '#f4efe5'; g.fillRect(0, 0, n, n); g.translate(n / 2, n * .9); g.strokeStyle = g.fillStyle = [shade(hex, .8), '#5f7560', shade(hex, .5)][i]; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(i * 24 - 24, -n * .4, 0, -n * .76); g.stroke();
  for (let j = 0; j < 7; j++) for (const s of PAIR) { g.save(); g.translate((i * 24 - 24) * .5 * Math.sin(j / 7 * Math.PI), -n * (.14 + j * .092)); g.rotate(s * (i === 1 ? .7 : 1.05)); g.beginPath(); g.ellipse(0, -n * .085, n * [.032, .02, .045][i], n * (.095 - j * .006), 0, 0, 7); g.fill(); g.restore(); } }) }); m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping; return m; }); // motif tidak diregang
function books(k, f, x, it, d) { // hiasan kecil dalam rak terbuka
  const n = it.bays[f.bay].n, C = ['#b5654a', '#93a08a', '#2c3b57', '#d8cbb6', '#7c6a58', '#c9a35a']; seed = 21 + f.bay * 7 + Math.round(f.w);
  for (let i = 0; i <= n; i++) {
    const y = f.y + f.h * i / (n + 1) + 9 + (i ? 0 : 10), room = f.h / (n + 1) - 50, z = -10; if (room < 90) continue; let at = x - f.w / 2 + 50; const end = x + f.w / 2 - 60;
    if ((i + f.bay) % 3 === 2) { if (f.w > 220) { vase(k, x + f.w * .18, y, z, Math.min(1, room / 185), room > 420); if (f.w > 420) { k.bev(190, 26, 140, paint(C[i % 6], .8), x - f.w * .2, y, z); k.bev(165, 22, 125, paint(C[(i + 2) % 6], .8), x - f.w * .2 + 5, y + 26, z); } } continue; }
    for (let j = 0, m = 4 + rand() * 6; j < m && at < end - 40; j++) { const b = 22 + rand() * 26, h = Math.min(room, 170 + rand() * 90); k.box(b, h, Math.min(170, d * .55), paint(C[rand() * C.length | 0], .8), at + b / 2, y, z); at += b + 1; }
  }
}
export function buildItem(it, bulb) {
  const g = new THREE.Group(), k = kit(g), def = defOf(it.type); ((ALT[it.type] || ALT[def.b])?.[styleOf(it)] || BUILD[def.b])(k, it, it, def);
  g.traverse(o => { if (o.name === 'mentol') { o.material = bulb; o.castShadow = false; o.userData.bulb = true; } }); return g;
}
