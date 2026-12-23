// Einstellungen (Shots) des Miraç-Films. Aufruf: index.html?shot=top&w=1080&h=1920 ; dann window.frame(t)
import * as THREE from 'three';
import * as P from './props.js';
const { clamp, smooth, lerp, rng } = P;
const q = new URLSearchParams(location.search), W = +(q.get('w') || 1080), H = +(q.get('h') || 1920), SHOT = q.get('shot') || 'top';

const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
R.setPixelRatio(1); R.setSize(W, H); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; document.body.appendChild(R.domElement);

const scene = new THREE.Scene(); const cam = new THREE.PerspectiveCamera(40, W / H, .02, 900);
const sky = P.makeSky(); scene.add(sky);
// Umgebungslicht fuer Metall und Emaille: Nachthimmel plus warme Lichtpunkte
{ const e = new THREE.Scene(); e.background = new THREE.Color('#0a1330'); const add = (x, y, z, s, c, k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); e.add(m); };
  add(4, 1.2, 1, .7, '#ffb060', 9); add(-3.5, 1, -2.5, .6, '#ffb060', 8); add(-1, .9, 4, .5, '#ffc27a', 8); add(1, 7, -2, 2.4, '#5a78c8', 1.1); add(0, -6, 0, 4.6, '#5b3a1e', .5); const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(e, .03).texture; scene.environmentIntensity = .55; }
scene.fog = new THREE.FogExp2('#12131f', .012);
scene.add(new THREE.HemisphereLight('#8a93c4', '#5e432e', .30));
const moon = new THREE.DirectionalLight('#b3bfec', .26); moon.position.set(-5, 9, 4); scene.add(moon); const ground = P.makeGround(); scene.add(ground); const trees = P.acacias([[-24, -46, 6.2], [-15, -62, 5.4], [19, -52, 7.0], [31, -44, 5.2], [7, -70, 4.6], [-38, -58, 7.4], [44, -62, 6.6]]); scene.add(trees);

const tick = []; const G = (x = 0, y = 0, z = 0, ...c) => { const g = new THREE.Group(); g.position.set(x, y, z); c.forEach(o => g.add(o)); scene.add(g); return g; };
// etwas ruhig hinlegen: kurz aufblenden, weich absenken, ohne Aufprall
const drop = (o, t, t0, y1 = .02, h = .28, d = .8) => { const u = clamp((t - t0) / d), e = u * u * (3 - 2 * u); o.visible = t >= t0; o.position.y = y1 + h * (1 - e); o.rotation.z = (1 - e) * .06; o.scale.setScalar((o.userData.s ?? 1) * Math.max(.001, smooth(0, .22, t - t0))); };
const hideBody = l => { const set = l.userData.set; l.userData.set = (...a) => { set(...a); l.children.forEach(c => { if (!c.isLight) c.visible = false; }); }; };
const cushionGeo = (() => { const g = new THREE.BoxGeometry(.54, .10, .42, 14, 4, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / .27, v = p.getZ(i) / .21, e = Math.max(Math.abs(u), Math.abs(v)), y0 = p.getY(i); p.setXYZ(i, p.getX(i) * (1 - .07 * v * v), (y0 > 0 ? y0 * (1 - .72 * Math.pow(e, 5)) : y0) + .05, p.getZ(i) * (1 - .07 * u * u)); } g.computeVertexNormals(); return g; })();
const contact = (x, z, ry, w = .86, d = .74) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: P.contactTex, color: '#000000', transparent: true, opacity: .62, depthWrite: false, fog: false })); m.position.set(x, .006, z); m.rotation.y = ry; scene.add(m); };
const place = (seed) => { const g = new THREE.Group(), pl = P.plate(), br = P.bread(seed), cu = P.cup(); g.add(pl, br, cu); g.userData = { pl, br, cu }; return g; };
const instanced = (geo, mat, mats, shadow = false) => { const m = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
const mtx = (x, y, z, s = 1, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));

// ---- runde Sofra. Platz 0 liegt bei z = 1.035 und ist der freigehaltene Platz.
function roundSofra({ salt = false, bread = false, lamp = false, plate = false, shadows = 2, power = .84 } = {}) {
  scene.add(P.roundCloth(1.32)); const t0 = P.tray(11, 9000); t0.position.y = .02; t0.scale.setScalar(1.06); scene.add(t0);
  const cushTex = ['#8c2f2c', '#1f6468', '#96642a', '#31487f'].map(c => P.tex(P.canvas(256, 256, g => { g.fillStyle = c; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(236,196,120,.85)'; g.lineWidth = 7; g.strokeRect(22, 22, 212, 212); g.fillStyle = 'rgba(236,196,120,.8)'; for (const [x, y] of [[128, 128], [70, 128], [186, 128]]) { g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 20, y); g.lineTo(x, y + 26); g.lineTo(x - 20, y); g.fill(); } })));
  const out = {}, dir = (aa, r) => [Math.cos(aa) * r, Math.sin(aa) * r]; for (let k = 0; k < 12; k++) { const a = Math.PI / 2 + k * Math.PI / 6, p = place(k + 1), [x, z] = dir(a, 1.035), [bx, bz] = dir(a - .175, .755), [cx, cz] = dir(a + .185, .775);
    p.userData.pl.position.set(x, .02, z); p.userData.br.position.set(bx, .02, bz); p.userData.br.rotation.y = k * 1.7; p.userData.cu.position.set(cx, .02, cz); scene.add(p); if (k === 0) { out.last = p.userData; p.userData.pl.visible = p.userData.cu.visible = plate; p.userData.br.visible = bread; p.userData.br.position.set(.215, .02, .86); p.userData.cu.position.set(-.225, .02, .985); }
    const [qx, qz] = dir(a, 1.66), cu = P.shadowed(new THREE.Mesh(cushionGeo, new THREE.MeshStandardMaterial({ map: cushTex[k % 4], roughness: .95 }))); cu.position.set(qx, 0, qz); cu.rotation.y = -a + Math.PI / 2; contact(qx, qz, cu.rotation.y); scene.add(cu); }
  // Salzschaelchen des freigehaltenen Platzes
  const sb = new THREE.Group(), b = P.shadowed(new THREE.Mesh(P.bowlGeo, P.M.copper)); sb.add(b); const N = 4200, r = rng(2), g = new THREE.BoxGeometry(.0026, .0026, .0026), sm = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .25, clearcoat: .5, emissive: '#fff4e2', emissiveIntensity: .22 }), im = new THREE.InstancedMesh(g, sm, N), o = new THREE.Object3D(); for (let i = 0; i < N; i++) { const k = Math.sqrt(r()), a = r() * 6.283; o.position.set(Math.cos(a) * k * .066, .046 + .030 * Math.pow(1 - k, 1.3) - r() * .004, Math.sin(a) * k * .066); o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.setScalar(.6 + r() * .9); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.receiveShadow = true; const base = new THREE.Mesh(new THREE.ConeGeometry(.068, .030, 40), new THREE.MeshStandardMaterial({ color: '#fffdf8', emissive: '#fff4e2', emissiveIntensity: .30 })); base.position.y = .057; const pile = new THREE.Group(); pile.add(im, base); sb.add(pile); sb.position.set(.0, .02, .765); sb.visible = salt; scene.add(sb); out.salt = sb; out.pile = pile; out.saltGeo = g;
  out.lamps = []; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, l = P.lantern({ light: true, shadow: i < shadows, power }); l.position.set(Math.cos(a) * .565, .02, Math.sin(a) * .565); scene.add(l); out.lamps.push(l); }
  out.lamp = P.lantern({ light: true, shadow: false, power: .62 }); out.lamp.position.set(-.30, .02, 1.16); out.lamp.visible = lamp; scene.add(out.lamp);
  // warmer Lichtkreis auf dem freigehaltenen Platz
  const rc = P.canvas(512, 512, g => { const a = g.createRadialGradient(256, 256, 0, 256, 256, 256); a.addColorStop(0, 'rgba(255,226,170,.95)'); a.addColorStop(.55, 'rgba(255,205,130,.55)'); a.addColorStop(.80, 'rgba(255,190,105,.22)'); a.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = a; g.fillRect(0, 0, 512, 512); });
  out.pool = new THREE.Mesh(new THREE.PlaneGeometry(.86, .86).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: P.tex(rc), color: '#c98a45', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); out.pool.position.set(0, .045, 1.02); scene.add(out.pool);
  out.ring = new THREE.Mesh(new THREE.RingGeometry(.205, .224, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe2ac', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); out.ring.position.set(0, .048, 1.035); scene.add(out.ring);
  out.spot = new THREE.PointLight('#ffd08a', 0, 2.4, 1.5); out.spot.position.set(0, .60, 1.16); scene.add(out.spot);
  out.lit = (k, ring = 1) => { out.pool.material.opacity = .72 * k; out.ring.material.opacity = Math.min(1, 1.1 * k * ring); out.spot.intensity = 1.7 * k; };
  const st = P.steam(12, 5, .22, .5); st.position.y = .12; scene.add(st); tick.push(t => { st.userData.tick(t, .6); out.lamps.forEach((l, i) => l.userData.set(1, t, i * 2)); }); return out;
}
const matMat = {}; function mats(x, z0, len, cushions = 0) { const mat = matMat[len] ??= new THREE.MeshStandardMaterial({ map: P.matTex(len / .68), roughness: 1 }); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.68, len).rotateX(-Math.PI / 2), mat); m.position.set(x + s * 1.12, .008, z0 - len / 2); m.receiveShadow = true; scene.add(m); }
  if (cushions) { const cols = ['#8c2f2c', '#1f6468', '#96642a', '#31487f'], M_ = cols.map(() => []); for (let i = 0; i < cushions * 2; i++) { const s = i % 2 ? 1 : -1, z = z0 - .75 - Math.floor(i / 2) * .75 - .375; M_[(i * 3 + (i >> 1)) % 4].push(mtx(x + s * 1.12, .01, z, .92, Math.PI / 2)); } cols.forEach((c, k) => instanced(cushionGeo, new THREE.MeshStandardMaterial({ color: c, roughness: .95 }), M_[k], true)); } }
// ---- lange Sofra mit Details im Nahbereich
function longSofra({ len = 24, z0 = 2, detail = 5, lit = 4, lamps = true, x = 0, dish = true } = {}) {
  const w = 1.5, c = P.runner(w, len); c.position.set(x, 0, z0 - len / 2); scene.add(c); mats(x, z0, len, Math.floor(len / .75) - 1); const step = 1.5, n = Math.floor(len / step), L = [], S = [];
  const pl = [], br = [], cu = []; for (let i = 0; i < n; i++) { const z = z0 - .75 - i * step; if (dish) { const near = i < detail, t = near ? P.tray(20 + i, i < 2 ? 7000 : 2600) : P.tray(20 + i, 500); t.position.set(x, .02, z); scene.add(t); if (i < 4) { const s = P.steam(near ? 8 : 4, i + 3, .2, near ? .55 : .34); s.position.set(x, .12, z); scene.add(s); S.push(s); } }
    for (const s of [-1, 1]) for (const dz of [-.375, .375]) { pl.push(mtx(x + s * .575, .02, z + dz)); br.push(mtx(x + s * .50, .02, z + dz + .245, .92, i * 2.1 + dz)); cu.push(mtx(x + s * .605, .02, z + dz + .205)); }
    if (lamps) { const l = P.lantern({ light: i < lit, shadow: i < 2, power: 1.05 }); l.position.set(x + (i % 2 ? .12 : -.12), .02, z - .75); scene.add(l); L.push(l); } }
  instanced(P.plateGeo, P.M.enamel, pl, true); instanced(P.plateRimGeo, P.M.rim, pl); instanced(P.breadGeo(3), P.bread(3).material, br, true); instanced(P.cupGeo, P.M.enamel, cu, true); instanced(P.cupRimGeo, P.M.rim, cu);
  tick.push(t => { S.forEach((s, i) => s.userData.tick(t + i * 3, .8)); L.forEach((l, i) => l.userData.set(l.userData.k ?? 1, t, i * 1.9)); }); return { L, S };
}
// ---- Reihen in der Ferne: nur Umrisse und Licht
function farRows(xs, { z0 = -2, len = 18, step = 1.5, glowSize = .62 } = {}) {
  const T = [], pl = [], br = [], r = rng(9); for (const x of xs) { const c = P.runner(1.5, len); c.position.set(x, 0, z0 - len / 2); scene.add(c); mats(x, z0, len, Math.floor(len / .75) - 1); for (let z = z0 - .75; z > z0 - len; z -= step) { T.push(mtx(x, .02, z)); for (const s of [-1, 1]) for (const d of [-.375, .375]) { pl.push(mtx(x + s * .575, .02, z + d)); br.push(mtx(x + s * .5, .02, z + d + .245, .9, r() * 6)); } const g = P.glow(glowSize * (.9 + r() * .2), '#ffb55f', .95); g.position.set(x, .15, z - .75); scene.add(g); const f = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: P.glowTex, color: '#8a4a1a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .85 })); f.position.set(x, .05, z - .75); scene.add(f); const ph = r() * 9; tick.push(t => { g.material.opacity = .86 + .10 * Math.sin(t * 8 + ph); }); } }
  instanced(P.trayGeo, P.M.steel, T); const dome = new THREE.SphereGeometry(.32, 20, 10, 0, 6.3, 0, Math.PI / 2).scale(1, .32, 1).translate(0, .014, 0); instanced(dome, new THREE.MeshStandardMaterial({ color: '#e2b25e', roughness: .8 }), T); instanced(P.plateGeo, P.M.enamel, pl); instanced(P.breadGeo(2), P.bread(2).material, br);
}
const look = (px, py, pz, tx, ty, tz) => { cam.position.set(px, py, pz); cam.lookAt(tx, ty, tz); };
let staticShadow = true, ZONE = [.70, .885];   // Bildhoehe (von unten), in der Schrift steht

const SHOTS = {
  // Haken: elf Plaetze gedeckt, einer leer
  top() { const s = roundSofra({ power: .52 }); cam.up.set(0, 0, -1); return t => { look(0, lerp(7.35, 6.8, smooth(0, 6, t)), .16, 0, 0, -.62); cam.rotateZ(lerp(-.035, .02, t / 6)); s.lit(1.0 + .22 * Math.sin(t * 2.2)); }; },
  // Aufloesung: der leere Platz wird gedeckt
  yours() { staticShadow = false; const s = roundSofra({ salt: true, bread: true, lamp: true, plate: true, power: .66 }), { pl, cu } = s.last; cam.up.set(0, 0, -1); return t => { look(0, lerp(6.8, 6.2, smooth(0, 6, t)), .16, 0, 0, -.62); cam.rotateZ(lerp(.02, .05, t / 6)); drop(pl, t, 1.0, .02, .42, .85); drop(cu, t, 1.6, .02, .32, .7); const p = smooth(1.8, 2.9, t); s.lit(.86 + .10 * p, 1 - .55 * p); s.ring.scale.setScalar(1 + .42 * p); s.lamps.forEach((l, i) => l.userData.set(1 + .35 * p, t, i * 2)); s.lamp.userData.set(1, t, 5); }; },
  // Titel: Kamera steigt ueber die Reihen
  rows() { cam.fov = 46; longSofra({ len: 20, z0: 2.6, detail: 3, lit: 4 }); farRows([-3.35, 3.35], { z0: 1.2, len: 18.5, glowSize: .74 }); return t => { const u = smooth(-.6, 6.4, t); look(lerp(.35, 0, u), lerp(.95, 2.9, u), lerp(3.5, 4.3, u), 0, lerp(1.55, 3.95, u), -9); }; },
  // Gleiten entlang der langen Sofra
  glide() { cam.fov = 44; longSofra({ len: 20, z0: 2.2, detail: 6, lit: 5 }); farRows([-4.3, 4.3], { z0: -2.5, len: 15 }); return t => { const z = lerp(2.5, .75, clamp(t / 7)); look(.30, .74, z, -.05, .47, z - 3); }; },
  // Ein einzelnes Gedeck
  place() { staticShadow = false; cam.fov = 36; const c = P.runner(2.4, 26); c.position.z = -10.5; scene.add(c); const p = place(4), { pl, br, cu } = p.userData; pl.position.set(0, .02, .05); br.position.set(-.225, .02, -.12); cu.position.set(.215, .02, -.07); scene.add(p); const tr = P.tray(31, 7000); tr.position.set(-.05, .02, -.78); scene.add(tr); const st = P.steam(9, 8, .2, .5); st.position.set(-.05, .12, -.78); scene.add(st); const l = P.lantern({ light: true, shadow: true, power: 1.0 }); l.position.set(.44, .02, -.50); scene.add(l); const l2 = P.lantern({ light: true, power: .6 }); l2.position.set(-.66, .02, -.38); scene.add(l2); return t => { drop(pl, t, .70); drop(br, t, 1.25); drop(cu, t, 1.80); st.userData.tick(t, .7); [l, l2].forEach((q, i) => q.userData.set(1, t, i * 3)); look(lerp(.10, .02, t / 5), lerp(.80, .74, t / 5), lerp(1.36, 1.26, t / 5), 0, .16, -.30); }; },
  // Laternen gehen nacheinander an
  lamps() { cam.fov = 44; staticShadow = false; const { L, S } = longSofra({ len: 20, z0: 2.0, detail: 4, lit: 7 }); farRows([-4.3, 4.3], { z0: -3, len: 14 }); return t => { L.forEach((l, i) => { l.userData.k = smooth(.25 + i * .22, .75 + i * .22, t); l.userData.set(l.userData.k, t, i * 1.9); }); S.forEach((s, i) => s.userData.tick(t + i * 3, .15 + .65 * smooth(.3 + i * .22, 1.4 + i * .22, t))); look(lerp(-.62, -.40, t / 5), lerp(1.18, 1.06, t / 5), lerp(2.55, 2.2, t / 5), .05, .52, -1.6); }; },
  // Tuz
  salt() { trees.visible = false; cam.fov = 32; const s = roundSofra({ salt: true, shadows: 1, power: .26 }); const F = 2600, r = rng(4), o = new THREE.Object3D(), f = new THREE.InstancedMesh(s.saltGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), F), D = []; for (let i = 0; i < F; i++) D.push({ o: r() * 2.7, a: r() * 6.283, q: Math.sqrt(r()), v: .9 + r() * .2, s: .42 + r() * .55 }); f.frustumCulled = false; scene.add(f); s.lit(.34, 0); s.spot.position.set(.10, .42, 1.02); s.spot.distance = .85; return t => { { const k = smooth(.4, 3, t), r_ = lerp(.80, 1, k); s.pile.scale.set(r_, lerp(.70, 1.04, k), r_); } for (let i = 0; i < F; i++) { const d = D[i], u = t - .15 - d.o, fall = 1.5 * u * u * d.v, y = .62 - fall, vis = u > 0 && y > .085, sp = (.006 + fall * .062) * d.q; o.position.set(Math.cos(d.a) * sp, y, .765 + Math.sin(d.a) * sp); o.rotation.set(u * 9 + i, u * 7, i); o.scale.setScalar(vis ? d.s : 0); o.updateMatrix(); f.setMatrixAt(i, o.matrix); } f.instanceMatrix.needsUpdate = true; look(lerp(-.13, -.03, t / 4), .40, lerp(1.62, 1.55, t / 4), .0, .205, .66); }; },
  // Ekmek
  bite() { staticShadow = false; cam.fov = 34; const s = roundSofra({ salt: true, bread: true, shadows: 1, power: .40 }); hideBody(s.lamps[0]); const b = s.last.br; b.userData.s = 1.12; s.lit(.32, 0); return t => { drop(b, t, .70, .02, .26, .95); look(lerp(.27, .20, t / 4), .54, lerp(1.92, 1.83, t / 4), .135, .165, .74); }; },
  // Dua: Lichter steigen in den Himmel
  dua() { cam.fov = 50; const s = roundSofra({ salt: true, bread: true, lamp: true, shadows: 1, power: .72 }); farRows([-4.4, 4.4], { z0: -3.5, len: 16 }); const h = P.hover(110, 6, { rad: 1.75, y0: .20, y1: 1.05, size: .085 }); scene.add(h); s.lamp.position.set(-.27, .02, 1.02); return t => { const u = smooth(0, 4.6, t); s.lamp.userData.set(smooth(.25, .95, t), t, 5); s.lit(.10 + .42 * smooth(.25, 1.2, t), 0); h.userData.tick(t, 1, .5); look(lerp(-.10, .05, u), lerp(.98, 1.08, u), lerp(3.0, 3.15, u), 0, lerp(.74, .98, u), -1); }; },
  // Nacht: Hintergrund fuer Spendenkarte und Schluss
  night() { ZONE = [.36, .90]; cam.fov = 48; longSofra({ len: 20, z0: -2.2, detail: 3, lit: 5 }); farRows([-3.35, 3.35], { z0: -3.2, len: 18.5, glowSize: .74 }); return t => { const u = t / 13; look(lerp(-.30, .30, u), lerp(2.0, 2.15, u), 3, lerp(-.30, .30, u), lerp(4.0, 4.3, u), -10); }; },
};
const upd = SHOTS[SHOT](); cam.updateProjectionMatrix();
sky.material.uniforms.uZone.value.set(ZONE[0], ZONE[1], W, H);
window.frame = t => { sky.material.uniforms.uTime.value = t; tick.forEach(f => f(t)); upd(t); sky.position.copy(cam.position); R.shadowMap.autoUpdate = !staticShadow; R.render(scene, cam); return R.info.render.triangles; };
upd(0); R.shadowMap.needsUpdate = true; window.frame(0); window.ready = true;
