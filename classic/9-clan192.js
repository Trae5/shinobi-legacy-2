/* clan192.js (c7) — SL2 clans PHASE 7b: the client reporter for the srv207 clan check (POST /api/clan/*).
   m247 = m246 + c7. DORMANT IN V1. No game.js / create2.js hooks: it only wraps clan187 / clan189 / clan190 entry points
   that already exist (the same way clan190 and clan191 do), each guarded by a __c7 flag so it wraps once.
   Same gate and kill switch as clan187..clan191: on only when localStorage.slQJ === "1", window.__slOwnerPass === 1 or
   window.__SL2live === true. slQJ "0" / "off" = killed: window.__SLc7 is never defined and nothing is wrapped.
   While off every wrapper calls the original and returns its answer untouched; nothing is queued and fetch is never called: m246 exactly.

   Reporting (shadow only): the local game stays the authority. The reporter tells the server what happened; the answers are kept
   in memory (api.last / api.diag) for the owner and never change the profile, the inventory, a chapter or a roll.
     - It talks to the server only while on() AND the server said live === true on /api/clan/state (srv207.x). The first state
       call happens lazily, on the first clan event while on (never at page load), and carries the grandfather seed
       { <clan>: { xp, ch, awake } } from profile.cp (the server takes it once per clan, clamped).
     - Events: jp casts / kills / boss through clan189 step (batched into one xp report per clan: max 80 casts, 50 defeats,
       4 bosses each), a new chapter through clan187 setChapter, a weekly play roll ("play:hunt" / "play:boss") through
       clan187 grantRoll, the awakening trial begin through clan190 rite and its finish through the clan189 spot event at
       Bloodline Hall ("clanhall"). rin / vex / celestial and ck clans are never reported.
     - 1100 ms ping: no per-frame work, no listeners, no rAF. One request in flight at a time; queued counts flush at most
       once every 20 s (one setTimeout, armed only while something is queued) or as soon as a batch is full. A slow answer
       is cut at 15 s. Every report keeps its tx id when it is retried, so the server never counts it twice.
     - Not logged in yet (no cloud code / wallet): nothing is sent and nothing queued; the next clan event a minute later looks again.
     - Errors: offline / 5xx / 429 / timeout -> back off (30 s, 60 s, 120 s) then give up for this page load and drop the queue.
       Any answer that is not a srv207 answer, or live:false -> stop reporting for this page load. 4xx on one report -> drop that report.
       The game never notices: every wrapper catches its own errors and the original result is always returned.
   Save: nothing. No localStorage key is written (reads slQJ, shinobi_cloud_v1, sl_eco_w only). No reset. */
(function () {
  "use strict";
  var W = window;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SLc7 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }

  var CFG = { wait: 20000, timeout: 15000, back: [30000, 60000, 120000], max: { casts: 80, kills: 50, boss: 4 }, qmax: 40 };
  var SKIP = { rin: 1, vex: 1, celestial: 1 };
  // srv: "" = not asked yet, "ask" = state call in flight, "live" = reporting, "off" = server off / old / unreadable, "dead" = gave up
  var S = { srv: "", fails: 0, busy: false, timer: 0, seeded: false, hold: 0, mq: 0, gen: 0 };
  var Q = [];       // ops in order: { a: act, b: body, tx }
  var B = null;     // the xp batch being filled: { clan, casts, kills, boss }
  var api = W.__SLc7 = {
    on: on, killed: false, ver: "c7",
    refresh: function () { flag = ls("slQJ"); },
    cfg: CFG,
    stats: { ev: 0, queued: 0, calls: 0, ok: 0, no: 0, fail: 0, drop: 0 },
    diag: [],     // last 20 refusals from the server ({ a, no }), owner reading only
    last: null,   // last server view (me)
    now: function () { return Date.now(); },
    state: function () { return { srv: S.srv, busy: S.busy, fails: S.fails, queued: Q.length + (B ? 1 : 0), batch: B ? { clan: B.clan, casts: B.casts, kills: B.kills, boss: B.boss } : null }; },
    live: function () { return on() && S.srv === "live"; }
  };
  W.SLc7 = api;
  function C1() { var c = W.__SLc1; return c && !c.killed ? c : null; }

  /* ---------------- server plumbing (same shape as sac157) */
  function base() { var b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
  function rid() { var s = "", a = "abcdefghijklmnopqrstuvwxyz0123456789"; for (var i = 0; i < 16; i++) s += a[(Math.random() * 36) | 0]; return s; }
  function jget(k) { try { return JSON.parse(ls(k) || "null"); } catch (e) { return null; } }
  function creds() {
    var c = jget("shinobi_cloud_v1"), dd = jget("sl_eco_w");
    if (c && typeof c.code === "string" && typeof c.dev === "string") { var o = { cc: c.code, dev: c.dev }; if (dd && dd.wid) o.wid = dd.wid; return o; }
    return dd && dd.wid && dd.wsec ? { wid: dd.wid, wsec: dd.wsec } : null;
  }
  function post(act, body, done) {
    var f = W.fetch || globalThis.fetch, b = base(), id = creds();
    if (typeof f !== "function" || !b || !id) { done(-1, null); return; }
    var o = {}, k; for (k in id) o[k] = id[k]; for (k in body) o[k] = body[k];
    var fin = false, ac = null, t = 0;
    function end(s, j) { if (fin) return; fin = true; if (t) clearTimeout(t); done(s, j); }
    try { if (typeof AbortController === "function") ac = new AbortController(); } catch (e) { ac = null; }
    t = setTimeout(function () { try { ac && ac.abort(); } catch (e) {} end(0, null); }, CFG.timeout);
    api.stats.calls++;
    try {
      f.call(W, b + "/api/clan/" + act, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(o), cache: "no-store", signal: ac ? ac.signal : undefined })
        .then(function (r) { return r.json().then(function (j) { end(r.status, j); }, function () { end(r.status, null); }); }, function () { end(0, null); });
    } catch (e) { end(0, null); }
  }
  function good(s, j) { return s === 200 && j && j.ok === true && typeof j.v === "string" && /^srv207\./.test(j.v); }

  /* ---------------- queue */
  function clanOk(k) {
    if (typeof k !== "string" || !k || SKIP[k]) return false;
    var c = C1(), R = c && c.R; try { if (R && R.me && R.me[k] && R.me[k].ck) return false; } catch (e) {}
    return true;
  }
  function pushB() {   // close the current xp batch into the queue (split to the per-report maximums)
    if (!B) return; var b = B; B = null;
    while (b.casts > 0 || b.kills > 0) {
      var k = Math.min(b.kills, CFG.max.kills), x = Math.min(b.boss, CFG.max.boss, k), c = Math.min(b.casts, CFG.max.casts);
      add("xp", { clan: b.clan, casts: c, kills: k, boss: x });
      b.casts -= c; b.kills -= k; b.boss -= x;
    }
  }
  function add(a, b) {
    Q.push({ a: a, b: b, tx: "c7" + rid() }); api.stats.queued++;
    while (Q.length > CFG.qmax) { Q.shift(); api.stats.drop++; }
  }
  function usable() { return on() && S.srv !== "off" && S.srv !== "dead" && !(S.srv === "" && !S.timer && api.now() < S.hold) && !!base(); }
  function arm(ms) { if (S.timer) return; S.timer = setTimeout(function () { S.timer = 0; pump(); }, ms); }
  function stop(why) {
    S.srv = why; Q.length = 0; B = null;
    if (S.timer) { clearTimeout(S.timer); S.timer = 0; }
  }
  function seed(n) {
    var o = {}, cp = n && n.cp, m = 0;
    if (cp && typeof cp === "object") for (var k in cp) {
      if (!clanOk(k) || !cp[k] || typeof cp[k] !== "object" || m >= 40) continue;
      o[k] = { xp: Math.max(0, Math.floor(+cp[k].xp || 0)), ch: cp[k].ch | 0, awake: cp[k].awake === true }; m++;
    }
    return o;
  }
  var lastN = null;
  function ask() {   // the one state call that tells us whether the server is live (and seeds once)
    S.srv = "ask"; S.busy = true; var g = S.gen;
    post("state", { seed: seed(lastN) }, function (s, j) {
      if (g !== S.gen) return; S.busy = false;
      if (s === -1) { nolog(); return; }
      if (good(s, j)) { S.fails = 0; if (j.live === true) { S.srv = "live"; S.seeded = true; api.last = j.me || null; after(); } else stop("off"); return; }
      if (s === 0 || s === 429 || s >= 500) return retry("");
      stop("off");
    });
  }
  // not logged in yet (no cloud code / wallet) or no server address: nothing is sent; look again on a clan event a minute later
  function nolog() { S.srv = ""; S.hold = api.now() + 60000; Q.length = 0; B = null; }
  function retry(st) {
    S.fails++; api.stats.fail++;
    if (S.fails > CFG.back.length) { stop("dead"); return; }
    S.srv = st; S.hold = api.now() + CFG.back[S.fails - 1]; arm(CFG.back[S.fails - 1]);
  }
  function after() {   // after an answer: next report now, or wait for the batch timer
    if (Q.length) { pump(); return; }
    if (B) { var b = B; if (b.casts >= CFG.max.casts || b.kills >= CFG.max.kills || b.boss >= CFG.max.boss) pump(); else arm(CFG.wait); }
  }
  function pump() {
    if (S.busy || !usable()) { if (!on()) stop(""); return; }
    if (S.srv === "") { ask(); return; }
    if (S.srv !== "live") return;
    pushB();
    var op = Q[0]; if (!op) return;
    S.busy = true; var g = S.gen;
    var body = {}, k; for (k in op.b) body[k] = op.b[k]; body.tx = op.tx;
    post(op.a, body, function (s, j) {
      if (g !== S.gen) return; S.busy = false;
      if (s === -1) { nolog(); return; }
      if (good(s, j)) {
        if (j.live !== true) { stop("off"); return; }
        S.fails = 0; Q.shift(); api.stats.ok++; api.last = j.me || api.last;
        if (j.no) { api.stats.no++; api.diag.push({ a: op.a, clan: op.b.clan || "", no: j.no }); if (api.diag.length > 20) api.diag.shift(); }
        after();
        return;
      }
      if (s === 0 || s === 429 || s >= 500) return retry("live");
      Q.shift(); api.stats.drop++; after();   // a 4xx for this one report: drop it, keep the rest
    });
  }
  // an event while on: queue it; the first one ever asks the server whether it is live
  function note(n) { api.stats.ev++; if (n) lastN = n; }
  function kick(full) {
    if (S.srv === "" && !S.timer && api.now() < S.hold) return;
    if (S.srv === "" && !S.busy && !S.timer) { pump(); return; }
    // a full batch goes out right after the current game call (a boss defeat reports kills then boss in one expression)
    if (full && S.srv === "live" && !S.busy && api.now() >= S.hold) { if (!S.mq) { S.mq = 1; Promise.resolve().then(function () { S.mq = 0; if (S.timer) { clearTimeout(S.timer); S.timer = 0; } pump(); }); } return; }
    arm(CFG.wait);
  }
  function count(n, e, t) {
    var k = n.clan; if (!clanOk(k)) return;
    var a = Math.max(1, t | 0);
    if (B && B.clan !== k) pushB();
    if (!B) B = { clan: k, casts: 0, kills: 0, boss: 0 };
    if (e === "casts") B.casts += a; else if (e === "kills") B.kills += a; else if (e === "boss") B.boss = Math.min(B.boss + 1, B.kills);
    note(n);
    var full = B.casts >= CFG.max.casts || B.kills >= CFG.max.kills || B.boss >= CFG.max.boss;
    kick(full);
  }
  function op(n, a, b) { pushB(); add(a, b); note(n); kick(true); }

  /* ---------------- wrappers: originals first, answers untouched, our part only while on and never fatal */
  var c4 = W.__SLc4;
  if (c4 && !c4.killed && !c4.__c7 && typeof c4.step === "function") {
    c4.__c7 = true;
    var s0 = c4.step, e0 = c4.ev;
    c4.step = function (n, e, t) {
      var r = s0.apply(this, arguments);
      if (on() && n && n.clan && (e === "casts" || e === "kills" || e === "boss") && usable()) { try { count(n, e, t); } catch (x) {} }
      return r;
    };
    if (typeof e0 === "function") c4.ev = function (n, kind, a) {
      var k = n && n.clan, cp = on() && k && n.cp && n.cp[k], was = !!(cp && cp.aw && cp.aw.tr);
      var r = e0.apply(this, arguments);
      if (on() && k && kind === "spot" && a === "clanhall" && !was && usable()) {
        try { var aw = n.cp && n.cp[k] && n.cp[k].aw; if (aw && aw.tr && clanOk(k)) op(n, "trial", { clan: k, act: "finish", at: "clanhall" }); } catch (x) {}
      }
      return r;
    };
  }
  var c1 = C1();
  if (c1 && !c1.__c7) {
    c1.__c7 = true;
    var g0 = c1.grantRoll, h0 = c1.setChapter;
    if (typeof g0 === "function") c1.grantRoll = function (n, src, now) {
      var ok = g0.apply(this, arguments);
      if (ok && on() && n && usable()) { try { var m = /^play:(hunt|boss)$/.exec(String(src || "")); if (m) op(n, "roll", { src: m[1] }); } catch (x) {} }
      return ok;
    };
    if (typeof h0 === "function") c1.setChapter = function (n, k, c) {
      var cp = on() && n && n.cp && n.cp[k], before = cp ? cp.ch | 0 : -1;
      var ok = h0.apply(this, arguments);
      // a chapter actually finished in play (clan189 finish), one step past what the profile held; grandfather mirrors are seeded instead
      if (ok && on() && n && before >= 0 && (c | 0) === before + 1 && S.seeded && usable()) {
        try { if (clanOk(k)) op(n, "chapter", { clan: k, n: c | 0 }); } catch (x) {}
      }
      return ok;
    };
  }
  var c5 = W.__SLc5;
  if (c5 && !c5.killed && !c5.__c7 && typeof c5.rite === "function") {
    c5.__c7 = true;
    var r0 = c5.rite;
    c5.rite = function (n, k) {
      var m = r0.apply(this, arguments);
      if (on() && usable() && typeof m === "string" && /^Awakening trial begun/.test(m)) {
        try { var p = n || (W.SL && (W.SL.profile || (W.SL.game && W.SL.game.player && W.SL.game.player.profile))), kk = k || (p && p.clan); if (p && clanOk(kk)) op(p, "trial", { clan: kk, act: "begin" }); } catch (x) {}
      }
      return m;
    };
  }
  // owner / tests: forget this page load's server answer and counters (nothing stored, nothing sent until the next clan event)
  api.reset = function () { S.gen++; stop(""); S.fails = 0; S.hold = 0; S.seeded = false; S.busy = false; lastN = null; return api.state(); };
  // tests / owner: send what is queued now (still one request at a time)
  api.flush = function () { if (on() && usable()) { if (S.timer) { clearTimeout(S.timer); S.timer = 0; } pump(); } return api.state(); };
})();
