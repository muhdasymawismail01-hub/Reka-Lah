// Panel wiring: pilih jenis titik, cadangan automatik, litar, sunting titik dan amaran.
//
//   const panel = createWiringPanel(el, {
//     getProject, commit, select, getSelection,   // sama seperti createWiringLayer
//     getKind, setKind,                           // alat letak semasa: () => kind | null, dan kind => ...
//     getHidden,                                  // () => Set id litar yang disembunyikan (panel mengubah Set ini)
//     onHidden,                                   // dipanggil selepas Set itu berubah: lukis semula pelan dan 3D
//   });
//   panel.render()   panggil selepas commit, select, setKind, tukar projek dan tukar bahasa
//
// el patut berada dalam #props supaya gaya medan app terpakai. Panel hanya mengubah projek melalui commit().
import { rooms, wallDir, wallLen } from './model.js';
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
  defaultElec,
  cleanElec,
} from './wiring.js';
import { addCircuit, removePoint, ceilingGaps } from './wiring-plan.js';
import { t, addEN } from './i18n.js';
import { fieldAttrs, inText, readField, run as runLength, stepField, unitName } from './units.js';

const GROUPS = [
  ['Lampu & suis', ['suis', 'lampu', 'kipas', 'lampud']],
  ['Soket', ['soket', 'soketk']],
  ['Alat', ['aircond', 'pemanas', 'suiswh', 'dapur', 'hood']],
  ['DB & data', ['db', 'tv']],
];
const LEVELS = { ralat: 'Ralat', amaran: 'Amaran', nota: 'Nota' };
const SCOPE = 'Kedudukan dan laluan sahaja. Saiz kabel, MCB, beban dan pematuhan ditentukan oleh wireman berdaftar.';
const MAX_CIRCUITS = 60; // had yang sama dengan parseElec
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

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
// Alih titik dinding ke s mm dari kiri muka dinding; muka boleh terdiri daripada beberapa dinding segaris.
export function moveAlong(p, id, s) {
  const q = pointOf(p, id),
    { f } = pointFace(p, q),
    half = plate(q).w / 2,
    u = Math.max(half, Math.min(f.len - half, s)),
    x = f.p[0] + f.d[0] * u,
    y = f.p[1] + f.d[1] * u;
  for (const w of p.walls.filter(k => f.walls.includes(k.id))) {
    const d = wallDir(w),
      pos = (x - w.a[0]) * d[0] + (y - w.a[1]) * d[1];
    if (pos < -0.5 || pos > wallLen(w) + 0.5) continue;
    Object.assign(q, { wall: w.id, side: -d[1] * f.n[0] + d[0] * f.n[1] > 0 ? 1 : -1, pos: Math.round(pos) });
    break;
  }
  cleanElec(p);
}
export function moveCeiling(p, id, i, gap) {
  const q = pointOf(p, id),
    g = ceilingGaps(p, q)[i];
  if (!g) return;
  q.x = Math.round(q.x + g.f.n[0] * (gap - g.gap));
  q.y = Math.round(q.y + g.f.n[1] * (gap - g.gap));
}
function removeCircuit(p, id) {
  p.elec.circuits = p.elec.circuits.filter(c => c.id !== id);
  cleanElec(p);
}

// Setiap medan: nilai baru dalam teks => fungsi yang mengubah projek, atau null jika nilai tidak sah.
const number = (v, f) => (v !== '' && Number.isFinite(v) ? p => f(p, v) : null); // v = mm daripada readField()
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
  ccolor: (id, v) => p => {
    circuitOf(p, id).color = v;
  },
};

/* ---------- HTML ---------- */
const tx = (...a) => esc(t(...a));
const note = text => `<p class="note">${text}</p>`;
const button = (attrs, body) => `<button ${attrs}>${body}</button>`;
const doing = (act, text, cls = '') => button(`class="btn ${cls}" data-w-do="${act}"`, tx(text));
const list = (cls, rows) => `<ul class="${cls}">${rows.join('')}</ul>`;
const named = text => `aria-label="${esc(text)}"`;
const bind = (name, id) => `data-w-field="${name}" data-w-id="${esc(id)}"`;

const field = (name, id, text, value, extra = '') =>
  `<label>${esc(text)}<input ${bind(name, id)} value="${esc(value)}" ${extra}></label>`;
const numField = (name, id, text, value) =>
  `<label>${esc(text)}<input ${bind(name, id)} ${fieldAttrs(value)}></label>`;
function choose(name, id, text, options, value) {
  const option = ([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`;
  return `<label>${esc(text)}<select ${bind(name, id)}>${options.map(option).join('')}</select></label>`;
}

const SHAPES = {
  r: (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`,
  c: (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`,
  l: (a, b, c, d) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`,
};
const ICON_TOP = { db: -130, suis: -60, suiswh: -60, lampu: -180, kipas: -180 };
function kindIcon(kind) {
  const shapes = planSymbol({ kind, gang: 1 }, 200).map(([k, ...a]) => SHAPES[k](...a));
  return `<svg viewBox="-180 ${ICON_TOP[kind] ?? -120} 360 360" aria-hidden="true">${shapes.join('')}</svg>`;
}
function paletteHTML(kind) {
  const one = k =>
    button(`data-w-kind="${k}" aria-pressed="${k === kind}"`, `${kindIcon(k)}<span>${esc(kindName(k))}</span>`);
  const group = ([name, kinds]) => `<h4>${tx(name)}</h4><div class="wr-kinds">${kinds.map(one).join('')}</div>`;
  const hint = kind && tx('Klik pada pelan untuk meletak: {0}. Tekan butang yang sama untuk berhenti.', kindName(kind));
  return `<h3>${tx('Letak titik')}</h3>${hint ? note(hint) : ''}${GROUPS.map(group).join('')}`;
}

function autoHTML(p, asking) {
  const n = p.elec?.points.length || 0;
  if (!rooms(p).length) return note(tx('Lukis bilik tertutup dahulu untuk guna cadangan automatik.'));
  if (n && asking) {
    const question = `<p>${tx('Ganti semua titik dan litar sekarang ({0} titik)? Boleh diundur.', n)}</p>`;
    const answers = doing('auto', 'Ya, ganti', 'pri') + doing('no', 'Batal');
    return `<div class="wr-ask" role="alert">${question}<div class="row">${answers}</div></div>`;
  }
  const hint = tx('Letak titik permulaan mengikut pintu dan perabot, kemudian ubah sendiri.');
  return doing(n ? 'ask' : 'auto', 'Cadangkan automatik', 'pri wr-auto') + (n ? '' : note(hint));
}

function placeFields(p, q) {
  const a = pointFace(p, q);
  if (a) return numField('along', q.id, t('Dinding {0}, dari kiri ({1})', a.f.label, unitName()), a.s);
  return ceilingGaps(p, q)
    .map((g, i) => numField('gap' + i, q.id, t('Dari dinding {0} ({1})', g.f.label, unitName()), g.gap))
    .join('');
}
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
    isDB = q.kind === 'db';
  const lamps = q.kind === 'suis' ? lampsOf(p, q).map(number) : [];
  const height = KINDS[q.kind].on === 'siling' ? '' : numField('h', q.id, t('Tinggi dari lantai ({0})', unitName()), q.h);
  return `<section class="wr-edit">
    <header><b>${number(q)}. ${esc(pointName(q))}</b>${button('data-w-do="close"', tx('Tutup'))}</header>
    ${isDB ? '' : kindField(q)}
    <div class="g2">${placeFields(p, q)}${height}${gangField(q)}</div>
    ${isDB ? '' : circuitField(p, q)}
    ${field('note', q.id, t('Nota'), t(q.note), 'maxlength="300"')}
    ${lamps.length ? note(tx('Mengawal lampu no. {0}', lamps.join(', '))) : ''}
    ${doing('del', 'Padam titik', 'del')}</section>`;
}

const icon = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const EYE =
  '<path d="M1.5 10S4.5 4.5 10 4.5 18.5 10 18.5 10 15.5 15.5 10 15.5 1.5 10 1.5 10z"/><circle cx="10" cy="10" r="2.5"/>';
const EYE_OFF = EYE + '<path d="M3 17L17 3"/>',
  CROSS = '<path d="M5 5l10 10M15 5L5 15"/>';
function circuitRow(p, c, length, off) {
  const name = circuitName(c),
    count = p.elec.points.filter(q => q.circuit === c.id && q.kind !== 'db').length;
  const run = length ? ' · ' + tx('laluan ± {0}', runLength(length)) : '';
  const eye = `data-w-eye="${esc(c.id)}" aria-pressed="${!off}" title="${tx('Papar atau sembunyi')}" ${named(t('Papar {0}', name))}`;
  const del = `data-w-cdel="${esc(c.id)}" title="${tx('Padam litar. Titiknya kekal tanpa litar.')}" ${named(t('Padam {0}', name))}`;
  return `<li${off ? ' class="off"' : ''}>
    <input type="color" ${bind('ccolor', c.id)} value="${esc(c.color)}" ${named(t('Warna {0}', name))}>
    <div><input ${bind('cname', c.id)} value="${esc(name)}" maxlength="60" title="${esc(name)}" ${named(t('Nama litar'))}>
      <small>${tx('{0} titik', count)}${run}</small></div>
    ${button(eye, icon(off ? EYE_OFF : EYE))}${button(`class="del" ${del}`, icon(CROSS))}</li>`;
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

function warningRow(c, sel) {
  const body = `<b>${tx(LEVELS[c.level])}</b> ${esc(inText(c.msg))}`,
    current = c.ids.includes(sel) ? ' aria-current="true"' : '';
  return `<li class="${c.level}">${c.ids.length ? button(`data-w-warn="${esc(c.ids.join())}"${current}`, body) : `<p>${body}</p>`}</li>`;
}
function warningsHTML(p, sel) {
  const order = Object.keys(LEVELS),
    W = checks(p).sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
  if (!W.length) return `<h3>${tx('Semakan')}</h3>${note(tx('Tiada amaran.'))}`;
  return `<h3>${tx('Semakan ({0})', W.length)}</h3>${list(
    'wr-warns',
    W.map(c => warningRow(c, sel)),
  )}`;
}

/* ---------- panel ---------- */
export function createWiringPanel(
  el,
  { getProject, commit, select, getSelection, getKind, setKind, getHidden = () => new Set(), onHidden = () => {} },
) {
  let asking = false,
    shown = null,
    pressing = false,
    waiting = null;
  el.classList.add('wiring');

  function render() {
    const p = getProject(),
      sel = pointOf(p, getSelection()),
      focus = focusKey();
    el.innerHTML = [
      '<h2>Wiring</h2>',
      sel ? editorHTML(p, sel) : '',
      autoHTML(p, asking),
      paletteHTML(getKind()),
      p.elec ? circuitsHTML(p, getHidden()) : '',
      p.elec?.points.length ? warningsHTML(p, sel?.id) : '',
      `<p class="wr-foot">${tx(SCOPE)}</p>`,
    ].join('');
    if (focus) el.querySelector(focus)?.focus({ preventScroll: true });
    if (sel && sel.id !== shown) el.querySelector('.wr-edit').scrollIntoView({ block: 'nearest' });
    shown = sel?.id || null;
  }
  // Panel dilukis semula selepas setiap perubahan; kembalikan fokus ke kawalan yang sama
  function focusKey() {
    const d = el.contains(document.activeElement) && document.activeElement.dataset,
      k = d && Object.keys(d).find(x => /^w[A-Z]/.test(x));
    if (!k) return '';
    const sel = (key, v) => `[data-w-${key.slice(1).toLowerCase()}="${CSS.escape(v)}"]`;
    return sel(k, d[k]) + (d.wId ? sel('wId', d.wId) : '');
  }
  const flush = () => {
    const f = waiting;
    waiting = null;
    f?.();
  };
  function edited(input) {
    const { wField, wId } = input.dataset,
      first = input.tagName === 'SELECT' ? [...input.options].find(o => o.defaultSelected)?.value : input.defaultValue;
    if (input.value === first) return; // nilai paparan tidak berubah: jangan sentuh data
    const change = FIELDS[wField](wId, input.dataset.mm === undefined ? input.value : readField(input));
    if (!change) {
      input.value = first;
      return;
    }
    const find = wField === 'cname' || wField === 'ccolor' ? circuitOf : pointOf;
    if (find(getProject(), wId)) commit(change);
  }
  const ACTIONS = {
    ask: () => {
      asking = true;
      render();
      el.querySelector('[data-w-do=no]').focus();
    },
    no: () => {
      asking = false;
      render();
    },
    auto: () => {
      asking = false;
      setKind(null);
      select(null);
      getHidden().clear();
      commit(p => {
        p.elec = autoPoints(p);
      });
    },
    close: () => select(null),
    del: () => {
      const id = getSelection();
      select(null);
      commit(p => removePoint(p, id));
    },
    cadd: () =>
      commit(p => {
        p.elec ||= defaultElec();
        addCircuit(p, freeName(p));
      }),
  };
  function freeName(p) {
    let n = p.elec.circuits.length + 1;
    while (p.elec.circuits.some(c => c.name === 'Litar ' + n)) n++;
    return 'Litar ' + n;
  }
  function clicked(d) {
    if (d.wDo !== 'ask') asking = false;
    if (d.wDo) return ACTIONS[d.wDo]();
    if (d.wKind) return setKind(getKind() === d.wKind ? null : d.wKind);
    if (d.wEye) {
      const H = getHidden();
      if (!H.delete(d.wEye)) H.add(d.wEye);
      onHidden();
      return render();
    }
    if (d.wCdel) return commit(p => removeCircuit(p, d.wCdel));
    if (d.wWarn) {
      const ids = d.wWarn.split(','),
        i = ids.indexOf(getSelection());
      setKind(null);
      select(ids[(i + 1) % ids.length]); // klik lagi untuk titik seterusnya
    }
  }

  el.addEventListener('click', e => {
    const button = e.target.closest('button');
    pressing = false;
    flush();
    if (button) clicked(button.dataset);
  });
  // Tekan butang semasa medan masih disunting: perubahan ditangguh sehingga klik selesai, supaya butang tidak hilang di bawah jari
  el.addEventListener('pointerdown', () => {
    pressing = true;
  });
  for (const k of ['pointerup', 'pointercancel'])
    addEventListener(k, () => {
      if (pressing)
        setTimeout(() => {
          pressing = false;
          flush();
        });
    });
  el.addEventListener('change', e => {
    e.stopPropagation();
    if (pressing) waiting = () => edited(e.target);
    else edited(e.target);
  });
  el.addEventListener('keydown', stepField);
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur();
  });
  return { render };
}

addEN({
  'Lampu & suis': 'Lights & switches',
  Alat: 'Appliances',
  'DB & data': 'DB & data',
  Ralat: 'Error',
  Amaran: 'Warning',
  'Letak titik': 'Place a point',
  'Klik pada pelan untuk meletak: {0}. Tekan butang yang sama untuk berhenti.':
    'Click the plan to place: {0}. Press the same button to stop.',
  'Cadangkan automatik': 'Suggest automatically',
  'Ganti semua titik dan litar sekarang ({0} titik)? Boleh diundur.':
    'Replace all current points and circuits (points: {0})? You can undo this.',
  'Ya, ganti': 'Yes, replace',
  Batal: 'Cancel',
  'Letak titik permulaan mengikut pintu dan perabot, kemudian ubah sendiri.':
    'Places starting points based on doors and furniture. Adjust them afterwards.',
  'Lukis bilik tertutup dahulu untuk guna cadangan automatik.': 'Draw an enclosed room first to use automatic suggestions.',
  'Dinding {0}, dari kiri ({1})': 'Wall {0}, from left ({1})',
  'Dari dinding {0} ({1})': 'From wall {0} ({1})',
  Jenis: 'Type',
  'Tinggi dari lantai ({0})': 'Height above floor ({0})',
  'Bilangan gang': 'Gangs',
  'Mengawal lampu no. {0}': 'Controls light no. {0}',
  'Padam titik': 'Delete point',
  'Warna {0}': 'Colour of {0}',
  'Nama litar': 'Circuit name',
  '{0} titik': 'Points: {0}',
  'laluan ± {0}': 'run ± {0}',
  'Papar {0}': 'Show {0}',
  'Papar atau sembunyi': 'Show or hide',
  'Padam {0}': 'Delete {0}',
  'Padam litar. Titiknya kekal tanpa litar.': 'Delete circuit. Its points stay without a circuit.',
  'Litar ({0})': 'Circuits ({0})',
  '+ Tambah litar': '+ Add circuit',
  Semakan: 'Checks',
  'Semakan ({0})': 'Checks ({0})',
  'Tiada amaran.': 'No warnings.',
  [SCOPE]: 'Positions and routes only. Cable size, MCBs, load and compliance are decided by a registered wireman.',
});
