import { test } from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/model.js'; import { fixPoint, sheets, toSVG, PW, PH } from '../js/drawings.js';
test('set lukisan contoh lengkap dan semua dalam kertas', () => {
  const S = sheets(M.sampleProject(), '27/12/2026'); assert.deepEqual([S[0].title, S[1].title], ['Pelan lantai', 'Pandangan dinding A & B']);
  assert.ok(S.some(s => s.title === 'Butiran kabinet')); assert.ok(S.some(s => s.title === 'Senarai barang'));
  for (const s of S) { for (const q of s.o) for (const [x, y] of q.pts || [[q.x ?? q.x1, q.y ?? q.y1]]) assert.ok(x >= 0 && x <= PW && y >= 0 && y <= PH, s.title + JSON.stringify(q)); assert.doesNotMatch(toSVG(s), /NaN|undefined/); }
});
test('ukuran pada lukisan sama dengan model', () => {
  const p = M.rectProject('x', 3300, 2750, 2600), it = M.newItem(p, 'wardrobe', 0, 0); it.w = 2100; it.h = 2400; it.bays.forEach((b, i) => b.w = i ? 0 : 500);
  Object.assign(it, M.snapItem(p, it, 1050, 300)); delete it.face; p.items.push(it); const t = sheets(p)[1].o.filter(q => q.k === 'text').map(q => q.s);
  for (const n of ['3300', '2100', '1200', '500', '800', '2600', '2400', '200']) assert.ok(t.includes(n), n + ' tiada');
});
test('projek kosong dan nama berbahaya', () => { assert.deepEqual(sheets(M.emptyProject()), []); const p = M.sampleProject(); p.name = '<img onerror=x>'; assert.doesNotMatch(toSVG(sheets(p)[0]), /<img/); });
test('kedudukan barang guna dua dinding berserenjang', () => { const p = M.sampleProject(); for (const it of p.items) { const [a, b] = fixPoint(p, it); assert.ok(Math.abs(a.f.d[0] * b.f.d[0] + a.f.d[1] * b.f.d[1]) < .01, it.name); } });
