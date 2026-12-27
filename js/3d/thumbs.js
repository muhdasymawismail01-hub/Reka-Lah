// Gambar kecil katalog, satu demi satu semasa pelayar lapang.
import * as THREE from 'three';
import { emptyProject, newItem } from '../model.js';
import { buildItem } from '../furniture.js';
import { bulbMaterial } from './materials.js';
import { free } from './shadows.js';
import { roomLight } from './sky.js';

export function createThumbs() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 10, 60000), sun = new THREE.DirectionalLight('#fff6ec', 2.4);
  const bulb = bulbMaterial(.7), blank = emptyProject(), from = new THREE.Vector3(.62, .5, 1).normalize();
  renderer.setSize(176, 176); renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = .95;
  scene.environment = roomLight(renderer); scene.environmentIntensity = .75; sun.position.set(-1, 2, 1.6); scene.add(sun);
  return type => {
    const g = buildItem(newItem(blank, type, 0, 0), bulb), ball = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
    cam.position.copy(ball.center).addScaledVector(from, ball.radius / Math.sin(12.6 * Math.PI / 180)); cam.lookAt(ball.center);
    scene.add(g); renderer.render(scene, cam); scene.remove(g); free(g);
    return renderer.domElement.toDataURL('image/png');
  };
}
