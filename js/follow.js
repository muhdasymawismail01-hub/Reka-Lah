// Barang yang rapat pada dinding ikut bergerak apabila dinding itu dialih, dipusing atau ditukar tebalnya.
import { sub, dot, dist, along, same, unit } from './geometry.js';
import { defOf } from './catalog.js';
import { corners, toWorld } from './items.js';

const NEAR = 40, INTO = -8; // mm dari muka dinding yang masih dikira melekat
const angle = d => Math.atan2(d[1], d[0]) * 180 / Math.PI;
const shape = w => ({ a: w.a.slice(), b: w.b.slice(), t: w.t });
const stays = it => defOf(it.type).flat || defOf(it.type).z === 'top';

// Jarak barang ke satu muka dinding; side = 1 atau -1.
function touch(it, w, side) {
  const d = unit(sub(w.b, w.a)), n = [-d[1] * side, d[0] * side], C = corners(it).map(q => sub(q, w.a));
  const S = C.map(q => dot(q, d)), gap = Math.min(...C.map(q => dot(q, n))) - w.t / 2;
  const overlap = Math.min(dist(w.a, w.b), Math.max(...S)) - Math.max(0, Math.min(...S));
  return { d, n, gap, beside: overlap > 20 };
}
function held(p) {
  const out = [];
  for (const it of p.items) if (!stays(it)) for (const w of p.walls) for (const side of [1, -1]) {
    const { n, d, gap, beside } = touch(it, w, side);
    if (beside && gap > INTO && gap < NEAR) out.push({ it, id: w.id, side, gap, n, d, was: shape(w) });
  }
  return out;
}
const back = ({ it, n }) => dot(sub(toWorld(it, 0, 1), [it.x, it.y]), n) > .99; // belakang barang pada dinding ini
function turnWith({ it, d, was }, w) { // dinding berpusing pada hujung yang tidak bergerak
  const end = same(was.a, w.a) ? 'a' : 'b', d2 = unit(sub(w.b, w.a)), r = sub([it.x, it.y], was[end]);
  const s = dot(r, d), k = dot(r, [-d[1], d[0]]), at = along(along(w[end], d2, s), [-d2[1], d2[0]], k);
  Object.assign(it, { x: Math.round(at[0]), y: Math.round(at[1]) });
  it.rot = Math.round(((it.rot + angle(d2) - angle(d)) % 360 + 360) % 360 * 100) / 100;
}
// Jalankan change() yang mengubah dinding, kemudian bawa barang yang melekat. Pulangkan hasil change().
export function follow(p, change) {
  const links = held(p), ok = change();
  if (ok === false) return ok;
  const turned = new Set(), walls = new Map(p.walls.map(w => [w.id, w]));
  for (const q of links) {
    const w = walls.get(q.id);
    if (w && back(q) && Math.abs(dot(unit(sub(w.b, w.a)), q.d)) < .99999) { turnWith(q, w); turned.add(q.it); }
  }
  for (const q of links) {
    const w = walls.get(q.id), braced = links.some(z => z.it === q.it && dot(z.n, q.n) < -.9); // muat dari dinding ke dinding
    if (!w || turned.has(q.it) || braced) continue;
    const { n, gap } = touch(q.it, w, q.side), by = gap - q.gap;
    if (dot(n, q.n) > .99999 && Math.abs(by) >= .5) [q.it.x, q.it.y] = along([q.it.x, q.it.y], n, -by).map(Math.round);
  }
  return ok;
}
