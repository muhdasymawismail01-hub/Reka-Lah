import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/model.js'; import { CATALOG } from '../js/catalog.js';
const near = (a, b) => assert.ok(Math.abs(a - b) <= 1, `${a} ≈ ${b}`);

test('bilik segi empat: ukuran dalaman tepat', () => {
  const p = M.rectProject('x', 4000, 3000, 2700), [r] = M.rooms(p);
  assert.equal(M.rooms(p).length, 1); near(r.area, 12e6); assert.deepEqual(r.faces.map(f => f.len), [4000, 3000, 4000, 3000]);
  assert.equal(r.faces[0].label, 'A'); near(r.faces[0].p[1], 0); near(r.faces[0].p[0], 0);
});
test('dinding baru membahagi bilik kepada dua', () => {
  const p = M.rectProject('x', 4000, 3000, 2700); M.addWall(p, [2000, -50], [2000, 3050]);
  assert.equal(p.walls.length, 7); const R = M.rooms(p); assert.equal(R.length, 2); near(R[0].area, 1950 * 3000);
});
test('dinding melintang melebihi bilik dan dinding bertindih', () => {
  const p = M.rectProject('x', 4000, 3000, 2700); M.addWall(p, [2000, -500], [2000, 3500]); assert.equal(M.rooms(p).length, 2);
  const q = M.rectProject('x', 4000, 3000, 2700); M.addWall(q, [-50, -50], [4050, -50]); assert.equal(q.walls.length, 4);
});
test('muka segaris digabung selepas dinding dipecah', () => {
  const p = M.sampleProject(), R = M.rooms(p); assert.equal(R.length, 2); assert.deepEqual(R.map(r => r.faces.length), [4, 4]);
  assert.deepEqual(R[1].faces.map(f => f.len), [3600, 4500, 3600, 4500]);
});
test('tukar panjang dinding: bilik kekal segi empat, bukaan kekal di dalam', () => {
  const p = M.rectProject('x', 4000, 3000, 2700), w = p.walls[0]; p.openings.push({ id: 'o', wall: w.id, kind: 'window', pos: 3500, w: 1000, h: 1000, sill: 900 });
  M.setWallLength(p, w.id, 2500); assert.deepEqual(M.rooms(p)[0].faces.map(f => f.len), [2500, 3000, 2500, 3000]);
  const o = p.openings[0]; assert.ok(o.pos + o.w / 2 <= 2600);
});
test('pecah dinding memindahkan bukaan ke bahagian betul', () => {
  const p = M.rectProject('x', 4000, 3000, 2700), w = p.walls[0], o = { id: 'o', wall: w.id, kind: 'door', pos: 3000, w: 800, h: 2100, sill: 0 }; p.openings.push(o);
  const c = M.openingCenter(p, o); M.addWall(p, [2000, -50], [2000, 3050]); assert.deepEqual(M.openingCenter(p, o), c); assert.notEqual(o.wall, w.id);
});
test('lekat pada dinding: belakang rapat dan menghadap dalam', () => {
  const p = M.rectProject('x', 4000, 3000, 2700);
  for (const [x, y, ex] of [[2000, 350, [2000, 300, 0]], [3700, 1500, [3700, 1500, 90]], [2000, 2650, [2000, 2700, 180]], [350, 1500, [300, 1500, 270]]]) {
    const it = M.newItem(p, 'tallcab', x, y), s = M.snapItem(p, it, x, y); assert.deepEqual([s.x, s.y, s.rot], ex);
  }
  const it = M.newItem(p, 'tallcab', 0, 0); assert.equal(M.snapItem(p, it, 340, 300).x, 300);
});
test('amaran: bertindih, dinding, pintu; tiada amaran palsu', () => {
  const p = M.rectProject('x', 5000, 4000, 2700), add = (t, x, y, r = 0) => { const i = M.newItem(p, t, x, y); i.rot = r; p.items.push(i); return i; };
  add('sofaL', 1400, 900); add('coffee', 1000, 1350); add('dining', 3800, 2500); add('chair', 3800, 2000); add('rug', 1500, 1500); add('tv', 1400, 60);
  p.items.pop(); assert.deepEqual(M.issues(p), []);
  add('plant', 1400, 500); assert.match(M.issues(p)[0].msg, /bertindih/); p.items.pop();
  add('plant', 100, 3000); assert.match(M.issues(p)[0].msg, /dinding/); p.items.pop();
  p.openings.push({ id: 'o', wall: p.walls[2].id, kind: 'door', pos: 2000, w: 900, h: 2100, sill: 0 }); const c = M.openingCenter(p, p.openings[0]);
  add('plant', c[0], 3600); assert.match(M.issues(p)[0].msg, /pintu/);
});
test('contoh projek tiada amaran', () => assert.deepEqual(M.issues(M.sampleProject()), []));
test('lebar bahagian kabinet sentiasa berjumlah sama', () => {
  const p = M.emptyProject(), it = M.newItem(p, 'wardrobe', 0, 0), sum = a => a.reduce((x, y) => x + y, 0);
  for (const [w, ws] of [[2400, [0, 0, 0]], [2401, [600, 0, 0]], [2000, [700, 700, 700]], [500, [600, 0, 0]]]) { it.w = w; it.bays.forEach((b, i) => b.w = ws[i]); assert.equal(sum(M.bayWidths(it)), w); }
  it.w = 2400; it.bays.forEach((b, i) => b.w = i ? 0 : 600); assert.deepEqual(M.bayWidths(it), [600, 900, 900]);
  for (const d of CATALOG.filter(d => d.bays)) { const c = M.newItem(p, d.id, 0, 0), { fronts, y0, y1 } = M.cabinetParts(c); for (const f of fronts) assert.ok(f.x >= 0 && f.x + f.w <= c.w + .01 && f.y >= y0 - .01 && f.y + f.h <= y1 + .01, d.id); }
});
test('fail projek: pergi balik sama; fail rosak ditolak; nilai pelik dibersihkan', () => {
  const p = M.sampleProject(); assert.deepEqual(M.parseProject(JSON.stringify(p)), p);
  for (const t of ['', '{}', 'null', '{"v":1}', '[1]']) assert.throws(() => M.parseProject(t), /bukan fail projek/);
  const bad = M.sampleProject(); bad.items[0].color = '"><script>'; bad.items[1].w = 'NaN'; bad.items[2].type = 'ghost'; bad.id = '<b>';
  const q = M.parseProject(JSON.stringify(bad)); assert.equal(q.items[0].color, 'putih'); assert.equal(q.items[1].w, 500); assert.equal(q.items.length, p.items.length - 1); assert.doesNotMatch(q.id, /</);
});
