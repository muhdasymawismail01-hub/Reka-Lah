// Simpanan dalam browser. localStorage boleh disekat; app mesti terus berjalan tanpanya.
const PREFIX = 'interior3d:', PROJECT = 'p:', TIME = 't:';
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
}
// Senarai projek, yang terbaru dahulu.
export function projectList() {
  const keys = attempt(() => Object.keys(localStorage), []).filter(k => k.startsWith(PREFIX + PROJECT));
  const read = k => attempt(() => {
    const { id, name, client } = JSON.parse(localStorage.getItem(k));
    return { id, name, client, time: +get(TIME + id) || 0 };
  });
  return keys.map(read).filter(Boolean).sort((a, b) => b.time - a.time);
}
