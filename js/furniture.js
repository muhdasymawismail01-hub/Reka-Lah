// Bina model 3D setiap barang secara prosedur. Unit dalam kumpulan: mm (skala 0.001 di scene.js).
// Asalan: tengah tapak barang; y ke atas; depan ke arah +z. Pembina ada dalam js/3d/, ikut kumpulan perabot.
import * as THREE from 'three';
import { defOf } from './catalog.js';
import { styleOf } from './styles.js';
import { kit } from './3d/shapes.js';
import { cabinet } from './3d/cabinet.js';
import { bed } from './3d/bed.js';
import * as seating from './3d/seating.js';
import * as tables from './3d/tables.js';
import * as fixtures from './3d/fixtures.js';
import * as decor from './3d/decor.js';
import * as appliances from './3d/appliances.js';
import { plant } from './3d/plants.js';

// Kunci: id barang dahulu, kemudian jenis binaan (def.b). Nilai: satu pembina, atau senarai pembina mengikut gaya.
const BUILD = { cabinet, bed, plant, ...seating, ...tables, ...fixtures, ...decor, ...appliances };

export function buildItem(it, bulbMat) {
  const g = new THREE.Group(), def = defOf(it.type), build = BUILD[it.type] || BUILD[def.b];
  (Array.isArray(build) ? build[styleOf(it)] || build[0] : build)(kit(g), it, def, g);
  for (const o of g.children) if (o.name === 'mentol') { o.material = bulbMat; o.castShadow = false; o.userData.bulb = true; }
  return g;
}
