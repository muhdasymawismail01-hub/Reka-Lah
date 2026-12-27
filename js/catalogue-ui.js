// Senarai katalog: carian dwibahasa, gambar kecil, ketik atau seret untuk tambah.
import { $ } from './dom.js';
import { t } from './i18n.js';
import { CATALOG, CATS, EN_NAMES } from './catalog.js';
import { createThumbs } from './scene.js';
import { len } from './units.js';
import { app } from './state.js';
import { addItem } from './actions.js';

/* ---------- gambar kecil ---------- */
// Dijana satu demi satu apabila kad kelihatan supaya app tidak tersekat.
const images = {}, queue = [];
let render, observer, busy = false;

const picture = id => `<img src="${images[id]}" alt="" draggable="false">`;
function nextThumb() {
  if (busy || !queue.length) return;
  busy = true;
  setTimeout(() => {
    busy = false;
    const slot = queue.shift(), id = slot.parentNode?.dataset.add;
    if (slot.isConnected && id) {
      try {
        render ??= createThumbs();
        images[id] ??= render(id);
        slot.outerHTML = picture(id);
      } catch (e) { // tiada WebGL: kad kekal tanpa gambar
        console.error(e);
        queue.length = 0;
        return;
      }
    }
    nextThumb();
  }, 12);
}
function watchThumbs() {
  observer?.disconnect();
  observer = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    observer.unobserve(target);
    queue.push(target);
    nextThumb();
  }), { root: $('list'), rootMargin: '300px' });
  $('list').querySelectorAll('.card i').forEach(i => observer.observe(i));
}

/* ---------- senarai ---------- */
const searchText = d => [d.name, d.cat, EN_NAMES[d.name], EN_NAMES[d.cat]].join(' ').toLowerCase();
const card = d => `<button class="card" data-add="${d.id}">${images[d.id] ? picture(d.id) : '<i></i>'}`
  + `<span>${t(d.name)}</span><small>${len(d.w)} × ${len(d.d)}</small></button>`;

function drawList() {
  const words = $('find').value.trim().toLowerCase(), cat = $('cats').value;
  const found = CATALOG.filter(d => (!cat || d.cat === cat) && searchText(d).includes(words));
  const group = k => {
    const cards = found.filter(d => d.cat === k).map(card);
    return cards.length ? `<h3>${t(k)}</h3><div class="cards">${cards.join('')}</div>` : '';
  };
  $('list').innerHTML = CATS.map(group).join('') || `<p class="note">${t('Tiada perabot dengan nama itu.')}</p>`;
  watchThumbs();
}
export function drawCatalogue() {
  const chosen = $('cats').value, option = (value, text) => `<option value="${value}">${text}</option>`;
  $('cats').innerHTML = option('', t('Semua kategori')) + CATS.map(c => option(c, t(c))).join('');
  $('cats').value = chosen;
  drawList();
}

/* ---------- seret ke pelan atau 3D ---------- */
// Tetikus sahaja; di skrin sentuh, ketik kad kerana seretan digunakan untuk menatal.
let dropped = false; // klik yang menyusul selepas seretan diabaikan
export const wasDropped = () => dropped;

function ghostOf(card) {
  const g = card.cloneNode(true);
  g.style.cssText = 'position:fixed;width:110px;pointer-events:none;opacity:.85;z-index:30';
  g.removeAttribute('data-add');
  document.body.append(g);
  return g;
}
function dropPoint(x, y) {
  const r = $('stage').getBoundingClientRect(), over = x > r.left && x < r.right && y > r.top && y < r.bottom;
  if (!over || app.view === 'lukisan') return null;
  return (app.view === '3d' ? app.view3d : app.plan).toPlan(x, y);
}
function startDrag(e) {
  const from = e.target.closest('.card');
  dropped = false;
  if (!from || e.pointerType === 'touch' || e.button) return;
  let ghost = null;
  const move = ({ clientX: x, clientY: y }) => {
    if (!ghost && Math.hypot(x - e.clientX, y - e.clientY) > 8) ghost = ghostOf(from);
    if (ghost) Object.assign(ghost.style, { left: x - 55 + 'px', top: y - 45 + 'px' });
  };
  const end = ({ type, clientX, clientY }) => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
    if (!ghost) return;
    ghost.remove();
    dropped = true;
    setTimeout(() => { dropped = false; });
    const at = type === 'pointerup' && dropPoint(clientX, clientY);
    if (at) addItem(from.dataset.add, at);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
}
export function initCatalogue() {
  $('find').oninput = $('cats').onchange = drawList;
  $('list').addEventListener('pointerdown', startDrag);
}
