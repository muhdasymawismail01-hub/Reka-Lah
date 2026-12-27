// Pandangan 3D: orbit (rumah anak patung) dan jalan (paras mata). 1 unit = 1 meter.
import * as THREE from 'three';
import { OrbitControls } from './../vendor/OrbitControls.js';
import { RoomEnvironment } from './../vendor/RoomEnvironment.js';
import { rooms, wallDir, wallLen, openingsOnFace, faceItems, inside, newItem, emptyProject, clone } from './model.js';
import { defOf } from './catalog.js';
import { buildItem, floorMaterial } from './furniture.js';

const EYE = 1.55, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sky = (a, b) => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const free = g => g.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });

export function createView(host, hooks) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; host.append(renderer.domElement);
  const el = renderer.domElement; el.tabIndex = 0; el.setAttribute('aria-label', 'Pandangan 3D');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .05, 200), pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  const root = new THREE.Group(); root.scale.setScalar(.001); scene.add(root);
  const shell = new THREE.Group(), stuff = new THREE.Group(), lamps = new THREE.Group(); root.add(shell, stuff); scene.add(lamps);
  const hemi = new THREE.HemisphereLight('#ffffff', '#b8a68f', 1), sun = new THREE.DirectionalLight('#fff1dc', 3); scene.add(hemi, sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sun.shadow.radius = 4;
  const day = sky('#c4d8e4', '#f3efe8'), night = sky('#0c1120', '#28304a'), bulb = new THREE.MeshStandardMaterial({ color: '#fff6e6', emissive: '#ffd49a', emissiveIntensity: 1, side: THREE.DoubleSide });
  const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.filter = 'blur(9px)'; g.fillStyle = '#000'; g.fillRect(22, 22, 84, 84); return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); })();
  const orbit = new OrbitControls(cam, el); orbit.enableDamping = true; orbit.dampingFactor = .12; orbit.maxPolarAngle = Math.PI * .49; orbit.minDistance = 1; orbit.maxDistance = 60; orbit.listenToKeyEvents(el); orbit.keys = {};
  const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#8b2f9c', depthTest: false, transparent: true })); box.renderOrder = 9; box.visible = false; root.add(box);

  let p = null, sel = null, mode = 'orbit', active = false, clean = false, dirty = true, tween = null, yaw = 0, pitch = 0, walls = [], items = new Map(), backs = new Map(), R = [], shellKey = '', last = 0;
  const keys = new Set(), wake = () => { dirty = true; }; orbit.addEventListener('change', wake);

  /* ---------- binaan ---------- */
  const paint = new Map(), mat = (hex, r = .92) => { const k = hex + r; if (!paint.has(k)) paint.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: r, envMapIntensity: .55 })); return paint.get(k); };
  const glass = new THREE.MeshStandardMaterial({ color: '#d7e8ee', roughness: .05, transparent: true, opacity: .16 });
  function slab(g, m, x0, x1, y0, y1, z0, z1, cast = true) { if (x1 - x0 < 1 || y1 - y0 < 1) return; const q = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); q.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); q.castShadow = cast; q.receiveShadow = true; g.add(q); return q; }
  function buildShell() {
    const key = JSON.stringify([p.walls, p.openings, p.rooms, p.height, p.wallColor]); if (key === shellKey) return; shellKey = key;
    free(shell); shell.clear(); walls = []; R = rooms(p); const H = p.height;
    for (const w of p.walls) {
      const d = wallDir(w), L = wallLen(w), h = w.t / 2, joined = e => p.walls.some(v => v !== w && [v.a, v.b].some(q => Math.hypot(q[0] - e[0], q[1] - e[1]) < 2));
      const g = new THREE.Group(), stub = new THREE.Group(); for (const q of [g, stub]) { q.position.set(w.a[0], 0, w.a[1]); q.rotation.y = -Math.atan2(d[1], d[0]); shell.add(q); }
      const m = mat(w.color || p.wallColor), white = mat('#f6f4ef', .5), e0 = joined(w.a) ? 1 - h : 0, e1 = L + (joined(w.b) ? h - 1 : 0); let at = e0;
      const O = p.openings.filter(o => o.wall === w.id).sort((a, b) => a.pos - b.pos);
      for (const o of O) {
        const a = o.pos - o.w / 2, b = o.pos + o.w / 2, top = o.sill + o.h; slab(g, m, at, a, 0, H, -h, h); slab(g, m, a, b, top, H, -h, h); slab(stub, mat('#5a5560'), at, a, 0, 90, -h, h);
        const f = 45, z = h + 8; slab(g, white, a, a + f, o.sill, top, -z, z); slab(g, white, b - f, b, o.sill, top, -z, z); slab(g, white, a + f, b - f, top - f, top, -z, z);
        if (o.kind === 'window') {
          slab(g, m, a, b, 0, o.sill, -h, h); slab(stub, mat('#5a5560'), a, b, 0, 90, -h, h); slab(g, white, a, b, o.sill, o.sill + 30, -z - 25, z + 25);
          const n = Math.max(1, Math.round(o.w / 900)); for (let i = 1; i < n; i++) { const x = a + o.w * i / n; slab(g, white, x - 22, x + 22, o.sill, top, -25, 25); }
          slab(g, glass, a + f, b - f, o.sill + 30, top - f, -4, 4, false);
        } else {
          const leaf = new THREE.Group(), v = o.swing ? -1 : 1, lw = o.w - 2 * f - 6; slab(leaf, mat('#e9e4da', .5), 0, lw, 8, top - f - 4, -20, 20); for (const s of [-1, 1]) { slab(leaf, mat('#2a2a2c', .4), lw - 130, lw - 40, 995, 1010, s * 45 - 7, s * 45 + 7); slab(leaf, mat('#2a2a2c', .4), lw - 60, lw - 40, 990, 1015, Math.min(0, s * 45), Math.max(0, s * 45)); }
          leaf.position.set(o.flip ? b - f - 3 : a + f + 3, 0, v * (h - 20)); const t = 78 * Math.PI / 180; leaf.rotation.y = o.flip ? Math.PI + v * t : -v * t; g.add(leaf);
        }
        at = b;
      }
      slab(g, m, at, e1, 0, H, -h, h); slab(stub, mat('#5a5560'), at, e1, 0, 90, -h, h);
      const sides = R.flatMap(r => r.edges.filter(e => e.wall === w).map(e => e.n));
      for (const r of R) for (const e of r.edges) if (e.wall === w) { // papan kaki dinding
        const proj = q => (q[0] - w.a[0]) * d[0] + (q[1] - w.a[1]) * d[1], s = Math.sign(e.n[0] * -d[1] + e.n[1] * d[0]); let u = Math.min(proj(e.p), proj(e.q)); const end = Math.max(proj(e.p), proj(e.q)), z = s > 0 ? [h, h + 12] : [-h - 12, -h];
        for (const o of [...O.filter(o => o.kind === 'door'), null]) { slab(g, white, u, o ? o.pos - o.w / 2 : end, 0, 80, ...z, false); if (o) u = o.pos + o.w / 2; }
      }
      walls.push({ w, g, stub, sides, a: w.a, d });
    }
    for (const r of R) {
      const s = new THREE.Shape(r.poly.map(q => new THREE.Vector2(q[0] / 1000, q[1] / 1000)));
      const mk = (m, y, down) => { const geo = new THREE.ShapeGeometry(s), q = new THREE.Mesh(geo, m); q.scale.setScalar(1000); q.rotation.x = Math.PI / 2; q.position.y = y; const ps = geo.attributes.position, idx = geo.index.array; // ShapeGeometry menghadap +z; putaran ini menghadapkannya ke bawah
        if (!down) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; const n = geo.attributes.normal; for (let i = 0; i < ps.count; i++) n.setZ(i, -1); } q.receiveShadow = true; shell.add(q); return q; };
      mk(floorMaterial(r.floor), 0, false).userData.floor = true; const c = mk(mat('#fbfaf7'), p.height, true); c.userData.ceil = true;
    }
  }
  function buildStuff() {
    const seen = new Set();
    for (const it of p.items) {
      seen.add(it.id); const { x, y, rot, name, note, ...shape } = it, key = JSON.stringify(shape); let q = items.get(it.id);
      if (!q || q.key !== key) {
        if (q) { free(q.g); stuff.remove(q.g); } const g = new THREE.Group(), body = buildItem(it, bulb); body.position.y = it.z; g.add(body); g.userData.id = it.id;
        if (it.z < 40 && !defOf(it.type).flat) { const s = new THREE.Mesh(new THREE.PlaneGeometry(it.w * 1.5 + 60, it.d * 1.5 + 60), blob); s.rotation.x = -Math.PI / 2; s.position.y = 17; s.userData.blob = true; g.add(s); }
        q = { g, key }; items.set(it.id, q); stuff.add(g);
      }
      q.g.position.set(x, 0, y); q.g.rotation.y = -rot * Math.PI / 180;
    }
    for (const [id, q] of items) if (!seen.has(id)) { free(q.g); stuff.remove(q.g); items.delete(id); }
    backs = new Map(); for (const r of R) for (const f of r.faces) for (const q of faceItems(p, f)) if (q.front && q.k < 25 && (defOf(q.it.type).hang || q.it.h > 1300)) backs.set(q.it.id, f.walls);
    const it = sel && p.items.find(i => i.id === sel); box.visible = !!it && !clean;
    if (it) { box.scale.set(it.w + 10, it.h + 10, it.d + 10); box.position.set(it.x, it.z + it.h / 2, it.y); box.rotation.y = -it.rot * Math.PI / 180; }
  }
  function light() {
    const n = p.light === 'malam', walk = mode === 'jalan'; scene.background = n ? night : day; scene.environmentIntensity = n ? .1 : walk ? .5 : .55; renderer.toneMappingExposure = n ? 1.15 : 1.02;
    hemi.intensity = n ? .22 : walk ? .75 : .7; hemi.color.set(n ? '#7f92c9' : '#ffffff'); hemi.groundColor.set(n ? '#3b3040' : '#c9b8a2'); sun.intensity = n ? .12 : walk ? 4.2 : 2.6; sun.color.set(n ? '#8fa6e0' : '#ffefd8'); bulb.emissiveIntensity = n ? 2.4 : .5;
    const P = p.walls.flatMap(w => [w.a, w.b]), X = P.map(q => q[0] / 1000), Z = P.map(q => q[1] / 1000), x = P.length ? (Math.min(...X) + Math.max(...X)) / 2 : 0, z = P.length ? (Math.min(...Z) + Math.max(...Z)) / 2 : 0, r = P.length ? Math.hypot(Math.max(...X) - x, Math.max(...Z) - z) + 1.5 : 6;
    sun.target.position.set(x, 0, z); sun.position.set(x - r * 1.3, r * (walk ? .95 : 1.9), z + r * .55); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: .1, far: r * 6 }); sun.shadow.camera.updateProjectionMatrix();
    lamps.clear();
    const add = (x, y, z, i, c = '#ffd3a0', far = 9) => { const l = new THREE.PointLight(c, i, far, 1.7); l.position.set(x, y, z); lamps.add(l); };
    if (n) { p.items.filter(i => defOf(i.type).light).slice(0, 8).forEach(i => add(i.x / 1000, (i.z + (i.type === 'floorlamp' ? i.h - 100 : i.type === 'pendant' ? 60 : -80)) / 1000, i.y / 1000, i.type === 'downlight' ? 7 : 5)); R.slice(0, 6).forEach(q => add(q.c[0] / 1000, p.height / 1000 - .4, q.c[1] / 1000, 2.6, '#ffe2bd')); }
    else if (walk) R.slice(0, 6).forEach(q => add(q.c[0] / 1000, p.height / 1000 - .5, q.c[1] / 1000, 2.2, '#fff6ea', 12));
    shell.traverse(o => { if (o.userData.ceil) o.castShadow = walk; });
  }
  // sorok dinding yang membelakangi kamera supaya dalam bilik nampak
  function cull() {
    const cx = cam.position.x * 1000, cy = cam.position.z * 1000, gone = new Set(), o = mode === 'orbit';
    for (const q of walls) {
      let hide = false; if (o) { const side = n => (cx - q.a[0]) * n[0] + (cy - q.a[1]) * n[1]; if (q.sides.length === 1) hide = side(q.sides[0]) < 0; else if (q.sides.length > 1) { const t = orbit.target, n = q.sides[0], s1 = side(n), s2 = (t.x * 1000 - q.a[0]) * n[0] + (t.z * 1000 - q.a[1]) * n[1]; hide = s1 * s2 < 0 && Math.abs(s1) > 200 && cam.position.y < Math.hypot(cam.position.x - t.x, cam.position.z - t.z) * 1.1; } }
      q.g.visible = !hide; q.stub.visible = hide; if (hide) gone.add(q.w.id); q.g.traverse(m => { if (m.isMesh && m.material !== glass) m.castShadow = !o; });
    }
    for (const [id, q] of items) q.g.visible = !(backs.get(id)?.some(w => gone.has(w)));
  }

  /* ---------- kamera ---------- */
  const lookVec = () => new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const aim = t => { const v = t.clone().sub(cam.position).normalize(); yaw = Math.atan2(v.x, -v.z); pitch = Math.asin(THREE.MathUtils.clamp(v.y, -1, 1)); };
  function lens() { const a = host.clientWidth / Math.max(1, host.clientHeight); cam.aspect = a; const want = mode === 'jalan' ? 66 : 38, minH = (mode === 'jalan' ? 70 : 42) * Math.PI / 180; cam.fov = Math.min(95, Math.max(want, 2 * Math.atan(Math.tan(minH / 2) / a) * 180 / Math.PI)); cam.updateProjectionMatrix(); }
  function setMode(m, keep) {
    if (m === mode && !keep) return; mode = m; orbit.enabled = m === 'orbit'; keys.clear(); lens();
    if (!keep) { tween = null; if (m === 'orbit') frame(); else { const r = R[0]; const c = r ? r.c : [0, 0]; let b = [c, 0]; if (r) for (const [i, f] of r.faces.entries()) { const q = [f.p[0] + f.d[0] * 700 + f.n[0] * 700, f.p[1] + f.d[1] * 700 + f.n[1] * 700], l = Math.hypot(q[0] - c[0], q[1] - c[1]); if (inside(q, r.inner) && l > b[1] && !p.items.some(t => t.z < 1000 && !defOf(t.type).flat && Math.hypot(t.x - q[0], t.y - q[1]) < 500)) b = [q, l]; } cam.position.set(b[0][0] / 1000, EYE, b[0][1] / 1000); aim(new THREE.Vector3(c[0] / 1000, 1.1, c[1] / 1000 + .01)); } }
    if (p) light(); wake(); hooks.mode?.(m);
  }
  function frame() {
    const P = p.walls.flatMap(w => [w.a, w.b]), X = P.map(q => q[0] / 1000), Z = P.map(q => q[1] / 1000); const x0 = P.length ? Math.min(...X) : -2, x1 = P.length ? Math.max(...X) : 2, z0 = P.length ? Math.min(...Z) : -2, z1 = P.length ? Math.max(...Z) : 2, r = Math.hypot(x1 - x0, z1 - z0) / 2 + .6;
    const vf = cam.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * cam.aspect), D = Math.max(r / Math.tan(hf), r * .82 / Math.tan(vf)); orbit.target.set((x0 + x1) / 2, .3, (z0 + z1) / 2); const v = new THREE.Vector3(.22, 1.02, 1).normalize().multiplyScalar(D); cam.position.copy(orbit.target).add(v); orbit.update(); wake();
  }
  const getCam = () => { const t = mode === 'orbit' ? orbit.target : cam.position.clone().add(lookVec().multiplyScalar(2)), r = v => v.toArray().map(q => Math.round(q * 1000) / 1000); return { mode, pos: r(cam.position), target: r(t) }; };
  function goCam(c) {
    const same = c.mode === mode, from = cam.position.clone(), t0 = new THREE.Vector3(...getCam().target); setMode(c.mode, true); const to = new THREE.Vector3(...c.pos), t1 = new THREE.Vector3(...c.target);
    const put = k => { cam.position.lerpVectors(from, to, k); const t = t0.clone().lerp(t1, k); if (mode === 'orbit') { orbit.target.copy(t); orbit.update(); } else aim(t); wake(); };
    if (!same || still()) { tween = null; put(1); } else { const s = performance.now(); tween = now => { const k = Math.min(1, (now - s) / 1100), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; put(e); if (k === 1) tween = null; }; }
  }
  // boleh lalu? hanya melalui pintu
  function canGo(a, b) {
    const x = (u, v) => u[0] * v[1] - u[1] * v[0];
    for (const w of p.walls) for (const pad of [0, .22]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = [b[0] + (b[0] - a[0]) / L * pad, b[1] + (b[1] - a[1]) / L * pad], A = [w.a[0] / 1000, w.a[1] / 1000], r = [q[0] - a[0], q[1] - a[1]], s = [(w.b[0] - w.a[0]) / 1000, (w.b[1] - w.a[1]) / 1000], k = x(r, s); if (Math.abs(k) < 1e-9) continue; const e = [A[0] - a[0], A[1] - a[1]], t = x(e, s) / k, u = x(e, r) / k; if (t < 0 || t > 1 || u < 0 || u > 1) continue; const at = u * wallLen(w); if (!p.openings.some(o => o.wall === w.id && o.kind === 'door' && Math.abs(o.pos - at) < o.w / 2 - 60)) return false; }
    return true;
  }
  function step(dt) {
    const f = (keys.has('w') || keys.has('arrowup')) - (keys.has('s') || keys.has('arrowdown')), s = keys.has('d') - keys.has('a'), t = keys.has('arrowright') - keys.has('arrowleft'); if (t) { yaw += t * dt * 1.6; wake(); } if (!f && !s) return;
    const v = 1.9 * dt, dx = (Math.sin(yaw) * f + Math.cos(yaw) * s) * v, dz = (-Math.cos(yaw) * f + Math.sin(yaw) * s) * v, a = [cam.position.x, cam.position.z]; for (const [x, z] of [[dx, dz], [dx, 0], [0, dz]]) if ((x || z) && canGo(a, [a[0] + x, a[1] + z])) { cam.position.x += x; cam.position.z += z; break; } wake();
  }

  /* ---------- tetikus dan sentuhan ---------- */
  const ray = new THREE.Raycaster(), ndc = e => { const r = el.getBoundingClientRect(); return new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); };
  const onPlane = (e, y) => { ray.setFromCamera(ndc(e), cam); const v = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), v) && [v.x * 1000, v.z * 1000]; };
  function hit(e) { ray.setFromCamera(ndc(e), cam); const V = walls.filter(q => q.g.visible).map(q => q.g), S = [...items.values()].filter(q => q.g.visible).map(q => q.g), F = shell.children.filter(o => o.userData.floor); const h = ray.intersectObjects([...S, ...V, ...F], true).find(q => !q.object.userData.blob && q.object.material !== glass); if (!h) return null; let o = h.object; while (o && !o.userData.id && o !== root) o = o.parent; return { id: o?.userData.id, floor: h.object.userData.floor, pt: h.point }; }
  let press = null; const touches = new Set();
  el.addEventListener('pointerdown', e => {
    touches.add(e.pointerId); el.focus({ preventScroll: true }); tween = null; if (e.button || touches.size > 1) { if (press?.drag) hooks.end(); press = null; return; } const h = hit(e); press = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, h, moved: false };
    // barang yang sudah dipilih boleh diseret; yang belum dipilih, ketik dahulu
    if (!clean && h?.id && (h.id === sel || e.pointerType === 'mouse')) { const it = p.items.find(i => i.id === h.id), y = h.pt.y, g = onPlane(e, y); if (g && (h.id === sel || mode === 'orbit')) { press.drag = { id: h.id, y, dx: it.x - g[0], dy: it.y - g[1] }; orbit.enabled = false; } }
    el.setPointerCapture(e.pointerId);
  }, true);
  el.addEventListener('pointermove', e => {
    if (!press) { if (!clean && e.pointerType === 'mouse' && !e.buttons) el.style.cursor = hit(e)?.id ? 'grab' : ''; return; } if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) press.moved = true; if (!press.moved) return;
    if (press.drag) { const g = onPlane(e, press.drag.y); if (g) hooks.drag(press.drag.id, g[0] + press.drag.dx, g[1] + press.drag.dy, e.altKey); }
    else if (mode === 'jalan') { const k = cam.fov / host.clientHeight * Math.PI / 180 * 1.2; yaw -= (e.clientX - press.lx) * k; pitch = THREE.MathUtils.clamp(pitch + (e.clientY - press.ly) * k, -1.2, 1.2); wake(); }
    press.lx = e.clientX; press.ly = e.clientY;
  });
  const up = e => {
    touches.delete(e.pointerId); const q = press; press = null; orbit.enabled = mode === 'orbit'; if (!q) return; if (q.drag && q.moved) { hooks.end(); return; } if (q.moved || e.type === 'pointercancel') return;
    if (mode === 'jalan' && q.h?.floor) { const a = [cam.position.x, cam.position.z], b = [q.h.pt.x, q.h.pt.z]; if (canGo(a, b)) { const s = performance.now(), d = Math.min(1600, 350 + 380 * Math.hypot(b[0] - a[0], b[1] - a[1])); if (still()) { cam.position.x = b[0]; cam.position.z = b[1]; } else tween = now => { const k = Math.min(1, (now - s) / d), t = k * k * (3 - 2 * k); cam.position.x = a[0] + (b[0] - a[0]) * t; cam.position.z = a[1] + (b[1] - a[1]) * t; wake(); if (k === 1) tween = null; }; wake(); } }
    if (!clean) hooks.select(q.h?.id || null);
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) || document.querySelector('dialog[open]');
  addEventListener('keydown', e => { if (active && mode === 'jalan' && !typing() && !e.ctrlKey && !e.metaKey && /^(w|a|s|d|arrow\w+)$/i.test(e.key)) { keys.add(e.key.toLowerCase()); e.preventDefault(); wake(); } }); addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());

  const size = () => { if (!host.clientWidth) return; renderer.setSize(host.clientWidth, host.clientHeight, false); lens(); wake(); }; const ro = new ResizeObserver(size); ro.observe(host);
  const draw = () => { if (mode === 'jalan') cam.lookAt(cam.position.clone().add(lookVec())); cull(); renderer.render(scene, cam); };
  function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!active || !p || !host.clientWidth) return; tween?.(now); if (mode === 'jalan') step(dt); else orbit.update(); if (dirty) { dirty = false; draw(); } }
  requestAnimationFrame(loop);
  let framed = null;
  return {
    update(project, id) { p = project; sel = id; buildShell(); buildStuff(); light(); if (framed !== p.id) { framed = p.id; if (host.clientWidth) size(); setMode('orbit', true); frame(); } wake(); },
    setMode, frame, getCam, goCam, get mode() { return mode; }, setActive(a) { active = a; if (a) { size(); wake(); } else keys.clear(); }, setClean(c) { clean = c; if (p) buildStuff(); wake(); },
    toPlan: (x, y) => onPlane({ clientX: x, clientY: y }, 0),
    async photo(W = 2560) { // gambar resolusi tinggi pada sudut semasa
      const a = host.clientWidth / host.clientHeight, H = Math.round(W / a), b = box.visible, k = Math.min(1, renderer.capabilities.maxTextureSize / Math.max(W, H)); box.visible = false; const pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(Math.round(W * k), Math.round(H * k), false); draw();
      const done = new Promise((ok, no) => el.toBlob(q => q ? ok(q) : no(new Error('Gambar gagal dijana.')), 'image/png')); try { return await done; } finally { renderer.setPixelRatio(pr); box.visible = b; size(); draw(); }
    },
  };
}

// Gambar kecil katalog, satu demi satu semasa pelayar lapang.
export function createThumbs() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 10, 60000), pm = new THREE.PMREMGenerator(r); r.setSize(176, 176); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .75;
  const l = new THREE.DirectionalLight('#fff3e2', 2.2); l.position.set(-1, 2, 1.6); s.add(l); const bulb = new THREE.MeshStandardMaterial({ color: '#fff6e6', emissive: '#ffd49a', emissiveIntensity: .7, side: THREE.DoubleSide }), blank = emptyProject();
  return type => { const it = newItem(blank, type, 0, 0), g = buildItem(clone(it), bulb); s.add(g); const b = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere()); c.position.copy(b.center).add(new THREE.Vector3(.62, .5, 1).normalize().multiplyScalar(b.radius / Math.sin(12.6 * Math.PI / 180))); c.lookAt(b.center); r.render(s, c); s.remove(g); free(g); return r.domElement.toDataURL('image/png'); };
}
