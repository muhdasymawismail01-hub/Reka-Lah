// X-ray wiring dalam 3D: satu bahagian bagi setiap litar. Binaan 3D sebenar ada dalam point-3d.js.
import { createPoints3D } from './point-3d.js';
import { plate, pointPos, routes } from './wiring.js';

const NONE = '#8a8a8a', // titik tanpa litar
  CEILING_MAX = 260; // plat siling dikecilkan supaya kipas tidak menutup konduit

export function createWiring3D(group, p, { hidden } = {}) {
  const elec = p.elec || { circuits: [], points: [] },
    runs = new Map(routes(p, { gap: 20, rise: 30 }).map(r => [r.circuit.id, r]));
  const plateOf = q => {
    const { w, h } = plate(q),
      most = q.wall ? Infinity : CEILING_MAX;
    return { at: pointPos(p, q), w: Math.min(w, most), h: Math.min(h, most) };
  };
  const part = (id, color) => ({
    id,
    color,
    segs: runs.get(id)?.segs || [],
    plates: elec.points.filter(q => q.circuit === id && pointPos(p, q)).map(plateOf),
  });
  // DB dan titik tanpa litar sentiasa dipapar
  const parts = [...elec.circuits.map(c => part(c.id, c.color)), part('', NONE)];
  return createPoints3D(group, parts, { name: 'wiring', hidden });
}
