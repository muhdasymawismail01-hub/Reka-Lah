// Pandangan 3D: orbit (rumah anak patung) dan jalan (paras mata). 1 unit = 1 meter; isi rumah dalam mm di bawah root.
import * as THREE from 'three';
import { faceItems, matOf } from './model.js';
import { defOf } from './catalog.js';
import { t as tr, addEN, onLang } from './i18n.js';
import { buildItem } from './furniture.js';
import { createHouse } from './3d/house.js';
import { createLights, lampPos, lampsOf } from './3d/lights.js';
import { createCamera } from './3d/camera.js';
import { onPhoto } from './3d/materials.js';
import { createPointer } from './3d/pointer.js';
import { contactShadows, free, helper } from './3d/shadows.js';
import { roomLight } from './3d/sky.js';

export { createThumbs } from './3d/thumbs.js';
addEN({ 'Pandangan 3D': '3D view', 'Gambar gagal dijana.': 'The image could not be created.' });

const degrees = d => d * Math.PI / 180;
function createRenderer(host) {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.NeutralToneMapping;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.shadowMap.autoUpdate = false; // bayang dikira semula hanya apabila susunan berubah
  host.append(r.domElement);
  return r;
}
function selectionBox() {
  const line = new THREE.LineBasicMaterial({ color: '#8b2f9c', depthTest: false, transparent: true });
  const box = helper(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), line));
  box.renderOrder = 9; box.visible = false;
  return box;
}

export function createView(host, hooks) {
  const renderer = createRenderer(host), el = renderer.domElement, scene = new THREE.Scene(), root = new THREE.Group();
  const house = createHouse(), stuff = new THREE.Group(), boxes = new THREE.Group(), contact = contactShadows();
  const items = new Map(); // id → { g, key }
  let p = null, sel = [], active = false, clean = false, dirty = true, framed = null, last = 0;
  let behind = new Map(); // id barang → dinding di belakangnya
  const wake = () => { dirty = true; }, label = () => el.setAttribute('aria-label', tr('Pandangan 3D'));

  onPhoto(wake);
  el.tabIndex = 0; label(); onLang(label);
  root.scale.setScalar(.001); root.add(house.group, stuff, boxes); scene.add(root); scene.environment = roomLight(renderer);
  const lights = createLights(scene, renderer), light = () => lights.apply(p, house, rig.mode === 'jalan');
  const rig = createCamera({ host, el, wake, world: () => ({ p, rooms: house.rooms }), onMode(m) { if (p) light(); hooks.mode?.(m); } });

  /* ---------- barang ---------- */
  function drop(id) { const { g } = items.get(id); free(g); stuff.remove(g); items.delete(id); }
  function place(it) { // bina semula hanya apabila bentuk atau warna berubah
    const { x, y, rot, name, note, ...shape } = it, key = JSON.stringify([shape, matOf(it.color)]);
    if (items.has(it.id) && items.get(it.id).key !== key) drop(it.id);
    if (!items.has(it.id)) {
      const g = new THREE.Group(), body = buildItem(it, lights.bulb);
      body.position.y = it.z; g.add(body); g.userData.id = it.id;
      if (it.z < 40 && !defOf(it.type).flat) g.add(...contact(it));
      items.set(it.id, { g, key }); stuff.add(g);
    }
    const { g } = items.get(it.id);
    g.position.set(x, 0, y); g.rotation.y = degrees(-rot);
  }
  function updateItems() {
    const ids = new Set(p.items.map(i => i.id));
    p.items.forEach(place);
    for (const id of [...items.keys()]) if (!ids.has(id)) drop(id);
    behind = new Map();
    const onWall = ({ it, front, k }) => front && k < 25 && (defOf(it.type).hang || it.h > 1300);
    for (const f of house.rooms.flatMap(r => r.faces)) for (const q of faceItems(p, f)) if (onWall(q)) behind.set(q.it.id, f.walls);
    showSelection();
  }
  function showSelection() {
    const chosen = p.items.filter(i => sel.includes(i.id));
    boxes.visible = !clean;
    while (boxes.children.length < chosen.length) boxes.add(selectionBox());
    boxes.children.forEach((box, i) => frameItem(box, chosen[i]));
  }
  function frameItem(box, it) {
    box.visible = !!it;
    if (!it) return;
    box.scale.set(it.w + 10, it.h + 10, it.d + 10); box.position.set(it.x, it.z + it.h / 2, it.y); box.rotation.y = degrees(-it.rot);
  }

  /* ---------- sorok dinding yang membelakangi kamera supaya dalam bilik nampak ---------- */
  function inTheWay({ a, sides }) {
    if (rig.mode !== 'orbit' || !sides.length) return false;
    const { cam, orbit: { target: t } } = rig, [n] = sides, side = v => (v.x * 1000 - a[0]) * n[0] + (v.z * 1000 - a[1]) * n[1];
    const s = side(cam.position);
    if (sides.length === 1) return s < 0;
    const low = cam.position.y < Math.hypot(cam.position.x - t.x, cam.position.z - t.z) * 1.1;
    return s * side(t) < 0 && Math.abs(s) > 200 && low;
  }
  function show(g, on) { if (g.visible !== on) { g.visible = on; renderer.shadowMap.needsUpdate = true; } }
  function cull() {
    const gone = new Set();
    for (const q of house.walls) {
      const hide = inTheWay(q);
      show(q.g, !hide); q.stub.visible = hide;
      if (q.ao) q.ao.visible = !hide;
      if (hide) gone.add(q.w.id);
    }
    for (const lid of house.lids) show(lid, rig.cam.position.y * 1000 < p.height);
    for (const [id, q] of items) show(q.g, !behind.get(id)?.some(w => gone.has(w)));
  }

  /* ---------- lukis ---------- */
  // Lapisan tambahan (x-ray wiring) hidup dalam scene sendiri: tidak masuk renderInputs(), photo(), klik atau pembuangan rumah.
  const above = new THREE.Scene();
  above.environment = scene.environment;
  function overlay(group) { above.clear(); if (group) above.add(group); wake(); }
  function draw(withOverlay = true) {
    rig.look(); cull(); renderer.render(scene, rig.cam);
    if (!withOverlay || !above.children.length) return;
    renderer.autoClear = false; renderer.render(above, rig.cam); renderer.autoClear = true;
  }
  function size() {
    if (!host.clientWidth) return;
    renderer.setSize(host.clientWidth, host.clientHeight, false); rig.resize(); wake();
  }
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    requestAnimationFrame(loop); last = now;
    if (!active || !p || !host.clientWidth) return;
    rig.tick(now, dt);
    if (dirty) { dirty = false; draw(); }
  }
  const toPNG = () => new Promise((ok, no) => el.toBlob(q => q ? ok(q) : no(new Error(tr('Gambar gagal dijana.'))), 'image/png'));
  async function photo(W = 2560) { // gambar resolusi tinggi pada sudut semasa
    const H = Math.round(W * host.clientHeight / host.clientWidth), ratio = renderer.getPixelRatio(), boxed = boxes.visible;
    const k = Math.min(1, renderer.capabilities.maxTextureSize / Math.max(W, H));
    try {
      boxes.visible = false; renderer.setPixelRatio(1); renderer.setSize(Math.round(W * k), Math.round(H * k), false); draw(false);
      return await toPNG();
    } finally { renderer.setPixelRatio(ratio); boxes.visible = boxed; size(); draw(); }
  }

  const targets = () => { // benda yang boleh diklik
    const seen = [...items.values(), ...house.walls].map(q => q.g).filter(g => g.visible);
    return [...seen, ...house.group.children.filter(o => o.userData.floor)];
  };
  const item = id => p.items.find(i => i.id === id);
  const pointer = createPointer({ el, rig, root, targets, item, selected: () => sel.length === 1 ? sel[0] : null, locked: () => clean }, hooks);
  addEventListener('keydown', e => { if (active) rig.key(e); });
  new ResizeObserver(size).observe(host); requestAnimationFrame(loop);

  return {
    update(project, ids) {
      p = project; sel = ids; house.update(p); updateItems(); light(); wake();
      if (framed === p.id || !p.walls.length) return; // projek kosong: bingkaikan selepas ada dinding
      framed = p.id; size(); rig.setMode('orbit', true); rig.frame();
    },
    setMode: rig.setMode, frame: rig.frame, getCam: rig.getCam, goCam: rig.goCam, get mode() { return rig.mode; },
    setActive(a) { active = a; if (a) { size(); wake(); } else rig.keys.clear(); },
    setClean(c) { clean = c; if (p) showSelection(); wake(); },
    toPlan: (x, y) => pointer.onPlane({ clientX: x, clientY: y }, 0),
    photo,
    overlay, // THREE.Group dalam ruang dunia (meter), atau null untuk buang. Pemanggil memiliki dan membuang geometrinya.
    // bahan untuk render.js (meter). Abaikan userData.helper; kaca, mentol dan siling ditanda userData.glass / bulb / ceil
    renderInputs() {
      rig.look(); cull(); scene.updateMatrixWorld(); rig.cam.updateMatrixWorld();
      const lamps = lampsOf(p).map(i => ({ pos: lampPos(i), kind: i.type }));
      return { scene, camera: rig.cam, renderer, windows: house.windows(p), lamps, coves: house.coves(p), night: p.light === 'malam' };
    },
  };
}
