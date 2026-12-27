import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs'; import { hasEN, setLang } from '../js/i18n.js';
import * as M from '../js/model.js'; import { CATALOG, CATS, FINISHES, FLOORS, BAYS, nameOf } from '../js/catalog.js';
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
  const p = M.sampleProject(); p.cams[0].aspect = 1.7; p.items[0].style = 1; assert.deepEqual(M.parseProject(JSON.stringify(p)), p); assert.ok(!('aspect' in M.parseProject(JSON.stringify(p)).cams[1]));
  for (const t of ['', '{}', 'null', '{"v":1}', '[1]']) assert.throws(() => M.parseProject(t), /bukan fail projek/);
  const bad = M.sampleProject(); bad.items[0].color = '"><script>'; bad.items[1].w = 'NaN'; bad.items[2].type = 'ghost'; bad.id = '<b>';
  const q = M.parseProject(JSON.stringify(bad)); assert.equal(q.items[0].color, 'putih'); assert.equal(q.items[1].w, 500); assert.equal(q.items.length, p.items.length - 1); assert.doesNotMatch(q.id, /</);
});
test('panjang ditaip = panjang dalaman, termasuk bentuk L dan dinding serong', () => {
  const draw = (start, S) => { const p = M.emptyProject(), path = M.pathStart(p, start); let at = start; for (const [dx, dy, n] of S) at = M.drawPath(p, path, [at[0] + dx * 1000, at[1] + dy * 1000], n); return M.rooms(p); };
  const L = [[1, 0, 5000], [0, 1, 2000], [-1, 0, 3000], [0, 1, 2000], [-1, 0, 2000], [0, -1, 4000]];
  for (let i = 0; i < 6; i++) for (const m of [1, -1]) { // setiap bucu permulaan, dua arah pusingan
    const R = draw([1000, 1000], [...L.slice(i), ...L.slice(0, i)].map(([x, y, n]) => [x * m, y, n])); assert.equal(R.length, 1, `mula ${i} arah ${m}`);
    assert.deepEqual(R[0].faces.map(f => f.len).sort(), L.map(q => q[2]).sort());
  }
  const p = M.emptyProject(), path = M.pathStart(p, [0, 0]); let at = [0, 0]; for (const q of [[1000, 0, 3000], [1000, 1000, 2000], [0, 1000, 2500]]) at = M.drawPath(p, path, [at[0] + q[0], at[1] + q[1]], q[2]);
  M.drawPath(p, path, [0, at[1]]); M.drawPath(p, path, [0, 0]); const F = M.rooms(p)[0].faces.map(f => f.len); near(F[0], 3000); near(F[1], 2000); near(F[2], 2500);
});
test('taip panjang dari dinding ke dinding tebal', () => {
  const p = M.rectProject('x', 5000, 4000, 2700); p.walls[2].t = 200; const path = M.pathStart(p, [2000, -50]); M.drawPath(p, path, [2000, 1000], 3950); assert.equal(M.rooms(p).length, 2);
});
test('bukaan: jarak kiri tepat dengan lebar ganjil; siling direndahkan', () => {
  const p = M.rectProject('x', 4000, 3000, 2700), o = { id: 'o', wall: p.walls[0].id, kind: 'window', pos: 50 + 333 + 452.5, w: 905, h: 1200, sill: 2300 }; p.openings.push(o); M.clampOpening(p, o); assert.equal(M.openingsOnFace(p, M.allFaces(p)[0])[0].s - 452.5, 333);
  p.height = 1800; M.clampOpening(p, o); assert.deepEqual([o.sill, o.h], [1500, 300]);
});
test('barang panjang dipegang di hujung boleh dibawa ke dinding sebelah', () => {
  const p = M.rectProject('x', 5000, 4000, 2700), it = M.newItem(p, 'wardrobe', 1200, 300), s = M.snapItem(p, it, 1150, 2200, false, [1000, 0, 0]); assert.deepEqual([s.x, s.rot], [300, 270]);
});
test('keepIn menolak barang keluar dari dinding tetapi tidak ke dinding lain', () => {
  const p = M.rectProject('x', 5000, 4000, 2700), it = M.newItem(p, 'basecab', 900, 300), g = M.wallGaps(p, it); it.w = 2400; M.keepIn(p, it, g); assert.deepEqual([it.x, it.y], [1200, 300]);
  it.w = 6000; M.keepIn(p, it, M.wallGaps(p, { ...it, w: 2400 })); assert.equal(it.y, 300);
});
test('lebar rak ikut panel luar (18) dan separuh pembahagi (9)', () => {
  const it = M.newItem(M.emptyProject(), 'wardrobe', 0, 0), S = i => M.cabinetParts(it).fronts.find(f => f.t === 'shelf' && f.bay === i);
  assert.deepEqual([0, 1, 2].map(i => [S(i).x, S(i).w]), [[18, 773], [809, 782], [1609, 773]]); it.bays.length = 1; assert.equal(S(0).w, 2400 - 36);
});
test('import: id berganda, jenis salah dan fail terlalu besar', () => {
  const p = M.sampleProject(); p.items[1].id = p.items[0].id; p.items[2].id = ['a']; p.items[3].color = 'red'; p.rooms[0].floor = 'x'; const q = M.parseProject(JSON.stringify(p));
  assert.equal(new Set(q.items.map(i => i.id)).size, q.items.length); assert.ok(q.items.every(i => typeof i.id === 'string')); assert.equal(q.items[3].color, 'putih'); assert.equal(q.rooms[0].floor, 'oak');
  p.items.forEach((i, k) => i.style = ['1', 1.5, -1, null, 99][k]); assert.ok(M.parseProject(JSON.stringify(p)).items.every(i => !('style' in i)));
  p.walls = Array(3000).fill(p.walls[0]); assert.throws(() => M.parseProject(JSON.stringify(p)), /terlalu besar/);
});
test('semakan satu barang sama dengan semakan penuh', () => {
  const p = M.sampleProject(); p.items[4].x += 1500; p.items[9].y += 200; const all = M.issues(p); assert.ok(all.length); for (const it of p.items) assert.deepEqual(M.issues(p, it.id), all.filter(i => i.ids.includes(it.id)));
});
test('dwibahasa: semua nama ada terjemahan; data projek tidak berubah', () => {
  for (const s of [...CATALOG, ...FINISHES, ...FLOORS].map(q => q.name).concat(CATS, Object.values(BAYS).flatMap(b => [b.name, b.n, b.m]).filter(Boolean))) assert.ok(hasEN(s), s);
  const p = M.sampleProject(), was = JSON.stringify(p); p.items[0].name = 'Kabinet Pn. Siti';
  try {
    setLang('en'); assert.equal(M.rooms(p)[0].name, 'Ruang tamu'); assert.equal(nameOf(M.rooms(p)[0].name), 'Living room'); assert.equal(nameOf('Bilik 2'), 'Room 2'); assert.equal(nameOf(p.items[0].name), 'Kabinet Pn. Siti'); assert.equal(nameOf('Kaki'), 'Kaki');
    p.items.push(M.newItem(p, 'plant', p.items[0].x, p.items[0].y)); assert.match(M.issues(p)[0].msg, /^Kabinet Pn. Siti overlaps Plant$/); assert.equal(p.items.pop().name, 'Pokok'); assert.throws(() => M.parseProject('x'), /not a project file/);
    p.items[0].name = 'Kabinet TV'; assert.equal(JSON.stringify(p), was);
  } finally { setLang('ms'); }
});
test('dwibahasa: setiap teks yang dihantar ke t() ada dalam kamus', async () => {
  await import('../js/ui-text.js');
  const src = f => readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), miss = [];
  const dict = src('plan'); // plan.js perlukan DOM semasa diimport bersama, jadi kamusnya dibaca sebagai teks
  const FILES = ['bars', 'panels', 'dialogs', 'views', 'save', 'state', 'present', 'catalogue-ui', 'plan', 'plan-draw', 'project', 'items'];
  for (const f of FILES) {
    // t('…'), t(x ? '…' : '…'), dan add(…, '{0} …') dalam items.js
    const calls = src(f).matchAll(/\bt\((?:[^'()`]*(?:'\w+' )?\? )?'((?:[^'\\]|\\.)*)'(?: : '((?:[^'\\]|\\.)*)')?|\badd\(\[[^\]]*\], '([^']+)'/g);
    const texts = [...calls].flatMap(m => [m[1], m[2], m[3]]).filter(Boolean);
    assert.ok(texts.length > 0, f + ': tiada teks dijumpai');
    miss.push(...texts.filter(k => !hasEN(k) && !dict.includes(`'${k}': '`)).map(k => f + ': ' + k));
  }
  assert.deepEqual(miss, []);
});
test('wiring: titik ikut dinding yang dipecah, kekal selepas simpan dan buka', () => {
  const p = M.rectProject('Uji', 4000, 3000, 2700), w = p.walls[0], at = () => {
    const q = p.elec.points[0], v = M.wallById(p, q.wall);
    return M.round(M.along(v.a, M.wallDir(v), q.pos));
  };
  p.elec = { drop: 200, circuits: [{ id: 'c1', name: 'Soket', color: '#1565c0' }], points: [{ id: 'q1', kind: 'soket', wall: w.id, pos: 3000, side: 1, h: 300, gang: 2, circuit: 'c1' }] };
  const before = at();
  M.addWall(p, [1500, -50], [1500, 3050]);
  assert.notEqual(p.elec.points[0].wall, w.id); assert.deepEqual(at(), before);
  const q = M.parseProject(JSON.stringify(p));
  assert.equal(q.elec.points.length, 1); assert.deepEqual(M.parseProject(JSON.stringify(q)).elec, q.elec);
  assert.ok(!('elec' in M.parseProject(JSON.stringify({ ...p, elec: 'rosak' }))));
});
