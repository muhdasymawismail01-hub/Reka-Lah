// Keadaan app: projek semasa, pilihan, undur/buat semula dan simpanan automatik.
// Modul lain mengubah app.p kemudian memanggil commit(). app.js mengisi hook lukisan di bawah.
import * as M from './model.js';
import * as store from './store.js';
import { say } from './dom.js';
import { t } from './i18n.js';
import { cleanElec } from './wiring.js';

const MAX_UNDO = 80;
export const app = {
  p: null, sel: null, tool: 'pilih', view: 'pelan', issues: [], plan: null, view3d: null,
  refresh() {}, paint() {}, selected() {}, toolChanged() {},
};
let past = [], future = [], saved = '', warned = false, unsaved = false, queued = false, nudged = false;

export const savedText = () => saved;
export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;

export const isUnsaved = () => unsaved;
function persist() {
  unsaved = !store.writeProject(app.p.id, saved);
  document.body.classList.toggle('unsaved', unsaved);
  if (!unsaved || warned) return;
  warned = true;
  say(t('Simpanan automatik tak tersedia di sini. Simpan fail projek dari menu Projek.'), 6000);
}
export function commit() {
  cleanElec(app.p);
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
  persist();
  app.plan.stop();
  app.refresh();
}
export const undo = () => travel(past, future);
export const redo = () => travel(future, past);

export function openProject(p, isNew) {
  if (app.p && saved) persist();
  Object.assign(app, { p, sel: null });
  past = []; future = [];
  saved = JSON.stringify(p);
  if (isNew) persist();
  store.set('last', p.id);
  setTool('pilih');
  app.refresh();
}

/* ---------- pilihan ---------- */
export const roomAt = q => M.rooms(app.p).find(r => M.inside(q, r.poly));
const LIST = { item: p => p.items, wall: p => p.walls, open: p => p.openings, point: p => p.elec?.points || [] };
export const itemById = id => app.p.items.find(i => i.id === id);
export const selected = kind => {
  const s = app.sel;
  if (!s || (kind && s.kind !== kind)) return undefined;
  return s.kind === 'room' ? roomAt(s.at) : LIST[s.kind](app.p).find(q => q.id === s.id);
};
export const selectedId = kind => app.sel?.kind === kind ? app.sel.id : null;
export function select(s) {
  app.sel = s;
  app.selected();
}
export function setTool(tool) {
  if (app.tool === 'dinding' && tool !== 'dinding') app.plan.stop();
  if (app.tool === 'wiring' || tool === 'wiring') app.sel = null;
  app.tool = tool;
  app.toolChanged();
}

/* ---------- gerakkan barang ---------- */
export function dragItem(id, x, y, free, grab) {
  const it = itemById(id); if (!it) return;
  if (app.sel?.id !== id) app.sel = { kind: 'item', id };
  Object.assign(it, M.snapItem(app.p, it, x, y, free, grab));
  live();
}
// Kekunci anak panah yang ditahan jadi satu langkah undur: disimpan apabila kekunci dilepaskan.
export function nudge(dx, dy) {
  const it = selected('item');
  it.x += dx;
  it.y += dy;
  nudged = true;
  live();
}
export function settle() {
  if (!nudged) return;
  nudged = false;
  commit();
}
