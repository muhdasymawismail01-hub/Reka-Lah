import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../js/model.js';
import * as W from '../js/wiring.js';
import * as L from '../js/wiring-plan.js';
import * as P from '../js/wiring-panel.js';
import { hasEN, setLang } from '../js/i18n.js';

const room = () => M.rectProject('x', 5000, 4000, 2700);
const pointOf = (p, id) => p.elec.points.find(q => q.id === id);
const circuitName = (p, id) => p.elec.circuits.find(c => c.id === pointOf(p, id).circuit)?.name;
const place = (p, kind, x, y) => L.addPoint(p, kind, W.snapPoint(p, kind, x, y));

test('titik baru mendapat litar yang munasabah', () => {
  const p = room();
  p.rooms.push({ x: 2000, y: 2000, name: 'Bilik tidur', floor: 'oak' });
  const db = place(p, 'db', 1000, 10), lamp = place(p, 'lampu', 2500, 2000);
  const s1 = place(p, 'soket', 3000, 10), s2 = place(p, 'soket', 4000, 10);
  const ac = place(p, 'aircond', 2500, 3990), ac2 = place(p, 'aircond', 1000, 3990);
  const heater = place(p, 'pemanas', 10, 2000), heaterSwitch = place(p, 'suiswh', 10, 3000);
  assert.equal(pointOf(p, db).circuit, '');
  assert.equal(circuitName(p, lamp), 'Lampu & kipas');
  assert.equal(pointOf(p, s1).circuit, pointOf(p, s2).circuit);
  assert.equal(circuitName(p, ac), 'Aircond – Bilik tidur');
  assert.notEqual(pointOf(p, ac).circuit, pointOf(p, ac2).circuit);
  assert.equal(pointOf(p, heater).circuit, pointOf(p, heaterSwitch).circuit);
  const colors = p.elec.circuits.map(c => c.color);
  assert.equal(new Set(colors).size, colors.length);
});

test('litar alat yang kosong diguna semula', () => {
  const p = room(), id = place(p, 'aircond', 2500, 10), count = p.elec.circuits.length;
  L.removePoint(p, id);
  place(p, 'aircond', 2500, 10);
  assert.equal(p.elec.circuits.length, count);
});

test('kedudukan dari kiri dinding dan dari dinding ke titik siling boleh ditaip', () => {
  const p = room();
  for (const [x, y] of [[2000, 10], [4990, 2000], [2000, 3990], [10, 2000]]) {
    const id = place(p, 'soket', x, y), face = () => W.pointFace(p, pointOf(p, id));
    P.moveAlong(p, id, 1234);
    assert.equal(face().s, 1234);
    P.moveAlong(p, id, 99999);
    assert.ok(face().s < face().f.len);
  }
  const lamp = place(p, 'lampu', 1500, 1200);
  P.moveCeiling(p, lamp, 0, 1000);
  assert.equal(L.ceilingGaps(p, pointOf(p, lamp))[0].gap, 1000);
});

test('tukar jenis: tinggi asal ikut jenis baru, tinggi yang diubah kekal', () => {
  const p = room(), id = place(p, 'soket', 2000, 10);
  P.setKindOf(p, id, 'suis');
  assert.equal(pointOf(p, id).h, W.KINDS.suis.h);
  pointOf(p, id).h = 1350;
  P.setKindOf(p, id, 'aircond');
  assert.deepEqual([pointOf(p, id).h, pointOf(p, id).gang], [1350, 1]);
  P.setKindOf(p, id, 'lampu');
  assert.equal(pointOf(p, id).kind, 'aircond', 'titik dinding tidak boleh jadi titik siling');
});

// Lapisan tanpa DOM: 1 px = 10 mm
function fakeLayer(p) {
  globalThis.requestAnimationFrame = f => { f(); return 0; };
  globalThis.cancelAnimationFrame = () => {};
  const svgGroup = { innerHTML: '', classList: { add() {}, toggle() {} } }, state = { sel: null, commits: 0 };
  const layer = L.createWiringLayer({
    svgGroup, getProject: () => p, toModel: e => [e.clientX * 10, e.clientY * 10], scale: () => 0.1,
    commit: fn => { fn(p); state.commits++; layer.render(); },
    select: id => { state.sel = id; layer.render(); }, getSelection: () => state.sel,
  });
  const at = (x, y) => ({ clientX: x / 10, clientY: y / 10, button: 0, pointerType: 'mouse' });
  layer.render();
  return { layer, state, at, svgGroup };
}

test('letak, seret, batal dan padam: projek berubah hanya melalui commit', () => {
  const p = room(), { layer, state, at, svgGroup } = fakeLayer(p);
  layer.setKind('soket');
  layer.move(at(2000, 50));
  assert.match(svgGroup.innerHTML, /ghost/);
  assert.equal(p.elec, undefined);
  layer.down(at(2000, 50));
  layer.up(at(2000, 50));
  assert.equal(state.commits, 1);
  assert.equal(state.sel, p.elec.points[0].id);
  layer.setKind(null);
  const before = JSON.stringify(p), id = p.elec.points[0].id;
  const hold = () => { assert.ok(layer.down(at(2000, 80))); layer.move(at(3000, 80)); assert.equal(JSON.stringify(p), before); };
  hold();
  layer.cancel();
  assert.equal(state.commits, 1);
  hold();
  layer.up(at(3000, 80));
  assert.equal(state.commits, 2);
  assert.notEqual(pointOf(p, id).pos, JSON.parse(before).elec.points[0].pos);
  assert.ok(layer.key({ key: 'Delete' }));
  assert.equal(p.elec.points.length, 0);
});

test('melukis dalam dua bahasa tidak mengubah projek; teks luar ditapis', () => {
  const p = M.sampleProject();
  p.elec = W.autoPoints(p);
  p.elec.circuits[0].color = '"><script>';
  const before = JSON.stringify(p), { layer, svgGroup } = fakeLayer(p);
  try { setLang('en'); layer.render(); } finally { setLang('ms'); }
  assert.equal(JSON.stringify(p), before);
  assert.doesNotMatch(svgGroup.innerHTML, /<script|NaN|undefined/);
});

test('Inggeris: setiap teks panel dan lapisan ada terjemahan', () => {
  for (const f of ['wiring-plan', 'wiring-panel']) {
    const src = readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8').split('\naddEN({')[0];
    const keys = [...src.matchAll(/\b(?:t|tx)\(\s*'([^']+)'/g), ...src.matchAll(/doing\([^()]*?, '([^']+)'/g)].map(m => m[1]);
    assert.ok(keys.length);
    for (const k of [...keys, 'Lampu & suis', 'Alat', 'DB & data', 'Ralat', 'Amaran']) assert.ok(hasEN(k), k);
  }
});
