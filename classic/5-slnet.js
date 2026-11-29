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
  function wsUrl() { return base.replace(/^http/i, "ws") + "/mp/ws"; }
  function wsStart() {
    if (ws || Date.now() < wsNext || typeof W.WebSocket !== "function" || !/^https?:/i.test(base)) return;
    try { ws = new W.WebSocket(wsUrl()); } catch (e) { ws = null; wsNext = Date.now() + wsDelay; return; }
    var me = ws;
    me.onopen = function () { if (ws !== me) return; wsOpen = true; wsDelay = 2000; wsFails = 0; };
    me.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      var p = m && pend[m.i]; if (!p) return;
      delete pend[m.i]; clearTimeout(p.to); p.ok(jsonResponse(m.s, m.b));
    };
    me.onclose = me.onerror = function () {
      if (ws !== me) return;
      ws = null; wsOpen = false; wsNext = Date.now() + wsDelay; wsDelay = Math.min(60000, wsDelay * 2);
      for (var k in pend) { var p = pend[k]; delete pend[k]; clearTimeout(p.to); p.retry(); }
    };
  }
  function wsKill() { var s = ws; ws = null; wsOpen = false; wsNext = Date.now() + wsDelay; try { s && s.close(); } catch (e) {} for (var k in pend) { var p = pend[k]; delete pend[k]; clearTimeout(p.to); p.retry(); } }
  function viaWs(path, method, bodyText, signal, http) {
    return new Promise(function (ok, bad) {
      var b = {}; if (bodyText) { try { b = JSON.parse(bodyText); } catch (e) { http().then(ok, bad); return; } }
      var i = ++rid, done = false;
      var p = { ok: function (r) { if (!done) { done = true; ok(r); } }, retry: function () { if (!done) { done = true; http().then(ok, bad); } } };
      p.to = setTimeout(function () { if (pend[i]) { delete pend[i]; wsFails++; if (wsFails >= 2) wsKill(); p.retry(); } }, 5000);
      pend[i] = p;
      if (signal) { if (signal.aborted) { delete pend[i]; clearTimeout(p.to); done = true; bad(new DOMException("Aborted", "AbortError")); return; }
        signal.addEventListener("abort", function () { if (pend[i]) { delete pend[i]; clearTimeout(p.to); } if (!done) { done = true; bad(new DOMException("Aborted", "AbortError")); } }); }
      try { ws.send(JSON.stringify({ t: "rpc", i: i, m: method, p: path, b: b })); }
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
      else p = http();
      if (isStatus(path)) return finishStatus(p);
      // a busy/failed sync must look like a network blip to mpx.js (it keeps the other players on screen),
      // not like an empty world
      if (/^\/mp\/sync(\?|$)/.test(path)) return p.then(function (r) { if (r.status === 413 || r.status === 429 || r.status >= 500) throw new TypeError("server busy " + r.status); return r; });
      return p;
    } catch (e) { return realFetch(input, init); }
  }
  W.fetch = slFetch;
  W.__slNetInfo = function () { return { server: base, ws: wsOpen, pending: Object.keys(pend).length }; };
})();
