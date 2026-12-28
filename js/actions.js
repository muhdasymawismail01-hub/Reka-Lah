// Tindakan pada barang, bukaan dan dinding yang dipilih.
import * as M from './model.js';
import { defOf } from './catalog.js';
import { openSheet } from './dom.js';
import { DOORS } from './doors.js';
import { app, commit, selected, selectItems, setTool, roomAt } from './state.js';
import { show } from './views.js';
import { wiring } from './wiring-host.js';
import { pipes } from './pipe-host.js';

const spiral = ([x, y]) => Array.from({ length: 90 }, (_, i) => {
  const a = i * 2.4, k = 190 * Math.sqrt(i);
  return [x + Math.cos(a) * k, y + Math.sin(a) * k];
});
function alongWalls(room, it) {
  const out = [];
  for (const f of room.faces) {
    for (let s = it.w / 2; s <= f.len - it.w / 2; s += 200) out.push(M.along(M.along(f.p, f.d, s), f.n, it.d / 2));
  }
  return out;
}
// Tempat kosong pertama: sepanjang dinding untuk barang dinding, sekitar tengah untuk yang lain.
function freeSpot(it, room) {
  const { p } = app, centre = room ? room.c : app.plan.center().map(Math.round);
  const spots = defOf(it.type).wall && room ? alongWalls(room, it) : spiral(centre), test = { ...p, items: [...p.items, it] };
  for (const c of spots) {
    if (room && !M.inside(c, room.inner)) continue;
    Object.assign(it, M.snapItem(p, it, ...c));
    if (!M.issues(test, it.id).length) return [it.x, it.y];
  }
  return centre;
}
export function addItem(type, at) {
  if (app.view === 'lukisan') show('pelan');
  if (app.tool !== 'pilih') setTool('pilih');
  const { p } = app, room = (app.sel?.kind === 'room' && roomAt(app.sel.at)) || M.rooms(p)[0], it = M.newItem(p, type, 0, 0);
  Object.assign(it, M.snapItem(p, it, ...(at || freeSpot(it, room))));
  if (defOf(type).z === 'top') it.z = Math.max(0, it.z + M.ceilingAt(p, [it.x, it.y]) - p.height); // di bawah siling yang diturunkan
  addSelected(it);
  openSheet(null);
}
function addSelected(it) {
  app.p.items.push(it);
  app.sel = { kind: 'item', id: it.id };
  commit();
}

// Di sebelah barang asal kalau muat, kalau tidak di hadapan atau belakangnya; mesti dalam bilik yang sama.
export function duplicate() {
  if (app.sel?.kind === 'many') return duplicateMany();
  const { p } = app, it = selected('item'), copy = { ...M.clone(it), id: M.uid() }, test = { ...p, items: [...p.items, copy] };
  const room = M.rooms(p).find(q => M.inside([it.x, it.y], q.inner));
  const place = q => { [copy.x, copy.y] = M.round(q); };
  const fits = offset => {
    place(M.toWorld(it, ...offset));
    return (!room || M.inside([copy.x, copy.y], room.inner)) && !M.issues(test, copy.id).length;
  };
  if (![[it.w, 0], [-it.w, 0], [0, it.d], [0, -it.d]].some(fits)) place([it.x + 100, it.y + 100]);
  addSelected(copy);
}

// Salinan set diletak di sebelah kanan set asal, atau di bawahnya kalau tidak muat.
function duplicateMany() {
  const { p } = app, set = selected('many'), copies = set.map(i => ({ ...M.clone(i), id: M.uid() })), ids = copies.map(i => i.id);
  const B = M.bounds(set.flatMap(M.corners)), w = Math.ceil(B.x1 - B.x0), d = Math.ceil(B.y1 - B.y0), R = M.rooms(p);
  const place = ([dx, dy]) => copies.forEach((c, i) => { c.x = set[i].x + dx; c.y = set[i].y + dy; });
  const fits = by => {
    place(by);
    const test = { ...p, items: [...p.items, ...copies] };
    return (!R.length || copies.every(c => R.some(r => M.inside([c.x, c.y], r.inner)))) && !M.issues(test).some(q => q.ids.some(id => ids.includes(id)));
  };
  if (![[w + 50, 0], [-w - 50, 0], [0, d + 50], [0, -d - 50]].some(fits)) place([200, 200]);
  p.items.push(...copies);
  selectItems(ids);
  commit();
}
function rotateMany() { // pusing keseluruhan set pada tengahnya
  const set = selected('many'), B = M.bounds(set.flatMap(M.corners)), cx = (B.x0 + B.x1) / 2, cy = (B.y0 + B.y1) / 2;
  for (const i of set) Object.assign(i, { x: Math.round(cx - (i.y - cy)), y: Math.round(cy + (i.x - cx)), rot: (i.rot + 90) % 360 });
  commit();
}

export function rotate() {
  if (app.sel?.kind === 'many') return rotateMany();
  const it = selected('item'), gaps = M.wallGaps(app.p, it);
  it.rot = (it.rot + 90) % 360;
  M.keepIn(app.p, it, gaps);
  commit();
}

export function remove() {
  const { p, sel } = app;
  if (!sel || sel.kind === 'room') return;
  if (sel.kind === 'point') return wiring.remove();
  if (sel.kind === 'pipe') return pipes.remove();
  if (sel.kind === 'many') p.items = p.items.filter(i => !sel.ids.includes(i.id));
  if (sel.kind === 'item') p.items = p.items.filter(i => i.id !== sel.id);
  if (sel.kind === 'open') p.openings = p.openings.filter(o => o.id !== sel.id);
  if (sel.kind === 'wall') M.removeWall(p, sel.id);
  app.sel = null;
  commit();
}
// Tukar nilai ya/tidak pada bukaan: 'flip' (engsel) atau 'swing' (arah buka).
export function toggleOpening(key) {
  const o = selected('open');
  o[key] = !o[key];
  commit();
}
export function setDoor(style) {
  const o = selected('open');
  if (style === 'ayun') delete o.style;
  else if (DOORS.some(d => d.id === style)) o.style = style;
  if (style === 'gelangsar' && o.w <= 1000) o.w = 1800; // pintu gelangsar biasa; clampOpening mengecilkannya kalau dinding pendek
  M.clampOpening(app.p, o);
  commit();
}
export function toggleLight() {
  app.p.light = app.p.light === 'malam' ? 'siang' : 'malam';
  commit();
}
