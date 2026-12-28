import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import { finishOf, floorOf } from '../js/catalog.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
function project() {
  const p = M.rectProject('Uji', 4000, 3000, 2700), id = M.addPic(PNG);
  p.mats = [{ id, name: 'Jubin <kedai>', hex: '#aabbcc', k: 'jubin', w: 300, t: 450 }];
  M.useMats(p.mats);
  M.setRoom(p, M.rooms(p)[0], { floor: id });
  const [f] = M.allFaces(p);
  M.setSkin(p, f, { ...M.readSkin({ k: 'jubin' }), color: id, w: 300, t: 450 });
  p.items.push({ ...M.newItem(p, 'basecab', 1000, 1000), color: id });
  return { p, id };
}

test('Bahan sendiri digunakan sebagai kemasan, lantai dan jubin dengan saiz sebenar', () => {
  const { p, id } = project();
  assert.equal(finishOf(id).name, 'Jubin <kedai>');
  assert.equal(floorOf(id).hex, '#aabbcc');
  const g = M.floorTiles(M.rooms(p)[0]);
  assert.deepEqual([g.tile.w, g.tile.t], [300, 450]);
});
test('Projek dalam browser tidak membawa gambar, tetapi fail projek membawanya', () => {
  const { p, id } = project();
  assert.ok(!JSON.stringify(p).includes('base64'));
  const q = M.parseProject(JSON.stringify(M.withPics(p)));
  assert.equal(q.mats[0].id, id);
  assert.ok(!JSON.stringify(q).includes('base64'));
  assert.equal(q.items[0].color, id);
  assert.equal(q.rooms[0].floor, id);
  assert.equal(M.allFaces(q).map(f => M.faceSkin(q, f)).find(Boolean).color, id);
});
test('id dalam fail dikira semula daripada gambar dan semua rujukan ikut', () => {
  const { p, id } = project();
  const text = JSON.stringify(M.withPics(p)).replaceAll(id, 'mabcd1234');
  assert.equal(M.parseProject(text).items[0].color, id);
});
test('Gambar berbahaya atau id asing ditolak', () => {
  for (const bad of ['javascript:alert(1)', 'data:image/svg+xml;base64,AAAA', PNG + '")', 'data:image/png;base64,' + 'A'.repeat(M.MAX_PIC)]) assert.equal(M.addPic(bad), null);
  const { p } = project(), o = JSON.parse(JSON.stringify(p));
  o.mats = [{ id: '"><img>', name: 'x', img: 'x' }];
  const q = M.parseProject(JSON.stringify(o));
  assert.equal(q.mats, undefined);
  assert.equal(q.items[0].color, 'putih');
});
test('Ubah saiz bahan mengubah jubin yang mengikutinya', () => {
  const { p } = project(), [f] = M.allFaces(p);
  M.resizeMat(p, p.mats[0], { w: 600 });
  assert.equal(M.faceSkin(p, f).w, 600);
  assert.equal(M.floorTiles(M.rooms(p)[0]).tile.w, 600);
});
test('Buang bahan meninggalkan warna purata', () => {
  const { p, id } = project();
  M.removeMat(p, id);
  assert.equal(p.mats, undefined);
  assert.equal(p.items[0].color, '#aabbcc');
  assert.equal(M.rooms(p)[0].floor, 'simen');
  assert.ok(!JSON.stringify(p).includes(id));
});
