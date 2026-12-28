import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import { DOORS, doorLines, doorArea } from '../js/doors.js';
import { sheets } from '../js/drawings.js';

const room = () => M.rectProject('Uji', 4000, 3000, 2700);
const on = (p, type, label, s) => {
  const f = M.allFaces(p).find(q => q.label === label), it = M.newItem(p, type, 0, 0);
  Object.assign(it, M.snapItem(p, it, ...M.along(M.along(f.p, f.d, s), f.n, it.d / 2)));
  p.items.push(it);
  return it;
};
const gap = (p, it, label) => M.wallGaps(p, it).find(g => g.f.label === label)?.gap;
const wallOf = (p, label) => M.allFaces(p).find(f => f.label === label).walls[0];

test('kabinet ikut dinding di belakangnya, barang di tengah kekal', () => {
  const p = room(), cab = on(p, 'tvcab', 'A', 2000), table = M.newItem(p, 'coffee', 2000, 1500);
  p.items.push(table);
  const x = cab.x, y = cab.y;
  M.follow(p, () => M.moveWall(p, wallOf(p, 'A'), 500)) || assert.fail();
  assert.equal(gap(p, cab, 'A'), 0);
  assert.equal(Math.abs(cab.y - y), 500);
  assert.deepEqual([cab.x, table.x, table.y], [x, 2000, 1500]);
});
test('almari di sudut ikut dinding sisi, tetapi yang muat dinding ke dinding tidak', () => {
  const p = room(), cab = on(p, 'tallcab', 'A', 300);
  const side = M.allFaces(p).find(f => gap(p, cab, f.label) === 0 && f.label !== 'A').label;
  M.follow(p, () => M.moveWall(p, wallOf(p, side), 300));
  assert.deepEqual([gap(p, cab, 'A'), gap(p, cab, side)], [0, 0]);
  const q = room(), full = on(q, 'wardrobe', 'A', 2000);
  Object.assign(full, { w: 4000, x: 2000 });
  M.follow(q, () => M.moveWall(q, wallOf(q, 'B'), 300));
  assert.equal(full.x, 2000);
});
test('dinding yang dipusing membawa barang tanpa masuk ke dalam dinding', () => {
  const p = room(), cab = on(p, 'tvcab', 'A', 2000), w = M.wallById(p, wallOf(p, 'A'));
  M.follow(p, () => M.moveNode(p, w.b, [w.b[0], w.b[1] - 700]));
  assert.ok(Math.abs(gap(p, cab, 'A')) <= 2, String(gap(p, cab, 'A')));
  assert.equal(M.issues(p).length, 0);
});
test('perubahan yang ditolak tidak mengubah barang', () => {
  const p = room(), cab = on(p, 'tvcab', 'A', 2000), was = JSON.stringify(cab);
  assert.equal(M.follow(p, () => M.setWallLength(p, wallOf(p, 'A'), 10)), false);
  assert.equal(JSON.stringify(cab), was);
});
test('amaran bukaan bertindih; tingkap di atas pintu dibenarkan', () => {
  const p = room(), wall = p.walls[0].id, base = { wall, flip: false, swing: false };
  p.openings.push({ ...base, id: 'a', kind: 'door', pos: 1500, w: 900, h: 2100, sill: 0 }, { ...base, id: 'b', kind: 'window', pos: 1900, w: 900, h: 400, sill: 2200 });
  assert.equal(M.issues(p).length, 0);
  p.openings[1].sill = 900;
  assert.deepEqual(M.issues(p)[0].ids, ['a', 'b']);
});
test('jenis pintu disimpan, dilukis dan disemak semasa dibuka', () => {
  const p = room(), o = { id: 'd', wall: p.walls[0].id, kind: 'door', pos: 2000, w: 1800, h: 2100, sill: 0, flip: false, swing: false };
  for (const { id } of DOORS) {
    p.openings = [{ ...o, style: id }];
    assert.equal(M.parseProject(JSON.stringify(p)).openings[0].style, id);
    assert.ok(sheets(p).length > 1);
    assert.equal(doorArea(o, 50).length, 4);
  }
  assert.equal(doorLines({ ...o, style: 'gelangsar' }, 50).length, 2);
  p.openings = [{ ...o, style: '<x>' }];
  assert.equal(M.parseProject(JSON.stringify(p)).openings[0].style, undefined);
});
