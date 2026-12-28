// Penyelaras: menyambung keadaan, paparan, butang dan papan kekunci. Logik sebenar ada dalam modul masing-masing.
import './ui-text.js';
import * as M from './model.js';
import { $, isTyping, openSheet, presenting, toggleSheet } from './dom.js';
import { nameOf } from './catalog.js';
import { setLang, getLang, applyDOM } from './i18n.js';
import { shotsDialog } from './shots-ui.js';
import { matsDialog } from './mats-ui.js';
import { UNITS, getUnit, setUnit, unitName } from './units.js';
import * as store from './store.js';
import * as state from './state.js';
import { createPlan } from './plan.js';
import { drawTools, drawHint, redrawHint, drawQuick, drawCams, showTyped } from './bars.js';
import { show, isView, drawSheets } from './views.js';
import { changeSkin, drawPanel, initPanel, setCeil, setColour, setFloor, setSkinKind } from './panels.js';
import { drawCatalogue, initCatalogue, wasDropped } from './catalogue-ui.js';
import { addItem, duplicate, rotate, remove, setDoor, toggleOpening, toggleLight } from './actions.js';
import { cameraDialog, helpDialog, saveCamera, initDialogs, redrawDialog } from './dialogs.js';
import { endShow, showKey, goCameraId, drawTitles, initShow } from './present.js';
import { savePDF, savePhoto } from './save.js';
import { openRender } from './render-ui.js';
import { createGuide } from './guide.js';
import { drawXray } from './point-host.js';
import { wiring } from './wiring-host.js';
import { pipes } from './pipe-host.js';

const { app, commit, select, selected, setTool, undo, redo } = state;
const guide = createGuide({ show });

/* ---------- lukis semula ---------- */
app.paint = () => {
  if (app.view === 'pelan') app.plan.render();
  if (app.view === '3d') app.view3d?.update(app.p, state.selectedIds());
};
app.refresh = () => {
  app.issues = M.issues(app.p);
  if (app.sel?.kind === 'many') state.keepMany();
  if (!selected()) app.sel = null; // yang dipilih mungkin sudah dibuang atau diundur
  document.body.classList.toggle('dark', app.p.light === 'malam');
  $('projName').textContent = nameOf(app.p.name);
  $('undo').disabled = !state.canUndo();
  $('redo').disabled = !state.canRedo();
  app.paint();
  drawPanel();
  drawQuick();
  drawCams();
  drawTools();
  drawXray();
  if (app.view === 'lukisan') drawSheets();
};
app.selected = () => {
  app.paint();
  drawPanel();
  drawQuick();
};
app.toolChanged = () => {
  wiring.reset();
  pipes.reset();
  drawTools();
  drawHint();
  app.plan.render();
  drawPanel();
  drawQuick();
};

/* ---------- butang ---------- */
const ACTIONS = {
  fit: () => app.plan.fit(), in: () => app.plan.zoom(.8), out: () => app.plan.zoom(1.25),
  orbit() { app.view3d.setMode('orbit'); app.view3d.frame(); }, jalan: () => app.view3d.setMode('jalan'),
  light: toggleLight, cam: saveCamera, camEdit: cameraDialog, mats: matsDialog, photo: savePhoto, render: openRender, xray: wiring.toggleXray, xrayPipe: pipes.toggleXray, pdf: savePDF, exit: endShow,
  many() { app.many = !app.many; drawTools(); drawHint(); },
  rot: rotate, dup: duplicate, del: remove, edit: () => openSheet('props'),
  flip: () => toggleOpening('flip'), swing: () => toggleOpening('swing'),
  wreset() { delete selected('wall').color; commit(); },
  bayadd() { selected('item').bays.push({ k: 'pintu', n: 1, m: 1, w: 0 }); commit(); },
};
function drawTyped() {
  app.plan.line($('len').value);
  drawHint();
}
// Butang mengisytiharkan tindakannya dengan data-*; kunci pertama yang sepadan dijalankan.
const CLICK = {
  view: show,
  do: v => v.startsWith('tool:') ? setTool(v.slice(5)) : ACTIONS[v]?.(),
  help: helpDialog,
  guideStart() { $('dlg').close(); guide.start(); },
  shut: () => openSheet(null),
  sheet: toggleSheet,
  shots: shotsDialog,
  cam: goCameraId,
  fin: v => setColour('fin', v), wc: v => setColour('wc', v), wone: v => setColour('wone', v),
  door: setDoor,
  style(v) { selected('item').style = +v; commit(); },
  grip(v) { selected('item').grip = v; commit(); },
  gripc(v) { selected('item').gripc = v; commit(); },
  floor: setFloor,
  tile(v) { const r = selected('room'); M.setRoom(app.p, r, { tile: { ...M.floorTiles(r).tile, start: v } }); commit(); },
  ceil(k) { setCeil(selected('room'), { k }); commit(); },
  cove(v) { setCeil(selected('room'), { cove: v === '1' }); commit(); },
  skin: setSkinKind,
  skstart(v) { const [label, start] = v.split(':'); changeSkin(label, { start }); },
  skc: (color, b) => changeSkin(b.closest('[data-face]').dataset.face, { color }),
  issue: id => select({ kind: state.itemById(id) ? 'item' : 'open', id }),
  unit: changeUnit,
  baydel(i) { selected('item').bays.splice(+i, 1); commit(); },
  add(type) { if (!wasDropped()) addItem(type); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'lenGo') return drawTyped();
  const key = Object.keys(CLICK).find(k => k in b.dataset);
  if (key) CLICK[key](b.dataset[key], b);
});
$('undo').onclick = undo;
$('redo').onclick = redo;
$('hint').addEventListener('keydown', e => {
  if (e.target.id !== 'len') return;
  if (e.key === 'Enter') app.plan.line(e.target.value);
  if (e.key === 'Escape') {
    e.stopPropagation(); // kalau tidak, alat Dinding turut ditutup
    app.plan.stop();
    app.plan.focus();
  }
});
$('plan').addEventListener('pointerup', () => setTimeout(drawHint));
$('three').addEventListener('pointerup', () => { // petunjuk berjalan cukup sekali
  if (app.view3d?.mode !== 'jalan' || store.get('walked')) return;
  store.set('walked', '1');
  setTimeout(drawHint, 4000);
});

/* ---------- papan kekunci ---------- */
function escape() {
  if (app.plan.drawing) app.plan.stop();
  else if (app.tool !== 'pilih' || app.many) setTool('pilih');
  else select(null);
}
function shortcut(e, key) { // dengan Ctrl atau Cmd
  const run = { z: e.shiftKey ? redo : undo, y: redo, d: ['item', 'many'].includes(app.sel?.kind) && duplicate, a: app.view === 'pelan' && (() => state.selectItems(app.p.items.map(i => i.id))) }[key];
  if (!run) return;
  e.preventDefault();
  run();
}
const ARROW = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  if (presenting()) return showKey(e);
  if (isTyping()) return;
  const key = e.key.toLowerCase(), item = ['item', 'many'].includes(app.sel?.kind), walking = app.view === '3d' && app.view3d?.mode === 'jalan';
  if (e.ctrlKey || e.metaKey) return shortcut(e, key);
  if (wiring.key(e) || pipes.key(e)) return e.preventDefault();
  if (key === 'escape') return escape();
  if (app.view === 'lukisan') return;
  if (key === 'delete' || (key === 'backspace' && app.tool === 'pilih')) return remove();
  if (key === 'r' && item) return rotate();
  if (ARROW[e.key] && item && !walking) {
    e.preventDefault();
    state.nudge(...ARROW[e.key].map(n => n * (e.shiftKey ? 100 : 10)));
  }
});
addEventListener('keyup', state.settle);
addEventListener('blur', state.settle);
addEventListener('pagehide', () => { // medan yang belum disahkan turut disimpan
  document.activeElement?.blur?.();
  if (app.p) commit();
});

/* ---------- bahasa ---------- */
// Tukar di tempat: projek, undur, pilihan dan lukisan dinding yang belum siap tidak disentuh.
$('lang').onclick = () => {
  state.settle();
  setLang(getLang() === 'en' ? 'ms' : 'en');
  store.set('lang', getLang());
  applyDOM();
  drawUnit();
  drawCatalogue();
  drawTitles();
  app.refresh();
  redrawHint();
  redrawDialog();
};

/* ---------- unit ---------- */
const nextUnit = () => UNITS[(UNITS.indexOf(getUnit()) + 1) % UNITS.length];
function drawUnit() { $('unit').textContent = unitName(); }
// Hanya paparan berubah; projek kekal dalam mm. 'next' = butang di bar atas.
function changeUnit(u) {
  state.settle();
  setUnit(u === 'next' ? nextUnit() : u);
  store.set('unit', getUnit());
  drawUnit();
  drawCatalogue();
  app.plan.clearTyped();
  $('hint').textContent = '';
  app.refresh();
  drawHint();
}

/* ---------- mula ---------- */
function lastProject(handed) {
  for (const text of [handed, store.readProject(store.get('last'))]) {
    if (text) try { return M.parseProject(text); } catch { /* cuba sumber seterusnya */ }
  }
  return null;
}
function start(data) { // data = keadaan daripada versi sebelumnya di claude.ai, jika ada
  setLang(data?.lang || store.get('lang'));
  applyDOM();
  setUnit(data?.unit || store.get('unit'));
  drawUnit();
  M.picSource(store.readPic);
  app.p = lastProject(data?.p);
  const isNew = !app.p;
  app.p ||= M.sampleProject();
  app.plan = createPlan($('plan'), v => { showTyped(v); drawHint(); });
  for (const q of [wiring, pipes]) q.init(() => { drawHint(); drawPanel(); });
  $('load').remove();
  initPanel(); initDialogs(); initCatalogue(); initShow();
  state.openProject(app.p, isNew);
  const view = data?.view || store.get('view');
  show(isView(view) ? view : '3d');
  drawCatalogue();
  guide.startOnce();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ p: JSON.stringify(state.isUnsaved() ? M.withPhotos(M.withPics(app.p)) : M.withPics(app.p)), view: app.view, lang: getLang(), unit: getUnit() }));
if (hot?.ready) hot.ready(start);
else start(hot?.data);
