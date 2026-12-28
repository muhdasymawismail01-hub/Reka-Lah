// Dialog bahan daripada gambar sendiri, dan penyediaan gambar sebelum disimpan.
import * as M from './model.js';
import { $, esc, say } from './dom.js';
import { t, addEN } from './i18n.js';
import { app, commit } from './state.js';
import { btn, heading, note, openDialog, redrawDialog, row, sureFirst } from './dialogs.js';
import { lengthField, limit, picClass, typedName } from './panels.js';
import { readPicture } from './picture.js';
import { readField } from './units.js';

const SIDE = 512; // piksel gambar yang disimpan

const mats = () => app.p.mats || [];
function card(m, i) {
  const kind = k => `<option value="${k.id}"${k.id === m.k ? ' selected' : ''}>${t(k.name)}</option>`;
  return `<div class="mat"><i class="${picClass(m.id)}"></i><div class="stackd">`
    + `<label>${t('Nama')}<input data-mat="${i}" data-key="name" value="${esc(m.name)}" maxlength="60"></label>`
    + `<label>${t('Kegunaan')}<select data-mat="${i}" data-key="k">${M.MAT_KINDS.map(kind).join('')}</select></label>`
    + `<div class="g2">${lengthField(`m-w${i}`, t('Lebar sebenar'), m.w, null, `data-mat="${i}" data-key="w"`)}`
    + `${lengthField(`m-t${i}`, t('Tinggi sebenar'), m.t, null, `data-mat="${i}" data-key="t"`)}</div>`
    + btn(`data-mat-del="${i}"`, t('Buang bahan'), 'del') + '</div></div>';
}
const matsHTML = () => heading(t('Bahan sendiri'))
  + note(t('Guna gambar jubin, laminate, kain atau wallpaper sebenar. Ambil gambar tegak dari depan dan potong bahagian yang tidak perlu.'))
  + note(t('Saiz sebenar ialah ukuran benda dalam gambar itu, contohnya sekeping jubin 600 × 600.'))
  + mats().map(card).join('')
  + '<input type="file" id="matFile" accept="image/*" multiple hidden>'
  + row(btn('data-mat-add', t('Tambah gambar'), 'btn'), btn('data-close', t('Siap'), 'btn pri'));

/* ---------- gambar ---------- */
function average({ c, g }) {
  const { data } = g.getImageData(0, 0, c.width, c.height), sum = [0, 0, 0];
  for (let i = 0; i < data.length; i++) if (i % 4 < 3) sum[i % 4] += data[i];
  return '#' + sum.map(v => Math.round(v * 4 / data.length).toString(16).padStart(2, '0')).join('');
}
async function prepare(file) {
  const pic = await readPicture(file, SIDE, .82);
  return { id: M.addPic(pic.url), hex: average(pic), ratio: pic.ratio };
}
async function addFiles(files) {
  const { p } = app;
  let bad = 0, full = false;
  for (const file of files) {
    if (mats().length >= M.MAX_MATS) { full = true; break; }
    const pic = await prepare(file).catch(() => null);
    if (app.p !== p) return; // projek lain dibuka sementara gambar dibaca
    if (!pic?.id) { bad++; continue; }
    if (mats().some(m => m.id === pic.id)) continue;
    const name = file.name.replace(/\.\w+$/, '').slice(0, 60) || t('Bahan'), high = M.clamp(Math.round(600 * pic.ratio), 20, 6000);
    p.mats = [...mats(), { id: pic.id, name, hex: pic.hex, k: 'jubin', w: 600, t: high }];
  }
  commit();
  redrawDialog();
  if (bad) say(t('{0} gambar tidak dapat dibaca. Guna fail JPG, PNG atau WebP.', bad), 6000);
  else if (full) say(t('Had {0} bahan bagi satu projek.', M.MAX_MATS), 5000);
}

/* ---------- ubah ---------- */
function change({ target }) {
  if (target.id === 'matFile') return addFiles([...target.files]);
  const m = mats()[target.dataset.mat], key = target.dataset.key;
  if (!m) return;
  const value = { name: () => typedName(target.value, m.name), k: () => target.value }[key]?.() ?? limit(readField(target), 20, 6000, m[key]);
  M.resizeMat(app.p, m, { [key]: value });
  commit();
}
const remove = sureFirst(i => {
  M.removeMat(app.p, mats()[i].id);
  commit();
  redrawDialog();
});
export const matsDialog = () => openDialog(matsHTML, { matAdd: () => $('matFile').click(), matDel: remove }, change);

addEN({
  'Kegunaan': 'Used as', 'Lebar sebenar': 'Real width', 'Tinggi sebenar': 'Real height', 'Buang bahan': 'Delete material',
  'Tambah gambar': 'Add pictures',
  'Guna gambar jubin, laminate, kain atau wallpaper sebenar. Ambil gambar tegak dari depan dan potong bahagian yang tidak perlu.':
    'Use pictures of real tiles, laminate, fabric or wallpaper. Photograph them straight on and crop away what you do not need.',
  'Saiz sebenar ialah ukuran benda dalam gambar itu, contohnya sekeping jubin 600 × 600.':
    'Real size is the size of what the picture shows, for example one 600 × 600 tile.',
  '{0} gambar tidak dapat dibaca. Guna fail JPG, PNG atau WebP.': '{0} pictures could not be read. Use JPG, PNG or WebP files.',
  'Had {0} bahan bagi satu projek.': 'Up to {0} materials per project.',
});
