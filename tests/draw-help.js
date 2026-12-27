// Alat ujian lukisan: projek contoh dan semakan teks. Bukan fail ujian.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../js/model.js';
import { tw, touch, PW, PH } from '../js/draw-kit.js';
import { setLang } from '../js/i18n.js';
export const words = s => s.o.filter(q => q.k === 'text').map(q => q.s),
  B = (k, n, m = 0, w = 0) => ({ k, n, m, w }),
  face = (p, l) => M.allFaces(p).find(f => f.label === l);
export const put = (p, type, l, s, x = {}) => {
  const f = face(p, l),
    it = Object.assign(M.newItem(p, type, 0, 0), x);
  Object.assign(it, {
    rot: (Math.atan2(-f.n[0], f.n[1]) * 180) / Math.PI,
    x: Math.round(f.p[0] + f.d[0] * s + (f.n[0] * it.d) / 2),
    y: Math.round(f.p[1] + f.d[1] * s + (f.n[1] * it.d) / 2),
  });
  p.items.push(it);
  return it;
};
export const door = (p, i, pos, x = {}) =>
  p.openings.push({ id: 'o' + i + pos, wall: p.walls[i].id, kind: 'door', pos, w: 900, h: 2100, sill: 0, flip: false, swing: false, ...x });
// kotak setiap teks pada kertas
export const boxes = s =>
  s.o
    .filter(q => q.k === 'text' && q.s)
    .map(q => {
      const w = tw(q.s, q.size, q.b),
        r = (q.r * Math.PI) / 180,
        e = [Math.cos(r), Math.sin(r)],
        a = q.a === 'middle' ? -w / 2 : q.a === 'end' ? -w : 0;
      return {
        s: q.s,
        P: [
          [a, 0],
          [a + w, 0],
          [a + w, q.size * 0.7],
          [a, q.size * 0.7],
        ].map(([i, j]) => [q.x + e[0] * i + e[1] * j, q.y + e[1] * i - e[0] * j]),
      };
    });
export function readable(S) {
  for (const s of S) {
    const T = boxes(s);
    T.forEach((a, i) => {
      for (const b of T.slice(i + 1)) assert.ok(!touch(a.P, b.P, 0.15), `${s.title}: "${a.s}" bertindih "${b.s}"`);
    });
    for (const [x, y] of [
      ...T.flatMap(t => t.P),
      ...s.o.flatMap(
        q =>
          q.pts ||
          (q.k === 'line'
            ? [
                [q.x1, q.y1],
                [q.x2, q.y2],
              ]
            : []),
      ),
    ])
      assert.ok(x >= 7.9 && x <= PW - 7.9 && y >= 7.9 && y <= PH - 7.9, s.title + ' keluar bingkai');
  }
}
export function kitchen() {
  const p = M.rectProject('Dapur', 5200, 3600, 2700);
  put(p, 'tallcab', 'A', 300);
  put(p, 'basecab', 'A', 1500);
  put(p, 'sink', 'A', 2850);
  put(p, 'hob', 'A', 3600);
  put(p, 'basecab', 'A', 4550, { w: 1300, bays: [B('laci', 4), B('lacipintu', 2, 1)] });
  put(p, 'wallcab', 'A', 1500);
  put(p, 'hood', 'A', 3600);
  put(p, 'wallcab', 'A', 4550, { w: 1300 });
  door(p, 2, 800, { swing: true });
  return p;
}
export function crowded() {
  const p = M.rectProject('Projek dengan nama yang sangat panjang untuk kondominium di Kuala Lumpur dan Selangor', 9000, 5000, 2800);
  p.client = 'Syarikat Pembangunan Hartanah Contoh Sdn. Bhd. cawangan utara';
  for (let i = 0; i < 34; i++)
    put(p, 'art', 'A', 200 + i * 260, {
      w: 200,
      h: 250,
      z: 900 + (i % 5) * 110,
      name: 'Bingkai gambar keluarga di ruang tamu nombor ' + (i + 1),
      note: 'Paku dua titik, sahkan aras dengan laser sebelum menebuk, dan jangan tebuk di atas laluan wayar yang ditanda. TAMAT' + i,
    });
  put(p, 'wardrobe', 'C', 3000, {
    name: 'Almari baju built-in penuh ke siling dengan cermin dan laci aksesori',
    bays: Array.from({ length: 8 }, (_, i) => B(['pintu', 'raklaci', 'lacipintu', 'laci', 'rak'][i % 5], 2 + (i % 3), i % 5 < 3 ? 2 : 0)),
  });
  return p;
}
// Kamus setiap fail: tiada teks Melayu tetap dalam lukisan Inggeris, setiap teks Inggeris muncul, nombor sama, dan semuanya muat. projects mesti menyentuh semua teks; more = projek dengan teks pengguna, semak nombor dan muat sahaja; textOnly = projek yang petunjuknya dipotong ikut ruang, jadi bilangan boleh berbeza.
export function bilingual(files, projects, draw, more = [], textOnly = []) {
  const src = files.map(f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')).join('\n'),
    keys = [...src.matchAll(/'([^'\n]*)': '([^'\n]*)'/g)].filter(m => m[1] !== m[2]);
  const rx = k =>
    new RegExp(
      '(?<![\\p{L}])' +
        k
          .replace(/^\{\d\}|\{\d\}$/g, '')
          .trim()
          .split(/\{\d\}/)
          .map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
          .join('.{1,90}?') +
        '(?![\\p{L}])',
      'u',
    );
  const flat = S =>
      S.flat()
        .flatMap(s => [s.title, s.scale, ...words(s)])
        .join(' ')
        .replace(/\s+/g, ' '),
    nums = S =>
      S.flatMap(words)
        .join(' ')
        .replace(/13A/g, '')
        .match(/\d+(\.\d+)?/g)
        .sort()
        .join();
  assert.ok(keys.length > 10);
  try {
    const every = [...projects, ...textOnly],
      ms = every.map(p => draw(p));
    setLang('en');
    const en = every.map(p => draw(p)),
      a = flat(ms),
      b = flat(en);
    for (const [, k, v] of keys) {
      assert.match(a, rx(k), 'projek ujian tidak menyentuh: ' + k);
      assert.doesNotMatch(b, rx(k), 'masih Melayu: ' + k);
      assert.match(b, rx(v), 'tiada: ' + v);
    }
    for (const p of [...projects, ...more]) {
      setLang('ms');
      const S = draw(p);
      setLang('en');
      const E = draw(p);
      assert.equal(nums(E), nums(S));
      readable(S);
      readable(E);
    }
  } finally {
    setLang('ms');
  }
}
