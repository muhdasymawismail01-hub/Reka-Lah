// Mod pembentangan untuk client: skrin penuh, tanpa panel, sudut kamera tersimpan.
import { $, openSheet, presenting } from './dom.js';
import { t } from './i18n.js';
import { nameOf } from './catalog.js';
import { app } from './state.js';
import { ready3d, show } from './views.js';

let camera = 0;

export function drawTitles() {
  $('showName').textContent = nameOf(app.p.name);
  $('showClient').textContent = app.p.client ? t('Untuk {0}', nameOf(app.p.client)) : '';
}
function goCamera(index) {
  const cams = app.p.cams;
  if (!cams.length) return;
  camera = (index + cams.length) % cams.length;
  app.view3d.goCam(cams[camera]);
}
export const goCameraId = id => goCamera(app.p.cams.findIndex(c => c.id === id));

function setPresenting(on) {
  document.body.classList.toggle('show', on);
  drawTitles();
  app.sel = null;
  openSheet(null);
}
const fullscreen = async () => document.documentElement.requestFullscreen?.();

function startShow() {
  if (!ready3d()) return;
  setPresenting(true);
  show('3d');
  app.view3d.setClean(true);
  // tunggu kanvas mendapat saiz baru
  setTimeout(() => app.p.cams.length ? goCamera(0) : app.view3d.setMode('orbit'), 60);
  fullscreen().catch(() => {}); // boleh ditolak; pembentangan tetap jalan
}
export function endShow() {
  setPresenting(false);
  app.view3d?.setClean(false);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  app.refresh();
}
export function showKey(e) {
  const step = { PageDown: 1, ' ': 1, PageUp: -1 }[e.key];
  if (e.key === 'Escape') endShow();
  if (!step) return;
  e.preventDefault();
  goCamera(camera + step);
}
export function initShow() {
  $('present').onclick = startShow;
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && presenting()) endShow(); });
}
