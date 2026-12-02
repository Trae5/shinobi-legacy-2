/* intro142_boot.js (up142) - only when the intro142 switch is on: a small "Replay Intro" chip on the main menu that
   calls the game's own SL.replayIntro (the same path as Settings > Replay Intro). Switch off: does nothing at all.
   Switch: window.__slIntro142 = true / "1" or localStorage slIntro142 = "1" turns it on; false / "0" always wins. */
const W = typeof window !== "undefined" ? window : globalThis;
export const VERSION = "up142";
/* same rule as intro142_data.js switchOn (kept inline so the switch-off path loads nothing else) */
export function switchOn(w, l){ const off = v => v === false || v === "0" || v === "false", on = v => v === true || v === "1" || v === "true";
  if(off(w) || off(l)) return false; return on(w) || on(l); }
export function on(){ let l = null; try{ l = W.localStorage ? W.localStorage.getItem("slIntro142") : null; }catch(e){} return switchOn(W.__slIntro142, l); }
function css(D){ try{ if(!D.getElementById("intro142css") && D.head){ const l = D.createElement("link"); l.id = "intro142css"; l.rel = "stylesheet"; l.href = new URL("intro142.css?v=up142", import.meta.url).href; D.head.appendChild(l); } }catch(e){} }
export function mountChip(){
  const D = W.document; if(!D || !on()) return null;
  if(D.getElementById("i142Chip")) return D.getElementById("i142Chip");
  const menu = D.getElementById("mainMenu"); if(!menu) return null; css(D);
  const b = D.createElement("button"); b.id = "i142Chip"; b.type = "button"; b.className = "i142-chip"; b.textContent = "\u25B6 Replay Intro";
  b.setAttribute("aria-label", "Replay the intro");
  b.addEventListener("click", e => { e.stopPropagation && e.stopPropagation(); try{ W.SL && W.SL.replayIntro && W.SL.replayIntro(); }catch(x){ console.warn("intro142 replay", x); } });
  menu.appendChild(b); return b;
}
function boot(n = 0){ try{ if(!on()) return; if(!mountChip() && n < 40) W.setTimeout(() => boot(n + 1), 500); }catch(e){} }
if(W.document && W.setTimeout) boot();
