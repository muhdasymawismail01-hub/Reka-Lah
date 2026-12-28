// Lukisan SVG bagi pelan. Setiap fungsi menerima keadaan paparan `c` dan memulangkan teks SVG.
// c: { p, sel, tool, bad, rooms, x, y, s, w, h, finger, from, cur, path, ceiling }; s = mm bagi setiap piksel.
import * as M from './model.js';
import { esc } from './dom.js';
import { t } from './i18n.js';
import { doorLines, isDoor, swings } from './doors.js';
import { len, lenUnit, area } from './units.js';
import { matOf } from './mats.js';
import { defOf, symbol, finishOf, nameOf } from './catalog.js';

const points = a => a.map(q => q.map(n => +n.toFixed(1)).join()).join(' ');
const poly = (P, attrs = '') => `<polygon ${attrs} points="${points(P)}"/>`;
const circle = (q, r, attrs) => `<circle ${attrs} cx="${q[0]}" cy="${q[1]}" r="${r}"/>`;
const segment = (a, b, attrs = '') => `<line ${attrs} x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
const middle = (a, b) => M.along(a, M.sub(b, a), .5);
const byId = (list, id) => list.find(q => q.id === id);
const isOn = (c, id) => c.sel?.id === id || c.sel?.ids?.includes(id) ? ' on' : '';
function label(c, [x, y], text, cls, turn = 0) {
  const place = `translate(${x} ${y}) rotate(${turn}) scale(${c.s})`;
  return `<text class="${cls}" transform="${place}" text-anchor="middle" dy=".35em">${esc(text)}</text>`;
}
// Sasaran besar untuk jari sahaja; dengan tetikus ia akan menghalang barang kecil di sebelah.
const touchTarget = (c, q, data) => c.finger ? circle(q, 22 * c.s, `class="pick" fill="transparent" ${data}`) : '';
const handle = (c, q, cls, data) => circle(q, 9 * c.s, `class="${cls}" ${data}`) + touchTarget(c, q, data);

function grid(c) {
  const g = c.s > 25 ? 1000 : c.s > 6 ? 500 : 100;
  return `<defs><pattern id="gr" width="${g}" height="${g}" patternUnits="userSpaceOnUse">`
    + `<path class="grid" d="M${g} 0H0V${g}"/></pattern></defs>`
    + `<rect x="${c.x}" y="${c.y}" width="${c.w * c.s}" height="${c.h * c.s}" fill="url(#gr)"/>`;
}
function room(c, r, i) {
  const on = c.sel?.kind === 'room' && M.inside(c.sel.at, r.poly);
  const own = matOf(r.floor), fill = own ? ` style="fill:${own.hex};fill-opacity:.55"` : '';
  return poly(r.inner, `class="room f-${r.floor}${on ? ' on' : ''}" data-room="${i}"${fill}`);
}

/* ---------- barang ---------- */
const SHAPE = {
  r: ([x, y, w, h], fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${fill}/>`,
  c: ([x, y, r], fill) => circle([x, y], r, fill),
  p: ([P], fill) => poly(P, fill),
  l: ([x1, y1, x2, y2]) => segment([x1, y1], [x2, y2]),
};
function item(c, it) {
  const def = defOf(it.type), grab = Math.max(it.d, 160), fill = `fill="${finishOf(it.color).hex}" fill-opacity="${def.flat ? .35 : .55}"`;
  const shapes = symbol(it).map(([k, ...a], i) => SHAPE[k](a, i ? 'fill="none"' : fill));
  return `<g class="it${isOn(c, it.id)}${c.bad.has(it.id) ? ' bad' : ''}${def.hang ? ' hang' : ''}" data-item="${esc(it.id)}"`
    + ` transform="translate(${it.x} ${it.y}) rotate(${it.rot})">`
    + `<rect class="grab" x="${-it.w / 2}" y="${-grab / 2}" width="${it.w}" height="${grab}"/>${shapes.join('')}</g>`;
}
const drawOrder = (a, b) => (defOf(b.type).flat || 0) - (defOf(a.type).flat || 0) || a.z - b.z;

/* ---------- dinding dan bukaan ---------- */
// place(u, k): titik u mm dari hujung a, k mm ke tepi dari garis tengah.
const placer = w => { const d = M.wallDir(w), n = [-d[1], d[0]]; return (u, k) => M.along(M.along(w.a, d, u), n, k); };
const band = (place, a, b, half) => [place(a, -half), place(b, -half), place(b, half), place(a, half)];
function wall(c, w) {
  const place = placer(w), L = M.wallLen(w), half = w.t / 2;
  const joint = q => c.p.walls.some(z => z !== w && [z.a, z.b].some(m => M.dist(m, q) < 2)) ? half : 0; // tutup celah di bucu
  return `<g data-wall="${esc(w.id)}" class="wall${isOn(c, w.id)}">` + poly(band(place, 0, L, half + 6 * c.s), 'class="hit"')
    + poly(band(place, -joint(w.a), L + joint(w.b), half)) + '</g>'
    + c.p.openings.filter(o => o.wall === w.id).map(o => opening(c, o, place, half)).join('');
}
function opening(c, o, place, half) {
  const a = o.pos - o.w / 2, b = o.pos + o.w / 2;
  const lines = () => doorLines(o, half).map(L => `<path d="M${L.map(q => place(...q)).join('L')}"/>`).join('');
  const inner = !isDoor(o) ? segment(place(a, 0), place(b, 0)) : swings(o) ? doorSwing(o, place, half, a, b) : lines();
  return `<g data-open="${esc(o.id)}" class="open${isOn(c, o.id)}${c.bad.has(o.id) ? ' bad' : ''}">` + poly(band(place, a, b, half + 6 * c.s), 'class="hit"')
    + poly(band(place, a, b, half), 'class="gap"') + inner + '</g>';
}
function doorSwing(o, place, half, a, b) {
  const side = o.swing ? -1 : 1, hinge = o.flip ? b : a, dir = o.flip ? -1 : 1;
  const leaf = `M${place(hinge, side * half)}L${place(hinge, side * (half + o.w))}`;
  return `<path d="${leaf}A${o.w} ${o.w} 0 0 ${dir * side > 0 ? 0 : 1} ${place(hinge + dir * o.w, side * half)}"/>`;
}

/* ---------- ukuran dan nama bilik ---------- */
const shared = (rooms, r, f) => rooms.some(q => q !== r && q.faces.some(k => k.walls.some(w => f.walls.includes(w))));
function dimension(c, f) {
  const off = byId(c.p.walls, f.walls[0]).t + 20 * c.s, a = M.along(f.p, f.n, -off), b = M.along(f.q, f.n, -off);
  const tick = q => `M${M.along(q, f.n, -4 * c.s)}L${M.along(q, f.n, 4 * c.s)}`, turn = Math.atan2(f.d[1], f.d[0]) * 180 / Math.PI;
  const text = len(f.len), upright = turn > 90.1 || turn < -89.9 ? turn + 180 : turn;
  return `<path class="dim" d="M${a}L${b}${tick(a)}${tick(b)}"/>`
    + (f.len / c.s > text.length * 7 + 6 ? label(c, M.along(middle(a, b), f.n, -10 * c.s), text, 'dimt', upright) : '');
}
// Tempat kosong paling dekat dengan tengah bilik supaya nama tidak menutup perabot.
function freeSpot(c, r) {
  const { s } = c, half = Math.max(56, nameOf(r.name).length * 8.5) / 2 * s, { x0, x1, y0, y1 } = M.bounds(r.inner);
  const points = c.ceiling.map(({ x, y }) => ({ x, y, w: 30 * s, d: 50 * s, rot: 0 })); // titik siling dan tagnya
  const blocks = [...c.p.items.filter(i => !defOf(i.type).flat), ...points].map(M.corners);
  const free = ([x, y]) => {
    const box = [[x - half, y - 10 * s], [x + half, y - 10 * s], [x + half, y + 26 * s], [x - half, y + 26 * s]];
    return box.every(q => M.inside(q, r.inner)) && !blocks.some(b => M.sat(box, b));
  };
  if (free(r.c)) return r.c;
  let best = r.c, far = Infinity;
  for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) {
    const q = [x0 + (x1 - x0) / 24 * i, y0 + (y1 - y0) / 24 * j], d = M.dist(q, r.c);
    if (d < far && free(q)) { far = d; best = q; }
  }
  return best;
}
function roomName(c, r) {
  if (Math.sqrt(r.area) / c.s <= 90) return '';
  const [x, y] = freeSpot(c, r);
  return label(c, [x, y], nameOf(r.name), 'rn') + label(c, [x, y + 17 * c.s], area(r.area), 'ra');
}

/* ---------- pilihan ---------- */
function gapLine(c, it, { f, gap }) {
  const centre = [it.x, it.y], a = M.along(centre, f.n, -M.dot(M.sub(centre, f.p), f.n)), b = M.along(a, f.n, gap), [x, y] = middle(a, b);
  const text = len(gap), chars = text.length;
  const tag = `<g transform="translate(${x} ${y}) scale(${c.s})">`
    + `<rect class="tagb" x="${-4 - chars * 3.7}" y="-9" width="${8 + chars * 7.4}" height="18" rx="3"/>`
    + `<text class="tagt" text-anchor="middle" dy=".35em">${esc(text)}</text></g>`;
  return `<path class="gapl" d="M${a}L${b}"/>` + (gap / c.s > 16 ? tag : '');
}
const marquee = ({ marquee: m }) => m ? poly([m[0], [m[1][0], m[0][1]], m[1], [m[0][0], m[1][1]]], 'class="selbox marquee"') : '';
function selection(c) {
  if (c.sel?.kind === 'many') return c.p.items.filter(i => c.sel.ids.includes(i.id)).map(i => poly(M.corners(i), 'class="selbox"')).join('');
  const kind = c.sel?.kind, q = byId({ item: c.p.items, wall: c.p.walls }[kind] || [], c.sel?.id);
  if (!q) return '';
  if (kind === 'wall') return ['a', 'b'].map(end => handle(c, q[end], 'node', `data-node="${end}"`)).join('');
  const top = M.toWorld(q, 0, -q.d / 2), knob = M.toWorld(q, 0, -q.d / 2 - 26 * c.s);
  return poly(M.corners(q), 'class="selbox"') + M.wallGaps(c.p, q).filter(g => g.gap > 15).map(g => gapLine(c, q, g)).join('')
    + `<path class="gapl" d="M${top}L${knob}"/>` + handle(c, knob, 'rot', 'data-rot="1"');
}

/* ---------- melukis dinding ---------- */
function wallTool(c) {
  const dots = c.p.walls.flatMap(w => [w.a, w.b]).map(q => circle(q, 4 * c.s, 'class="dot"')).join('');
  return dots + (c.cur ? circle(c.cur, 5 * c.s, 'class="rot"') : '') + (c.from && c.cur ? ghostWall(c) : '');
}
function ghostWall(c) {
  const next = M.dist(c.from, c.cur) > 100 && M.pathTo(c.p, c.path, c.cur), [a, b] = next ? [next.from, next.to] : [c.from, c.cur];
  const [x, y] = middle(a, b), text = () => label(c, [x, y - 18 * c.s], t('{0} dalaman', lenUnit(next.inner)), 'live');
  return segment(a, b, 'class="ghost" stroke-width="100"') + (next?.inner > 50 ? text() : '');
}

export function drawPlan(c) {
  const each = (list, draw) => list.map((q, i) => draw(c, q, i)).join('');
  const outer = c.rooms.flatMap(r => r.faces.filter(f => !shared(c.rooms, r, f)));
  return grid(c) + each(c.rooms, room) + each([...c.p.items].sort(drawOrder), item) + each(c.p.walls, wall) + each(outer, dimension)
    + each(c.rooms, roomName) + selection(c) + marquee(c) + (c.tool === 'dinding' ? wallTool(c) : '');
}
