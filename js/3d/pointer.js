// Tetikus dan sentuhan: pilih barang, seret barang, pusing kepala dan ketik lantai untuk berjalan.
import * as THREE from 'three';

// view = { el, rig, targets(), root, item(id), selected(), locked() }; hooks = { select, drag, end }
export function createPointer(view, hooks) {
  const { el, rig } = view, ray = new THREE.Raycaster(), touches = new Set();
  let press = null;

  function cast(e) {
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), rig.cam);
  }
  function onPlane(e, y) { // titik [x, y] pelan (mm) pada satah setinggi y meter
    cast(e);
    const v = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
    return v && [v.x * 1000, v.z * 1000];
  }
  function hit(e) {
    cast(e);
    const h = ray.intersectObjects(view.targets(), true).find(({ object: { userData: u } }) => !u.blob && !u.glass);
    if (!h) return null;
    let o = h.object;
    while (o && !o.userData.id && o !== view.root) o = o.parent;
    return { id: o?.userData.id, floor: h.object.userData.floor, pt: h.point };
  }
  function startDrag(e, h) { // barang yang sudah dipilih boleh diseret; yang belum dipilih, ketik dahulu
    const chosen = h?.id && h.id === view.selected();
    if (view.locked() || !h?.id || !(chosen || (e.pointerType === 'mouse' && rig.mode === 'orbit'))) return null;
    const it = view.item(h.id), y = h.pt.y, g = onPlane(e, y);
    if (!g) return null;
    rig.orbit.enabled = false;
    return { id: h.id, y, dx: it.x - g[0], dy: it.y - g[1], rot: it.rot };
  }

  el.addEventListener('pointerdown', e => {
    touches.add(e.pointerId); el.focus({ preventScroll: true }); rig.grab();
    if (e.button || touches.size > 1) { // jari kedua: cubit, bukan seret
      if (press?.drag) hooks.end();
      press = null; return;
    }
    const h = hit(e);
    press = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, h, moved: false, drag: startDrag(e, h) };
    el.setPointerCapture(e.pointerId);
  }, true);

  el.addEventListener('pointermove', e => {
    if (!press) {
      if (!view.locked() && e.pointerType === 'mouse' && !e.buttons) el.style.cursor = hit(e)?.id ? 'grab' : '';
      return;
    }
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) press.moved = true;
    if (!press.moved) return;
    const { drag } = press, g = drag && onPlane(e, drag.y);
    if (g) hooks.drag(drag.id, g[0] + drag.dx, g[1] + drag.dy, e.altKey, [drag.dx, drag.dy, drag.rot]);
    if (!drag && rig.mode === 'jalan') rig.turn(e.clientX - press.lx, e.clientY - press.ly);
    press.lx = e.clientX; press.ly = e.clientY;
  });

  function release(e) {
    const q = press;
    touches.delete(e.pointerId); press = null; rig.orbit.enabled = rig.mode === 'orbit';
    if (!q) return;
    if (q.drag && q.moved) { hooks.end(); return; }
    if (q.moved || e.type === 'pointercancel') return;
    if (rig.mode === 'jalan' && q.h?.floor) rig.walkTo([q.h.pt.x, q.h.pt.z]);
    if (!view.locked()) hooks.select(q.h?.id || null);
  }
  el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release);
  return { onPlane };
}
