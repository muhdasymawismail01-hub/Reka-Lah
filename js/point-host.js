// Menyambung satu lapisan titik, panelnya dan x-ray 3D kepada app. Wiring dan paip masing-masing memanggilnya sekali.
//
//   const host = createPointHost({ tool, key, sel, createLayer, createPanel, create3D });
//     tool = id alat dalam bar · key = medan projek · sel = jenis pilihan dalam app.sel
import * as THREE from 'three';
import { $, openSheet, presenting, say } from './dom.js';
import { t } from './i18n.js';
import { app, commit, select, selectedId } from './state.js';

const xrays = []; // setiap host yang ada x-ray; semuanya berkongsi satu lapisan tambahan dalam paparan 3D

export function createPointHost({ tool, key, sel, createLayer, createPanel, create3D }) {
  const box = document.createElement('div'),
    shut = document.createElement('button'),
    hidden = new Set();
  shut.className = 'shut';
  shut.dataset.shut = '';
  let layer,
    panel,
    owner = null,
    xrayOn = false;

  const link = {
    getProject: () => app.p,
    commit(change) {
      change(app.p);
      commit();
    },
    select: id => select(id ? { kind: sel, id } : null),
    getSelection: () => selectedId(sel),
    // yang disembunyikan hanya untuk projek yang sedang dibuka
    getHidden() {
      if (owner !== app.p.id) hidden.clear();
      owner = app.p.id;
      return hidden;
    },
  };
  const active = () => app.tool === tool,
    has = () => !!app.p[key]?.points.length;
  xrays.push(group => (xrayOn && has() ? create3D(group, app.p, { hidden: link.getHidden() }) : null));

  return {
    active,
    has,
    kind: () => layer.kind,
    key: e => active() && layer.key(e),
    remove: () => layer.remove(),
    drawPanel() {
      shut.textContent = t('Tutup');
      if (!box.isConnected) $('props').replaceChildren(shut, box);
      panel.render();
    },
    // Dipanggil setiap kali alat bertukar: masuk dan keluar sentiasa bermula tanpa alat letak.
    reset() {
      layer.setKind(null);
      if (active()) openSheet('props'); // pada skrin kecil, jenis titik dipilih dalam panel
    },
    xrayShown: () => xrayOn,
    toggleXray() {
      xrayOn = !xrayOn;
      app.refresh();
    },
    // onKind() dipanggil apabila alat letak bertukar.
    init(onKind) {
      const { plan } = app;
      layer = createLayer({
        ...link,
        say,
        svgGroup: plan.newLayer(tool, () => layer),
        toModel: e => plan.toPlan(e.clientX, e.clientY),
        scale: plan.scale,
        onKind() {
          openSheet(null);
          onKind();
        },
      });
      panel = createPanel(box, { ...link, say, getKind: () => layer.kind, setKind: layer.setKind, onHidden: plan.render });
    },
  };
}

/* ---------- x-ray dalam 3D ---------- */
let drawn = [];
export function drawXray() {
  if (!app.view3d || app.view !== '3d') return;
  drawn.forEach(q => q.dispose());
  const group = new THREE.Group();
  drawn = presenting() ? [] : xrays.map(build => build(group)).filter(Boolean);
  app.view3d.overlay(drawn.length ? group : null);
}
