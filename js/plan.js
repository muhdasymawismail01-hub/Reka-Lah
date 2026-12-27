// Editor pelan 2D (SVG). Semua koordinat dalam mm; `s` ialah mm bagi setiap piksel.
import * as M from './model.js';
import { defOf, symbol, finishOf } from './catalog.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), pts = a => a.map(q => q.map(n => +n.toFixed(1)).join()).join(' ');
export function createPlan(host, app) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('aria-label', 'Pelan lantai'); svg.tabIndex = 0; host.append(svg);
  let v = { x: -1000, y: -1000, s: 12 }, fitted = null, chain = null, cur = null, act = null, bad = new Set(), typed = ''; const P = new Map();
  const at = e => { const r = svg.getBoundingClientRect(); return [v.x + (e.clientX - r.left) * v.s, v.y + (e.clientY - r.top) * v.s]; };
  function fit() {
    const q = app.p.walls.flatMap(w => [w.a, w.b]), W = host.clientWidth, H = host.clientHeight; if (!W) return; const X = q.map(a => a[0]), Y = q.map(a => a[1]), [x0, x1, y0, y1] = q.length ? [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)] : [0, 6000, 0, 4500];
    v.s = Math.max((x1 - x0) / Math.max(80, W - 110), (y1 - y0) / Math.max(80, H - 170)); v.x = (x0 + x1) / 2 - W * v.s / 2; v.y = (y0 + y1) / 2 - H * v.s / 2; render();
  }
  function zoom(k, cx, cy) { const r = svg.getBoundingClientRect(), px = cx === undefined ? r.width / 2 : cx - r.left, py = cy === undefined ? r.height / 2 : cy - r.top, n = Math.min(60, Math.max(.8, v.s * k)); v.x += px * (v.s - n); v.y += py * (v.s - n); v.s = n; render(); }

  function itemSVG(it) {
    const def = defOf(it.type), c = finishOf(it.color).hex, on = app.sel?.id === it.id; let o = `<g class="it${on ? ' on' : ''}${bad.has(it.id) ? ' bad' : ''}${def.hang ? ' hang' : ''}" data-item="${esc(it.id)}" transform="translate(${it.x} ${it.y}) rotate(${it.rot})"><rect class="grab" x="${-it.w / 2}" y="${-Math.max(it.d, 160) / 2}" width="${it.w}" height="${Math.max(it.d, 160)}"/>`;
    symbol(it).forEach(([k, ...a], i) => { const f = i ? 'fill="none"' : `fill="${c}" fill-opacity="${def.flat ? .35 : .55}"`; o += k === 'r' ? `<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" ${f}/>` : k === 'c' ? `<circle cx="${a[0]}" cy="${a[1]}" r="${a[2]}" ${f}/>` : k === 'p' ? `<polygon points="${pts(a[0])}" ${f}/>` : `<line x1="${a[0]}" y1="${a[1]}" x2="${a[2]}" y2="${a[3]}"/>`; });
    return o + '</g>';
  }
  function label(x, y, t, cls, r = 0) { return `<text class="${cls}" transform="translate(${x} ${y}) rotate(${r}) scale(${v.s})" text-anchor="middle" dy=".35em">${esc(t)}</text>`; }
  function render() {
    const { p, sel, tool } = app, W = host.clientWidth, H = host.clientHeight; if (!W) return; if (fitted !== p.id) { fitted = p.id; chain = null; return fit(); }
    const R = M.rooms(p), s = v.s, g = s > 25 ? 1000 : s > 6 ? 500 : 100; bad = new Set(app.issues.flatMap(i => i.ids)); let o = `<defs><pattern id="gr" width="${g}" height="${g}" patternUnits="userSpaceOnUse"><path class="grid" d="M${g} 0H0V${g}"/></pattern></defs><rect x="${v.x}" y="${v.y}" width="${W * s}" height="${H * s}" fill="url(#gr)"/>`;
    R.forEach((r, i) => o += `<polygon class="room f-${r.floor}${sel?.kind === 'room' && M.inside(sel.at, r.poly) ? ' on' : ''}" data-room="${i}" points="${pts(r.inner)}"/>`);
    const I = [...p.items].sort((a, b) => (defOf(b.type).flat || 0) - (defOf(a.type).flat || 0) || a.z - b.z); o += I.map(itemSVG).join('');
    for (const w of p.walls) {
      const d = M.wallDir(w), n = [-d[1], d[0]], h = w.t / 2, L = M.wallLen(w), q = (u, k) => [w.a[0] + d[0] * u + n[0] * k, w.a[1] + d[1] * u + n[1] * k], j = e => p.walls.some(z => z !== w && [z.a, z.b].some(m => M.dist(m, e) < 2)) ? h : 0, on = sel?.id === w.id;
      o += `<g data-wall="${esc(w.id)}" class="wall${on ? ' on' : ''}"><polygon class="hit" points="${pts([q(0, -h - 6 * s), q(L, -h - 6 * s), q(L, h + 6 * s), q(0, h + 6 * s)])}"/><polygon points="${pts([q(-j(w.a), -h), q(L + j(w.b), -h), q(L + j(w.b), h), q(-j(w.a), h)])}"/></g>`;
      for (const z of p.openings) if (z.wall === w.id) {
        const a = z.pos - z.w / 2, b = z.pos + z.w / 2; o += `<g data-open="${esc(z.id)}" class="open${sel?.id === z.id ? ' on' : ''}"><polygon class="hit" points="${pts([q(a, -h - 6 * s), q(b, -h - 6 * s), q(b, h + 6 * s), q(a, h + 6 * s)])}"/><polygon class="gap" points="${pts([q(a, -h), q(b, -h), q(b, h), q(a, h)])}"/>`;
        if (z.kind === 'window') { const [m, k] = [q(a, 0), q(b, 0)]; o += `<line x1="${m[0]}" y1="${m[1]}" x2="${k[0]}" y2="${k[1]}"/>`; }
        else { const f = z.swing ? -1 : 1, e = z.flip ? b : a, k = z.flip ? -1 : 1, c = q(e, f * h), t = q(e, f * (h + z.w)), arc = q(e + k * z.w, f * h); o += `<path d="M${c}L${t}A${z.w} ${z.w} 0 0 ${k * f > 0 ? 0 : 1} ${arc}"/>`; } o += '</g>';
      }
    }
    for (const r of R) for (const f of r.faces) if (!R.some(q => q !== r && q.faces.some(k => k.walls.some(w => f.walls.includes(w))))) {
      const k = p.walls.find(w => w.id === f.walls[0]).t + 20 * s, a = [f.p[0] - f.n[0] * k, f.p[1] - f.n[1] * k], b = [f.q[0] - f.n[0] * k, f.q[1] - f.n[1] * k], t = Math.atan2(f.d[1], f.d[0]) * 180 / Math.PI; o += `<path class="dim" d="M${a}L${b}M${a[0] - f.n[0] * 4 * s} ${a[1] - f.n[1] * 4 * s}L${a[0] + f.n[0] * 4 * s} ${a[1] + f.n[1] * 4 * s}M${b[0] - f.n[0] * 4 * s} ${b[1] - f.n[1] * 4 * s}L${b[0] + f.n[0] * 4 * s} ${b[1] + f.n[1] * 4 * s}"/>` + (f.len / s > 34 ? label((a[0] + b[0]) / 2 - f.n[0] * 10 * s, (a[1] + b[1]) / 2 - f.n[1] * 10 * s, f.len, 'dimt', t > 90.1 || t < -89.9 ? t + 180 : t) : ''); }
    for (const r of R) if (Math.sqrt(r.area) / s > 90) o += label(r.c[0], r.c[1], r.name, 'rn') + label(r.c[0], r.c[1] + 17 * s, (r.area / 1e6).toFixed(1) + ' m²', 'ra');
    const it = sel?.kind === 'item' && p.items.find(i => i.id === sel.id);
    if (it) {
      const C = M.corners(it), top = M.toWorld(it, 0, -it.d / 2), h = M.toWorld(it, 0, -it.d / 2 - 26 * s); o += `<polygon class="selbox" points="${pts(C)}"/>`;
      for (const { f, gap } of M.wallGaps(p, it)) if (gap > 15) { const e = (it.x - f.p[0]) * f.n[0] + (it.y - f.p[1]) * f.n[1], w = [it.x - f.n[0] * e, it.y - f.n[1] * e], c = [w[0] + f.n[0] * gap, w[1] + f.n[1] * gap]; o += `<path class="gapl" d="M${w}L${c}"/>` + (gap / s > 16 ? `<g transform="translate(${(w[0] + c[0]) / 2} ${(w[1] + c[1]) / 2}) scale(${s})"><rect class="tagb" x="${-4 - String(gap).length * 3.7}" y="-9" width="${8 + String(gap).length * 7.4}" height="18" rx="3"/><text class="tagt" text-anchor="middle" dy=".35em">${gap}</text></g>` : ''); }
      o += `<path class="gapl" d="M${top}L${h}"/><circle class="rot" data-rot="1" cx="${h[0]}" cy="${h[1]}" r="${9 * s}"/>`;
    }
    if (sel?.kind === 'wall') { const w = p.walls.find(q => q.id === sel.id); if (w) for (const e of ['a', 'b']) o += `<circle class="node" data-node="${e}" cx="${w[e][0]}" cy="${w[e][1]}" r="${9 * s}"/>`; }
    if (tool === 'dinding') { for (const w of p.walls) for (const e of [w.a, w.b]) o += `<circle class="dot" cx="${e[0]}" cy="${e[1]}" r="${4 * s}"/>`; if (cur) o += `<circle class="rot" cx="${cur[0]}" cy="${cur[1]}" r="${5 * s}"/>`; if (chain && cur) { o += `<line class="ghost" x1="${chain[0]}" y1="${chain[1]}" x2="${cur[0]}" y2="${cur[1]}" stroke-width="100"/>`; const l = M.dist(chain, cur); if (l > 150) o += label((chain[0] + cur[0]) / 2, (chain[1] + cur[1]) / 2 - 18 * s, Math.round(l - 100) + ' mm dalaman', 'live'); } }
    if (act?.ghost) o += act.ghost; svg.setAttribute('viewBox', `${v.x} ${v.y} ${W * s} ${H * s}`); svg.innerHTML = o; svg.dataset.tool = tool;
  }
  // titik lukisan dinding: utamakan bucu sedia ada, kemudian garis lurus, kemudian grid 50 mm
  function snapPt(q, alt) {
    const N = app.p.walls.flatMap(w => [w.a, w.b]), near = N.find(n => M.dist(n, q) < 14 * v.s); if (near) return near.slice(); let [x, y] = q.map(n => Math.round(n / 50) * 50); if (alt) return [x, y];
    if (chain) { const dx = Math.abs(q[0] - chain[0]), dy = Math.abs(q[1] - chain[1]); if (dy < dx * .14) y = chain[1]; else if (dx < dy * .14) x = chain[0]; }
    for (const n of N) { if (Math.abs(n[0] - q[0]) < 9 * v.s && !(chain && x === chain[0])) x = n[0]; if (Math.abs(n[1] - q[1]) < 9 * v.s && !(chain && y === chain[1])) y = n[1]; }
    for (const w of app.p.walls) { const d = M.wallDir(w), r = [x - w.a[0], y - w.a[1]], k = r[0] * -d[1] + r[1] * d[0], u = r[0] * d[0] + r[1] * d[1]; if (Math.abs(k) < 10 * v.s && u > 0 && u < M.wallLen(w)) { if (Math.abs(d[1]) < .01) y = w.a[1]; else if (Math.abs(d[0]) < .01) x = w.a[0]; else { x += d[1] * k; y -= d[0] * k; } break; } }
    return [Math.round(x), Math.round(y)];
  }
  function putPoint(q) {
    typed = ''; app.typed?.(''); if (!chain) { chain = q; return render(); } if (M.dist(chain, q) < 100) return; const n0 = M.rooms(app.p).length; M.addWall(app.p, chain, q); app.commit(); const closed = M.rooms(app.p).length > n0; chain = closed ? null : q; if (closed) app.say('Bilik siap. Teruskan melukis, atau pilih "Pilih" untuk berhenti.'); render();
  }
  function nearWall(q) { let best = null; for (const w of app.p.walls) { const d = M.wallDir(w), r = [q[0] - w.a[0], q[1] - w.a[1]], k = Math.abs(r[0] * -d[1] + r[1] * d[0]), u = r[0] * d[0] + r[1] * d[1]; if (k < Math.max(300, 22 * v.s) && u > 0 && u < M.wallLen(w) && (!best || k < best.k)) best = { w, k, u }; } return best; }
  function stop() { chain = null; cur = null; typed = ''; app.typed?.(''); render(); }

  svg.addEventListener('pointerdown', e => {
    svg.focus({ preventScroll: true }); P.set(e.pointerId, [e.clientX, e.clientY]); svg.setPointerCapture(e.pointerId);
    if (P.size === 2) { if (act?.k && act.k !== 'pan') app.end(); const [a, b] = [...P.values()]; act = { pinch: M.dist(a, b), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 }; return; } if (P.size > 2) return;
    const q = at(e), t = e.target, D = n => t.closest(`[data-${n}]`)?.dataset[n], base = { x: e.clientX, y: e.clientY, q, moved: false }; if (e.button === 1 || e.button === 2 || app.tool !== 'pilih') { act = { ...base, k: 'pan', tap: e.button === 0 }; return; }
    const id = D('item'), op = D('open'), wl = D('wall'), nd = D('node');
    if (D('rot')) act = { ...base, k: 'rot', id: app.sel.id };
    else if (nd) act = { ...base, k: 'node', id: app.sel.id, e: nd };
    else if (id) { const it = app.p.items.find(i => i.id === id); act = { ...base, k: e.pointerType === 'mouse' || app.sel?.id === id ? 'item' : 'pan', tap: 1, pick: { kind: 'item', id }, id, dx: it.x - q[0], dy: it.y - q[1] }; if (act.k === 'item' && app.sel?.id !== id) app.select(act.pick); }
    else if (op) { act = { ...base, k: 'open', id: op, tap: 1, pick: { kind: 'open', id: op } }; app.select(act.pick); }
    else if (wl) act = { ...base, k: app.sel?.id === wl ? 'wall' : 'pan', id: wl, tap: 1, pick: { kind: 'wall', id: wl }, last: 0 };
    else { const r = D('room'); act = { ...base, k: 'pan', tap: 1, pick: r !== undefined ? { kind: 'room', at: q } : null }; }
  });
  svg.addEventListener('pointermove', e => {
    if (P.has(e.pointerId)) P.set(e.pointerId, [e.clientX, e.clientY]); const q = at(e), { p } = app;
    if (act?.pinch) { if (P.size < 2) return; const [a, b] = [...P.values()], d = M.dist(a, b), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; v.x -= (mx - act.mx) * v.s; v.y -= (my - act.my) * v.s; zoom(act.pinch / Math.max(10, d), mx, my); Object.assign(act, { pinch: d, mx, my }); return; }
    if (app.tool === 'dinding') { cur = snapPt(q, e.altKey); if (!act) return render(); } if (!act) return;
    if (!act.moved && Math.hypot(e.clientX - act.x, e.clientY - act.y) < 5) return; if (!act.moved) { act.moved = true; act.vx = v.x; act.vy = v.y; act.sx = e.clientX; act.sy = e.clientY; }
    if (act.k === 'pan') { v.x = act.vx - (e.clientX - act.sx) * v.s; v.y = act.vy - (e.clientY - act.sy) * v.s; return render(); }
    if (act.k === 'item') return app.drag(act.id, q[0] + act.dx, q[1] + act.dy, e.altKey);
    if (act.k === 'rot') { const it = p.items.find(i => i.id === act.id); let a = Math.atan2(q[0] - it.x, it.y - q[1]) * 180 / Math.PI; a = e.altKey ? Math.round(a) : Math.round(a / 15) * 15; it.rot = (a + 360) % 360; }
    if (act.k === 'open') { const o = p.openings.find(i => i.id === act.id), n = nearWall(q); if (n) { o.wall = n.w.id; o.pos = Math.round(n.u / 50) * 50; M.clampOpening(p, o); } }
    if (act.k === 'node') { const w = p.walls.find(i => i.id === act.id), from = w[act.e], to = q.map(n => Math.round(n / 50) * 50), other = w[act.e === 'a' ? 'b' : 'a']; for (const m of p.walls.flatMap(z => [z.a, z.b])) if (M.dist(m, from) > 2) for (const i of [0, 1]) if (Math.abs(m[i] - q[i]) < 10 * v.s) to[i] = m[i]; if (M.dist(to, from) > 1 && M.dist(to, other) > 200 && !p.walls.some(z => [z.a, z.b].some(m => M.dist(m, to) < 2))) M.moveNode(p, from.slice(), to); }
    if (act.k === 'wall') { const w = p.walls.find(i => i.id === act.id), d = M.wallDir(w), by = Math.round(((q[0] - act.q[0]) * -d[1] + (q[1] - act.q[1]) * d[0]) / 50) * 50; if (by !== act.last && M.moveWall(p, act.id, by - act.last)) act.last = by; }
    app.live();
  });
  const up = e => {
    P.delete(e.pointerId); if (act?.pinch) { if (!P.size) act = null; return; } const a = act; act = null; if (!a || e.type === 'pointercancel') { if (a?.moved && a.k !== 'pan') app.end(); return; }
    if (a.moved) { if (a.k !== 'pan') app.end(); return; } if (!a.tap) return; const q = at(e), { p, tool } = app;
    if (tool === 'dinding') { cur = snapPt(q, e.altKey); return putPoint(cur); }
    if (tool === 'pintu' || tool === 'tingkap') { const n = nearWall(q); if (!n) return app.say('Klik pada dinding untuk letak ' + tool + '.'); const door = tool === 'pintu', o = { id: M.uid(), wall: n.w.id, kind: door ? 'door' : 'window', pos: Math.round(n.u / 50) * 50, w: door ? 900 : 1500, h: door ? 2100 : 1200, sill: door ? 0 : 900, flip: false, swing: false }; p.openings.push(o); M.clampOpening(p, o); app.setTool('pilih'); app.select({ kind: 'open', id: o.id }); return app.commit(); }
    app.select(a.pick);
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up); svg.addEventListener('dblclick', () => app.tool === 'dinding' && stop()); svg.addEventListener('contextmenu', e => { e.preventDefault(); if (app.tool === 'dinding') stop(); });
  svg.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .004), e.clientX, e.clientY); }, { passive: false });
  // taip panjang dalaman semasa melukis dinding, kemudian Enter
  addEventListener('keydown', e => {
    if (app.tool !== 'dinding' || app.view !== 'pelan' || !chain || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return; if (/^\d$/.test(e.key)) typed = (typed + e.key).slice(0, 5); else if (e.key === 'Backspace') { typed = typed.slice(0, -1); e.preventDefault(); } else if (e.key === 'Enter') { if (typed && cur) line(+typed); else stop(); return; } else return; app.typed?.(typed);
  });
  function line(len) { if (!chain || !(len >= 100)) return; const c = cur && M.dist(cur, chain) > 1 ? cur : [chain[0] + 1000, chain[1]], L = M.dist(chain, c), k = (len + 100) / L; putPoint([Math.round(chain[0] + (c[0] - chain[0]) * k), Math.round(chain[1] + (c[1] - chain[1]) * k)]); }
  let seen = 0; const ro = new ResizeObserver(() => { const w = host.clientWidth; if (w && Math.abs(w - seen) > 60) { seen = w; fitted && fit(); } render(); }); ro.observe(host);
  return { render, fit, zoom, stop, line, get drawing() { return !!chain; }, toPlan: (x, y) => at({ clientX: x, clientY: y }), center: () => [v.x + host.clientWidth * v.s / 2, v.y + host.clientHeight * v.s / 2] };
}
