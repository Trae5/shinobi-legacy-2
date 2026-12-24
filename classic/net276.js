/* net276.js - SL2 m276: client adapters for the srv212 server block (Shikai / Bankai relay + Mirror Eye PvP) and the
   shared server helper used by social276.js (Friends / Mail) and race routes. Classic script, no game.js / mpx.js edit.
   Off unless the SL2 switch is open. Kill switch: localStorage.slM276net="0" / window.__slM276net=false; off after 3 errors.
   Fails closed: every feature stays local (exactly the live behaviour) unless POST /api/sl2/state answers a srv212
   build ("v":"srv212.*") that is live (or owner) with that feature on. 404 / 501 / 5xx / offline / bad JSON = off, and
   the state is asked again later with back-off (60 s, max 10 min). Nothing here throws into the game.
   1. Releases: SL2Net276.bwxSend(msg) (called by anim276's globalThis.SLbwAnimNet.send) -> POST /api/sl2/bwx {id,tok,m}.
      Incoming: res.bwx[] from every /mp/sync reply and {t:"bwx"} socket frames (slnet.js hook W.__slBwxPush, only when
      the sync asked for them with x212:1) -> deduped -> SL2Anim276.onRelay(m) (bwanim259 receive + rig clip).
   2. Mirror Eye: window.__slMpx = { send } -> POST /api/sl2/eye {id,tok,m}; e271join once (with the sl271 save) when the
      feature is on; res.e271[] {t:"e271ill",kind,dur} -> SL2Eye271.incomingIllusion(kind, dur).
   /mp/sync is observed through a fetch wrapper: it reads the request's id/tok (the same session mpx.js uses) and a
   clone of the reply; the response the game gets is untouched. x212:1 is added to the sync body only while the relay
   is on and slnet.js has the push hook (W.__slnet212).
   F8: SL2Net276.f8(). */
(function () {
  "use strict";
  var G = typeof window !== "undefined" ? window : globalThis;
  if (G.SL2Net276) return;
  var VERSION = "m276net-1";
  var ST = { errs: 0, off: false, last: "", state: 0, stateFail: 0, sync: 0, bwxOut: 0, bwxIn: 0, bwxDup: 0, eyeOut: 0, eyeIll: 0, joins: 0, calls: 0, codes: {} };
  var SV = { ok: false, live: false, owner: false, v: "", feats: {}, race: [], next: 0, wait: 60000, busy: null };
  var SES = { id: "", tok: "", url: "" };
  function lsg(k) { try { return G.localStorage ? G.localStorage.getItem(k) : null; } catch (e) { return null; } }
  function owner() { try { if (G.__slOwnerPass === 1 || G.__slOwnerPass === true) return true; } catch (e) {} return false; }
  function killed() { return ST.off || G.__slM276net === false || lsg("slM276net") === "0"; }
  function sl2() { try { var g = G.SL2Gfx269; if (g && typeof g.open === "function") return g.open() === true; } catch (e) {} return lsg("slM269") === "1" && owner(); }
  function on() { return !killed() && sl2(); }
  function fail(where, e) { ST.errs++; ST.last = where + ": " + (e && e.message || e); try { console.warn("[m276net]", ST.last); } catch (x) {} if (ST.errs >= 3) ST.off = true; }
  function base() { var b = G.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
  function jget(k) { try { return JSON.parse(lsg(k) || "null"); } catch (e) { return null; } }
  // account keys exactly like sac157.js / the stats routes: cloud code + device, else the wallet
  function creds() {
    var c = jget("shinobi_cloud_v1"); if (c && typeof c.code === "string" && typeof c.dev === "string") { var dd = jget("sl_eco_w"), o = { cc: c.code, dev: c.dev }; if (dd && dd.wid) o.wid = dd.wid; return o; }
    var d2 = jget("sl_eco_w"); return d2 && d2.wid && d2.wsec ? { wid: d2.wid, wsec: d2.wsec } : null;
  }
  function otok() { try { var s = G.sessionStorage; return s && (s.getItem("sl_m154_tok") || s.getItem("sl_l149_tok") || s.getItem("sl_l148_tok")) || ""; } catch (e) { return ""; } }
  var rawFetch = null;
  // POST JSON; never throws. -> { s: status (0 = no answer), j: body object }
  function call(path, body, method) {
    var f = rawFetch || G.fetch; if (typeof f !== "function" || !base()) return Promise.resolve({ s: 0, j: {} });
    var t = otok(), b = body || {}; if (t && b.token == null) b.token = t;
    ST.calls++;
    var init = method === "GET" ? { method: "GET", cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b), cache: "no-store" };
    try {
      return Promise.resolve(f.call(G, base() + path, init)).then(function (r) {
        var s = r && r.status | 0; ST.codes[s] = (ST.codes[s] | 0) + 1;
        return Promise.resolve(r && r.json ? r.json() : null).then(function (j) { return { s: s, j: j && typeof j === "object" ? j : {} }; }, function () { return { s: s, j: {} }; });
      }, function () { return { s: 0, j: {} }; });
    } catch (e) { return Promise.resolve({ s: 0, j: {} }); }
  }
  /* ------------------------------------------------------------------ server state */
  function srvOk(j) { return !!(j && j.ok === true && typeof j.v === "string" && /^srv212\./.test(j.v)); }
  function refresh(force) {
    if (!on()) return Promise.resolve(false);
    var t = Date.now(); if (SV.busy) return SV.busy; if (!force && t < SV.next) return Promise.resolve(SV.ok);
    var c = creds() || {};
    SV.busy = call("/api/sl2/state", c).then(function (r) {
      SV.busy = null; ST.state++;
      if (r.s === 200 && srvOk(r.j)) {
        SV.ok = true; SV.live = r.j.live === true; SV.owner = r.j.owner === true; SV.v = r.j.v; SV.feats = r.j.feats && typeof r.j.feats === "object" ? r.j.feats : {};
        SV.race = Array.isArray(r.j.race) ? r.j.race.slice(0, 20) : []; SV.wait = 60000; SV.next = Date.now() + 60000;
      } else {
        SV.ok = false; SV.live = false; SV.owner = false; SV.feats = {}; SV.race = []; ST.stateFail++;
        SV.next = Date.now() + SV.wait; SV.wait = Math.min(600000, SV.wait * 2);
      }
      return SV.ok;
    }, function () { SV.busy = null; SV.ok = false; return false; });
    return SV.busy;
  }
  function usable(f) { return on() && SV.ok && (SV.live || SV.owner) && SV.feats[f] === true; }
  // a feature answer that says it's not there (404 / 501 / "off") turns that feature off until the next state read
  function soften(f, r) { if (r.s === 404 || r.s === 501 || r.s === 405 || (r.s === 200 && r.j && r.j.off === true) || (r.s === 200 && r.j && r.j.live === false && !r.j.owner)) { SV.feats[f] = false; SV.next = Math.min(SV.next, Date.now() + 60000); } return r; }

  /* ------------------------------------------------------------------ releases */
  var SEEN = [];
  function dup(m) { var k = m.p + "|" + m.k + "|" + m.s; if (SEEN.indexOf(k) >= 0) { ST.bwxDup++; return true; } SEEN.push(k); if (SEEN.length > 64) SEEN.shift(); return false; }
  function bwxSend(msg) {
    if (!usable("bwx") || !SES.id || !msg || msg.t !== "bwx") return false;
    ST.bwxOut++;
    call("/api/sl2/bwx", { id: SES.id, tok: SES.tok, m: msg }).then(function (r) { soften("bwx", r); });
    return true;
  }
  function bwxIn(m) {
    if (!on() || !m || m.t !== "bwx" || m.v !== 1 || typeof m.p !== "string" || m.p === SES.id || dup(m)) return;
    ST.bwxIn++;
    var A = G.SL2Anim276;
    if (A && typeof A.onRelay === "function") A.onRelay(m);
    else { try { var B = G.SLbwAnim; B && B.receive && B.receive(m); } catch (e) {} }
  }
  G.__slBwxPush = function (m) { try { bwxIn(m); } catch (e) { fail("push", e); } };

  /* ------------------------------------------------------------------ Mirror Eye */
  var joined = "";
  function eyeSend(m) {
    if (!usable("eye") || !SES.id || !m || typeof m.t !== "string") return false;
    ST.eyeOut++;
    call("/api/sl2/eye", { id: SES.id, tok: SES.tok, m: m }).then(function (r) { soften("eye", r); });
    return true;
  }
  function join() {
    if (!usable("eye") || !SES.id || joined === SES.id) return;
    var p = G.SL && G.SL.profile; if (!p || !p.sl271) return;
    joined = SES.id; ST.joins++;
    var sv; try { sv = JSON.parse(JSON.stringify(p.sl271)); } catch (e) { sv = null; }
    eyeSend({ t: "e271join", sv: sv });
  }
  function eyeIn(x) {
    if (!on() || !x || x.t !== "e271ill") return;
    var E = G.SL2Eye271, d = +x.dur; if (!E || typeof E.incomingIllusion !== "function" || !(d > 0) || typeof x.kind !== "string") return;
    ST.eyeIll++; E.incomingIllusion(x.kind, Math.min(3, d));
  }
  if (!G.__slMpx) G.__slMpx = { __m276: 1, send: function (m) { try { return eyeSend(m); } catch (e) { fail("eye", e); return false; } } };

  /* ------------------------------------------------------------------ /mp/sync observer (fetch wrapper) */
  function isSync(u) { return typeof u === "string" && u.length > 8 && u.slice(-8) === "/mp/sync"; }
  function wrapFetch() {
    var f = G.fetch; if (typeof f !== "function" || f.__m276) return;
    rawFetch = f;
    var w = function (input, init) {
      var u = typeof input === "string" ? input : input && input.url;
      if (!isSync(u) || killed() || !init || typeof init.body !== "string") return f.apply(G, arguments);
      try {
        var b = JSON.parse(init.body);
        if (b && b.id) { if (SES.id !== String(b.id)) { joined = ""; raceKey = ""; raceAt = 0; } SES.id = String(b.id); if (b.tok) SES.tok = String(b.tok); SES.url = u; }
        if (on() && usable("bwx") && G.__slnet212 === 1 && b.x212 !== 1) { b.x212 = 1; var i2 = {}; for (var k in init) i2[k] = init[k]; i2.body = JSON.stringify(b); init = i2; }
      } catch (e) {}
      var p = f.call(G, input, init);
      try {
        Promise.resolve(p).then(function (r) {
          if (!on() || !r || typeof r.clone !== "function") return;
          var c; try { c = r.clone(); } catch (e) { return; }
          c.json().then(function (j) {
            if (!j || typeof j !== "object") return; ST.sync++;
            if (j.tok && String(j.tok) !== SES.tok) { if (SES.tok) { raceKey = ""; raceAt = 0; } SES.tok = String(j.tok); }
            if (Array.isArray(j.bwx)) j.bwx.slice(0, 16).forEach(function (m) { try { bwxIn(m); } catch (e) { fail("bwx", e); } });
            if (Array.isArray(j.e271)) j.e271.slice(0, 8).forEach(function (x) { try { eyeIn(x); } catch (e) { fail("e271", e); } });
            join();
          }, function () {});
        }, function () {});
      } catch (e) {}
      return p;
    };
    w.__m276 = 1; G.fetch = w;
  }
  /* ------------------------------------------------------------------ race record (srv_race.js: /api/sl2/race/set) */
  var raceKey = "", raceAt = 0;
  function raceSync() {
    if (!usable("race") || SV.race.indexOf("set") < 0 || !SES.id) return false;
    var R = G.SL2Race274, p = G.SL && G.SL.profile; if (!R || !p) return false;
    var rc = R.race(); if (!rc) return false;
    var k = p.sl2k275 && p.sl2k275.st || {}, st = { visored: k.visored | 0 || 1, hollow: k.hollow | 0 || 1, quincy: k.quincy | 0 || 1 };
    var key = rc + "|" + st.visored + st.hollow + st.quincy; if (key === raceKey || Date.now() - raceAt < 20000) return false;
    raceKey = key; raceAt = Date.now();
    var body = creds() || {}; body.id = SES.id; body.tok = SES.tok; body.race = rc; body.st = st; body.lvl = p.level | 0;
    call("/api/sl2/race/set", body).then(function (r) { soften("race", r); if (r.s !== 200) raceKey = ""; });
    return true;
  }
  function tick() { if (killed()) return; try { wrapFetch(); if (on()) { refresh(false); raceSync(); } } catch (e) { fail("tick", e); } }
  var iv = setInterval(tick, 5000); tick();

  G.SL2Net276 = {
    VERSION: VERSION, on: on, call: call, creds: creds, refresh: refresh, usable: usable, soften: soften, bwxSend: bwxSend,
    bwxLive: function () { return usable("bwx"); }, raceSync: raceSync, eyeSend: eyeSend, session: function () { return { id: SES.id, has: !!SES.tok }; },
    server: function () { return { ok: SV.ok, live: SV.live, owner: SV.owner, v: SV.v, feats: SV.feats, race: SV.race }; },
    _bwxIn: bwxIn, _eyeIn: eyeIn, _tick: tick, _stop: function () { clearInterval(iv); ST.off = true; },
    f8: function () { return { v: VERSION, on: on(), killed: killed(), errs: ST.errs, last: ST.last, server: SV.ok ? SV.v + (SV.live ? " live" : SV.owner ? " owner" : " off") : "none", feats: SV.feats, session: !!SES.id, sync: ST.sync, bwxOut: ST.bwxOut, bwxIn: ST.bwxIn, bwxDup: ST.bwxDup, eyeOut: ST.eyeOut, eyeIll: ST.eyeIll, joins: ST.joins, calls: ST.calls, codes: ST.codes }; }
  };
})();
