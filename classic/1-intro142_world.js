/* up142 "THE LIVING SHINOBI CHRONICLES": the cinematic's three sets (the Wind Peaks village, the Broken Valley, the
   ember void), its sky, clouds, particles, faked depth of field and the original creature (never named, never fully
   lit). Built only from ctx.T3 (game.js's THREE subset). Every geometry, material and texture goes through one
   Registry so dispose() frees all of it. Every update is a pure function of the master time t (no accumulation).
   Particle counts, trees, NPCs and clouds are capped by the quality tier picked once at start. */
import { SET_ORIGIN, clamp, lerp, noise1, EASE, creatureAt, sceneAt } from "./intro142_data.js";

export class Registry {
  constructor(){ this.geos = new Set(); this.mats = new Set(); this.texs = new Set(); this.disposed = false; }
  geo(g){ this.geos.add(g); return g; }
  mat(m){ this.mats.add(m); if(m && m.map) this.texs.add(m.map); return m; }
  tex(t){ this.texs.add(t); return t; }
  dispose(){ for(const s of [this.geos, this.mats, this.texs]){ for(const o of s){ try{ o.dispose(); }catch(e){} } s.clear(); } this.disposed = true; }
  counts(){ return { geos: this.geos.size, mats: this.mats.size, texs: this.texs.size }; }
}

/* deterministic random */
export function rng(seed){ let s = (seed >>> 0) || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const wrap = (v, size) => ((v % size) + size * 1.5) % size - size / 2;

/* ---------------------------------------------------------------- canvas textures */
function mkCanvas(W, w, h){ const c = W.document.createElement("canvas"); c.width = w; c.height = h; return c; }
/* a blur that works everywhere (iOS Safari has no ctx.filter): stacked offset copies */
function softCopy(W, src, r){ const c = mkCanvas(W, src.width, src.height), g = c.getContext("2d"); const n = 10;
  for(let i = 0; i < n; i++){ const a = i / n * Math.PI * 2; for(const k of [.35, .7, 1]){ g.globalAlpha = 1 / (n * .9); g.drawImage(src, Math.cos(a) * r * k, Math.sin(a) * r * k); } }
  g.globalAlpha = .25; g.drawImage(src, 0, 0); return c; }
function ridgeCanvas(W, seed, col, peaks, h0){ const w = 1024, h = 256, c = mkCanvas(W, w, h), g = c.getContext("2d"), r = rng(seed);
  g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
  const pts = []; for(let i = 0; i <= 64; i++){ const x = i / 64; let y = 0; for(let k = 1; k <= 4; k++) y += noise1(x * peaks * k + seed * 3.1) / k; pts.push([x * w, h * (h0 - y * .32 - r() * .015)]); }
  for(const p of pts) g.lineTo(p[0], Math.max(4, p[1])); g.lineTo(w, h); g.closePath(); g.fill();
  // snow / mist band on the peaks
  g.globalCompositeOperation = "source-atop"; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(255,255,255,.28)"); gr.addColorStop(.45, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(255,255,255,.18)"); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  return c; }
function blobCanvas(W, n = 64, hard = 0){ const c = mkCanvas(W, n, n), g = c.getContext("2d"), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(hard || .35, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, n, n); return c; }
function cloudCanvas(W, seed){ const n = 256, c = mkCanvas(W, n, n / 2), g = c.getContext("2d"), r = rng(seed);
  for(let i = 0; i < 22; i++){ const x = n * (.15 + r() * .7), y = n / 2 * (.45 + r() * .3), rad = n * (.08 + r() * .14), gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, n, n / 2); } return c; }
/* the creature: horned head, heavy shoulders, a mane of spikes. Drawn here, original design. */
function creatureCanvas(W){ const w = 512, h = 512, c = mkCanvas(W, w, h), g = c.getContext("2d"); g.fillStyle = "#fff";
  g.beginPath(); g.ellipse(256, 380, 200, 150, 0, Math.PI, 0); g.fill();                                // shoulders
  g.beginPath(); g.ellipse(256, 230, 92, 110, 0, 0, Math.PI * 2); g.fill();                             // head
  for(const s of [-1, 1]){ g.beginPath(); g.moveTo(256 + s * 60, 170); g.quadraticCurveTo(256 + s * 200, 120, 256 + s * 170, 10); g.quadraticCurveTo(256 + s * 140, 110, 256 + s * 30, 150); g.fill(); }   // swept horns
  for(let i = 0; i < 13; i++){ const a = Math.PI * (.12 + i / 12 * .76), x = 256 - Math.cos(a) * 150, y = 300 - Math.sin(a) * 120;    // mane spikes
    g.beginPath(); g.moveTo(x - 18, y + 20); g.lineTo(256 - Math.cos(a) * 250, 300 - Math.sin(a) * 210); g.lineTo(x + 18, y + 20); g.fill(); }
  g.fillRect(56, 380, 400, 132); return c; }
function eyeCanvas(W){ const w = 128, h = 64, c = mkCanvas(W, w, h), g = c.getContext("2d"), gr = g.createRadialGradient(64, 32, 0, 64, 32, 60);
  gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(.18, "rgba(255,180,60,1)"); gr.addColorStop(.5, "rgba(255,70,20,.45)"); gr.addColorStop(1, "rgba(255,40,0,0)");
  g.fillStyle = gr; g.save(); g.translate(64, 32); g.scale(1, .32); g.translate(-64, -32); g.beginPath(); g.arc(64, 32, 60, 0, Math.PI * 2); g.fill(); g.restore();
  g.fillStyle = "rgba(20,0,0,.9)"; g.fillRect(61, 22, 6, 20); return c; }

/* ---------------------------------------------------------------- particles: positions are a pure function of t */
class Drift {
  constructor(T, reg, o){ this.o = o; const n = this.n = Math.max(0, o.n | 0), r = rng(o.seed || 7);
    this.base = new Float32Array(n * 3); this.ph = new Float32Array(n); for(let i = 0; i < n; i++){ this.base[i * 3] = r() * o.box[0]; this.base[i * 3 + 1] = r() * o.box[1]; this.base[i * 3 + 2] = r() * o.box[2]; this.ph[i] = r() * 100; }
    this.pos = new Float32Array(n * 3); const geo = reg.geo(new T.BufferGeometry()); this.attr = new T.BufferAttribute(this.pos, 3); geo.setAttribute("position", this.attr);
    this.mat = reg.mat(new T.PointsMaterial({ size: o.size, map: o.tex, color: o.color, transparent: true, opacity: 0, depthWrite: false, blending: o.add ? T.AdditiveBlending : T.NormalBlending, sizeAttenuation: true, fog: o.fog !== false }));
    this.pts = new T.Points(geo, this.mat); this.pts.frustumCulled = false; }
  update(t, c, op){ const o = this.o, B = o.box, v = o.vel, sw = o.sway || 0; this.mat.opacity = op; this.pts.visible = op > .003; if(!this.pts.visible) return;
    for(let i = 0; i < this.n; i++){ const j = i * 3, p = this.ph[i];
      this.pos[j] = c[0] + wrap(this.base[j] + v[0] * t + noise1(t * .4 + p) * sw, B[0]);
      this.pos[j + 1] = (o.floor || 0) + (wrap(this.base[j + 1] + v[1] * t + noise1(t * .3 + p * 1.3) * sw * .5, B[1]) + B[1] / 2);
      this.pos[j + 2] = c[2] + wrap(this.base[j + 2] + v[2] * t + noise1(t * .35 + p * .7) * sw, B[2]); }
    this.attr.needsUpdate = true; }
}

/* ---------------------------------------------------------------- the world */
export class World {
  constructor(T, tier, opts = {}){
    this.T = T; this.tier = tier; this.W = opts.W || globalThis; this.reg = new Registry(); this.scene = new T.Scene();
    this.scene.fog = new T.Fog(0x888888, 30, 260); this.scene.background = new T.Color(0x000000);
    this.sets = {}; this.drifts = []; this.clouds = []; this.lanterns = []; this.ridges = []; this.near = []; this.kites = []; this.birds = [];
    this.built = false;
  }
  /* build in small steps so no single frame stalls; `yieldFn` returns a promise between steps */
  async build(yieldFn = () => Promise.resolve()){
    const steps = [() => this._common(), () => this._village(), () => this._villageLife(), () => this._valley(), () => this._creature(), () => this._void(), () => this._fx()];
    for(const s of steps){ if(this.aborted) return false; s(); await yieldFn(); }
    this.built = true; return true;
  }
  /* --- helpers */
  _ctex(canvas){ const T = this.T, t = this.reg.tex(new T.CanvasTexture(canvas)); try{ t.colorSpace = T.SRGBColorSpace; }catch(e){} return t; }
  _lam(col, extra){ return this.reg.mat(new this.T.MeshLambertMaterial(Object.assign({ color: col }, extra || {}))); }
  _basic(o){ return this.reg.mat(new this.T.MeshBasicMaterial(o)); }
  _sprite(map, col, add, op = 1){ const T = this.T; return new T.Sprite(this.reg.mat(new T.SpriteMaterial({ map, color: col, transparent: true, opacity: op, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, fog: !add }))); }
  _mesh(geo, mat, x, y, z, parent){ const m = new this.T.Mesh(geo, mat); m.position.set(x, y, z); (parent || this.scene).add(m); return m; }
  _group(o){ const g = new this.T.Group(); g.position.set(o[0], o[1], o[2]); this.scene.add(g); return g; }

  _common(){
    const T = this.T, reg = this.reg;
    this.hemi = new T.HemisphereLight(0xffffff, 0x444444, .9); this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight(0xffffff, 2); this.scene.add(this.sun); if(this.sun.target) this.scene.add(this.sun.target);
    if(this.tier.shadows){ try{ this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(1024, 1024); Object.assign(s.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 }); s.bias = -.0006; }catch(e){} }
    this.flashL = new T.PointLight(0xfff0d0, 0, 60, 2); this.scene.add(this.flashL);
    // sky dome: vertical gradient + sun glow, follows the camera
    this.skyU = { uTop: { value: new T.Color(0x335588) }, uHor: { value: new T.Color(0xaaccee) }, uBot: { value: new T.Color(0x222222) }, uSun: { value: new T.Vector3(0, .3, -1) }, uSunC: { value: new T.Color(0xffddaa) } };
    const skyMat = reg.mat(new T.ShaderMaterial({ uniforms: this.skyU, side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 uTop, uHor, uBot, uSun, uSunC; varying vec3 vP; void main(){ vec3 d = normalize(vP); float h = d.y;" +
        " vec3 c = h > 0.0 ? mix(uHor, uTop, pow(clamp(h * 1.6, 0.0, 1.0), 0.7)) : mix(uHor, uBot, clamp(-h * 4.0, 0.0, 1.0));" +
        " float s = max(dot(d, normalize(uSun)), 0.0); c += uSunC * (pow(s, 64.0) * 0.9 + pow(s, 6.0) * 0.22); gl_FragColor = vec4(c, 1.0); }" }));
    this.sky = new T.Mesh(reg.geo(new T.SphereGeometry(800, 24, 12)), skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    this.tBlob = this._ctex(blobCanvas(this.W)); this.tSpark = this._ctex(blobCanvas(this.W, 32, .15));
    this.tClouds = [1, 2, 3].map(s => this._ctex(cloudCanvas(this.W, s * 17)));
    // shared unit geometry
    this.gBox = reg.geo(new T.BoxGeometry(1, 1, 1)); this.gRoof = reg.geo(new T.ConeGeometry(.78, 1, 4)); this.gRoof.rotateY(Math.PI / 4);
    this.gCyl = reg.geo(new T.CylinderGeometry(.5, .5, 1, 8)); this.gRock = reg.geo(new T.DodecahedronGeometry(1, 0)); this.gCone = reg.geo(new T.ConeGeometry(1, 1, 7));
  }
  /* layered mountain ridges at a set: sharp + pre-blurred copies, crossfaded for depth of field */
  _ridges(o, set, layers){
    const T = this.T;
    layers.forEach((L, i) => { const sharp = ridgeCanvas(this.W, L.seed, L.col, L.peaks, L.h0), blur = softCopy(this.W, sharp, 7), ts = this._ctex(sharp), tb = this._ctex(blur), g = this.reg.geo(new T.PlaneGeometry(L.w, L.w / 4));
      for(const [a, b] of [[0, 1], [Math.PI * .5, 2], [-Math.PI * .5, 3], [Math.PI, 4]]){ if(b > L.sides) continue;
        const mk = (tex, op) => { const m = new T.Mesh(g, this._basic({ map: tex, transparent: true, opacity: op, depthWrite: false, fog: true, color: 0xffffff })); m.position.set(o[0] + Math.sin(a) * -L.d, L.y, o[2] - Math.cos(a) * L.d); m.rotation.y = a; m.renderOrder = -5 + i * .1; this.scene.add(m); return m; };
        this.ridges.push({ set, sharp: mk(ts, 1), blur: mk(tb, 0), far: L.d }); } });
  }

  _village(){
    const T = this.T, o = SET_ORIGIN.village, r = rng(42), set = this.sets.village = { groups: [] }, g = this._group(o); set.groups.push(g); this.vg = g;
    const ground = this._mesh(this.reg.geo(new T.PlaneGeometry(700, 700, 1, 1)), this._lam(0x5b6e3c), 0, 0, 0, g); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    const street = this._mesh(this.reg.geo(new T.PlaneGeometry(7, 110)), this._lam(0xb59f7a), 0, .02, -10, g); street.rotation.x = -Math.PI / 2; street.receiveShadow = true;
    const yard = this._mesh(this.reg.geo(new T.CircleGeometry(9, 24)), this._lam(0xa8916a), 19, .025, 12, g); yard.rotation.x = -Math.PI / 2;
    // houses: instanced walls + roofs, street rows first, then terraces climbing toward the peaks for depth
    const H = [];
    for(let z = 26; z > -22; z -= 7) for(const s of [-1, 1]) H.push([s * (7.5 + r() * 1.5), z + r() * 2, 4 + r() * 2, 3 + r() * 1.5, 4 + r() * 1.5]);
    const terr = this.tier.name === "low" ? 24 : this.tier.name === "mid" ? 46 : 70;
    for(let i = 0; i < terr; i++){ const a = r() * Math.PI * 2, d = 30 + r() * 80, x = Math.cos(a) * d, z = Math.sin(a) * d - 20; if(Math.abs(x) < 10 && z > -60) continue; if(Math.hypot(x - 19, z - 12) < 12) continue; H.push([x, z, 4 + r() * 3, 3 + r() * 2.5 + d * .02, 4 + r() * 2]); }
    const walls = new T.InstancedMesh(this.gBox, this._lam(0xffffff), H.length), roofs = new T.InstancedMesh(this.gRoof, this._lam(0xffffff), H.length), M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), P = new T.Vector3(), C = new T.Color();
    const wallCols = [0xe9dcc0, 0xd8c7a4, 0xcfbfa0, 0xe2d6bd], roofCols = [0x8a2a22, 0x2f5a5a, 0x6a3a22, 0x3a3f58];
    H.forEach((h, i) => { const ry = Math.round(r() * 3) * Math.PI / 2 + (Math.abs(h[0]) > 12 ? r() * .6 : 0); Q.setFromAxisAngle(new T.Vector3(0, 1, 0), ry);
      P.set(h[0], h[3] / 2, h[1]); S.set(h[2], h[3], h[4]); M.compose(P, Q, S); walls.setMatrixAt(i, M); C.setHex(wallCols[i % 4]); walls.setColorAt && walls.setColorAt(i, C);
      P.set(h[0], h[3] + 1.1, h[1]); S.set(h[2] * 1.25, 2.2, h[4] * 1.25); M.compose(P, Q, S); roofs.setMatrixAt(i, M); C.setHex(roofCols[(i * 7) % 4]); roofs.setColorAt && roofs.setColorAt(i, C); });
    walls.castShadow = roofs.castShadow = !!this.tier.shadows; walls.receiveShadow = true; g.add(walls); g.add(roofs); this.houses = H;
    // the watch tower Violet perches on (flat top at y 5.25)
    const tw = this._mesh(this.gBox, this._lam(0x6a5440), 24, 2.6, 4, g); tw.scale.set(3, 5.2, 3); tw.castShadow = true;
    const deck = this._mesh(this.gBox, this._lam(0x4a3828), 24, 5.2, 4, g); deck.scale.set(3.6, .1, 3.6);
    const cap = this._mesh(this.gRoof, this._lam(0x8a2a22), 24, 7.9, 4, g); cap.scale.set(4.4, 1.6, 4.4);
    for(const [dx, dz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]){ const p = this._mesh(this.gCyl, this._lam(0x3a2a1c), 24 + dx, 6.2, 4 + dz, g); p.scale.set(.18, 2, .18); }
    // training posts and a straw target ring
    for(const [x, z, hh] of [[17.4, 13.3, 1.9], [21.5, 9.5, 1.5], [15.5, 9.8, 1.3]]){ const p = this._mesh(this.gCyl, this._lam(0x7a5a38), x, hh / 2, z, g); p.scale.set(.45, hh, .45); p.castShadow = true;
      const rope = this._mesh(this.gCyl, this._lam(0xc9b48a), x, hh * .62, z, g); rope.scale.set(.5, .3, .5); }
    // the wind gate on the road out (original design: two pillars, a curved double beam, a swirl crest)
    const gate = new T.Group(); gate.position.set(0, 0, -26); g.add(gate); const red = this._lam(0x9c2a1e), dark = this._lam(0x2a1a14);
    for(const s of [-1, 1]){ const p = this._mesh(this.gCyl, red, s * 3.6, 3.4, 0, gate); p.scale.set(.6, 6.8, .6); p.castShadow = true; }
    const b1 = this._mesh(this.gBox, dark, 0, 6.9, 0, gate); b1.scale.set(10, .55, .8); const b2 = this._mesh(this.gBox, red, 0, 5.8, 0, gate); b2.scale.set(8.4, .35, .5);
    const crest = this._mesh(this.reg.geo(new T.RingGeometry(.5, .85, 20, 1, 0, Math.PI * 1.6)), this._basic({ color: 0xffd28a, side: T.DoubleSide }), 0, 6.35, .45, gate); crest.scale.setScalar(.9);
    // lanterns along the street (glow sprites brighten at dusk/night)
    for(let z = 24; z > -24; z -= 6) for(const s of [-1, 1]){ const x = s * 4.2; const post = this._mesh(this.gCyl, dark, x, 1.2, z, g); post.scale.set(.1, 2.4, .1);
      const body = this._mesh(this.gBox, this._basic({ color: 0xff9a4a }), x, 2.55, z, g); body.scale.set(.38, .5, .38);
      const glow = this._sprite(this.tBlob, 0xffa050, true, 0); glow.position.set(x, 2.55, z); glow.scale.setScalar(2.2); g.add(glow); this.lanterns.push({ glow, body, ph: r() * 9 }); }
    // trees: instanced trunks + foliage cones, ringed around the village
    const n = this.tier.trees, tr = new T.InstancedMesh(this.gCyl, this._lam(0x4a3424), n), fo = new T.InstancedMesh(this.gCone, this._lam(0xffffff), n);
    for(let i = 0; i < n; i++){ let x, z; do { const a = r() * Math.PI * 2, d = 28 + r() * 140; x = Math.cos(a) * d; z = Math.sin(a) * d - 10; } while(Math.abs(x) < 9);
      const hh = 5 + r() * 7; Q.set(0, 0, 0, 1); P.set(x, hh * .25, z); S.set(.5, hh * .5, .5); M.compose(P, Q, S); tr.setMatrixAt(i, M);
      P.set(x, hh * .62, z); S.set(hh * .32, hh * .8, hh * .32); M.compose(P, Q, S); fo.setMatrixAt(i, M); C.setRGB(.18 + r() * .1, .32 + r() * .14, .16); fo.setColorAt && fo.setColorAt(i, C); }
    fo.castShadow = !!this.tier.shadows; g.add(tr); g.add(fo);
    // grass tufts near the camera paths
    const gn = this.tier.grass, gr = new T.InstancedMesh(this.reg.geo(new T.ConeGeometry(.12, .5, 3)), this._lam(0x6e8a3e), gn);
    for(let i = 0; i < gn; i++){ let x, z; do { x = -24 + r() * 64; z = -34 + r() * 70; } while(Math.abs(x) < 3.8); Q.setFromAxisAngle(new T.Vector3(0, 0, 1), (r() - .5) * .5); P.set(x, .2, z); S.setScalar(.6 + r()); M.compose(P, Q, S); gr.setMatrixAt(i, M); }
    g.add(gr);
    this._ridges(o, "village", [{ seed: 3, col: "#4a5a70", peaks: 3, h0: .9, w: 900, d: 260, y: 40, sides: 4 }, { seed: 9, col: "#6c7d94", peaks: 5, h0: .75, w: 1300, d: 420, y: 70, sides: 4 }]);
  }

  /* distant activity: villagers (built by the director as real models), kites, birds, chimney smoke */
  _villageLife(){
    const T = this.T, r = rng(77), g = this.vg;
    const kc = [0xd8402a, 0x2a7ad8, 0xe8c040];
    for(let i = 0; i < (this.tier.name === "low" ? 1 : 3); i++){ const k = new T.Mesh(this.reg.geo(new T.PlaneGeometry(1.4, 1.8)), this._basic({ color: kc[i], side: T.DoubleSide, fog: true })); g.add(k); this.kites.push({ m: k, x: -20 + i * 22, z: -40 - i * 12, h: 22 + i * 4, ph: r() * 10 }); }
    const nb = this.tier.name === "low" ? 6 : 14;
    for(let i = 0; i < nb; i++){ const b = this._sprite(this.tBlob, 0x1a1a22, false, .9); b.scale.set(.9, .35, 1); g.add(b); this.birds.push({ s: b, i, ph: r() * 6 }); }
    // chimney smoke from a few houses
    const H = this.houses.slice(0, 10).filter((_, i) => i % 3 === 0);
    this.smoke = H.map((h, i) => { const d = new Drift(T, this.reg, { n: this.tier.name === "low" ? 12 : 28, seed: 300 + i, box: [1.2, 8, 1.2], vel: [.3, .8, 0], sway: .8, tex: this.tBlob, size: 1.6, color: 0xc8c8c8, floor: h[3] + 1.5 });
      g.add(d.pts); return { d, at: [h[0], 0, h[1]] }; });
  }

  _valley(){
    const T = this.T, o = SET_ORIGIN.valley, r = rng(1234), set = this.sets.valley = { groups: [] }, g = this._group(o); set.groups.push(g); this.valg = g;
    const geo = this.reg.geo(new T.PlaneGeometry(500, 500, 70, 70)), p = geo.attributes.position;
    for(let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), d = Math.abs(x);
      let h = noise1(x * .05 + 3) * 1.2 + noise1(y * .07) * 1.2; h *= clamp((Math.hypot(x, y) - 10) / 20); h += Math.max(0, d - 26) * .9 * (1 + noise1(y * .03 + 5) * .4); p.setZ(i, h); }
    geo.computeVertexNormals(); const gm = this._mesh(geo, this._lam(0x5a5450), 0, 0, 0, g); gm.rotation.x = -Math.PI / 2; gm.receiveShadow = true;
    // a split in the ground between the brothers (scorched, faintly glowing in the clash)
    this.crack = this._mesh(this.reg.geo(new T.PlaneGeometry(.6, 60)), this._basic({ color: 0xff5a1e, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }), 0, .06, -18, g); this.crack.rotation.x = -Math.PI / 2;
    // broken pillars and boulders: an old battlefield of giants
    const rockM = this._lam(0x6a625c), pilM = this._lam(0x8a8078);
    for(let i = 0; i < (this.tier.name === "low" ? 18 : 40); i++){ const a = r() * Math.PI * 2, d = 12 + r() * 70; const m = this._mesh(this.gRock, rockM, Math.cos(a) * d, 0, Math.sin(a) * d - 10, g); m.scale.setScalar(.6 + r() * (d > 40 ? 6 : 2)); m.rotation.set(r() * 3, r() * 3, 0); m.castShadow = true; }
    for(const [x, z, h, tilt] of [[-14, -14, 9, .2], [16, -20, 12, -.15], [-22, 6, 6, .5], [20, 8, 7, -.4], [0, -46, 18, 0]]){ const m = this._mesh(this.gCyl, pilM, x, h / 2, z, g); m.scale.set(1.6, h, 1.6); m.rotation.z = tilt; m.castShadow = true; }
    this._ridges(o, "valley", [{ seed: 21, col: "#2c2a30", peaks: 4, h0: .85, w: 700, d: 190, y: 30, sides: 4 }, { seed: 33, col: "#44424e", peaks: 6, h0: .7, w: 1100, d: 330, y: 55, sides: 4 }]);
  }

  /* the creature: never named, never fully lit. Smoke silhouette layers, ember outline, two eyes, a mane of sparks. */
  _creature(){
    const T = this.T, o = SET_ORIGIN.valley, sil = creatureCanvas(this.W), soft = softCopy(this.W, sil, 16), softer = softCopy(this.W, soft, 22);
    const tS = this._ctex(soft), tSS = this._ctex(softer), tE = this._ctex(eyeCanvas(this.W)), g = new T.Group(); g.position.set(o[0], 0, -34); this.valg.parent.add(g);
    const mk = (tex, col, add, sc, z) => { const s = this._sprite(tex, col, add, 0); s.scale.set(sc, sc, 1); s.position.z = z; g.add(s); return s; };
    this.cr = { g, smoke: [mk(tSS, 0x0a0608, false, 46, -2), mk(tS, 0x120a0c, false, 38, 0), mk(tSS, 0x1a0c0c, false, 34, 1.5)], glow: mk(tSS, 0xff4a18, true, 40, -1),
      eyes: [-1, 1].map(s => { const e = mk(tE, 0xffffff, true, 4.2, 3); e.scale.set(4.6, 2.2, 1); e.position.x = s * 3.6; e.material.rotation = s * -.18; return e; }) };
    this.cr.mane = new Drift(T, this.reg, { n: this.tier.embers, seed: 99, box: [36, 30, 6], vel: [.4, 2.2, 0], sway: 2.4, tex: this.tSpark, size: .55, color: 0xff7a2a, add: true, fog: false });
    g.add(this.cr.mane.pts);
  }

  _void(){
    const T = this.T, o = SET_ORIGIN.void, set = this.sets.void = { groups: [] }, g = this._group(o); set.groups.push(g);
    const floor = this._mesh(this.reg.geo(new T.CircleGeometry(80, 48)), this._lam(0x120c10), 0, 0, 0, g); floor.rotation.x = -Math.PI / 2;
    this.ring = this._mesh(this.reg.geo(new T.RingGeometry(5.2, 5.6, 64)), this._basic({ color: 0xffb060, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), 0, .03, 0, g); this.ring.rotation.x = -Math.PI / 2;
    this.moon = this._sprite(this.tBlob, 0xffd9a0, true, 0); this.moon.position.set(0, 16, -46); this.moon.scale.setScalar(30); g.add(this.moon);
    this.shafts = [-1, 0, 1].map(s => { const m = this._mesh(this.reg.geo(new T.PlaneGeometry(3, 40)), this._basic({ color: 0xffc070, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }), s * 9, 16, -24, g); m.rotation.z = s * .22; return m; });
  }

  _fx(){
    const T = this.T, tier = this.tier, add = d => { this.scene.add(d.pts); this.drifts.push(d); return d; };
    this.petals = add(new Drift(T, this.reg, { n: tier.particles * .35, seed: 5, box: [60, 22, 60], vel: [1.6, -.5, -.6], sway: 3, tex: this.tBlob, size: .22, color: 0xffd0dc }));
    this.dust = add(new Drift(T, this.reg, { n: tier.particles * .25, seed: 6, box: [50, 10, 50], vel: [2.4, .1, .6], sway: 2, tex: this.tBlob, size: .5, color: 0xb8a890 }));
    this.rain = add(new Drift(T, this.reg, { n: tier.particles * .4, seed: 8, box: [40, 26, 40], vel: [-1.5, -24, .5], sway: 0, tex: this.tSpark, size: .12, color: 0xb0c0e0 }));
    this.embers = add(new Drift(T, this.reg, { n: tier.embers, seed: 11, box: [30, 14, 30], vel: [.3, 1.1, -.2], sway: 1.5, tex: this.tSpark, size: .3, color: 0xffa040, add: true, fog: false }));
    // clouds: big soft sprites in a slowly drifting sea (the prologue flies down through them)
    const r = rng(31);
    for(let i = 0; i < tier.clouds; i++){ const s = this._sprite(this.tClouds[i % 3], 0xffffff, false, 0), sc = 40 + r() * 70; s.scale.set(sc, sc * .5, 1); this.scene.add(s);
      this.clouds.push({ s, x: -160 + r() * 320, y: 55 + r() * 70, z: -200 + r() * 260, v: .6 + r() * 1.4, sc }); }
    // near-focus cards: blurred foreground mist that sits between camera and subject when the focus is far
    for(let i = 0; i < 3; i++){ const s = this._sprite(this.tBlob, 0xffffff, false, 0); this.scene.add(s); this.near.push({ s, i }); }
  }

  /* ---------------------------------------------------------------- per frame: pure function of t */
  update(t, cam, L, dof){
    if(!this.built) return; const T = this.T, S = sceneAt(t), set = S.set;
    for(const k in this.sets) for(const g of this.sets[k].groups) g.visible = k === set;
    for(const d of this.ridges){ const on = d.set === set; d.sharp.visible = d.blur.visible = on; if(!on) continue; const b = this.tier.dof ? clamp(1 - dof) * .9 : 0; d.sharp.material.opacity = 1 - b * .85; d.blur.material.opacity = b; }
    // light + fog + sky
    this.scene.fog.color.setRGB(L.fog[0], L.fog[1], L.fog[2]); this.scene.fog.near = L.fogNear; this.scene.fog.far = L.fogFar; this.scene.background.setRGB(L.bg[0], L.bg[1], L.bg[2]);
    this.hemi.color.setRGB(L.sky[0], L.sky[1], L.sky[2]); this.hemi.groundColor.setRGB(L.ground[0], L.ground[1], L.ground[2]); this.hemi.intensity = L.hemiI;
    this.sun.color.setRGB(L.sun[0], L.sun[1], L.sun[2]); this.sun.intensity = L.sunI; const c = cam.position;
    this.sun.position.set(c.x + L.sunDir[0] * 60, c.y * 0 + L.sunDir[1] * 60, c.z + L.sunDir[2] * 60); if(this.sun.target){ this.sun.target.position.set(c.x, 0, c.z); this.sun.target.updateMatrixWorld(); }
    this.sky.position.copy(c); const u = this.skyU; u.uTop.value.setRGB(L.bg[0] * .55, L.bg[1] * .62, L.bg[2] * .8); u.uHor.value.setRGB(L.fog[0], L.fog[1], L.fog[2]); u.uBot.value.setRGB(L.ground[0] * .6, L.ground[1] * .6, L.ground[2] * .6);
    u.uSun.value.set(-L.sunDir[0], L.sunDir[1], -L.sunDir[2]).normalize(); u.uSunC.value.setRGB(L.sun[0] * .9, L.sun[1] * .8, L.sun[2] * .7);
    this.flashL.intensity = L.flash * 40 + L.lightning * 25; this.flashL.position.set(c.x, c.y + 6, c.z - 4);
    // village life
    const night = set === "village" ? clamp((t - 31) / 6) : 0;
    for(const l of this.lanterns){ l.glow.material.opacity = (.12 + night * .85) * (.9 + noise1(t * 3 + l.ph) * .1); }
    for(const k of this.kites){ k.m.position.set(k.x + noise1(t * .2 + k.ph) * 4, k.h + noise1(t * .5 + k.ph) * 1.5, k.z); k.m.rotation.set(noise1(t * .8 + k.ph) * .3, t * .05, .6 + noise1(t + k.ph) * .25); k.m.visible = t < 33; }
    for(const b of this.birds){ const a = t * .12 + b.ph * .1, rad = 38 + (b.i % 4) * 2; b.s.position.set(Math.cos(a) * rad + (b.i % 3) * 1.6, 30 + (b.i % 5) * .8 + Math.sin(t * 6 + b.i) * .2, Math.sin(a) * rad - 30 + (b.i >> 2) * 1.4); b.s.scale.y = .2 + Math.abs(Math.sin(t * 7 + b.i)) * .3; b.s.visible = t < 32; }
    for(const s of this.smoke) s.d.update(t, s.at, set === "village" ? .32 : 0);
    // weather by time
    const cv = [c.x, c.y, c.z];
    this.petals.update(t, cv, set === "village" ? (t < 30 ? .75 : .35) : 0);
    this.dust.update(t, [c.x, 0, c.z], set === "valley" && t < 50 ? .32 : set === "valley" ? .18 : 0);
    this.rain.update(t, [c.x, c.y - 8, c.z], t >= 39 && t < 50 ? .55 : t >= 62 && t < 70 ? .45 : 0); this.rain.o.floor = c.y - 13;
    this.embers.update(t, [c.x, 0, c.z - 6], set === "void" ? .9 : t >= 55 && t < 70 ? .6 : 0);
    for(const k of this.clouds){ const on = t < 19 || set === "void" ? 1 : set === "village" ? .6 : .35; const x = SET_ORIGIN[set][0] + wrap(k.x + k.v * t * 2, 320);
      k.s.position.set(x, set === "valley" ? k.y * .8 : k.y, k.z); k.s.material.opacity = on * (t < 8 ? .85 : .55); }
    // the prologue dives through the cloud sea: three close puffs swept past the lens
    for(const n of this.near){ const s = n.s; let op = 0;
      if(t < 7.5){ const k = (t * .55 + n.i * .33) % 1; s.position.set(c.x + (n.i - 1) * 9, c.y - 4 - k * 30, c.z - 18 + k * 12); s.scale.setScalar(26); s.material.color.setRGB(1, .95, .92); op = Math.sin(k * Math.PI) * .7 * (1 - clamp((t - 6) / 1.5)); }
      else if(this.tier.dof && dof > .5){ const fw = cam.getWorldDirection ? cam.getWorldDirection(new T.Vector3()) : new T.Vector3(0, 0, -1); s.position.set(c.x + fw.x * 3 + (n.i - 1) * 2.2, c.y - 1.2 + n.i * .5, c.z + fw.z * 3); s.scale.setScalar(3.5); s.material.color.setRGB(L.fog[0], L.fog[1], L.fog[2]); op = (dof - .5) * .5; }
      s.material.opacity = op; s.visible = op > .01; }
    // the creature
    const C = creatureAt(t), cr = this.cr; cr.g.visible = C.on && set === "valley";
    if(cr.g.visible){ cr.g.position.y = -14 + C.rise * 16 + C.breathe * .4; cr.g.position.x = SET_ORIGIN.valley[0] + C.sway * 1.5;
      cr.smoke.forEach((s, i) => { s.material.opacity = C.shadow * (.55 + i * .12); s.material.rotation = noise1(t * .2 + i * 3) * .04; s.position.x = noise1(t * .3 + i) * 1.2; });
      cr.glow.material.opacity = C.glow * (.22 + C.breathe * .12) + L.flash * .2;
      for(const e of cr.eyes){ e.material.opacity = C.eyes; e.position.y = 5.5; }
      cr.mane.update(t, [0, 0, 0], C.glow * .8); cr.mane.o.floor = -4; }
    this.crack.material.opacity = t > 62 && t < 70 ? clamp((t - 64) / 3) * .8 : t > 47 && t < 62 ? .15 : 0;
    // the void stage
    if(set === "void"){ const lt = t - 70; this.ring.material.opacity = EASE.io(clamp(lt / 2)) * (.6 + Math.sin(t * 2) * .15); this.ring.scale.setScalar(1 + EASE.out(clamp(lt / 3)) * .3);
      this.moon.material.opacity = EASE.io(clamp((lt - .5) / 3)) * .55; for(const [i, m] of this.shafts.entries()) m.material.opacity = EASE.io(clamp((lt - 1 - i * .4) / 2.5)) * (.12 + noise1(t * .7 + i) * .04); }
  }

  counts(){ let parts = 0; for(const d of this.drifts) parts += d.n; for(const s of this.smoke || []) parts += s.d.n; if(this.cr) parts += this.cr.mane.n; return Object.assign(this.reg.counts(), { particles: parts }); }
  dispose(){ this.aborted = true; try{ this.scene.traverse(o => { if(o.isInstancedMesh && o.dispose) try{ o.dispose(); }catch(e){} }); }catch(e){}
    while(this.scene.children.length) this.scene.remove(this.scene.children[0]); this.reg.dispose(); this.drifts = []; this.clouds = []; this.lanterns = []; this.ridges = []; this.near = []; this.disposed = true; }
}
