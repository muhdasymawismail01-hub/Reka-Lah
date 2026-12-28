// Panel paip & aircond: jenis titik, sistem, sunting titik dan amaran. Rangka panel ada dalam point-panel.js.
import { PIPES, SYSTEMS, cleanPipe, pipeChecks, pipeFace, pipeName, pipeOnFace, pipeRoutes, planPipe, size, sysName, systemsOf } from './pipe.js';
import { clashChecks } from './clash.js';
import { autoPipe } from './pipe-auto.js';
import { removePipe } from './pipe-plan.js';
import { moveFree, moveOnFace } from './wall-net.js';
import {
  bind,
  choose,
  createPointPanel,
  editorBox,
  eyeButton,
  field,
  heightField,
  list,
  note,
  number,
  numField,
  placeFields,
  symbolIcon,
  tx,
} from './point-panel.js';
import { t, addEN } from './i18n.js';
import { lenUnit, run as runLength, unitName } from './units.js';

const GROUPS = [
  ['Bekalan air', ['meter', 'tangki', 'injap', 'pemanas']],
  ['Titik air', ['ksinki', 'kbasin', 'kshower', 'kwc', 'kmesin']],
  ['Buangan', ['bsinki', 'bbasin', 'bmesin', 'bshower', 'bwc', 'perangkap', 'tegak']],
  ['Aircond', ['dalam', 'luar', 'hujung']],
];
const SCOPE =
  'Kedudukan dan laluan sahaja. Saiz paip, tekanan, kelulusan, kapasiti aircond (HP) dan pematuhan ditentukan oleh tukang paip dan kontraktor aircond berlesen.';

/* ---------- ubah data ---------- */
const pointOf = (p, id) => p.pipe?.points.find(q => q.id === id);
// Ubah satu titik, kemudian kemaskan kedudukannya.
const edit = (id, change) => p => {
  change(pointOf(p, id), p);
  cleanPipe(p);
};
const measure = (id, v, change) => number(v, (p, n) => edit(id, q => change(q, n, p))(p));
const setting = key => (id, v) => {
  const n = typeof v === 'string' && v.trim() ? +v : v; // nisbah jatuh ialah nombor biasa, aras ialah ukuran
  return number(n, (p, k) => {
    p.pipe[key] = Math.round(k);
    cleanPipe(p);
  });
};
const FIELDS = {
  kind: (id, v) =>
    edit(id, q => {
      if (q.h === PIPES[q.kind].h) q.h = PIPES[v].h; // tinggi yang sudah diubah pengguna dikekalkan
      q.kind = v;
      if (!PIPES[v].canHot) delete q.hot;
    }),
  h: (id, v) => measure(id, v, (q, n) => (q.h = n)),
  along: (id, v) => measure(id, v, (q, n, p) => moveOnFace(p, q, pipeFace(p, q).f, size(q).w, n)),
  gap0: (id, v) => measure(id, v, (q, n, p) => moveFree(p, q, 0, n)),
  gap1: (id, v) => measure(id, v, (q, n, p) => moveFree(p, q, 1, n)),
  hot: (id, v) =>
    edit(id, q => {
      if (v) q.hot = true;
      else delete q.hot;
    }),
  out: (id, v) => edit(id, q => (q.out = v)),
  note: (id, v) => edit(id, q => (q.note = v.trim())),
  drop: setting('drop'),
  fall: setting('fall'),
  acfall: setting('acfall'),
};
const SETTINGS = ['drop', 'fall', 'acfall'];

/* ---------- HTML ---------- */
const ICON_TOP = { bshower: -180, bwc: -180, perangkap: -180, tangki: -180 };
function kindField(q) {
  const { on, sys, tap } = PIPES[q.kind],
    alike = k => PIPES[k].on === on && PIPES[k].sys === sys && PIPES[k].tap === tap;
  if (!tap && sys !== 'buang') return '';
  const kinds = Object.keys(PIPES).filter(alike);
  return choose(
    'kind',
    q.id,
    t('Jenis'),
    kinds.map(k => [k, pipeName(k)]),
    q.kind,
  );
}
const hotField = q =>
  PIPES[q.kind].canHot
    ? choose(
        'hot',
        q.id,
        t('Air panas'),
        [
          ['', t('Tidak')],
          ['1', t('Ya')],
        ],
        q.hot ? '1' : '',
      )
    : '';
function outdoorField(p, q) {
  if (q.kind !== 'dalam') return '';
  const units = p.pipe.points.map((u, i) => [u.id, t('{0} (no. {1})', pipeName(u.kind), i + 1), u.kind]).filter(u => u[2] === 'luar');
  return choose('out', q.id, t('Unit luar'), [['', t('Yang terdekat')], ...units], q.out);
}
// Panjang laluan dan jatuh bagi titik saliran yang dipilih.
function fallNote(p, q) {
  const all = pipeRoutes(p).flatMap(r => r.falls.map(f => ({ ...f, system: r.system }))),
    f = all.find(f => f.id === q.id);
  if (!f) return '';
  const slope = f.system === 'buang' ? p.pipe.fall : p.pipe.acfall;
  return note(tx('Saliran ± {0}, jatuh ± {1} pada 1:{2} (nilai biasa).', runLength(f.run), lenUnit(f.drop), slope));
}
function editorHTML(p, q) {
  const no = p.pipe.points.indexOf(q) + 1;
  return editorBox(
    `${no}. ${pipeName(q.kind)}`,
    `${kindField(q)}
    <div class="g2">${placeFields(p, q, pipeFace(p, q))}${q.wall ? heightField(q) : ''}${hotField(q)}</div>
    ${outdoorField(p, q)}
    ${field('note', q.id, t('Nota'), t(q.note), 'maxlength="300"')}
    ${fallNote(p, q)}`,
  );
}
function systemRow(p, id, length, off) {
  const count = p.pipe.points.filter(q => systemsOf(q).includes(id)).length,
    run = length ? ' · ' + tx('laluan ± {0}', runLength(length)) : '';
  return `<li${off ? ' class="off"' : ''}><i class="wr-dot" style="--c:${SYSTEMS[id].color}"></i>
    <div>${tx(SYSTEMS[id].name)}<small>${tx('{0} titik', count)}${run}</small></div>${eyeButton(id, sysName(id), off)}</li>`;
}
const slopeField = (name, text, value) =>
  `<label>${tx(text)}<input ${bind(name, name)} type="number" inputmode="numeric" min="10" max="200" step="5" value="${value}"></label>`;
function listsHTML(p, hidden) {
  const R = pipeRoutes(p),
    length = id => R.filter(r => r.system === id).reduce((n, r) => n + r.length, 0),
    rows = Object.keys(SYSTEMS).map(id => systemRow(p, id, length(id), hidden.has(id))),
    { drop, fall, acfall } = p.pipe;
  return `<h3>${tx('Sistem')}</h3>${list('wr-circuits', rows)}
    <h3>${tx('Aras dan jatuh')}</h3>
    ${numField('drop', 'drop', t('Paip atas: jarak di bawah siling ({0})', unitName()), drop)}
    <div class="g2">${slopeField('fall', 'Jatuh buangan, 1 :', fall)}${slopeField('acfall', 'Jatuh air aircond, 1 :', acfall)}</div>
    ${note(tx('Nilai biasa sebagai permulaan. Tukang paip dan kontraktor aircond tentukan jatuh sebenar.'))}`;
}

const PIPE = {
  key: 'pipe',
  title: 'Paip & aircond',
  scope: SCOPE,
  groups: GROUPS,
  icon: k => symbolIcon(planPipe({ kind: k }, k === 'dalam' ? 170 : 200), ICON_TOP[k]),
  kindName: pipeName,
  askText: n => t('Ganti semua titik paip dan aircond sekarang ({0} titik)? Boleh diundur.', n),
  hint: () => t('Letak titik permulaan daripada sinki, tandas, shower dan bilik yang ada, kemudian ubah sendiri.'),
  auto: autoPipe,
  editor: editorHTML,
  lists: listsHTML,
  checks: p => [...pipeChecks(p), ...clashChecks(p, pipeOnFace)],
  fields: FIELDS,
  find: (p, name, id) => (SETTINGS.includes(name) ? p.pipe : pointOf(p, id)),
  remove: removePipe,
  actions: {},
};
export const createPipePanel = (el, host) => createPointPanel(PIPE, el, host);

addEN({
  'Bekalan air': 'Water supply',
  'Titik air': 'Water points',
  Buangan: 'Waste',
  'Unit luar': 'Outdoor unit',
  'Yang terdekat': 'The nearest one',
  Sistem: 'Systems',
  'Aras dan jatuh': 'Level and fall',
  'Paip atas: jarak di bawah siling ({0})': 'High-level pipes: distance below ceiling ({0})',
  'Jatuh buangan, 1 :': 'Waste fall, 1 :',
  'Jatuh air aircond, 1 :': 'Air-cond drain fall, 1 :',
  'Nilai biasa sebagai permulaan. Tukang paip dan kontraktor aircond tentukan jatuh sebenar.':
    'Typical values to start with. The plumber and air-cond contractor decide the actual fall.',
  'Saliran ± {0}, jatuh ± {1} pada 1:{2} (nilai biasa).': 'Drain run ± {0}, fall ± {1} at 1:{2} (typical value).',
  'Ganti semua titik paip dan aircond sekarang ({0} titik)? Boleh diundur.':
    'Replace all current pipe and air-cond points (points: {0})? You can undo this.',
  'Letak titik permulaan daripada sinki, tandas, shower dan bilik yang ada, kemudian ubah sendiri.':
    'Places starting points from your sinks, toilets, showers and rooms. Adjust them afterwards.',
  [SCOPE]:
    'Positions and routes only. Pipe sizes, pressure, approvals, air-cond capacity (HP) and compliance are decided by a licensed plumber and air-cond contractor.',
});
