// Alat binaan bersama untuk perabot. Unit mm; y = bahagian bawah bentuk, depan = +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';
import { BRASS, CLAY, DARK, paint } from './materials.js';

export const PAIR = [-1, 1];
export const corners4 = f => { for (const x of PAIR) for (const z of PAIR) f(x, z); };
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function mapUV(geo, f) { // f(u, v, i) → [u, v] baru
  const u = geo.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, ...f(u.getX(i), u.getY(i), i));
}

// UV ikut ukuran sebenar (1 unit = 1 m) supaya urat kayu dan tenunan tidak meregang; urat ikut sisi panjang papan
function realUV(geo, w, h, d, s) {
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], n = geo.attributes.uv.count / 6;
  mapUV(geo, (u, v, i) => {
    const f = Math.min(5, i / n | 0), [a, b] = faces[f], p = u * a / 1000, q = v * b / 1000;
    const turned = f === 2 || f === 3 ? w > d : a > b * 1.6 && h < 260;
    return turned ? [q + s, p + s * .7] : [p + s, q + s * .7];
  });
}
const min1 = v => Math.max(1, v);
const offset = (x, y) => Math.abs(x * 7 + y * 3) % 1000 / 1000; // urat berbeza bagi setiap papan

export function kit(group) {
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m);
    return m;
  };
  const block = (geo, w, h, d, mat, x, y, z) => {
    if (mat.map || mat.bumpMap) realUV(geo, w, h, d, offset(x, y));
    return add(geo, mat, x, y + h / 2, z);
  };
  const rounded = (w, h, d, r, seg, mat, x, y, z) => {
    [w, h, d] = [w, h, d].map(v => Math.max(6, v));
    return block(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1, h / 2 - 1, d / 2 - 1)), w, h, d, mat, x, y, z);
  };
  const soft = (w, h, d, r, mat, x = 0, y = 0, z = 0) => rounded(w, h, d, r, 4, mat, x, y, z);
  const cyl = (r0, r1, h, mat, x = 0, y = 0, z = 0, n = 32) => { // r0 bawah, r1 atas
    h = min1(h);
    return add(new THREE.CylinderGeometry(min1(r1), min1(r0), h, n), mat, x, y + h / 2, z);
  };
  return {
    add, soft, cyl,
    // papan dengan serong halus yang menangkap cahaya
    bev: (w, h, d, mat, x = 0, y = 0, z = 0, r = 2.5) => rounded(w, h, d, r, 1, mat, x, y, z),
    box(w, h, d, mat, x = 0, y = 0, z = 0) {
      [w, h, d] = [w, h, d].map(min1);
      return block(new THREE.BoxGeometry(w, h, d), w, h, d, mat, x, y, z);
    },
    // kusyen bersandar: dasar di y, belakang tidak melepasi zb, puncak tidak melepasi y + h
    lean(w, h, d, r, mat, x, y, zb, a) {
      const c = Math.cos(a), s = Math.sin(a), H = Math.max(40, (h - d * s) / c), m = soft(w, H, d, r, mat, x);
      m.position.y = y + (H * c + d * s) / 2; m.position.z = zb + (d * c + H * s) / 2; m.rotation.x = -a;
      return m;
    },
    ball(r, mat, x, y, z, sy = 1) { const m = add(new THREE.SphereGeometry(r, 24, 16), mat, x, y, z); m.scale.y = sy; return m; },
    // bentuk larik: profile = [[jejari, tinggi], …]
    lathe: (profile, mat, x = 0, y = 0, z = 0, n = 40) =>
      add(new THREE.LatheGeometry(profile.map(q => new THREE.Vector2(...q)), n), mat, x, y, z),
    // cakera menghadap ke depan: tombol, butang, cermin bulat. y dan z = pusat
    knob(r0, r1, h, mat, x, y, z, n = 20) {
      const m = cyl(r0, r1, h, mat, 0, 0, 0, n);
      m.rotation.x = Math.PI / 2; m.position.set(x, y, z);
      return m;
    },
    // gelang mendatar
    hoop(r, tube, mat, x, y, z, rs = 8, ts = 48) {
      const m = add(new THREE.TorusGeometry(r, tube, rs, ts), mat, x, y, z);
      m.rotation.x = Math.PI / 2;
      return m;
    },
    // gulungan lembut sepanjang paksi x atau z
    roll(r, len, mat, x, y, z, axis) {
      const m = add(new THREE.CapsuleGeometry(r, Math.max(1, len - 2 * r), 6, 20), mat, x, y, z);
      m.rotation[axis === 'x' ? 'z' : 'x'] = Math.PI / 2;
      return m;
    },
    tube: (points, r, mat, seg, rs) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, r, rs), mat),
    // papan mendatar w × d dengan lubang ow × od berpusat di zc; satu jejaring tanpa sambungan
    frame(w, d, ow, od, y, h, mat, z = 0, zc = z) {
      const s = rect(new THREE.Shape(), w, d, -z);
      s.holes.push(rect(new THREE.Path(), ow, od, -zc));
      const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
      mapUV(g, (u, v) => [v / 1000, u / 1000]); g.rotateX(-Math.PI / 2);
      return add(g, mat, 0, y, 0);
    },
  };
}
function rect(s, w, d, c) {
  s.moveTo(-w / 2, c - d / 2); s.lineTo(w / 2, c - d / 2); s.lineTo(w / 2, c + d / 2); s.lineTo(-w / 2, c + d / 2); s.closePath();
  return s;
}

/* ---------- bahagian yang dikongsi ---------- */
export const TURNED = (h, r) => [ // profil kaki larik
  [0, 0], [r * .5, 0], [r * .62, h * .05], [r * .45, h * .1], [r * .7, h * .4],
  [r, h * .62], [r * .55, h * .7], [r * .95, h * .75], [r * .95, h], [0, h],
];
export const handle = (k, vertical, len, x, y, z) => k.box(vertical ? 12 : len, vertical ? len : 12, 12, DARK(), x, y, z + 14);
export const brassKnob = (k, r0, r1, h, x, y, z, n) => k.knob(r0, r1, h, BRASS(), x, y, z, n);
export const scaleUV = (m, a, b) => { mapUV(m.geometry, (u, v) => [u * a / 1000, v * b / 1000]); return m; };
export const bulb = m => { m.name = 'mentol'; return m; }; // buildItem() memberi bahan bercahaya

function twigs(k, x, y, z, s) {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3, tilt = .12 + (i % 3) * .09, h = (210 + i % 2 * 70) * s;
    const X = Math.sin(a) * tilt, Z = Math.cos(a) * tilt, y0 = y + 150 * s;
    k.cyl(2.5, 1.5, h, paint('#8b7350', .9), x + X * h / 2, y0, z + Z * h / 2, 6).rotation.set(Z, 0, -X);
    for (const u of [.72, .86, 1]) {
      k.ball(10 * s, paint('#c8a97a', .95), x + X * h * u + (u - .86) * 60 * s, y0 + h * u, z + Z * h * u, 1.7);
    }
  }
}
const VASE = [[0, 0], [38, 0], [62, 45], [66, 85], [48, 130], [26, 158], [30, 178], [24, 178], [20, 158], [0, 150]];
export function vase(k, x, y, z, s = 1, withTwigs = true) {
  k.lathe(VASE.map(q => q.map(v => v * s)), CLAY('#d9cbb8'), x, y, z);
  if (withTwigs) twigs(k, x, y, z, s);
}
const BOWL = [[0, 0], [.4, 0], [.8, .22], [1, .48], [.96, .48], [.74, .26], [.35, .08], [0, .07]];
export const bowl = (k, x, y, z, r) => k.lathe(BOWL.map(q => q.map(v => v * r)), CLAY('#e9e2d6'), x, y, z);
