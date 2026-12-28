import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import { BAYS, CATALOG } from '../js/catalog.js';
import { autoPoints } from '../js/wiring.js';
import { autoPipe } from '../js/pipe-auto.js';

const room = () => M.rectProject('x', 5000, 4000, 2700);
const cab = (p, k, n, m, over) => Object.assign(M.newItem(p, 'basecab', 2500, 300), { bays: [{ k, n, m, w: 0 }] }, over);

test('Setiap jenis bahagian mengisi ketinggian kabinet tanpa keluar atau bertindih', () => {
  const p = room();
  for (const k of Object.keys(BAYS).filter(k => !BAYS[k].fixed)) for (const h of [860, 2200]) for (const n of [0, 1, 3]) for (const m of [0, 1]) {
    const it = cab(p, k, n, m, { h }), { fronts, y0, y1 } = M.cabinetParts(it), S = fronts.filter(f => !['shelf', 'rail'].includes(f.t));
    for (const f of fronts) assert.ok(f.y >= (f.t === 'gap' ? 0 : y0 - .01) && f.y + f.h <= y1 + .01 && f.w > 0 && f.h > 0, `${k} ${h}`);
    const area = S.reduce((s, f) => s + f.w * f.h, 0), full = it.w * (k === 'alat' ? y1 : y1 - y0);
    assert.ok(area <= full + 1, `${k} ${h} bertindih`);
    if (k !== 'oven') assert.ok(Math.abs(area - full) < 1, `${k} ${h} tidak penuh`);
  }
});
test('Kabinet sudut masuk ke setiap bucu bilik dari kedua-dua dinding', () => {
  const p = room();
  for (const [x, y] of [[300, 300], [4700, 300], [4700, 3700], [300, 3700]]) for (const [dx, dy] of [[200, 0], [0, 200]]) {
    const it = M.newItem(p, 'cornercab', 0, 0), sx = x < 2500 ? 1 : -1, sy = y < 2000 ? 1 : -1;
    Object.assign(it, M.snapItem(p, it, x + sx * (150 + dx), y + sy * (150 + dy)));
    p.items = [it];
    assert.deepEqual(M.issues(p), []);
    const [cx, cy] = M.toWorld(it, -it.w / 2, -it.d / 2);
    assert.ok(Math.hypot(cx - (x < 2500 ? 0 : 5000), cy - (y < 2000 ? 0 : 4000)) < 120, `${x},${y}: bucu L di ${cx},${cy}`);
  }
});
test('Mesin muat dalam ruang kosong; yang terlalu tinggi diberi amaran', () => {
  const p = room(), c = cab(p, 'alat', 1, 0, { h: 900, w: 1300 });
  c.bays = [{ k: 'pintu', n: 1, m: 0, w: 650 }, { k: 'alat', n: 1, m: 0, w: 650 }];
  Object.assign(c, M.snapItem(p, c, 2500, 300));
  const w = M.newItem(p, 'washer', c.x + 325, c.y);
  Object.assign(w, { rot: c.rot });
  p.items = [c, w];
  assert.deepEqual(M.issues(p), []);
  c.h = 860;
  assert.match(M.issues(p)[0].msg, /terlalu tinggi/);
  c.h = 900; w.x -= 300;
  assert.match(M.issues(p)[0].msg, /bertindih/);
});
test('Pemegang berada di atas mukanya sendiri', () => {
  const p = room();
  for (const d of CATALOG.filter(d => d.bays)) for (const style of [0, 1]) for (const g of M.GRIPS) {
    const it = Object.assign(M.newItem(p, d.id, 0, 0), { style, grip: g.id });
    for (const f of M.cabinetParts(it).fronts.filter(f => ['door', 'drawer', 'lift'].includes(f.t))) {
      const q = M.gripAt(it, f); if (g.id === 'tiada') { assert.equal(q, null); continue; }
      const h = q.k === 'palang' ? q.len / 2 : 14;
      assert.ok(q.x > f.x && q.x < f.x + f.w && q.y - (q.up ? h : 0) >= f.y && q.y + (q.up ? h : 0) <= f.y + f.h, `${d.id} ${g.id} ${f.t}`);
    }
  }
});
test('Fail projek: pemegang dan kabinet sudut dibaca semula, nilai asing dibuang', () => {
  const p = room(), a = Object.assign(M.newItem(p, 'cornercab', 600, 600), { leg: 550, grip: 'panjang', gripc: 'emas' });
  p.items = [a, cab(p, 'sudut', 1, 1, { grip: 'x"y' })];
  const [b, c] = M.parseProject(JSON.stringify(p)).items;
  assert.deepEqual([b.leg, b.grip, b.gripc, b.bays.map(q => q.k)], [550, 'panjang', 'emas', ['sudut', 'pintu']]);
  assert.equal(c.grip, undefined);
  assert.equal(c.bays[0].k, 'pintu');
});
test('Cadangan wiring dan paip mengikut aircond, kipas dan mesin dalam rekaan', () => {
  const p = M.rectProject('Dapur', 6000, 5000, 2700);
  for (const [t, x, y] of [['washer', 3000, 300], ['ac', 200, 2500], ['fan', 3000, 2500]]) {
    const it = M.newItem(p, t, x, y);
    p.items.push(Object.assign(it, M.snapItem(p, it, x, y)));
  }
  p.elec = autoPoints(p);
  const kinds = p.elec.points.map(q => q.kind), pipes = autoPipe(p).points, ac = p.items[1];
  for (const k of ['aircond', 'kipas', 'lampu']) assert.equal(kinds.filter(q => q === k).length, 1, k);
  assert.ok(pipes.some(q => q.kind === 'kmesin') && pipes.some(q => q.kind === 'bmesin'));
  const unit = pipes.find(q => q.kind === 'dalam'), wall = p.walls.find(w => w.id === unit.wall);
  assert.ok(wall.a[0] < 100 && wall.b[0] < 100, 'unit dalam pada dinding aircond');
  const along = Math.abs(wall.a[1] + (wall.b[1] - wall.a[1]) / 5000 * unit.pos - ac.y);
  assert.ok(along < 200, `beza ${along}`);
});
