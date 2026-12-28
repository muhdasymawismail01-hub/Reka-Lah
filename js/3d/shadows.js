// Bayang palsu yang murah: bayang sentuh di bawah barang, gelap lembut di sudut bilik, dan bayang rumah di atas tanah.
import * as THREE from 'three';
import { defOf } from '../catalog.js';

// bukan benda sebenar: diabaikan oleh klik dan oleh render.js
export function helper(m) {
  m.userData.helper = m.userData.blob = true; m.castShadow = m.receiveShadow = false;
  return m;
}
export const free = g => g.traverse(o => o.geometry?.dispose());
export function geometry(position, size, extra, index) { // extra = [nama atribut, data]
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute(extra[0], new THREE.Float32BufferAttribute(extra[1], size)); g.setIndex(index);
  return g;
}

/* ---------- bayang sentuh: kabur tetap dalam mm (9 petak), tidak bergantung pada ctx.filter yang tiada di Safari ---------- */
function softSquare() {
  const N = 64, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d'), d = g.createImageData(N, N);
  const fade = v => { const t = Math.min(1, 2 * Math.min(v, N - 1 - v) / (N - 2)); return t * t * (3 - 2 * t); };
  for (let i = 0; i < N * N; i++) d.data[i * 4 + 3] = 255 * fade(i % N) * fade(i / N | 0);
  g.putImageData(d, 0, 0);
  return new THREE.CanvasTexture(c);
}
export function contactShadows() {
  const map = softSquare();
  const material = opacity => new THREE.MeshBasicMaterial({
    color: '#1a120a', map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  });
  const dark = material(.55), faint = material(.24);
  const cuts = v => { const i = Math.min(110, v / 2 - 1), o = v / 2 + 100; return [-o, i - v / 2, v / 2 - i, o]; };
  function blob(w, d, m, x = 0, z = 0) {
    const X = cuts(w), Z = cuts(d), U = [0, .5, .5, 1], pos = [], uv = [], index = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      pos.push(X[i] + x, 17, Z[j] + z); uv.push(U[i], U[j]);
      if (i < 3 && j < 3) { const a = j * 4 + i; index.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
    }
    return helper(new THREE.Mesh(geometry(pos, 2, ['uv', uv], index), m));
  }
  const LEGGED = ['table', 'chair', 'stool', 'desk', 'office', 'bench'];
  return ({ type, w, d, h }) => { // barang berkaki: nipis; barang padat: pekat
    const { b, leg } = defOf(type), r = Math.min(w, d);
    if (leg) return [blob(w, leg, dark, 0, (leg - d) / 2), blob(leg, d, dark, (leg - w) / 2)];
    if (b === 'sofaL') {
      const s = Math.min(950, d), c = Math.min(950, w / 2);
      return [blob(w, s, dark, 0, (s - d) / 2), blob(c, d, dark, (w - c) / 2)];
    }
    if (LEGGED.includes(b) || type === 'basin') return [blob(w, d, faint)];
    if (b === 'round') return [blob(r, r, faint), blob(r * .5, r * .5, dark)];
    if (b === 'floorlamp') return [blob(r * .6, r * .6, dark)];
    if (b === 'plant') { const q = Math.min(r * .5, Math.min(380, h * .28) * .9); return [blob(q, q, dark)]; }
    return [blob(w, d, dark)];
  };
}

/* ---------- gelap lembut di pertemuan dinding, lantai dan siling ---------- */
const FADE = [[0, 1], [.12, .62], [.32, .3], [.6, .1], [1, 0]]; // [jarak, kekuatan]
const aoMat = new THREE.MeshBasicMaterial({
  color: '#241a12', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
});
export function aoStrips() {
  const pos = [], color = [], index = [];
  return {
    // jalur dari o sepanjang u, memudar ke arah v, menghadap n
    add(o, u, v, n, strength) {
      const s = pos.length / 3, V = new THREE.Vector3(...v);
      const up = new THREE.Vector3(...u).cross(V).dot(new THREE.Vector3(...n)) > 0;
      FADE.forEach(([t, a], j) => {
        for (const e of [0, 1]) {
          for (let i = 0; i < 3; i++) pos.push(o[i] + n[i] * 3 + u[i] * e + v[i] * t);
          color.push(1, 1, 1, a * strength);
        }
        const q = s + j * 2;
        if (j) index.push(...(up ? [q - 2, q - 1, q + 1, q - 2, q + 1, q] : [q - 2, q + 1, q - 1, q - 2, q, q + 1]));
      });
    },
    mesh: () => helper(new THREE.Mesh(geometry(pos, 4, ['color', color], index), aoMat)),
  };
}

/* ---------- bayang lembut rumah di atas tanah (mod luar) ---------- */
export function yardShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const map = new THREE.CanvasTexture(c), mat = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: .5, depthWrite: false });
  return (rooms, B) => {
    const Z = (B.r + 2) * 1000, k = 128 / Z, g = c.getContext('2d');
    g.clearRect(0, 0, 256, 256); g.shadowColor = 'rgba(30,24,20,.9)'; g.shadowBlur = 900 * k; g.shadowOffsetX = 512; g.fillStyle = '#000';
    for (const r of rooms) { // bentuk dilukis di luar kanvas; hanya bayangnya yang nampak
      g.beginPath(); r.poly.forEach(q => g.lineTo((q[0] - B.x * 1000 + Z) * k - 512, (q[1] - B.z * 1000 + Z) * k)); g.fill();
    }
    map.needsUpdate = true;
    const m = helper(new THREE.Mesh(new THREE.PlaneGeometry(2 * Z, 2 * Z), mat));
    m.rotation.x = -Math.PI / 2; m.position.set(B.x * 1000, -12, B.z * 1000); m.userData.yard = true;
    return m;
  };
}
