// Paparan x-ray dalam 3D: laluan sebagai tiub nipis dan titik sebagai plat, nampak menembusi dinding. Dikongsi oleh wiring dan paip.
//
//   const xray = createPoints3D(group, parts, { name, hidden });
//     parts = [{ id, color, segs, plates: [{ at, w, h }] }]   segs daripada emit(), at daripada pointPos()
//     hidden = Set id bahagian yang disembunyikan (pilihan)
//   xray.setHidden(set)   tapis bahagian tanpa membina semula
//   xray.dispose()        buang dari group dan lepaskan semua sumber GPU
//
// Selepas projek berubah: dispose() yang lama dan bina yang baru. Unit: meter = mm × 0.001; pelan x → x, y → z, tinggi → y.
import * as THREE from 'three';

const MM = 0.001,
  TUBE = 14,
  EDGE = 18; // jejari tiub, lebar bingkai plat (mm)
const UP = new THREE.Vector3(0, 1, 0);

const material = color =>
  new THREE.MeshBasicMaterial({
    color,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
    fog: false,
  });

function tubeMatrix({ a, b }) {
  const from = new THREE.Vector3(a[0], a[2], a[1]),
    to = new THREE.Vector3(b[0], b[2], b[1]),
    d = to.clone().sub(from),
    len = d.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()),
    mid = from.add(to).multiplyScalar(0.5 * MM);
  const size = new THREE.Vector3(TUBE, len + TUBE * 2, TUBE).multiplyScalar(MM); // lebih sedikit supaya selekoh bercantum
  return new THREE.Matrix4().compose(mid, turn, size);
}
// Plat dinding menghadap bilik; plat siling dan lantai mendatar. grow: lebar bingkai di setiap sisi.
function plateMatrix({ at, w, h }, grow) {
  const wall = !!at.wall,
    [nx, ny] = at.n;
  const turn = new THREE.Quaternion().setFromAxisAngle(
    wall ? UP : new THREE.Vector3(1, 0, 0),
    wall ? Math.atan2(nx, ny) : Math.PI / 2,
  );
  const spot = new THREE.Vector3(at.x + nx * 8, at.h - (wall ? 0 : 8), at.y + ny * 8).multiplyScalar(MM);
  return new THREE.Matrix4().compose(spot, turn, new THREE.Vector3((w + grow * 2) * MM, (h + grow * 2) * MM, 12 * MM));
}

export function createPoints3D(group, parts, { name = '', hidden = new Set() } = {}) {
  const root = new THREE.Group(),
    tube = new THREE.CylinderGeometry(1, 1, 1, 8, 1),
    box = new THREE.BoxGeometry(1, 1, 1),
    face = material('#ffffff'),
    used = [tube, box, face];
  root.name = name;

  function add(parent, geometry, mat, matrices, order) {
    if (!matrices.length) return;
    const mesh = new THREE.InstancedMesh(geometry, mat, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    Object.assign(mesh, { renderOrder: order, frustumCulled: false, raycast() {} }); // tidak menghalang klik pada barang
    parent.add(mesh);
    used.push(mesh);
  }
  for (const { id, color, segs, plates } of parts) {
    const part = new THREE.Group(),
      mat = material(color),
      at = grow => plates.map(q => plateMatrix(q, grow));
    used.push(mat);
    part.userData.part = id;
    add(part, tube, mat, segs.map(tubeMatrix), 900);
    add(part, box, mat, at(EDGE), 901);
    add(part, box, face, at(0), 902);
    root.add(part);
  }

  const setHidden = set => {
    for (const part of root.children) part.visible = !set.has(part.userData.part);
  };
  setHidden(hidden);
  group.add(root);
  return {
    group: root,
    setHidden,
    dispose() {
      root.removeFromParent();
      used.splice(0).forEach(r => r.dispose());
    },
  };
}
