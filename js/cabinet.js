// Pembahagian kabinet built-in. Satu sumber untuk 3D, pelan dan lukisan tukang.
export const PANEL = 18; // tebal papan

// Lebar setiap bahagian dalam mm bulat yang sentiasa berjumlah it.w. Bahagian tanpa lebar berkongsi baki sama rata.
export function bayWidths(it) {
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
  function doors(b, n, y, h, inner) {
    n = Math.max(1, n);
    for (let i = 0; i < n; i++) {
      fronts.push({ t: 'door', bay: b.i, x: b.x + b.w * i / n, y, w: b.w / n, h, hinge: n === 1 || i % 2 === 0 ? 'l' : 'r' });
    }
    shelves(b, inner, y, h, true);
  }
  function drawers(b, n, y, h) {
    for (let i = 0; i < n; i++) fronts.push({ t: 'drawer', bay: b.i, x: b.x, y: y + h * i / n, w: b.w, h: h / n });
  }
  function open(b, n, y, h) {
    fronts.push({ t: 'open', bay: b.i, x: b.x, y, w: b.w, h });
    shelves(b, n, y, h);
  }
  const drawerZone = (m, each) => m ? Math.min(H * .5, m * each) : 0;
  const FILL = {
    pintu: (b, n, m) => doors(b, n, y0, H, m),
    laci: (b, n) => drawers(b, Math.max(1, n), y0, H),
    rak: (b, n) => open(b, n, y0, H),
    raklaci(b, n, m) { const h = drawerZone(m, 220); drawers(b, m, y0, h); open(b, n, y0 + h, H - h); },
    lacipintu(b, n, m) { const h = drawerZone(m, 180); doors(b, n, y0, H - h, 0); drawers(b, m, y1 - h, h); },
  };
  for (const b of bays) FILL[b.k]?.(b, it.bays[b.i].n, it.bays[b.i].m);
  return { bays, fronts, y0, y1 };
}
