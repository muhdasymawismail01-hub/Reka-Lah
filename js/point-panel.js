// Asas panel titik, dikongsi oleh wiring dan paip: medan, palet jenis titik, cadangan automatik, semakan dan pengurusan fokus.
//
//   const panel = createPointPanel(spec, el, {
//     getProject, commit, select, getSelection,   // sama seperti createPointLayer
//     getKind, setKind,                           // alat letak semasa: () => kind | null, dan kind => ...
//     getHidden,                                  // () => Set id litar atau sistem yang disembunyikan (panel mengubah Set ini)
//     onHidden,                                   // dipanggil selepas Set itu berubah: lukis semula pelan dan 3D
//   });
//   panel.render()   panggil selepas commit, select, setKind, tukar projek dan tukar bahasa
//
// spec = { key, title, scope, groups, icon, kindName, askText, hint, auto, editor, lists, checks, fields, find, remove, removeGroup, actions }
//   editor(p, q) dan lists(p, hidden) memulangkan HTML · fields[nama](id, nilai) → fungsi yang mengubah projek, atau null
// el patut berada dalam #props supaya gaya medan app terpakai. Panel hanya mengubah projek melalui commit().
import { rooms } from './model.js';
import { freeGaps } from './wall-net.js';
import { t, addEN } from './i18n.js';
import { fieldAttrs, inText, readField, stepField, unitName } from './units.js';

const LEVELS = { ralat: 'Ralat', amaran: 'Amaran', nota: 'Nota' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// Fungsi medan nombor: v = mm daripada readField(); null jika tidak sah.
export const number = (v, f) => (v !== '' && Number.isFinite(v) ? p => f(p, v) : null);

/* ---------- HTML ---------- */
export const tx = (...a) => esc(t(...a));
export const note = text => `<p class="note">${text}</p>`;
export const button = (attrs, body) => `<button ${attrs}>${body}</button>`;
export const doing = (act, text, cls = '') => button(`class="btn ${cls}" data-w-do="${act}"`, tx(text));
const shotsButton = p =>
  `<p>${button('class="btn" data-shots=""', p.shots ? tx('Rekod gambar tapak ({0})', p.shots.length) : tx('Rekod gambar tapak'))}</p>`;
export const list = (cls, rows) => `<ul class="${cls}">${rows.join('')}</ul>`;
export const named = text => `aria-label="${esc(text)}"`;
export const bind = (name, id) => `data-w-field="${name}" data-w-id="${esc(id)}"`;

export const field = (name, id, text, value, extra = '') =>
  `<label>${esc(text)}<input ${bind(name, id)} value="${esc(value)}" ${extra}></label>`;
export const numField = (name, id, text, value) =>
  `<label>${esc(text)}<input ${bind(name, id)} ${fieldAttrs(value)}></label>`;
export function choose(name, id, text, options, value) {
  const option = ([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`;
  return `<label>${esc(text)}<select ${bind(name, id)}>${options.map(option).join('')}</select></label>`;
}

const SHAPES = {
  r: (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`,
  c: (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`,
  l: (a, b, c, d) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`,
};
// Simbol jenis titik sebagai ikon; top = tepi atas kotak pandangan.
export function symbolIcon(symbol, top = -120) {
  const shapes = symbol.map(([k, ...a]) => SHAPES[k](...a));
  return `<svg viewBox="-180 ${top} 360 360" aria-hidden="true">${shapes.join('')}</svg>`;
}
export const lineIcon = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`;
const EYE =
  '<path d="M1.5 10S4.5 4.5 10 4.5 18.5 10 18.5 10 15.5 15.5 10 15.5 1.5 10 1.5 10z"/><circle cx="10" cy="10" r="2.5"/>';
export function eyeButton(id, name, off) {
  const attrs = `data-w-eye="${esc(id)}" aria-pressed="${!off}" title="${tx('Papar atau sembunyi')}" ${named(t('Papar {0}', name))}`;
  return button(attrs, lineIcon(EYE + (off ? '<path d="M3 17L17 3"/>' : '')));
}
function paletteHTML(spec, kind) {
  const one = k =>
    button(`data-w-kind="${k}" aria-pressed="${k === kind}"`, `${spec.icon(k)}<span>${esc(spec.kindName(k))}</span>`);
  const group = ([name, kinds]) => `<h4>${tx(name)}</h4><div class="wr-kinds">${kinds.map(one).join('')}</div>`;
  const hint =
    kind && tx('Klik pada pelan untuk meletak: {0}. Tekan butang yang sama untuk berhenti.', spec.kindName(kind));
  return `<h3>${tx('Letak titik')}</h3>${hint ? note(hint) : ''}${spec.groups.map(group).join('')}`;
}
function autoHTML(spec, p, asking) {
  const n = p[spec.key]?.points.length || 0;
  if (!rooms(p).length) return note(tx('Lukis bilik tertutup dahulu untuk guna cadangan automatik.'));
  if (n && asking) {
    const answers = doing('auto', 'Ya, ganti', 'pri') + doing('no', 'Batal');
    return `<div class="wr-ask" role="alert"><p>${esc(spec.askText(n))}</p><div class="row">${answers}</div></div>`;
  }
  return doing(n ? 'ask' : 'auto', 'Cadangkan automatik', 'pri wr-auto') + (n ? '' : note(esc(spec.hint())));
}
// Medan kedudukan: jarak dari kiri dinding, atau dua jarak ke dinding bagi titik bebas. face = { f, s } atau null.
export function placeFields(p, q, face) {
  if (face) return numField('along', q.id, t('Dinding {0}, dari kiri ({1})', face.f.label, unitName()), face.s);
  return freeGaps(p, q)
    .map((g, i) => numField('gap' + i, q.id, t('Dari dinding {0} ({1})', g.f.label, unitName()), g.gap))
    .join('');
}
export const heightField = q => numField('h', q.id, t('Tinggi dari lantai ({0})', unitName()), q.h);
export function editorBox(title, body) {
  return `<section class="wr-edit">
    <header><b>${esc(title)}</b>${button('data-w-do="close"', tx('Tutup'))}</header>
    ${body}
    ${doing('del', 'Padam titik', 'del')}</section>`;
}

function warningRow(c, sel) {
  const body = `<b>${tx(LEVELS[c.level])}</b> ${esc(inText(c.msg))}`,
    current = c.ids.includes(sel) ? ' aria-current="true"' : '';
  return `<li class="${c.level}">${c.ids.length ? button(`data-w-warn="${esc(c.ids.join())}"${current}`, body) : `<p>${body}</p>`}</li>`;
}
function warningsHTML(found, sel) {
  const order = Object.keys(LEVELS),
    W = found.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
  if (!W.length) return `<h3>${tx('Semakan')}</h3>${note(tx('Tiada amaran.'))}`;
  return `<h3>${tx('Semakan ({0})', W.length)}</h3>${list(
    'wr-warns',
    W.map(c => warningRow(c, sel)),
  )}`;
}

/* ---------- panel ---------- */
export function createPointPanel(
  spec,
  el,
  { getProject, commit, select, getSelection, getKind, setKind, getHidden = () => new Set(), onHidden = () => {}, say = () => {} },
) {
  const pointOf = (p, id) => p[spec.key]?.points.find(q => q.id === id);
  let asking = false,
    shown = null,
    pressing = false,
    waiting = null;
  el.classList.add('wiring');

  function render() {
    const p = getProject(),
      data = p[spec.key],
      sel = pointOf(p, getSelection()),
      focus = focusKey();
    el.innerHTML = [
      `<h2>${tx(spec.title)}</h2>`,
      sel ? spec.editor(p, sel) : '',
      autoHTML(spec, p, asking),
      paletteHTML(spec, getKind()),
      data ? spec.lists(p, getHidden()) : '',
      shotsButton(p),
      data?.points.length ? warningsHTML(spec.checks(p), sel?.id) : '',
      `<p class="wr-foot">${tx(spec.scope)}</p>`,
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
    const change = spec.fields[wField](wId, input.dataset.mm === undefined ? input.value : readField(input));
    if (!change) {
      input.value = first;
      return;
    }
    if (spec.find(getProject(), wField, wId)) commit(change);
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
        p[spec.key] = spec.auto(p);
      });
    },
    close: () => select(null),
    del: () => {
      const id = getSelection();
      select(null);
      commit(p => spec.remove(p, id));
    },
  };
  function clicked(d) {
    if (d.wDo !== 'ask') asking = false;
    if (spec.tools?.[d.wDo]) return spec.tools[d.wDo](getProject(), say); // tidak mengubah projek
    if (d.wDo) return (ACTIONS[d.wDo] || (() => commit(spec.actions[d.wDo])))();
    if (d.wKind) return setKind(getKind() === d.wKind ? null : d.wKind);
    if (d.wEye) {
      const H = getHidden();
      if (!H.delete(d.wEye)) H.add(d.wEye);
      onHidden();
      return render();
    }
    if (d.wCdel) return commit(p => spec.removeGroup(p, d.wCdel));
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
  Ralat: 'Error',
  Amaran: 'Warning',
  'Letak titik': 'Place a point',
  'Klik pada pelan untuk meletak: {0}. Tekan butang yang sama untuk berhenti.':
    'Click the plan to place: {0}. Press the same button to stop.',
  'Cadangkan automatik': 'Suggest automatically',
  'Ya, ganti': 'Yes, replace',
  Batal: 'Cancel',
  'Lukis bilik tertutup dahulu untuk guna cadangan automatik.':
    'Draw an enclosed room first to use automatic suggestions.',
  'Dinding {0}, dari kiri ({1})': 'Wall {0}, from left ({1})',
  'Dari dinding {0} ({1})': 'From wall {0} ({1})',
  'Tinggi dari lantai ({0})': 'Height above floor ({0})',
  'Padam titik': 'Delete point',
  'Papar {0}': 'Show {0}',
  'Papar atau sembunyi': 'Show or hide',
  Semakan: 'Checks',
  'Semakan ({0})': 'Checks ({0})',
  'Tiada amaran.': 'No warnings.',
});
