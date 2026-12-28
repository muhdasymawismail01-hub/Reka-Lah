// Gambar tapak dalam IndexedDB: jauh lebih besar daripada localStorage. Boleh disekat oleh browser; pemanggil mendapat false.
import { addPhoto, photoOf } from './shots.js';

const NAME = 'interior3d-gambar', BOX = 'gambar';
const kept = new Set(); // yang pasti sudah disimpan
let opening = null;

function open() {
  opening ||= new Promise((ok, fail) => {
    const ask = indexedDB.open(NAME, 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore(BOX);
    ask.onsuccess = () => ok(ask.result);
    ask.onerror = () => fail(ask.error);
  }).catch(e => { opening = null; throw e; });
  return opening;
}
// Jalankan work(kotak) dalam satu transaksi; selesai hanya apabila data benar-benar ditulis.
async function inside(mode, work) {
  const db = await open();
  return new Promise((ok, fail) => {
    const job = db.transaction(BOX, mode), asks = work(job.objectStore(BOX));
    job.oncomplete = () => ok(asks.map(q => q.result));
    job.onerror = job.onabort = () => fail(job.error);
  });
}
export async function keepPhotos(ids) {
  const fresh = [...new Set(ids)].filter(id => !kept.has(id) && photoOf(id));
  if (!fresh.length) return true;
  try {
    await inside('readwrite', box => fresh.map(id => box.put(photoOf(id), id)));
    fresh.forEach(id => kept.add(id));
    navigator.storage?.persist?.().catch(() => {}); // minta browser jangan kosongkan simpanan ini
    return true;
  } catch { return false; }
}
// Muat gambar yang belum ada dalam ingatan. Pulangkan bilangan yang baru dimuat.
export async function loadPhotos(ids) {
  const need = [...new Set(ids)].filter(id => !photoOf(id));
  if (!need.length) return 0;
  try {
    const found = (await inside('readonly', box => need.map(id => box.get(id)))).map(addPhoto).filter(Boolean);
    found.forEach(id => kept.add(id));
    return found.length;
  } catch { return 0; }
}
// Buang gambar yang tidak disebut dalam teks mana-mana projek.
export async function sweepPhotos(text) {
  try {
    const [ids] = await inside('readonly', box => [box.getAllKeys()]), old = ids.filter(id => !text.includes(id));
    if (old.length) await inside('readwrite', box => old.map(id => box.delete(id)));
    old.forEach(id => kept.delete(id));
  } catch { /* cuba lagi pada pembuangan seterusnya */ }
}
