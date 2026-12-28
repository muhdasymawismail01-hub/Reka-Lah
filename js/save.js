// Simpan fail: PDF, PNG dan fail projek. Di claude.ai muat turun mesti melalui window.claude.
import { say } from './dom.js';
import { t } from './i18n.js';
import { nameOf } from './catalog.js';
import { withPics } from './mats.js';
import { photoIds, photoOf, withPhotos } from './shots.js';
import { loadPhotos } from './photo-store.js';
import { app } from './state.js';
import { toPDF } from './drawings.js';
import { currentSheets } from './views.js';

async function saveInClaude(filename, blob) {
  say(t('Menyediakan fail…'));
  try {
    const downloads = await window.claude.use('downloads');
    if (!downloads) return say(t('Muat turun tak tersedia dalam paparan ini. Buka app ini terus di claude.ai.'), 6000);
    await downloads.save({ filename, data: blob });
    say(t('Fail disimpan.'));
  } catch (e) {
    const reason = e?.message || e?.code || t('ralat tidak diketahui');
    say(e?.code === 'declined' ? t('Simpanan dibatalkan.') : t('Fail tak dapat disimpan: {0}', reason), 6000);
  }
}
export async function saveFile(name, data, type) {
  const filename = name.replace(/[^\w .()-]+/g, '-'), blob = data instanceof Blob ? data : new Blob([data], { type });
  if (window.claude?.use) return saveInClaude(filename, blob);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  say(t('Fail disimpan.'));
}

const loadScript = src => new Promise((ok, fail) => {
  const s = document.createElement('script');
  s.src = src;
  s.onload = ok;
  s.onerror = () => fail(new Error(t('gagal memuat {0}', src)));
  document.head.append(s);
});
let busy = false; // klik berulang tidak memuat turun fail berulang
async function once(work) {
  if (busy) return;
  busy = true;
  try { await work(); } finally { busy = false; }
}
export const savePDF = () => once(makePDF);
export const savePhoto = () => once(makePhoto);
async function makePDF() {
  await loadPhotos(photoIds(app.p));
  const S = currentSheets();
  if (!S.length) return say(t('Lukis bilik dahulu.'));
  try {
    if (!window.jspdf) await loadScript('./vendor/jspdf.umd.min.js');
    await saveFile(t('{0} - lukisan.pdf', nameOf(app.p.name)), toPDF(S, window.jspdf.jsPDF).output('blob'));
  } catch (e) { say(t('PDF gagal: {0}', e.message), 6000); }
}
async function makePhoto() {
  try { await saveFile(nameOf(app.p.name) + ' - 3D.png', await app.view3d.photo()); } catch (e) { say(e.message); }
}
export async function saveProject() {
  const { p } = app, ids = photoIds(p);
  await loadPhotos(ids);
  await saveFile(nameOf(p.name) + '.json', JSON.stringify(withPhotos(withPics(p)), null, 1), 'application/json');
  const gone = ids.filter(id => !photoOf(id)).length;
  if (gone) say(t('{0} gambar tapak tiada dalam browser ini, jadi tidak masuk ke dalam fail.', gone), 8000);
}
