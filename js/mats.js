// Bahan daripada gambar pengguna: jubin, laminate, kain, wallpaper. Tiada DOM.
// p.mats = [{ id, name, hex, k, w, t }]   k: MAT_KINDS; w × t = saiz sebenar yang diliputi gambar (mm); hex = warna purata
// Gambar disimpan berasingan daripada projek supaya sejarah undur kekal kecil. id dikira daripada gambar, jadi gambar sama = id sama.
import { addEN } from './i18n.js';

export const MAT_KINDS = [{ id: 'jubin', name: 'Jubin' }, { id: 'rata', name: 'Laminate, kain atau wallpaper' }];
export const MAX_MATS = 40, MAX_PIC = 400000; // aksara data URL bagi satu gambar
const PIC = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, ID = /^m[0-9a-z]{4,14}$/;
const pics = new Map();
let own = [], stored = () => null;

const isPic = s => typeof s === 'string' && s.length <= MAX_PIC && PIC.test(s);
export function hash(s) { // cyrb53
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909);
  b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}
export function addPic(url) {
  if (!isPic(url)) return null;
  const id = 'm' + hash(url).toString(36).padStart(4, '0');
  pics.set(id, url);
  return id;
}
export const picSource = f => { stored = f; }; // simpanan browser, dibaca apabila gambar pertama kali diperlukan
export function picOf(id) {
  if (!pics.has(id)) {
    const url = stored(id);
    if (isPic(url)) pics.set(id, url);
  }
  return pics.get(id) || null;
}
export const useMats = list => { own = list || []; }; // bahan projek yang sedang dibuka
export const matOf = id => own.find(m => m.id === id);

/* ---------- fail projek ---------- */
const size = (v, d) => Number.isFinite(+v) && +v > 0 ? Math.round(Math.min(6000, Math.max(20, +v))) : d;
// Pulangkan { mats, ids }: ids memadankan id dalam fail dengan id sebenar.
export function readMats(list) {
  const mats = [], ids = new Map();
  for (const m of Array.isArray(list) ? list.slice(0, MAX_MATS) : []) {
    const id = addPic(m?.img) || (ID.test(m?.id) ? m.id : null);
    if (!id) continue;
    ids.set(m.id, id);
    if (mats.some(q => q.id === id)) continue;
    mats.push({
      id, name: typeof m.name === 'string' && m.name.trim() ? m.name.slice(0, 60) : 'Bahan', hex: /^#[0-9a-f]{6}$/i.test(m.hex) ? m.hex : '#b8b2a8',
      k: m.k === 'jubin' ? 'jubin' : 'rata', w: size(m.w, 600), t: size(m.t, 600),
    });
  }
  return { mats, ids };
}
// Teks projek yang lengkap dengan gambarnya, untuk fail dan pemindahan antara versi app.
export const withPics = p => p.mats ? { ...p, mats: p.mats.map(m => ({ ...m, img: picOf(m.id) })) } : p;

/* ---------- guna, ubah dan buang ---------- */
const skinsOf = p => p.walls.flatMap(w => Object.values(w.skin || {}));
export function resizeMat(p, m, change) { // jubin yang mengikut saiz bahan turut berubah
  const same = q => q && q.w === m.w && q.t === m.t, users = [
    ...skinsOf(p).filter(s => s.color === m.id), ...p.rooms.filter(r => r.floor === m.id).map(r => r.tile),
  ].filter(same);
  Object.assign(m, change);
  for (const q of users) Object.assign(q, { w: m.w, t: m.t });
}
export function removeMat(p, id) { // yang masih menggunakannya mendapat warna puratanya
  const { hex } = p.mats.find(m => m.id === id);
  for (const q of [...p.items, ...skinsOf(p)]) if (q.color === id) q.color = hex;
  for (const r of p.rooms) if (r.floor === id) r.floor = 'simen';
  p.mats = p.mats.filter(m => m.id !== id);
  if (!p.mats.length) delete p.mats;
}
addEN({ 'Laminate, kain atau wallpaper': 'Laminate, fabric or wallpaper', 'Bahan': 'Material' });
