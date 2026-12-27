// Menyambung lapisan, panel dan x-ray wiring kepada app. Logik wiring sendiri ada dalam wiring*.js.
import * as THREE from 'three';
import { $, openSheet, presenting, say } from './dom.js';
import { t } from './i18n.js';
import { app, commit, select, selectedId } from './state.js';
import { createWiringLayer } from './wiring-plan.js';
import { createWiringPanel } from './wiring-panel.js';
import { createWiring3D } from './wiring-3d.js';

const box = document.createElement('div'), shut = document.createElement('button'), hidden = new Set();
shut.className = 'shut';
shut.dataset.shut = '';
let layer, panel, owner = null, xray = null, xrayOn = false;

const host = {
  getProject: () => app.p,
  commit(change) { change(app.p); commit(); },
  select: id => select(id ? { kind: 'point', id } : null),
  getSelection: () => selectedId('point'),
  getHidden() { // litar yang disembunyikan hanya untuk projek yang sedang dibuka
    if (owner !== app.p.id) hidden.clear();
    owner = app.p.id;
    return hidden;
  },
};

export const wiringActive = () => app.tool === 'wiring';
export const hasWiring = () => !!app.p.elec?.points.length;
export const wiringKind = () => layer.kind;
export const wiringKey = e => wiringActive() && layer.key(e);
export const removePoint = () => layer.remove();

export function drawWiringPanel() {
  shut.textContent = t('Tutup');
  if (!box.isConnected) $('props').replaceChildren(shut, box);
  panel.render();
}
// Dipanggil setiap kali alat bertukar: masuk dan keluar sentiasa bermula tanpa alat letak.
export function resetWiring() {
  layer.setKind(null);
  if (wiringActive()) openSheet('props'); // pada skrin kecil, jenis titik dipilih dalam panel
}

/* ---------- x-ray dalam 3D ---------- */
export const xrayShown = () => xrayOn;
export function toggleXray() {
  xrayOn = !xrayOn;
  app.refresh();
}
export function drawXray() {
  if (!app.view3d || app.view !== '3d') return;
  xray?.dispose();
  xray = null;
  const group = xrayOn && hasWiring() && !presenting() ? new THREE.Group() : null;
  if (group) xray = createWiring3D(group, app.p, { hidden: host.getHidden() });
  app.view3d.overlay(group);
}

// onKind() dipanggil apabila alat letak bertukar.
export function initWiring(onKind) {
  const { plan } = app;
  layer = createWiringLayer({
    ...host, say, svgGroup: plan.wires, toModel: e => plan.toPlan(e.clientX, e.clientY), scale: plan.scale,
    onKind() { openSheet(null); onKind(); },
  });
  panel = createWiringPanel(box, { ...host, getKind: wiringKind, setKind: layer.setKind, onHidden: plan.render });
  plan.setLayer(layer);
}
