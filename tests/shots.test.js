import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import * as W from '../js/wiring.js';
import { sheets, toSVG } from '../js/drawings.js';
import { shotSheets } from '../js/shot-sheets.js';
import { setLang } from '../js/i18n.js';
import { readable, words } from './draw-help.js';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const face = (p, l) => M.allFaces(p).find(f => f.label === l);
function project(at = [['A', 1200], ['A', 1250], ['C', 700]]) {
  const p = M.sampleProject(), pic = M.addPhoto(PNG);
  p.elec = W.autoPoints(p);
  p.shots = at.map(([l, s], i) => M.placeShot(p, { id: 's' + i, pic, wall: '', side: 1, pos: 0, date: '2026-12-28', note: 'Konduit <soket>', r: 1.5 }, face(p, l), s));
  return p;
}
const placed = p => p.shots.map(q => { const at = M.shotPlace(p, q); return at && [at.f.label, at.s]; });

test('gambar kekal pada dinding dan jarak dari kiri yang dipilih, pada setiap muka', () => {
  const p = M.sampleProject();
  for (const f of M.allFaces(p)) {
    const at = M.shotPlace(p, M.placeShot(p, { wall: '' }, f, 900));
    assert.deepEqual([at.f.label, at.s], [f.label, 900]);
  }
});
test('fail projek membawa gambar; simpanan browser tidak', () => {
  const p = project();
  assert.ok(!JSON.stringify(p).includes('base64'));
  const q = M.parseProject(JSON.stringify(M.withPhotos(p)));
  assert.deepEqual(q.shots, p.shots);
  assert.equal(M.photoOf(q.shots[0].pic), PNG);
});
test('dinding dipecah: gambar ikut; dinding dibuang: gambar tidak hilang', () => {
  const p = project([['A', 700], ['A', 5200]]), before = placed(p), w = p.shots[0].wall;
  M.addWall(p, [3000, -50], [3000, 1500]);
  M.cleanShots(p);
  assert.equal(new Set(p.shots.map(q => q.wall)).size, 2);
  assert.deepEqual(placed(p).map(q => q[1]), before.map(q => q[1]));
  p.walls = p.walls.filter(q => q.id !== w);
  M.cleanShots(p);
  assert.equal(p.shots.length, 2);
  assert.equal(p.shots[0].wall, '');
  assert.equal(M.shotGroups(p).flatMap(g => g.shots).length, 2);
});
test('data rosak atau berbahaya ditapis', () => {
  const p = project(), o = JSON.parse(JSON.stringify(p));
  o.shots = [
    null, { pic: '"><script>' }, { img: 'data:image/svg+xml;base64,AAAA' },
    { id: '"x', pic: o.shots[0].pic, wall: 'tiada', pos: 'NaN', date: '<b>', note: 'x'.repeat(900), r: -5 },
  ];
  const [q, ...rest] = M.parseProject(JSON.stringify(o)).shots;
  assert.equal(rest.length, 0);
  assert.match(q.id, /^[\w-]+$/);
  assert.deepEqual([q.wall, q.pos, q.date, q.note.length, q.r], ['', 0, '', 300, .2]);
  assert.equal(M.addPhoto('data:image/png;base64,' + 'A'.repeat(M.MAX_PHOTO)), null);
});
test('helaian: semua gambar bernombor, muat dan boleh dibaca dalam dua bahasa', () => {
  const many = project(Array.from({ length: 11 }, (_, i) => ['A', 300 + i * 40]));
  many.shots.forEach((q, i) => { q.r = [1.5, .6, 3][i % 3]; q.note = 'Konduit soket turun di sebelah tiang, 1200 dari kiri. '.repeat(5); });
  const loose = project();
  loose.shots[2].wall = '';
  loose.shots[1].pic = 'gtiadaapa';
  for (const [p, pages] of [[project(), 2], [many, 3], [loose, 2]]) for (const l of ['ms', 'en']) {
    setLang(l);
    const S = shotSheets(p);
    setLang('ms');
    assert.equal(S.length, pages);
    readable(S);
    const drawn = S.flatMap(s => s.o.filter(q => q.k === 'image'));
    assert.equal(drawn.length, p.shots.filter(q => M.photoOf(q.pic)).length);
    for (const q of drawn) assert.ok(q.x >= 12 && q.x + q.w <= 408 && q.y >= 12 && q.y + q.h < 260 && Math.abs(q.w / q.h - [1.5, .6, 3].find(r => Math.abs(q.w / q.h - r) < .01)) < .01);
    if (l === 'en') assert.doesNotMatch(S.flatMap(s => [s.title, ...words(s).filter(x => !x.startsWith('Konduit') && !/sebelah|tiang/.test(x))]).join(' '), /dari kiri ·|Rekod|dirancang|tiada/);
  }
  assert.match(toSVG(sheets(project()).at(-1)), /<image /);
  assert.deepEqual(shotSheets(M.sampleProject()), []);
});
