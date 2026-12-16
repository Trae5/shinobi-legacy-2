/* ctl186.js — SL2 routing pass (m241 = m239 + ctl185 + ctl186). DORMANT IN V1, same gate and kill switch as ctl185/qj182:
   on only when localStorage.slQJ === "1", window.__slOwnerPass === 1 or window.__SL2live === true; slQJ "0" / "off" = nothing
   defined here, every ctl186 hook in game.js / wm_ui.js / skilltree_ui.js / wheel.js / shop2.js is a no-op (m239 paths).
   Ricky: "figure everything out and route everything make sure it's compatible for people with a mouse and without one".
   Every action keeps its mouse path exactly as in m239. This file only adds keyboard paths (and mouse buttons for the few
   keys that had none), so mouse players see nothing new except the Hotkeys row in the Shinobi Menu.
     Shinobi Menu  "Hotkeys" row: Story archive (;), Mythic sword (' , only with a mythic sword), Legacy (\), Weapon Arts,
                   Chakra colour, Gates, Raijin, Quest Journal. Each button is what the hotkey does; hotkeys are never rebound.
     Weapon Arts   arrows pan, Shift+arrows pick the nearest node that way, Enter learns it, F fits (= - 0 Q E were there).
     Skill Tree    arrows pick the nearest node that way and centre it, Shift+arrows pan (Enter learns, = - 0 F / Q E were there).
                   WASD keeps the ctl185 focus ring for the side panel buttons.
     Weapon Wheel  while open: Left / Right step through the filled slots, Enter equips (Q / E pages, Esc cancels: m239).
     Shop preview  focus the 3D preview: Left / Right turn it, = / - zoom (drag / wheel unchanged).
     Chakra colour picker: arrows move between colours, Enter / Space picks, Esc closes. Colours get tabindex + role=button.
     Chakra button (hold / right-click for colours): focusable, Enter toggles, Shift+Enter opens the colours.
     Tooltips      a focused element with a title shows it (keyboard focus only, mouse hover stays the browser's own).
   Cost: no timers, no rAF, no observers. Listeners (window keydown + document focusin / focusout / pointerdown, capture)
   are added only after the gate is on and the player has pressed a key or opened the menu; the only per-key work is one
   getElementById. Nothing is stored. */
(function () {
  "use strict";
  var W = window, D = document;
  function ls(k) { try { return W.localStorage.getItem(k); } catch (e) { return null; } }
  var flag = ls("slQJ");
  if (flag === "0" || flag === "off") { W.SL186 = { on: function () { return false; }, killed: true }; return; }
  function on() { return flag === "1" || W.__slOwnerPass === 1 || W.__SL2live === true; }
  var api = W.SL186 = { on: on, killed: false, kbd: false, tip: null, refresh: function () { flag = ls("slQJ"); }, stats: { menu: 0, wm: 0, sk: 0, wheel: 0, cv: 0, pick: 0, tip: 0 } };
  function S() { return W.SL; }
  function swallow(e) { e.preventDefault && e.preventDefault(); e.stopImmediatePropagation && e.stopImmediatePropagation(); e.stopPropagation && e.stopPropagation(); }
  function typing(e) { var t = e && e.target, g = t && t.tagName || ""; return g === "INPUT" || g === "TEXTAREA" || g === "SELECT" || !!(t && t.isContentEditable); }
  function plain(e) { return !e.ctrlKey && !e.metaKey && !e.altKey; }
  var ARW = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r" };
  function isEnter(c) { return c === "Enter" || c === "NumpadEnter"; }

  /* nearest point in a direction: pts [{id,x,y}], from {x,y}; screen y grows down */
  function nearest(pts, cur, dir) {
    var best = null, bs = 1e18;
    for (var i = 0; i < pts.length; i++) {
      var q = pts[i]; if (q.id === cur.id) continue;
      var dx = q.x - cur.x, dy = q.y - cur.y;
      var main = dir === "u" ? -dy : dir === "d" ? dy : dir === "l" ? -dx : dx, side = dir === "u" || dir === "d" ? Math.abs(dx) : Math.abs(dy);
      if (main <= 1) continue;
      var sc = main + side * 2; if (sc < bs) { bs = sc; best = q; }
    }
    return best;
  }

  /* ------------------------------------------------------------ listeners, installed once while on */
  var inst = false;
  function ensure() {
    if (inst || !on()) return; inst = true;
    W.addEventListener("keydown", onKey, true);
    D.addEventListener("focusin", onFocus, true); D.addEventListener("focusout", onBlur, true);
    D.addEventListener("pointerdown", onPtr, true);
  }
  api.uninstall = function () {
    if (!inst) return; inst = false;
    W.removeEventListener("keydown", onKey, true);
    D.removeEventListener("focusin", onFocus, true); D.removeEventListener("focusout", onBlur, true);
    D.removeEventListener("pointerdown", onPtr, true); hideTip();
  };
  /* ctl185 calls __SL185act on every game key: piggy-back on it to install (no extra listener while off) */
  var a185 = W.__SL185act;
  if (typeof a185 === "function") W.__SL185act = function (c, k) { if (!inst && on()) ensure(); return a185(c, k); };

  function onPtr() { api.kbd = false; hideTip(); }
  function onKey(e) {
    if (!on()) return;
    api.kbd = true;
    fix();
    if (typing(e)) return;
    picker(e);
  }

  /* ------------------------------------------------------------ chakra button + colour picker (ux_main.js) */
  function fix() {
    var b = D.getElementById("uxCkBtn");
    if (b && !b.getAttribute("data-ctl186")) {
      b.setAttribute("data-ctl186", "1"); b.setAttribute("tabindex", "0"); b.setAttribute("role", "button");
      b.setAttribute("aria-label", "Chakra Unleash (Enter), colours (Shift+Enter)");
    }
    var p = D.getElementById("uxCkPick"); if (!p) return null;
    var sw = p.querySelectorAll("span.sw");
    for (var i = 0; i < sw.length; i++) if (!sw[i].getAttribute("data-ctl186")) {
      sw[i].setAttribute("data-ctl186", "1"); sw[i].setAttribute("tabindex", "0"); sw[i].setAttribute("role", "button");
      sw[i].getAttribute("title") && sw[i].setAttribute("aria-label", sw[i].getAttribute("title"));
    }
    return p;
  }
  function ux() { var u = W.__ux75; return u && typeof u === "object" ? u : null; }
  function picker(e) {
    var c = e.code, act = D.activeElement;
    if (act && act.id === "uxCkBtn" && isEnter(c) && plain(e)) {
      swallow(e); if (e.repeat) return; var u = ux(); if (!u) return;
      e.shiftKey ? (u.openPicker(), focusSw(0)) : u.toggle && u.toggle(); api.stats.pick++; return;
    }
    var p = D.getElementById("uxCkPick"); if (!p) return;
    var sw = [].slice.call(p.querySelectorAll("span.sw")); if (!sw.length) return;
    var i = sw.indexOf(act);
    if (ARW[c] && plain(e)) { swallow(e); var d = ARW[c] === "l" || ARW[c] === "u" ? -1 : 1; focusSw(i < 0 ? 0 : (i + d + sw.length) % sw.length); return; }
    if ((isEnter(c) || c === "Space") && plain(e) && i >= 0) { swallow(e); if (!e.repeat) { try { sw[i].click(); } catch (er) {} api.stats.pick++; } return; }
    if (c === "Escape" && (i >= 0 || p.contains(act))) { swallow(e); var u2 = ux(); u2 && u2.openPicker && D.getElementById("uxCkPick") && u2.openPicker(); hideTip(); }
  }
  function focusSw(i) {
    var p = fix(); if (!p) return; var sw = p.querySelectorAll("span.sw"), x = sw[i]; if (!x) return;
    for (var k = 0; k < sw.length; k++) sw[k].classList && sw[k].classList.remove("ctl185f");
    css(); x.classList && x.classList.add("ctl185f"); api.kbd = true;
    try { x.focus && x.focus(); } catch (e) {}
  }
  function css() {
    if (D.getElementById("ctl185Css") || D.getElementById("ctl186Css")) return;
    var s = D.createElement("style"); s.id = "ctl186Css"; s.textContent = ".ctl185f{outline:3px solid #5aa0ff!important;outline-offset:2px}"; D.head.appendChild(s);
  }

  /* ------------------------------------------------------------ focus tooltips (title shown on keyboard focus) */
  function onFocus(e) {
    if (!on() || !api.kbd) return;
    var t = e.target, tt = t && t.getAttribute && (t.getAttribute("title") || t.getAttribute("data-tip"));
    if (!tt) { hideTip(); return; }
    var b = D.getElementById("ctl186Tip");
    if (!b) { b = D.createElement("div"); b.id = "ctl186Tip"; b.setAttribute("role", "tooltip"); b.setAttribute("style", "position:fixed;z-index:99990;max-width:280px;padding:5px 9px;border-radius:7px;background:rgba(10,14,24,.92);color:#e8eefc;font:12px/1.35 system-ui,sans-serif;border:1px solid rgba(90,150,255,.6);pointer-events:none"); D.body.appendChild(b); }
    b.textContent = tt;
    var r = null; try { r = t.getBoundingClientRect(); } catch (er) {}
    var x = r ? Math.max(4, r.left) : 8, y = r ? r.bottom + 6 : 8;
    if (r && y > (W.innerHeight || 800) - 40) y = Math.max(4, r.top - 34);
    b.style.left = Math.round(x) + "px"; b.style.top = Math.round(y) + "px";
    api.tip = tt; api.stats.tip++;
  }
  function onBlur() { hideTip(); }
  function hideTip() { var b = D.getElementById("ctl186Tip"); b && b.remove(); api.tip = null; }

  /* ------------------------------------------------------------ Shinobi Menu "Hotkeys" row (game.js ctl186 patch) */
  function closeMenu() { try { var s = S(); s && s.menuOpen && s.closeMenu && s.closeMenu(); } catch (e) {} }
  function key(code, k) {
    var ev;
    try { ev = new W.KeyboardEvent("keydown", { code: code, key: k, bubbles: true, cancelable: true }); }
    catch (e) { ev = D.createEvent ? D.createEvent("Event") : null; if (!ev) return; ev.initEvent("keydown", true, true); try { Object.defineProperty(ev, "code", { value: code }); Object.defineProperty(ev, "key", { value: k }); } catch (er) { ev.code = code; ev.key = k; } }
    W.dispatchEvent(ev);
  }
  function weapon() { try { var g = S() && S().game; return g && g.profile && g.profile.equipment && g.profile.equipment.weapon; } catch (e) { return null; } }
  function entries() {
    var out = [];
    if (D.getElementById("slStBtn")) out.push(["\ud83d\udcdc", "Story ;", function () { var b = D.getElementById("slStBtn"); b && b.click(); }]);
    var w = weapon(); if (w === "sw_kurogane" || w === "sw_shinkai") out.push(["\ud83d\udde1", "Mythic '", function () { key("Quote", "'"); }]);
    if (typeof W.__SLlgOpen === "function") out.push(["\ud83c\udfdb", "Legacy \\", function () { W.__SLlgOpen(); }]);
    var wm = W.SLWM; if (wm && typeof wm.open === "function") out.push(["\u2694", "Weapon Arts", function () { wm.open(); }]);
    var u = ux(); if (u && typeof u.openPicker === "function") out.push(["\u6c14", "Chakra colour", function () { D.getElementById("uxCkPick") || u.openPicker(); focusSw(0); }]);
    var g = W.SLGates; try { if (g && g.togglePane && (!g.visible || g.visible())) out.push(["\u26e9", "Gates Shift+G", function () { g.togglePane(true); }]); } catch (e) {}
    var r = W.SLRaijin156; if (r && typeof r.togglePanel === "function") out.push(["\u26a1", "Raijin", function () { r.togglePanel(true); }]);
    if (typeof W.SL182open === "function") out.push(["\ud83d\udcd6", "Journal", function () { W.SL182open(true); }]);
    return out;
  }
  W.__SL186menu = function (mk, h) {
    if (!on() || typeof mk !== "function" || typeof h !== "function") return [];
    ensure();
    var list = entries(); if (!list.length) return [];
    var btns = list.map(function (x) { var f = x[2]; return mk(x[0], x[1], function () { closeMenu(); try { f(); } catch (e) {} }); });
    api.stats.menu++;
    return [h("div", { class: "gm2Sec", "data-ctl186": "hotkeys" }, h("div", { class: "gm2SecT" }, "Hotkeys"), h.apply(null, ["div", { class: "gm2Icons" }].concat(btns)))];
  };
  api.entries = entries;

  /* ------------------------------------------------------------ Weapon Arts window (wm_ui.js onKey, after Esc / open key) */
  W.__SL186wm = function (ev, UI, H) {
    if (!on() || !UI || !H || !plain(ev)) return false;
    var c = ev.code, dir = ARW[c];
    if (dir && !ev.shiftKey) { swallow(ev); var st = 60; if (dir === "l") UI.tx += st; if (dir === "r") UI.tx -= st; if (dir === "u") UI.ty += st; if (dir === "d") UI.ty -= st; H.applyView(); api.stats.wm++; return true; }
    if (dir && ev.shiftKey) {
      swallow(ev);
      var nodes = (H.D && H.D.allNodes ? H.D.allNodes(UI.cat) : []) || [];
      var pts = nodes.map(function (n) { return { id: n.id, x: (n.b - 2.5) * 170 + 85, y: n.r * 104 }; }); if (!pts.length) return true;
      var cur = null; for (var i = 0; i < pts.length; i++) if (pts[i].id === UI.sel) cur = pts[i];
      var nx = cur ? nearest(pts, cur, dir) : pts.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; })[0];
      if (!nx) return true;
      UI.sel = nx.id; H.render();
      try { var v = UI.root.querySelector(".wmView"), hh = (v && v.clientHeight) || 500; UI.tx = -nx.x * UI.s; UI.ty = hh / 2 - 40 - nx.y * UI.s; H.applyView(); } catch (e) {}
      api.stats.wm++; return true;
    }
    if (isEnter(c) && UI.sel) { swallow(ev); if (ev.repeat) return true; var b = UI.root && UI.root.querySelector("[data-act=buy]"); if (b && !b.disabled) { try { b.click(); } catch (e) {} } api.stats.wm++; return true; }
    if (c === "KeyF" && !ev.shiftKey) { swallow(ev); H.fit(); api.stats.wm++; return true; }
    return false;
  };

  /* ------------------------------------------------------------ Skill Tree (skilltree_ui.js onKey, before Enter) */
  W.__SL186sk = function (ev, UI, H) {
    if (!on() || !UI || !H || !plain(ev)) return false;
    var dir = ARW[ev.code]; if (!dir) return false;
    swallow(ev);
    if (ev.shiftKey) { var v = H.view(), st = 80; v.auto = false; if (dir === "l") v.tx += st; if (dir === "r") v.tx -= st; if (dir === "u") v.ty += st; if (dir === "d") v.ty -= st; H.applyT(); api.stats.sk++; return true; }
    var els = UI.stage ? UI.stage.querySelectorAll(".skNode[data-node]") : [], pts = [];
    for (var i = 0; i < els.length; i++) { var id = els[i].getAttribute("data-node"), n = H.D.NODES[id]; if (!n) continue; var p = H.posOf(n); pts.push({ id: id, x: p[0], y: p[1] }); }
    if (!pts.length) return true;
    var cur = null; for (var k = 0; k < pts.length; k++) if (pts[k].id === UI.sel) cur = pts[k];
    var nx = cur ? nearest(pts, cur, dir) : pts.slice().sort(function (a, b) { return a.y - b.y || a.x - b.x; })[0];
    if (!nx) return true;
    H.select(nx.id); H.centerOn(nx.id); api.stats.sk++;
    return true;
  };
  /* ctl185's focus ring leaves arrows to the tree inside the Skill Tree (WASD still walks the panel buttons) */
  W.__SL186owns = function (root, e) { return on() && !!root && root.id === "slSkills" && !!ARW[e.code]; };

  /* ------------------------------------------------------------ Weapon Wheel (wheel.js onKeyDown, while open) */
  W.__SL186wheel = function (e, H) {
    if (!on() || !H || !H.ST || !plain(e) || e.shiftKey) return false;
    var c = e.code;
    if (c === "ArrowLeft" || c === "ArrowRight") {
      swallow(e);
      var n = H.CFG.slots, d = c === "ArrowRight" ? 1 : -1, i = H.ST.sel;
      for (var s = 1; s <= n; s++) { var j = ((i < 0 ? (d > 0 ? -1 : 0) : i) + d * s + n * 4) % n; if (H.slotEntry(j)) { H.setSel(j, "key"); break; } }
      api.stats.wheel++; return true;
    }
    if (isEnter(c)) { swallow(e); if (!e.repeat) { H.commit(); api.stats.wheel++; } return true; }
    return false;
  };

  /* ------------------------------------------------------------ shop 3D preview (shop2.js, per canvas) */
  W.__SL186cv = function (cv, V) {
    if (!on() || !cv || !V || cv.getAttribute("data-ctl186")) return;
    cv.setAttribute("data-ctl186", "1"); cv.setAttribute("tabindex", "0"); cv.setAttribute("title", "Preview: Left / Right turn, = / - zoom");
    cv.addEventListener("keydown", function (e) {
      if (!on() || !plain(e)) return;
      var c = e.code;
      if (c === "ArrowLeft" || c === "ArrowRight") { swallow(e); V.yaw = V.yaw + (c === "ArrowRight" ? .25 : -.25); api.stats.cv++; }
      else if (c === "Equal" || c === "Minus") { swallow(e); V.dist = Math.max(2.2, Math.min(7, V.dist + (c === "Minus" ? .4 : -.4))); api.stats.cv++; }
    });
  };
})();
