// Pokok dalam pasu: daun lebar, palma dan pokok bulat.
import * as THREE from 'three';
import { bothSides, finish, memo, paint, pick, rand, reseed } from './materials.js';
import { PAIR, V3 } from './shapes.js';

const STEM = () => paint('#6b5a3c', .9);

const leafShape = () => memo('daun', () => { // sehelai daun 1 × 1 yang melengkung ke bawah
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(.2, .12, .36, .5, 0, 1); s.bezierCurveTo(-.36, .5, -.2, .12, 0, 0);
  const g = new THREE.ShapeGeometry(s, 7), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -.42 * p.getY(i) ** 2 + .3 * Math.abs(p.getX(i)));
  return g.toNonIndexed();
});
// Semua daun satu pokok digabung dalam satu geometri: satu panggilan lukis. Tidak melepasi jejari r dan tinggi h.
function foliage(k, leaves, r, h) {
  const leaf = leafShape().attributes.position, P = new Float32Array(leaf.count * 3 * leaves.length), C = new Float32Array(P.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), v = V3(0, 0, 0), c = new THREE.Color();
  let o = 0;
  for (const { at, tilt, turn, w, len, hex } of leaves) {
    M.compose(V3(...at), Q.setFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ')), V3(w, len, len)); c.set(hex);
    for (let j = 0; j < leaf.count; j++, o += 3) {
      v.fromBufferAttribute(leaf, j).applyMatrix4(M);
      const light = .95 + .35 * leaf.getY(j), fit = Math.min(1, r / Math.hypot(v.x, v.z));
      P.set([v.x * fit, Math.min(h, v.y), v.z * fit], o); C.set([c.r * light, c.g * light, c.b * light], o);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.computeVertexNormals(); k.add(g, paint('#ffffff', .55, 0, { side: THREE.DoubleSide, vertexColors: true }));
}
function pot(k, r, h, color) {
  const profile = [[0, 0], [r * .72, 0], [r * .78, 8], [r, h], [r * .92, h], [r * .9, h - 30], [0, h - 30]];
  k.lathe(profile, bothSides(finish(color))); k.cyl(r * .9, r * .9, 6, paint('#3b2b20', 1), 0, h - 34, 0);
}

function broadLeaf(k, { w, h, d, color }) {
  const r = Math.min(w, d) / 2, ph = Math.min(380, h * .28), pr = Math.min(r * .62, ph * .55), A = h - ph, leaves = [], n = 64;
  pot(k, pr, ph, color); reseed(3);
  for (let i = 0; i < n; i++) {
    const t = i / n, b = i % 3 * 2.1 + .4, off = pr * .35 + t * r * .2, turn = i * 2.4 + rand() * .6; // tiga batang
    const len = Math.min(r * .99 - off, A * .3) * (.72 + .28 * Math.sin(t * 2.6)), tilt = 1.55 - t * 1.25 - rand() * .2;
    const at = [Math.sin(b) * off, ph + A * (.2 + t * .66), Math.cos(b) * off];
    leaves.push({ at, tilt, turn, w: len * 1.05, len, hex: pick(['#3f6b40', '#537f4a', '#6f9457', '#476f48']) });
  }
  foliage(k, leaves, r, h);
  for (let i = 0; i < 3; i++) {
    const b = i * 2.1 + .4, x = Math.sin(b), z = Math.cos(b);
    k.cyl(9, 6, A * .88, STEM(), x * pr * .42, ph - 32, z * pr * .42, 8).rotation.set(z * .06, 0, -x * .06);
  }
}
function palm(k, { w, h, d, color }) { // pelepah melengkung keluar dari pangkal
  const r = Math.min(w, d) / 2, ph = Math.min(360, h * .24), pr = Math.min(r * .6, ph * .62);
  const A = h - ph, leaves = [], fronds = 13, pairs = 15;
  pot(k, pr, ph, color); reseed(8);
  for (let i = 0; i < fronds; i++) {
    const a = i * 2.4, t = i / (fronds - 1), H = A * (.98 - t * .5), R = r * (.5 + .36 * t);
    const at = u => {
      const out = pr * .25 + R * u ** 1.9;
      return [Math.sin(a) * out, ph - 30 + (H + 30) * (1 - (1 - u) ** 1.7) - H * .22 * u ** 4, Math.cos(a) * out];
    };
    k.tube([0, .2, .4, .6, .8, 1].map(u => V3(...at(u))), Math.min(6, r * .03), paint('#7f8f4a', .7), 14, 5);
    for (let j = 0; j < pairs; j++) {
      const u = .34 + .66 * j / (pairs - 1), hex = pick(['#4a7a3f', '#5d8f4b', '#73a35a']);
      const len = Math.min(r * .62, A * .24) * (.55 + .45 * Math.sin(Math.PI * Math.min(1, (u - .2) / .85)));
      for (const s of PAIR) {
        leaves.push({ at: at(u), tilt: 1.05 - .3 * u + rand() * .15, turn: a + s * (1.05 - .55 * u), w: len * .3, len, hex });
      }
    }
  }
  foliage(k, leaves, r, h * .995);
}
function roundTree(k, { w, h, d, color }) { // batang tunggal, atau semak rendah apabila h kecil
  const r = Math.min(w, d) / 2, ph = Math.min(300, h * .22), R = Math.min(r * .97, (h - ph) * .5), cy = h - R, len = R * .3;
  const pr = Math.min(r * .8, Math.max(ph * .7, R * .62)), leaves = [], n = 230;
  pot(k, pr, ph, color); reseed(5);
  if (cy - R > ph - 20) k.cyl(11, 17, cy - ph + 40, STEM(), 0, ph - 34, 0, 12).rotation.z = .01;
  k.ball(R * .74, paint('#35572f', .9), 0, cy, 0);
  for (let i = 0; i < n; i++) { // daun disebar sekata pada sfera
    const v = 1 - 2 * (i + .5) / n, a = i * 2.39996, q = Math.sqrt(1 - v * v) * R * .72, turn = a + (rand() - .5) * .5;
    const at = [Math.sin(a) * q, cy + v * R * .72, Math.cos(a) * q], tilt = Math.acos(v) * .92 + .1;
    leaves.push({ at, tilt, turn, w: len * 1.15, len, hex: pick(['#4c7a42', '#5b8c4b', '#79a35c', '#41693b']) });
  }
  foliage(k, leaves, r, h);
}
export const plant = [broadLeaf, palm, roundTree];
