import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';

const room = (w = 4000, d = 3000) => { const p = M.rectProject('Uji', w, d, 2700); return [p, () => M.rooms(p)[0]]; };
const total = xs => xs.reduce((n, [a, b]) => n + b - a, 0) + (xs.length - 1) * M.GROUT;

test('jubin memenuhi panjang; dari tengah memberi hujung yang sama dan tidak nipis', () => {
  for (const size of [100, 300, 600]) for (let L = 350; L < 5000; L += 37) {
    for (const start of ['tengah', 'kiri']) {
      const xs = M.tileSpan(L, size, start), first = xs[0][1] - xs[0][0], last = xs.at(-1)[1] - xs.at(-1)[0];
      assert.ok(Math.abs(total(xs) - L) <= 2 * M.GROUT + 1, `${L} ${size} ${start}`);
      if (start === 'tengah') assert.ok(Math.abs(first - last) <= M.GROUT + 1, `${L} ${size}: ${first} ${last}`);
      if (start === 'tengah' && L > size * 2) assert.ok(first > size / 2 - 6, `${L} ${size}: ${first}`);
    }
  }
});
test('kiraan jubin lantai sepadan dengan luas, termasuk bilik bentuk L', () => {
  const [p, r] = room(3 * 603 - 3, 2 * 603 - 3);
  M.setRoom(p, r(), { floor: 'jubinputih' });
  assert.deepEqual([M.floorTiles(r()).full, M.floorTiles(r()).cut], [6, 0]);
  const L = M.emptyProject(), P = [[0, 0], [4000, 0], [4000, 2000], [2000, 2000], [2000, 4000], [0, 4000]];
  P.forEach((a, i) => M.addWall(L, a, P[(i + 1) % 6]));
  M.setRoom(L, M.rooms(L)[0], { floor: 'marmar' });
  const g = M.floorTiles(M.rooms(L)[0]), area = M.rooms(L)[0].area;
  assert.ok((g.full + g.cut) * 603 * 603 >= area && g.full * 600 * 600 <= area);
});
test('kemasan dinding: sisi berasingan, ikut simpan dan buka, bukaan ditolak', () => {
  const p = M.sampleProject(), F = M.allFaces(p), B = F.find(f => f.label === 'B'), H = F.find(f => f.label === 'H');
  const plain = M.readSkin({ k: 'jubin' });
  M.setSkin(p, B, plain);
  assert.equal(M.faceSkin(p, B).k, 'jubin');
  if (H.walls.includes(B.walls[0])) assert.equal(M.faceSkin(p, H), null);
  const q = M.parseProject(JSON.stringify(p)), n = M.wallTiles(q, M.allFaces(q).find(f => f.label === 'B'));
  q.openings = [];
  const whole = M.wallTiles(q, M.allFaces(q).find(f => f.label === 'B'));
  assert.ok(n.full < whole.full);
  M.setSkin(p, B, null);
  assert.ok(p.walls.every(w => !w.skin));
  assert.equal(M.readSkin({ k: '__proto__' }), null);
});
test('siling keliling: tepi turun, tengah kekal, dan bilik sempit turun semua', () => {
  const [p, r] = room();
  M.setRoom(p, r(), { ceil: { k: 'kotak', drop: 150, band: 500, cove: true } });
  assert.deepEqual([M.ceilingAt(p, [100, 100]), M.ceilingAt(p, [2000, 1500])], [2550, 2700]);
  assert.equal(M.ceilingOf(p, r()).hole.length, 4);
  M.setRoom(p, r(), { ceil: { k: 'kotak', drop: 150, band: 1450, cove: true } });
  assert.equal(M.ceilingAt(p, [2000, 1500]), 2550);
  const cab = M.newItem(p, 'wardrobe', 2000, 300);
  cab.h = 2600;
  p.items.push(cab);
  assert.equal(M.issues(p).length, 1);
});
