// Paparan x-ray wiring dalam 3D: konduit sebagai tiub nipis dan titik sebagai plat, nampak menembusi dinding.
//
//   const xray = createWiring3D(group, projek, { hidden });   // hidden: Set id litar (pilihan)
//   xray.setHidden(set)   tapis litar tanpa membina semula
//   xray.dispose()        buang dari group dan lepaskan semua sumber GPU
//
// Selepas projek berubah: dispose() yang lama dan bina yang baru. Unit: meter = mm × 0.001; pelan x → x, y → z, tinggi → y.
import * as THREE from 'three';
import { routes, plate, pointPos } from './wiring.js';

const MM = 0.001,
  TUBE = 14,
  EDGE = 18,
  NONE = '#8a8a8a'; // jejari tiub, lebar bingkai plat (mm), warna titik tanpa litar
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
// Plat dinding menghadap bilik; plat siling menghadap ke bawah. grow: lebar bingkai di setiap sisi.
function plateMatrix(p, q, grow) {
  const at = pointPos(p, q);
  if (!at) return null;
  const wall = !!at.wall,
    size = plate(q),
    w = wall ? size.w : Math.min(size.w, 260),
    h = wall ? size.h : Math.min(size.h, 260),
    [nx, ny] = at.n;
  const turn = new THREE.Quaternion().setFromAxisAngle(
    wall ? UP : new THREE.Vector3(1, 0, 0),
    wall ? Math.atan2(nx, ny) : Math.PI / 2,
  );
  const spot = new THREE.Vector3(at.x + nx * 8, at.h - (wall ? 0 : 8), at.y + ny * 8).multiplyScalar(MM);
  return new THREE.Matrix4().compose(spot, turn, new THREE.Vector3((w + grow * 2) * MM, (h + grow * 2) * MM, 12 * MM));
}

export function createWiring3D(group, p, { hidden = new Set() } = {}) {
  const root = new THREE.Group(),
    tube = new THREE.CylinderGeometry(1, 1, 1, 8, 1),
    box = new THREE.BoxGeometry(1, 1, 1),
    face = material('#ffffff'),
    used = [tube, box, face];
  const elec = p.elec || { circuits: [], points: [] },
    runs = new Map(routes(p, { gap: 20, rise: 30 }).map(r => [r.circuit.id, r]));
  root.name = 'wiring';

  function add(parent, geometry, mat, matrices, order) {
    if (!matrices.length) return;
    const mesh = new THREE.InstancedMesh(geometry, mat, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    Object.assign(mesh, { renderOrder: order, frustumCulled: false, raycast() {} }); // tidak menghalang klik pada barang
    parent.add(mesh);
    used.push(mesh);
  }
  function addCircuit(id, color) {
    const part = new THREE.Group(),
      mat = material(color),
      points = elec.points.filter(q => q.circuit === id),
      at = grow => points.map(q => plateMatrix(p, q, grow)).filter(Boolean);
    used.push(mat);
    part.userData.circuit = id;
    add(part, tube, mat, (runs.get(id)?.segs || []).map(tubeMatrix), 900);
    add(part, box, mat, at(EDGE), 901);
    add(part, box, face, at(0), 902);
    root.add(part);
  }
  for (const c of elec.circuits) addCircuit(c.id, c.color);
  addCircuit('', NONE); // DB dan titik tanpa litar sentiasa dipapar

  const setHidden = set => {
    for (const part of root.children) part.visible = !set.has(part.userData.circuit);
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
