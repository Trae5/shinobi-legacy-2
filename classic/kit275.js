/* kit275.js - SL2 m275: the three path kits in play (Veilborn / Paleborn / Silverbow; internal visored / hollow / quincy).
   Needs kit275_data.js, kit275_core.js, kit275_geo.js and m274 (SL2Race274). Classic script, no game.js edit.
   Off unless the SL2 switch is open AND the character's path (m274) is one of the three kits.
   Kill switch: localStorage.slM275="0" or window.__slM275=false; turns itself off after 3 errors.
   - Input: keys from SL2Kit275Data.KEYS (Backslash, Shift+9, Shift+0, Shift+Backslash; rebind with localStorage.slK275keys)
     and four round touch / mouse buttons (cooldown + cost shown on them). Nothing fires while a menu is open or a field
     has focus.
   - Abilities hit game.enemies through the game's own applyHit (same knock / stun / evade / damage hooks as jutsu).
     Damage = power x player.d.jutsuMul (meleeMul for physical), so level, gear and the form's bonus all apply.
   - Form stat bonus: chained window.__SL250stat (+ player.refreshStats(false) on toggle: never a free heal).
   - Gear (mask / bone / bow / crown / aura) from kit275_geo.js: built once per look, geometry shared, 2-9 draw calls.
   - Effects (beams, rings, arrows, falling volley arrows): fixed pools made at install, no allocation per shot.
   - Rites (unlock path): Quest Journal provider SL182prov.k275, progress from real play, saved in profile.sl2k275.
   - Multiplayer: vx.k275 = "k1|race|stage|form|seq.slot" via the chained globalThis.__slInjVx; remotes are dressed and
     shown a visual-only effect by m276 (SL2Kit275.dress / .remoteFx). Remote players are never damaged (no server).
   F8 / console: SL2Kit275.f8(); owner test: SL2Kit275.owner.stage(n), .owner.meter(v). */
(function () {
  "use strict";
  var G = typeof window !== "undefined" ? window : globalThis, D = G.document;
  if (G.SL2Kit275 || !D) return;
  var DATA = G.SL2Kit275Data, C = G.SL2Kit275Core, GEO = G.SL2Kit275Geo;
  if (!DATA || !C || !GEO) return;
  var VERSION = "m275-1", TX = DATA.TEXT;
  var ST = { errs: 0, off: false, last: "", casts: 0, hits: 0, kills: 0, built: 0, fx: 0, vx: 0, frames: 0, ups: 0 };

  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function killed() { return ST.off || G.__slM275 === false || lsg("slM275") === "0"; }
  function owner() { try { if (G.__slOwnerPass === 1 || G.__slOwnerPass === true) return true; } catch (e) {} try { var a = G.SLOwnerAuth; if (a && a.unlocked && a.unlocked() === true) return true; } catch (e) {} return false; }
  function R4() { return G.SL2Race274 || null; }
  function race() { var r = R4(); var id = r && r.on() ? r.race() : ""; return C.isKit(id) ? id : ""; }
  function on() { return !killed() && !!race(); }
  function fail(where, e) { ST.errs++; ST.last = where + ": " + (e && e.message || e); try { console.warn("[m275]", ST.last); } catch (x) {} if (ST.errs >= 3) shutdown(); }
  function guard(where, f) { try { return f(); } catch (e) { fail(where, e); } }
  function SL() { return G.SL || null; }
  function prof() { var s = SL(); return s && s.profile || null; }
  function game() { var s = SL(); return s && s.game || null; }
  function ctx() { try { var f = G.__SL2cctx; return typeof f === "function" ? f() || {} : {}; } catch (e) { return {}; } }
  function THREE() { var c = ctx(); return c.T3 || G.THREE || null; }
  function save() { try { if (typeof G.__SL2saveProfile === "function") G.__SL2saveProfile(); else if (SL() && SL().saveNow) SL().saveNow(false); } catch (e) {} }
  function toast(m) { try { var s = SL(); if (s && s.toast) s.toast(m); } catch (e) {} }
  function now() { return (G.performance && G.performance.now ? G.performance.now() : Date.now()) / 1000; }
  function restat() { try { var pl = game() && game().player; if (pl && pl.refreshStats) pl.refreshStats(false); } catch (e) {} }
  function lite() { return !!(G.__slLite163 || G.__slSafe176On); }

  /* ------------------------------------------------------------------ run state */
  var K = null, S = null;            // K = run state for the current race, S = save block
  function sync() {
    var r = race(), p = prof(); if (!r || !p) { if (K && K.form) { K.form = false; restat(); } K = null; return null; }
    S = C.migrate(DATA, p);
    var st = C.stageOf(S, r);
    if (!K || K.race !== r) K = C.newRun(DATA, r, st); else K.stage = st;
    return K;
  }

  /* ------------------------------------------------------------------ stat hook (form) */
  var prevStat = G.__SL250stat;
  G.__SL250stat = function (r, p) {
    if (typeof prevStat === "function") { try { prevStat.apply(this, arguments); } catch (e) {} }
    if (!K || !K.form || p !== prof() || !on()) return;
    try { C.applyStats(DATA, K, r); } catch (e) { fail("stat", e); }
  };

  /* ------------------------------------------------------------------ effects pool */
  var FX = null;   // { list:[{m,kind,t,life,...}], scene }
  function fxInit() {
    var g = game(), T = THREE(); if (!g || !g.scene || !T) return null;
    if (FX && FX.scene === g.scene && FX.T === T) return FX;
    var M = GEO.mats(T), bg = GEO.beamGeo(T), rg = GEO.ringGeo(T), ag = GEO.arrowGeo(T), list = [];
    function add(kind, geo, n) { for (var r in M.fx) for (var i = 0; i < n; i++) { var m = new T.Mesh(geo, M.fx[r]); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; g.scene.add(m); list.push({ m: m, kind: kind, race: r, t: 0, life: 0, busy: false }); } }
    add("beam", bg, 3); add("ring", rg, 3); add("arrow", ag, lite() ? 8 : 16);
    FX = { list: list, scene: g.scene, T: T };
    try { var rr = g.renderer, cam = g.camera; if (rr && rr.compile && cam) { list.forEach(function (x) { x.m.visible = true; }); rr.compile(g.scene, cam); list.forEach(function (x) { x.m.visible = false; }); } } catch (e) {}
    return FX;
  }
  function fxGet(kind, rc) { if (!FX) return null; var old = null; for (var i = 0; i < FX.list.length; i++) { var x = FX.list[i]; if (x.kind !== kind || x.race !== rc) continue; if (!x.busy) return x; if (!old || x.t > old.t) old = x; } return old; }
  function fxStart(x, life) { x.busy = true; x.t = 0; x.life = life; x.m.visible = true; ST.fx++; return x; }
  function fxBeam(rc, o, yaw, len, w) { var x = fxGet("beam", rc); if (!x) return; var m = x.m; m.position.set(o.x, o.y, o.z); m.rotation.set(0, yaw, 0); m.scale.set(w / 2, w / 2, len); x.w = w / 2; fxStart(x, 0.32); }
  function fxRing(rc, o, r) { var x = fxGet("ring", rc); if (!x) return; x.m.position.set(o.x, o.y + 0.15, o.z); x.m.rotation.set(0, 0, 0); x.r = r; x.m.scale.set(0.3, 1, 0.3); fxStart(x, 0.45); }
  // arrow: own tiny projectile (dir, speed, range, hits); fall: visual-only arrow dropping onto a point
  function fxArrow(rc, o, dir, spd, range, hit) { var x = fxGet("arrow", rc); if (!x) return; x.m.position.set(o.x, o.y, o.z); x.m.rotation.set(0, Math.atan2(dir.x, dir.z), 0); x.m.scale.set(1, 1, 1); x.dir = { x: dir.x, y: 0, z: dir.z }; x.spd = spd; x.hit = hit || null; x.seen = []; fxStart(x, range / spd); }
  function fxFall(rc, p) { var x = fxGet("arrow", rc); if (!x) return; x.m.position.set(p.x, p.y + 7, p.z); x.m.rotation.set(Math.PI / 2, 0, 0); x.m.scale.set(1, 1, 1.4); x.dir = { x: 0, y: -1, z: 0 }; x.spd = 28; x.hit = null; fxStart(x, 0.25); }
  function fxTick(dt) {
    if (!FX) return;
    for (var i = 0; i < FX.list.length; i++) {
      var x = FX.list[i]; if (!x.busy) continue; x.t += dt;
      if (x.t >= x.life) { x.busy = false; x.m.visible = false; continue; }
      var k = x.t / x.life, m = x.m;
      if (x.kind === "beam") { var s = x.w * (1 - k * 0.85); m.scale.x = s; m.scale.y = s; }
      else if (x.kind === "ring") { var r = 0.3 + (x.r - 0.3) * Math.min(1, k * 1.6); m.scale.set(r, 1, r); }
      else { m.position.x += x.dir.x * x.spd * dt; m.position.y += x.dir.y * x.spd * dt; m.position.z += x.dir.z * x.spd * dt; if (x.hit && x.hit(x)) { x.busy = false; m.visible = false; } }
    }
  }

  /* ------------------------------------------------------------------ combat */
  var SEEN = typeof WeakSet === "function" ? new WeakSet() : null, HITAT = typeof WeakMap === "function" ? new WeakMap() : null;
  function mul(a) { var pl = game() && game().player, d = pl && pl.d || {}; var v = a && a.phys ? d.meleeMul : d.jutsuMul; return typeof v === "number" && v > 0 ? v : 1; }
  function hit(e, slot, extra) {
    var g = game(), pl = g && g.player, c = ctx(); if (!g || !pl || !e || e.dead || typeof c.applyHit !== "function") return 0;
    var a = DATA.KITS[K.race].ab[slot], dmg = Math.round(C.power(DATA, K, slot) * mul(a));
    var t = { dmg: dmg, from: pl, kind: a.phys ? "melee" : "jutsu", knock: a.knock || 0 }; if (a.stun) t.stun = a.stun; if (extra) for (var k in extra) t[k] = extra[k];
    var hp0 = e.hp, r = c.applyHit(g, e, t);
    if (r === "evade" || r === "dead") return 0;
    ST.hits++; if (HITAT) HITAT.set(e, now());
    C.onHit(DATA, K, now(), 0);
    quest("hit:" + slot, 1);
    var dealt = typeof hp0 === "number" && typeof e.hp === "number" ? Math.max(0, hp0 - e.hp) : dmg;
    if (a.lifesteal && dealt > 0 && typeof pl.hp === "number") pl.hp = Math.min(pl.maxHp || pl.hp, pl.hp + dealt * a.lifesteal);
    return dealt;
  }
  function origin() { var pl = game().player, p = pl.pos; return { x: p.x, y: (p.y || 0) + 1.1, z: p.z }; }
  function fwd() { var y = game().player.yaw || 0; return { x: Math.sin(y), z: Math.cos(y), yaw: y }; }
  var LATER = [];   // scheduled steps (windups, volley ticks): { at, f }
  function later(dt, f) { LATER.push({ at: now() + dt, f: f }); }
  function exec(slot) {
    var g = game(), pl = g.player, a = DATA.KITS[K.race].ab[slot], o = origin(), d = fwd(), E = g.enemies || [], rc = K.race;
    pose(a.pose);
    if (a.kind === "beam") {
      var go = function () { var o2 = origin(), d2 = fwd(); fxBeam(rc, o2, d2.yaw, a.range, a.width); C.lineHits(o2, d2, a.range, a.width, g.enemies || [], C.pierce(DATA, K, slot)).forEach(function (e) { hit(e, slot); }); };
      if (a.windup) later(a.windup, go); else go();
    } else if (a.kind === "dash") {
      C.lineHits(o, d, a.range, a.width, E, true).forEach(function (e) { hit(e, slot); });
      pl.invulnT = Math.max(pl.invulnT || 0, a.iframes || 0.3);
      fxBeam(rc, o, d.yaw, a.range, 0.5);
      pl.pos.x += d.x * a.range; pl.pos.z += d.z * a.range;
    } else if (a.kind === "cone") {
      fxRing(rc, pl.pos, a.range);
      C.coneHits(pl.pos, d, a.range, a.angle, E).forEach(function (e) { hit(e, slot); });
    } else if (a.kind === "aoe") {
      fxRing(rc, pl.pos, a.range);
      C.circleHits(pl.pos, a.range, E).forEach(function (e) { hit(e, slot); });
    } else if (a.kind === "arrow") {
      var pierce = C.pierce(DATA, K, slot);
      fxArrow(rc, o, d, a.speed, a.range, function (x) {
        var p = x.m.position, L = (game() && game().enemies) || [];
        for (var i = 0; i < L.length; i++) { var e = L[i]; if (!e || e.dead || !e.pos || x.seen.indexOf(e) >= 0) continue; var dx = e.pos.x - p.x, dz = e.pos.z - p.z, rr = (e.radius || 0.6) + a.radius; if (dx * dx + dz * dz > rr * rr || Math.abs((e.pos.y || 0) + 1 - p.y) > 2.2) continue; x.seen.push(e); hit(e, slot); if (!pierce) return true; }
        return false;
      });
    } else if (a.kind === "volley") {
      var tg = C.nearest(pl.pos, d, a.range, E);
      for (var i = 0; i < a.ticks; i++) later(0.35 + i * a.every, function () {
        if (!K) return;
        for (var j = 0; j < 3; j++) fxFall(rc, { x: tg.x + (Math.random() - 0.5) * a.radius * 1.4, y: tg.y || 0, z: tg.z + (Math.random() - 0.5) * a.radius * 1.4 });
        C.circleHits(tg, a.radius, (game() && game().enemies) || []).forEach(function (e) { hit(e, slot); });
      });
    }
  }
  var bowT = 0;
  function use(slot) {
    if (!on()) return "off";
    return guard("use", function () {
      var s = SL(), g = game(); if (!s || !g || !g.player || !s.playing || s.menuOpen) return "busy";
      if (!sync()) return "off"; fxInit();
      var t = now(), why;
      if (slot === "form") {
        why = C.formToggle(DATA, K, t);
        if (why === "on" || why === "off") { restat(); pose(why === "on" ? DATA.KITS[K.race].form.pose : "formOff"); ST.casts++; if (why === "on" && K.race === "quincy") bowT = t + 9999; return ""; }
        return feedback(why, slot);
      }
      var pl = g.player; why = C.canUse(DATA, K, slot, pl, t); if (why) return feedback(why, slot);
      C.spend(DATA, K, slot, pl, t); ST.casts++;
      if (K.race === "quincy") bowT = t + 2.5;
      exec(slot); return "";
    });
  }
  function feedback(why, slot) {
    var k = DATA.KITS[K.race], a = slot === "form" ? k.form : k.ab[slot], m;
    if (why === "stage") m = TX.needStage + " " + (a.minStage || a.stage) + ": " + k.stages[(a.minStage || a.stage) - 1];
    else if (why === "form") m = TX.needForm + " (" + k.form.name + ")";
    else if (why === "cost") { var c = slot === "form" ? { meter: a.cost } : C.cost(DATA, K, slot); m = TX.cost + " " + (c.meter ? k.meter.name : TX.chakra); }
    else m = TX.cd;
    if (m && now() - (ST.fbT || 0) > 0.8) { ST.fbT = now(); toast(m); }
    return why;
  }
  // pose cue for m276 (rig wiring); harmless when m276 is off
  function pose(id) { try { var A = G.SL2Anim276; if (A && A.playLocal && id) A.playLocal(id); } catch (e) {} }

  /* ------------------------------------------------------------------ rites */
  function quest(key, n) {
    if (!S || !K) return;
    var p = prof(), up = C.feed(DATA, S, K.race, key, n, p && p.level | 0);
    if (up) { K.stage = up.stage; ST.ups++; save(); toast(TX.stageUp + " " + DATA.KITS[K.race].stages[up.stage - 1] + "."); restat(); }
  }
  function hookJournal() {
    var P = G.SL182prov || (G.SL182prov = {}); if (P.k275) return;
    P.k275 = {
      cards: function (p) { if (!on() || !p) return []; var s = C.migrate(DATA, p); return C.cards(DATA, s, race(), p.level | 0); },
      act: function () {}
    };
  }
  var scanT = 0, formAcc = 0;
  function scanKills(dt) {
    if (K && K.form) { formAcc += dt; if (formAcc >= 1) { var w = Math.floor(formAcc); formAcc -= w; quest("formSec", w); } }
    scanT += dt; if (scanT < 0.25) return; scanT = 0;
    var g = game(), E = g && g.enemies, pl = g && g.player; if (!E || !pl || !SEEN) return;
    var t = now();
    for (var i = 0; i < E.length; i++) {
      var e = E[i]; if (!e || !e.dead || SEEN.has(e)) continue; SEEN.add(e);
      var near = e.pos && (e.pos.x - pl.pos.x) * (e.pos.x - pl.pos.x) + (e.pos.z - pl.pos.z) * (e.pos.z - pl.pos.z) < 900;
      var mine = HITAT && HITAT.has(e) && t - HITAT.get(e) < 6;
      if (!near && !mine) continue;
      ST.kills++; C.onHit(DATA, K, t, 1);
      quest("kill", 1); if (K.form) quest("formKill", 1); if (e.isBoss || e.boss === true) quest("boss", 1);
    }
  }

  /* ------------------------------------------------------------------ gear (local + remote models) */
  var GCACHE = {};   // look key -> { T, parts:{ head:[{geo,mat,ro}], ... }, tris }
  function template(T, rc, st, form, lo) {
    var key = rc + st + (form ? 1 : 0) + (lo ? "l" : "");
    var c = GCACHE[key]; if (c && c.T === T) return c;
    var gr = GEO.gear(T, rc, st, form, lo), parts = {};
    ["head", "torso", "armL", "armR", "handL"].forEach(function (k) { if (gr[k]) parts[k] = gr[k].children.map(function (m) { return { geo: m.geometry, mat: m.material, ro: m.renderOrder | 0 }; }); });
    ST.built++; return (GCACHE[key] = { T: T, parts: parts, tris: gr.tris });
  }
  function pivot(model, k) {
    var p = model && model.parts; if (!p) return null;
    if (k === "head") return p.head || null; if (k === "torso") return p.torso || null;
    if (k === "armL") return p.armL && p.armL.el || null; if (k === "armR") return p.armR && p.armR.el || null;
    if (k === "handL") return p.armL && (p.armL.hand || p.armL.el) || null; return null;
  }
  var HAND_Y = -0.3;
  // look = { race, stage, form, bow } (null = take everything off). Returns draw calls added.
  function dress(model, look, lo) {
    if (!model || !model.parts) return 0;
    var T = THREE(); if (!T) return 0;
    var key = look && look.race ? look.race + look.stage + (look.form ? 1 : 0) + (look.bow ? "b" : "") + (lo ? "l" : "") : "";
    var cur = model.__k275; if (cur && cur.key === key) return cur.calls;
    if (cur) { cur.nodes.forEach(function (n) { n.parent && n.parent.remove(n); }); }
    var st = { key: key, nodes: [], calls: 0 }; model.__k275 = st;
    if (!key) return 0;
    var tp = template(T, look.race, look.stage, look.form, lo);
    for (var k in tp.parts) {
      if (k === "handL" && !look.bow) continue;
      var pv = pivot(model, k); if (!pv) continue;
      var grp = new T.Group(); grp.userData.k275 = 1;
      if (k === "handL" && !(model.parts.armL && model.parts.armL.hand)) grp.position.y = HAND_Y;
      if (k === "armL" || k === "armR") grp.position.y = -0.05;
      tp.parts[k].forEach(function (x) { var m = new T.Mesh(x.geo, x.mat); m.renderOrder = x.ro; m.castShadow = false; grp.add(m); st.calls++; });
      pv.add(grp); st.nodes.push(grp);
    }
    if (look.form && !lo) {
      var root = model.root || model.body; if (root) { var M = GEO.mats(T), ag = auraGeo(T), a = new T.Mesh(ag, M.aura[look.race]); a.renderOrder = 1; a.userData.k275 = 1; root.add(a); st.nodes.push(a); st.calls++; }
    }
    return st.calls;
  }
  var AURA = null; function auraGeo(T) { if (!AURA || AURA.T !== T) AURA = { T: T, g: GEO.auraGeo(T) }; return AURA.g; }
  function lookLocal() { if (!on() || !K) return null; return { race: K.race, stage: K.stage, form: K.form, bow: K.race === "quincy" && (K.form || now() < bowT) }; }
  // visual-only effect for a remote's ability (called by m276 when the remote's vx seq changes)
  function remoteFx(look, pos, yaw) {
    if (killed() || !look || !look.race || !pos) return;
    guard("rfx", function () {
      if (!fxInit()) return;
      var a = look.last && look.last !== "form" ? DATA.KITS[look.race].ab[look.last] : null; if (!a) return;
      var o = { x: pos.x, y: (pos.y || 0) + 1.1, z: pos.z }, d = { x: Math.sin(yaw || 0), z: Math.cos(yaw || 0) };
      if (a.kind === "beam" || a.kind === "dash") fxBeam(look.race, o, yaw || 0, a.range, a.kind === "dash" ? 0.5 : a.width);
      else if (a.kind === "cone" || a.kind === "aoe") fxRing(look.race, pos, a.range);
      else if (a.kind === "arrow") fxArrow(look.race, o, d, a.speed, a.range, null);
      else if (a.kind === "volley") { var tg = { x: pos.x + d.x * a.range * 0.6, y: pos.y || 0, z: pos.z + d.z * a.range * 0.6 }; for (var i = 0; i < 4; i++) fxFall(look.race, { x: tg.x + (i - 1.5), y: tg.y, z: tg.z + ((i * 7) % 3 - 1) }); }
    });
  }

  /* ------------------------------------------------------------------ multiplayer: vx.k275 (chained) */
  function hookVx() {
    var prev = G.__slInjVx; if (prev && prev.__k275) return;
    var f = function (s) {
      if (typeof prev === "function") { try { prev(s); } catch (e) {} }
      try { if (s && on() && K) { var v = C.encode(K); if (v) { s.k275 = v; ST.vx++; } } } catch (e) {}
    };
    if (prev) for (var k in prev) if (k.slice(0, 2) === "__") f[k] = prev[k];
    f.__k275 = 1; G.__slInjVx = f;
  }

  /* ------------------------------------------------------------------ input: keys + touch buttons */
  function keymap() { var m = {}, k; for (k in DATA.KEYS) m[k] = DATA.KEYS[k]; try { var o = JSON.parse(lsg("slK275keys") || "null"); if (o) for (k in o) if (m[k] && typeof o[k] === "string") m[k] = o[k]; } catch (e) {} return m; }
  var KM = keymap();
  function typing(e) { var t = e.target, n = t && t.tagName || ""; return n === "INPUT" || n === "TEXTAREA" || n === "SELECT" || (t && t.isContentEditable); }
  function onKey(e) {
    if (e.repeat || !on() || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    var code = (e.shiftKey ? "Shift+" : "") + e.code;
    for (var slot in KM) if (KM[slot] === code) { var s = SL(); if (!s || !s.playing || s.menuOpen) return; e.preventDefault(); e.stopImmediatePropagation(); use(slot); return; }
  }
  G.addEventListener("keydown", onKey, true);
  var CSS = "#k275tb{position:fixed;right:calc(76px + env(safe-area-inset-right));bottom:calc(190px + env(safe-area-inset-bottom));z-index:60;display:grid;grid-template-columns:52px 52px;gap:8px;touch-action:none;user-select:none;-webkit-user-select:none}" +
    "#k275tb button{position:relative;width:52px;height:52px;border-radius:50%;border:2px solid var(--k);background:rgba(6,10,22,.72);color:#f3f7ff;font:700 18px system-ui,sans-serif;padding:0;overflow:hidden;cursor:pointer;touch-action:none}" +
    "#k275tb button.on{background:var(--k);color:#07101c}#k275tb button.lk{opacity:.35}#k275tb i{position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,.55);pointer-events:none}#k275tb s{position:absolute;bottom:2px;right:6px;font:600 9px system-ui;opacity:.7;text-decoration:none}" +
    "#k275m{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom));z-index:60;width:min(220px,40vw);height:6px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden;pointer-events:none}#k275m b{display:block;height:100%;background:var(--k)}" +
    "body.cineOn #k275tb,body.cineOn #k275m{display:none}";
  var HUD = null;
  function hud() {
    if (HUD && HUD.root.parentNode) return HUD;
    if (!D.getElementById("k275css")) { var st = D.createElement("style"); st.setAttribute("id", "k275css"); st.textContent = CSS; D.head.appendChild(st); }
    var root = D.createElement("div"); root.setAttribute("id", "k275tb"); var btn = {};
    DATA.SLOTS.forEach(function (slot) {
      var b = D.createElement("button"); b.setAttribute("type", "button"); b.setAttribute("data-slot", slot);
      var cov = D.createElement("i"), lab = D.createElement("s"); b.appendChild(D.createElement("span")); b.appendChild(cov); b.appendChild(lab);
      b.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); use(slot); });
      b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
      root.appendChild(b); btn[slot] = { b: b, cov: cov, lab: lab, txt: b.firstChild, s: "" };
    });
    var mt = D.createElement("div"); mt.setAttribute("id", "k275m"); var bar = D.createElement("b"); mt.appendChild(bar);
    D.body.appendChild(root); D.body.appendChild(mt);
    return (HUD = { root: root, btn: btn, meter: mt, bar: bar, t: 0, race: "" });
  }
  function hudOff() { if (!HUD) return; try { HUD.root.parentNode && HUD.root.parentNode.removeChild(HUD.root); HUD.meter.parentNode && HUD.meter.parentNode.removeChild(HUD.meter); } catch (e) {} HUD = null; }
  function hudTick(dt) {
    var s = SL(); if (!on() || !K || !s || !s.playing) { hudOff(); return; }
    var H = hud(); H.t += dt; if (H.t < 0.12) return; H.t = 0;
    var k = DATA.KITS[K.race], t = now(), hide = !!s.menuOpen;
    H.root.style.display = hide ? "none" : ""; H.meter.style.display = hide ? "none" : "";
    if (H.race !== K.race) { H.race = K.race; H.root.style.setProperty ? H.root.style.setProperty("--k", k.css) : 0; H.meter.style.setProperty ? H.meter.style.setProperty("--k", k.css) : 0; H.meter.setAttribute("title", k.meter.name); }
    H.bar.style.width = Math.round(100 * K.meter / k.meter.max) + "%";
    DATA.SLOTS.forEach(function (slot) {
      var B = H.btn[slot], a = slot === "form" ? k.form : k.ab[slot], why = C.canUse(DATA, K, slot, game() && game().player, t);
      var nm = slot === "form" ? k.form.names[K.stage - 1] : a.name, icon = a.icon, lk = why === "stage";
      var cd = slot === "form" ? Math.max(0, K.formCd - t) / k.form.cd : Math.max(0, (K.cd[slot] || 0) - t) / a.cd;
      var sig = icon + "|" + (lk ? 1 : 0) + (slot === "form" && K.form ? 1 : 0) + "|" + Math.round(cd * 20) + "|" + (why === "cost" ? 1 : 0);
      if (sig === B.s) return; B.s = sig;
      B.txt.textContent = icon; B.lab.textContent = DATA.KEYLABEL[slot] || "";
      B.b.setAttribute("aria-label", nm + (lk ? " (" + TX.locked + ")" : "")); B.b.setAttribute("title", nm + ": " + a.desc);
      B.b.className = (lk ? "lk" : "") + (slot === "form" && K.form ? " on" : "");
      B.cov.style.height = Math.round(Math.min(1, cd) * 100) + "%"; B.b.style.opacity = why === "cost" && !lk ? ".6" : "";
    });
  }

  /* ------------------------------------------------------------------ frame loop */
  var lastT = 0, raf = 0, installed = false;
  function cleanup() { hudOff(); if (K && K.form) { K.form = false; restat(); } dressLocal(true); LATER.length = 0; if (FX) FX.list.forEach(function (x) { x.busy = false; x.m.visible = false; }); }
  function frame() {
    raf = 0; if (killed()) { try { cleanup(); } catch (e) {} return; }
    var t = now(), dt = lastT ? Math.min(0.1, t - lastT) : 0.016; lastT = t;
    var stop = false;
    guard("frame", function () {
      ST.frames++;
      var s = SL(); if (!on() || !s || !s.playing) { hudOff(); if (K && K.form) { K.form = false; restat(); } dressLocal(true); stop = !on(); return; }
      sync(); if (!K) return;
      if (C.tick(DATA, K, dt, t) === "formEnd") { restat(); pose("formOff"); }
      for (var i = LATER.length - 1; i >= 0; i--) if (t >= LATER[i].at) { var f = LATER[i].f; LATER.splice(i, 1); f(); }
      fxTick(dt); scanKills(dt); hudTick(dt); dressLocal(false);
    });
    if (stop || killed()) return;
    raf = G.requestAnimationFrame ? G.requestAnimationFrame(frame) : 0;
  }
  function dressLocal(off) { var g = game(), m = g && g.player && g.player.model; if (!m) return; dress(m, off ? null : lookLocal(), lite()); }
  function install() {
    if (killed()) { if (!raf) try { cleanup(); } catch (e) {} return; }
    guard("install", function () {
      hookJournal(); hookVx();
      if (!raf && on()) { lastT = 0; raf = G.requestAnimationFrame ? G.requestAnimationFrame(frame) : 0; }
      installed = true;
    });
  }
  var iv = setInterval(install, 1000);
  try { var r4 = R4(); r4 && r4.listen && r4.listen(function () { if (K && K.form) { K.form = false; restat(); } K = null; LATER.length = 0; }); } catch (e) {}
  function shutdown() {
    ST.off = true; try { G.removeEventListener("keydown", onKey, true); } catch (e) {}
    try { cleanup(); } catch (e) {}
  }

  G.SL2Kit275 = {
    VERSION: VERSION, on: on, use: use, state: function () { return K; }, dress: dress, remoteFx: remoteFx, decode: C.decode, look: lookLocal,
    owner: {
      stage: function (n) { if (!owner() || !sync()) return "owner only"; S.st[K.race] = Math.max(1, Math.min(4, n | 0)); K.stage = S.st[K.race]; save(); restat(); return "ok"; },
      meter: function (v) { if (!owner() || !sync()) return "owner only"; K.meter = Math.max(0, Math.min(100, +v || 0)); return "ok"; }
    },
    f8: function () { return { v: VERSION, on: on(), killed: killed(), errs: ST.errs, last: ST.last, race: K && K.race, stage: K && K.stage, form: K && K.form, meter: K && Math.round(K.meter), casts: ST.casts, hits: ST.hits, kills: ST.kills, ups: ST.ups, built: ST.built, fx: ST.fx, vx: ST.vx }; },
    _frame: frame, _install: install, _fxInit: function () { return !!fxInit(); }, _stop: function () { clearInterval(iv); shutdown(); }
  };
})();
