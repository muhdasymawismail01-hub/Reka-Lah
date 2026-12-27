// Tindakan pada barang, bukaan dan dinding yang dipilih.
import * as M from './model.js';
import { defOf } from './catalog.js';
import { openSheet } from './dom.js';
import { app, commit, selected, setTool, roomAt } from './state.js';
import { show } from './views.js';
import { removePoint } from './wiring-host.js';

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

export function rotate() {
  const it = selected('item'), gaps = M.wallGaps(app.p, it);
  it.rot = (it.rot + 90) % 360;
  M.keepIn(app.p, it, gaps);
  commit();
}

export function remove() {
  const { p, sel } = app;
  if (!sel || sel.kind === 'room') return;
  if (sel.kind === 'point') return removePoint();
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
export function toggleLight() {
  app.p.light = app.p.light === 'malam' ? 'siang' : 'malam';
  commit();
}
