// Rekod gambar tapak: gambar konduit dan paip sebelum plaster, dilekat pada muka dinding. Tiada DOM.
// p.shots = [{ id, pic, wall, side, pos, date, note, r }]   r = lebar ÷ tinggi gambar; wall kosong = belum diletak pada dinding
// Gambar disimpan berasingan (photo-store.js); projek hanya menyimpan idnya, jadi sejarah undur kekal kecil.
import { clamp } from './geometry.js';
import { hash } from './mats.js';
import { allFaces } from './rooms.js';
import { wallById, wallLen } from './walls.js';
import { faceOf, placeOnFace, splitPoints } from './wall-net.js';

export const MAX_SHOTS = 60, MAX_PHOTO = 500000; // aksara data URL bagi satu gambar
const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, ID = /^g[0-9a-z]{4,14}$/, DATE = /^\d{4}-\d\d-\d\d$/;
const photos = new Map();

export function addPhoto(url) {
  if (typeof url !== 'string' || url.length > MAX_PHOTO || !PHOTO.test(url)) return null;
  const id = 'g' + hash(url).toString(36).padStart(4, '0');
  photos.set(id, url);
  return id;
}
export const photoOf = id => photos.get(id) || null;
export const photoIds = p => (p.shots || []).map(q => q.pic);

/* ---------- fail projek ---------- */
export function readShots(list, p, newId) {
  const out = [], number = v => Number.isFinite(+v) ? +v : 0;
  for (const q of Array.isArray(list) ? list.slice(0, MAX_SHOTS) : []) {
    const pic = addPhoto(q?.img) || (ID.test(q?.pic) ? q.pic : null);
    if (!pic) continue;
    out.push({
      id: newId(q.id), pic, wall: wallById(p, q.wall) ? q.wall : '', side: q.side === -1 ? -1 : 1, pos: Math.round(clamp(number(q.pos), 0, 1e6)),
      date: DATE.test(q.date) ? q.date : '', note: typeof q.note === 'string' ? q.note.slice(0, 300) : '', r: clamp(number(q.r) || 4 / 3, .2, 5),
    });
  }
  return out;
}
// Projek dengan gambarnya sekali, untuk fail projek.
export const withPhotos = p => p.shots ? { ...p, shots: p.shots.map(q => ({ ...q, ...(photoOf(q.pic) && { img: photoOf(q.pic) }) })) } : p;

/* ---------- kedudukan ---------- */
// Gambar ialah bukti: jika dindingnya dibuang, gambar kekal dan menunggu dinding baru.
export function cleanShots(p) {
  for (const q of p.shots || []) {
    const w = wallById(p, q.wall);
    if (w) q.pos = Math.round(clamp(q.pos, 0, wallLen(w)));
    else q.wall = '';
  }
}
export const onShotSplit = (p, oldId, newId, s) => splitPoints(p.shots || [], oldId, newId, s);
export const shotPlace = (p, q) => faceOf(p, q, allFaces(p)); // { f, s } atau null
export const placeShot = (p, q, f, s = f.len / 2) => Object.assign(q, f ? placeOnFace(p, f, clamp(s, 0, f.len)) : { wall: '' });
// [{ f, shots: [{ q, no, s }] }] mengikut huruf dinding; f = null untuk yang belum diletak.
export function shotGroups(p) {
  const F = allFaces(p), all = (p.shots || []).map((q, i) => ({ q, no: i + 1, at: faceOf(p, q, F) }));
  return [...F, null]
    .map(f => ({ f, shots: all.filter(z => (z.at?.f || null) === f).map(({ q, no, at }) => ({ q, no, s: at?.s })).sort((a, b) => a.s - b.s || a.no - b.no) }))
    .filter(g => g.shots.length);
}
