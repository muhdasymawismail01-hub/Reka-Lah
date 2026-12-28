// Kabinet sudut L: satu sisi pada dinding belakang, satu lagi pada dinding kiri. Pintu di kedua-dua muka dalam.
import * as THREE from 'three';
import { legOf } from '../catalog.js';
import { cabinetParts, PANEL as P } from '../model.js';
import { finish, paint, STONE } from './materials.js';
import { kit } from './shapes.js';

// Bongkah berbentuk L yang dalamnya v pada kedua-dua sisi, tanpa jejaring bertindih.
function ell(k, { w, d }, v, h, y, m) {
  k.box(w, h, v, m, 0, y, -d / 2 + v / 2);
  k.box(v, h, d - v, m, -w / 2 + v / 2, y, v / 2);
}
export function corner(k, group, it, drawFront) {
  const { w, d, top } = it, leg = legOf(it), m = finish(it.color), { fronts, y0, y1 } = cabinetParts(it);
  if (y0) ell(k, it, leg - 50, y0, 0, paint('#2a2a2c', .7));
  ell(k, it, leg - P, y1 - y0, y0, m);
  if (top) ell(k, it, leg + 15, top, y1, STONE());
  const turned = new THREE.Group(); // depan kumpulan ini menghadap +x
  turned.rotation.y = Math.PI / 2;
  group.add(turned);
  const door = fronts.find(f => f.t === 'door');
  drawFront({ k, it, m, w, y0, zf: -d / 2 + leg }, { ...door, hinge: 'r' });
  drawFront({ k: kit(turned), it, m, w: d, y0, zf: -w / 2 + leg }, { ...door, x: 0, w: d - leg, hinge: 'l' });
}
