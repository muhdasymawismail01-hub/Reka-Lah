// Dwibahasa. Teks asal dalam kod ialah Bahasa Melayu dan menjadi kunci kamus Inggeris.
// Guna:   t('Tinggi siling (mm)')   t('{0} bertindih dengan {1}', a, b)
// Kamus:  setiap modul daftar teksnya sendiri dengan addEN({ 'Teks Melayu': 'English text' }).
// Teks tanpa terjemahan kekal Melayu. t() tidak menapis HTML: esc() di tempat paparan seperti biasa.
const EN = new Map(), listeners = new Set();
let lang = 'ms';

export const LANGS = { ms: 'BM', en: 'EN' };
export function addEN(dict) { for (const [k, v] of Object.entries(dict)) EN.set(k, v); }
export const hasEN = s => EN.has(s);
export const getLang = () => lang;
export const locale = () => lang === 'en' ? 'en-MY' : 'ms-MY';
export function setLang(l) { l = l === 'en' ? 'en' : 'ms'; if (l === lang) return; lang = l; listeners.forEach(f => f(l)); }
export function onLang(f) { listeners.add(f); return () => listeners.delete(f); }
export function t(s, ...args) {
  const text = lang === 'en' && EN.has(s) ? EN.get(s) : String(s ?? '');
  return args.length ? text.replace(/\{(\d+)\}/g, (m, i) => i < args.length ? String(args[i]) : m) : text;
}
// Teks tetap dalam index.html: data-t (isi), data-t-title, data-t-label (aria-label), data-t-ph (placeholder).
export function applyDOM(root = document) {
  root.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
  for (const [a, k] of [['title', 'tTitle'], ['aria-label', 'tLabel'], ['placeholder', 'tPh']]) root.querySelectorAll(`[data-t-${{ tTitle: 'title', tLabel: 'label', tPh: 'ph' }[k]}]`).forEach(e => e.setAttribute(a, t(e.dataset[k])));
  if (root === document) { document.documentElement.lang = lang; root.querySelectorAll('#lang [data-l]').forEach(e => e.classList.toggle('on', e.dataset.l === lang)); }
}

addEN({
  'Pelan': 'Plan', 'Lukisan': 'Drawings', ' tukang': '', 'Bentang': 'Present', 'Katalog': 'Catalogue', 'Sifat': 'Properties', 'Tutup': 'Close', 'Paparan': 'View',
  'Undur': 'Undo', 'Undur (Ctrl+Z)': 'Undo (Ctrl+Z)', 'Buat semula': 'Redo', 'Buat semula (Ctrl+Y)': 'Redo (Ctrl+Y)', 'Buka, simpan atau tukar projek': 'Open, save or switch projects',
  'Cari perabot': 'Search furniture', 'Kategori': 'Category', 'Memuatkan…': 'Loading…',
});
