// Panduan pengguna baru: langkah pertama yang menunjuk kawalan sebenar, dan kandungan dialog bantuan.
// Tidak mengimport app.js. Guna: lihat createGuide di hujung fail.
import { t, addEN, onLang } from './i18n.js';

addEN({
  'Bantuan': 'Help', 'Panduan': 'Guide', 'Langkau': 'Skip', 'Balik': 'Back', 'Seterusnya': 'Next',
  'Siap': 'Done', 'Tutup': 'Close',
  'Langkah {0} daripada {1}': 'Step {0} of {1}', 'Tunjukkan panduan sekali lagi': 'Show the guide again', 'Kekunci pantas': 'Keyboard shortcuts',

  'Lukis bilik': 'Draw a room',
  'Tekan "Dinding", kemudian tekan satu tempat pada pelan. Tunjuk arah, taip panjang dalam mm, dan tekan "Lukis".':
    'Press "Wall", then press a spot on the plan. Point the way, type the length in mm, and press "Draw".',
  'Bilik segi empat? Tekan nama projek di atas, taip ukuran, dan tekan "Buat bilik".':
    'Rectangular room? Press the project name at the top, type the sizes, and press "Create room".',
  'Letak kabinet': 'Place a cabinet',
  'Tekan mana-mana gambar di sini. Barang itu terus masuk ke dalam bilik. Seret untuk mengalihnya.':
    'Press any picture here. The item goes straight into the room. Drag it to move it.',
  'Buka "Katalog" dan tekan mana-mana gambar. Barang itu terus masuk ke dalam bilik.':
    'Open "Catalogue" and press any picture. The item goes straight into the room.',
  'Tukar ukuran': 'Change the size',
  'Tekan satu barang di dalam bilik. Lebar, tinggi, dalam dan warnanya keluar di sini. Taip nombor baru untuk mengubahnya.':
    'Press an item in the room. Its width, height, depth and colour show up here. Type a new number to change it.',
  'Tekan satu barang di dalam bilik, kemudian buka "Sifat". Taip nombor baru untuk lebar, tinggi atau dalam.':
    'Press an item in the room, then open "Properties". Type a new number for the width, height or depth.',
  'Lihat dalam 3D': 'See it in 3D',
  'Tekan sini untuk melihat bilik dalam 3D. Seret untuk melihat dari arah lain. "Jalan dalam" membawa anda masuk ke dalam bilik.':
    'Press here to see the room in 3D. Drag to look from another side. "Walk inside" takes you into the room.',
  'Tunjuk kepada client': 'Show the client',
  '"Bentang" memenuhkan skrin dengan bilik anda, tanpa butang lain. Tekan "Tamat" untuk kembali.':
    '"Present" fills the screen with your room and hides the other buttons. Press "Exit" to come back.',
  'Beri lukisan kepada tukang': 'Give drawings to the contractor',
  'Lukisan dengan ukuran dibuat sendiri daripada bilik anda. Buka di sini, kemudian tekan "Muat turun PDF (A3)".':
    'Drawings with sizes are made from your room for you. Open them here, then press "Download PDF (A3)".',

  'Buat bilik segi empat': 'Make a rectangular room',
  'Tekan nama projek di atas. Taip nama, lebar dan panjang, kemudian tekan "Buat bilik".':
    'Press the project name at the top. Type a name, width and length, then press "Create room".',
  'Lukis bilik bentuk lain': 'Draw a room of another shape',
  'Di "Pelan", tekan "Dinding". Tekan titik mula, tunjuk arah, taip panjang dan tekan "Lukis". Ulang sampai kembali ke titik mula.':
    'In "Plan", press "Wall". Press a starting point, point the way, type the length and press "Draw". Repeat until you are back at the start.',
  'Letak pintu dan tingkap': 'Add doors and windows',
  'Di "Pelan", tekan "Pintu" atau "Tingkap", kemudian tekan dinding. Tekan sekali lagi pada pintu atau tingkap itu untuk mengubah ukurannya.':
    'In "Plan", press "Door" or "Window", then press a wall. Press the door or window itself to change its size.',
  'Letak dan alih barang': 'Place and move items',
  'Tekan gambar dalam "Katalog". Seret barang itu dalam pelan atau 3D. Seret bulatan kuning pada pelan untuk memusingnya.':
    'Press a picture in "Catalogue". Drag the item in the plan or in 3D. Drag the yellow dot on the plan to turn it.',
  'Tukar ukuran, warna dan bahagian kabinet': 'Change sizes, colours and cabinet bays',
  'Tekan barang itu dan lihat "Sifat". Untuk kabinet, "Tambah bahagian" menambah pintu, laci atau rak.':
    'Press the item and look at "Properties". For cabinets, "Add bay" adds doors, drawers or shelves.',
  'Tunjuk bilik kepada client': 'Show the room to a client',
  'Di "3D", pilih sudut yang cantik dan tekan "Simpan sudut". Kemudian tekan "Bentang" dan pilih sudut itu semasa bercerita.':
    'In "3D", find a good angle and press "Save view". Then press "Present" and choose that view while you talk.',
  'Tanda suis, soket dan lampu': 'Mark switches, sockets and lights',
  'Di "Pelan", tekan "Wiring". Pilih jenis titik, kemudian tekan tempatnya pada pelan. Laluan wayar dilukis sendiri.':
    'In "Plan", press "Wiring". Choose a type of point, then press its place on the plan. The wire routes are drawn for you.',
  'Dapatkan lukisan untuk tukang': 'Get drawings for the contractor',
  'Buka "Lukisan" dan tekan "Muat turun PDF (A3)". Semua ukuran diambil terus daripada pelan.':
    'Open "Drawings" and press "Download PDF (A3)". All sizes come straight from the plan.',
  'Simpan kerja anda': 'Keep your work safe',
  'Kerja disimpan sendiri dalam browser ini sahaja. Untuk salinan selamat, tekan nama projek dan pilih "Simpan fail projek".':
    'Your work is saved automatically, but only in this browser. For a safe copy, press the project name and choose "Save project file".',

  'Undur': 'Undo', 'Buat semula': 'Redo', 'Salin barang yang dipilih': 'Duplicate the selected item', 
  'Pusing barang 90°': 'Turn the item 90°',
  'Buang apa yang dipilih': 'Delete what is selected', 'Alih barang 10 mm': 'Move the item 10 mm',
  'Alih barang 100 mm': 'Move the item 100 mm',
  'Berhenti melukis, atau batal pilihan': 'Stop drawing, or clear the selection', 'Nombor, kemudian Enter': 'Numbers, then Enter',
  'Panjang dinding semasa melukis': 'Wall length while drawing', 'W A S D atau anak panah': 'W A S D or arrows',
  'Berjalan dalam 3D': 'Walk in 3D',
  'Page Down atau Space': 'Page Down or Space', 'Sudut seterusnya semasa membentang': 'Next view while presenting',
  'Sudut sebelumnya semasa membentang': 'Previous view while presenting',
  'Tamat membentang': 'Stop presenting', 'Anak panah': 'Arrows', 'Shift + anak panah': 'Shift + arrows',
});

// at: kawalan yang ditunjuk; yang pertama kelihatan dipakai. view: paparan yang perlu dibuka dahulu.
export const STEPS = [
  { view: 'pelan', at: ['[data-do="tool:dinding"]', '[data-view="pelan"]'], title: 'Lukis bilik',
    text: 'Tekan "Dinding", kemudian tekan satu tempat pada pelan. Tunjuk arah, taip panjang dalam mm, dan tekan "Lukis".',
    more: 'Bilik segi empat? Tekan nama projek di atas, taip ukuran, dan tekan "Buat bilik".' },
  { at: ['#cat', '[data-sheet="cat"]'], title: 'Letak kabinet',
    text: 'Tekan mana-mana gambar di sini. Barang itu terus masuk ke dalam bilik. Seret untuk mengalihnya.',
    narrow: 'Buka "Katalog" dan tekan mana-mana gambar. Barang itu terus masuk ke dalam bilik.' },
  { at: ['#props', '[data-sheet="props"]'], title: 'Tukar ukuran',
    text: 'Tekan satu barang di dalam bilik. Lebar, tinggi, dalam dan warnanya keluar di sini. Taip nombor baru untuk mengubahnya.',
    narrow: 'Tekan satu barang di dalam bilik, kemudian buka "Sifat". Taip nombor baru untuk lebar, tinggi atau dalam.' },
  { at: ['[data-view="3d"]'], title: 'Lihat dalam 3D',
    text: 'Tekan sini untuk melihat bilik dalam 3D. Seret untuk melihat dari arah lain. "Jalan dalam" membawa'
      + ' anda masuk ke dalam bilik.' },
  { at: ['#present'], title: 'Tunjuk kepada client',
    text: '"Bentang" memenuhkan skrin dengan bilik anda, tanpa butang lain. Tekan "Tamat" untuk kembali.' },
  { at: ['[data-view="lukisan"]'], title: 'Beri lukisan kepada tukang',
    text: 'Lukisan dengan ukuran dibuat sendiri daripada bilik anda. Buka di sini, kemudian tekan "Muat turun PDF (A3)".' },
];

export const TASKS = [
  ['Buat bilik segi empat', 'Tekan nama projek di atas. Taip nama, lebar dan panjang, kemudian tekan "Buat bilik".'],
  ['Lukis bilik bentuk lain',
    'Di "Pelan", tekan "Dinding". Tekan titik mula, tunjuk arah, taip panjang dan tekan "Lukis". Ulang sampai kembali ke titik mula.'],
  ['Letak pintu dan tingkap',
    'Di "Pelan", tekan "Pintu" atau "Tingkap", kemudian tekan dinding. Tekan sekali lagi pada pintu atau tingkap itu untuk mengubah ukurannya.'],
  ['Letak dan alih barang', 'Tekan gambar dalam "Katalog". Seret barang itu dalam pelan atau 3D. Seret bulatan kuning pada pelan untuk memusingnya.'],
  ['Tukar ukuran, warna dan bahagian kabinet', 'Tekan barang itu dan lihat "Sifat". Untuk kabinet, "Tambah bahagian" menambah pintu, laci atau rak.'],
  ['Tunjuk bilik kepada client',
    'Di "3D", pilih sudut yang cantik dan tekan "Simpan sudut". Kemudian tekan "Bentang" dan pilih sudut itu semasa bercerita.'],
  ['Tanda suis, soket dan lampu',
    'Di "Pelan", tekan "Wiring". Pilih jenis titik, kemudian tekan tempatnya pada pelan. Laluan wayar dilukis sendiri.'],
  ['Dapatkan lukisan untuk tukang', 'Buka "Lukisan" dan tekan "Muat turun PDF (A3)". Semua ukuran diambil terus daripada pelan.'],
  ['Simpan kerja anda',
    'Kerja disimpan sendiri dalam browser ini sahaja. Untuk salinan selamat, tekan nama projek dan pilih "Simpan fail projek".'],
];

export const SHORTCUTS = [
  ['Ctrl + Z', 'Undur'], ['Ctrl + Y', 'Buat semula'], ['Ctrl + D', 'Salin barang yang dipilih'], ['R', 'Pusing barang 90°'],
  ['Delete', 'Buang apa yang dipilih'], ['Anak panah', 'Alih barang 10 mm'], ['Shift + anak panah', 'Alih barang 100 mm'],
  ['Esc', 'Berhenti melukis, atau batal pilihan'], ['Nombor, kemudian Enter', 'Panjang dinding semasa melukis'],
  ['W A S D atau anak panah', 'Berjalan dalam 3D'], ['Page Down atau Space', 'Sudut seterusnya semasa membentang'],
  ['Page Up', 'Sudut sebelumnya semasa membentang'], ['Esc', 'Tamat membentang'],
];

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), tx = s => esc(t(s));

// Isi dialog bantuan. Butang: data-guide-start (mula panduan) dan data-close (tutup dialog).
export function helpHTML() {
  const task = ([title, text]) => `<details><summary>${tx(title)}</summary><p>${tx(text)}</p></details>`;
  const key = ([keys, does]) => `<div><dt><kbd>${tx(keys)}</kbd></dt><dd>${tx(does)}</dd></div>`;
  return `<div class="help"><h2 tabindex="-1" autofocus>${tx('Bantuan')}</h2>${TASKS.map(task).join('')}`
    + `<section class="keys"><h3>${tx('Kekunci pantas')}</h3><dl>${SHORTCUTS.map(key).join('')}</dl></section>`
    + `<p class="row"><button class="btn pri" data-guide-start>${tx('Tunjukkan panduan sekali lagi')}</button>`
    + `<button class="btn" data-close>${tx('Tutup')}</button></p></div>`;
}

const GAP = 12, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function overlap(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}
// Tempat kad yang tidak menutup kawalan yang diterangkan (target) dan paling sedikit menutup kawalan lain (avoid).
// k pada avoid ialah berat; kurang daripada 1 bermaksud boleh ditutup jika perlu.
export function placeCard(target, card, screen, avoid = []) {
  const around = r => {
    const cx = r.x + r.w / 2 - card.w / 2;
    return [[r.x - card.w - GAP, r.y], [r.x + r.w + GAP, r.y], [cx, r.y + r.h + GAP], [cx, r.y - card.h - GAP]];
  };
  const fit = ([x, y]) => ({
    x: clamp(x, GAP, Math.max(GAP, screen.w - card.w - GAP)), y: clamp(y, GAP, Math.max(GAP, screen.h - card.h - GAP)), w: card.w, h: card.h,
  });
  const far = p => Math.hypot(p.x + p.w / 2 - target.x - target.w / 2, p.y + p.h / 2 - target.y - target.h / 2) * 20;
  const cost = p => overlap(p, target) * 1000 + avoid.reduce((sum, r) => sum + overlap(p, r) * (r.k ?? 1), 0) + far(p);
  const spots = [target, ...avoid].flatMap(around); let best = null;
  for (const p of spots.flatMap(([x]) => spots.map(([, y]) => fit([x, y])))) { const c = cost(p); if (!best || c < best.c) best = { ...p, c }; }
  return { x: Math.round(best.x), y: Math.round(best.y) };
}

const KEY = 'interior3d:guide';
function remember(v) { try { localStorage.setItem(KEY, v); } catch { /* storan disekat atau penuh */ } }
function seen() { try { return !!localStorage.getItem(KEY); } catch { return false; } }

function box(e) { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
function visible(e) {
  if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return false;
  const b = box(e);
  return b.w > 0 && b.h > 0 && b.x < innerWidth && b.y < innerHeight && b.x + b.w > 0 && b.y + b.h > 0;
}

// root: tempat mencari kawalan. show(view): buka paparan 'pelan'. onDone('done' | 'skip'). isNarrow(): panel jadi helaian bawah.
// Pulangan: startOnce() kali pertama sahaja, start(), stop(), help() isi dialog bantuan, open, destroy().
const narrowScreen = () => matchMedia('(max-width:960px)').matches;
export function createGuide({ root = document, onDone = () => {}, show = () => {}, isNarrow = narrowScreen } = {}) {
  const AVOID = ['#top', '#tools', '#hint', '#quick', '#cams', '#dock', 'aside.open'];
  let step = -1, came = null, frame = 0, layer = null, ring, card;

  const find = s => s.at.map(q => root.querySelector(q)).find(visible) || null;
  const inCard = () => !!card?.contains(document.activeElement);

  function build() {
    layer = document.createElement('div'); layer.className = 'guide';
    layer.innerHTML = '<div class="guide-ring"></div>'
      + '<section class="guide-card" role="dialog" tabindex="-1" aria-labelledby="guideT" aria-describedby="guideD"></section>';
    [ring, card] = layer.children; document.body.append(layer);
    card.addEventListener('click', onClick);
  }
  function onClick(e) {
    const act = e.target.closest('[data-guide]')?.dataset.guide;
    if (act === 'next') move(1); if (act === 'back') move(-1); if (act === 'skip') stop('skip');
  }
  // langkah seterusnya yang kawalannya wujud; langkah tanpa kawalan dilangkau
  function move(by) {
    for (let i = step + by; i >= 0 && i < STEPS.length; i += by) {
      if (STEPS[i].view && !visible(root.querySelector(STEPS[i].at[0]))) show(STEPS[i].view);
      if (find(STEPS[i])) { step = i; return draw(true); }
    }
    if (by > 0) stop('done');
  }
  function draw(focus) {
    const s = STEPS[step], last = step === STEPS.length - 1;
    const btn = (id, label, cls = '') => `<button data-guide="${id}" class="btn ${cls}">${tx(label)}</button>`;
    card.innerHTML = `<small>${tx('Panduan')} · ${esc(t('Langkah {0} daripada {1}', step + 1, STEPS.length))}</small>`
      + `<h2 id="guideT">${tx(s.title)}</h2>`
      + `<div id="guideD"><p>${tx(isNarrow() && s.narrow || s.text)}</p>${s.more ? `<p>${tx(s.more)}</p>` : ''}</div>`
      + `<div class="guide-acts">${last ? '' : btn('skip', 'Langkau')}<i></i>${step ? btn('back', 'Balik') : ''}`
      + `${btn('next', last ? 'Siap' : 'Seterusnya', 'pri')}</div>`;
    place(); if (focus) card.querySelector('[data-guide=next]').focus({ preventScroll: true });
  }
  function place() {
    frame = 0; if (step < 0) return; const target = find(STEPS[step]);
    layer.hidden = !target; if (!target) return; // contohnya semasa membentang: tunggu kawalan itu kembali
    const b = box(target), pad = 4, others = AVOID.map(q => root.querySelector(q)).filter(e => visible(e) && e !== target).map(box);
    const p = placeCard(b, { w: card.offsetWidth, h: card.offsetHeight }, { w: innerWidth, h: innerHeight }, [...others, ...middle()]);
    card.style.translate = `${p.x}px ${p.y}px`;
    const x = Math.max(2, b.x - pad), y = Math.max(2, b.y - pad);
    ring.style.translate = `${x}px ${y}px`;
    ring.style.width = Math.min(innerWidth - 2, b.x + b.w + pad) - x + 'px';
    ring.style.height = Math.min(innerHeight - 2, b.y + b.h + pad) - y + 'px';
  }
  // tengah pelan atau 3D: tempat pengguna sedang bekerja
  function middle() {
    const e = root.querySelector('#stage'); if (!visible(e)) return [];
    const b = box(e); return [{ x: b.x + b.w * .15, y: b.y + b.h * .15, w: b.w * .7, h: b.h * .55, k: .2 }];
  }
  const later = () => { frame ||= requestAnimationFrame(place); };
  // Esc menutup panduan hanya jika tumpuan pada kad atau tiada di mana-mana, supaya Esc semasa melukis masih menghentikan lukisan
  function onKey(e) {
    if (e.key !== 'Escape' || layer.hidden || document.querySelector('dialog[open]')) return;
    if (!inCard() && document.activeElement !== document.body) return;
    e.preventDefault(); e.stopPropagation(); stop('skip');
  }
  const watch = new MutationObserver(list => { if (list.some(m => !layer.contains(m.target))) later(); });
  const offLang = onLang(() => { if (step >= 0) draw(inCard()); });

  function start() {
    if (step >= 0) stop('', true);
    if (!layer) build(); came = document.activeElement; step = -1; layer.hidden = false;
    document.addEventListener('keydown', onKey, true); addEventListener('resize', later);
    document.addEventListener('transitionend', later, true);
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    move(1);
  }
  function stop(why = 'skip', quiet = false) {
    const back = inCard(); step = -1; watch.disconnect(); cancelAnimationFrame(frame); frame = 0; layer.hidden = true;
    document.removeEventListener('keydown', onKey, true); removeEventListener('resize', later);
    document.removeEventListener('transitionend', later, true);
    if (back && came?.isConnected && came !== document.body) came.focus({ preventScroll: true });
    else if (back) document.activeElement.blur();
    if (!quiet) { remember(why); onDone(why); }
  }
  return {
    start, stop, help: helpHTML, get open() { return step >= 0; },
    startOnce() { if (!seen()) start(); }, // kali pertama sahaja
    destroy() { if (step >= 0) stop('', true); offLang(); layer?.remove(); layer = null; },
  };
}
