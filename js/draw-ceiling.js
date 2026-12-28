// Pelan siling untuk tukang kapur dan wireman: bahagian turun, tepi keliling, aras, lampu cove dan kedudukan lampu.
// Bentuk dan aras siling datang dari ceilingOf() dalam surfaces.js, jadi sama dengan 3D.
import { sub, dot, along, dist, area, inside, ceilingOf, ceilingAt } from './model.js';
import { defOf, nameOf, symbol } from './catalog.js';
import { KINDS, kindName, planSymbol } from './wiring.js';
import { t as tr, addEN } from './i18n.js';
import {
  PW,
  MX,
  INK,
  DIM,
  DASH,
  wrap,
  square,
  gapOf,
  pick,
  pen,
  placeTag,
  tableSheets,
  freeSpot,
  measure,
  callout,
  sidebar,
} from './draw-kit.js';
import { planLayout, planItems, planWalls, planLetters, planDims, planNames, inRoomOf } from './draw-plan.js';
import { drawSymbol } from './draw-points.js';
import { LOW, ceilingName } from './draw-finish.js';

const SIDE = 88,
  LAMP = 4, // lebar petunjuk dan saiz simbol titik elektrik pada kertas
  COVE = '#b45f06';

addEN({
  'Pelan siling': 'Ceiling plan',
  'Jadual siling dan lampu': 'Ceiling and light schedule',
  'Siling diturunkan (kapur)': 'Dropped ceiling (plaster)',
  'Siling asal, tidak diturunkan': 'Original ceiling, not dropped',
  'Lampu cove (LED), tersorok di atas tepi': 'Cove light (LED), hidden above the border',
  'Lampu cove': 'Cove light',
  'Aras siling dari lantai (mm)': 'Ceiling height above floor (mm)',
  'No. lampu: lihat jadual siling dan lampu': 'Light no.: see ceiling and light schedule',
  'Lampu diukur dari muka dinding ke tengah lampu, kemudian dari lampu ke lampu. Lampu sebaris hanya diukur sekali.':
    'Lights are dimensioned from the wall face to the light centre, then from light to light. Lights in line are dimensioned once only.',
  'Keratan siling keliling · 1:{0}': 'Section through border ceiling · 1:{0}',
  'Tinggi bibir cove tidak ditetapkan di sini. Sahkan dengan pembekal lampu.':
    'Height of the cove lip is not set here. Confirm it with the light supplier.',
  Bilik: 'Room',
  'Jenis siling': 'Ceiling type',
  'terlalu sempit untuk tepi keliling': 'too narrow for a border',
  'Aras (mm)': 'Height (mm)',
  'Turun (mm)': 'Drop (mm)',
  'Lebar tepi (mm)': 'Border width (mm)',
  'Bukaan tengah (mm)': 'Centre opening (mm)',
  'Luas turun (m²)': 'Dropped area (m²)',
  'Cove (m)': 'Cove (m)',
  '{0} sisi: {1}': '{0} sides: {1}',
  'Lampu dan titik siling': 'Lights and ceiling points',
  Lampu: 'Light',
  'Dari dinding ke tengah lampu (mm)': 'From wall to light centre (mm)',
  'Aras siling di situ (mm)': 'Ceiling height there (mm)',
  'Bawah lampu dari lantai (mm)': 'Underside above floor (mm)',
});
const m2 = v => (v / 1e6).toFixed(2),
  level = v => '+' + Math.round(v),
  same = (a, b) => Math.abs(dot(a.d, b.d)) > 0.99;

/* ---------- data ---------- */
const fromFace = (f, q) => ({ f, gap: Math.round(dot(sub(q, f.p), f.n)), u: dot(sub(q, f.p), f.d) });
// Dua jarak berserenjang dari titik q ke dinding bilik r, yang paling dekat dahulu.
export function offsets(r, q) {
  const L = r.faces
      .map(f => fromFace(f, q))
      .filter(k => k.gap >= 0 && k.u >= 0 && k.u <= k.f.len)
      .sort((a, b) => a.gap - b.gap),
    other = L.find(k => Math.abs(dot(k.f.d, L[0].f.d)) < 0.7);
  return other ? [L[0], other] : L.slice(0, 1);
}
const offsetText = (r, q) =>
  offsets(r, q)
    .map(k => `${k.f.label}: ${k.gap}`)
    .join(' · ');
const isTop = it => defOf(it.type).z === 'top';
// Lampu dalam rekaan dan titik siling wiring. Titik wiring yang tepat pada lampu yang sama tidak diulang.
function ceilingLights(p) {
  const items = p.items.filter(isTop).map(it => ({ it, c: [it.x, it.y], name: nameOf(it.name), z: it.z }));
  const points = (p.elec?.points || [])
    .filter(q => KINDS[q.kind].on === 'siling')
    .map(q => ({ q, c: [q.x, q.y], name: kindName(q.kind) }))
    .filter(k => !items.some(i => dist(i.c, k.c) < 50));
  return [...items, ...points];
}
// Sisi poligon H; bucu yang segaris digabung.
function sidesOf(H) {
  const E = H.map((a, i) => {
    const b = H[(i + 1) % H.length],
      L = dist(a, b);
    return { a, b, d: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] };
  });
  const start = E.findIndex((e, i) => dot(e.d, E.at(i - 1).d) < 0.999),
    out = [];
  for (const e of [...E.slice(start), ...E.slice(0, start)]) {
    if (out.length && dot(e.d, out.at(-1).d) >= 0.999) out.at(-1).b = e.b;
    else out.push(e);
  }
  return out.map(e => ({ ...e, n: [-e.d[1], e.d[0]], len: Math.round(dist(e.a, e.b)) }));
}
const total = S => S.reduce((n, e) => n + e.len, 0);

/* ---------- pelan ---------- */
function drawLow(P, C, r, c) {
  if (c.k === 'rata') return;
  P.poly(r.inner.map(C.at), 0.1, DIM, LOW);
  if (!c.hole) return;
  P.poly(c.hole.map(C.at), 0.35, INK, '#ffffff');
  if (!c.cove) return;
  const back = Math.min(c.band - 40, Math.max(60, 1.3 * C.s)), // garis lampu di belakang bibir
    led = ceilingOf(C.p, { ...r, ceil: { ...r.ceil, band: c.band - back } }).hole;
  if (led) P.poly(led.map(C.at), 0.4, COVE, undefined, [1.8, 1]);
}
// Saiz bukaan tengah dan lebar tepi, setiap ukuran sekali sahaja.
function dimHole(P, C, r, { hole, band }, avoid) {
  const S = sidesOf(hole),
    done = [];
  for (const e of S) {
    if (done.some(q => q.len === e.len && same(q, e))) continue;
    done.push(e);
    const line = measure(P, C.at(e.a), C.at(e.b), e.len, avoid, e.n, [3, 6.5, 10, 14, 18, 23]);
    if (line) avoid.push(line);
  }
  const seen = [];
  for (const e of S) {
    if (seen.some(q => same(q, e))) continue;
    for (const f of [0.25, 0.75, 0.15, 0.85, 0.35, 0.65, 0.5]) {
      const q = [e.a[0] + (e.b[0] - e.a[0]) * f, e.a[1] + (e.b[1] - e.a[1]) * f],
        line = measure(P, C.at([q[0] - e.n[0] * band, q[1] - e.n[1] * band]), C.at(q), band, avoid);
      if (!line) continue;
      avoid.push(line);
      seen.push(e);
      break;
    }
  }
}
// Jarak lampu sebagai rantaian dari dinding: lampu di atas garis yang sama menjadi titik rantaian, jadi setiap nilai ialah satu ruas sahaja.
function dimLights(P, C, r, lights, avoid) {
  const done = new Set(),
    need = lights.flatMap(l => offsets(r, l.c)).sort((a, b) => b.gap - a.gap),
    id = (f, gap) => f.label + '|' + gap;
  for (const { f, gap, u } of need) {
    if (done.has(id(f, gap))) continue;
    const at = g => C.at(along(along(f.p, f.d, u), f.n, g)),
      column = lights.map(l => fromFace(f, l.c)).filter(k => Math.abs(k.u - u) < 1 && k.gap > 0 && k.gap <= gap);
    [0, ...new Set(column.map(k => k.gap).sort((a, b) => a - b))].forEach((g, i, G) => {
      const line = i && measure(P, at(G[i - 1]), at(g), g - G[i - 1], avoid);
      if (!line) return;
      done.add(id(f, g));
      avoid.push(line);
    });
  }
}
// Tanda aras dalam satu kawasan; kalau kawasan terlalu nipis, dengan garis penunjuk dari dalam bilik.
function levelTag(P, C, r, value, I, hole, near, avoid) {
  const text = level(value),
    q = freeSpot(P, I, 13, 4.4, near, avoid, hole);
  if (!q) return callout(P, r.inner.map(C.at), near, text, avoid, DIM);
  const [x, y] = [q[0] - 5.4, q[1] + 1];
  P.poly(
    [
      [x, y],
      [x - 1.2, y - 2],
      [x + 1.2, y - 2],
    ],
    0.15,
    DIM,
    DIM,
  );
  P.note(x + 1.9, y, text, 2.8, { b: 1, c: DIM });
}
function drawLevels(P, C, r, c, avoid) {
  const I = r.inner.map(C.at),
    mid = C.at(r.c);
  if (!c.hole) return levelTag(P, C, r, c.low, I, null, mid, avoid);
  const H = c.hole.map(C.at),
    e = sidesOf(c.hole)[0],
    edge = f => C.at([0, 1].map(i => e.a[i] + (e.b[i] - e.a[i]) * 0.3 - e.n[i] * c.band * f));
  levelTag(P, C, r, c.low, I, H, edge(0.5), avoid);
  levelTag(P, C, r, C.p.height, H, null, mid, avoid);
  if (c.cove) callout(P, H, edge(0.15), tr('Lampu cove'), avoid, COVE);
}
const lampSymbol = (P, C, { it, q, c }) => {
  if (it) return planItems(P, { ...C, p: { items: [it] } }, INK);
  P.circle(...C.at(c), LAMP / 2, 0, INK, '#ffffff');
  drawSymbol(P, planSymbol(q, LAMP * C.s), (x, y) => C.at([c[0] + x, c[1] + y]), 1 / C.s);
};
const lampHalf = (C, { it, q }) => (it ? Math.max(it.w, it.d) / 2 / C.s : LAMP * (q.kind === 'kipas' ? 0.75 : 0.5));

/* ---------- petunjuk ---------- */
// Keratan tepi keliling dengan turun dan lebar sebenar.
function section(P, bar, x, { drop, band, cove }, H, names, W) {
  const s = pick(s => (band + 450) / s <= W - 22 && (drop + 100) / s <= 20),
    top = bar.y + 9 + wrap(names, 2.6, W).length * 3.5,
    X = x + 6,
    mm = v => v / s;
  P.text(x, bar.y, tr('Keratan siling keliling · 1:{0}', s), 2.9, { b: 1 });
  wrap(names, 2.6, W).forEach((t, i) => P.text(x, bar.y + 4 + i * 3.5, t, 2.6));
  const low = top + mm(drop),
    edge = X + mm(band),
    end = edge + mm(450);
  P.rect(X - 4, top - 2.5, end - X + 4, 2.5, 0.2, INK, '#c9cace'); // papak
  P.rect(X - 4, top, 4, mm(drop) + 9, 0.2, INK, '#c9cace'); // dinding
  P.line(X, low, edge, low, 0.6);
  const lip = cove ? Math.min(mm(drop) * 0.45, mm(60)) : mm(drop);
  P.line(edge, low, edge, low - lip, 0.6);
  if (cove) {
    P.circle(edge - Math.max(1.6, mm(60)), low - 1, 0.7, 0.2, COVE, '#ffd58a');
    for (const [a, b] of [
      [1.5, 1.8],
      [4, 1.4],
    ])
      P.line(edge - 0.4, low - lip - 0.5, Math.min(end, edge + a), Math.max(top, low - lip - b), 0.12, COVE, DASH);
  }
  P.dim([X, low], [edge, low], [0, 1], 1, band);
  P.line(edge + 1, low, end - 1, low, 0.1, DIM, DASH);
  P.dim([end, top], [end, low], [1, 0], 0, drop);
  P.text(end + 7, top - 0.4, level(H), 2.4, { b: 1, c: DIM });
  P.text(end + 7, low + 2.4, level(H - drop), 2.4, { b: 1, c: DIM });
  bar.y = low + 13;
}
function legend(P, C, all, lights) {
  const x = PW - MX - SIDE + 6,
    W = SIDE - 8,
    bar = sidebar(P, x, MX + 4, W),
    { p } = C;
  const swatch = (w, c, fill, dash) => (cx, cy) => P.rect(cx - 5, cy - 1.8, 10, 3.6, w, c, fill, dash),
    low = all.some(q => q.c.k !== 'rata'),
    cove = all.some(q => q.c.cove);
  bar.head(tr('Pelan siling'));
  if (low) bar.row(swatch(0.1, DIM, LOW), tr('Siling diturunkan (kapur)'));
  if (all.some(q => q.c.hole || q.c.k === 'rata')) bar.row(swatch(0.2, INK, '#ffffff'), tr('Siling asal, tidak diturunkan'));
  if (cove) bar.row((cx, cy) => P.line(cx - 5, cy, cx + 5, cy, 0.4, COVE, [1.8, 1]), tr('Lampu cove (LED), tersorok di atas tepi'));
  bar.row((cx, cy) => P.text(cx, cy + 1, level(p.height), 2.8, { a: 'middle', b: 1, c: DIM }), tr('Aras siling dari lantai (mm)'));
  const kinds = new Map(lights.map(l => [l.name, l]));
  for (const [name, l] of [...kinds].slice(0, 12)) {
    const k = l.it ? 4.4 / Math.max(l.it.w, l.it.d) : 1;
    bar.row(
      (cx, cy) =>
        drawSymbol(P, l.it ? symbol(l.it) : planSymbol(l.q, l.q.kind === 'kipas' ? 3 : LAMP), (a, b) => [cx + a * k, cy + b * k], k),
      name,
    );
  }
  if (lights.length) {
    bar.row((cx, cy) => P.tag(cx, cy, 'L1'), tr('No. lampu: lihat jadual siling dan lampu'));
    bar.para(tr('Lampu diukur dari muka dinding ke tengah lampu, kemudian dari lampu ke lampu. Lampu sebaris hanya diukur sekali.'));
  }
  const typical = new Map();
  for (const { r, c } of all.filter(q => q.c.hole)) {
    const id = [c.drop, c.band, c.cove].join();
    typical.set(id, { c, names: [...(typical.get(id)?.names || []), nameOf(r.name)] });
  }
  bar.y += 4;
  for (const { c, names } of [...typical.values()].slice(0, 3)) section(P, bar, x, c, p.height, names.slice(0, 4).join(', '), W);
  if (cove) bar.para(tr('Tinggi bibir cove tidak ditetapkan di sini. Sahkan dengan pembekal lampu.'));
}

/* ---------- jadual ---------- */
function openingText({ hole }) {
  if (!hole) return '–';
  const S = sidesOf(hole);
  return S.length === 4 && Math.abs(dot(S[0].d, S[1].d)) < 0.01
    ? `${S[0].len} × ${S[1].len}`
    : tr('{0} sisi: {1}', S.length, S.map(e => e.len).join(', '));
}
function tables(p, all, lights) {
  const cols = L => L.map(([t, w]) => [tr(t), w]);
  const room = ({ r, c }) => [
    nameOf(r.name),
    ceilingName(c) + (r.ceil?.k === 'kotak' && !c.hole ? ` (${tr('terlalu sempit untuk tepi keliling')})` : ''),
    [c.low, c.hole && p.height].filter(Boolean).map(level).join(' / '),
    c.drop || '–',
    c.hole ? c.band : '–',
    openingText(c),
    c.k === 'rata' ? '–' : m2(r.area - (c.hole ? area(c.hole) : 0)),
    c.cove ? (total(sidesOf(c.hole)) / 1000).toFixed(1) : '–',
  ];
  const light = ({ c, name, z }, i) => {
    const r = all.find(q => inside(c, q.r.inner))?.r;
    return ['L' + (i + 1), name, r ? nameOf(r.name) : '–', r ? offsetText(r, c) : '–', level(ceilingAt(p, c)), z ?? '–'];
  };
  const sections = [
    {
      col: cols([
        ['Bilik', 62],
        ['Jenis siling', 76],
        ['Aras (mm)', 38],
        ['Turun (mm)', 32],
        ['Lebar tepi (mm)', 38],
        ['Bukaan tengah (mm)', 82],
        ['Luas turun (m²)', 40],
        ['Cove (m)', 28],
      ]),
      data: all.map(room),
    },
  ];
  if (lights.length)
    sections.push({
      head: tr('Lampu dan titik siling'),
      col: cols([
        ['No.', 16],
        ['Lampu', 90],
        ['Bilik', 70],
        ['Dari dinding ke tengah lampu (mm)', 90],
        ['Aras siling di situ (mm)', 60],
        ['Bawah lampu dari lantai (mm)', 70],
      ]),
      data: lights.map(light),
    });
  return tableSheets(tr('Jadual siling dan lampu'), sections);
}

export function ceilingSheets(p) {
  const lights = ceilingLights(p),
    C = planLayout({ ...p, items: p.items.filter(isTop) }, SIDE),
    all = C.R.map(r => ({ r, c: ceilingOf(p, r) }));
  if (!all.length || (!lights.length && all.every(q => q.c.k === 'rata'))) return [];
  const P = pen(),
    lamps = lights.map(l => ({ ...l, box: square(C.at(l.c), lampHalf(C, l)) }));
  for (const { r, c } of all) drawLow(P, C, r, c);
  planWalls(P, C);
  lamps.forEach(l => lampSymbol(P, C, l));
  planDims(P, C, false);
  C.solid.push(...lamps.map(l => l.box));
  for (const { r, c } of all) {
    dimLights(
      P,
      C,
      r,
      lamps.filter(l => inside(l.c, r.inner)),
      C.solid,
    );
    if (c.hole) dimHole(P, C, r, c, C.solid);
  }
  C.solid.push(...P.boxes);
  planLetters(P, C);
  planNames(P, C);
  const avoid = [...C.solid, ...C.taken.map(q => square(q, 3.2))];
  for (const { r, c } of all) drawLevels(P, C, r, c, avoid);
  lamps.forEach((l, i) => {
    const home = inRoomOf(C, l.c);
    placeTag(P, C.taken, C.at(l.c), l.box, 'L' + (i + 1), q => home(q) && gapOf(q, C.at(l.c)) > lampHalf(C, l) + 2.6);
  });
  legend(P, C, all, lights);
  return [{ title: tr('Pelan siling'), scale: '1:' + C.s, o: P.all() }, ...tables(p, all, lights)];
}
