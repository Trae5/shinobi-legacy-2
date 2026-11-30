// up111: Weapon Spirits / Living Weapon Partners (up105) are SHELVED, not deleted.
// THE SWITCH: SL_PARTNERS_ENABLED. Default OFF (the constant below). To bring partners back exactly as up105 shipped them,
// change the constant to true (or set globalThis.SL_PARTNERS_ENABLED = true before this module runs, as the tests do).
//   ON : loads pt.js?v=up105, the same module URL the up105 <script> tag used, so everything behaves as before.
//   OFF: pt.js is never loaded, so no partner UI, tile, HUD, touch buttons, keys, missions, summons, weapon form, skill-tree
//        hook, seal shop, fragment drops, stat bonuses or remote partner drawing. The save's profile.pt (and any partner
//        mission ids) stay in the save untouched; nothing reads or rewrites them while off. The Legacy panel (up106) shows
//        no "Living Weapon" card, row or partner-only title.
const SL_PARTNERS_ENABLED_DEFAULT = false;
const W = typeof window !== "undefined" ? window : globalThis;
const ON = typeof W.SL_PARTNERS_ENABLED === "boolean" ? W.SL_PARTNERS_ENABLED : SL_PARTNERS_ENABLED_DEFAULT;
W.SL_PARTNERS_ENABLED = ON;
export const ENABLED = ON;
export const stats = { legacyTitles: 0, legacyCards: 0, legacyRows: 0, legacyDesc: 0 };
// Legacy (up106) adapts to a missing partner system by showing "arrives with Living Weapons"; with partners shelved, hide it.
const CARD = "Living Weapon partner", ROW = "Living Weapon";
export function tidyLegacyData(){
  try {
    const L = W.SL && W.SL.legacy, D = L && L.D; if (!D) return false;
    if (Array.isArray(D.TITLES)) for (let i = D.TITLES.length - 1; i >= 0; i--) if (D.TITLES[i] && D.TITLES[i].dep === "partner") { D.TITLES.splice(i, 1); stats.legacyTitles++; }
    if (Array.isArray(D.HALL_CATS)) for (const c of D.HALL_CATS) if (c && typeof c.desc === "string" && /Living Weapon/.test(c.desc)) { c.desc = c.desc.replace(/ and Living Weapon resonance/, "").replace(/Living Weapon/g, "weapon"); stats.legacyDesc++; }
    return true;
  } catch (e) { return false; }
}
export function tidyLegacyDom(root){
  try {
    if (!root || !root.querySelectorAll) return 0; let n = 0;
    for (const c of root.querySelectorAll(".lg-card")) { const h = c.querySelector("h3"); if (h && String(h.textContent).trim() === CARD) { c.remove(); stats.legacyCards++; n++; } }
    for (const r of root.querySelectorAll(".lg-row")) { const s = r.querySelector("span"); if (s && String(s.textContent).trim() === ROW) { r.remove(); stats.legacyRows++; n++; } }
    return n;
  } catch (e) { return 0; }
}
export const ready = ON
  ? import("./pt.js?v=up105").then(() => true, (e) => { try { console.warn("[up111] partners are on but pt.js failed to load", e); } catch (er) {} return false; })
  : Promise.resolve(false);
W.SL_PARTNERS_READY = ready;
if (!ON) {
  let tries = 0; const t = setInterval(() => { if (tidyLegacyData() || ++tries > 240) clearInterval(t); }, 250); tidyLegacyData();
  try {
    const d = W.document;
    if (d && typeof W.MutationObserver === "function") {
      // only element insertions that carry Legacy markup are looked at (HUD text updates are skipped)
      const hit = (n) => n && n.nodeType === 1 && (/\blg-(card|row)\b/.test(String(n.className || "")) || (n.querySelector && n.querySelector(".lg-card, .lg-row")));
      const mo = new W.MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes || []) if (hit(n)) tidyLegacyDom(n.parentNode || n); });
      const run = () => tidyLegacyDom(d.body);
      const start = () => { if (d.body) { mo.observe(d.body, { childList: true, subtree: true }); run(); } };
      d.body ? start() : d.addEventListener && d.addEventListener("DOMContentLoaded", start);
    }
  } catch (e) {}
}
