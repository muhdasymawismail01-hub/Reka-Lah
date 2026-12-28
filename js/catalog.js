// Katalog perabot. Semua ukuran dalam mm. Tiada DOM atau three.js di sini.
// Nama dalam BM ialah kunci dan disimpan dalam projek; terjemah semasa memapar sahaja (t atau nameOf).
import { t, addEN } from './i18n.js';
import { matOf } from './mats.js';
import { gapSpans } from './cabinet.js';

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
export const finishOf = c => FINISHES.find(f => f.id === c) || matOf(c) || { id: c, name: 'Warna ' + c, hex: c };

export const FLOORS = [
  { id: 'oak', name: 'Kayu oak' }, { id: 'walnut', name: 'Kayu walnut' },
  { id: 'jubinputih', name: 'Jubin putih' }, { id: 'jubinkelabu', name: 'Jubin kelabu' },
  { id: 'marmar', name: 'Marmar' }, { id: 'simen', name: 'Simen' }, { id: 'karpet', name: 'Karpet' },
];
export const floorOf = id => FLOORS.find(f => f.id === id) || matOf(id) || FLOORS[0];

export const WALLCOLORS = ['#f4f1ea', '#ffffff', '#ddd6ca', '#c9cfc4', '#b9c6cf', '#d9b8a6', '#6f7c6d', '#3f4a5a', '#8a4b3c'];

// Jenis bahagian kabinet: n dan m ialah dua kiraan yang boleh diubah.
export const BAYS = {
  pintu: { name: 'Pintu', n: 'Bil. pintu', m: 'Rak dalam' },
  laci: { name: 'Laci', n: 'Bil. laci' },
  rak: { name: 'Rak terbuka', n: 'Bil. rak' },
  raklaci: { name: 'Rak + laci bawah', n: 'Bil. rak', m: 'Bil. laci' },
  lacipintu: { name: 'Laci atas + pintu', n: 'Bil. pintu', m: 'Bil. laci' },
  lacibesar: { name: 'Laci kecil atas + laci besar', n: 'Bil. laci besar' },
  kaca: { name: 'Pintu kaca', n: 'Bil. pintu', m: 'Rak dalam' },
  angkat: { name: 'Pintu angkat ke atas', n: 'Bil. pintu', m: 'Rak dalam' },
  gantung: { name: 'Rel gantung baju', n: 'Bil. rel', m: 'Bil. laci' },
  oven: { name: 'Ruang oven', n: 'Bil. laci bawah', m: 'Ruang microwave' },
  alat: { name: 'Ruang kosong untuk mesin' },
  sudut: { name: 'Sudut', fixed: 1 },
};
const B = (k, n, m = 0, w = 0) => ({ k, n, m, w });

export const CATS = ['Kabinet built-in', 'Ruang tamu', 'Makan', 'Bilik tidur', 'Dapur', 'Bilik air', 'Dobi', 'Kerja', 'Lampu & hiasan'];
const [CB, RT, MK, BT, DP, BA, DB, KJ, HI] = CATS;

// wall: melekat pada dinding · hang: digantung · flat: boleh dipijak · tuck: boleh masuk bawah meja
export const CATALOG = [
  { id: 'wardrobe', name: 'Almari baju', cat: CB, w: 2400, d: 600, h: 2400, color: 'oak', wall: 1, b: 'cabinet', kick: 80, bays: [B('pintu', 2, 3), B('pintu', 2, 1), B('raklaci', 3, 2)] },
  { id: 'basecab', name: 'Kabinet bawah', cat: CB, w: 1800, d: 600, h: 860, color: 'sage', wall: 1, b: 'cabinet', kick: 100, top: 40, bays: [B('laci', 3), B('pintu', 2, 1), B('pintu', 1, 1)] },
  { id: 'wallcab', name: 'Kabinet atas', cat: CB, w: 1800, d: 350, h: 700, z: 1500, color: 'sage', wall: 1, hang: 1, b: 'cabinet', bays: [B('pintu', 2, 1), B('pintu', 2, 1)] },
  { id: 'tallcab', name: 'Kabinet tinggi', cat: CB, w: 600, d: 600, h: 2200, color: 'sage', wall: 1, b: 'cabinet', kick: 100, bays: [B('pintu', 1, 4)] },
  { id: 'cornercab', name: 'Kabinet sudut L bawah', cat: CB, w: 900, d: 900, h: 860, color: 'sage', wall: 1, b: 'cabinet', kick: 100, top: 40, leg: 600, bays: [B('sudut', 0), B('pintu', 1, 1)] },
  { id: 'cornerwall', name: 'Kabinet sudut L atas', cat: CB, w: 650, d: 650, h: 700, z: 1500, color: 'sage', wall: 1, hang: 1, b: 'cabinet', leg: 350, bays: [B('sudut', 0), B('pintu', 1, 1)] },
  { id: 'ovencab', name: 'Kabinet oven', cat: CB, w: 600, d: 600, h: 2200, color: 'sage', wall: 1, b: 'cabinet', kick: 100, bays: [B('oven', 2, 1)] },
  { id: 'shoecab', name: 'Kabinet kasut', cat: CB, w: 1000, d: 350, h: 1100, color: 'oak', wall: 1, b: 'cabinet', kick: 60, bays: [B('pintu', 2, 4)] },
  { id: 'tvcab', name: 'Kabinet TV', cat: CB, w: 2000, d: 400, h: 450, color: 'walnut', wall: 1, b: 'cabinet', kick: 60, bays: [B('laci', 1), B('rak', 1), B('laci', 1)] },
  { id: 'shelf', name: 'Rak buku', cat: CB, w: 900, d: 320, h: 2000, color: 'oak', wall: 1, b: 'cabinet', kick: 60, bays: [B('raklaci', 4, 1)] },
  { id: 'island', name: 'Island dapur', cat: CB, w: 1800, d: 900, h: 900, color: 'navy', b: 'cabinet', kick: 100, top: 40, bays: [B('laci', 3), B('pintu', 2, 1), B('rak', 2)] },

  { id: 'sofa3', name: 'Sofa 3 tempat', cat: RT, w: 2200, d: 920, h: 820, color: 'kelabu', wall: 1, b: 'sofa', seats: 3 },
  { id: 'sofa2', name: 'Sofa 2 tempat', cat: RT, w: 1600, d: 900, h: 820, color: 'krim', wall: 1, b: 'sofa', seats: 2 },
  { id: 'sofaL', name: 'Sofa L', cat: RT, w: 2700, d: 1650, h: 820, color: 'krim', wall: 1, b: 'sofaL', seats: 3 },
  { id: 'armchair', name: 'Kerusi santai', cat: RT, w: 800, d: 820, h: 800, color: 'terakota', b: 'sofa', seats: 1 },
  { id: 'coffee', name: 'Meja kopi', cat: RT, w: 1100, d: 600, h: 400, color: 'walnut', b: 'table', table: 1 },
  { id: 'coffeeR', name: 'Meja kopi bulat', cat: RT, w: 800, d: 800, h: 400, color: 'oak', b: 'round', table: 1 },
  { id: 'bench', name: 'Bangku', cat: RT, w: 1200, d: 400, h: 450, color: 'oak', wall: 1, b: 'bench' },
  { id: 'tv', name: 'TV dinding', cat: RT, w: 1450, d: 60, h: 830, z: 850, color: 'hitam', wall: 1, hang: 1, b: 'tv' },

  { id: 'dining', name: 'Meja makan', cat: MK, w: 1600, d: 900, h: 750, color: 'oak', b: 'table', table: 1 },
  { id: 'diningR', name: 'Meja makan bulat', cat: MK, w: 1200, d: 1200, h: 750, color: 'walnut', b: 'round', table: 1 },
  { id: 'chair', name: 'Kerusi makan', cat: MK, w: 450, d: 500, h: 820, color: 'arang', b: 'chair', tuck: 1 },
  { id: 'stool', name: 'Kerusi bar', cat: MK, w: 400, d: 400, h: 700, color: 'walnut', b: 'stool', tuck: 1 },

  { id: 'bedK', name: 'Katil king', cat: BT, w: 1950, d: 2100, h: 1050, color: 'krim', wall: 1, b: 'bed' },
  { id: 'bedQ', name: 'Katil queen', cat: BT, w: 1650, d: 2100, h: 1050, color: 'kelabu', wall: 1, b: 'bed' },
  { id: 'bedS', name: 'Katil bujang', cat: BT, w: 1050, d: 2050, h: 950, color: 'oak', wall: 1, b: 'bed' },
  { id: 'bunk', name: 'Katil dua tingkat', cat: BT, w: 1050, d: 2050, h: 1700, color: 'oak', wall: 1, b: 'bunk' },
  { id: 'night', name: 'Meja sisi', cat: BT, w: 450, d: 400, h: 500, color: 'oak', wall: 1, b: 'cabinet', kick: 0, bays: [B('laci', 2)] },
  { id: 'dresser', name: 'Meja solek', cat: BT, w: 1000, d: 450, h: 760, color: 'putih', wall: 1, b: 'desk', table: 1 },
  { id: 'mirror', name: 'Cermin', cat: BT, w: 600, d: 30, h: 1600, z: 250, color: 'hitam', wall: 1, hang: 1, b: 'mirror' },

  { id: 'fridge', name: 'Peti sejuk', cat: DP, w: 700, d: 700, h: 1800, color: 'kelabu', wall: 1, b: 'fridge' },
  { id: 'hob', name: 'Dapur masak', cat: DP, w: 600, d: 600, h: 860, color: 'sage', wall: 1, b: 'hob' },
  { id: 'cooktop', name: 'Dapur built-in', cat: DP, w: 600, d: 500, h: 50, z: 860, color: 'hitam', wall: 1, b: 'cooktop' },
  { id: 'hood', name: 'Hood', cat: DP, w: 600, d: 450, h: 700, z: 1500, color: 'kelabu', wall: 1, hang: 1, b: 'hood' },
  { id: 'sink', name: 'Sinki dapur', cat: DP, w: 900, d: 600, h: 860, color: 'sage', wall: 1, b: 'sink' },
  { id: 'microwave', name: 'Microwave', cat: DP, w: 500, d: 380, h: 300, z: 860, color: 'arang', wall: 1, b: 'microwave' },
  { id: 'dishwasher', name: 'Mesin basuh pinggan', cat: DP, w: 600, d: 600, h: 820, color: 'kelabu', wall: 1, b: 'dishwasher' },

  { id: 'toilet', name: 'Tandas duduk', cat: BA, w: 380, d: 680, h: 780, color: 'putih', wall: 1, b: 'toilet' },
  { id: 'basin', name: 'Sinki basuh muka', cat: BA, w: 700, d: 480, h: 850, color: 'oak', wall: 1, b: 'sink' },
  { id: 'shower', name: 'Ruang shower', cat: BA, w: 900, d: 900, h: 2000, color: 'kelabu', wall: 1, b: 'shower' },

  { id: 'washer', name: 'Mesin basuh', cat: DB, w: 600, d: 600, h: 850, color: 'putih', wall: 1, b: 'washer' },
  { id: 'dryer', name: 'Mesin pengering', cat: DB, w: 600, d: 600, h: 850, color: 'putih', wall: 1, b: 'dryer' },

  { id: 'desk', name: 'Meja kerja', cat: KJ, w: 1400, d: 650, h: 750, color: 'oak', wall: 1, b: 'desk', table: 1 },
  { id: 'office', name: 'Kerusi pejabat', cat: KJ, w: 600, d: 600, h: 1050, color: 'arang', b: 'office', tuck: 1 },

  { id: 'pendant', name: 'Lampu gantung', cat: HI, w: 450, d: 450, h: 900, z: 'top', color: 'hitam', b: 'pendant', light: 1, hang: 1 },
  { id: 'floorlamp', name: 'Lampu lantai', cat: HI, w: 400, d: 400, h: 1600, color: 'hitam', b: 'floorlamp', light: 1 },
  { id: 'downlight', name: 'Lampu siling', cat: HI, w: 300, d: 300, h: 50, z: 'top', color: 'putih', b: 'downlight', light: 1, hang: 1 },
  { id: 'fan', name: 'Kipas siling', cat: HI, w: 1200, d: 1200, h: 350, z: 'top', color: 'walnut', b: 'fan', hang: 1 },
  { id: 'ac', name: 'Aircond', cat: HI, w: 850, d: 210, h: 290, z: 2250, color: 'putih', wall: 1, hang: 1, b: 'ac' },
  { id: 'rug', name: 'Karpet', cat: HI, w: 2400, d: 1600, h: 12, color: 'krim', b: 'rug', flat: 1 },
  { id: 'rugR', name: 'Karpet bulat', cat: HI, w: 1800, d: 1800, h: 12, color: 'sage', b: 'rugR', flat: 1 },
  { id: 'plant', name: 'Pokok', cat: HI, w: 550, d: 550, h: 1500, color: 'krim', b: 'plant' },
  { id: 'curtain', name: 'Langsir', cat: HI, w: 2000, d: 120, h: 2500, color: 'krim', wall: 1, flat: 1, hang: 1, b: 'curtain' },
  { id: 'art', name: 'Gambar dinding', cat: HI, w: 800, d: 30, h: 1000, z: 1100, color: 'terakota', wall: 1, hang: 1, b: 'art' },
];
// Nama Inggeris bagi semua nama lalai. Carian katalog menggunakannya dalam kedua-dua bahasa.
export const EN_NAMES = {
  'Putih': 'White', 'Krim': 'Cream', 'Kelabu': 'Grey', 'Arang': 'Charcoal', 'Hitam': 'Black', 'Hijau sage': 'Sage green', 'Biru navy': 'Navy blue', 'Terakota': 'Terracotta', 'Mustard': 'Mustard', 'Kayu oak': 'Oak', 'Kayu walnut': 'Walnut', 'Kayu jati': 'Teak',
  'Jubin putih': 'White tiles', 'Jubin kelabu': 'Grey tiles', 'Marmar': 'Marble', 'Simen': 'Cement', 'Karpet': 'Carpet',
  'Kabinet built-in': 'Built-in cabinets', 'Ruang tamu': 'Living room', 'Makan': 'Dining', 'Bilik tidur': 'Bedroom', 'Dapur': 'Kitchen', 'Bilik air': 'Bathroom', 'Kerja': 'Work', 'Lampu & hiasan': 'Lighting & decor',
  'Almari baju': 'Wardrobe', 'Kabinet bawah': 'Kitchen base cabinet', 'Kabinet atas': 'Wall-hung cabinet', 'Kabinet tinggi': 'Tall cabinet', 'Kabinet TV': 'TV cabinet', 'Rak buku': 'Bookshelf', 'Island dapur': 'Kitchen island',
  'Sofa 3 tempat': '3-seater sofa', 'Sofa 2 tempat': '2-seater sofa', 'Sofa L': 'L-shaped sofa', 'Kerusi santai': 'Armchair', 'Meja kopi': 'Coffee table', 'Meja kopi bulat': 'Round coffee table', 'TV dinding': 'Wall-mounted TV',
  'Meja makan': 'Dining table', 'Meja makan bulat': 'Round dining table', 'Kerusi makan': 'Dining chair', 'Kerusi bar': 'Bar stool', 'Katil king': 'King bed', 'Katil queen': 'Queen bed', 'Katil bujang': 'Single bed', 'Meja sisi': 'Bedside table', 'Meja solek': 'Dressing table', 'Cermin': 'Mirror',
  'Peti sejuk': 'Fridge', 'Dapur masak': 'Hob', 'Hood': 'Cooker hood', 'Sinki dapur': 'Kitchen sink', 'Tandas duduk': 'Toilet', 'Sinki basuh muka': 'Wash basin', 'Ruang shower': 'Shower', 'Meja kerja': 'Desk', 'Kerusi pejabat': 'Office chair',
  'Lampu gantung': 'Pendant light', 'Lampu lantai': 'Floor lamp', 'Lampu siling': 'Ceiling light', 'Karpet bulat': 'Round rug', 'Pokok': 'Plant', 'Langsir': 'Curtain', 'Gambar dinding': 'Wall art',
  'Dobi': 'Laundry', 'Kabinet sudut L bawah': 'L-shaped corner base cabinet', 'Kabinet sudut L atas': 'L-shaped corner wall cabinet', 'Kabinet oven': 'Oven cabinet', 'Kabinet kasut': 'Shoe cabinet',
  'Bangku': 'Bench', 'Katil dua tingkat': 'Bunk bed', 'Dapur built-in': 'Built-in hob', 'Microwave': 'Microwave', 'Mesin basuh pinggan': 'Dishwasher',
  'Mesin basuh': 'Washing machine', 'Mesin pengering': 'Dryer', 'Kipas siling': 'Ceiling fan', 'Aircond': 'Air conditioner',
  'Projek baru': 'New project', 'Projek': 'Project', 'Contoh: Apartmen Seri': 'Sample: Seri Apartment', 'Client contoh': 'Sample client', 'Keseluruhan': 'Overview', 'Dari pintu masuk': 'From the entrance',
};
addEN(EN_NAMES);
addEN({
  'Bilik {0}': 'Room {0}', 'Warna {0}': 'Colour {0}', 'Sudut {0}': 'View {0}', 'Cat {0}': 'Paint {0}',
  'Pintu': 'Door', 'Laci': 'Drawers', 'Rak terbuka': 'Open shelves', 'Rak + laci bawah': 'Shelves + drawers below', 'Laci atas + pintu': 'Drawers above + doors', 'Bil. pintu': 'Doors', 'Bil. laci': 'Drawers', 'Bil. rak': 'Shelves', 'Rak dalam': 'Inner shelves',
  'Laci kecil atas + laci besar': 'Small top drawer + deep drawers', 'Bil. laci besar': 'Deep drawers', 'Pintu kaca': 'Glass doors', 'Pintu angkat ke atas': 'Lift-up doors',
  'Rel gantung baju': 'Hanging rail', 'Bil. rel': 'Rails', 'Ruang oven': 'Oven space', 'Bil. laci bawah': 'Drawers below', 'Ruang microwave': 'Microwave space',
  'Ruang kosong untuk mesin': 'Empty space for an appliance', 'Sudut': 'Corner',
});
// Nama lalai atau nama yang dijana ('Bilik 3', 'Warna #aabbcc') dipapar ikut bahasa; nama yang ditaip pengguna kekal.
export function nameOf(s) {
  const made = /^(Bilik|Warna|Sudut|Cat) (\d+|#[0-9a-f]+)$/i.exec(s);
  if (made) return t(made[1] + ' {0}', made[2]);
  return Object.hasOwn(EN_NAMES, s ?? '') ? t(s) : String(s ?? '');
}
export const defOf = t => CATALOG.find(d => d.id === t);

// Kabinet sudut: bucu L di belakang kiri. Setiap sisi sedalam legOf(it).
export const legOf = it => Math.max(100, Math.min(it.leg || defOf(it.type)?.leg || 600, it.w - 150, it.d - 150));
function cornerShape(it) {
  const x = -it.w / 2, y = -it.d / 2, X = -x, Y = -y, a = x + legOf(it), b = y + legOf(it);
  return [['p', [[x, y], [X, y], [X, b], [a, b], [a, Y], [x, Y]]], ['l', a - 20, b - 20, X, b - 20], ['l', a - 20, b - 20, a - 20, Y]];
}
const gapLines = it => gapSpans(it).flatMap(([a, b]) => [a, b].map(v => ['l', v - it.w / 2, -it.d / 2, v - it.w / 2, it.d / 2]));

// Simbol pandangan atas, dalam koordinat barang (0,0 di tengah, depan ke arah +y).
// ['r',x,y,w,h] segi empat · ['c',x,y,r] bulatan · ['l',x1,y1,x2,y2] garis · ['p',titik] poligon
export function symbol(it) {
  const { w, d } = it, def = defOf(it.type), x = -w / 2, y = -d / 2, r = Math.min(w, d) / 2;
  const back = Math.min(220, d * .26), arm = Math.min(180, w * .16);
  const rect = (...a) => ['r', ...a], circle = (...a) => ['c', ...a], line = (...a) => ['l', ...a], body = rect(x, y, w, d);
  const across = at => line(x, at, x + w, at); // garis melintang seluruh lebar
  const round = () => [circle(0, 0, r)], lamp = () => [circle(0, 0, r), line(-r, 0, r, 0), line(0, -r, 0, r)];
  const chair = () => [body, rect(x, y, w, d * .16)];
  const SHAPE = {
    round, rugR: round, stool: round, pendant: lamp, downlight: lamp, floorlamp: lamp, chair, office: chair,
    plant() {
      const leaf = i => { const c = Math.cos(i * Math.PI / 3) * r, s = Math.sin(i * Math.PI / 3) * r; return line(c * .4, s * .4, c, s); };
      return [circle(0, 0, r), circle(0, 0, r * .4), ...[0, 1, 2, 3, 4, 5].map(leaf)];
    },
    sofaL() {
      const s = Math.min(950, d), c = Math.min(950, w / 2), inner = x + w - c;
      return [
        ['p', [[x, y], [x + w, y], [x + w, y + d], [inner, y + d], [inner, y + s], [x, y + s]]],
        line(x + arm, y + back, x + w - arm, y + back), line(x + arm, y, x + arm, y + s), line(inner, y + back, inner, y + s),
      ];
    },
    sofa() {
      const n = def.seats || 1, seat = line(x + arm, y + back, x + w - arm, y + back);
      const out = [body, rect(x, y, arm, d), rect(x + w - arm, y, arm, d), seat];
      for (let i = 1; i < n; i++) { const q = x + arm + (w - 2 * arm) * i / n; out.push(line(q, y + back, q, y + d)); }
      return out;
    },
    bed() {
      const two = w > 1300, pw = two ? w / 2 - 120 : w - 200;
      return [body, rect(x + 80, y + 120, pw, 380), ...(two ? [rect(x + w - 80 - pw, y + 120, pw, 380)] : []), across(y + 680)];
    },
    fan() {
      const blade = a => ['p', [[-.12, .25], [-.12, 1], [.12, 1], [.12, .25]].map(([u, v]) => [Math.cos(a) * u * r - Math.sin(a) * v * r, Math.sin(a) * u * r + Math.cos(a) * v * r])];
      return [circle(0, 0, r * .16), ...[0, 1, 2, 3].map(i => blade(i * Math.PI / 2 + .4))];
    },
    ac: () => [body, across(y + d * .7)], bench: () => [body], microwave: () => [body, line(x + w * .74, y, x + w * .74, y + d)],
    washer: () => [body, circle(0, 0, r * .6), across(y + d - 40)], dryer: () => [body, circle(0, 0, r * .6), across(y + d - 40)], dishwasher: () => [body, across(y + d - 40)],
    bunk: () => [body, rect(x + 120, y + 100, w - 240, 340), across(y + 520), line(x, y + 520, x + w, y + d)],
    cooktop: () => [body, ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => circle(i * w * .23, j * d * .2, r * .3))],
    cabinet: () => def.leg ? cornerShape(it) : [body, ...gapLines(it), across(y + d - 20), ...(it.h > 1400 || it.z > 1000 ? [line(x, y, x + w, y + d - 20)] : [])],
    hob: () => [body, ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => circle(i * w * .22, j * d * .2, r * .26))],
    sink: () => [body, rect(x + w * .2, y + d * .25, w * .6, d * .55), circle(0, y + d * .14, 25)],
    fridge: () => [body, across(y + d - 60)],
    toilet: () => [body, across(y + d * .28), circle(0, y + d * .28 + w * .5 + 40, w * .42)],
    shower: () => [body, line(x, y, x + w, y + d), line(x + w, y, x, y + d)],
    desk: () => [body, across(y + d - 40)],
    rug: () => [body, rect(x + 80, y + 80, w - 160, d - 160)],
  };
  return SHAPE[def.b]?.() || [body];
}
