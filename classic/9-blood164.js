// up164: Blood Effects for Shinobi Legacy: Remastered (anime-level: no dismemberment, no gore pieces).
//  Settings > Graphics > "Blood Effects": Off (default) / Low / Full, saved with the other settings (bloodFx164).
//  1. Hit spray: every real (unblocked) hit gets a short red spark flick and a small blood spray through the game's
//     own pooled particle system (game.fx.emit, 420 shared particles). Bigger on crits, heavy hits and jutsu hits.
//     Player, enemies, NPCs, dummies and other players (their replayed hits also go through game.fx.hit).
//  2. Ground splats: flat decals under the hit that hold a moment and fade out. Fixed pool (Low 8, Full 20), all
//     made once on first enable; when the pool is full the oldest splat is reused. One shared 64 px canvas texture.
//  3. Low HP (under 30%): a faint pulsing red haze on hurt characters (pooled sprites, Low 3 / Full 6, nearest
//     first) and a red screen-edge vignette for the player; Full adds a slow drip. Clears on heal or respawn.
//     Character materials are shared, so they are never tinted.
//  Low-End Boost (perf163, globalThis.__slLite163 === 1): Full behaves like Low.
//  Off: no hooks, no animation frame, nothing created. Only a 1 s settings check runs.
//  Hooks: runtime wraps of game.fx.hit and game.juice.hit with the guard flag __b164 (never double-wrapped, only
//  unwrapped while still on top). Visual only: never changes damage, hit timing, saves or network data.
// Kill switch: localStorage.slBlood164 = "0" (nothing here runs).
(function () {
  const W = typeof window !== "undefined" ? window : globalThis;
  if (W.__slBlood164) return;
  let killed = false; try { killed = !!(W.localStorage && /^(0|off)$/i.test(W.localStorage.getItem("slBlood164") || "")); } catch (e) {}
  if (!killed && W.__slSafe176On) killed = true; // up176f safe mode
  if (killed) { W.__slBlood164 = { v: "up164", killed: true, status: () => ({ killed: true, level: 0, eff: 0, active: false, made: 0 }) }; return; }

  const KEY = "bloodFx164", LV = { off: 0, low: 1, full: 2 };
  const CAP = [0, 8, 20], MARKS = [0, 3, 6], LOW_HP = 0.3;
  const doc = W.document;
  const S = { v: "up164", level: 0, eff: 0, active: false, hooked: 0, made: 0, hits: 0, sprays: 0, splats: 0, marks: 0, vig: 0, errors: 0, lastErr: "" };
  const err = (e) => { S.errors++; S.lastErr = String(e && e.message || e).slice(0, 160); };
  const SL = () => W.SL, game = () => { const s = SL(); return s && s.game; };
  const settings = () => { const s = SL(); return (s && s.settings) || null; };
  const ctx = () => { try { return typeof W.__SL2cctx === "function" ? W.__SL2cctx() : null; } catch (e) { return null; } };
  const readLevel = () => { const a = settings(); const v = a ? a[KEY] : undefined; return LV[v] !== undefined ? LV[v] : 0; };
  const effLevel = (l) => (l === 2 && W.__slLite163 === 1 ? 1 : l);

  // ---------------------------------------------------------------- hit ring (preallocated, filled by the wraps)
  const RING = 16, ring = []; for (let i = 0; i < RING; i++) ring.push({ x: 0, y: 0, z: 0, crit: false, heavy: false, jutsu: false, tgt: null, live: false });
  let rHead = 0, rLast = null;
  function pushHit(p, crit) {
    const h = ring[rHead]; rHead = (rHead + 1) % RING;
    h.x = +p.x || 0; h.y = +p.y || 0; h.z = +p.z || 0; h.crit = !!crit; h.heavy = false; h.jutsu = false; h.tgt = null; h.live = true; rLast = h; S.hits++;
  }
  function noteHit(target, info, pos) {   // juice.hit runs right after fx.hit for the same hit: add what kind it was
    const h = rLast; if (!h || !h.live || !pos) return;
    if (Math.abs(h.x - pos.x) > .01 || Math.abs(h.z - pos.z) > .01) return;
    h.tgt = target || null; if (info) { h.heavy = !!(info.heavy || info.knock > 6); h.jutsu = info.kind === "jutsu"; h.crit = h.crit || !!info.crit; }
  }

  // ---------------------------------------------------------------- hooks (guard flag __b164)
  let hookFx = null, hookJuice = null;
  function wrap() {
    const g = game(); if (!g) return;
    const fx = g.fx;
    if (fx && typeof fx.hit === "function" && !fx.hit.__b164 && fx !== hookFx) {
      const o = fx.hit, w = function (p, crit) { const out = o.apply(this, arguments); try { if (S.active && p) pushHit(p, crit); } catch (e) { err(e); } return out; };
      w.__b164 = o; fx.hit = w; hookFx = fx; S.hooked++;
    }
    const j = g.juice;
    if (j && typeof j.hit === "function" && !j.hit.__b164 && j !== hookJuice) {
      const o = j.hit, w = function (e, t, r, s) { const out = o.apply(this, arguments); try { if (S.active) noteHit(e, t, s); } catch (er) { err(er); } return out; };
      w.__b164 = o; j.hit = w; hookJuice = j; S.hooked++;
    }
  }
  function unwrap() {
    // only while ours is on top; if another module wrapped over ours, ours stays (a pass-through while S.active is false)
    // and is remembered, so a later enable never wraps that object a second time
    try { if (hookFx && hookFx.hit && hookFx.hit.__b164) { hookFx.hit = hookFx.hit.__b164; hookFx = null; } } catch (e) {}
    try { if (hookJuice && hookJuice.hit && hookJuice.hit.__b164) { hookJuice.hit = hookJuice.hit.__b164; hookJuice = null; } } catch (e) {}
  }

  // ---------------------------------------------------------------- pools (made once, on first enable)
  let T3 = null, tex = null, group = null, decals = null, marks = null, vig = null;
  function makeTex() {
    const c = doc.createElement("canvas"); c.width = c.height = 64; const x = c.getContext && c.getContext("2d");
    if (x) {
      const blob = (cx, cy, r) => { const gr = x.createRadialGradient ? x.createRadialGradient(cx, cy, 0, cx, cy, r) : null;
        if (gr) { gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.7, "rgba(255,255,255,.85)"); gr.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = gr; } else x.fillStyle = "#fff";
        x.beginPath && x.beginPath(); x.arc && x.arc(cx, cy, r, 0, Math.PI * 2); x.fill && x.fill(); };
      x.clearRect && x.clearRect(0, 0, 64, 64);
      blob(32, 32, 17); blob(22, 26, 9); blob(42, 38, 8); blob(36, 18, 6);
      blob(12, 40, 4); blob(52, 22, 3.5); blob(48, 52, 3); blob(18, 12, 2.5); blob(8, 24, 2); blob(56, 44, 2);
    }
    const t = new T3.CanvasTexture(c); t.needsUpdate = true; return t;
  }
  function build() {
    if (decals) return true;
    const c = ctx(); T3 = c && c.T3; if (!T3 || !T3.Mesh || !T3.PlaneGeometry || !T3.MeshBasicMaterial || !T3.Group || !doc) return false;
    tex = makeTex();
    group = new T3.Group(); group.name = "blood164"; group.renderOrder = 2;
    const geo = new T3.PlaneGeometry(1, 1);
    decals = [];
    for (let i = 0; i < CAP[2]; i++) {
      const m = new T3.MeshBasicMaterial({ map: tex, color: 0x7a0008, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const me = new T3.Mesh(geo, m); me.visible = false; me.frustumCulled = true; me.renderOrder = 2; me.matrixAutoUpdate = true;
      me.userData.b164 = { age: 0, hold: 0, fade: 0, op: 0 }; group.add(me); decals.push(me);
    }
    marks = [];
    if (T3.Sprite && T3.SpriteMaterial) for (let i = 0; i < MARKS[2]; i++) {
      const m = new T3.SpriteMaterial({ map: tex, color: 0xa0000c, transparent: true, opacity: 0, depthWrite: false });
      const sp = new T3.Sprite(m); sp.visible = false; sp.renderOrder = 3; sp.userData.b164 = { who: null, ph: i * 1.7, drip: 0 }; group.add(sp); marks.push(sp);
    }
    if (doc.body && doc.createElement) {
      vig = doc.createElement("div"); vig.className = "sl164Vig"; vig.setAttribute && vig.setAttribute("aria-hidden", "true");
      vig.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;transition:opacity .4s;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 58%,rgba(150,0,10,.55) 100%)";
      doc.body.append(vig);
    }
    S.made = decals.length + marks.length + (vig ? 1 : 0) + 3; // + texture, geometry, group
    return true;
  }
  function attach() { const g = game(), sc = g && g.scene; if (group && sc && group.parent !== sc && sc.add) sc.add(group); }

  // ---------------------------------------------------------------- spray (game.fx.emit, preallocated options)
  const P = { x: 0, y: 0, z: 0 };
  const O_SPRAY = { n: 6, color: 0x9a0010, color2: 0x4a0006, speed: 3.4, up: 1.1, life: .5, size: .22, sizeEnd: .1, gravity: 9, drag: 1.4, spread: 1 };
  const O_FLICK = { n: 4, color: 0xff2a2a, color2: 0xff7050, speed: 6.5, up: .8, life: .18, size: .3, sizeEnd: 0, gravity: 0, drag: 3, spread: .6 };
  const O_DRIP = { n: 1, color: 0x8a0010, color2: 0x50000a, speed: .35, up: .1, life: .7, size: .13, sizeEnd: .07, gravity: 7, drag: 1, spread: .8 };
  function spray(h, eff) {
    const g = game(), fx = g && g.fx; if (!fx || typeof fx.emit !== "function") return;
    const k = 1 + (h.crit ? .6 : 0) + (h.heavy ? .4 : 0) + (h.jutsu ? .5 : 0);
    P.x = h.x; P.y = h.y; P.z = h.z;
    O_FLICK.n = Math.round((eff === 2 ? 5 : 3) * Math.min(k, 2)); fx.emit(P, O_FLICK);
    O_SPRAY.n = Math.round((eff === 2 ? 11 : 6) * k); O_SPRAY.speed = 3 + k; O_SPRAY.size = eff === 2 ? .24 : .2; fx.emit(P, O_SPRAY);
    S.sprays++;
  }

  // ---------------------------------------------------------------- splats
  let dHead = 0, lastSplat = -9, now = 0;
  const groundY = (x, z, fb) => { try { const f = W.__SL2groundFn; if (typeof f === "function") { const y = f(x, z); if (isFinite(y)) return y; } } catch (e) {} return fb; };
  function splat(h, eff) {
    if (!decals) return;
    if (now - lastSplat < (eff === 2 ? .06 : .15)) return; lastSplat = now;
    const g = game(), cam = g && g.camera;
    if (cam && cam.position) { const dx = cam.position.x - h.x, dz = cam.position.z - h.z; if (dx * dx + dz * dz > 3600) return; }   // over 60 m away: skip
    const cap = CAP[eff], big = h.crit || h.heavy || h.jutsu;
    const n = eff === 2 && big ? 2 : 1;
    for (let i = 0; i < n; i++) {
      // reuse the oldest of the active cap (ring over the first `cap` meshes)
      dHead = dHead % cap; const me = decals[dHead]; dHead = (dHead + 1) % cap;
      const t = h.tgt && h.tgt.pos, ox = (Math.random() - .5) * (i ? 1.4 : .6), oz = (Math.random() - .5) * (i ? 1.4 : .6);
      const x = h.x + ox, z = h.z + oz, fb = t && isFinite(t.y) ? t.y : h.y - 1.2;
      const y = groundY(x, z, fb) + .04 + dHead * .0015;
      const s = (big ? 1.2 : .8) * (.8 + Math.random() * .5) * (i ? .6 : 1);
      me.position.set(x, y, z); me.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2); me.scale.set(s, s, s);
      const u = me.userData.b164; u.age = 0; u.hold = eff === 2 ? 3 : 2; u.fade = 1.5; u.op = eff === 2 ? .85 : .7;
      me.material.opacity = u.op; me.visible = true; S.splats++;
    }
  }
  function tickDecals(dt, eff) {
    if (!decals) return 0; let live = 0; const cap = CAP[eff];
    for (let i = 0; i < decals.length; i++) {
      const me = decals[i]; if (!me.visible) continue;
      if (i >= cap) { me.visible = false; continue; }   // level went down: trim
      const u = me.userData.b164; u.age += dt;
      if (u.age >= u.hold + u.fade) { me.visible = false; me.material.opacity = 0; continue; }
      if (u.age > u.hold) me.material.opacity = u.op * (1 - (u.age - u.hold) / u.fade);
      live++;
    }
    return live;
  }

  // ---------------------------------------------------------------- low HP marks
  const cand = []; for (let i = 0; i < 24; i++) cand.push({ who: null, pos: null, d: 0, player: false });
  let scanT = 0, vigOn = -1;
  const ratio = (o) => {
    if (!o || o.dead) return 1;
    if (typeof o.hp === "number" && o.maxHp > 0) return o.hp > 0 ? o.hp / o.maxHp : 1;
    const s = o.s; if (s && typeof s.hp === "number" && s.mx > 0) return s.hp > 0 ? s.hp / s.mx : 1;
    return 1;
  };
  function scan(eff) {
    const g = game(); if (!g || !marks) return;
    const cam = g.camera && g.camera.position; let n = 0;
    const add = (o, player) => { if (n >= cand.length || !o || !o.pos || ratio(o) >= LOW_HP) return; const c = cand[n++]; c.who = o; c.pos = o.pos; c.player = player;
      c.d = cam ? (o.pos.x - cam.x) ** 2 + (o.pos.z - cam.z) ** 2 : 0; };
    add(g.player, true);
    const en = g.enemies; if (en && en.length) for (let i = 0; i < en.length && n < cand.length; i++) add(en[i], false);
    const rm = g.mp && g.mp.remotes; if (rm && typeof rm.forEach === "function") rm.forEach((r) => add(r, false));
    // nearest first (insertion sort on a tiny fixed array, no allocation)
    for (let i = 1; i < n; i++) { const c = cand[i]; let j = i - 1; while (j >= 0 && cand[j].d > c.d) { cand[j + 1] = cand[j]; j--; } cand[j + 1] = c; }
    const cap = MARKS[eff];
    for (let i = 0; i < marks.length; i++) { const u = marks[i].userData.b164; u.who = i < cap && i < n ? cand[i].who : null; if (!u.who) { marks[i].visible = false; marks[i].material.opacity = 0; } }
    for (let i = n; i < cand.length; i++) cand[i].who = cand[i].pos = null;
    const pr = ratio(g.player); const v = g.player && !g.player.dead && pr < LOW_HP ? (eff === 2 ? .9 : .6) * (1 - pr / LOW_HP * .5) : 0;
    if (vig && Math.abs(v - vigOn) > .02) { vig.style.opacity = String(Math.round(v * 100) / 100); vigOn = v; }
    S.vig = v;
  }
  function tickMarks(dt, eff) {
    if (!marks) return 0; let live = 0; const g = game(), fx = g && g.fx;
    for (let i = 0; i < marks.length; i++) {
      const sp = marks[i], u = sp.userData.b164, o = u.who;
      if (!o) continue;
      if (ratio(o) >= LOW_HP || !o.pos) { u.who = null; sp.visible = false; sp.material.opacity = 0; continue; }   // healed / respawned / dead
      u.ph += dt * 2.4; const p = o.pos;
      sp.position.set(p.x, p.y + 1.15, p.z); sp.scale.set(1.5, 2.1, 1);
      sp.material.opacity = (eff === 2 ? .26 : .18) + Math.sin(u.ph) * .06; sp.visible = true; live++;
      if (eff === 2 && fx && typeof fx.emit === "function" && (u.drip -= dt) <= 0) { u.drip = .55 + Math.random() * .4; P.x = p.x; P.y = p.y + .9; P.z = p.z; fx.emit(P, O_DRIP); }
    }
    return live;
  }

  // ---------------------------------------------------------------- frame (only while active)
  let raf = 0, lastTs = 0;
  function frame(ts) {
    raf = 0; if (!S.active) return; raf = requestAnimationFrame(frame);
    try {
      const t = isFinite(ts) && ts > 0 ? ts / 1000 : (W.performance ? W.performance.now() / 1000 : Date.now() / 1000);
      let dt = lastTs ? t - lastTs : 0; lastTs = t; if (!(dt >= 0)) dt = 0; if (dt > .1) dt = .1; now += dt;
      const eff = S.eff = effLevel(S.level); if (!eff) return;
      attach();
      let done = 0;
      for (let k = 0; k < RING; k++) { const h = ring[(rHead + k) % RING]; if (!h.live) continue; h.live = false; if (done++ >= 6) continue; spray(h, eff); splat(h, eff); }
      if ((scanT -= dt) <= 0) { scanT = .25; scan(eff); }
      S.splatsLive = tickDecals(dt, eff); S.marks = tickMarks(dt, eff);
    } catch (e) { err(e); }
  }
  function start() {
    if (!build()) return false;
    wrap(); attach(); if (group) group.visible = true;
    S.active = true; lastTs = 0; if (!raf && typeof requestAnimationFrame === "function") raf = requestAnimationFrame(frame);
    return true;
  }
  function stop() {
    S.active = false; unwrap();
    if (raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf); raf = 0;
    for (const h of ring) { h.live = false; h.tgt = null; }
    if (decals) for (const me of decals) { me.visible = false; me.material.opacity = 0; }
    if (marks) for (const sp of marks) { sp.visible = false; sp.material.opacity = 0; sp.userData.b164.who = null; }
    for (const c of cand) c.who = c.pos = null;
    if (group) group.visible = false;
    if (vig) { vig.style.opacity = "0"; vigOn = 0; } S.vig = 0; S.marks = 0; S.splatsLive = 0;
  }
  function sync() {
    try {
      const l = readLevel(); S.level = l; S.eff = effLevel(l);
      if (l && !S.active) start(); else if (!l && S.active) stop();
      if (S.active) wrap();   // a new area / game makes a new fx or juice
    } catch (e) { err(e); }
  }

  // ---------------------------------------------------------------- settings row (Graphics page, beside Low-End Boost)
  let rowsDone = false;
  const rows = () => {
    if (rowsDone) return true; const R = W.slSettingsRows; if (!R || typeof R.add !== "function") return false; rowsDone = true;
    if (R.__b164) return true; R.__b164 = 1;
    try { R.add("video", (B) => { try { return B.pick(KEY, "Blood Effects", "Red hit sprays, ground splats that fade, and a red tint when health is low. Cartoon style, nothing graphic. Off by default. Low-End Boost keeps Full at Low.", [["off", "Off"], ["low", "Low"], ["full", "Full"]], sync); } catch (e) { err(e); return null; } }); } catch (e) { err(e); }
    return true;
  };
  let rowTries = 0; const rowT = setInterval(() => { if (rows() || ++rowTries > 1200) clearInterval(rowT); }, 250); rows();
  setInterval(sync, 1000);
  setTimeout(sync, 0);

  W.__slBlood164 = {
    v: "up164", sync, stop,
    status: () => ({ killed: false, level: S.level, eff: S.eff, active: S.active, hooked: S.hooked, made: S.made, hits: S.hits, sprays: S.sprays, splats: S.splats,
      splatsLive: S.splatsLive || 0, marks: S.marks || 0, vig: S.vig, errors: S.errors, lastErr: S.lastErr, raf: !!raf,
      fxWrapped: !!(game() && game().fx && game().fx.hit && game().fx.hit.__b164), pool: decals ? decals.length : 0, markPool: marks ? marks.length : 0 }),
    _decals: () => decals, _marks: () => marks, _vig: () => vig,
  };
})();
