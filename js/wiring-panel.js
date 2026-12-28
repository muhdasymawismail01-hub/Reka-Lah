// Panel wiring: jenis titik, litar, sunting titik dan amaran. Rangka panel ada dalam point-panel.js.
import {
  KINDS,
  planSymbol,
  kindName,
  pointName,
  circuitName,
  plate,
  autoPoints,
  checks,
  routes,
  pointFace,
  lampsOf,
  elecOnFace,
  defaultElec,
  cleanElec,
} from './wiring.js';
import { moveFree, moveOnFace } from './wall-net.js';
import { addCircuit, removePoint } from './wiring-plan.js';
import {
  bind,
  button,
  choose,
  createPointPanel,
  doing,
  editorBox,
  esc,
  eyeButton,
  field,
  heightField,
  lineIcon,
  list,
  named,
  note,
  number,
  placeFields,
  symbolIcon,
  tx,
} from './point-panel.js';
import { CORES, takeoff, takeoffText, wireNote } from './takeoff.js';
import { clashChecks } from './clash.js';
import { t, addEN } from './i18n.js';
import { run as runLength } from './units.js';

const GROUPS = [
  ['Lampu & suis', ['suis', 'lampu', 'kipas', 'lampud']],
  ['Soket', ['soket', 'soketk']],
  ['Alat', ['aircond', 'pemanas', 'suiswh', 'dapur', 'hood']],
  ['DB & data', ['db', 'tv']],
];
const SCOPE = 'Kedudukan dan laluan sahaja. Saiz kabel, MCB, beban dan pematuhan ditentukan oleh wireman berdaftar.';
const MAX_CIRCUITS = 60; // had yang sama dengan parseElec

/* ---------- ubah data ---------- */
const pointOf = (p, id) => p.elec?.points.find(q => q.id === id),
  circuitOf = (p, id) => p.elec?.circuits.find(c => c.id === id);
export function setKindOf(p, id, kind) {
  const q = pointOf(p, id),
    was = KINDS[q.kind],
    now = KINDS[kind];
  if (was.on !== now.on) return;
  if (q.h === was.h) q.h = now.h; // tinggi yang sudah diubah pengguna dikekalkan
  q.kind = kind;
  q.gang = now.gangs ? Math.min(was.gangs ? q.gang : now.gang || 1, now.gangs) : 1;
  if (kind !== 'suis') delete q.ctl;
  cleanElec(p);
}
export function moveAlong(p, id, s) {
  const q = pointOf(p, id);
  moveOnFace(p, q, pointFace(p, q).f, plate(q).w, s);
  cleanElec(p);
}
export const moveCeiling = (p, id, i, gap) => moveFree(p, pointOf(p, id), i, gap);
function removeCircuit(p, id) {
  p.elec.circuits = p.elec.circuits.filter(c => c.id !== id);
  cleanElec(p);
}

const setText = (id, key, v, max) => p => {
  const c = circuitOf(p, id);
  c[key] = v.trim().slice(0, max);
  if (!c[key]) delete c[key];
};
const CIRCUIT_FIELDS = ['cname', 'ccolor', 'mcb', 'cable', 'cores'];
const FIELDS = {
  kind: (id, v) => p => setKindOf(p, id, v),
  h: (id, v) =>
    number(v, (p, n) => {
      pointOf(p, id).h = n;
      cleanElec(p);
    }),
  along: (id, v) => number(v, (p, n) => moveAlong(p, id, n)),
  gap0: (id, v) => number(v, (p, n) => moveCeiling(p, id, 0, n)),
  gap1: (id, v) => number(v, (p, n) => moveCeiling(p, id, 1, n)),
  gang: (id, v) => p => {
    pointOf(p, id).gang = +v;
    cleanElec(p);
  },
  circuit: (id, v) => p => {
    pointOf(p, id).circuit = v;
  },
  note: (id, v) => p => {
    pointOf(p, id).note = v.trim();
  },
  cname: (id, v) =>
    v.trim()
      ? p => {
          circuitOf(p, id).name = v.trim();
        }
      : null,
  mcb: (id, v) => setText(id, 'mcb', v, 20),
  cable: (id, v) => setText(id, 'cable', v, 30),
  cores: (id, v) =>
    number(+v || '', (p, n) => {
      circuitOf(p, id).cores = Math.min(9, Math.max(1, Math.round(n)));
    }),
  ccolor: (id, v) => p => {
    circuitOf(p, id).color = v;
  },
};

/* ---------- HTML ---------- */
const ICON_TOP = { db: -130, suis: -60, suiswh: -60, lampu: -180, kipas: -180 };
function kindField(q) {
  const same = Object.keys(KINDS).filter(k => k !== 'db' && KINDS[k].on === KINDS[q.kind].on);
  return choose(
    'kind',
    q.id,
    t('Jenis'),
    same.map(k => [k, kindName(k)]),
    q.kind,
  );
}
function gangField(q) {
  const options = Array.from({ length: KINDS[q.kind].gangs || 0 }, (_, i) => [String(i + 1), String(i + 1)]);
  return options.length ? choose('gang', q.id, t('Bilangan gang'), options, String(q.gang)) : '';
}
const circuitField = (p, q) =>
  choose(
    'circuit',
    q.id,
    t('Litar'),
    [['', t('Belum ditetapkan')], ...p.elec.circuits.map(c => [c.id, circuitName(c)])],
    q.circuit,
  );
function editorHTML(p, q) {
  const number = k => p.elec.points.indexOf(k) + 1,
    isDB = q.kind === 'db',
    lamps = q.kind === 'suis' ? lampsOf(p, q).map(number) : [];
  return editorBox(
    `${number(q)}. ${pointName(q)}`,
    `${isDB ? '' : kindField(q)}
    <div class="g2">${placeFields(p, q, pointFace(p, q))}${q.wall ? heightField(q) : ''}${gangField(q)}</div>
    ${isDB ? '' : circuitField(p, q)}
    ${field('note', q.id, t('Nota'), t(q.note), 'maxlength="300"')}
    ${lamps.length ? note(tx('Mengawal lampu no. {0}', lamps.join(', '))) : ''}`,
  );
}
// Apa yang wireman tentukan untuk jadual DB; app tidak mencadangkan nilai.
const boardFields = c => `<div class="wr-db">
  ${field('mcb', c.id, 'MCB', c.mcb || '', 'maxlength="20"')}${field('cable', c.id, t('Kabel'), c.cable || '', 'maxlength="30"')}
  ${field('cores', c.id, t('Teras'), c.cores || CORES, 'inputmode="numeric" maxlength="1"')}</div>`;
function circuitRow(p, c, length, off) {
  const name = circuitName(c),
    count = p.elec.points.filter(q => q.circuit === c.id && q.kind !== 'db').length;
  const run = length ? ' · ' + tx('laluan ± {0}', runLength(length)) : '';
  const del = `data-w-cdel="${esc(c.id)}" title="${tx('Padam litar. Titiknya kekal tanpa litar.')}" ${named(t('Padam {0}', name))}`;
  return `<li${off ? ' class="off"' : ''}>
    <input type="color" ${bind('ccolor', c.id)} value="${esc(c.color)}" ${named(t('Warna {0}', name))}>
    <div><input ${bind('cname', c.id)} value="${esc(name)}" maxlength="60" title="${esc(name)}" ${named(t('Nama litar'))}>
      <small>${tx('{0} titik', count)}${run}</small></div>
    ${eyeButton(c.id, name, off)}${button(`class="del" ${del}`, lineIcon('<path d="M5 5l10 10M15 5L5 15"/>'))}
    ${count ? boardFields(c) : ''}</li>`;
}
function circuitsHTML(p, hidden) {
  const length = new Map(routes(p).map(r => [r.circuit.id, r.length])),
    all = p.elec.circuits;
  const rows = all.map(c => circuitRow(p, c, length.get(c.id), hidden.has(c.id)));
  return (
    `<h3>${tx('Litar ({0})', all.length)}</h3>${list('wr-circuits', rows)}` +
    (all.length < MAX_CIRCUITS ? doing('cadd', '+ Tambah litar') : '')
  );
}

function takeoffHTML(p) {
  const T = takeoff(p),
    row = (name, value) => `<li><span>${esc(name)}</span><b>${esc(value)}</b></li>`;
  if (!T.items.length) return '';
  const rows = [
    ...T.items.map(q => row(q.name, q.n)),
    row(t('Konduit'), '± ' + runLength(T.conduit)),
    row(t('Wayar (semua teras)'), '± ' + runLength(T.wire)),
  ];
  return `<h3>${tx('Senarai barang wiring')}</h3>${list('wr-list', rows)}${note(esc(wireNote()))}${doing('copy', 'Salin senarai')}`;
}
async function copyList(p, say) {
  try {
    await navigator.clipboard.writeText(takeoffText(p, runLength));
    say(t('Senarai disalin. Tampal dalam WhatsApp atau email.'));
  } catch {
    say(t('Browser ini tak benarkan salin. Senarai yang sama ada dalam Lukisan tukang.'));
  }
}

/* ---------- panel ---------- */
function freeName(p) {
  let n = p.elec.circuits.length + 1;
  while (p.elec.circuits.some(c => c.name === 'Litar ' + n)) n++;
  return 'Litar ' + n;
}
const WIRING = {
  key: 'elec',
  title: 'Wiring',
  scope: SCOPE,
  groups: GROUPS,
  icon: k => symbolIcon(planSymbol({ kind: k, gang: 1 }, 200), ICON_TOP[k]),
  kindName,
  askText: n => t('Ganti semua titik dan litar sekarang ({0} titik)? Boleh diundur.', n),
  hint: () => t('Letak titik permulaan mengikut pintu dan perabot, kemudian ubah sendiri.'),
  auto: autoPoints,
  editor: editorHTML,
  lists: (p, hidden) => circuitsHTML(p, hidden) + takeoffHTML(p),
  checks: p => [...checks(p), ...clashChecks(p, elecOnFace)],
  tools: { copy: copyList },
  fields: FIELDS,
  find: (p, name, id) => (CIRCUIT_FIELDS.includes(name) ? circuitOf : pointOf)(p, id),
  remove: removePoint,
  removeGroup: removeCircuit,
  actions: {
    cadd(p) {
      p.elec ||= defaultElec();
      addCircuit(p, freeName(p));
    },
  },
};
export const createWiringPanel = (el, host) => createPointPanel(WIRING, el, host);

addEN({
  'Lampu & suis': 'Lights & switches',
  Alat: 'Appliances',
  'DB & data': 'DB & data',
  'Ganti semua titik dan litar sekarang ({0} titik)? Boleh diundur.':
    'Replace all current points and circuits (points: {0})? You can undo this.',
  'Letak titik permulaan mengikut pintu dan perabot, kemudian ubah sendiri.':
    'Places starting points based on doors and furniture. Adjust them afterwards.',
  'Salin senarai': 'Copy list',
  'Senarai disalin. Tampal dalam WhatsApp atau email.': 'List copied. Paste it into WhatsApp or email.',
  'Browser ini tak benarkan salin. Senarai yang sama ada dalam Lukisan tukang.':
    'This browser does not allow copying. The same list is in the contractor drawings.',
  Jenis: 'Type',
  'Bilangan gang': 'Gangs',
  'Mengawal lampu no. {0}': 'Controls light no. {0}',
  'Warna {0}': 'Colour of {0}',
  'Nama litar': 'Circuit name',
  '{0} titik': 'Points: {0}',
  'laluan ± {0}': 'run ± {0}',
  'Padam {0}': 'Delete {0}',
  'Padam litar. Titiknya kekal tanpa litar.': 'Delete circuit. Its points stay without a circuit.',
  'Litar ({0})': 'Circuits ({0})',
  '+ Tambah litar': '+ Add circuit',
  [SCOPE]: 'Positions and routes only. Cable size, MCBs, load and compliance are decided by a registered wireman.',
});
