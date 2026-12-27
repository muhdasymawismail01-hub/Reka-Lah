import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/model.js'; import * as D from '../js/drawings.js'; import { setLang } from '../js/i18n.js'; import { readFileSync } from 'node:fs'; const { fixPoint, sheets, toSVG, PW, PH } = D;
const words = s => s.o.filter(q => q.k === 'text').map(q => q.s), B = (k, n, m = 0, w = 0) => ({ k, n, m, w }), face = (p, l) => M.allFaces(p).find(f => f.label === l);
const put = (p, type, l, s, x = {}) => { const f = face(p, l), it = Object.assign(M.newItem(p, type, 0, 0), x); Object.assign(it, { rot: Math.atan2(-f.n[0], f.n[1]) * 180 / Math.PI, x: Math.round(f.p[0] + f.d[0] * s + f.n[0] * it.d / 2), y: Math.round(f.p[1] + f.d[1] * s + f.n[1] * it.d / 2) }); p.items.push(it); return it; };
const door = (p, i, pos, x = {}) => p.openings.push({ id: 'o' + i + pos, wall: p.walls[i].id, kind: 'door', pos, w: 900, h: 2100, sill: 0, flip: false, swing: false, ...x });
// kotak setiap teks pada kertas
const boxes = s => s.o.filter(q => q.k === 'text' && q.s).map(q => { const w = D.tw(q.s, q.size, q.b), r = q.r * Math.PI / 180, e = [Math.cos(r), Math.sin(r)], a = q.a === 'middle' ? -w / 2 : q.a === 'end' ? -w : 0; return { s: q.s, P: [[a, 0], [a + w, 0], [a + w, q.size * .7], [a, q.size * .7]].map(([i, j]) => [q.x + e[0] * i + e[1] * j, q.y + e[1] * i - e[0] * j]) }; });
function readable(S) {
  for (const s of S) {
    const T = boxes(s); T.forEach((a, i) => { for (const b of T.slice(i + 1)) assert.ok(!M.sat(a.P, b.P, .15), `${s.title}: "${a.s}" bertindih "${b.s}"`); });
    for (const [x, y] of [...T.flatMap(t => t.P), ...s.o.flatMap(q => q.pts || (q.k === 'line' ? [[q.x1, q.y1], [q.x2, q.y2]] : []))]) assert.ok(x >= 7.9 && x <= PW - 7.9 && y >= 7.9 && y <= PH - 7.9, s.title + ' keluar bingkai');
  }
}
function kitchen() {
  const p = M.rectProject('Dapur', 5200, 3600, 2700); put(p, 'tallcab', 'A', 300); put(p, 'basecab', 'A', 1500); put(p, 'sink', 'A', 2850); put(p, 'hob', 'A', 3600); put(p, 'basecab', 'A', 4550, { w: 1300, bays: [B('laci', 4), B('lacipintu', 2, 1)] });
  put(p, 'wallcab', 'A', 1500); put(p, 'hood', 'A', 3600); put(p, 'wallcab', 'A', 4550, { w: 1300 }); door(p, 2, 800, { swing: true }); return p;
}
function crowded() {
  const p = M.rectProject('Projek dengan nama yang sangat panjang untuk kondominium di Kuala Lumpur dan Selangor', 9000, 5000, 2800); p.client = 'Syarikat Pembangunan Hartanah Contoh Sdn. Bhd. cawangan utara';
  for (let i = 0; i < 34; i++) put(p, 'art', 'A', 200 + i * 260, { w: 200, h: 250, z: 900 + i % 5 * 110, name: 'Bingkai gambar keluarga di ruang tamu nombor ' + (i + 1), note: 'Paku dua titik, sahkan aras dengan laser sebelum menebuk, dan jangan tebuk di atas laluan wayar yang ditanda. TAMAT' + i });
  put(p, 'wardrobe', 'C', 3000, { name: 'Almari baju built-in penuh ke siling dengan cermin dan laci aksesori', bays: Array.from({ length: 8 }, (_, i) => B(['pintu', 'raklaci', 'lacipintu', 'laci', 'rak'][i % 5], 2 + i % 3, i % 5 < 3 ? 2 : 0)) }); return p;
}
test('set lukisan contoh lengkap dan semua dalam kertas', () => {
  const S = sheets(M.sampleProject(), '27/12/2026'); assert.deepEqual([S[0].title, S[1].title], ['Pelan lantai', 'Pandangan dinding A & B']);
  assert.ok(S.some(s => s.title === 'Butiran kabinet')); assert.ok(S.some(s => s.title === 'Senarai barang'));
  for (const s of S) { for (const q of s.o) for (const [x, y] of q.pts || [[q.x ?? q.x1, q.y ?? q.y1]]) assert.ok(x >= 0 && x <= PW && y >= 0 && y <= PH, s.title + JSON.stringify(q)); assert.doesNotMatch(toSVG(s), /NaN|undefined/); }
});
test('ukuran pada lukisan sama dengan model', () => {
  const p = M.rectProject('x', 3300, 2750, 2600), it = M.newItem(p, 'wardrobe', 0, 0); it.w = 2100; it.h = 2400; it.bays.forEach((b, i) => b.w = i ? 0 : 500);
  Object.assign(it, M.snapItem(p, it, 1050, 300)); delete it.face; p.items.push(it); const t = words(sheets(p)[1]);
  for (const n of ['3300', '2100', '1200', '500', '800', '2600', '2400', '200']) assert.ok(t.includes(n), n + ' tiada');
});
test('projek kosong dan nama berbahaya', () => { assert.deepEqual(sheets(M.emptyProject()), []); const p = M.sampleProject(); p.name = '<img onerror=x>'; assert.doesNotMatch(toSVG(sheets(p)[0]), /<img/); });
test('kedudukan barang guna dua dinding berserenjang', () => { const p = M.sampleProject(); for (const it of p.items) { const [a, b] = fixPoint(p, it); assert.ok(Math.abs(a.f.d[0] * b.f.d[0] + a.f.d[1] * b.f.d[1]) < .01, it.name); } });
test('tiada teks bertindih atau keluar bingkai, termasuk projek padat, kecil dan besar', () => {
  const tiny = M.rectProject('Stor', 1500, 1200, 2400), big = M.rectProject('Dewan', 15000, 9000, 4000); put(tiny, 'shelf', 'A', 450); door(tiny, 2, 800, { w: 700, swing: true }); put(big, 'wardrobe', 'A', 3000, { w: 6000, h: 3000 });
  for (const p of [M.sampleProject(), kitchen(), crowded(), tiny, big]) readable(sheets(p, '27/12/2026'));
});
test('nama, client, nota dan petunjuk yang panjang tidak dipotong', () => {
  const p = crowded(), S = sheets(p), all = S.map(s => words(s).join(' ')); assert.ok(all.every(t => t.includes(p.client.split(' ').at(-1)) && t.includes('Selangor')));
  const list = S.filter(s => s.title === 'Senarai barang').map(s => words(s).join(' ')).join(' '); for (let i = 0; i < 34; i++) assert.ok(list.includes('TAMAT' + i), 'nota ' + i);
  const A = words(S[1]); for (let i = 1; i <= 34; i++) assert.ok(A.filter(t => t === String(i)).length >= 2, 'nombor ' + i); // pada lukisan dan pada petunjuk
});
test('skala yang ditulis sama dengan mm kertas', () => {
  const p = kitchen(), S = sheets(p), s = +S[0].scale.slice(2), C = D.planLayout(p), a = C.at([0, 0]), b = C.at([5200, 0]); assert.equal(C.s, s); assert.ok(Math.abs((b[0] - a[0]) * s - 5200) < .01);
  const e = +words(S[1]).find(t => / · 1:/.test(t)).split('1:')[1], r = S[1].o.find(q => q.k === 'poly' && q.w === .45); assert.ok(Math.abs((r.pts[1][0] - r.pts[0][0]) * e - 5200) < .01); assert.ok(Math.abs((r.pts[2][1] - r.pts[1][1]) * e - 2700) < .01);
});
test('pandangan dinding: kiri ke kanan dan engsel pintu sama seperti dilihat dari dalam bilik', () => {
  const p = M.rectProject('x', 4000, 3000, 2700); put(p, 'tallcab', 'C', 300); door(p, 2, 1000); door(p, 2, 2500, { flip: true, swing: true });
  const f = face(p, 'C'), W = D.wallData(p, f); assert.ok(W.I[0].b < 700); assert.ok(M.corners(W.I[0].it).every(q => q[0] > 3300)); // menghadap dinding bawah, kiri ialah sebelah kanan pelan
  for (const q of W.O) { // engsel mengikut arah dinding, seperti scene.js
    const w = p.walls[2], k = q.o.flip ? 1 : -1, h = [w.a[0] + M.wallDir(w)[0] * (q.o.pos + k * 450), w.a[1]], u = (h[0] - f.p[0]) * f.d[0]; assert.ok(Math.abs(u - (q.left ? q.a : q.b)) < 1); assert.equal(q.inward, !q.o.swing);
  }
});
test('kabinet atas dan bawah ada rantaian sendiri', () => { const p = M.rectProject('x', 4000, 3000, 2700); put(p, 'basecab', 'A', 1000); put(p, 'wallcab', 'A', 1500); const W = D.wallData(p, face(p, 'A')); assert.deepEqual([W.low, W.high], [[100, 1900], [600, 2400]]); });
test('butiran kabinet: setiap bahagian ada ukuran laci, rak, kaki dan kepak', () => {
  const p = M.rectProject('x', 4000, 3000, 2700), it = put(p, 'basecab', 'A', 1500, { bays: [B('laci', 3), B('raklaci', 2, 1), B('pintu', 2, 1)] }), t = words(sheets(p).find(s => s.title === 'Butiran kabinet')), { fronts } = M.cabinetParts(it);
  for (const n of ['B1', 'B2', 'B3', '240', '220', '500', '720', '100', '40', '615']) assert.ok(t.includes(n), n + ' tiada'); for (const f of fronts.filter(f => f.t === 'shelf')) assert.ok(t.includes(String(Math.round(f.y + f.h))));
});
test('barang serong tidak diberi lebar palsu', () => { const p = M.rectProject('x', 5000, 4000, 2700), it = M.newItem(p, 'basecab', 2000, 800); it.rot = 30; p.items.push(it); const W = D.wallData(p, face(p, 'A')); assert.equal(W.I.length, 1); assert.ok(W.I[0].slant && !W.low.length); assert.match(words(sheets(p).at(-1)).join(' '), /pusing 30°/); });
test('dinding tanpa bilik, sekatan dan dinding dikongsi tetap diukur', () => {
  const p = M.emptyProject(); M.addWall(p, [0, 0], [4000, 0]); M.addWall(p, [4000, 0], [4000, 3000]); door(p, 1, 1500); for (const n of ['4000', '3000', '900', '1050']) assert.ok(words(sheets(p)[0]).includes(n), n);
  const q = M.rectProject('x', 6000, 4000, 2700); M.addWall(q, [2500, -50], [2500, 1500]); for (const s of sheets(q).slice(0, 2)) for (const n of ['2450', '3450', '100']) assert.ok(words(s).includes(n), n);
  const r = M.rectProject('x', 6000, 4000, 2700); M.addWall(r, [2500, -50], [2500, 4050]); door(r, r.walls.findIndex(w => w.a[0] === 2500 && w.b[0] === 2500), 1500); for (const n of ['1000', '900', '2100']) assert.ok(words(sheets(r)[0]).includes(n), n);
});
test('pembantu boleh diguna semula untuk helaian tambahan', () => {
  const p = kitchen(), P = D.pen(), C = D.planLayout(p, 60); D.planItems(P, C, D.GHOST); D.planWalls(P, C); D.planLetters(P, C); D.planDims(P, C); D.planNames(P, C);
  const el = D.pairSheets(p, D.wallFaces(p), () => 'Titik elektrik', (p, f, P, ...a) => { const W = D.wallData(p, f, false); W.high.push(731); W.vi.push(1234); W.key.push({ n: 'S1', name: 'Soket', info: 'tinggi 1234' }); const c = D.wallLayout(W, ...a); D.wallFrame(P, c, ' · wiring'); D.wallItems(P, c, D.GHOST); D.wallDims(P, c); });
  const n = sheets(p).length, S = sheets(p, '', [{ title: 'Pelan wiring', scale: '1:' + C.s, o: P.all() }, ...el]); assert.equal(S.length, n + 3); assert.ok(words(S.at(-1)).includes(`${n + 3} / ${n + 3}`)); for (const t of ['731', '1234', 'Soket']) assert.ok(words(S.at(-1)).includes(t), t); readable(S);
});
// projek yang menyentuh setiap teks tetap: pintu dua arah, tingkap, serong, sisi, luar bilik, masuk dinding, dinding kosong, dinding lepas, warna sendiri
function everything() {
  const p = kitchen(), add = (t, x, y, o) => p.items.push(Object.assign(M.newItem(p, t, x, y), o)); p.name = 'Projek baru'; p.rooms = []; door(p, 2, 2500); p.openings.push({ id: 'w', wall: p.walls[1].id, kind: 'window', pos: 1500, w: 1200, h: 1000, sill: 1000, flip: false, swing: false });
  p.items[1].note = 'Pasang selepas cat'; p.items[1].color = '#aabbcc'; p.items[1].bays = [B('raklaci', 2, 2), B('rak', 0), B('pintu', 2, 1)]; add('basecab', 4300, 2600, { rot: 30 }); add('basecab', 350, 1800, { rot: 0 }); add('chair', 9000, 9000, {}); add('chair', 100, 3000, {});
  M.addWall(p, [8000, 0], [8000, 2000]); return p;
}
test('lukisan Inggeris: tiada teks tetap Melayu, nombor sama, muat dan tidak bertindih', () => {
  const src = readFileSync(new URL('../js/drawings.js', import.meta.url), 'utf8'), dict = src.slice(src.indexOf('addEN({') + 7, src.indexOf('\n});')), keys = [...dict.matchAll(/'([^']*)': '([^']*)'/g)].filter(m => m[1] !== m[2]);
  const flat = S => S.flatMap(s => [s.title, s.scale, ...words(s)]).join('\n'), nums = S => S.map(s => words(s).join(' ').match(/\d+(\.\d+)?/g).sort()), rx = k => new RegExp('(?<![\\p{L}])' + k.split(/\{\d\}/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+?') + '(?![\\p{L}])', 'u');
  const one = S => flat(S).replace(/\s+/g, ' ');
  try {
    const p = everything(), ms = sheets(p, '27/12/2026'); for (const [, k] of keys) assert.match(one(ms), rx(k), 'projek ujian tidak menyentuh: ' + k);
    setLang('en'); const en = sheets(p, '27/12/2026'); for (const [, k, v] of keys) { assert.doesNotMatch(one(en), rx(k), 'masih Melayu: ' + k); assert.match(one(en), rx(v), 'tiada: ' + v); }
    assert.ok(one(en).includes('Pasang selepas cat')); assert.equal(en[0].title, 'Floor plan');
    for (const q of [p, M.sampleProject(), crowded()]) { setLang('ms'); const a = nums(sheets(q)); setLang('en'); const S = sheets(q); assert.deepEqual(nums(S), a); readable(S); }
  } finally { setLang('ms'); }
  assert.equal(sheets(everything())[0].title, 'Pelan lantai');
});
