/* ctl185.js — SL2 no-mouse controls (m240). DORMANT IN V1: "these is for SL2 so this is hidden till we drop SL2" (Ricky).
   Same gate as qj182: on only when localStorage.slQJ === "1", the owner bypass (window.__slOwnerPass === 1) or the SL2 launch
   flag (window.__SL2live === true). Kill switch localStorage.slQJ = "0" (or "off"): nothing is defined, game.js runs m239 paths.
   Off (the V1 default): no virtual keys, no DOM, no listeners, no timers, no per-frame work.
   Virtual keys only: saved settings are never written. A key the player has bound to anything always wins.
   Keys were picked from what is free in play on every keyboard (school MacBooks have no Insert / Home / PageUp / numpad):
   ; is sheathe + story archive, ' mythic sword, \ Legacy panel, ` owner console, ] weapon arts, so none of those are used.
   While on (any mode):  Shift+Tab lock-on (toggle; middle click stays the Weapon Wheel)   = / - zoom (held)   Shift+Backspace camera behind
                         Backspace keyboard camera on / off
   Keyboard camera mode (Backspace, or the suggestion after mouse lock fails twice): arrows turn / tilt the camera (WASD still
   moves), Shift+Right / Shift+Left next / previous target, Shift+Up camera behind,
   K light and L heavy (only when light/heavy are still the V1 J/K defaults; shiftside then moves to Shift+L).
   Menus while on: arrows / WASD move a focus ring, Enter / Space press it, Q / E switch tabs, Esc stays the game's back key.
   Per-frame cost: game.js frame() calls __SL185cam only while a camera key is held or a target is locked; it is null otherwise. */
(function () {
  "use strict";
  var W = window, D = document;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  function lss(k, v) { try { W.localStorage.setItem(k, v); } catch (e) {} }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SL185 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }
  var KB = "slCtlKbd185";   /* the player's own keyboard camera choice, written only when they toggle it */
  var api = W.SL185 = {
    on: on, killed: false, kbcam: ls(KB) === "1", target: null, held: {}, fails: 0, suggested: false, msg: null, nav: null,
    refresh: function () { flag = ls("slQJ"); }
  };
  var DEF = { lockOn: "Shift+Tab", zoomIn: "Equal", zoomOut: "Minus", camReset: "Shift+Backspace", kbcam: "Backspace" };
  var KBS = { "Shift+ArrowRight": "tgtNext", "Shift+ArrowLeft": "tgtPrev", "Shift+ArrowUp": "camReset" };   /* keyboard camera only */
  var KBC = { ArrowLeft: "camL", ArrowRight: "camR", ArrowUp: "camU", ArrowDown: "camD" };
  var HELD = { camL: 1, camR: 1, camU: 1, camD: 1, zoomIn: 1, zoomOut: 1 };
  var TAP = { lockOn: 1, tgtNext: 1, tgtPrev: 1, camReset: 1, kbcam: 1 };
  var SPEED = { turn: 520, pitch: 300, zoom: 9 }, RANGE = 30, KEEP = 40;
  api.defaults = DEF;

  function S() { return W.SL; }
  function bound(keys, code) { for (var k in keys) if (keys[k] === code) return k; return null; }
  function codeOf(keys, a) { return typeof keys[a] === "string" && keys[a] ? keys[a] : DEF[a]; }
  function say(t) {
    api.msg = t;
    try { var s = S(), b = s && s.qj182 && s.qj182.B; b && b.emit && b.emit("toast", { text: t, kind: "info" }); } catch (e) {}
  }

  /* game.js actionForCode(code) asks this after qj182. null = the m239 answer. */
  W.__SL185act = function (code, keys) {
    if (!on()) return null;
    ensureNav();
    keys = keys || {};
    for (var a in DEF) if (code === codeOf(keys, a)) {
      var own = bound(keys, code);
      return own && own !== a ? null : a;     /* saved binds win */
    }
    if (!api.kbcam) return null;
    if (KBC[code] && !bound(keys, code)) return KBC[code];
    if (KBS[code] && !bound(keys, code)) return KBS[code];
    if (keys.light === "KeyJ" && keys.heavy === "KeyK") {     /* still the V1 pair: K/L become light/heavy in keyboard camera */
      var slOk = !keys.shiftside || keys.shiftside === "KeyL";
      if (code === "KeyK") return "light";
      if (code === "KeyL" && slOk) return "heavy";
      if (code === "Shift+KeyL" && slOk && !bound(keys, "Shift+KeyL")) return "shiftside";
    }
    return null;
  };

  /* game.js onKey asks this for every resolved action. true = handled here. */
  W.__SL185key = function (a, e, down, I) {
    if (!HELD[a] && !TAP[a]) return false;
    e.preventDefault && e.preventDefault();
    if (!on()) return true;
    var s = S(), live = s && s.playing && I.enabled;
    if (!down && KBC[e.code] && api.held[KBC[e.code]]) { api.held[KBC[e.code]] = false; arm(); }   /* arrow let go while Shift is held */
    if (HELD[a]) {
      if (down && e.shiftKey && (a === "zoomIn" || a === "zoomOut")) return true;   /* Shift+= / Shift+- belong to Raijin keys */
      api.held[a] = !!(down && live); arm(); return true;
    }
    if (!down || e.repeat) return true;
    if (a === "kbcam") { setKb(!api.kbcam, I); return true; }
    if (!live) return true;
    if (a === "lockOn") { api.target ? release("Lock-on off.") : lock(scan(), "lock"); }
    else if (a === "tgtNext" || a === "tgtPrev") cycle(a === "tgtNext" ? 1 : -1);
    else if (a === "camReset") resetCam();
    return true;
  };

  /* game.js Tab wheel (window capture, runs before onKey) asks this on Shift+Tab: true = leave the menu shut,
     onKey then gets Shift+Tab as lock-on. A Shift+Tab the player bound themselves keeps the m239 path. */
  W.__SL185tab = function () {
    if (!on()) return false;
    var s = S(); return !!(s && s.input && s.input.actionForCode && s.input.actionForCode("Shift+Tab") === "lockOn");
  };


  /* game.js pointer lock failures (pointerlockerror, rejected requestPointerLock) */
  W.__SL185plf = function () {
    if (!on() || api.kbcam || api.suggested) return;
    var t = Date.now(); if (t - lastFail < 800) return; lastFail = t;    /* pointerlockerror + rejected promise = one failure */
    api.fails++;
    if (api.fails >= 2) { api.suggested = true; say("Mouse lock isn't working here. Press Backspace for Keyboard Camera: arrows turn, = and - zoom, Shift+Tab locks on."); }
  };

  var lastFail = 0;
  function setKb(v, I) {
    api.kbcam = !!v; lss(KB, v ? "1" : "0");
    api.held = {}; arm();
    if (I && I.held) { I.held.forward = I.held.back = I.held.left = I.held.right = false; }
    say(v ? "Keyboard Camera on: arrows turn and tilt, WASD moves, K light, L heavy, Shift+Tab lock-on. Backspace turns it off."
          : "Keyboard Camera off: arrows move again.");
  }

  /* ------------------------------------------------------------ per-frame work, only while needed */
  var last = 0;
  function arm() {
    var need = !!api.target; for (var k in api.held) if (api.held[k]) need = true;
    if (need && !W.__SL185cam) { last = 0; W.__SL185cam = frame; }
    if (!need) W.__SL185cam = null;
  }
  function frame(I) {
    var t = (W.performance && performance.now()) || Date.now(), dt = last ? Math.min(.05, Math.max(0, (t - last) / 1000)) : 1 / 60; last = t;
    var h = api.held;
    if (h.camL || h.camR) I.look.x += ((h.camR ? 1 : 0) - (h.camL ? 1 : 0)) * SPEED.turn * dt;
    if (h.camU || h.camD) I.look.y += ((h.camD ? 1 : 0) - (h.camU ? 1 : 0)) * SPEED.pitch * dt;
    if (h.zoomIn || h.zoomOut) I.zoom += ((h.zoomOut ? 1 : 0) - (h.zoomIn ? 1 : 0)) * SPEED.zoom * dt;
    if (api.target) follow(dt, !(h.camL || h.camR));
  }

  /* ------------------------------------------------------------ lock-on (one scan per key press) */
  function game() { var s = S(); return s && s.game; }
  function camFwd(cam) { return { x: -Math.sin(cam.yaw), z: -Math.cos(cam.yaw) }; }
  function list() {
    var g = game(), p = g && g.player, cam = g && g.cam; if (!p || !cam || !g.enemies) return [];
    var f = camFwd(cam), out = [];
    for (var i = 0; i < g.enemies.length; i++) {
      var n = g.enemies[i]; if (!n || n.dead || !n.pos) continue;
      var dx = n.pos.x - p.pos.x, dz = n.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d > RANGE) continue;
      var dot = d > .01 ? (dx * f.x + dz * f.z) / d : 1;
      out.push({ n: n, d: d, dot: dot, s: d * (1.6 - dot) + (n.isDummy ? 4 : 0), a: Math.atan2(dx, dz) });
    }
    return out;
  }
  function scan() {
    var l = list(), front = l.filter(function (x) { return x.dot > -.2; });
    (front.length ? front : l).sort(function (a, b) { return a.s - b.s; });
    return (front.length ? front : l)[0] || null;
  }
  function lock(x, why) {
    if (!x) { say("No target in range."); return; }
    api.target = x.n; arm(); badge(x.n);
    why === "lock" && say("Locked on: " + (x.n.name || "Enemy") + ". Shift+Tab releases.");
  }
  function release(t) { api.target = null; arm(); badge(null); t && say(t); }
  function cycle(d) {
    var l = list(); if (!l.length) { release(api.target ? "Target lost." : null); !api.target && say("No target in range."); return; }
    l.sort(function (a, b) { return a.d - b.d; });
    var i = -1; for (var k = 0; k < l.length; k++) if (l[k].n === api.target) i = k;
    lock(l[i < 0 ? 0 : (i + d + l.length) % l.length], "cycle");
  }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function follow(dt, steer) {
    var g = game(), p = g && g.player, cam = g && g.cam, n = api.target;
    if (!p || !cam || !n || n.dead || !n.pos || Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z) > KEEP) { release("Target lost."); return; }
    if (!steer) return;
    var want = Math.atan2(-(n.pos.x - p.pos.x), -(n.pos.z - p.pos.z));
    cam.yaw += wrap(want - cam.yaw) * Math.min(1, dt * 8);
  }
  function resetCam() {
    var g = game(), p = g && g.player, cam = g && g.cam; if (!p || !cam) return;
    if (api.target && api.target.pos) cam.yaw = Math.atan2(-(api.target.pos.x - p.pos.x), -(api.target.pos.z - p.pos.z));
    else cam.yaw = (p.yaw || 0) + Math.PI;
    cam.pitch = .32;
  }
  function badge(n) {
    var b = D.getElementById("ctl185Lock");
    if (!n) { b && b.remove(); return; }
    if (!b) { b = D.createElement("div"); b.id = "ctl185Lock"; b.setAttribute("role", "status"); b.setAttribute("style", "position:fixed;left:50%;top:14%;transform:translateX(-50%);padding:4px 10px;border-radius:8px;background:rgba(10,14,24,.78);color:#e8eefc;font:600 13px system-ui,sans-serif;border:1px solid rgba(90,150,255,.8);pointer-events:none;z-index:40"); (D.getElementById("ui") || D.body).appendChild(b); }
    b.textContent = "\u25CE " + (n.name || "Enemy") + "   Shift+Tab release";
  }

  /* ------------------------------------------------------------ menu focus ring (installed on the first key press while on) */
  var navOn = false, CSS = ".ctl185f{outline:3px solid #5aa0ff!important;outline-offset:2px;box-shadow:0 0 0 5px rgba(90,160,255,.25)!important}";
  function ensureNav() {
    if (navOn) return; navOn = true;
    W.addEventListener("keydown", onNav, true); W.addEventListener("keyup", onNavUp, true);
  }
  function typing(e) { var t = e.target, g = t && t.tagName || ""; return g === "INPUT" || g === "TEXTAREA" || g === "SELECT" || (t && t.isContentEditable); }
  function shown(el, root) {
    for (var x = el; x && x !== root.parentNode; x = x.parentNode) {
      if (x.hidden || (x.classList && x.classList.contains("hidden")) || (x.style && x.style.display === "none")) return false;
    }
    return true;
  }
  /* a [role=dialog] counts only while it is really up: an open class (show / on / open / active), [open], or the browser
     says it is displayed. Panels that hide by CSS class alone (rogue139, the NPC box) are skipped while hidden. */
  var OPEN = /(^|\s)(show|on|open|active)(\s|$)/;
  function up(x) {
    if (x.classList && x.classList.contains("modal")) return x.classList.contains("show");
    if (OPEN.test(typeof x.className === "string" ? x.className : "") || (x.hasAttribute && x.hasAttribute("open"))) return true;
    try { var cs = W.getComputedStyle && W.getComputedStyle(x); var d = cs && cs.display; return !!d && d !== "none" && cs.visibility !== "hidden"; } catch (e) { return false; }
  }
  function panel() {
    var c = D.querySelectorAll(".modal.show,[role=dialog]"), top = null;
    for (var i = 0; i < c.length; i++) { var x = c[i]; if (x.id === "wheel" || x.id === "ww91" || x.id === "qj182" || !up(x) || !shown(x, x)) continue; top = x; }
    return top;
  }
  function items(root) {
    var c = root.querySelectorAll("button,[role=button],[tabindex],a[href]"), out = [];
    for (var i = 0; i < c.length; i++) { var x = c[i]; if (x.disabled || x.getAttribute("tabindex") === "-1" || !shown(x, root)) continue; out.push(x); }
    return out;
  }
  function rect(x) { try { var r = x.getBoundingClientRect(); return r && r.width > 0 && r.height > 0 ? r : null; } catch (e) { return null; } }
  function pick(list, cur, dir) {
    var i = list.indexOf(cur);
    if (i < 0) return list[0];
    var rc = rect(cur), best = null, bs = 1e9;
    if (rc) {
      var cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
      for (var k = 0; k < list.length; k++) {
        var r = list[k] !== cur && rect(list[k]); if (!r) continue;
        var dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
        var main = dir === "u" ? -dy : dir === "d" ? dy : dir === "l" ? -dx : dx, side = dir === "u" || dir === "d" ? Math.abs(dx) : Math.abs(dy);
        if (main <= 1) continue;
        var sc = main + side * 2; if (sc < bs) { bs = sc; best = list[k]; }
      }
      if (best) return best;
    }
    var st = dir === "u" || dir === "l" ? -1 : 1;
    return list[(i + st + list.length) % list.length];
  }
  function mark(x) {
    var n = api.nav; n && n.el && n.el !== x && n.el.classList && n.el.classList.remove("ctl185f");
    if (!D.getElementById("ctl185Css")) { var s = D.createElement("style"); s.id = "ctl185Css"; s.textContent = CSS; D.head.appendChild(s); }
    x.classList && x.classList.add("ctl185f");
    try { x.focus && x.focus(); } catch (e) {}
    try { x.scrollIntoView && x.scrollIntoView({ block: "nearest" }); } catch (e) {}
  }
  function tabs(root) {
    var on = root.querySelector("[aria-selected=true]") || root.querySelector(".chip.on") || root.querySelector(".tab.on") || root.querySelector(".on");
    if (!on || !on.parentNode) return null;
    var sib = [], ch = on.parentNode.children;
    for (var i = 0; i < ch.length; i++) if (ch[i].tagName === on.tagName && !ch[i].disabled) sib.push(ch[i]);
    return sib.length > 1 ? { list: sib, i: sib.indexOf(on) } : null;
  }
  var DIRS = { ArrowUp: "u", KeyW: "u", ArrowDown: "d", KeyS: "d", ArrowLeft: "l", KeyA: "l", ArrowRight: "r", KeyD: "r" };
  function swallow(e) { e.preventDefault && e.preventDefault(); e.stopImmediatePropagation && e.stopImmediatePropagation(); }
  function onNav(e) {
    if (!on()) return;
    var s = S(); if (!s || !s.playing || (s.input && s.input.capture) || typing(e)) return;
    if (D.getElementById("qj182")) return;                    /* the journal runs its own keys */
    if (!(s.menuOpen || (s.input && s.input.enabled === false))) return;
    var root = panel(); if (!root) return;
    if (W.__SL186owns && W.__SL186owns(root, e)) return;   /* ctl186: arrows belong to the Skill Tree's own node picker */
    var c = e.code, n = api.nav;
    if (DIRS[c]) {
      var l = items(root); if (!l.length) return;
      swallow(e);
      var cur = n && n.root === root && l.indexOf(n.el) >= 0 ? n.el : (l.indexOf(D.activeElement) >= 0 ? D.activeElement : null);
      var nx = cur ? pick(l, cur, DIRS[c]) : l[0];
      mark(nx); api.nav = { root: root, el: nx };
      return;
    }
    if ((c === "Enter" || c === "Space" || c === "NumpadEnter") && n && n.root === root && n.el && root.contains(n.el)) {
      swallow(e); if (!e.repeat) { try { n.el.click(); } catch (er) {} }
      return;
    }
    if (c === "KeyQ" || c === "KeyE") {
      var t = tabs(root); if (!t) return;
      swallow(e); if (e.repeat) return;
      var nt = t.list[(t.i + (c === "KeyE" ? 1 : -1) + t.list.length) % t.list.length];
      try { nt.click(); } catch (er) {}
      var fresh = panel(); api.nav = null; if (fresh) { var tb = tabs(fresh); tb && tb.list[tb.i] && (mark(tb.list[tb.i]), api.nav = { root: fresh, el: tb.list[tb.i] }); }
    }
  }
  function onNavUp(e) {
    var n = api.nav; if (!n || !on()) return;
    if ((e.code === "Enter" || e.code === "Space") && n.el && n.root && n.root.contains && n.root.contains(n.el) && D.contains && D.contains(n.root)) swallow(e);
  }
  api.uninstall = function () { if (!navOn) return; navOn = false; W.removeEventListener("keydown", onNav, true); W.removeEventListener("keyup", onNavUp, true); };
})();
