// up127 + up128: performance, memory and stability layer for Shinobi Legacy: Remastered.
// Loaded once from index.html as a module, BEFORE game.js. Every game.js edit made by up127/reapply.py calls one of the
// window.__sl*127 hooks below and keeps the original code as its fallback, so if this file is missing the game runs
// exactly like m159.
//
// What lives here (see up127/REPORT.md):
//   - FPS limiter that throttles inside the game's EXISTING requestAnimationFrame loop (no second loop) + single-loop guard
//   - graphics presets Low / Medium / High / Ultra / Custom, applied live through the game's own quality manager (dk)
//   - Smart Performance (replaces dk's auto stepping when a preset is picked): shadow res, particles, render scale,
//     far detail and NPC detail only; sustained thresholds, cooldown, one gradual step at a time
//   - player FPS counter (fed by the main loop, so it shows the real limited FPS), optional frame time
//   - owner-only perf monitor (window.__slOwnerPass)
//   - dispose helper that never frees shared resources, deferred scene GPU cleanup, mesh-FX cap
//   - time-based NPC update tiers (mission / story / shop NPCs are never throttled or unloaded)
//   - lazy spatial grid over the collider list, in-flight GET de-duplication

export const FPS_CAPS = [30, 60, 90, 120, 144, 165, 180, 240];
export const MAX_CAP = 240;
const SNAP = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 170, 175, 180, 200, 240, 280, 360];

// The four presets. Low/Medium/High are the game's own dk tiers 1/2/3 (unchanged numbers), Ultra is new.
// fx = effects level 0..3 (particles, jutsu FX, aura & transformation FX). npc = NPC detail 0..3.
export const PRESETS = {
  low:    { id: "low",    name: "Low",    pr: .95, shadow: 0,    every: 1, grass: .3,  view: 520,  chars: 55,  fx: 0, npc: 0 },
  medium: { id: "medium", name: "Medium", pr: 1.1, shadow: 1024, every: 3, grass: .45, view: 700,  chars: 70,  fx: 1, npc: 1 },
  high:   { id: "high",   name: "High",   pr: 1.35, shadow: 1024, every: 2, grass: .7, view: 900,  chars: 95,  fx: 2, npc: 2 },
  ultra:  { id: "high",   name: "Ultra",  pr: 2,   shadow: 2048, every: 1, grass: 1,   view: 1200, chars: 130, fx: 3, npc: 3 },
};
const FX_SCALE = [.45, .65, .85, 1];          // particle pool density (game fx.scale)
const FX_LEVEL = ["low", "medium", "high", "high"]; // SL.perfLevel read by jx.js, bai.js, beast.js, baryon.js, kmode.js ...
const FX_JFX = [0, 1, 2, 2];                  // jfx.js juice tier override
const FX_MESH_CAP = [60, 100, 160, 220];      // live mesh effects (fx.addMesh) before the oldest is retired
// NPC update tiers: [full-rate radius, mid radius, mid Hz, far Hz]
const NPC_TIERS = [[28, 80, 10, 4], [32, 95, 12, 5], [36, 110, 15, 6], [44, 140, 20, 8]];
export const CUSTOM_KEYS = { shadow: "p127Shadow", every: "p127ShEvery", pr: "p127Pr", view: "p127View", grass: "p127Grass", chars: "p127Chars", npc: "p127Npc", fx: "p127Fx" };

export function snapHz(hz) {
  let best = 0, bd = 1e9;
  for (const r of SNAP) { const d = Math.abs(r - hz) / r; if (d < bd) { bd = d; best = r; } }
  return bd < .04 ? best : Math.round(hz);
}

// ------------------------------------------------------------------------------------------------ device recommendation
export function recommendPreset(info) {
  const gpu = String(info.gpu || ""), touch = !!info.touch, dpr = info.dpr || 1, mem = info.mem || 0, cores = info.cores || 0;
  const weak = /intel|swiftshader|llvmpipe|software|mali|adreno|powervr|microsoft basic|radeon\(tm\) (r[2-7]|vega [3-8])|uhd|hd graphics/i.test(gpu);
  if (/swiftshader|llvmpipe|software|microsoft basic/i.test(gpu)) return "low";
  if (touch) return (mem && mem <= 2) || (cores && cores <= 4 && weak) ? "low" : "medium"; // mobile: Medium unless clearly weak
  if (weak) return dpr >= 2 || (mem && mem <= 4) ? "low" : "medium";
  return "high"; // Ultra is never forced on anyone; players opt in
}

// ------------------------------------------------------------------------------------------------ dispose helper
const TEX_KEYS = ["map", "alphaMap", "aoMap", "bumpMap", "displacementMap", "emissiveMap", "envMap", "lightMap", "metalnessMap", "normalMap", "roughnessMap", "specularMap", "gradientMap", "matcap", "clearcoatMap", "clearcoatNormalMap", "clearcoatRoughnessMap", "sheenColorMap", "sheenRoughnessMap", "transmissionMap", "thicknessMap", "iridescenceMap", "iridescenceThicknessMap", "anisotropyMap", "specularIntensityMap", "specularColorMap"];
export function makeDisposer(sharedSet) {
  const shared = sharedSet || new WeakSet();
  const isShared = (x) => !x || shared.has(x) || !!(x.userData && (x.userData.shared || x.userData.keep));
  const texOk = (t) => t && t.isTexture && !t.isRenderTargetTexture && !t.isVideoTexture && !t.isFramebufferTexture && !isShared(t);
  function collect(root, out) {
    out = out || { geo: new Set(), mat: new Set(), tex: new Set() };
    if (!root || typeof root.traverse !== "function") return out;
    root.traverse((o) => {
      if (o.userData && (o.userData.shared || o.userData.keep)) return;
      if (o.geometry && !isShared(o.geometry)) out.geo.add(o.geometry);
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) {
        if (isShared(m)) continue; out.mat.add(m);
        for (const k of TEX_KEYS) { const t = m[k]; if (texOk(t)) out.tex.add(t); }
        if (m.uniforms) for (const k in m.uniforms) { const u = m.uniforms[k]; const t = u && u.value; if (texOk(t)) out.tex.add(t); }
      }
    });
    return out;
  }
  function disposeSets(c, keep) {
    let n = 0;
    for (const g of c.geo) if (!(keep && keep.geo.has(g)) && typeof g.dispose === "function") { try { g.dispose(); n++; } catch (e) {} }
    for (const m of c.mat) if (!(keep && keep.mat.has(m)) && typeof m.dispose === "function") { try { m.dispose(); n++; } catch (e) {} }
    for (const t of c.tex) if (!(keep && keep.tex.has(t)) && typeof t.dispose === "function") { try { t.dispose(); n++; } catch (e) {} }
    return n;
  }
  // keepRoots: objects still on screen; anything they use is shared and survives
  function dispose(root, keepRoots) {
    const c = collect(root);
    let keep = null;
    if (keepRoots && keepRoots.length) { keep = { geo: new Set(), mat: new Set(), tex: new Set() }; for (const k of keepRoots) collectAll(k, keep); }
    return disposeSets(c, keep);
  }
  // everything referenced (shared or not), used for the keep side
  function collectAll(root, out) {
    if (!root || typeof root.traverse !== "function") return out;
    root.traverse((o) => {
      o.geometry && out.geo.add(o.geometry);
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) { out.mat.add(m); for (const k of TEX_KEYS) m[k] && out.tex.add(m[k]); if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; v && v.isTexture && out.tex.add(v); } }
    });
    return out;
  }
  return { shared, isShared, collect, collectAll, disposeSets, dispose, markShared: (x) => { x && shared.add(x); return x; } };
}

// ------------------------------------------------------------------------------------------------ collider grid
export function makeColliderGrid(opts) {
  const CELL = (opts && opts.cell) || 16, SLACK = (opts && opts.slack) || 6, MIN = (opts && opts.min) || 48, TTL = (opts && opts.ttl) || 200;
  const now = (opts && opts.now) || (() => Date.now());
  let arr = null, len = -1, first = null, last = null, builtAt = -1e9, cells = new Map(), big = [], maxR = 0, stamp = 1;
  const st = { builds: 0, queries: 0, scanned: 0 };
  function build(oi) {
    cells = new Map(); big = []; maxR = 0; let idx = 0;
    for (const c of oi) {
      if (!c) continue;
      if (!Object.prototype.hasOwnProperty.call(c, "_q127")) try { Object.defineProperty(c, "_q127", { value: 0, writable: true, enumerable: false }); Object.defineProperty(c, "_i127", { value: 0, writable: true, enumerable: false }); } catch (e) {}
      c._i127 = idx++;
      const r = +c.r || 0;
      if (r > 24) { big.push(c); continue; }
      if (r > maxR) maxR = r;
      const k = Math.floor(c.x / CELL) * 65536 + Math.floor(c.z / CELL);
      let b = cells.get(k); b || cells.set(k, b = []); b.push(c);
    }
    arr = oi; len = oi.length; first = oi[0]; last = oi[oi.length - 1]; builtAt = now(); st.builds++;
  }
  // returns a superset of the colliders the original linear scan could touch; the caller keeps its exact test
  function query(oi, x, z, e) {
    if (!oi || oi.length < MIN) return oi;
    if (oi !== arr || oi.length !== len || oi[0] !== first || oi[oi.length - 1] !== last || now() - builtAt > TTL) build(oi);
    st.queries++;
    const R = maxR + (e || 0) + 1 + SLACK, out = big.slice(), s = ++stamp;
    for (const c of big) c._q127 = s;
    const x0 = Math.floor((x - R) / CELL), x1 = Math.floor((x + R) / CELL), z0 = Math.floor((z - R) / CELL), z1 = Math.floor((z + R) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const b = cells.get(i * 65536 + j); if (!b) continue;
      for (const c of b) if (c._q127 !== s) { c._q127 = s; out.push(c); }
    }
    st.scanned += out.length;
    if (out.length > 1) out.sort((a, b) => a._i127 - b._i127); // same order as the original linear scan
    return out;
  }
  return { query, build, st };
}

// ------------------------------------------------------------------------------------------------ limiter (pure)
export function makeLimiter() {
  const L = { cap: 0, hz: 0, acc: 0, prevTs: -1, lastTs: NaN, dts: [], dup: 0, rendered: 0, skipped: 0, lastRender: -1, rdt: 0 };
  L.effective = () => { if (!L.cap) return 0; const c = Math.min(L.cap, MAX_CAP); return L.hz ? Math.min(c, L.hz) : c; };
  // returns -1 = duplicate loop (do not reschedule), 0 = skip this vsync, 1 = run the frame
  L.gate = (ts) => {
    // up163: game.js now retires older loops itself; a repeated timestamp (coarse or clamped clocks) is a normal frame
    if (ts === L.lastTs) { L.dup++; if (globalThis.__slLoopFix163 === false) return -1; }
    L.lastTs = ts;
    const dt = L.prevTs < 0 ? 0 : ts - L.prevTs; L.prevTs = ts;
    if (dt > 0 && dt < 100) { L.dts.push(dt); if (L.dts.length > 90) L.dts.shift(); if (L.dts.length >= 20 && (L.dts.length % 10 === 0 || !L.hz)) { const s = L.dts.slice().sort((a, b) => a - b); L.hz = snapHz(1000 / s[s.length >> 1]); } }
    const eff = L.effective();
    let go = 1;
    if (eff && !(L.hz && eff >= L.hz * .97)) {
      const iv = 1000 / eff, fdt = Math.min(dt || iv, 250);
      L.acc += fdt;
      if (L.acc >= iv - Math.min(fdt, iv) * .5) { L.acc -= iv; if (L.acc > iv) L.acc = 0; if (L.acc < -iv) L.acc = -iv; } else go = 0;
    } else L.acc = 0;
    if (go) { L.rendered++; L.rdt = L.lastRender < 0 ? 0 : ts - L.lastRender; L.lastRender = ts; } else L.skipped++;
    return go;
  };
  return L;
}

// ------------------------------------------------------------------------------------------------ smart performance (pure)
// knobs, in the order they are stepped down; up-steps undo the most recent down-step first
const SMART_ORDER = ["fx", "shadow", "view", "npc", "pr"];
const SMART_MAX = { fx: 2, shadow: 2, view: 2, npc: 2, pr: 2 };
export function smartAdjust(base, steps) {
  const e = Object.assign({}, base);
  if (steps.fx) e.fx = Math.max(0, e.fx - steps.fx);
  if (steps.shadow && e.shadow > 0) e.shadow = Math.max(512, e.shadow >> steps.shadow);
  if (steps.view) e.view = Math.max(420, Math.round(e.view * Math.pow(.8, steps.view)));
  if (steps.npc) { e.npc = Math.max(0, e.npc - steps.npc); e.chars = Math.max(45, Math.round(e.chars * Math.pow(.85, steps.npc))); }
  if (steps.pr) e.pr = Math.max(.75, +(e.pr * Math.pow(.85, steps.pr)).toFixed(3));
  return e;
}
export function makeSmart(opts) {
  const o = Object.assign({ downAfter: 4, upAfter: 15, cooldown: 8, warmup: 5, win: 1 }, opts || {});
  const S = { steps: {}, stack: [], low: 0, good: 0, cool: o.warmup, frames: 0, acc: 0, changes: 0, fps: 0 };
  const canDown = (k, base) => (S.steps[k] || 0) < SMART_MAX[k] && JSON.stringify(smartAdjust(base, Object.assign({}, S.steps, { [k]: (S.steps[k] || 0) + 1 }))) !== JSON.stringify(smartAdjust(base, S.steps));
  S.reset = () => { S.steps = {}; S.stack = []; S.low = 0; S.good = 0; S.cool = o.warmup; S.frames = 0; S.acc = 0; };
  // dt = wall seconds since last rendered frame. active = playing, not in a menu, tab visible. Returns true if steps changed.
  S.frame = (dt, target, base, active) => {
    if (!active || dt > .4) { S.frames = 0; S.acc = 0; return false; }
    if (S.cool > 0) { S.cool -= dt; return false; }
    S.frames++; S.acc += dt; if (S.acc < o.win) return false;
    const fps = S.fps = S.frames / S.acc, win = S.acc; S.frames = 0; S.acc = 0;
    if (fps < target * .8) { S.low += win; S.good = 0; } else if (fps >= target * .97) { S.good += win; S.low = Math.max(0, S.low - win); } else { S.low = Math.max(0, S.low - win); S.good = 0; }
    if (S.low >= o.downAfter) {
      for (let i = 0; i < SMART_ORDER.length; i++) {
        const k = SMART_ORDER[(S.changes + i) % SMART_ORDER.length];
        if (canDown(k, base)) { S.steps[k] = (S.steps[k] || 0) + 1; S.stack.push(k); S.changes++; S.low = 0; S.good = 0; S.cool = o.cooldown; return true; }
      }
      S.low = 0; return false;
    }
    if (S.good >= o.upAfter && S.stack.length) {
      const k = S.stack.pop(); S.steps[k]--; if (!S.steps[k]) delete S.steps[k]; S.good = 0; S.cool = o.cooldown; return true;
    }
    return false;
  };
  return S;
}

// ------------------------------------------------------------------------------------------------ install
export function install(W, opts) {
  opts = opts || {};
  if (W.__slPerf127) return W.__slPerf127;
  const doc = W.document, perfNow = () => (W.performance && W.performance.now ? W.performance.now() : Date.now());
  const LS = (() => { try { return W.localStorage; } catch (e) { return null; } })();
  const lim = makeLimiter(), smart = makeSmart(opts.smart), disp = makeDisposer(), grid = makeColliderGrid({ now: perfNow });
  const P = { lim, smart, disp, grid, version: "up127", st: { fxRetired: 0, fxDisposed: 0, sceneFreed: 0, npcSkipped: 0, npcRan: 0, deduped: 0, fetches: 0, applies: 0 }, warnings: [] };
  W.__slPerf127 = P;
  const SL = () => W.SL;
  const S = () => (SL() && SL().settings) || P._settings || {};
  const now = perfNow;

  // ---------------------------------------------------------------- settings
  const cfg = () => {
    const s = S(), preset = s.p127Preset && (PRESETS[s.p127Preset] || s.p127Preset === "custom") ? s.p127Preset : "auto";
    return { preset, cap: FPS_CAPS.includes(+s.p127Fps) ? +s.p127Fps : 0, smart: s.p127Smart !== false, ft: !!s.p127Ft, dev: !!s.p127Dev };
  };
  P.cfg = cfg;
  P.recommended = () => {
    let gpu = "";
    try { gpu = (SL() && SL().perf && SL().perf.gpu) || ""; } catch (e) {}
    const nav = W.navigator || {};
    return recommendPreset({ gpu, touch: !!(SL() && SL().isTouch) || (W.matchMedia && W.matchMedia("(pointer:coarse)").matches && (nav.maxTouchPoints || 0) > 0), dpr: W.devicePixelRatio || 1, mem: nav.deviceMemory || 0, cores: nav.hardwareConcurrency || 0 });
  };
  P.customBase = () => {
    const s = S(), b = Object.assign({}, PRESETS[P.lastBase || "high"]);
    for (const k in CUSTOM_KEYS) { const v = s[CUSTOM_KEYS[k]]; if (typeof v === "number" && isFinite(v)) b[k] = v; }
    b.name = "Custom"; b.id = b.fx <= 0 ? "low" : b.fx === 1 ? "medium" : "high"; return b;
  };
  P.base = () => { const c = cfg(); return c.preset === "custom" ? P.customBase() : c.preset === "auto" ? null : PRESETS[c.preset]; };
  P.fillCustom = (name) => { const s = S(), p = PRESETS[name]; if (!p) return; for (const k in CUSTOM_KEYS) s[CUSTOM_KEYS[k]] = p[k]; P.lastBase = name; };
  P.persist = () => {
    if (!LS) return false;
    try {
      const raw = LS.getItem("shinobi_legacy_settings_v1"), o = raw ? JSON.parse(raw) : {}, s = S();
      for (const k of Object.keys(s)) if (/^p127/.test(k)) o[k] = s[k];
      LS.setItem("shinobi_legacy_settings_v1", JSON.stringify(o)); return true;
    } catch (e) { return false; }
  };

  // ---------------------------------------------------------------- apply to the game's quality manager
  let ourLevel = false;
  P.eff = null;
  P.apply = (why) => {
    const sl = SL(), pf = sl && sl.perf, c = cfg();
    lim.cap = c.cap;
    if (!pf) return false;
    P.st.applies++;
    if (c.preset === "auto") {
      // m159 behaviour: dk's own Auto quality. Smart Performance OFF here freezes dk at its current tier.
      if (pf.t127) { pf.t127 = null; pf.apply && pf.apply(); }
      pf.smart127 = !c.smart;
      if (ourLevel) { try { delete sl.perfLevel; } catch (e) { sl.perfLevel = void 0; } try { delete W.__slJfxTier; } catch (e) { W.__slJfxTier = void 0; } ourLevel = false; }
      P.eff = null; smart.reset(); return true;
    }
    const base = P.base();
    const e = c.smart ? smartAdjust(base, smart.steps) : Object.assign({}, base);
    if (!c.smart && smart.stack.length) smart.reset();
    P.eff = e;
    pf.smart127 = true;
    pf.t127 = { id: e.id || base.id, pr: e.pr, shadow: e.shadow, every: e.every, grass: e.grass, view: e.view, chars: e.chars, fx: FX_SCALE[e.fx], frus: 1 };
    pf.tier = Math.max(1, Math.min(3, e.fx + 1));
    sl.perfLevel = FX_LEVEL[e.fx]; W.__slJfxTier = FX_JFX[e.fx]; ourLevel = true;
    pf.apply && pf.apply();
    return true;
  };
  P.label = () => { const c = cfg(); if (c.preset === "auto") return null; const b = P.base(); return (b ? b.name : "") + (c.smart && smart.stack.length ? " · Smart" : ""); };

  // ---------------------------------------------------------------- game.js hooks
  let lastFrameWall = 0, cntBox = null, cntNext = 0, emaDt = 0, devBox = null, devNext = 0, hist = [];
  W.__slGate127 = (ts) => lim.gate(typeof ts === "number" ? ts : now());
  W.__slFrame127 = () => {
    const t = now(), dt = lastFrameWall ? (t - lastFrameWall) / 1000 : 0; lastFrameWall = t;
    if (dt > 0 && dt < 1) emaDt = emaDt ? emaDt * .9 + dt * .1 : dt;
    const sl = SL(), c = cfg();
    if (c.preset !== "auto" && c.smart && P.eff) {
      const target = Math.min(lim.effective() || lim.hz || 60, 60), active = !!(sl && sl.playing && !sl.menuOpen && !(doc && doc.hidden));
      if (smart.frame(dt, target, P.base(), active)) P.apply("smart");
    }
    if (cntBox && t >= cntNext) { cntNext = t + 250; paintCounter(); }
    if (t >= devNext) { devNext = t + 500; devTick(t); }
    if (!P._rows) P.tryRows();
  };
  P.fps = () => (emaDt ? 1 / emaDt : 0);
  function paintCounter() {
    if (!cntBox) return;
    const fps = P.fps(), c = cfg();
    let s = Math.round(fps) + " FPS";
    if (c.ft && emaDt) s += " · " + (emaDt * 1000).toFixed(1) + " ms";
    try { const pf = SL() && SL().perf; const l = P.label() || (pf && pf.label && pf.label()); if (l) s += " · " + l; } catch (e) {}
    cntBox.textContent = s;
  }
  // replaces game.js sw()'s own counter loop (a second requestAnimationFrame loop that counted vsyncs, not frames)
  W.__slFps127 = (n) => {
    if (!doc) return true;
    if (n && n.showFps && !cntBox) { cntBox = doc.createElement("div"); cntBox.id = "fpsBox"; cntBox.textContent = "… FPS"; doc.body.append(cntBox); }
    else if (!(n && n.showFps) && cntBox) { cntBox.remove(); cntBox = null; }
    return true;
  };

  // NPC tiers. Returns true when it handled the loop. Never unloads anyone; important NPCs always run every frame.
  const important = (u) => { const d = u.def; return !d || d.role !== "wander" || !!(d.story || d.quest || d.errand || d.mission) || !!(u.marker && u.marker.visible) || !!(u.story || u.quest || u.talking || u.busy || u.follow); };
  W.__slNpcTick127 = (g, e, pp, menu) => {
    const list = g && g.npcs; if (!list) return false;
    const c = cfg(), b = P.eff, tier = NPC_TIERS[b ? b.npc : 2] || NPC_TIERS[2];
    let cx = 0, cz = 0;
    if (menu) { const cam = g.camera && g.camera.position; if (cam) { cx = cam.x; cz = cam.z; } } else if (pp) { cx = pp.x; cz = pp.z; } else { for (const u of list) { u.update(e); } return true; }
    for (const u of list) {
      const p = u.pos || (u.mesh && u.mesh.position);
      const d = p ? Math.hypot(p.x - cx, p.z - cz) : 0;
      let hz = 0;
      if (!menu && important(u)) hz = 0; else if (d > tier[1]) hz = tier[3]; else if (d > tier[0]) hz = tier[2];
      if (!hz) { u._a127 = 0; u.update(e); menu && u.syncModel && u.syncModel(e); P.st.npcRan++; continue; }
      u._a127 = (u._a127 || 0) + e;
      if (u._a127 >= 1 / hz) { const step = Math.min(u._a127, .25); u._a127 = 0; u.update(step); menu && u.syncModel && u.syncModel(step); P.st.npcRan++; }
      else P.st.npcSkipped++;
    }
    void c; return true;
  };

  // mesh FX cap: called by fx.addMesh before it pushes; retires the oldest live mesh effects through the normal path
  const fxSeen = new WeakMap();
  const noteFx = (mesh) => { try { mesh.traverse((o) => { for (const r of [o.geometry].concat(o.material || [])) { if (!r) continue; const n = (fxSeen.get(r) || 0) + 1; fxSeen.set(r, n); if (n > 1) disp.shared.add(r); } }); } catch (e) {} };
  function fxDispose(root) { const c = disp.collect(root); c.tex.clear(); return disp.disposeSets(c); }
  P.fxCap = () => FX_MESH_CAP[P.eff ? P.eff.fx : 2];
  W.__slFxCap127 = (y, scene, mesh) => {
    mesh && noteFx(mesh);
    const cap = P.fxCap();
    while (y.length >= cap) { const T = y.shift(); P.st.fxRetired++; try { scene.remove(T.mesh); } catch (e) {} P.st.fxDisposed += fxDispose(T.mesh); }
    P.fxLive = y.length;
  };
  // replaces the fx expiry traverse that disposed every geometry/material, shared ones included
  W.__slDispose127 = (root) => { P.st.fxDisposed += fxDispose(root); };
  // scene change: free GPU memory of the old scene once the new one is up, except what the new scene still uses
  let pend = null, pendT = 0;
  W.__slSceneGone127 = (scene) => {
    if (LS && LS.getItem && LS.getItem("sl_perf127_nodispose") === "1") return;
    try { pend = disp.collect(scene, pend || undefined); } catch (e) { return; }
    pendT && W.clearTimeout(pendT);
    pendT = W.setTimeout(P.flushScene, opts.sceneDelay == null ? 3000 : opts.sceneDelay);
  };
  P.flushScene = () => {
    pendT = 0; if (!pend) return 0;
    const g = SL() && SL().game, keep = { geo: new Set(), mat: new Set(), tex: new Set() };
    if (g && g.scene) disp.collectAll(g.scene, keep);
    for (const o of [g && g.player && g.player.model && g.player.model.root].filter(Boolean)) disp.collectAll(o, keep);
    const n = disp.disposeSets(pend, keep); pend = null; P.st.sceneFreed += n; return n;
  };
  W.__slColQ127 = (oi, x, z, e) => grid.query(oi, x, z, e);
  // render distance: lowering AND raising both work live (m159 could only ever lower fog/camera far until a reload)
  const fog0 = new WeakMap();
  W.__slView127 = (r, U, v) => {
    let f = fog0.get(r); if (!f || f.fog !== r.fog) { f = { fog: r.fog, far: r.fog.far, near: r.fog.near, cam: U.far, set: -1 }; fog0.set(r, f); }
    if (r.fog.far !== f.lastFar && f.lastFar !== void 0) { f.far = r.fog.far; f.near = r.fog.near; } // the game changed fog itself
    const far = Math.min(f.far, v); if (Math.abs(r.fog.far - far) > .5) { r.fog.far = far; r.fog.near = Math.min(f.near, far * .4); }
    f.lastFar = r.fog.far;
    if (U.far !== f.set) f.cam = U.far; // somebody else set camera.far: that is the new original
    const cf = Math.min(f.cam, v + 200); if (Math.abs(U.far - cf) > .5) { U.far = cf; U.updateProjectionMatrix(); } f.set = U.far;
  };

  // ---------------------------------------------------------------- network: in-flight GET de-duplication
  const prevFetch = W.fetch && W.fetch.bind(W);
  if (prevFetch && !opts.noFetch) {
    const inflight = new Map();
    W.fetch = function (input, init) {
      P.st.fetches++;
      try {
        const url = typeof input === "string" ? input : (W.URL && input instanceof W.URL) ? input.href : null;
        const m = ((init && init.method) || "GET").toUpperCase();
        if (url && m === "GET" && !(init && (init.signal || init.body)) && !/\/mp\/(ws|cloud)/.test(url)) {
          const k = url + "|" + ((init && init.cache) || "");
          const hit = inflight.get(k);
          if (hit) { P.st.deduped++; return hit.then((r) => r.clone()); }
          const p = prevFetch(input, init); inflight.set(k, p);
          const done = () => inflight.delete(k); p.then(done, done);
          return p.then((r) => r.clone());
        }
      } catch (e) {}
      return prevFetch(input, init);
    };
    P.inflight = inflight;
  }

  // ---------------------------------------------------------------- owner perf monitor
  function devTick(t) {
    const c = cfg(), sl = SL(), owner = !!W.__slOwnerPass;
    const g = sl && sl.game, ri = sl && sl.renderer && sl.renderer.info, mem = W.performance && W.performance.memory;
    const snap = { t, fps: P.fps(), calls: ri && ri.render ? ri.render.calls : 0, tris: ri && ri.render ? ri.render.triangles : 0, geo: ri && ri.memory ? ri.memory.geometries : 0, tex: ri && ri.memory ? ri.memory.textures : 0, heap: mem ? mem.usedJSHeapSize / 1048576 : 0, npcs: g && g.npcs ? g.npcs.length : 0, enemies: g && g.enemies ? g.enemies.length : 0 };
    hist.push(snap); if (hist.length > 600) hist.shift();
    const w = [], tgt = Math.min(lim.effective() || lim.hz || 60, 60);
    if (snap.fps && snap.fps < tgt * .7) w.push("Low FPS: " + Math.round(snap.fps) + " (target " + tgt + ")");
    if (snap.calls > 1500) w.push("High draw calls: " + snap.calls);
    if (lim.dup) w.push("Duplicate game loop stopped ×" + lim.dup);
    const old = hist.find((h) => t - h.t < 300000);
    if (old && snap.heap && old.heap && snap.heap - old.heap > 80) w.push("JS heap +" + Math.round(snap.heap - old.heap) + " MB in 5 min");
    if (old && snap.geo - old.geo > 400) w.push("Geometries +" + (snap.geo - old.geo) + " in 5 min");
    if (P.st.fetches > 0 && P.netRate && P.netRate() > 120) w.push("Network: " + Math.round(P.netRate()) + " requests/min");
    P.warnings = w;
    const show = owner && c.dev && doc;
    if (show && !devBox) { devBox = doc.createElement("pre"); devBox.id = "perf127Dev"; devBox.style.cssText = "position:fixed;right:8px;top:64px;z-index:99999;pointer-events:none;margin:0;padding:6px 8px;font:11px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#d8ffe0;background:rgba(0,0,0,.72);border:1px solid rgba(120,255,160,.35);border-radius:6px;white-space:pre"; doc.body.append(devBox); }
    if (!show && devBox) { devBox.remove(); devBox = null; }
    if (devBox) devBox.textContent = ["PERF (owner)", Math.round(snap.fps) + " fps  cap " + (lim.effective() || "∞") + "  display " + (lim.hz || "?") + " Hz", "calls " + snap.calls + "  tris " + snap.tris, "geo " + snap.geo + "  tex " + snap.tex + (snap.heap ? "  heap " + snap.heap.toFixed(0) + " MB" : ""), "npc " + snap.npcs + " (ran " + P.st.npcRan + " skip " + P.st.npcSkipped + ")  enemies " + snap.enemies, "fx live " + (P.fxLive || 0) + " retired " + P.st.fxRetired + "  scene freed " + P.st.sceneFreed, "colliders q " + grid.st.queries + " builds " + grid.st.builds, "net " + P.st.fetches + " (deduped " + P.st.deduped + ")", "preset " + c.preset + (c.smart ? " · smart " + JSON.stringify(smart.steps) : "")].concat(w.map((x) => "! " + x)).join("\n");
  }
  let netMark = { t: now(), n: 0 };
  P.netRate = () => { const t = now(); if (t - netMark.t > 60000) netMark = { t: t - 1, n: P.st.fetches }; return (P.st.fetches - netMark.n) / Math.max(1, (t - netMark.t) / 60000); };

  // ---------------------------------------------------------------- settings rows (Settings → Graphics)
  P.rowsFn = (B) => {
    const a = B.settings || S(); P._settings = P._settings || a;
    const out = [], cards = [];
    const sec = (title) => (B.sec ? B.sec(title) : null);
    const repaint = () => { for (const c of cards) try { c._repaint && c._repaint(); } catch (e) {} };
    const after = () => { P.apply("ui"); P.persist(); };
    const hz = lim.hz || 0;
    const capOpts = [[0, "Unlimited" + (hz ? " (" + hz + ")" : "")]].concat(FPS_CAPS.filter((c) => !hz || c <= hz * 1.03).map((c) => [c, String(c)]));
    if (a.p127Fps && !capOpts.some((o) => o[0] === a.p127Fps)) capOpts.push([a.p127Fps, a.p127Fps + " (above your display)"]);
    if (a.p127Preset === void 0) a.p127Preset = "auto";
    if (a.p127Fps === void 0) a.p127Fps = 0;
    if (a.p127Smart === void 0) a.p127Smart = !0;
    const rec = P.recommended();
    out.push(sec("Graphics quality"));
    const pc = B.pick("p127Preset", "Graphics Preset", "Changes apply instantly. Auto keeps the classic automatic quality. Recommended for this device: " + PRESETS[rec].name + ".", [["auto", "Auto"], ["low", "Low"], ["medium", "Medium"], ["high", "High"], ["ultra", "Ultra"], ["custom", "Custom"]], () => { if (PRESETS[a.p127Preset]) P.fillCustom(a.p127Preset); smart.reset(); repaint(); after(); });
    cards.push(pc); out.push(pc);
    if (B.act) out.push(B.act("Reset to Recommended", "Sets the preset for this device (" + PRESETS[rec].name + "), Unlimited FPS and Smart Performance on.", "Reset", () => { a.p127Preset = rec; P.fillCustom(rec); a.p127Fps = 0; a.p127Smart = !0; smart.reset(); repaint(); after(); }, "p127Reset"));
    out.push(sec("Frame rate"));
    const fc = B.pick("p127Fps", "FPS Limit", "Caps how often the screen is drawn. Never goes above your display" + (hz ? " (" + hz + " Hz)" : "") + ". Game speed is the same at every setting, and it never changes graphics quality.", capOpts, after);
    cards.push(fc); out.push(fc);
    const sp = B.onoff("p127Smart", "Smart Performance", "If the game struggles for several seconds, it gently lowers shadows, effects, render scale, far detail or NPC detail one step at a time, and brings them back when things are smooth.");
    sp._repaint && cards.push(sp); out.push(sp);
    const ftc = B.onoff("p127Ft", "FPS Counter: Frame Time", "Adds milliseconds per frame to the FPS counter (turn on Show FPS).");
    out.push(ftc);
    // Custom: collapsible categories, real settings only
    const cat = (title, rows) => {
      if (!doc) return rows;
      const d = doc.createElement("details"); d.className = "p127Cat"; const s = doc.createElement("summary"); s.textContent = title; s.style.cssText = "cursor:pointer;padding:8px 4px;font-weight:700;opacity:.9"; d.append(s);
      for (const r of rows) r && d.append(r); return d;
    };
    const cpick = (k, label, desc, opts) => { const key = CUSTOM_KEYS[k]; if (typeof a[key] !== "number") a[key] = (P.base() || PRESETS[rec])[k]; const c = B.pick(key, label, desc, opts, () => { if (a.p127Preset !== "custom") { a.p127Preset = "custom"; repaint(); } smart.reset(); after(); }); cards.push(c); return c; };
    out.push(sec("Custom (changing any of these switches the preset to Custom)"));
    out.push(cat("Shadows & Lighting", [
      cpick("shadow", "Shadow Quality", "Sun shadow resolution.", [[0, "Off"], [512, "Low (512)"], [1024, "Medium (1024)"], [2048, "High (2048)"]]),
      cpick("every", "Shadow Update Rate", "How often sun shadows are redrawn.", [[1, "Every frame"], [2, "Every 2nd frame"], [3, "Every 3rd frame"]]),
    ]));
    out.push(cat("Resolution", [cpick("pr", "Render Scale", "Pixel density cap on sharp screens (multiplies with Render Resolution).", [[.75, "75%"], [.95, "95%"], [1.1, "110%"], [1.35, "135%"], [2, "200%"]])]));
    out.push(cat("World & Environment", [
      cpick("view", "Render Distance", "How far terrain chunks, landmarks and fog reach.", [[420, "Near"], [520, "Short"], [700, "Medium"], [900, "Far"], [1200, "Very far"]]),
      cpick("grass", "Grass Density", "How thick the grass is.", [[.2, "Sparse"], [.3, "Low"], [.45, "Medium"], [.7, "High"], [1, "Full"]]),
    ]));
    out.push(cat("Characters & NPCs", [
      cpick("chars", "NPC Render Distance", "How far away characters are still drawn.", [[45, "Near"], [55, "Short"], [70, "Medium"], [95, "Far"], [130, "Very far"]]),
      cpick("npc", "NPC Detail", "How smoothly distant villagers move. Mission, story and shop NPCs always move at full rate.", [[0, "Low"], [1, "Medium"], [2, "High"], [3, "Ultra"]]),
    ]));
    out.push(cat("Effects", [cpick("fx", "Effects Quality", "Particles, jutsu effects, aura and transformation effects.", [[0, "Low"], [1, "Medium"], [2, "High"], [3, "Ultra"]])]));
    if (W.__slOwnerPass) { out.push(sec("Owner")); out.push(B.onoff("p127Dev", "Performance Monitor", "Owner-only overlay: FPS, draw calls, memory, NPC/FX/collider/network counters and warnings.")); }
    return out.filter(Boolean);
  };

  // registers the Graphics rows once; retried from the frame hook until the game has created slSettingsRows
  P.tryRows = () => { if (P._rows) return true; const R = W.slSettingsRows; if (!R || typeof R.add !== "function") return false; P._rows = 1; R.add("video", P.rowsFn); return true; };
  // ---------------------------------------------------------------- wait for the game (this file runs before game.js)
  P.attach = () => {
    const sl = SL(); if (!sl || !sl.perf) return false;
    const pf = sl.perf;
    if (!pf.__p127) {
      pf.__p127 = 1;
      const sm = pf.setMode; if (typeof sm === "function") pf.setMode = function (F) { const r = sm.apply(this, arguments); P.apply("setMode"); P.persist(); return r; };
      const lb = pf.label; if (typeof lb === "function") pf.label = function () { return P.label() || lb.apply(this, arguments); };
    }
    P.tryRows();
    const s = S(); if (s.p127Preset && PRESETS[s.p127Preset]) P.lastBase = s.p127Preset;
    P.apply("boot");
    return true;
  };
  if (!opts.noPoll) {
    let tries = 0; const iv = W.setInterval(() => { if (P.attach() || ++tries > 1200) W.clearInterval(iv); }, 250);
  }
  return P;
}

if (typeof window !== "undefined" && window.document && !window.__slPerf127) { try { install(window); } catch (e) { try { console.warn("perf127", e); } catch (x) {} } }
