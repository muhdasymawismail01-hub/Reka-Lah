import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import * as M from '../js/model.js'; import * as W from '../js/wiring.js'; import { setLang, hasEN, t } from '../js/i18n.js';

const pt = (kind, x, circuit = 'c') => W.newPoint(kind, x, circuit), door = (wall, pos, x = {}) => ({ id: M.uid(), wall, kind: 'door', pos, w: 900, h: 2100, sill: 0, flip: false, swing: false, ...x });
const setup = (p, points, circuits = [{ id: 'c', name: 'Soket', color: '#1565c0' }]) => { p.elec = { drop: 150, circuits, points }; W.cleanElec(p); return p; };
const codes = p => W.checks(p).map(c => c.code), rect = (w = 5000, d = 4000) => M.rectProject('x', w, d, 2700);
const near = (a, b, e = 1.5) => Math.hypot(...a.map((v, i) => v - b[i])) <= e;
// titik q berada pada segmen s?
const on = (q, s) => { const d = s.b.map((v, i) => v - s.a[i]), L = Math.hypot(...d) || 1, u = Math.max(0, Math.min(1, s.a.reduce((k, v, i) => k + (q[i] - v) * d[i], 0) / L / L)); return near(q, s.a.map((v, i) => v + d[i] * u)); };
// Semua janji laluan: lurus ikut dinding, satu aras, tak merentas bukaan, bersambung dari DB ke setiap titik.
function promise(p, opt) {
  const Z = p.height - p.elec.drop, db = p.elec.points.find(q => q.kind === 'db');
  for (const r of W.routes(p, opt)) {
    for (const s of r.segs) {
      const d = s.b.map((v, i) => v - s.a[i]), flat = Math.hypot(d[0], d[1]); assert.ok([...s.a, ...s.b].every(Number.isFinite));
      if (s.kind === 'turun') assert.ok(flat < .01, 'turun mesti menegak'); else assert.ok(Math.abs(d[2]) < .01, 'larian mesti mendatar');
      if (s.kind !== 'turun') assert.ok(p.walls.some(w => { const v = M.wallDir(w), k = Math.abs(d[0] * v[1] - d[1] * v[0]) / flat; return k < .01 || k > .9999; }), 'selari atau serenjang dengan dinding: ' + JSON.stringify(s));
      if (opt) continue;
      if (s.kind === 'mendatar' && !s.low) assert.ok(Math.abs(s.a[2] - Z) < .01, 'satu aras');
      if (s.wall && s.kind !== 'tembus') { const w = p.walls.find(q => q.id === s.wall), v = M.wallDir(w), u = q => (q[0] - w.a[0]) * v[0] + (q[1] - w.a[1]) * v[1], [a, b] = [u(s.a), u(s.b)].sort((m, n) => m - n), [lo, hi] = [s.a[2], s.b[2]].sort((m, n) => m - n);
        for (const o of p.openings.filter(o => o.wall === w.id)) assert.ok(!(b > o.pos - o.w / 2 + 1 && a < o.pos + o.w / 2 - 1 && hi > o.sill + 1 && lo < o.sill + o.h - 1), s.kind + ' merentas bukaan'); }
    }
    if (r.cut.length || !r.segs.length) continue;
    const ok = new Set([r.segs[0]]); for (let grew = true; grew;) { grew = false; for (const s of r.segs) if (!ok.has(s) && [...ok].some(q => on(s.a, q) || on(s.b, q) || on(q.a, s) || on(q.b, s))) { ok.add(s); grew = true; } }
    assert.equal(ok.size, r.segs.length, 'laluan litar mesti satu rangkaian');
    if (!opt) for (const id of [db.id, ...r.points]) { const q = W.pointPos(p, p.elec.points.find(z => z.id === id)); assert.ok(r.segs.some(s => on([q.x, q.y, q.h], s)), 'titik tak disentuh laluan'); }
  }
}

test('contoh projek: cadangan automatik lengkap, kemas dan tanpa amaran', () => {
  const p = M.sampleProject(), before = JSON.stringify(p); const e = W.autoPoints(p); assert.equal(JSON.stringify(p), before); p.elec = e;
  assert.deepEqual(W.checks(p), []); promise(p); promise(p, { gap: 45, rise: 20 });
  const n = k => e.points.filter(q => q.kind === k).length; assert.equal(n('db'), 1); assert.equal(n('lampu'), 2); assert.equal(n('suis'), 2); assert.equal(n('aircond'), 2); assert.ok(n('soket') >= 4);
  for (const q of e.points.filter(q => q.kind === 'suis')) assert.equal(W.lampsOf(p, q).length, 1);
});
test('laluan paling pendek ikut dinding dan titik satu litar berkongsi laluan utama', () => {
  const p = rect(), [a, b] = p.walls; setup(p, [pt('db', { wall: a.id, pos: 1000 }), pt('soket', { wall: a.id, pos: 3000 }), pt('soket', { wall: b.id, pos: 1050 })]);
  const [r] = W.routes(p); promise(p); // DB naik 750, mendatar 4050 + 1000 , dua turun 2250
  assert.equal(r.length, 750 + 4050 + 1000 + 2 * 2250); assert.equal(r.segs.filter(s => s.kind === 'mendatar').length, 2);
});
test('dua litar selari: lorong paparan berbeza, panjang sebenar tak berubah', () => {
  const p = rect(), w = p.walls[0].id; setup(p, [pt('db', { wall: w, pos: 1000 }), pt('soket', { wall: w, pos: 3000 }, 'a'), pt('aircond', { wall: w, pos: 4000 }, 'b')], [{ id: 'a', name: 'A', color: '#111111' }, { id: 'b', name: 'B', color: '#222222' }]);
  const R = W.routes(p, { gap: 50 }); assert.notEqual(R[0].lane, R[1].lane); assert.deepEqual(R.map(r => r.length), W.routes(p).map(r => r.length)); promise(p, { gap: 50 });
  assert.notEqual(R[0].segs.find(s => s.kind === 'mendatar').a[1], R[1].segs.find(s => s.kind === 'mendatar').a[1]);
});
test('bilik L, partition tergantung dan dinding serong', () => {
  const L = M.emptyProject(), P = [[0, 0], [6000, 0], [6000, 2500], [3000, 2500], [3000, 5000], [0, 5000]]; P.forEach((a, i) => M.addWall(L, a, P[(i + 1) % 6])); M.addWall(L, [1500, 0], [1500, 1500]);
  const D = M.emptyProject(), Q = [[0, 0], [5000, 0], [7000, 2500], [7000, 6000], [0, 6000]]; Q.forEach((a, i) => M.addWall(D, a, Q[(i + 1) % 5]));
  for (const p of [L, D]) {
    const pts = p.walls.flatMap(w => [1, -1].map(side => pt('soket', { wall: w.id, side, pos: M.wallLen(w) / 2 }))).filter((_, i) => p === L || i % 2 === 0);
    setup(p, [pt('db', { wall: p.walls[0].id, pos: 400 }), ...pts, pt('lampu', { x: 1000, y: 4000 }), pt('lampu', { x: 5000, y: 1200 + (p === D) * 1500 })]); assert.deepEqual(W.routes(p)[0].cut, []); promise(p); promise(p, { gap: 40 });
    for (const q of p.elec.points) if (q.wall) assert.ok(W.pointFace(p, q), 'setiap titik dinding ada pandangan');
  }
});
test('dua bilik: laluan menembusi dinding pada aras, bukan di tengah dinding', () => {
  const p = M.sampleProject(); p.elec = W.autoPoints(p); const s = W.routes(p).flatMap(r => r.segs).filter(q => q.kind === 'tembus'); assert.ok(s.length); for (const q of s) { assert.equal(q.a[2], 2550); near(q.a, q.b, 101) || assert.fail(); }
});
test('titik bawah tingkap: turun di sebelah tingkap dan beri nota; bukaan penuh ke siling dilompat atas siling', () => {
  const p = rect(), w = p.walls[0].id; p.openings.push(door(w, 2500, { kind: 'window', w: 1200, h: 1200, sill: 900 })); setup(p, [pt('db', { wall: w, pos: 500 }), pt('soket', { wall: w, pos: 2500 })]);
  promise(p); assert.deepEqual(codes(p), ['bawah']); assert.ok(W.routes(p)[0].segs.some(s => s.low));
  const q = rect(); q.walls.length = 1; q.openings.push(door(q.walls[0].id, 2500, { h: 2700 })); setup(q, [pt('db', { wall: q.walls[0].id, pos: 500 }), pt('soket', { wall: q.walls[0].id, pos: 4500 })]); promise(q); assert.ok(W.routes(q)[0].segs.some(s => s.kind === 'siling'));
});
test('pecah dinding: titik kekal di tempat sama', () => {
  const p = rect(), w = p.walls[0], q = pt('soket', { wall: w.id, pos: 4000 }), r = pt('soket', { wall: w.id, pos: 1000 }); setup(p, [q, r]); const at = [q, r].map(z => W.pointPos(p, z));
  const ids = new Set(p.walls.map(v => v.id)); M.addWall(p, [2500, -50], [2500, 4050]); const nw = p.walls.find(v => !ids.has(v.id) && v.a[1] === -50 && v.b[1] === -50); if (q.wall === w.id) W.onWallSplit(p, w.id, nw.id, 2550); W.cleanElec(p);
  assert.equal(q.wall, nw.id); assert.equal(r.wall, w.id); [q, r].forEach((z, i) => { const b = W.pointPos(p, z); assert.ok(near([b.x, b.y], [at[i].x, at[i].y])); });
});
test('bersih selepas perubahan: dinding hilang, siling rendah, litar dipadam', () => {
  const p = rect(), [a, b] = p.walls; setup(p, [pt('soket', { wall: a.id, pos: 99999 }), pt('aircond', { wall: b.id, pos: 1000 }), pt('lampu', { x: 1, y: 2 })]); assert.ok(p.elec.points[0].pos <= 5050);
  p.height = 2000; p.elec.circuits = []; M.removeWall(p, a.id); W.cleanElec(p); assert.deepEqual(p.elec.points.map(q => q.kind), ['aircond', 'lampu']); assert.ok(p.elec.points[0].h < 2000); assert.equal(p.elec.points[0].circuit, '');
  const once = JSON.stringify(p.elec); W.cleanElec(p); assert.equal(JSON.stringify(p.elec), once);
});
test('baca fail: pergi balik sama; input jahat dibersihkan', () => {
  const p = M.sampleProject(); p.elec = W.autoPoints(p); assert.deepEqual(W.parseElec(JSON.parse(JSON.stringify(p.elec)), p), p.elec);
  for (const x of [undefined, null, 5, 'x', []]) assert.equal(W.parseElec(x, p), undefined);
  const w = p.walls[0].id, e = W.parseElec(JSON.parse(JSON.stringify({ drop: 'NaN', circuits: [null, 7, { id: '<b>', name: 5, color: 'red;x' }, { id: 'k', name: 'x'.repeat(999), color: '#123456' }, { id: 'k' }], points: [null, 'a', { kind: '__proto__', wall: w }, { kind: 'constructor', wall: w }, { kind: 'soket', wall: 'tiada' }, { id: '"><script>', kind: 'suis', wall: w, side: 9, pos: 1e99, h: -5, gang: 77, circuit: 'tiada', note: {}, ctl: [{}, 'x'] }, { kind: 'lampu', x: 'abc', y: null, circuit: 'k' }] })), p);
  assert.equal(e.drop, 150); assert.equal(e.circuits.length, 3); assert.equal(new Set(e.circuits.map(c => c.id)).size, 3); for (const c of e.circuits) { assert.match(c.color, /^#[0-9a-f]{6}$/); assert.ok(c.name.length <= 60); }
  assert.deepEqual(e.points.map(q => q.kind), ['suis', 'lampu']); const [s, l] = e.points; assert.match(s.id, /^[\w-]+$/); assert.equal(s.gang, 4); assert.equal(s.circuit, ''); assert.equal(s.note, ''); assert.ok(!s.ctl && s.side === 1 && s.h >= 43 && s.pos < 7000); assert.deepEqual([l.x, l.y, l.circuit], [0, 0, 'k']);
  assert.equal(W.parseElec({ points: { length: 1e9 }, circuits: 'x' }, p).points.length, 0);
});
test('merosot dengan sopan: tiada data, tiada DB, tiada dinding, dinding terpisah', () => {
  const o = M.emptyProject(); assert.deepEqual(W.routes(o), []); assert.deepEqual(W.checks(o), []); assert.equal(W.cleanElec(o), undefined); assert.equal(W.snapPoint(o, 'soket', 0, 0), null); assert.equal(W.autoPoints(o).points.length, 0); assert.deepEqual(W.schedule(o).points, []);
  const p = rect(); setup(p, [pt('soket', { wall: p.walls[0].id, pos: 900 })]); assert.deepEqual(codes(p), ['tiadadb']); assert.equal(W.routes(p)[0].cut.length, 1);
  setup(o, [pt('lampu', { x: 5, y: 5 })]); assert.deepEqual(codes(o), ['tiadadb', 'tiadabilik']); W.schedule(o);
  M.addWall(o, [0, 0], [3000, 0]); M.addWall(o, [0, 5000], [3000, 5000]); setup(o, [pt('db', { wall: o.walls[0].id, side: 1, pos: 500 }), pt('soket', { wall: o.walls[1].id, side: -1, pos: 1500 })]); assert.deepEqual(W.routes(o)[0].cut, []); promise(o); // melalui siling
  M.addWall(o, [9000, 9000], [9000, 9900]); o.elec.points.push(pt('soket', { wall: o.walls[2].id, pos: 400 })); assert.ok(codes(o).includes('putus'));
});
test('lekat: muka yang betul, tinggi asal, lampu ke tengah bilik', () => {
  const p = rect(), s = W.snapPoint(p, 'soket', 2003, 140), q = { ...pt('soket', s) }; assert.equal(s.wall, p.walls[0].id); assert.equal(s.h, 300); const b = W.pointPos(p, q); assert.ok(near([b.x, b.y], [2000, 0], 11)); assert.ok(b.n[1] > .99);
  assert.deepEqual(W.snapPoint(p, 'lampu', 2460, 2070), { x: 2500, y: 2000 });
});
test('pandangan dinding sepadan dengan model: jarak dari kiri, konduit sampai ke titik', () => {
  const p = M.sampleProject(); p.elec = W.autoPoints(p); let n = 0;
  for (const rise of [0, 30]) for (const f of W.elecFaces(p)) { const { points, conduits } = W.elecOnFace(p, f, { rise }); for (const q of points) { n++; const b = W.pointPos(p, q.pt); assert.ok(near([b.x, b.y], [f.p[0] + f.d[0] * q.s, f.p[1] + f.d[1] * q.s], 2)); assert.ok(conduits.some(c => c.kind === 'turun' && Math.abs(c.s0 - q.s) < 120 && [c.h0, c.h1].some(h => Math.abs(h - q.h) < 1))); } for (const c of conduits) assert.ok(c.s0 >= -16 && c.s1 <= f.len + 16 && Number.isFinite(c.h0 + c.h1)); }
  assert.equal(n, 2 * p.elec.points.filter(q => q.wall).length);
});

// setiap amaran: projek kecil yang mencetuskannya
function faultyProject() {
  const p = rect(), [a, b, c, d] = p.walls, put = (type, wall, s, x = {}) => { const f = M.allFaces(p).find(q => q.walls.includes(wall)), it = Object.assign(M.newItem(p, type, 0, 0), x); Object.assign(it, M.snapItem(p, it, f.p[0] + f.d[0] * s + f.n[0] * it.d / 2, f.p[1] + f.d[1] * s + f.n[1] * it.d / 2)); delete it.face; p.items.push(it); };
  p.openings.push(door(c.id, 2500), door(a.id, 4000, { kind: 'window', w: 1000, h: 1200, sill: 900 })); put('wardrobe', a.id, 1300); put('art', b.id, 1000); put('basin', d.id, 600); put('shower', d.id, 3400);
  return setup(p, [pt('db', { wall: a.id, pos: 1500, h: 2100 }), pt('db', { wall: b.id, pos: 3500 }), pt('soket', { wall: a.id, pos: 4050 }), pt('soket', { wall: a.id, pos: 4000, h: 1500 }), pt('soket', { wall: a.id, pos: 900 }), pt('soket', { wall: b.id, pos: 1050 }), pt('soket', { wall: b.id, pos: 1100 }),
    pt('soket', { wall: b.id, pos: 1080, h: 1500 }), pt('suis', { wall: c.id, pos: 1700 }), pt('suis', { wall: c.id, pos: 2500 }), pt('soket', { wall: d.id, pos: 3300, h: 1000 }), pt('kipas', { x: 2000, y: 2000 }), pt('lampu', { x: 2100, y: 2000 }), pt('lampu', { x: -3000, y: 0 }), pt('tv', { wall: b.id, pos: 2500 }, '')]);
}
test('semakan selenggara menangkap setiap masalah', () => {
  const p = faultyProject(), C = new Set(codes(p)); for (const k of ['banyakdb', 'bukaan', 'bawah', 'tindih', 'dbsorok', 'sorok', 'basah', 'dbtinggi', 'dbair', 'daun', 'gerudi', 'luar', 'tiadalitar']) assert.ok(C.has(k), k + ' tak dikesan: ' + [...C]);
  for (const c of W.checks(p)) { assert.ok(c.msg && !/\{\d|undefined|NaN/.test(c.msg), c.msg); for (const id of c.ids) assert.ok(p.elec.points.some(q => q.id === id)); }
  p.items = []; assert.ok(!codes(p).includes('gerudi')); p.elec.points = p.elec.points.filter(q => q.kind === 'suis' || q.kind === 'db'); assert.ok(codes(p).includes('suiskosong'));
});
test('Inggeris: setiap jenis, litar lalai, tajuk dan amaran ada terjemahan; data tak berubah', () => {
  try {
    for (const k of Object.values(W.KINDS)) { assert.ok(hasEN(k.name), k.name); if (k.gangs) assert.ok(hasEN(k.name + ' {0} gang'), k.name); }
    const src = readFileSync(new URL('../js/wiring.js', import.meta.url), 'utf8'), keys = [...src.split('addEN({')[0].matchAll(/\bt\('([^']+)'/g)].map(m => m[1]); assert.ok(keys.length > 25); for (const k of keys) assert.ok(hasEN(k), k);
    const p = M.sampleProject(); p.elec = W.autoPoints(p); for (const c of p.elec.circuits) assert.ok(hasEN(c.name.split(' – ')[0]), c.name);
    p.elec.circuits[0].name = 'Litar Pak Abu'; const data = JSON.stringify(p.elec), ms = W.schedule(p), bad = faultyProject(), old = W.checks(bad).map(c => c.msg); setLang('en');
    const en = W.schedule(p); assert.equal(JSON.stringify(p.elec), data); assert.equal(en.circuits[0].name, 'Litar Pak Abu'); assert.equal(en.points[2].name, '1-gang light switch'); assert.notDeepEqual(en.heads, ms.heads); assert.equal(en.points[5].h, ms.points[5].h);
    for (const c of W.checks(bad)) { assert.ok(!old.includes(c.msg), c.msg); assert.doesNotMatch(c.msg, /\{\d|titik|Dinding|bilik|litar/); } assert.equal(t('Suis lampu'), 'Light switch');
  } finally { setLang('ms'); }
});
test('simbol guna primitif r, c, l sahaja', () => { for (const kind in W.KINDS) for (const gang of [1, 2]) for (const S of [W.planSymbol({ kind, gang }, 200), W.elevSymbol({ kind, gang })]) { assert.ok(S.length); for (const [k, ...a] of S) assert.ok({ r: 4, l: 4, c: 3 }[k] === a.length && a.every(Number.isFinite)); } });
test('rumah 15 x 9 m dengan 80 titik kekal laju', () => {
  const p = M.rectProject('b', 15000, 9000, 2700); for (const x of [5000, 10000]) M.addWall(p, [x, -50], [x, 9050]); for (const y of [3000, 6000]) M.addWall(p, [-50, y], [15050, y]);
  const cs = Array.from({ length: 8 }, (_, i) => ({ id: 'k' + i, name: 'L' + i, color: W.COLORS[i] })), pts = [pt('db', { wall: p.walls[0].id, pos: 600 })];
  for (let i = 0; i < 80; i++) { const w = p.walls[i % p.walls.length]; pts.push(i % 5 ? pt(i % 2 ? 'soket' : 'suis', { wall: w.id, side: i % 3 ? 1 : -1, pos: 300 + i * 23 % 2400 }, 'k' + i % 8) : pt('lampu', { x: 700 + i * 170, y: 700 + i * 977 % 7800 }, 'k0')); }
  setup(p, pts, cs); const t0 = performance.now(); W.routes(p); const ms = performance.now() - t0; assert.ok(ms < 600, ms + ' ms'); assert.ok(W.routes(p).every(r => !r.cut.length)); promise(p); promise(p, { gap: 40 }); const t1 = performance.now(); W.checks(p); assert.ok(performance.now() - t1 < 600);
});
test('laluan kekal betul selepas undo memberi salinan projek', () => {
  let p = M.sampleProject();
  p.elec = W.autoPoints(p);
  W.routes(p);
  p = JSON.parse(JSON.stringify(p));
  p.elec.points.pop();
  const fresh = JSON.parse(JSON.stringify(p));
  const lengths = q => W.routes(q).map(r => r.length);
  assert.deepEqual(lengths(p), lengths(fresh));
  assert.doesNotThrow(() => W.checks(p));
});
