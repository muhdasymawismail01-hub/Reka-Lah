// Cahaya siang dan malam untuk mod luar (orbit) dan mod jalan. Unit meter.
import * as THREE from 'three';
import { defOf } from '../catalog.js';
import { ceilingAt, inside } from '../model.js';
import { glow } from './ceiling.js';
import { bulbMaterial } from './materials.js';
import { bounds } from './house.js';
import { panorama, sky } from './sky.js';

const BULB_AT = { pendant: () => 60, floorlamp: i => i.h - 150 }; // tinggi mentol dari dasar barang (mm)
export const lampPos = i => [i.x / 1000, (i.z + (BULB_AT[i.type]?.(i) ?? -60)) / 1000, i.y / 1000];
export const lampsOf = p => p.items.filter(i => defOf(i.type).light);

const LOOK = { // sun dan hemi: [kekuatan, warna, warna tanah]
  night: { env: .12, exposure: 1.1, hemi: [.46, '#a09fb4', '#4a3a30'], sun: [.1, '#8fa6e0'], bulb: [2.4, '#ffcf94'], cove: .92 },
  walk: { env: .42, exposure: 1.08, hemi: [1.25, '#fbfaf6', '#d8c8b2'], sun: [5, '#ffe9cc'], bulb: [.25, '#fff1dc'], cove: .4 },
  orbit: { env: .5, exposure: .98, hemi: [.95, '#ffffff', '#cbbba6'], sun: [2.3, '#fff4e6'], bulb: [.25, '#fff1dc'], cove: .4 },
};
function ceilingSpot() {
  const l = new THREE.SpotLight('#ffe0bd', 0, 14, 1.25, .7, 1.7);
  l.castShadow = true; l.visible = false;
  l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.001; l.shadow.normalBias = .02; l.shadow.camera.near = .1;
  return l;
}
function pointLight(pos, power, color = '#ffd8ae') {
  const l = new THREE.PointLight(color, power, 8, 1.7);
  l.position.set(...pos);
  return l;
}
function windowLight({ center, normal, w, h }) { // cahaya langit masuk melalui tingkap, memudar ke dalam bilik
  const l = new THREE.SpotLight('#e9f1f7', Math.min(7, 2.4 * w * h), 9, 1.3, 1, 1.15);
  l.position.set(...center.map((v, i) => v - normal[i] * .7));
  l.target.position.set(...center.map((v, i) => v + normal[i] * 2 - (i === 1 ? .5 : 0)));
  return l;
}

export function createLights(scene, renderer) {
  const hemi = new THREE.HemisphereLight('#ffffff', '#b8a68f', 1), sun = new THREE.DirectionalLight('#fff1dc', 3);
  const lamps = new THREE.Group(), spots = [0, 1, 2].map(ceilingSpot), bulb = bulbMaterial(1);
  const outside = [sky('#c4d8e4', '#f3efe8'), sky('#0c1120', '#28304a')], views = [null, null];
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  scene.add(lamps, hemi, sun, sun.target); for (const l of spots) scene.add(l, l.target);

  function setLook(night, walk) {
    const { env, exposure, ...k } = LOOK[night ? 'night' : walk ? 'walk' : 'orbit'];
    scene.background = walk ? views[+night] ||= panorama(night) : outside[+night];
    scene.environmentIntensity = env; renderer.toneMappingExposure = exposure;
    [hemi.intensity] = k.hemi; hemi.color.set(k.hemi[1]); hemi.groundColor.set(k.hemi[2]);
    [sun.intensity] = k.sun; sun.color.set(k.sun[1]);
    [bulb.emissiveIntensity] = k.bulb; bulb.emissive.set(k.bulb[1]); glow.opacity = k.cove;
  }
  function placeSun(p, walk) {
    const { x, z, r: size } = bounds(p), r = size + 1.5;
    sun.target.position.set(x, 0, z); sun.position.set(x - r * 1.3, r * (walk ? .95 : 1.9), z + r * .55);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: .1, far: r * 6 });
    sun.shadow.camera.updateProjectionMatrix();
  }
  function placeSpots(p, rooms, night) { // malam: satu lampu siling berbayang bagi setiap bilik besar
    spots.forEach((l, i) => {
      const r = rooms[i];
      l.visible = night && !!r;
      if (!l.visible) return;
      const lamp = p.items.find(t => t.type === 'downlight' && inside([t.x, t.y], r.inner));
      const q = lamp ? [lamp.x, lamp.y] : r.c, [x, z] = q.map(v => v / 1000);
      l.position.set(x, ceilingAt(p, q) / 1000 - .09, z); l.target.position.set(x, 0, z);
      l.intensity = Math.min(16, 6 + r.area / 1e6 * .3) * (lamp ? 1.15 : 1);
    });
  }
  function placeLamps(p, house, night, walk) {
    lamps.clear();
    if (night) {
      for (const i of lampsOf(p).slice(0, 8)) lamps.add(pointLight(lampPos(i), i.type === 'downlight' ? 1.2 : 3.6));
      for (const r of house.rooms.slice(0, 6)) {
        lamps.add(pointLight([r.c[0] / 1000, ceilingAt(p, r.c) / 1000 - .9, r.c[1] / 1000], 1.5, '#ffe6c9'));
      }
    } else if (walk) {
      const biggest = house.windows(p).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 4);
      for (const q of biggest) { const l = windowLight(q); lamps.add(l, l.target); }
    }
  }
  return {
    bulb,
    apply(p, house, walk) {
      const night = p.light === 'malam';
      setLook(night, walk); placeSun(p, walk); placeSpots(p, house.rooms, night); placeLamps(p, house, night, walk);
      house.setLight(walk, night); renderer.shadowMap.needsUpdate = true;
    },
  };
}
