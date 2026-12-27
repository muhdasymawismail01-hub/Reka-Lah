// Kamera: orbit di luar, atau jalan pada paras mata. Sudut disimpan, animasi dan langkah kaki. Unit meter.
import * as THREE from 'three';
import { OrbitControls } from '../../vendor/OrbitControls.js';
import { defOf } from '../catalog.js';
import { inside, wallLen } from '../model.js';
import { bounds } from './house.js';
import { V3 } from './shapes.js';

const EYE = 1.55, RAD = Math.PI / 180, clamp = THREE.MathUtils.clamp;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const tanHalf = deg => Math.tan(deg * RAD / 2), fovOf = tan => 2 * Math.atan(tan) / RAD;
const smooth = k => k * k * (3 - 2 * k), easeInOut = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) || document.querySelector('dialog[open]');

function orbitControls(cam, el, onChange) {
  const orbit = new OrbitControls(cam, el);
  Object.assign(orbit, {
    enableDamping: true, dampingFactor: .12, maxPolarAngle: Math.PI * .49, minDistance: 1, maxDistance: 60, keys: {},
  });
  orbit.listenToKeyEvents(el); orbit.addEventListener('change', onChange);
  return orbit;
}
const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
function blocks(p, w, a, b) { // dinding w memotong laluan a → b, dan bukan di pintu
  const A = w.a.map(v => v / 1000), r = [b[0] - a[0], b[1] - a[1]];
  const s = [(w.b[0] - w.a[0]) / 1000, (w.b[1] - w.a[1]) / 1000], k = cross(r, s);
  if (Math.abs(k) < 1e-9) return false;
  const e = [A[0] - a[0], A[1] - a[1]], t = cross(e, s) / k, u = cross(e, r) / k, at = u * wallLen(w);
  if (t < 0 || t > 1 || u < 0 || u > 1) return false;
  return !p.openings.some(o => o.wall === w.id && o.kind === 'door' && Math.abs(o.pos - at) < o.w / 2 - 60);
}
function canGo(p, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, reach = [b, [0, 1].map(i => b[i] + (b[i] - a[i]) / L * .22)]; // jarak badan
  return !p.walls.some(w => reach.some(q => blocks(p, w, a, q)));
}
function startSpot(p, r) { // sudut bilik paling jauh yang tidak dihalang barang
  let best = r.c, far = 0;
  for (const f of r.faces) {
    const q = [0, 1].map(i => f.p[i] + (f.d[i] + f.n[i]) * 700), l = Math.hypot(q[0] - r.c[0], q[1] - r.c[1]);
    const busy = () => p.items.some(t => t.z < 1000 && !defOf(t.type).flat && Math.hypot(t.x - q[0], t.y - q[1]) < 500);
    if (l > far && inside(q, r.inner) && !busy()) { best = q; far = l; }
  }
  return best;
}

// world() → { p, rooms }; onMode dipanggil setiap kali mod ditetapkan
export function createCamera({ host, el, world, wake, onMode }) {
  const cam = new THREE.PerspectiveCamera(40, 1, .05, 200), orbit = orbitControls(cam, el, wake), keys = new Set();
  let mode = 'orbit', yaw = 0, pitch = 0, tween = null, shot = null; // shot = sudut tersimpan yang sedang dipaparkan
  const walking = () => mode === 'jalan';

  /* ---------- arah dan kanta ---------- */
  const lookVec = () => V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  function aim(target) {
    const v = target.clone().sub(cam.position).normalize();
    yaw = Math.atan2(v.x, -v.z); pitch = Math.asin(clamp(v.y, -1, 1));
  }
  const fovAt = aspect => Math.min(95, Math.max(walking() ? 66 : 38, fovOf(tanHalf(walking() ? 70 : 42) / aspect)));
  function widen(c) { // berapa kali lebih lebar gambar asal daripada skrin ini
    const aspect = c.aspect || 1.5;
    return Math.max(1, tanHalf(fovAt(aspect)) * aspect / (tanHalf(fovAt(cam.aspect)) * cam.aspect));
  }
  function lens() {
    cam.aspect = host.clientWidth / Math.max(1, host.clientHeight); cam.fov = fovAt(cam.aspect); cam.near = walking() ? .05 : .15;
    if (shot && walking() && shot.mode === mode) cam.fov = Math.max(cam.fov, Math.min(104, fovOf(tanHalf(cam.fov) * widen(shot))));
    cam.updateProjectionMatrix();
  }
  function animate(ms, ease, put) {
    const start = performance.now();
    tween = now => { const k = Math.min(1, (now - start) / ms); put(ease(k)); if (k === 1) tween = null; };
  }

  /* ---------- mod dan sudut ---------- */
  function setMode(m, keep) {
    if (m === mode && !keep) return;
    if (!keep) shot = tween = null;
    mode = m; orbit.enabled = !walking(); keys.clear(); lens();
    if (!keep) walking() ? enter() : frame();
    onMode(m); wake();
  }
  function enter() { // masuk bilik pertama, atau berdiri di luar kalau belum ada bilik
    const { p, rooms: [r] } = world(), o = bounds(p), c = r ? r.c : [o.x * 1000, o.z * 1000];
    const [x, y] = r ? startSpot(p, r) : [c[0], c[1] + o.r * 1000 + 1200];
    cam.position.set(x / 1000, EYE, y / 1000); aim(V3(c[0] / 1000, 1.1, c[1] / 1000 + .01));
  }
  function frame() { // seluruh rumah muat dalam skrin
    const { x, z, r: size } = bounds(world().p), r = size + .6, tv = tanHalf(cam.fov), D = Math.max(r / (tv * cam.aspect), r * .82 / tv);
    shot = null; orbit.target.set(x, .3, z);
    cam.position.copy(orbit.target).add(V3(.22, 1.02, 1).normalize().multiplyScalar(D)); orbit.update(); wake();
  }
  const targetNow = () => walking() ? cam.position.clone().add(lookVec().multiplyScalar(2)) : orbit.target.clone();
  function getCam() {
    const list = v => v.toArray().map(q => Math.round(q * 1000) / 1000);
    return { mode, pos: list(cam.position), target: list(targetNow()), aspect: Math.round(cam.aspect * 100) / 100 };
  }
  // skrin lebih sempit daripada semasa sudut disimpan: orbit berundur, jalan guna kanta lebih luas
  function goCam(c, now) {
    const same = c.mode === mode, from = cam.position.clone(), t0 = targetNow(), t1 = V3(...c.target), to = V3(...c.pos);
    shot = c; setMode(c.mode, true);
    if (!walking()) to.sub(t1).multiplyScalar(widen(c)).add(t1);
    const put = k => {
      const t = t0.clone().lerp(t1, k);
      cam.position.lerpVectors(from, to, k);
      if (walking()) aim(t); else { orbit.target.copy(t); orbit.update(); }
      wake();
    };
    tween = null;
    if (!same || now || still()) put(1); else animate(1100, easeInOut, put);
  }

  /* ---------- berjalan ---------- */
  const here = () => [cam.position.x, cam.position.z];
  const stand = (x, z) => { cam.position.x = x; cam.position.z = z; wake(); };
  function walkTo(b) {
    const a = here();
    if (!canGo(world().p, a, b)) return;
    if (still()) { stand(...b); return; }
    const ms = Math.min(1600, 350 + 380 * Math.hypot(b[0] - a[0], b[1] - a[1]));
    animate(ms, smooth, t => stand(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t));
  }
  const held = (plus, minus) => plus.some(k => keys.has(k)) - minus.some(k => keys.has(k));
  function step(dt) {
    const f = held(['w', 'arrowup'], ['s', 'arrowdown']), s = held(['d'], ['a']), turn = held(['arrowright'], ['arrowleft']);
    if (turn) { yaw += turn * dt * 1.6; wake(); }
    if (!f && !s) return;
    const v = 1.9 * dt, dx = (Math.sin(yaw) * f + Math.cos(yaw) * s) * v;
    const dz = (-Math.cos(yaw) * f + Math.sin(yaw) * s) * v, [x, z] = here();
    const way = [[dx, dz], [dx, 0], [0, dz]].find(([i, j]) => (i || j) && canGo(world().p, [x, z], [x + i, z + j])); // gelongsor di dinding
    if (way) stand(x + way[0], z + way[1]);
  }
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
  el.addEventListener('wheel', () => { if (!walking()) shot = null; }, { passive: true });

  return {
    cam, orbit, keys, setMode, frame, getCam, goCam, walkTo, get mode() { return mode; },
    key(e) { // true kalau kekunci ini untuk berjalan
      const ours = walking() && !typing() && !e.ctrlKey && !e.metaKey && /^(w|a|s|d|arrow\w+)$/i.test(e.key);
      if (ours) { keys.add(e.key.toLowerCase()); e.preventDefault(); wake(); }
    },
    look() { if (walking()) cam.lookAt(cam.position.clone().add(lookVec())); },
    turn(dx, dy) { // seretan dalam piksel
      const k = cam.fov / host.clientHeight * RAD * 1.2;
      yaw -= dx * k; pitch = clamp(pitch + dy * k, -1.2, 1.2); wake();
    },
    grab() { tween = null; if (!walking()) shot = null; }, // pengguna mengambil alih kamera
    resize() { lens(); if (shot && !walking() && !tween) goCam(shot, true); },
    tick(now, dt) { tween?.(now); if (walking()) step(dt); else orbit.update(); },
  };
}
