// Pelan jubin lantai: grid sebenar dari floorTiles(), titik mula, lebar jubin potong di setiap tepi, dan bilangan.
import { sub, dot, along, inside, rooms, floorTiles, GROUT } from './model.js';
import { nameOf } from './catalog.js';
import { t as tr, addEN } from './i18n.js';
import { INK, DIM, SOFT, DASH, square, gapOf, measure, callout, sidebar, pairSheets } from './draw-kit.js';
import { planLayout, planWalls, planLetters, planDims, looseWalls } from './draw-plan.js';
import { offsets } from './draw-ceiling.js';
import { joints, floorName, startName, JOINT } from './draw-finish.js';

const SIDE = 84,
  FIRST = '#fbe3b0',
  RED = '#b3261e';
addEN({
  'Pelan jubin lantai': 'Floor tile plan',
  'Pelan jubin lantai: {0}': 'Floor tile plan: {0}',
  MULA: 'START',
  Jubin: 'Tiles',
  Saiz: 'Size',
  '{0} × {1} mm ({0} selari dengan dinding {2})': '{0} × {1} mm ({0} parallel to wall {2})',
  Mula: 'Start',
  'Luas lantai': 'Floor area',
  'Jubin penuh': 'Full tiles',
  'Jubin potong': 'Cut tiles',
  'Lebar di tepi dinding': 'Width at walls',
  'Perlu dipesan': 'To order',
  '{0} keping (termasuk 10% lebih)': '{0} pcs (including 10% extra)',
  'Jubin pertama. Letak penjurunya pada titik merah.': 'First tile. Set its corner on the red point.',
  'Lebar jubin di tepi dinding. Tepi tanpa ukuran: jubin penuh.': 'Tile width at the wall. Edges without a dimension: full tile.',
  'Beza beberapa mm boleh diserap oleh grout, jadi jubin itu dikira penuh.':
    'A few mm can be taken up by the grout, so that tile is counted as full.',
  '1 garis grid = {0} jubin': '1 grid line = {0} tiles',
});

/* ---------- grid ---------- */
// Bahagian garis paksi[i] = k yang berada di dalam poligon Q, sebagai julat pada paksi yang satu lagi.
export function clipLine(Q, i, k) {
  const cut = [];
  Q.forEach((a, j) => {
    const b = Q[(j + 1) % Q.length];
    if (a[i] > k !== b[i] > k) cut.push(a[1 - i] + ((b[1 - i] - a[1 - i]) * (k - a[i])) / (b[i] - a[i]));
  });
  cut.sort((a, b) => a - b);
  return Array.from({ length: cut.length >> 1 }, (_, j) => [cut[2 * j], cut[2 * j + 1]]);
}
const local = (g, q) => [dot(sub(q, g.o), g.u), dot(sub(q, g.o), g.v)],
  world = (g, [x, y]) => along(along(g.o, g.u, x), g.v, y);
// Jubin pertama: jubin penuh yang paling dekat dengan tengah grid, atau dengan penjuru mula.
function firstTile(g, Q) {
  const mid = [g.xs, g.ys].map(L => (g.tile.start === 'tengah' ? L.at(-1)[1] / 2 : 0)),
    whole = ([a, b], [c, d]) =>
      [
        [a, c],
        [b, c],
        [b, d],
        [a, d],
      ].every(([x, y]) => inside([x + Math.sign(a + b - 2 * x), y + Math.sign(c + d - 2 * y)], Q)) &&
      !Q.some(([x, y]) => x > a + 1 && x < b - 1 && y > c + 1 && y < d - 1);
  let best = null,
    far = Infinity;
  for (const x of g.xs)
    for (const y of g.ys) {
      const centre = [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2],
        cut = x[1] - x[0] < g.tile.w - 1 || y[1] - y[0] < g.tile.t - 1,
        v = gapOf(centre, mid) + (cut ? 1e6 : 0);
      if (v < far && whole(x, y)) {
        best = [x, y];
        far = v;
      }
    }
  return best;
}
// Lebar jubin yang bersentuhan dengan dinding f, atau null kalau jubin penuh atau dinding serong.
function edgeCut(g, f) {
  const [p, n] = [local(g, f.p), [dot(f.n, g.u), dot(f.n, g.v)]],
    i = Math.abs(n[0]) > 0.999 ? 0 : Math.abs(n[1]) > 0.999 ? 1 : -1;
  if (i < 0) return null;
  const k = p[i],
    s = Math.sign(n[i]),
    tile = [g.xs, g.ys][i].find(([a, b]) => (s > 0 ? b > k + GROUT : a <= k - GROUT && b >= k - GROUT - 1)),
    w = tile && Math.round(s > 0 ? tile[1] - k : k - tile[0]);
  return w && w < [g.tile.w, g.tile.t][i] - GROUT ? w : null;
}

/* ---------- lukisan ---------- */
function drawGrid(P, C, g, Q) {
  const put = (i, k, v) => C.at(world(g, i ? [v, k] : [k, v])),
    lines = [g.xs, g.ys].map(L => joints(L, C.s));
  lines.forEach(({ at }, i) => {
    for (const k of at) for (const [a, b] of clipLine(Q, i, k)) P.line(...put(i, k, a), ...put(i, k, b), 0.12, JOINT);
  });
  return Math.max(...lines.map(q => q.every));
}
const edgeCuts = (g, r) => r.faces.map(f => ({ f, w: edgeCut(g, f) })).filter(q => q.w);
function dimCuts(P, C, g, r, avoid) {
  for (const { f, w } of edgeCuts(g, r)) {
    for (const k of [0.3, 0.7, 0.4, 0.6, 0.2, 0.8, 0.5, 0.12, 0.88]) {
      const a = along(f.p, f.d, f.len * k),
        line = measure(P, C.at(a), C.at(along(a, f.n, w)), w, avoid);
      if (!line) continue;
      avoid.push(line);
      break;
    }
  }
}
function info(P, r, g, x, y, every) {
  const bar = sidebar(P, x, y, SIDE - 8);
  bar.head(nameOf(r.name));
  bar.pair(tr('Jubin'), floorName(r));
  bar.pair(tr('Saiz'), tr('{0} × {1} mm ({0} selari dengan dinding {2})', g.tile.w, g.tile.t, r.faces[0].label));
  bar.pair('Grout', GROUT + ' mm');
  bar.pair(tr('Mula'), startName(g.tile.start));
  bar.pair(tr('Luas lantai'), (r.area / 1e6).toFixed(2) + ' m²');
  bar.pair(tr('Jubin penuh'), g.full);
  bar.pair(tr('Jubin potong'), g.cut);
  const cuts = edgeCuts(g, r).map(({ f, w }) => `${f.label}:${w}`);
  if (cuts.length) bar.pair(tr('Lebar di tepi dinding'), cuts.join(' · '));
  bar.pair(tr('Perlu dipesan'), tr('{0} keping (termasuk 10% lebih)', g.order));
  bar.y += 3;
  bar.row((cx, cy) => {
    P.rect(cx - 3, cy - 1.8, 6, 3.6, 0.2, INK, FIRST);
    P.circle(cx - 3, cy - 1.8, 0.7, 0.1, RED, RED);
  }, tr('Jubin pertama. Letak penjurunya pada titik merah.'));
  bar.row((cx, cy) => {
    P.line(cx - 4, cy, cx + 4, cy, 0.13, DIM);
    for (const k of [-4, 4]) P.line(cx + k - 0.8, cy + 0.8, cx + k + 0.8, cy - 0.8, 0.3, DIM);
  }, tr('Lebar jubin di tepi dinding. Tepi tanpa ukuran: jubin penuh.'));
  bar.para(tr('Beza beberapa mm boleh diserap oleh grout, jadi jubin itu dikira penuh.'));
  if (every > 1) bar.para(tr('1 garis grid = {0} jubin', every));
}
function tilePlan(p, { r, g }, P, X0, Y0, W, H) {
  const ids = new Set([
      ...r.edges.map(e => e.wall.id),
      ...looseWalls(p)
        .filter(w => inside(along(w.a, sub(w.b, w.a), 0.5), r.poly))
        .map(w => w.id),
    ]),
    own = { ...p, walls: p.walls.filter(w => ids.has(w.id)), openings: p.openings.filter(o => ids.has(o.wall)), items: [] },
    C = { ...planLayout(own, SIDE, [X0, Y0, W, H]), R: [r] },
    I = r.inner.map(C.at),
    Q = r.inner.map(q => local(g, q)),
    first = firstTile(g, Q);
  if (first) {
    const [[a, b], [c, d]] = first;
    P.poly(
      [
        [a, c],
        [b, c],
        [b, d],
        [a, d],
      ].map(q => C.at(world(g, q))),
      0.1,
      SOFT,
      FIRST,
    );
  }
  const every = drawGrid(P, C, g, Q);
  planWalls(P, C);
  planDims(P, C, false);
  dimCuts(P, C, g, r, C.solid);
  if (first) {
    const q = world(g, [first[0][0], first[1][0]]),
      at = C.at(q);
    P.circle(...at, 0.8, 0.1, RED, RED);
    for (const k of offsets(r, q)) {
      const line = k.gap && measure(P, C.at(along(q, k.f.n, -k.gap)), at, k.gap, C.solid);
      if (line) C.solid.push(line);
    }
    C.solid.push(square(at, 1.2));
    callout(P, I, at, tr('MULA'), C.solid, RED);
  }
  C.solid.push(...P.boxes);
  planLetters(P, C);
  P.text(X0, Y0 + H - 1, '1:' + C.s, 2.8, { c: SOFT });
  info(P, r, g, X0 + W - SIDE + 8, Y0 + 2, every);
}
export function tileSheets(p) {
  const list = rooms(p)
      .map(r => ({ r, g: floorTiles(r) }))
      .filter(q => q.g),
    big = ({ r }) => Math.max(...r.inner.map(q => q[1])) - Math.min(...r.inner.map(q => q[1])) > 2400;
  return pairSheets(p, list, L => tr('Pelan jubin lantai: {0}', L.map(q => nameOf(q.r.name)).join(' & ')), tilePlan, big);
}
