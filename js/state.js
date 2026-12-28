// Keadaan app: projek semasa, pilihan, undur/buat semula dan simpanan automatik.
// Modul lain mengubah app.p kemudian memanggil commit(). app.js mengisi hook lukisan di bawah.
import * as M from './model.js';
import { defOf } from './catalog.js';
import * as store from './store.js';
import { say } from './dom.js';
import { t } from './i18n.js';
import { cleanElec } from './wiring.js';
import { keepPhotos, loadPhotos } from './photo-store.js';
import { cleanPipe } from './pipe.js';

const MAX_UNDO = 80;
export const app = {
  p: null, sel: null, many: false, tool: 'pilih', view: 'pelan', issues: [], plan: null, view3d: null,
  refresh() {}, paint() {}, selected() {}, toolChanged() {},
};
let past = [], future = [], saved = '', warned = false, textLost = false, photosLost = false, queued = false, nudged = false;

export const savedText = () => saved;
export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;

export const isUnsaved = () => textLost || photosLost;
function persist() {
  const pics = store.writePics((app.p.mats || []).map(m => m.id), M.picOf);
  textLost = !store.writeProject(app.p.id, saved) || !pics;
  showUnsaved();
  const { id } = app.p;
  keepPhotos(M.photoIds(app.p)).then(ok => {
    if (app.p.id !== id || photosLost === !ok) return;
    photosLost = !ok;
    showUnsaved();
  });
}
function showUnsaved() {
  const unsaved = isUnsaved();
  document.body.classList.toggle('unsaved', unsaved);
  if (!unsaved || warned) return;
  warned = true;
  say(t('Simpanan automatik tak tersedia di sini. Simpan fail projek dari menu Projek.'), 6000);
}
export function commit() {
  M.useMats(app.p.mats);
  cleanElec(app.p);
  cleanPipe(app.p);
  M.cleanShots(app.p);
  const now = JSON.stringify(app.p);
  if (now !== saved) {
    past.push(saved);
    if (past.length > MAX_UNDO) past.shift();
    future = [];
    saved = now;
    persist();
  }
  app.refresh();
}
// Semasa menyeret: lukis sahaja, tanpa simpan.
export function live() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    app.issues = M.issues(app.p);
    app.paint();
  });
}
function travel(from, to) {
  settle();
  if (!from.length) return;
  to.push(saved);
  saved = from.pop();
  app.p = JSON.parse(saved);
  M.useMats(app.p.mats);
  persist();
  app.plan.stop();
  app.refresh();
}
export const undo = () => travel(past, future);
export const redo = () => travel(future, past);

export function openProject(p, isNew) {
  if (app.p && saved) persist();
  M.useMats(p.mats);
  Object.assign(app, { p, sel: null });
  photosLost = false;
  loadPhotos(M.photoIds(p)).then(n => { if (n && app.p.id === p.id) app.refresh(); });
  past = []; future = [];
  saved = JSON.stringify(p);
  if (isNew) persist();
  store.set('last', p.id);
  setTool('pilih');
  app.refresh();
}

/* ---------- pilihan ---------- */
export const roomAt = q => M.rooms(app.p).find(r => M.inside(q, r.poly));
const LIST = { item: p => p.items, wall: p => p.walls, open: p => p.openings, point: p => p.elec?.points || [], pipe: p => p.pipe?.points || [] };
export const itemById = id => app.p.items.find(i => i.id === id);
export const selected = kind => {
  const s = app.sel;
  if (!s || (kind && s.kind !== kind)) return undefined;
  if (s.kind === 'many') return app.p.items.filter(i => s.ids.includes(i.id));
  return s.kind === 'room' ? roomAt(s.at) : LIST[s.kind](app.p).find(q => q.id === s.id);
};
export const selectedId = kind => app.sel?.kind === kind ? app.sel.id : null;
// Pilihan barang mengikut senarai id: tiada, satu, atau 'many' untuk dua ke atas.
export function selectItems(ids) {
  const there = ids.filter(itemById);
  select(there.length > 1 ? { kind: 'many', ids: there } : there.length ? { kind: 'item', id: there[0] } : null);
}
export const selectedIds = () => app.sel?.kind === 'many' ? app.sel.ids : app.sel?.kind === 'item' ? [app.sel.id] : [];
export function keepMany() { // yang sudah dibuang atau diundur keluar daripada pilihan
  const ids = app.sel.ids.filter(itemById);
  app.sel = ids.length > 1 ? { kind: 'many', ids } : ids.length ? { kind: 'item', id: ids[0] } : null;
}
export function toggleItem(id) {
  const ids = selectedIds();
  selectItems(ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]);
}
export function select(s) {
  app.sel = s;
  app.selected();
}
export function setTool(tool) {
  if (app.tool === 'dinding' && tool !== 'dinding') app.plan.stop();
  if ([app.tool, tool].some(q => q === 'wiring' || q === 'paip')) app.sel = null;
  app.tool = tool;
  app.many = false;
  app.toolChanged();
}

/* ---------- gerakkan barang ---------- */
// Lampu siling mengikut tinggi siling di tempat barunya.
function moveUnder(it, to) {
  const hung = defOf(it.type).z === 'top', was = hung && M.ceilingAt(app.p, [it.x, it.y]);
  Object.assign(it, to);
  if (hung) it.z = Math.max(0, it.z + M.ceilingAt(app.p, [it.x, it.y]) - was);
}
export function dragItem(id, x, y, free, grab) {
  const it = itemById(id); if (!it) return;
  if (app.sel?.id !== id) app.sel = { kind: 'item', id };
  moveUnder(it, M.snapItem(app.p, it, x, y, free, grab));
  live();
}
// Set barang bergerak sekali. was = kedudukan asal { id, x, y, rot }; lead = barang yang dipegang, melekat pada dinding seperti biasa.
export function dragMany(was, lead, x, y, free) {
  const it = itemById(lead), from = was.find(q => q.id === lead);
  if (!it || !from) return;
  const to = M.snapItem(app.p, { ...it, rot: from.rot }, x, y, free);
  const [dx, dy] = to.rot === from.rot ? [to.x - from.x, to.y - from.y] : [x - from.x, y - from.y].map(n => Math.round(n / 10) * 10);
  for (const q of was) { const one = itemById(q.id); if (one) moveUnder(one, { x: q.x + dx, y: q.y + dy }); }
  live();
}
// Kekunci anak panah yang ditahan jadi satu langkah undur: disimpan apabila kekunci dilepaskan.
export function nudge(dx, dy) {
  for (const it of selectedIds().map(itemById)) { it.x += dx; it.y += dy; }
  nudged = true;
  live();
}
export function settle() {
  if (!nudged) return;
  nudged = false;
  commit();
}
