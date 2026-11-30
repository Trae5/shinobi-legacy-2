/* ============================================================
   Shinobi Legacy: Remastered - ENTER-WORLD LOADING SCREEN (up97)
   PLAY / Continue / slot pick / new character / world travel all go
   through game.js M(profile, opts). One game.js hook hands that call to
   window.__SL2enterLoad: this module shows the up74 loading screen look
   (logo, blue bar, tips), then runs the real M() under it and keeps the
   screen up until the world is genuinely ready:
     world    scene + player spawned
     terrain  open-world chunks around the player (window.__ow.ready)
     village  up89 npclife: hub props, 2 m walk grid, extra villagers
     player   model + mesh body (g3d) + cosmetics
     textures every image in the scene loaded and uploaded (initTexture)
     hud      jutsu atlas sheets decoded, fonts ready
     audio    audio unlocked, the first music track decoded
     shaders  renderer.compileAsync(scene, camera) after the jfx pools are
              booted, a jfx charge/impact and a dash afterimage spawned
              out of sight, and a set of the game's lazily made materials
              (aura, glow, trails) added: every program is built now
     warm     hidden frames until frame times settle
   Real progress from those steps, never a timer. Shown at least
   CFG.minMs (no flash), at most CFG.maxMs (continues anyway).
   While it is up: input is off and the player cannot be hurt (invulnT),
   so nothing can happen to them before they can see.
   Off switches: ?enterload=0 or window.SL_ENTER_LOAD = false.
   No saves, no network, no epoch, no version.
   ============================================================ */
const W = (typeof window !== "undefined") ? window : globalThis;
const D = W.document;
export const VERSION = "up97";
export const CFG = { minMs: 1000, maxMs: 25000, warmMin: 4, warmMax: 45, stableMs: 34, stableN: 4, texGraceMs: 4000, audioMaxMs: 6000,
  shaderAtFrac: .6, compileMaxMs: 6000, tipMs: 3200, fadeMs: 450 };
export const WEIGHTS = { world: 8, terrain: 22, village: 10, player: 10, textures: 10, hud: 8, audio: 5, shaders: 20, warm: 7 };
const LABELS = { world: "Building the world", terrain: "Loading terrain", village: "Waking the village", player: "Preparing your shinobi",
  textures: "Loading textures", hud: "Loading the HUD", audio: "Tuning the sound", shaders: "Warming up effects", warm: "Almost ready" };
const TIPS0 = ["Tip: new reward codes show up in the Update Log.", "Tip: redeem codes with the \ud83c\udf81 button on the main menu.",
  "Five hidden villages. One legacy.", "Train hard. Every mission makes you stronger.", "Tip: link a cloud save to keep your shinobi safe.",
  "Your village. Your power. Your legacy.", "Tip: clan scrolls and rerolls can change your destiny.", "Stay sharp, shinobi. The world is almost ready."];
const ENV = {
  now: () => (W.performance && W.performance.now) ? W.performance.now() : Date.now(),
  raf: f => (W.requestAnimationFrame ? W.requestAnimationFrame(f) : setTimeout(() => f(ENV.now()), 16)),
  later: (f, ms) => setTimeout(f, ms)
};
export const stats = { shows: 0, done: 0, timeouts: 0, aborted: 0, compiles: 0, compileMs: 0, compiledMats: 0, warmFrames: 0, texInit: 0, zoo: 0, demos: 0, dupes: 0, lastMs: 0, last: null, err: "" };
let A = null;   // the run in progress
let zoo = null; // { group, mats }: kept so their programs stay cached
let gestured = false;
try { W.addEventListener && (W.addEventListener("pointerdown", () => { gestured = true; }, true), W.addEventListener("keydown", () => { gestured = true; }, true)); } catch (e) {}

export function configure(o){ Object.assign(ENV, o || {}); return ENV; }
export function enabled(){
  try { if(W.SL_ENTER_LOAD === false) return false; if(W.location && /[?&]enterload=0\b/.test(W.location.search || "")) return false; } catch (e) {}
  return true;
}
const ctx = () => { try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } };
const kit = () => { const c = ctx(); const T = c && c.T3; try { return T && W.__SL2mkit ? (W.__SL2mkit(T) || T) : T; } catch (e) { return T || null; } };

/* ---------------------------------------------------------------- the screen */
const CSS = "#slEnter{display:flex;align-items:center;justify-content:center;flex-direction:column;background:radial-gradient(circle at 50% 40%,#1f2a55,#0a0c18);pointer-events:auto;touch-action:none}" +
  "#slEnter .logo .l1{color:#eaf6ff;text-shadow:0 0 22px #46b7ff59}#slEnter .logo .l2{color:#7fd4ff;text-shadow:0 0 18px #46b7ff8c;letter-spacing:.34em}" +
  "#slEnter .slbProg{display:block}#slEnter.slbOut{animation:slbOutK .45s ease-out forwards;pointer-events:none}" +
  "body.slEnterOn #hud,body.slEnterOn #touch{visibility:hidden}";
function cssOnce(){ if(!D || !D.getElementById || D.getElementById("slEnterCss")) return; const st = D.createElement("style"); st.id = "slEnterCss"; st.textContent = CSS; (D.head || D.body).appendChild(st); }
function el(tag, cls, txt){ const e = D.createElement(tag); if(cls) e.className = cls; if(txt != null) e.textContent = txt; return e; }
function buildScreen(){
  cssOnce();
  const L = el("div", "screen show slBoot slbP"); L.id = "slEnter"; L.setAttribute("role", "status"); L.setAttribute("aria-busy", "true");
  const art = el("div", "slbArt"); art.setAttribute("aria-hidden", "true"); for(const c of ["slbEmb", "slbEmb e2", "slbEmb e3"]) art.appendChild(el("i", c));
  const wrap = el("div", "slbWrap"), glow = el("div", "slbGlow"), logo = el("div", "slbLogo"), img = el("img");
  glow.setAttribute("aria-hidden", "true"); img.setAttribute("src", "logo.jpg?v=up64"); img.setAttribute("alt", "Shinobi Legacy: Remastered"); img.setAttribute("draggable", "false");
  img.onerror = () => { try { L.classList.add("noimg"); } catch (e) {} };
  logo.appendChild(img); logo.appendChild(el("i", "slbShine")); wrap.appendChild(glow); wrap.appendChild(logo);
  const text = el("div", "logo slbText"); text.appendChild(el("span", "l1", "SHINOBI LEGACY")); text.appendChild(el("span", "l2", "REMASTERED"));
  const tag = el("p", "tag", "ENTERING THE SHINOBI WORLD");
  const prog = el("div", "slbProg"); prog.setAttribute("role", "progressbar"); prog.setAttribute("aria-valuemin", "0"); prog.setAttribute("aria-valuemax", "100"); prog.setAttribute("aria-valuenow", "0");
  const track = el("div", "slbTrack"), fill = el("i", "slbFill"); track.appendChild(fill);
  const meta = el("div", "slbMeta"), stage = el("span", "slbStage", "Building the world\u2026"), pct = el("span", "slbPct", "0%");
  meta.appendChild(stage); meta.appendChild(pct); prog.appendChild(track); prog.appendChild(meta);
  const tip = el("p", "slbTip"); tip.setAttribute("aria-live", "off");
  for(const c of [art, wrap, text, tag, prog, tip]) L.appendChild(c);
  const stop = e => { try { e.stopPropagation(); e.preventDefault && e.cancelable !== false && e.type !== "keydown" ? e.preventDefault() : 0; } catch (x) {} };
  for(const k of ["pointerdown", "click", "touchstart", "wheel", "contextmenu"]) L.addEventListener && L.addEventListener(k, stop);
  (D.body).appendChild(L);
  try { D.body.classList.add("slEnterOn"); } catch (e) {}
  return { L, fill, stage, pct, prog, tip };
}
function tips(){ try { const B = W.__slBootProg; const t = B && (B.TIPS || (B.state && B.state().tips)); if(Array.isArray(t) && t.length) return t; } catch (e) {} return TIPS0; }

/* ---------------------------------------------------------------- readiness steps */
function game(s){ return (s && s.game) || (W.SL && W.SL.game) || null; }
function player(s){ const g = game(s); return g && g.player; }
const STEPS = {
  world(R){ const g = game(R.s), pl = g && g.player; const ok = !!(R.ran && g && g.scene && pl && pl.model && pl.model.root); return { p: ok ? 1 : R.ran ? .5 : .1, done: ok }; },
  terrain(R){ const g = game(R.s); if(!R.ran) return { p: 0, done: false }; if(!g || !g.ow || !g.ow.on) return { p: 1, done: true };
    const ow = W.__ow || g.ow.w; if(!ow) return { p: 0, done: false }; return { p: ow.ready ? 1 : Math.max(0, Math.min(.99, +ow.progress || 0)), done: !!ow.ready }; },
  village(R){ if(!R.ran || R.frames < 3) return { p: 0, done: false };
    const L = W.__SLnpcLifeObj; if(!L) return { p: 1, done: true };
    if(!L.world) return { p: 1, done: true };                                    // not the Leaf hub: nothing extra to set up
    if(!L.grid){ // the grid is made the first frame the player is near the hub with its chunks built; far away it never is
      const ow = W.__ow; const tr = !ow || ow.ready; if(tr) R.vNoGrid = (R.vNoGrid || 0) + 1;
      return R.vNoGrid > 30 ? { p: 1, done: true } : { p: .05, done: false }; }
    const G = L.grid, NN = (G.free && G.free.length) || 1;
    if(!G.ready) return { p: .1 + .6 * Math.min(1, (G.k || 0) / NN), done: false };
    const q = L.spawnQ && L.spawnQ.length || 0;
    if(L.stage) return { p: .7 + .08 * L.stage, done: false };
    return { p: q ? .95 : 1, done: !q };
  },
  player(R){ const pl = player(R.s); if(!R.ran || !pl || !pl.model || !pl.model.root) return { p: 0, done: false };
    const ud = pl.model.root.userData || {}; if(ud.g3mesh && !ud.g3bodyOn) return { p: .5, done: false };
    return { p: 1, done: R.frames >= 2 }; },
  textures(R){ const g = game(R.s); if(!R.ran || !g || !g.scene) return { p: 0, done: false };
    const t = ENV.now(); if(R.tex && t - R.tex.at < 200) return R.tex.res;
    let total = 0, ok = 0; const seen = new Set(), list = [];
    g.scene.traverse(o => { const m = o.material; if(!m) return; for(const mt of Array.isArray(m) ? m : [m]){ if(!mt) continue;
      for(const k of ["map", "emissiveMap", "gradientMap", "alphaMap", "normalMap", "aoMap", "lightMap", "matcap"]){ const tx = mt[k]; if(!tx || !tx.isTexture || seen.has(tx)) continue; seen.add(tx);
        if(tx.isRenderTargetTexture) continue; total++; const im = tx.image;
        const loaded = im ? (typeof im.complete === "boolean" ? im.complete : true) : !!(tx.isDataTexture || tx.isCanvasTexture);
        if(loaded){ ok++; list.push(tx); } } } });
    const done = ok >= total || t - (R.ranAt || R.t0) > CFG.texGraceMs;
    if(done && !R.texInit){ R.texInit = true; const r = g.renderer || (W.SL && W.SL.renderer); if(r && r.initTexture) for(const tx of list){ try { r.initTexture(tx); stats.texInit++; } catch (e) {} } }
    const res = { p: total ? ok / total : 1, done }; R.tex = { at: t, res }; return res; },
  hud(R){ if(!R.hud){ R.hud = { n: 0, of: 0, fonts: false };
      try { const J = W.__slJN, S = J && J.atlas && J.atlas.sheets; if(S && J.icons && J.icons.on && J.icons.on() && typeof W.Image === "function"){ R.hud.of = S.length;
        for(const sh of S){ const im = new W.Image(); im.decoding = "async"; let fin = false; const end = () => { if(!fin){ fin = true; R.hud.n++; } };
          im.onload = () => { try { im.decode ? im.decode().then(end, end) : end(); } catch (e) { end(); } }; im.onerror = end; im.src = J.icons.dir + sh.f + "?v=" + J.icons.v; } } } catch (e) {}
      try { if(D && D.fonts && D.fonts.ready && D.fonts.ready.then) D.fonts.ready.then(() => { R.hud.fonts = true; }, () => { R.hud.fonts = true; }); else R.hud.fonts = true; } catch (e) { R.hud.fonts = true; } }
    const h = R.hud, p = (h.of ? h.n / h.of : 1) * .8 + (h.fonts ? .2 : 0); return { p, done: h.n >= h.of && h.fonts }; },
  audio(R){ const t = ENV.now() - R.t0; if(t > CFG.audioMaxMs) return { p: 1, done: true };
    const m = W.SL && W.SL.music; if(!m) return { p: 1, done: true };
    let st = "none"; try { st = m.ctxState; } catch (e) {} if(st === "none") return { p: 1, done: true };
    if(st !== "running"){ return { p: .3, done: !gestured && t > 1500 }; }
    const e = m.state || {}; if(!R.ran || !e.want) return { p: .5, done: R.ran && R.frames > 20 };
    const ok = e.cur === e.want || (e.fails && e.fails[e.want] >= 2); return { p: ok ? 1 : .6, done: !!ok }; },
  shaders(R){ if(!R.sh) return { p: 0, done: false }; return { p: R.sh.done ? 1 : .5, done: !!R.sh.done }; },
  warm(R){ if(!R.sh || !R.sh.done) return { p: 0, done: false }; const w = R.warm; return { p: Math.min(1, w.n / CFG.warmMin), done: w.n >= CFG.warmMax || (w.n >= CFG.warmMin && w.stable >= CFG.stableN) }; }
};
export const ORDER = Object.keys(WEIGHTS);
const PRE = ["world", "terrain", "village", "player", "textures"];   // the shader pass waits for these (or for shaderAtFrac of the max)

/* ---------------------------------------------------------------- the shader pass */
function zooMats(c, T){
  const out = [], B = (o) => { try { out.push(new T.MeshBasicMaterial(o)); } catch (e) {} };
  const ADD = T.AdditiveBlending, DS = T.DoubleSide;
  let tex = null; try { if(T.CanvasTexture && D && D.createElement){ const cv = D.createElement("canvas"); cv.width = cv.height = 4; tex = new T.CanvasTexture(cv); } } catch (e) {}
  for(const tr of [false, true]) for(const vc of [false, true]) for(const add of [false, true]) for(const ds of [false, true]) for(const mp of tex ? [null, tex] : [null]){
    if(!tr && add) continue; const o = { color: 0xffffff, transparent: tr, vertexColors: vc, depthWrite: !tr }; if(add) o.blending = ADD; if(ds) o.side = DS; if(mp) o.map = mp; B(o); }
  B({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: 2, toneMapped: false });                       // dash afterimages
  try { if(c && c.toon){ for(const o of [{}, { emissive: 0x111111 }, { transparent: true }, { vertexColors: true }, { side: DS }, { emissive: 0, unique: true }]) { const m = c.toon(0xffffff, o); m && out.push(m); } } } catch (e) {}
  try { if(T.MeshToonMaterial) for(const o of [{ transparent: true, opacity: .5 }, { transparent: true, blending: ADD, depthWrite: false }]) out.push(new T.MeshToonMaterial(o)); } catch (e) {}
  try { if(T.SpriteMaterial) for(const o of [{ transparent: true, blending: ADD, depthWrite: false }, { transparent: true }]) { if(tex) o.map = tex; out.push(new T.SpriteMaterial(o)); } } catch (e) {}
  try { if(T.PointsMaterial) out.push(new T.PointsMaterial({ size: .2, transparent: true, depthWrite: false, blending: ADD, vertexColors: true, map: tex || null })); } catch (e) {}
  return out;
}
function buildZoo(g){
  const c = ctx(), T = kit(); if(!T || !T.Group || !T.Mesh || !T.BoxGeometry) return null;
  if(!zoo){
    const group = new T.Group(); group.name = "slEnterZoo"; const geo = new T.BoxGeometry(.02, .02, .02); let i = 0;
    try { const P = geo.attributes && geo.attributes.position; if(P && T.BufferAttribute && geo.setAttribute){ geo.setAttribute("color", new T.BufferAttribute(new Float32Array(P.count * 3).fill(1), 3)); } } catch (e) {}
    const mats = zooMats(c, T);
    for(const m of mats){ let o; if(m.isSpriteMaterial && T.Sprite) o = new T.Sprite(m); else if(m.isPointsMaterial && T.Points) o = new T.Points(geo, m); else o = new T.Mesh(geo, m);
      o.position.set((i % 8) * .03, ((i / 8) | 0) * .03, 0); o.frustumCulled = false; o.raycast = () => {}; o.userData.slEnterZoo = 1; group.add(o); i++; }
    zoo = { group, mats, geo }; stats.zoo = mats.length;
  }
  const cam = g.camera; try { if(cam){ cam.updateMatrixWorld && cam.updateMatrixWorld(); zoo.group.position.copy(cam.position); const f = new (T.Vector3)(0, 0, -1); f.applyQuaternion ? f.applyQuaternion(cam.quaternion) : 0; zoo.group.position.addScaledVector(f, 1.2); zoo.group.quaternion && cam.quaternion && zoo.group.quaternion.copy(cam.quaternion); } } catch (e) {}
  if(zoo.group.parent !== g.scene){ zoo.group.parent && zoo.group.parent.remove(zoo.group); g.scene.add(zoo.group); }
  return zoo;
}
function dropZoo(){ try { if(zoo && zoo.group.parent) zoo.group.parent.remove(zoo.group); } catch (e) {} }
function demos(g, R){
  const pl = g.player; if(!pl || !pl.pos) return;
  // a spot 18 m out in front of the camera: in view (so buffers upload) but past jfx's 16 m camera shake radius
  let x = pl.pos.x, y = (pl.pos.y || 0) + 1.2, z = pl.pos.z;
  try { const cam = g.camera, T = kit(); if(cam && T && T.Vector3){ const f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); f.y = 0; f.normalize(); x += f.x * 18; z += f.z * 18; } } catch (e) {}
  const J = W.__slJfx2;
  try { if(J && J.enabled && J.enabled() && J.boot && J.boot(g)){ R.jfx = true; if(J.demoBoom){ for(const id of R.demoIds || ["fireball", "chidori", "rasengan", "water_dragon", "earth_wall", "wind_blade"]){ try { J.demoBoom(g, id, x, y, z); stats.demos++; } catch (e) {} } } } } catch (e) {}
  try { const S = W.slDash; if(S && S.ghost && pl.model && pl.model.root){ const col = (S.localColour && S.localColour()) || { c1: "#7fd4ff", c2: "#ffffff" };
      const ow = { __slEnterWarm: 1 }; S.ghost(ow, pl.model.root, x, y - 1.2, z, 1, col && col.c1 ? col : { c1: "#7fd4ff", c2: "#ffffff" }, true, true); stats.demos++; } } catch (e) {}
}
function afterDemos(g, R){ try { const J = W.__slJfx2; if(R.jfx && J && J.clearAll) J.clearAll(); } catch (e) {} }
function shaderPass(R){
  const g = game(R.s); R.sh = { done: false, t0: ENV.now() };
  const fin = (why) => { if(R.sh.done) return; R.sh.done = true; R.sh.why = why; R.sh.ms = ENV.now() - R.sh.t0; stats.compileMs = R.sh.ms; };
  try {
    const r = g && (g.renderer || (W.SL && W.SL.renderer)), cam = g && g.camera;
    if(!g || !g.scene || !r || !cam || !(r.compile || r.compileAsync)){ fin("no renderer"); return; }
    buildZoo(g); demos(g, R);
    g.scene.updateMatrixWorld && g.scene.updateMatrixWorld();
    stats.compiles++;
    let p = null;
    if(r.compileAsync){ p = r.compileAsync(g.scene, cam); } else { const set = r.compile(g.scene, cam); stats.compiledMats = set && set.size || 0; }
    if(p && p.then){ p.then(() => fin("async"), () => fin("async-err")); ENV.later(() => fin("compile-timeout"), CFG.compileMaxMs); }
    else fin("sync");
  } catch (e) { stats.err = String(e && e.message || e); fin("error"); }
}

/* ---------------------------------------------------------------- the run */
function hold(R){
  const s = R.s, pl = player(s);
  try { const inp = (s && s.input) || (W.SL && W.SL.input); if(inp){ inp.enabled = false; inp.releaseLock && inp.releaseLock(); } } catch (e) {}
  try { if(pl && R.ran){ if(R.pl !== pl){ R.pl = pl; } pl.invulnT = Math.max(pl.invulnT || 0, .6); R.inv = true; } } catch (e) {}
}
function paint(R, p, label){
  const u = R.ui; if(!u) return; const v = Math.max(R.shownP || 0, Math.min(100, Math.round(p * 100)));
  R.shownP = v;
  try { u.fill.style.width = v + "%"; u.fill.style.transform = ""; } catch (e) {}
  try { u.pct.textContent = v + "%"; u.prog.setAttribute("aria-valuenow", String(v)); if(label && u.stage.textContent !== label) u.stage.textContent = label; } catch (e) {}
}
function nextTip(R){ if(!R.ui || R.end) return; const T = tips(); R.tipI = (R.tipI + 1) % T.length; try { R.ui.tip.textContent = T[R.tipI]; R.ui.tip.classList.remove("on"); void R.ui.tip.offsetWidth; R.ui.tip.classList.add("on"); } catch (e) {} R.tipT = ENV.later(() => nextTip(R), CFG.tipMs); }
function frame(R){
  if(R !== A || R.end) return;
  const t = ENV.now(), dt = R.lastT ? t - R.lastT : 16; R.lastT = t;
  const s = R.s;
  if(R.ran){
    R.frames++;
    if(s && !s.playing && !(s.bw && s.bw.active)){ finish(R, "aborted"); return; }   // back to the menu while loading
  }
  hold(R);
  const bw = !!(s && s.bw && s.bw.active);
  let sum = 0, tot = 0, next = null; const res = {};
  for(const k of ORDER){
    let r; try { r = bw && k !== "hud" && k !== "audio" ? { p: 1, done: R.ran } : STEPS[k](R); } catch (e) { r = { p: 1, done: true, err: String(e && e.message || e) }; }
    res[k] = r; sum += WEIGHTS[k] * Math.max(0, Math.min(1, r.p || 0)); tot += WEIGHTS[k]; if(!r.done && !next) next = k;
  }
  R.res = res;
  if(R.ran && !R.sh && !bw){ const pre = PRE.every(k => res[k].done); if(pre || t - R.t0 > (R.max != null ? R.max : CFG.maxMs) * CFG.shaderAtFrac) shaderPass(R); }
  if(R.sh && R.sh.done){ if(!R.warm.started){ R.warm.started = true; R.warm.at = t; } else { R.warm.n++; stats.warmFrames++; dt < CFG.stableMs ? R.warm.stable++ : (R.warm.stable = 0); }
    if(R.warm.n === 2) { dropZoo(); afterDemos(game(s), R); } }
  const p = tot ? sum / tot : 1;
  paint(R, p, next ? LABELS[next] + "\u2026" : "Ready");
  const all = !next && R.ran, el = t - R.t0, MIN = R.min != null ? R.min : CFG.minMs, MAX = R.max != null ? R.max : CFG.maxMs;
  if(all && el >= MIN){ finish(R, "ready"); return; }
  if(el >= MAX){ finish(R, "timeout"); return; }
  ENV.raf(() => frame(R));
}
function finish(R, why){
  if(R.end) return; R.end = why; const s = R.s, t = ENV.now();
  if(why === "timeout") stats.timeouts++; else if(why === "aborted") stats.aborted++; else stats.done++;
  stats.lastMs = t - R.t0; stats.last = { why, ms: stats.lastMs, steps: R.res ? Object.fromEntries(Object.entries(R.res).map(([k, v]) => [k, !!v.done])) : null, sh: R.sh ? R.sh.why : null, warm: R.warm.n };
  try { clearTimeout(R.tipT); } catch (e) {}
  dropZoo(); if(R.warm.n < 2) afterDemos(game(s) || {}, R);
  if(why !== "aborted"){
    try { for(const f of R.defer.splice(0)) { try { f(); } catch (e) { console.warn("enter defer", e); } } } catch (e) {}
    try { const pl = player(s); if(pl && R.inv){ pl.invulnT = 0; if(pl.model && pl.model.root) pl.model.root.visible = true; } } catch (e) {}
    try { const inp = (s && s.input) || (W.SL && W.SL.input); if(inp && s && s.playing && !s.cineActive && !s.vexSpeaking && !s.menuOpen) inp.enabled = true; } catch (e) {}
    paint(R, 1, "Ready");
  }
  try { D.body.classList.remove("slEnterOn"); } catch (e) {}
  const u = R.ui; if(u && u.L){ try { u.L.classList.add("slbOut"); u.L.setAttribute("aria-busy", "false"); } catch (e) {} ENV.later(() => { try { u.L.remove ? u.L.remove() : u.L.parentNode && u.L.parentNode.removeChild(u.L); } catch (e) {} }, why === "aborted" ? 0 : CFG.fadeMs); }
  try { if(W.SL) W.SL.enterLoading = false; } catch (e) {}
  if(A === R) A = null;
}
// game.js M() hands its call here. Returns true when this module takes over (it then calls run(deferList) itself).
// why: { fresh: no player in the world yet (from the menu), build: the scene has to be (re)built (travel, quality) }.
// Anything else (changing your look, reloading a save in place) is instant and keeps running as before.
export function enter(s, E, P, run, why){
  if(!enabled() || typeof run !== "function" || !D || !D.body || !D.createElement) return false;
  if(why && !why.fresh && !why.build) return false;
  if(A){ if(!A.ran){ stats.dupes++; return true; } return false; }   // a second PLAY tap before the first ran is swallowed; a re-entry while loading runs as normal
  const R = A = { s: s || W.SL, E, P: P || {}, t0: ENV.now(), ran: false, frames: 0, defer: [], warm: { n: 0, stable: 0, started: false }, sh: null, tipI: -1, shownP: 0 };
  try { const mn = Number(W.SL_ENTER_MIN_MS), mx = Number(W.SL_ENTER_MAX_MS); R.min = isFinite(mn) && mn >= 0 ? mn : null; R.max = isFinite(mx) && mx > 0 ? mx : null; } catch (e) {}
  stats.shows++;
  R.ui = buildScreen(); nextTip(R); paint(R, .02, LABELS.world + "\u2026");
  try { if(W.SL) W.SL.enterLoading = true; } catch (e) {}
  // two frames so the screen is on the glass before the (possibly long) world build runs
  ENV.raf(() => ENV.raf(() => {
    if(R.end) return;
    try { run(R.defer); } catch (e) { stats.err = String(e && e.message || e); console.warn("enter world", e); }
    R.ran = true; R.ranAt = ENV.now(); hold(R);
    frame(R);
  }));
  return true;
}
export function state(){ return A ? { on: true, ran: A.ran, frames: A.frames, steps: A.res || null, sh: A.sh, warm: A.warm, el: ENV.now() - A.t0 } : { on: false }; }
export function _run(){ return A; }
export function _reset(){ if(A){ try { A.ui && A.ui.L && A.ui.L.remove && A.ui.L.remove(); } catch (e) {} } A = null; zoo = null; gestured = false; for(const k of Object.keys(stats)) stats[k] = typeof stats[k] === "number" ? 0 : stats[k] && typeof stats[k] === "object" ? null : ""; }
export function _gesture(v){ gestured = !!v; }
export const API = { VERSION, CFG, WEIGHTS, ORDER, stats, enabled, enter, state, configure };
try { if(!W.__slEnterNoAuto){ W.__SL2enterLoad = enter; W.__slEnter = API; } } catch (e) {}
export default API;
