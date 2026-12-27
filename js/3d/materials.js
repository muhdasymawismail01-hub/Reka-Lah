// Bahan dan tekstur prosedur. Semuanya dikongsi melalui memo(), jadi bilangan bahan kekal terhad.
import * as THREE from 'three';
import { finishOf } from '../catalog.js';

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
export function canvas(n, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = n; draw(c.getContext('2d'), n);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const standard = o => new THREE.MeshStandardMaterial(o);
const fill = (g, n, color) => { g.fillStyle = color; g.fillRect(0, 0, n, n); };

/* ---------- warna rata, kayu, kain, rotan ---------- */
export const paint = (hex, roughness = .55, metalness = 0, more = {}) =>
  memo('p' + hex + roughness + metalness + JSON.stringify(more), () => standard({ color: hex, roughness, metalness, ...more }));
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
function drawClouds(g, n) { // tompok lembut yang bersambung di tepi jubin
  for (let i = 0; i < 260; i++) {
    const x = rand() * n, y = rand() * n, r = 30 + rand() * 120;
    for (const cx of [x - n, x, x + n]) for (const cy of [y - n, y, y + n]) {
      if (cx + r < 0 || cx - r > n || cy + r < 0 || cy - r > n) continue;
      const q = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      q.addColorStop(0, i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(60,60,70,.045)'); q.addColorStop(1, 'rgba(120,120,120,0)');
      fill(g, n, q);
    }
  }
}
function drawVeins(g, n) {
  for (let i = 0; i < 16; i++) {
    g.strokeStyle = i % 3 ? '#b9b6b2' : '#8f8c8a'; g.globalAlpha = .4; g.lineWidth = .6 + rand() * 2.2;
    let x = rand() * n, y = rand() * n, a = .7 + rand() * .5;
    g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 26; j++) { a += (rand() - .5) * .6; x += Math.cos(a) * 22; y += Math.sin(a) * 22; g.lineTo(x, y); }
    g.stroke();
  }
}
function drawGrout(g, n, color, tiles) {
  g.globalAlpha = 1; g.fillStyle = color;
  for (let i = 0; i < tiles; i++) { g.fillRect(0, i * n / tiles, n, 4); g.fillRect(i * n / tiles, 0, 4, n); }
}
const tiled = (base, grout, veins) => (g, n) => {
  fill(g, n, base); drawClouds(g, n);
  if (veins) drawVeins(g, n);
  if (grout) drawGrout(g, n, grout, 2);
};
const FLOOR = { // size = lebar satu ulangan tekstur (meter)
  oak: { size: 2.4, rough: .5, px: 2048, draw: (g, n) => drawPlanks(g, n, '#bfa684') },
  walnut: { size: 2.4, rough: .5, px: 2048, draw: (g, n) => drawPlanks(g, n, '#7a5439') },
  karpet: { size: 1, rough: 1, px: 512, bump: 2, draw: drawCarpet },
  jubinputih: { draw: tiled('#eceae5', '#cfccc5') },
  jubinkelabu: { draw: tiled('#a9aaaa', '#8b8c8c') },
  marmar: { draw: tiled('#efedea', '#dcd9d4', true) },
  simen: { rough: .8, draw: tiled('#aba9a5') },
};
export const floorMaterial = id => memo('f' + id, () => {
  const { size = 1.2, rough = .22, px = 1024, bump = .6, draw } = FLOOR[id] || { draw: tiled('#dddddd', '#bbbbbb') };
  reseed(7);
  const map = canvas(px, draw);
  map.repeat.set(1 / size, 1 / size);
  return standard({ map, bumpMap: map, bumpScale: bump, roughness: rough, metalness: 0, envMapIntensity: .8 });
});
