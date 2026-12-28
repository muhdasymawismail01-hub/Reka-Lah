// Jenis pintu. `style` pada bukaan; tiada style = pintu berengsel biasa. Bentuk di sini dikongsi oleh pelan dan lukisan tukang.
import { addEN } from './i18n.js';

export const DOORS = [
  { id: 'ayun', name: 'Berengsel' }, { id: 'gelangsar', name: 'Gelangsar kaca' },
  { id: 'lipat', name: 'Lipat' }, { id: 'terbuka', name: 'Ruang terbuka' },
];
export const isDoor = o => o.kind === 'door';
export const doorStyle = o => DOORS.some(d => d.id === o.style) ? o.style : 'ayun';
export const swings = o => isDoor(o) && doorStyle(o) === 'ayun';
export const oneSided = o => o.w < 1100; // pintu lipat sempit: dua panel di satu sebelah sahaja
export const lets = o => o.kind === 'window' || ['gelangsar', 'terbuka'].includes(doorStyle(o)); // cahaya siang boleh masuk

const FOLD = [.36, .933]; // arah panel lipat yang separuh terbuka
// Lipatan sebagai senarai laluan [u, v]: u dari hujung a dinding, v merentas dinding.
function folds(o, half) {
  const v = o.swing ? -1 : 1, a = o.pos - o.w / 2, b = o.pos + o.w / 2;
  const leaf = (from, k, size) => [[from, v * half], [from + k * size * FOLD[0], v * (half + size * FOLD[1])], [from + 2 * k * size * FOLD[0], v * half]];
  if (oneSided(o)) return [o.flip ? leaf(b, -1, o.w / 2) : leaf(a, 1, o.w / 2)];
  return [leaf(a, 1, o.w / 4), leaf(b, -1, o.w / 4)];
}
const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1], [u0, v0]];
// Laluan garisan untuk pintu bukan berengsel. half = separuh tebal dinding.
export function doorLines(o, half) {
  const a = o.pos - o.w / 2, b = o.pos + o.w / 2, lap = 30, z = Math.min(40, half * .7);
  if (doorStyle(o) === 'gelangsar') return [rect(a, o.pos + lap, -z, 0), rect(o.pos - lap, b, 0, z)];
  return doorStyle(o) === 'lipat' ? folds(o, half) : [];
}
// Kawasan yang diambil oleh pintu, sebagai satu poligon.
export function doorArea(o, half) {
  const a = o.pos - o.w / 2, b = o.pos + o.w / 2, deep = doorStyle(o) === 'lipat' ? o.w / (oneSided(o) ? 2 : 4) * FOLD[1] : 0;
  return o.swing ? rect(a, b, -half - deep, half).slice(0, 4) : rect(a, b, -half, half + deep).slice(0, 4);
}

addEN({
  'Berengsel': 'Hinged', 'Gelangsar kaca': 'Glass sliding', 'Lipat': 'Folding', 'Ruang terbuka': 'Open passage', 'Jenis pintu': 'Door type',
  'Pintu gelangsar': 'Sliding door', 'Pintu lipat': 'Folding door',
});
export const doorName = o => ({ ayun: 'Pintu', gelangsar: 'Pintu gelangsar', lipat: 'Pintu lipat', terbuka: 'Ruang terbuka' })[doorStyle(o)];
