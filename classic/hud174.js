/* hud174.js (up174) - HUD cleanup. Plain script, no per-frame work.
   1. Four HUD buttons leave the screen and live in the Tab menu (Shinobi Menu > World & Progression):
      Missions (#m149Hud, its menu tile already existed), Six Paths Resonance (#d2Hud), Second Dawn (#d158btn),
      Mastery (#m154Hud). Their modules keep running untouched; only the on-screen button is hidden (CSS under
      body.hud174). The menu tiles appear exactly when the HUD button would have appeared, and open the same panel.
   2. Speech always on top: villager rumours (#sl2m1), NPC lines and talk boxes, quest prompts and, while a
      conversation is open, the dialogue box sit above every HUD piece (still under real menus / modals at 9200+).
   3. Nothing stacks: on PC, layout135 places the extra pieces (see its hud174 block). On phones / touch / narrow
      screens (where layout135 is off) a small resolver here pushes overlapping pieces apart inside three groups:
      top centre (countdown pill, Armory banner, world-time chip, Second Dawn objective, tracker arrow), the left
      column and the bottom-right buttons. It runs on resize / rotate and on a 1 s read-only check; it writes
      a style only when a piece actually overlaps or its size changed.
   Kill switch: localStorage.slHud174 = "0" (or "off"), or window.__slHud174 = false, before load: old HUD. */
(function () {
  var W = typeof window !== "undefined" ? window : globalThis;
  if (W.__slHud174Booted) return; W.__slHud174Booted = 1;
  function isOn() { try { if (W.__slHud174 === false) return false; var v = W.localStorage && W.localStorage.getItem("slHud174"); return v !== "0" && v !== "off"; } catch (e) { return true; } }
  var ON = isOn();
  var HIDE = ["#m149Hud", "#d2Hud", "#d158btn", "#m154Hud"];
  var SPEECH = ["#sl2m1", ".v140-bubble", ".v140-cer", "#eylTalk", "#sm2Dlg", "#sqDlg", "#srTalk", "#srSub", "#vexSpeech", "#d158chip"];
  var GROUPS = [
    { id: "top", dir: "down", sels: ["#era166", ".a138pill", "#d147Hud", "#d158chip", ".t151Arrow"] },
    { id: "left", dir: "down", sels: ["#hud .hudTL", "#m149Tr", "#sm2Chip"] },
    { id: "br", dir: "up", sels: ["#wmHud", ".v140-fab", ".a138abil"] }
  ];
  var GAP = 6, Z_SPEECH = 9050, Z_TALK = 9100;
  var CSS = HIDE.map(function (s) { return "body.hud174 " + s; }).join(",") + "{display:none!important}" +
    SPEECH.map(function (s) { return "body.hud174 " + s; }).join(",") + "{z-index:" + Z_SPEECH + "!important}" +
    "body.hud174.h174Talk #ui{z-index:" + Z_TALK + "!important}body.hud174 #ui>.dialog{z-index:9!important}" +
    ".gm2Ic.h174Has{position:relative}.gm2Ic.h174Has::after{content:'';position:absolute;top:6px;right:8px;width:9px;height:9px;border-radius:50%;background:#ff5a4a;box-shadow:0 0 6px #ff5a4a}" +
    "#h174Res{position:fixed;inset:0;z-index:9300;display:flex;align-items:center;justify-content:center;background:rgba(4,6,12,.55);pointer-events:auto}" +
    "#h174Res .c{min-width:min(300px,86vw);max-width:92vw;background:linear-gradient(180deg,#171a24,#0e1016);border:1px solid rgba(232,198,106,.45);border-radius:14px;padding:14px 16px;color:#f2f2f2;font:600 14px/1.35 system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.6)}" +
    "#h174Res h3{margin:0 0 8px;font-size:16px;color:#e8c66a;letter-spacing:.04em}#h174Res .b{font-size:13px}#h174Res .b small{display:block;opacity:.8;font-weight:500;margin-top:3px}" +
    "#h174Res .bar{height:7px;border-radius:4px;background:rgba(255,255,255,.12);margin:6px 0 3px;overflow:hidden}#h174Res .bar i{display:block;height:100%;background:#e8c66a}" +
    "#h174Res .ab{color:#9fe3b8}#h174Res .ab.cd{color:#aaa}#h174Res .x{margin-top:12px;width:100%;min-height:40px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;font:700 14px system-ui;cursor:pointer}";

  /* ---------- pure resolver (tested by up174/test/hud_test.mjs) ----------
     items: [{sel,x,y,w,h}] in group order; dir "down" pushes a piece under the one it overlaps, "up" above it.
     The first piece never moves. Returns {sel: {y, moved}}. Horizontal overlap is strict, so side-by-side pieces
     are left alone; vertical needs `gap` px of air. */
  function hitV(a, b, g) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h + g && b.y < a.y + a.h + g; }
  function resolve(items, dir, gap, vp) {
    var placed = [], out = {}; gap = gap == null ? GAP : gap;
    for (var i = 0; i < items.length; i++) {
      var r = items[i], c = { x: r.x, y: r.y, w: r.w, h: r.h }, n = 0;
      for (;;) { var p = null; for (var j = 0; j < placed.length; j++) if (hitV(c, placed[j], gap)) { p = placed[j]; break; }
        if (!p || ++n > 24) break; c.y = dir === "up" ? p.y - gap - c.h : p.y + p.h + gap; }
      if (vp) c.y = Math.max(0, Math.min(vp.h - c.h, c.y));
      placed.push(c); out[r.sel] = { y: c.y, moved: Math.abs(c.y - r.y) > 0.5 };
    }
    return out;
  }
  function overlaps(items, gap) { var bad = []; for (var i = 0; i < items.length; i++) for (var j = i + 1; j < items.length; j++) if (hitV(items[i], items[j], gap == null ? 0 : gap)) bad.push([items[i].sel, items[j].sel]); return bad; }

  /* ---------- menu tiles ---------- */
  function dawnShow() { try { var A = W.SLDawn158, me = A && A.S && A.S.me; return !!(A && A.active && A.active() && me && !me.none && (me.eligible || me.complete || me.reward)); } catch (e) { return false; } }
  function mastShow() { try { var A = W.SLMastery154; return !!(A && A.visible && A.visible()); } catch (e) { return false; } }
  function resEl() { try { return document.getElementById("d2Hud"); } catch (e) { return null; } }
  function resShow() { try { var el = resEl(); return !!(el && el.style.display !== "none" && String(el.innerHTML || "").length && W.__SL2d2); } catch (e) { return false; } }
  function mastHas() { try { var b = document.getElementById("m154Hud"); if (b) API.mHas = b.classList.contains("has"); } catch (e) {} return !!API.mHas; }
  function later(n, f) { try { n && n.closeMenu && n.closeMenu(); } catch (e) {} setTimeout(function () { try { f(); } catch (e) {} }, 0); }
  function openDawn() { var A = W.SLDawn158; if (A && A.openPanel) return A.openPanel(); var b = document.getElementById("d158btn"); b && b.click(); }
  function openMast() { var A = W.SLMastery154; if (A && A.open) return A.open(); var b = document.getElementById("m154Hud"); b && b.click(); }
  var res = null, resIv = 0;
  function paintRes() { if (!res) return; var el = resEl(), b = res.querySelector(".b"); if (b) b.innerHTML = el && el.innerHTML ? el.innerHTML : "<small>No dojutsu resonance right now.</small>"; }
  function closeRes() { if (resIv) { clearInterval(resIv); resIv = 0; } if (res) { try { res.remove(); } catch (e) {} res = null; } try { window.removeEventListener("keydown", resKey, true); document.removeEventListener("keydown", resKey, true); } catch (e) {} }
  function resKey(e) { if (e && (e.code === "Escape" || e.key === "Escape") && res) { try { e.preventDefault(); e.stopImmediatePropagation(); } catch (x) {} closeRes(); } }
  function openRes() {
    closeRes(); var d = document; res = d.createElement("div"); res.id = "h174Res"; res.setAttribute("role", "dialog"); res.setAttribute("aria-label", "Six Paths Resonance");
    var c = d.createElement("div"); c.className = "c"; var h = d.createElement("h3"); h.textContent = "👁 Six Paths Resonance"; var b = d.createElement("div"); b.className = "b";
    var x = d.createElement("button"); x.type = "button"; x.className = "x"; x.textContent = "Close"; x.addEventListener("click", closeRes);
    c.appendChild(h); c.appendChild(b); c.appendChild(x); res.appendChild(c);
    res.addEventListener("click", function (e) { if (e.target === res) closeRes(); }); d.body.appendChild(res);
    window.addEventListener("keydown", resKey, true); document.addEventListener("keydown", resKey, true); paintRes(); resIv = setInterval(paintRes, 250); return true;
  }
  function tiles(mk, n, where) {
    var L = []; if (!ON || typeof mk !== "function") return L;
    try {
      if (where === "missions") {
        if (dawnShow()) { var b1 = mk("🌅", "Second Dawn", function () { later(n, openDawn); }); b1 && b1.setAttribute && b1.setAttribute("data-h174", "dawn"); L.push(b1); }
        if (mastShow()) { var b2 = mk("🥋", "Mastery", function () { later(n, openMast); }); if (b2 && b2.setAttribute) { b2.setAttribute("data-h174", "mastery"); if (mastHas()) b2.classList.add("h174Has"); } L.push(b2); }
      } else if (where === "jutsu") {
        if (resShow()) { var b3 = mk("👁", "Six Paths", function () { later(n, openRes); }); b3 && b3.setAttribute && b3.setAttribute("data-h174", "resonance"); L.push(b3); }
      }
    } catch (e) {}
    return L;
  }

  /* ---------- runtime layout (phones / touch / narrow only) ---------- */
  var SET = "__h174p", last = {}, dirty = true;
  function q(s) { try { return document.querySelector(s); } catch (e) { return null; } }
  function vis(el) { if (!el) return false; try { var cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return false; return cs.position === "fixed" || cs.position === "absolute"; } catch (e) { return false; } }
  function clearEl(el) { var k = el && el[SET]; if (!k) return; for (var p in k) el.style.removeProperty(p); el[SET] = null; }
  function setEl(el, o) { var k = el[SET] || (el[SET] = {}), n = 0; for (var p in o) { if (el.style.getPropertyValue(p) !== o[p]) { el.style.setProperty(p, o[p], "important"); n++; } k[p] = 1; } for (var p2 in k) if (!(p2 in o)) { el.style.removeProperty(p2); delete k[p2]; } API.stats.writes += n; }
  function pcOn() { try { var S = W.__sl135, b = document.body, t = !b || b.classList.contains("touchUi") || b.classList.contains("touch"); return !!(S && S.active && S.active(innerWidth, t)); } catch (e) { return false; } }
  function layout(force) {
    API.stats.runs++; var vp = { w: innerWidth, h: innerHeight }, out = {};
    var pc = pcOn();
    for (var g = 0; g < GROUPS.length; g++) {
      var G = GROUPS[g], els = [], key = vp.w + "x" + vp.h + (pc ? "pc" : "");
      for (var i = 0; i < G.sels.length; i++) { var el = q(G.sels[i]); if (el && vis(el)) { var r = el.getBoundingClientRect(); els.push({ sel: G.sels[i], el: el, r: r }); key += "|" + G.sels[i] + ":" + Math.round(r.width) + "x" + Math.round(r.height); } }
      if (pc) { for (var a = 0; a < els.length; a++) clearEl(els[a].el); last[G.id] = key; continue; }      /* layout135 owns the PC layout */
      var cur = els.map(function (e) { return { sel: e.sel, x: e.r.left, y: e.r.top, w: e.r.width, h: e.r.height }; });
      if (!force && !dirty && last[G.id] === key && !overlaps(cur, GAP - 1).length) continue;           /* steady: read only */
      last[G.id] = key;
      for (var c = 0; c < els.length; c++) clearEl(els[c].el);                                            /* natural spots first */
      var items = els.map(function (e) { var r = e.el.getBoundingClientRect(); return { sel: e.sel, x: r.left, y: r.top, w: r.width, h: r.height }; });
      var plan = resolve(items, G.dir, GAP, vp);
      for (var m = 0; m < els.length; m++) { var p = plan[els[m].sel], it = items[m]; out[els[m].sel] = p.y;
        if (!p.moved) continue;
        if (G.dir === "up") setEl(els[m].el, { bottom: Math.round(vp.h - p.y - it.h) + "px", top: "auto", margin: "0px" });
        else setEl(els[m].el, { top: Math.round(p.y) + "px", bottom: "auto", margin: "0px" }); }
    }
    dirty = false; return out;
  }
  var qd = 0; function run(f) { if (f) dirty = true; if (qd) return; qd = 1; (W.requestAnimationFrame || setTimeout)(function () { qd = 0; try { layout(false); } catch (e) {} }); }

  /* ---------- talk watcher: the dialogue box lifts #ui above the HUD while it is open ---------- */
  var dlg = null, mo = null;
  function talkSync() { try { var vx = document.getElementById("vexSpeech"), open = !!(dlg && dlg.style.display && dlg.style.display !== "none") || !!(vx && vx.style.display !== "none" && vx.isConnected !== false); document.body.classList.toggle("h174Talk", open); API.talk = open; } catch (e) {} }
  function watchDlg() { if (dlg && dlg.isConnected !== false) return true; try { var ui = document.getElementById("ui"); dlg = ui && ui.querySelector(".dialog"); if (!dlg) return false;
    if (typeof MutationObserver !== "undefined") { mo && mo.disconnect(); mo = new MutationObserver(talkSync); mo.observe(dlg, { attributes: true, attributeFilter: ["style"] }); } talkSync(); return true; } catch (e) { return false; } }

  var API = W.SLHud174 = { VER: "up174", on: ON, HIDE: HIDE, SPEECH: SPEECH, GROUPS: GROUPS, GAP: GAP, Z_SPEECH: Z_SPEECH, Z_TALK: Z_TALK, CSS: CSS,
    resolve: resolve, overlaps: overlaps, tiles: tiles, openRes: openRes, closeRes: closeRes, layout: function () { return layout(true); }, talkSync: talkSync,
    dawnShow: dawnShow, mastShow: mastShow, resShow: resShow, stats: { runs: 0, writes: 0, ticks: 0 }, mHas: false, talk: false };
  W.__slHud174on = ON;
  if (!ON) return;
  W.__slHud174tiles = tiles;
  function start() {
    try { if (!document.getElementById("h174Css")) { var st = document.createElement("style"); st.id = "h174Css"; st.textContent = CSS; (document.head || document.documentElement).appendChild(st); } } catch (e) {}
    try { document.body.classList.add("hud174"); } catch (e) {}
    addEventListener("resize", function () { run(true); }); addEventListener("orientationchange", function () { run(true); });
    var n3 = 0;
    setInterval(function () { API.stats.ticks++; watchDlg(); talkSync(); mastHas();
      try { if (document.hidden) return; if (W.__slLite163 && (n3 = (n3 + 1) % 2)) return; if (!(W.SL && W.SL.playing)) return; } catch (e) { return; }
      run(false); }, 1000);
    watchDlg(); run(true);
  }
  if (document.body) start(); else addEventListener("DOMContentLoaded", start);
})();
