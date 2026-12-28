// Gaya setiap jenis barang. Data sahaja: tiada three.js atau DOM. Indeks 0 ialah rupa asal.
import { addEN } from './i18n.js';

const SOFA = ['Moden', 'Skandinavia', 'Klasik'], BED = ['Moden', 'Rotan', 'Klasik'], FRONT = ['Muka rata', 'Muka berbingkai', 'Tanpa pemegang'];
export const STYLES = {
  sofa3: SOFA, sofa2: SOFA, sofaL: SOFA, armchair: ['Moden', 'Rotan', 'Klasik bersayap'],
  chair: ['Moden', 'Rotan', 'Industri'], stool: ['Industri', 'Kusyen bersandar'], office: ['Ringkas', 'Eksekutif'],
  dining: ['Moden', 'Industri', 'Klasik'], coffee: ['Moden', 'Industri', 'Rotan'], diningR: ['Satu tiang', 'Empat kaki'], coffeeR: ['Satu tiang', 'Rotan'], desk: ['Kaki besi', 'Kayu berlaci'],
  bedK: BED, bedQ: BED, bedS: BED, night: FRONT,
  cornercab: FRONT, cornerwall: FRONT, ovencab: FRONT, shoecab: FRONT, wardrobe: FRONT, basecab: FRONT, wallcab: FRONT, tallcab: FRONT, tvcab: FRONT, shelf: FRONT, island: FRONT,
  plant: ['Pokok daun lebar', 'Palma', 'Pokok bulat'], pendant: ['Kubah', 'Rotan', 'Bebola'], floorlamp: ['Moden', 'Tiga kaki', 'Tanglung rotan'],
  rug: ['Berjalur tepi', 'Belang'], rugR: ['Berjalur tepi', 'Anyaman jut'], curtain: ['Dua panel', 'Dengan langsir nipis'], mirror: ['Segi empat', 'Melengkung'], art: ['Satu bingkai', 'Set tiga bingkai'],
};
// Nombor gaya yang selamat: tiada, bukan integer atau di luar julat = 0.
export const styleOf = it => { const n = STYLES[it?.type]?.length || 1; return Number.isInteger(it.style) && it.style > 0 && it.style < n ? it.style : 0; };

addEN({
  'Moden': 'Modern', 'Skandinavia': 'Scandinavian', 'Klasik': 'Classic', 'Rotan': 'Rattan', 'Industri': 'Industrial', 'Klasik bersayap': 'Classic wingback', 'Ringkas': 'Simple', 'Eksekutif': 'Executive', 'Kusyen bersandar': 'Padded with back',
  'Muka rata': 'Flat fronts', 'Muka berbingkai': 'Shaker fronts', 'Tanpa pemegang': 'Handleless', 'Satu tiang': 'Pedestal', 'Empat kaki': 'Four legs', 'Kaki besi': 'Metal legs', 'Kayu berlaci': 'Wood with drawers',
  'Pokok daun lebar': 'Broad-leaf plant', 'Palma': 'Palm', 'Pokok bulat': 'Round tree', 'Kubah': 'Dome', 'Bebola': 'Globe', 'Tiga kaki': 'Tripod', 'Tanglung rotan': 'Rattan lantern',
  'Berjalur tepi': 'Bordered', 'Belang': 'Striped', 'Anyaman jut': 'Braided jute', 'Dua panel': 'Two panels', 'Dengan langsir nipis': 'With sheer', 'Segi empat': 'Rectangular', 'Melengkung': 'Arched', 'Satu bingkai': 'Single frame', 'Set tiga bingkai': 'Set of three',
});
