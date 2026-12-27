// Vektor dan poligon 2D dalam mm. Titik ialah [x, y].
const EPS = 1; // titik dalam 1 mm dikira sama

export const uid = () => Math.random().toString(36).slice(2, 9);
export const clone = o => JSON.parse(JSON.stringify(o));
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const along = (a, d, s) => [a[0] + d[0] * s, a[1] + d[1] * s];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const same = (a, b) => Math.abs(a[0] - b[0]) <= EPS && Math.abs(a[1] - b[1]) <= EPS;
export const round = p => [Math.round(p[0]), Math.round(p[1])];
export function unit(v) {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l];
}

// Titik di atas garis a-b, tidak termasuk kedua-dua hujung.
export function onSegment(pt, { a, b }) {
  const d = unit(sub(b, a)), r = sub(pt, a), s = dot(r, d);
  return Math.abs(cross(d, r)) <= EPS && s > EPS && s < dist(a, b) - EPS;
}

export const area = P => P.reduce((sum, a, i) => sum + cross(a, P[(i + 1) % P.length]), 0) / 2;

export function bounds(P) {
  const X = P.map(q => q[0]), Y = P.map(q => q[1]);
  return { x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) };
}

export function inside([x, y], P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function edgeDistance(q, P) {
  return Math.min(...P.map((a, i) => {
    const b = P[(i + 1) % P.length], d = unit(sub(b, a));
    return dist(q, along(a, d, clamp(dot(sub(q, a), d), 0, dist(a, b))));
  }));
}

export function centroid(P) {
  let x = 0, y = 0, a = 0;
  P.forEach((m, i) => {
    const n = P[(i + 1) % P.length], k = cross(m, n);
    a += k; x += (m[0] + n[0]) * k; y += (m[1] + n[1]) * k;
  });
  const c = [x / (3 * a), y / (3 * a)];
  if (inside(c, P)) return c;
  // bentuk L: cari titik dalam yang paling jauh dari dinding
  const { x0, x1, y0, y1 } = bounds(P);
  let best = c, far = -1;
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) {
    const q = [x0 + (x1 - x0) * i / 16, y0 + (y1 - y0) * j / 16], m = inside(q, P) ? edgeDistance(q, P) : -1;
    if (m > far) { far = m; best = q; }
  }
  return best;
}

// Dua poligon cembung bertindih lebih daripada eps mm (separating axis).
export function sat(A, B, eps = 3) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const d = unit(sub(P[(i + 1) % P.length], P[i])), n = [-d[1], d[0]], a = A.map(q => dot(q, n)), b = B.map(q => dot(q, n));
    if (Math.min(Math.max(...a), Math.max(...b)) - Math.max(Math.min(...a), Math.min(...b)) <= eps) return false;
  }
  return true;
}
