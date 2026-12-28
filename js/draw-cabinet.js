// Kabinet pada kertas: muka depan (untuk pandangan dinding) dan helaian butiran.
import { cabinetParts, frameWidth, gapSpans, gripAt, gripColour, gripKind, GRIPS, GRIP_COLOURS, isCorner } from './model.js';
import { finishOf, legOf, nameOf } from './catalog.js';
import { STYLES, styleOf } from './styles.js';
import { t as tr, addEN } from './i18n.js';
import { INK, DIM, SOFT, DASH, HALF, tw, wrap, pick, stops, levels, pairSheets } from './draw-kit.js';

const PLINTH = 50,
  OVER = 15,
  DOOR = 18; // sama seperti furniture.js: kaki undur, kepak lebih di depan, tebal pintu
const IW = 100; // lebar lajur maklumat

addEN({
  'Butiran kabinet': 'Cabinet details',
  'Kabinet · 1:{0}': 'Cabinet · 1:{0}',
  Ukuran: 'Size',
  '{0} mm (L × T × D)': '{0} mm (W × H × D)',
  Kemasan: 'Finish',
  Gaya: 'Style',
  Kaki: 'Plinth',
  '{0} mm, undur {1} mm dari depan': '{0} mm, set back {1} mm from front',
  Tiada: 'None',
  'Kepak atas': 'Worktop',
  '{0} mm, lebih {1} mm di depan': '{0} mm, {1} mm front overhang',
  'Dari lantai': 'Above floor',
  Nota: 'Notes',
  'Bahagian {0}': 'Bay {0}',
  '{0} pintu, lebar {1}': 'doors: {0}, width {1}',
  '{0} laci, tinggi {1}': 'drawers: {0}, height {1}',
  kosong: 'open',
  '{0} rak pada {1}': 'shelves: {0} at {1}',
  '{0} rak dalam pada {1}': 'inner shelves: {0} at {1}',
  'sambungan ke dinding sebelah': 'return along the next wall',
  '{0} pintu kaca, lebar {1}': 'glass doors: {0}, width {1}',
  '{0} pintu angkat, tinggi {1}': 'lift-up doors: {0}, height {1}',
  'laci tinggi {0}': 'drawer heights {0}',
  'bukaan alat {0} pada {1}': 'appliance opening {0} at {1}',
  'rel baju pada {0}': 'hanging rail at {0}',
  'ruang kosong {0} × {1} untuk mesin': 'empty space {0} × {1} for an appliance',
  Pemegang: 'Handles',
  Bentuk: 'Shape',
  'L, setiap sisi dalam {0} mm, 2 pintu': 'L, each side {0} mm deep, 2 doors',
  'Dari atas': 'From above',
  'Sahkan saiz bukaan dengan manual alat sebelum potong papan.': 'Confirm opening sizes with the appliance manual before cutting.',
  'Sisi (depan di kanan)': 'Side (front on right)',
  'Rak: tinggi permukaan atas rak dari bawah kabinet.': 'Shelves: height to top of shelf from underside of cabinet.',
  'Lebar bahagian: ke tengah panel pembahagi.': 'Bay widths: to centre of dividing panels.',
});

// Garis putus-putus bertemu di sebelah engsel.
export function hinge(P, x, y, w, h, left, c = SOFT) {
  const a = left ? x : x + w,
    b = left ? x + w : x;
  P.line(b, y, a, y + h / 2, 0.1, c, DASH);
  P.line(b, y + h, a, y + h / 2, 0.1, c, DASH);
}
// Tanda gaya pada satu pintu atau laci, dalam mm kabinet. Ukuran sama seperti furniture.js (celah 3 mm keliling).
function frontMarks(f, it) {
  const { t, x, y, w, h, hinge, glass } = f;
  const st = styleOf(it),
    W = w - 3,
    H = h - 3,
    drawer = t === 'drawer';
  if (st === 2) {
    // tiada pemegang: alur di tepi yang dibuka
    const g = Math.min(24, Math.min(W, H) * 0.2) + 1.5;
    if (!drawer && h > 1300) {
      const v = hinge === 'l' ? x + w - g : x + g;
      return { line: [v, y, v, y + h] };
    }
    const v = drawer || (t === 'door' && it.z <= 1000) ? y + h - g : y + g;
    return { line: [x, v, x + w, v] };
  }
  const g = gripAt(it, f),
    r = glass ? Math.min(45, W * 0.16) : frameWidth(f),
    half = g && g.len / 2;
  return {
    rect: (glass || st === 1) && [x + 1.5 + r, y + 1.5 + r, W - 2 * r, H - 2 * r],
    knob: g?.k === 'tombol' && [g.x, g.y],
    bar: g?.k === 'palang' && (g.up ? [g.x, g.y - half, g.x, g.y + half] : [g.x - half, g.y, g.x + half, g.y]),
  };
}
// Muka kabinet. X, Y = penjuru kiri bawah pada kertas. Pulangkan bahagian (bays).
export function drawCabinet(P, it, X, Y, s, detail, ghost) {
  const { fronts, bays, y0, y1 } = cabinetParts(it),
    ink = ghost || INK,
    soft = ghost || SOFT,
    px = v => X + v / s,
    py = v => Y - v / s;
  const r = (x, y, w, h, ...a) => P.rect(px(x), py(y + h), w / s, h / s, ...a),
    level = (y, a, b, ...q) => P.line(px(a), py(y), px(b), py(y), ...q);
  const cuts = [0, ...gapSpans(it).flat(), it.w]; // ruang mesin tidak ditutup putih supaya mesin di dalamnya kelihatan
  for (let i = 0; i < cuts.length; i += 2) if (cuts[i + 1] > cuts[i]) r(cuts[i], 0, cuts[i + 1] - cuts[i], y1, 0.3, ink, '#ffffff');
  r(0, y1, it.w, it.h - y1, 0.3, ink, '#ffffff');
  if (y0) for (let i = 0; i < cuts.length; i += 2) level(y0, cuts[i], cuts[i + 1], 0.18, ink);
  for (const f of fronts) {
    const { t, x, y, w, h } = f;
    if (t === 'shelf') {
      if (!f.hidden) r(x, y, w, h, 0.12, ink);
      else if (detail) for (const v of [y, y + h]) level(v, x, x + w, 0.12, soft, DASH);
      continue;
    }
    if (t === 'rail') {
      level(y + h / 2, x, x + w, 0.35, ink);
      continue;
    }
    if (t === 'gap') {
      if (detail) for (const [a, b] of [[0, h], [h, 0]]) P.line(px(x), py(a), px(x + w), py(b), 0.1, soft, DASH);
      continue;
    }
    r(x, y, w, h, 0.2, ink, t === 'open' && !ghost ? '#f0eef2' : undefined);
    if (t === 'oven') {
      if (!ghost) r(x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.4, 0.12, ink);
      level(y + h * 0.8, x, x + w, 0.12, ink);
      continue;
    }
    if (t === 'lift') for (const v of [x, x + w]) P.line(px(v), py(y), px(x + w / 2), py(y + h), 0.1, soft, DASH);
    if (t === 'door') hinge(P, px(x), py(y + h), w / s, h / s, f.hinge === 'l', soft);
    if (t === 'open') continue;
    const { rect, knob, line, bar } = frontMarks(f, it),
      stroke = ([a, b, c, d], lw) => P.line(px(a), py(b), px(c), py(d), lw, ink);
    if (bar) stroke(bar, 0.3);
    if (rect && !ghost) r(...rect, 0.12, ink);
    if (knob && !ghost) P.circle(px(knob[0]), py(knob[1]), Math.max(7 / s, 0.35), 0.25, ink);
    if (line && detail) stroke(line, 0.12);
  }
  return bays;
}

/* ---------- butiran ---------- */
const shelfTops = (fronts, i) =>
  fronts
    .filter(f => f.bay === i && f.t === 'shelf')
    .map(f => Math.round(f.y + f.h))
    .sort((a, b) => a - b);
function bayText(b, F, tops) {
  const [doors, drawers, lifts, ovens, rails, gaps] = ['door', 'drawer', 'lift', 'oven', 'rail', 'gap'].map(k => F.filter(f => f.t === k)),
    mm = v => +v.toFixed(1),
    uneven = new Set(drawers.map(f => mm(f.h))).size > 1;
  if (b.k === 'sudut') return `${b.w} mm · ${tr('sambungan ke dinding sebelah')}`;
  const parts = [
    doors.length && tr(doors[0].glass ? '{0} pintu kaca, lebar {1}' : '{0} pintu, lebar {1}', doors.length, mm(doors[0].w)),
    drawers.length && !uneven && tr('{0} laci, tinggi {1}', drawers.length, mm(drawers[0].h)),
    uneven && tr('laci tinggi {0}', drawers.map(f => mm(f.h)).join(', ')),
    lifts.length && tr('{0} pintu angkat, tinggi {1}', lifts.length, mm(lifts[0].h)),
    ...ovens.map(f => tr('bukaan alat {0} pada {1}', `${mm(f.w)} × ${mm(f.h)}`, mm(f.y))),
    rails.length && tr('rel baju pada {0}', rails.map(f => Math.round(f.y)).join(', ')),
    ...gaps.map(f => tr('ruang kosong {0} × {1} untuk mesin', f.w, f.h)),
    tops.length && tr(F.some(f => f.hidden) ? '{0} rak dalam pada {1}' : '{0} rak pada {1}', tops.length, tops.join(', ')),
  ];
  return `${b.w} mm · ${parts.filter(Boolean).join(' · ') || tr('kosong')}`;
}
// Bahagian dengan pembahagian tinggi yang sama berkongsi satu rantaian: [{ v: titik, n: [no. bahagian], title }]
function heightGroups(it, { bays, fronts, y0, y1 }) {
  const out = [];
  for (const b of bays) {
    const F = fronts.filter(f => f.bay === b.i && !['shelf', 'rail', 'gap'].includes(f.t)),
      v = stops([0, y0, y1, it.h, ...F.flatMap(f => [f.y, f.y + f.h])]);
    const g = out.find(g => g.v.join() === v.join());
    if (g) g.n.push(b.i + 1);
    else out.push({ v, n: [b.i + 1] });
  }
  for (const g of out) g.title = out.length > 1 ? 'B' + g.n.join(',') : '';
  return out;
}
// Semua yang ditulis di lajur kanan: rows [label, baris teks] dan nota kaki.
function cabinetInfo(it, { bays, fronts, y0 }) {
  const rows = [],
    row = (a, b) => rows.push([a, wrap(b, 2.7, IW - 25)]);
  row(tr('Ukuran'), tr('{0} mm (L × T × D)', `${it.w} × ${it.h} × ${it.d}`));
  row(tr('Kemasan'), nameOf(finishOf(it.color).name));
  if (STYLES[it.type]) row(tr('Gaya'), tr(STYLES[it.type][styleOf(it)]));
  if (STYLES[it.type] && styleOf(it) !== 2)
    row(tr('Pemegang'), [GRIPS.find(g => g.id === gripKind(it)), gripKind(it) !== 'tiada' && GRIP_COLOURS.find(g => g.id === gripColour(it))].filter(Boolean).map(g => tr(g.name)).join(', '));
  if (isCorner(it)) row(tr('Bentuk'), tr('L, setiap sisi dalam {0} mm, 2 pintu', legOf(it)));
  row(tr('Kaki'), y0 ? tr('{0} mm, undur {1} mm dari depan', y0, PLINTH) : tr('Tiada'));
  if (it.top) row(tr('Kepak atas'), tr('{0} mm, lebih {1} mm di depan', it.top, OVER));
  row(tr('Dari lantai'), it.z + ' mm');
  for (const b of bays)
    row(
      tr('Bahagian {0}', b.i + 1),
      bayText(
        b,
        fronts.filter(f => f.bay === b.i),
        shelfTops(fronts, b.i),
      ),
    );
  if (it.note) row(tr('Nota'), it.note);
  const foot = [
    fronts.some(f => f.t === 'shelf') && tr('Rak: tinggi permukaan atas rak dari bawah kabinet.'),
    fronts.some(f => ['oven', 'gap'].includes(f.t)) && tr('Sahkan saiz bukaan dengan manual alat sebelum potong papan.'),
    bays.length > 1 && tr('Lebar bahagian: ke tengah panel pembahagi.'),
  ].filter(Boolean);
  return { rows, foot, lines: rows.reduce((n, r) => n + r[1].length, 0) };
}
function drawInfo(P, { rows, foot, lines }, x, y, H) {
  const lh = Math.min(4.4, (H - 12) / (lines + foot.length));
  for (const [a, L] of rows) {
    P.text(x, y, a, 2.7, { c: SOFT });
    for (const t of L) {
      P.text(x + 23, y, t, 2.7);
      y += lh;
    }
  }
  for (const t of foot) {
    P.text(x, y + 1, t, 2.4, { c: SOFT });
    y += lh;
  }
}
// Pandangan sisi: belakang di kiri (S), depan di kanan.
function sideView(P, it, { fronts, y0, y1 }, S, Y, s) {
  const x = v => S + v / s,
    y = v => Y - v / s,
    kick = y0
      ? [
          [it.d - PLINTH, y0],
          [it.d - PLINTH, 0],
        ]
      : [];
  P.text(S, y(it.h) - 7.5, tr('Sisi (depan di kanan)'), 2.6, { c: SOFT });
  P.poly(
    [[0, 0], [0, it.h], [it.d, it.h], [it.d, y0], ...kick].map(([a, b]) => [x(a), y(b)]),
    0.3,
  );
  if (y0) P.line(S, y(y0), x(it.d), y(y0));
  if (fronts.some(f => f.t === 'door' || f.t === 'drawer')) P.line(x(it.d - DOOR), y(y0), x(it.d - DOOR), y(y1));
  if (it.top) {
    P.rect(S, y(it.h), (it.d + OVER) / s, it.top / s, 0.3, INK, '#ffffff');
    P.dim([S, y(it.h)], [x(it.d + OVER), y(it.h)], [0, -1], 0, it.d + OVER);
  }
  const g = y0 ? P.chain([0, it.d - PLINTH, it.d], v => [x(v), Y], [0, 1], 1, s) : 1;
  P.dim([S, Y], [x(it.d), Y], [0, 1], g, it.d);
}
// Kabinet sudut dari atas: dinding di atas dan kiri.
function topView(P, it, S, Y, s) {
  const x = v => S + v / s,
    y = v => Y - (it.d - v) / s,
    a = legOf(it);
  P.text(S, y(0) - 7.5, tr('Dari atas'), 2.6, { c: SOFT });
  P.poly([[0, 0], [it.w, 0], [it.w, a], [a, a], [a, it.d], [0, it.d]].map(([u, v]) => [x(u), y(v)]), 0.3);
  P.line(x(a), y(a - DOOR), x(it.w), y(a - DOOR));
  P.line(x(a - DOOR), y(a), x(a - DOOR), y(it.d));
  P.dim([x(0), y(0)], [x(it.w), y(0)], [0, -1], 0, it.w);
  P.chain([0, a, it.d], v => [x(it.w), y(v)], [1, 0], 1, s);
  P.dim([x(0), Y], [x(a), Y], [0, 1], 0, a);
}
function shelfNotes(P, b, tops, x, y, s) {
  if (tops.some((t, i) => i && (t - tops[i - 1]) / s <= 2.6)) return; // terlalu rapat; tinggi tetap ada di lajur maklumat
  for (const t of tops) if (tw(t, 2.2) + 2 < (b.w - 36) / s) P.note(x(b.x + 18) + 0.8, y(t) - 0.6, t, 2.2, { c: DIM });
}
function cabinetDetail(p, it, P, X0, Y0, W, H) {
  const C = cabinetParts(it),
    info = cabinetInfo(it, C),
    groups = heightGroups(it, C),
    { bays, fronts } = C,
    cuts = [...bays.map(b => b.x), it.w];
  const name = wrap(nameOf(it.name), 4.4, W - 40, 1),
    head = 11 + (name.length - 1) * 5,
    below = s => levels(cuts, s).depth;
  const groupW = (g, s) => Math.max(levels(g.v, s).depth, tw(g.title, 2.4, 1)) + 2,
    groupsW = s => groups.reduce((n, g) => n + groupW(g, s), 0);
  const s = pick(s => 8 + it.w / s + groupsW(s) + 12 + (it.d + OVER) / s + 8 + IW <= W && head + 5 + it.h / s + below(s) + 7 <= H);
  const X = X0 + 8,
    Y = Y0 + head + 5 + it.h / s,
    x = v => X + v / s,
    y = v => Y - v / s;
  P.tag(X0 + 3, Y0 + 3, p.items.indexOf(it) + 1);
  name.forEach((t, i) => P.text(X0 + 8, Y0 + 4.2 + i * 5, t, 4.4, { b: 1 }));
  P.text(X0 + 11 + tw(name.at(-1), 4.4, 1), Y0 + 4.2 + (name.length - 1) * 5, tr('Kabinet · 1:{0}', s), 3);
  drawCabinet(P, it, X, Y, s, true);
  const g = P.chain(cuts, v => [x(v), Y], [0, 1], 1, s);
  if (bays.length > 1) P.dim([X, Y], [x(it.w), Y], [0, 1], g, it.w);
  P.dim([X, Y], [X, y(it.h)], [-1, 0], 1, it.h);
  let cx = x(it.w);
  for (const q of groups) {
    const w = groupW(q, s);
    P.chain(q.v, v => [cx, y(v)], [1, 0], 1, s);
    P.text(cx + w / 2 + 0.5, y(it.h) - 2, q.title, 2.4, { a: 'middle', b: 1, c: DIM });
    cx += w;
  }
  if (bays.length > 1)
    for (const b of bays)
      P.text(x(b.x + b.w / 2), y(it.h) - 2, 'B' + (b.i + 1), Math.min(3, (b.w / s) * 0.5), { a: 'middle', b: 1, c: DIM });
  for (const b of bays) shelfNotes(P, b, shelfTops(fronts, b.i), x, y, s);
  if (isCorner(it)) topView(P, it, cx + 12, Y, s);
  else sideView(P, it, C, cx + 12, Y, s);
  drawInfo(P, info, X0 + W - IW, Y0 + 11, H);
}
export function cabinetSheets(p) {
  const tall = it => cabinetInfo(it, cabinetParts(it)).lines * 4.4 + 21 > HALF;
  return pairSheets(
    p,
    p.items.filter(i => i.bays),
    () => tr('Butiran kabinet'),
    cabinetDetail,
    tall,
  );
}
