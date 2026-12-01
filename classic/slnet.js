/* slnet.js - Shinobi Legacy network shim (load as a plain script BEFORE everything else in index.html).
   1. window.SL_SERVER: the game server base. Change SL_DEFAULT_SERVER below once, after deploying.
      Overrides for testing: ?server=https://... in the page URL (remembered in localStorage "sl_server"),
      ?server=default to forget it.
   2. Relative "/api/..." fetches (index.html, game.js, set.js, gk2.js, bug.js) go to SL_SERVER instead of the page origin.
   3. SL_SERVER + "/mp/..." and "/api/status" calls ride one WebSocket when it is open (fewer billed requests);
      HTTP is the automatic fallback. /mp/cloud always uses HTTP.
   4. /api/status never breaks the game: if the server is down or answers with an error, a safe status is returned
      (last good status, or mobileLock:false / shutdown:false, epoch = the one this device already has), so the
      client never reloads, locks or wipes because the server is unreachable.
   5. up35 fast lane: while the socket is open and the server answered /mp/sync with fast:1, the player's position
      (and their shadow clones) goes out as small {"t":"p"} frames while something changes (10 a second, 15 in a duel or near a hostile player),
      and other players' frames arrive pushed by the server ({"t":"P"}) and go straight into mpx.js's interpolation
      buffer (100 ms behind). mpx.js then runs its full /mp/sync only every 0.5 s (0.15 s in a duel, at once after a
      jutsu or a hit). Old servers never say fast:1, so nothing changes there. Console: __SLnetStats().
   Every part is wrapped: if anything here throws, the original fetch is used. */
(function () {
  "use strict";
  var SL_DEFAULT_SERVER = "https://shinobi-legacy.sotrixy08.workers.dev";   // <- the one line to change after deploying
  var SL_TEST_SERVER = "";   // optional separate server for the shinobi-pubtest / shinobi-testserver hosts ("" = same server)
  var W = window, realFetch = W.fetch && W.fetch.bind(W);
  if (!realFetch || W.__slNet) return;
  W.__slNet = 1;
  function trimBase(u) { return String(u || "").replace(/\/+$/, ""); }
  try {
    var q = new URLSearchParams(location.search).get("server");
    if (q === "default") localStorage.removeItem("sl_server");
    else if (q && /^https?:\/\/[^\s"'<>]+$/.test(q)) localStorage.setItem("sl_server", trimBase(q));
  } catch (e) {}
  var base = "";
  try { base = W.SL_SERVER || localStorage.getItem("sl_server") || ""; } catch (e) { base = W.SL_SERVER || ""; }
  if (!base && SL_TEST_SERVER) { try { if (/shinobi-pubtest|shinobi-testserver/.test(location.hostname)) base = SL_TEST_SERVER; } catch (e) {} }
  base = trimBase(base || SL_DEFAULT_SERVER);
  W.SL_SERVER = base;

  var EPK = "shinobi_legacy_server_epoch", lastStatus = null;
  function safeStatus() {
    var ep = "base"; try { ep = localStorage.getItem(EPK) || "base"; } catch (e) {}
    var s = {};
    if (lastStatus) for (var k in lastStatus) if (Object.prototype.hasOwnProperty.call(lastStatus, k)) s[k] = lastStatus[k];
    s.offline = true; s.shutdown = false; s.until = null; s.mobileLock = false; s.epoch = ep; s.now = Date.now();
    delete s.build; delete s.gkAnn; delete s.error;
    return s;
  }
  function jsonResponse(status, obj) {
    if (!(status >= 200 && status <= 599)) status = 502;
    return new Response(JSON.stringify(obj == null ? {} : obj), { status: status, headers: { "content-type": "application/json" } });
  }
  function isStatus(path) { return /^\/api\/status(\?|$)/.test(path); }
  function finishStatus(p) {
    return p.then(function (r) {
      return r.clone().json().then(function (j) {
        if (r.ok && j && typeof j === "object" && !j.error && typeof j.epoch === "string") { lastStatus = j; return r; }
        return jsonResponse(200, safeStatus());
      }, function () { return jsonResponse(200, safeStatus()); });
    }, function () { return jsonResponse(200, safeStatus()); });
  }

  // ---------------------------------------------------------------- WebSocket rpc
  var ws = null, wsOpen = false, wsNext = 0, wsDelay = 2000, rid = 0, pend = {}, wsFails = 0;
  var NOW = function () { try { return W.performance.now(); } catch (e) { return Date.now(); } };
  // ---------------------------------------------------------------- stats (__SLnetStats)
  var ST = { rtt: null, rttWs: null, rttHttp: null, opens: 0, closes: 0, http: 0, wsRpc: 0, fastSrv: false, ev: {} };
  function mark(k) { var a = ST.ev[k] || (ST.ev[k] = []), t = NOW(); a.push(t); while (a.length && t - a[0] > 3000) a.shift(); }
  function hz(k) { var a = ST.ev[k] || [], t = NOW(); while (a.length && t - a[0] > 3000) a.shift(); return Math.round(a.length / 3 * 10) / 10; }
  function rttAdd(kind, ms) { if (!(ms >= 0) || ms > 10000) return; var k = kind === "ws" ? "rttWs" : "rttHttp"; ST[k] = ST[k] == null ? ms : ST[k] * 0.8 + ms * 0.2; ST.rtt = ST[k]; }
  function wsUrl() { return base.replace(/^http/i, "ws") + "/mp/ws"; }
  function wsStart() {
    if (ws || Date.now() < wsNext || typeof W.WebSocket !== "function" || !/^https?:/i.test(base)) return;
    try { ws = new W.WebSocket(wsUrl()); } catch (e) { ws = null; wsNext = Date.now() + wsDelay; return; }
    var me = ws;
    me.onopen = function () { if (ws !== me) return; wsOpen = true; wsDelay = 2000; wsFails = 0; ST.opens++; };
    me.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m && m.t === "P") { fastRx(m); return; }
      if (m && m.t === "lg") { try { W.__SLlgPush && W.__SLlgPush(m); } catch (e) {} return; }
      if (m && m.t === "teaser") { try { W.__slTeaserPush && W.__slTeaserPush(m); } catch (e) {} return; }
      if (m && m.t === "shopcd") { try { W.__slShopCdPush && W.__slShopCdPush(m); } catch (e) {} return; }   // up122: Item Shop countdown
      if (m && m.t === "reload") { try { W.__slReloadPush && W.__slReloadPush(m); } catch (e) {} return; }
      var p = m && pend[m.i]; if (!p) return;
      delete pend[m.i]; clearTimeout(p.to);
      if (p.sync) { rttAdd("ws", NOW() - p.at); if (m.b && m.b.fast === 1) ST.fastSrv = true; }
      p.ok(jsonResponse(m.s, m.b));
    };
    me.onclose = me.onerror = function () {
      if (ws !== me) return;
      ST.closes++; ST.fastSrv = false;
      ws = null; wsOpen = false; wsNext = Date.now() + wsDelay; wsDelay = Math.min(15000, wsDelay * 2);
      for (var k in pend) { var p = pend[k]; delete pend[k]; clearTimeout(p.to); p.retry(); }
    };
  }
  function wsKill() { var s = ws; ws = null; wsOpen = false; ST.fastSrv = false; wsNext = Date.now() + wsDelay; try { s && s.close(); } catch (e) {} for (var k in pend) { var p = pend[k]; delete pend[k]; clearTimeout(p.to); p.retry(); } }
  function viaWs(path, method, bodyText, signal, http) {
    return new Promise(function (ok, bad) {
      var b = {}; if (bodyText) { try { b = JSON.parse(bodyText); } catch (e) { http().then(ok, bad); return; } }
      var i = ++rid, done = false;
      var p = { ok: function (r) { if (!done) { done = true; ok(r); } }, retry: function () { if (!done) { done = true; http().then(ok, bad); } }, at: NOW(), sync: /^\/mp\/sync(\?|$)/.test(path) };
      p.to = setTimeout(function () { if (pend[i]) { delete pend[i]; wsFails++; if (wsFails >= 2) wsKill(); p.retry(); } }, 5000);
      pend[i] = p;
      if (signal) { if (signal.aborted) { delete pend[i]; clearTimeout(p.to); done = true; bad(new DOMException("Aborted", "AbortError")); return; }
        signal.addEventListener("abort", function () { if (pend[i]) { delete pend[i]; clearTimeout(p.to); } if (!done) { done = true; bad(new DOMException("Aborted", "AbortError")); } }); }
      try { ws.send(JSON.stringify({ t: "rpc", i: i, m: method, p: path, b: b })); ST.wsRpc++; if (p.sync) mark("sync"); }
      catch (e) { delete pend[i]; clearTimeout(p.to); p.retry(); }
    });
  }

  // ---------------------------------------------------------------- fetch wrapper
  function slFetch(input, init) {
    try {
      var url = typeof input === "string" ? input : input instanceof URL ? input.href : null;
      if (url === null && input && typeof input.url === "string") {
        var u0 = new URL(input.url);
        if (u0.origin === location.origin && /^\/api\//.test(u0.pathname) && base) return realFetch(new Request(base + u0.pathname + u0.search, input), init);
        return realFetch(input, init);
      }
      if (url === null) return realFetch(input, init);
      var path = null;
      if (/^\/api\//.test(url)) path = url;
      else if (base && url.indexOf(base + "/") === 0) path = url.slice(base.length);
      if (path === null || !base) return realFetch(input, init);
      var full = base + path, method = (init && init.method || "GET").toUpperCase();
      var http = function () { return realFetch(full, init); };
      var wsOk = (/^\/mp\//.test(path) && !/^\/mp\/(cloud|ws)(\?|$)/.test(path)) || isStatus(path);
      var p;
      if (wsOk) { wsStart(); }
      if (wsOk && wsOpen && ws && ws.readyState === 1 && (method === "GET" || method === "POST") && (!init || !init.body || typeof init.body === "string")) p = viaWs(path, method, init && init.body, init && init.signal, http);
      else {
        p = http(); ST.http++;
        if (/^\/mp\/sync(\?|$)/.test(path)) { var t0 = NOW(); mark("sync"); p = p.then(function (r) { rttAdd("http", NOW() - t0); return r; }); }
      }
      if (isStatus(path)) return finishStatus(p);
      // a busy/failed sync must look like a network blip to mpx.js (it keeps the other players on screen),
      // not like an empty world
      if (/^\/mp\/sync(\?|$)/.test(path)) return p.then(function (r) { if (r.status === 413 || r.status === 429 || r.status >= 500) throw new TypeError("server busy " + r.status); return r; });
      return p;
    } catch (e) { return realFetch(input, init); }
  }
  W.fetch = slFetch;
  W.__slNetInfo = function () { return { server: base, ws: wsOpen, pending: Object.keys(pend).length }; };

  // ---------------------------------------------------------------- fast lane (up35)
  var F = { hz: 10, hzBase: 10, hzFight: 15, hostileM: 40, mode: "base", modeAt: -1e9, idleHz: 0, cloneHz: 15, delay: 100, mp: null, last: null, lastAt: -1e9, cloneAt: -1e9, sent: 0, got: 0, bad: 0 };
  function fastOk() { return !!(wsOpen && ws && ws.readyState === 1 && ST.fastSrv); }
  // 15/s in a duel (count or fight) or with a hostile player within hostileM metres; 10/s otherwise (free-tier budget).
  // Hostile = the duel foe, or a player on the other side of the rogue line (exactly one of you is a rogue).
  function isRogue(ap) { return !!(ap && ap.rogue); }
  function hostileNear(pl, mp) {
    var me = false; try { var P = W.SL && W.SL.profile; me = !!(P && P.rogue); } catch (e) {}
    var d = mp && mp.duel, foe = d && d.foe, m2 = F.hostileM * F.hostileM;
    if (!mp || !mp.remotes || typeof mp.remotes.values !== "function") return false;
    for (var r of mp.remotes.values()) {
      if (!r || !r.pos) continue;
      var h = (foe && r.id === foe) || (isRogue(r.s && r.s.ap) !== me);
      if (h && (r.pos.x - pl.pos.x) * (r.pos.x - pl.pos.x) + (r.pos.z - pl.pos.z) * (r.pos.z - pl.pos.z) <= m2) return true;
    }
    return false;
  }
  function pickHz(pl, mp, t) {
    if (t - F.modeAt < 250) return F.hz;
    F.modeAt = t;
    var d = mp && mp.duel, fight = !!(d && (d.state === "fight" || d.state === "count")), m = fight ? "duel" : hostileNear(pl, mp) ? "hostile" : "base";
    F.mode = m; F.hz = m === "base" ? F.hzBase : F.hzFight;
    return F.hz;
  }
  // receiver: render-behind per remote player, from how often its fast frames arrive (10/s -> 133 ms, 15/s -> 100 ms)
  function dly(r) { var iv = r && r.fiv; return iv ? Math.max(100, Math.min(150, Math.round(iv + 33))) : F.delay; }
  function r2(v, n) { var k = n === 1 ? 10 : n === 3 ? 1000 : 100; return Math.round((+v || 0) * k) / k; }
  function fastRx(m) {
    try {
      F.got++; mark("rx");
      var mp = F.mp, r = mp && mp.remotes && typeof m.id === "string" && mp.remotes.get(m.id);
      if (!r || typeof r.snap !== "function") return;   // not on screen yet: the next /mp/sync creates it
      var x = +m.x, y = +m.y, z = +m.z, yaw = +m.yaw;
      if (!isFinite(x) || !isFinite(y) || !isFinite(z)) { F.bad++; return; }
      if (!isFinite(yaw)) yaw = r.tyaw || 0;
      var g = +m.ts - (r.fTs || 0); if (g > 40 && g < 220) r.fiv = r.fiv ? r.fiv * 0.8 + g * 0.2 : g; r.fTs = +m.ts;
      r.fastT = NOW();
      r.snap({ x: x, y: y, z: z, yaw: yaw, ts: +m.ts });
      r.target && r.target.set && r.target.set(x, y, z);
      r.speed = +m.sp || 0;
      if (typeof m.st === "string" && m.st && m.st !== r.state) { r.state = m.st; r.t = 0; }
      if (typeof m.c === "string") r.fc = { c: m.c, p: Array.isArray(m.cp) ? m.cp : [], t: NOW() }; try { var X = W.__SLfastX; X && X.rx && X.rx(r, m); } catch (e) {}
    } catch (e) { F.bad++; }
  }
  // called by mpx.js every frame: send our state when it changed (10/s, 15/s when fighting), push a jutsu/hit out at once
  function fastTick(dt, pl, mp) {
    try {
      if (mp) F.mp = mp;
      if (!pl || !pl.pos || !fastOk()) return;
      if (mp && ((mp.ev && mp.ev.length) || (mp.hk && mp.hk.length)) && mp.timer > 0.08) mp.timer = 0.08;
      var t = NOW(), per = 1000 / pickHz(pl, mp || F.mp, t); if (t - F.lastAt < per - 1) return;
      var o = { t: "p", x: r2(pl.pos.x), y: r2(pl.pos.y), z: r2(pl.pos.z), yaw: r2(pl.yaw, 3), sp: r2(pl.speedNow || 0), st: String(pl.state || "") };
      var cs = null; try { var C = W.__SL2clone; cs = C && typeof C.netState === "function" ? C.netState() : null; } catch (e) { cs = null; }
      var L = F.last, ch = !L || Math.abs(o.x - L.x) > 0.02 || Math.abs(o.y - L.y) > 0.02 || Math.abs(o.z - L.z) > 0.02 || Math.abs(o.yaw - L.yaw) > 0.01 || o.st !== L.st || (o.sp === 0) !== (L.sp === 0);
      var cc = (cs ? cs.c : "") !== (L ? L.c : ""), cm = false;
      if (cs && cs.c && !cc && L && t - F.cloneAt >= 1000 / F.cloneHz) {
        var a = cs.p || [], b = L.cp || []; cm = a.length !== b.length;
        for (var i = 0; !cm && i < a.length; i++) if (Math.abs(a[i][0] - b[i][0]) > 0.35 || Math.abs(a[i][1] - b[i][1]) > 0.35) cm = true;
      }
      // after the last change, one more frame with the same values so receivers see the stop (no overshoot)
      if (!ch && !cc && !cm && !F.settle && !(F.idleHz && t - F.lastAt > 1000 / F.idleHz)) return;
      F.settle = ch || cc || cm;
      if (cc || cm || (cs && cs.c && ch)) { o.c = cs ? cs.c : ""; o.cp = cs && cs.c ? cs.p || [] : []; F.cloneAt = t; }
      try { var X = W.__SLfastX; X && X.tx && X.tx(o); } catch (e) {} ws.send(JSON.stringify(o));
      F.sent++; mark("tx"); F.lastAt = t - F.lastAt < 2 * per ? F.lastAt + per : t;   // keeps 10 or 15/s on a 60 fps frame grid
      F.last = { x: o.x, y: o.y, z: o.z, yaw: o.yaw, st: o.st, sp: o.sp, c: cs ? cs.c : "", cp: cs && cs.c ? cs.p || [] : (L && !cc ? L.cp : []) };
    } catch (e) {}
  }
  // full /mp/sync gap for mpx.js: 0.5 s with the fast lane on (0.15 s in a duel), 0.15 s without it
  function syncGap(mp) {
    if (!fastOk()) return 0.15;
    var d = mp && mp.duel; if (d && (d.state === "fight" || d.state === "count")) return 0.15;
    return 0.5;
  }
  W.__slFast = { ok: fastOk, tick: fastTick, gap: syncGap, rx: fastRx, cfg: F, dly: dly, get delay() { return F.delay; } };
  W.__SLnetStats = function () {
    var open = !!(wsOpen && ws && ws.readyState === 1);
    return { transport: open ? "ws" : "http", fastLane: fastOk(), server: base, rttMs: ST.rtt == null ? null : Math.round(ST.rtt),
      rttWsMs: ST.rttWs == null ? null : Math.round(ST.rttWs), rttHttpMs: ST.rttHttp == null ? null : Math.round(ST.rttHttp),
      sendHz: hz("tx"), fastMode: F.mode, fastHzTarget: F.hz, recvHz: hz("rx"), syncHz: hz("sync"), interpMs: F.delay, sent: F.sent, received: F.got,
      wsOpens: ST.opens, wsCloses: ST.closes, httpCalls: ST.http, wsCalls: ST.wsRpc, pending: Object.keys(pend).length };
  };
})();
