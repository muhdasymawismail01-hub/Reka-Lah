// Lapisan wiring atas pelan SVG: konduit, simbol, tag, dan alat letak / seret titik dengan tetikus atau jari.
//
//   const layer = createWiringLayer({
//     svgGroup,         // <g> kosong; semua kandungannya milik lapisan ini
//     getProject,       // () => projek
//     toModel,          // peristiwa penuding => [x, y] dalam mm
//     scale,            // () => piksel bagi setiap mm
//     commit,           // fn => jalankan fn(projek), rekod undo, kemudian panggil render() lapisan dan panel
//     select,           // id atau null => simpan pilihan, kemudian render()
//     getSelection,     // () => id titik atau null
//     getHidden,        // pilihan: () => Set id litar yang disembunyikan
//     onKind,           // pilihan: kind => alat letak bertukar atau tamat (null)
//     say,              // pilihan: mesej pendek
//   });
//   render()  setKind(kind|null)  kind  remove()  cancel()  leave()  key(evt)
//   down(evt)  move(evt)  up(evt)   pulangkan true jika peristiwa sudah diurus; jika false, pelan boleh geser seperti biasa.
//
// Projek hanya diubah melalui commit(). Semasa menyeret, lapisan melukis salinan, jadi batal tidak meninggalkan kesan.
import { clone, wallGaps } from './model.js';
import {
  KINDS,
  COLORS,
  routes,
  planSymbol,
  pointPos,
  pointRoom,
  pointFace,
  snapPoint,
  newPoint,
  defaultElec,
  cleanElec,
  label,
} from './wiring.js';
import { t, addEN } from './i18n.js';

/* ---------- ubah data ---------- */
const COMMON = {
  // litar yang dikongsi banyak titik
  lampu: 'Lampu & kipas',
  kipas: 'Lampu & kipas',
  lampud: 'Lampu & kipas',
  suis: 'Lampu & kipas',
  soket: 'Soket',
  soketk: 'Soket dapur',
  hood: 'Soket dapur',
  tv: 'TV / data',
};
const OWN = { aircond: 'Aircond', pemanas: 'Pemanas air', suiswh: 'Pemanas air', dapur: 'Dapur elektrik' }; // satu litar satu alat
const PARTNER = { pemanas: 'suiswh', suiswh: 'pemanas' };
const isCeiling = kind => KINDS[kind].on === 'siling';

export function addCircuit(p, name) {
  const all = p.elec.circuits,
    taken = s => all.some(c => c.name === s),
    base = name.slice(0, 54);
  let free = base;
  for (let i = 2; taken(free); i++) free = `${base} – ${i}`;
  const color = COLORS.find(c => !all.some(k => k.color === c)) || COLORS[all.length % COLORS.length];
  const c = { id: newPoint('db').id, name: free, color };
  all.push(c);
  return c.id;
}
// Litar yang munasabah untuk titik baru; dicipta jika belum ada.
export function circuitFor(p, kind, room = null) {
  const { circuits, points } = p.elec,
    uses = (c, k) => points.some(q => q.circuit === c.id && (!k || q.kind === k));
  if (kind === 'db') return '';
  if (COMMON[kind]) {
    const last = points.findLast(q => q.kind === kind && q.circuit),
      named = circuits.find(c => c.name === COMMON[kind]);
    return last?.circuit || named?.id || addCircuit(p, COMMON[kind]);
  }
  const pair = PARTNER[kind] && circuits.find(c => uses(c, PARTNER[kind]) && !uses(c, kind));
  if (pair) return pair.id;
  const name = room?.name ? `${OWN[kind]} – ${room.name}` : OWN[kind];
  return circuits.find(c => c.name === name.slice(0, 54) && !uses(c))?.id || addCircuit(p, name);
}
export function addPoint(p, kind, at) {
  p.elec ||= defaultElec();
  const q = newPoint(kind, at);
  q.circuit = circuitFor(p, kind, pointRoom(p, q));
  p.elec.points.push(q);
  cleanElec(p);
  return q.id;
}
export function movePoint(p, id, at) {
  const q = p.elec?.points.find(k => k.id === id);
  if (!q) return;
  Object.assign(q, isCeiling(q.kind) ? at : { ...at, h: q.h });
  cleanElec(p);
}
export function removePoint(p, id) {
  if (p.elec) {
    p.elec.points = p.elec.points.filter(q => q.id !== id);
    cleanElec(p);
  }
}

// Jarak titik siling ke dinding terdekat dan ke dinding terdekat yang serenjang dengannya: [{ f, gap }]
export function ceilingGaps(p, q) {
  const G = q.wall ? [] : wallGaps(p, { x: q.x, y: q.y, rot: 0, w: 0, d: 0 }).sort((a, b) => a.gap - b.gap);
  const other = G.find(z => Math.abs(z.f.d[0] * G[0].f.d[0] + z.f.d[1] * G[0].f.d[1]) < 0.7);
  return [G[0], other].filter(Boolean);
}

/* ---------- lukisan ---------- */
const TOUCH_R = 24,
  MOUSE_R = 13,
  MOVE_PX = 5; // jejari sasaran dan jarak sebelum dikira seretan, dalam piksel
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n1 = v => +v.toFixed(1),
  clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const SHAPES = {
  r: (x, y, w, h) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}"/>`,
  c: (x, y, r) => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}"/>`,
  l: (a, b, c, d) => `<line x1="${n1(a)}" y1="${n1(b)}" x2="${n1(c)}" y2="${n1(d)}"/>`,
};
const symbolSize = px => clamp(18 / px, 120, 450); // mm

// Titik yang boleh dilihat, dengan tempat simbolnya. Simbol berhimpit pada satu dinding disusun masuk ke bilik.
function placeSymbols(p, u, px, hidden, keep) {
  const out = [];
  p.elec.points.forEach((q, i) => {
    const at = pointPos(p, q);
    if (!at || (hidden.has(q.circuit) && q.id !== keep)) return;
    const [nx, ny] = at.n,
      step = u * 1.35,
      half = isCeiling(q.kind) ? 0 : u * 0.55,
      where = k => [at.x + nx * (k * step + half), at.y + ny * (k * step + half)];
    let k = 0;
    while (at.wall && k < 6 && out.some(o => o.at.wall && Math.hypot(o.c[0] - where(k)[0], o.c[1] - where(k)[1]) < u)) k++;
    out.push({
      q,
      at,
      no: i + 1,
      c: where(k),
      foot: [at.x + nx * k * step, at.y + ny * k * step],
      r: Math.max(u * (q.kind === 'kipas' ? 0.8 : 0.65), 8 / px),
    });
  });
  return out;
}
// Tag no + kod diletak di sisi yang kosong. Jika sesak: nombor sahaja; masih sesak: zum masuk untuk melihatnya.
function placeTags(S, px, keep) {
  const boxes = S.map(s => ({ s, x0: s.c[0] - s.r, x1: s.c[0] + s.r, y0: s.c[1] - s.r, y1: s.c[1] + s.r }));
  const hit = b => boxes.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0),
    h = 7 / px,
    tags = [];
  const around = (s, w) => {
    const dx = s.r + w + 2 / px,
      dy = s.r + h + 1 / px,
      [nx, ny] = s.at.n,
      V = [
        [0, dy],
        [0, -dy],
        [dx, 0],
        [-dx, 0],
        [dx, dy],
        [-dx, dy],
        [dx, -dy],
        [-dx, -dy],
      ];
    return V.sort((a, b) => Math.sign(b[0] * nx + b[1] * ny) - Math.sign(a[0] * nx + a[1] * ny)); // sisi bilik dahulu
  };
  for (const s of [...S].sort((a, b) => (b.q.id === keep) - (a.q.id === keep))) {
    const texts = [`${s.no} ${label(s.q)}`, String(s.no)];
    for (const text of texts) {
      const w = (text.length * 3.7 + 2) / px,
        spots = around(s, w).map(([dx, dy]) => [s.c[0] + dx, s.c[1] + dy]);
      const box = ([x, y]) => ({ x0: x - w, x1: x + w, y0: y - h, y1: y + h }),
        c = spots.find(q => !hit(box(q))) || (s.q.id === keep && spots[0]);
      if (c) {
        boxes.push(box(c));
        tags.push({ c, text, on: s.q.id === keep });
        break;
      }
    }
  }
  return tags;
}
function conduitSVG(p, px, hidden) {
  const R = routes(p, { gap: clamp(4 / px, 15, 90) }).filter(r => !hidden.has(r.circuit.id)),
    line = L => L.map(s => `M${n1(s.a[0])} ${n1(s.a[1])}L${n1(s.b[0])} ${n1(s.b[1])}`).join('');
  return R.map(r => {
    const of = f => r.segs.filter(f),
      wall = line(of(s => s.kind === 'mendatar' || s.kind === 'tembus')),
      ceil = line(of(s => s.kind === 'siling'));
    const dots = of(s => s.kind === 'turun').map(
      s => `<circle class="wr-drop" cx="${n1(s.a[0])}" cy="${n1(s.a[1])}" r="${n1(3 / px)}"/>`,
    );
    const rings = of(s => s.kind === 'tembus').map(
      s =>
        `<circle class="wr-thru" cx="${n1((s.a[0] + s.b[0]) / 2)}" cy="${n1((s.a[1] + s.b[1]) / 2)}" r="${n1(4.5 / px)}"/>`,
    );
    const path = (d, cls) => (d ? `<path class="wr-run${cls}" d="${d}"/>` : ''),
      shapes = path(wall, '') + path(ceil, ' wr-ceil');
    return `<g style="--c:${esc(r.circuit.color)}">${shapes}${dots.join('')}${rings.join('')}</g>`;
  }).join('');
}
// Dilukis dua kali: garis tebal warna latar di bawah supaya simbol terpisah daripada konduit
function symbolSVG(s, u, color, on, ghost) {
  const [nx, ny] = s.at.n, turn = s.at.wall ? [ny, -nx, nx, ny] : [1, 0, 0, 1];
  const place = `transform="matrix(${[...turn, ...s.foot].map(v => +v.toFixed(4)).join(' ')})"`;
  const shapes = planSymbol(s.q, u).map(([k, ...a]) => SHAPES[k](...a)).join('');
  const halo = on ? `<circle class="wr-halo" cx="${n1(s.c[0])}" cy="${n1(s.c[1])}" r="${n1(s.r * 1.45)}"/>` : '';
  return `<g class="wr-pt${ghost ? ' ghost' : ''}" data-point="${esc(s.q.id)}"${color ? ` style="--c:${esc(color)}"` : ''}>
    ${halo}<g class="wr-back" ${place}>${shapes}</g><g ${place}>${shapes}</g></g>`;
}
const textSVG = ([x, y], text, px, cls) =>
  `<text class="${cls}" transform="translate(${n1(x)} ${n1(y)}) scale(${1 / px})" text-anchor="middle" dy=".35em">${esc(text)}</text>`;

/* ---------- lapisan ---------- */
export function createWiringLayer({
  svgGroup,
  getProject,
  toModel,
  scale,
  commit,
  select,
  getSelection,
  getHidden = () => new Set(),
  onKind = () => {},
  say = () => {},
}) {
  let kind = null,
    press = null,
    draft = null,
    seen = [],
    frame = 0,
    latest = null; // draft: { key, id, at, touch, apply(p) → id }
  svgGroup.classList.add('wr');

  function draftProject() {
    const p = getProject();
    if (!draft) return p;
    const copy = { ...p, elec: p.elec && clone(p.elec) };
    draft.id = draft.apply(copy);
    return copy;
  }
  function render() {
    const real = getProject(),
      p = draftProject(),
      px = scale(),
      u = symbolSize(px),
      sel = draft?.id || getSelection(),
      hidden = getHidden();
    if (!p.elec || !(px > 0)) {
      svgGroup.innerHTML = '';
      seen = [];
      return;
    }
    const S = placeSymbols(p, u, px, hidden, sel),
      colour = new Map(p.elec.circuits.map(c => [c.id, c.color])),
      added = id => !real.elec?.points.some(q => q.id === id);
    svgGroup.innerHTML =
      conduitSVG(p, px, hidden) +
      S.map(s => symbolSVG(s, u, colour.get(s.q.circuit), s.q.id === sel, added(s.q.id))).join('') +
      placeTags(S, px, sel)
        .map(g => textSVG(g.c, g.text, px, 'wr-tag' + (g.on ? ' on' : '')))
        .join('') +
      (draft ? tipSVG(p, px) : '');
    if (!draft) seen = S;
  }
  // Ukuran hidup dekat kursor
  function tipSVG(p, px) {
    const q = p.elec.points.find(k => k.id === draft.id);
    if (!q) return '';
    const a = pointFace(p, q),
      text = a
        ? t('Dinding {0}: {1} dari kiri', a.f.label, a.s)
        : ceilingGaps(p, q)
            .map(g => `${g.f.label}: ${g.gap}`)
            .join(' · ');
    return textSVG([draft.at[0], draft.at[1] - (draft.touch ? 58 : 30) / px], text, px, 'wr-tip');
  }
  const later = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      if (latest) {
        follow(latest);
        latest = null;
      }
    });
  };
  const flush = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (latest) follow(latest);
    latest = null;
  };
  const clearDraft = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    latest = null;
    const had = draft;
    draft = null;
    if (had) render();
  };

  // Kedudukan penuding berubah: kira tempat lekat, lukis semula hanya jika tempat itu berubah
  function follow({ xy, touch }) {
    const p = getProject(),
      move = press?.id,
      off = press?.off || [0, 0],
      k = move ? press.kind : kind;
    if (!k) return;
    const at = snapPoint(p, k, xy[0] + off[0], xy[1] + off[1], move || '');
    if (!at) return;
    const key = JSON.stringify(at);
    if (draft?.key === key) return;
    draft = {
      key,
      at: xy,
      touch,
      id: move,
      apply: move
        ? c => {
            movePoint(c, move, at);
            return move;
          }
        : c => addPoint(c, k, at),
    };
    render();
  }
  // Titik terdekat dalam jangkauan penuding. Ikut jarak, bukan elemen SVG, supaya sasaran jari yang besar tidak saling menutup
  function reach(e) {
    const [x, y] = toModel(e),
      px = scale(),
      R = (e.pointerType === 'mouse' ? MOUSE_R : TOUCH_R) / px;
    return seen
      .map(s => ({ s, d: Math.hypot(s.c[0] - x, s.c[1] - y) }))
      .filter(o => o.d <= Math.max(R, o.s.r))
      .sort((a, b) => a.d - b.d)[0]?.s;
  }
  const sample = e => ({ xy: toModel(e), touch: e.pointerType !== 'mouse' });

  function down(e) {
    if (e.button) return false;
    press = { x: e.clientX, y: e.clientY, moved: false };
    if (kind) {
      if (!snapPoint(getProject(), kind, ...toModel(e))) {
        say(t('Lukis dinding dahulu.'));
        press = null;
        return true;
      }
      press.placing = true;
      follow(sample(e));
      return true;
    }
    const s = reach(e);
    if (!s) return false;
    const [x, y] = toModel(e);
    Object.assign(press, { id: s.q.id, kind: s.q.kind, off: [s.at.x - x, s.at.y - y] });
    if (getSelection() !== s.q.id) select(s.q.id);
    return true;
  }
  function move(e) {
    const hover = kind && !press && e.pointerType === 'mouse';
    if (press && !press.moved) press.moved = Math.hypot(e.clientX - press.x, e.clientY - press.y) >= MOVE_PX;
    if (!hover && !press?.placing && !(press?.id && press.moved)) return !!press?.id;
    latest = sample(e);
    later();
    return true;
  }
  function up(e) {
    const act = press;
    if (!act) return false;
    if (e.type === 'pointercancel') {
      cancel();
      return !!(act.id || act.placing);
    }
    if (act.placing) {
      latest = sample(e);
      flush();
      press = null;
      place();
      return true;
    }
    if (!act.id) {
      press = null;
      if (!act.moved && getSelection()) select(null);
      return false;
    } // ketik kawasan kosong
    if (act.moved) {
      latest = sample(e);
      flush();
    }
    press = null;
    settle(act.id);
    return true;
  }
  function settle(id) {
    const d = draft,
      find = p => JSON.stringify(p.elec?.points.find(q => q.id === id));
    if (!d) return;
    const same = find(draftProject()) === find(getProject());
    clearDraft();
    if (!same)
      commit(p => {
        d.apply(p);
      });
  }
  function place() {
    const d = draft,
      done = kind;
    if (!d) return;
    clearDraft();
    let id;
    commit(p => {
      id = d.apply(p);
      getHidden().delete(p.elec.points.find(q => q.id === id).circuit); // titik baru mesti kelihatan
    });
    if (done === 'db') setKind(null);
    select(id); // satu DB sahaja; jenis lain boleh terus diletak
  }
  function cancel() {
    press = null;
    clearDraft();
  }
  function setKind(k) {
    k = k && Object.hasOwn(KINDS, k) ? k : null;
    if (k === kind) return;
    kind = k;
    svgGroup.classList.toggle('placing', !!k);
    cancel();
    if (k) select(null);
    onKind(k);
  }
  function remove() {
    const id = getSelection();
    if (!id || !getProject().elec?.points.some(q => q.id === id)) return false;
    cancel();
    select(null);
    commit(p => removePoint(p, id));
    return true;
  }
  function key(e) {
    if (e.key === 'Escape' && (press || kind)) {
      if (press) cancel();
      else setKind(null);
      return true;
    }
    return (e.key === 'Delete' || e.key === 'Backspace') && remove();
  }
  return {
    render,
    setKind,
    remove,
    cancel,
    key,
    down,
    move,
    up,
    leave: () => {
      if (!press) clearDraft();
    },
    get kind() {
      return kind;
    },
  };
}

addEN({ 'Lukis dinding dahulu.': 'Draw the walls first.' });
