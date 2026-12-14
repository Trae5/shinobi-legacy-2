/* era166.js (up166) - Shinobi Legacy: Remastered, "THE END OF AN ERA" global countdown to the final live event
   THE LAST SHINOBI, Friday Dec 18 2026 10:15 AM Central (16:15 UTC). Every player sees the same clock: time comes
   from SLEco.now() (server-synced) when available, else the device clock.
   - Small banner at the top centre, pointer-events only on its tiny collapse button. Updates once a second,
     paused while the tab is hidden. No canvas, no three.js work, no per-tick allocations beyond one text write.
   - Under 24 h it turns red and shows "ONE FINAL NIGHT. ONE FINAL BATTLE. ONE FINAL LEGACY."
   - At zero it shows "THE LAST SHINOBI HAS BEGUN" (the event module replaces this later).
   - Kill switch: localStorage.slEra166 = "0". Collapse state: localStorage.sl_era166_min = "1".
   window.SLEra166 = { VERSION, TARGET, left, show, hide, tick, setPhase }.
   sl2m1: the clock asks SL2m1.now() first (debug override localStorage.slSL2m1Time); setPhase(text, btnLabel, onClick)
   writes the countdown day under the banner (one line, optional small button); no second banner. */
(function () {
  "use strict";
  var W = window, VERSION = "up166";
  try { if (W.localStorage && W.localStorage.getItem("slEra166") === "0") return; } catch (e) {}
  if (W.SLEra166 && W.SLEra166.VERSION) return; // hook guard: never run twice
  var TARGET = Date.UTC(2026, 11, 14, 20, 30, 0); /* up183: 2:30 PM CST */ /* up182: moved to TODAY Mon Dec 14 10:15 CST */ // Fri Dec 18 2026 10:15 AM CST (up178)
  var el = null, tEl = null, sEl = null, pEl = null, pTx = null, pBtn = null, pFn = null, pLast = "\u0000", iv = 0, min = false, lastTxt = "", mode = "";
  function now() { try { var q = W.SL2m1; if (q && q.VERSION && typeof q.now === "function") { var v = +q.now(); if (v > 0) return v; } } catch (x) {}
    try { var e = W.SLEco; if (e && e.VERSION && typeof e.now === "function") { var n = +e.now(); if (n > 0) return n; } } catch (x) {} return Date.now(); }
  function left() { return Math.max(0, TARGET - now()); }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  try { min = W.localStorage && W.localStorage.getItem("sl_era166_min") === "1"; } catch (e) {}
  var CSS = "#era166{position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:9000;pointer-events:none;" +
    "font-family:Georgia,'Times New Roman',serif;text-align:center;color:#dbe8ff;background:linear-gradient(180deg,rgba(4,10,30,.88),rgba(4,10,30,.70));" +
    "border:1px solid rgba(80,140,255,.55);border-radius:10px;padding:5px 30px 6px 14px;box-shadow:0 0 14px rgba(40,110,255,.35);letter-spacing:.12em;max-width:92vw}" +
    "#era166 .h{font-size:10px;opacity:.85}#era166 .t{font-size:17px;font-weight:bold;color:#fff;text-shadow:0 0 8px #3d8bff;letter-spacing:.08em}" +
    "#era166 .s{font-size:9px;opacity:.8;margin-top:1px}#era166.red{border-color:rgba(255,70,70,.7);box-shadow:0 0 16px rgba(255,40,40,.45)}" +
    "#era166.red .t{text-shadow:0 0 8px #ff3d3d}#era166 .x{position:absolute;right:6px;top:4px;pointer-events:auto;cursor:pointer;background:none;border:0;color:#9bb8ff;font-size:13px;line-height:1}" +
    "#era166.min{padding:3px 26px 3px 10px}#era166.min .h,#era166.min .s,#era166.min .p{display:none}" +
    "#era166 .p{font-size:9px;margin-top:2px;letter-spacing:.18em;color:#ffd9a8;display:none}#era166 .p.on{display:block}" +
    "#era166 .p button{pointer-events:auto;cursor:pointer;margin-left:6px;font:inherit;font-size:9px;letter-spacing:.12em;padding:1px 6px;border-radius:5px;border:1px solid rgba(255,214,120,.7);background:rgba(40,28,8,.8);color:#ffe3a8}#era166.min .t{font-size:12px}";
  function build() {
    if (el || !document.body) return;
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement("div"); el.id = "era166"; el.setAttribute("aria-live", "off");
    var h = document.createElement("div"); h.className = "h"; h.textContent = "THE END OF AN ERA \u2022 THE LAST SHINOBI BEGINS IN";
    tEl = document.createElement("div"); tEl.className = "t";
    sEl = document.createElement("div"); sEl.className = "s"; sEl.textContent = "TODAY \u2022 2:30 PM CENTRAL";
    var x = document.createElement("button"); x.className = "x"; x.type = "button"; x.title = "Collapse"; x.textContent = "\u2013";
    x.addEventListener("click", function () { min = !min; el.classList.toggle("min", min); x.textContent = min ? "+" : "\u2013"; try { W.localStorage.setItem("sl_era166_min", min ? "1" : "0"); } catch (e) {} });
    if (min) { el.classList.add("min"); x.textContent = "+"; }
    pEl = document.createElement("div"); pEl.className = "p"; pTx = document.createElement("span"); pBtn = document.createElement("button"); pBtn.type = "button"; pBtn.style.display = "none";
    pBtn.addEventListener("click", function () { try { pFn && pFn(); } catch (e) {} }); pEl.appendChild(pTx); pEl.appendChild(pBtn);
    el.appendChild(h); el.appendChild(tEl); el.appendChild(sEl); el.appendChild(pEl); el.appendChild(x);
    document.body.appendChild(el);
  }
  function tick() {
    if (!el) build(); if (!el) return;
    var ms = left(), txt;
    if (ms <= 0) { txt = "THE LAST SHINOBI HAS BEGUN"; if (mode !== "begun") { mode = "begun"; sEl.textContent = "THE ERA OF SHINOBI IS ENDING"; el.classList.add("red"); } }
    else {
      var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
      txt = (d > 0 ? d + "D " : "") + pad(hh) + "H " + pad(mm) + "M " + pad(ss) + "S";
      if (ms < 86400000) { if (mode !== "red") { mode = "red"; el.classList.add("red"); sEl.textContent = "ONE FINAL NIGHT. ONE FINAL BATTLE. ONE FINAL LEGACY."; } }
      else if (mode !== "blue") { mode = "blue"; el.classList.remove("red"); sEl.textContent = "TODAY \u2022 2:30 PM CENTRAL"; }
    }
    if (txt !== lastTxt) { tEl.textContent = txt; lastTxt = txt; }
  }
  function loop() { iv = 0; if (!document.hidden) tick(); iv = setTimeout(loop, 1000 - (Date.now() % 1000) + 5); }
  function show() { if (el) el.style.display = ""; }
  function hide() { if (el) el.style.display = "none"; }
  function setPhase(text, btn, fn) {
    if (!el) build(); if (!pEl) return; var key = (text || "") + "|" + (btn || ""); pFn = fn || null; if (key === pLast) return; pLast = key;
    pTx.textContent = text || ""; pEl.classList.toggle("on", !!text); pBtn.textContent = btn || ""; pBtn.style.display = btn ? "" : "none";
  }
  W.SLEra166 = { VERSION: VERSION, TARGET: TARGET, left: left, show: show, hide: hide, tick: tick, setPhase: setPhase };
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loop, { once: true }); else loop();
})();
