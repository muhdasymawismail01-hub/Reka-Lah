// Lampu, karpet, langsir, cermin dan gambar dinding. Setiap senarai: gaya 0, 1, 2 (rujuk styles.js).
import * as THREE from 'three';
import { finishOf } from '../catalog.js';
import {
  bothSides, BRASS, CANE, canvas, DARK, fabric, finish, memo, MIRROR, paint, shade,
} from './materials.js';
import { bulb, mapUV, PAIR, scaleUV, V3 } from './shapes.js';

const radius = ({ w, d }) => Math.min(w, d) / 2;
const curve = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const noShadow = m => { m.castShadow = false; return m; };

/* ---------- lampu ---------- */
const cord = (k, h, y) => { k.cyl(4, 4, h - y, DARK(), 0, y - 2, 0, 8); k.cyl(55, 52, 22, DARK(), 0, h - 22, 0); };
function pendantDome(k, it) {
  const { h, color } = it, r = radius(it), sh = Math.min(260, h * .5, r * 1.2);
  const dome = curve(15, t => { const a = t * Math.PI / 2; return [r * (.1 + .9 * Math.cos(a)), sh * Math.sin(a) ** 1.15]; });
  cord(k, h, sh); k.cyl(r * .16, r * .1, 34, DARK(), 0, sh - 6, 0, 24);
  noShadow(k.lathe(dome, bothSides(finish(color)), 0, 0, 0, 56)); bulb(k.cyl(r * .86, r * .84, 8, null, 0, sh * .18, 0, 40));
}
function pendantCane(k, it) {
  const { h } = it, r = radius(it), sh = Math.min(330, h * .5, r * 1.5), P = curve(15, t => [r * (.99 - .84 * t ** 2.2), sh * t]);
  cord(k, h, sh); noShadow(scaleUV(k.lathe(P, CANE(), 0, 0, 0, 56), 2 * Math.PI * r, sh * 1.4));
  k.hoop(P[0][0] - 5, 7, finish('oak'), 0, 5, 0); k.hoop(P[14][0] - 5, 7, finish('oak'), 0, sh - 4, 0);
  bulb(k.ball(Math.min(65, r * .3), null, 0, sh * .45, 0)); k.cyl(20, 14, sh * .3, DARK(), 0, sh * .66, 0, 16);
}
function pendantGlobe(k, it) {
  const { h } = it, r = Math.min(radius(it), h * .32);
  cord(k, h, 2 * r); bulb(k.add(new THREE.SphereGeometry(r, 40, 28), null, 0, r, 0));
  k.cyl(r * .34, r * .24, 40, BRASS(), 0, 2 * r - 14, 0, 28);
}
function lampModern(k, it) {
  const { h } = it, r = radius(it), sh = Math.min(290, h * .3);
  k.cyl(r * .72, r * .7, 20, DARK()); k.cyl(9, 9, h - sh * .6, DARK(), 0, 18, 0, 12);
  bulb(k.lathe([[r, 0], [r * .74, sh]], null, 0, h - sh, 0, 48));
}
function lampTripod(k, it) {
  const { h } = it, r = radius(it), sh = Math.min(300, h * .24), H = h - sh * .75;
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + .5, x = Math.sin(a) * (r - 14), z = Math.cos(a) * (r - 14);
    k.add(new THREE.TubeGeometry(new THREE.LineCurve3(V3(x, 0, z), V3(x * .08, H, z * .08)), 1, 12, 12), finish('oak'));
  }
  k.cyl(34, 34, 44, BRASS(), 0, H - 34, 0, 24); bulb(k.lathe([[r * .94, 0], [r * .94, sh]], null, 0, h - sh, 0, 48));
  for (const y of [h - sh + 3, h - 3]) k.hoop(r * .94, 4, DARK(), 0, y, 0, 6);
}
function lampLantern(k, it) { // tiub bercahaya dalam rangka rotan
  const { h } = it, r = radius(it) - 8, y0 = h * .16, H = h - y0, m = paint('#b98a52', .7), rings = Math.max(4, Math.round(H / 110));
  const R = v => r * (.8 + .2 * Math.sin(v * Math.PI)), Y = v => y0 + 8 + (H - 16) * v;
  bulb(k.lathe([[r * .72, 0], [r * .72, H - 40]], null, 0, y0 + 20, 0));
  for (let i = 0; i <= rings; i++) k.hoop(R(i / rings), i % rings ? 4 : 8, m, 0, Y(i / rings), 0, 6, 40);
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    k.tube(curve(5, v => V3(Math.sin(a) * R(v), Y(v), Math.cos(a) * R(v))), 4, m, 10, 5);
  }
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    k.cyl(11, 13, y0 + 8, DARK(), Math.sin(a) * r * .75, 0, Math.cos(a) * r * .75, 12);
  }
}
export function downlight(k, it) {
  const r = radius(it);
  k.cyl(r, r, it.h - 6, finish(it.color), 0, 6, 0); bulb(k.cyl(r * .85, r * .85, 6, null));
}

/* ---------- karpet ---------- */
function rugBordered(k, { w, h, d, color }) { // jalur tepi ditenun, bukan permukaan bertindih
  const edge = fabric(color, .62), i = Math.min(110, w * .08, d * .08), t = 14, n = Math.min(160, Math.round(d / 22));
  const put = (...a) => noShadow(k.box(...a));
  put(w - 46, h, d, fabric(color));
  for (const s of PAIR) {
    put(w - 2 * i, 3, t, edge, 0, h - 1, s * (d / 2 - i)); put(t, 3, d - 2 * i, edge, s * (w / 2 - i - 7), h - 1, 0);
    for (let j = 0; j < n; j++) put(30, 3, 6, fabric('krim', .92), s * (w / 2 - 15), 1, -d / 2 + d * (j + .5) / n); // rumbai
  }
}
function rugStriped(k, { w, h, d, color }) {
  const n = Math.max(3, Math.min(25, 2 * Math.round(w / 340) + 1)), t = w / n;
  const other = color === 'krim' || color === 'putih' ? 'kelabu' : 'krim';
  for (let i = 0; i < n; i++) noShadow(k.box(t, h, d, i % 2 ? fabric(other, .95) : fabric(color), -w / 2 + t * (i + .5)));
}
function rugRound(k, it) {
  const { h, color } = it, r = radius(it);
  noShadow(k.cyl(r, r, h, fabric(color), 0, 0, 0, 72));
  for (const q of [r - 60, r - 100, r * .5]) if (q > 40) {
    noShadow(k.add(new THREE.RingGeometry(q - 12, q, 72), fabric(color, .62), 0, h + 2, 0)).rotation.x = -Math.PI / 2;
  }
}
function rugBraided(k, it) {
  const { h, color } = it, r = radius(it), n = Math.max(3, Math.min(30, Math.round(r / 42))), t = r / n;
  noShadow(k.cyl(r - 2, r - 2, h - 4, fabric(color, .7), 0, 0, 0, 64));
  for (let i = 0; i < n; i++) {
    noShadow(k.hoop(t * (i + .5), t / 2, fabric(color, i % 4 === 3 ? .6 : 1), 0, h - 5, 0, 6, 64)).scale.z = 10 / t;
  }
}

/* ---------- langsir ---------- */
function pleated(w, h, sx, sy, bend) { // satah berlipat: bend(u, v) memberi [z, skala x]
  const g = new THREE.PlaneGeometry(w, h, sx, sy), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const [z, s] = bend(u.getX(i), u.getY(i)); p.setZ(i, z); p.setX(i, p.getX(i) * s); }
  g.computeVertexNormals();
  return g;
}
function curtainPanels(k, { w, h, d, color }) {
  const pw = Math.max(60, w * .2), n = Math.max(2, Math.round(pw / 72)), H = h - 45, wave = 2 * Math.PI * n;
  for (const s of PAIR) {
    const fold = (u, v) => [(Math.sin(u * wave) + .25 * Math.sin(u * 9 + s)) * d * .3 * (1 - .25 * v), 1 - .06 * v];
    const g = pleated(pw, H, n * 10, 4, fold);
    mapUV(g, (u, v) => [u * pw / 600, v * h / 1000]);
    k.add(g, bothSides(fabric(color)), s * (w - pw) / 2, H / 2 + 8, 0).receiveShadow = false;
    k.ball(20, DARK(), s * (w / 2 - 20), h - 25, 0);
  }
  const rod = k.cyl(12, 12, w, DARK(), 0, 0, 0, 12);
  rod.rotation.z = Math.PI / 2; rod.position.y = h - 25;
}
function curtainSheer(k, it) {
  const { w, h, d } = it, H = h - 60, n = Math.max(6, Math.round(w / 95));
  const sheer = paint('#fbfaf6', 1, 0, { transparent: true, opacity: .64, side: THREE.DoubleSide, depthWrite: false });
  curtainPanels(k, it);
  const m = k.add(pleated(w - 20, H, n * 6, 1, u => [Math.sin(u * 2 * Math.PI * n) * d * .07, 1]), sheer, 0, H / 2 + 15, -d * .4);
  m.castShadow = m.receiveShadow = false;
}

/* ---------- cermin dan gambar ---------- */
function mirrorSquare(k, { w, h, d }) { k.soft(w, h, d - 1, 8, DARK()); k.box(w - 30, h - 30, 2, MIRROR(), 0, 15, d / 2 - 1); }
function arch(w, h, inset, depth) {
  const a = w / 2 - inset, y = Math.max(inset, h - w / 2), s = new THREE.Shape();
  s.moveTo(-a, inset); s.lineTo(a, inset); s.lineTo(a, y); s.absellipse(0, y, a, h - inset - y, 0, Math.PI, false); s.lineTo(-a, inset);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 40 });
}
function mirrorArch(k, { w, h, d }) {
  k.add(arch(w, h, 0, d - 2), BRASS(), 0, 0, -d / 2); k.add(arch(w, h, Math.min(16, w * .06), 2), MIRROR(), 0, 0, d / 2 - 2);
}
const print = map => new THREE.MeshStandardMaterial({ map, roughness: .8 });
function sunset(hex, ratio) { // matahari dan bukit; ratio = lebar / tinggi, supaya bulatan kekal bulat
  return memo('a' + hex + ratio, () => print(canvas(512, (g, n) => {
    const sx = 1 / Math.max(ratio, 1), sy = Math.min(ratio, 1);
    const oval = (color, x, y, a, b) => {
      g.fillStyle = color; g.beginPath(); g.ellipse(x * n, y * n, a * n * sx, b * n * sy, 0, 0, 7); g.fill();
    };
    g.fillStyle = '#f1ebe0'; g.fillRect(0, 0, n, n);
    oval(hex, .62, .36, .2, .2); oval(shade(hex, .6), .32, .92, .42, .4); oval(shade('#93a08a', .9), .82, 1, .42, .36);
  })));
}
function artSingle(k, { w, h, d, color }) {
  const ratio = Math.max(.3, Math.min(3, Math.round(w / h * 10) / 10));
  k.bev(w, h, d, finish('oak')); k.add(new THREE.PlaneGeometry(w - 40, h - 40), sunset(finishOf(color).hex, ratio), 0, h / 2, d / 2 + 1);
}
const SPRIG = [{ dark: .8, leaf: .032, angle: 1.05 }, { hex: '#5f7560', leaf: .02, angle: .7 }, { dark: .5, leaf: .045, angle: 1.05 }];
function drawSprig(g, n, i, color, { leaf, angle }) {
  const bend = i * 24 - 24;
  g.fillStyle = '#f4efe5'; g.fillRect(0, 0, n, n); g.translate(n / 2, n * .9);
  g.strokeStyle = g.fillStyle = color; g.lineWidth = 5;
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(bend, -n * .4, 0, -n * .76); g.stroke();
  for (let j = 0; j < 7; j++) for (const s of PAIR) {
    g.save(); g.translate(bend * .5 * Math.sin(j / 7 * Math.PI), -n * (.14 + j * .092)); g.rotate(s * angle);
    g.beginPath(); g.ellipse(0, -n * .085, n * leaf, n * (.095 - j * .006), 0, 0, 7); g.fill(); g.restore();
  }
}
const sprig = (hex, i) => memo('b' + hex + i, () => { // cetakan dahan, satu corak bagi setiap bingkai
  const s = SPRIG[i], map = canvas(512, (g, n) => drawSprig(g, n, i, s.hex || shade(hex, s.dark), s));
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  return print(map);
});
function artTriptych(k, { w, h, d, color }) {
  const row = w >= h * .6, L = row ? w : h, gap = Math.min(50, L * .04), s = (L - 2 * gap) / 3, [a, b] = row ? [s, h] : [w, s];
  for (let i = 0; i < 3; i++) {
    const at = (i - 1) * (s + gap), x = row ? at : 0, y = row ? 0 : (h - s) / 2 + at, ratio = (a - 24) / (b - 24), U = Math.max(.5, ratio);
    const face = new THREE.PlaneGeometry(a - 24, b - 24);
    mapUV(face, (u, v) => [.5 + (u - .5) * U, .5 + (v - .5) * U / ratio]); // motif tidak diregang
    k.bev(a, b, d, DARK(), x, y, 0); k.add(face, sprig(finishOf(color).hex, i), x, y + b / 2, d / 2 + 1);
  }
}

export const pendant = [pendantDome, pendantCane, pendantGlobe];
export const floorlamp = [lampModern, lampTripod, lampLantern];
export const rug = [rugBordered, rugStriped];
export const rugR = [rugRound, rugBraided];
export const curtain = [curtainPanels, curtainSheer];
export const mirror = [mirrorSquare, mirrorArch];
export const art = [artSingle, artTriptych];
