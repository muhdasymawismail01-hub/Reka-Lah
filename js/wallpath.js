// Laluan lukisan dinding. Panjang yang ditaip ialah panjang DALAMAN, jadi garis tengah bergantung pada arah setiap bucu,
// dan bucu yang baru dilukis boleh menganjak titik sebelumnya.
// Laluan: { at, half, segs }. Bahagian: { v: arah, len: panjang ditaip, pin: titik tetap, half: separuh tebal dinding di hujungnya }.
import { sub, dot, cross, along, unit, dist, same, round, onSegment } from './geometry.js';
import { T, addWall } from './walls.js';

function wallAt(p, q, half) {
  return p.walls.find(w => (half === undefined || w.t / 2 === half) && (same(w.a, q) || same(w.b, q) || onSegment(q, w)));
}
export const pathStart = (p, q) => ({ at: q, half: wallAt(p, q)?.t / 2 || 0, segs: [] });

const turnBetween = (a, b) => Math.atan2(cross(a, b), dot(a, b));

// pts = titik garis tengah; off[i] = jarak garis tengah ke muka dalam di titik i.
function layPath({ at, half, segs }, closed) {
  const n = segs.length, D = segs.map(s => unit(s.v));
  const turns = D.map((d, i) => i || closed ? turnBetween(D[(i + n - 1) % n], d) : 0);
  if (n) turns.push(turns[0]); // titik akhir laluan tertutup ialah titik mulanya
  const total = turns.slice(0, n).reduce((s, t) => s + t, 0);
  const side = Math.sign(+total.toFixed(3)) || Math.sign(turns.find(t => Math.abs(t) > .01) || 1);
  // hujung yang masih terbuka dianggap akan membelok 90° ke dalam
  const offset = i => {
    const wall = i ? segs[i - 1].half : half, known = i > 0 && i < n ? !wall : closed && !half, t = turns[i] * side;
    return known && Math.abs(t) < 3 ? T / 2 * Math.tan(t / 2) : wall || T / 2;
  };
  const off = Array.from({ length: n + 1 }, (_, i) => offset(i)), pts = [at];
  segs.forEach((s, i) => {
    const L = s.len ? s.len + off[i] + off[i + 1] : Math.hypot(...s.v);
    pts.push(s.pin || round(along(pts[i], D[i], L)));
  });
  return { pts, off };
}

// Titik seterusnya: q diklik, atau len ditaip ke arah q. from-to ialah garis tengah dinding baru.
export function pathTo(p, path, q, len) {
  const n = path.segs.length, v = sub(q, layPath(path).pts[n]);
  const extend = (end, closed) => {
    const segs = [...path.segs, { v, len, ...end }], { pts, off } = layPath({ ...path, segs }, closed), [from, to] = pts.slice(-2);
    return { segs, pts, from, to, inner: dist(from, to) - off[n] - off[n + 1] };
  };
  if (n > 1) { // kembali ke titik mula?
    const home = extend({ pin: path.at, half: path.half }, true);
    const straight = Math.abs(cross(unit(v), unit(sub(home.to, home.from)))) < .002;
    if (len ? straight && Math.abs(home.inner - len) <= 2 : same(q, path.at)) return home;
  }
  if (!len) {
    const w = wallAt(p, q);
    return extend(w ? { pin: q, half: w.t / 2 } : {});
  }
  for (const half of new Set(p.walls.map(w => w.t / 2))) { // berakhir tepat pada dinding sedia ada, walaupun tebalnya lain
    const { to } = extend({ half });
    if (wallAt(p, to, half)) return extend({ pin: to, half });
  }
  return extend({});
}

// Lukis bahagian itu dan anjakkan titik laluan terdahulu jika perlu. Pulang titik hujung.
export function drawPath(p, path, q, len) {
  const old = layPath(path).pts, next = pathTo(p, path, q, len);
  if (old.some((o, i) => !same(o, next.pts[i]))) {
    const moved = e => next.pts[old.findIndex(o => same(o, e))]?.slice() || e;
    p.walls.forEach(w => { w.a = moved(w.a); w.b = moved(w.b); });
  }
  addWall(p, next.from, next.to);
  path.segs = next.segs;
  return next.to;
}
