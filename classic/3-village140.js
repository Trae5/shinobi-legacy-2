// village140.js - up140 "Village System 3.0" client (Shinobi Legacy: Remastered).
// Loaded by one /*v140*/ hook in index.html. Hidden by default: with the switch OFF this file only reads one flag every
// few seconds and changes nothing (no DOM, no fetch, no game hooks), so the game behaves exactly like m184.
// Switch ON when: window.__slServer.villageLive === true (owner action "village_on"), or the local owner preview
// localStorage "sl140" === "on". localStorage "sl140" === "off" always wins (local kill switch).
// Rules: village140_rules.js (shared with the server worker) is imported only once the switch is on.
// Rogue status (up139, loose interface): window.__slRogue139?.isRogue?.() if present, else "not rogue".
// The server decides everything that matters (votes, offices, treasury, diplomacy, caravans); this client only shows
// the shared world and sends requests. If the server can't be reached the panel shows the last saved view (read-only).
(function () {
  "use strict";
  var G = typeof globalThis !== "undefined" ? globalThis : this;

  /* ================= pure core (also used by up140/test/up140_test.mjs in Node) ================= */
  var Core = {
    VERSION: "up140",
    switchOn: function (W) {
      try {
        var ls = W.localStorage ? W.localStorage.getItem("sl140") : null;
        if (ls === "off") return false;
        if (W.__slServer && W.__slServer.villageLive === true) return true;
        return ls === "on";
      } catch (e) { return false; }
    },
    isRogue: function (W) { try { return !!(W.__slRogue139 && typeof W.__slRogue139.isRogue === "function" && W.__slRogue139.isRogue()); } catch (e) { return false; } },
    tierOf: function (SL, P127) {
      try {
        if (P127 && P127.eff && typeof P127.eff.fx === "number") return Math.max(0, Math.min(3, P127.eff.fx | 0));
        var pl = SL && (SL.perfLevel != null ? SL.perfLevel : SL.perf && SL.perf.level);
        if (typeof pl === "number") return Math.max(0, Math.min(3, pl | 0));
        var q = SL && SL.settings && SL.settings.quality;
        var m = { low: 0, medium: 1, high: 2, ultra: 3 }; if (q && m[q] != null) return m[q];
        return SL && SL.isTouch ? 0 : 2;
      } catch (e) { return 1; }
    },
    // which village (if any) the player stands in, and where its centre is in the current scene
    where: function (game, V, rules) {
      if (!game || !rules) return null;
      var ow = game.ow, v = game.vx, p = game.player && game.player.pos; if (!p) return null;
      if (v && v.vid && !(ow && ow.on) && rules.VILLAGES[v.vid]) return { vid: v.vid, mode: "classic", c: [0, 0], scale: 0.55 };
      if (ow && ow.on) {
        var best = null, bd = 1e9;
        for (var i = 0; i < rules.VIDS.length; i++) {
          var id = rules.VIDS[i], s = V && V.REG && V.REG.VSITES && V.REG.VSITES[id], c = s && s.c ? s.c : rules.VILLAGES[id].c;
          var d = Math.hypot(p.x - c[0], p.z - c[1]); if (d < bd) { bd = d; best = { vid: id, mode: "ow", c: [c[0], c[1]], scale: 1 }; }
        }
        if (best && bd < rules.VILLAGES[best.vid].r * best.scale + 140) return best;
      }
      return null;
    },
    // local layout of one village: site name -> [x,z] (offsets from the rules' centre, moved onto the scene centre)
    layout: function (rules, w) {
      var out = {}, VV = rules.VILLAGES[w.vid], kinds = rules.SITES.concat(["gate", "home", "plaza"]);
      for (var i = 0; i < kinds.length; i++) {
        var k = kinds[i], sp = k === "plaza" ? VV.c : rules.sitePos(w.vid, k);
        out[k] = [w.c[0] + (sp[0] - VV.c[0]) * w.scale, w.c[1] + (sp[1] - VV.c[1]) * w.scale];
      }
      return out;
    },
    // population plan for a tier: archetypes for the pool (deterministic, so every device shows the same village)
    plan: function (rules, vid, tier) {
      var caps = rules.capsFor(tier), out = [], r = rules.rng(rules.hash("pop:" + vid));
      for (var i = 0; i < caps.pop; i++) out.push({ arch: rules.ARCH[Math.floor(r() * rules.ARCH.length)], seed: i, speed: 1.2 + r() * 0.8 });
      return { caps: caps, pop: out };
    },
    // LOD decision for one NPC (0 hidden + off-screen sim, 1 simple, 2 full); no allocation
    lod: function (dx, dz, fx, fz, caps) {
      var d2 = dx * dx + dz * dz, s = caps.simpleDist, f = caps.fullDist;
      if (d2 > s * s) return 0;
      if (d2 > 36 && dx * fx + dz * fz < -0.35 * Math.sqrt(d2)) return 0; // behind the camera: cull
      return d2 > f * f ? 1 : 2;
    },
    // a request body for the server; wallet credentials come from the eco wallet in localStorage
    body: function (W, extra) {
      var b = {}; try { var w = JSON.parse(W.localStorage.getItem("sl_eco_w") || "null"); if (w && w.wid && w.wsec) { b.wid = w.wid; b.wsec = w.wsec; } } catch (e) {}
      try { var g = W.SL && W.SL.game, nm = (g && g.player && g.player.name) || (W.SL && W.SL.save && W.SL.save.name); if (nm) b.name = String(nm).slice(0, 24); } catch (e) {}
      for (var k in extra) b[k] = extra[k];
      return b;
    },
    base: function (W) { var s = W.SL_SERVER; return typeof s === "string" && /^https?:\/\//.test(s) ? s.replace(/\/+$/, "") : ""; },
    fmt: function (n) { n = Math.round(n || 0); return n >= 10000 ? (n / 1000).toFixed(1) + "k" : String(n); },
    left: function (ms) { ms = Math.max(0, ms); var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000); return h >= 48 ? Math.floor(h / 24) + "d" : h ? h + "h " + m + "m" : m + "m"; }
  };
  G.__slVillage140Core = Core;

  /* ================= in-game runtime ================= */
  if (typeof window === "undefined" || !window.document || window.__slVillage140NoAuto) return;
  var W = window;
  if (W.__slVillage140) return;
  var R = W.__slVillage140 = { core: Core, on: false, started: false, err: null, view: null, me: null, offline: false, stats: null };

  // switch watcher: reads one flag, nothing else, until the owner turns it on
  var watch = setInterval(function () { try { if (!R.started && Core.switchOn(W)) { R.started = true; clearInterval(watch); start(); } } catch (e) { R.err = String(e); } }, 4000);

  var Rules = null, ui = null, pop = null, lastFetch = 0, busy = false;
  function vxc() { try { return W.__slVxCtx137 ? W.__slVxCtx137() : null; } catch (e) { return null; } }
  function cctx() { try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } }
  function game() { return W.SL && W.SL.game; }
  function inStory(g) { try { return !!(W.__slStoryActive || (g && g.story && g.story.on) || (g && g.mode === "story")); } catch (e) { return false; } }

  function start() {
    R.on = true;
    import("./village140_rules.js?v=up140").then(function () {
      Rules = G.__slVillage140Rules; if (!Rules) throw new Error("rules missing");
      css(); ui = buildUI(); fetchState(true);
      setInterval(function () { try { loop(); } catch (e) { R.err = String(e); } }, 1000);
    }).catch(function (e) { R.err = String(e); R.on = false; });
  }
  function css() { var l = W.document.createElement("link"); l.rel = "stylesheet"; l.href = "village140.css?v=up140"; W.document.head.appendChild(l); }

  /* ---------------- network (graceful offline) ---------------- */
  function post(op, extra) {
    var b = Core.base(W); if (!b) return Promise.resolve({ s: 0, j: null });
    var ac = typeof AbortController !== "undefined" ? new AbortController() : null, to = setTimeout(function () { try { ac && ac.abort(); } catch (e) {} }, 9000);
    return fetch(b + "/api/village/" + op, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Core.body(W, extra || {})), cache: "no-store", signal: ac ? ac.signal : undefined })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }, function () { return { s: r.status, j: null }; }); })
      .catch(function () { return { s: 0, j: null }; })
      .then(function (x) { clearTimeout(to); return x; });
  }
  function keep(v) { if (!v) return; R.view = v; R.offline = false; try { W.localStorage.setItem("sl140v", JSON.stringify({ at: Date.now(), v: v })); } catch (e) {} }
  function cached() { try { var c = JSON.parse(W.localStorage.getItem("sl140v") || "null"); return c && c.v ? c.v : null; } catch (e) { return null; } }
  function fetchState(withMe) {
    if (busy) return; busy = true; lastFetch = Date.now();
    post(withMe ? "me" : "state", {}).then(function (x) {
      busy = false;
      if (x.s === 200 && x.j && x.j.live === false) { R.view = R.view || cached(); R.offline = true; R.closed = true; render(); return; }
      if (x.s === 200 && x.j && x.j.view) { keep(x.j.view); if (x.j.me) { R.me = x.j.me; R.elig = x.j.elig; } }
      else if (x.s === 401 || x.s === 403) { return post("state", {}).then(function (y) { if (y.s === 200 && y.j && y.j.view) keep(y.j.view); else offline(); render(); }); }
      else offline();
      render();
    });
  }
  function offline() { R.offline = true; if (!R.view) R.view = cached(); if (!R.view && Rules) { var now = Date.now(), S = Rules.newWorld("base", now); R.view = Rules.publicView(S, now); R.view.local = true; } }
  function act(op, args, okMsg) {
    if (R.offline) { toast("The village network is offline. Try again soon."); return; }
    post("act", { op: op, args: args || {} }).then(function (x) {
      if (x.j && x.j.view) keep(x.j.view);
      if (x.s === 200 && x.j && x.j.ok) { toast(okMsg || "Done."); fetchState(true); }
      else if (x.s === 0) { offline(); toast("The village network is offline. Try again soon."); }
      else toast(errText(x.j && (x.j.err || x.j.error), x.j && x.j.miss));
      render();
    });
  }
  var ERR = { not_eligible: "You're not eligible yet", citizen: "Become a citizen first", citizen_days: "Citizens of 3+ days only", rank: "Reach level 10 (or rank 3)", reputation: "Need 300 reputation here",
    quest: "Finish the Trial of the Keystone", rogue: "Rogue shinobi can't hold office", banned: "Not allowed", cooldown: "Cooldown active", term_limit: "Term limit reached", already_leader: "You already lead a village",
    registered: "Already registered", candidate_elsewhere: "Already a candidate elsewhere", already_voted: "You already voted in this election", voting_closed: "Voting is closed", registration_closed: "Registration is closed",
    forbidden: "Your office doesn't allow that", over_daily_cap: "Over today's treasury limit", funds: "Not enough funds", insufficient_funds: "Not enough Mon in your wallet", too_many_votes_here: "Too many votes from this network",
    not_citizen_before_election: "Only citizens from before this election can vote", account_too_new: "Account too new to vote", level: "Level too low", council_refuses: "The Council refuses (approval too low)", peace_cooldown: "Too soon after peace" };
  function errText(e, miss) { if (miss && miss.length) return "Not yet: " + miss.map(function (m) { return ERR[m] || m; }).join(", "); return ERR[e] || (e ? String(e).replace(/_/g, " ") : "Couldn't do that"); }

  /* ---------------- per-second loop: wrap render, refresh, ceremony, population plan ---------------- */
  function loop() {
    var g = game(); if (!g) return;
    wrap(g);
    var hidden = W.document.hidden, gap = hidden ? 120000 : ui && ui.open ? 15000 : 45000;
    if (Date.now() - lastFetch > gap) fetchState(!!(ui && ui.open));
    var w = inStory(g) ? null : Core.where(g, vxc(), Rules);
    if (!w) { if (pop) pop.hide(); R.here = null; } else { R.here = w; if (!pop || pop.vid !== w.vid || pop.mode !== w.mode || pop.tier !== Core.tierOf(W.SL, W.__slPerf127)) { if (pop) pop.dispose(); pop = makePop(g, w); } if (pop) pop.second(); }
    ceremony(w); ambient(g);
    if (ui) ui.badge();
  }
  /*hg153{ up153 hook guard: copy the other modules' "__" marks onto a new wrapper, skip when our own wrapper is already in the chain, depth cap 32 */function hg153on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg153has(f,t){for(var i=0;f&&i<64;i++,f=f._sl153in)if(f._sl153===t||f["__"+t])return true;return false;}function hg153cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg153cap[t]){hg153cap[t]=1;try{console.warn("up153: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg153mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl153=t;w._sl153in=f||null;return w;}function hg153dd(a){if(!Array.isArray(a))return a;var s=new Set();return a.filter(function(x){if(!x)return false;var k=x.id!=null?"i"+x.id:"n"+x.name+"@"+x.at;if(s.has(k))return false;s.add(k);return true;});}/*}hg153*/
  function wrap(g) {
    if (!g.render || g.render.__v140) return;
    var HG = hg153on("slWrapGuard"); if (HG && (hg153has(g.render, "v140") || hg153cap(g.render, "__slDepth", "render"))) return;
    var orig = g.render;
    var wrapped = function () { try { if (pop && R.here) pop.frame(); } catch (e) { R.err = String(e); } return orig.apply(this, arguments); };
    if (HG) hg153mark(wrapped, orig, "__slDepth", "v140"); wrapped.__v140 = 1; g.render = wrapped;
  }

  /* ---------------- System 1 + 3: NPC leaders, officials, guards and villagers (pooled, LOD, capped) ---------------- */
  function makePop(g, w) {
    var C = cctx() || {}, V = vxc() || {}, T = Object.assign({}, V.T3 || {}, C.T3 || {}), TER = C.TER || {};
    if (!T.Mesh || !g.scene) return null;
    var ground = TER.height || C.height || V.height || function () { return 0; };
    var tier = Core.tierOf(W.SL, W.__slPerf127), P = Core.plan(Rules, w.vid, tier), caps = P.caps, L = Core.layout(Rules, w);
    var root = new T.Group(); root.name = "village140"; g.scene.add(root);
    var geo = { body: new T.CylinderGeometry(0.28, 0.36, 1.1, tier >= 2 ? 8 : 5), head: new T.SphereGeometry(0.22, tier >= 2 ? 10 : 6, tier >= 2 ? 8 : 5), hat: new T.ConeGeometry(0.42, 0.28, tier >= 2 ? 10 : 6), spark: new T.SphereGeometry(0.12, 4, 3) };
    var mats = {}; function mat(c) { if (!mats[c]) mats[c] = new T.MeshLambertMaterial({ color: c }); return mats[c]; }
    var ARCH_COL = { villager: 0x8a7a64, merchant: 0xb5763a, student: 0x4a6fa5, medic: 0xe9eef2, guard: 0x3b4450, elder: 0x6e5b7b, kid: 0xd9a441, worker: 0x6b5a48 };
    function figure(robe, skin, hatCol, scale) {
      var f = new T.Group(), b = new T.Mesh(geo.body, mat(robe)), h = new T.Mesh(geo.head, mat(skin)); b.position.y = 0.55; h.position.y = 1.32; f.add(b); f.add(h);
      if (hatCol != null) { var ht = new T.Mesh(geo.hat, mat(hatCol)); ht.position.y = 1.55; f.add(ht); }
      f.scale.setScalar(scale || 1); f.visible = false; root.add(f); return f;
    }
    function spot(name, i) { var s = L[name] || L.plaza; var a = i * 2.39996; return [s[0] + Math.cos(a) * (1.5 + (i % 4)), s[1] + Math.sin(a) * (1.5 + (i % 4))]; }
    var npcs = [];
    // the leader (System 1): whoever holds the seat; an NPC leader uses their own look, a player leader shows as a figure in office colours
    var LD = Rules.LEADERS[w.vid];
    npcs.push({ kind: "leader", f: figure(LD.look.robe, LD.look.skin, LD.look.trim, 1.08), x: 0, z: 0, tx: 0, tz: 0, site: "gov", spd: 1.1, ph: 0, i: 0 });
    var govN = Math.min(caps.gov, 7) - 1;
    for (var gi = 0; gi < govN; gi++) { var role = Rules.APPOINTABLE[gi] || "council"; npcs.push({ kind: "official", role: role, f: figure(0x2d3440, 0xd9b08c, 0x9a8a5a, 1), x: 0, z: 0, tx: 0, tz: 0, site: Rules.ROLE_SITE[role] || "gov", spd: 1.3, ph: gi, i: gi + 1 }); }
    for (var gu = 0; gu < caps.guards; gu++) npcs.push({ kind: "guard", arch: "guard", f: figure(0x3b4450, 0xc79a74, 0x22262c, 1), x: 0, z: 0, tx: 0, tz: 0, site: "gov", spd: 1.4, ph: gu, i: gu + 10, escort: 1 });
    for (var pi = 0; pi < P.pop.length; pi++) { var p = P.pop[pi]; npcs.push({ kind: "pop", arch: p.arch, f: figure(ARCH_COL[p.arch] || 0x8a7a64, 0xd8b08a, p.arch === "elder" ? 0x5a5a5a : null, p.arch === "kid" ? 0.7 : 1), x: 0, z: 0, tx: 0, tz: 0, site: "home", spd: p.speed, ph: pi, i: pi + 20 }); }
    // fireworks pool (System 4 inauguration, System 9 festivals): fixed count per tier
    var sparks = []; for (var si = 0; si < caps.fireworks; si++) { var sm = new T.Mesh(geo.spark, mat([0xffd25a, 0xff6a5a, 0x7ad8ff, 0xb6ff7a][si % 4])); sm.visible = false; root.add(sm); sparks.push({ m: sm, vx: 0, vy: 0, vz: 0, life: 0 }); }
    var frameN = 0, lastT = 0, fireAt = 0;
    var me = {
      vid: w.vid, mode: w.mode, tier: tier, caps: caps, n: npcs.length,
      second: function () { // schedule simulation once per second, also for off-screen NPCs (cheap: one target lookup)
        var v = R.view && R.view.vil && R.view.vil[w.vid], mood = Rules.moodFor(R.view, w.vid, Date.now()), hr = new Date().getHours();
        for (var i = 0; i < npcs.length; i++) {
          var n = npcs[i], site = n.site;
          if (n.kind === "pop") site = Rules.schedSite(n.arch, hr, mood);
          else if (n.kind === "guard") site = mood === "flee" ? "gate" : "gov";
          else if (n.kind === "leader") site = mood === "gather" ? "plaza" : hr >= 7 && hr < 19 ? "gov" : hr < 7 ? "home" : "memorial";
          if (site !== n.site || (n.tx === 0 && n.tz === 0)) { n.site = site; var s = spot(site, n.i); n.tx = s[0]; n.tz = s[1]; if (n.x === 0 && n.z === 0) { n.x = s[0]; n.z = s[1]; } }
          if (n.kind === "guard" && n.i >= 10) { var ld = npcs[0]; var a = (n.i - 10) * 3.14 + 1.57; n.tx = ld.x + Math.cos(a) * 1.6; n.tz = ld.z + Math.sin(a) * 1.6; }
          if (!n.f.visible) { var dx = n.tx - n.x, dz = n.tz - n.z, d = Math.hypot(dx, dz), st = n.spd * 1.0; if (d > st) { n.x += dx / d * st; n.z += dz / d * st; } else { n.x = n.tx; n.z = n.tz; } }
        }
        if (v && v.lead) { var lf = npcs[0].f; lf.userData.name = v.lead.name; }
        if (mood === "celebrate" || mood === "gather") fireAt = fireAt || Date.now(); else fireAt = 0;
        R.stats = { npcs: npcs.length, tier: tier, mood: mood };
      },
      frame: function () {
        frameN++; if (frameN % caps.updEvery) return;
        var t = typeof performance !== "undefined" ? performance.now() : Date.now(), dt = lastT ? Math.min(0.1, (t - lastT) / 1000) * caps.updEvery : 0.016; lastT = t;
        var pp = g.player && g.player.pos, cam = g.camera; if (!pp) return;
        var fx = 0, fz = -1; if (cam && cam.matrixWorld) { var e = cam.matrixWorld.elements; fx = -e[8]; fz = -e[10]; var fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl; }
        var cx = cam && cam.position ? cam.position.x : pp.x, cz = cam && cam.position ? cam.position.z : pp.z;
        for (var i = 0; i < npcs.length; i++) {
          var n = npcs[i], lod = Core.lod(n.x - cx, n.z - cz, fx, fz, caps);
          if (!lod) { n.f.visible = false; continue; }
          var dx = n.tx - n.x, dz = n.tz - n.z, d = Math.sqrt(dx * dx + dz * dz), st = n.spd * dt;
          if (d > 0.05) { if (d > st) { n.x += dx / d * st; n.z += dz / d * st; } else { n.x = n.tx; n.z = n.tz; } n.f.rotation.y = Math.atan2(dx, dz); }
          var y = ground(n.x, n.z); n.f.position.set(n.x, (isFinite(y) ? y : 0) + (lod === 2 && d > 0.05 ? Math.abs(Math.sin(t * 0.008 + n.ph)) * 0.06 : 0), n.z);
          n.f.visible = true;
        }
        if (fireAt) {
          var ld = npcs[0];
          for (var k = 0; k < sparks.length; k++) {
            var s = sparks[k];
            if (s.life <= 0) { if (((frameN + k) % 23) === 0) { s.life = 1.6; s.m.position.set(ld.x + ((k * 7) % 11) - 5, ground(ld.x, ld.z) + 9, ld.z + ((k * 5) % 9) - 4); s.vx = Math.cos(k) * 3; s.vy = 2 + (k % 3); s.vz = Math.sin(k) * 3; s.m.visible = true; } continue; }
            s.life -= dt; s.vy -= 4 * dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt; if (s.life <= 0) s.m.visible = false;
          }
        } else for (var q = 0; q < sparks.length; q++) if (sparks[q].m.visible) { sparks[q].m.visible = false; sparks[q].life = 0; }
      },
      nearest: function (x, z, r) { var b = null, bd = r * r; for (var i = 0; i < npcs.length; i++) { var n = npcs[i]; if (!n.f.visible) continue; var d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z); if (d < bd) { bd = d; b = n; } } return b; },
      hide: function () { for (var i = 0; i < npcs.length; i++) npcs[i].f.visible = false; root.visible = false; },
      dispose: function () { try { g.scene.remove(root); } catch (e) {} for (var k in geo) try { geo[k].dispose(); } catch (e) {} for (var m in mats) try { mats[m].dispose(); } catch (e) {} }
    };
    root.visible = true;
    return me;
  }

  /* ---------------- ambient lines + NPC requests (System 3 / 8) ---------------- */
  var lastLine = 0;
  function ambient(g) {
    if (!pop || !R.here || !g.player || Date.now() - lastLine < 9000) return;
    var p = g.player.pos, n = pop.nearest(p.x, p.z, 3.2); if (!n) return; lastLine = Date.now();
    var vid = R.here.vid, rep = R.me && R.me.rep ? R.me.rep[vid] || 0 : 0, line;
    if (n.kind === "leader") { var v = R.view && R.view.vil[vid]; line = v && v.lead.kind === "npc" ? Rules.LEADERS[vid].name + ": " + Rules.LEADERS[vid].lines[v.wars && v.wars.length ? "war" : "greet"] : (v ? v.lead.name : Rules.N.leader) + " nods at you."; }
    else if (n.kind === "official") line = Rules.ROLE_NAME[n.role] + ": " + (Rules.ROLE_LINES[n.role] || "");
    else line = Rules.ambientLine(R.view, vid, n.arch || "guard", n.i + Math.floor(Date.now() / 60000), rep, false);
    bubble(line, n.kind === "pop" && Rules.QUESTS[n.arch] ? n : null);
  }

  /* ---------------- inauguration overlay (System 4: 8 beats, 75 s) ---------------- */
  function ceremony(w) {
    var el = ui && ui.cer; if (!el) return;
    var vid = w ? w.vid : null, v = vid && R.view && R.view.vil[vid], cer = v && v.cer, now = Date.now();
    if (!cer || now < cer.at || now > cer.at + cer.dur) { if (el.style.display !== "none") el.style.display = "none"; return; }
    var b = Rules.ceremonyBeat(Object.assign({ vid: vid }, cer), (now - cer.at) / 1000);
    el.style.display = "block"; el.firstChild.textContent = b.cap; el.lastChild.style.width = Math.min(100, (now - cer.at) / cer.dur * 100) + "%";
  }

  /* ---------------- UI (System 2, 4, 5, 6, 7, 9): one button + one panel, phone and desktop ---------------- */
  var D = W.document;
  function h(tag, cls, text) { var e = D.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(label, fn, cls) { var b = h("button", "v140-b" + (cls ? " " + cls : ""), label); b.type = "button"; b.addEventListener("click", function (ev) { ev.stopPropagation(); fn(); }); return b; }
  function toast(t) { var e = h("div", "v140-toast", t); D.body.appendChild(e); setTimeout(function () { e.remove(); }, 3200); }
  function bubble(t, questNpc) {
    var e = h("div", "v140-bubble", t); if (questNpc && R.me && R.me.cit) { var q = Rules.QUESTS[questNpc.arch]; var id = R.here.vid + ":" + questNpc.arch + ":" + questNpc.i + ":" + new Date().toDateString(); e.appendChild(btn(q.title, function () { act("req.claim", { id: id, kind: q.kind }, "Request noted. Come back when it's done."); })); }
    D.body.appendChild(e); setTimeout(function () { e.remove(); }, 6000);
  }
  var TABS = [["home", "Village"], ["gov", "Government"], ["dip", "Diplomacy"], ["eco", "Economy"], ["el", "Election"], ["news", "News"]];
  function buildUI() {
    var fab = btn("\u26E9", function () { U.open ? close() : open(); }, "v140-fab"); fab.title = "Village"; fab.setAttribute("aria-label", "Village"); D.body.appendChild(fab);
    var dot = h("span", "v140-dot"); fab.appendChild(dot);
    var panel = h("div", "v140-panel"); panel.style.display = "none"; D.body.appendChild(panel);
    ["keydown", "keyup", "pointerdown", "touchstart", "wheel"].forEach(function (ev) { panel.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
    var head = h("div", "v140-head"), title = h("b", null, "Villages"), sel = h("select", "v140-sel"); Rules.VIDS.forEach(function (id) { var o = h("option", null, Rules.VILLAGES[id].name); o.value = id; sel.appendChild(o); });
    sel.addEventListener("change", function () { U.vid = sel.value; render(); });
    head.appendChild(title); head.appendChild(sel); head.appendChild(btn("\u2715", close, "v140-x")); panel.appendChild(head);
    var tabs = h("div", "v140-tabs"); TABS.forEach(function (t) { tabs.appendChild(btn(t[1], function () { U.tab = t[0]; render(); }, "v140-tab")); }); panel.appendChild(tabs);
    var status = h("div", "v140-status"); panel.appendChild(status);
    var body = h("div", "v140-body"); panel.appendChild(body);
    var cer = h("div", "v140-cer"); cer.appendChild(h("div", "v140-cap")); var bar = h("div", "v140-bar"); cer.appendChild(bar); cer.style.display = "none"; D.body.appendChild(cer);
    var U = { open: false, tab: "home", vid: "leaf", fab: fab, dot: dot, panel: panel, sel: sel, tabs: tabs, status: status, body: body, cer: cer,
      badge: function () { var v = R.view, live = v && v.ev && v.ev.length; dot.style.display = live ? "block" : "none"; } };
    function open() { U.open = true; if (R.here) U.vid = R.here.vid; else if (R.me && R.me.cit) U.vid = R.me.cit.vid; sel.value = U.vid; panel.style.display = "flex"; fetchState(true); render(); }
    function close() { U.open = false; panel.style.display = "none"; }
    return U;
  }
  function row(k, v) { var r = h("div", "v140-row"); r.appendChild(h("span", null, k)); r.appendChild(h("b", null, v)); return r; }
  function sec(t) { return h("div", "v140-sec", t); }
  function render() {
    var U = ui; if (!U || !U.open) return;
    var v = R.view, vid = U.vid, N = Rules.N, b = U.body; b.textContent = "";
    for (var i = 0; i < U.tabs.children.length; i++) U.tabs.children[i].classList.toggle("on", TABS[i][0] === U.tab);
    U.status.textContent = R.offline ? (v && v.local ? "Offline: showing a local preview. Nothing can be changed right now." : "Offline: showing the last saved view. Nothing can be changed right now.") : "";
    if (!v || !v.vil) { b.appendChild(h("p", null, "Loading the villages...")); return; }
    var V = v.vil[vid], me = R.me || {}, off = me.office, myVid = me.cit && me.cit.vid, isLead = off && off.role === "leader" && off.vid === vid, now = Date.now();
    if (U.tab === "home") {
      b.appendChild(row(N.leader, V.lead.name + (V.lead.kind === "npc" ? " (" + Rules.LEADERS[vid].title + ")" : V.lead.acting ? " (acting)" : "")));
      if (V.lead.termEnd) b.appendChild(row("Term ends in", Core.left(V.lead.termEnd - now)));
      [["Population", Core.fmt(V.population)], ["Military", Core.fmt(V.military)], ["Treasury", Core.fmt(V.funds) + " " + N.currency], ["Missions", V.missions], ["Security", V.security + "%"], ["Reputation", V.reputation + "%"], ["Approval", V.approval + "%"], ["Threat", V.threat + "%"],
        ["Wars", V.wars.length ? V.wars.map(nm).join(", ") : "none"], ["Alliances", V.alliances.length ? V.alliances.map(nm).join(", ") : "none"], ["Trade routes", V.trades.length], ["Borders", V.border + ", " + V.posture]].forEach(function (x) { b.appendChild(row(x[0], String(x[1]))); });
      b.appendChild(sec("You"));
      b.appendChild(row("Citizen of", myVid ? Rules.VILLAGES[myVid].name : "nowhere yet"));
      b.appendChild(row("Reputation here", (me.rep && me.rep[vid] || 0) + " (" + Rules.repTier(me.rep && me.rep[vid]) + ")"));
      if (off) b.appendChild(row("Office", Rules.ROLE_NAME[off.role] + ", " + Rules.VILLAGES[off.vid].short));
      if (myVid !== vid) b.appendChild(btn("Become a citizen of " + Rules.VILLAGES[vid].short, function () { act("citizen.set", { vid: vid }, "You're now a citizen of " + Rules.VILLAGES[vid].short + "."); }));
      else {
        b.appendChild(btn(me.avail ? "Stop offering to serve" : "Offer to serve in an office", function () { act("avail.set", { on: !me.avail }); }));
        b.appendChild(btn("Donate 100 " + N.currency + " to the treasury", function () { act("donate", { vid: vid, n: 100 }, "Thank you! The treasury grows."); }));
        if ((me.q || 0) < 3) b.appendChild(btn(N.quest + " (step " + ((me.q || 0) + 1) + " of 3)", function () { act("quest.step", { vid: vid }, "The Council elder notes your progress."); }));
      }
      var live = (v.ev || []).filter(function (e) { return !e.vid || e.vid === vid; });
      if (live.length) { b.appendChild(sec("Happening now")); live.forEach(function (e) { var r = h("div", "v140-card"); r.appendChild(h("b", null, e.name)); r.appendChild(h("span", null, " ends in " + Core.left(e.t1 - now) + " \u00B7 " + e.n + " joined")); r.appendChild(btn("Join", function () { act("ev.join", { id: e.id }, "You joined " + e.name + "."); })); if (Rules.EVENTS[e.kind].done) r.appendChild(btn("Report done", function () { act("ev.done", { id: e.id }, "Reported. Rewards sent."); })); b.appendChild(r); }); }
      if (isLead || off) b.appendChild(btn("Use your office", function () { U.tab = "gov"; render(); }, "v140-primary"));
    } else if (U.tab === "gov") {
      b.appendChild(row(N.leader, V.lead.name)); for (var r in V.gov.off) b.appendChild(row(Rules.ROLE_NAME[r], V.gov.off[r].name + (V.gov.off[r].kind === "player" ? " \u2605" : "")));
      b.appendChild(row(N.council, V.gov.council.join(", ")));
      if (V.imp) b.appendChild(row("Impeachment petition", V.imp.n + " / " + V.imp.need));
      if (V.lead.kind === "player" && myVid === vid && !isLead) b.appendChild(btn("Sign the impeachment petition", function () { act("impeach.sign", { vid: vid }, "Signed."); }));
      if (isLead) {
        b.appendChild(sec("Leader orders"));
        b.appendChild(h("p", "v140-hint", "Appoint by a player's public id (they must be a citizen who offered to serve)."));
        var inp = h("input", "v140-in"); inp.placeholder = "Player id"; inp.maxLength = 16; b.appendChild(inp);
        Rules.APPOINTABLE.forEach(function (role) { b.appendChild(btn("Appoint " + Rules.ROLE_NAME[role], function () { act("appoint", { vid: vid, role: role, key: inp.value.trim() }, "Appointed."); })); });
        var ann = h("input", "v140-in"); ann.placeholder = "Announcement to the village"; ann.maxLength = 160; b.appendChild(ann); b.appendChild(btn("Announce", function () { act("announce", { vid: vid, text: ann.value }, "Announced."); }));
        ["military", "security", "medicine", "missions", "build", "festival"].forEach(function (k) { b.appendChild(btn("Spend 300 on " + k, function () { act("treasury.spend", { vid: vid, kind: k, n: 300 }, "Spent."); })); });
        b.appendChild(btn("Call village defense", function () { act("event.call", { vid: vid, kind: "defense" }, "Defenders called."); }));
        b.appendChild(btn("Retire", function () { if (W.confirm("Retire as " + N.leaderOf(vid) + "?")) act("resign", { vid: vid }, "You retired."); }, "v140-danger"));
      } else if (off && off.vid === vid) {
        b.appendChild(sec(Rules.ROLE_NAME[off.role]));
        (Rules.PERMS[off.role] || []).forEach(function (p) { var m = /^treasury\.spend:(\w+)/.exec(p); if (m) b.appendChild(btn("Spend 200 on " + m[1], function () { act("treasury.spend", { vid: vid, kind: m[1], n: 200 }, "Spent."); })); else if (p === "rogue.respond") b.appendChild(btn("Respond to rogue threat (200)", function () { act("rogue.respond", { vid: vid, n: 200 }, "The " + N.veilCorps + " moves out."); })); });
      }
    } else if (U.tab === "dip") {
      var map = h("div", "v140-map");
      Rules.VIDS.forEach(function (id) { var c = Rules.VILLAGES[id].c, d = h("div", "v140-pin" + (id === vid ? " on" : ""), Rules.VILLAGES[id].short); d.style.left = (50 + c[0] / 45) + "%"; d.style.top = (50 + c[1] / 45) + "%"; d.style.borderColor = Rules.VILLAGES[id].color; map.appendChild(d); });
      (v.cars || []).forEach(function (cv) { var p = Rules.caravanPos(cv, now), d = h("div", "v140-car"); d.style.left = (50 + p[0] / 45) + "%"; d.style.top = (50 + p[1] / 45) + "%"; map.appendChild(d); });
      b.appendChild(map);
      Rules.VIDS.forEach(function (o) { if (o === vid) return; var L = v.rel[Rules.pairKey(vid, o)]; var r = h("div", "v140-card"); r.appendChild(h("b", null, Rules.VILLAGES[o].short + ": " + L.st)); r.appendChild(h("span", null, " opinion " + Math.round((v.op[o] || {})[vid] || 0)));
        if (isLead) {
          if (L.st === "war") r.appendChild(btn("Propose peace", function () { act("peace.propose", { vid: vid, to: o }, "Peace proposed."); }));
          if (L.st === "peace") { r.appendChild(btn("Propose alliance", function () { act("alliance.propose", { vid: vid, to: o }, "Alliance proposed."); })); r.appendChild(btn("Declare war", function () { if (W.confirm("Declare war on " + Rules.VILLAGES[o].short + "?")) act("war.declare", { vid: vid, to: o }, "War declared."); }, "v140-danger")); }
          if (L.st === "alliance") r.appendChild(btn("Request support", function () { act("support.request", { vid: vid, to: o }, "Support requested."); }));
          if (L.st !== "war") { r.appendChild(btn("Trade food for iron", function () { act("trade.propose", { vid: vid, to: o, give: { res: "food", n: 60 }, get: { res: "iron", n: 30 } }, "Trade proposed."); })); r.appendChild(btn("Send envoy", function () { act("envoy.send", { vid: vid, to: o }, "Envoy sent."); })); }
        }
        b.appendChild(r); });
      var props = (v.props || []).filter(function (p) { return p.to === vid; });
      if (props.length) { b.appendChild(sec("Proposals for " + Rules.VILLAGES[vid].short)); props.forEach(function (p) { var r = h("div", "v140-card", p.kind + " from " + Rules.VILLAGES[p.from].short); if (isLead) { r.appendChild(btn("Accept", function () { act("proposal.answer", { vid: vid, id: p.id, yes: true }, "Accepted."); })); r.appendChild(btn("Refuse", function () { act("proposal.answer", { vid: vid, id: p.id, yes: false }, "Refused."); })); } b.appendChild(r); }); }
      b.appendChild(sec("Border zones")); (Rules.ZONES || []).forEach(function (z) { b.appendChild(row(z.name, v.zones[z.id] === "shared" ? "shared" : Rules.VILLAGES[v.zones[z.id]].short)); });
    } else if (U.tab === "eco") {
      Rules.RES.forEach(function (k) { b.appendChild(row(Rules.RES_NAME[k], Core.fmt(V.resources[k]) + (k === "mon" ? "" : " \u00B7 " + V.prices[k] + " " + N.currency) + (V.shortages.indexOf(k) >= 0 ? " \u26A0 short" : ""))); });
      var cars = (v.cars || []).filter(function (c) { return c.from === vid || c.to === vid || (myVid && v.rel[Rules.pairKey(myVid, c.from)] && v.rel[Rules.pairKey(myVid, c.from)].st === "war"); });
      b.appendChild(sec("Caravans on the road"));
      if (!cars.length) b.appendChild(h("p", "v140-hint", "No caravans right now."));
      cars.forEach(function (c) { var r = h("div", "v140-card", Rules.VILLAGES[c.from].short + " \u2192 " + Rules.VILLAGES[c.to].short + " \u00B7 arrives in " + Core.left(c.arr - now) + " \u00B7 " + c.esc + " escorts");
        if (myVid === c.from || myVid === c.to) r.appendChild(btn("Escort", function () { act("escort.join", { id: c.id }, "Stay near the caravan to protect it."); R.escort = c.id; }));
        else if (myVid) r.appendChild(btn("Intercept", function () { act("intercept.join", { id: c.id }, "Catch up with the caravan."); R.escort = c.id; }));
        r.appendChild(btn("Check in here", function () { var p = game() && game().player && game().player.pos; if (p) act("escort.check", { id: c.id, x: p.x, z: p.z }, "Checked in."); }));
        r.appendChild(btn("Claim reward", function () { act("escort.claim", { id: c.id }, "Reward claimed."); }));
        b.appendChild(r); });
    } else if (U.tab === "el") {
      var E = V.el;
      if (!E) b.appendChild(row("Next election", V.nextEl ? (V.nextEl > now ? "in " + Core.left(V.nextEl - now) : "opening soon") : "near the end of the term"));
      else {
        b.appendChild(row("Stage", { reg: "Registration", vote: "Voting", council: N.council + " review", inaug: "Inauguration" }[E.ph] || E.ph)); b.appendChild(row("Stage ends in", Core.left(E.t1 - now)));
        E.cands.forEach(function (c) { var r = h("div", "v140-card"); r.appendChild(h("b", null, c.name)); r.appendChild(h("span", null, " rep " + c.rep + (c.votes != null ? " \u00B7 " + c.votes + " votes" : ""))); if (E.ph === "vote" && myVid === vid) r.appendChild(btn("Vote", function () { act("vote", { vid: vid, cand: c.id }, "Your vote is counted."); })); b.appendChild(r); });
        if (E.ph === "reg" && myVid === vid) {
          var miss = R.elig && R.elig[vid] || [];
          if (Core.isRogue(W)) b.appendChild(h("p", "v140-hint", "Rogue shinobi can't run for office."));
          else if (miss.length) b.appendChild(h("p", "v140-hint", errText(null, miss)));
          else b.appendChild(btn("Register as a candidate", function () { act("cand.register", { vid: vid }, "You're on the ballot!"); }, "v140-primary"));
        }
      }
      b.appendChild(sec("Requirements")); ["Citizen for 3+ days", "Level 10 or rank 3", "300 reputation in this village", "Finish the " + N.quest, "Not rogue, not banned", "Max 2 terms in 120 days, 28-day cooldown after a term"].forEach(function (t) { b.appendChild(h("div", "v140-li", t)); });
      if (me.cid) b.appendChild(row("Your public id", me.cid));
    } else if (U.tab === "news") {
      (v.news || []).slice().reverse().forEach(function (n) { if (n.vid && n.vid !== vid) return; b.appendChild(h("div", "v140-news", n.text)); });
    }
  }
  function nm(id) { return Rules.VILLAGES[id] ? Rules.VILLAGES[id].short : id; }
  R.off = function () { try { if (pop) pop.dispose(); pop = null; if (ui) { ui.fab.remove(); ui.panel.remove(); ui.cer.remove(); ui = null; } R.on = false; } catch (e) {} };
})();
