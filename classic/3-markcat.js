// up22 Mark Catalog: a read-only collector page for the Mystic Marks, built like the Eye Catalog (eyecat.js).
// Loaded lazily by game.js (slMcOpen) with the same ?v= query as the other modules.
// Every number on the page is read live from marks.js at runtime (catalogView(): copies of REGISTRY / CFG and the
// player's mark state). This module never writes to the profile or the save and never grants or activates a mark.
// Kurogami: full card only when marks.js's own owner check passes (catalogView().owner, i.e. SL.admin.unlocked).
// Everyone else sees a locked "Undiscoverable / Soon" card with its name and rarity only (marks.js sends nothing else).

const VER = "up22-1";

// ---------------------------------------------------------------- static display text (no secrets here)
// rarity: used only when the registry entry has none. how: shown only once the mark is owned.
const STATIC = {
  crimson: { rarity: "Rare", how: "Found the still lotus pond deep in Duskpine Forest and sat in stillness beside it at dusk." },
  void: { rarity: "Legendary", how: "Reached into a tear in the night sky and held on while it pulled at your chakra and health." },
  verdant: { rarity: "Epic", how: "Waited, badly wounded, beside the old wanderer of the Wildlands at first light." },
  binding: { rarity: "Mythical", how: "Proved yourself, then held your chakra steady inside the ring of nine stones in the Cedarfall Highlands." },
  kurogami: { rarity: "Secret", how: "Owner-exclusive: it exists only while the owner session is unlocked. It is never saved as owned." }
};
const PART_NAME = { armL: "Left upper arm", armR: "Right forearm", torso: "Chest", back: "Across the back", head: "Forehead, at the corner of the brow" };
const VIA_NAME = { location: "Hidden place", event: "World event", npc: "Secret wanderer", trial: "Trial", owner: "Owner session" };
const TIER_COL = { Common: "#c8c8c8", Uncommon: "#4fd16a", Rare: "#4fa3ff", Epic: "#b46bff", Legendary: "#ff9f2e", Mythical: "#ff5fd0", Secret: "#ffcf4a" };
const TIER_RANK = { Common: 1, Uncommon: 2, Rare: 3, Epic: 4, Legendary: 5, Mythical: 6, Secret: 7 };
const LOCKED_TEASER = "A supreme seal not yet revealed to this world.";
const SOON = "Undiscoverable / Soon";

// ---------------------------------------------------------------- helpers (pure)
const fin = v => typeof v === "number" && isFinite(v);
const pct = v => (Math.round(v * 1000) / 10) + "%";
const secs = v => (Math.round(v * 100) / 100) + " s";
function fmtDur(sec){ sec = Math.max(0, Math.round(sec)); if(sec < 60) return sec + " s"; const m = Math.floor(sec / 60), s = sec % 60; return s ? `${m} min ${s} s` : `${m} min`; }
function keyText(code, fmt){
  if(!code) return "no key set";
  if(code === "Period") return "Period (.)";
  try{ if(typeof fmt === "function"){ const r = fmt(code); if(r) return String(r); } }catch(e){}
  return String(code).replace(/^Key/, "").replace(/^Digit/, "");
}
function inBleach(app){
  try{ if(app && app.bw && app.bw.active) return true; }catch(e){}
  try{ return !!(typeof document !== "undefined" && document.body && document.body.classList && document.body.classList.contains("bwOn")); }catch(e){ return false; }
}
// one modifier as text, same sign rules as marks.js (chakraEff / cdr / defense read as reductions)
function modText(LABELS, k, v){
  const inv = k === "chakraEff" || k === "cdr" || k === "defense";
  const sign = inv ? (v > 0 ? "-" : "+") : (v > 0 ? "+" : "-");
  return sign + Math.round(Math.abs(v) * 100) + "% " + ((LABELS && LABELS[k]) || k);
}

// drawbacks from the live dr block (marks.js REGISTRY[].dr) and live CFG values
export function drawbackRows(v, mk, LABELS){
  const d = mk.dr || {}, out = [];
  if(d.cost){
    if(fin(d.cost.flat) && d.cost.flat) out.push({ k: "cost", text: `${d.cost.flat} chakra to wake it` });
    if(fin(d.cost.maxFrac) && d.cost.maxFrac) out.push({ k: "cost", text: `${pct(d.cost.maxFrac)} of your max chakra to wake it` });
  }
  if(fin(d.maxSec)) out.push({ k: "duration", text: `Lasts ${d.maxSec} s` });
  else if(d.strainSec) out.push({ k: "duration", text: `Lasts until it burns out (strain fills over ${d.strainSec} s)` });
  else if(d.cdFromStart) out.push({ k: "duration", text: "Lasts until you turn it off" });
  else if(d.drainFrac || d.endBelowFrac) out.push({ k: "duration", text: "Lasts while your chakra holds" });
  if(fin(d.drainFrac) && d.drainFrac) out.push({ k: "drain", text: `Drains ${(d.drainFrac * 100).toFixed(1)}% of max chakra per second` });
  if(d.strainSec){
    const o = d.overuse || {};
    out.push({ k: "strain", text: `Strain builds to burnout over ${d.strainSec} s (1.5x faster below ${pct(v.lowChakraFrac)} chakra)` +
      (o.hpFrac ? `: burnout costs ${pct(o.hpFrac)} max HP` : "") + (o.cooldownSec ? ` and starts a ${o.cooldownSec} s cooldown` : "") });
  }
  if(fin(d.lowChakraScale)) out.push({ k: "low", text: `Works at ${pct(d.lowChakraScale)} strength below ${pct(v.lowChakraFrac)} chakra` });
  if(fin(d.endBelowFrac)) out.push({ k: "end", text: `Ends on its own below ${pct(d.endBelowFrac)} chakra` });
  if(d.exhaust && fin(d.exhaust.sec)){
    const mods = Object.entries(d.exhaust.mods || {}).map(([k, x]) => modText(LABELS, k, x));
    out.push({ k: "exhaust", text: `${d.exhaust.sec} s exhaustion after it ends` + (mods.length ? `: ${mods.join(", ")}` : "") + ". No mark can be woken while exhausted" });
  }
  if(fin(d.cooldownSec)) out.push({ k: "cooldown", text: d.cdFromStart ? `${fmtDur(d.cooldownSec)} cooldown, counted from activation` : `${d.cooldownSec} s cooldown after it ends` });
  for(const [k, x] of Object.entries(mk.malus || {})) out.push({ k: "malus", text: modText(LABELS, k, x) + " while active" });
  out.push({ k: "duel", text: fin(v.pvpScale) ? (v.pvpScale === .5 ? "All buffs are halved in a duel" : `All buffs x${v.pvpScale} in a duel`) : "Weaker in a duel" });
  out.push({ k: "bleach", text: "Silent in the Bleach world: no effect there" });
  return out;
}
// Kurogami passive + resonance, every number from CFG.kuro / REGISTRY.kurogami (owner only)
export function kuroRows(mk){
  const K = mk.kuro || {}, P = mk.passiveRaw || {};
  const res = Math.max(P.pressureRes || 0, P.disruptRes || 0);
  return {
    passive: [
      { k: "authority", text: `Black Divine Authority: your jutsu can't be broken by enemy chakra pressure or disruption (${pct(res)} resistance).` },
      { k: "flow", text: `Sovereign Flow: cast while above ${pct(K.flowAboveFrac)} chakra and ${pct(K.flowRefund)} of the cost flows back (up to ${K.flowRefundMax}).` },
      { k: "veil", text: `Black Veil: when health falls to ${pct(K.guardBelowFrac)}, the veil lifts you to ${pct(K.guardHealTo)} and cuts damage taken by a further ${pct(K.guardDr)} for ${secs(K.guardMs / 1000)}. Recharges in ${fmtDur(K.guardRechargeSec)}.` }
    ],
    resonance: [
      { k: "build", text: `Builds +${K.resCast} per jutsu, +${K.resHit} per hit taken (at most once every ${secs(K.resHitGapMs / 1000)}) and +${K.resCombatPerSec}/s in combat.` },
      { k: "decay", text: `Fades ${K.resDecayPerSec}/s out of combat (${secs(K.combatMs / 1000)} after your last cast or hit).` },
      { k: "full", text: `At ${K.resMax} your next jutsu is free (refund up to ${K.empowerRefundMax} chakra) and +${pct(K.empowerDmg)} jutsu damage for ${secs(K.empowerMs / 1000)}, then it resets and rests ${secs(K.lockMs / 1000)}.` },
      { k: "lapse", text: `Full resonance unused for ${secs(K.armedMs / 1000)} settles back to ${K.armedLapseTo}.` }
    ]
  };
}

// ---------------------------------------------------------------- entries (pure, read-only)
export function buildEntries(M, app, fmt){
  const v = M.catalogView(app && app.profile);
  const LABELS = M.LABELS || {};
  const out = [];
  let slot = 0;
  for(const mk of v.marks){
    const st = STATIC[mk.id] || {};
    const tier = mk.rarity || st.rarity || "Rare";
    const base = { tier, tierRank: TIER_RANK[tier] || 3, tierColor: TIER_COL[tier] || "#c8c8c8" };
    if(mk.locked){
      out.push({ ...base, id: mk.id, key: "soon", name: mk.name, kind: "soon", discovered: false, owned: false, locked: true });
      continue;
    }
    if(!mk.known){
      slot++;
      out.push({ ...base, id: mk.id, key: "u" + slot, name: "???", kind: "undiscovered", discovered: false, owned: false, hint: mk.whisper || "A mark not yet seen." });
      continue;
    }
    const status = mk.active ? "ACTIVE" : mk.exhaustMs > 0 ? "EXHAUSTED" : mk.cooldownMs > 0 ? "ON COOLDOWN" : mk.equipped ? "EQUIPPED" : "OWNED";
    const e = { ...base, id: mk.id, key: mk.id, kind: "owned", discovered: true, owned: true, ownerMark: !!mk.owner,
      name: mk.owner ? mk.fullName : mk.name, glyph: mk.glyph, title: mk.title, css: mk.css, part: PART_NAME[mk.part] || mk.part || "",
      desc: mk.desc || "", status, active: mk.active, equipped: mk.equipped, cooldownMs: mk.cooldownMs, exhaustMs: mk.exhaustMs,
      buffs: (mk.buffLines || []).slice(), drawbacks: drawbackRows(v, mk, LABELS),
      wakeCost: mk.dr && mk.dr.cost ? mk.dr.cost : null, keyCode: v.key, keyLabel: keyText(v.key, fmt),
      how: st.how || "", via: VIA_NAME[mk.via] || mk.via || "", at: mk.at || 0,
      globalExhaustMs: v.exhaust ? v.exhaust.ms : 0 };
    if(mk.owner){ const k = kuroRows(mk); e.passive = k.passive; e.resonance = k.resonance; e.resNow = mk.resonance || 0; e.armed = !!mk.armed; e.activeMs = mk.activeMs || 0; }
    out.push(e);
  }
  return { view: v, list: sortEntries(out) };
}
export function sortEntries(list){
  return list.slice().sort((a, b) => (b.tierRank - a.tierRank) || (a.kind === "owned" ? 0 : 1) - (b.kind === "owned" ? 0 : 1) || String(a.key).localeCompare(String(b.key)));
}
export function filterEntries(list, f){
  if(f === "owned") return list.filter(e => e.owned);
  if(f === "undiscovered") return list.filter(e => !e.owned);
  return list;
}

// ---------------------------------------------------------------- art (marks.js's own drawings)
function alpha(hex, a){
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  if(!m) return `rgba(200,200,200,${a})`;
  const n = parseInt(m[1], 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
function disc(c, x, y, r, col){ c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); }
// size: css px of the square. dim: dark silhouette. Returns false when nothing could be drawn.
export function drawMarkArt(M, c, e, size){
  if(!c || !c.arc) return false;
  const R = size / 2;
  c.save();
  c.clearRect && c.clearRect(0, 0, size, size);
  try{
    if(e.kind === "soon"){ // locked Kurogami for non-owners: a sealed dark disc, not the real seal art
      disc(c, R, R, R * .9, "#07070a");
      c.beginPath(); c.arc(R, R, R * .72, 0, Math.PI * 2); c.lineWidth = size * .03; c.strokeStyle = alpha(e.tierColor, .5); c.stroke();
      c.beginPath(); c.arc(R, R, R * .5, 0, Math.PI * 2); c.lineWidth = size * .015; c.strokeStyle = alpha(e.tierColor, .25); c.stroke();
      c.restore(); return true;
    }
    if(e.id === "kurogami"){ // owner: the real seal on skin, awakened (with the crimson glow) while active
      if(typeof M.paintKurogami !== "function"){ c.restore(); return false; }
      disc(c, R, R, R * .95, "#d9b49a");
      c.save(); c.translate(0, size * .25); M.paintKurogami(c, e.active ? 1 : 0, false, size, size / 2);
      if(e.active){ c.globalCompositeOperation = "lighter"; M.paintKurogami(c, 1, true, size, size / 2); c.globalCompositeOperation = "source-over"; }
      c.restore();
      c.globalCompositeOperation = "destination-over"; disc(c, R, R, R * .95, "#d9b49a"); c.globalCompositeOperation = "source-over";
      c.restore(); return true;
    }
    if(typeof M.markArt !== "function"){ c.restore(); return false; }
    c.save(); c.scale(size / 128, size / 128);
    const drew = M.markArt(c, e.id, 1);
    if(drew && !e.discovered){ c.globalCompositeOperation = "source-in"; c.fillStyle = "#0b0b0f"; c.fillRect(0, 0, 128, 128); }
    c.globalCompositeOperation = "destination-over";
    disc(c, 64, 64, 62, e.discovered ? "#120d14" : "#050507");
    c.globalCompositeOperation = "source-over";
    c.restore();
    c.restore(); return !!drew;
  }catch(err){ try{ c.globalCompositeOperation = "source-over"; c.restore(); }catch(x){} return false; }
}

// ---------------------------------------------------------------- styles
const CSS = `
.mcWrap{padding:.6rem .7rem 1rem;position:relative}
.mcTop{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;justify-content:space-between;margin-bottom:.55rem}
.mcTop h3{margin:0;font-size:1.05rem;letter-spacing:.02em}
.mcSum{font-size:.82rem;opacity:.8}
.mcFil{display:flex;gap:.35rem;flex-wrap:wrap}
.mcFil button{min-height:34px;padding:.3rem .75rem;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(20,20,26,.9);color:#eee;font:inherit;font-size:.82rem;cursor:pointer}
.mcFil button.on{background:#e8c66a;color:#1a1408;border-color:#e8c66a;font-weight:700}
.mcGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:.6rem}
.mcCard{--rc:#888;position:relative;display:flex;flex-direction:column;align-items:center;gap:.25rem;padding:.6rem .5rem .55rem;border-radius:14px;cursor:pointer;text-align:center;color:#eee;font:inherit;
 background:radial-gradient(120% 80% at 50% 0%,color-mix(in srgb,var(--rc) 22%,transparent),rgba(14,14,18,.95) 70%);border:2px solid color-mix(in srgb,var(--rc) 70%,transparent);
 box-shadow:0 0 0 1px rgba(0,0,0,.6) inset,0 6px 18px -10px var(--rc);transition:transform .12s ease,box-shadow .12s ease}
.mcCard:hover,.mcCard:focus-visible{transform:translateY(-2px);box-shadow:0 0 0 1px rgba(0,0,0,.6) inset,0 10px 24px -8px var(--rc);outline:none}
.mcCard.dk{background:radial-gradient(120% 80% at 50% 0%,color-mix(in srgb,var(--rc) 10%,transparent),rgba(8,8,10,.97) 70%);color:#8a8a94}
.mcCard.lk{border-style:dashed}
.mcCard canvas,.mcArt{width:112px;height:112px;display:block}
.mcArt{border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 44px serif}
.mcRar{position:absolute;top:6px;left:8px;font-size:.62rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--rc)}
.mcBadge{position:absolute;top:5px;right:6px;font-size:.6rem;font-weight:800;padding:.1rem .4rem;border-radius:999px;background:#2ad07a;color:#04140a;max-width:58%}
.mcBadge.eq{background:#e8c66a;color:#1a1408}.mcBadge.ow{background:#3a3f55;color:#eee}.mcBadge.cd{background:#4a5a7a;color:#fff}.mcBadge.ex{background:#7a2030;color:#fff}.mcBadge.sn{background:#2a2410;color:#ffcf4a;border:1px solid #ffcf4a}
.mcName{font-weight:800;font-size:.95rem;color:var(--rc);line-height:1.1}
.mcCard.dk .mcName{color:#9a9aa6;letter-spacing:.2em}
.mcCard.lk .mcName{letter-spacing:.02em;color:#c9b67a}
.mcLine{font-size:.72rem;opacity:.85;line-height:1.25}
.mcChips{display:flex;flex-wrap:wrap;gap:3px;justify-content:center}
.mcChips span{font-size:.62rem;padding:.08rem .35rem;border-radius:6px;background:rgba(255,255,255,.08)}
.mcEmpty{padding:1rem;text-align:center;opacity:.75}
.mcDet{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.62);padding:12px}
.mcPan{--rc:#888;position:relative;width:min(560px,100%);max-height:calc(100% - 8px);overflow:auto;-webkit-overflow-scrolling:touch;border-radius:16px;padding:1rem 1rem 1.1rem;color:#eee;outline:none;
 background:linear-gradient(180deg,color-mix(in srgb,var(--rc) 18%,#101014),#0d0d11 40%);border:2px solid color-mix(in srgb,var(--rc) 75%,transparent)}
.mcPan header{display:flex;gap:.8rem;align-items:center}
.mcPan header canvas,.mcPan header .mcArt{width:150px;height:150px;flex:0 0 150px}
.mcPan h2{margin:0;color:var(--rc);font-size:1.3rem}
.mcPan h4{margin:.85rem 0 .3rem;font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;opacity:.8}
.mcPan p{margin:.25rem 0;font-size:.86rem;line-height:1.35}
.mcPan ul{margin:.2rem 0;padding-left:1.1rem}.mcPan li{font-size:.85rem;margin:.18rem 0;line-height:1.3}
.mcX{position:absolute;top:8px;right:10px;width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.1);color:#fff;font-size:1.3rem;cursor:pointer}
.mcNav{display:flex;justify-content:space-between;gap:.5rem;margin-top:1rem}
.mcNav button{flex:1;min-height:40px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(20,20,26,.9);color:#eee;font:inherit;cursor:pointer}
.mcNote{font-size:.78rem;opacity:.75;font-style:italic}
.mcWrap.mcNarrow .mcGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem}
.mcWrap.mcNarrow .mcCard canvas,.mcWrap.mcNarrow .mcCard .mcArt{width:84px;height:84px}
.mcDet.mcSheet{align-items:flex-end;padding:0}
.mcDet.mcSheet .mcPan{width:100%;max-height:92%;border-radius:16px 16px 0 0}
.mcDet.mcSheet .mcPan header canvas,.mcDet.mcSheet .mcPan header .mcArt{width:104px;height:104px;flex-basis:104px}
@media (max-width:520px){.mcGrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:.45rem}.mcCard canvas,.mcArt{width:84px;height:84px}
 .mcDet{align-items:flex-end;padding:0}.mcPan{width:100%;max-height:92%;border-radius:16px 16px 0 0}.mcPan header canvas,.mcPan header .mcArt{width:104px;height:104px;flex-basis:104px}}
.mcEqBar{font-size:.82rem;margin:0 0 .5rem;padding:.4rem .6rem;border-radius:10px;background:rgba(232,198,106,.1);border:1px solid rgba(232,198,106,.3)}
.mcCell{display:flex;flex-direction:column;gap:.3rem;min-width:0}.mcCell>.mcCard{flex:1}
.mcEq{display:flex;gap:.35rem;justify-content:center;align-items:center;flex-wrap:wrap}
.mcEqB{min-height:32px;padding:.25rem .8rem;border-radius:999px;border:1px solid #e8c66a;background:rgba(20,20,26,.9);color:#e8c66a;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer}
.mcEqd{font-size:.78rem;font-weight:800;color:#e8c66a}
`;
function ensureCss(){
  if(typeof document === "undefined" || document.getElementById("mcCss")) return;
  const s = document.createElement("style"); s.id = "mcCss"; s.textContent = CSS; (document.head || document.body).append(s);
}

// ---------------------------------------------------------------- UI
function mkH(deps){
  if(typeof deps.h === "function") return deps.h;
  return function h(tag, attrs = {}, ...kids){
    const el = document.createElement(tag);
    for(const [k, v] of Object.entries(attrs || {})){
      if(v == null || v === false) continue;
      if(k === "class") el.className = v;
      else if(k === "style" && typeof v === "object") for(const [a, b] of Object.entries(v)) a.startsWith("--") ? el.style.setProperty(a, b) : el.style[a] = b;
      else if(k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for(const c of kids.flat()) if(c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  };
}
function markCanvas(h, M, e, px){
  const cv = h("canvas", { class: "mcCv", width: String(px * 2), height: String(px * 2), "aria-hidden": "true" });
  let ok = false;
  try{ const c = cv.getContext && cv.getContext("2d"); if(c){ c.scale && c.scale(2, 2); ok = drawMarkArt(M, c, e, px); } }catch(err){ ok = false; }
  if(ok) return cv;
  // no canvas: a plain disc (the glyph only once the mark is owned)
  return h("div", { class: "mcArt", "aria-hidden": "true", style: { background: e.discovered ? "#120d14" : "#07070a", color: e.css || "#555" } }, e.discovered ? e.glyph || "" : "");
}
async function resolveMarks(deps){
  let M = deps.M || (typeof window !== "undefined" ? window.__SL2marks : null) || null;
  if(M && typeof M.catalogView === "function") return M;
  try{ // same ?v= as this module, so it is the same marks.js instance the game loaded
    let href = "./marks.js";
    try{ href = new URL("./marks.js" + new URL(import.meta.url).search, import.meta.url).href; }catch(e){}
    const m = await import(href);
    if(m && typeof m.catalogView === "function") return m;
  }catch(e){}
  return null;
}

export function markCatalog(deps, app, root, go){
  deps = deps || {};
  const h = mkH(deps);
  try{
    if(!root) return null;
    if(inBleach(app)){ root.append(h("p", { class: "muted mcBleach" }, "The Mark Catalog belongs to the Shinobi world.")); return null; }
    const M = deps.M && typeof deps.M.catalogView === "function" ? deps.M : null;
    if(!M){
      const wait = h("p", { class: "muted mcWait" }, "The Mystic Marks are still waking up...");
      root.append(wait);
      return resolveMarks(deps).then(m => {
        if(!wait.isConnected) return null;
        wait.remove();
        if(!m){ root.append(h("p", { class: "muted" }, "The Mark Catalog could not open. Reopen it in a moment.")); return null; }
        return markCatalog({ ...deps, M: m }, app, root, go);
      });
    }
    return mount(M, deps, h, app, root);
  }catch(err){
    try{ console.warn("mark catalog", err); root.append(h("p", { class: "muted" }, "The Mark Catalog could not open. Reopen it in a moment.")); }catch(e){}
    return null;
  }
}

function mount(M, deps, h, app, root){
  ensureCss();
  const narrow = (() => { try{ return (typeof innerWidth === "number" && innerWidth <= 560) || !!(app && app.isTouch && typeof innerWidth === "number" && innerWidth <= 900); }catch(e){ return false; } })();
  const cardPx = narrow ? 84 : 112, bigPx = narrow ? 104 : 150;
  const touch = !!(app && app.isTouch);
  const sfx = () => { try{ deps.ui && deps.ui(); }catch(e){} };
  let filter = "all", detail = null, list = [], view = null;
  const wrap = h("div", { class: "mcWrap" + (narrow ? " mcNarrow" : "") + (touch ? " mcTouch" : ""), "data-mc": VER });
  const sum = h("div", { class: "mcSum" }), fil = h("div", { class: "mcFil", role: "tablist" }), grid = h("div", { class: "mcGrid" });
  wrap.append(h("div", { class: "mcTop" }, h("div", {}, h("h3", {}, "\u5370 Mark Catalog"), sum), fil), grid,
    h("p", { class: "mcNote" }, "Only one mark can be worn at a time. Buffs only work while the mark is active, and every mark is silent in the Bleach world."));
  // up26: Equip / Unequip, only when the opener gives a save-backed equip function (main menu)
  const canEq = !!(app && typeof app.equip === "function");
  const eqBar = h("div", { class: "mcEqBar", "data-eqbar": "mark", style: canEq ? {} : { display: "none" } });
  let eqMsg = "";
  wrap.insertBefore(eqBar, grid);
  root.append(wrap);
  function doEq(id, nm){
    sfx();
    let r = null;
    try{ r = app.equip("mark", id); }catch(err){ r = { ok: false, msg: "Could not save. Try again." }; }
    if(r && r.ok){ if(r.profile) app.profile = r.profile; eqMsg = id ? `Equipped ${nm}. Wake it in battle with its key.` : "Unequipped. No mark is worn now."; }
    else eqMsg = (r && r.msg) || "Could not equip that mark.";
    const was = detail && detail.getAttribute && detail.getAttribute("data-mcdet");
    paint(); if(was) open(was);
  }
  function eqRow(e){
    if(!canEq || !(app && app.profile) || e.kind !== "owned") return null;
    const stop = ev => { try{ ev && ev.stopPropagation && ev.stopPropagation(); }catch(err){} };
    if(e.equipped) return h("div", { class: "mcEq" }, h("span", { class: "mcEqd", "data-eqstate": "equipped" }, "Equipped"),
      h("button", { type: "button", class: "mcEqB", "data-unequip": e.id, onclick: ev => { stop(ev); doEq(null, e.name); } }, "Unequip"));
    return h("div", { class: "mcEq" }, h("button", { type: "button", class: "mcEqB", "data-equip": e.id, onclick: ev => { stop(ev); doEq(e.id, e.name); } }, "Equip"));
  }
  const data = () => { const r = buildEntries(M, app, deps.fmtKey); list = r.list; view = r.view; return list; };

  function badgeOf(e){
    if(e.kind === "soon") return h("span", { class: "mcBadge sn" }, SOON);
    if(e.kind !== "owned") return null;
    const cls = { ACTIVE: "", EQUIPPED: " eq", OWNED: " ow", "ON COOLDOWN": " cd", EXHAUSTED: " ex" }[e.status];
    return h("span", { class: "mcBadge" + cls }, e.status);
  }
  function statusLine(e){
    if(e.status === "ACTIVE") return e.ownerMark ? "Active until you turn it off" : "Active now";
    if(e.status === "EXHAUSTED") return `Exhausted: ${Math.ceil(e.exhaustMs / 1000)} s left`;
    if(e.status === "ON COOLDOWN") return `On cooldown: ${fmtDur(Math.ceil(e.cooldownMs / 1000))} left`;
    if(e.status === "EQUIPPED") return "Equipped, ready to wake";
    return "Owned, not equipped";
  }
  function card(e){
    const dim = !e.discovered;
    const line = e.kind === "soon" ? SOON : e.kind === "undiscovered" ? e.hint : statusLine(e);
    const b = h("button", { class: "mcCard" + (dim ? " dk" : " own") + (e.kind === "soon" ? " lk" : "") + (e.active ? " act" : ""), type: "button",
      "data-mark": e.key, "data-state": e.kind, style: { "--rc": e.tierColor },
      "aria-label": e.kind === "soon" ? `${e.name}, ${e.tier}, ${SOON}` : dim ? `Undiscovered ${e.tier} mark` : `${e.name}, ${e.tier}, ${e.status}`,
      onclick: () => { sfx(); open(e.key); } },
      h("span", { class: "mcRar" }, e.tier), badgeOf(e), markCanvas(h, M, e, cardPx),
      h("div", { class: "mcName" }, e.kind === "undiscovered" ? "???" : e.name + (e.kind === "owned" && !e.ownerMark ? " " + e.glyph : "")),
      h("div", { class: "mcLine" }, e.kind === "undiscovered" ? `\u201c${line}\u201d` : line),
      e.kind === "owned" ? h("div", { class: "mcLine mcLoc" }, e.part) : null,
      e.kind === "owned" ? h("div", { class: "mcLine mcKey" }, `Key ${e.keyLabel}`) : null,
      e.kind === "owned" ? h("div", { class: "mcChips" }, e.buffs.slice(0, 3).map(t => h("span", {}, t))) : null);
    return canEq ? h("div", { class: "mcCell", "data-markcell": e.key }, b, eqRow(e)) : b;
  }
  function paint(){
    data();
    const own = list.filter(e => e.owned).length, und = list.filter(e => !e.owned).length, soon = list.filter(e => e.kind === "soon").length;
    const total = list.length - soon;
    sum.textContent = `${own} of ${total} discovered` + (soon ? ` \u00b7 ${soon} coming soon` : "") + (view && view.exhaust ? ` \u00b7 exhausted ${Math.ceil(view.exhaust.ms / 1000)} s` : "");
    if(canEq){
      const wn = list.find(x => x.kind === "owned" && x.equipped);
      eqBar.textContent = !(app && app.profile) ? "Load or create a character to equip marks."
        : (eqMsg ? eqMsg + " " : "") + (wn ? `Equipped: ${wn.name}.` : own ? "No mark equipped. Equip one to wear it." : "Discover a mark to equip it.");
    }
    while(fil.firstChild) fil.removeChild(fil.firstChild);
    for(const [k, lb, n] of [["all", "All", list.length], ["owned", "Owned", own], ["undiscovered", "Undiscovered", und]])
      fil.append(h("button", { type: "button", role: "tab", "aria-selected": String(filter === k), class: filter === k ? "on" : "", "data-mcf": k,
        onclick: () => { sfx(); filter = k; paint(); } }, `${lb} ${n}`));
    while(grid.firstChild) grid.removeChild(grid.firstChild);
    const shown = filterEntries(list, filter);
    if(!shown.length) grid.append(h("div", { class: "mcEmpty" }, filter === "owned" ? "No mark has answered you yet." : "Every mark has been discovered."));
    for(const e of shown) grid.append(card(e));
  }
  function close(){ if(detail){ detail.remove(); detail = null; } }
  function open(key){
    close();
    const shown = filterEntries(list, filter), idx = shown.findIndex(x => x.key === key), e = shown[idx] || list.find(x => x.key === key);
    if(!e) return;
    const blk = (t, ...kids) => [h("h4", {}, t), ...kids];
    const ul = (rows, cls) => h("ul", cls ? { class: cls } : {}, rows.map(r => typeof r === "string" ? h("li", {}, r) : h("li", { "data-k": r.k }, r.text)));
    const body = [];
    if(e.kind === "soon"){
      body.push(h("p", { class: "mcSoon" }, h("b", {}, SOON)));
      body.push(h("p", { class: "mcNote" }, LOCKED_TEASER));
    } else if(e.kind === "undiscovered"){
      body.push(...blk("How to find it", h("p", {}, `\u201c${e.hint}\u201d`)));
      body.push(...blk("Powers", h("p", { class: "mcNote" }, "Hidden until you discover this mark.")));
    } else {
      if(e.desc) body.push(h("p", { class: "mcNote" }, e.desc));
      body.push(...blk("Status", h("p", { class: "mcStatus" }, statusLine(e)), eqRow(e),
        e.globalExhaustMs > 0 && e.status !== "EXHAUSTED" ? h("p", {}, `You are exhausted for ${Math.ceil(e.globalExhaustMs / 1000)} s: no mark can be woken until it passes.`) : null,
        e.ownerMark && e.active ? h("p", {}, `Resonance ${e.armed ? "FULL, next jutsu empowered" : e.resNow + "%"}`) : null));
      body.push(...blk("Activation", h("p", { class: "mcAct" }, `Equip it in Mystic Marks, then press ${e.keyLabel}${touch ? ", tap the mark button" : " or click the mark button"} to wake it. The same key puts it to sleep.`)));
      body.push(...blk("While active", e.buffs.length ? ul(e.buffs, "mcBuffs") : h("p", {}, "No buffs.")));
      body.push(...blk("Drawbacks", ul(e.drawbacks, "mcDr")));
      if(e.ownerMark){
        body.push(...blk("Black Divine Authority", ul(e.passive, "mcPas")));
        body.push(...blk("Kurogami Resonance", ul(e.resonance, "mcRes")));
      }
      body.push(...blk("How you unlocked it", h("p", {}, e.how), e.via || e.at ? h("p", { class: "mcLine" }, [e.via, e.at ? "on " + new Date(e.at).toLocaleDateString() : ""].filter(Boolean).join(" \u00b7 ")) : null));
    }
    const pan = h("div", { class: "mcPan", role: "dialog", "aria-modal": "true", "aria-label": e.kind === "undiscovered" ? "Undiscovered mark" : e.name, tabindex: "-1", style: { "--rc": e.tierColor }, "data-mark": e.key },
      h("button", { class: "mcX", type: "button", "aria-label": "Close", onclick: () => { sfx(); close(); } }, "\u00d7"),
      h("header", {}, markCanvas(h, M, e, bigPx), h("div", {},
        h("h2", {}, e.kind === "undiscovered" ? "???" : e.name + (e.kind === "owned" && !e.ownerMark ? " " + e.glyph : "")),
        h("div", { class: "mcLine", style: { color: e.tierColor, fontWeight: "800" } }, e.tier + (e.kind === "soon" ? " \u00b7 " + SOON : e.ownerMark ? " \u00b7 Owner-exclusive" : "")),
        e.kind === "owned" ? h("div", { class: "mcLine" }, e.title) : null,
        e.kind === "owned" ? h("div", { class: "mcLine mcLoc" }, "Worn on: " + e.part) : null,
        e.kind === "owned" ? h("div", { class: "mcLine mcBadgeLine" }, e.status) : null)),
      ...body,
      shown.length > 1 && idx >= 0 ? h("div", { class: "mcNav" },
        h("button", { type: "button", "data-mcnav": "-1", onclick: () => { sfx(); open(shown[(idx - 1 + shown.length) % shown.length].key); } }, "\u2039 Previous"),
        h("button", { type: "button", "data-mcnav": "1", onclick: () => { sfx(); open(shown[(idx + 1) % shown.length].key); } }, "Next \u203a")) : null);
    pan.addEventListener("keydown", ev => {
      if(ev.key === "Escape" || ev.code === "Escape"){ ev.preventDefault && ev.preventDefault(); ev.stopPropagation && ev.stopPropagation(); close(); }
      else if(ev.key === "ArrowRight" || ev.key === "ArrowLeft"){ ev.stopPropagation && ev.stopPropagation(); const b = pan.querySelector(`[data-mcnav="${ev.key === "ArrowRight" ? 1 : -1}"]`); b && b.click(); }
    });
    detail = h("div", { class: "mcDet" + (narrow ? " mcSheet" : ""), "data-mcdet": e.key, onclick: ev => { if(ev.target === detail){ sfx(); close(); } } }, pan);
    wrap.append(detail);
    try{ pan.focus && pan.focus(); }catch(err){}
  }
  try{ paint(); }catch(err){ wrap.remove(); throw err; }
  return { refresh: paint, open, close, get entries(){ return list.slice(); }, get filter(){ return filter; }, setFilter(f){ filter = f; paint(); }, root: wrap };
}
export { STATIC, VER, SOON, LOCKED_TEASER };
