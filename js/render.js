// Render realistik: path tracing progresif pada GPU (cahaya memantul sebenar, bayang lembut, pantulan).
//
// supported(renderer?) -> true | string        sebab (bahasa semasa) jika peranti tidak mampu
// startRender(opsi)    -> Promise<kawalan>
//   ...view.renderInputs()   scene dan camera hidup (sudah di-cull; hanya dibaca, tidak diubah), windows, lamps, night (meter, ruang dunia)
//      windows [{center, normal ke dalam bilik, w, h}]   lamps [{pos, kind}]: hanya jika tiada mesh bertanda userData.bulb
//      coves [{pos, n ke tengah bilik, len}]: jalur lampu tersorok di atas siling keliling
//      penanda dalam scene: userData.ceil ('tepi' = bahagian keliling yang turun), bulb, glass, helper / blob (diabaikan)
//   width, height      saiz gambar akhir (piksel)
//   quality            'cepat' | 'tinggi'
//   onStage(teks)      peringkat persediaan (tr('Menyusun model…'))
//   onProgress(n, sasaran)   setiap kali gambar dipaparkan; n === sasaran bermaksud siap
//   onError(Error)     mesej dalam bahasa semasa; render sudah dihentikan
//   signal             AbortSignal, untuk batal semasa persediaan (promise ditolak dengan AbortError)
// kawalan: { canvas, samples, target, stop(), pause(), resume(), blob(jenis='image/png', mutu) }
//   canvas boleh terus diletak dalam DOM. stop() membuang canvas dan semua memori GPU: panggil blob() dahulu.
import * as THREE from 'three';
import { PathTracingRenderer, getTextures, MeshBVH, SAH, FullScreenQuad } from '../vendor/three-gpu-pathtracer.js';
import { t as tr, addEN } from './i18n.js';

const PRESET = { cepat: { samples: 160, bounces: 4, tex: 1024 }, tinggi: { samples: 700, bounces: 6, tex: 2048 } };
const GPU_GAGAL = 'Kad grafik terhenti semasa render. Tutup tab lain, atau cuba saiz yang lebih kecil.';
addEN({
  [GPU_GAGAL]: 'The graphics card stopped during the render. Close other tabs, or try a smaller size.',
  'Render realistik perlukan WebGL 2. Kemas kini browser, atau guna Chrome atau Edge di laptop.': "Realistic render needs WebGL 2. Update your browser, or use Chrome or Edge on a laptop.",
  'Kad grafik peranti ini tidak menyokong render realistik. Cuba di laptop.': "This device's graphics card does not support realistic render. Try it on a laptop.",
  'Kad grafik peranti ini terlalu kecil untuk render realistik. Cuba di laptop.': "This device's graphics card is too small for realistic render. Try it on a laptop.",
  'Render dibatalkan.': "Render cancelled.",
  'Tiada model untuk dirender.': "There is no model to render.",
  'Menyusun model…': "Preparing the model…",
  'Mengira geometri…': "Calculating geometry…",
  'Menyediakan kad grafik…': "Preparing the graphics card…",
  'Kad grafik ini gagal menyediakan render realistik. Kemas kini driver, atau cuba komputer lain.': "This graphics card could not prepare the realistic render. Update its driver, or try another computer.",
  'Render sudah ditutup.': "The render is already closed.",
  'Gambar belum sedia. Tunggu sebentar.': "The picture is not ready yet. Wait a moment.",
  'Gambar gagal dijana.': "The picture could not be created.",
});

/* ---------- sokongan ---------- */
function check(gl) {
  if (!gl || typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) return tr('Render realistik perlukan WebGL 2. Kemas kini browser, atau guna Chrome atau Edge di laptop.');
  if (!gl.getExtension('EXT_color_buffer_float')) return tr('Kad grafik peranti ini tidak menyokong render realistik. Cuba di laptop.');
  if (gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096 || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 16) return tr('Kad grafik peranti ini terlalu kecil untuk render realistik. Cuba di laptop.');
  return true;
}
export function supported(renderer) {
  if (renderer) return check(renderer.getContext());
  const gl = document.createElement('canvas').getContext('webgl2'), r = check(gl); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return r;
}

/* ---------- ubah suai shader path tracer ---------- */
// Lampu dipilih mengikut sumbangan (kuasa / jarak²), bukan rawak sama rata, supaya bilik dengan banyak lampu cepat bersih.
const PICK = /* glsl */`
  uniform float envProb, tail, clampMax; vec3 gO; float gSum;
  float lightW( uint i, vec3 o ) {
    Light l = readLightInfo( lights.tex, i ); float p = luminance( l.color ) * l.intensity;
    if ( l.type == DIR_LIGHT_TYPE ) return p;
    vec3 d = l.position - o; float q = dot( d, d );
    if ( l.type == RECT_AREA_LIGHT_TYPE || l.type == CIRC_AREA_LIGHT_TYPE ) return p * l.area * max( .04, dot( d, normalize( cross( l.u, l.v ) ) ) / sqrt( q ) ) / ( q + l.area );
    return p / ( q + .1 );
  }
  void lightSum( vec3 o ) { gO = o; gSum = 0.0; for ( uint i = 0u; i < lights.count; i ++ ) gSum += lightW( i, o ); }
  float lightP( uint i ) { return gSum > 0.0 ? ( 1.0 - envProb ) * lightW( i, gO ) / gSum : 0.0; }
  uint pickLight( float r, out float p ) { float a = r * gSum; uint k = 0u; float w = 0.0; for ( uint i = 0u; i < lights.count; i ++ ) { w = lightW( i, gO ); k = i; a -= w; if ( a <= 0.0 ) break; } p = ( 1.0 - envProb ) * w / gSum; return k; }
  // hadkan cahaya tidak langsung yang melampau supaya tiada bintik putih
  vec3 tame( vec3 c, uint depth ) { float m = depth > 1u ? clampMax : clampMax * 12.0, l = max( c.r, max( c.g, c.b ) ); return l > m ? c * m / l : c; }
`;
function patch(material) {
  let f = material.fragmentShader;
  const rep = (a, b, n = 1) => { const k = f.split(a).length - 1; if (k !== n) { console.error('Shader path tracer berubah:', a, k); throw new Error(tr('Kad grafik ini gagal menyediakan render realistik. Kemas kini driver, atau cuba komputer lain.')); } f = f.split(a).join(b); };
  rep('uint l = uint( ruv.x * float( lightCount ) );', 'uint l = gPick;');
  rep('LightRecord randomLightSample(', 'uint gPick; LightRecord randomLightSample(');
  rep('vec3 lightRay = light.u - rayOrigin;', 'float jz = ruv.y * 2.0 - 1.0, ja = ruv.z * 6.2831853, js = sqrt( 1.0 - jz * jz ); vec3 lightRay = light.u + light.radius * vec3( js * cos( ja ), jz, js * sin( ja ) ) - rayOrigin;'); // lampu titik jadi sfera: bayang lembut
  rep('vec3 directLightContribution(', PICK + '\nvec3 directLightContribution(');
  rep('vec3 result = vec3( 0.0 );', 'vec3 result = vec3( 0.0 ); lightSum( rayOrigin ); float pPick = 1.0;');
  rep('if( lightsDenom != 0.0 && rand( 5 ) < float( lights.count ) / lightsDenom ) {', 'if ( gSum > 0.0 && rand( 5 ) >= envProb ) { vec3 r6 = rand3( 6 ); gPick = pickLight( r6.x, pPick );');
  rep('randomLightSample( lights.tex, iesProfiles, lights.count, rayOrigin, rand3( 6 ) )', 'randomLightSample( lights.tex, iesProfiles, lights.count, rayOrigin, r6 )');
  rep('float lightPdf = lightRec.pdf / lightsDenom;', 'float lightPdf = lightRec.pdf * pPick;');
  rep('} else if ( envMapInfo.totalSum != 0.0 && environmentIntensity != 0.0 ) {', '} else if ( envProb > 0.0 && envMapInfo.totalSum != 0.0 && environmentIntensity != 0.0 ) {');
  rep('envPdf /= lightsDenom;', 'envPdf *= gSum > 0.0 ? envProb : 1.0;', 2);
  rep('lightRec.pdf / lightsDenom );', 'lightRec.pdf * lightP( i ) );');
  rep('gl_FragColor.rgb += lightRec.emission * state.throughputColor * misWeight;', 'gl_FragColor.rgb += tame( lightRec.emission * state.throughputColor * misWeight, state.depth );');
  rep('gl_FragColor.rgb += directLightContribution( - ray.direction, surf, state, hitPoint );', 'gl_FragColor.rgb += tame( directLightContribution( - ray.direction, surf, state, hitPoint ), state.depth );');
  // mentol: cahayanya sudah dikira melalui lampu; badan mentol hanya nampak terang secara terus atau dalam pantulan
  rep('gl_FragColor.rgb += ( surf.emission * state.throughputColor );', 'gl_FragColor.rgb += min( surf.emission, vec3( state.firstRay || state.transmissiveRay || state.accumulatedRoughness < .15 ? 1e3 : .6 ) ) * state.throughputColor;');
  // cahaya lampu menembusi mentol dan terendak yang menyala
  rep('bool isEntering = surfaceHit.side == 1.0;', 'bool isEntering = surfaceHit.side == 1.0; if ( material.emissiveIntensity * luminance( material.emissive ) > 0.0 ) { ray.origin = stepRayOrigin( ray.origin, ray.direction, - surfaceHit.faceNormal, surfaceHit.dist ); continue; }');
  // pantulan terakhir: anggaran cahaya ambien ganti pantulan seterusnya
  rep('ray.direction = scatterRec.direction;', 'if ( i == bounces - 1 ) gl_FragColor.rgb += tail * state.throughputColor; ray.direction = scatterRec.direction;');
  rep('max( 0.25, fEstimate )', 'max( 0.08, fEstimate )');
  material.fragmentShader = f; Object.assign(material.uniforms, { envProb: { value: 0 }, tail: { value: .2 }, clampMax: { value: 4 } });
}

/* ---------- model: satu geometri statik daripada scene hidup ---------- */
const lum = c => .2126 * c.r + .7152 * c.g + .0722 * c.b;
const isBulb = o => o.userData.bulb || o.name === 'mentol', skip = (m, o) => !m || m.visible === false || o.userData.blob || o.userData.helper || m.colorWrite === false || m.isShadowMaterial || (m.isMeshBasicMaterial && m.transparent && m.polygonOffset) || (m.transparent && m.opacity < .02);
// Salin bahan. Tekstur disalin (sumber imej dikongsi) supaya tiada pendengar tertinggal pada tekstur asal.
function convert(m, o, ctx) {
  const key = m.uuid; if (ctx.mats.has(key)) return ctx.mats.get(key);
  const q = new THREE.MeshPhysicalMaterial({ color: m.color || '#ffffff', roughness: m.isMeshBasicMaterial ? 1 : m.roughness ?? .8, metalness: m.metalness ?? 0, side: THREE.DoubleSide, vertexColors: !!m.vertexColors, flatShading: !!m.flatShading });
  const T = t => { if (!t?.isTexture || !t.image || !(t.image.width || t.image.data)) return null; if (!ctx.tex.has(t)) { const c = t.clone(); c.needsUpdate = true; ctx.tex.set(t, c); } return ctx.tex.get(t); };
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'clearcoatMap', 'clearcoatRoughnessMap']) if (m[k]) q[k] = T(m[k]);
  if (m.bumpMap && !m.normalMap) q.normalMap = bump(m.bumpMap, m.bumpScale ?? 1, ctx);
  if (m.normalMap && m.normalScale) q.normalScale.copy(m.normalScale);
  for (const k of ['clearcoat', 'clearcoatRoughness', 'sheen', 'sheenRoughness', 'ior', 'specularIntensity', 'transmission', 'alphaTest']) if (m[k] !== undefined) q[k] = m[k];
  if (m.sheenColor) q.sheenColor.copy(m.sheenColor); if (m.specularColor) q.specularColor.copy(m.specularColor);
  if (m.emissive && m.emissiveIntensity > 0 && lum(m.emissive) > 0) { q.emissive.copy(m.emissive); q.emissiveIntensity = isBulb(o) ? (ctx.night ? 5 : .35) : m.emissiveIntensity * (ctx.night ? 1.4 : 1); }
  if ((m.transparent && m.opacity < .6 && !m.map && !m.alphaMap) || m.transmission > .3) { q.transmission = 1; q.roughness = Math.min(q.roughness, .04); q.color.lerp(new THREE.Color('#ffffff'), .75); q.metalness = 0; q.userData.glass = true; } // kaca nipis sebenar
  else if (m.transparent && (m.opacity < 1 || m.map || m.alphaMap)) { q.transparent = true; q.opacity = m.opacity; }
  ctx.mats.set(key, q); return q;
}
// peta bump -> peta normal (path tracer tidak kenal bump)
function bump(t, scale, ctx) {
  const k = t.uuid + scale; if (ctx.bumps.has(k)) return ctx.bumps.get(k); let out = null;
  try {
    const W = Math.min(1024, t.image.width), H = Math.min(1024, t.image.height), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, W, H);
    const im = g.getImageData(0, 0, W, H), d = im.data, h = new Float32Array(W * H); for (let i = 0; i < h.length; i++) h[i] = d[i * 4] / 255; const s = Math.min(1.5, Math.abs(scale)) * 1.1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const at = (a, b) => h[((b + H) % H) * W + (a + W) % W], dx = (at(x - 1, y) - at(x + 1, y)) * s, dy = (at(x, y + 1) - at(x, y - 1)) * s, l = Math.hypot(dx, dy, 1), i = (y * W + x) * 4; d[i] = (dx / l * .5 + .5) * 255; d[i + 1] = (dy / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255; }
    g.putImageData(im, 0, 0); out = new THREE.CanvasTexture(c); out.wrapS = t.wrapS; out.wrapT = t.wrapT; out.repeat.copy(t.repeat); out.offset.copy(t.offset); out.rotation = t.rotation; out.center.copy(t.center); ctx.tex.set(out, out);
  } catch { /* imej tidak boleh dibaca: tanpa bump */ }
  ctx.bumps.set(k, out); return out;
}
// Kaca tingkap: siang tidak dilukis (hampir tidak nampak, hanya menambah bintik); malam jadi satah pantulan dan ikut dibersihkan.
function pane(o, m, ctx) {
  if (!ctx.windows.length || !(o.userData.glass || m.transparent && m.opacity < .6)) return null; const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  if (!ctx.windows.some(w => Math.abs((c.x - w.pos[0]) * w.n[0] + (c.z - w.pos[2]) * w.n[1]) < .25 && Math.hypot(c.x - w.pos[0], c.z - w.pos[2]) < w.w / 2 + .2)) return null; if (!ctx.night) return 'buang';
  if (!ctx.pane) { ctx.pane = convert(m.clone(), o, ctx); ctx.pane.userData.pane = true; } return ctx.pane;
}
function collect(scene, ctx, ceiling) {
  const parts = [], v = new THREE.Vector3(), n3 = new THREE.Matrix3(), M = new THREE.Matrix4(), IM = new THREE.Matrix4(), bulbs = [];
  const add = (geo, mat, world, start, count) => { if (count > 0) parts.push({ geo, mat, world: world.clone(), start, count }); };
  (function walk(o) {
    if (!o.visible) return;
    if (o.isMesh && o.geometry?.attributes.position && !(o.userData.ceil && !ceiling)) {
      const g = o.geometry, total = Math.min(g.index ? g.index.count : g.attributes.position.count, Number.isFinite(g.drawRange.count) ? g.drawRange.count : 1 / 0), list = Array.isArray(o.material) ? g.groups.map(q => [o.material[q.materialIndex], q.start, Math.min(q.count, total - q.start)]) : [[o.material, 0, total]];
      for (const [m, s, c] of list) { if (skip(m, o)) continue; const w = pane(o, m, ctx); if (w === 'buang') continue; const q = w || convert(m, o, ctx); if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, IM); add(g, q, M.multiplyMatrices(o.matrixWorld, IM), s, c); } else add(g, q, o.matrixWorld, s, c); }
      if (isBulb(o)) bulbs.push(new THREE.Box3().setFromObject(o));
    }
    for (const c of o.children) walk(c);
  })(scene);
  const order = new Map(); for (const p of parts) if (!order.has(p.mat)) order.set(p.mat, order.size); const mats = [...order.keys()]; parts.sort((a, b) => order.get(a.mat) - order.get(b.mat));
  const N = parts.reduce((a, p) => a + p.count - p.count % 3, 0), P = new Float32Array(N * 3), R = new Float32Array(N * 3), U = new Float32Array(N * 2), C = new Float32Array(N * 4).fill(1), X = new Float32Array(N * 4), I = new (mats.length > 254 ? Uint16Array : Uint8Array)(N), geo = new THREE.BufferGeometry(); let k = 0;
  for (const p of parts) {
    const { position: a, normal: b, uv, color } = p.geo.attributes, ix = p.geo.index, flip = p.world.determinant() < 0, mi = order.get(p.mat), s0 = k; n3.getNormalMatrix(p.world);
    for (let i = 0; i < p.count - p.count % 3; i++) {
      const j = p.start + (flip ? i - i % 3 + (3 - i % 3) % 3 : i), q = ix ? ix.getX(j) : j; v.fromBufferAttribute(a, q).applyMatrix4(p.world); v.toArray(P, k * 3);
      if (b) v.fromBufferAttribute(b, q).applyMatrix3(n3).normalize().toArray(R, k * 3); if (uv) { U[k * 2] = uv.getX(q); U[k * 2 + 1] = uv.getY(q); } if (color) { C[k * 4] = color.getX(q); C[k * 4 + 1] = color.getY(q); C[k * 4 + 2] = color.getZ(q); if (color.itemSize > 3) C[k * 4 + 3] = color.getW(q); } I[k] = mi; k++;
    }
    for (let i = s0; i < k; i += 3) tri(P, R, U, X, i, !b, !!p.mat.normalMap);
    const last = geo.groups.at(-1); if (last?.materialIndex === mi) last.count += k - s0; else geo.addGroup(s0, k - s0, mi);
  }
  const idx = new Uint32Array(N); for (let i = 0; i < N; i++) idx[i] = i; const A = THREE.BufferAttribute;
  geo.setAttribute('position', new A(P, 3)); geo.setAttribute('normal', new A(R, 3)); geo.setAttribute('uv', new A(U, 2)); geo.setAttribute('color', new A(C, 4)); geo.setAttribute('tangent', new A(X, 4)); geo.setAttribute('materialIndex', new A(I, 1, false)); geo.setIndex(new A(idx, 1));
  return { geo, mats, bulbs };
}
// normal muka (jika tiada, atau jika terbalik daripada lilitan) dan tangen satu segi tiga
const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nf = new THREE.Vector3(), nv = new THREE.Vector3();
function tri(P, R, U, X, i, noNormal, tangent) {
  e1.set(P[i * 3 + 3] - P[i * 3], P[i * 3 + 4] - P[i * 3 + 1], P[i * 3 + 5] - P[i * 3 + 2]); e2.set(P[i * 3 + 6] - P[i * 3], P[i * 3 + 7] - P[i * 3 + 1], P[i * 3 + 8] - P[i * 3 + 2]); nf.crossVectors(e1, e2).normalize();
  for (let j = i; j < i + 3; j++) { nv.fromArray(R, j * 3); if (noNormal || !(nv.lengthSq() > .5)) nf.toArray(R, j * 3); else if (nv.dot(nf) < -.3) nv.negate().toArray(R, j * 3); }
  if (!tangent) return; const a = U[i * 2 + 2] - U[i * 2], b = U[i * 2 + 3] - U[i * 2 + 1], c = U[i * 2 + 4] - U[i * 2], d = U[i * 2 + 5] - U[i * 2 + 1], D = a * d - c * b; if (Math.abs(D) < 1e-12) return;
  const t = e1.clone().multiplyScalar(d).addScaledVector(e2, -b).multiplyScalar(1 / D);
  for (let j = i; j < i + 3; j++) { nv.fromArray(R, j * 3); const q = t.clone().addScaledVector(nv, -t.dot(nv)).normalize(); if (q.lengthSq() > .5) { q.toArray(X, j * 4); X[j * 4 + 3] = D < 0 ? -1 : 1; } }
}
// tapak studio di luar rumah untuk pandangan orbit: menerima bayang
function ground(geo, mats, c, y, r) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#e6e2da', roughness: .95, side: THREE.DoubleSide }), v = [[-r, -r], [-r, r], [r, r], [-r, -r], [r, r], [r, -r]], N = geo.index.count; mats.push(m);
  const grow = (n, k, f) => { const a = geo.attributes[n].array, q = new a.constructor(a.length + 6 * k); q.set(a); v.forEach((p, i) => q.set(f(p), a.length + i * k)); geo.setAttribute(n, new THREE.BufferAttribute(q, k, false)); };
  grow('position', 3, p => [c.x + p[0], y, c.z + p[1]]); grow('normal', 3, () => [0, 1, 0]); grow('uv', 2, () => [0, 0]); grow('color', 4, () => [1, 1, 1, 1]); grow('tangent', 4, () => [0, 0, 0, 0]); grow('materialIndex', 1, () => [mats.length - 1]);
  const ix = new Uint32Array(N + 6); for (let i = 0; i < N + 6; i++) ix[i] = i; geo.setIndex(new THREE.BufferAttribute(ix, 1)); geo.addGroup(N, 6, mats.length - 1); return m;
}

/* ---------- cahaya ---------- */
// Bilik daripada mesh siling: pusat, saiz setara dan tinggi.
function readRooms(scene) {
  const out = [], v = [0, 1, 2].map(() => new THREE.Vector3()); scene.traverse(o => {
    if (!o.userData.ceil || !o.isMesh) return; const g = o.geometry, a = g.attributes.position, ix = g.index, b = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); let A = 0, x = 0, z = 0, y = 0;
    for (let i = 0; i < (ix ? ix.count : a.count); i += 3) { v.forEach((q, k) => q.fromBufferAttribute(a, ix ? ix.getX(i + k) : i + k).applyMatrix4(o.matrixWorld)); const t = Math.abs((v[1].x - v[0].x) * (v[2].z - v[0].z) - (v[2].x - v[0].x) * (v[1].z - v[0].z)) / 2; A += t; x += t * (v[0].x + v[1].x + v[2].x) / 3; z += t * (v[0].z + v[1].z + v[2].z) / 3; y = v[0].y; }
    if (A > .1) { const k = Math.sqrt(A / Math.max(.1, b.x * b.z)); out.push({ mesh: o, main: o.userData.ceil !== 'tepi', c: [x / A, z / A], w: b.x * k, d: b.z * k, H: y }); }
  }); return out;
}
const under = (rooms, p) => { const R = new THREE.Raycaster(p, new THREE.Vector3(0, 1, 0)), M = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), hit = rooms.some(r => { const q = new THREE.Mesh(r.mesh.geometry, M); q.matrixWorld.copy(r.mesh.matrixWorld); return R.intersectObject(q, false).length > 0; }); M.dispose(); return hit; };
const portal = w => w.center ? { pos: w.center.map((v, i) => v + w.normal[i] * .08), n: [w.normal[0], w.normal[2]], w: w.w - .09, h: w.h - .075 } : w;
// kedudukan lampu daripada mesh mentol; cakera leper = lampu siling menyuluh ke bawah
const fromBulbs = B => B.map(b => { const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), r = Math.max(s.x, s.z) / 2, down = s.y < r * .4; return { pos: [c.x, down ? b.min.y - .01 : c.y, c.z], r, down, k: down ? Math.min(1.2, .5 + r * 3) : 1 }; });
const fromKind = L => L.map(l => l.kind ? { pos: l.pos, down: l.kind === 'downlight', r: l.kind === 'downlight' ? .13 : .1 } : l);
function makeLights({ windows, lamps, coves, rooms, night, closed, centre, radius }) {
  const L = [], v = (x, y, z) => new THREE.Vector3(x, y, z), area = (c, k, w, h, pos, to) => { const l = new THREE.RectAreaLight(c, k, w, h); l.position.copy(pos); l.lookAt(to); l.updateMatrixWorld(true); L.push(l); };
  if (closed) for (const w of windows) { const c = v(...w.pos), k = w.k ?? 1; area(night ? '#6f86c8' : '#e3eefc', (night ? .035 : 7) * k, w.w, w.h, c, c.clone().add(v(w.n[0], 0, w.n[1]))); }
  // matahari: segi empat besar yang jauh, tepi bayang lembut. Dipusing supaya masuk melalui tingkap paling besar.
  let dir = v(-1.3, closed ? .8 : 1.9, .55); const W = windows;
  if (closed && W.length && !W.some(w => -(w.n[0] * dir.x + w.n[1] * dir.z) > .6)) { const b = W.reduce((a, q) => q.w * q.h > a.w * a.h ? q : a), a = Math.atan2(-b.n[1], -b.n[0]) + .5; dir = v(Math.cos(a) * 1.4, .85, Math.sin(a) * 1.4); } dir.normalize();
  if (!night) { const D = 60 + radius * 4, s = D * .035, c = v(centre.x, 0, centre.z); area('#ffdfb4', (closed ? 22 : 4.2) * D * D / (s * s), s, s, c.clone().addScaledVector(dir, D), c); }
  if (night) for (const l of lamps) {
    const k = l.k ?? 1; if (l.down) { const s = new THREE.SpotLight('#ffdcb8', 9 * k, 0, 1.15, .75, 2); s.radius = Math.max(.03, l.r * .8); s.position.set(...l.pos); s.target.position.set(l.pos[0], 0, l.pos[2] + 1e-4); s.target.updateMatrixWorld(); s.updateMatrixWorld(true); L.push(s); }
    else { const q = new THREE.PointLight('#ffd8b0', 3.2 * k, 0, 2); q.radius = Math.min(.12, Math.max(.02, l.r * .6)); q.position.set(...l.pos); q.updateMatrixWorld(true); L.push(q); }
  }
  // isian siling yang lembut: ganti lampu siling biasa pada waktu malam; siang hanya sedikit supaya sudut gelap masih jelas
  for (const r of rooms) if (r.main && (closed || night)) area(night ? '#ffe4cb' : '#f4f2ee', (night ? .55 : .22) * (closed ? 1 : .8), Math.max(.5, r.w * .6), Math.max(.5, r.d * .6), v(r.c[0], r.H - .02, r.c[1]), v(r.c[0], 0, r.c[1] + 1e-3));
  for (const c of coves) { const q = v(...c.pos); area('#ffc98a', night ? 22 : 9, c.len, .04, q, q.clone().add(v(c.n[0] * .4, 1, c.n[1] * .4))); } // menyuluh ke atas dan ke tengah
  return L;
}
// Langit dan pemandangan kabur di luar (equirect). Malam: biru gelap dengan sedikit cahaya bandar.
function skyMap(night, closed) {
  const W = 512, H = 256, d = new Float32Array(W * H * 4), C = h => new THREE.Color(h), [top, hor, gnd, tree] = night ? [C('#0a1024'), C('#28345a'), C('#0d1018'), C('#0a0f14')] : closed ? [C('#8fbdf0'), C('#f2f6fb'), C('#b9b6a8'), C('#7f9a6a')] : [C('#cfe0f2'), C('#f7f4ee'), C('#e9e4db'), C('#e9e4db')], q = new THREE.Color();
  for (let x = 0; x < W; x++) {
    const a = x / W * Math.PI * 2, ridge = .035 + .02 * Math.sin(a * 5 + 1) + .014 * Math.sin(a * 13) + .008 * Math.sin(a * 29 + 2);
    for (let y = 0; y < H; y++) {
      const e = (y + .5) / H - .5, t = Math.min(1, Math.max(0, e * 2)); q.copy(hor).lerp(top, t ** .6); // y=0 ialah bawah
      if (closed) { const s = THREE.MathUtils.smoothstep(e, ridge - .022, ridge + .012), g = q.clone(), tr = tree.clone().multiplyScalar(.8 + .3 * Math.sin(a * 41) * Math.sin(a * 17 + e * 60)); tr.lerp(hor, night ? .1 : .3); if (e < 0) tr.lerp(gnd, Math.min(1, -e * 12)); q.copy(tr).lerp(g, s); } else if (e < 0) q.copy(hor).lerp(gnd, Math.min(1, -e * 8));
      const i = (y * W + x) * 4; d[i] = q.r; d[i + 1] = q.g; d[i + 2] = q.b; d[i + 3] = 1;
    }
  }
  const t = new THREE.DataTexture(Uint16Array.from(d, x => THREE.DataUtils.toHalfFloat(x)), W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

/* ---------- pembersih bintik dan paparan ---------- */
const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const quadMat = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
// Panduan: normal + jarak, dan warna asas + kekasaran, dilukis dengan raster biasa.
const guideMat = m => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { c: { value: m.color }, map: { value: m.map }, T: { value: m.map ? (m.map.updateMatrix(), m.map.matrix) : new THREE.Matrix3() }, r: { value: Math.max(m.roughness, .02) * (m.clearcoat ? .5 : 1) } }, defines: m.map ? { MAP: 1 } : {},
  vertexShader: 'uniform mat3 T; out vec3 vN; out vec2 vT; out float vD; void main() { vec4 q = viewMatrix * vec4( position, 1.0 ); vN = normal; vD = - q.z; vT = ( T * vec3( uv, 1.0 ) ).xy; gl_Position = projectionMatrix * q; }',
  fragmentShader: 'layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform vec3 c; uniform sampler2D map; uniform float r; in vec3 vN; in vec2 vT; in float vD; void main() { a = vec4( normalize( vN ) * ( gl_FrontFacing ? 1.0 : -1.0 ), vD ); vec3 k = c;\n#ifdef MAP\nk *= texture( map, vT ).rgb;\n#endif\nb = vec4( max( k, vec3( .03 ) ), r ); }',
});
const PRE = /* glsl */`
  varying vec2 vUv; uniform sampler2D src, g0, g1; uniform float noise;
  float L( vec3 c ) { return dot( c, vec3( .2126, .7152, .0722 ) ); }
  vec3 irr( ivec2 p ) { vec4 a = texelFetch( g1, p, 0 ), n = texelFetch( g0, p, 0 ); vec3 c = max( texelFetch( src, p, 0 ).rgb, 0.0 ); return n.w > 0.0 ? c / ( a.rgb + .01 ) : c; }
  void main() { // asingkan warna bahan daripada cahaya; buang bintik; anggar hingar setempat
    ivec2 p = ivec2( gl_FragCoord.xy ), M = textureSize( src, 0 ) - 1; vec3 c = irr( p ); vec4 n = texelFetch( g0, p, 0 ); if ( n.w <= 0.0 ) { gl_FragColor = vec4( c, 0.0 ); return; }
    float s = 0.0, m = 0.0, m2 = 0.0; for ( int y = -2; y <= 2; y ++ ) for ( int x = -2; x <= 2; x ++ ) { if ( x == 0 && y == 0 ) continue; ivec2 q = clamp( p + ivec2( x, y ), ivec2( 0 ), M ); vec4 k = texelFetch( g0, q, 0 ); if ( k.w <= 0.0 ) continue; float w = pow( max( 0.0, dot( normalize( k.xyz ), normalize( n.xyz ) ) ), 16.0 ) * step( abs( k.w - n.w ), .06 * n.w ), l = L( irr( q ) ); s += w; m += w * l; m2 += w * l * l; }
    float l = L( c ), sd = l; if ( s > 2.0 ) { m /= s; sd = sqrt( max( 0.0, m2 / s - m * m ) ); float cap = max( m + 2.5 * sd, m * 1.05 ); if ( l > cap ) c *= cap / l; } else m = l;
    gl_FragColor = vec4( c, min( sd, noise * ( m + .02 ) ) );
  }`;
const ATROUS = /* glsl */`
  varying vec2 vUv; uniform sampler2D src, g0, g1; uniform int stride; uniform float px, k;
  float L( vec3 c ) { return dot( c, vec3( .2126, .7152, .0722 ) ); }
  void main() {
    ivec2 p = ivec2( gl_FragCoord.xy ), M = textureSize( src, 0 ) - 1; vec4 c = texelFetch( src, p, 0 ), n = texelFetch( g0, p, 0 ); if ( n.w <= 0.0 ) { gl_FragColor = c; return; } n.xyz = normalize( n.xyz );
    float r = texelFetch( g1, p, 0 ).a, lc = L( c.rgb ), sig = k * c.a * mix( .6, 1.0, smoothstep( .08, .5, r ) ) + 1e-4, W = 0.0, V = 0.0, G = 0.0, F = 0.0; vec3 A = vec3( 0.0 ), E = vec3( 0.0 ); float h[3] = float[3]( .375, .25, .0625 );
    float lw = 1.0; for ( int i = 0; i < 9; i ++ ) if ( i != 4 ) { ivec2 q = clamp( p + ivec2( i % 3 - 1, i / 3 - 1 ), ivec2( 0 ), M ); vec4 b = texelFetch( g0, q, 0 ); if ( b.w <= 0.0 ) continue; float w = pow( max( 0.0, dot( normalize( b.xyz ), n.xyz ) ), 24.0 ) * step( abs( b.w - n.w ), .02 * n.w ); lc += w * L( texelFetch( src, q, 0 ).rgb ); lw += w; } lc /= lw; // banding dengan purata 3×3, bukan satu piksel berbintik
    for ( int y = -2; y <= 2; y ++ ) for ( int x = -2; x <= 2; x ++ ) {
      ivec2 q = p + ivec2( x, y ) * stride; if ( any( lessThan( q, ivec2( 0 ) ) ) || any( greaterThan( q, M ) ) ) continue; vec4 b = texelFetch( g0, q, 0 ), d = texelFetch( src, q, 0 ); if ( b.w <= 0.0 ) continue; b.xyz = normalize( b.xyz );
      float slope = n.w * px * float( stride ) * 6.0; // toleransi jarak ikut saiz piksel
      float g = h[abs( x )] * h[abs( y )] * pow( max( 0.0, dot( b.xyz, n.xyz ) ), 24.0 ) * exp( - abs( b.w - n.w ) / ( slope + .004 * n.w ) ), w = g * exp( - abs( L( d.rgb ) - lc ) / sig );
      W += w; A += w * d.rgb; V += w * w * d.a * d.a; if ( abs( x ) < 2 && abs( y ) < 2 ) { float e = h[abs( x )] * h[abs( y )]; F += e; E += e * d.rgb; if ( x != 0 || y != 0 ) G += g; } }
    if ( stride == 1 && G < .12 && F > 0.0 ) gl_FragColor = vec4( E / F, c.a ); // piksel di tepi objek: tiada jiran sepadan, purata cahaya sekeliling
    else gl_FragColor = W > 1e-5 ? vec4( A / W, sqrt( V ) / W ) : c;
  }`;
const JOIN = 'varying vec2 vUv; uniform sampler2D src, g0, g1; void main() { ivec2 p = ivec2( gl_FragCoord.xy ); vec4 c = texelFetch( src, p, 0 ); if ( texelFetch( g0, p, 0 ).w > 0.0 ) c.rgb *= texelFetch( g1, p, 0 ).rgb + .01; gl_FragColor = vec4( c.rgb, 1.0 ); }';
const COPY = 'varying vec2 vUv; uniform sampler2D src; void main() { gl_FragColor = vec4( max( texelFetch( src, ivec2( gl_FragCoord.xy ), 0 ).rgb, 0.0 ), 1.0 ); }';
const METER = 'varying vec2 vUv; uniform sampler2D src; void main() { gl_FragColor = vec4( textureLod( src, vUv, 3.0 ).rgb, 1.0 ); }';
const SHOW = /* glsl */`
  varying vec2 vUv; uniform sampler2D src; uniform float bloom, vig;
  #include <tonemapping_pars_fragment>
  vec3 halo( vec2 u ) { vec3 s = vec3( 0.0 ); for ( int i = 4; i < 8; i ++ ) { vec2 t = .75 * exp2( float( i ) ) / vec2( textureSize( src, 0 ) ); for ( int j = 0; j < 4; j ++ ) s += min( textureLod( src, u + t * vec2( float( j & 1 ), float( j >> 1 ) ) - .5 * t, float( i ) ).rgb, vec3( 8.0 ) ); } return s / 16.0; }
  void main() {
    vec3 c = mix( texture2D( src, vUv ).rgb, halo( vUv ), bloom ); vec2 d = vUv - .5; c *= 1.0 - vig * dot( d, d );
    c = clamp( TONE( c ), 0.0, 1.0 ); c = mix( c, c * c * ( 3.0 - 2.0 * c ), PUNCH );
    c = mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - .055, step( .0031308, c ) );
    gl_FragColor = vec4( c + ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - .5 ) / 255.0, 1.0 );
  }`;

/* ---------- utama ---------- */
const abortErr = () => new DOMException(tr('Render dibatalkan.'), 'AbortError'), breath = () => new Promise(ok => { const t = setTimeout(ok, 60); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); ok(); }, 0)); });
export async function startRender(o) {
  const Q = PRESET[o.quality] || PRESET.cepat, target = o.samples || Q.samples, trash = [], keep = x => (trash.push(x), x), night = !!o.night, stage = o.onStage || (() => {});
  let W = Math.max(16, Math.round(o.width)), H = Math.max(16, Math.round(o.height)), dead = false, paused = false, lost = false, wakeUp = null, shown = 0, exposure = 0;
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }), ok = check(gl); if (ok !== true) { gl?.getExtension('WEBGL_lose_context')?.loseContext(); throw new Error(ok); }
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.setPixelRatio(1);
  const cap = Math.min(1, renderer.capabilities.maxTextureSize / Math.max(W, H)); W = Math.round(W * cap); H = Math.round(H * cap); renderer.setSize(W, H, false);
  const stop = () => { if (dead) return; dead = true; canvas.removeEventListener('webglcontextlost', onLost); wakeUp?.(); for (const x of trash.reverse()) try { x.dispose(); } catch { /* konteks sudah hilang */ } renderer.dispose(); if (!lost) renderer.forceContextLoss(); canvas.remove(); };
  const fail = e => { if (dead) return; stop(); o.onError?.(e instanceof Error ? e : new Error(String(e))); };
  let ready = false; const onLost = e => { e.preventDefault(); lost = true; if (ready) fail(new Error(tr(GPU_GAGAL))); }; canvas.addEventListener('webglcontextlost', onLost);
  const live = () => { if (lost) throw new Error(tr(GPU_GAGAL)); if (dead || o.signal?.aborted) throw abortErr(); };
  try {
    stage(tr('Menyusun model…')); await breath(); live();
    // ---- kamera dan model
    const cam = new THREE.PerspectiveCamera(o.camera.fov, W / H, .03, 500); o.camera.updateWorldMatrix(true, false); o.camera.matrixWorld.decompose(cam.position, cam.quaternion, cam.scale); cam.updateMatrixWorld(true);
    o.scene.updateMatrixWorld(true); const rooms = readRooms(o.scene), windows = (o.windows || []).map(portal), closed = under(rooms, cam.position), low = rooms.some(r => cam.position.y < r.H);
    const ctx = { night, windows, mats: new Map(), tex: new Map(), bumps: new Map() }, { geo, mats, bulbs } = collect(o.scene, ctx, low); keep(geo); ctx.mats.forEach(keep); ctx.tex.forEach(keep); if (!mats.length) throw new Error(tr('Tiada model untuk dirender.'));
    geo.computeBoundingBox(); const bb = geo.boundingBox.clone(), centre = bb.getCenter(new THREE.Vector3()), radius = Math.max(2, bb.getSize(new THREE.Vector3()).length() / 2);
    if (!closed) keep(ground(geo, mats, centre, Math.min(0, bb.min.y) - .004, radius * 14));
    // ---- BVH
    stage(tr('Mengira geometri…')); await breath(); live(); const t0 = performance.now(), bvh = new MeshBVH(geo, { strategy: SAH, maxLeafTris: 1, indirect: true }), bvhMs = performance.now() - t0; await breath(); live();
    // ---- path tracer
    const tracer = keep(new PathTracingRenderer(renderer)), mt = keep(tracer.material); patch(mt); for (const x of [mt.bvh, mt.attributesArray, mt.materialIndexAttribute, mt.materials, mt.envMapInfo, mt.lights.tex, mt.stratifiedTexture, mt.stratifiedOffsetTexture, mt.textures, mt.iesProfiles]) if (x?.dispose) keep(x);
    mt.bvh.updateFrom(bvh); const A = geo.attributes; mt.attributesArray.updateFrom(A.normal, A.tangent, A.uv, A.color); mt.materialIndexAttribute.updateFrom(A.materialIndex);
    const textures = getTextures(mats), size = textures.length > 14 ? Math.min(1024, Q.tex) : Q.tex; mt.textures.setTextures(renderer, textures, size, size); mt.materials.updateFrom(mats, textures);
    const L = makeLights({ windows, lamps: bulbs.length ? fromBulbs(bulbs) : fromKind(o.lamps || []), coves: low ? o.coves || [] : [], rooms, night, closed, centre, radius }); mt.lights.updateFrom(L, []); L.forEach((l, i) => { if (l.isPointLight) mt.lights.tex.image.data[i * 24 + 16] = l.radius; }); mt.lights.tex.needsUpdate = true;
    const env = keep(skyMap(night, closed)), pano = o.scene.background; mt.backgroundMap = pano?.isTexture && pano.mapping === THREE.EquirectangularReflectionMapping ? keep(Object.assign(pano.clone(), { needsUpdate: true })) : env; mt.backgroundAlpha = 1; mt.backgroundIntensity = closed ? night ? .5 : 4.2 : night ? .12 : 1; mt.backgroundBlur = 0;
    mt.envMapInfo.updateFrom(env); mt.environmentIntensity = closed ? 0 : night ? .1 : .95; mt.uniforms.envProb.value = closed ? 0 : night ? .25 : .6; mt.uniforms.tail.value = night ? .06 : closed ? .3 : .35; mt.uniforms.clampMax.value = night ? 2.5 : 5;
    mt.bounces = Q.bounces; mt.transmissiveBounces = 6; mt.filterGlossyFactor = .25; tracer.setCamera(cam); tracer.setSize(W, H); tracer.alpha = !gl.getExtension('EXT_float_blend');
    // ---- panduan pembersih
    const RT = (x = {}) => keep(new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, ...x })), guide = RT({ count: 2, samples: 4, depthBuffer: true });
    const gm = mats.map(m => m.userData.glass && !m.userData.pane ? new THREE.MeshBasicMaterial({ visible: false }) : guideMat(m)); gm.forEach(keep); const gs = new THREE.Scene(), mesh = new THREE.Mesh(geo, gm); mesh.frustumCulled = false; gs.add(mesh); renderer.setClearColor(0, 0); renderer.setRenderTarget(guide); renderer.clear(); renderer.render(gs, cam); renderer.setRenderTarget(null);
    const a = RT(), b = RT(), hdr = RT({ minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }), mini = keep(new THREE.WebGLRenderTarget(48, 32, { type: THREE.FloatType, depthBuffer: false })), U = x => ({ src: { value: null }, g0: { value: guide.textures[0] }, g1: { value: guide.textures[1] }, ...x });
    const pre = quadMat(PRE, U({ noise: { value: 1 } })), wave = quadMat(ATROUS, U({ stride: { value: 1 }, k: { value: 3 }, px: { value: 2 * Math.tan(cam.fov * Math.PI / 360) / H } })), join = quadMat(JOIN, U()), copy = quadMat(COPY, { src: { value: null } }), meter = quadMat(METER, { src: { value: hdr.texture } });
    const view = quadMat(SHOW, { src: { value: hdr.texture }, toneMappingExposure: { value: 1 }, bloom: { value: .05 }, vig: { value: .22 } }, { TONE: o.tone || 'AgXToneMapping', PUNCH: (o.punch ?? .7).toFixed(2) }), quad = keep(new FullScreenQuad(view)); [pre, wave, join, copy, meter, view].forEach(keep);
    const pass = (m, src, to) => { if (src) m.uniforms.src.value = src.texture; quad.material = m; renderer.setRenderTarget(to); quad.render(renderer); };
    const show = () => {
      const n = Math.max(1, Math.floor(tracer.samples + 1e-6)); shown = n;
      if (o.raw) pass(copy, tracer.target, hdr);
      else { pre.uniforms.noise.value = 4.5 / Math.sqrt(n); pass(pre, tracer.target, a); let s = a, d = b; for (let i = 0; i < (n < 200 ? 5 : n < 500 ? 4 : 3); i++) { wave.uniforms.stride.value = 1 << i; pass(wave, s, d); [s, d] = [d, s]; } pass(join, s, hdr); }
      if (!exposure || [2, 8, 32, 128].includes(n) || n >= target) { // dedahan automatik daripada purata log kecerahan
        pass(meter, null, mini); const px = new Float32Array(48 * 32 * 4), v = []; renderer.readRenderTargetPixels(mini, 0, 0, 48, 32, px); for (let i = 0; i < px.length; i += 4) { const l = px[i] * .2126 + px[i + 1] * .7152 + px[i + 2] * .0722; if (Number.isFinite(l)) v.push(Math.log(Math.max(l, 1e-3))); }
        v.sort((x, y) => x - y); const mid = v.slice(v.length * .1 | 0, Math.ceil(v.length * .85)), key = o.key || (night ? closed ? .22 : .13 : closed ? .37 : .42); if (mid.length) exposure = THREE.MathUtils.clamp(key / Math.exp(mid.reduce((x, y) => x + y, 0) / mid.length), .05, 30) * (o.exposure || 1);
      }
      view.uniforms.toneMappingExposure.value = exposure; pass(view, null, null); o.onProgress?.(n, target);
    };
    // ---- susun shader tanpa membekukan UI
    stage(tr('Menyediakan kad grafik…')); await breath(); live(); renderer.debug.onShaderError = (g, p, vs, fs) => { const e = (g.getShaderInfoLog(fs) || g.getProgramInfoLog(p) || '').slice(0, 300); console.error('Shader render:', e); lost ||= g.isContextLost(); ctx.bad = new Error(tr('Kad grafik ini gagal menyediakan render realistik. Kemas kini driver, atau cuba komputer lain.')); };
    const tc = performance.now(); mt.onBeforeRender(); renderer.setRenderTarget(tracer.target); const wait = renderer.compileAsync(tracer._fsQuad._mesh); renderer.setRenderTarget(null); await Promise.race([wait, new Promise((_, no) => { const t = setInterval(() => { if (dead || lost || o.signal?.aborted) { clearInterval(t); no(lost ? new Error(tr(GPU_GAGAL)) : abortErr()); } }, 100); wait.finally(() => clearInterval(t)); })]); while (tracer.isCompiling) { await breath(); live(); } live();
    // ---- gelung: jubin kecil, saiz ikut kelajuan GPU supaya UI tidak beku
    const fence = () => new Promise((yes, no) => { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); const poll = () => { if (dead) return yes(); const r = gl.clientWaitSync(s, 0, 0); if (r === gl.TIMEOUT_EXPIRED) return setTimeout(poll, 2); gl.deleteSync(s); r === gl.WAIT_FAILED ? no(new Error(tr(GPU_GAGAL))) : yes(); }; setTimeout(poll, 0); });
    const grid = (n, size) => { n = Math.max(1, Math.min(n, size)); while (n > 1 && (n - 1) * Math.ceil(size / n) >= size) n--; return n; }; // elak jubin kosong di tepi
    const T = tracer.tiles, stats = { bvhMs, compileMs: performance.now() - tc, tris: geo.index.count / 3, textures: textures.length, lights: L.length, closed, ms: 0 }; T.set(grid(Math.ceil(W / 96), W), grid(Math.ceil(H / 96), H)); let next = 1;
    const run = async () => {
      try {
        while (!dead && tracer.samples < target) {
          if (paused) { await new Promise(r => { wakeUp = r; }); wakeUp = null; continue; }
          const done = () => Math.floor(tracer.samples + 1e-6), whole = done(), s = performance.now(), tiles = T.x * T.y, per = stats.ms / tiles; let k = 0; do { tracer.update(); k++; } while (per > 0 && (k + 1) * per < 30 && done() === whole); // beberapa jubin sekali hantar, ~30 ms
          await fence(); if (dead) return; if (ctx.bad) throw ctx.bad; const one = (performance.now() - s) / k * tiles; stats.ms = stats.ms ? stats.ms * .8 + one * .2 : one;
          const n = done(); if (n > whole) { const c = THREE.MathUtils.clamp(Math.sqrt(stats.ms / 22), 1, 16); T.set(grid(Math.ceil(c * Math.sqrt(W / H)), W), grid(Math.ceil(c * Math.sqrt(H / W)), H)); if (n >= next || n >= target) { show(); next = n < 8 ? n + 1 : Math.ceil(n * 1.15); } }
        }
      } catch (e) { fail(e); }
    };
    ready = true; run();
    return { canvas, target, stats, get samples() { return shown; }, stop, pause() { paused = true; }, resume() { paused = false; wakeUp?.(); }, blob: (type = 'image/png', q) => new Promise((yes, no) => { if (dead) return no(new Error(tr('Render sudah ditutup.'))); if (!shown) return no(new Error(tr('Gambar belum sedia. Tunggu sebentar.'))); canvas.toBlob(x => x ? yes(x) : no(new Error(tr('Gambar gagal dijana.'))), type, q); }) };
  } catch (e) { stop(); throw e; }
}
