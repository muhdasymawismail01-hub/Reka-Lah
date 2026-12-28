// Bar terapung di atas kanvas: alat, petunjuk, tindakan pantas dan sudut kamera.
import { $, esc, presenting } from './dom.js';
import { t } from './i18n.js';
import { nameOf } from './catalog.js';
import { app, selected } from './state.js';
import { keypad, unitName } from './units.js';
import * as store from './store.js';
import { wiring } from './wiring-host.js';
import { kindName } from './wiring.js';
import { pipes } from './pipe-host.js';
import { pipeName } from './pipe.js';

const button = (action, label, cls = '') => `<button data-do="${action}"${cls && ` class="${cls}"`}>${label}</button>`;
const lightLabel = () => app.p.light === 'malam' ? t('Siang') : t('Malam');
const DIVIDER = '<i></i>';
const xrayButton = (action, label, host) => host.has() ? button(action, label, host.xrayShown() ? 'on' : '') : '';

const TOOLS = {
  pelan() {
    const tool = (id, label) => button('tool:' + id, label, app.tool === id ? 'on' : '');
    return tool('pilih', t('Pilih')).replace(app.many ? ' class="on"' : '\0', '') + button('many', t('Pilih banyak'), app.many ? 'on' : '') + tool('dinding', t('Dinding')) + tool('pintu', t('Pintu')) + tool('tingkap', t('Tingkap'))
      + tool('wiring', t('Wiring')) + tool('paip', t('Paip & aircond'))
      + DIVIDER + button('fit', t('Muat skrin'))
      + `<button data-do="in" aria-label="${t('Zum masuk')}">+</button><button data-do="out" aria-label="${t('Zum keluar')}">−</button>`;
  },
  '3d'() {
    const mode = (id, label) => button(id, label, app.view3d?.mode === id ? 'on' : '');
    return mode('orbit', t('Dari luar')) + mode('jalan', t('Jalan dalam')) + DIVIDER
      + button('light', lightLabel()) + button('cam', t('Simpan sudut')) + button('photo', t('Simpan gambar')) + button('render', t('Render realistik'))
      + xrayButton('xray', t('X-ray wiring'), wiring) + xrayButton('xrayPipe', t('X-ray paip'), pipes);
  },
  lukisan: () => button('pdf', t('Muat turun PDF (A3)')),
};
export function drawTools() { $('tools').innerHTML = TOOLS[app.view](); }

export function drawCams() {
  if (app.view !== '3d') { $('cams').innerHTML = ''; return; }
  const cams = app.p.cams, views = cams.map(c => `<button data-cam="${esc(c.id)}">${esc(nameOf(c.name))}</button>`).join('');
  const controls = () => (cams.length ? DIVIDER : '') + button('orbit', t('Dari luar')) + button('jalan', t('Jalan dalam'))
    + button('light', lightLabel()) + button('exit', t('Tamat'));
  $('cams').innerHTML = views + (presenting() ? controls() : cams.length ? button('camEdit', t('Urus')) : '');
}

export function drawQuick() {
  const q = $('quick'), kind = app.sel?.kind;
  q.hidden = app.view === 'lukisan' || !['item', 'many', 'open', 'wall', 'point', 'pipe'].includes(kind) || !selected();
  if (q.hidden) return;
  q.innerHTML = (kind === 'item' || kind === 'many' ? button('rot', t('Pusing 90°')) + button('dup', t('Salin')) : '')
    + button('edit', t('Ubah'), 'nar') + button('del', t('Buang'), 'del');
}

function hintText() {
  if (app.view === '3d') {
    const walking = app.view3d?.mode === 'jalan' && !store.get('walked');
    return walking ? t('Klik lantai untuk berjalan, seret untuk melihat sekeliling. Kekunci WASD juga boleh.') : '';
  }
  if (app.view !== 'pelan') return '';
  if (app.many) return t('Ketik setiap barang, atau seret kotak di tempat kosong.');
  if (app.tool === 'dinding') return t('Klik untuk mula melukis dinding.');
  for (const [host, name] of [[wiring, kindName], [pipes, pipeName]]) {
    if (host.active()) return host.kind() ? t('Klik tempat untuk letak: {0}', name(host.kind())) : '';
  }
  if (app.tool === 'pintu') return t('Klik pada dinding untuk letak pintu.');
  if (app.tool === 'tingkap') return t('Klik pada dinding untuk letak tingkap.');
  return '';
}
export function drawHint() {
  const drawing = app.view === 'pelan' && app.tool === 'dinding' && app.plan?.drawing;
  if (!drawing) $('hint').textContent = hintText();
  else if (!$('len')) { // jangan ganti kotak yang sedang ditaip
    $('hint').innerHTML = `<span>${t('Klik titik seterusnya, atau taip panjang dalaman:')}</span>`
      + `<input id="len" inputmode="${keypad()}" autocomplete="off" placeholder="${unitName()}" `
      + `aria-label="${t('Panjang dalaman dinding ({0})', unitName())}">`
      + `<button id="lenGo">${t('Lukis')}</button>`;
  }
}
// Bahasa bertukar: bina semula petunjuk tetapi simpan nombor yang sudah ditaip.
export function redrawHint() {
  const typed = $('len')?.value;
  $('hint').textContent = '';
  drawHint();
  if (typed) showTyped(typed);
}
export function showTyped(v) { if ($('len')) $('len').value = v; }
