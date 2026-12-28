// Paip & aircond pada pelan: ubah titik, dan sambungkan enjin paip kepada lapisan titik (lihat point-layer.js).
import { createPointLayer } from './point-layer.js';
import {
  PIPES,
  SYSTEMS,
  cleanPipe,
  defaultPipe,
  label,
  newPipePoint,
  pipeFace,
  pipePos,
  pipeRoutes,
  planPipe,
  snapPipe,
  systemsOf,
} from './pipe.js';
import { clashMarks } from './clash.js';
import { t } from './i18n.js';

function addPipe(p, kind, at) {
  p.pipe ||= defaultPipe();
  const q = newPipePoint(kind, at);
  p.pipe.points.push(q);
  cleanPipe(p);
  return q.id;
}
function movePipe(p, id, at) {
  const q = p.pipe?.points.find(k => k.id === id);
  if (!q) return;
  Object.assign(q, at);
  cleanPipe(p);
}
export function removePipe(p, id) {
  if (!p.pipe) return;
  p.pipe.points = p.pipe.points.filter(q => q.id !== id);
  cleanPipe(p);
}

const PIPE = {
  key: 'pipe',
  kinds: PIPES,
  once: ['meter', 'tangki'],
  wide: ['dalam', 'luar'],
  pos: pipePos,
  face: pipeFace,
  snap: snapPipe,
  add: addPipe,
  move: movePipe,
  remove: removePipe,
  noWall: () => t('Lukis dinding dahulu.'),
  symbol: planPipe,
  label,
  shown: (q, hidden) => systemsOf(q).some(s => !hidden.has(s)),
  colour: (p, q) => SYSTEMS[q.kind === 'pemanas' ? 'panas' : PIPES[q.kind].sys].color,
  reveal: (q, hidden) => systemsOf(q).forEach(s => hidden.delete(s)),
  marks: clashMarks,
  runs: (p, gap, hidden) =>
    pipeRoutes(p, { gap, systems: Object.keys(SYSTEMS).filter(s => !hidden.has(s)) }).map(r => ({
      color: SYSTEMS[r.system].color,
      segs: r.segs,
      arrows: r.arrows,
    })),
};
export const createPipeLayer = opts => createPointLayer(PIPE, opts);
