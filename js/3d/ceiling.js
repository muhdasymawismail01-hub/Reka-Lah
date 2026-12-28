// Siling bilik: rata, siling kapur yang diturunkan, atau tepi keliling dengan lampu tersorok. Unit mm.
//
// Keratan tepi keliling:      ______________________  siling asal (p.height)
//                             | belakang      cahaya →
//                   __________|___ |  bibir (menyorok jalur lampu)
//                       tepi (low)
import * as THREE from 'three';
import { along, ceilingOf, dist, sub } from '../model.js';
import { wallPaint } from './materials.js';
import { geometry, helper } from './shadows.js';

const PAINT = () => wallPaint('#fbfaf7'), LIP = 60, TROUGH = 150;
const GLOW = [[0, .85], [120, .6], [300, .3], [520, .1], [800, 0]]; // [jarak dari bukaan, kekuatan cahaya pada siling]
export const glow = new THREE.MeshBasicMaterial({ // cahaya jalur lampu pada siling; kekuatan ikut siang dan malam (lights.js)
  color: '#ffd9a0', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
});

const metres = P => P.map(q => new THREE.Vector2(q[0] / 1000, q[1] / 1000));
export function surface(P, m, y, faceUp, hole) { // ShapeGeometry menghadap +z; putaran ini menghadapkannya ke bawah
  const shape = new THREE.Shape(metres(P));
  if (hole) shape.holes.push(new THREE.Path(metres(hole)));
  const geo = new THREE.ShapeGeometry(shape), q = new THREE.Mesh(geo, m);
  q.scale.setScalar(1000); q.rotation.x = Math.PI / 2; q.position.y = y; q.receiveShadow = true;
  if (!faceUp) return q;
  const idx = geo.index.array, n = geo.attributes.normal;
  for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  for (let i = 0; i < n.count; i++) n.setZ(i, -1);
  return q;
}
// Garis keliling pada jarak `by` dari dinding. Bucu bergerak lurus, jadi cukup antara bucu dinding dan bucu bukaan.
const ringAt = (r, { band, hole }, by) => r.inner.map((q, i) => along(q, sub(hole[i], q), by / band));
const lengths = P => P.map((q, i) => dist(q, P[(i + 1) % P.length]));
// Jarak terjauh sebelum salah satu sisi hilang.
function reach(r, c) {
  const hole = lengths(c.hole);
  return Math.min(...lengths(r.inner).map((L, i) => L > hole[i] ? c.band * L / (L - hole[i]) : Infinity));
}
function band(P, y0, Q, y1, extra) { // jalur segi empat di antara dua garis keliling
  const pos = [], more = [], index = [];
  P.forEach((a, i) => {
    const j = (i + 1) % P.length, s = pos.length / 3;
    pos.push(a[0], y0, a[1], P[j][0], y0, P[j][1], Q[j][0], y1, Q[j][1], Q[i][0], y1, Q[i][1]);
    more.push(...extra(i)); index.push(s, s + 1, s + 2, s, s + 2, s + 3);
  });
  return { pos, more, index };
}
function upright(r, P, y0, y1) { // bibir atau dinding tegak, menghadap ke tengah bilik
  const { pos, more, index } = band(P, y0, P, y1, i => Array(4).fill([r.edges[i].n[0], 0, r.edges[i].n[1]]).flat());
  const q = new THREE.Mesh(geometry(pos, 3, ['normal', more], index), PAINT());
  q.receiveShadow = true;
  return q;
}
function wash(P, y0, Q, y1, a, b) {
  const { pos, more, index } = band(P, y0, Q, y1, () => [a, a, b, b].flatMap(v => [1, 1, 1, v]));
  return helper(new THREE.Mesh(geometry(pos, 4, ['color', more], index), glow));
}
const lit = (r, c) => c.band - Math.min(TROUGH, c.band / 2); // jarak dinding belakang jalur lampu

// { ceil: jejaring siling, lid: bahagian tegak dan cahaya (disorok apabila dilihat dari atas) atau null }
// userData.ceil = 'tepi' bagi bahagian keliling supaya render.js tahu yang mana siling utama bilik.
export function buildCeiling(p, r) {
  const c = ceilingOf(p, r), flat = (P, y, hole, mark = true) => {
    const q = surface(P, PAINT(), y, false, hole);
    q.userData.ceil = mark;
    return q;
  };
  if (!c.hole) return { ceil: [flat(r.poly, c.low)], lid: null };
  const H = p.height, by = c.cove ? lit(r, c) : c.band, back = ringAt(r, c, by), lid = new THREE.Group();
  lid.add(upright(r, c.hole, c.low, c.cove ? c.low + Math.min(LIP, c.drop * .45) : H));
  if (c.cove) {
    const k = Math.min(1, (reach(r, c) - c.band) / GLOW.at(-1)[0]), rings = GLOW.map(([d, a]) => [ringAt(r, c, c.band + d * k), a]);
    const foot = c.low + 12; // tidak menyentuh bahagian tepi, supaya garisnya tidak menembusi
    lid.add(upright(r, back, foot, H), wash(ringAt(r, c, by + 3), foot, ringAt(r, c, by + 3), H, 1, 1));
    [[back, 1], ...rings].forEach(([P, a], i, all) => { if (i) lid.add(wash(all[i - 1][0], H - 3, P, H - 3, all[i - 1][1], a)); });
  }
  return { ceil: [flat(back, H), flat(r.poly, c.low, c.hole, 'tepi')], lid };
}
// Jalur lampu tersorok untuk render.js (meter): satu bagi setiap sisi bukaan.
export const coveLights = (p, rooms) => rooms.flatMap(r => {
  const c = ceilingOf(p, r); if (!c.cove) return [];
  const P = ringAt(r, c, lit(r, c) + 60);
  return lengths(P).map((len, i) => {
    const [x, z] = along(P[i], r.edges[i].d, len / 2).map(v => v / 1000);
    return { pos: [x, (c.low + 20) / 1000, z], n: r.edges[i].n, len: len / 1000 };
  });
});
