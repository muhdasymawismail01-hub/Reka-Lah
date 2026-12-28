// Editor pelan 2D: zum, penunjuk (tetikus, jari) dan papan kekunci. Lukisan dalam plan-draw.js, lekapan titik dalam plan-snap.js.
// Semua koordinat dalam mm; view.s ialah mm bagi setiap piksel.
import * as M from './model.js';
import { isTyping, say } from './dom.js';
import { t, addEN } from './i18n.js';
import { getUnit, lenUnit, toMm } from './units.js';
import { app, commit, live, select, setTool, dragItem, dragMany, itemById, selectedIds, selectItems, toggleItem } from './state.js';
import { drawPlan } from './plan-draw.js';
import { snapPoint, snapNode, ahead, step } from './plan-snap.js';

addEN({
  'Pelan lantai': 'Floor plan', '{0} dalaman': '{0} inside',
  'Bilik siap. Teruskan melukis, atau pilih "Pilih" untuk berhenti.': 'Room complete. Keep drawing, or choose "Select" to stop.',
  'Taip panjang antara {0} hingga {1}.': 'Type a length from {0} to {1}.',
});
const DOOR = { kind: 'door', w: 900, h: 2100, sill: 0 }, WINDOW = { kind: 'window', w: 1500, h: 1200, sill: 900 };
const EMPTY = { x0: 0, x1: 6000, y0: 0, y1: 4500 }; // kawasan yang dipapar sebelum ada dinding

// onTyped(teks) dipanggil apabila panjang yang ditaip atau laluan lukisan berubah.
export function createPlan(host, onTyped) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), view = { x: -1000, y: -1000, s: 12 }, pointers = new Map();
  svg.tabIndex = 0;
  host.append(svg);
  let fitted = null, act = null, finger = false; // act = gerakan penunjuk yang sedang berlaku
  let from = null, path = null, cur = null, typed = ''; // lukisan dinding: titik terakhir, laluan, penunjuk, panjang ditaip
  const layers = new Map(); // alat → { g, get }: lapisan titik (wiring, paip); semasa alatnya dipilih ia menerima penunjuk dahulu
  const layer = () => layers.get(app.tool)?.get();
  let marquee = null; // [penjuru, penjuru] kotak pilihan yang sedang diseret
  let rested = null, square = null, lastMove = 0, lastTap = { time: 0, x: 0, y: 0 };

  /* ---------- paparan ---------- */
  function toPlan(x, y) {
    const r = svg.getBoundingClientRect();
    return [view.x + (x - r.left) * view.s, view.y + (y - r.top) * view.s];
  }
  const at = e => toPlan(e.clientX, e.clientY);
  const center = () => [view.x + host.clientWidth * view.s / 2, view.y + host.clientHeight * view.s / 2];

  function fit() {
    const w = host.clientWidth, h = host.clientHeight, nodes = app.p.walls.flatMap(q => [q.a, q.b]);
    if (!w) return;
    const { x0, x1, y0, y1 } = nodes.length ? M.bounds(nodes) : EMPTY;
    view.s = Math.max((x1 - x0) / Math.max(80, w - 110), (y1 - y0) / Math.max(80, h - 170));
    view.x = (x0 + x1) / 2 - w * view.s / 2;
    view.y = (y0 + y1) / 2 - h * view.s / 2;
    render();
  }
  // Zum pada titik skrin (x, y), atau tengah paparan.
  function zoom(k, x, y) {
    const r = svg.getBoundingClientRect(), px = x === undefined ? r.width / 2 : x - r.left, py = y === undefined ? r.height / 2 : y - r.top;
    const s = M.clamp(view.s * k, .8, 60);
    view.x += px * (view.s - s);
    view.y += py * (view.s - s);
    view.s = s;
    render();
  }
  const freePoints = p => (p[app.tool === 'paip' ? 'pipe' : 'elec']?.points || []).filter(q => !q.wall);
  function render() {
    const { p, sel, tool } = app, w = host.clientWidth, h = host.clientHeight;
    if (!w) return;
    if (fitted !== p.id) { fitted = p.id; from = null; return fit(); }
    const bad = new Set(app.issues.flatMap(i => i.ids));
    svg.setAttribute('viewBox', `${view.x} ${view.y} ${w * view.s} ${h * view.s}`);
    svg.innerHTML = drawPlan({ p, sel, tool, bad, rooms: M.rooms(p), ...view, w, h, finger, from, cur, path, marquee, ceiling: layer() ? freePoints(p) : [] });
    svg.classList.toggle('wiring-on', !!layer());
    if (layer()) {
      svg.append(layers.get(tool).g);
      layer().render();
    }
    svg.dataset.tool = tool;
    svg.setAttribute('aria-label', t('Pelan lantai'));
  }

  /* ---------- lukis dinding ---------- */
  function type(text) {
    typed = text;
    onTyped(typed);
  }
  function drawTo(q, len) {
    const before = M.rooms(app.p).length, end = M.drawPath(app.p, path, q, len);
    commit();
    const closed = M.rooms(app.p).length > before;
    from = closed ? null : end;
    if (closed) say(t('Bilik siap. Teruskan melukis, atau pilih "Pilih" untuk berhenti.'));
  }
  // hover = tetikus masih di situ; kalau tidak, arah seterusnya perlu diandaikan.
  function putPoint(q, len, hover) {
    rested = square = null;
    if (!from) { from = q; path = M.pathStart(app.p, q); }
    else if (len || M.dist(from, q) >= 100) drawTo(q, len);
    if (!hover) cur = from && ahead(from, path);
    type('');
    render();
  }
  function line(text) { // teks dalam unit semasa
    const len = toMm(text);
    if (!from) return;
    if (!(len >= 100 && len <= 50000)) return say(t('Taip panjang antara {0} hingga {1}.', lenUnit(100), lenUnit(50000)));
    putPoint(cur && M.dist(cur, from) > 1 ? cur : ahead(from, path), Math.round(len), false);
  }
  function stop() {
    lastTap.time = 0;
    from = path = cur = rested = square = null;
    type('');
    render();
  }
  function tapWall(e) {
    const twice = e.timeStamp - lastTap.time < 400 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 12;
    lastTap = { time: twice ? 0 : e.timeStamp, x: e.clientX, y: e.clientY };
    if (twice) return stop();
    cur = snapPoint(app.p, at(e), view.s, from, e.altKey);
    putPoint(cur, 0, e.pointerType !== 'touch');
  }

  /* ---------- pintu dan tingkap ---------- */
  const wallNear = q => M.nearestWall(app.p, q, Math.max(300, 22 * view.s));
  function placeOpening(q) {
    const near = wallNear(q), door = app.tool === 'pintu';
    if (!near) return say(door ? t('Klik pada dinding untuk letak pintu.') : t('Klik pada dinding untuk letak tingkap.'));
    const o = { id: M.uid(), wall: near.w.id, pos: step(near.u), ...(door ? DOOR : WINDOW), flip: false, swing: false };
    app.p.openings.push(o);
    M.clampOpening(app.p, o);
    setTool('pilih');
    select({ kind: 'open', id: o.id });
    commit();
  }

  /* ---------- mula menekan ---------- */
  // Dengan jari, barang atau dinding mesti dipilih dahulu sebelum boleh diseret; seretan lain mengalih pelan.
  // Pilih banyak: butang di bar, atau tahan Shift. Ketik menambah/membuang barang; seret di tempat kosong menarik kotak pilihan.
  const manyNow = e => app.many || e.shiftKey;
  function pressMany(e, q, id) {
    const ids = selectedIds();
    if (!id) return { kind: 'box', ids };
    if (!ids.includes(id)) return { kind: e.pointerType === 'mouse' ? 'box' : 'pan', ids, toggle: id };
    return pressGroup(q, id, id);
  }
  function pressGroup(q, id, toggle) {
    const was = selectedIds().map(itemById).map(({ id, x, y, rot }) => ({ id, x, y, rot })), it = itemById(id);
    return { kind: 'many', id, was, toggle, pick: toggle ? undefined : { kind: 'item', id }, off: M.sub([it.x, it.y], q) };
  }
  function pressItem(e, q, id) {
    const it = itemById(id), chosen = app.sel?.id === id, pick = { kind: 'item', id };
    if (e.pointerType !== 'mouse' && !chosen) return { kind: 'pan', pick };
    if (!chosen) select(pick);
    return { kind: 'item', id, pick, off: M.sub([it.x, it.y], q), rot: it.rot };
  }
  function pressOpening(q, id) {
    const o = app.p.openings.find(i => i.id === id), near = wallNear(q), pick = { kind: 'open', id };
    select(pick);
    return { kind: 'open', id, pick, w: o.w, wall: o.wall, off: near?.w.id === o.wall ? o.pos - near.u : 0 };
  }
  function pressed(e, q) {
    const data = name => e.target.closest(`[data-${name}]`)?.dataset[name];
    if (e.button === 1 || e.button === 2 || app.tool !== 'pilih') {
      return { kind: app.tool === 'dinding' && from && e.pointerType === 'touch' ? 'aim' : 'pan', tool: e.button === 0 };
    }
    if (data('rot')) return { kind: 'rot', id: app.sel.id };
    if (data('node')) return { kind: 'node', id: app.sel.id, end: data('node') };
    if (manyNow(e)) return pressMany(e, q, data('item'));
    if (data('item') && app.sel?.kind === 'many' && selectedIds().includes(data('item'))) return pressGroup(q, data('item'));
    if (data('item')) return pressItem(e, q, data('item'));
    if (data('open')) return pressOpening(q, data('open'));
    const wall = data('wall');
    if (wall) return { kind: app.sel?.id === wall ? 'wall' : 'pan', id: wall, pick: { kind: 'wall', id: wall }, by: 0 };
    return { kind: 'pan', pick: data('room') === undefined ? null : { kind: 'room', at: q } };
  }
  const changes = a => a?.moved && !['pan', 'aim', 'box'].includes(a.kind); // gerakan yang mengubah projek
  function pinchState() {
    const [a, b] = [...pointers.values()];
    return { kind: 'pinch', apart: M.dist(a, b), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
  }
  function down(e) {
    svg.focus({ preventScroll: true });
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    svg.setPointerCapture(e.pointerId);
    if (pointers.size === 2) {
      layer()?.cancel();
      if (changes(act)) commit();
      act = pinchState();
    }
    if (pointers.size > 1) return;
    if (layer()?.down(e)) { act = null; return; }
    const q = at(e);
    act = { ...pressed(e, q), q, x: e.clientX, y: e.clientY, moved: false };
  }

  /* ---------- menyeret ---------- */
  function pinch() {
    if (pointers.size < 2) return;
    const next = pinchState();
    view.x -= (next.x - act.x) * view.s;
    view.y -= (next.y - act.y) * view.s;
    zoom(act.apart / Math.max(10, next.apart), next.x, next.y);
    act = next;
  }
  // Dinding dan bucu dikira semula dari keadaan asal supaya bukaan pulih apabila diseret balik.
  function restored() {
    [app.p.walls, app.p.openings, app.p.items] = M.clone(act.was);
    return M.wallById(app.p, act.id);
  }
  const DRAG = {
    aim: render, // jari menunjuk arah; dua jari untuk alih pelan
    pan(e) {
      view.x = act.from.x - (e.clientX - act.from.px) * view.s;
      view.y = act.from.y - (e.clientY - act.from.py) * view.s;
      render();
    },
    item: (e, q) => dragItem(act.id, q[0] + act.off[0], q[1] + act.off[1], e.altKey, [...act.off, act.rot]),
    many: (e, q) => dragMany(act.was, act.id, q[0] + act.off[0], q[1] + act.off[1], e.altKey),
    box(e, q) {
      marquee = [act.q, q];
      const [a, b] = [0, 1].map(i => [Math.min(act.q[i], q[i]), Math.max(act.q[i], q[i])]);
      const touched = app.p.items.filter(i => i.x > a[0] && i.x < a[1] && i.y > b[0] && i.y < b[1]).map(i => i.id);
      selectItems([...new Set([...act.ids, ...touched])]);
    },
    rot(e, q) {
      const it = itemById(act.id);
      if (!it) return; // dibuang atau diundur semasa dipusing
      const snap = e.altKey ? 1 : 15, turn = Math.atan2(q[0] - it.x, it.y - q[1]) * 180 / Math.PI;
      it.rot = (Math.round(turn / snap) * snap + 360) % 360;
      live();
    },
    open(e, q) {
      const o = app.p.openings.find(i => i.id === act.id), near = wallNear(q);
      if (o && near) {
        Object.assign(o, { wall: near.w.id, w: act.w, pos: step(near.u + (near.w.id === act.wall ? act.off : 0)) });
        M.clampOpening(app.p, o);
      }
      live();
    },
    node(e, q) {
      const w = restored(), node = w[act.end].slice(), to = snapNode(app.p, q, view.s, node, w[act.end === 'a' ? 'b' : 'a']);
      if (to) M.follow(app.p, () => M.moveNode(app.p, node, to));
      live();
    },
    wall(e, q) {
      const by = step(M.cross(M.wallDir(restored()), M.sub(q, act.q)));
      const move = to => M.follow(app.p, () => M.moveWall(app.p, act.id, to));
      if (by && !move(by)) move(act.by); // terlalu jauh: kekal di tempat sah terakhir
      else act.by = by;
      live();
    },
  };
  function trackCursor(e, q) {
    if (e.timeStamp - lastMove > 200) rested = cur; // penunjuk sempat berhenti di sini
    lastMove = e.timeStamp;
    cur = snapPoint(app.p, q, view.s, from, e.altKey);
    const lined = from && cur.some((v, i) => Math.abs(v - from[i]) < 1);
    if (lined && M.dist(cur, from) > 100) square = cur; // arah lurus terakhir yang ditunjuk
    if (!act) render();
  }
  function startDrag(e) {
    act.moved = true;
    act.from = { x: view.x, y: view.y, px: e.clientX, py: e.clientY };
    if (act.kind === 'wall' || act.kind === 'node') act.was = M.clone([app.p.walls, app.p.openings, app.p.items]);
  }
  function move(e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (act?.kind === 'pinch') return pinch();
    if (layer()?.move(e)) return;
    const q = at(e);
    if (app.tool === 'dinding') trackCursor(e, q);
    if (!act) return;
    if (!act.moved) {
      if (Math.hypot(e.clientX - act.x, e.clientY - act.y) < 5) return;
      startDrag(e);
    }
    DRAG[act.kind](e, q);
  }

  /* ---------- melepaskan ---------- */
  function up(e) {
    pointers.delete(e.pointerId);
    if (act?.kind === 'pinch') {
      if (!pointers.size) act = null;
      return;
    }
    const a = act;
    act = null;
    if (marquee) {
      marquee = null;
      render();
    }
    if (layer()?.up(e)) return;
    if (changes(a)) return commit();
    if (!a || a.moved || e.type === 'pointercancel') return;
    if (a.toggle) return toggleItem(a.toggle);
    if (a.kind === 'box') return;
    if (a.pick !== undefined) return select(a.pick);
    if (!a.tool) return;
    if (app.tool === 'dinding') tapWall(e);
    else if (app.tool === 'pintu' || app.tool === 'tingkap') placeOpening(at(e));
  }

  svg.addEventListener('pointerdown', down);
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);
  svg.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (app.tool === 'dinding') stop();
  });
  svg.addEventListener('pointerleave', () => layer()?.leave());
  svg.addEventListener('pointerleave', e => { // tetikus menuju ke kotak panjang: kekalkan arah terakhir yang ditunjuk
    if (e.pointerType !== 'mouse' || act || !from) return;
    cur = rested && M.dist(rested, from) > 100 ? rested : square || ahead(from, path);
    render();
  });
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    zoom(Math.exp(M.clamp(e.deltaY, -60, 60) * .004), e.clientX, e.clientY);
  }, { passive: false });

  function watchFinger(e) {
    if ((e.pointerType === 'touch') === finger) return;
    finger = !finger;
    if (!act) render();
  }
  addEventListener('pointerdown', watchFinger, true);
  addEventListener('pointermove', watchFinger, true);

  // Taip panjang dalaman semasa melukis dinding, kemudian Enter.
  addEventListener('keydown', e => {
    if (app.tool !== 'dinding' || app.view !== 'pelan' || !from || isTyping()) return;
    if ((getUnit() === 'ft' ? /^[\d.'"/ ]$/ : /^[\d.]$/).test(e.key) && (typed || /\d/.test(e.key))) {
      e.preventDefault(); // Firefox membuka carian apabila ' atau / ditekan
      return type((typed + e.key).slice(0, 12));
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      return type(typed.slice(0, -1));
    }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (typed && cur) line(typed);
    else stop();
  });

  let width = 0;
  new ResizeObserver(() => {
    const w = host.clientWidth, resized = w && Math.abs(w - width) > 60;
    if (resized) width = w;
    if (resized && fitted) fit();
    render();
  }).observe(host);
  return {
    render, fit, zoom, stop, line, clearTyped: () => type(''), toPlan, center, focus: () => svg.focus(), get drawing() { return !!from; },
    scale: () => 1 / view.s, // piksel bagi setiap mm
    newLayer(tool, get) { // <g> untuk lapisan alat itu; get() memulangkan lapisan
      const g = document.createElementNS(svg.namespaceURI, 'g');
      layers.set(tool, { g, get });
      return g;
    },
  };
}
