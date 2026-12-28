// Senarai barang wiring dan jadual DB, dikira daripada titik dan laluan yang sama dengan lukisan. Fail ini tulen (tiada DOM).
// Saiz MCB dan kabel hanya disalin daripada apa yang ditaip oleh wireman; tiada nilai dicadangkan di sini.
import { ELAUN, KINDS, circuitName, label, plate, pointName, pointRoom, routes } from './wiring.js';
import { nameOf } from './catalog.js';
import { t, addEN } from './i18n.js';

export const CORES = 3; // teras asal setiap litar: hidup, neutral, bumi
const METRE = 1000,
  withSpare = mm => Math.ceil((mm * (1 + ELAUN)) / METRE) * METRE; // dibundarkan ke atas kepada satu meter

// Kumpul senarai mengikut kunci dan kira: [{ key, first, n }]
function tally(list, keyOf) {
  const out = new Map();
  for (const q of list) {
    const key = keyOf(q),
      row = out.get(key) || out.set(key, { key, first: q, n: 0 }).get(key);
    row.n++;
  }
  return [...out.values()];
}
const lengthIn = segs => segs.reduce((n, { a, b }) => n + Math.hypot(...a.map((v, i) => v - b[i])), 0);
// Wayar masuk dan keluar semula di setiap titik, jadi bahagian yang turun ke titik dikira dua kali. Turun ke DB dikira sekali.
function wireRun(p, r, db) {
  if (!r.segs.length) return 0;
  const drops = lengthIn(r.segs.filter(q => q.kind === 'turun' || q.low)),
    toDB = Math.abs(p.height - p.elec.drop - db.h);
  return r.length + Math.max(0, drops - toDB);
}
// Barang yang dikira satu-satu: titik, kemudian kotak.
function pieces(points) {
  const order = Object.keys(KINDS),
    sorted = [...points].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.gang - b.gang),
    walls = points.filter(q => q.wall && !['db', 'lampud'].includes(q.kind)),
    wide = walls.filter(q => plate(q).w > 100).length;
  const boxes = [
    [t('Kotak dinding 1 gang'), walls.length - wide],
    [t('Kotak dinding 2 gang'), wide],
    [t('Kotak lampu dan kipas'), points.filter(q => KINDS[q.kind].lamp).length],
  ];
  return [
    ...tally(sorted, pointName).map(({ key, first, n }) => ({ name: key, code: label(first), n })),
    ...boxes.filter(b => b[1]).map(([name, n]) => ({ name, code: '', n })),
  ];
}
// { items: [{ name, code, n }], circuits: [{ id, name, count, has, rooms, mcb, cable, cores, conduit, wire, cut }], conduit, wire }
//   panjang dalam mm, sudah termasuk elaun; wire = jumlah semua teras; cut = titik yang belum bersambung, jadi belum dikira
export function takeoff(p) {
  const e = p.elec;
  if (!e?.points.length) return { items: [], circuits: [], conduit: 0, wire: 0 };
  const R = new Map(routes(p).map(r => [r.circuit.id, r])),
    db = e.points.find(q => q.kind === 'db');
  const circuits = e.circuits
    .map(c => {
      const own = e.points.filter(q => q.circuit === c.id && q.kind !== 'db'),
        r = R.get(c.id),
        cores = c.cores || CORES;
      return {
        id: c.id,
        name: circuitName(c),
        count: own.length,
        has: tally(own, pointName).map(q => `${q.n} × ${q.key}`),
        rooms: [...new Set(own.map(q => pointRoom(p, q)?.name).filter(Boolean))].map(nameOf),
        mcb: c.mcb || '',
        cable: c.cable || '',
        cores,
        conduit: withSpare(r?.length || 0),
        wire: withSpare(r && db ? wireRun(p, r, db) * cores : 0),
        cut: r?.cut.length || 0,
      };
    })
    .filter(c => c.count);
  const sum = k => circuits.reduce((n, c) => n + c[k], 0);
  return { items: pieces(e.points), circuits, conduit: sum('conduit'), wire: sum('wire') };
}
// Nota tentang apa yang dikira; dipakai pada panel, teks salinan dan lukisan.
export const wireNote = () =>
  t(
    'Anggaran termasuk {0}% sisa. Wayar dikira masuk dan keluar di setiap titik; wayar balik suis belum termasuk. Semak di tapak sebelum beli.',
    ELAUN * 100,
  );
// Teks biasa untuk dihantar kepada kedai. length = fungsi yang menulis panjang.
export function takeoffText(p, length) {
  const T = takeoff(p),
    cut = T.circuits.reduce((n, c) => n + c.cut, 0),
    spec = c => [c.name, c.cable, `${t('{0} teras', c.cores)}: ± ${length(c.wire)}`].filter(Boolean).join(' · ');
  return [
    `${t('Senarai barang wiring')}: ${nameOf(p.name)}`,
    '',
    ...T.items.map(q => `${q.n} × ${q.name}`),
    '',
    `${t('Konduit')}: ± ${length(T.conduit)}`,
    `${t('Wayar (semua teras)')}: ± ${length(T.wire)}`,
    ...T.circuits.map(c => '- ' + spec(c)),
    '',
    ...(cut ? [t('{0} titik belum bersambung, jadi belum dikira.', cut)] : []),
    wireNote(),
  ].join('\n');
}
addEN({
  Konduit: 'Conduit',
  Kabel: 'Cable',
  Teras: 'Cores',
  'Kotak dinding 1 gang': '1-gang wall box',
  'Kotak dinding 2 gang': '2-gang wall box',
  'Kotak lampu dan kipas': 'Light and fan box',
  'Senarai barang wiring': 'Wiring materials list',
  'Wayar (semua teras)': 'Wire (all cores)',
  '{0} teras': 'cores: {0}',
  '{0} titik belum bersambung, jadi belum dikira.': 'Points not connected yet, so not counted: {0}.',
  'Anggaran termasuk {0}% sisa. Wayar dikira masuk dan keluar di setiap titik; wayar balik suis belum termasuk. Semak di tapak sebelum beli.':
    'Estimates include {0}% waste. Wire is counted in and out of every point; switch return wires are not included. Check on site before buying.',
});
