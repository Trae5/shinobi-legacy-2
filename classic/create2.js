// up95: new character creation / customize menu for Shinobi Legacy: Remastered (Shinobi world only).
// A live moonlit ruin stage with your shinobi in the middle, a Q/E tab bar, a "CURRENT ..." plate, a framed left panel
// (slots + perks), the game's real odds on the right and BUY REROLLS / REROLL at the bottom.
// Nothing here rolls on its own. Every roll goes through the game's own code:
//   NEW        Gw hands us its deps + options; the clan roll is the game's roll widget (fc: W0 odds, luck, the
//              FREE_REROLLS count, the "you'll lose a Legendary" confirm), elements use Ex exactly like
//              creator_element.js (one free roll per slot, the two must differ), Create calls Gw's onDone -> zu.
//   CUSTOMIZE  the main-menu SPIN pane builders Aw (clan, 1 Clan Spin Scroll each) and mw (element, first roll of an
//              empty slot free, then 1 Element Spin Scroll), saved to the slot with Qn exactly like the old Spin modal.
// Off switch: localStorage.slCreate2 = "0" (or window.__slCreate2 = false) keeps the old creator and Spin modal.
const W = typeof window !== "undefined" ? window : globalThis;
export const VERSION = "up95";
export const KEY_OFF = "slCreate2";
export const EL_KEY = "shinobi_legacy_pending_el";
export const cfg = { rng: null, spinMs: 2200, rollMs: 2300 };
export const TIER_ORDER = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythical", "Secret", "Celestial"];
export const RARITY = { Common: "#9aa3ad", Uncommon: "#8fb49a", Rare: "#3b82ff", Epic: "#8f6bff", Legendary: "#f0b93a", Mythical: "#e0283c", Secret: "#c04cff", Celestial: "#fff0c2" };
export const TABS = [
  { id: "look", label: "Appearance", plate: "CURRENT LOOK", icon: "look" },
  { id: "nature", label: "Chakra Nature", plate: "CURRENT NATURE", icon: "nature" },
  { id: "clan", label: "Clan", plate: "CURRENT CLAN", icon: "clan" },
  { id: "origin", label: "Origin", plate: "STARTING VILLAGE", icon: "origin" }
];
const ICONS = {
  look: '<path d="M8 3l4 2 4-2 5 4-3 3-2-1v12H8V9L6 10 3 7z"/>',
  nature: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 0 3 1 4 2 4 0-3-1-6 1-9z"/>',
  clan: '<path d="M4 4l10 10M20 4L10 14M3 19l4-1 1-4M21 19l-4-1-1-4M6 16l-2 2 2 2 2-2M18 16l2 2-2 2-2-2"/>',
  origin: '<path d="M6 3h12v18l-6-4-6 4z"/><path d="M9 8h6M9 11h6"/>',
  gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M9 3l3 18 3-18"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
};
const svg = (k, cls) => `<svg class="${cls || "cr95Ic"}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ""}</svg>`;

/* ------------------------------------------------------------------ switch */
export function enabled(){
  try{ if(W.__slCreate2 === false) return false; const s = W.localStorage; if(s && s.getItem(KEY_OFF) === "0") return false; }catch(e){}
  return true;
}
export function kit(){ try{ return typeof W.__SL95k === "function" ? W.__SL95k() : null; }catch(e){ return null; } }
/* create: Main World NEW only (Story Mode's "edit"-mode creator and the in-game look editor keep cc.js);
   customize: the main-menu SPIN for a filled slot, never while playing, never in the Soul Society world. */
export function wants(kind, opts){
  if(!enabled() || !W.document) return false;
  try{ if(W.__slStoryOn) return false; }catch(e){}
  const k = kit(); if(!k || !k.lc || !k.Ex) return false;
  try{ if(k.world && k.world() && k.world() !== "naruto") return false; }catch(e){}
  if(kind === "create") return ((opts && opts.mode) || "new") === "new";
  if(kind === "customize"){ try{ if(W.SL && W.SL.playing) return false; }catch(e){} return !!(k.Aw && k.mw && k.tr); }
  return false;
}

/* ------------------------------------------------------------------ real data -> view rows */
export const fmtPct = p => !(p > 0) ? "0%" : p >= 10 ? p.toFixed(1) + "%" : p >= 1 ? p.toFixed(2) + "%" : (+p.toPrecision(3)) + "%";
const tierOf = (k, id) => { try{ return k.cr ? k.cr(id) : (k.me[id] && k.me[id].rarity) || "Common"; }catch(e){ return "Common"; } };
export function groupRows(list, nameOf){
  const by = {};
  for(const x of list){ const t = x.tier || "Common"; (by[t] || (by[t] = { tier: t, pct: 0, items: [] })); by[t].pct += x.pct; by[t].items.push({ id: x.id, pct: x.pct, oneIn: x.oneIn, name: nameOf(x.id) }); }
  return TIER_ORDER.filter(t => by[t]).concat(Object.keys(by).filter(t => !TIER_ORDER.includes(t))).map(t => ({ ...by[t], color: RARITY[t] || "#9aa3ad" }));
}
/* clan odds: the game's own lc() (the current world's roll table minus disabled clans, with ku() and the luck multiplier) */
export function clanOdds(k){ return groupRows(k.lc(), id => (k.me[id] || {}).name || id); }
/* element odds: the game's own d2(exclude) (Ex's weights, the other slot excluded, same luck rule) */
export function natureOdds(k, exclude){ return groupRows(k.d2((exclude || []).filter(Boolean)), id => elName(k, id)); }
export const elName = (k, el) => el && k.lt[el] ? k.lt[el].name : "";
export const elTier = (k, el) => { try{ return k.Bs(el); }catch(e){ return "Common"; } };
export function luck(k){ try{ return k.wx ? k.wx() : 1; }catch(e){ return 1; } }

export function clanPerks(k, id){
  const c = k.me[id]; if(!c) return { bonuses: [], details: [] };
  const sig = k.Ae && k.Ae[c.signature], tier = tierOf(k, id), B = [], D = [];
  if(c.passive) B.push({ h: c.passive.name, t: c.passive.desc });
  if(sig) B.push({ h: "Signature: " + sig.name, t: [sig.nature, sig.type, sig.power ? "power " + sig.power : "", sig.cost ? sig.cost + " chakra" : "", sig.cooldown ? sig.cooldown + "s cooldown" : ""].filter(Boolean).join(" · ") });
  if(c.aff && k.lt[c.aff]) B.push({ h: "Affinity", t: k.lt[c.aff].name });
  if(c.abilities) D.push({ h: "Abilities", t: String(c.abilities) });
  if(c.history) D.push({ h: "History", t: String(c.history) });
  try{ const r = k.lc().find(x => x.id === id); if(r) D.push({ h: "Rarity", t: tier + " · " + fmtPct(r.pct) + " (1 in " + r.oneIn + ")" }); else D.push({ h: "Rarity", t: tier }); }catch(e){ D.push({ h: "Rarity", t: tier }); }
  return { bonuses: B, details: D };
}
export function naturePerks(k, el, other){
  if(!el || !k.lt[el]) return { bonuses: [], details: [] };
  const tier = elTier(k, el), B = [], D = [];
  try{ B.push({ h: "Bonus", t: k.F4(el) }); }catch(e){}
  const j = k.Gp && k.Ae && k.Ae[k.Gp[el]]; if(j) B.push({ h: "Starter jutsu", t: j.name + (j.desc ? ": " + j.desc : "") });
  try{ const r = k.d2([other].filter(Boolean)).find(x => x.id === el); D.push({ h: "Rarity", t: tier + (r ? " · " + fmtPct(r.pct) + " (1 in " + r.oneIn + ")" : "") }); }catch(e){ D.push({ h: "Rarity", t: tier }); }
  D.push({ h: "Rule", t: "Your two natures must be different." });
  return { bonuses: B, details: D };
}

/* ------------------------------------------------------------------ engines */
const ls = () => { try{ return W.localStorage || null; }catch(e){ return null; } };
function readElPend(slot){ const s = ls(); if(!s) return null; try{ const v = JSON.parse(s.getItem(EL_KEY) || "null"); if(v && Array.isArray(v.el) && v.slot === slot) return v; }catch(e){} return null; }
function writeElPend(slot, el){ const s = ls(); if(s) try{ s.setItem(EL_KEY, JSON.stringify({ slot, el, t: Date.now() })); }catch(e){} }
function clearElPend(){ const s = ls(); if(s) try{ s.removeItem(EL_KEY); }catch(e){} }
/* the creator's own rule (cc.js Wt), word for word */
export const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} '_.-]*$/u;
export function nameError(v){
  const O = String(v || "").trim();
  return O ? O.length < 2 ? "At least 2 letters" : O.length > 16 ? "16 characters max" : NAME_RE.test(O) ? /\s{2,}/.test(O) ? "One space between words" : "" : "Letters, numbers, spaces, ' - _ . only" : "Enter a name";
}

/* NEW: the same state machine as cc.js creator2 + creator_element.js, without their DOM */
export function newEngine(deps, opts, k){
  const slot = (() => { try{ return deps.currentSlot ? deps.currentSlot() : 0; }catch(e){ return 0; } })();
  const a = opts.initial ? JSON.parse(JSON.stringify(opts.initial)) : { name: "", clan: null, village: "leaf", appearance: { style: "blocky", body: "male", hairstyle: "messy", hair: deps.HAIR_COLORS[0], eyes: deps.EYE_COLORS[5], outfit: deps.OUTFIT_COLORS[5], headband: "neck" } };
  let empty = opts.emptySlot !== false;
  const free = opts.starterFree !== false ? deps.FREE_REROLLS : 0;
  const pend = deps.getPending ? deps.getPending() : null;
  if(pend){
    if(pend.slot != null && pend.slot !== slot) try{ deps.setSlot(pend.slot); }catch(e){}
    if(pend.clan) a.clan = pend.clan; if(pend.appearance) a.appearance = pend.appearance; if(pend.village) a.village = pend.village; if(pend.name) a.name = pend.name; if(pend.empty != null) empty = pend.empty;
  }
  const E = { mode: "new", a, slot, ev: null, rolling: false };
  const locked = () => empty || !!a.clan;
  const H = x => { if(!empty && !a.clan && !x) return; try{ deps.setPending({ slot: deps.currentSlot(), clan: a.clan, spins: g ? g.state.spins : pend ? pend.spins : free, appearance: a.appearance, village: a.village, name: a.name, empty, ...(x || {}) }); }catch(e){} };
  let g = null;
  g = deps.rollWidget({ spins: pend && pend.spins != null ? pend.spins : free,
    onTake: (id, st) => { a.clan = id; H({ clan: id, spins: st.spins }); E.take && E.take(id); },
    onResult: id => { a.clan = id; H(); E.ev && E.ev("clan", id); } });
  if(pend && pend.clan){ g.state.first = false; g.state.result = pend.clan; try{ g.paint(); }catch(e){} }
  const prev = readElPend(slot);
  const el = prev ? [prev.el[0] || null, prev.el[1] || null].map(e => k.lt[e] ? e : null) : [null, null];
  if(el[0] && el[0] === el[1]) el[1] = null;
  Object.assign(E, {
    widget: g, el, hidden: g.el, locked, canBack: () => !locked(),
    clan: () => a.clan, elements: () => el.slice(), look: () => a.appearance, village: () => a.village, name: () => a.name,
    clanLeft: () => g.state.first ? { first: true, n: g.state.spins } : { first: false, n: g.state.spins },
    natureLeft: i => (!el[i] && (!i || el[0])) ? 1 : 0,
    canRollClan: () => !E.rolling && !g.state.rolling && (g.state.first || g.state.spins > 0),
    canRollNature: i => !E.rolling && !el[i] && (!i || !!el[0]),
    async rollClan(){ if(E.rolling) return null; E.rolling = true; try{ return await g.roll(); } finally { E.rolling = false; } },
    async rollNature(i, anim){
      if(!E.canRollNature(i)) return null; E.rolling = true;
      try{
        const ex = [el[1 - i]].filter(Boolean), r = k.Ex(cfg.rng || Math.random, ex);
        try{ if(anim) await anim(r); }catch(e){}
        el[i] = r; writeElPend(slot, el.slice());
        try{ k.V && k.V.rollReveal && k.V.rollReveal(elTier(k, r)); }catch(e){}
        try{ k.ZT && k.ZT(r); }catch(e){}
        return r;
      } finally { E.rolling = false; }
    },
    setLook(key, v){ a.appearance[key] = v; H(); }, setLookAll(ap){ a.appearance = ap; H(); },
    setVillage(v){ a.village = v; H(); }, setName(v){ a.name = v; H(); },
    check(){
      if(nameError(a.name)) return "name";
      if(!a.clan || g.state.rolling) return "clan";
      if(!el[0]) return "nature";
      return "";
    },
    finish(){
      const bad = E.check(); if(bad) return bad;
      try{ if(deps.load && deps.load() && !empty && !W.confirm("Starting a new shinobi replaces your current save in this slot. Continue?")) return "cancel"; }catch(e){}
      a.spins = g.state.spins;
      a.name = String(a.name || "").trim().replace(/\s+/g, " ").slice(0, 16);
      try{ deps.setPending(null); }catch(e){}
      try{ deps.sfx && deps.sfx.levelup && deps.sfx.levelup(); }catch(e){}
      a.elements = el.slice(); clearElPend();
      opts.onDone(a); return "";
    },
    back(){ if(locked()) return false; opts.onBack && opts.onBack(); return true; }
  });
  return E;
}

/* CUSTOMIZE: the old Spin modal's panes (same profile wrapper l, same save r) driven from our buttons */
export function customEngine(k, opts, host){
  const t = k.ri(), i = k.tr(t); if(!i) return null; k.zr(i);
  const start = JSON.stringify([i.clan, i.elements]);
  const r = () => { const v = k.ri(); k.ua(t); const M = k.Qn(i); k.ua(v); return M; };
  const l = { profile: i, game: null, playing: false, menuSpin: true, saveNow: () => r(), autosave: () => r() };
  const cp = k.Aw(l, () => E.ev && E.ev("clanInfo"));
  if(host) host.append(cp.body);
  let ep = null;
  const E = { mode: "custom", slot: t, profile: i, widget: cp.widget, rolling: false, ev: null, save: r,
    clan: () => i.clan, elements: () => i.elements.slice(), look: () => i.appearance, village: () => i.village, name: () => i.name,
    locked: () => false, canBack: () => true,
    clanLeft: () => ({ first: false, n: k.Mn(i, "clanspin") }),
    natureLeft: s => (i.elements[s] ? 0 : 1) + k.Mn(i, "elementspin"),
    natureFree: s => !i.elements[s],
    canRollClan: () => !E.rolling && k.Mn(i, "clanspin") > 0,
    canRollNature: s => !E.rolling && (!i.elements[s] || k.Mn(i, "elementspin") > 0),
    async rollClan(){ if(!E.canRollClan()) return null; E.rolling = true; try{ return await cp.widget.roll(); } finally { E.rolling = false; } },
    async rollNature(s, anim){
      if(!E.canRollNature(s)) return null; E.rolling = true;
      try{
        if(ep && ep.body && ep.body.remove) ep.body.remove();
        ep = k.mw(l, () => {}, s); if(host) host.append(ep.body);
        const btn = ep.body.querySelector("#elRollBtn"); if(!btn || btn.disabled) return null;
        let got = null, off = null;
        const done = new Promise(res => { off = k.B.on("elementRolled", d => { if(d && d.slot === s){ got = d.el; res(); } }); });
        btn.click();
        const doc = W.document, t0 = Date.now();
        const cancelled = new Promise(res => { const tick = () => { if(got) return res(); const conf = doc && doc.getElementById && doc.getElementById("rollConfirm"); const b = ep.body.querySelector("#elRollBtn"); const busy = b && /Rolling/.test(b.textContent || ""); if(!conf && !busy && Date.now() - t0 > 350) return res(); setTimeout(tick, 120); }; setTimeout(tick, 120); });
        const anim95 = anim ? done.then(() => anim(got)) : done;
        await Promise.race([done, cancelled]);
        try{ off && off(); }catch(e){}
        if(!got) return null;
        try{ await anim95; }catch(e){}
        return got;
      } finally { E.rolling = false; }
    },
    lookDraft: null,
    setLook(key, v){ (E.lookDraft || (E.lookDraft = JSON.parse(JSON.stringify(i.appearance || {}))))[key] = v; },
    setLookAll(ap){ E.lookDraft = ap; },
    draftLook: () => E.lookDraft || i.appearance,
    saveLook(){ if(!E.lookDraft) return false; i.appearance = E.lookDraft; E.lookDraft = null; r(); return true; },
    changed: () => JSON.stringify([i.clan, i.elements]) !== start,
    close(){ try{ cp.auto && cp.auto.busy && cp.auto.busy() && cp.auto.stop(); }catch(e){} r(); const c = E.changed(); try{ opts && opts.onClose && opts.onClose(c); }catch(e){} return c; }
  };
  return E;
}

/* ------------------------------------------------------------------ 3D stage (moonlit shrine ruins) */
function canvasTex(T, w, h, draw){ try{ const doc = W.document, c = doc.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); if(!g) return null; draw(g, w, h); return new T.CanvasTexture(c); }catch(e){ return null; } }
export function buildStage(T, { low = false, seed = 7 } = {}){
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const G = new T.Group(), M = [], add = (geo, mat, x, y, z, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.rotation.z = rz; G.add(m); return m; };
  const stone = new T.MeshToonMaterial({ color: 0x2b3442 }), stone2 = new T.MeshToonMaterial({ color: 0x1d242f }), moss = new T.MeshToonMaterial({ color: 0x223a37 }), wood = new T.MeshToonMaterial({ color: 0x241a18 });
  const chakra = new T.MeshBasicMaterial({ color: 0x5fd8ff, transparent: true, opacity: .85 });
  M.push(stone, stone2, moss, wood, chakra);
  add(new T.CircleGeometry(30, low ? 24 : 48), new T.MeshToonMaterial({ color: 0x121821 }), 0, 0, 0).rotation.x = -Math.PI / 2;
  // dais + chakra ring under the character
  add(new T.CylinderGeometry(1.35, 1.5, .14, low ? 18 : 36), stone, 0, .07, 0);
  const ring = add(new T.TorusGeometry(1.18, .025, 6, low ? 32 : 64), chakra, 0, .15, 0); ring.rotation.x = Math.PI / 2;
  // flagstones
  for(let n = 0; n < (low ? 8 : 18); n++){ const a = rnd() * Math.PI * 2, r = 2 + rnd() * 6; add(new T.BoxGeometry(.6 + rnd() * .7, .05, .5 + rnd() * .6), rnd() < .5 ? stone2 : moss, Math.cos(a) * r, .025, Math.sin(a) * r - 1, rnd() * 3); }
  // grave markers (rounded-top stones) in two arcs
  for(let n = 0; n < (low ? 8 : 16); n++){
    const side = n % 2 ? 1 : -1, a = .3 + rnd() * 1.1, r = 3.4 + rnd() * 4.5, x = side * Math.sin(a) * r, z = -Math.cos(a) * r * .9 + 1;
    const hgt = .55 + rnd() * .5, g = new T.Group(); g.position.set(x, 0, z); g.rotation.set((rnd() - .5) * .25, rnd() * .8 - .4, (rnd() - .5) * .3);
    const b = new T.Mesh(new T.BoxGeometry(.42, hgt, .12), stone); b.position.y = hgt / 2; g.add(b);
    const cap = new T.Mesh(new T.CylinderGeometry(.21, .21, .12, 10, 1, false, 0, Math.PI), stone); cap.rotation.x = Math.PI / 2; cap.rotation.z = Math.PI / 2; cap.position.y = hgt; g.add(cap);
    G.add(g);
  }
  // broken stone pillars, one fallen
  for(let n = 0; n < (low ? 4 : 7); n++){ const side = n % 2 ? 1 : -1, x = side * (3.2 + rnd() * 4), z = -2.5 - rnd() * 5, hgt = 1 + rnd() * 2.6; add(new T.CylinderGeometry(.28, .34, hgt, 8), stone, x, hgt / 2, z, rnd()); add(new T.BoxGeometry(.8, .16, .8), stone2, x, .08, z); }
  add(new T.CylinderGeometry(.3, .3, 2.6, 8), stone, -2.6, .3, -1.8, .6, Math.PI / 2);
  // ruined shrine gate behind the character (our own shape: two posts, a cracked lintel tilted on one post)
  add(new T.BoxGeometry(.42, 4.2, .42), wood, -2.3, 2.1, -5.2); add(new T.BoxGeometry(.42, 3.1, .42), wood, 2.3, 1.55, -5.2);
  add(new T.BoxGeometry(5.6, .3, .5), wood, -.25, 3.75, -5.2, 0, -.09); add(new T.BoxGeometry(4.2, .2, .36), wood, 0, 3.15, -5.2, 0, -.05);
  add(new T.BoxGeometry(1.2, .22, .4), wood, 3.1, .12, -4.6, .7, 0);
  // stone lanterns
  for(const x of [-1.9, 1.9]){ add(new T.BoxGeometry(.34, .9, .34), stone, x, .45, -3.3); add(new T.BoxGeometry(.6, .12, .6), stone2, x, .95, -3.3); add(new T.BoxGeometry(.3, .26, .3), new T.MeshBasicMaterial({ color: 0x9fdcff }), x, 1.13, -3.3); add(new T.ConeGeometry(.45, .3, 4), stone2, x, 1.4, -3.3, Math.PI / 4); }
  // dead trees
  for(const [x, z, sc] of [[-7.5, -6, 1.2], [7, -7.5, 1.4], [-10, -11, 1.6], [9.5, -3.2, 1]]){
    const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(sc);
    const tr = new T.Mesh(new T.CylinderGeometry(.1, .22, 3.4, 6), wood); tr.position.y = 1.7; g.add(tr);
    for(let b = 0; b < 4; b++){ const br = new T.Mesh(new T.CylinderGeometry(.03, .08, 1.4, 5), wood); br.position.set((b % 2 ? .35 : -.35), 2.2 + b * .35, 0); br.rotation.z = (b % 2 ? -1 : 1) * (.7 + b * .1); g.add(br); }
    G.add(g);
  }
  // moon + glow
  const moon = add(new T.CircleGeometry(2.2, low ? 24 : 48), new T.MeshBasicMaterial({ color: 0xdfe9ff, fog: false }), -7, 11, -32); moon.lookAt(0, 1.4, 6);
  const glowT = canvasTex(T, 128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, "rgba(190,215,255,.7)"); gr.addColorStop(1, "rgba(190,215,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  if(glowT){ const sp = new T.Sprite(new T.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending })); sp.position.copy(moon.position); sp.scale.set(14, 14, 1); G.add(sp); M.push(sp.material); }
  // drifting mist planes
  const mistT = canvasTex(T, 256, 64, (g, w, h) => { for(let n = 0; n < 26; n++){ const x = Math.random() * w, y = h * .35 + Math.random() * h * .35, r = 14 + Math.random() * 28, gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, "rgba(170,195,230,.22)"); gr.addColorStop(1, "rgba(170,195,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const mists = [];
  if(mistT){ const mm = new T.MeshBasicMaterial({ map: mistT, transparent: true, depthWrite: false, opacity: .9, side: T.DoubleSide }); M.push(mm); for(let n = 0; n < (low ? 3 : 7); n++){ const p = add(new T.PlaneGeometry(16, 3.2), mm, (rnd() - .5) * 10, .7 + rnd() * .8, -1.5 - n * 1.6); p.userData.v = .15 + rnd() * .2; p.userData.x0 = p.position.x; mists.push(p); } }
  // chakra motes
  // chakra motes: a subdivided plane's vertices reused as points (the game's T3 set has no bare BufferGeometry)
  let motes = null, N = 0;
  try{
    const geo = new T.PlaneGeometry(1, 1, low ? 5 : 9, low ? 4 : 8), a = geo.attributes.position; N = a.count;
    for(let n = 0; n < N; n++){ a.array[n * 3] = (rnd() - .5) * 9; a.array[n * 3 + 1] = rnd() * 4; a.array[n * 3 + 2] = (rnd() - .5) * 7; }
    const pm = new T.PointsMaterial({ color: 0x8fe6ff, size: .05, transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending });
    motes = new T.Points(geo, pm); motes.frustumCulled = false; G.add(motes); M.push(pm);
  }catch(e){ motes = null; }
  return {
    group: G, ring, chakra,
    setTint(hex){ try{ chakra.color.set(hex); }catch(e){} },
    update(t, dt){
      ring.rotation.z = t * .4; chakra.opacity = .55 + .3 * Math.sin(t * 2.2);
      for(const p of mists){ p.position.x = p.userData.x0 + Math.sin(t * p.userData.v) * 2.4; }
      if(motes){ const a = motes.geometry.attributes.position; for(let n = 0; n < N; n++){ let y = a.array[n * 3 + 1] + dt * .25; if(y > 4) y = 0; a.array[n * 3 + 1] = y; } a.needsUpdate = true; }
    },
    dispose(){ G.traverse(o => { try{ o.geometry && o.geometry.dispose(); }catch(e){} try{ const m = o.material; if(m){ m.map && m.map.dispose(); m.dispose(); } }catch(e){} }); for(const m of M) try{ m.dispose(); }catch(e){} }
  };
}

export function quality(){
  try{
    if(W.__slCreate2Low) return "low";
    const S = W.SL || {}; if(S.settings && S.settings.quality === "low") return "low";
    if(S.isTouch || (W.innerWidth || 1200) < 760 || (W.matchMedia && W.matchMedia("(pointer:coarse)").matches)) return "low";
  }catch(e){}
  return "high";
}

class Stage {
  constructor(T, canvas, k, low){
    this.T = T; this.k = k; this.low = low; this.cv = canvas; this.t = 0; this.yaw = 0; this.drag = null; this.view = "full"; this.alive = true; this.flashT = 0;
    const R = T.WebGLRenderer; this.r = new R({ canvas, antialias: !low, alpha: false, powerPreference: low ? "low-power" : "high-performance" });
    this.r.setPixelRatio(Math.min(W.devicePixelRatio || 1, low ? 1 : 1.75));
    this.scene = new T.Scene(); this.scene.background = new T.Color(0x070d18); this.scene.fog = new T.Fog(0x0a1220, 7, 30);
    this.cam = new T.PerspectiveCamera(32, 1, .1, 80);
    this.scene.add(new T.HemisphereLight(0x5a7bb0, 0x0a0d14, .9));
    const moon = new T.DirectionalLight(0xa8c8ff, 1.5); moon.position.set(-5, 8, 4); this.scene.add(moon);
    this.rim = new T.PointLight(0x5fd8ff, 1.4, 9); this.rim.position.set(0, 2.2, -1.6); this.scene.add(this.rim);
    this.flash = new T.PointLight(0xffffff, 0, 8); this.flash.position.set(0, 1.4, 1.6); this.scene.add(this.flash);
    this.env = buildStage(T, { low }); this.scene.add(this.env.group);
    this.model = null; this.key = "";
  }
  setLook(ap, village, clan){
    const key = JSON.stringify([ap, village, clan]); if(key === this.key) return; this.key = key;
    if(this.model){ try{ this.scene.remove(this.model.root); this.model.dispose && this.model.dispose(); }catch(e){} this.model = null; }
    try{ const c = this.k.me[clan]; this.model = this.k.Rn({ ...ap, village, clanCol: c && c.color }, { outline: true }); this.model.root.position.y = .14; this.scene.add(this.model.root); }catch(e){ this.model = null; }
  }
  burst(hex){ try{ this.flash.color.set(hex); this.env.setTint(hex); }catch(e){} this.flashT = 1; }
  frame(dt, still){
    const c = this.cv, w = c.clientWidth || 960, h = c.clientHeight || 540;
    if(this.w !== w || this.h !== h){ this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    this.t += dt; if(!this.drag && !still) this.yaw += dt * .32;
    const narrow = w / h < .9, head = this.view === "head";
    const d = head ? 2.4 : narrow ? 9 : 7.6, y = head ? 1.72 : 1.6, at = head ? 1.62 : 1.35; // the figure sits below the CURRENT plate
    this.cam.position.set(0, y, d); this.cam.lookAt(0, at, 0);
    if(this.model){ this.model.root.rotation.y = this.yaw; try{ this.model.animate(dt, { speed: 0, state: "idle", t: this.t, grounded: true }); }catch(e){} }
    this.env.update(this.t, dt);
    if(this.flashT > 0){ this.flashT = Math.max(0, this.flashT - dt * 1.6); this.flash.intensity = this.flashT * 6; }
    this.r.render(this.scene, this.cam);
  }
  dispose(){ this.alive = false; try{ if(this.model){ this.scene.remove(this.model.root); this.model.dispose && this.model.dispose(); } }catch(e){} try{ this.env.dispose(); }catch(e){} try{ this.r.dispose(); this.r.forceContextLoss && this.r.forceContextLoss(); }catch(e){} }
}

/* ------------------------------------------------------------------ DOM helpers */
function mk(doc, tag, attrs, ...kids){
  const e = doc.createElement(tag);
  for(const [k, v] of Object.entries(attrs || {})){
    if(v == null || v === false) continue;
    if(k === "class") e.className = v; else if(k === "html") e.innerHTML = v; else if(k === "text") e.textContent = v;
    else if(k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else if(k === "style" && typeof v === "object") Object.assign(e.style, v); else e.setAttribute(k, v === true ? "" : String(v));
  }
  for(const c of kids.flat()) if(c != null && c !== false) e.append(typeof c === "string" ? doc.createTextNode(c) : c);
  return e;
}
function css(doc){
  if(doc.getElementById("cr95Css")) return;
  const l = doc.createElement("link"); l.id = "cr95Css"; l.rel = "stylesheet";
  try{ l.href = new URL("create2.css" + new URL(import.meta.url).search, import.meta.url).href; }catch(e){ l.href = "create2.css?v=up95"; }
  (doc.head || doc.body).append(l);
}
const LOOK_ROWS = deps => {
  const L = deps.LOOK || {}, rows = [];
  if(L.style) rows.push({ key: "style", label: "Model", opts: L.style, def: "classic" });
  rows.push({ key: "body", label: "Body", opts: [{ id: "male", name: "Male" }, { id: "female", name: "Female" }] });
  if(deps.SKIN_TONES) rows.push({ key: "skin", label: "Skin", colors: deps.SKIN_TONES });
  for(const [k, lab] of [["build", "Build"], ["height", "Height"], ["face", "Face"]]) if(L[k]) rows.push({ key: k, label: lab, opts: L[k] });
  if(deps.EYE_COLORS) rows.push({ key: "eyes", label: "Eyes", colors: deps.EYE_COLORS });
  if(deps.HAIRSTYLES) rows.push({ key: "hairstyle", label: "Hair", opts: deps.HAIRSTYLES });
  if(deps.HAIR_COLORS) rows.push({ key: "hair", label: "Hair colour", colors: deps.HAIR_COLORS });
  if(deps.OUTFIT_COLORS) rows.push({ key: "outfit", label: "Outfit", colors: deps.OUTFIT_COLORS });
  if(deps.HEADBANDS) rows.push({ key: "headband", label: "Headband", opts: deps.HEADBANDS });
  for(const [k, lab] of [["mask", "Mask"], ["armor", "Armor"], ["cloak", "Cloak"], ["acc", "Accessory"]]) if(L[k]) rows.push({ key: k, label: lab, opts: L[k] });
  return rows;
};

/* ------------------------------------------------------------------ the screen */
export class Screen {
  constructor({ mode, eng, k, deps, opts, fallback, doc }){
    this.mode = mode; this.eng = eng; this.k = k; this.deps = deps; this.opts = opts || {}; this.fallback = fallback; this.doc = doc || W.document;
    this.tab = mode === "new" ? (!eng.clan() ? "clan" : !eng.elements()[0] ? "nature" : "look") : "clan";
    this.elSlot = eng.elements()[0] && !eng.elements()[1] && mode === "custom" ? 1 : 0;
    this.low = quality() === "low"; this.busy = false; this.closed = false; this.raf = 0; this.last = 0; this.undo = [];
    this.reduced = !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches);
    eng.ev = () => this.paint();
    this.build(); this.paint(); this.start3d(); this.bindInput();
  }
  build(){
    const d = this.doc, m = (...a) => mk(d, ...a);
    css(d);
    this.cv = m("canvas", { class: "cr95Cv", "aria-hidden": "true" });
    this.tabsEl = m("div", { class: "cr95Tabs", role: "tablist", "aria-label": "Categories" },
      TABS.map(t => m("button", { class: "cr95Tab", role: "tab", "data-tab": t.id, id: "cr95Tab_" + t.id, title: t.label, "aria-label": t.label, html: svg(t.icon) + `<span>${t.label}</span>`, onclick: () => this.go(t.id) })));
    this.prev = m("button", { class: "cr95Key", id: "cr95Prev", "aria-label": "Previous tab (Q)", onclick: () => this.step(-1) }, m("b", { text: "<" }), m("kbd", { text: "Q" }));
    this.next = m("button", { class: "cr95Key", id: "cr95Next", "aria-label": "Next tab (E)", onclick: () => this.step(1) }, m("kbd", { text: "E" }), m("b", { text: ">" }));
    this.plateL = m("small", {}); this.plateN = m("b", { class: "cr95Name", id: "cr95Name" }); this.plateT = m("i", { class: "cr95Tier" });
    this.plate = m("div", { class: "cr95Plate", id: "cr95Plate", "aria-live": "polite" }, this.plateL, this.plateN, this.plateT);
    this.left = m("div", { class: "cr95Left cr95Frame", id: "cr95Left" });
    this.right = m("div", { class: "cr95Right cr95Frame", id: "cr95Right" });
    this.buy = m("button", { class: "cr95Buy", id: "cr95Buy", onclick: () => this.buyRerolls() }, "BUY REROLLS");
    this.left95 = m("div", { class: "cr95Left95", id: "cr95Remain" });
    this.roll = m("button", { class: "cr95Roll", id: "cr95Roll", onclick: () => this.doRoll() }, "REROLL");
    this.bottom = m("div", { class: "cr95Bottom" }, this.buy, this.left95, this.roll);
    this.msg = m("div", { class: "cr95Msg", id: "cr95Msg", role: "status" });
    const foot = [];
    this.backBtn = m("button", { class: "cr95Ghost", id: "cr95Back", onclick: () => this.back() }, this.mode === "new" ? "Back" : "Close");
    foot.push(this.backBtn);
    if(this.mode === "custom" && this.fallback) foot.push(m("button", { class: "cr95Ghost", id: "cr95Classic", onclick: () => { this.close(); this.fallback(); } }, "Classic spin screen"));
    if(this.mode === "new"){
      this.nameIn = m("input", { type: "text", id: "cr95NameIn", maxlength: 16, placeholder: "Your shinobi name", autocomplete: "off", spellcheck: "false", enterkeyhint: "done", "aria-label": "Shinobi name", value: this.eng.name() || "",
        oninput: e => { this.eng.setName(e.target.value); this.nameErr.textContent = ""; this.paintDone(); } });
      this.nameErr = m("span", { class: "cr95Err", id: "cr95Err" });
      foot.push(m("label", { class: "cr95NameBox" }, this.nameIn, this.nameErr));
    }
    this.done = m("button", { class: "cr95Done", id: "cr95Done", onclick: () => this.finish() }, this.mode === "new" ? "CREATE" : "DONE");
    foot.push(this.done);
    this.foot = m("div", { class: "cr95Foot" }, foot);
    this.burstEl = m("div", { class: "cr95Burst", "aria-hidden": "true" });
    this.hidden = m("div", { class: "cr95Engine", "aria-hidden": "true" });
    if(this.eng.hidden) this.hidden.append(this.eng.hidden);
    this.root = m("section", { id: "cr95", class: "cr95 screen show" + (this.low ? " low" : ""), "data-mode": this.mode, role: "dialog", "aria-label": this.mode === "new" ? "Create your shinobi" : "Customize your shinobi" },
      this.cv, m("div", { class: "cr95Veil" }),
      m("div", { class: "cr95Top" }, m("div", { class: "cr95Bar" }, this.prev, this.tabsEl, this.next), this.plate),
      this.left, this.right, this.bottom, this.foot, this.msg, this.burstEl, this.hidden);
    const ui = d.getElementById("ui") || d.body; ui.append(this.root);
    requestAnimationFrame(() => this.root.classList.add("in"));
  }
  tabDef(){ return TABS.find(t => t.id === this.tab) || TABS[0]; }
  go(id){ if(this.busy || id === this.tab || !TABS.some(t => t.id === id)) return; try{ this.k.V && this.k.V.ui && this.k.V.ui(); }catch(e){} this.tab = id; this.left.classList.remove("swap"); void this.left.offsetWidth; this.left.classList.add("swap"); this.paint(); }
  step(n){ const i = TABS.findIndex(t => t.id === this.tab); this.go(TABS[(i + n + TABS.length) % TABS.length].id); }
  say(t){ this.msg.textContent = t || ""; this.msg.classList.toggle("on", !!t); clearTimeout(this.msgT); if(t) this.msgT = setTimeout(() => this.msg.classList.remove("on"), 4200); }
  look(){ return this.eng.draftLook ? this.eng.draftLook() : this.eng.look(); }

  /* --- painting */
  paint(){
    if(this.closed) return;
    const d = this.doc, m = (...a) => mk(d, ...a), k = this.k, tab = this.tabDef();
    this.tabsEl.querySelectorAll(".cr95Tab").forEach(b => { const on = b.getAttribute("data-tab") === this.tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
    this.root.setAttribute("data-tab", this.tab);
    this.plateL.textContent = tab.plate;
    const cur = this.current();
    if(!this.busy){ this.plateN.textContent = cur.name; this.plateN.style.color = cur.color || ""; }
    this.plateT.textContent = cur.tier ? cur.tier.toUpperCase() : ""; this.plateT.style.color = cur.tier ? RARITY[cur.tier] : "";
    this.root.style.setProperty("--rc", cur.tier ? RARITY[cur.tier] : "#5fd8ff");
    // left panel
    this.left.textContent = "";
    this.left.append(m("h2", { class: "cr95H" }, tab.label), m("i", { class: "cr95Chain", "aria-hidden": "true" }));
    if(this.tab === "look") this.paintLook(m);
    else if(this.tab === "origin") this.paintOrigin(m);
    else {
      this.left.append(m("h3", {}, "Ability Slots"), this.slots(m));
      const p = this.tab === "clan" ? clanPerks(k, this.eng.clan()) : naturePerks(k, this.eng.elements()[this.elSlot], this.eng.elements()[1 - this.elSlot]);
      this.left.append(m("h3", {}, "Ability Perks"),
        m("div", { class: "cr95Box" }, m("b", { class: "cr95BoxH" }, "BONUSES"), p.bonuses.length ? p.bonuses.map(x => m("p", {}, m("em", {}, x.h + ": "), x.t)) : m("p", { class: "dim" }, "Roll to discover what you get.")),
        m("div", { class: "cr95Box" }, m("b", { class: "cr95BoxH" }, "DETAILS"), p.details.length ? p.details.map(x => m("p", {}, m("em", {}, x.h + ": "), x.t)) : m("p", { class: "dim" }, "Nothing rolled yet.")));
    }
    // right panel: the real odds
    this.right.textContent = "";
    if(this.tab === "clan" || this.tab === "nature"){
      const rows = this.tab === "clan" ? clanOdds(k) : natureOdds(k, [this.eng.elements()[1 - this.elSlot]]);
      const L = luck(k);
      this.right.append(m("h3", {}, "Rarity Odds"), L > 1 ? m("div", { class: "cr95Luck" }, `Luck boost x${L} active`) : null);
      for(const r of rows){
        const mine = r.items.find(x => x.id === cur.id);
        this.right.append(m("div", { class: "cr95Odd" + (mine ? " mine" : ""), "data-tier": r.tier, style: { "--tc": r.color } },
          m("span", { class: "cr95Gem", html: svg("gem") }), m("b", {}, r.tier.toUpperCase()), m("span", { class: "cr95Pct" }, fmtPct(r.pct)),
          mine ? m("small", {}, mine.name + " · " + fmtPct(mine.pct)) : m("small", { class: "dim" }, r.items.length + (r.items.length === 1 ? " option" : " options"))));
      }
      this.right.append(m("p", { class: "cr95Fine" }, this.tab === "clan" ? "Same table and luck as every clan spin in the game." : "Same table and luck as every element spin. The other slot's nature is excluded."));
      /*c6*/globalThis.__SLc6&&globalThis.__SLc6.cr2(this.right,this.tab,k);/*/c6*/
    } else if(this.tab === "look"){
      this.right.append(m("h3", {}, "View"), m("div", { class: "cr95Seg" },
        ["full", "head"].map(v => m("button", { class: "cr95Chip" + ((this.stage && this.stage.view) === v || (!this.stage && v === "full") ? " on" : ""), "data-view": v, onclick: () => { if(this.stage) this.stage.view = v; this.paint(); } }, v === "full" ? "Full body" : "Close-up"))),
        m("p", { class: "cr95Fine" }, "Drag the stage to turn your shinobi. Looks are cosmetic and free."));
    } else {
      const v = k.Et && k.Et[this.eng.village()];
      this.right.append(m("h3", {}, "Village"), m("p", { class: "cr95Fine" }, v ? v.full + ": you start and respawn here." : ""));
    }
    this.paintBottom(); this.paintDone();
    this.backBtn.style.display = this.eng.canBack() ? "" : "none";
    if(this.stage) this.stage.setLook(this.look(), this.eng.village(), this.eng.clan());
  }
  current(){
    const k = this.k;
    if(this.tab === "clan"){ const id = this.eng.clan(), c = id && k.me[id]; return c ? { id, name: c.name, tier: tierOf(k, id), color: c.color } : { name: "Not rolled yet" }; }
    if(this.tab === "nature"){ const el = this.eng.elements()[this.elSlot]; return el ? { id: el, name: elName(k, el), tier: elTier(k, el), color: k.lt[el].color } : { name: "Not rolled yet" }; }
    if(this.tab === "look"){ const ap = this.look() || {}, hs = (this.deps.HAIRSTYLES || []).find(x => x.id === ap.hairstyle); return { name: (this.eng.name() || "").trim() || (hs ? hs.name : "Your look") }; }
    const v = k.Et && k.Et[this.eng.village()]; return { name: v ? v.name : "" };
  }
  slots(m){
    const k = this.k, box = m("div", { class: "cr95Slots" });
    if(this.tab === "clan"){
      const id = this.eng.clan();
      box.append(m("button", { class: "cr95Slot on", "data-slot": "0" }, m("small", {}, "Clan"), m("b", {}, id ? k.me[id].name : "Empty"), m("i", {}, "[Selected]")));
    } else {
      const el = this.eng.elements();
      for(const s of [0, 1]){
        const lockd = this.mode === "new" && s === 1 && !el[0];
        box.append(m("button", { class: "cr95Slot" + (s === this.elSlot ? " on" : "") + (lockd ? " locked" : ""), "data-slot": String(s), "aria-pressed": String(s === this.elSlot),
          onclick: () => { if(this.busy || lockd) return; this.elSlot = s; this.paint(); } },
          m("small", {}, "Nature " + (s + 1)), m("b", {}, el[s] ? elName(k, el[s]) : "Empty"),
          lockd ? m("i", { html: svg("lock", "cr95Ic sm") + " LOCKED · roll Nature 1 first" }) : m("i", {}, s === this.elSlot ? "[Selected]" : el[s] ? elTier(k, el[s]) : this.mode === "new" || !el[s] ? "first roll free" : "")));
      }
    }
    return box;
  }
  paintLook(m){
    const ap = this.look() || {};
    for(const r of LOOK_ROWS(this.deps)){
      const row = m("div", { class: "cr95Opt" }, m("h4", {}, r.label));
      const wrap = m("div", { class: r.colors ? "cr95Sw" : "cr95Seg" });
      if(r.colors) for(const c of r.colors) wrap.append(m("button", { class: "cr95Dot" + (ap[r.key] === c ? " on" : ""), style: { background: c }, "aria-label": r.label + " " + c, "data-key": r.key, onclick: () => this.setLook(r.key, c) }));
      else for(const o of r.opts) wrap.append(m("button", { class: "cr95Chip" + (String(ap[r.key] == null ? r.def : ap[r.key]) === String(o.id) ? " on" : ""), "data-key": r.key, onclick: () => this.setLook(r.key, o.id) }, o.name));
      row.append(wrap); this.left.append(row);
    }
  }
  paintOrigin(m){
    const k = this.k, cur = this.eng.village();
    if(this.mode === "new"){
      this.left.append(m("h3", {}, "Starting village"));
      const wrap = m("div", { class: "cr95Seg col" });
      for(const v of Object.values(k.Et || {})) wrap.append(m("button", { class: "cr95Chip" + (v.id === cur ? " on" : ""), "data-village": v.id, onclick: () => { this.eng.setVillage(v.id); this.paint(); } }, v.name));
      this.left.append(wrap, m("p", { class: "cr95Fine" }, "Pick your name at the bottom, then Create."));
    } else {
      const p = this.eng.profile;
      this.left.append(m("div", { class: "cr95Box" }, m("b", { class: "cr95BoxH" }, "YOUR SHINOBI"),
        m("p", {}, m("em", {}, "Name: "), p.name), m("p", {}, m("em", {}, "Level: "), String(p.level || 1) + (k.Gt ? " · " + k.Gt(p) : "")),
        m("p", {}, m("em", {}, "Village: "), (k.Et[p.village] || {}).full || p.village || "")));
    }
  }
  paintBottom(){
    const e = this.eng, tab = this.tab;
    this.bottom.style.display = ""; this.buy.style.display = this.mode === "custom" || tab === "clan" ? "" : "none";
    let txt = "", label = "REROLL", can = false;
    if(tab === "clan"){
      const c = e.clanLeft();
      if(this.mode === "new"){ txt = c.first ? `First roll free · ${c.n} rerolls after` : `${c.n} Rerolls Remaining`; label = c.first ? "ROLL" : "REROLL"; }
      else { txt = `${c.n} Clan Spin${c.n === 1 ? "" : "s"} Remaining`; }
      can = e.canRollClan();
    } else if(tab === "nature"){
      const s = this.elSlot, el = e.elements();
      if(this.mode === "new"){ txt = el[s] ? "Each nature gets one free roll here" : "1 free roll for this slot"; label = "ROLL"; }
      else { const n = this.k.Mn(e.profile, "elementspin"); txt = !el[s] ? `First roll free · ${n} Element Spins` : `${n} Element Spin${n === 1 ? "" : "s"} Remaining`; label = el[s] ? "REROLL" : "ROLL"; }
      can = e.canRollNature(s);
    } else if(tab === "look"){
      txt = this.mode === "custom" && e.lookDraft ? "Unsaved look changes" : "Looks are free"; label = "RANDOMIZE"; can = !this.busy;
    } else { this.bottom.style.display = "none"; }
    this.left95.textContent = txt; this.roll.textContent = this.busy ? "ROLLING..." : label;
    this.roll.disabled = this.busy || !can; this.roll.classList.toggle("dead", !can);
  }
  paintDone(){
    if(this.mode === "new"){ const bad = this.eng.check(); this.done.classList.toggle("ready", !bad); this.done.setAttribute("aria-disabled", String(!!bad)); }
    else { this.done.textContent = this.eng.lookDraft ? "SAVE LOOK" : "DONE"; }
  }

  /* --- actions */
  setLook(key, v){ const ap = this.look(); this.undo.push(JSON.stringify(ap)); if(this.undo.length > 40) this.undo.shift(); try{ this.k.V.ui(); }catch(e){} this.eng.setLook(key, v); this.paint(); }
  randomize(){
    const D = this.deps, L = D.LOOK || {}, b = a => a[Math.random() * a.length | 0], ap = JSON.parse(JSON.stringify(this.look() || {}));
    this.undo.push(JSON.stringify(ap));
    ap.body = b(["male", "female"]); if(D.HAIRSTYLES) ap.hairstyle = b(D.HAIRSTYLES).id; if(D.HAIR_COLORS) ap.hair = b(D.HAIR_COLORS); if(D.EYE_COLORS) ap.eyes = b(D.EYE_COLORS);
    if(D.OUTFIT_COLORS) ap.outfit = b(D.OUTFIT_COLORS); if(D.HEADBANDS) ap.headband = b(D.HEADBANDS).id; if(D.SKIN_TONES) ap.skin = b(D.SKIN_TONES);
    for(const k of ["build", "height", "face"]) if(L[k]) ap[k] = b(L[k]).id;
    for(const [k, p] of [["mask", .75], ["armor", .6], ["cloak", .65], ["acc", .6]]) if(L[k]) ap[k] = Math.random() < p ? "none" : b(L[k]).id;
    this.eng.setLookAll(ap); try{ this.k.V.ui(); }catch(e){} this.paint();
  }
  async doRoll(){
    if(this.busy) return;
    if(this.tab === "look") return this.randomize();
    if(this.tab === "clan"){
      if(!this.eng.canRollClan()){ this.say(this.mode === "new" ? "No rerolls left for this new shinobi. You keep the clan you have." : "No Clan Spins left. Earn one each rank-up, or tap Buy Rerolls."); return; }
      this.busy = true; this.paintBottom();
      const pool = clanOdds(this.k).flatMap(r => r.items.map(x => ({ name: x.name, tier: r.tier })));
      const anim = this.cycle(pool);
      let id = null; try{ id = await this.eng.rollClan(); }catch(e){}
      await anim.stop(id ? { name: this.k.me[id].name, tier: tierOf(this.k, id), color: this.k.me[id].color } : null);
      this.busy = false; if(!id) this.say(""); this.paint();
      return id;
    }
    if(this.tab === "nature"){
      const s = this.elSlot;
      if(!this.eng.canRollNature(s)){ this.say(this.mode === "new" ? (s && !this.eng.elements()[0] ? "Roll Nature 1 first." : "That nature is set. Rerolls use Element Spin Scrolls once you are in the world.") : "No Element Spins left. Tap Buy Rerolls."); return; }
      this.busy = true; this.paintBottom();
      const pool = natureOdds(this.k, [this.eng.elements()[1 - s]]).flatMap(r => r.items.map(x => ({ name: x.name, tier: r.tier })));
      const anim = this.cycle(pool), wait = this.mode === "new";
      let res = null;
      try{ res = await this.eng.rollNature(s, async el => { if(wait) await new Promise(r => setTimeout(r, this.reduced ? 300 : cfg.spinMs)); await anim.stop({ name: elName(this.k, el), tier: elTier(this.k, el), color: this.k.lt[el].color }); }); }catch(e){}
      await anim.stop(null);
      this.busy = false; this.paint(); return res;
    }
  }
  /* name cycling with an ease-out slowdown, then a rarity burst */
  cycle(pool){
    let on = true, i = 0, wait = 45; const t0 = Date.now(), el = this.plateN; this.plate.classList.add("rolling");
    const tick = () => { if(!on) return; const p = pool[(Math.random() * pool.length) | 0] || { name: "...", tier: "Common" }; el.textContent = p.name; el.style.color = RARITY[p.tier]; i++; wait = Math.min(240, 45 + (Date.now() - t0) / 12); this.cT = setTimeout(tick, this.reduced ? 200 : wait); };
    tick();
    return { stop: async fin => {
      if(!on) return; const left = Math.max(0, (this.reduced ? 200 : 900) - (Date.now() - t0)); if(left) await new Promise(r => setTimeout(r, left));
      on = false; clearTimeout(this.cT); this.plate.classList.remove("rolling");
      if(fin){ el.textContent = fin.name; el.style.color = fin.color || RARITY[fin.tier]; this.burst(RARITY[fin.tier] || "#5fd8ff", fin.tier); }
    } };
  }
  burst(hex, tier){
    this.root.style.setProperty("--burst", hex); this.burstEl.className = "cr95Burst"; void this.burstEl.offsetWidth; this.burstEl.className = "cr95Burst go t" + (TIER_ORDER.indexOf(tier));
    this.plate.classList.remove("hit"); void this.plate.offsetWidth; this.plate.classList.add("hit");
    if(this.stage) this.stage.burst(hex);
  }
  buyRerolls(){
    const S = W.SL || {};
    const ryo = (this.k.bu || []).find(x => x.item === (this.tab === "nature" ? "elementspin" : "clanspin"));
    try{
      if(W.SLShop && W.SLShop.openShop){ W.SLShop.openShop("utility"); this.say("Store purchases land in your inventory when you enter the world." + (ryo ? ` In the village, Old Man Tetsu sells them for ${ryo.price.toLocaleString()} ryo.` : "")); return "store"; }
      if(S.playing && S.bwm && S.bwm.s){ S.bwm.s(); return "tetsu"; }
    }catch(e){}
    this.say(ryo ? `Spin Scrolls come from rank-ups and Old Man Tetsu's shop in the village (${ryo.price.toLocaleString()} ryo).` : "Spin Scrolls come from rank-ups and the village shop.");
    return "info";
  }
  finish(){
    if(this.busy) return;
    if(this.mode === "custom"){ if(this.eng.lookDraft){ this.eng.saveLook(); this.say("Look saved."); this.paint(); return; } return this.close(); }
    const bad = this.eng.finish();
    if(!bad){ this.close(true); return; }
    if(bad === "cancel") return;
    try{ this.k.V && this.k.V.error && this.k.V.error(); }catch(e){}
    if(bad === "name"){ this.nameErr.textContent = nameError(this.eng.name()); this.nameIn.classList.remove("shake"); void this.nameIn.offsetWidth; this.nameIn.classList.add("shake"); try{ this.nameIn.focus(); }catch(e){} }
    else { this.go(bad); this.say(bad === "clan" ? "Roll your clan first." : "Roll your first chakra nature first."); this.roll.classList.remove("shake"); void this.roll.offsetWidth; this.roll.classList.add("shake"); }
  }
  back(){
    if(this.busy) return;
    if(this.mode === "custom"){ if(this.eng.lookDraft && !W.confirm("Leave without saving your new look?")) return; return this.close(); }
    if(!this.eng.canBack()) return;
    this.close(true); this.eng.back();
  }

  /* --- 3D + loop */
  start3d(){
    const T = { ...(this.k.T3 || {}), ...(this.k.THREE || {}), ...((this.deps && this.deps.THREE) || {}) };
    try{ if(T.WebGLRenderer && this.k.Rn) this.stage = new Stage(T, this.cv, this.k, this.low); }catch(e){ this.stage = null; this.root.classList.add("flat"); }
    this.prevStill = W.__slMenuStill; const self = this;
    W.__slMenuStill = function(){ if(!self.closed) return true; return self.prevStill ? self.prevStill.apply(this, arguments) : false; };
    if(this.stage) this.stage.setLook(this.look(), this.eng.village(), this.eng.clan());
    const loop = now => {
      if(this.closed) return; this.raf = requestAnimationFrame(loop);
      if(this.doc.hidden) return;
      const dt = Math.min(.05, (now - (this.last || now)) / 1000); if(this.low && now - this.last < 32) return; this.last = now;
      this.pad();
      try{ this.stage && this.stage.frame(dt || .016, this.reduced); }catch(e){}
    };
    this.raf = requestAnimationFrame(loop);
    // light odds refresh (the luck multiplier can change while the screen is open)
    this.oddsT = setInterval(() => { if(!this.busy && (this.tab === "clan" || this.tab === "nature")) this.paint(); }, 15000);
  }
  bindInput(){
    const S = W.SL;
    try{ if(S && S.input){ this.inputWas = S.input.enabled; S.input.releaseLock && S.input.releaseLock(); S.input.enabled = false; } }catch(e){}
    try{ this.doc.exitPointerLock && this.doc.pointerLockElement && this.doc.exitPointerLock(); }catch(e){}
    this.onKey = e => {
      if(this.closed || !this.root.isConnected) return;
      if(this.doc.getElementById("rollConfirm")) return;
      const inName = e.target === this.nameIn, k = e.key;
      if(inName){ if(k === "Enter"){ e.preventDefault(); this.finish(); } else if(k === "Escape") this.nameIn.blur(); return; }
      let used = true;
      if(k === "q" || k === "Q") this.step(-1); else if(k === "e" || k === "E") this.step(1);
      else if(k === "r" || k === "R" || k === " ") this.doRoll();
      else if(k === "Escape"){ if(this.mode === "custom" || this.eng.canBack()) this.back(); }
      else if(k === "ArrowLeft"){ if(this.stage) this.stage.yaw -= .3; } else if(k === "ArrowRight"){ if(this.stage) this.stage.yaw += .3; }
      else if(k === "1" || k === "2"){ if(this.tab === "nature" && !this.busy){ const s = +k - 1; if(!(this.mode === "new" && s && !this.eng.elements()[0])){ this.elSlot = s; this.paint(); } } }
      else used = false;
      if(used){ e.preventDefault(); e.stopImmediatePropagation && e.stopImmediatePropagation(); e.stopPropagation(); }
    };
    W.addEventListener("keydown", this.onKey, true);
    // drag to turn (mouse + touch), swipe on the plate area to switch tabs
    let sx = 0, sy = 0, st = 0;
    this.cv.addEventListener("pointerdown", e => { sx = e.clientX; sy = e.clientY; st = Date.now(); if(this.stage) this.stage.drag = { x: e.clientX, yaw: this.stage.yaw }; try{ this.cv.setPointerCapture(e.pointerId); }catch(er){} });
    this.cv.addEventListener("pointermove", e => { if(this.stage && this.stage.drag) this.stage.yaw = this.stage.drag.yaw + (e.clientX - this.stage.drag.x) * .012; });
    const up = e => { if(this.stage) this.stage.drag = null; const dx = e.clientX - sx, dy = e.clientY - sy; if(e.pointerType === "touch" && Date.now() - st < 400 && Math.abs(dx) > 70 && Math.abs(dy) < 40 && sy < (W.innerHeight || 800) * .3) this.step(dx < 0 ? 1 : -1); };
    this.cv.addEventListener("pointerup", up); this.cv.addEventListener("pointercancel", up);
  }
  /* controller: LB/RB tabs, A roll, Y create/done, B back, left stick turns */
  pad(){
    let gp = null; try{ const L = W.navigator && W.navigator.getGamepads ? W.navigator.getGamepads() : []; for(const g of L || []) if(g && g.connected){ gp = g; break; } }catch(e){} if(!gp) return;
    const pr = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = this.padWas || {}, now = {};
    for(const i of [0, 1, 3, 4, 5]) now[i] = pr(i);
    if(now[4] && !was[4]) this.step(-1); if(now[5] && !was[5]) this.step(1);
    if(now[0] && !was[0]) this.doRoll(); if(now[3] && !was[3]) this.finish(); if(now[1] && !was[1]) this.back();
    const ax = gp.axes && gp.axes[0] || 0; if(this.stage && Math.abs(ax) > .2) this.stage.yaw += ax * .05;
    this.padWas = now;
  }
  close(keepInput){
    if(this.closed) return; this.closed = true;
    cancelAnimationFrame(this.raf); clearInterval(this.oddsT); clearTimeout(this.cT); clearTimeout(this.msgT);
    W.removeEventListener("keydown", this.onKey, true);
    if(W.__slMenuStill && this.prevStill !== undefined) W.__slMenuStill = this.prevStill;
    try{ this.stage && this.stage.dispose(); }catch(e){} this.stage = null;
    try{ const S = W.SL; if(S && S.input && this.inputWas !== undefined && !keepInput) S.input.enabled = this.inputWas; }catch(e){}
    if(this.mode === "custom") try{ this.eng.close(); }catch(e){}
    this.root.classList.remove("in"); const r = this.root; setTimeout(() => r.remove(), 180);
    if(W.SLCreate2 && W.SLCreate2.open === this) W.SLCreate2.open = null;
  }
}

/* ------------------------------------------------------------------ entry points (called by the game.js hooks) */
export function create(deps, opts, fallback){
  const k = kit();
  try{
    if(!k) throw new Error("no kit");
    const eng = newEngine(deps, opts, k);
    const scr = new Screen({ mode: "new", eng, k, deps, opts, fallback });
    api.open = scr;
    return scr;
  }catch(e){
    try{ console.warn("up95 create2 fell back", e); }catch(er){}
    return fallback ? fallback() : null;
  }
}
export function customize(opts, fallback){
  const k = kit();
  try{
    if(!k) throw new Error("no kit");
    const host = W.document.createElement("div");
    const eng = customEngine(k, opts, host); if(!eng) return fallback ? fallback() : null;
    const deps = { HAIRSTYLES: k.xh, HAIR_COLORS: k.bh, EYE_COLORS: k.wh, OUTFIT_COLORS: k.Mh, HEADBANDS: k.Sp, LOOK: k.TE, SKIN_TONES: k._E };
    eng.hidden = host;
    const scr = new Screen({ mode: "custom", eng, k, deps, opts, fallback });
    api.open = scr;
    return scr;
  }catch(e){
    try{ console.warn("up95 customize fell back", e); }catch(er){}
    return fallback ? fallback() : null;
  }
}

/* NEW on the menu2 card: registered with SLMenu so NEW is ours; it still opens the game's slot picker first (you choose
   which of the 6 slots), and the picker's creation step reaches create() through the Gw hook. Off switch: the old
   NEW handler runs untouched. */
function onNew(){
  const M = W.SLMenu, b = W.document && W.document.querySelector("#btnCreate");
  if(!M || !b) return;
  M.registerCreateScreen(null);
  try{ b.click(); } finally { M.registerCreateScreen(onNew); }
}
function register(n){
  const M = W.SLMenu;
  if(M && typeof M.registerCreateScreen === "function"){ if(enabled()) M.registerCreateScreen(onNew); return true; }
  if(n < 40) setTimeout(() => register(n + 1), 250);
  return false;
}

export const api = { VERSION, enabled, wants, create, customize, kit, clanOdds, natureOdds, clanPerks, naturePerks, newEngine, customEngine, Screen, buildStage, nameError, onNew, cfg, open: null,
  off(){ try{ W.localStorage.setItem(KEY_OFF, "0"); }catch(e){} try{ W.SLMenu && W.SLMenu.registerCreateScreen(null); }catch(e){} },
  on(){ try{ W.localStorage.removeItem(KEY_OFF); }catch(e){} register(0); } };
if(typeof W === "object"){ W.SLCreate2 = api; if(W.document) register(0); }
export default api;
