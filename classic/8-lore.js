/* Shinobi Legacy: Remastered · lore.js (up36c: up36 rebased on m27)
   Flavour text for gear, items, clans, eyes, marks, villages, regions, Bleach houses and zanpakuto,
   plus six combat missions registered into the village questline engine (vx.js).
   - Loads lore/lore.json lazily (first use, or idle after boot). window.SLLore.get(cat, id).
   - Feature flag: window.__slLore === false turns every hook into a no-op (game behaves byte-identically).
   - Every entry point is try-wrapped and returns nothing when the lore is missing.
   - Bleach separation: Bleach house / zanpakuto lore only in the Bleach world; Shinobi clan, item, eye and
     mark lore never in it. Mark lore_owned only on a mark the player owns; never the owner mark. */
const BLEACH_CLAN = /^(shiba|kuchiki|shihoin(royal)?|kurosaki|ishida|royalsoul)$/;
const W = typeof window !== "undefined" ? window : globalThis;
const ON = () => W.__slLore !== false;
let DATA = null, P = null;

function url(){
  try{ const u = new URL(import.meta.url); return new URL("lore/lore.json" + u.search, u).href; }catch(e){ return "lore/lore.json"; }
}
export function ensure(){
  if(DATA) return Promise.resolve(DATA);
  if(W.__slLoreData){ DATA = W.__slLoreData; return Promise.resolve(DATA); }
  if(P) return P;
  if(typeof fetch !== "function") return Promise.resolve(null);
  P = fetch(url()).then(r => r && r.ok ? r.json() : null).then(j => {
    if(j && typeof j === "object" && j.items){ DATA = j; try{ W.dispatchEvent && typeof CustomEvent === "function" && W.dispatchEvent(new CustomEvent("sl-lore-ready")); }catch(e){} }
    else P = null;
    return DATA;
  }).catch(() => { P = null; return null; });
  return P;
}
function withTimeout(p, ms){ return Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]); }
export function setData(j){ DATA = j && typeof j === "object" ? j : null; P = null; }

function block(cat){
  if(!DATA) return null;
  if(cat === "bleach.clans") return DATA.bleach && DATA.bleach.clans;
  if(cat === "bleach.zanpakuto") return DATA.bleach && DATA.bleach.zanpakuto;
  return DATA[cat] || null;
}
export function get(cat, id){
  try{ if(!ON()) return null; if(!DATA){ ensure(); return null; } const b = block(cat); return b && Object.prototype.hasOwnProperty.call(b, id) ? b[id] : null; }catch(e){ return null; }
}
export function inBleach(){
  try{
    if(W.SL && W.SL.bw && W.SL.bw.active) return true;
    // m27 Bleach menu fix: the Bleach world is also "on" while bw.js is loading / entering (same 20 s window as game.js slBwMB)
    const sl = W.SL, n = Date.now(), p = sl && sl.bwPending, e = sl && sl.bw && sl.bw.state && sl.bw.state.entering;
    if((p && n - p < 2e4) || (e && n - e < 2e4)) return true;
    const d = W.document, b = d && d.body;
    return !!(b && b.classList && b.classList.contains("bwOn"));
  }catch(e){ return false; }
}
const q = s => "\u201C" + s + "\u201D";

// ---------------------------------------------------------------- items / gear / forge
export function itemText(id){
  if(!ON() || inBleach()) return "";
  const e = get("gear", id) || get("items", id) || get("forge", id);
  return e && e.flavor ? e.flavor : "";
}
export function tip(kind, id){ try{ const t = itemText(id); return t ? "\n\n" + q(t) : ""; }catch(e){ return ""; } }
export function itemEls(h, id, cls){
  try{ const t = itemText(id); return t ? [h("p", { class: (cls || "dDesc") + " slLore", "data-lore": "item:" + id, style: { fontStyle: "italic", opacity: ".8" } }, q(t))] : []; }catch(e){ return []; }
}

// ---------------------------------------------------------------- clans
function firstSentence(s){ const m = String(s || "").match(/^.*?[.!?](\s|$)/); return m ? m[0].trim() : String(s || "").trim(); }
const norm = s => String(s || "").toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
export function clanText(id, history){
  if(!ON() || !id) return "";
  let t = "";
  if(BLEACH_CLAN.test(id)){ if(!inBleach()) return ""; const e = get("bleach.clans", id); t = e ? e.lore : ""; }
  else{ if(inBleach()) return ""; const e = get("clans", id); t = e ? e.lore : ""; }
  if(!t) return "";
  // the card already shows the game's history line: drop a first sentence that repeats it
  if(history){ const f = firstSentence(t); if(f && f.length < t.length && norm(history).includes(norm(f))) t = t.slice(f.length).trim(); }
  return t;
}
export function clanEls(h, id, history){
  try{ const t = clanText(id, history); return t ? [h("p", { class: "muted slLore", "data-lore": "clan:" + id, style: { fontStyle: "italic" } }, t)] : []; }catch(e){ return []; }
}

// ---------------------------------------------------------------- zanpakuto (Bleach world only)
export function zpEls(h, type){
  try{
    if(!ON() || !inBleach()) return [];
    const e = get("bleach.zanpakuto", type);
    return e ? [h("p", { class: "bwhLore slLore", "data-lore": "zp:" + type, style: { fontStyle: "italic", opacity: ".85" } }, e.lore)] : [];
  }catch(e){ return []; }
}

// ---------------------------------------------------------------- lost villages (phase2) + regions + villages
export function lostEls(h, id){
  try{ if(!ON() || inBleach()) return []; const e = get("lost_villages", id); return e ? [h("p", { class: "slLore", "data-lore": "lost:" + id, style: { fontStyle: "italic", opacity: ".8", fontSize: ".74rem" } }, e.lore)] : []; }catch(e){ return []; }
}
export function regionAt(ep, x, z){
  try{ for(const r of ep || []) if(r && typeof r.test === "function" && r.test(x, z)) return r.name; }catch(e){}
  return null;
}
const KAGE_SPOT = /^(leaf|sand|mist|cloud|stone)_(kage|quests|wilds)$/;
function kids(el){ return (el && el.children) ? Array.from(el.children) : []; }
function walk(el, f){ for(const c of kids(el)){ if(f(c) === false) return false; if(walk(c, f) === false) return false; } }
function attr(el, k){ try{ return el.getAttribute ? el.getAttribute(k) : null; }catch(e){ return null; } }
function hasCls(el, c){ try{ return !!(el.classList && el.classList.contains(c)); }catch(e){ return false; } }
function decoratePlaces(g, h, ep, player){
  if(!g || !DATA || !ON() || inBleach() || attr(g, "data-lore-places")) return;
  g.setAttribute("data-lore-places", "1");
  const small = (key, txt) => h("div", { class: "slLore owLore", "data-lore": key, style: { fontSize: ".72rem", fontStyle: "italic", opacity: ".75", padding: "0 0 .3rem 2.1rem" } }, txt);
  // village lore under each kage / questline / wilds row of a village (once per village)
  const seen = new Set(), rows = [];
  walk(g, el => { if(hasCls(el, "owPlace")) rows.push(el); });
  for(const el of rows){
    const m = KAGE_SPOT.exec(attr(el, "data-spot") || "");
    if(!m || seen.has(m[1])) continue;
    const v = get("villages", m[1]); if(!v) continue;
    seen.add(m[1]);
    const nx = small("village:" + m[1], v.lore);
    if(el.parentNode && el.parentNode.insertBefore){ const kidsP = kids(el.parentNode), i = kidsP.indexOf(el); el.parentNode.insertBefore(nx, kidsP[i + 1] || null); }
    else g.append(nx);
  }
  const box = h("div", { class: "slLoreBox", "data-lore": "world" });
  box.append(h("h4", { style: { color: "#e9c46a", margin: ".7rem 0 .25rem" } }, "\u{1F4DC} Lands & legends"));
  const here = player && player.pos ? regionAt(ep, player.pos.x, player.pos.z) : null;
  const hr = here && get("regions", here);
  if(hr) box.append(h("p", { class: "slLore", "data-lore": "region:" + here, style: { fontSize: ".78rem", margin: ".2rem 0 .4rem" } }, h("b", {}, "You are in " + here + ". "), hr.lore));
  const sec = (title, cat, prefix) => {
    const d = h("details", { class: "slLoreSec", "data-lore-sec": cat }, h("summary", { style: { cursor: "pointer", fontWeight: "700" } }, title));
    for(const [k, e] of Object.entries(block(cat) || {}))
      d.append(h("p", { class: "slLore", "data-lore": prefix + ":" + k, style: { fontSize: ".75rem", margin: ".25rem 0" } }, h("b", {}, e.name + ". "), e.lore));
    box.append(d);
  };
  sec("The five villages", "villages", "village");
  sec("The lost villages", "lost_villages", "lost");
  sec("Regions of the world", "regions", "region");
  g.append(box);
}
export function places(g, h, ep, player){
  try{
    if(!ON() || !g) return;
    if(DATA) return decoratePlaces(g, h, ep, player);
    ensure().then(() => { try{ decoratePlaces(g, h, ep, player); }catch(e){} });
  }catch(e){}
}

// ---------------------------------------------------------------- Mark / Eye Catalog detail cards
function markIdForKey(key, app){
  if(get("marks", key)) return { id: key, owned: true };
  const m = /^u(\d+)$/.exec(String(key || ""));
  if(!m) return null;
  try{
    const M = W.__SL2marks, v = M && M.catalogView && M.catalogView(app && app.profile);
    let slot = 0;
    for(const mk of (v && v.marks) || []){
      if(mk.locked) continue;
      if(!mk.known){ slot++; if(String(slot) === m[1]) return mk.owner ? null : { id: mk.id, owned: false }; }
    }
  }catch(e){}
  return null;
}
function loreSec(h, title, key, txt, cls){
  return h("div", { class: "slLore " + (cls || ""), "data-lore": key }, h("h4", {}, title), h("p", { style: { fontStyle: "italic" } }, txt));
}
export function scanCat(root, kind, app){
  try{
    if(!ON() || !DATA || !root || inBleach()) return 0;
    const h = W.__slLoreH || null;
    let n = 0;
    walk(root, el => {
      if(kind === "mark" && hasCls(el, "mcDet")){
        const pan = kids(el).find(c => hasCls(c, "mcPan")); if(!pan || attr(pan, "data-lore-done")) return;
        pan.setAttribute("data-lore-done", "1");
        const r = markIdForKey(attr(el, "data-mcdet"), app); if(!r) return;
        const e = get("marks", r.id); if(!e) return;
        pan.append(loreSec(mk(h, el), r.owned ? "Lore" : "Whispers", "mark:" + r.id, e.lore, "mcLore"));
        if(r.owned && e.lore_owned) pan.append(loreSec(mk(h, el), "Your mark", "markOwned:" + r.id, e.lore_owned, "mcLore"));
        n++;
      }
      if(kind === "eye" && hasCls(el, "ecDet")){
        const pan = kids(el).find(c => hasCls(c, "ecPan")); if(!pan || attr(pan, "data-lore-done")) return;
        pan.setAttribute("data-lore-done", "1");
        if(attr(pan, "aria-label") === "Undiscovered eye") return;
        const id = attr(el, "data-ecdet"), e = get("eyes", id); if(!e) return;
        pan.append(loreSec(mk(h, el), "Lore", "eye:" + id, e.lore, "ecLore"));
        n++;
      }
    });
    return n;
  }catch(e){ return 0; }
}
function mk(h){
  if(h) return h;
  return (tag, props, ...ch) => {
    const d = W.document, el = d.createElement(tag);
    for(const [k, v] of Object.entries(props || {})){
      if(k === "class") el.className = v;
      else if(k === "style" && v && typeof v === "object") Object.assign(el.style, v);
      else el.setAttribute(k, v);
    }
    for(const c of ch.flat()) if(c != null && c !== false) el.append(typeof c === "string" ? d.createTextNode(c) : c);
    return el;
  };
}
export function watchCat(root, kind, app, h){
  try{
    if(!ON() || !root) return;
    if(h) W.__slLoreH = h;
    const run = () => scanCat(root, kind, app);
    ensure().then(run);
    if(typeof MutationObserver === "function"){
      const mo = new MutationObserver(() => { if(!root.isConnected && root.parentNode == null){ try{ mo.disconnect(); }catch(e){} return; } run(); });
      mo.observe(root, { childList: true, subtree: true });
    }
  }catch(e){}
}

// ---------------------------------------------------------------- combat missions (vx questlines)
export function missionsFor(vid){
  const out = [];
  if(!ON() || !DATA || !DATA.missions) return out;
  for(const [id, m] of Object.entries(DATA.missions)){
    if(m.village !== vid) continue;
    out.push({
      id, name: m.name, giver: m.giver, minLevel: m.minLevel, rank: m.rank, kind: m.type, slLore: 1,
      desc: m.rank + "-rank " + m.type + ". " + m.desc,
      offer: (m.offer || []).slice(),
      steps: JSON.parse(JSON.stringify(m.steps || [])),
      reward: JSON.parse(JSON.stringify(m.reward || {}))
    });
  }
  return out;
}
export function addMissions(def, vid){
  try{
    if(!def || !ON()) return def;
    const ids = new Set([def.kage && def.kage.id, ...(def.npcs || []).map(n => n && n.id)].filter(Boolean));
    const qs = Array.isArray(def.quests) ? def.quests : (def.quests = []);
    for(const m of missionsFor(vid)){
      if(qs.some(x => x && x.id === m.id)) continue;
      const npcs = [m.giver, ...m.steps.filter(s => s.npc).map(s => s.npc)];
      if(!npcs.every(x => ids.has(x))) continue;   // never register a mission whose people are missing
      qs.push(m);
    }
  }catch(e){}
  return def;
}
export function wrapVillage(mod, vid){
  try{
    if(!ON() || !mod || typeof mod.default !== "function") return mod;
    return withTimeout(ensure(), 4000).then(() => {
      if(!DATA || !DATA.missions) return mod;
      const base = mod.default;
      const w = Object.assign({}, mod);
      w.default = function(...a){ return addMissions(base.apply(this, a), vid); };
      return w;
    }).catch(() => mod);
  }catch(e){ return mod; }
}

export function boot(){
  try{
    if(!ON()) return;
    const go = () => { try{ ensure(); }catch(e){} };
    if(typeof W.requestIdleCallback === "function") W.requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500);
  }catch(e){}
}

const API = { get, ensure, setData, inBleach, itemText, tip, itemEls, clanText, clanEls, zpEls, lostEls, places, regionAt, scanCat, watchCat, missionsFor, addMissions, wrapVillage, boot, get ready(){ return !!DATA; } };
try{ if(ON()) W.SLLore = API; }catch(e){}
export default API;
