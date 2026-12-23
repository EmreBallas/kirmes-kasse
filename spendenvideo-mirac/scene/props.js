// Bausteine der 3D-Szene: Himmel, Sand, Sofra, Geschirr, Essen, Laternen, Lichter.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, { srgb = true, repeat = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); } return t;
}

// ---------------------------------------------------------------- Himmel
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uGlow: { value: 1 }, uStars: { value: 1 }, uZone: { value: new THREE.Vector4(0, 0, 1080, 1920) } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uTime, uGlow, uStars; uniform vec4 uZone;
      float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+7.1; a*=.5; } return s; }
      vec3 stars(vec3 d, float scale, float thr, float size){
        vec3 q=d*scale, c=floor(q); vec3 col=vec3(0);
        for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){
          vec3 g=c+vec3(x,y,z); float r=h13(g); if(r<thr) continue;
          vec3 o=vec3(h13(g+11.),h13(g+23.),h13(g+37.)); vec3 sd=normalize(g+o);
          float dist=length(d-sd)*scale; float m=(r-thr)/(1.-thr);
          float tw=.78+.22*sin(uTime*(1.2+2.*o.x)+o.y*40.);
          float b=exp(-dist*dist/(size*size*(.35+m*m)))*(.25+1.6*m*m*m)*tw;
          col+=b*mix(vec3(.72,.82,1.),vec3(1.,.86,.66),o.z*o.z);
        } return col; }
      void main(){
        vec3 d=normalize(vDir); float y=clamp(d.y,-.05,1.);
        vec3 top=vec3(.0035,.0065,.024), mid=vec3(.010,.021,.064), hor=vec3(.040,.048,.092);
        vec3 col=mix(hor,mid,smoothstep(0.,.22,y)); col=mix(col,top,smoothstep(.18,.85,y));
        col+=uGlow*vec3(.30,.125,.035)*exp(-max(y,0.)*17.)*.50;
        vec3 ax=normalize(vec3(.55,.38,.74)); float band=exp(-pow(dot(d,ax)*2.7,2.));
        float cl=fbm(d*3.2+3.); float dust=smoothstep(.42,.72,fbm(d*6.+9.));
        float mw=band*smoothstep(.30,.78,cl)*(1.-.62*dust);
        col+=mw*vec3(.075,.082,.128)*uStars;
        float vis=smoothstep(.01,.16,d.y)*uStars;
        vec2 sc=gl_FragCoord.xy/uZone.zw; float zy=smoothstep(uZone.x-.05,uZone.x+.02,sc.y)*(1.-smoothstep(uZone.y-.02,uZone.y+.05,sc.y)); float zn=zy*smoothstep(.0,.10,sc.x)*(1.-smoothstep(.90,1.,sc.x));
        col+=stars(d,70.,.965,.10)*vis*.9*(1.-.88*zn); col+=stars(d,150.,.955,.13)*vis*.42*(1.+1.4*mw)*(1.-.60*zn);
        col+=stars(d,28.,.976,.050)*vis*1.7*(1.-zn);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), mat); m.renderOrder = -10; m.frustumCulled = false; return m;
}

// ---------------------------------------------------------------- Sand
function noise2(seed) { const r = rng(seed), N = 256, g = new Float32Array(N * N).map(() => r());
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = i => ((i % N) + N) % N;
    const a = g[w(yi) * N + w(xi)], b = g[w(yi) * N + w(xi + 1)], c = g[w(yi + 1) * N + w(xi)], d = g[w(yi + 1) * N + w(xi + 1)]; return lerp(lerp(a, b, u), lerp(c, d, u), v); }; }
const n2 = noise2(7);
export function duneHeight(x, z) { const far = smooth(16, 60, Math.hypot(x, z + 8)); const h = n2(x * .035 + 4, z * .035 + 9) * 4.2 + n2(x * .09, z * .09) * 1.0; return far * (h - 1.2) * .9; }
export function makeGround() {
  const size = 1024, c = canvas(size, size, (g, w, h) => { const im = g.createImageData(w, h), nn = noise2(21), f = 256 / w;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0, a = .5, q = f; for (let o = 0; o < 4; o++) { v += a * nn(x * q % 256, y * q % 256); a *= .5; q *= 2; } const gr = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1; const k = .80 + .22 * v + .07 * gr;
      const i = (y * w + x) * 4; im.data[i] = 206 * k; im.data[i + 1] = 172 * k; im.data[i + 2] = 128 * k; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
  const map = tex(c, { repeat: [34, 34] }), bump = tex(c, { srgb: false, repeat: [34, 34] });
  const geo = new THREE.PlaneGeometry(240, 240, 240, 240); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, duneHeight(p.getX(i), p.getZ(i))); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: .55, roughness: 1 })); m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- Stoffe
const PAL = { red: '#9c2f2a', deep: '#5e1f2a', gold: '#d9a441', cream: '#efe0c0', teal: '#1f6f73', blue: '#23407a', orange: '#cf6b33' };
function weave(g, w, h, a = .10) { for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,255,255,${a * .45})`; g.fillRect(x, 0, 1, h); } }
export function roundClothTexture() {
  const S = 4096; return tex(canvas(S, S, g => { const R = S / 2; g.translate(R, R);
    const ring = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(0, 0, r * R, 0, 7); g.fill(); };
    ring(1, PAL.gold); ring(.985, PAL.deep); ring(.955, PAL.red); ring(.80, PAL.gold); ring(.79, PAL.cream); ring(.735, PAL.gold); ring(.725, PAL.teal); ring(.56, PAL.gold); ring(.55, PAL.red); ring(.40, PAL.gold); ring(.39, PAL.deep);
    const rep = (n, f) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * Math.PI * 2); f(i); g.restore(); } };
    const dia = (r, a, b, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, -(r + a) * R); g.lineTo(b * R, -r * R); g.lineTo(0, -(r - a) * R); g.lineTo(-b * R, -r * R); g.fill(); };
    rep(48, i => dia(.762, .020, .022, i % 2 ? PAL.red : PAL.teal)); rep(24, () => { dia(.64, .062, .052, PAL.gold); dia(.64, .046, .037, PAL.teal); dia(.64, .026, .020, PAL.cream); });
    rep(24, () => { g.rotate(Math.PI / 24); dia(.64, .024, .014, PAL.orange); }); rep(36, i => dia(.475, .040, .028, i % 2 ? PAL.gold : PAL.cream)); rep(24, () => dia(.878, .042, .040, PAL.gold)); rep(24, () => dia(.878, .027, .025, PAL.deep));
    rep(24, () => { g.rotate(Math.PI / 24); dia(.878, .016, .013, PAL.cream); });
    g.setTransform(1, 0, 0, 1, 0, 0); weave(g, S, S, .11); }));
}
export function runnerTexture(rep) {
  const W = 1024, H = 1024; return tex(canvas(W, H, g => { g.fillStyle = PAL.red; g.fillRect(0, 0, W, H);
    const v = (x, w, c) => { g.fillStyle = c; g.fillRect(x, 0, w, H); g.fillRect(W - x - w, 0, w, H); };
    v(0, 26, PAL.deep); v(26, 10, PAL.gold); v(36, 86, PAL.teal); v(122, 10, PAL.gold); v(132, 44, PAL.cream); v(176, 10, PAL.gold);
    const dia = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.lineTo(x - a, y); g.fill(); };
    for (let i = 0; i < 8; i++) { const y = (i + .5) * H / 8; for (const x of [79, W - 79]) { dia(x, y, 34, 52, PAL.gold); dia(x, y, 22, 35, PAL.teal); dia(x, y, 10, 16, PAL.cream); } }
    for (let i = 0; i < 16; i++) { const y = (i + .5) * H / 16; for (const x of [154, W - 154]) dia(x, y, 16, 26, i % 2 ? PAL.red : PAL.teal); }
    for (let i = 0; i < 4; i++) { const y = (i + .5) * H / 4; dia(W / 2, y, 210, 118, PAL.gold); dia(W / 2, y, 188, 104, PAL.deep); dia(W / 2, y, 122, 68, PAL.cream); dia(W / 2, y, 100, 55, PAL.red); dia(W / 2, y, 44, 25, PAL.gold); for (const s of [-1, 1]) dia(W / 2 + s * 270, y + H / 8, 44, 60, PAL.gold), dia(W / 2 + s * 270, y + H / 8, 28, 40, PAL.teal); }
    weave(g, W, H, .11); }), { repeat: [1, rep] });
}
const weaveC = canvas(256, 256, g => { g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const o = (x + y) % 2; const a = g.createRadialGradient(x * 8 + 4, y * 8 + 4, 0, x * 8 + 4, y * 8 + 4, 5); a.addColorStop(0, o ? '#d0d0d0' : '#8c8c8c'); a.addColorStop(1, o ? '#6a6a6a' : '#484848'); g.fillStyle = a; g.fillRect(x * 8, y * 8, 8, 8); } });
const weaveBump = ([w, h]) => tex(weaveC, { srgb: false, repeat: [w * 8, h * 8] });
export function clothMesh(geo, map, size) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, .012 + .007 * Math.sin(x * 5.1 + z * 2.3) * Math.sin(z * 4.3 - x * 1.7)); } geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, bumpMap: weaveBump(size), bumpScale: .9, roughness: .96 })); m.receiveShadow = true; return m; }
export function roundCloth(r = 1.32) { const g = new THREE.CircleGeometry(r, 128, 0, Math.PI * 2); const rg = new THREE.RingGeometry(0.001, r, 128, 24); rg.rotateX(-Math.PI / 2); const uv = rg.attributes.uv, p = rg.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, .5 + p.getX(i) / (2 * r), .5 - p.getZ(i) / (2 * r)); g.dispose(); return clothMesh(rg, roundClothTexture(), [2 * r, 2 * r]); }
export function runner(w, len) { const g = new THREE.PlaneGeometry(w, len, 24, Math.round(len * 10)); g.rotateX(-Math.PI / 2); return clothMesh(g, runnerTexture(len / w), [w, len]); }

// ---------------------------------------------------------------- Geschirr
const V = (x, y) => new THREE.Vector2(x, y);
const enamel = new THREE.MeshPhysicalMaterial({ color: '#fff1da', roughness: .30, clearcoat: .55, clearcoatRoughness: .22, side: THREE.DoubleSide });
const rim = new THREE.MeshPhysicalMaterial({ color: '#1f3f86', roughness: .3, clearcoat: .6 });
const steel = new THREE.MeshStandardMaterial({ color: '#d9cdb6', metalness: .45, roughness: .40, side: THREE.DoubleSide });
const copper = new THREE.MeshStandardMaterial({ color: '#c98a4e', metalness: .9, roughness: .34, side: THREE.DoubleSide });
export const M = { enamel, rim, steel, copper };
export const plateGeo = new THREE.LatheGeometry([V(0, .006), V(.085, .006), V(.098, .010), V(.118, .026), V(.150, .033), V(.152, .031), V(.120, .021), V(.100, .004), V(.085, 0), V(0, 0)], 56);
export const plateRimGeo = new THREE.TorusGeometry(.1515, .0032, 8, 72).rotateX(Math.PI / 2).translate(0, .0325, 0);
export const trayGeo = new THREE.LatheGeometry([V(0, .012), V(.33, .012), V(.36, .018), V(.385, .040), V(.41, .050), V(.413, .046), V(.39, .034), V(.365, .008), V(.34, .002), V(0, .002)], 96);
export const bowlGeo = new THREE.LatheGeometry([V(0, .010), V(.035, .010), V(.060, .026), V(.075, .055), V(.079, .055), V(.064, .022), V(.040, .002), V(0, .002)], 48);
export const cupGeo = new THREE.LatheGeometry([V(0, .006), V(.030, .006), V(.034, .012), V(.038, .082), V(.0405, .083), V(.037, .010), V(.032, 0), V(0, 0)], 40);
export const cupRimGeo = new THREE.TorusGeometry(.0393, .0022, 8, 48).rotateX(Math.PI / 2).translate(0, .0828, 0);
const water = new THREE.MeshPhysicalMaterial({ color: '#7fa7b8', roughness: .05, metalness: 0, transparent: true, opacity: .72 });
export function shadowed(m) { m.castShadow = true; m.receiveShadow = true; return m; }
export function plate() { const g = new THREE.Group(); g.add(shadowed(new THREE.Mesh(plateGeo, enamel)), new THREE.Mesh(plateRimGeo, rim)); return g; }
export function cup() { const g = new THREE.Group(); g.add(shadowed(new THREE.Mesh(cupGeo, enamel)), new THREE.Mesh(cupRimGeo, rim)); const w = new THREE.Mesh(new THREE.CircleGeometry(.0365, 32).rotateX(-Math.PI / 2), water); w.position.y = .070; g.add(w); return g; }

// ---------------------------------------------------------------- Brot
const breadTex = tex(canvas(512, 512, g => { g.fillStyle = '#d9a562'; g.fillRect(0, 0, 512, 512); const r = rng(5); for (let i = 0; i < 900; i++) { const x = r() * 512, y = r() * 512, s = 4 + r() * 26, d = r(); const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, d > .55 ? `rgba(120,66,24,${.10 + .22 * r()})` : `rgba(246,214,150,${.10 + .2 * r()})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s); } }));
const breadMat = new THREE.MeshStandardMaterial({ map: breadTex, bumpMap: breadTex, bumpScale: 1.2, roughness: .85 });
export function breadGeo(seed = 1, r = .115) { const g = new THREE.SphereGeometry(r, 48, 24), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x), k = 1 + .05 * Math.sin(a * 3 + seed) + .03 * Math.sin(a * 7 + seed * 2.1), q = Math.hypot(x, z) / r; y = y * .20 + (y > 0 ? .006 * Math.sin(x * 60 + seed) * Math.sin(z * 55) * (1 - q) : 0) + .021; p.setXYZ(i, x * k, Math.max(.001, y), z * k); uv.setXY(i, .5 + x / (2.2 * r), .5 + z / (2.2 * r)); } g.computeVertexNormals(); return g; }
export function bread(seed) { return shadowed(new THREE.Mesh(breadGeo(seed), breadMat)); }

// ---------------------------------------------------------------- Pilav (instanziierte Körner)
const riceMat = new THREE.MeshStandardMaterial({ roughness: .62 });
const riceGeo = new THREE.CapsuleGeometry(.00155, .0062, 2, 5), bitGeo = new THREE.IcosahedronGeometry(.0085, 2);
export function rice(R, H, n0, seed) { const n = Math.round(n0 * 2.9), g = new THREE.Group(), r = rng(seed), o = new THREE.Object3D(), c = new THREE.Color();
  const prof = q => H * Math.pow(Math.max(0, 1 - q * q), .8), bump = (x, z) => .010 * Math.sin(x * 34 + seed) * Math.sin(z * 31 + seed * 2);
  const dome = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), p = dome.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * R, z = p.getZ(i) * R, q = Math.hypot(x, z) / R; p.setXYZ(i, x, Math.max(0, prof(q) + bump(x, z) * (1 - q) - .004), z); } dome.computeVertexNormals(); g.add(shadowed(new THREE.Mesh(dome, new THREE.MeshStandardMaterial({ color: '#dcb468', roughness: .9 }))));
  const im = new THREE.InstancedMesh(riceGeo, riceMat, n); for (let i = 0; i < n; i++) { const q = Math.sqrt(r()) * .99, a = r() * Math.PI * 2, x = Math.cos(a) * q * R, z = Math.sin(a) * q * R; o.position.set(x, prof(q) + bump(x, z) * (1 - q) + .0005 + r() * .0042, z); o.rotation.set(r() * 3, r() * 6.283, Math.PI / 2 + (r() - .5) * .9); o.scale.set(.9 + r() * .35, .75 + r() * .55, .9 + r() * .35); o.updateMatrix(); im.setMatrixAt(i, o.matrix); c.set(['#f7e2ae', '#f3d48c', '#ecc474', '#fcf0d6', '#fbf4e4'][Math.floor(r() * 5)]); im.setColorAt(i, c); } im.castShadow = false; im.receiveShadow = true; g.add(im);
  const nb = Math.round(64 * (R / .3) ** 2), bits = new THREE.InstancedMesh(bitGeo, new THREE.MeshStandardMaterial({ roughness: .55 }), nb); for (let i = 0; i < nb; i++) { const q = Math.sqrt(r()) * .88, a = r() * 6.283, x = Math.cos(a) * q * R, z = Math.sin(a) * q * R; o.position.set(x, prof(q) + bump(x, z) * (1 - q) + .0025, z); o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.set(.7 + r() * 1.0, .5 + r() * .45, .6 + r() * .7); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); c.set(['#d9651f', '#e07b28', '#5f8f3a', '#79a347', '#8a4b26'][Math.floor(r() * 5)]); bits.setColorAt(i, c); } bits.castShadow = true; bits.receiveShadow = true; g.add(bits); return g; }
export function tray(seed, n = 5200) { const g = new THREE.Group(); g.add(shadowed(new THREE.Mesh(trayGeo, steel))); const p = rice(.325, .105, n, seed); p.position.y = .012; g.add(p); return g; }

// ---------------------------------------------------------------- Laterne
export const glowTex = tex(canvas(256, 256, g => { const a = g.createRadialGradient(128, 128, 0, 128, 128, 128); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(.12, 'rgba(255,240,210,.62)'); a.addColorStop(.35, 'rgba(255,214,150,.20)'); a.addColorStop(.7, 'rgba(255,190,110,.045)'); a.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = a; g.fillRect(0, 0, 256, 256); }));
export function glow(size, color = '#ffb765', op = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.setScalar(size); return s; }
const brass = new THREE.MeshStandardMaterial({ color: '#7a5a32', metalness: .85, roughness: .42 });
const lampParts = (() => { const L = []; const add = (g, y, x = 0, z = 0) => { const q = g.index ? g.toNonIndexed() : g; q.translate(x, y, z); L.push(q); };
  add(new THREE.CylinderGeometry(.070, .078, .022, 24), .011); add(new THREE.CylinderGeometry(.056, .066, .020, 24), .032); add(new THREE.CylinderGeometry(.062, .062, .012, 24), .196); add(new THREE.ConeGeometry(.066, .055, 24), .229); add(new THREE.CylinderGeometry(.018, .022, .026, 16), .262); add(new THREE.TorusGeometry(.030, .0032, 8, 28), .300);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(new THREE.CylinderGeometry(.0032, .0032, .155, 6), .118, Math.cos(a) * .055, Math.sin(a) * .055); } return mergeGeometries(L.map(g => { g.deleteAttribute('uv'); return g; })); })();
const glassGeo = new THREE.CylinderGeometry(.045, .050, .150, 24, 1, true);
export function lantern({ light = false, shadow = false, power = 1 } = {}) { const g = new THREE.Group(); const body = new THREE.Mesh(lampParts, brass); body.castShadow = false; g.add(body);
  const glass = new THREE.Mesh(glassGeo, new THREE.MeshBasicMaterial({ color: '#ffb45a', transparent: true, opacity: .30, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); glass.position.y = .118; g.add(glass);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(.013, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff0c4' })); flame.scale.set(1, 1.9, 1); flame.position.y = .108; g.add(flame);
  const s = glow(.62); s.position.y = .115; g.add(s); let pl = null; if (light) { pl = new THREE.PointLight('#ffb066', 1, 9, 1.75); pl.position.y = .17; if (shadow) { pl.castShadow = true; pl.shadow.mapSize.set(1024, 1024); pl.shadow.bias = -.002; pl.shadow.normalBias = .01; pl.shadow.radius = 5; pl.shadow.camera.near = .03; pl.shadow.camera.far = 7; } g.add(pl); }
  g.userData.set = (k, t = 0, ph = 0) => { const f = k * (1 + .045 * Math.sin(t * 9.1 + ph) + .03 * Math.sin(t * 15.7 + ph * 2.3)); s.material.opacity = .95 * f; glass.material.opacity = .34 * f; flame.visible = k > .02; flame.scale.set(k, 1.9 * k * (1 + .08 * Math.sin(t * 13 + ph)), k); if (pl) pl.intensity = 1.55 * power * f; }; g.userData.set(1); return g; }

// ---------------------------------------------------------------- Dampf und aufsteigende Lichter
const puff = tex(canvas(128, 128, g => { const r = rng(3); for (let i = 0; i < 26; i++) { const x = 64 + (r() - .5) * 46, y = 64 + (r() - .5) * 46, s = 14 + r() * 24, a = g.createRadialGradient(x, y, 0, x, y, s); a.addColorStop(0, 'rgba(255,255,255,.075)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); } }));
export function steam(n, seed, spread = .2, height = .6) { const g = new THREE.Group(), r = rng(seed), P = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: '#ffdcb0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(s); P.push({ s, x: (r() - .5) * 2 * spread, z: (r() - .5) * 2 * spread, o: r(), v: .16 + r() * .10, w: r() * 6, rot: r() * 6 }); }
  g.userData.tick = (t, k = 1) => { for (const p of P) { const u = (t * p.v + p.o) % 1; p.s.position.set(p.x + .05 * Math.sin(u * 5 + p.w + t * .3), u * height, p.z + .04 * Math.cos(u * 4 + p.w)); p.s.scale.setScalar(.12 + .34 * u); p.s.material.rotation = p.rot + t * .15; p.s.material.opacity = k * .40 * Math.sin(Math.PI * u) ** 1.2; } }; g.userData.tick(0); return g; }
export function motes(n, seed, { area = [2, 2], height = 9, size = .055, speed = .085 } = {}) { const g = new THREE.Group(), r = rng(seed), P = []; for (let i = 0; i < n; i++) { const s = glow(size * (.5 + r() * 1.1), r() > .3 ? '#ffc777' : '#ffe9bf', 0); g.add(s); P.push({ s, x: (r() - .5) * area[0], z: (r() - .5) * area[1], o: r(), v: speed * (.7 + r() * .7), w: r() * 6.28, a: .05 + r() * .22, b: .55 + r() * .45 }); }
  g.userData.tick = (t, k = 1, t0 = -99) => { for (const p of P) { const born = t0 + p.o * 3.2, age = t0 > -90 ? t - born : 1e3; let u = t0 > -90 ? clamp(age * p.v) : (t * p.v + p.o) % 1; const y = Math.pow(u, 1.25) * height; p.s.position.set(p.x + p.a * Math.sin(y * 1.1 + p.w), y + .06, p.z + p.a * Math.cos(y * .9 + p.w)); p.s.material.opacity = k * p.b * (t0 > -90 ? smooth(0, .5, age) * (1 - smooth(.92, 1, u)) : Math.sin(Math.PI * u) ** .6) * (.8 + .2 * Math.sin(t * 3 + p.w)); } }; return g; }
// Lichter, die ueber der Sofra schweben (bewusst kein Aufstieg in den Himmel)
export function hover(n, seed, { rad = 1.4, y0 = .25, y1 = 1.2, size = .05 } = {}) { const g = new THREE.Group(), r = rng(seed), A = []; for (let i = 0; i < n; i++) { const s = glow(size * (.5 + r()), r() > .35 ? '#ffc777' : '#ffe9bf', 0), a = r() * 6.283, d = Math.sqrt(r()) * rad; g.add(s); A.push({ s, x: Math.cos(a) * d, z: Math.sin(a) * d, y: lerp(y0, y1, r() * r()), w: r() * 6.28, v: .25 + r() * .4, o: r() }); }
  g.userData.tick = (t, k = 1, t0 = 0) => { for (const p of A) { const b = smooth(0, .9, t - t0 - p.o * 1.6); p.s.position.set(p.x + .07 * Math.sin(t * p.v + p.w), .1 + (p.y - .1) * (.55 + .45 * b) + .035 * Math.sin(t * p.v * 1.3 + p.w * 2), p.z + .07 * Math.cos(t * p.v * .8 + p.w)); p.s.material.opacity = k * b * (.62 + .38 * Math.sin(t * 1.7 + p.w)); } }; return g; }
// Schirmakazien als Silhouette am Horizont
export function acacias(spots) { const L = [], r = rng(17), blob = (x, y, z, a, b, c) => { const g = new THREE.IcosahedronGeometry(1, 2); g.deleteAttribute('uv'); g.scale(a, b, c); g.translate(x, y, z); L.push(g); }; for (const [x, z, h] of spots) { const y = duneHeight(x, z) - .1; for (let k = 0; k < 3; k++) { const q = new THREE.CylinderGeometry(.03 * h, .055 * h, h * .82, 6).toNonIndexed(); q.deleteAttribute('uv'); q.translate(0, h * .41, 0); q.rotateZ((k - 1) * .30); q.rotateY(k * 1.1 + x); q.translate(x, y, z); L.push(q); } for (let i = 0; i < 11; i++) blob(x + (r() - .5) * h * 1.25, y + h * (.80 + r() * .13), z + (r() - .5) * h * .8, h * (.18 + r() * .17), h * (.045 + r() * .04), h * (.18 + r() * .14)); } const g = mergeGeometries(L.map(q => q.index ? q.toNonIndexed() : q)); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#0b0d18', roughness: 1 })); }
// geflochtene Sitzmatte neben der langen Sofra
export const matTex = rep => tex(canvas(256, 256, g => { g.fillStyle = '#c69a5c'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 8) for (let x = 0; x < 256; x += 16) { g.fillStyle = (x / 16 + y / 8) % 2 ? 'rgba(90,58,24,.16)' : 'rgba(255,226,170,.13)'; g.fillRect(x, y, 15, 7); } for (const x of [10, 218]) { g.fillStyle = '#8a332c'; g.fillRect(x, 0, 28, 256); g.fillStyle = '#ecd29a'; g.fillRect(x + 11, 0, 6, 256); } }), { repeat: [1, rep] });
export const contactTex = tex(canvas(256, 256, g => { g.filter = 'blur(22px)'; g.fillStyle = 'rgba(0,0,0,.95)'; g.beginPath(); g.roundRect(52, 52, 152, 152, 26); g.fill(); }));
export { tex, canvas };
