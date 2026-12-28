// Helaian permukaan: pelan siling, pelan jubin lantai, kemasan pada pandangan dinding dan jadual kemasan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import { sheets, toSVG } from '../js/drawings.js';
import { ceilingSheets, offsets } from '../js/draw-ceiling.js';
import { tileSheets, clipLine } from '../js/draw-tile.js';
import { finishSheets } from '../js/draw-finish.js';
import { setLang } from '../js/i18n.js';
import { words, face, put, door, readable, bilingual } from './draw-help.js';

const window = (p, i, pos, x = {}) =>
  p.openings.push({
    id: 'w' + i + pos,
    wall: p.walls[i].id,
    kind: 'window',
    pos,
    w: 1200,
    h: 1000,
    sill: 1000,
    flip: false,
    swing: false,
    ...x,
  });
const room = (p, i, change) => M.setRoom(p, M.rooms(p)[i], change);
const skin = (p, l, s) => M.setSkin(p, face(p, l), M.readSkin(s));
const light = (p, x, y, type = 'downlight') => p.items.push(M.newItem(p, type, x, y));
const text = S => S.flatMap(words).join(' ');
const CEIL = { k: 'kotak', drop: 150, band: 500, cove: true };

function apartment() {
  const p = M.sampleProject();
  room(p, 0, { floor: 'jubinputih', tile: { w: 600, t: 600, start: 'tengah' }, ceil: CEIL });
  room(p, 1, { ceil: { ...CEIL, k: 'turun', drop: 200 } });
  skin(p, 'A', { k: 'panel' });
  skin(p, 'C', { k: 'wainscot' });
  skin(p, 'G', { k: 'marmar', start: 'kiri' });
  for (const x of [1000, 3000, 5000]) for (const y of [1000, 3500]) light(p, x, y);
  p.walls[0].color = '#aabbcc';
  return p;
}
function lShape() {
  const p = M.emptyProject('Bentuk L'),
    P = [[0, 0], [6000, 0], [6000, 2600], [3200, 2600], [3200, 5200], [0, 5200]]; // prettier-ignore
  P.forEach((a, i) => M.addWall(p, a, P[(i + 1) % 6]));
  room(p, 0, { name: 'Ruang tamu', floor: 'marmar', tile: { w: 800, t: 400, start: 'kiri' }, ceil: CEIL });
  light(p, 1600, 1300);
  light(p, 4600, 1300);
  light(p, 1600, 3900, 'pendant');
  return p;
}
function bathroom() {
  const p = M.rectProject('Bilik air', 1500, 2100, 2600);
  room(p, 0, { name: 'Bilik air', floor: 'jubinkelabu', tile: { w: 300, t: 300, start: 'tengah' }, ceil: { ...CEIL, band: 900 } }); // terlalu sempit
  for (const l of 'ABCD') skin(p, l, { k: 'jubin', w: 300, t: 600, h: l === 'D' ? 1200 : 0 });
  door(p, 2, 600, { w: 700 });
  window(p, 0, 800, { w: 600, h: 600, sill: 1500 });
  put(p, 'toilet', 'B', 1500);
  put(p, 'basin', 'D', 700);
  light(p, 750, 1050);
  return p;
}
function hall(size = 100, d = 9000) {
  const p = M.rectProject('Dewan', 15000, d, 4000);
  room(p, 0, { floor: 'jubinputih', tile: { w: size, t: size, start: 'tengah' }, ceil: CEIL });
  for (const l of 'ABCD') skin(p, l, { k: 'jubin', w: size, t: size });
  for (let i = 0; i < 30; i++) light(p, 1300 + (i % 6) * 2400, 1000 + Math.floor(i / 6) * 1700);
  return p;
}
// setiap teks: rekaan biasa, titik elektrik di siling, garis jarang dan kemasan separuh tinggi
function everything() {
  const p = hall(20, 13000);
  M.addWall(p, [7000, -50], [7000, 13050]);
  M.addWall(p, [11000, -50], [11000, 13050]);
  room(p, 0, { floor: 'jubinputih', tile: { w: 50, t: 50, start: 'kiri' }, ceil: CEIL });
  room(p, 1, { floor: 'oak', ceil: undefined });
  room(p, 2, { floor: 'simen', ceil: { ...CEIL, band: 2500, cove: false } });
  skin(p, 'A', { k: 'panel', h: 1200 });
  skin(p, 'B', { k: 'wainscot' });
  p.elec = { drop: 150, circuits: [], points: [{ id: 'k', kind: 'kipas', x: 3000, y: 4000, gang: 1, circuit: '', note: '' }] };
  return p;
}

test('helaian permukaan boleh dibaca dan dalam bingkai', () => {
  for (const p of [apartment(), lShape(), bathroom(), hall(), everything()]) {
    const S = sheets(p, '27/12/2026');
    readable(S);
    for (const s of S) assert.doesNotMatch(toSVG(s), /NaN|undefined|Infinity/);
  }
});
test('Inggeris: tiada teks Melayu dan nombor sama', () => {
  const draw = p => sheets(p, '27/12/2026').filter(s => !/Senarai|Item schedule|Butiran|Cabinet/.test(s.title));
  bilingual(['draw-ceiling.js', 'draw-tile.js', 'draw-finish.js'], [everything(), lShape(), bathroom()], draw, [apartment()]);
});

const sheet = (S, name) => S.find(s => s.title.startsWith(name));
test('tiada kemasan, siling atau lampu = tiada helaian baru', () => {
  const p = M.rectProject('x', 4000, 3000, 2700);
  put(p, 'wardrobe', 'A', 1500);
  assert.deepEqual([ceilingSheets(p), tileSheets(p), finishSheets(p)], [[], [], []]);
  assert.ok(!text(sheets(p)).includes('Kemasan:'));
});
test('pelan siling: lebar tepi, bukaan, aras dan kedudukan lampu sebagai rantaian', () => {
  const p = M.rectProject('x', 6000, 4000, 2700);
  room(p, 0, { ceil: CEIL });
  for (const x of [900, 2000, 2700]) light(p, x, 1100);
  const [plan, table] = ceilingSheets(p),
    w = words(plan);
  for (const n of ['500', '5000', '3000', '+2550', '+2700', '1100', '900', '700']) assert.ok(w.includes(n), n + ' tiada');
  const t = words(table).join(' ');
  assert.match(t, /5000 × 3000 9\.00 16\.0/); // luas turun 24 - 15, cove = keliling bukaan
  assert.match(t, /D: 2700 · A: 1100|A: 1100 · D: 2700/); // jadual memberi jarak penuh dari dinding
  const r = M.rooms(p)[0];
  assert.deepEqual(
    offsets(r, [5500, 3800]).map(k => k.gap),
    [200, 500],
  );
});
test('bilik terlalu sempit untuk tepi: turun semua dan diberitahu', () => {
  const S = ceilingSheets(bathroom());
  assert.ok(words(S[0]).includes('+2450') && !words(S[0]).includes('Lampu cove'));
  assert.match(text(S), /terlalu sempit untuk tepi keliling/);
});
test('titik elektrik di siling diukur juga, tetapi tidak dua kali di tempat lampu yang sama', () => {
  const p = M.rectProject('x', 4000, 3000, 2700),
    point = (id, x, y) => ({ id, kind: 'lampu', x, y, gang: 1, circuit: '', note: '' });
  light(p, 1000, 1000);
  p.elec = { drop: 150, circuits: [], points: [point('a', 1000, 1000), point('b', 3000, 1200)] };
  const t = words(ceilingSheets(p)[1]);
  assert.ok(t.includes('L2') && !t.includes('L3'));
});
test('grid jubin dipotong ikut bentuk bilik', () => {
  const Q = [[0, 0], [60, 0], [60, 26], [32, 26], [32, 52], [0, 52]]; // prettier-ignore
  assert.deepEqual(clipLine(Q, 0, 10), [[0, 52]]);
  assert.deepEqual(clipLine(Q, 0, 40), [[0, 26]]);
  assert.deepEqual(clipLine(Q, 1, 40), [[0, 32]]);
});
test('pelan jubin: potongan setiap tepi sama dengan grid, walaupun sangat nipis', () => {
  const p = M.rectProject('x', 4 * 603 + 107, 3 * 603 + 9, 2700);
  room(p, 0, { floor: 'jubinputih', tile: { w: 600, t: 600, start: 'kiri' } });
  const w = words(tileSheets(p)[0]),
    g = M.floorTiles(M.rooms(p)[0]);
  assert.ok(w.includes('107') && w.includes('9') && w.includes('B:107 · C:9'));
  for (const n of [g.full, g.cut]) assert.ok(w.includes(String(n)));
  const L = words(tileSheets(lShape())[0]); // dinding C dan D di lekuk L diukur sendiri
  for (const n of ['279', '82', '691', '264']) assert.ok(L.includes(n), n + ' tiada');
});
test('dua bilik kecil berkongsi satu helaian jubin', () => {
  const p = M.rectProject('Bilik air', 3000, 2000, 2700);
  M.addWall(p, [1500, -50], [1500, 2050]);
  for (const i of [0, 1]) room(p, i, { floor: 'jubinkelabu', tile: { w: 300, t: 600, start: 'tengah' } });
  const S = tileSheets(p);
  assert.equal(S.length, 1);
  readable(S);
});
test('pandangan dinding: tinggi kemasan dan aras siling pada rantaian; jadual luas dan jubin', () => {
  const p = bathroom(),
    S = sheets(p),
    D = words(S.find(s => s.title.includes('C & D')));
  for (const n of ['1200', '1250', '150']) assert.ok(D.includes(n), n + ' tiada');
  assert.match(D.join(' '), /300 × 600 mm · tinggi 1200 mm/);
  const t = words(sheet(S, 'Jadual kemasan')).join(' '),
    A = M.wallTiles(p, face(p, 'A'));
  assert.ok(t.includes(`3.31 ${A.full} ${A.cut} ${A.order}`)); // 1.5 × 2.45 tolak tingkap 0.36
  assert.match(t, /Dinding D, atas kemasan Cat #f4f1ea 2\.63/);
});
test('jubin kecil dalam dewan besar kekal ringan dan laju', () => {
  const p = hall(),
    t = performance.now(),
    S = [...ceilingSheets(p), ...tileSheets(p), ...finishSheets(p)];
  assert.ok(performance.now() - t < 1500); // longgar untuk mesin CI yang sibuk; biasanya di bawah 150 ms
  for (const s of S) assert.ok(s.o.length < 1500, s.title + s.o.length);
});
test('nama dari fail luar ditapis', () => {
  const p = bathroom();
  room(p, 0, { name: '<script>x</script>' });
  p.items[2].name = '<img onerror=x>';
  assert.doesNotMatch(sheets(p).map(toSVG).join(''), /<script|<img/);
});
