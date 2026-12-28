// Kemasan dinding dalam 3D: jubin, marmar, panel berjalur dan wainscoting. Unit mm.
// Setiap muka dilukis dalam paksi muka bilik: x dari kiri dilihat dari dalam, y dari lantai, z keluar dari dinding.
import * as THREE from 'three';
import {
  BASE, ceilingOf, dot, MARGIN, openingsOnFace, panelSpan, RAIL, sideOf, SKINS, skinOf, skinTop, slatSpan, sub, tileSpan, wallDir,
} from '../model.js';
import { finish, gridStart, memo, tileLook, tileMaterial } from './materials.js';
import { mapUV } from './shapes.js';

const DEPTH = { jubin: 6, marmar: 6, panel: 18, wainscot: 16, kertas: 3 };
const MOULD = [[MARGIN, 4], [MARGIN + 6, 14], [MARGIN + 16, 14], [MARGIN + 30, 7], [MARGIN + 34, 4]]; // [jarak ke dalam, tebal]
const edgeSkin = e => skinOf(e.wall, sideOf(e.wall, e));
export const skinDepth = e => DEPTH[edgeSkin(e)?.k] || 0;
export const showsSkirting = e => skinDepth(e) <= DEPTH.kertas;

/* ---------- jejaring ---------- */
function mesher() {
  const pos = [], normal = [], uv = [], color = [], index = [];
  let shift = 0;
  function quad(P, tone) { // lawan jam dilihat dari depan
    const [a, b, c] = P.map(q => new THREE.Vector3(...q)), n = b.sub(a).cross(c.sub(a)).normalize(), s = pos.length / 3;
    const k = tone * (1 + .3 * n.y); // muka atas cerah, muka bawah gelap, supaya timbulan jelas dalam cahaya rata
    for (const q of P) { pos.push(...q); normal.push(...n); uv.push(q[0] + shift, q[1] + shift * 1.7); color.push(k, k, k); }
    index.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  return {
    grain(v) { shift = v; }, // urat kayu berbeza bagi setiap jalur
    // Papan setebal z menutup rect tolak lubang. Sisi dilukis hanya di tepi sebenar: sisi yang tertanam nampak sebagai garis halus.
    slab(rect, { holes, joints }, z, front = 1, edge = front) {
      const parts = cut(rect, holes), near = [...parts, ...joints];
      const bare = (lo, hi, list, i) => cut([0, 1, lo, hi], list.map(q => [0, 1, q[i], q[i + 1]])).map(q => q.slice(2));
      for (const [x0, x1, y0, y1] of parts) {
        quad([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], front);
        for (const [a, b] of bare(y0, y1, near.filter(q => q[1] === x0), 2)) quad([[x0, a, 0], [x0, a, z], [x0, b, z], [x0, b, 0]], edge);
        for (const [a, b] of bare(y0, y1, near.filter(q => q[0] === x1), 2)) quad([[x1, a, z], [x1, a, 0], [x1, b, 0], [x1, b, z]], edge);
        for (const [a, b] of bare(x0, x1, near.filter(q => q[2] === y1), 0)) quad([[a, y1, z], [b, y1, z], [b, y1, 0], [a, y1, 0]], front);
        for (const [a, b] of bare(x0, x1, near.filter(q => q[3] === y0), 0)) quad([[a, y0, 0], [b, y0, 0], [b, y0, z], [a, y0, z]], edge);
      }
    },
    frame([x0, x1, y0, y1], profile) { // bingkai timbul dengan penjuru serong
      const at = ([i, z]) => [[x0 + i, y0 + i, z], [x1 - i, y0 + i, z], [x1 - i, y1 - i, z], [x0 + i, y1 - i, z]];
      for (let j = 1; j < profile.length; j++) {
        const A = at(profile[j - 1]), B = at(profile[j]);
        for (let k = 0; k < 4; k++) quad([A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k]], 1);
      }
    },
    mesh(material, toUV = (x, y) => [x / 1000, y / 1000]) {
      const g = new THREE.BufferGeometry(), set = (name, data, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, n));
      set('position', pos, 3); set('normal', normal, 3); set('uv', uv, 2); set('color', color, 3); g.setIndex(index); mapUV(g, toUV);
      const m = new THREE.Mesh(g, material);
      m.receiveShadow = true; m.userData.skin = true;
      return m;
    },
  };
}
// Segi empat [x0, x1, y0, y1] tolak lubang bukaan.
function cut(rect, holes) {
  return holes.reduce((list, [a, b, c, d]) => list.flatMap(([x0, x1, y0, y1]) => {
    const l = Math.max(a, x0), r = Math.min(b, x1), lo = Math.max(c, y0), hi = Math.min(d, y1);
    if (l >= r || lo >= hi) return [[x0, x1, y0, y1]];
    return [[x0, l, y0, y1], [r, x1, y0, y1], [l, r, y0, lo], [l, r, hi, y1]].filter(q => q[1] - q[0] > .5 && q[3] - q[2] > .5);
  }), [rect]);
}

/* ---------- empat kemasan ---------- */
const coat = id => { const base = finish(id); return memo('k' + base.uuid, () => { const m = base.clone(); m.vertexColors = true; return m; }); };
function paper(m, skin, { x0, x1, top, wall }) {
  m.slab([x0, x1, 0, top], wall, DEPTH.kertas);
  return m.mesh(coat(skin.color));
}
function tiles(m, skin, { f, x0, x1, top, wall }) {
  m.slab([x0, x1, 0, top], wall, DEPTH[skin.k]);
  const { material, size: [W, H] } = tileMaterial({ ...tileLook(skin.color, skin.k === 'marmar'), w: skin.w, t: skin.t });
  const start = gridStart(tileSpan(f.len, skin.w, skin.start), skin.w);
  return m.mesh(material, (x, y) => [(x - start) / W, y / H]);
}
function slats(m, skin, { f, x0, x1, top, wall }) {
  m.slab([x0, x1, 0, top], wall, 2, .16);
  slatSpan(f.len, skin.w).forEach(([l, r], i) => {
    const a = Math.max(x0, l), b = Math.min(x1, r);
    m.grain(i * 137);
    if (b - a > 1) m.slab([a, b, 0, top], wall, DEPTH.panel, .94 + i * 7 % 5 * .03, .45);
  });
  return m.mesh(coat(skin.color));
}
function wainscot(m, skin, { f, x0, x1, top, wall }) {
  const fill = (y0, y1, z) => m.slab([x0, x1, y0, y1], wall, z);
  fill(0, top, 4); fill(0, BASE, 12); fill(top - RAIL, top, DEPTH.wainscot); fill(top - RAIL - 14, top - RAIL, 9);
  for (const [a, b] of panelSpan(f.len, skin.w)) if (a + b >= 2 * x0 && a + b < 2 * x1) {
    for (const q of cut([a, b, BASE, top - RAIL], wall.holes)) {
      if (Math.min(q[1] - q[0], q[3] - q[2]) > 2 * MARGIN + 100) m.frame(q, MOULD);
    }
  }
  return m.mesh(coat(skin.color));
}
// Kemasan pada sisi e (daripada r.edges) sebagai anak kumpulan dinding; null kalau cat sahaja.
export function buildSkin(p, r, e) {
  const { wall: w } = e, side = sideOf(w, e), skin = skinOf(w, side); if (!skin) return null;
  const f = r.faces.find(q => q.walls.includes(w.id) && sideOf(w, q) === side), at = q => dot(sub(q, f.p), f.d);
  const holes = openingsOnFace(p, f).map(({ o, s }) => [s - o.w / 2, s + o.w / 2, o.sill, o.sill + o.h]);
  const top = skinTop(skin, ceilingOf(p, r).low), draw = SKINS[skin.k].tiled ? tiles : { panel: slats, wainscot, kertas: paper }[skin.k];
  let x0 = at(e.p), x1 = at(e.q);
  const joints = []; // sambungan dengan dinding segaris sebelah: bertindih 1 mm, tanpa sisi hujung
  if (x0 > 1) { x0 -= 1; joints.push([x0 - 1, x0, 0, top]); }
  if (x1 < f.len - 1) { x1 += 1; joints.push([x1, x1 + 1, 0, top]); }
  const q = draw(mesher(), skin, { f, x0, x1, top, wall: { holes, joints } }), d = wallDir(w);
  q.position.set(dot(sub(f.p, w.a), d), 0, side * w.t / 2);
  q.rotation.y = side > 0 ? 0 : Math.PI;
  return q;
}
