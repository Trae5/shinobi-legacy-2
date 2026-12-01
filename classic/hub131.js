// up131: small blue "Community Hub" link in the Guidebook header (opens the Shinobi Saga Hub in a new tab).
// Self-contained: no game state, no saves, no version/build/update-log changes. Safe to load more than once.
const W = typeof window !== "undefined" ? window : globalThis;
export const HUB_URL = "https://trae5.github.io/shinobi-saga-hub/";
const CSS = ".hub131{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 11px;border-radius:8px;" +
  "background:linear-gradient(180deg,#46b7ff,#3b82ff 55%,#1f6fb5);border:1px solid #8cc8ff;color:#fff;font:700 12px/1 'Trebuchet MS',sans-serif;" +
  "letter-spacing:.3px;text-decoration:none;white-space:nowrap;box-shadow:0 0 10px rgba(70,183,255,.35);cursor:pointer}" +
  ".hub131:hover,.hub131:focus-visible{filter:brightness(1.12);outline:none;box-shadow:0 0 14px rgba(95,216,255,.6)}" +
  ".hub131 svg{width:14px;height:14px;flex:0 0 auto}" +
  "@media (max-width:560px){.hub131{padding:0 8px;height:28px}.hub131 .hub131L{display:none}.hub131 .hub131S{display:inline}}" +
  ".hub131 .hub131S{display:none}";
const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M15.5 14.2c2.9-.4 5.5 1.4 5.5 4.3"/></svg>';
export function tick() {
  const d = W.document; if (!d || !d.getElementById || !d.createElement) return false;
  if (!d.getElementById("hub131Css") && d.head) { const s = d.createElement("style"); s.id = "hub131Css"; s.textContent = CSS; d.head.appendChild(s); }
  const top = d.querySelector && d.querySelector("#help123 .h123Top"); if (!top || top.querySelector(".hub131")) return false;
  const a = d.createElement("a"); a.className = "hub131"; a.href = HUB_URL; a.target = "_blank"; a.rel = "noopener noreferrer";
  a.title = "Community Hub (opens in a new tab)"; a.setAttribute("aria-label", "Community Hub, opens in a new tab");
  a.innerHTML = ICON + '<span class="hub131L">Community Hub</span><span class="hub131S">Hub</span>';
  ["pointerdown", "mousedown", "keydown"].forEach((t) => a.addEventListener(t, (e) => { e.stopPropagation && e.stopPropagation(); }));
  const close = top.querySelector(".h123X"); close ? top.insertBefore(a, close) : top.appendChild(a);
  return true;
}
if (!W.__slHub131) {
  W.__slHub131 = true;
  const run = () => { try { tick(); } catch (e) {} };
  try { setInterval(run, 1000); } catch (e) {}
  try { W.document && W.document.addEventListener && W.document.addEventListener("DOMContentLoaded", run); } catch (e) {}
  run();
}
