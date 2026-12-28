// Pembahagian kabinet built-in. Satu sumber untuk 3D, pelan dan lukisan tukang.
import { legOf } from './catalog.js';
import { styleOf } from './styles.js';

export const PANEL = 18; // tebal papan
export const OVEN = [595, 380]; // tinggi bukaan ketuhar dan microwave built-in
const TALL = 1300; // pintu lebih tinggi daripada ini: pemegang di paras tangan
export const isCorner = it => it.bays?.[0]?.k === 'sudut';

// Lebar setiap bahagian dalam mm bulat yang sentiasa berjumlah it.w. Bahagian tanpa lebar berkongsi baki sama rata.
export function bayWidths(it) {
  if (isCorner(it)) return [legOf(it), it.w - legOf(it)];
  const fixed = it.bays.reduce((s, b) => s + (b.w || 0), 0), auto = it.bays.filter(b => !b.w).length;
  const fits = auto ? fixed + auto * 100 <= it.w : fixed > 0;
  const width = b => {
    if (!fits) return it.w / it.bays.length;
    if (!b.w) return (it.w - fixed) / auto;
    return auto ? b.w : b.w * it.w / fixed;
  };
  let sum = 0, at = 0;
  return it.bays.map(b => {
    sum += width(b);
    const from = at;
    at = Math.round(sum);
    return at - from;
  });
}
// Julat x ruang kosong untuk mesin, dari kiri kabinet.
export function gapSpans(it) {
  let x = 0;
  return bayWidths(it).map((w, i) => [it.bays[i].k, x, x += w]).filter(q => q[0] === 'alat').map(q => q.slice(1));
}
// Pemegang bagi satu muka: { k: 'palang' | 'tombol', x, y (pusat), len, up }. null = tiada.
export const GRIPS = [{ id: 'palang', name: 'Palang' }, { id: 'panjang', name: 'Palang panjang' }, { id: 'tombol', name: 'Tombol' }, { id: 'tiada', name: 'Tiada pemegang' }];
export const GRIP_COLOURS = [{ id: 'hitam', name: 'Hitam', hex: '#1d1d20' }, { id: 'krom', name: 'Krom', hex: '#d3d5d8' }, { id: 'emas', name: 'Emas', hex: '#b89b6a' }];
export const gripKind = it => it.grip || (styleOf(it) === 1 ? 'tombol' : 'palang');
export const gripColour = it => it.gripc || (styleOf(it) === 1 ? 'emas' : 'hitam');
export const frameWidth = f => Math.min(62, (f.w - 3) * .2, (f.h - 3) * .24); // bingkai gaya 'Muka berbingkai'
export function gripAt(it, f) {
  const kind = gripKind(it), framed = styleOf(it) === 1, r = frameWidth(f), long = kind === 'panjang';
  if (styleOf(it) === 2 || kind === 'tiada') return null;
  const mid = f.x + f.w / 2, knob = kind === 'tombol';
  if (f.t === 'drawer') return { k: knob ? 'tombol' : 'palang', x: mid, y: f.y + f.h * (knob || framed ? .5 : .75), len: long ? f.w * .8 : Math.min(160, f.w * .4) };
  if (f.t === 'lift') return { k: knob ? 'tombol' : 'palang', x: mid, y: f.y + (framed ? r / 2 : 40), len: long ? f.w * .8 : Math.min(160, f.w * .4) };
  const inset = framed ? r / 2 + 2 : 40, x = f.hinge === 'l' ? f.x + f.w - inset : f.x + inset;
  const len = long ? f.h * .7 : Math.min(180, f.h * .3), end = knob ? 50 : 40 + len / 2;
  if (long) return { k: 'palang', x, y: f.y + f.h / 2, len, up: true };
  const y = f.h > TALL ? f.y - (it.kick || 0) + 1000 : it.z > 1000 ? f.y + end : f.y + f.h - end;
  return { k: knob ? 'tombol' : 'palang', x, y, len, up: true };
}

// Muka hadapan kabinet. x dari kiri, y dari bawah kabinet.
export function cabinetParts(it) {
  const y0 = it.kick || 0, y1 = it.h - (it.top || 0), H = y1 - y0, fronts = [];
  let x = 0;
  const bays = bayWidths(it).map((w, i) => {
    const bay = { x, w, k: it.bays[i].k, i };
    x += w;
    return bay;
  });
  // panel luar penuh; pembahagi berpusat di garis bahagian, jadi setiap bahagian menanggung separuh
  const edge = at => at < .5 || at > it.w - .5 ? PANEL : PANEL / 2;

  function shelves(b, n, y, h, hidden = false) {
    const l = edge(b.x), r = edge(b.x + b.w);
    for (let i = 1; i <= n; i++) {
      fronts.push({ t: 'shelf', bay: b.i, x: b.x + l, y: y + h * i / (n + 1) - PANEL / 2, w: b.w - l - r, h: PANEL, hidden });
    }
  }
  function doors(b, n, y, h, inner, glass) {
    n = Math.max(1, n);
    for (let i = 0; i < n; i++) {
      fronts.push({ t: 'door', bay: b.i, x: b.x + b.w * i / n, y, w: b.w / n, h, hinge: n === 1 || i % 2 === 0 ? 'l' : 'r', ...(glass && { glass }) });
    }
    shelves(b, inner, y, h, !glass);
  }
  function drawers(b, n, y, h) {
    for (let i = 0; i < n; i++) fronts.push({ t: 'drawer', bay: b.i, x: b.x, y: y + h * i / n, w: b.w, h: h / n });
  }
  function open(b, n, y, h) {
    fronts.push({ t: 'open', bay: b.i, x: b.x, y, w: b.w, h });
    shelves(b, n, y, h);
  }
  function oven(b, n, m) { // laci di bawah, ketuhar, microwave jika diminta, pintu di atas; kabinet rendah: ketuhar di atas sekali
    const [oh, mh] = OVEN.map(v => Math.min(v, H)), low = H < 1000, base = low ? H - oh : Math.min(700, H * .35), y = y0 + base;
    if (base >= 80) n && !low ? drawers(b, n, y0, base) : drawers(b, 1, y0, base);
    fronts.push({ t: 'oven', bay: b.i, x: b.x, y, w: b.w, h: oh });
    const more = !low && m && y + oh + mh <= y1, end = y + oh + (more ? mh : 0);
    if (more) fronts.push({ t: 'oven', bay: b.i, x: b.x, y: y + oh, w: b.w, h: mh });
    if (y1 - end >= 120) doors(b, b.w > 650 ? 2 : 1, end, y1 - end, 0);
  }
  const drawerZone = (m, each) => m ? Math.min(H * .5, m * each) : 0;
  const FILL = {
    pintu: (b, n, m) => doors(b, n, y0, H, m),
    laci: (b, n) => drawers(b, Math.max(1, n), y0, H),
    rak: (b, n) => open(b, n, y0, H),
    raklaci(b, n, m) { const h = drawerZone(m, 220); drawers(b, m, y0, h); open(b, n, y0 + h, H - h); },
    lacibesar(b, n) { const h = H / (2 * Math.max(1, n) + 1); drawers(b, Math.max(1, n), y0, H - h); drawers(b, 1, y1 - h, h); },
    kaca: (b, n, m) => doors(b, n, y0, H, m, true),
    angkat(b, n, m) {
      n = Math.max(1, n);
      for (let i = 0; i < n; i++) fronts.push({ t: 'lift', bay: b.i, x: b.x, y: y0 + H * i / n, w: b.w, h: H / n });
      shelves(b, m, y0, H, true);
    },
    gantung(b, n, m) {
      const h = drawerZone(m, 220);
      drawers(b, m, y0, h); open(b, 0, y0 + h, H - h);
      n = Math.min(2, Math.max(1, n));
      for (let i = 1; i <= n; i++) fronts.push({ t: 'rail', bay: b.i, x: b.x + PANEL, y: y0 + h + (H - h) * i / n - 80, w: b.w - 2 * PANEL, h: 25 });
    },
    oven,
    alat: b => fronts.push({ t: 'gap', bay: b.i, x: b.x, y: 0, w: b.w, h: y1 }),
    lacipintu(b, n, m) { const h = drawerZone(m, 180); doors(b, n, y0, H - h, 0); drawers(b, m, y1 - h, h); },
  };
  for (const b of bays) FILL[b.k]?.(b, it.bays[b.i].n, it.bays[b.i].m);
  return { bays, fronts, y0, y1 };
}
