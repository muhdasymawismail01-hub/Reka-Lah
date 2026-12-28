import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import * as W from '../js/wiring.js';
import * as P from '../js/pipe.js';
import { autoPipe } from '../js/pipe-auto.js';
import { clashChecks, clashMarks, clashes } from '../js/clash.js';
import { clashSheets } from '../js/clash-sheets.js';
import '../js/drawings.js';
import { setLang } from '../js/i18n.js';
import { kitchen, readable, words } from './draw-help.js';

// Wiring: DB di 500, soket di socketAt. Paip: meter di 1000, paip sinki di tapAt; larian paip pada 2450.
function room(socketAt, tapAt, socketH = 300) {
  const p = M.rectProject('x', 6000, 4000, 2700), wall = p.walls[0].id;
  p.elec = {
    drop: 150, circuits: [{ id: 'c', name: 'Soket', color: '#1565c0' }],
    points: [W.newPoint('db', { wall, pos: 500 }), W.newPoint('soket', { wall, pos: socketAt, h: socketH }, 'c')],
  };
  p.pipe = { ...P.defaultPipe(), points: [P.newPipePoint('meter', { wall, pos: 1000 }), P.newPipePoint('ksinki', { wall, pos: tapAt })] };
  W.cleanElec(p);
  P.cleanPipe(p);
  return p;
}
const kinds = p => clashes(p).flatMap(q => q.spots.map(z => z.kind));

test('soket di antara meter dan paip: satu silang, di tempat yang betul', () => {
  const p = room(3000, 5000), [{ f, spots }] = clashes(p), E = W.elecOnFace(p, f).points.find(q => q.pt.kind === 'soket');
  assert.equal(spots.length, 1);
  assert.deepEqual([spots[0].kind, spots[0].s, spots[0].h], ['silang', E.s, 2450]);
  assert.deepEqual([spots[0].circuits, spots[0].systems], [['c'], ['sejuk']]);
  const [x, y] = clashMarks(p)[0], pos = W.pointPos(p, p.elec.points[1]);
  assert.ok(Math.hypot(x - pos.x, y - pos.y) < 2);
});
test('soket di luar larian paip atau di dinding lain: tiada pertembungan', () => {
  assert.deepEqual(kinds(room(5600, 4000)), []);
  const p = room(3000, 5000);
  p.pipe.points.forEach(q => (q.wall = p.walls[2].id));
  assert.deepEqual(kinds(p), []);
});
test('garis turun yang terlalu rapat berkongsi alur; konduit di belakang titik paip juga dikesan', () => {
  assert.ok(kinds(room(4030, 4000)).includes('selari'));
  assert.ok(!kinds(room(4200, 4000)).includes('selari'));
  assert.ok(kinds(room(4030, 4000)).includes('titik'));
});
test('projek berubah: hasil dikira semula', () => {
  const p = room(3000, 5000);
  assert.equal(kinds(p).length, 1);
  p.elec.points[1].pos = 5600;
  assert.deepEqual(kinds(p), []);
  p.pipe = undefined;
  assert.deepEqual(clashes(p), []);
});
test('amaran menamakan titik yang boleh dipilih dalam setiap panel', () => {
  const p = room(3000, 5000);
  assert.deepEqual(clashChecks(p, W.elecOnFace).map(c => [c.level, c.ids]), [['nota', [p.elec.points[1].id]]]);
  assert.deepEqual(clashChecks(p, P.pipeOnFace)[0].ids, []);
  assert.match(clashChecks(p, W.elecOnFace)[0].msg, /\d+ mm dari kiri pada tinggi 2450 mm/);
});
test('lukisan: setiap pertembungan bernombor, boleh dibaca, dalam dua bahasa', () => {
  const k = kitchen();
  k.elec = W.autoPoints(k);
  k.pipe = autoPipe(k);
  for (const p of [room(3000, 5000), room(4030, 4000), k]) {
    const S = clashSheets(p), n = clashes(p).flatMap(q => q.spots).length;
    assert.ok(n && S.length);
    const all = S.flatMap(words);
    for (let i = 1; i <= n; i++) assert.ok(all.includes(String(i)));
    readable(S);
    try {
      setLang('en');
      const E = clashSheets(p);
      readable(E);
      assert.doesNotMatch(E.flatMap(s => [s.title, ...words(s)]).join(' '), /paip|konduit|Bersilang|alur|dari kiri/);
    } finally {
      setLang('ms');
    }
  }
  assert.deepEqual(clashSheets(M.sampleProject()), []);
});
