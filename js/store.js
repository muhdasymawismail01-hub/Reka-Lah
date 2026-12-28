// Simpanan dalam browser. localStorage boleh disekat; app mesti terus berjalan tanpanya.
const PREFIX = 'interior3d:', PROJECT = 'p:', TIME = 't:', PIC = 'm:';
const attempt = (f, fallback) => { try { return f(); } catch { return fallback; } };

export const get = k => attempt(() => localStorage.getItem(PREFIX + k), null);
export const set = (k, v) => attempt(() => { localStorage.setItem(PREFIX + k, v); return true; }, false);
const remove = k => attempt(() => localStorage.removeItem(PREFIX + k));

export const readProject = id => get(PROJECT + id);
export function writeProject(id, text) {
  set('last', id);
  set(TIME + id, String(Date.now()));
  return set(PROJECT + id, text);
}
export function deleteProject(id) {
  remove(PROJECT + id);
  remove(TIME + id);
  dropPics();
}
// Gambar bahan dikongsi antara projek. Pulangkan false kalau ada yang tidak muat.
export const readPic = id => get(PIC + id);
export const writePics = (ids, picOf) => ids.every(id => get(PIC + id) || !picOf(id) || set(PIC + id, picOf(id)));
const keysOf = kind => attempt(() => Object.keys(localStorage), []).filter(k => k.startsWith(PREFIX + kind));
export const projectTexts = () => keysOf(PROJECT).map(k => localStorage.getItem(k)).join();
function dropPics() { // buang gambar yang tidak digunakan oleh mana-mana projek
  const all = projectTexts();
  for (const k of keysOf(PIC)) if (!all.includes(k.slice((PREFIX + PIC).length))) remove(k.slice(PREFIX.length));
}
// Senarai projek, yang terbaru dahulu.
export function projectList() {
  const read = k => attempt(() => {
    const { id, name, client } = JSON.parse(localStorage.getItem(k));
    return { id, name, client, time: +get(TIME + id) || 0 };
  });
  return keysOf(PROJECT).map(read).filter(Boolean).sort((a, b) => b.time - a.time);
}
