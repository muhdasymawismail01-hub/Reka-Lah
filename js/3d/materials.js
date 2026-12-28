// Bahan dan tekstur prosedur. Semuanya dikongsi melalui memo(), jadi bilangan bahan kekal terhad.
import * as THREE from 'three';
import { finishOf } from '../catalog.js';
import { GROUT } from '../surfaces.js';
import { matOf, picOf } from '../mats.js';

/* ---------- asas ---------- */
let seed = 1;
export const reseed = n => { seed = n; }; // corak rawak yang sama setiap kali
export const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const pick = list => list[rand() * list.length | 0];

const cache = new Map();
export function memo(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
export function shade(hex, k) { // k < 1 lebih gelap, k > 1 lebih cerah
  const c = new THREE.Color(hex), hsl = c.getHSL({});
  return '#' + c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l * k))).getHexString();
}
export function canvas(n, draw, height = n) {
  const c = document.createElement('canvas');
  c.width = n; c.height = height; draw(c.getContext('2d'), n);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const standard = o => new THREE.MeshStandardMaterial(o);
const fill = (g, n, color) => { g.fillStyle = color; g.fillRect(0, 0, n, n); };

/* ---------- gambar bahan pengguna ---------- */
const photos = new Map(); // id → gambar yang sudah siap, atau janji
let repaint = () => {};
export const onPhoto = f => { repaint = f; };
// Lukis tekstur dengan gambar id sebaik sahaja gambar siap; sebelum itu warna puratanya kelihatan.
function withPhoto(id, texture, draw) {
  const paintIt = img => { draw(texture.image.getContext('2d'), img); texture.needsUpdate = true; };
  const now = photos.get(id);
  if (now instanceof Image) return paintIt(now);
  if (!now) {
    const url = picOf(id); if (!url) return;
    const img = new Image();
    img.src = url;
    photos.set(id, img.decode().then(() => { photos.set(id, img); return img; }));
  }
  photos.get(id).then(img => { paintIt(img); repaint(); }).catch(() => {}); // gambar rosak: warna purata kekal
}
// Bahan rata yang berulang mengikut saiz sebenar. k < 1 lebih gelap.
function photoMaterial(id, roughness, k = 1) {
  const { hex, w, t } = matOf(id);
  return memo(['b', id, w, t, roughness, k].join(), () => {
    const map = canvas(1024, (g, n) => fill(g, n, hex));
    map.repeat.set(1000 / w, 1000 / t);
    withPhoto(id, map, (g, img) => g.drawImage(img, 0, 0, 1024, 1024));
    return standard({ map, roughness, color: new THREE.Color(k, k, k), envMapIntensity: .8 });
  });
}

/* ---------- warna rata, kayu, kain, rotan ---------- */
export const paint = (hex, roughness = .55, metalness = 0, more = {}) =>
  memo('p' + hex + roughness + metalness + JSON.stringify(more), () => standard({ color: hex, roughness, metalness, ...more }));
export const wallPaint = (hex, r = .92) => memo('d' + hex + r, () =>
  standard({ color: hex, roughness: r, envMapIntensity: .55, shadowSide: THREE.DoubleSide }));
export const bothSides = m => memo('2' + m.uuid, () => { const q = m.clone(); q.side = THREE.DoubleSide; return q; });

function grain(g, x, y, w, h, base, vertical) { // sekeping papan dengan urat kayu
  const [L, S] = vertical ? [h, w] : [w, h];
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = shade(base, .92 + rand() * .16); g.fillRect(x, y, w, h);
  for (let i = 0; i < S / 2.2; i++) {
    g.strokeStyle = shade(base, .7 + rand() * .35); g.globalAlpha = .1 + rand() * .22; g.lineWidth = .5 + rand() * 1.8;
    const p = rand() * S, a = rand() * 5, f = 1 + rand() * 2;
    g.beginPath();
    for (let t = 0; t <= L; t += L / 24) {
      const q = p + Math.sin(t / L * Math.PI * f) * a;
      vertical ? g.lineTo(x + q, y + t) : g.lineTo(x + t, y + q);
    }
    g.stroke();
  }
  g.restore();
}
const TONE = { oak: '#be9d75', jati: '#8f6644' }; // rona 3D yang lebih lembut daripada warna katalog
export const isWood = id => !!finishOf(id).wood;
export function finish(id, k = 1) { // kemasan: cat rata atau kayu
  if (matOf(id)) return photoMaterial(id, .5, k);
  const { hex, wood } = finishOf(id);
  if (!wood) return paint(k === 1 ? hex : shade(hex, k), .5);
  return memo('w' + id + k, () => {
    reseed(11);
    const base = shade(TONE[id] || hex, k);
    const map = canvas(1024, (g, n) => { for (let i = 0; i < 4; i++) grain(g, i * n / 4, 0, n / 4 + 1, n, base, true); });
    return standard({ map, roughness: .5 });
  });
}
const weave = () => memo('weave', () => {
  reseed(5);
  const t = canvas(256, (g, n) => {
    fill(g, n, '#808080');
    for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 4) {
      const v = 90 + rand() * 90 | 0;
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + (y / 4 % 2) * 2, y, 3, 3);
    }
  });
  t.colorSpace = THREE.NoColorSpace; t.repeat.set(4, 4);
  return t;
});
export function fabric(id, k = 1) {
  if (matOf(id)) return photoMaterial(id, .95, k);
  const color = shade(finishOf(id).hex, k);
  return memo('t' + color, () => standard({ color, roughness: .95, bumpMap: weave(), bumpScale: .9, envMapIntensity: .7 }));
}
function drawCane(g, n) { // anyaman rotan selang-seli
  const c = n / 8;
  fill(g, n, '#7d5a33');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const up = (x + y) % 2, b = 1 - rand() * .14, X = x * c, Y = y * c;
    const q = up ? g.createLinearGradient(X, 0, X + c, 0) : g.createLinearGradient(0, Y, 0, Y + c);
    [['#a67c4a', 0], ['#dcb983', .5], ['#a67c4a', 1]].forEach(([hex, at]) => q.addColorStop(at, shade(hex, b)));
    g.fillStyle = q;
    up ? g.fillRect(X + 3, Y - 2, c - 6, c + 4) : g.fillRect(X - 2, Y + 3, c + 4, c - 6);
  }
}
export const CANE = () => memo('rotan', () => {
  reseed(9);
  const map = canvas(256, drawCane);
  map.repeat.set(8, 8);
  return standard({ map, bumpMap: map, bumpScale: 1, roughness: .75, side: THREE.DoubleSide });
});

/* ---------- bahan biasa ---------- */
export const METAL = () => paint('#d3d5d8', .3, .85, { envMapIntensity: 1.7 });
export const DARK = () => paint('#1d1d20', .4, .4);
export const WHITE = () => paint('#f7f6f3', .25);
export const BRASS = () => paint('#b89b6a', .35, .7);
export const MIRROR = () => paint('#eef3f4', .04, 1, { envMapIntensity: 2 });
export const STONE = () => paint('#e6e3dd', .22);
export const GLASS = () => paint('#cfe3e8', .05, 0, { transparent: true, opacity: .16, depthWrite: false });
export const SCREEN = () => paint('#1f2a3a', .2, .2);
export const CLAY = hex => paint(hex, .75, 0, { side: THREE.DoubleSide });
export const bulbMaterial = glow =>
  standard({ color: '#fff6e6', emissive: '#ffd49a', emissiveIntensity: glow, side: THREE.DoubleSide });

/* ---------- lantai ---------- */
function drawPlanks(g, n, base) {
  const rows = 12, h = n / rows, w = n * .5;
  for (let r = 0; r < rows; r++) for (let x = -(r * 5 % 7) / 7 * n; x < n; x += w) {
    grain(g, x, r * h, w, h, base);
    if (x + w > n) grain(g, x - n, r * h, w, h, base);
    g.fillStyle = shade(base, .5); g.globalAlpha = .55; g.fillRect(x, r * h, 2, h); g.fillRect(0, r * h, n, 2); g.globalAlpha = 1;
  }
}
function drawCarpet(g, n) {
  fill(g, n, '#b9b2a8');
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = rand() > .5 ? '#cbc5bb' : '#a29b91'; g.globalAlpha = .5; g.fillRect(rand() * n, rand() * n, 2, 2);
  }
}
function drawClouds(g, w, h = w) { // tompok lembut yang bersambung di tepi tekstur
  for (let i = 0; i < 260; i++) {
    const x = rand() * w, y = rand() * h, r = 30 + rand() * 120;
    for (const cx of [x - w, x, x + w]) for (const cy of [y - h, y, y + h]) {
      if (cx + r < 0 || cx - r > w || cy + r < 0 || cy - r > h) continue;
      const q = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      q.addColorStop(0, i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(60,60,70,.045)'); q.addColorStop(1, 'rgba(120,120,120,0)');
      g.fillStyle = q; g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    }
  }
}
const FLOOR = { // size = lebar satu ulangan tekstur (meter)
  oak: { size: 2.4, rough: .5, px: 2048, draw: (g, n) => drawPlanks(g, n, '#bfa684') },
  walnut: { size: 2.4, rough: .5, px: 2048, draw: (g, n) => drawPlanks(g, n, '#7a5439') },
  karpet: { size: 1, rough: 1, px: 512, bump: 2, draw: drawCarpet },
  simen: { rough: .8, draw: (g, n) => { fill(g, n, '#aba9a5'); drawClouds(g, n); } },
};
export const floorMaterial = id => matOf(id) ? photoMaterial(id, .55) : memo('f' + id, () => {
  const { size = 1.2, rough = .22, px = 1024, bump = .6, draw } = FLOOR[id];
  reseed(7);
  const map = canvas(px, draw);
  map.repeat.set(1 / size, 1 / size);
  return standard({ map, bumpMap: map, bumpScale: bump, roughness: rough, metalness: 0, envMapIntensity: .8 });
});

/* ---------- jubin lantai dan dinding ---------- */
export const TILE_FLOOR = { jubinputih: { base: '#eceae5' }, jubinkelabu: { base: '#a9aaaa' }, marmar: { base: '#efedea', veins: true } };
// Mula grid jubin: hujung kanan jubin pertama tidak pernah dipotong, melainkan jubin itu satu-satunya.
export const gridStart = (spans, size) => spans[0][1] - size;
const luma = hex => { const c = new THREE.Color(hex).convertLinearToSRGB(); return .3 * c.r + .59 * c.g + .11 * c.b; };
function drawVeins(g, w, h, base) { // urat marmar satu jubin: garis condong yang lebar dan kabur, dengan teras halus
  const ink = luma(base) > .4 ? '#6f6a66' : '#e8e2d8', way = .5 + rand() * .6;
  for (let i = 0, n = 3 + w * h / 160000; i < n; i++) {
    const path = new Path2D(), wide = i % 3 ? 3 + rand() * 4 : 16 + rand() * 26;
    let x = (rand() * 1.8 - .8) * w, y = rand() * h * .6 - 60, a = way;
    path.moveTo(x, y);
    while (x < w && y < h) { a += (rand() - .5) * .9 - (a - way) * .3; x += Math.cos(a) * 22; y += Math.sin(a) * 22; path.lineTo(x, y); }
    g.strokeStyle = ink; g.lineJoin = 'round';
    for (const [k, alpha] of [[1, .05], [.6, .05], [.3, .07], [.07, .3]]) { g.lineWidth = Math.max(.8, wide * k); g.globalAlpha = alpha; g.stroke(path); }
  }
  g.globalAlpha = 1;
}
// Satu tekstur meliputi beberapa jubin yang sedikit berbeza. Paksi lukisan dalam mm, y ke atas, grout di kanan dan atas setiap jubin.
const covers = step => step * Math.max(step > 1500 ? 1 : 2, Math.min(24, Math.ceil(1000 / step)));
function drawTiles(g, { base, veins, w, t }, W, H, img) {
  g.fillStyle = shade(base, luma(base) > .4 ? .7 : 2); g.fillRect(0, 0, W, H);
  for (let x = 0; x < W - 1; x += w + GROUT) for (let y = 0; y < H - 1; y += t + GROUT) {
    g.save(); g.beginPath(); g.rect(x, y, w, t); g.clip();
    g.fillStyle = shade(base, .975 + rand() * .04); g.fillRect(x, y, w, t); g.translate(x, y);
    if (veins) drawVeins(g, w, t, base);
    if (img) { g.translate(0, t); g.scale(1, -1); g.drawImage(img, 0, 0, w, t); } // paksi lukisan menghala ke atas
    g.restore();
  }
  if (img) return;
  g.globalAlpha = .3; drawClouds(g, W, H);
}
const tiles = new Map(), wanted = new Set();
export function tileMaterial(o) { // { material, size: [lebar, tinggi] satu ulangan dalam mm }
  const key = JSON.stringify(o), size = [covers(o.w + GROUT), covers(o.t + GROUT)], [px, py] = size.map(v => v > 1400 ? 2048 : 1024);
  wanted.add(key);
  if (!tiles.has(key)) {
    const draw = (g, img) => { reseed(7); g.setTransform(px / size[0], 0, 0, -py / size[1], 0, py); g.globalAlpha = 1; drawTiles(g, o, ...size, img); };
    const map = canvas(px, g => draw(g), py);
    if (o.photo) withPhoto(o.photo, map, draw);
    tiles.set(key, standard({ map, roughness: .2, envMapIntensity: .8 }));
  }
  return { material: tiles.get(key), size };
}
// Rupa satu jubin bagi id kemasan atau lantai.
export const tileLook = (id, veins) => matOf(id) ? { base: matOf(id).hex, photo: id } : TILE_FLOOR[id] || { base: finishOf(id).hex, veins };
export function dropTiles() { // buang jubin yang tidak diminta sejak panggilan lepas; saiz dan warna boleh ditaip bebas
  for (const [key, m] of tiles) if (!wanted.has(key)) { m.map.dispose(); m.dispose(); tiles.delete(key); }
  wanted.clear();
}
