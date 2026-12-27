// Unit paparan: mm, cm atau kaki dan inci. Projek sentiasa disimpan dalam mm; di sini hanya apa yang ditaip dan dibaca.
import { t, addEN } from './i18n.js';

const INCH = 25.4, FOOT = 304.8, PARTS = 8; // inci dipapar hingga 1/8
const SQFT = FOOT * FOOT;
export const UNITS = ['mm', 'cm', 'ft'];
let unit = 'mm';

export const getUnit = () => unit;
export function setUnit(u) { unit = UNITS.includes(u) ? u : 'mm'; }
export const unitName = (u = unit) => u === 'ft' ? t('kaki') : u;
export const stepMm = () => ({ mm: 10, cm: 10, ft: INCH })[unit]; // satu tekanan anak panah dalam medan
export const keypad = () => unit === 'ft' ? 'text' : 'decimal'; // papan nombor telefon tiada tanda ' dan "

/* ---------- papar ---------- */
function feet(mm) {
  const all = Math.round(Math.abs(mm) / INCH * PARTS), ft = Math.floor(all / (12 * PARTS)), rest = all % (12 * PARTS);
  const inch = Math.floor(rest / PARTS);
  let top = rest % PARTS, low = PARTS;
  while (top && top % 2 === 0) { top /= 2; low /= 2; }
  const inches = [inch || !top ? inch : '', top ? `${top}/${low}` : ''].filter(q => q !== '').join(' ');
  const text = !ft ? inches + '"' : rest ? `${ft}'${inches}"` : `${ft}'`;
  return (mm < 0 && all ? '-' : '') + text;
}
export const len = mm => unit === 'ft' ? feet(mm) : String(unit === 'cm' ? +(mm / 10).toFixed(1) : Math.round(mm));
export const lenUnit = mm => unit === 'ft' ? feet(mm) : `${len(mm)} ${unit}`;
export const area = (mm2, digits = 1) => unit === 'ft' ? t('{0} kaki²', Math.round(mm2 / SQFT)) : `${(mm2 / 1e6).toFixed(digits)} m²`;
export const run = mm => unit === 'ft' ? t('{0} kaki', Math.round(mm / FOOT)) : `${(mm / 1000).toFixed(1)} m`;
// Tukar "300 mm" atau "300, 450 mm" di dalam ayat kepada unit semasa.
export const inText = text => text.replace(/((?:\d+, )*\d+) mm\b/g, (all, list) => {
  const values = list.split(', ').map(Number);
  return values.map((v, i) => i === values.length - 1 ? lenUnit(v) : len(v)).join(', ');
});

/* ---------- baca ---------- */
const plain = s => /^\d*\.?\d+$|^\d+\.$/.test(s) ? +s : NaN;
const METRIC = { mm: 1, cm: 10, m: 1000 };
function readInches(s) { // 6, 6.5, 1/2, 6 1/2
  const m = /^(\d+(?:\.\d+)?)?\s*(?:(\d+)\/([1-9]\d*))?$/.exec(s);
  return m && s ? +(m[1] || 0) + (m[2] ? m[2] / m[3] : 0) : NaN;
}
function readFeet(s) { // 10, 10.5, 10'6", 10 ft 6 1/2 in, 10 6, 6"
  const marked = /^([\d.]+)\s*(?:'|ft|kaki)\s*(.*?)\s*(?:"|inci|in)?$/.exec(s);
  if (marked) return plain(marked[1]) * FOOT + (marked[2] ? readInches(marked[2]) * INCH : 0);
  const inches = /^(.+?)\s*(?:"|inci|in)$/.exec(s);
  if (inches) return readInches(inches[1]) * INCH;
  const pair = /^(\d+)[\s-]+(\d+(?:\.\d+)?(?:\s+\d+\/\d+)?)$/.exec(s);
  if (pair) return +pair[1] * FOOT + readInches(pair[2]) * INCH;
  return s.includes('/') ? readInches(s) * INCH : plain(s) * FOOT;
}
// Teks yang ditaip => mm bulat, atau NaN. Unit yang ditulis (60cm, 3.5 m, 10'6") sentiasa dihormati.
export function toMm(text) {
  const s = String(text).trim().toLowerCase().replace(/[’‘′]/g, "'").replace(/[”“″]|''/g, '"')
    .replace(/,(?=\d{3}(?!\d))/g, '').replace(',', '.');
  const metric = /^(.+?)\s*(mm|cm|m)$/.exec(s);
  if (metric) return Math.round(plain(metric[1]) * METRIC[metric[2]]);
  return Math.round(unit === 'ft' || /['"]|ft|kaki|in/.test(s) ? readFeet(s) : plain(s) * METRIC[unit]);
}
// Medan yang tidak diubah memulangkan mm asal, bukan nilai paparan yang sudah dibundarkan.
export function readField(input) {
  if (input.value === input.defaultValue && input.dataset.mm) return +input.dataset.mm;
  return input.value.trim() === '' ? '' : toMm(input.value);
}
const quote = s => s.replace(/"/g, '&quot;');
export const fieldAttrs = mm => `type="text" inputmode="${keypad()}" autocomplete="off" data-mm="${mm}" value="${mm === '' ? '' : quote(len(mm))}"`;
// Anak panah atas/bawah menambah atau mengurangkan nilai, seperti medan nombor biasa.
export function stepField(e) {
  const input = e.target, by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
  if (!by || input.dataset?.mm === undefined) return;
  const now = readField(input);
  e.preventDefault();
  if (!Number.isFinite(now) || now === '') return;
  input.value = len(Math.max(0, now + by * stepMm()));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

addEN({ 'kaki': 'ft', '{0} kaki²': '{0} sq ft', '{0} kaki': '{0} ft' });
