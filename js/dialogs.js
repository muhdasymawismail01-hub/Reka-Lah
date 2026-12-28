// Dialog projek dan dialog sudut kamera.
import * as M from './model.js';
import { $, esc, say } from './dom.js';
import { t, locale } from './i18n.js';
import { nameOf } from './catalog.js';
import { app, commit, openProject, setTool, isUnsaved, savedText } from './state.js';
import { show } from './views.js';
import { saveProject } from './save.js';
import { lengthField, limit, typedName } from './panels.js';
import { getUnit, readField, stepField, unitName } from './units.js';
import * as store from './store.js';
import { sweepPhotos } from './photo-store.js';
import { helpHTML } from './guide.js';

const MAX_FILE = 5e7; // bait
let extra = {}, changed = () => {}, build = null; // pembina dialog yang sedang dibuka

// Fokus pada tajuk, bukan medan pertama, supaya papan kekunci tablet tidak terbuka.
export const heading = text => `<h2 tabindex="-1" autofocus style="outline:0">${text}</h2>`;
export const btn = (attr, label, cls = 'btn') => `<button class="${cls}" ${attr}>${label}</button>`;
export const note = text => `<p class="note">${text}</p>`;
export const row = (...buttons) => `<div class="row">${buttons.join('')}</div>`;

// Tindakan yang membuang: butang perlu ditekan sekali lagi untuk mengesahkan.
export const sureFirst = act => (value, button) => {
  if (button.dataset.sure) return act(value);
  button.dataset.sure = 1;
  button.textContent = t('Pasti buang?');
};
export function openDialog(builder, clicks = {}, change = () => {}) { // tindakan butang dan medan milik dialog ini
  build = builder;
  extra = clicks;
  changed = change;
  $('dlg').innerHTML = build();
  if (!$('dlg').open) $('dlg').showModal();
}
export function redrawDialog() { if ($('dlg').open) $('dlg').innerHTML = build(); }

/* ---------- sudut kamera ---------- */
function camerasHTML() {
  const one = (c, i) => `<div class="pl"><label>${t('Nama')}<input data-cn="${i}" value="${esc(nameOf(c.name))}" maxlength="60"></label>`
    + btn(`data-cd="${i}"`, t('Buang'), 'del') + '</div>';
  return heading(t('Sudut kamera')) + note(t('Semasa membentang, tekan butang sudut atau Page Down untuk ke sudut seterusnya.'))
    + app.p.cams.map(one).join('') + `<p>${btn('data-close', t('Siap'), 'btn pri')}</p>`;
}
export const cameraDialog = () => openDialog(camerasHTML);
export function saveCamera() {
  app.p.cams.push({ id: M.uid(), name: 'Sudut ' + (app.p.cams.length + 1), ...app.view3d.getCam() });
  commit();
  cameraDialog();
}
function deleteCamera(i) {
  app.p.cams.splice(i, 1);
  commit();
  if (app.p.cams.length) redrawDialog();
  else $('dlg').close();
}

export const helpDialog = () => openDialog(helpHTML);

/* ---------- projek ---------- */
function savedProject(q) {
  const now = q.id === app.p.id, name = nameOf(q.name);
  const time = q.time ? ' · ' + new Date(q.time).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' }) : '';
  return `<div class="pl"><button data-open-p="${esc(q.id)}">${esc(now ? t('{0} (sedang dibuka)', name) : name)}`
    + `<small>${esc(nameOf(q.client) || t('Tiada nama client'))}${time}</small></button>`
    + (now ? '' : btn(`data-del-p="${esc(q.id)}"`, t('Buang'), 'del')) + '</div>';
}
const newSize = () => getUnit() === 'ft' ? [3658, 3048, 2743] : [4000, 3500, 2700]; // 12' x 10' x 9'
function projectsHTML() {
  const [w, d, h] = newSize(), name = text => `${text} (${unitName()})`;
  const size = lengthField('n-w', name(t('Lebar')), w) + lengthField('n-d', name(t('Panjang')), d) + lengthField('n-h', name(t('Tinggi siling')), h);
  return heading(t('Projek')) + `<h3 style="margin-top:0">${t('Bilik baru')}</h3><div class="stackd">`
    + `<label>${t('Nama projek')}<input id="n-name" value="${t('Projek baru')}" maxlength="80"></label><div class="g3">${size}</div>`
    + row(btn('data-new="rect"', t('Buat bilik'), 'btn pri'), btn('data-new="blank"', t('Lukis dinding sendiri'))) + '</div>'
    + `<h3>${t('Simpanan dalam browser ini')}</h3>` + (store.projectList().map(savedProject).join('') || note(t('Tiada')))
    + `<h3>${t('Fail projek')}</h3>`
    + row(btn('data-exp', t('Simpan fail projek')), btn('data-imp', t('Buka fail projek')), btn('data-sample', t('Buka contoh')))
    + note(t('Simpan fail projek untuk salinan selamat, atau untuk buka di komputer lain.'))
    + `<input type="file" id="file" accept=".json,application/json" hidden><p>${btn('data-close', t('Tutup'))}</p>`;
}
const projectDialog = () => openDialog(projectsHTML);

function newProject(kind) {
  const size = (id, lo, hi, old) => limit(readField($(id)), lo, hi, old), name = typedName($('n-name').value, 'Projek baru');
  const [w0, d0, h0] = newSize(), w = size('n-w', 500, 50000, w0), d = size('n-d', 500, 50000, d0), h = size('n-h', 1800, 6000, h0);
  if (kind === 'rect') openProject(M.rectProject(name, w, d, h), true);
  else openProject({ ...M.emptyProject(name), height: h }, true);
  $('dlg').close();
  show('pelan');
  if (kind === 'blank') setTool('dinding');
}
function openSaved(id) {
  try {
    openProject(M.parseProject(store.readProject(id)));
    $('dlg').close();
  } catch (e) { say(e.message); }
}
const deleteSaved = sureFirst(id => {
  store.deleteProject(id);
  sweepPhotos(store.projectTexts() + savedText());
  projectDialog();
});
function openSample() {
  openProject(M.sampleProject(), true);
  $('dlg').close();
}
async function openFile(input) {
  const file = input.files[0]; if (!file) return;
  try {
    if (file.size > MAX_FILE) throw new Error(t('Fail projek ini terlalu besar.'));
    const report = {}, p = M.parseProject(await file.text(), report);
    if (store.readProject(p.id)) p.id = M.uid(); // jangan tindih projek yang sudah disimpan
    openProject(p, true);
    $('dlg').close();
    if (report.lost) say(t('Projek dibuka, tetapi {0} bahagian dalam fail ini rosak dan tidak dapat dibaca. Semak sebelum guna.', report.lost), 9000);
    else say(t('Projek dibuka.'));
  } catch (e) {
    say(e.message, 5000);
    input.value = ''; // fail yang sama boleh dipilih semula
  }
}
function renameCamera(input) {
  const c = app.p.cams[+input.dataset.cn];
  c.name = typedName(input.value, c.name);
  commit();
}

// Projek semasa gagal disimpan: butang yang menukar projek perlu ditekan dua kali.
const SWITCH = ['new', 'openP', 'imp', 'sample'];
function holdBack(key, button) {
  if (!SWITCH.includes(key) || !isUnsaved() || button.dataset.sure) return false;
  button.dataset.sure = 1;
  button.textContent = t('Projek ini belum disimpan. Tekan lagi untuk teruskan.');
  return true;
}
const CLICK = {
  close: () => $('dlg').close(), cd: i => deleteCamera(+i), new: newProject, openP: openSaved, delP: deleteSaved,
  exp: saveProject, imp: () => $('file').click(), sample: openSample,
};
export function initDialogs() {
  const dlg = $('dlg');
  $('projBtn').onclick = projectDialog;
  dlg.addEventListener('click', e => {
    if (e.target === dlg) return dlg.close(); // latar gelap
    const data = e.target.closest('button')?.dataset, all = { ...CLICK, ...extra }, key = Object.keys(all).find(k => k in (data || {}));
    if (key && !holdBack(key, e.target.closest('button'))) all[key](data[key], e.target.closest('button'));
  });
  dlg.addEventListener('keydown', stepField);
  dlg.addEventListener('change', e => {
    const { target } = e;
    changed(e);
    if (target.dataset.cn) renameCamera(target);
    if (target.id === 'file') openFile(target);
  });
}
