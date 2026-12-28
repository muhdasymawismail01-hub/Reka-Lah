import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import * as P from '../js/pipe.js';
import { autoPipe } from '../js/pipe-auto.js';
import { autoPoints, newPoint } from '../js/wiring.js';
import { pipeSheets } from '../js/pipe-sheets.js';
import { sheets } from '../js/drawings.js';
import { setLang } from '../js/i18n.js';

const pt = (kind, at, x) => P.newPipePoint(kind, at, x),
  codes = p => P.pipeChecks(p).map(c => c.code),
  route = (p, id) => P.pipeRoutes(p).find(r => r.id === id || r.id.startsWith(id + ':'));
const room = (points, w = 5000, d = 4000) => withPipe(M.rectProject('x', w, d, 2700), points);
function withPipe(p, points) {
  p.pipe = { ...P.defaultPipe(), points };
  P.cleanPipe(p);
  return p;
}
const add = (p, type, x, y) => {
  const it = M.newItem(p, type, x, y);
  Object.assign(it, M.snapItem(p, it, x, y));
  p.items.push(it);
  return it;
};
const opening = (wall, pos, x) => ({
  id: M.uid(),
  wall,
  kind: 'window',
  pos,
  w: 1200,
  h: 1200,
  sill: 900,
  flip: false,
  swing: false,
  ...x,
});

// Flat 10 × 8 m: ruang tamu, dapur, bilik tidur dan bilik air.
function flat() {
  const p = M.emptyProject('Flat');
  p.height = 2800;
  const lines = [
    [
      [0, 0],
      [10000, 0],
    ],
    [
      [10000, 0],
      [10000, 8000],
    ],
    [
      [10000, 8000],
      [0, 8000],
    ],
    [
      [0, 8000],
      [0, 0],
    ],
    [
      [0, 3600],
      [10000, 3600],
    ],
    [
      [6000, 3600],
      [6000, 0],
    ],
    [
      [6000, 3600],
      [6000, 8000],
    ],
  ];
  for (const [a, b] of lines) M.addWall(p, a, b);
  const names = { 'Ruang tamu': [2000, 6000], Dapur: [8000, 6000], 'Bilik tidur': [3000, 1800], 'Bilik air': [8000, 1800] };
  for (const [name, xy] of Object.entries(names))
    M.setRoom(
      p,
      M.rooms(p).find(r => M.inside(xy, r.poly)),
      { name },
    );
  const top = p.walls.find(w => w.a[1] === 0 && w.b[1] === 0 && Math.min(w.a[0], w.b[0]) === 0);
  p.openings.push(opening(top.id, 2500));
  for (const [type, x, y] of [
    ['sink', 7800, 7700],
    ['toilet', 7300, 300],
    ['basin', 8300, 250],
    ['shower', 9500, 3100],
    ['bedQ', 900, 1800],
  ])
    add(p, type, x, y);
  return p;
}

test('cadangan automatik flat: semua titik ada, bersambung, tanpa ralat atau amaran', () => {
  const p = flat(),
    before = JSON.stringify(p),
    pipe = autoPipe(p);
  assert.equal(JSON.stringify(p), before, 'projek tidak diubah');
  p.pipe = pipe;
  const n = k => pipe.points.filter(q => q.kind === k).length;
  for (const k of ['meter', 'ksinki', 'bsinki', 'kbasin', 'bbasin', 'kshower', 'bshower', 'kwc', 'bwc', 'pemanas', 'perangkap'])
    assert.equal(n(k), 1, k);
  for (const k of ['injap', 'dalam', 'luar', 'hujung']) assert.equal(n(k), 2, k);
  assert.deepEqual(
    P.pipeChecks(p).filter(c => c.level !== 'nota'),
    [],
  );
  for (const r of P.pipeRoutes(p)) assert.deepEqual(r.cut, [], r.id);
});
test('laluan: lurus, satu aras, tidak merentas bukaan; saliran tidak pernah naik', () => {
  const p = flat();
  p.elec = autoPoints(p);
  p.pipe = autoPipe(p);
  assert.deepEqual(
    P.pipeChecks(p).filter(c => c.level !== 'nota'),
    [],
  );
  for (const r of P.pipeRoutes(p))
    for (const { a, b, kind, wall } of r.segs) {
      const flatLen = Math.hypot(a[0] - b[0], a[1] - b[1]);
      assert.ok(kind === 'turun' ? flatLen < 0.01 : Math.abs(a[2] - b[2]) < 0.01, r.id + ' ' + kind);
      if (r.system === 'longkang' && kind !== 'turun') assert.ok(Math.max(a[2], b[2]) <= r.Z + 0.01, 'air aircond tak boleh naik');
      if (!wall || kind === 'tembus') continue;
      const w = p.walls.find(q => q.id === wall),
        d = M.wallDir(w),
        u = q => (q[0] - w.a[0]) * d[0] + (q[1] - w.a[1]) * d[1],
        [s0, s1] = [u(a), u(b)].sort((m, n) => m - n),
        [z0, z1] = [a[2], b[2]].sort((m, n) => m - n);
      for (const o of p.openings.filter(o => o.wall === wall))
        assert.ok(
          !(s1 > o.pos - o.w / 2 + 1 && s0 < o.pos + o.w / 2 - 1 && z1 > o.sill + 1 && z0 < o.sill + o.h - 1),
          r.id + ' merentas bukaan',
        );
    }
});
test('jatuh: jarak ke hujung dan anak panah menghala ke hujung', () => {
  const p = room([]),
    w = p.walls[0].id;
  withPipe(p, [
    pt('dalam', { wall: w, pos: 1000, h: 2300 }),
    pt('luar', { wall: w, side: -1, pos: 4000 }),
    pt('hujung', { wall: w, pos: 4000 }),
  ]);
  const r = route(p, 'longkang');
  assert.deepEqual(r.falls, [{ id: p.pipe.points[0].id, run: 3000, drop: 30 }]);
  const d = M.wallDir(p.walls[0]);
  assert.ok(r.arrows.length && r.arrows.every(a => a.dir[0] * d[0] + a.dir[1] * d[1] > 0.99));
  p.pipe.points[2].h = 2200;
  assert.ok(codes(p).includes('naik'), 'hujung lebih tinggi daripada unit');
});
test('paip air aircond tidak melompat bukaan setinggi unit', () => {
  const p = room([]);
  for (const w of p.walls)
    p.openings.push(
      opening(w.id, 500, { w: 700, sill: 0, h: 2600, kind: 'door' }),
      opening(w.id, M.wallLen(w) - 500, { w: 700, sill: 0, h: 2600, kind: 'door' }),
    );
  const [a, b] = p.walls;
  withPipe(p, [
    pt('dalam', { wall: a.id, pos: 2500, h: 2300 }),
    pt('luar', { wall: a.id, side: -1, pos: 2500 }),
    pt('hujung', { wall: b.id, pos: 2000 }),
  ]);
  assert.ok(codes(p).includes('naik'));
});
test('air sejuk: meter ke tangki, tangki ke injap, injap ke paip', () => {
  const p = room([]),
    [a, b] = p.walls.map(w => w.id);
  withPipe(p, [
    pt('meter', { wall: a, pos: 500 }),
    pt('tangki', { x: 2500, y: 2000 }),
    pt('injap', { wall: b, pos: 1000 }),
    pt('kbasin', { wall: b, pos: 2000 }),
  ]);
  const [m, tank, valve, tap] = p.pipe.points.map(q => q.id);
  assert.deepEqual(
    P.pipeRoutes(p).map(r => [r.part, r.points]),
    [
      ['utama', [tank]],
      ['agihan', [valve]],
      ['cabang', [tap]],
    ],
  );
  p.pipe.points = p.pipe.points.filter(q => q.id !== m && q.id !== tank);
  assert.ok(codes(p).includes('tiadameter'));
});
test('air panas: pemanas pada dinding sama disambung terus', () => {
  const p = room([]),
    a = p.walls[0].id;
  withPipe(p, [
    pt('meter', { wall: a, pos: 500 }),
    pt('pemanas', { wall: a, pos: 2000 }),
    pt('kshower', { wall: a, pos: 2600 }, { hot: true }),
  ]);
  assert.equal(route(p, 'panas').length, 600 + 600);
  p.openings.push(opening(a, 2300, { w: 200 }));
  assert.ok(route(p, 'panas').length > 1200, 'bukaan di antara: ikut aras atas');
  p.pipe.points.splice(1, 1);
  assert.ok(codes(p).includes('tiadapemanas'));
});
test('semakan: dekat elektrik, atas DB, siling, langsir, terlindung, luar bilik dan injap', () => {
  const p = room([]),
    a = p.walls[0].id;
  const only = (...points) => codes(withPipe(p, points));
  p.elec = { drop: 150, circuits: [], points: [newPoint('db', { wall: a, pos: 1500 }), newPoint('soket', { wall: a, pos: 3500, h: 300 })] };
  assert.ok(only(pt('kwc', { wall: a, pos: 3600 })).includes('elektrik'));
  assert.ok(only(pt('dalam', { wall: a, pos: 1500 })).includes('atasdb'));
  assert.ok(!only(pt('dalam', { wall: a, pos: 3500 })).includes('elektrik'));
  assert.ok(only(pt('dalam', { wall: a, pos: 3500, h: 2500 })).includes('ruangatas'));
  M.setRoom(p, M.rooms(p)[0], { ceil: { k: 'rata' } });
  assert.ok(only(pt('kwc', { wall: a, pos: 2500 })).includes('tiadainjap'));
  assert.ok(only(pt('kwc', { x: 0, y: 0, wall: a, side: 1, pos: 2500 }), pt('perangkap', { x: -900, y: -900 })).includes('luar'));
  assert.ok(only(pt('luar', { wall: a, pos: 3000 })).includes('luardalam'));
  const cab = add(p, 'tallcab', 2500, 300),
    f = M.allFaces(p).find(f => M.faceItems(p, f).some(q => q.it === cab)),
    w = p.walls.find(w => f.walls.includes(w.id)),
    side = [1, -1].find(side => P.pipeFace(p, pt('injap', { wall: w.id, side, pos: 2500 }), [f])),
    pos = [...Array(50)]
      .map((_, i) => i * 100)
      .find(pos => M.faceItems(p, f).some(q => Math.abs((q.s0 + q.s1) / 2 - P.pipeFace(p, { wall: w.id, side, pos }, [f]).s) < 60));
  assert.ok(only(pt('injap', { wall: w.id, side, pos })).includes('sorok'));
  assert.ok(only(pt('dalam', { wall: w.id, side, pos, h: 1900 })).includes('halang'));
});
test('data: baca, bersih, pecah dinding dan buang dinding', () => {
  const p = flat();
  p.pipe = autoPipe(p);
  const back = M.parseProject(JSON.stringify(p));
  assert.deepEqual(back.pipe, p.pipe);
  assert.equal(M.parseProject(JSON.stringify({ ...p, pipe: undefined })).pipe, undefined);
  const wall = p.walls[0].id,
    bad = {
      drop: 'x',
      fall: 9999,
      points: [
        null,
        { kind: 'constructor' },
        { kind: 'injap', wall: 'tiada' },
        { id: '"><b>', kind: 'injap', wall, pos: -5, h: 1e9, out: {}, note: 7 },
      ],
    },
    clean = P.parsePipe(bad, p);
  assert.deepEqual([clean.drop, clean.fall, clean.acfall, clean.points.length], [250, 200, 100, 1]);
  assert.match(clean.points[0].id, /^[\w-]+$/);
  assert.ok(clean.points[0].h <= p.height);
  const q = p.pipe.points.find(q => q.kind === 'dalam'),
    xy = () => P.pipePos(p, q),
    was = xy();
  M.addWall(p, [Math.round(was.x) - 700, 0], [Math.round(was.x) - 700, 3600]);
  P.cleanPipe(p);
  assert.ok(Math.hypot(xy().x - was.x, xy().y - was.y) < 2, 'titik kekal di tempat sama');
  p.walls = p.walls.filter(w => w.id !== q.wall);
  P.cleanPipe(p);
  assert.ok(!p.pipe.points.includes(q));
});
test('unit luar yang dibuang dilepaskan; dua unit berkongsi diberi nota', () => {
  const p = room([]),
    a = p.walls[0].id,
    out = pt('luar', { wall: a, side: -1, pos: 2500 }),
    units = [1000, 3500].map(pos => pt('dalam', { wall: a, pos }, { out: out.id }));
  withPipe(p, [out, ...units]);
  assert.ok(codes(p).includes('kongsi'));
  p.pipe.points.shift();
  P.cleanPipe(p);
  assert.deepEqual(
    p.pipe.points.map(q => q.out),
    ['', ''],
  );
});
test('helaian: hanya apabila ada titik, dua bahasa, teks projek dilindungi', () => {
  const p = flat();
  assert.deepEqual(pipeSheets(p), []);
  p.pipe = P.defaultPipe();
  assert.deepEqual(pipeSheets(p), []);
  p.pipe = autoPipe(p);
  p.pipe.points[0].note = '<img src=x>';
  const titles = pipeSheets(p).map(s => s.title);
  assert.deepEqual(titles.slice(0, 2), ['Pelan paip air dan buangan', 'Pelan aircond']);
  assert.ok(titles.includes('Jadual titik paip dan aircond'));
  assert.ok(sheets(p).some(s => s.title === 'Pelan aircond'));
  setLang('en');
  assert.deepEqual(
    pipeSheets(p)
      .slice(0, 2)
      .map(s => s.title),
    ['Water and waste plan', 'Air-cond plan'],
  );
  assert.ok(P.pipeChecks(p).every(c => !/bukaan|tingkap|Alihkan/.test(c.msg)));
  setLang('ms');
});
test('siling diturunkan: unit dalam dicadang lebih rendah; unit lama diberi ralat', () => {
  const p = flat(),
    r = M.rooms(p).find(r => r.name === 'Ruang tamu'),
    unit = () => p.pipe.points.find(q => q.kind === 'dalam' && P.pipePos(p, q).y > 3600);
  p.pipe = autoPipe(p);
  M.setRoom(p, r, { ceil: { k: 'turun', drop: 400 } });
  assert.ok(codes(p).includes('siling'));
  p.pipe = autoPipe(p);
  assert.equal(unit().h, 2400 - P.CLEAR - 145);
  assert.ok(!codes(p).some(c => ['siling', 'ruangatas'].includes(c)));
});
test('mesin basuh dikenali daripada nama barang', () => {
  const p = flat();
  add(p, 'basecab', 6700, 7700).name = 'Mesin basuh';
  p.pipe = autoPipe(p);
  assert.ok(['kmesin', 'bmesin'].every(k => p.pipe.points.some(q => q.kind === k)));
});
