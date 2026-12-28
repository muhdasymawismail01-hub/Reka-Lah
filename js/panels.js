// Panel sifat di kanan. Setiap medan mendaftar pengendalinya dalam `setters` mengikut id semasa HTML dibina.
import * as M from './model.js';
import { $, esc, say } from './dom.js';
import { t } from './i18n.js';
import { FINISHES, FLOORS, WALLCOLORS, BAYS, defOf, finishOf, legOf, nameOf } from './catalog.js';
import { app, commit, selected } from './state.js';
import { DOORS, doorStyle, isDoor, oneSided } from './doors.js';
import { len, area, unitName, UNITS, getUnit, fieldAttrs, readField, stepField } from './units.js';
import { STYLES, styleOf } from './styles.js';
import { wiring } from './wiring-host.js';
import { pipes } from './pipe-host.js';

const setters = {};
const COLOURS = WALLCOLORS.map(h => ({ id: h, hex: h, name: 'Cat ' + h }));

/* ---------- medan ---------- */
export function numberField(id, label, value, set, attrs = '') {
  if (set) setters[id] = set;
  return `<label>${label}<input id="${id}" type="number" inputmode="numeric" value="${value}" ${attrs}></label>`;
}
// Ukuran: dipapar dan ditaip dalam unit pilihan, `set` sentiasa menerima mm.
export function lengthField(id, label, mm, set, attrs = '') {
  if (set) setters[id] = set;
  return `<label>${label}<input id="${id}" ${fieldAttrs(mm)} ${attrs}></label>`;
}
function textField(id, label, value, set) {
  setters[id] = set;
  return `<label>${label}<input id="${id}" value="${esc(value)}" maxlength="80"></label>`;
}
// Bulat dan dalam had; nilai lama kalau kosong atau bukan nombor.
export function limit(v, lo, hi, old) {
  const n = Math.round(+v);
  return v !== '' && Number.isFinite(n) ? M.clamp(n, lo, hi) : old;
}
// Nama lalai dipapar ikut bahasa tetapi disimpan dalam BM; teks terjemahan yang tidak diubah tidak disimpan.
export function typedName(v, old) {
  v = v.trim();
  return !v || v === nameOf(old) ? old : v;
}
const woodGrain = hex => `repeating-linear-gradient(90deg,${hex} 0 5px,color-mix(in srgb,${hex},#000 16%) 5px 7px)`;
// Gambar bahan ditulis sekali sebagai kelas CSS, kemudian diguna oleh semua butang.
const drawn = new Set();
export function picClass(id) {
  const url = !drawn.has(id) && M.picOf(id);
  if (url) {
    drawn.add(id);
    document.head.append(Object.assign(document.createElement('style'), { textContent: `.pic-${id}{background-image:url(${url})!important}` }));
  }
  return 'pic pic-' + id;
}
const swatch = (kind, value) => c => {
  const name = esc(nameOf(c.name)), look = c.wood ? woodGrain(c.hex) : c.hex;
  return `<button data-${kind}="${c.id}" class="${c.id === value ? 'on ' : ''}${M.matOf(c.id) ? picClass(c.id) : ''}" `
    + `style="background:${look}" title="${name}" aria-label="${name}"></button>`;
};
// Bahan sendiri yang sesuai, dengan butang untuk menambah.
function ownMats(kind, value) {
  const { mats = [] } = app.p;
  return `<h4>${t('Bahan sendiri')}</h4><div class="sw">${mats.map(swatch(kind, value)).join('')}`
    + `<button class="btn" data-do="mats">${mats.length ? t('Urus bahan') : t('Tambah gambar bahan')}</button></div>`;
}
function swatches(kind, list, value) {
  const other = t('Warna lain');
  return `<div class="sw">${list.map(swatch(kind, value)).join('')}`
    + `<input type="color" id="c-${kind}" value="${finishOf(value).hex}" title="${other}" aria-label="${other}"></div>`;
}
const choices = (key, list, isOn) =>
  `<div class="fl">${list.map(c => `<button data-${key}="${c.id}" class="${isOn(c) ? 'on' : ''}">${t(c.name)}</button>`).join('')}</div>`;
const h3 = text => `<h3>${text}</h3>`;
const note = text => `<p class="note">${text}</p>`;
const grid = (n, ...fields) => `<div class="g${n}">${fields.join('')}</div>`;
const stack = (...fields) => `<div class="stackd">${fields.join('')}</div>`;

/* ---------- projek, bilik, dinding, bukaan ---------- */
function setCeiling(v) {
  const { p } = app, h = limit(v, 1800, 6000, p.height);
  for (const i of p.items) if (defOf(i.type).z === 'top') i.z = Math.max(0, i.z + h - p.height); // lampu siling mengikut siling
  p.height = h;
  p.openings.forEach(o => M.clampOpening(p, o));
}
function warnings() {
  const list = app.issues;
  if (!list.length) return '';
  const one = i => `<button class="warn" data-issue="${esc(i.ids[0])}">${esc(i.msg)}</button>`;
  return h3(t('Perlu disemak ({0})', list.length)) + list.slice(0, 12).map(one).join('');
}
function projectPanel() {
  const { p } = app;
  const tip = p.walls.length ? t('Klik barang, dinding, pintu atau lantai untuk mengubahnya.')
    : t('Pilih "Dinding" di atas pelan untuk melukis bilik pertama.');
  return `<h2>${t('Projek')}</h2>` + stack(
    textField('h-name', t('Nama projek'), nameOf(p.name), v => { p.name = typedName(v, p.name); }),
    textField('h-client', t('Nama client'), nameOf(p.client), v => { p.client = v.trim() && typedName(v, p.client); }),
    lengthField('h-h', t('Tinggi siling ({0})', unitName()), p.height, setCeiling),
  ) + h3(t('Unit ukuran')) + choices('unit', UNITS.map(id => ({ id, name: unitName(id) })), u => u.id === getUnit())
    + note(t('Lukisan tukang kekal dalam mm.')) + h3(t('Warna dinding')) + swatches('wc', COLOURS, p.wallColor) + warnings() + note(tip);
}
function roomPanel(r) {
  const walls = r.faces.map(f => `${f.label} ${len(f.len)}`).join(', ');
  return `<h2>${esc(nameOf(r.name))}</h2>`
    + stack(textField('r-name', t('Nama bilik'), nameOf(r.name), v => M.setRoom(app.p, r, { name: typedName(v, r.name) })))
    + note(esc(t('Luas {0}. Dinding ({1}): {2}.', area(r.area, 2), unitName(), walls)))
    + h3(t('Lantai')) + choices('floor', FLOORS, f => f.id === r.floor) + ownMats('floor', r.floor) + floorTileFields(r) + ceilingFields(r);
}
function floorTileFields(r) {
  const g = M.floorTiles(r); if (!g) return '';
  const set = (key, v) => M.setRoom(app.p, r, { tile: { ...g.tile, [key]: v } });
  return h3(t('Susunan jubin')) + grid(2,
    lengthField('r-tw', t('Lebar jubin'), g.tile.w, v => set('w', limit(v, 50, 3000, g.tile.w))),
    lengthField('r-tt', t('Panjang jubin'), g.tile.t, v => set('t', limit(v, 50, 3000, g.tile.t))),
  ) + '<p></p>' + choices('tile', M.STARTS, s => s.id === g.tile.start) + tileCount(g);
}
const tileCount = ({ full, cut, order }) => note(t('{0} keping penuh, {1} dipotong. Beli {2} (termasuk 10% lebih).', full, cut, order));
// Tukar siling dan bawa lampu siling dalam bilik itu bersama-sama.
export function setCeil(r, change) {
  const { p } = app, now = M.ceilingOf(p, r), lamps = p.items.filter(i => defOf(i.type).z === 'top' && M.inside([i.x, i.y], r.poly));
  const was = lamps.map(i => M.ceilingAt(p, [i.x, i.y])), { k, drop, band, cove } = { ...now, ...r.ceil, ...change };
  M.setRoom(p, r, { ceil: M.readCeil({ k, drop: drop || undefined, band, cove }) });
  lamps.forEach((i, n) => { i.z = Math.max(0, i.z + M.ceilingAt(p, [i.x, i.y]) - was[n]); });
}
function ceilingFields(r) {
  const c = r.ceil || { k: 'rata' }, real = M.ceilingOf(app.p, r), ring = c.k === 'kotak';
  const cove = [{ id: '1', name: 'Ada' }, { id: '0', name: 'Tiada' }];
  const sizes = c.k === 'rata' ? '' : '<p></p>' + grid(2,
    lengthField('r-cd', t('Turun dari siling asal'), c.drop, v => setCeil(r, { drop: limit(v, 50, 1000, c.drop) })),
    ring ? lengthField('r-cb', t('Lebar tepi'), c.band, v => setCeil(r, { band: limit(v, 150, 3000, c.band) })) : '');
  const light = ring ? h3(t('Lampu tersorok')) + choices('cove', cove, q => q.id === String(+c.cove)) : '';
  return h3(t('Siling')) + choices('ceil', M.CEILINGS, q => q.id === c.k) + sizes + light
    + (ring && !real.hole ? note(t('Bilik ini terlalu sempit untuk lebar tepi itu, jadi seluruh siling diturunkan.')) : '');
}
// Kemasan satu muka dinding. Butang membawa huruf dinding supaya dua sisi dinding yang dikongsi boleh berbeza.
function skinFields(f) {
  const { p } = app, s = M.faceSkin(p, f), L = f.label, set = (key, v) => M.setSkin(p, f, { ...s, [key]: v });
  const kinds = [{ id: L + ':', name: 'Cat sahaja' }, ...Object.entries(M.SKINS).map(([id, k]) => ({ id: `${L}:${id}`, name: k.name }))];
  const title = h3(t('Kemasan dinding {0} ({1})', L, esc(nameOf(f.room.name)))) + choices('skin', kinds, k => k.id === `${L}:${s?.k || ''}`);
  if (!s) return title;
  const tiled = M.SKINS[s.k].tiled, W = { panel: 'Lebar jalur', wainscot: 'Lebar petak' }[s.k] || 'Lebar jubin';
  const fields = [
    lengthField(`s-h${L}`, t('Tinggi'), s.h || '', v => set('h', v === '' ? 0 : limit(v, 100, 6000, s.h)), `placeholder="${t('Penuh')}"`),
    s.k === 'kertas' ? '' : lengthField(`s-w${L}`, t(W), s.w, v => set('w', limit(v, 20, 3000, s.w))),
    tiled ? lengthField(`s-t${L}`, t('Tinggi jubin'), s.t, v => set('t', limit(v, 20, 3000, s.t))) : '',
  ];
  const colours = `<div data-face="${L}">${swatches('skc', FINISHES, s.color).replace('id="c-skc"', `id="c-skc" data-face-in="${L}"`)}${ownMats('skc', s.color)}</div>`;
  const start = tiled ? '<p></p>' + choices('skstart', M.STARTS.map(q => ({ ...q, id: `${L}:${q.id}` })), q => q.id === `${L}:${s.start}`) : '';
  return title + '<p></p>' + grid(tiled ? 3 : 2, ...fields) + '<p></p>' + colours + start + (tiled ? tileCount(M.wallTiles(p, f)) : '');
}
const faceBy = label => M.allFaces(app.p).find(f => f.label === label);
export function setSkinKind(v) {
  const [label, k] = v.split(':');
  M.setSkin(app.p, faceBy(label), k ? M.readSkin({ k }) : null);
  commit();
}
export function setFloor(floor) {
  const r = selected('room'), own = M.matOf(floor) || M.matOf(r.floor); // saiz jubin ikut bahan baru
  M.setRoom(app.p, r, own ? { floor, tile: undefined } : { floor });
  commit();
}
export function changeSkin(label, change) {
  const f = faceBy(label), s = M.faceSkin(app.p, f);
  const m = change.color && M.SKINS[s?.k]?.tiled && M.matOf(change.color); // jubin sendiri membawa saiznya
  if (s) M.setSkin(app.p, f, { ...s, ...change, ...(m && { w: m.w, t: m.t }) });
  commit();
}
function wallPanel(w) {
  const { p } = app, inner = M.innerLen(p, w), faces = M.allFaces(p).filter(f => f.walls.includes(w.id));
  const setLength = v => {
    if (!M.follow(p, () => M.setWallLength(p, w.id, limit(v, 200, 50000, inner)))) say(t('Panjang itu menyebabkan dinding lain terlalu pendek.'));
  };
  return `<h2>${t('Dinding')}</h2>` + grid(2,
    lengthField('w-len', t('Panjang dalaman'), inner, setLength),
    lengthField('w-t', t('Tebal'), w.t, v => M.follow(p, () => { w.t = limit(v, 50, 500, w.t); })),
  ) + h3(t('Warna dinding ini')) + swatches('wone', COLOURS, w.color || p.wallColor)
    + (w.color ? `<p><button class="btn" data-do="wreset">${t('Ikut warna projek')}</button></p>` : '')
    + faces.map(skinFields).join('') + h3(t('Rekod gambar tapak')) + `<div class="row">${faces.map(f => `<button class="btn" data-shots="${f.label}">${t('Dinding {0}', f.label)}</button>`).join('')}</div>`
    + note(t('Seret dinding untuk mengalihnya. Seret bulatan kuning untuk mengubah bucu.'));
}
const problems = id => app.issues.filter(i => i.ids.includes(id)).map(i => `<p class="note" style="color:var(--bad)">${esc(i.msg)}</p>`).join('');
function doorFields(o) {
  const style = doorStyle(o), folds = style === 'lipat', act = (name, label) => `<button class="btn" data-do="${name}">${label}</button>`;
  const hinge = style === 'ayun' || (folds && oneSided(o)) ? act('flip', t('Tukar engsel')) : '';
  const side = style === 'ayun' || folds ? act('swing', t('Buka ke sebelah lain')) : '';
  return h3(t('Jenis pintu')) + choices('door', DOORS, d => d.id === style) + (side && h3(t('Arah buka')) + `<div class="row">${hinge}${side}</div>`);
}
function openingPanel(o) {
  const { p } = app, door = isDoor(o), face = M.allFaces(p).find(f => f.walls.includes(o.wall)), clamp = () => M.clampOpening(p, o);
  // jarak diukur dari kiri dinding seperti dilihat dari dalam bilik; arah dinding boleh bertentangan
  const s = face ? M.openingsOnFace(p, face).find(q => q.o === o).s : o.pos, left = Math.round(s - o.w / 2);
  const dir = face ? Math.sign(M.dot(M.wallDir(M.wallById(p, o.wall)), face.d)) : 1;
  const fields = [
    lengthField('o-w', t('Lebar'), o.w, v => { o.w = limit(v, 300, 8000, o.w); clamp(); }),
    lengthField('o-h', t('Tinggi'), o.h, v => { o.h = limit(v, 300, p.height - o.sill, o.h); }),
    door ? '' : lengthField('o-s', t('Ambang dari lantai'), o.sill, v => { o.sill = limit(v, 0, p.height - 300, o.sill); clamp(); }),
    lengthField('o-l', face ? t('Dari kiri dinding {0}', face.label) : t('Dari hujung dinding'), left,
      v => { o.pos += dir * (limit(v, 0, 50000, left) - left); clamp(); }),
  ];
  return `<h2>${door ? t('Pintu') : t('Tingkap')}</h2>` + problems(o.id) + grid(2, ...fields) + (door ? doorFields(o) : '');
}

/* ---------- barang ---------- */
// Tukar saiz tetapi kekalkan bahagian belakang pada dinding.
function resize(it, key, v) {
  const { p } = app, gaps = M.wallGaps(p, it), old = it.d;
  it[key] = limit(v, 10, key === 'h' ? 6000 : 12000, it[key]);
  if (key === 'd') [it.x, it.y] = M.round(M.toWorld(it, 0, (it.d - old) / 2));
  if (key === 'h' && defOf(it.type).z === 'top') it.z = Math.max(0, p.height - it.h);
  M.keepIn(p, it, gaps);
}
function setGap(it, { f, gap }, v) {
  const by = limit(v, 0, 50000, gap) - gap;
  [it.x, it.y] = M.round(M.along([it.x, it.y], f.n, by));
}
function setBayKind(b, k) {
  b.k = k;
  b.n = Math.max(1, b.n);
  b.m = BAYS[k].m ? b.m || (k === 'gantung' || k === 'oven' ? 0 : 1) : 0;
}
function bayCard(b, i, width, canDelete) {
  const { n, m } = BAYS[b.k], count = 'min="0" max="12" step="1"';
  const option = ([k, q]) => q.fixed ? '' : `<option value="${k}"${k === b.k ? ' selected' : ''}>${t(q.name)}</option>`;
  const options = Object.entries(BAYS).map(option).join('');
  setters[`b-k${i}`] = v => setBayKind(b, v);
  const del = `<button data-baydel="${i}" class="del" style="flex:none" aria-label="${t('Buang bahagian {0}', i + 1)}">`
    + `${t('Buang')}</button>`;
  return `<div class="bay"><header><b>${i + 1}</b><select id="b-k${i}" aria-label="${t('Jenis bahagian {0}', i + 1)}">${options}</select>`
    + `${canDelete ? del : ''}</header>` + grid(3,
      lengthField(`b-w${i}`, t('Lebar'), b.w || '', v => { b.w = v === '' ? 0 : limit(v, 100, 6000, b.w); }, `placeholder="${esc(len(width))}"`),
      n ? numberField(`b-n${i}`, t(n), b.n, v => { b.n = limit(v, 0, 12, b.n); }, count) : '',
      m ? numberField(`b-m${i}`, t(m), b.m, v => { b.m = limit(v, 0, 12, b.m); }, count) : '',
    ) + '</div>';
}
const thickness = it => grid(2,
  lengthField('i-kick', t('Tinggi kaki'), it.kick, v => { it.kick = limit(v, 0, Math.min(500, it.h - 100), it.kick); }),
  lengthField('i-top', t('Tebal kepak atas'), it.top, v => { it.top = limit(v, 0, 200, it.top); }),
);
function cornerEditor(it) {
  const b = it.bays[1];
  return h3(t('Kabinet sudut')) + note(t('Letak dekat bucu bilik. Bucu L akan masuk ke sudut dengan sendiri.')) + grid(2,
    lengthField('i-leg', t('Dalam setiap sisi'), legOf(it), v => { it.leg = limit(v, 150, 2000, it.leg); }),
    numberField('i-rak', t('Rak dalam'), b.m, v => { b.m = limit(v, 0, 12, b.m); }, 'min="0" max="12"'),
  ) + '<p></p>' + thickness(it);
}
function gripFields(it) {
  if (!it.bays || styleOf(it) === 2) return '';
  const colours = M.GRIP_COLOURS.map(c => `<button data-gripc="${c.id}" class="${c.id === M.gripColour(it) ? 'on' : ''}" style="background:${c.hex}" title="${t(c.name)}" aria-label="${t(c.name)}"></button>`);
  return h3(t('Pemegang')) + choices('grip', M.GRIPS, g => g.id === M.gripKind(it))
    + (M.gripKind(it) === 'tiada' ? '' : `<p></p><div class="sw">${colours.join('')}</div>`);
}
function cabinetEditor(it) {
  if (M.isCorner(it)) return cornerEditor(it);
  const widths = M.bayWidths(it);
  return h3(t('Bahagian kabinet (kiri ke kanan)')) + it.bays.map((b, i) => bayCard(b, i, widths[i], it.bays.length > 1)).join('')
    + `<button class="btn" data-do="bayadd">${t('Tambah bahagian')}</button>` + note(t('Kosongkan lebar untuk bahagi sama rata.'))
    + '<p></p>' + thickness(it);
}
function stylePicker(it) {
  const names = STYLES[it.type] || [], now = styleOf(it);
  return names.length > 1 ? h3(t('Gaya')) + choices('style', names.map((name, id) => ({ id, name })), s => s.id === now) : '';
}
function gapFields(it) {
  const gaps = M.wallGaps(app.p, it);
  if (!gaps.length) return '';
  const field = (g, i) => lengthField('i-g' + i, t('Dinding {0}', g.f.label), Math.max(0, g.gap), v => setGap(it, g, v));
  return h3(t('Jarak ke dinding ({0})', unitName())) + grid(2, ...gaps.map(field));
}
function itemPanel(it) {
  const size = (key, label) => lengthField('i-' + key, label, it[key], v => resize(it, key, v));
  setters['i-note'] = v => { it.note = v.trim().slice(0, 300); };
  const example = t('Contoh: laminate matt, engsel soft-close');
  const noteField = `<label>${t('Nota')}<textarea id="i-note" maxlength="300" placeholder="${example}">`
    + `${esc(it.note)}</textarea></label>`;
  return `<h2>${esc(nameOf(it.name))}</h2>` + problems(it.id) + grid(3,
    size('w', t('Lebar')), size('h', t('Tinggi')), size('d', t('Dalam')),
    lengthField('i-z', t('Dari lantai'), it.z, v => { it.z = limit(v, 0, 6000, it.z); }),
    numberField('i-rot', t('Pusing °'), it.rot, v => { it.rot = (limit(v, -360, 720, it.rot) + 360) % 360; }, 'step="1"'),
  ) + stylePicker(it) + gripFields(it) + h3(t('Kemasan')) + swatches('fin', FINISHES, it.color) + ownMats('fin', it.color) + note(esc(nameOf(finishOf(it.color).name)))
    + (it.bays ? cabinetEditor(it) : '') + gapFields(it) + h3(t('Untuk tukang'))
    + stack(textField('i-name', t('Nama pada lukisan'), nameOf(it.name), v => { it.name = typedName(v, it.name); }), noteField);
}

function manyPanel(list) {
  const same = list.every(i => i.color === list[0].color) ? list[0].color : '#808080';
  return `<h2>${t('{0} barang dipilih', list.length)}</h2>` + note(t('Seret salah satu untuk mengalih semuanya. Ketik barang untuk tambah atau keluarkan daripada pilihan.'))
    + h3(t('Kemasan')) + swatches('fin', FINISHES, same) + ownMats('fin', same) + h3(t('Barang')) + `<ul>${list.map(i => `<li>${esc(nameOf(i.name))}</li>`).join('')}</ul>`;
}

/* ---------- lukis dan simpan ---------- */
const PANEL = { item: itemPanel, many: manyPanel, wall: wallPanel, open: openingPanel, room: roomPanel };
const fields = () => [...$('props').querySelectorAll('button,input,select,textarea')];

export function drawPanel() {
  for (const q of [wiring, pipes]) if (q.active()) return q.drawPanel();
  const active = document.activeElement;
  if (held?.isConnected && active === held) return; // senarai atau pemilih warna sedang terbuka: jangan ganti di bawah jari
  const props = $('props'), index = fields().indexOf(active), top = props.scrollTop, target = selected();
  for (const k in setters) delete setters[k];
  props.innerHTML = `<button class="shut" data-shut>${t('Tutup')}</button>` + (target ? PANEL[app.sel.kind](target) : projectPanel());
  props.scrollTop = top;
  if (index < 0) return;
  const focus = active.id ? $(active.id) : fields()[index]; // medan yang sama selepas panel dibina semula
  focus?.focus({ preventScroll: true });
  if (focus?.type === 'number' || focus?.dataset.mm) focus.select();
}

export function setColour(kind, value) {
  if (kind === 'wc') app.p.wallColor = value;
  else [selected()].flat().forEach(q => { q.color = value; });
  commit();
}

// Medan disimpan selepas jari/tetikus dilepaskan; kalau panel dibina semula semasa butang ditekan, klik pertama hilang.
let held = null, pressing = false, waiting = false;
function commitSoon() {
  waiting = false;
  setTimeout(commit);
}
const inWiring = target => !!target.closest?.('.wiring'); // panel wiring dan paip mengurus medannya sendiri
function press(e) {
  const on = s => e.target.closest?.(s);
  pressing = !!on('button,input,select,textarea,label');
  held = !inWiring(e.target) && on('#props select,#props input[type=color]') || null;
}
function release() {
  pressing = false;
  if (waiting) commitSoon();
}
function change({ target }) {
  if (inWiring(target)) return;
  if (target === held) held = null;
  if (target.dataset.faceIn) return changeSkin(target.dataset.faceIn, { color: target.value });
  if (target.type === 'color') return setColour(target.id.slice(2), target.value);
  if (!setters[target.id]) return;
  setters[target.id](target.dataset.mm === undefined ? target.value : readField(target));
  if (pressing) waiting = true;
  else commitSoon();
}
function leave({ target }) {
  if (target !== held) return;
  held = null;
  commitSoon();
}
export function initPanel() {
  addEventListener('pointerdown', press, true);
  addEventListener('pointerup', release, true);
  addEventListener('pointercancel', release, true);
  $('props').addEventListener('change', change);
  $('props').addEventListener('focusout', leave);
  $('props').addEventListener('keydown', stepField);
  $('props').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); });
}
