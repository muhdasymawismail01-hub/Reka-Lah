// Dialog rekod gambar tapak: tambah, letak pada dinding, beri nota, lihat besar dan buang.
import * as M from './model.js';
import { $, esc, say } from './dom.js';
import { t, addEN } from './i18n.js';
import { nameOf } from './catalog.js';
import { app, commit } from './state.js';
import { btn, heading, note, openDialog, redrawDialog, row, sureFirst } from './dialogs.js';
import { lengthField, limit } from './panels.js';
import { readPicture } from './picture.js';
import { keepPhotos } from './photo-store.js';
import { readField, unitName } from './units.js';

const SIDES = [1400, 1100, 800]; // piksel; dikecilkan lagi jika gambar masih terlalu besar
let into = '', big = null; // huruf dinding untuk gambar baru; gambar yang sedang dilihat besar

const shots = () => app.p.shots || [], faces = () => M.allFaces(app.p), faceBy = label => faces().find(f => f.label === label);
function wallChoice(attrs, label) {
  const one = f => `<option value="${esc(f.label)}"${f.label === label ? ' selected' : ''}>${esc(`${f.label} · ${nameOf(f.room.name)}`)}</option>`;
  return `<select ${attrs}><option value="">${t('Belum diletak')}</option>${faces().map(one).join('')}</select>`;
}
const image = (q, cls) => M.photoOf(q.pic) ? `<img class="${cls}" src="${M.photoOf(q.pic)}" alt="${esc(q.note || t('Gambar tapak'))}">`
  : `<span class="${cls} gone">${t('Gambar ini tiada dalam browser ini')}</span>`;
function card({ q, no, s }, f) {
  const at = key => `data-shot="${esc(q.id)}" data-key="${key}"`;
  return `<div class="mat shot"><button data-shot-big="${esc(q.id)}" aria-label="${t('Lihat gambar {0}', no)}">`
    + `${image(q, 'thumb')}<b>${no}</b></button><div class="stackd">`
    + `<div class="g2"><label>${t('Dinding')}${wallChoice(at('face'), f?.label)}</label>`
    + (f ? lengthField(`g-${no}`, t('Dari kiri ({0})', unitName()), s, null, at('s')) : '') + '</div>'
    + `<label>${t('Tarikh')}<input type="date" ${at('date')} value="${esc(q.date)}"></label>`
    + `<label>${t('Nota')}<input ${at('note')} value="${esc(q.note)}" maxlength="300" placeholder="${t('Contoh: konduit soket turun di 1200')}"></label>`
    + btn(`data-shot-del="${esc(q.id)}"`, t('Buang gambar'), 'del') + '</div></div>';
}
function listHTML() {
  if (big) {
    const q = shots().find(z => z.id === big);
    if (q) return heading(t('Gambar {0}', shots().indexOf(q) + 1)) + image(q, 'shotbig') + note(esc([q.date, q.note].filter(Boolean).join(' · ')))
      + row(btn('data-shot-back', t('Kembali'), 'btn pri'));
    big = null;
  }
  const G = M.shotGroups(app.p).sort((a, b) => (b.f?.label === into) - (a.f?.label === into));
  return heading(t('Rekod gambar tapak'))
    + note(t('Ambil gambar konduit dan paip sebelum plaster, tegak dari depan. Letak pita ukur dalam gambar supaya jarak boleh dibaca kemudian.'))
    + `<div class="stackd"><label>${t('Dinding untuk gambar baru')}${wallChoice('id="shotInto"', into)}</label></div>`
    + '<input type="file" id="shotFile" accept="image/*" multiple hidden>'
    + `<p>${row(btn('data-shot-add', t('Ambil atau pilih gambar'), 'btn pri'), btn('data-close', t('Siap')))}</p>`
    + G.map(g => `<h3>${g.f ? esc(t('Dinding {0}', g.f.label)) : t('Belum diletak')}</h3>` + g.shots.map(z => card(z, g.f)).join('')).join('')
    + (shots().length ? note(t('Gambar disimpan dalam browser ini sahaja. Simpan fail projek juga; fail itu membawa semua gambar.')) : '');
}

/* ---------- tambah ---------- */
async function shrunk(file) {
  for (const side of SIDES) {
    const { url, ratio } = await readPicture(file, side, .76), pic = M.addPhoto(url);
    if (pic) return { pic, r: +(1 / ratio).toFixed(3) };
  }
  return null;
}
const dayOf = ms => {
  const d = new Date(ms || Date.now()), two = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
async function addFiles(files) {
  const { p } = app, face = into, fresh = [];
  let bad = 0, same = 0;
  const room = M.MAX_SHOTS - shots().length;
  if (files.length) say(t('Menyediakan gambar…'), 20000);
  for (const file of files.slice(0, room)) {
    const got = await shrunk(file).catch(() => null);
    if (!got) bad++;
    else if ([...shots(), ...fresh].some(q => q.pic === got.pic)) same++;
    else fresh.push({ id: M.uid(), ...got, wall: '', side: 1, pos: 0, date: dayOf(file.lastModified), note: '' });
  }
  await keepPhotos(fresh.map(q => q.pic)); // gambar ditulis dahulu, kemudian projek yang merujuknya
  if (app.p.id !== p.id) return; // projek lain dibuka sementara gambar dibaca
  for (const q of fresh) M.placeShot(app.p, q, faceBy(face));
  if (fresh.length) {
    app.p.shots = [...shots(), ...fresh];
    commit();
  }
  redrawDialog();
  if (bad) say(t('{0} gambar tidak dapat dibaca. Guna fail JPG, PNG atau WebP.', bad), 6000);
  else if (files.length > room) say(t('Had {0} gambar bagi satu projek.', M.MAX_SHOTS), 5000);
  else if (same) say(t('{0} gambar sudah ada dalam rekod.', same), 5000);
  else say(t('{0} gambar ditambah.', fresh.length));
}

/* ---------- ubah ---------- */
const SET = {
  face: (q, input) => M.placeShot(app.p, q, faceBy(input.value)),
  s(q, input) {
    const at = M.shotPlace(app.p, q);
    if (at) M.placeShot(app.p, q, at.f, limit(readField(input), 0, at.f.len, at.s));
  },
  date(q, input) { q.date = input.value; },
  note(q, input) { q.note = input.value.trim(); },
};
function change({ target }) {
  if (target.id === 'shotFile') return addFiles([...target.files]);
  if (target.id === 'shotInto') { into = target.value; return; }
  const q = shots().find(z => z.id === target.dataset.shot), key = target.dataset.key;
  if (!q || !SET[key]) return;
  SET[key](q, target);
  commit();
  if (key === 'face' || key === 's') redrawDialog();
}
const remove = sureFirst(id => {
  app.p.shots = shots().filter(q => q.id !== id);
  if (!app.p.shots.length) delete app.p.shots;
  commit();
  redrawDialog();
});
const view = id => { big = id; redrawDialog(); $('dlg').scrollTop = 0; };
// label = huruf dinding yang dicadangkan untuk gambar baru
export function shotsDialog(label = '') {
  into = faceBy(label) ? label : '';
  big = null;
  openDialog(listHTML, { shotAdd: () => $('shotFile').click(), shotDel: remove, shotBig: view, shotBack: () => view(null) }, change);
}

addEN({
  'Belum diletak': 'Not placed yet', 'Gambar tapak': 'Site photo', 'Gambar ini tiada dalam browser ini': 'This photo is not in this browser',
  'Lihat gambar {0}': 'View photo {0}', 'Gambar {0}': 'Photo {0}', 'Dari kiri ({0})': 'From left ({0})', 'Tarikh': 'Date', 'Kembali': 'Back',
  'Contoh: konduit soket turun di 1200': 'Example: socket conduit drops at 1200', 'Buang gambar': 'Delete photo',
  'Ambil gambar konduit dan paip sebelum plaster, tegak dari depan. Letak pita ukur dalam gambar supaya jarak boleh dibaca kemudian.':
    'Photograph conduit and pipes before plastering, straight on. Put a tape measure in the picture so distances can be read later.',
  'Dinding untuk gambar baru': 'Wall for new photos', 'Ambil atau pilih gambar': 'Take or choose photos',
  'Gambar disimpan dalam browser ini sahaja. Simpan fail projek juga; fail itu membawa semua gambar.':
    'Photos are kept in this browser only. Save the project file too; it carries all the photos.',
  'Menyediakan gambar…': 'Preparing photos…', 'Had {0} gambar bagi satu projek.': 'Up to {0} photos per project.',
  '{0} gambar sudah ada dalam rekod.': 'Photos already in the record: {0}.', '{0} gambar ditambah.': 'Photos added: {0}.',
});
