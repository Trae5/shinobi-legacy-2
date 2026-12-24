/* Shinobi Legacy 2 – m281c: enterable buildings.
   Walk into a doorway (or press E / tap "Enter") -> short fade -> one small room is built on demand from merged parts
   (sl2town281 interior()) at a quiet pocket over open sea, the outdoor world is hidden, the player stands inside with
   collision and a close camera. Walk out through the door (or E / "Exit") -> back on the doorstep, the room is disposed.
   Only one room exists at a time. Shopkeepers open the game's own shop, the mission desk opens the game's mission menu.
   Saving while inside stores the doorstep. Kill switches: slM280=0, slM281=0, slM281int=0 (interiors only). */
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : this;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  var VERSION = "m281c";
  if (ls("slM280") === "0" || ls("slM281") === "0" || ls("slM281int") === "0" || !W.SL280 || !W.__slTown281 || !W.__SL280build) { W.__slInt281 = { VERSION: VERSION, on: false }; return; }
  var TOWN = W.__slTown281, CORE = W.SL280.core;
  var S = { game: null, w: null, cur: null, near: null, nearD: 99, armed: true, cool: 0, frame: 0, px: 0, pz: 0, phase: 0, fadeT: 0, pend: null, pendOut: false,
    built: 0, disposed: 0, enters: 0, exits: 0, mats: null, pocket: null, lab: null, labList: [], errs: 0, lastErr: "" };
  var FADE = 0.16, RAD = 0.4, TRIG = 1.7, AUTO = 0.85;
  function fail(e) { S.errs++; S.lastErr = String(e && e.message || e); try { if (W.console) W.console.warn("[m281int]", e); } catch (x) {} }
  function toast(text) { try { var c = W.__SL2cctx ? W.__SL2cctx() : null; if (c && c.bus) c.bus.emit("toast", { text: text, kind: "good" }); } catch (e) {} }

  /* ---------------------------------------------- the pocket: a spot over open sea, well inside the map bounds */
  function pocket() {
    if (S.pocket) return S.pocket;
    var B = CORE.BOUND, SEA = CORE.SEA(), best = null, bd = 1e18, cxm = (B.x0 + B.x1) / 2, czm = (B.z0 + B.z1) / 2;
    for (var x = B.x0 + 400; x < B.x1 - 400; x += 160) for (var z = B.z0 + 400; z < B.z1 - 400; z += 160) {
      if (CORE.hRaw(x, z) > SEA - 4) continue;
      var dry = false;
      for (var a = 0; a < 12 && !dry; a++) { var an = a / 12 * 6.2832; if (CORE.hRaw(x + Math.cos(an) * 260, z + Math.sin(an) * 260) > SEA - 2 || CORE.hRaw(x + Math.cos(an) * 120, z + Math.sin(an) * 120) > SEA - 2) dry = true; }
      if (dry) continue;
      var d = (x - cxm) * (x - cxm) + (z - czm) * (z - czm); if (d < bd) { bd = d; best = { x: x, z: z }; }
    }
    if (!best) best = { x: B.x0 + 60, z: B.z0 + 60 };
    best.y = SEA + 140; S.pocket = best; return best;
  }
  function inPocket(x, z) { var p = S.pocket; return !!p && Math.abs(x - p.x) < 40 && Math.abs(z - p.z) < 40; }

  /* ---------------------------------------------- doors: every enterable building of every planned village */
  function enterable(b) { return (b.t === "house" || b.t === "shop" || b.t === "civic" || b.t === "hall") && b.door; }
  function doorsOf(V) {
    var P = V.P; if (!P) return null;
    if (P.__d281 && P.__d281.n === P.bld.length) return P.__d281;
    var L = [];
    for (var i = 0; i < P.bld.length; i++) { var b = P.bld[i]; if (enterable(b)) L.push(b); }
    var D = { n: P.bld.length, b: L, x: new Float32Array(L.length), z: new Float32Array(L.length), ix: new Float32Array(L.length), iz: new Float32Array(L.length) };
    for (var j = 0; j < L.length; j++) { var q = L[j]; D.x[j] = q.door[0]; D.z[j] = q.door[1]; D.ix[j] = -Math.sin(q.ry); D.iz[j] = -Math.cos(q.ry); }
    P.__d281 = D; return D;
  }
  function villageNear(x, z) {
    var VL = CORE.VILL;
    for (var i = 0; i < VL.length; i++) { var V = VL[i]; if (Math.abs(x - V.x) < V.r + 12 && Math.abs(z - V.z) < V.r + 12) return V; }
    return null;
  }
  function labelOf(b, V) {
    if (b.__lbl) return b.__lbl;
    var nm = b.t === "house" ? "House" : b.t === "shop" ? (b.name || "Shop") : b.name || "Building";
    if (b.t === "house") nm = V.name + " house";
    b.__lbl = { enter: "Enter " + nm, exit: "Leave " + nm, name: nm, zone: nm + " \u00b7 " + (V.zname || V.name) };
    return b.__lbl;
  }

  /* ---------------------------------------------- interaction targets (reused objects; the game reads label / touchLabel) */
  var T_ENTER = { type: "sl2door", amb: 1, npc: { onTalk: function () { if (S.near && !S.cur) begin(S.near.b, S.near.V); } }, label: "", touchLabel: "Enter", icon: "\ud83d\udeaa" };
  var T_EXIT = { type: "sl2door", amb: 1, npc: { onTalk: function () { if (S.cur) beginExit(); } }, label: "", touchLabel: "Exit", icon: "\ud83d\udeaa" };
  function ix(pl) {
    if (S.phase) return null;
    var p = pl && pl.pos; if (!p) return null;
    if (S.cur) {
      var c = S.cur, lx = p.x - c.ox, lz = p.z - c.oz, best = null, bd = 1.7;
      for (var i = 0; i < c.spots.length; i++) { var s = c.spots[i], d = Math.hypot(lx - s.x, lz - s.z); if (d < bd) { bd = d; best = s.tgt; } }
      if (best) return best;
      if (Math.hypot(lx - c.data.door.x, lz - c.data.door.z) < 2.0) return T_EXIT;
      return null;
    }
    if (S.near && S.nearD < TRIG) return T_ENTER;
    return null;
  }
  var prevIx = W.__SL2ix;
  W.__SL2ix = function (pl) { var t = null; try { t = ix(pl); } catch (e) { fail(e); } if (!t && prevIx) { try { t = prevIx(pl); } catch (e2) {} } return t; };

  /* ---------------------------------------------- spot actions (no new game systems: heal = the player's own hp / chakra) */
  var LINES = {
    home: ["A quiet home. The kettle is still warm.", "Someone keeps this place tidy.", "You rest a moment by the hearth."],
    inn: ["You rest at the inn. Health and chakra restored."], food: ["A hot bowl. Health restored."], clinic: ["The medic patches you up. Health and chakra restored."],
    bath: ["The warm water clears your head. Chakra restored."], dojo: ["The master watches your stance: \"Feet wider. Again.\"", "\"Speed comes from calm, not from hurry.\"", "\"Guard high, then strike.\""],
    library: ["An old scroll tells of the first Waygates.", "A map shows roads you have not walked yet.", "A ledger of clan names, long and faded."],
    bank: ["\"Your ryo is safe with us.\""], stables: ["\"Carts need roads. For long trips, use a Waygate (open the map).\""],
    shrine: ["You bow at the shrine. You feel steady."], barracks: ["\"Keep your eyes on the roads, traveler.\""], hall: ["The leader nods: \"Our village is glad to have you.\""]
  };
  function act(kind) {
    var g = S.game, pl = g && g.player, L = LINES[kind] || LINES.home, line = L[(S.enters + S.frame) % L.length];
    try {
      if (pl && (kind === "inn" || kind === "clinic" || kind === "food")) { if (isFinite(pl.maxHp)) pl.hp = pl.maxHp; }
      if (pl && (kind === "inn" || kind === "clinic" || kind === "bath")) { if (isFinite(pl.maxChakra)) pl.chakra = pl.maxChakra; }
    } catch (e) {}
    toast(line);
  }
  function spotTarget(s) {
    if (s.type === "shop") return { type: "shop", label: s.label, touchLabel: s.touch || "Shop" };
    if (s.type === "missions") return { type: "missions", label: s.label, touchLabel: s.touch || "Missions" };
    var kind = s.act || "home";
    return { type: "sl2amb", amb: 1, npc: { onTalk: function () { act(kind); } }, label: s.label, touchLabel: s.touch || "Talk", icon: "\ud83d\udcac" };
  }

  /* ---------------------------------------------- fade overlay (one div, made once) */
  var fadeEl = null;
  function fade(a) {
    try {
      var D = W.document; if (!D || !D.createElement || !D.body) return;
      if (!fadeEl) { fadeEl = D.createElement("div"); fadeEl.className = "sl280 sl281fade"; fadeEl.setAttribute("aria-hidden", "true");
        fadeEl.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;background:#0b0f14;opacity:0;pointer-events:none;z-index:50"; D.body.appendChild(fadeEl); }
      fadeEl.style.opacity = String(a);
    } catch (e) {}
  }

  /* ---------------------------------------------- build / dispose one room */
  function mats() {
    var w = S.w; if (S.mats && S.mats.w === w) return S.mats;
    var m = w.toonMat(); m.side = w.T.DoubleSide;
    var gm = new w.T.MeshBasicMaterial({ vertexColors: true }); w.track(gm);
    S.mats = { w: w, full: m, glow: gm }; return S.mats;
  }
  function geo(mb) {
    if (!mb || !mb.p.length) return null;
    var K = S.w.K, g = new K.BG();
    g.setAttribute("position", new K.BA(new Float32Array(mb.p), 3)); g.setAttribute("color", new K.BA(new Float32Array(mb.c), 3));
    if (g.computeVertexNormals) g.computeVertexNormals(); if (g.computeBoundingSphere) g.computeBoundingSphere();
    return g;
  }
  function makeRoom(b, V) {
    var w = S.w, T = w.T, P0 = pocket(), MB = W.__slMap280Core.MB, d = TOWN.interior(b, w.tier, MB, P0.x, P0.y, P0.z);
    var M = mats(), grp = new T.Group(); grp.name = "sl2interior281";
    var gf = geo(d.full), gg = geo(d.glow), tris = 0, draws = 0;
    if (gf) { var mf = new T.Mesh(gf, M.full); mf.name = "sl2int_full"; grp.add(mf); tris += d.full.p.length / 9; draws++; }
    if (gg) { var mg = new T.Mesh(gg, M.glow); mg.name = "sl2int_glow"; grp.add(mg); tris += d.glow.p.length / 9; draws++; }
    w.env.scene.add(grp); S.built++;
    // colliders: our own clamp does the player collision; the same boxes go into the game's collider list for the camera
    var cols = [], oi = null, TER = w.env.TER || {};
    try { oi = TER.colliders; if (typeof oi === "function") oi = oi(); } catch (e) { oi = null; }
    if (!oi || !oi.push) oi = null;
    for (var i = 0; i < d.cols.length; i++) { var c = d.cols[i], o = { x: P0.x + c.x, z: P0.z + c.z, hw: c.hw, hd: c.hd, r: Math.sqrt(c.hw * c.hw + c.hd * c.hd), cs: 1, sn: 0, sl281: 1 }; cols.push(o); if (oi) oi.push(o); }
    var spots = [];
    for (var k = 0; k < d.spots.length; k++) { var s = d.spots[k]; spots.push({ x: s.x, z: s.z, tgt: spotTarget(s) }); }
    var L = labelOf(b, V), fwx = Math.sin(b.ry), fwz = Math.cos(b.ry), sx = b.door[0] + fwx * 1.3, sz = b.door[1] + fwz * 1.3;
    return { b: b, V: V, data: d, grp: grp, geos: [gf, gg], cols: cols, oi: oi, spots: spots, ox: P0.x, oy: P0.y, oz: P0.z, tris: tris, draws: draws,
      save: { x: Math.round(sx * 100) / 100, z: Math.round(sz * 100) / 100, yaw: Math.round(Math.atan2(fwx, fwz) * 1000) / 1000 }, out: { x: sx, z: sz, yaw: Math.atan2(fwx, fwz) }, zone: L.zone, name: L.name };
  }
  function freeRoom(c) {
    if (!c) return;
    try { if (c.grp.parent) c.grp.parent.remove(c.grp); } catch (e) {}
    for (var i = 0; i < c.geos.length; i++) if (c.geos[i] && c.geos[i].dispose) c.geos[i].dispose();
    c.grp.children.length = 0; c.geos.length = 0;
    if (c.oi) for (var j = c.oi.length - 1; j >= 0; j--) if (c.oi[j] && c.oi[j].sl281) c.oi.splice(j, 1);
    c.cols.length = 0; S.disposed++;
  }

  /* ---------------------------------------------- enter / exit (with a short fade when there is a screen) */
  function begin(b, V) { if (S.cur || S.phase || !S.w) return false; S.pend = { b: b, V: V }; S.phase = 1; S.fadeT = 0; fade(0.01); return true; }
  function beginExit() { if (!S.cur || S.phase) return false; S.phase = 3; S.fadeT = 0; fade(0.01); return true; }
  function doEnter(b, V) {
    var g = S.game, pl = g && g.player; if (!pl || !S.w) return false;
    var c = makeRoom(b, V); S.cur = c; S.enters++;
    S.w.root.visible = false;
    pl.pos.set(c.ox + c.data.spawn.x, c.oy + 0.02, c.oz + c.data.spawn.z); if (pl.vel && pl.vel.set) pl.vel.set(0, 0, 0); if ("vy" in pl) pl.vy = 0;
    pl.yaw = Math.PI;
    var cam = g.cam; if (cam) { c.cam0 = { dist: cam.dist, maxD: cam.maxD || 0 }; cam.yaw = 0; cam.dist = Math.min(cam.dist || 4, 4.2); cam.maxD = 4.6; cam.curDist = undefined; cam.first = true; if (cam.pitch > 0.6) cam.pitch = 0.35; }
    S.px = pl.pos.x; S.pz = pl.pos.z; S.armed = false; S.cool = 0.6;
    // saves: profile.pos is never touched; the SL2 save (profile.sl2pos) takes the doorstep through W.__SL281posFix
    return true;
  }
  function doExit(silent) {
    var c = S.cur; if (!c) return false;
    var g = S.game, pl = g && g.player;
    freeRoom(c); S.cur = null; S.exits++;
    if (S.w && S.w.root) S.w.root.visible = true;
    if (!silent && pl) {
      var y = CORE.ground(c.out.x, c.out.z);
      pl.pos.set(c.out.x, y + 0.05, c.out.z); if (pl.vel && pl.vel.set) pl.vel.set(0, 0, 0); if ("vy" in pl) pl.vy = 0;
      pl.yaw = c.out.yaw; S.px = pl.pos.x; S.pz = pl.pos.z;
    }
    var cam = g && g.cam; if (cam && c.cam0) { cam.dist = c.cam0.dist; cam.maxD = c.cam0.maxD; cam.curDist = undefined; if (!silent) { cam.yaw = c.out.yaw + Math.PI; cam.first = true; } }
    S.armed = false; S.cool = 0.8;
    return true;
  }

  /* ---------------------------------------------- per frame (called from the world's update; no allocations) */
  function frame(dt) {
    var g = S.game, pl = g && g.player; if (!pl || !pl.pos) return;
    S.frame++; dt = dt > 0 && dt < 1 ? dt : 0.016;
    if (S.phase) {
      S.fadeT += dt; var k = Math.min(1, S.fadeT / FADE);
      if (S.phase === 1 || S.phase === 3) { fade(k); if (k >= 1) { if (S.phase === 1) { var q = S.pend; S.pend = null; if (q) doEnter(q.b, q.V); } else doExit(false); S.phase = 2; S.fadeT = 0; } }
      else { fade(1 - k); if (k >= 1) { S.phase = 0; fade(0); } }
      return;
    }
    var p = pl.pos, mx = p.x - S.px, mz = p.z - S.pz; S.px = p.x; S.pz = p.z;
    if (S.cool > 0) S.cool -= dt;
    if (S.cur) {
      var c = S.cur;
      if (!inPocket(p.x, p.z)) { doExit(true); return; }   // moved away by the game (Waygate travel, respawn): drop the room
      var lx = p.x - c.ox, lz = p.z - c.oz;
      var cam = g.cam;
      if (cam) {   // close camera: keep it inside the four walls (ray from the player back along the view)
        var pm = 0.62; if (cam.pitch > pm) cam.pitch = pm;
        var ca = Math.cos(Math.max(cam.pitch, -0.3)), ux = Math.sin(cam.yaw) * ca, uz = Math.cos(cam.yaw) * ca, tm = 4.6, hw2 = c.data.W / 2 - 0.3, hd2 = c.data.D / 2 - 0.3;
        if (ux > 1e-4) tm = Math.min(tm, (hw2 - lx) / ux); else if (ux < -1e-4) tm = Math.min(tm, (-hw2 - lx) / ux);
        if (uz > 1e-4) tm = Math.min(tm, (hd2 - lz) / uz); else if (uz < -1e-4) tm = Math.min(tm, (-hd2 - lz) / uz);
        cam.dist = tm < 0.8 ? 0.8 : tm; if (cam.curDist !== undefined && cam.curDist > cam.dist) cam.curDist = cam.dist;
      }
      if (!S.armed) { if (lz < c.data.door.z - 1.2) S.armed = true; }
      else if (lz > c.data.door.z - 0.75 && Math.abs(lx - c.data.door.x) < 0.9 && mz > 0.004 && S.cool <= 0) beginExit();
      return;
    }
    // outdoors: nearest door every other frame
    if ((S.frame & 1) === 0) {
      S.near = null; S.nearD = 99;
      var V = villageNear(p.x, p.z), D = V ? doorsOf(V) : null;
      if (D) for (var i = 0; i < D.b.length; i++) { var dx = p.x - D.x[i], dz = p.z - D.z[i]; if (Math.abs(dx) > TRIG || Math.abs(dz) > TRIG) continue; var dd = Math.sqrt(dx * dx + dz * dz); if (dd < S.nearD) { S.nearD = dd; NEAR.b = D.b[i]; NEAR.V = V; NEAR.i = i; NEAR.D = D; S.near = NEAR; } }
      if (S.near) T_ENTER.label = labelOf(S.near.b, V).enter;
    }
    if (!S.armed) { if (!S.near || S.nearD > TRIG) S.armed = true; return; }
    if (S.near && S.nearD < AUTO && S.cool <= 0) {
      var D2 = S.near.D, j = S.near.i, mv = Math.sqrt(mx * mx + mz * mz);
      if (mv > 0.004 && (mx * D2.ix[j] + mz * D2.iz[j]) / mv > 0.55) begin(S.near.b, S.near.V);
    }
  }
  var NEAR = { b: null, V: null, i: 0, D: null };

  /* ---------------------------------------------- names over the doors of town buildings (text sprites, near only) */
  function labels() {
    var w = S.w, ts = w && w.env && w.env.textSprite, pl = S.game && S.game.player; if (!ts || !pl || S.cur) return;
    if (!S.lab || S.lab.w !== w) { S.lab = { w: w, m: new Map() }; S.labList = []; }
    for (var h = 0; h < S.labList.length; h++) S.labList[h].visible = false;
    var p = pl.pos, V = villageNear(p.x, p.z); if (!V || !V.P) return;
    var B = V.P.bld, n = 0;
    for (var i = 0; i < B.length && n < 4; i++) {
      var b = B[i]; if ((b.t !== "civic" && b.t !== "hall") || !b.name) continue;
      var dx = b.x - p.x, dz = b.z - p.z; if (dx * dx + dz * dz > 22 * 22) continue;
      var sp = S.lab.m.get(b);
      if (sp === undefined) {
        sp = null;
        try {
          sp = ts(b.name, { color: "#fff6e0", size: 24, bg: "rgba(60,40,24,0.8)" });
          if (sp) { var fz = b.d / 2 + 0.3, x = b.x + Math.sin(b.ry) * fz, z = b.z + Math.cos(b.ry) * fz, y = TOWN.civicDoorY(b, V.y) + (b.t === "hall" ? 4.6 : 3.4);
            sp.position.set(x, y, z); sp.name = "sl2int_label"; w.root.add(sp); S.labList.push(sp); if (sp.material) { w.track(sp.material); if (sp.material.map) w.track(sp.material.map); } }
        } catch (e) { sp = null; }
        S.lab.m.set(b, sp);
      }
      if (sp) { sp.visible = true; n++; }
    }
  }

  /* ---------------------------------------------- hooks: ground, collision, zone name, save position, world update */
  function g281(x, z) { if (S.cur && inPocket(x, z)) return S.cur.oy; return CORE.ground(x, z); }
  function clamp281(n) {
    var c = S.cur;
    if (c && inPocket(n.x, n.z)) {
      var lx = n.x - c.ox, lz = n.z - c.oz, hw = c.data.W / 2 - RAD, hd = c.data.D / 2 - RAD;
      for (var it = 0; it < 3; it++) {   // furniture boxes (axis aligned in the room frame); a push never leaves the floor
        var hit = false;
        for (var i = 0; i < c.data.cols.length; i++) {
          var q = c.data.cols[i], ex = q.hw + RAD, ez = q.hd + RAD, dx = lx - q.x, dz = lz - q.z;
          if (Math.abs(dx) >= ex || Math.abs(dz) >= ez) continue;
          hit = true;
          var nx = q.x + (dx < 0 ? -ex : ex), nz = q.z + (dz < 0 ? -ez : ez), nx2 = q.x + (dx < 0 ? ex : -ex), nz2 = q.z + (dz < 0 ? ez : -ez);
          var px = ex - Math.abs(dx), pz = ez - Math.abs(dz), okx = Math.abs(nx) <= hw, okz = Math.abs(nz) <= hd;
          if (okx && (px <= pz || !okz)) lx = nx; else if (okz) lz = nz;
          else if (Math.abs(nx2) <= hw) lx = nx2; else lz = nz2;
        }
        if (!hit) break;
      }
      if (lx < -hw) lx = -hw; else if (lx > hw) lx = hw;
      if (lz < -hd) lz = -hd; else if (lz > hd) lz = hd;
      n.x = c.ox + lx; n.z = c.oz + lz; return;
    }
    CORE.clampPos(n);
  }
  function zone281(x, z) { if (S.cur && inPocket(x, z)) return S.cur.zone; return CORE.zone(x, z); }
  W.__SL281posFix = function (v) { return S.cur ? S.cur.save : null; };
  function hookGlobals() {
    if (W.__SL280g === CORE.ground) W.__SL280g = g281;
    if (W.__SL280clamp === CORE.clampPos) W.__SL280clamp = clamp281;
    if (W.__SL280zone === CORE.zone) W.__SL280zone = zone281;
  }
  var origBuild = W.__SL280build, origBuilt = W.__SL280built;
  W.__SL280build = function (game, quality, hk) {
    if (S.cur) { try { doExit(true); } catch (e) {} }
    var r = origBuild(game, quality, hk);
    S.game = game; S.w = r && r.sl2 ? r.sl2 : null; S.near = null; S.phase = 0; S.mats = null; S.lab = null; S.labList = [];
    if (S.w) {
      var up = r.update, dis = r.dispose, pl = function () { return game.player; };
      r.update = function (a, b, c, d) {
        var p = pl(), c0 = S.cur, sx = 0, sz = 0;
        if (c0 && p && p.pos) { sx = p.pos.x; sz = p.pos.z; p.pos.x = c0.out.x; p.pos.z = c0.out.z; }   // the world streams around the door while inside
        var out;
        try { out = up(a, b, c, d); } finally { if (c0 && p && p.pos) { p.pos.x = sx; p.pos.z = sz; } }
        try { frame(c); if (!S.cur && (S.frame % 6) === 0) labels(); } catch (e) { fail(e); }
        return out;
      };
      r.dispose = function () { try { if (S.cur) doExit(true); } catch (e) {} S.phase = 0; fade(0); return dis.apply(this, arguments); };
      hookGlobals();
    }
    return r;
  };
  W.__SL280built = function (g) { var o = origBuilt.apply(this, arguments); hookGlobals(); return o; };

  W.__slInt281 = { VERSION: VERSION, on: true, S: S, enter: function (b, V) { if (S.cur || !S.w) return false; return doEnter(b, V || villageNear(b.x, b.z)); }, exit: function () { return doExit(false); },
    begin: begin, beginExit: beginExit, frame: frame, doorsOf: doorsOf, enterable: enterable, pocket: pocket, target: function (pl) { return ix(pl); },
    stats: function () { return { built: S.built, disposed: S.disposed, enters: S.enters, exits: S.exits, inside: S.cur ? S.cur.name : null, tris: S.cur ? S.cur.tris : 0, draws: S.cur ? S.cur.draws : 0, errs: S.errs, lastErr: S.lastErr }; } };
})();
