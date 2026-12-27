// Latar dan pantulan: langit rata untuk mod luar, panorama untuk mod jalan.
import * as THREE from 'three';
import { RoomEnvironment } from '../../vendor/RoomEnvironment.js';

function texture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function gradient(g, w, h, stops) {
  const q = g.createLinearGradient(0, 0, 0, h);
  stops.forEach(s => q.addColorStop(...s));
  g.fillStyle = q; g.fillRect(0, 0, w, h);
}
export const sky = (top, bottom) => texture(4, 256, g => gradient(g, 4, 256, [[0, top], [1, bottom]]));

const DAY = {
  stops: [[0, '#7fb0d6'], [.36, '#c3dcec'], [.5, '#f1f4f2'], [.5, '#bcc7ab'], [1, '#93a37f']],
  hills: ['#c5d5d6', '#a6bdb0', '#86a386'],
};
const NIGHT = {
  stops: [[0, '#070b18'], [.42, '#1a2440'], [.5, '#39436a'], [.5, '#0d1118'], [1, '#07090d']],
  hills: ['#1b2440', '#131a2e', '#0c111d'],
};
function drawHill(g, i, color) {
  g.fillStyle = color; g.beginPath(); g.moveTo(0, 540);
  for (let x = 0; x <= 2048; x += 4) {
    const a = x / 2048 * Math.PI * 2, trees = i === 2 ? 3 * Math.abs(Math.sin(a * 90)) : 0;
    g.lineTo(x, 500 + i * 7 - 9 * Math.sin(a * (3 + i) + i * 2) - 5 * Math.sin(a * (11 + i * 4)) - trees);
  }
  g.lineTo(2048, 540); g.fill();
}
function drawTownLights(g) {
  for (let i = 0; i < 90; i++) {
    g.fillStyle = i % 4 ? 'rgba(255,205,130,.75)' : 'rgba(255,240,214,.8)';
    g.fillRect(i * 197.3 % 2048, 508 + i * 7.7 % 18, 2, 2);
  }
}
export function panorama(night) { // langit, bukit dan tanah pada aras mata
  const { stops, hills } = night ? NIGHT : DAY;
  const t = texture(2048, 1024, g => {
    gradient(g, 2048, 1024, stops); hills.forEach((color, i) => drawHill(g, i, color));
    if (night) drawTownLights(g);
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
// pantulan lembut sebuah bilik, untuk bahan berkilat
export const roomLight = renderer => new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
