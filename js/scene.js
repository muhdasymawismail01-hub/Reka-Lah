// Pandangan 3D: orbit (rumah anak patung) dan jalan (paras mata). 1 unit = 1 meter.
import * as THREE from 'three';
import { OrbitControls } from './../vendor/OrbitControls.js';
import { RoomEnvironment } from './../vendor/RoomEnvironment.js';
import { rooms, wallDir, wallLen, faceItems, inside, newItem, emptyProject, clone } from './model.js';
import { defOf } from './catalog.js';
import { buildItem, floorMaterial } from './furniture.js';
import { t as tr, addEN, onLang } from './i18n.js';

addEN({ 'Pandangan 3D': '3D view', 'Gambar gagal dijana.': 'The image could not be created.' });

const EYE = 1.55, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sky = (a, b) => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
// pemandangan luar untuk mod jalan: langit, bukit dan tanah pada aras mata
const pano = n => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 1024); (n ? [[0, '#070b18'], [.42, '#1a2440'], [.5, '#39436a'], [.5, '#0d1118'], [1, '#07090d']] : [[0, '#7fb0d6'], [.36, '#c3dcec'], [.5, '#f1f4f2'], [.5, '#bcc7ab'], [1, '#93a37f']]).forEach(e => q.addColorStop(...e)); g.fillStyle = q; g.fillRect(0, 0, 2048, 1024);
  (n ? ['#1b2440', '#131a2e', '#0c111d'] : ['#c5d5d6', '#a6bdb0', '#86a386']).forEach((f, i) => { g.fillStyle = f; g.beginPath(); g.moveTo(0, 540); for (let x = 0; x <= 2048; x += 4) { const a = x / 2048 * Math.PI * 2; g.lineTo(x, 500 + i * 7 - 9 * Math.sin(a * (3 + i) + i * 2) - 5 * Math.sin(a * (11 + i * 4)) - (i === 2 ? 3 * Math.abs(Math.sin(a * 90)) : 0)); } g.lineTo(2048, 540); g.fill(); });
  if (n) for (let i = 0; i < 90; i++) { g.fillStyle = i % 4 ? 'rgba(255,205,130,.75)' : 'rgba(255,240,214,.8)'; g.fillRect(i * 197.3 % 2048, 508 + i * 7.7 % 18, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; return t;
};
const helper = m => { m.userData.helper = m.userData.blob = true; m.castShadow = m.receiveShadow = false; return m; }; // bukan benda sebenar: diabaikan oleh klik dan oleh render.js
const free = g => g.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });

export function createView(host, hooks) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; /* bayang dikira semula hanya apabila susunan berubah */ renderer.shadowMap.type = THREE.PCFSoftShadowMap; host.append(renderer.domElement);
  const el = renderer.domElement; el.tabIndex = 0; const label = () => el.setAttribute('aria-label', tr('Pandangan 3D')); label(); onLang(label);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .05, 200), pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  const root = new THREE.Group(); root.scale.setScalar(.001); scene.add(root);
  const shell = new THREE.Group(), stuff = new THREE.Group(), lamps = new THREE.Group(); root.add(shell, stuff); scene.add(lamps);
  const hemi = new THREE.HemisphereLight('#ffffff', '#b8a68f', 1), sun = new THREE.DirectionalLight('#fff1dc', 3); scene.add(hemi, sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  const day = sky('#c4d8e4', '#f3efe8'), night = sky('#0c1120', '#28304a'), view = [null, null], bulb = new THREE.MeshStandardMaterial({ color: '#fff6e6', emissive: '#ffd49a', emissiveIntensity: 1, side: THREE.DoubleSide });
  // bayang sentuh: kabur tetap dalam mm (9 petak), tidak bergantung pada ctx.filter yang tiada di Safari
  const soft = (() => { const N = 64, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N), f = v => { const t = Math.min(1, 2 * Math.min(v, N - 1 - v) / (N - 2)); return t * t * (3 - 2 * t); }; for (let i = 0; i < N * N; i++) d.data[i * 4 + 3] = 255 * f(i % N) * f(i / N | 0); g.putImageData(d, 0, 0); return new THREE.CanvasTexture(c); })();
  const under = o => new THREE.MeshBasicMaterial({ color: '#1a120a', map: soft, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), dark = under(.55), faint = under(.24);
  function blob(w, d, m, x = 0, z = 0) { const X = [w, d].map(v => { const i = Math.min(110, v / 2 - 1), o = v / 2 + 100; return [-o, i - v / 2, v / 2 - i, o]; }), U = [0, .5, .5, 1], P = [], T = [], I = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { P.push(X[0][i] + x, 17, X[1][j] + z); T.push(U[i], U[j]); if (i < 3 && j < 3) { const a = j * 4 + i; I.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return helper(new THREE.Mesh(g, m)); }
  function contact(it) { // barang berkaki: nipis; barang padat: pekat
    const b = defOf(it.type).b, r = Math.min(it.w, it.d); if (b === 'sofaL') { const s = Math.min(950, it.d), c = Math.min(950, it.w / 2); return [blob(it.w, s, dark, 0, (s - it.d) / 2), blob(c, it.d, dark, (it.w - c) / 2)]; }
    if (['table', 'chair', 'stool', 'desk', 'office'].includes(b) || it.type === 'basin') return [blob(it.w, it.d, faint)]; if (b === 'round') return [blob(r, r, faint), blob(r * .5, r * .5, dark)]; if (b === 'plant' || b === 'floorlamp') { const q = b === 'plant' ? Math.min(r * .5, Math.min(380, it.h * .28) * .9) : r * .6; return [blob(q, q, dark)]; } return [blob(it.w, it.d, dark)];
  }
  // gelap lembut di pertemuan dinding, lantai dan siling
  const aoMat = new THREE.MeshBasicMaterial({ color: '#241a12', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  function strips() {
    const P = [], C = [], I = []; return {
      add(o, u, v, n, k) { const s = P.length / 3, V = new THREE.Vector3(...v), up = new THREE.Vector3(...u).cross(V).dot(new THREE.Vector3(...n)) > 0; [[0, 1], [.12, .62], [.32, .3], [.6, .1], [1, 0]].forEach(([t, a], j) => { for (const e of [0, 1]) { for (let i = 0; i < 3; i++) P.push(o[i] + n[i] * 3 + u[i] * e + v[i] * t); C.push(1, 1, 1, a * k); } if (j) { const q = s + j * 2; up ? I.push(q - 2, q - 1, q + 1, q - 2, q + 1, q) : I.push(q - 2, q + 1, q - 1, q - 2, q, q + 1); } }); },
      mesh() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); return helper(new THREE.Mesh(g, aoMat)); },
    };
  }
  const roof = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), yard = document.createElement('canvas'); yard.width = yard.height = 256; const yardTex = new THREE.CanvasTexture(yard), yardMat = new THREE.MeshBasicMaterial({ map: yardTex, transparent: true, opacity: .5, depthWrite: false });
  const spots = [0, 1, 2].map(() => { const l = new THREE.SpotLight('#ffe0bd', 0, 14, 1.25, .7, 1.7); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.001; l.shadow.normalBias = .02; l.shadow.camera.near = .1; l.visible = false; scene.add(l, l.target); return l; });
  const orbit = new OrbitControls(cam, el); orbit.enableDamping = true; orbit.dampingFactor = .12; orbit.maxPolarAngle = Math.PI * .49; orbit.minDistance = 1; orbit.maxDistance = 60; orbit.listenToKeyEvents(el); orbit.keys = {};
  const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#8b2f9c', depthTest: false, transparent: true })); helper(box); box.renderOrder = 9; box.visible = false; root.add(box);

  let p = null, sel = null, mode = 'orbit', active = false, clean = false, dirty = true, tween = null, yaw = 0, pitch = 0, walls = [], items = new Map(), backs = new Map(), R = [], shellKey = '', castKey = '', last = 0, shot = null;
  const keys = new Set(), wake = () => { dirty = true; }; orbit.addEventListener('change', wake); el.addEventListener('wheel', () => { if (mode === 'orbit') shot = null; }, { passive: true });

  /* ---------- binaan ---------- */
  const paint = new Map(), mat = (hex, r = .92) => { const k = hex + r; if (!paint.has(k)) paint.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: r, envMapIntensity: .55, shadowSide: THREE.DoubleSide })); return paint.get(k); };
  const glass = new THREE.MeshStandardMaterial({ color: '#d7e8ee', roughness: .05, transparent: true, opacity: .12, depthWrite: false });
  function slab(g, m, x0, x1, y0, y1, z0, z1, cast = true) { if (x1 - x0 < 1 || y1 - y0 < 1) return; const q = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); q.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); q.castShadow = cast; q.receiveShadow = true; g.add(q); return q; }
  // had kawasan dalam meter: dinding, atau barang kalau tiada dinding
  function bounds() { const P = p.walls.length ? p.walls.flatMap(w => [w.a, w.b]) : p.items.flatMap(i => [[i.x - i.w / 2, i.y - i.d / 2], [i.x + i.w / 2, i.y + i.d / 2]]), X = P.map(q => q[0] / 1000), Z = P.map(q => q[1] / 1000), [x0, x1, z0, z1] = P.length ? [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)] : [-2, 2, -2, 2]; return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.max(1, Math.hypot(x1 - x0, z1 - z0) / 2) }; }
  // dinding satu jejaring dengan lubang sebenar; null kalau bukaan bertindih atau terkeluar
  function pierced(e0, e1, H, h, O) {
    let at = e0; for (const o of O) { if (o.pos - o.w / 2 <= at + .5 || o.sill + o.h >= H - .5) return null; at = o.pos + o.w / 2; } if (at >= e1 - .5) return null;
    const s = new THREE.Shape(); s.moveTo(e0, 0); for (const o of O) { const a = o.pos - o.w / 2, b = a + o.w, t = o.sill + o.h; if (o.sill < 1) { s.lineTo(a, 0); s.lineTo(a, t); s.lineTo(b, t); s.lineTo(b, 0); } else { const q = new THREE.Path(); q.moveTo(a, o.sill); q.lineTo(a, t); q.lineTo(b, t); q.lineTo(b, o.sill); q.closePath(); s.holes.push(q); } } s.lineTo(e1, 0); s.lineTo(e1, H); s.lineTo(e0, H); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 2 * h, bevelEnabled: false }); g.translate(0, 0, -h); return g;
  }
  function buildShell() {
    const B = bounds(), open = !rooms(p).length, key = JSON.stringify([p.walls, p.openings, p.rooms, p.height, p.wallColor, open && [Math.round(B.x), Math.round(B.z), Math.ceil(B.r)]]); if (key === shellKey) return; shellKey = key;
    free(shell); shell.clear(); walls = []; R = rooms(p); const H = p.height;
    for (const w of p.walls) {
      const d = wallDir(w), L = wallLen(w), h = w.t / 2, joined = e => p.walls.some(v => v !== w && [v.a, v.b].some(q => Math.hypot(q[0] - e[0], q[1] - e[1]) < 2));
      const g = new THREE.Group(), stub = new THREE.Group(); for (const q of [g, stub]) { q.position.set(w.a[0], 0, w.a[1]); q.rotation.y = -Math.atan2(d[1], d[0]); shell.add(q); }
      const m = mat(w.color || p.wallColor), white = mat('#f6f4ef', .5), e0 = joined(w.a) ? 1 - h : 0, e1 = L + (joined(w.b) ? h - 1 : 0); let at = e0;
      const O = p.openings.filter(o => o.wall === w.id).sort((a, b) => a.pos - b.pos);
      const whole = pierced(e0, e1, H, h, O); if (whole) { const q = new THREE.Mesh(whole, m); q.castShadow = q.receiveShadow = true; g.add(q); }
      for (const o of O) {
        const a = o.pos - o.w / 2, b = o.pos + o.w / 2, top = o.sill + o.h; if (!whole) { slab(g, m, at, a, 0, H, -h, h); slab(g, m, a, b, top, H, -h, h); } slab(stub, mat('#55504c'), at, a, 0, 90, -h, h);
        const f = 45, z = h + 8; slab(g, white, a, a + f, o.sill, top, -z, z); slab(g, white, b - f, b, o.sill, top, -z, z); slab(g, white, a + f, b - f, top - f, top, -z, z);
        if (o.kind === 'window') {
          if (!whole) slab(g, m, a, b, 0, o.sill, -h, h); slab(stub, mat('#55504c'), a, b, 0, 90, -h, h); slab(g, white, a, b, o.sill, o.sill + 30, -z - 25, z + 25);
          const n = Math.max(1, Math.round(o.w / 900)); for (let i = 1; i < n; i++) { const x = a + o.w * i / n; slab(g, white, x - 22, x + 22, o.sill, top, -25, 25); }
          slab(g, glass, a + f, b - f, o.sill + 30, top - f, -4, 4, false).userData.glass = true;
        } else {
          const leaf = new THREE.Group(), v = o.swing ? -1 : 1, lw = o.w - 2 * f - 6; slab(leaf, mat('#e9e4da', .5), 0, lw, 8, top - f - 4, -20, 20); for (const s of [-1, 1]) { slab(leaf, mat('#2a2a2c', .4), lw - 130, lw - 40, 995, 1010, s * 45 - 7, s * 45 + 7); slab(leaf, mat('#2a2a2c', .4), lw - 60, lw - 40, 990, 1015, Math.min(0, s * 45), Math.max(0, s * 45)); }
          leaf.position.set(o.flip ? b - f - 3 : a + f + 3, 0, v * (h - 20)); const t = 78 * Math.PI / 180; leaf.rotation.y = o.flip ? Math.PI + v * t : -v * t; g.add(leaf);
        }
        at = b;
      }
      if (!whole) slab(g, m, at, e1, 0, H, -h, h); slab(stub, mat('#55504c'), at, e1, 0, 90, -h, h);
      const sides = R.flatMap(r => r.edges.filter(e => e.wall === w).map(e => e.n));
      for (const r of R) for (const e of r.edges) if (e.wall === w) { // papan kaki dinding
        const proj = q => (q[0] - w.a[0]) * d[0] + (q[1] - w.a[1]) * d[1], s = Math.sign(e.n[0] * -d[1] + e.n[1] * d[0]); let u = Math.min(proj(e.p), proj(e.q)); const end = Math.max(proj(e.p), proj(e.q)), z = s > 0 ? [h, h + 12] : [-h - 12, -h];
        for (const o of [...O.filter(o => o.kind === 'door'), null]) { slab(g, white, u, o ? o.pos - o.w / 2 : end, 0, 80, ...z, false); if (o) u = o.pos + o.w / 2; }
      }
      const cap = helper(new THREE.Mesh(new THREE.BoxGeometry(L + w.t + 100, 60, w.t + 100), roof)); cap.position.set(L / 2, H + 31, 0); cap.castShadow = true; cap.userData.roof = true; g.add(cap); // tutup celah cahaya di atas dinding
      walls.push({ w, g, stub, sides, a: w.a, d });
    }
    const flat = strips(), side = new Map();
    for (const r of R) r.edges.forEach((e, i) => { // e.p → e.q ialah muka dalam dinding
      const E = r.edges, L = Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]), W = Math.min(420, H / 3), n = [e.n[0], 0, e.n[1]], u = l => [e.d[0] * l, 0, e.d[1] * l], at = (s, y) => [e.p[0] + e.d[0] * s, y, e.p[1] + e.d[1] * s], iv = v => n.map(q => q * v), turn = (a, b) => a.d[0] * b.d[1] - a.d[1] * b.d[0] > .1; if (L < 60) return;
      flat.add(at(0, 0), u(L), iv(W), [0, 1, 0], .42); flat.add(at(0, H), u(L), iv(W), [0, -1, 0], .3);
      if (!side.has(e.wall)) side.set(e.wall, strips()); const S = side.get(e.wall), w = e.wall, sg = Math.sign(e.d[0] * wallDir(w)[0] + e.d[1] * wallDir(w)[1]), s0 = ((w.a[0] - e.p[0]) * e.d[0] + (w.a[1] - e.p[1]) * e.d[1]);
      const O = p.openings.filter(o => o.wall === w.id).map(o => ({ o, a: s0 + sg * o.pos - o.w / 2, b: s0 + sg * o.pos + o.w / 2 })).sort((a, b) => a.a - b.a); if (O.every(q => q.o.sill + q.o.h < H - W)) S.add(at(0, H), u(L), [0, -W, 0], n, .26);
      let c = 0; for (const q of [...O.filter(q => q.o.sill < 380), { a: L, b: L }]) { if (q.a - c > 20) S.add(at(c, 80), u(q.a - c), [0, 300, 0], n, .16); c = q.b; }
      const lo = Math.min(W, L / 2, ...O.map(q => q.a)), hi = Math.min(W, L / 2, ...O.map(q => L - q.b)); if (lo > 40 && turn(E[(i + E.length - 1) % E.length], e)) S.add(at(0, 0), [0, H, 0], u(lo), n, .26); if (hi > 40 && turn(e, E[(i + 1) % E.length])) S.add(at(L, 0), [0, H, 0], u(-hi), n, .26);
    });
    if (R.length) shell.add(flat.mesh()); for (const q of walls) if (side.has(q.w)) { q.ao = side.get(q.w).mesh(); shell.add(q.ao); }
    if (open) { const q = new THREE.Mesh(new THREE.CircleGeometry(Math.ceil(B.r) * 1000 + 2500, 64), mat('#d9d3c8')); q.rotation.x = -Math.PI / 2; q.position.set(Math.round(B.x) * 1000, 0, Math.round(B.z) * 1000); q.receiveShadow = true; q.userData.floor = true; shell.add(q); } // tapak sementara sebelum ada bilik
    else { // bayang lembut rumah di atas tanah (mod luar)
      const Z = (B.r + 2) * 1000, k = 128 / Z, g = yard.getContext('2d'); g.clearRect(0, 0, 256, 256); g.shadowColor = 'rgba(30,24,20,.9)'; g.shadowBlur = 900 * k; g.shadowOffsetX = 512; g.fillStyle = '#000'; for (const r of R) { g.beginPath(); r.poly.forEach(q => g.lineTo((q[0] - B.x * 1000 + Z) * k - 512, (q[1] - B.z * 1000 + Z) * k)); g.fill(); } yardTex.needsUpdate = true;
      const q = helper(new THREE.Mesh(new THREE.PlaneGeometry(2 * Z, 2 * Z), yardMat)); q.rotation.x = -Math.PI / 2; q.position.set(B.x * 1000, -12, B.z * 1000); q.userData.yard = true; shell.add(q);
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
        if (it.z < 40 && !defOf(it.type).flat) g.add(...contact(it));
        q = { g, key }; items.set(it.id, q); stuff.add(g);
      }
      q.g.position.set(x, 0, y); q.g.rotation.y = -rot * Math.PI / 180;
    }
    for (const [id, q] of items) if (!seen.has(id)) { free(q.g); stuff.remove(q.g); items.delete(id); }
    backs = new Map(); for (const r of R) for (const f of r.faces) for (const q of faceItems(p, f)) if (q.front && q.k < 25 && (defOf(q.it.type).hang || q.it.h > 1300)) backs.set(q.it.id, f.walls);
    const it = sel && p.items.find(i => i.id === sel); box.visible = !!it && !clean;
    if (it) { box.scale.set(it.w + 10, it.h + 10, it.d + 10); box.position.set(it.x, it.z + it.h / 2, it.y); box.rotation.y = -it.rot * Math.PI / 180; }
  }
  const lampPos = i => [i.x / 1000, (i.z + (i.type === 'floorlamp' ? i.h - 150 : i.type === 'pendant' ? 60 : -60)) / 1000, i.y / 1000];
  function light() {
    const n = p.light === 'malam', walk = mode === 'jalan', H = p.height / 1000, { x, z, r: R0 } = bounds(), r = R0 + 1.5;
    scene.background = walk ? view[+n] ||= pano(n) : n ? night : day; scene.environmentIntensity = n ? .12 : walk ? .42 : .5; renderer.toneMappingExposure = n ? 1.1 : walk ? 1.08 : .98;
    hemi.intensity = n ? .46 : walk ? 1.25 : .95; hemi.color.set(n ? '#a09fb4' : walk ? '#fbfaf6' : '#ffffff'); hemi.groundColor.set(n ? '#4a3a30' : walk ? '#d8c8b2' : '#cbbba6'); sun.intensity = n ? .1 : walk ? 5 : 2.3; sun.color.set(n ? '#8fa6e0' : walk ? '#ffe9cc' : '#fff4e6'); bulb.emissiveIntensity = n ? 2.4 : .25; bulb.emissive.set(n ? '#ffcf94' : '#fff1dc');
    sun.target.position.set(x, 0, z); sun.position.set(x - r * 1.3, r * (walk ? .95 : 1.9), z + r * .55); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: .1, far: r * 6 }); sun.shadow.camera.updateProjectionMatrix();
    lamps.clear(); const add = (q, i, c = '#ffd8ae', far = 8) => { const l = new THREE.PointLight(c, i, far, 1.7); l.position.set(...q); lamps.add(l); }, L = p.items.filter(i => defOf(i.type).light);
    spots.forEach((l, i) => { // malam: satu lampu siling berbayang bagi setiap bilik besar
      const q = R[i], a = q && L.find(t => t.type === 'downlight' && inside([t.x, t.y], q.inner)); l.visible = n && !!q; if (!l.visible) return; const [u, v] = a ? [a.x, a.y] : q.c; l.position.set(u / 1000, H - .09, v / 1000); l.target.position.set(u / 1000, 0, v / 1000); l.intensity = Math.min(16, 6 + q.area / 1e6 * .3) * (a ? 1.15 : 1);
    });
    if (n) { L.slice(0, 8).forEach(i => add(lampPos(i), i.type === 'downlight' ? 1.2 : 3.6)); R.slice(0, 6).forEach(q => add([q.c[0] / 1000, H - .9, q.c[1] / 1000], 1.5, '#ffe6c9')); }
    else if (walk) windows().sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 4).forEach(q => { // cahaya langit masuk melalui tingkap, memudar ke dalam bilik
      const l = new THREE.SpotLight('#e9f1f7', Math.min(7, 2.4 * q.w * q.h), 9, 1.3, 1, 1.15); l.position.set(...q.center.map((v, i) => v - q.normal[i] * .7)); l.target.position.set(...q.center.map((v, i) => v + q.normal[i] * 2 - (i === 1 ? .5 : 0))); lamps.add(l, l.target);
    });
    const cast = walk + '|' + n; shell.traverse(o => { if (o.userData.ceil) o.castShadow = walk || n; if (o.userData.roof) o.visible = walk; if (o.userData.yard) o.visible = !walk; }); if (cast + shellKey !== castKey) { castKey = cast + shellKey; for (const q of walls) q.g.traverse(m => { if (m.isMesh && !m.userData.glass && !m.userData.helper) m.castShadow = walk || n; }); }
    renderer.shadowMap.needsUpdate = true;
  }
  // tingkap yang membuka ke luar: normal menghala ke dalam bilik (meter)
  function windows() { return p.openings.filter(o => o.kind === 'window').flatMap(o => { const q = walls.find(v => v.w.id === o.wall); if (!q || q.sides.length !== 1) return []; const c = [q.a[0] + q.d[0] * o.pos, q.a[1] + q.d[1] * o.pos]; return [{ center: [c[0] / 1000, (o.sill + o.h / 2) / 1000, c[1] / 1000], normal: [q.sides[0][0], 0, q.sides[0][1]], w: o.w / 1000, h: o.h / 1000 }]; }); }
  // sorok dinding yang membelakangi kamera supaya dalam bilik nampak
  function cull() {
    const cx = cam.position.x * 1000, cy = cam.position.z * 1000, gone = new Set(), o = mode === 'orbit';
    for (const q of walls) {
      let hide = false; if (o) { const side = n => (cx - q.a[0]) * n[0] + (cy - q.a[1]) * n[1]; if (q.sides.length === 1) hide = side(q.sides[0]) < 0; else if (q.sides.length > 1) { const t = orbit.target, n = q.sides[0], s1 = side(n), s2 = (t.x * 1000 - q.a[0]) * n[0] + (t.z * 1000 - q.a[1]) * n[1]; hide = s1 * s2 < 0 && Math.abs(s1) > 200 && cam.position.y < Math.hypot(cam.position.x - t.x, cam.position.z - t.z) * 1.1; } }
      if (q.g.visible === hide) { q.g.visible = !hide; renderer.shadowMap.needsUpdate = true; } q.stub.visible = hide; if (q.ao) q.ao.visible = !hide; if (hide) gone.add(q.w.id);
    }
    for (const [id, q] of items) { const v = !(backs.get(id)?.some(w => gone.has(w))); if (q.g.visible !== v) { q.g.visible = v; renderer.shadowMap.needsUpdate = true; } }
  }

  /* ---------- kamera ---------- */
  const lookVec = () => new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const aim = t => { const v = t.clone().sub(cam.position).normalize(); yaw = Math.atan2(v.x, -v.z); pitch = Math.asin(THREE.MathUtils.clamp(v.y, -1, 1)); };
  const tan = d => Math.tan(d * Math.PI / 360), fovAt = a => { const w = mode === 'jalan', v = Math.max(w ? 66 : 38, 2 * Math.atan(tan(w ? 70 : 42) / a) * 180 / Math.PI); return Math.min(95, v); }, wide = c => Math.max(1, tan(fovAt(c.aspect || 1.5)) * (c.aspect || 1.5) / (tan(fovAt(cam.aspect)) * cam.aspect)); // berapa kali lebih lebar gambar asal
  function lens() { const a = cam.aspect = host.clientWidth / Math.max(1, host.clientHeight); cam.fov = fovAt(a); if (shot && mode === 'jalan' && shot.mode === mode) cam.fov = Math.max(cam.fov, Math.min(104, 2 * Math.atan(tan(cam.fov) * wide(shot)) * 180 / Math.PI)); cam.near = mode === 'jalan' ? .05 : .15; cam.updateProjectionMatrix(); }
  function setMode(m, keep) {
    if (m === mode && !keep) return; if (!keep) shot = null; mode = m; orbit.enabled = m === 'orbit'; keys.clear(); lens();
    if (!keep) { tween = null; if (m === 'orbit') frame(); else { const r = R[0], o = bounds(), c = r ? r.c : [o.x * 1000, o.z * 1000]; let b = [r ? c : [c[0], c[1] + o.r * 1000 + 1200], 0]; if (r) for (const [i, f] of r.faces.entries()) { const q = [f.p[0] + f.d[0] * 700 + f.n[0] * 700, f.p[1] + f.d[1] * 700 + f.n[1] * 700], l = Math.hypot(q[0] - c[0], q[1] - c[1]); if (inside(q, r.inner) && l > b[1] && !p.items.some(t => t.z < 1000 && !defOf(t.type).flat && Math.hypot(t.x - q[0], t.y - q[1]) < 500)) b = [q, l]; } cam.position.set(b[0][0] / 1000, EYE, b[0][1] / 1000); aim(new THREE.Vector3(c[0] / 1000, 1.1, c[1] / 1000 + .01)); } }
    if (p) light(); wake(); hooks.mode?.(m);
  }
  function frame() {
    shot = null; const { x, z, r: r0 } = bounds(), r = r0 + .6;
    const vf = cam.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * cam.aspect), D = Math.max(r / Math.tan(hf), r * .82 / Math.tan(vf)); orbit.target.set(x, .3, z); const v = new THREE.Vector3(.22, 1.02, 1).normalize().multiplyScalar(D); cam.position.copy(orbit.target).add(v); orbit.update(); wake();
  }
  const getCam = () => { const t = mode === 'orbit' ? orbit.target : cam.position.clone().add(lookVec().multiplyScalar(2)), r = v => v.toArray().map(q => Math.round(q * 1000) / 1000); return { mode, pos: r(cam.position), target: r(t), aspect: Math.round(cam.aspect * 100) / 100 }; };
  // skrin lebih sempit daripada semasa sudut disimpan: orbit berundur, jalan guna kanta lebih luas
  function goCam(c, now) {
    const same = c.mode === mode, from = cam.position.clone(), t0 = new THREE.Vector3(...getCam().target); shot = c; setMode(c.mode, true); const t1 = new THREE.Vector3(...c.target), to = new THREE.Vector3(...c.pos); if (c.mode === 'orbit') to.sub(t1).multiplyScalar(wide(c)).add(t1);
    const put = k => { cam.position.lerpVectors(from, to, k); const t = t0.clone().lerp(t1, k); if (mode === 'orbit') { orbit.target.copy(t); orbit.update(); } else aim(t); wake(); };
    if (!same || now || still()) { tween = null; put(1); } else { const s = performance.now(); tween = now => { const k = Math.min(1, (now - s) / 1100), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; put(e); if (k === 1) tween = null; }; }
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
  function hit(e) { ray.setFromCamera(ndc(e), cam); const V = walls.filter(q => q.g.visible).map(q => q.g), S = [...items.values()].filter(q => q.g.visible).map(q => q.g), F = shell.children.filter(o => o.userData.floor); const h = ray.intersectObjects([...S, ...V, ...F], true).find(q => !q.object.userData.blob && !q.object.userData.glass); if (!h) return null; let o = h.object; while (o && !o.userData.id && o !== root) o = o.parent; return { id: o?.userData.id, floor: h.object.userData.floor, pt: h.point }; }
  let press = null; const touches = new Set();
  el.addEventListener('pointerdown', e => {
    shot = shot && mode === 'jalan' ? shot : null; touches.add(e.pointerId); el.focus({ preventScroll: true }); tween = null; if (e.button || touches.size > 1) { if (press?.drag) hooks.end(); press = null; return; } const h = hit(e); press = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, h, moved: false };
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

  const size = () => { if (!host.clientWidth) return; renderer.setSize(host.clientWidth, host.clientHeight, false); lens(); if (shot && mode === 'orbit' && !tween) goCam(shot, true); wake(); }; const ro = new ResizeObserver(size); ro.observe(host);
  const draw = () => { if (mode === 'jalan') cam.lookAt(cam.position.clone().add(lookVec())); cull(); renderer.render(scene, cam); };
  function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!active || !p || !host.clientWidth) return; tween?.(now); if (mode === 'jalan') step(dt); else orbit.update(); if (dirty) { dirty = false; draw(); } }
  requestAnimationFrame(loop);
  let framed = null;
  return {
    update(project, id) { p = project; sel = id; buildShell(); buildStuff(); light(); if (framed !== p.id) { framed = p.id; if (host.clientWidth) size(); setMode('orbit', true); frame(); } wake(); },
    setMode, frame, getCam, goCam, get mode() { return mode; }, setActive(a) { active = a; if (a) { size(); wake(); } else keys.clear(); }, setClean(c) { clean = c; if (p) buildStuff(); wake(); },
    toPlan: (x, y) => onPlane({ clientX: x, clientY: y }, 0),
    async photo(W = 2560) { // gambar resolusi tinggi pada sudut semasa
      const a = host.clientWidth / host.clientHeight, H = Math.round(W / a), b = box.visible, k = Math.min(1, renderer.capabilities.maxTextureSize / Math.max(W, H)), pr = renderer.getPixelRatio();
      try { box.visible = false; renderer.setPixelRatio(1); renderer.setSize(Math.round(W * k), Math.round(H * k), false); draw(); return await new Promise((ok, no) => el.toBlob(q => q ? ok(q) : no(new Error(tr('Gambar gagal dijana.'))), 'image/png')); } finally { renderer.setPixelRatio(pr); box.visible = b; size(); draw(); }
    },
    // bahan untuk render.js (meter). Abaikan userData.helper; kaca, mentol dan siling ditanda userData.glass / bulb / ceil
    renderInputs() { if (mode === 'jalan') cam.lookAt(cam.position.clone().add(lookVec())); cull(); scene.updateMatrixWorld(); cam.updateMatrixWorld(); return { scene, camera: cam, renderer, windows: windows(), lamps: p.items.filter(i => defOf(i.type).light).map(i => ({ pos: lampPos(i), kind: i.type })), night: p.light === 'malam' }; },
  };
}

// Gambar kecil katalog, satu demi satu semasa pelayar lapang.
export function createThumbs() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 10, 60000), pm = new THREE.PMREMGenerator(r); r.setSize(176, 176); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = .95; s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .75;
  const l = new THREE.DirectionalLight('#fff6ec', 2.4); l.position.set(-1, 2, 1.6); s.add(l); const bulb = new THREE.MeshStandardMaterial({ color: '#fff6e6', emissive: '#ffd49a', emissiveIntensity: .7, side: THREE.DoubleSide }), blank = emptyProject();
  return type => { const it = newItem(blank, type, 0, 0), g = buildItem(clone(it), bulb); s.add(g); const b = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere()); c.position.copy(b.center).add(new THREE.Vector3(.62, .5, 1).normalize().multiplyScalar(b.radius / Math.sin(12.6 * Math.PI / 180))); c.lookAt(b.center); r.render(s, c); s.remove(g); free(g); return r.domElement.toDataURL('image/png'); };
}
