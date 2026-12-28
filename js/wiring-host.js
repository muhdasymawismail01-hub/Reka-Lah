// Alat Wiring dalam app. Logik wiring sendiri ada dalam wiring*.js.
import { createPointHost } from './point-host.js';
import { createWiringLayer } from './wiring-plan.js';
import { createWiringPanel } from './wiring-panel.js';
import { createWiring3D } from './wiring-3d.js';

export const wiring = createPointHost({
  tool: 'wiring',
  key: 'elec',
  sel: 'point',
  createLayer: createWiringLayer,
  createPanel: createWiringPanel,
  create3D: createWiring3D,
});
