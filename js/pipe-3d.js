// X-ray paip & aircond dalam 3D: satu bahagian bagi setiap sistem. Binaan 3D sebenar ada dalam point-3d.js.
import { createPoints3D } from './point-3d.js';
import { SYSTEMS, pipePos, pipeRoutes, size, systemsOf } from './pipe.js';

export function createPipe3D(group, p, { hidden } = {}) {
  const runs = pipeRoutes(p, { gap: 25, rise: 35 }),
    plateOf = q => ({ at: pipePos(p, q), ...size(q) });
  const parts = Object.entries(SYSTEMS).map(([id, { color }]) => ({
    id,
    color,
    segs: runs.filter(r => r.system === id).flatMap(r => r.segs),
    plates: p.pipe.points.filter(q => systemsOf(q).includes(id) && pipePos(p, q)).map(plateOf),
  }));
  return createPoints3D(group, parts, { name: 'paip', hidden });
}
