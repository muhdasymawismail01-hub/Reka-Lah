// Lekapan titik semasa melukis dinding dan mengalih bucu. s = mm bagi setiap piksel.
import * as M from './model.js';

const nodes = p => p.walls.flatMap(w => [w.a, w.b]);
export const step = n => Math.round(n / 50) * 50; // grid 50 mm

// Letak titik tepat di garis tengah dinding yang hampir dengannya.
function ontoWall(p, q, reach) {
  for (const w of p.walls) {
    const d = M.wallDir(w), r = M.sub(q, w.a), k = M.cross(d, r), u = M.dot(r, d);
    if (Math.abs(k) >= reach || u <= 0 || u >= M.wallLen(w)) continue;
    if (Math.abs(d[1]) < .01) return [q[0], w.a[1]];
    if (Math.abs(d[0]) < .01) return [w.a[0], q[1]];
    return [q[0] + d[1] * k, q[1] - d[0] * k];
  }
  return q;
}
// Utamakan bucu sedia ada, kemudian garis lurus dari `from`, kemudian sebaris dengan bucu lain, kemudian grid.
export function snapPoint(p, q, s, from, gridOnly) {
  const N = nodes(p), near = N.find(n => M.dist(n, q) < 14 * s);
  if (near) return near.slice();
  const out = q.map(step);
  if (gridOnly) return out;
  if (from) {
    const [dx, dy] = M.sub(q, from).map(Math.abs);
    if (dy < dx * .14) out[1] = from[1];
    else if (dx < dy * .14) out[0] = from[0];
  }
  for (const n of N) for (const i of [0, 1]) if (Math.abs(n[i] - q[i]) < 9 * s && !(from && out[i] === from[i])) out[i] = n[i];
  return M.round(ontoWall(p, out, 10 * s));
}
// Bucu yang diseret: sebaris dengan bucu lain atau grid. Pulang null kalau tempat itu tidak sesuai.
export function snapNode(p, q, s, from, other) {
  const to = q.map(step);
  for (const m of nodes(p)) if (M.dist(m, from) > 2) for (const i of [0, 1]) if (Math.abs(m[i] - q[i]) < 10 * s) to[i] = m[i];
  const taken = nodes(p).some(m => M.dist(m, to) < 2);
  return M.dist(to, from) > 1 && M.dist(to, other) > 200 && !taken ? to : null;
}
// Arah andaian apabila tiada tetikus: belok ikut arah pusingan laluan.
export function ahead(from, path) {
  const [prev, last] = [path.segs.at(-2)?.v, path.segs.at(-1)?.v];
  if (!last) return [from[0] + 1000, from[1]];
  const turn = prev && M.cross(prev, last) < 0 ? -1000 : 1000, d = M.unit(last);
  return M.round([from[0] - turn * d[1], from[1] + turn * d[0]]);
}
