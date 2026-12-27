// Katalog perabot. Semua ukuran dalam mm. Tiada DOM atau three.js di sini.

export const FINISHES = [
  { id: 'putih', name: 'Putih', hex: '#f3f1ec' },
  { id: 'krim', name: 'Krim', hex: '#e2d6c1' },
  { id: 'kelabu', name: 'Kelabu', hex: '#a3a4a6' },
  { id: 'arang', name: 'Arang', hex: '#3c3d42' },
  { id: 'hitam', name: 'Hitam', hex: '#1b1b1d' },
  { id: 'sage', name: 'Hijau sage', hex: '#93a08a' },
  { id: 'navy', name: 'Biru navy', hex: '#2c3b57' },
  { id: 'terakota', name: 'Terakota', hex: '#b5654a' },
  { id: 'mustard', name: 'Mustard', hex: '#c99a35' },
  { id: 'oak', name: 'Kayu oak', hex: '#c39a6b', wood: true },
  { id: 'walnut', name: 'Kayu walnut', hex: '#6f4a32', wood: true },
  { id: 'jati', name: 'Kayu jati', hex: '#9a6236', wood: true },
];
export const finishOf = c => FINISHES.find(f => f.id === c) || { id: c, name: 'Warna ' + c, hex: c };

export const FLOORS = [
  { id: 'oak', name: 'Kayu oak' }, { id: 'walnut', name: 'Kayu walnut' },
  { id: 'jubinputih', name: 'Jubin putih' }, { id: 'jubinkelabu', name: 'Jubin kelabu' },
  { id: 'marmar', name: 'Marmar' }, { id: 'simen', name: 'Simen' }, { id: 'karpet', name: 'Karpet' },
];

export const WALLCOLORS = ['#f4f1ea', '#ffffff', '#ddd6ca', '#c9cfc4', '#b9c6cf', '#d9b8a6', '#6f7c6d', '#3f4a5a', '#8a4b3c'];

// Jenis bahagian kabinet: n dan m ialah dua kiraan yang boleh diubah.
export const BAYS = {
  pintu: { name: 'Pintu', n: 'Pintu', m: 'Rak dalam' },
  laci: { name: 'Laci', n: 'Laci' },
  rak: { name: 'Rak terbuka', n: 'Rak' },
  raklaci: { name: 'Rak + laci bawah', n: 'Rak', m: 'Laci' },
  lacipintu: { name: 'Laci atas + pintu', n: 'Pintu', m: 'Laci' },
};
const B = (k, n, m = 0, w = 0) => ({ k, n, m, w });

export const CATS = ['Kabinet built-in', 'Ruang tamu', 'Makan', 'Bilik tidur', 'Dapur', 'Bilik air', 'Kerja', 'Lampu & hiasan'];
const [CB, RT, MK, BT, DP, BA, KJ, HI] = CATS;

// wall: melekat pada dinding · hang: digantung · flat: boleh dipijak · tuck: boleh masuk bawah meja
export const CATALOG = [
  { id: 'wardrobe', name: 'Almari baju', cat: CB, w: 2400, d: 600, h: 2400, color: 'oak', wall: 1, b: 'cabinet', kick: 80, bays: [B('pintu', 2, 3), B('pintu', 2, 1), B('raklaci', 3, 2)] },
  { id: 'basecab', name: 'Kabinet bawah', cat: CB, w: 1800, d: 600, h: 860, color: 'sage', wall: 1, b: 'cabinet', kick: 100, top: 40, bays: [B('laci', 3), B('pintu', 2, 1), B('pintu', 1, 1)] },
  { id: 'wallcab', name: 'Kabinet atas', cat: CB, w: 1800, d: 350, h: 700, z: 1500, color: 'sage', wall: 1, hang: 1, b: 'cabinet', bays: [B('pintu', 2, 1), B('pintu', 2, 1)] },
  { id: 'tallcab', name: 'Kabinet tinggi', cat: CB, w: 600, d: 600, h: 2200, color: 'sage', wall: 1, b: 'cabinet', kick: 100, bays: [B('pintu', 1, 4)] },
  { id: 'tvcab', name: 'Kabinet TV', cat: CB, w: 2000, d: 400, h: 450, color: 'walnut', wall: 1, b: 'cabinet', kick: 60, bays: [B('laci', 1), B('rak', 1), B('laci', 1)] },
  { id: 'shelf', name: 'Rak buku', cat: CB, w: 900, d: 320, h: 2000, color: 'oak', wall: 1, b: 'cabinet', kick: 60, bays: [B('raklaci', 4, 1)] },
  { id: 'island', name: 'Island dapur', cat: CB, w: 1800, d: 900, h: 900, color: 'navy', b: 'cabinet', kick: 100, top: 40, bays: [B('laci', 3), B('pintu', 2, 1), B('rak', 2)] },

  { id: 'sofa3', name: 'Sofa 3 tempat', cat: RT, w: 2200, d: 920, h: 820, color: 'kelabu', wall: 1, b: 'sofa', seats: 3 },
  { id: 'sofa2', name: 'Sofa 2 tempat', cat: RT, w: 1600, d: 900, h: 820, color: 'krim', wall: 1, b: 'sofa', seats: 2 },
  { id: 'sofaL', name: 'Sofa L', cat: RT, w: 2700, d: 1650, h: 820, color: 'krim', wall: 1, b: 'sofaL', seats: 3 },
  { id: 'armchair', name: 'Kerusi santai', cat: RT, w: 800, d: 820, h: 800, color: 'terakota', b: 'sofa', seats: 1 },
  { id: 'coffee', name: 'Meja kopi', cat: RT, w: 1100, d: 600, h: 400, color: 'walnut', b: 'table', table: 1 },
  { id: 'coffeeR', name: 'Meja kopi bulat', cat: RT, w: 800, d: 800, h: 400, color: 'oak', b: 'round', table: 1 },
  { id: 'tv', name: 'TV dinding', cat: RT, w: 1450, d: 60, h: 830, z: 850, color: 'hitam', wall: 1, hang: 1, b: 'tv' },

  { id: 'dining', name: 'Meja makan', cat: MK, w: 1600, d: 900, h: 750, color: 'oak', b: 'table', table: 1 },
  { id: 'diningR', name: 'Meja makan bulat', cat: MK, w: 1200, d: 1200, h: 750, color: 'walnut', b: 'round', table: 1 },
  { id: 'chair', name: 'Kerusi makan', cat: MK, w: 450, d: 500, h: 820, color: 'arang', b: 'chair', tuck: 1 },
  { id: 'stool', name: 'Kerusi bar', cat: MK, w: 400, d: 400, h: 700, color: 'walnut', b: 'stool', tuck: 1 },

  { id: 'bedK', name: 'Katil king', cat: BT, w: 1950, d: 2100, h: 1050, color: 'krim', wall: 1, b: 'bed' },
  { id: 'bedQ', name: 'Katil queen', cat: BT, w: 1650, d: 2100, h: 1050, color: 'kelabu', wall: 1, b: 'bed' },
  { id: 'bedS', name: 'Katil bujang', cat: BT, w: 1050, d: 2050, h: 950, color: 'oak', wall: 1, b: 'bed' },
  { id: 'night', name: 'Meja sisi', cat: BT, w: 450, d: 400, h: 500, color: 'oak', wall: 1, b: 'cabinet', kick: 0, bays: [B('laci', 2)] },
  { id: 'dresser', name: 'Meja solek', cat: BT, w: 1000, d: 450, h: 760, color: 'putih', wall: 1, b: 'desk', table: 1 },
  { id: 'mirror', name: 'Cermin', cat: BT, w: 600, d: 30, h: 1600, z: 250, color: 'hitam', wall: 1, hang: 1, b: 'mirror' },

  { id: 'fridge', name: 'Peti sejuk', cat: DP, w: 700, d: 700, h: 1800, color: 'kelabu', wall: 1, b: 'fridge' },
  { id: 'hob', name: 'Dapur masak', cat: DP, w: 600, d: 600, h: 860, color: 'sage', wall: 1, b: 'hob' },
  { id: 'hood', name: 'Hood', cat: DP, w: 600, d: 450, h: 700, z: 1500, color: 'kelabu', wall: 1, hang: 1, b: 'hood' },
  { id: 'sink', name: 'Sinki dapur', cat: DP, w: 900, d: 600, h: 860, color: 'sage', wall: 1, b: 'sink' },

  { id: 'toilet', name: 'Tandas duduk', cat: BA, w: 380, d: 680, h: 780, color: 'putih', wall: 1, b: 'toilet' },
  { id: 'basin', name: 'Sinki basuh muka', cat: BA, w: 700, d: 480, h: 850, color: 'oak', wall: 1, b: 'sink' },
  { id: 'shower', name: 'Ruang shower', cat: BA, w: 900, d: 900, h: 2000, color: 'kelabu', wall: 1, b: 'shower' },

  { id: 'desk', name: 'Meja kerja', cat: KJ, w: 1400, d: 650, h: 750, color: 'oak', wall: 1, b: 'desk', table: 1 },
  { id: 'office', name: 'Kerusi pejabat', cat: KJ, w: 600, d: 600, h: 1050, color: 'arang', b: 'office', tuck: 1 },

  { id: 'pendant', name: 'Lampu gantung', cat: HI, w: 450, d: 450, h: 900, z: 'top', color: 'hitam', b: 'pendant', light: 1, hang: 1 },
  { id: 'floorlamp', name: 'Lampu lantai', cat: HI, w: 400, d: 400, h: 1600, color: 'hitam', b: 'floorlamp', light: 1 },
  { id: 'downlight', name: 'Lampu siling', cat: HI, w: 300, d: 300, h: 50, z: 'top', color: 'putih', b: 'downlight', light: 1, hang: 1 },
  { id: 'rug', name: 'Karpet', cat: HI, w: 2400, d: 1600, h: 12, color: 'krim', b: 'rug', flat: 1 },
  { id: 'rugR', name: 'Karpet bulat', cat: HI, w: 1800, d: 1800, h: 12, color: 'sage', b: 'rugR', flat: 1 },
  { id: 'plant', name: 'Pokok', cat: HI, w: 550, d: 550, h: 1500, color: 'krim', b: 'plant' },
  { id: 'curtain', name: 'Langsir', cat: HI, w: 2000, d: 120, h: 2500, color: 'krim', wall: 1, flat: 1, hang: 1, b: 'curtain' },
  { id: 'art', name: 'Gambar dinding', cat: HI, w: 800, d: 30, h: 1000, z: 1100, color: 'terakota', wall: 1, hang: 1, b: 'art' },
];
export const defOf = t => CATALOG.find(d => d.id === t);

// Simbol pandangan atas, dalam koordinat barang (0,0 di tengah, depan ke arah +y).
// ['r',x,y,w,h] segi empat · ['c',x,y,r] bulatan · ['l',x1,y1,x2,y2] garis
export function symbol(it) {
  const { w, d } = it, x = -w / 2, y = -d / 2, b = defOf(it.type).b, out = [];
  const R = (...a) => out.push(['r', ...a]), C = (...a) => out.push(['c', ...a]), L = (...a) => out.push(['l', ...a]);
  const arm = Math.min(180, w * .16), back = Math.min(220, d * .26), n = defOf(it.type).seats || 1;
  if (b === 'round' || b === 'rugR' || b === 'stool') { C(0, 0, Math.min(w, d) / 2); return out; }
  if (b === 'pendant' || b === 'downlight' || b === 'floorlamp') { const r = Math.min(w, d) / 2; C(0, 0, r); L(-r, 0, r, 0); L(0, -r, 0, r); return out; }
  if (b === 'plant') { const r = Math.min(w, d) / 2; C(0, 0, r); C(0, 0, r * .4); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; L(Math.cos(a) * r * .4, Math.sin(a) * r * .4, Math.cos(a) * r, Math.sin(a) * r); } return out; }
  if (b === 'sofaL') {
    const s = Math.min(950, d), c = Math.min(950, w / 2);
    out.push(['p', [[x, y], [x + w, y], [x + w, y + d], [x + w - c, y + d], [x + w - c, y + s], [x, y + s]]]);
    L(x + arm, y + back, x + w - arm, y + back); L(x + arm, y, x + arm, y + s); L(x + w - c, y + back, x + w - c, y + s);
    return out;
  }
  R(x, y, w, d);
  if (b === 'sofa') { R(x, y, arm, d); R(x + w - arm, y, arm, d); L(x + arm, y + back, x + w - arm, y + back); for (let i = 1; i < n; i++) { const q = x + arm + (w - 2 * arm) * i / n; L(q, y + back, q, y + d); } }
  if (b === 'bed') { const two = w > 1300, pw = two ? w / 2 - 120 : w - 200; R(x + 80, y + 120, pw, 380); if (two) R(x + w - 80 - pw, y + 120, pw, 380); L(x, y + 680, x + w, y + 680); }
  if (b === 'chair' || b === 'office') R(x, y, w, d * .16);
  if (b === 'cabinet') { L(x, y + d - 20, x + w, y + d - 20); if (it.h > 1400 || it.z > 1000) { L(x, y, x + w, y + d - 20); } }
  if (b === 'hob') [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j]) => C(i * w * .22, j * d * .2, Math.min(w, d) * .13));
  if (b === 'sink') { R(x + w * .2, y + d * .25, w * .6, d * .55); C(0, y + d * .14, 25); }
  if (b === 'fridge') L(x, y + d - 60, x + w, y + d - 60);
  if (b === 'toilet') { L(x, y + d * .28, x + w, y + d * .28); C(0, y + d * .28 + w * .5 + 40, w * .42); }
  if (b === 'shower') { L(x, y, x + w, y + d); L(x + w, y, x, y + d); }
  if (b === 'desk') L(x, y + d - 40, x + w, y + d - 40);
  if (b === 'rug') R(x + 80, y + 80, w - 160, d - 160);
  return out;
}
