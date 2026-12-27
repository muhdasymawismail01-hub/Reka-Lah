// Tetingkap render realistik: mula, kemajuan, henti dan simpan. Enjinnya (render.js) dimuat hanya apabila diperlukan.
import { esc, say } from './dom.js';
import { t, addEN } from './i18n.js';
import { nameOf } from './catalog.js';
import { app } from './state.js';
import { saveFile } from './save.js';

addEN({
  'Menyediakan render…': 'Preparing the render…',
  '{0}% siap. Gambar semakin jelas; anda boleh simpan bila-bila masa.': '{0}% done. The picture keeps getting clearer; you can save it at any time.',
  'Siap. Simpan gambar ini untuk client.': 'Done. Save this picture for your client.',
  'Kualiti tinggi': 'High quality', 'Kualiti tinggi mengambil masa lebih lama.': 'High quality takes longer.',
  'Render gagal: {0}': 'Render failed: {0}',
});

const WIDTH = { cepat: 1280, tinggi: 1920 };
let dialog, job = null; // job: { quality, abort, control }

const $r = name => dialog.querySelector(`[data-r="${name}"]`);

function build() {
  dialog = document.createElement('dialog');
  dialog.id = 'render';
  document.body.append(dialog);
  dialog.addEventListener('close', () => { stop(); app.view3d.setActive(app.view === '3d'); });
  dialog.addEventListener('click', e => {
    const action = e.target.closest('button')?.dataset.r;
    if (action === 'close') dialog.close();
    if (action === 'high') start('tinggi');
    if (action === 'save') save();
  });
}
function draw() {
  dialog.innerHTML = `<h2 tabindex="-1" autofocus>${t('Render realistik')}</h2><div class="picture" data-r="picture"></div>`
    + `<progress data-r="bar" max="1" value="0" aria-label="${t('Render realistik')}"></progress><p class="note" data-r="status" role="status"></p>`
    + `<div class="row"><button class="btn pri" data-r="save" disabled>${t('Simpan gambar')}</button>`
    + `<button class="btn" data-r="high" title="${t('Kualiti tinggi mengambil masa lebih lama.')}">${t('Kualiti tinggi')}</button>`
    + `<button class="btn" data-r="close">${t('Tutup')}</button></div>`;
}
const status = text => { $r('status').innerHTML = esc(text); };

function stop() {
  job?.abort.abort();
  job?.control?.stop();
  job = null;
}
function progress(done, target) {
  $r('bar').value = done / target;
  $r('save').disabled = false;
  if (done >= target) status(t('Siap. Simpan gambar ini untuk client.'));
  else status(t('{0}% siap. Gambar semakin jelas; anda boleh simpan bila-bila masa.', Math.floor(done / target * 100)));
}
function failed(error) {
  status(t('Render gagal: {0}', error.message));
  $r('save').disabled = true;
}
async function start(quality) {
  stop();
  const mine = job = { quality, abort: new AbortController(), control: null }, current = () => job === mine;
  const view = document.getElementById('three'), width = WIDTH[quality];
  const ratio = view.clientHeight / view.clientWidth;
  $r('picture').replaceChildren();
  $r('bar').value = 0;
  $r('save').disabled = true;
  $r('high').hidden = quality === 'tinggi';
  status(t('Menyediakan render…'));
  try {
    const { supported, startRender } = await import('./render.js');
    const able = supported();
    if (able !== true) throw new Error(able);
    if (!current()) return;
    const control = await startRender({
      ...app.view3d.renderInputs(), width: ratio > 1 ? width / ratio : width, height: ratio > 1 ? width : width * ratio, quality,
      signal: mine.abort.signal,
      onStage: text => current() && status(text),
      onProgress: (n, target) => current() && progress(n, target),
      onError: e => current() && failed(e),
    });
    if (!current()) return control.stop();
    mine.control = control;
    $r('picture').append(control.canvas);
  } catch (e) {
    if (e.name !== 'AbortError' && current()) failed(e);
  }
}
async function save() {
  if (!job?.control) return;
  try { await saveFile(nameOf(app.p.name) + ' - render.png', await job.control.blob()); } catch (e) { say(e.message, 6000); }
}

export function openRender() {
  if (!app.view3d) return;
  if (!dialog) build();
  draw();
  dialog.showModal();
  app.view3d.setActive(false); // semua kuasa kad grafik untuk render
  start('cepat');
}
