import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import * as W from '../js/wiring.js';
import { takeoff, takeoffText } from '../js/takeoff.js';
import { wiringSheets } from '../js/wiring-sheets.js';
import { setLang } from '../js/i18n.js';
import { kitchen, readable, words } from './draw-help.js';

// DB di 1000 (tinggi 1800) dan dua soket pada satu dinding; larian pada 2550.
function wall() {
  const p = M.rectProject('x', 5000, 4000, 2700),
    w = p.walls[0].id,
    at = (kind, pos, x) => W.newPoint(kind, { wall: w, pos, ...x }, kind === 'db' ? '' : 'c');
  p.elec = { drop: 150, circuits: [{ id: 'c', name: 'Soket', color: '#1565c0' }, { id: 'z', name: 'Kosong', color: '#2e7d32' }], points: [] };
  p.elec.points.push(at('db', 1000), at('soket', 2000), at('soket', 3000, { gang: 1 }));
  return W.cleanElec(p) && p;
}
test('panjang konduit dan wayar dikira dengan tangan: turun ke titik dua kali, turun ke DB sekali', () => {
  const p = wall(), [c, ...rest] = takeoff(p).circuits;
  assert.equal(rest.length, 0, 'litar kosong tidak disenaraikan');
  assert.equal(W.routes(p)[0].length, 750 + 2000 + 2 * 2250); // 7250
  assert.equal(c.conduit, 8000); // 7.25 m + 10% = 7.98
  assert.equal(c.wire, 39000); // (7.25 + 4.5) × 3 teras + 10% = 38.8
  p.elec.circuits[0].cores = 1;
  assert.equal(takeoff(p).circuits[0].wire, 13000);
});
test('bilangan titik dan kotak', () => {
  const p = wall();
  p.elec.points.push(W.newPoint('lampu', { x: 2000, y: 2000 }, 'c'));
  const n = Object.fromEntries(takeoff(p).items.map(q => [q.name, q.n]));
  assert.deepEqual(n, {
    'Papan agihan (DB)': 1, 'Soket 13A 1 gang': 1, 'Soket 13A 2 gang': 1, 'Lampu siling': 1,
    'Kotak dinding 1 gang': 1, 'Kotak dinding 2 gang': 1, 'Kotak lampu dan kipas': 1,
  });
});
test('tiada wiring atau tiada DB: tiada panjang rekaan', () => {
  const p = M.sampleProject();
  delete p.elec;
  assert.deepEqual(takeoff(p).items, []);
  const q = wall();
  q.elec.points.shift();
  assert.deepEqual([takeoff(q).conduit, takeoff(q).wire, takeoff(q).circuits[0].cut], [0, 0, 2]);
  assert.match(takeoffText(q, String), /2 titik belum bersambung/);
});
test('MCB, kabel dan teras kekal selepas simpan dan buka; data rosak dibersihkan', () => {
  const p = wall();
  Object.assign(p.elec.circuits[0], { mcb: '20A', cable: '2.5 mm²', cores: 4 });
  const e = W.parseElec(JSON.parse(JSON.stringify(p.elec)), p).circuits;
  assert.deepEqual(e, p.elec.circuits);
  Object.assign(p.elec.circuits[0], { mcb: 9, cable: 'x'.repeat(99), cores: 500 });
  const [c] = W.parseElec(p.elec, p).circuits;
  assert.deepEqual([c.mcb, c.cable.length, c.cores], [undefined, 30, 9]);
});
test('jadual DB menunjukkan apa yang diisi, dan ruang kosong jika belum', () => {
  const p = wall(), board = () => words(wiringSheets(p).find(s => s.title === 'Jadual DB'));
  assert.ok(board().includes('..............'));
  Object.assign(p.elec.circuits[0], { mcb: '20A', cable: '2.5 mm²' });
  assert.ok(board().includes('20A') && board().includes('2.5 mm²') && !board().includes('..............'));
});
test('helaian dan teks salinan dalam Inggeris', () => {
  const auto = p => ({ ...p, elec: W.autoPoints(p) }), cut = wall();
  cut.elec.points.shift();
  const draw = p => wiringSheets(p).filter(s => /Jadual DB|DB schedule|Senarai barang|materials/.test(s.title));
  try {
    for (const p of [auto(kitchen()), auto(M.sampleProject()), cut]) {
      setLang('ms');
      readable(draw(p));
      setLang('en');
      const S = draw(p);
      assert.equal(S.length, 2);
      readable(S);
      assert.doesNotMatch(S.flatMap(s => [s.title, ...words(s)]).join(' '), /Jadual|Disambung|Teras|teras|Bilangan|Jumlah|Wayar|Konduit|Kotak|titik/);
    }
    assert.doesNotMatch(takeoffText(auto(kitchen()), String), /teras|Kotak|Wayar|Senarai|Konduit/);
  } finally {
    setLang('ms');
  }
});
