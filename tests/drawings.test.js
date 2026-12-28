import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import { fixPoint, sheets, toSVG } from '../js/drawings.js';
import { STYLES } from '../js/styles.js';
import * as K from '../js/draw-kit.js';
import * as L from '../js/draw-plan.js';
import * as V from '../js/draw-wall.js';
import { setLang } from '../js/i18n.js';
import { words, B, face, put, door, readable, kitchen, crowded, bilingual } from './draw-help.js';
const D = { ...K, ...L, ...V },
  { PW, PH } = K;
test('set lukisan contoh lengkap dan semua dalam kertas', () => {
  const S = sheets(M.sampleProject(), '27/12/2026');
  assert.deepEqual([S[0].title, S[1].title], ['Pelan lantai', 'Pandangan dinding A & B']);
  assert.ok(S.some(s => s.title === 'Butiran kabinet'));
  assert.ok(S.some(s => s.title === 'Senarai barang'));
  for (const s of S) {
    for (const q of s.o)
      for (const [x, y] of q.pts || [[q.x ?? q.x1, q.y ?? q.y1]])
        assert.ok(x >= 0 && x <= PW && y >= 0 && y <= PH, s.title + JSON.stringify(q));
    assert.doesNotMatch(toSVG(s), /NaN|undefined/);
  }
});
test('ukuran pada lukisan sama dengan model', () => {
  const p = M.rectProject('x', 3300, 2750, 2600),
    it = M.newItem(p, 'wardrobe', 0, 0);
  it.w = 2100;
  it.h = 2400;
  it.bays.forEach((b, i) => (b.w = i ? 0 : 500));
  Object.assign(it, M.snapItem(p, it, 1050, 300));
  delete it.face;
  p.items.push(it);
  const t = words(sheets(p)[1]);
  for (const n of ['3300', '2100', '1200', '500', '800', '2600', '2400', '200']) assert.ok(t.includes(n), n + ' tiada');
});
test('projek kosong dan nama berbahaya', () => {
  assert.deepEqual(sheets(M.emptyProject()), []);
  const p = M.sampleProject();
  p.name = '<img onerror=x>';
  assert.doesNotMatch(toSVG(sheets(p)[0]), /<img/);
});
test('kedudukan barang guna dua dinding berserenjang', () => {
  const p = M.sampleProject();
  for (const it of p.items) {
    const [a, b] = fixPoint(p, it);
    assert.ok(Math.abs(a.f.d[0] * b.f.d[0] + a.f.d[1] * b.f.d[1]) < 0.01, it.name);
  }
});
test('tiada teks bertindih atau keluar bingkai, termasuk projek padat, kecil dan besar', () => {
  const tiny = M.rectProject('Stor', 1500, 1200, 2400),
    big = M.rectProject('Dewan', 15000, 9000, 4000);
  put(tiny, 'shelf', 'A', 450);
  door(tiny, 2, 800, { w: 700, swing: true });
  put(big, 'wardrobe', 'A', 3000, { w: 6000, h: 3000 });
  for (const p of [M.sampleProject(), kitchen(), crowded(), tiny, big]) readable(sheets(p, '27/12/2026'));
});
test('nama, client, nota dan petunjuk yang panjang tidak dipotong', () => {
  const p = crowded(),
    S = sheets(p),
    all = S.map(s => words(s).join(' '));
  assert.ok(all.every(t => t.includes(p.client.split(' ').at(-1)) && t.includes('Selangor')));
  const list = S.filter(s => s.title === 'Senarai barang')
    .map(s => words(s).join(' '))
    .join(' ');
  for (let i = 0; i < 34; i++) assert.ok(list.includes('TAMAT' + i), 'nota ' + i);
  const A = words(S[1]);
  for (let i = 1; i <= 34; i++) assert.ok(A.filter(t => t === String(i)).length >= 2, 'nombor ' + i); // pada lukisan dan pada petunjuk
});
test('skala yang ditulis sama dengan mm kertas', () => {
  const p = kitchen(),
    S = sheets(p),
    s = +S[0].scale.slice(2),
    C = D.planLayout(p),
    a = C.at([0, 0]),
    b = C.at([5200, 0]);
  assert.equal(C.s, s);
  assert.ok(Math.abs((b[0] - a[0]) * s - 5200) < 0.01);
  const e = +words(S[1])
      .find(t => / · 1:/.test(t))
      .split('1:')[1],
    r = S[1].o.find(q => q.k === 'poly' && q.w === 0.45);
  assert.ok(Math.abs((r.pts[1][0] - r.pts[0][0]) * e - 5200) < 0.01);
  assert.ok(Math.abs((r.pts[2][1] - r.pts[1][1]) * e - 2700) < 0.01);
});
test('pandangan dinding: kiri ke kanan dan engsel pintu sama seperti dilihat dari dalam bilik', () => {
  const p = M.rectProject('x', 4000, 3000, 2700);
  put(p, 'tallcab', 'C', 300);
  door(p, 2, 1000);
  door(p, 2, 2500, { flip: true, swing: true });
  const f = face(p, 'C'),
    W = D.wallData(p, f);
  assert.ok(W.I[0].b < 700);
  assert.ok(M.corners(W.I[0].it).every(q => q[0] > 3300)); // menghadap dinding bawah, kiri ialah sebelah kanan pelan
  for (const q of W.O) {
    // engsel mengikut arah dinding, seperti scene.js
    const w = p.walls[2],
      k = q.o.flip ? 1 : -1,
      h = [w.a[0] + M.wallDir(w)[0] * (q.o.pos + k * 450), w.a[1]],
      u = (h[0] - f.p[0]) * f.d[0];
    assert.ok(Math.abs(u - (q.left ? q.a : q.b)) < 1);
    assert.equal(q.inward, !q.o.swing);
  }
});
test('kabinet atas dan bawah ada rantaian sendiri', () => {
  const p = M.rectProject('x', 4000, 3000, 2700);
  put(p, 'basecab', 'A', 1000);
  put(p, 'wallcab', 'A', 1500);
  const W = D.wallData(p, face(p, 'A'));
  assert.deepEqual(
    [W.low, W.high],
    [
      [100, 1900],
      [600, 2400],
    ],
  );
});
test('butiran kabinet: setiap bahagian ada ukuran laci, rak, kaki dan kepak', () => {
  const p = M.rectProject('x', 4000, 3000, 2700),
    it = put(p, 'basecab', 'A', 1500, { bays: [B('laci', 3), B('raklaci', 2, 1), B('pintu', 2, 1)] }),
    t = words(sheets(p).find(s => s.title === 'Butiran kabinet')),
    { fronts } = M.cabinetParts(it);
  for (const n of ['B1', 'B2', 'B3', '240', '220', '500', '720', '100', '40', '615']) assert.ok(t.includes(n), n + ' tiada');
  for (const f of fronts.filter(f => f.t === 'shelf')) assert.ok(t.includes(String(Math.round(f.y + f.h))));
});
test('barang serong tidak diberi lebar palsu', () => {
  const p = M.rectProject('x', 5000, 4000, 2700),
    it = M.newItem(p, 'basecab', 2000, 800);
  it.rot = 30;
  p.items.push(it);
  const W = D.wallData(p, face(p, 'A'));
  assert.equal(W.I.length, 1);
  assert.ok(W.I[0].slant && !W.low.length);
  assert.match(words(sheets(p).at(-1)).join(' '), /pusing 30°/);
});
test('dinding tanpa bilik, sekatan dan dinding dikongsi tetap diukur', () => {
  const p = M.emptyProject();
  M.addWall(p, [0, 0], [4000, 0]);
  M.addWall(p, [4000, 0], [4000, 3000]);
  door(p, 1, 1500);
  for (const n of ['4000', '3000', '900', '1050']) assert.ok(words(sheets(p)[0]).includes(n), n);
  const q = M.rectProject('x', 6000, 4000, 2700);
  M.addWall(q, [2500, -50], [2500, 1500]);
  for (const s of sheets(q).slice(0, 2)) for (const n of ['2450', '3450', '100']) assert.ok(words(s).includes(n), n);
  const r = M.rectProject('x', 6000, 4000, 2700);
  M.addWall(r, [2500, -50], [2500, 4050]);
  door(
    r,
    r.walls.findIndex(w => w.a[0] === 2500 && w.b[0] === 2500),
    1500,
  );
  for (const n of ['1000', '900', '2100']) assert.ok(words(sheets(r)[0]).includes(n), n);
});
test('pembantu boleh diguna semula untuk helaian tambahan', () => {
  const p = kitchen(),
    P = D.pen(),
    C = D.planLayout(p, 60);
  D.planItems(P, C, D.GHOST);
  D.planWalls(P, C);
  D.planLetters(P, C);
  D.planDims(P, C);
  D.planNames(P, C);
  const el = D.pairSheets(
    p,
    M.allFaces(p),
    () => 'Titik elektrik',
    (p, f, P, ...a) => {
      const W = D.wallData(p, f, false);
      W.high.push(731);
      W.vi.push(1234);
      W.key.push({ n: 'S1', name: 'Soket', info: 'tinggi 1234' });
      const c = D.wallLayout(W, ...a);
      D.wallFrame(P, c, ' · wiring');
      D.wallItems(P, c, D.GHOST);
      D.wallDims(P, c);
    },
  );
  const n = sheets(p).length,
    S = sheets(p, '', [{ title: 'Pelan wiring', scale: '1:' + C.s, o: P.all() }, ...el]);
  assert.equal(S.length, n + 3);
  assert.ok(words(S.at(-1)).includes(`${n + 3} / ${n + 3}`));
  for (const t of ['731', '1234', 'Soket']) assert.ok(words(S.at(-1)).includes(t), t);
  readable(S);
});
// projek yang menyentuh setiap teks tetap: pintu dua arah, tingkap, serong, sisi, luar bilik, masuk dinding, dinding kosong, dinding lepas, warna sendiri
function everything() {
  const p = kitchen(),
    add = (t, x, y, o) => p.items.push(Object.assign(M.newItem(p, t, x, y), o));
  p.name = 'Projek baru';
  p.rooms = [];
  door(p, 2, 2500);
  p.openings.push({ id: 'w', wall: p.walls[1].id, kind: 'window', pos: 1500, w: 1200, h: 1000, sill: 1000, flip: false, swing: false });
  p.items[1].style = 1;
  p.items[1].note = 'Pasang selepas cat';
  p.items[1].color = '#aabbcc';
  p.items[1].bays = [B('raklaci', 2, 2), B('rak', 0), B('pintu', 2, 1)];
  add('basecab', 4300, 2600, { rot: 30 });
  add('basecab', 350, 1800, { rot: 0 });
  add('chair', 9000, 9000, {});
  add('chair', 100, 3000, {});
  M.addWall(p, [8000, 0], [8000, 2000]);
  return p;
}
// Semua jenis bahagian baru, kabinet sudut dan mesin di bawah kepak.
function newBays() {
  const p = M.rectProject('x', 7000, 5000, 2700),
    bays = (...L) => ({ bays: L.map(([k, n, m = 0]) => ({ k, n, m, w: 0 })) });
  put(p, 'cornercab', 'A', 450);
  put(p, 'basecab', 'A', 2100, { w: 2400, ...bays(['lacibesar', 2], ['alat', 1], ['kaca', 2, 2], ['oven', 1]) });
  put(p, 'wardrobe', 'C', 2000, { grip: 'panjang', ...bays(['gantung', 2, 1], ['angkat', 2, 1], ['pintu', 2, 1]) });
  put(p, 'ovencab', 'C', 5000, { grip: 'tiada' });
  return p;
}
test('lukisan Inggeris: tiada teks tetap Melayu, nombor sama, muat dan tidak bertindih', () => {
  bilingual(
    ['drawings.js', 'draw-kit.js', 'draw-plan.js', 'draw-wall.js', 'draw-cabinet.js'],
    [everything(), newBays()],
    p => sheets(p, '27/12/2026'),
    [M.sampleProject(), crowded()],
  );
  setLang('en');
  try {
    assert.ok(words(sheets(everything())[0]).join(' ').includes('Verify all dimensions on site'));
  } finally {
    setLang('ms');
  }
  assert.equal(sheets(everything())[0].title, 'Pelan lantai');
});
test('gaya: nama pada butiran dan senarai, tanda muka ikut gaya, tiada gaya = 0, muat dalam dua bahasa', () => {
  const make = style => {
    const p = M.rectProject('x', 5000, 4000, 2700);
    put(p, 'basecab', 'A', 1500, { w: 800, style, bays: [B('laci', 2)] });
    put(p, 'sofa3', 'C', 2000, { style });
    return p;
  };
  const at = style => sheets(make(style)),
    page = S => S.find(s => s.title === 'Butiran kabinet'),
    n = (S, k) => page(S).o.filter(q => q.k === k).length,
    all = S => S.flatMap(words);
  const [a, b, c] = [0, 1, 2].map(at);
  assert.deepEqual(at(undefined), a);
  [a, b, c].forEach((S, i) => {
    assert.ok(words(page(S)).includes(STYLES.basecab[i]));
    assert.ok(
      all(S).some(t => t.endsWith('· ' + STYLES.sofa3[i])),
      STYLES.sofa3[i],
    );
  });
  assert.equal(n(b, 'line'), n(a, 'line') - 2);
  assert.equal(n(b, 'poly'), n(a, 'poly') + 2);
  assert.equal(n(b, 'circle'), n(a, 'circle') + 2); // pemegang diganti bingkai dan tombol
  const s = +words(page(b))
      .find(t => t.startsWith('Kabinet · 1:'))
      .split(':')[1],
    W = q => Math.round((q.pts[1][0] - q.pts[0][0]) * s);
  assert.equal(page(b).o.filter(q => q.k === 'poly' && q.pts.length === 4 && W(q) === 800 - 3 - 2 * 62).length, 2); // lebar bingkai sama dengan 3D
  const wall = S => S.find(q => q.title.includes('A & B')).o.filter(q => q.k === 'line' && q.w === 0.3).length;
  assert.equal(wall(c), wall(a) - 2); // tiada tanda pemegang
  const p = M.rectProject('x', 9000, 6000, 2700);
  Object.keys(STYLES).forEach((t, i) =>
    STYLES[t].forEach((_, k) => p.items.push(Object.assign(M.newItem(p, t, 500 + (i % 8) * 1000, 600 + (i >> 3) * 1200), { style: k }))),
  );
  try {
    for (const l of ['ms', 'en']) {
      setLang(l);
      readable(sheets(p).filter(s => s.title === (l === 'en' ? 'Item schedule' : 'Senarai barang') || /abinet/.test(s.title)));
    }
  } finally {
    setLang('ms');
  }
});
