/* sl2eye271.js - SL2 m271: Mirror Eye progression runtime (Hiiro clan). Classic script, loads after the m270 block.
   UPGRADES the existing eye line instead of adding a second one:
     - eye134 (up134) names and art families, eyeawk (up116) owns the awakening animation, sound and camera;
     - the game's own eye toggle (Toggle eyes, KeyO / the touch eye button) and the game's "Mirror copy 1-4" keys;
     - the game's chakra (player.chakra / maxChakra), damage pipeline (powers.preHit / postHit), block / dodge states;
     - combat136 sparks and sounds, the Quest Journal (qj182 provider "e271", Clan Quests), mastery numbers per stage.
   Gate: SL2 switch (SL2Gfx269.open(), same as m269/m270). With SL2 closed nothing here runs and nothing is changed.
   Kill switch: localStorage.slM271 = "0" or window.__slM271 = false (also m269's master slM269 = "0").
   Parts: localStorage.slM271_<names|look|combat|copy|ui|quest|sync> = "0". Every part turns itself off after 3 errors
   (F8 shows which). Hot path (every frame) allocates nothing: all vectors, arrays and records are made once. */
(function (G) {
  "use strict";
  if (G.SL2Eye271) return;
  var D = G.SL2Eye271Data, C = G.SL2Eye271Core, DR = G.SL2Eye271Draw;
  if (!D || !C) return;
  var VERSION = "m271-eye-1+m272";
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function now() { return (G.performance && G.performance.now ? G.performance.now() : Date.now()) / 1000; }
  function killed() { return G.__slM271 === false || lsg("slM271") === "0" || G.__slM269 === false || lsg("slM269") === "0"; }
  function open() { if (killed()) return false; var X = G.SL2Gfx269; if (X && typeof X.open === "function") return !!X.open(); try { var s = G.__slServer; return !!(s && s.sl2Open === true); } catch (e) { return false; } }

  /* ------------------------------------------------------------------ parts + auto-disable */
  var PARTS = { names: 0, look: 0, combat: 0, copy: 0, ui: 0, quest: 0, sync: 0 }, OFFP = {}, LAST_ERR = {};
  function partOn(p) { return !OFFP[p] && lsg("slM271_" + p) !== "0"; }
  function fail(p, e) { PARTS[p] = (PARTS[p] | 0) + 1; LAST_ERR[p] = String(e && e.message || e).slice(0, 120); if (PARTS[p] >= 3 && !OFFP[p]) { OFFP[p] = 1; try { console.warn("m271: part '" + p + "' turned itself off after 3 errors:", LAST_ERR[p]); } catch (x) {} if (p === "look") dropLook(); if (p === "names") restoreNames(); } }
  function guard(p, f) { if (!partOn(p)) return undefined; try { return f(); } catch (e) { fail(p, e); return undefined; } }
  // hot-path variant: no closure per call (named function + two arguments)
  function guard2(p, f, a, b) { if (!partOn(p)) return undefined; try { return f(a, b); } catch (e) { fail(p, e); return undefined; } }

  /* ------------------------------------------------------------------ game access */
  function SL() { return G.SL || null; }
  function game() { var s = SL(); return s && s.game || null; }
  function prof() { var g = game(); return g && g.profile || (SL() && SL().profile) || null; }
  function FX() { var X = G.SL2Fix272; try { return X && X.on && X.on() ? X : null; } catch (e) { return null; } }  /* m272 */
  function ctx() { try { var f = G.__SL2cctx; return typeof f === "function" ? f() || {} : {}; } catch (e) { return {}; } }
  function isHiiro(p) { return !!p && (p.clan === "uchiha" || (p.powers && p.powers.eyes && (p.powers.eyes.sharingan | 0) > 0)); }
  function toast(text, kind) { try { var b = ctx().bus; if (b && b.emit) b.emit("toast", { text: text, kind: kind || "" }); } catch (e) {} }
  var CHK = { chakra: 0, maxChakra: 100 };          // reused stats record for the core
  function readChakra() { var g = game(), pl = g && g.player; var src = pl && typeof pl.chakra === "number" ? pl : pl && pl.stats || null; if (!src) return false; CHK.chakra = +src.chakra || 0; CHK.maxChakra = +src.maxChakra || 100; return src; }
  function writeChakra(src) { if (src && typeof src.chakra === "number") src.chakra = Math.max(0, CHK.chakra); }

  /* ------------------------------------------------------------------ state */
  var S = null, P = null, E = C.makeEye(), lastForced = "", seed = "";
  var TARGETS = new WeakMap();                       // enemy / remote player -> illusion record (core makeTarget)
  function tgt(e) { var T = TARGETS.get(e); if (!T) { T = C.makeTarget(); TARGETS.set(e, T); } return T; }
  var SELF_T = C.makeTarget();                       // illusions on the local player
  function ensureSave() {
    var p = prof(); if (!p) return null;
    if (p !== P) { P = p; seed = String(p.name || p.id || "save"); S = C.migrate(p, seed); E = C.makeEye(); }
    return S;
  }
  function ready() { return open() && !!ensureSave() && isHiiro(P); }

  /* ------------------------------------------------------------------ names (game tables + key labels), undoable */
  var undo = [];
  function setF(o, k, v) { if (!o || typeof o !== "object" || v == null || o[k] === v) return; undo.push([o, k, Object.prototype.hasOwnProperty.call(o, k), o[k]]); o[k] = v; }
  function applyNames() {
    var H = G.__SL134hook, T = H && H.tables && H.tables(), X = D.GAME_TEXT;
    if (T) {
      (T.EVOS || []).forEach(function (e) { var r = e && X.evo[e.id]; if (r) { setF(e, "name", r.name); setF(e, "fx", r.fx); } });
      var J = T.JUTSU || {}; Object.keys(X.jutsu).forEach(function (k) { var e = J[k], r = X.jutsu[k]; if (!e) return; setF(e, "name", r.name); if (r.desc && e.desc != null) setF(e, "desc", r.desc); });
      var CL = T.CLANS || null; if (CL) Object.keys(X.clan).forEach(function (k) { var e = CL[k], r = X.clan[k]; if (!e) return; setF(e, "name", r.name); if (typeof e.abilities === "string") setF(e, "abilities", r.abilities); });
      var DJ = T.DOJUTSU || {}; [["sharingan", D.NAMES.eye], ["mangekyo", D.NAMES.aw], ["eternal", D.NAMES.et]].forEach(function (x) { var e = DJ[x[0]]; if (e) { setF(e, "name", x[1]); if (e.shortName != null) setF(e, "shortName", x[1]); if (Array.isArray(e.stageNames)) { var n = e.stageNames.slice(); if (x[0] === "sharingan") { n[0] = D.NAMES.s1; n[1] = D.NAMES.s2; n[2] = D.NAMES.s3; } setF(e, "stageNames", n); } } });
    }
    if (T) { var DJ2 = T.DOJUTSU || {}; Object.keys(X.dojutsu).forEach(function (k) { if (DJ2[k] && DJ2[k].desc != null) setF(DJ2[k], "desc", X.dojutsu[k].desc); }); }
    var M = H && H.mods || {};
    if (M.dojutsu2 && M.dojutsu2.NAMES) Object.keys(X.dojutsu).forEach(function (k) { if (M.dojutsu2.NAMES[k] != null) setF(M.dojutsu2.NAMES, k, X.dojutsu[k].name); });
    if (M.eyecat && M.eyecat.STATIC) Object.keys(X.dojutsu).forEach(function (k) { var e = M.eyecat.STATIC[k]; if (e) { setF(e, "name", X.dojutsu[k].name); if (e.desc != null) setF(e, "desc", X.dojutsu[k].desc); } });
    var U = G.__SL134data, Y = X.up134;
    if (U) {
      if (U.STAGE_NAMES) Object.keys(Y.stageLabels).forEach(function (k) { setF(U.STAGE_NAMES, k, Y.stageLabels[k]); });
      (U.STAGES || []).forEach(function (r) { if (Y.stageLabels[r.id]) { setF(r, "label", Y.stageLabels[r.id]); setF(r, "desc", Y.stageDesc[r.id]); } });
      var GR = U.GAME_RENAME; if (GR) { Object.keys(Y.sa).forEach(function (k) { if (GR.sa) setF(GR.sa, k, Y.sa[k]); }); Object.keys(X.dojutsu).forEach(function (k) { if (GR.pt && GR.pt[k]) setF(GR.pt[k], "desc", X.dojutsu[k].desc); });
        ["tsukuyomi", "kotoamatsukami"].forEach(function (k) { if (GR.jutsu && GR.jutsu[k]) setF(GR.jutsu[k], "desc", X.jutsu[k].desc); }); if (GR.clan && GR.clan.uchiha) setF(GR.clan.uchiha, "abilities", X.clan.uchiha.abilities); }
      if (U.EVO_FX) Object.keys(Y.evoFx).forEach(function (k) { setF(U.EVO_FX, k, Y.evoFx[k]); });
      if (U.EXTRA_REQ) Object.keys(Y.req).forEach(function (k) { (U.EXTRA_REQ[k] || []).forEach(function (row, i) { if (Y.req[k][i]) setF(row, "txt", Y.req[k][i]); }); });
      if (U.PASSIVES && U.PASSIVES.mirror) setF(U.PASSIVES.mirror, "desc", Y.mirror);
      if (U.NPC_LINES) Object.keys(Y.npc).forEach(function (k) { setF(U.NPC_LINES, k, Y.npc[k]); });
    }
    if (LBL) Object.keys(D.GAME_TEXT.labels).forEach(function (k) { if (LBL[k] != null) setF(LBL, k, D.GAME_TEXT.labels[k]); });
  }
  function restoreNames() { for (var i = undo.length - 1; i >= 0; i--) { var u = undo[i]; if (u[2]) u[0][u[1]] = u[3]; else delete u[0][u[1]]; } undo.length = 0; }
  var LBL = null;
  function hookLabels() {
    var R = G.slSettingsRows; if (!R || typeof R.add !== "function" || R.__m271) return; R.__m271 = 1;
    // the settings page hands its helpers to every row; EXTRA_LABELS is where "Mirror copy 1-4" are named
    R.add("game", function (d) { try { if (d && d.EXTRA_LABELS && open() && partOn("names")) { LBL = d.EXTRA_LABELS; applyNames(); } } catch (e) { fail("names", e); } return null; });
  }

  /* ------------------------------------------------------------------ the eye on the 3D model (texture swap) */
  var TEX = new Map(), LOOK = new Map();             // look key -> texture ; powers -> per-player look record
  function T3() { return ctx().T3 || null; }
  function lowTier() { try { var s = SL(); return s && (s.isTouch || s.perfLevel === "low") || (G.SL2Device270 && G.SL2Device270.tier && G.SL2Device270.tier() === "low"); } catch (e) { return false; } }
  function texFor(stage, pat, side, sd, strainBucket) {
    var key = stage + "|" + (pat || "-") + "|" + side + "|" + (stage === "aw" || stage === "et" ? sd : "") + "|" + strainBucket;
    var t = TEX.get(key); if (t) return t;
    var T = T3(); if (!T || !T.CanvasTexture || typeof document === "undefined") return null;
    var px = lowTier() ? 64 : 128, cv = document.createElement("canvas"); cv.width = cv.height = px;
    var c = cv.getContext("2d"); DR.drawEye(c, px / 2, px / 2, px * .47, { stage: stage, pat: pat, side: side, seed: sd, halo: false }, 0, { spin: false, strain: strainBucket / 4, quality: px < 100 ? "low" : "high", glow: 0 });
    t = new T.CanvasTexture(cv); if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true;
    if (TEX.size > 24) { var first = TEX.keys().next().value; try { TEX.get(first).dispose(); } catch (e) {} TEX.delete(first); }
    TEX.set(key, t); return t;
  }
  function groupsOf(ov) { var out = LOOKBUF; out.length = 0; if (!ov || !ov.children) return out; for (var i = 0; i < ov.children.length; i++) { var c = ov.children[i]; if (c && c.isGroup && !c.userData.awkX && !c.userData.m271) out.push(c); } return out; }
  var LOOKBUF = [], PATI = {}; D.AW_PATTERNS.forEach(function (p, i) { PATI[p.id] = i + 1; });
  function lookRec(pw) { var L = LOOK.get(pw); if (!L) { L = { ov: null, discs: [null, null], hid: [[], []], key: [-1, -1], a: 0, rot: 0, played: false }; LOOK.set(pw, L); } return L; }
  function makeDisc(g) {
    var X1 = FX(), iris = X1 && X1.irisOf ? X1.irisOf(g) : g.children[0]; if (!iris || !iris.isMesh || !iris.geometry) return null;
    var M = iris.material && iris.material.constructor; if (!M) return null;
    var m = new M({ transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    var d = new iris.constructor(iris.geometry, m);  // shares the iris geometry: same shape and size on every model, nothing to dispose
    d.userData.m271 = 1; d.position.copy(iris.position); d.position.z += .0009; d.scale.copy(iris.scale); d.renderOrder = (iris.renderOrder | 0) + 2; d.visible = false;
    g.add(d); return d;
  }
  /* look = { stage, on(0/1), a (0..1), pat, L, R, et, strain 0..1 } ; called every frame for the local and remote players */
  function applyLook(pw, look, dt) {
    var L = lookRec(pw), ov = pw.overlay || null;
    if (ov !== L.ov) { clearLook(L); L.ov = ov; }
    var gs = groupsOf(ov); if (!gs.length) return;
    var a = look.a, sb = Math.min(4, Math.floor((look.strain || 0) * 5));
    L.rot += dt * (look.stage === "et" ? .45 : look.stage === "aw" ? .7 : 1);
    for (var i = 0; i < 2 && i < gs.length; i++) {
      var g = gs[i], d = L.discs[i];
      if (!d || d.parent !== g) { d = L.discs[i] = makeDisc(g); L.key[i] = -1; if (!d) continue; }
      var side = i ? "R" : "L", key = (C.idx(look.stage) + 1) * 10000 + i * 1000 + (PATI[look.pat] | 0) * 10 + sb;   // number: no string per frame
      if (L.key[i] !== key) { var tx = texFor(look.stage, look.pat, side, seedFor(pw), sb); if (tx) { d.material.map = tx; d.material.needsUpdate = true; L.key[i] = key; } }
      d.visible = a > .01; d.material.opacity = a; d.rotation.z = (i ? -1 : 1) * L.rot;
      // the game's own pattern pieces hide only once the facet eye fully covers them (eyeawk's timeline runs first)
      var hide = a >= .999, H = L.hid[i];
      if (hide && !H.length) { for (var k = 1; k < g.children.length; k++) { var q = g.children[k]; if (q !== d && q.isMesh && q.visible && !q.userData.awkX) { q.visible = false; H.push(q); } } }
      else if (!hide && H.length) { for (var j = 0; j < H.length; j++) H[j].visible = true; H.length = 0; }
    }
  }
  function seedFor(pw) { try { var g = game(); if (g && g.powers === pw) return S && S.seed || "save"; return String(pw.p && (pw.p.name || pw.p.id) || "remote"); } catch (e) { return "save"; } }
  function clearLook(L) {
    for (var i = 0; i < 2; i++) { var d = L.discs[i]; if (d) { try { d.parent && d.parent.remove(d); d.material.dispose(); } catch (e) {} L.discs[i] = null; } var H = L.hid[i]; for (var j = 0; j < H.length; j++) H[j].visible = true; H.length = 0; L.key[i] = -1; }
  }
  function dropLook() { LOOK.forEach(function (L) { clearLook(L); }); LOOK.clear(); TEX.forEach(function (t) { try { t.dispose(); } catch (e) {} }); TEX.clear(); }
  var LOCAL_LOOK = { stage: null, on: 0, a: 0, pat: null, L: null, R: null, et: false, strain: 0 };
  var REMOTE_LOOK = { stage: null, on: 0, a: 0, pat: null, L: null, R: null, et: false, strain: 0 };

  /* ------------------------------------------------------------------ activation (the game's own toggle) */
  function onToggleAsk(pw, orig, args) {
    // called instead of the game's "eyes" action while m271 runs for a Hiiro player; same rules as the server
    var p = pw.p, want = !(p && p.eyesOn === true), src = readChakra(), why = C.setOn(E, S, want, now(), CHK.chakra / Math.max(1, CHK.maxChakra) * 100);
    if (why && why !== "wait") { toast(why === "cooldown" ? D.NAMES.eyeShort + " is resting (" + Math.ceil(E.cool) + " s)" : why === "chakra" ? "Not enough chakra to open the " + D.NAMES.eyeShort : why === "blind" ? "Your eyes need rest (" + Math.ceil(E.blind) + " s)" : why === "locked" ? "Finish \u201c" + D.QUESTS.q1.name + "\u201d to wake the " + D.NAMES.eyeShort : why, "warn"); return false; }
    if (why === "wait") return false;
    var r = orig.apply(pw, args);
    E.on = !!(p && p.eyesOn === true);
    if (E.on) sendState("toggle"); else sendState("toggle");
    return r;
  }
  function forceOff(code) {
    var p = P; if (!p) return; p.eyesOn = false; p.eyesOff = true; lastForced = code; if (S) S.__rite = 0;
    toast(code === 1 ? D.NAMES.eyeShort + " closed: out of chakra" : code === 2 ? D.NAMES.eyeShort + " closed: it needs a short rest (" + D.ACT.cooldownAfterMax + " s)" : "Ocular strain: your eyes close for " + D.ACT.blindT + " s", "warn");
    sendState("forced");
  }

  /* ------------------------------------------------------------------ per frame (from eyeawk's per-frame hook) */
  var lastLocalT = 0, acc = { xp: 0, m: 0, t: 0 };
  function frameLocal(pw, dt) {
    if (!ready()) { if (LOOK.has(pw)) clearLook(lookRec(pw)); return; }
    var p = pw.p, eyesOn = !!(p && p.eyesOn === true);
    if (eyesOn !== E.on) { E.on = eyesOn; if (eyesOn) { E.onT = 0; } }      // loaded with the eye on, or another system toggled it
    var src = readChakra();
    if (src) { var code = C.tick(E, S, dt, CHK); writeChakra(src); if (code) forceOff(code); }
    // passive eye xp + mastery while open (capped per minute in the data)
    if (E.on) { acc.t += dt; if (acc.t >= 1) { acc.t -= 1; C.gainXp(S, D.EYE_XP.perSecOn); C.gainMastery(S, S.stage === "aw" || S.stage === "et" ? (S.aw ? S.aw.L : S.stage) : S.stage, D.MASTERY.perSecOn); if (S.stage === "aw" && S.aw) C.gainMastery(S, S.aw.R, D.MASTERY.perSecOn); questMeters(); } }
    // strain rite (q5): peak past 90, then rest to 0 without a forced close
    if (S.q.q5) { if (E.strain >= 90) S.__rite = 1; if (S.__rite === 1 && E.strain <= 0 && !E.on) { S.__rite = 0; quest({ k: "strainrite", n: 1 }); } }
    guard2("look", lookStep, pw, dt);
    guard2("combat", combatStep, dt, 0);
    guard2("ui", touchButtons, 0, 0);
  }
  function lookStep(pw, dt) {
    LOCAL_LOOK.stage = S.stage; LOCAL_LOOK.a = E.a; LOCAL_LOOK.pat = S.aw ? S.aw.pat : null; LOCAL_LOOK.et = S.et; LOCAL_LOOK.strain = Math.min(1, E.strain / 100);
    if (E.a > 0 || LOOK.has(pw)) applyLook(pw, LOCAL_LOOK, dt);
    var L = LOOK.get(pw); if (!L) return;
    if (E.on && E.a >= 1 && !L.played) { L.played = true; chime(); } else if (!E.on) L.played = false;
  }
  function combatStep(dt) { stepReads(dt); if (E.parryT > -1) C.parryExpire(E, now()); }
  function frameRemote(pw, dt) { guard2("sync", remoteStep, pw, dt); }
  function remoteStep(pw, dt) {
    {
      var X4 = FX(); if (X4 && pw.p && typeof pw.p.sl271look !== "string") { var lk = X4.remoteLook(pw); if (lk) pw.p.sl271look = lk; }  /* m272 */
      var str = pw.p && pw.p.sl271look; if (typeof str !== "string") { if (LOOK.has(pw)) { clearLook(LOOK.get(pw)); LOOK.delete(pw); } return; }
      if (!C.decode(str, REMOTE_LOOK)) return;
      var L = lookRec(pw), target = REMOTE_LOOK.on ? 1 : 0; L.a += (target - L.a) * Math.min(1, dt / .3); REMOTE_LOOK.a = L.a;
      if (REMOTE_LOOK.stage) applyLook(pw, REMOTE_LOOK, dt);
    }
  }
  function chime() { try { var T = G.__slSynth; if (!T || !T.tone) return; var k = C.idx(S.stage); T.tone("sine", 1180 + 90 * k, 1240 + 90 * k, .18, .05); T.tone("triangle", 2360, 2300, .12, .025, .06); } catch (e) {} }

  /* ------------------------------------------------------------------ stage 1-2 reads: path trail, attack flash, combo read (pooled sprites) */
  var MARKS = [], MARK_CAP = 8, markN = 0, pathT = 0;
  function markPool() {
    if (MARKS.length) return MARKS; var T = T3(), g = game(); if (!T || !T.Sprite || !g || !g.scene) return MARKS;
    for (var i = 0; i < MARK_CAP; i++) { var m = new T.Sprite(new T.SpriteMaterial({ color: 0xff2236, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); m.visible = false; m.scale.set(.35, .35, .35); m.userData.m271 = 1; g.scene.add(m); MARKS.push({ s: m, life: 0, t: 0 }); }
    return MARKS;
  }
  function mark(x, y, z, life, col, size) { var M = markPool(); if (!M.length) return; var it = M[markN++ % M.length]; it.s.position.set(x, y, z); it.s.material.color.setHex(col); it.s.scale.set(size, size, size); it.s.visible = true; it.life = life; it.t = 0; }
  function stepReads(dt) {
    var M = MARKS; for (var i = 0; i < M.length; i++) { var it = M[i]; if (!it.s.visible) continue; it.t += dt; var k = it.t / it.life; if (k >= 1) { it.s.visible = false; continue; } it.s.material.opacity = .75 * (1 - k); }
    if (!E.on || !S.stage) return;
    var g = game(), pl = g && g.player; if (!pl || !g.enemies) return;
    var best = null, bd = 1e9, s1 = C.idx(S.stage) >= 0, s2 = C.idx(S.stage) >= 1;
    for (var j = 0; j < g.enemies.length; j++) {
      var e = g.enemies[j]; if (!e || e.dead || !e.pos) continue;
      var dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, dd = dx * dx + dz * dz;
      if (dd < bd) { bd = dd; best = e; }
      // Strike Reading: windup start flashes white (heavy earlier with Deep Reading)
      var st = e.state; if (s1 && dd < 144 && (st === "windup" || st === "attack") && e.__m271st !== st && st === "windup") mark(e.pos.x, (e.pos.y || 0) + 2.1, e.pos.z, s2 ? .55 : .4, 0xffffff, s2 && e.isBoss ? .55 : .4);
      e.__m271st = st;
      if (e.__m271px === undefined) { e.__m271px = e.pos.x; e.__m271pz = e.pos.z; }
      e.__m271vx = (e.pos.x - e.__m271px) / Math.max(dt, 1e-3); e.__m271vz = (e.pos.z - e.__m271pz) / Math.max(dt, 1e-3); e.__m271px = e.pos.x; e.__m271pz = e.pos.z;
      // illusion indicator on foes under a Mirage Art
      var T = TARGETS.get(e); if (T && C.illusionActive(T, now()) && (Math.random() < dt * 6)) mark(e.pos.x, (e.pos.y || 0) + 1.2, e.pos.z, .3, 0xff2236, .6);
    }
    // Trace Sight: every 2.5 s the nearest foe's next 0.6 s path (3 dots)
    pathT += dt; var A = C.getAb("s1_path");
    if (best && pathT >= A.every && bd < A.range * A.range) { pathT = 0; for (var s = 1; s <= 3; s++) { var tt = A.dur * s / 3; mark(best.pos.x + best.__m271vx * tt, (best.pos.y || 0) + .15, best.pos.z + best.__m271vz * tt, A.dur + .2, 0xff4a5a, .28); } }
  }

  /* ------------------------------------------------------------------ combat hooks (powers.preHit / postHit / action) */
  function preHit(pw, e, t, orig) {
    var g = game(), pl = g && g.player, tn = now();
    if (ready() && pl && e === pl && t && t.from && t.from !== pl) {
      var r = guard("combat", function () {
        var src = readChakra(); if (!src) return null;
        var res = C.parryCheck(E, S, tn, CHK, CHK.maxChakra); writeChakra(src);
        if (res === "parry") {
          var vsP = !!(t.from.isPlayer || t.from.remote), A = C.getAb("s2_parry");
          try { t.from.stunT = Math.max(+t.from.stunT || 0, A.stagger * (vsP ? A.pvp : 1)); if (typeof t.from.setState === "function" && !t.from.isBoss) t.from.setState("hurt"); } catch (x) {}
          try { var F = G.__slC136; F && F.fx && F.fx.sparkBurst && F.fx.sparkBurst({ x: pl.pos.x, y: (pl.pos.y || 0) + 1.2, z: pl.pos.z }, { x: 0, y: 1, z: 0 }, 14, { colors: [0xffffff, 0xff2236], flash: 1.1 }); F && F.play && F.play("clash"); } catch (x) {}
          C.gainXp(S, D.EYE_XP.perParry); quest({ k: "parry", n: 1 }); questMeters(); return "Mirror Parry";
        }
        // Glass Step: a dodge that started just before this hit gets longer evade time
        if (String(pl.state || "") === "dodge" && pl.__m271dodgeAt != null) {
          var mul = C.dodgeMul(E, S, pl.__m271dodgeAt, tn, CHK, CHK.maxChakra, !!(t.from.isPlayer || t.from.remote)); writeChakra(src);
          if (mul > 1) { pl.invulnT = Math.max(+pl.invulnT || 0, .2 * (mul - 1) + .05); pl.__m271dodgeAt = null; C.gainXp(S, D.EYE_XP.perDodge); quest({ k: "dodge", n: 1 }); mark(pl.pos.x, (pl.pos.y || 0) + 1, pl.pos.z, .35, 0xbfe6ff, .9); }
        }
        // a hit wakes the player from a Mirage Art (after the first 0.4 s)
        if (C.illusionActive(SELF_T, tn)) C.breakIllusion(SELF_T, tn, "hit");
        return null;
      });
      if (r) return r;
    }
    // copy: a technique cast at / near the player while the eye is on
    if (ready() && pl && t && t.from && t.from !== pl && (t.kind === "jutsu" || t.kind === "proj")) guard("copy", function () {
      var id = t.jutsu || t.id || t.tech || (t.kind === "proj" ? "shuriken" : null), J = jutsuTable(), j = id && J[id];
      var dx = (t.from.pos ? t.from.pos.x : pl.pos.x) - pl.pos.x, dz = (t.from.pos ? t.from.pos.z : pl.pos.z) - pl.pos.z;
      if (j && C.seen(E, j, Math.sqrt(dx * dx + dz * dz), tn)) toast(D.NAMES.copy + ": " + j.name + " can be mirrored (" + keyLabel("eyec1") + ")", "good");
    });
    // Counter Glint: hits right after the player's own block / dodge
    if (ready() && pl && t && t.from === pl && E.on && pl.__m271ctrAt != null && tn - pl.__m271ctrAt < .5 + C.getAb("s1_counter").win) guard("combat", function () { t.dmg = (+t.dmg || 0) * (1 + C.counterBonus(E, S, !!(e.isPlayer || e.remote))); pl.__m271ctrAt = null; });
    return orig ? orig.call(pw, e, t) : null;
  }
  function postHit(pw, e, t, res, orig) {
    var r = orig ? orig.call(pw, e, t, res) : undefined;
    if (!ready()) return r;
    guard("quest", function () {
      var g = game(), pl = g && g.player; if (!pl || !t || t.from !== pl || !e || !e.dead || e.__m271dead) return; e.__m271dead = 1;
      C.gainXp(S, e.isBoss ? D.EYE_XP.perBoss : D.EYE_XP.perKill);
      if (E.on) C.gainMastery(S, S.stage === "aw" && S.aw ? S.aw.L : S.stage, D.MASTERY.perKill);
      quest({ k: "kill", n: 1, eye: E.on });
      if (e.isBoss) {
        quest({ k: "bosskill", n: 1, eye: E.on }); trialEvent("boss");
        if (E.on && S.stage === "aw") { S.echo++; if (S.q.q4) S.lore.fallen_mirror = Math.min(3, (S.lore.fallen_mirror | 0) + 1), quest({ k: "lore", id: "fallen_mirror", n: 1 }); }
        if (E.on && (S.stage === "aw") && S.q.q5) { var tn = now(); if (tn - (S.__tab || -1e9) > 600) { S.__tab = tn; S.lore.mirror_tablet = Math.min(5, (S.lore.mirror_tablet | 0) + 1); quest({ k: "lore", id: "mirror_tablet", n: 1 }); toast("A Mirror Tablet fragment (" + S.lore.mirror_tablet + "/5)", "good"); } }
        if (E.on && S.stage === "s3" && S.q.q4 && !(S.lore.fallen_mirror >= 3)) { S.lore.fallen_mirror = (S.lore.fallen_mirror | 0) + 1; quest({ k: "lore", id: "fallen_mirror", n: 1 }); toast("A page of the Fallen Mirror journal (" + S.lore.fallen_mirror + "/3)", "good"); }
      }
      trialEvent("kill");
      questMeters();
    });
    return r;
  }
  function onAction(pw, name, orig, args) {
    if (!ready()) return orig.apply(pw, args);
    if (name === "eyes") { var v = guard("combat", function () { return onToggleAsk(pw, orig, args); }); return v === undefined ? orig.apply(pw, args) : v; }
    var m = /^eyec([1-4])$/.exec(name);
    if (m && C.idx(S.stage) >= 1 && partOn("copy")) {
      var slot = +m[1] - 1, done = guard("copy", function () {
        var src = readChakra(), tn = now(), J = jutsuTable();
        if (S.slots[slot] && E.lastSeen.id == null) return castMirror(slot);              // the slot holds a technique: cast it
        var r = C.copyInto(E, S, slot, tn, CHK, CHK.maxChakra, J); writeChakra(src);
        if (typeof r === "number") { C.gainXp(S, D.EYE_XP.perCopy); quest({ k: "copy", n: 1 }); toast(D.NAMES.copy + " " + (slot + 1) + ": " + J[S.slots[slot]].name, "good"); sendCopy(slot); return true; }
        if (r === "nothing" && S.slots[slot]) return castMirror(slot);
        if (r !== "nothing") toast(D.NAMES.copy + ": " + r, "warn"); return true;
      });
      if (done !== undefined) return done;
    }
    return orig.apply(pw, args);
  }
  function castMirror(slot) {
    var mc = C.mirrorCast(S, slot, jutsuTable()); if (!mc) return false;
    var g = game(), pl = g && g.player;
    var X2 = FX(); if (X2 && pl) { var r2 = X2.castCopy(pl, mc.id); if (r2 !== undefined) return r2; }  /* m272 */
    // cast through the game's own jutsu path so cost, cooldown and damage are the normal ones; flagged as mirrored
    var fns = ["castJutsu", "useJutsu", "cast"]; for (var i = 0; i < fns.length; i++) { var f = pl && pl[fns[i]]; if (typeof f === "function") { try { var r = f.call(pl, mc.id, { mirror: true, owned: false }); return r !== false; } catch (e) { fail("copy", e); return false; } } }
    toast(D.NAMES.copy + ": casting needs the game hook (see NOTES)", "warn"); return false;
  }
  function jutsuTable() { var H = G.__SL134hook, T = H && H.tables && H.tables(); return T && T.JUTSU || ctx().JUTSU || {}; }
  function keyLabel(k) { try { var s = SL(), keys = s && s.settings && s.settings.keys || {}; return String(keys[k] || ({ eyec1: "Shift+5" })[k] || k).replace("Key", "").replace("Digit", ""); } catch (e) { return k; } }

  /* Mirage Arts and shard powers: the up134 eye-ability keys (; and ') and Shift+; for Echo Phantom; touch buttons */
  function castActive(slotKey) {
    if (!ready() || !E.on) return false;
    var id = null, si = C.idx(S.stage);
    if (si >= 3 && S.aw) id = slotKey === "eyeL" ? S.aw.L : slotKey === "eyeR" ? S.aw.R : "s3_echo";
    else if (si >= 2) id = slotKey === "eyeL" ? "s3_snare" : slotKey === "eyeR" ? "s3_veil" : "s3_echo";
    if (!id) return false;
    return guard("combat", function () {
      var src = readChakra(), tn = now(), why = C.canUse(E, S, id, CHK.chakra, CHK.maxChakra, tn);
      if (why) { if (why !== "passive") toast(C.getAb(id).name + ": " + why, "warn"); return false; }
      var g = game(), pl = g && g.player, a = C.getAb(id), tgtE = nearestFoe(a.range || 14);
      if (a.illusion && !tgtE && !a.aoe) { toast(a.name + ": no target in range", "warn"); return false; }
      CHK.chakra -= C.spend(E, S, id, CHK.maxChakra, tn); writeChakra(src);
      if (a.illusion) { var vsP = !!(tgtE && (tgtE.isPlayer || tgtE.remote)), n = C.numbers(S, id, vsP), d = applyMirage(tgtE, id, n.dur * (tgtE && tgtE.isBoss && a.boss ? a.boss : 1), tn); C.gainXp(S, D.EYE_XP.perIllusion); if (d > 0) quest({ k: "illusion", n: 1 }); else toast(a.name + ": they shrug it off (resisting)", "warn"); }
      else shardPower(a, tgtE, pl);
      sendUse(id);
      return true;
    });
  }
  function nearestFoe(range) { var g = game(), pl = g && g.player, b = null, bd = range * range; if (!pl || !g.enemies) return null; for (var i = 0; i < g.enemies.length; i++) { var e = g.enemies[i]; if (!e || e.dead || !e.pos) continue; var dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = e; } } return b; }
  function applyMirage(e, id, dur, tn) {
    if (!e) return 0; var X3 = FX(); if (X3) { var r3 = X3.mirage(e, id, dur, tn, { tgt: tgt, C: C, mark: mark }); if (r3 !== undefined) return r3; }  /* m272 */
    var T = tgt(e), d = C.applyIllusion(T, id, dur, "self", tn); if (d <= 0) return 0;
    // effects never block attacking, blocking or dodging: snare slows, veil / echo delay the next attack
    if (id === "s3_snare" || id === "aw_echodecree") { if (typeof e.speed === "number") { var sp = e.speed; e.speed = sp * (1 - .4); setTimeout(function () { if (e.speed === sp * .6) e.speed = sp; }, d * 1000); } }
    else if (id === "aw_decree" || id === "aw_dream" || id === "aw_dreamecho") { if (typeof e.speed === "number") { var sp2 = e.speed, k2 = id === "aw_decree" ? .3 : .5; e.speed = sp2 * k2; setTimeout(function () { if (e.speed === sp2 * k2) e.speed = sp2; }, d * 1000); } if (id === "aw_decree") e.atkCD = Math.max(+e.atkCD || 0, d * .5); }
    else { e.atkCD = Math.max(+e.atkCD || 0, d); }
    mark(e.pos.x, (e.pos.y || 0) + 1.3, e.pos.z, d, 0xff2236, 1.1);
    return d;
  }
  function shardPower(a, e, pl) {
    var ot = ctx().applyHit, g = game();
    if (a.dmg && e && typeof ot === "function") ot(g, e, { dmg: a.dmg * (1 + .02 * (CHK.maxChakra / 100)), from: pl, kind: "jutsu", knock: 4, eye271: a.id });
    if (a.id === "aw_hollow" || a.id === "aw_arm") pl.invulnT = Math.max(+pl.invulnT || 0, a.dur);
    if (a.id === "aw_oath") { var src = readChakra(); if (src) { src.chakra = Math.min(CHK.maxChakra, CHK.chakra + CHK.maxChakra * a.heal); } E.strain = Math.max(0, E.strain - 30); }
    if (a.id === "aw_mark" && e) e.__m271mark = now() + a.dur;
  }
  /* Mirage Break: tap block while a Mirage Art is on you */
  function onBlockPress() {
    if (!ready() || !E.on) return;
    guard("combat", function () {
      var tn = now(), g = game(), pl = g && g.player; if (pl) pl.__m271ctrAt = tn;
      if (C.idx(S.stage) >= 2 && C.illusionActive(SELF_T, tn)) {
        var src = readChakra(), why = C.canUse(E, S, "s3_break", CHK.chakra, CHK.maxChakra, tn); if (why) return;
        CHK.chakra -= C.spend(E, S, "s3_break", CHK.maxChakra, tn); writeChakra(src);
        var back = C.breakIllusion(SELF_T, tn, "break"); S.stats.breaks++; C.gainXp(S, D.EYE_XP.perBreak); quest({ k: "break", n: 1 });
        toast(C.getAb("s3_break").name + (back > 0 ? ": reflected" : ""), "good"); return;
      }
      C.parryPress(E, S, tn);
    });
  }
  function onDodgeStart() { var g = game(), pl = g && g.player; if (pl && ready() && E.on) { pl.__m271dodgeAt = now(); pl.__m271ctrAt = now(); } }

  /* ------------------------------------------------------------------ quests (own steps + Quest Journal provider) */
  function quest(ev) { if (!partOn("quest") || !S) return; var fin = C.event(S, ev, P); if (fin) finished(fin); }
  function questMeters() { if (!partOn("quest") || !S) return; var fin = C.syncMeters(S, P); if (fin) finished(fin); }
  function finished(qid) {
    var Q = D.QUESTS[qid], st = C.STAGE[Q.stage];
    // the game's own save follows (monotonic): the game's eye table, evolution card, eyeawk animation and eye134 card all react
    try { var e = P.powers = P.powers || {}; e.eyes = e.eyes || {}; if ((e.eyes[st.game.eye] | 0) < st.game.st) e.eyes[st.game.eye] = st.game.st; var b = ctx().bus; b && b.emit && b.emit("eyeEvolve", { eye: st.game.eye, stage: st.game.st, name: st.name }); b && b.emit && b.emit("stats"); } catch (x) {}
    toast(st.name + " awakened", "good"); sendUnlock(qid);
    if (Q.stage === "et") cinematic();
  }
  /* trials: real conditions measured from the game, started from the Mirror Eye tab */
  var TRIAL = null;
  var TRIALS = {
    glint_trial: { t: 60, start: function (T) { T.hp0 = hpNow(); T.pill = pills(); }, ok: function (T) { return inCombat() && pills() <= T.pill; }, win: function (T) { return T.el >= 60; }, desc: "Stay in a fight for 60 s with the eye on and no healing items." },
    mirror_trial: { t: 120, start: function (T) { T.k = 0; T.hp0 = hpNow(); }, ok: function (T) { return hpNow() > T.hp0 * .5; }, ev: function (T, k) { if (k === "kill") T.k++; }, win: function (T) { return T.k >= 4; }, desc: "Defeat 4 foes within 2 minutes with the eye on, never dropping under half health." },
    shatter_trial: { t: 40, start: function () {}, ok: function () { return E.on && inCombat(); }, win: function (T) { return T.el >= 40; }, desc: "Hold the eye open for 40 s in a fight without it closing." },
    fusion_trial: { t: 300, start: function (T) { T.b = 0; }, ok: function () { return E.on || E.cool <= 0; }, ev: function (T, k) { if (k === "boss") T.b++; }, win: function (T) { return T.b >= 2; }, desc: "Defeat 2 bosses within 5 minutes with the eye open, without a forced close." },
    reading_drill: { t: 90, start: function (T) { T.seen = 0; T.clean = 0; }, ok: function () { return E.on; }, win: function (T) { return T.seen >= 20; }, score: function (T) { return Math.round(100 * T.clean / Math.max(1, T.seen)); }, desc: "Twenty enemy attacks: avoid them with dodges and parries. Score = attacks avoided." }
  };
  function hpNow() { var g = game(), pl = g && g.player; return pl ? +pl.hp || 0 : 0; }
  function pills() { try { var inv = P && P.inventory || P && P.inv || {}; return +(inv.healpill || 0); } catch (e) { return 0; } }
  function inCombat() { var e = nearestFoe(20); return !!e; }
  function startTrial(id) { if (!TRIALS[id] || TRIAL || !E.on) { if (!E.on) toast("Open the " + D.NAMES.eyeShort + " first", "warn"); return false; } TRIAL = { id: id, el: 0 }; TRIALS[id].start(TRIAL); toast((D.TRAIN[id] && D.TRAIN[id].name || id) + ": " + TRIALS[id].desc, ""); return true; }
  function trialEvent(k) { if (TRIAL && TRIALS[TRIAL.id].ev) TRIALS[TRIAL.id].ev(TRIAL, k); }
  function stepTrial(dt) {
    if (!TRIAL) return; var X = TRIALS[TRIAL.id]; TRIAL.el += dt;
    if (TRIAL.id === "reading_drill") { var g = game(), pl = g && g.player; if (pl && g.enemies) for (var i = 0; i < g.enemies.length; i++) { var e = g.enemies[i]; if (!e || e.dead || e.state !== "attack" || e.__m271dr === e.t0) continue; var dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z; if (dx * dx + dz * dz > 9) continue; e.__m271dr = e.t0; TRIAL.seen++; TRIAL.hpA = hpNow(); TRIAL.wait = .35; } if (TRIAL.wait > 0) { TRIAL.wait -= dt; if (TRIAL.wait <= 0 && hpNow() >= TRIAL.hpA) TRIAL.clean++; } }
    if (!X.ok(TRIAL) && TRIAL.el > 2) { toast((D.TRAIN[TRIAL.id] || {}).name + " failed", "warn"); TRIAL = null; return; }
    if (X.win(TRIAL)) { var sc = X.score ? X.score(TRIAL) : 1; if (TRIAL.id === "reading_drill") quest({ k: "train", id: TRIAL.id, n: sc }); else quest({ k: "trial", id: TRIAL.id, n: 1 }); toast((D.TRAIN[TRIAL.id] || {}).name + (X.score ? ": score " + sc : " passed"), "good"); TRIAL = null; return; }
    if (TRIAL.el > X.t) { toast((D.TRAIN[TRIAL.id] || {}).name + ": time is up", "warn"); TRIAL = null; }
  }
  /* the elder at the clan shrine: any safe village area counts as the shrine until the world adds one (see NOTES) */
  function talkElder() { var g = game(); var safe = !!(g && (g.inVillage || g.safeZone || (g.zone && /village|shrine/i.test(String(g.zone))))) || !inCombat(); if (!safe) { toast("The elder won't talk in the middle of a fight", "warn"); return false; } quest({ k: "talk", id: "elder_hiiro", n: 1 }); return true; }
  // Quest Journal (qj182) provider: the chains show under Clan Quests with real progress
  function journalCards(p) {
    if (!ready()) return [];
    var out = [];
    Object.keys(D.QUESTS).forEach(function (qid) {
      var Q = D.QUESTS[qid], st = C.questState(S, qid, p); if (st === "hidden") return;
      var pr = S.q[qid] ? S.q[qid].p : null;
      out.push({ key: "e271:" + qid, id: qid, provider: "e271", cat: "clan", title: Q.name, desc: Q.desc, rank: Q.rank, minLevel: Q.minLevel, state: st,
        lock: st === "locked" ? (Q.needStage && C.idx(S.stage) < C.idx(Q.needStage) ? "Needs " + C.STAGE[Q.needStage].name : "Needs level " + Q.minLevel) : "",
        objectives: Q.steps.map(function (s, i) { return { label: s.txt, have: st === "done" ? s.n : pr ? Math.min(s.n, Math.floor(pr[i])) : 0, need: s.n }; }),
        rewards: [{ k: "xp", v: Q.reward.xp }, { k: "ryo", v: Q.reward.ryo }], tracked: S.track === qid, noAbandon: !!Q.hard, srcLabel: "Open " + D.UI.title });
    });
    return out;
  }
  function journalAct(a, c, p) {
    if (a === "accept") { C.accept(S, c.id, p); return null; }
    if (a === "track") { S.track = c.id; return null; }
    if (a === "abandon") { delete S.q[c.id]; return null; }
    if (a === "source") { openTab("quests"); return "close"; }
    return null;
  }

  /* ------------------------------------------------------------------ multiplayer sync (on change only, rate limited) */
  var LIM = C.makeLimiter(D.LIMITS.maxSync), lastSent = "";
  function sendState() {
    guard("sync", function () {
      if (!S || !P) return; var msg = C.encode(S, E); if (msg === lastSent) return;
      if (!C.limit(LIM, msg, now())) return; lastSent = msg;
      P.sl271look = msg; var X5 = FX(); if (X5) X5.setLook(msg);  /* m272 */                       // rides with the profile fields the existing eye sync already sends
      var M = G.__slMpx || G.SLmp; if (M && typeof M.send === "function") M.send({ t: "e271", s: msg });
    });
  }
  function sendUse(id) { guard("sync", function () { var M = G.__slMpx || G.SLmp; if (M && typeof M.send === "function") M.send({ t: "e271use", id: id }); }); sendState(); }
  function sendCopy(slot) { guard("sync", function () { var M = G.__slMpx || G.SLmp; if (M && typeof M.send === "function") M.send({ t: "e271copy", slot: slot, id: S.slots[slot] }); }); }
  function sendUnlock(qid) { guard("sync", function () { var M = G.__slMpx || G.SLmp; if (M && typeof M.send === "function") M.send({ t: "e271unlock", q: qid, p: D.QUESTS[qid].steps.map(function (s) { return s.n; }) }); }); }
  /* a remote Mirage Art on the local player (from the server / another player's client) */
  function incomingIllusion(kind, dur) { var tn = now(), d = C.applyIllusion(SELF_T, kind, dur, "remote", tn); if (d > 0) { edge(true); setTimeout(function () { edge(false); }, d * 1000); toast("Mirage Art on you: tap block to break it", "warn"); } return d; }

  /* ------------------------------------------------------------------ UI: Mirror Eye tab (SL2 shell), touch buttons, edge */
  var CSS = [
    "#e271{position:fixed;inset:0;z-index:9300;display:flex;align-items:center;justify-content:center;background:rgba(2,4,10,.66);font-family:'Roboto Condensed','Arial Narrow',system-ui,sans-serif;color:#f3f7ff}",
    "#e271 *{box-sizing:border-box}#e271 .w{width:min(1060px,96vw);height:min(680px,92dvh);display:grid;grid-template-rows:auto auto 1fr;background:linear-gradient(180deg,#0b1226,#060a16);border:1px solid rgba(63,169,255,.5);border-radius:10px;overflow:hidden;box-shadow:0 18px 48px rgba(0,0,0,.65)}",
    "#e271 .h{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid rgba(63,169,255,.25)}#e271 .ti{font-size:20px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-right:auto}#e271 .ti b{color:#ff2236}",
    "#e271 button{font:inherit;color:inherit;background:rgba(63,169,255,.1);border:1px solid rgba(63,169,255,.35);border-radius:6px;cursor:pointer;padding:7px 12px;min-height:36px}#e271 button:focus-visible,#e271 button.on{outline:none;border-color:#3fa9ff;background:rgba(63,169,255,.28)}",
    "#e271 .x{width:38px;padding:0;font-size:18px}#e271 .tb{display:flex;gap:6px;padding:8px 12px;overflow-x:auto;border-bottom:1px solid rgba(63,169,255,.18)}#e271 .tb button{white-space:nowrap}",
    "#e271 .b{display:grid;grid-template-columns:300px 1fr;min-height:0}#e271 .pv{padding:14px;border-right:1px solid rgba(63,169,255,.18);display:flex;flex-direction:column;gap:10px;align-items:center}",
    "#e271 canvas{width:220px;height:220px;max-width:60vw;max-height:60vw}#e271 .ls{padding:12px;overflow:auto;display:flex;flex-direction:column;gap:8px}",
    "#e271 .c{padding:10px 12px;border-radius:8px;background:rgba(255,255,255,.035);border:1px solid rgba(243,247,255,.08)}#e271 .c.lk{opacity:.55}#e271 .c h4{margin:0 0 4px;font-size:16px;display:flex;gap:8px;align-items:center}",
    "#e271 .c p{margin:0;font-size:14px;line-height:1.4;opacity:.86}#e271 .tg{font-size:11px;padding:1px 6px;border-radius:4px;background:#1b3a8a}#e271 .tg.r{background:#a3101e}#e271 .tg.w{background:#f3f7ff;color:#02040a}",
    "#e271 .bar{height:6px;border-radius:3px;background:rgba(243,247,255,.1);overflow:hidden;margin-top:6px}#e271 .bar i{display:block;height:100%;background:linear-gradient(90deg,#3fa9ff,#ff2236)}",
    "#e271 .row{display:flex;justify-content:space-between;gap:10px;font-size:13px;opacity:.85;margin-top:4px}#e271 .st{font-size:13px;opacity:.75;text-align:center}",
    "@media (max-width:760px){#e271 .w{width:100vw;height:100dvh;border-radius:0}#e271 .b{grid-template-columns:1fr;grid-template-rows:auto 1fr}#e271 .pv{border-right:0;border-bottom:1px solid rgba(63,169,255,.18);flex-direction:row;padding:8px}#e271 canvas{width:120px;height:120px}}",
    "#e271tb{position:fixed;right:calc(12px + env(safe-area-inset-right));bottom:calc(190px + env(safe-area-inset-bottom));z-index:60;display:flex;flex-direction:column;gap:8px}#e271tb button{width:52px;height:52px;border-radius:50%;border:2px solid rgba(255,34,54,.75);background:rgba(6,10,22,.7);color:#f3f7ff;font:700 12px system-ui;touch-action:manipulation}",
    "#e271edge{position:fixed;inset:0;pointer-events:none;z-index:6;box-shadow:inset 0 0 min(12vmin,120px) rgba(255,34,54,.45);opacity:0;transition:opacity .2s}#e271edge.on{opacity:1}",
    "@media (prefers-reduced-motion:reduce){#e271edge{transition:none}}"
  ].join("\n");
  var UI = { root: null, tab: "stage", sel: null, raf: 0, key: null, prev: null };
  function el(tag, cls, txt, at) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (at) for (var k in at) e.setAttribute(k, at[k]); return e; }
  function css() { if (!document.getElementById("e271css")) { var s = el("style", null, CSS, { id: "e271css" }); document.head.appendChild(s); } }
  function openTab(tab) {
    if (typeof document === "undefined" || !ready() || !partOn("ui")) return false;
    css(); if (UI.root) { UI.tab = tab || UI.tab; render(); return true; }
    UI.tab = tab || "stage"; UI.root = el("div", null, null, { id: "e271", role: "dialog", "aria-label": D.UI.title });
    UI.root.appendChild(el("div", "w")); UI.root.addEventListener("click", onUiClick);
    UI.key = function (e) { if (!UI.root) return; var c = e.code; e.stopImmediatePropagation(); if (e.type !== "keydown") return; if (c === "Escape" || (c === "KeyO" && e.shiftKey)) closeTab(); else if (c === "ArrowRight" || c === "ArrowLeft") { var T = D.UI.tabs, i = T.findIndex(function (x) { return x[0] === UI.tab; }); UI.tab = T[(i + (c === "ArrowRight" ? 1 : T.length - 1)) % T.length][0]; render(); } };
    G.addEventListener("keydown", UI.key, true); G.addEventListener("keyup", UI.key, true);
    (document.getElementById("ui") || document.body).appendChild(UI.root);
    try { var s = SL(); s.menuOpen = true; s.input && (s.input.enabled = false); s.input && s.input.releaseLock && s.input.releaseLock(); } catch (e) {}
    render(); loop(); return true;
  }
  function closeTab() {
    if (!UI.root) return; G.removeEventListener("keydown", UI.key, true); G.removeEventListener("keyup", UI.key, true);
    UI.root.removeEventListener("click", onUiClick); UI.root.remove(); UI.root = null; if (UI.raf) { cancelAnimationFrame(UI.raf); UI.raf = 0; }
    try { var s = SL(); s.menuOpen = false; s.input && (s.input.enabled = true); } catch (e) {}
  }
  function loop() {
    var cv = UI.root && UI.root.querySelector("canvas"); if (!cv) { UI.raf = 0; return; }
    var c = cv.getContext("2d"), t = now(), st = UI.sel || S.stage || "s1", w = cv.width;
    c.clearRect(0, 0, w, w); DR.drawEye(c, w / 2, w / 2, w * .36, { stage: st, pat: S.aw ? S.aw.pat : "ash", side: "L", seed: S.seed, halo: st === "et" }, t, { strain: E.strain / 100 });
    UI.raf = requestAnimationFrame(loop);
  }
  function card(list, title, body, tags, locked, extra) {
    var c = el("div", "c" + (locked ? " lk" : "")), h = el("h4", null, title); (tags || []).forEach(function (t) { h.appendChild(el("span", "tg" + (t[1] ? " " + t[1] : ""), t[0])); }); c.appendChild(h);
    if (body) c.appendChild(el("p", null, body)); if (extra) extra(c); list.appendChild(c); return c;
  }
  function bar(c, k) { var b = el("div", "bar"), i = el("i"); i.style.width = Math.round(Math.max(0, Math.min(1, k)) * 100) + "%"; b.appendChild(i); c.appendChild(b); }
  function render() {
    if (!UI.root) return; var w = UI.root.querySelector(".w"); w.innerHTML = "";
    var h = el("div", "h"), ti = el("div", "ti"); ti.appendChild(document.createTextNode(D.UI.title + " ")); ti.appendChild(el("b", null, S.stage ? C.STAGE[S.stage].name : "Asleep")); h.appendChild(ti);
    h.appendChild(el("button", null, E.on ? "Close eye" : "Open eye", { "data-a": "toggle", type: "button" }));
    h.appendChild(el("button", "x", "\u00d7", { "data-a": "close", "aria-label": "Close", type: "button" })); w.appendChild(h);
    var tb = el("div", "tb", null, { role: "tablist" }); D.UI.tabs.forEach(function (t) { tb.appendChild(el("button", UI.tab === t[0] ? "on" : "", t[1], { "data-a": "tab:" + t[0], type: "button", role: "tab" })); }); w.appendChild(tb);
    var b = el("div", "b"), pv = el("div", "pv"), cv = el("canvas", null, null, { width: 256, height: 256, "aria-hidden": "true" }); pv.appendChild(cv);
    var info = el("div", "st"); info.textContent = D.NAMES.xp + " " + Math.floor(S.xp) + " \u00b7 strain " + Math.round(E.strain) + (E.cool > 0 ? " \u00b7 resting " + Math.ceil(E.cool) + " s" : ""); pv.appendChild(info);
    var pb = el("div"); ["s1", "s2", "s3", "aw", "et"].forEach(function (s) { pb.appendChild(el("button", (UI.sel || S.stage) === s ? "on" : "", C.STAGE[s].name.split(" ")[0], { "data-a": "sel:" + s, type: "button", title: "Preview " + C.STAGE[s].name })); }); pv.appendChild(pb);
    var ls = el("div", "ls"), si = C.idx(S.stage);
    if (UI.tab === "stage") D.STAGES.forEach(function (st, i) {
      var open = i <= si, Q = D.QUESTS[st.quest], qs = C.questState(S, st.quest, P), m = st.id === "aw" ? (S.aw ? Math.min(S.am[S.aw.L] || 0, S.am[S.aw.R] || 0) : 0) : (S.m[st.id] || 0);
      card(ls, st.name, st.desc, [[open ? "Unlocked" : "Locked", open ? "w" : "r"], ["drain " + st.drain + "%/s", ""], ["max " + st.maxOn + " s", ""]], !open, function (c) {
        c.appendChild(el("div", "row", null)).appendChild(el("span", null, "Mastery " + Math.floor(m) + " / " + D.MASTERY.cap + " (level " + C.masteryLevel(m) + ")")); bar(c, m / D.MASTERY.cap);
        if (!open) c.appendChild(el("div", "row", "Quest: " + Q.name + " (" + qs + ")"));
      });
    });
    if (UI.tab === "abilities") C.abilityList(S).forEach(function (x) {
      var a = x.a, n = C.numbers(S, a.id, false), np = C.numbers(S, a.id, true);
      var tags = [[x.open ? (a.kind === "passive" ? "Passive" : a.kind === "react" ? "Timed" : "Active") : "Locked", x.open ? "w" : "r"]];
      if (a.cost) tags.push([Math.round(n.cost) + " chakra", ""]); if (a.cd) tags.push(n.cd + " s cooldown", ""), tags[tags.length - 1] = [n.cd + " s cooldown", ""];
      if (a.dur && a.pvp != null) tags.push([n.dur + " s (" + np.dur + " s vs players)", ""]);
      card(ls, a.name, a.desc + (a.counter ? " Counter: " + a.counter : ""), tags, !x.open, function (c) { if (x.aw) { var mm = S.am[a.id] || 0; c.appendChild(el("div", "row", "Shard mastery " + Math.floor(mm) + " (level " + C.masteryLevel(mm) + ")")); bar(c, mm / D.MASTERY.cap); } });
    });
    if (UI.tab === "quests") Object.keys(D.QUESTS).forEach(function (qid) {
      var Q = D.QUESTS[qid], st = C.questState(S, qid, P), pr = S.q[qid] ? S.q[qid].p : null;
      card(ls, Q.name, Q.desc, [[Q.rank + "-Rank", ""], [st, st === "done" ? "w" : st === "locked" ? "r" : ""]], st === "locked", function (c) {
        Q.steps.forEach(function (s, i) { var hv = st === "done" ? s.n : pr ? Math.floor(pr[i]) : 0; c.appendChild(el("div", "row", (hv >= s.n ? "\u2713 " : "\u25a1 ") + s.txt + "  " + Math.min(hv, s.n) + " / " + s.n)); });
        if (st === "available") c.appendChild(el("button", null, "Accept", { "data-a": "accept:" + qid, type: "button" }));
        if (st === "active") Q.steps.forEach(function (s) { if (s.k === "trial" || s.k === "train") c.appendChild(el("button", null, "Start " + ((D.TRAIN[s.id] || {}).name || s.id), { "data-a": "trial:" + s.id, type: "button" })); if (s.k === "talk") c.appendChild(el("button", null, "Talk to the elder", { "data-a": "talk", type: "button" })); });
      });
    });
    if (UI.tab === "awakened") {
      if (!S.aw) card(ls, D.NAMES.aw, "Locked. Your own pattern and two shard powers are drawn from your path when the mirror breaks (" + D.QUESTS.q4.name + ").", [["Locked", "r"]], true);
      else { var pt = D.AW_PATTERNS.filter(function (x) { return x.id === S.aw.pat; })[0], tr = D.AW_TRAITS.filter(function (x) { return x.id === S.aw.trait; })[0];
        card(ls, "Your pattern: " + pt.name, "Unique to you. Left eye: " + C.getAb(S.aw.L).name + ". Right eye: " + C.getAb(S.aw.R).name + ".", [["Yours", "w"]], false);
        card(ls, "Trait: " + tr.name, tr.desc, [["Trait", ""]], false);
        card(ls, "Special drain", "Drains " + C.STAGE.aw.drain + "% of max chakra per second, rising " + Math.round(C.STAGE.aw.drainRamp * 100) + "% for every second it stays open. Closes on its own after " + C.STAGE.aw.maxOn + " s.", [["Cost", "r"]], false); }
      D.AW_PATTERNS.forEach(function (p) { card(ls, p.name, "Pattern family.", [[S.aw && S.aw.pat === p.id ? "Yours" : "Pattern", S.aw && S.aw.pat === p.id ? "w" : ""]], !(S.aw && S.aw.pat === p.id), function (c) { c.appendChild(el("button", null, "Preview", { "data-a": "pat:" + p.id, type: "button" })); }); });
    }
    if (UI.tab === "eternal") { var EB = D.ET_BONUS;
      card(ls, D.NAMES.et, C.STAGE.et.desc + " Drain x" + EB.drainMul + ", strain x" + EB.strainMul + ", no forced blindness, cooldowns -" + Math.round((1 - EB.cdMul) * 100) + "%, costs -" + Math.round((1 - EB.costMul) * 100) + "%, mastery x" + EB.masteryMul + ", one more mirror slot.", [[S.et ? "Unlocked" : "Very rare", S.et ? "w" : "r"]], !S.et, function (c) { c.appendChild(el("button", null, "Play the fusion", { "data-a": "cine", type: "button" })); });
      card(ls, D.QUESTS.q5.name, D.QUESTS.q5.desc, [["Lore gate", "r"]], C.questState(S, "q5", P) === "locked"); }
    b.appendChild(pv); b.appendChild(ls); w.appendChild(b);
  }
  function onUiClick(e) {
    var t = e.target; while (t && t !== UI.root && !(t.getAttribute && t.getAttribute("data-a"))) t = t.parentNode;
    if (!t || t === UI.root) { if (e.target === UI.root) closeTab(); return; }
    var v = t.getAttribute("data-a"), k = v.indexOf(":"), a = k < 0 ? v : v.slice(0, k), arg = k < 0 ? "" : v.slice(k + 1);
    guard("ui", function () {
      if (a === "close") return closeTab();
      if (a === "tab") UI.tab = arg; else if (a === "sel") UI.sel = arg; else if (a === "accept") C.accept(S, arg, P);
      else if (a === "trial") { closeTab(); startTrial(arg); return; } else if (a === "talk") talkElder();
      else if (a === "toggle") { var g = game(); g && g.powers && g.powers.action && g.powers.action("eyes"); }
      else if (a === "pat") { UI.sel = "aw"; UI.prevPat = arg; } else if (a === "cine") { closeTab(); cinematic(); return; }
      render();
    });
  }
  var TB = null;
  function touchButtons() {
    var s = SL(), want = !!(s && s.isTouch && s.playing && ready() && E.on && C.idx(S.stage) >= 2);
    if (typeof document === "undefined") return;
    if (!want) { if (TB) { TB.remove(); TB = null; } return; }
    if (TB) return; css(); TB = el("div", null, null, { id: "e271tb" });
    [["eyeL", "L"], ["eyeR", "R"], ["tab", "\u25ce"]].forEach(function (x) { var b = el("button", null, x[1], { type: "button", "aria-label": x[0] === "tab" ? D.UI.title : "Eye power " + x[1] }); b.addEventListener("pointerdown", function (ev) { ev.preventDefault(); ev.stopPropagation(); if (x[0] === "tab") openTab(); else castActive(x[0]); }); TB.appendChild(b); });
    document.body.appendChild(TB);
  }
  var EDGE = null; function edge(on) { if (typeof document === "undefined") return; css(); if (!EDGE) { EDGE = el("div", null, null, { id: "e271edge", "aria-hidden": "true" }); document.body.appendChild(EDGE); } EDGE.classList.toggle("on", !!on); }
  function cinematic() {
    if (typeof document === "undefined") return; css(); var red = G.matchMedia && G.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var ov = el("div", null, null, { id: "e271cine", "aria-hidden": "true" }); ov.style.cssText = "position:fixed;inset:0;z-index:9400;pointer-events:none;background:#02040a";
    var cv = el("canvas"); var px = Math.min(512, Math.round(Math.min(innerWidth, innerHeight) * Math.min(2, devicePixelRatio || 1))); cv.width = cv.height = px; cv.style.cssText = "position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(80vmin,520px);height:min(80vmin,520px)";
    ov.appendChild(cv); document.body.appendChild(ov); var t0 = now(), c = cv.getContext("2d"), T = red ? 1.2 : 3.2;
    try { G.__slAwk && G.__slAwk.playSound && G.__slAwk.playSound("eternal"); } catch (e) {}
    (function f() { var t = now() - t0; if (t > T + .4) { ov.remove(); return; } DR.drawCinematic(c, px, px, red ? 3.2 * Math.min(1, t / T) : t, { pat: S && S.aw ? S.aw.pat : "ash", seed: S && S.seed }); ov.style.opacity = String(t > T ? 1 - (t - T) / .4 : 1); requestAnimationFrame(f); })();
  }

  /* ------------------------------------------------------------------ input (keyboard; touch has its own buttons) */
  function onKey(e) {
    if (e.type !== "keydown" || e.repeat || !ready()) return;
    var tg = e.target && e.target.tagName || ""; if (tg === "INPUT" || tg === "TEXTAREA" || (e.target && e.target.isContentEditable)) return;
    var s = SL(); if (s && s.menuOpen && !UI.root) return;
    var keys = s && s.settings && s.settings.keys || {};
    if (e.code === "KeyO" && e.shiftKey) { e.preventDefault(); e.stopImmediatePropagation(); if (UI.root) closeTab(); else openTab(); return; }
    if (!E.on) { if (e.code === (keys.block || "KeyQ")) onBlockPress(); return; }
    if (e.code === (keys.block || "KeyQ")) onBlockPress();
    else if (e.code === (keys.dodge || "ShiftLeft")) onDodgeStart();
    else if (e.code === "Semicolon") castActive(e.shiftKey ? "eyeL2" : "eyeL");
    else if (e.code === "Quote") castActive("eyeR");
  }
  function onPointer(e) { if (!ready() || !E.on) return; if (e.button === 2) onBlockPress(); }

  /* ------------------------------------------------------------------ install (once the game exists) */
  var inst = { awk: false, pw: null, keys: false, prov: false, labels: false, tries: 0 };
  function wrapPowers(pw) {
    if (!pw || pw.__m271) return; pw.__m271 = 1;
    var pre = pw.preHit, post = pw.postHit, act = pw.action;
    if (typeof pre === "function") pw.preHit = function (e, t) { return open() ? preHit(pw, e, t, pre) : pre.call(pw, e, t); };
    if (typeof post === "function") pw.postHit = function (e, t, r) { return open() ? postHit(pw, e, t, r, post) : post.call(pw, e, t, r); };
    if (typeof act === "function") pw.action = function (n) { return open() ? onAction(pw, n, act, arguments) : act.apply(pw, arguments); };
  }
  function wrapAwk() {
    var A = G.__slAwk; if (!A || typeof A.tick !== "function" || A.__m271) return !!(A && A.__m271);
    var t0 = A.tick; A.tick = function (pw, dt, kinds) {
      var r = t0.apply(this, arguments);
      if (open()) { var g = game(); if (g && g.powers === pw) { frameLocal(pw, +dt || 0); guard2("quest", stepTrial, Math.min(.1, +dt || 0), 0); } else frameRemote(pw, Math.min(.1, +dt || 0)); }
      else if (LOOK.size) dropLook();
      return r;
    };
    A.__m271 = 1; return true;
  }
  function install() {
    if (!open()) return false;
    var g = game(); if (!g) return false;
    if (!inst.awk) inst.awk = wrapAwk();
    if (g.powers && inst.pw !== g.powers) { wrapPowers(g.powers); inst.pw = g.powers; }
    if (!inst.keys && typeof G.addEventListener === "function") { G.addEventListener("keydown", onKey, true); G.addEventListener("pointerdown", onPointer, true); inst.keys = true; }
    if (!inst.prov) { G.SL182prov = G.SL182prov || {}; G.SL182prov.e271 = { cards: function (p) { return guard("quest", function () { return journalCards(p); }) || []; }, act: function (a, c, p) { return guard("quest", function () { return journalAct(a, c, p); }); } }; inst.prov = true; }
    if (!inst.labels) { hookLabels(); inst.labels = true; }
    if (partOn("names")) guard("names", applyNames);   // idempotent; picks up tables and modules that load later
    ensureSave();
    return inst.awk;
  }
  var iv = null;
  function boot() { if (iv || typeof setInterval !== "function") return; iv = setInterval(function () { try { if (!open()) { if (undo.length) restoreNames(); if (LOOK.size) dropLook(); closeTab(); return; } install(); } catch (e) { fail("look", e); } }, 1000); }
  /* live off: everything this file changed goes back */
  function off() { G.__slM271 = false; restoreNames(); dropLook(); closeTab(); if (TB) { TB.remove(); TB = null; } if (EDGE) { EDGE.remove(); EDGE = null; } MARKS.forEach(function (m) { try { m.s.parent && m.s.parent.remove(m.s); m.s.material.dispose(); } catch (e) {} }); MARKS.length = 0; if (G.SL182prov) delete G.SL182prov.e271; return true; }
  function f8() { return { version: VERSION, open: open(), ready: !!(S && ready()), stage: S && S.stage, on: E.on, a: +E.a.toFixed(2), strain: Math.round(E.strain), cool: +E.cool.toFixed(1), parts: Object.keys(PARTS).map(function (k) { return k + (OFFP[k] ? " OFF" : "") + (PARTS[k] ? " (" + PARTS[k] + " err)" : ""); }).join(", "), lastErr: LAST_ERR, tex: TEX.size, looks: LOOK.size, renamed: undo.length }; }

  G.SL2Eye271 = { VERSION: VERSION, open: open, ready: ready, off: off, f8: f8, openTab: openTab, closeTab: closeTab, castActive: castActive, startTrial: startTrial, talkElder: talkElder,
    incomingIllusion: incomingIllusion, sendState: sendState, cinematic: cinematic,
    _: { frameLocal: frameLocal, frameRemote: frameRemote, applyLook: applyLook, preHit: preHit, postHit: postHit, onAction: onAction, onBlockPress: onBlockPress, onDodgeStart: onDodgeStart, applyNames: applyNames, restoreNames: restoreNames, install: install, state: function () { return { S: S, E: E, SELF_T: SELF_T, TRIAL: TRIAL, LOOK: LOOK, TEX: TEX, PARTS: PARTS, OFFP: OFFP }; }, journalCards: journalCards, setLabels: function (o) { LBL = o; } } };
  if (!G.__slM271NoBoot) boot();
})(typeof globalThis !== "undefined" ? globalThis : this);
