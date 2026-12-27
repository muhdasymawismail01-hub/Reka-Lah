// Penyelaras: keadaan app, simpanan, undo, panel dan pembentangan.
import * as M from './model.js';
import { CATALOG, CATS, FINISHES, FLOORS, WALLCOLORS, BAYS, defOf, finishOf } from './catalog.js';
import { createPlan } from './plan.js';
import { createView, createThumbs } from './scene.js';
import { sheets, toSVG, toPDF } from './drawings.js';

const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KEY = 'interior3d:', store = { get: k => { try { return localStorage.getItem(KEY + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(KEY + k, v); return true; } catch { return false; } }, del: k => { try { localStorage.removeItem(KEY + k); } catch { /* storan disekat */ } }, all: () => { try { return Object.keys(localStorage).filter(k => k.startsWith(KEY + 'p:')).map(k => k.slice(KEY.length)); } catch { return []; } } };

let past = [], future = [], saved = '', warned = false, plan, view, pending = false;
const app = {
  p: null, sel: null, tool: 'pilih', view: 'pelan', issues: [],
  // semasa menyeret: lukis sahaja, tanpa simpan
  live() { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; app.issues = M.issues(app.p); paint(); }); },
  end() { app.commit(); },
  commit() {
    const now = JSON.stringify(app.p); if (now !== saved) { past.push(saved); if (past.length > 80) past.shift(); future = []; saved = now; persist(); } refresh();
  },
  select(s) { app.sel = s; paint(); panel(); quick(); },
  drag(id, x, y, free) { const it = app.p.items.find(i => i.id === id); if (!it) return; if (app.sel?.id !== id) { app.sel = { kind: 'item', id }; } const q = M.snapItem(app.p, it, x, y, free); it.x = q.x; it.y = q.y; it.rot = q.rot; app.live(); },
  setTool(t) { if (app.tool === 'dinding' && t !== 'dinding') plan.stop(); app.tool = t; tools(); hint(); plan.render(); },
  typed(v) { const i = $('len'); if (i) i.value = v; hint(); }, say,
};
function persist() { const ok = store.set('p:' + app.p.id, saved); store.set('last', app.p.id); store.set('t:' + app.p.id, String(Date.now())); if (!ok && !warned) { warned = true; say('Simpanan automatik tak tersedia di sini. Simpan fail projek dari menu Projek.', 6000); } }
function paint() { if (app.view === 'pelan') plan.render(); if (app.view === '3d') view?.update(app.p, app.sel?.kind === 'item' ? app.sel.id : null); }
function refresh() {
  app.issues = M.issues(app.p); const s = app.sel; if (s && s.kind !== 'room' && !app.p[{ item: 'items', wall: 'walls', open: 'openings' }[s.kind]].some(q => q.id === s.id)) app.sel = null; if (s?.kind === 'room' && !roomAt(s.at)) app.sel = null;
  $('projName').textContent = app.p.name; $('undo').disabled = !past.length; $('redo').disabled = !future.length; paint(); panel(); quick(); cams(); tools(); if (app.view === 'lukisan') drawSheets();
}
function open(p, fresh) { if (app.p && saved) persist(); app.p = p; app.sel = null; past = []; future = []; saved = JSON.stringify(p); if (fresh) persist(); store.set('last', p.id); document.body.classList.toggle('dark', p.light === 'malam'); app.setTool('pilih'); refresh(); }
function travel(from, to) { if (!from.length) return; to.push(saved); saved = from.pop(); app.p = JSON.parse(saved); persist(); plan.stop(); refresh(); }
const roomAt = q => M.rooms(app.p).find(r => M.inside(q, r.poly));
let toastT; function say(t, ms = 3200) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }

/* ---------- paparan ---------- */
function ready3d() { if (!view) try { view = createView($('three'), { select: id => app.select(id ? { kind: 'item', id } : null), drag: app.drag, end: app.end, mode: () => { tools(); hint(); } }); } catch (e) { console.error(e); view = null; say('3D perlukan WebGL. Cuba browser lain atau hidupkan "hardware acceleration".', 7000); } return view; }
function show(v) {
  if (v === '3d' && !ready3d()) return; if (app.tool !== 'pilih') app.setTool('pilih'); app.view = v; store.set('view', v); for (const [k, id] of [['pelan', 'plan'], ['3d', 'three'], ['lukisan', 'sheets']]) $(id).classList.toggle('on', k === v);
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-selected', b.dataset.view === v)); view?.setActive(v === '3d'); refresh(); hint();
}
function tools() {
  const b = (id, t, on) => `<button data-do="${id}"${on ? ' class="on"' : ''}>${t}</button>`, dark = app.p.light === 'malam';
  $('tools').innerHTML = app.view === 'pelan' ? [['pilih', 'Pilih'], ['dinding', 'Dinding'], ['pintu', 'Pintu'], ['tingkap', 'Tingkap']].map(([k, t]) => b('tool:' + k, t, app.tool === k)).join('') + '<i></i>' + b('fit', 'Muat skrin') + '<button data-do="in" aria-label="Zum masuk">+</button><button data-do="out" aria-label="Zum keluar">−</button>'
    : app.view === '3d' ? b('orbit', 'Dari luar', view?.mode === 'orbit') + b('jalan', 'Jalan dalam', view?.mode === 'jalan') + '<i></i>' + b('light', dark ? 'Siang' : 'Malam') + b('cam', 'Simpan sudut') + b('photo', 'Simpan gambar')
    : b('pdf', 'Muat turun PDF (A3)');
}
function hint() {
  const h = $('hint'); let t = '';
  if (app.view === 'pelan') { if (app.tool === 'dinding') t = plan?.drawing ? 'len' : 'Klik untuk mula melukis dinding.'; if (app.tool === 'pintu') t = 'Klik pada dinding untuk letak pintu.'; if (app.tool === 'tingkap') t = 'Klik pada dinding untuk letak tingkap.'; }
  if (app.view === '3d' && view?.mode === 'jalan' && !store.get('walked')) t = 'Klik lantai untuk berjalan, seret untuk melihat sekeliling. Kekunci WASD juga boleh.';
  if (t === 'len') { if (!$('len')) h.innerHTML = '<span>Klik titik seterusnya, atau taip panjang dalaman:</span><input id="len" inputmode="numeric" placeholder="mm" aria-label="Panjang dalaman dinding (mm)"><button id="lenGo">Lukis</button>'; } else h.textContent = t;
}
function cams() { $('cams').innerHTML = app.view !== '3d' ? '' : app.p.cams.map(c => `<button data-cam="${esc(c.id)}">${esc(c.name)}</button>`).join('') + (document.body.classList.contains('show') ? `${app.p.cams.length ? '<i></i>' : ''}<button data-do="orbit">Dari luar</button><button data-do="jalan">Jalan dalam</button><button data-do="light">${app.p.light === 'malam' ? 'Siang' : 'Malam'}</button><button data-do="exit">Tamat</button>` : app.p.cams.length ? '<button data-do="camEdit">Urus</button>' : ''); }
function quick() { const q = $('quick'), s = app.sel; q.hidden = app.view === 'lukisan' || !(s?.kind === 'item' || s?.kind === 'open' || s?.kind === 'wall'); if (!q.hidden) q.innerHTML = (s.kind === 'item' ? '<button data-do="rot">Pusing 90°</button><button data-do="dup">Salin</button>' : '') + '<button data-do="edit" class="nar">Ubah</button><button data-do="del" class="del">Buang</button>'; }
const today = () => new Date().toLocaleDateString('ms-MY', { day: '2-digit', month: '2-digit', year: 'numeric' });
function drawSheets() { const S = sheets(app.p, today()); $('sheets').innerHTML = S.length ? S.map(s => `<figure>${toSVG(s)}</figure>`).join('') : '<p>Belum ada lukisan. Lukis bilik di Pelan dahulu.</p>'; }

/* ---------- panel sifat ---------- */
const num = (id, l, v, x = '') => `<label>${l}<input id="${id}" type="number" inputmode="numeric" step="10" value="${v}" ${x}></label>`, txt = (id, l, v) => `<label>${l}<input id="${id}" value="${esc(v)}" maxlength="80"></label>`;
const swatch = (k, list, v) => `<div class="sw">${list.map(c => `<button data-${k}="${c.id}" class="${c.id === v ? 'on' : ''}" style="background:${c.wood ? `repeating-linear-gradient(90deg,${c.hex} 0 5px,color-mix(in srgb,${c.hex},#000 16%) 5px 7px)` : c.hex}" title="${c.name}" aria-label="${c.name}"></button>`).join('')}<input type="color" id="c-${k}" value="${finishOf(v || '#ffffff').hex}" title="Warna lain" aria-label="Warna lain"></div>`;
const wcs = WALLCOLORS.map(h => ({ id: h, hex: h, name: 'Cat ' + h }));
const on = {}; // pengendali input mengikut id
function panel() {
  const act = document.activeElement?.closest?.('#props') ? document.activeElement.id : null, top = $('props').scrollTop, { p, sel: s } = app; for (const k in on) delete on[k]; let h = '';
  if (s?.kind === 'item') h = itemPanel(p.items.find(i => i.id === s.id)); else if (s?.kind === 'wall') h = wallPanel(p.walls.find(i => i.id === s.id)); else if (s?.kind === 'open') h = openPanel(p.openings.find(i => i.id === s.id)); else if (s?.kind === 'room') h = roomPanel(roomAt(s.at)); else h = homePanel();
  $('props').innerHTML = '<button class="shut" data-shut>Tutup</button>' + h; $('props').scrollTop = top; if (act && $(act)) { $(act).focus({ preventScroll: true }); if ($(act).type === 'number') $(act).select(); }
}
const N = (v, lo, hi, d) => { const n = Math.round(+v); return v !== '' && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
function homePanel() {
  const { p } = app; on['h-name'] = v => p.name = v.trim() || p.name; on['h-client'] = v => p.client = v.trim();
  on['h-h'] = v => { const n = N(v, 1800, 6000, p.height); for (const i of p.items) if (defOf(i.type).z === 'top') i.z = Math.max(0, i.z + n - p.height); p.height = n; p.openings.forEach(o => M.clampOpening(p, o)); };
  return `<h2>Projek</h2><div class="stackd">${txt('h-name', 'Nama projek', p.name)}${txt('h-client', 'Nama client', p.client)}${num('h-h', 'Tinggi siling (mm)', p.height)}</div><h3>Warna dinding</h3>${swatch('wc', wcs, p.wallColor)}`
    + (app.issues.length ? `<h3>Perlu disemak (${app.issues.length})</h3>` + app.issues.slice(0, 12).map(i => `<button class="warn" data-issue="${esc(i.ids[0])}">${esc(i.msg)}</button>`).join('') : '') + `<p class="note">${p.walls.length ? 'Klik barang, dinding, pintu atau lantai untuk mengubahnya.' : 'Pilih "Dinding" di atas pelan untuk melukis bilik pertama.'}</p>`;
}
function roomPanel(r) { const { p } = app; on['r-name'] = v => M.setRoom(p, r, { name: v.trim() || r.name }); return `<h2>${esc(r.name)}</h2><div class="stackd">${txt('r-name', 'Nama bilik', r.name)}</div><p class="note">Luas ${(r.area / 1e6).toFixed(2)} m². Dinding: ${r.faces.map(f => `${f.label} ${f.len}`).join(', ')} mm.</p><h3>Lantai</h3><div class="fl">${FLOORS.map(f => `<button data-floor="${f.id}" class="${r.floor === f.id ? 'on' : ''}">${f.name}</button>`).join('')}</div>`; }
function wallPanel(w) {
  const { p } = app; on['w-len'] = v => { if (!M.setWallLength(p, w.id, N(v, 200, 50000, M.innerLen(p, w)))) say('Panjang itu menyebabkan dinding lain terlalu pendek.'); }; on['w-t'] = v => { w.t = N(v, 50, 500, w.t); };
  return `<h2>Dinding</h2><div class="g2">${num('w-len', 'Panjang dalaman', M.innerLen(p, w))}${num('w-t', 'Tebal', w.t)}</div><h3>Warna dinding ini</h3>${swatch('wone', wcs, w.color || p.wallColor)}${w.color ? '<p><button class="btn" data-do="wreset">Ikut warna projek</button></p>' : ''}<p class="note">Seret dinding untuk mengalihnya. Seret bulatan kuning untuk mengubah bucu.</p>`;
}
function openPanel(o) {
  const { p } = app, door = o.kind === 'door', f = M.allFaces(p).find(q => q.walls.includes(o.wall)), s = f && M.openingsOnFace(p, f).find(q => q.o === o)?.s, d = M.wallDir(p.walls.find(w => w.id === o.wall)), dir = f ? Math.sign(d[0] * f.d[0] + d[1] * f.d[1]) : 1, left = f ? Math.round(s - o.w / 2) : Math.round(o.pos - o.w / 2);
  on['o-w'] = v => { o.w = N(v, 300, 8000, o.w); M.clampOpening(p, o); }; on['o-h'] = v => { o.h = N(v, 300, p.height - o.sill, o.h); }; on['o-s'] = v => { o.sill = N(v, 0, p.height - 300, o.sill); M.clampOpening(p, o); }; on['o-l'] = v => { o.pos += dir * (N(v, 0, 50000, left) - left); M.clampOpening(p, o); };
  return `<h2>${door ? 'Pintu' : 'Tingkap'}</h2><div class="g2">${num('o-w', 'Lebar', o.w)}${num('o-h', 'Tinggi', o.h)}${door ? '' : num('o-s', 'Dari lantai', o.sill)}${num('o-l', f ? `Dari kiri dinding ${f.label}` : 'Dari hujung dinding', left)}</div>${door ? '<h3>Arah buka</h3><div class="row"><button class="btn" data-do="flip">Tukar engsel</button><button class="btn" data-do="swing">Buka ke sebelah lain</button></div>' : ''}`;
}
function itemPanel(it) {
  const { p } = app, g = M.wallGaps(p, it), cab = !!it.bays, bad = app.issues.filter(i => i.ids.includes(it.id)); on['i-name'] = v => it.name = v.trim() || it.name; on['i-note'] = v => it.note = v.trim().slice(0, 300);
  // tukar saiz tetapi kekalkan bahagian belakang pada dinding
  for (const k of ['w', 'h', 'd']) on['i-' + k] = v => { const old = it.d; it[k] = N(v, 10, k === 'h' ? 6000 : 12000, it[k]); if (k === 'd') { const [x, y] = M.toWorld(it, 0, (it.d - old) / 2); it.x = Math.round(x); it.y = Math.round(y); } if (k === 'h' && defOf(it.type).z === 'top') it.z = Math.max(0, p.height - it.h); };
  on['i-z'] = v => it.z = N(v, 0, 6000, it.z); on['i-rot'] = v => it.rot = (N(v, -360, 720, it.rot) + 360) % 360; g.forEach((q, i) => on['i-g' + i] = v => { const k = N(v, 0, 50000, q.gap) - q.gap; it.x = Math.round(it.x + q.f.n[0] * k); it.y = Math.round(it.y + q.f.n[1] * k); });
  let bays = ''; if (cab) {
    const W = M.bayWidths(it); on['i-kick'] = v => it.kick = N(v, 0, Math.min(500, it.h - 100), it.kick); on['i-top'] = v => it.top = N(v, 0, 200, it.top);
    bays = `<h3>Bahagian kabinet (kiri ke kanan)</h3>` + it.bays.map((b, i) => { const t = BAYS[b.k]; on[`b-k${i}`] = v => { b.k = v; b.n = Math.max(1, b.n); if (!BAYS[v].m) b.m = 0; else if (!b.m) b.m = 1; }; on[`b-n${i}`] = v => b.n = N(v, 0, 12, b.n); on[`b-m${i}`] = v => b.m = N(v, 0, 12, b.m); on[`b-w${i}`] = v => b.w = v === '' ? 0 : N(v, 100, 6000, b.w);
      return `<div class="bay"><header><b>${i + 1}</b><select id="b-k${i}" aria-label="Jenis bahagian ${i + 1}">${Object.entries(BAYS).map(([k, q]) => `<option value="${k}"${k === b.k ? ' selected' : ''}>${q.name}</option>`).join('')}</select>${it.bays.length > 1 ? `<button data-baydel="${i}" class="del" aria-label="Buang bahagian ${i + 1}">Buang</button>` : ''}</header><div class="g3"><label>Lebar<input id="b-w${i}" type="number" inputmode="numeric" placeholder="${W[i]}" value="${b.w || ''}"></label>${num(`b-n${i}`, t.n, b.n, 'min="0" max="12" step="1"').replace('step="10" ', '')}${t.m ? num(`b-m${i}`, t.m, b.m, 'min="0" max="12" step="1"').replace('step="10" ', '') : ''}</div></div>`; }).join('')
      + `<button class="btn" data-do="bayadd">Tambah bahagian</button><p class="note">Kosongkan lebar untuk bahagi sama rata.</p><div class="g2" style="margin-top:10px">${num('i-kick', 'Tinggi kaki', it.kick)}${num('i-top', 'Tebal kepak atas', it.top)}</div>`;
  }
  return `<h2>${esc(it.name)}</h2>${bad.map(i => `<p class="note" style="color:var(--bad)">${esc(i.msg)}</p>`).join('')}<div class="g3">${num('i-w', 'Lebar', it.w)}${num('i-h', 'Tinggi', it.h)}${num('i-d', 'Dalam', it.d)}${num('i-z', 'Dari lantai', it.z)}${num('i-rot', 'Pusing °', it.rot, 'step="1"').replace('step="10" ', '')}</div>
  <h3>Kemasan</h3>${swatch('fin', FINISHES, it.color)}<p class="note">${esc(finishOf(it.color).name)}</p>${bays}${g.length ? `<h3>Jarak ke dinding (mm)</h3><div class="g2">${g.map((q, i) => num('i-g' + i, 'Dinding ' + q.f.label, Math.max(0, q.gap))).join('')}</div>` : ''}<h3>Untuk tukang</h3><div class="stackd">${txt('i-name', 'Nama pada lukisan', it.name)}<label>Nota<textarea id="i-note" maxlength="300" placeholder="Contoh: laminate matt, engsel soft-close">${esc(it.note)}</textarea></label></div>`;
}
$('props').addEventListener('change', e => { const t = e.target; if (t.type === 'color') { colour(t.id.slice(2), t.value); return; } const f = on[t.id]; if (f) { f(t.value); setTimeout(() => app.commit()); } });
$('props').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); });
function colour(k, v) { const { p, sel } = app; if (k === 'wc') p.wallColor = v; if (k === 'wone') p.walls.find(w => w.id === sel.id).color = v; if (k === 'fin') p.items.find(i => i.id === sel.id).color = v; app.commit(); }

/* ---------- tindakan ---------- */
function addItem(type, at) {
  if (app.view === 'lukisan') show('pelan'); const { p } = app, R = M.rooms(p), r = (app.sel?.kind === 'room' && roomAt(app.sel.at)) || R[0], it = M.newItem(p, type, 0, 0); let q = at || (r ? r.c : plan.center().map(Math.round));
  if (!at) { // cari tempat kosong: sepanjang dinding untuk barang dinding, sekitar tengah untuk yang lain
    const def = defOf(type), T = []; if (def.wall && r) for (const f of r.faces) for (let s = it.w / 2; s <= f.len - it.w / 2; s += 200) T.push([f.p[0] + f.d[0] * s + f.n[0] * it.d / 2, f.p[1] + f.d[1] * s + f.n[1] * it.d / 2]); else for (let i = 0; i < 90; i++) { const a = i * 2.4, k = 190 * Math.sqrt(i); T.push([q[0] + Math.cos(a) * k, q[1] + Math.sin(a) * k]); }
    const test = M.clone(p); test.items.push(it); for (const c of T) { if (r && !M.inside(c, r.inner)) continue; const z = M.snapItem(p, it, ...c); Object.assign(it, { x: z.x, y: z.y, rot: z.rot }); if (!M.issues(test).some(i => i.ids.includes(it.id))) { q = [z.x, z.y]; break; } }
  }
  const z = M.snapItem(p, it, ...q); Object.assign(it, { x: z.x, y: z.y, rot: z.rot }); p.items.push(it); app.sel = { kind: 'item', id: it.id }; sheet(null); app.commit();
}
async function save(filename, data, type) {
  filename = filename.replace(/[^\w .()-]+/g, '-'); const blob = data instanceof Blob ? data : new Blob([data], { type });
  if (window.claude?.use) { say('Menyediakan fail…'); const d = await window.claude.use('downloads'); if (!d) return say('Muat turun tak tersedia dalam paparan ini. Buka app ini terus di claude.ai.', 6000); try { await d.save({ filename, data: blob }); say('Fail disimpan.'); } catch (e) { say(e?.code === 'declined' ? 'Simpanan dibatalkan.' : 'Fail tak dapat disimpan: ' + (e?.message || e?.code), 6000); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); say('Fail disimpan.');
}
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('gagal memuat ' + src)); document.head.append(s); });
async function pdf() { const S = sheets(app.p, today()); if (!S.length) return say('Lukis bilik dahulu.'); try { if (!window.jspdf) await script('./vendor/jspdf.umd.min.js'); await save(app.p.name + ' - lukisan.pdf', toPDF(S, window.jspdf.jsPDF).output('blob')); } catch (e) { say('PDF gagal: ' + e.message, 6000); } }
function present(onNow) {
  if (onNow && !ready3d()) return; document.body.classList.toggle('show', onNow); $('showName').textContent = app.p.name; $('showClient').textContent = app.p.client ? 'Untuk ' + app.p.client : ''; app.sel = null; sheet(null);
  if (onNow) { show('3d'); view.setClean(true); camAt = 0; if (app.p.cams[0]) setTimeout(() => view.goCam(app.p.cams[0]), 60); else setTimeout(() => view.setMode('orbit'), 60); document.documentElement.requestFullscreen?.().catch(() => {}); } else { view?.setClean(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); refresh(); }
}
let camAt = 0; const nextCam = d => { const C = app.p.cams; if (!C.length) return; camAt = (camAt + d + C.length) % C.length; view.goCam(C[camAt]); };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('show')) present(false); });
function remove() { const { p, sel } = app; if (!sel || sel.kind === 'room') return; if (sel.kind === 'item') p.items = p.items.filter(i => i.id !== sel.id); if (sel.kind === 'open') p.openings = p.openings.filter(i => i.id !== sel.id); if (sel.kind === 'wall') M.removeWall(p, sel.id); app.sel = null; app.commit(); }
const cur = () => { const { p, sel } = app; return sel && (sel.kind === 'item' ? p.items : sel.kind === 'open' ? p.openings : p.walls).find(i => i.id === sel.id); };
const DO = {
  fit: () => plan.fit(), in: () => plan.zoom(.8), out: () => plan.zoom(1.25), pdf, orbit: () => view.setMode('orbit') ?? view.frame(), jalan: () => view.setMode('jalan'), exit: () => present(false),
  light() { app.p.light = app.p.light === 'malam' ? 'siang' : 'malam'; document.body.classList.toggle('dark', app.p.light === 'malam'); app.commit(); },
  cam() { const c = { id: M.uid(), name: 'Sudut ' + (app.p.cams.length + 1), ...view.getCam() }; app.p.cams.push(c); app.commit(); camDialog(); },
  camEdit: camDialog, async photo() { try { await save(app.p.name + ' - 3D.png', await view.photo()); } catch (e) { say(e.message); } },
  rot() { const it = cur(); it.rot = (it.rot + 90) % 360; app.commit(); }, dup() { const it = cur(), n = { ...M.clone(it), id: M.uid() }, along = M.toWorld(it, it.w, 0); n.x = Math.round(along[0]); n.y = Math.round(along[1]); const t = M.clone(app.p); t.items.push(n); if (M.issues(t).some(i => i.ids.includes(n.id))) { const b = M.toWorld(it, -it.w, 0), m = { ...n, x: Math.round(b[0]), y: Math.round(b[1]) }; t.items[t.items.length - 1] = m; if (!M.issues(t).some(i => i.ids.includes(n.id))) Object.assign(n, m); } app.p.items.push(n); app.sel = { kind: 'item', id: n.id }; app.commit(); },
  del: remove, edit: () => sheet('props'), flip() { const o = cur(); o.flip = !o.flip; app.commit(); }, swing() { const o = cur(); o.swing = !o.swing; app.commit(); }, wreset() { delete cur().color; app.commit(); }, bayadd() { cur().bays.push({ k: 'pintu', n: 1, m: 1, w: 0 }); app.commit(); },
};
function sheet(id) { for (const k of ['cat', 'props']) $(k).classList.toggle('open', k === id); }
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
  if (D.view) return show(D.view); if (D.do) { if (D.do.startsWith('tool:')) return app.setTool(D.do.slice(5)); return DO[D.do]?.(); } if ('shut' in D) return sheet(null); if (D.sheet) return sheet($(D.sheet).classList.contains('open') ? null : D.sheet);
  if (D.cam) { const i = app.p.cams.findIndex(c => c.id === D.cam); camAt = i; return view.goCam(app.p.cams[i]); } if (D.fin) return colour('fin', D.fin); if (D.wc) return colour('wc', D.wc); if (D.wone) return colour('wone', D.wone);
  if (D.floor) { M.setRoom(app.p, roomAt(app.sel.at), { floor: D.floor }); return app.commit(); } if (D.issue) return app.select({ kind: 'item', id: D.issue }); if (D.baydel) { cur().bays.splice(+D.baydel, 1); return app.commit(); } if (D.add && !justDragged) return addItem(D.add); if (b.id === 'lenGo') { plan.line(+$('len').value); hint(); }
});
$('undo').onclick = () => travel(past, future); $('redo').onclick = () => travel(future, past); $('present').onclick = () => present(true);
$('hint').addEventListener('keydown', e => { if (e.target.id === 'len' && e.key === 'Enter') { plan.line(+e.target.value); e.target.value = ''; } });
$('plan').addEventListener('pointerup', () => setTimeout(hint)); $('three').addEventListener('pointerup', () => { if (view?.mode === 'jalan' && !store.get('walked')) { store.set('walked', '1'); setTimeout(hint, 4000); } });
addEventListener('keydown', e => {
  if ($('dlg').open) return; const showing = document.body.classList.contains('show'); if (showing) { if (e.key === 'Escape') present(false); if (e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); nextCam(1); } if (e.key === 'PageUp') { e.preventDefault(); nextCam(-1); } return; }
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (c && k === 'z') { e.preventDefault(); return e.shiftKey ? travel(future, past) : travel(past, future); } if (c && k === 'y') { e.preventDefault(); return travel(future, past); } if (c && k === 'd' && app.sel?.kind === 'item') { e.preventDefault(); return DO.dup(); } if (c) return;
  if (e.key === 'Escape') { if (plan.drawing) { plan.stop(); hint(); } else if (app.tool !== 'pilih') app.setTool('pilih'); else app.select(null); } if (app.view === 'lukisan') return; if (e.key === 'Delete' || (e.key === 'Backspace' && app.tool === 'pilih')) remove(); if (k === 'r' && app.sel?.kind === 'item') DO.rot();
  if (e.key.startsWith('Arrow') && app.sel?.kind === 'item' && !(app.view === '3d' && view?.mode === 'jalan')) { e.preventDefault(); const it = cur(), s = e.shiftKey ? 100 : 10; it.x += s * ((k === 'arrowright') - (k === 'arrowleft')); it.y += s * ((k === 'arrowdown') - (k === 'arrowup')); app.commit(); }
});

/* ---------- dialog ---------- */
const dlg = $('dlg'); dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
function camDialog() { const C = app.p.cams; dlg.innerHTML = `<h2>Sudut kamera</h2><p class="note">Semasa membentang, tekan butang sudut atau Page Down untuk ke sudut seterusnya.</p>${C.map((c, i) => `<div class="pl"><label>Nama<input data-cn="${i}" value="${esc(c.name)}" maxlength="60"></label><button class="del" data-cd="${i}">Buang</button></div>`).join('')}<p><button class="btn pri" data-close>Siap</button></p>`; if (!dlg.open) dlg.showModal(); if (!C.length) dlg.close(); }
function projDialog() {
  const L = store.all().map(k => { try { const q = JSON.parse(store.get(k)); return { id: q.id, name: q.name, client: q.client, t: +store.get('t:' + q.id) || 0 }; } catch { return null; } }).filter(Boolean).sort((a, b) => b.t - a.t);
  dlg.innerHTML = `<h2>Projek</h2><h3 style="margin-top:0">Bilik baru</h3><div class="stackd"><label>Nama projek<input id="n-name" value="Projek baru" maxlength="80"></label><div class="g3">${num('n-w', 'Lebar', 4000)}${num('n-d', 'Panjang', 3500)}${num('n-h', 'Tinggi siling', 2700)}</div><div class="row"><button class="btn pri" data-new="rect">Buat bilik</button><button class="btn" data-new="blank">Lukis dinding sendiri</button></div></div>
  <h3>Simpanan dalam browser ini</h3>${L.map(q => `<div class="pl"><button data-open-p="${esc(q.id)}">${esc(q.name)}${q.id === app.p.id ? ' (sedang dibuka)' : ''}<small>${esc(q.client || 'Tiada nama client')}${q.t ? ' · ' + new Date(q.t).toLocaleString('ms-MY', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</small></button>${q.id === app.p.id ? '' : `<button class="del" data-del-p="${esc(q.id)}">Buang</button>`}</div>`).join('') || '<p class="note">Tiada.</p>'}
  <h3>Fail projek</h3><div class="row"><button class="btn" data-exp>Simpan fail projek</button><button class="btn" data-imp>Buka fail projek</button><button class="btn" data-sample>Buka contoh</button></div><p class="note">Simpan fail projek untuk salinan selamat, atau untuk buka di komputer lain.</p><input type="file" id="file" accept=".json,application/json" hidden><p><button class="btn" data-close>Tutup</button></p>`; if (!dlg.open) dlg.showModal();
}
$('projBtn').onclick = projDialog;
dlg.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
  if ('close' in D) dlg.close(); if (D.cd) { app.p.cams.splice(+D.cd, 1); app.commit(); camDialog(); }
  if (D.new) { const name = $('n-name').value.trim() || 'Projek baru', h = N($('n-h').value, 1800, 6000, 2700); if (D.new === 'rect') open(M.rectProject(name, N($('n-w').value, 500, 50000, 4000), N($('n-d').value, 500, 50000, 3500), h), true); else { const q = M.emptyProject(name); q.height = h; open(q, true); } dlg.close(); show('pelan'); if (D.new === 'blank') app.setTool('dinding'); }
  if (D.openP) { try { open(M.parseProject(store.get('p:' + D.openP))); dlg.close(); } catch (x) { say(x.message); } }
  if (D.delP) { if (b.textContent !== 'Pasti buang?') { b.textContent = 'Pasti buang?'; return; } store.del('p:' + D.delP); store.del('t:' + D.delP); projDialog(); }
  if ('exp' in D) save(app.p.name + '.json', JSON.stringify(app.p, null, 1), 'application/json'); if ('imp' in D) $('file').click(); if ('sample' in D) { open(M.sampleProject(), true); dlg.close(); }
});
dlg.addEventListener('change', async e => { const t = e.target; if (t.dataset.cn) { app.p.cams[+t.dataset.cn].name = t.value.trim() || 'Sudut'; app.commit(); } if (t.id === 'file' && t.files[0]) try { const q = M.parseProject(await t.files[0].text()); if (store.get('p:' + q.id)) q.id = M.uid(); open(q, true); dlg.close(); say('Projek dibuka.'); } catch (x) { say(x.message, 5000); } });

/* ---------- katalog ---------- */
let justDragged = false; const thumbs = {}; let thumb, io;
function catalog() {
  const q = $('find').value.trim().toLowerCase(), c = $('cats').value, L = CATALOG.filter(d => (!c || d.cat === c) && (d.name + ' ' + d.cat).toLowerCase().includes(q)); io?.disconnect();
  $('list').innerHTML = CATS.map(k => { const I = L.filter(d => d.cat === k); return I.length ? `<h3>${k}</h3><div class="cards">${I.map(d => `<button class="card" data-add="${d.id}">${thumbs[d.id] ? `<img src="${thumbs[d.id]}" alt="" draggable="false">` : '<i></i>'}<span>${d.name}</span><small>${d.w} × ${d.d}</small></button>`).join('')}</div>` : ''; }).join('') || '<p class="note">Tiada perabot dengan nama itu.</p>';
  io = new IntersectionObserver(E => E.forEach(x => { if (x.isIntersecting) { io.unobserve(x.target); queue.push(x.target); pump(); } }), { root: $('list'), rootMargin: '300px' }); document.querySelectorAll('.card i').forEach(i => io.observe(i));
}
const queue = []; let busy = false; function pump() { if (busy || !queue.length) return; busy = true; setTimeout(() => { busy = false; const i = queue.shift(), id = i.parentNode?.dataset.add; if (i.isConnected && id) try { thumb ??= createThumbs(); thumbs[id] ??= thumb(id); const m = new Image(); m.src = thumbs[id]; m.alt = ''; m.draggable = false; i.replaceWith(m); } catch (e) { console.error(e); queue.length = 0; return; } pump(); }, 12); }
$('cats').innerHTML = '<option value="">Semua kategori</option>' + CATS.map(c => `<option>${c}</option>`).join(''); $('find').oninput = $('cats').onchange = catalog;
// seret kad terus ke pelan atau 3D (tetikus sahaja; di skrin sentuh, ketik)
$('list').addEventListener('pointerdown', e => {
  const c = e.target.closest('.card'); justDragged = false; if (!c || e.pointerType === 'touch' || e.button) return; const x = e.clientX, y = e.clientY; let g = null;
  const mv = m => { if (!g && Math.hypot(m.clientX - x, m.clientY - y) > 8) { g = c.cloneNode(true); g.style.cssText = 'position:fixed;width:110px;pointer-events:none;opacity:.85;z-index:30'; g.removeAttribute('data-add'); document.body.append(g); } if (g) { g.style.left = m.clientX - 55 + 'px'; g.style.top = m.clientY - 45 + 'px'; } };
  const end = m => { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (!g) return; g.remove(); justDragged = true; setTimeout(() => justDragged = false); const r = $('stage').getBoundingClientRect(); if (m.type === 'pointerup' && m.clientX > r.left && m.clientX < r.right && m.clientY > r.top && m.clientY < r.bottom && app.view !== 'lukisan') { const q = app.view === '3d' ? view.toPlan(m.clientX, m.clientY) : plan.toPlan(m.clientX, m.clientY); if (q) addItem(c.dataset.add, q); } };
  addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
});

/* ---------- mula ---------- */
function start(d) {
  let p; for (const t of [d?.p, store.get('p:' + store.get('last'))]) if (!p && t) try { p = M.parseProject(t); } catch { /* cuba sumber seterusnya */ }
  app.p = p || M.sampleProject(); plan = createPlan($('plan'), app); $('load').remove(); open(app.p, !p); const v = d?.view || store.get('view'); show(['pelan', '3d', 'lukisan'].includes(v) ? v : '3d'); catalog();
}
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ p: saved, view: app.view })); hot?.ready ? hot.ready(start) : start(hot?.data);
