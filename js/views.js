// Tukar antara Pelan, 3D dan Lukisan.
import { $, say } from './dom.js';
import { t, locale } from './i18n.js';
import { app, commit, select, dragItem, setTool } from './state.js';
import { createView } from './scene.js';
import { sheets, toSVG } from './drawings.js';
import { drawTools, drawHint } from './bars.js';
import * as store from './store.js';

const PANE = { pelan: 'plan', '3d': 'three', lukisan: 'sheets' };

// Bina paparan 3D kali pertama diperlukan. Pulang null kalau WebGL tiada.
export function ready3d() {
  if (app.view3d) return app.view3d;
  try {
    app.view3d = createView($('three'), {
      select: id => select(id ? { kind: 'item', id } : null), drag: dragItem, end: commit, mode() { drawTools(); drawHint(); },
    });
  } catch (e) {
    console.error(e);
    say(t('3D perlukan WebGL. Cuba browser lain atau hidupkan "hardware acceleration".'), 7000);
  }
  return app.view3d;
}

export function show(view) {
  if (view === '3d' && !ready3d()) {
    if (document.querySelector('.view.on')) return;
    view = 'pelan';
  }
  if (app.tool !== 'pilih') setTool('pilih');
  app.view = view;
  store.set('view', view);
  for (const [k, id] of Object.entries(PANE)) $(id).classList.toggle('on', k === view);
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-selected', b.dataset.view === view));
  app.view3d?.setActive(view === '3d');
  app.refresh();
  drawHint();
}
export const isView = v => Object.hasOwn(PANE, v ?? '');

export function currentSheets() {
  const today = new Date().toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
  return sheets(app.p, today);
}
export function drawSheets() {
  const pages = currentSheets().map(s => `<figure>${toSVG(s)}</figure>`).join('');
  $('sheets').innerHTML = pages || `<p>${t('Belum ada lukisan. Lukis bilik di Pelan dahulu.')}</p>`;
}
