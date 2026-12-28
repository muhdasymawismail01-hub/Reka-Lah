// Alat Paip & aircond dalam app. Logiknya ada dalam pipe*.js.
import { createPointHost } from './point-host.js';
import { createPipeLayer } from './pipe-plan.js';
import { createPipePanel } from './pipe-panel.js';
import { createPipe3D } from './pipe-3d.js';

export const pipes = createPointHost({
  tool: 'paip',
  key: 'pipe',
  sel: 'pipe',
  createLayer: createPipeLayer,
  createPanel: createPipePanel,
  create3D: createPipe3D,
});
