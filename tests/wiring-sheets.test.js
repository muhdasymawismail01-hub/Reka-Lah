import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/model.js';
import * as W from '../js/wiring.js';
import { sheets } from '../js/drawings.js';
import { wiringSheets } from '../js/wiring-sheets.js';
import { gapOf } from '../js/draw-kit.js';
import { words, put, door, readable, kitchen, bilingual } from './draw-help.js';

const auto = p => {
    p.elec = W.autoPoints(p);
    return p;
  },
  only = p => sheets(p, '27/12/2026').slice(-wiringSheets(p).length),
  add = (p, kind, at, c) => p.elec.points.push(W.newPoint(kind, at, c)),
  sample = () => auto(M.sampleProject());
function house() {
  // lima bilik
  const p = M.rectProject('Rumah lima bilik', 11000, 8000, 2800);
  for (const w of [
    [
      [4000, -50],
      [4000, 8050],
    ],
    [
      [4000, 4000],
      [11050, 4000],
    ],
    [
      [7500, 4000],
      [7500, 8050],
    ],
    [
      [-50, 5500],
      [4000, 5500],
    ],
  ])
    M.addWall(p, ...w);
  for (const [x, y, name] of [
    [2000, 2000, 'Bilik tidur utama'],
    [7000, 2000, 'Ruang tamu'],
    [5500, 6000, 'Dapur'],
    [2000, 7000, 'Bilik air'],
    [9000, 6000, 'Bilik tidur dua'],
  ])
    p.rooms.push({ x, y, name, floor: 'oak' });
  for (const r of M.rooms(p)) {
    const f = r.faces.at(-1),
      w = p.walls.findIndex(w => w.id === f.walls[0]);
    door(p, w, Math.min(1000, M.wallLen(p.walls[w]) / 2));
  }
  put(p, 'bedK', 'A', 2000);
  return p;
}
function busy() {
  // lebih 60 titik, termasuk yang bermasalah: di bawah tingkap, dalam pintu, di belakang kabinet
  const p = house(),
    ks = ['soket', 'tv', 'soketk', 'lampud', 'suis', 'aircond'];
  const at = W.snapPoint(p, 'soket', 7000, 20);
  p.openings.push({ id: 'w', wall: at.wall, kind: 'window', pos: at.pos, w: 1800, h: 1200, sill: 900, flip: false, swing: false });
  auto(p);
  let i = 0;
  for (const f of M.allFaces(p))
    for (let u = 300; u < f.len - 300 && p.elec.points.length < 90; u += 650, i++)
      add(
        p,
        ks[i % 6],
        W.snapPoint(p, ks[i % 6], f.p[0] + f.d[0] * u + f.n[0] * 20, f.p[1] + f.d[1] * u + f.n[1] * 20),
        p.elec.circuits[i % p.elec.circuits.length].id,
      );
  add(p, 'soket', W.snapPoint(p, 'soket', 7200, 20), p.elec.circuits[1].id);
  W.cleanElec(p);
  return p; // di bawah tingkap
}
const tags = s => s.o.filter(q => q.k === 'circle' && q.r === 3);

test('tiada titik elektrik = tiada helaian wiring; jika ada, sheets() menambahnya sendiri', () => {
  const p = M.sampleProject();
  delete p.elec;
  const n = sheets(p).length;
  assert.deepEqual(wiringSheets(p), []);
  p.elec = W.defaultElec();
  assert.deepEqual(wiringSheets(p), []);
  auto(p);
  const S = sheets(p);
  assert.ok(S.length > n);
  assert.equal(S[n].title, 'Pelan wiring');
  assert.ok(words(S.at(-1)).includes(`${S.length} / ${S.length}`));
});
test('nombor dan kod titik sama pada pelan, pandangan dinding dan jadual, dan tak bertindih walaupun 90 titik', () => {
  const p = busy(),
    S = only(p),
    rows = W.schedule(p).points,
    plan = S[0],
    walls = S.filter(s => s.title.startsWith('Wiring dinding'));
  assert.ok(rows.length >= 60);
  const pairs = s => {
    const T = s.o.filter(q => q.k === 'text');
    return tags(s).map(c =>
      T.filter(q => q.a === 'middle' && Math.abs(q.x - c.x) < 0.01 && Math.abs(q.y - c.y) < 2)
        .map(q => q.s)
        .join(' '),
    );
  };
  assert.deepEqual(pairs(plan).sort(), rows.map(r => `${r.no} ${r.label}`).sort());
  assert.deepEqual(
    walls.flatMap(pairs).sort(),
    rows
      .filter(r => typeof r.h === 'number')
      .map(r => `${r.no} ${r.label}`)
      .sort(),
  );
  for (const s of [plan]) {
    const C = tags(s);
    C.forEach((a, i) => {
      for (const b of C.slice(i + 1)) assert.ok(gapOf([a.x, a.y], [b.x, b.y]) >= 6, 'bulatan bertindih');
    });
  }
  readable(S);
});
test('ukuran tebuk pada pandangan dinding ialah jarak sebenar dari kiri dan dari lantai', () => {
  const p = auto(kitchen()),
    S = only(p).filter(s => s.title.startsWith('Wiring dinding'));
  let n = 0;
  for (const f of W.elecFaces(p))
    for (const q of W.elecOnFace(p, f).points) {
      const s = S.find(s => words(s).includes('Dinding ' + f.label)),
        T = words(s);
      n++;
      assert.ok(T.includes(String(q.s)) && T.includes(String(q.h)), `${q.label} ${q.s} ${q.h}`);
      assert.match(T.join(' '), new RegExp(`${q.s} dari kiri · tinggi ${q.h}`));
    }
  assert.ok(n > 5);
  assert.ok(S.some(s => words(s).includes(String(p.height - p.elec.drop)))); // aras larian
});
test('setiap litar boleh dibeza tanpa warna: kod pada garis pelan dan pada jadual', () => {
  for (const p of [sample(), auto(house()), busy()]) {
    const [plan, ...rest] = only(p),
      notes = plan.o.filter(q => q.k === 'text' && q.b && q.a === 'middle').map(q => q.s);
    W.routes(p).forEach(r => {
      if (!r.segs.length) return;
      const code = 'C' + (p.elec.circuits.indexOf(r.circuit) + 1);
      assert.ok(notes.includes(code), code + ' tiada pada garis');
      assert.ok(words(rest.at(-1)).includes(code) || rest.some(s => words(s).includes(code)));
    });
  }
});
test('kawasan jangan gerudi dan amaran semakan ditunjuk', () => {
  const p = auto(kitchen());
  assert.ok(W.checks(p).some(c => c.code === 'gerudi'));
  const S = only(p),
    hatch = s => s.o.filter(q => q.fill === '#fbe3e0').length;
  assert.ok(S.some(hatch));
  assert.ok(words(S.at(-1)).includes('Semakan'));
  assert.equal(only(sample()).filter(hatch).length, 0);
});
test('tiada DB, dinding tanpa bilik dan 60 litar tetap boleh dilukis', () => {
  const a = sample();
  a.elec.points = a.elec.points.filter(q => q.kind !== 'db');
  const S = only(a);
  readable(S);
  assert.match(words(S[0]).join(' '), /ralat dan/);
  const b = M.emptyProject();
  M.addWall(b, [0, 0], [4000, 0]);
  M.addWall(b, [4000, 0], [4000, 3000]);
  b.elec = W.defaultElec();
  const c = b.elec.circuits[1].id;
  add(b, 'db', { wall: b.walls[0].id, pos: 600 }, '');
  add(b, 'soket', { wall: b.walls[0].id, pos: 2800 }, c);
  add(b, 'soket', { wall: b.walls[1].id, pos: 2600, side: -1 }, c);
  readable(only(b));
  assert.ok(words(only(b)[0]).includes('P2'));
  const d = sample(),
    q = d.elec.points.filter(q => q.kind === 'lampu')[0];
  d.elec.circuits = Array.from({ length: 60 }, (_, i) => ({ id: 'z' + i, name: 'Litar ' + (i + 1), color: W.COLORS[i % 12] }));
  d.elec.points = [
    ...d.elec.points.filter(q => q.kind === 'db'),
    ...d.elec.circuits.map((c, i) => ({ ...q, id: 'l' + i, x: 500 + (i % 10) * 500, y: 500 + Math.floor(i / 10) * 600, circuit: c.id })),
  ];
  assert.match(words(only(d)[0]).join(' '), /lagi: lihat jadual litar/);
  const y = Math.max(
    ...only(d)[0]
      .o.filter(q => q.k === 'text' && q.x > 330 && q.y < 263)
      .map(q => q.y),
  );
  assert.ok(y < 262);
});
test('helaian wiring Inggeris: tiada teks tetap Melayu, nombor sama, muat', () => {
  const cut = sample();
  cut.elec.points = cut.elec.points.filter(q => q.kind !== 'db');
  const many = sample(),
    l = many.elec.points.find(q => q.kind === 'lampu');
  many.elec.circuits = Array.from({ length: 60 }, (_, i) => ({ id: 'z' + i, name: 'Litar ' + (i + 1), color: W.COLORS[i % 12] }));
  many.elec.points = many.elec.circuits.map((c, i) => ({
    ...l,
    id: 'l' + i,
    x: 300 + (i % 8) * 700,
    y: 300 + Math.floor(i / 8) * 480,
    circuit: c.id,
  }));
  bilingual(['wiring-sheets.js'], [busy(), auto(kitchen()), sample(), cut], only, [], [many]);
});
