// Helaian jadual DB dan senarai barang wiring. Kiraan datang dari takeoff.js.
import { t as tr, addEN } from './i18n.js';
import { tableSheets } from './draw-kit.js';
import { takeoff, wireNote } from './takeoff.js';

const BLANK = '..............', // ruang untuk ditulis tangan
  metres = mm => `${Math.round(mm / 1000)} m`;

// code = Map id litar → C1, C2, … yang sama dengan pelan
export function takeoffSheets(p, code) {
  const T = takeoff(p);
  if (!T.circuits.length) return [];
  const board = {
    head: tr('Jadual DB'),
    note: tr('MCB dan kabel diisi oleh wireman berdaftar. App ini tidak mengira saiz atau beban.'),
    col: [
      [tr('Kod'), 16],
      [tr('Litar'), 72],
      [tr('Disambung ke'), 122],
      [tr('Bilik'), 76],
      ['MCB', 38],
      [tr('Kabel'), 50],
      [tr('Teras'), 22],
    ],
    data: T.circuits.map(c => [
      code.get(c.id),
      c.name,
      c.has.join(', '),
      c.rooms.join(', ') || '–',
      c.mcb || BLANK,
      c.cable || BLANK,
      c.cores,
    ]),
  };
  const things = {
    head: tr('Barang'),
    col: [
      [tr('Barang'), 120],
      [tr('Kod'), 30],
      [tr('Bilangan'), 246],
    ],
    data: T.items.map(q => [q.name, q.code || '–', q.n]),
  };
  const cut = c => (c.cut ? ` (${tr('{0} titik belum bersambung', c.cut)})` : '');
  const lengths = {
    head: tr('Konduit dan wayar'),
    note: wireNote(),
    col: [
      [tr('Kod'), 16],
      [tr('Litar'), 104],
      [tr('Konduit'), 110],
      [tr('Teras'), 26],
      [tr('Wayar (semua teras)'), 140],
    ],
    data: [
      ...T.circuits.map(c => [code.get(c.id), c.name, metres(c.conduit) + cut(c), c.cores, metres(c.wire)]),
      ['', tr('Jumlah'), metres(T.conduit), '', metres(T.wire)],
    ],
  };
  return [...tableSheets(tr('Jadual DB'), [board]), ...tableSheets(tr('Senarai barang wiring'), [things, lengths])];
}

addEN({
  'Jadual DB': 'DB schedule',
  'Disambung ke': 'Feeds',
  'Konduit dan wayar': 'Conduit and wire',
  'MCB dan kabel diisi oleh wireman berdaftar. App ini tidak mengira saiz atau beban.':
    'MCBs and cables are filled in by the registered wireman. This app does not work out sizes or loads.',
});
addEN({ Bilangan: 'Quantity', Jumlah: 'Total' });
