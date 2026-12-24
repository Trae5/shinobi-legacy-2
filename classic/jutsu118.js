// up118: Jutsu menu revamp (UI layer only).
// Watches the Shinobi Menu's tab body; when the game draws its Jutsu tab (aD.jutsu: the slot grid with [data-empty] /
// [data-unslot] and the "Other jutsu" [data-slot="id:slot"] buttons) it hides that markup (kept in the DOM, never removed)
// and shows a loadout bar, a category sidebar, a searchable / filterable card grid and a details panel (a drawer on phones).
// Equip and unequip press the game's own buttons, so the game's own handlers save and refresh. Swap / reorder also only presses
// those buttons (take out, put back in the other slot), so profile.jutsuSlots keeps the same jutsu and the same length.
// No game data is changed: names, costs, cooldowns, unlocks and the slot count all come from the game as it is.
const W = globalThis;
const VERSION = "up118";
const SHELF = /^(shiba|kuchiki|shihoin|shihoinroyal|kurosaki|ishida|royalsoul|goku)$/;   // shelved (up112 / sl_shelve.js)
const STARTER = new Set(["chakrablast", "palmstrike", "substitution", "shadowclone", "fireball", "windblade"]);
const RANKS = ["basic", "common", "uncommon", "rare", "epic", "legendary", "mythic", "secret", "celestial"];
const RLAB = { basic: "Basic", common: "Common", uncommon: "Uncommon", rare: "Rare", epic: "Epic", legendary: "Legendary", mythic: "Mythic", secret: "Secret", celestial: "Celestial" };
const CATS = [["all", "All jutsu", "◎"], ["equipped", "Equipped", "◆"], ["ninjutsu", "Arts", "🌀"], ["taijutsu", "Strength", "👊"], ["clan", "Clan", "🏯"],
  ["kg", "Kekkei Genkai", "🧬"], ["dojutsu", "Dojutsu", "👁"], ["beast", "Sealed Beast", "🦊"], ["rin", "Rin", "輪"], ["vex", "Vex", "🜂"], ["celestial", "Celestial", "✧"],
  ["custom", "Custom", "✨"], ["other", "Other", "•"]];
const CLAB = Object.fromEntries(CATS.map((c) => [c[0], c[1]]));
const TLAB = { Ninjutsu: "Arts", Taijutsu: "Strength", Genjutsu: "Mirage", Kenjutsu: "Blade", "Tailed Beast": "Sealed Beast" };   // m277: display names for type / nature keys (keys stay)
const tlab = (s) => Object.prototype.hasOwnProperty.call(TLAB, String(s)) ? TLAB[String(s)] : s;
const ST = { cat: "all", q: "", status: "all", rank: "", nat: "", sort: "unlocked", sel: null, place: null, drawer: false, classic: false, drag: null };
let curTb = null, root = null, tbObs = null, uiObs = null, lastSig = "", model = null, R = {}, iconCache = {}, booted = false;

const doc = () => W.document;
function ctx(){ try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } }
function prof(){ try { return W.SL && W.SL.profile || null; } catch (e) { return null; } }
function h(tag, props, ...kids){
  const e = doc().createElement(tag);
  for(const [k, v] of Object.entries(props || {})){
    if(v == null || v === false) continue;
    if(k === "class") e.className = v; else if(k === "text") e.textContent = v;
    else if(k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : String(v));
  }
  for(const c of kids.flat()) if(c != null && c !== false) e.append(typeof c === "object" ? c : String(c));
  return e;
}
function icon(d, big){
  try { if(W.__slJN && W.__slJN.ic){ const r = W.__slJN.ic(d, d.icon); if(r && typeof r === "object") return h("span", { class: "j118Ic" + (big ? " big" : "") }, r); } } catch (e) {}
  return h("span", { class: "j118Ic" + (big ? " big" : ""), "aria-hidden": "true", text: d.icon || "✦" });
}
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;

// ---------------------------------------------------------------- what each jutsu is
export function shelved(id, d, CL){
  if(!d) return true;
  const cl = d.clan || d.ck || "";
  const bleachOn = W.SL_BLEACH_ENABLED === true;                    // sl_shelve.js switch: shelved unless turned back on
  if(cl === "goku") return true;
  if(!bleachOn && cl && SHELF.test(cl)) return true;
  if(!bleachOn && (d.world === "bleach" || (cl && CL && CL[cl] && CL[cl].world === "bleach"))) return true;
  if(/^gk_/.test(id) || /^(mk|mark|wsp|partner)_/.test(id)) return true;
  return false;
}
export function catOf(d){
  const t = d.type || "";
  if(t === "Ninjutsu") return /Taijutsu/.test(d.nature || "") ? "taijutsu" : "ninjutsu";
  return { Clan: "clan", Dojutsu: "dojutsu", "Kekkei Genkai": "kg", "Tailed Beast": "beast", Rin: "rin", Vex: "vex", Celestial: "celestial", Custom: "custom" }[t] || "other";
}
export function natOf(d){
  const n = String(d.nature || "");
  if(/Clan technique/.test(n)) return "Clan art";
  return tlab(n.split(" · ")[0].replace(/ Release$/, "") || "Chakra");
}
function normR(r){ r = String(r || "").toLowerCase(); return r === "mythical" ? "mythic" : RANKS.includes(r) ? r : ""; }
export function rankOf(id, d, CL, DJ){
  let m = /^el_\w+_([123])$/.exec(id); if(m) return ["uncommon", "rare", "epic"][m[1] - 1];
  if(id === "multiclone") return "legendary";
  if(STARTER.has(id)) return "basic";
  const cl = d.clan || d.ck; if(cl && CL && CL[cl] && normR(CL[cl].rarity)) return normR(CL[cl].rarity);
  if(d.grant && DJ && DJ[d.grant] && normR(DJ[d.grant].rarity)) return normR(DJ[d.grant].rarity);
  return "";
}
function howToGet(id, d, c, p){
  const out = [], CL = c && c.CLANS || {}, DJ = c && c.DOJUTSU || {}, SK = W.SLSkills;
  try { const node = SK && SK.DATA && SK.DATA.JUTSU_NODE && SK.DATA.JUTSU_NODE[id];
    if(node){ const n = SK.DATA.NODES && SK.DATA.NODES[node], r = p ? SK.canLearn(p, node) : null;
      if(n && n.grantOnly) out.push("Learned only through " + (n.via || "a hidden trial"));
      else { out.push("Skill Tree: " + (r ? (r.ok ? "ready to learn now" : r.why) : "learn it with Skill Points")); if(n && n.via) out.push("Or free at " + n.via); } } } catch (e) {}
  const cl = d.clan || d.ck, cn = cl && CL[cl] && CL[cl].name;
  if(d.ult) out.push(`${cn || cap(cl || "Clan")} ultimate: needs the ${d.awakening || "clan"} awakening`);
  else if(d.rinStage) out.push(`Rin clan: Rinshōgan stage ${d.rinStage}`);
  else if(cn && !out.length) out.push(`${cn} clan technique`);
  else if(d.learn && !out.length) out.push(String(d.learn));
  if(d.grant === "beast") out.push("Sealed Beast ability: needs that beast sealed in you");
  else if(d.grant && DJ[d.grant]) out.push(`Awaken the ${DJ[d.grant].name}`);
  if(d.kg) out.push(`${d.nature} bloodline (Kekkei Genkai)`);
  if(!out.length && d.type === "Ninjutsu" && d.element) out.push(`Needs the ${cap(d.element)} affinity`);
  if(!out.length) out.push("Not learned yet");
  return out;
}

// ---------------------------------------------------------------- reading the game's own tab
function readOrig(tb, J){
  const slots = [], other = {}, p = prof();
  const grid = [...tb.querySelectorAll(".grid")].find((g) => g.querySelector("[data-empty],[data-unslot]"));
  if(!grid) return null;
  const tiles = grid.children.filter ? grid.children.filter((t) => t.nodeType === 1) : [...grid.children];
  const arr = p && Array.isArray(p.jutsuSlots) && p.jutsuSlots.length === tiles.length ? p.jutsuSlots : null;
  let consistent = !!arr;
  tiles.forEach((t, i) => {
    const em = t.getAttribute("data-empty"), un = t.querySelector("[data-unslot]");
    if(em != null){ slots.push(null); if(arr && J[arr[i]]) consistent = false; return; }
    let id = arr && arr[i] && J[arr[i]] ? arr[i] : null;
    if(!id){ consistent = false; const txt = t.textContent || ""; id = Object.keys(J).find((k) => J[k].name && txt.includes(J[k].name)) || null; }
    slots.push(id); un && (un._j118 = i);
  });
  for(const b of tb.querySelectorAll("[data-slot]")){ const v = b.getAttribute("data-slot") || ""; const k = v.lastIndexOf(":"); if(k > 0) (other[v.slice(0, k)] ||= true); }
  return { slots, other, consistent };
}
function build(tb){
  const c = ctx(); if(!c || !c.JUTSU) return null;
  const J = c.JUTSU, CL = c.CLANS || {}, DJ = c.DOJUTSU || {}, o = readOrig(tb, J); if(!o) return null;
  const p = prof(), list = [], eq = {};
  o.slots.forEach((id, i) => { if(id) eq[id] = i; });
  for(const id of Object.keys(J)){
    const d = J[id]; if(!d || typeof d !== "object") continue;
    const known = !!(o.other[id] || id in eq);
    if(shelved(id, d, CL) && !known) continue;
    if(d.custom && !known) continue;
    const cl = d.clan || d.ck || "", rk = rankOf(id, d, CL, DJ), cat = catOf(d);
    list.push({ id, d, name: d.name || id, cat, nat: natOf(d), rank: rk, rn: rk ? RANKS.indexOf(rk) : -1, gold: RANKS.indexOf(rk) >= 5 || !!d.ult,
      clan: cl, clanName: cl && CL[cl] ? CL[cl].name || cap(cl) : "", unlocked: known, slot: id in eq ? eq[id] : -1, canEquip: !!(o.other[id] || id in eq) });
  }
  return { list, by: Object.fromEntries(list.map((e) => [e.id, e])), slots: o.slots, consistent: o.consistent, c, p };
}
export function stat(e, m){
  const c = m && m.c, p = m && m.p; let s = null;
  try { if(c && c.S && c.S.jutsuStat && p) s = c.S.jutsuStat(p, e.id); } catch (x) { s = null; }
  const d = e.d;
  return { cost: s && s.cost != null ? s.cost : d.cost, cooldown: s && s.cooldown != null ? s.cooldown : d.cooldown, damage: s && s.damage != null ? s.damage : d.power, live: !!s };
}

// ---------------------------------------------------------------- filters
export function view(m, st = ST){
  const q = String(st.q || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  let v = m.list.filter((e) => {
    if(st.cat === "equipped" ? e.slot < 0 : st.cat !== "all" && e.cat !== st.cat) return false;
    if(st.status === "unlocked" && !e.unlocked) return false; if(st.status === "locked" && e.unlocked) return false; if(st.status === "equipped" && e.slot < 0) return false;
    if(st.rank && (st.rank === "none" ? e.rank : e.rank !== st.rank)) return false;
    if(st.nat && e.nat !== st.nat) return false;
    if(q.length){ const hay = [e.name, e.d.nature, e.nat, CLAB[e.cat], e.d.type, e.clanName, e.clan, RLAB[e.rank] || "", e.d.ult ? "ultimate" : ""].join(" ").toLowerCase();
      if(!q.every((w) => hay.includes(w))) return false; }
    return true;
  });
  const byName = (a, b) => a.name.localeCompare(b.name);
  if(st.sort === "name") v.sort(byName);
  else if(st.sort === "rank") v.sort((a, b) => b.rn - a.rn || !!b.d.ult - !!a.d.ult || byName(a, b));
  else v.sort((a, b) => (b.slot >= 0) - (a.slot >= 0) || b.unlocked - a.unlocked || (a.slot >= 0 && b.slot >= 0 ? a.slot - b.slot : 0) || b.rn - a.rn || byName(a, b));
  return v;
}
export function cats(m){ const n = { all: m.list.length, equipped: m.list.filter((e) => e.slot >= 0).length }; for(const e of m.list) n[e.cat] = (n[e.cat] || 0) + 1;
  return CATS.filter(([k]) => k === "all" || k === "equipped" || n[k]).map(([k, l, i]) => ({ key: k, label: l, icon: i, n: n[k] || 0 })); }

// ---------------------------------------------------------------- actions (through the game's own buttons)
const q1 = (sel) => curTb && curTb.querySelector(sel);
function press(sel){ const b = q1(sel); if(!b) return false; b.click(); return true; }
const esc = (s) => String(s).replace(/["\\]/g, "\\$&");
// read the tab again right before acting, so two quick actions never work from a stale picture
function fresh(){ if(curTb && isJutsuTab(curTb)){ const m = build(curTb); if(m) model = m; } return model; }
export function equip(id, u){
  const m = fresh(); if(!m || u < 0 || u >= m.slots.length) return false;
  const e = m.by[id]; if(!e || !e.canEquip) return false;
  if(e.slot === u) return true;
  if(e.slot >= 0) return move(e.slot, u);
  ST.place = null; return press(`[data-slot="${esc(id)}:${u}"]`);
}
export function unequip(u){ const m = fresh(); if(!m || !m.slots[u]) return false; ST.place = null; return press(`[data-unslot="${u + 1}"]`); }
export function move(a, b){
  const m = fresh(); if(!m || a === b || a < 0 || b < 0 || a >= m.slots.length || b >= m.slots.length) return false;
  const A = m.slots[a], B = m.slots[b]; if(!A && !B) return false; ST.place = null;
  // only the game's own buttons (each one saves and refreshes the HUD): take both out, then put each in the other's slot.
  // The result is a permutation of what was already in profile.jutsuSlots: same jutsu, same 10 slots.
  if(A && !press(`[data-unslot="${a + 1}"]`)) return false; if(B) press(`[data-unslot="${b + 1}"]`);
  if(A) press(`[data-slot="${esc(A)}:${b}"]`); if(B) press(`[data-slot="${esc(B)}:${a}"]`);
  return true;
}
function firstEmpty(){ return model ? model.slots.findIndex((s) => !s) : -1; }

// ---------------------------------------------------------------- drawing
function skeleton(){
  const stop = (e) => e.stopPropagation();
  R.search = h("input", { class: "j118Search", type: "search", placeholder: "Search name, nature, clan…", "aria-label": "Search jutsu", autocomplete: "off",
    oninput: () => { ST.q = R.search.value; paint(); }, onkeydown: stop, onkeyup: stop, onkeypress: stop });
  const sel = (k, label, opts) => { const s = h("select", { class: "j118Sel", "aria-label": label, onchange: () => { ST[k] = s.value; paint(); }, onkeydown: stop }); s._opts = opts; return s; };
  R.status = sel("status", "Show", [["all", "All"], ["unlocked", "Unlocked"], ["locked", "Locked"], ["equipped", "Equipped"]]);
  R.rank = sel("rank", "Rank", []); R.nat = sel("nat", "Nature", []);
  R.sort = sel("sort", "Sort", [["unlocked", "Sort: unlocked first"], ["rank", "Sort: rank"], ["name", "Sort: name"]]);
  R.catSel = sel("cat", "Category", []);
  R.load = h("div", { class: "j118Load", role: "list", "aria-label": "Jutsu loadout" });
  R.loadHd = h("div", { class: "j118LoadHd" });
  R.side = h("nav", { class: "j118Side", "aria-label": "Jutsu categories" });
  R.count = h("div", { class: "j118Count" });
  R.grid = h("div", { class: "j118Grid", role: "list" });
  R.det = h("aside", { class: "j118Det", "aria-label": "Jutsu details" });
  R.shade = h("div", { class: "j118Shade", onclick: () => { ST.drawer = false; paint(); } });
  R.classic = h("button", { class: "j118Link", type: "button", onclick: () => { ST.classic = !ST.classic; paint(); } });
  return h("div", { class: "j118" },
    h("div", { class: "j118Top" }, R.loadHd, R.load),
    h("div", { class: "j118Main" }, R.side,
      h("section", { class: "j118Mid" }, h("div", { class: "j118Bar" }, R.catSel, R.search, R.status, R.rank, R.nat, R.sort), R.count, R.grid),
      R.det),
    R.shade, h("div", { class: "j118Foot" }, R.classic));
}
function fillSel(s, opts, val){
  const key = JSON.stringify(opts); if(s._key !== key){ s.textContent = ""; for(const [v, l] of opts) s.append(h("option", { value: v, text: l })); s._key = key; }
  s.value = val; if(s.value !== val){ s.value = opts[0] ? opts[0][0] : ""; }
}
const keyOf = (i) => String((i + 1) % 10);
function paint(){
  const m = model; if(!m || !root) return;
  root.classList.toggle("drawer", !!ST.drawer); root.classList.toggle("placing", !!ST.place);
  curTb && curTb.classList.toggle("j118Classic", !!ST.classic);
  R.classic.textContent = ST.classic ? "Back to the new jutsu view" : "Classic list and mastery";
  // loadout
  const used = m.slots.filter(Boolean).length;
  R.loadHd.textContent = "";
  R.loadHd.append(h("b", { text: "Loadout" }), h("span", { class: "j118Mut", text: ` ${used}/${m.slots.length} · keys 1–9, 0` }),
    ST.place ? h("span", { class: "j118Hint" }, `Pick a slot for ${(m.by[ST.place] || {}).name || "this jutsu"} `, h("button", { class: "j118Mini", type: "button", onclick: () => { ST.place = null; paint(); }, text: "Cancel" })) : null);
  R.load.textContent = "";
  m.slots.forEach((id, i) => {
    const e = id && m.by[id], b = h("button", { type: "button", role: "listitem", class: "j118Slot" + (e ? "" : " empty") + (e && ST.sel === id ? " sel" : "") + (e && e.gold ? " gold" : ""),
      "data-j118s": i, draggable: e ? "true" : null, title: e ? `Slot ${i + 1} (key ${keyOf(i)}): ${e.name}` : `Slot ${i + 1} (key ${keyOf(i)}): empty`,
      onclick: () => slotClick(i), ondragstart: (ev) => { ST.drag = { slot: i }; try { ev.dataTransfer.setData("text/plain", "s" + i); } catch (x) {} },
      ondragover: (ev) => ev.preventDefault && ev.preventDefault(), ondrop: (ev) => { ev.preventDefault && ev.preventDefault(); dropOn(i); } },
      h("span", { class: "j118Key", text: keyOf(i) }), e ? icon(e.d) : h("span", { class: "j118Ic none", text: "+" }), h("span", { class: "j118SlN", text: e ? e.name : "Empty" }));
    R.load.append(b);
  });
  // categories
  const cs = cats(m); if(!cs.some((c) => c.key === ST.cat)) ST.cat = "all";
  R.side.textContent = "";
  for(const c of cs) R.side.append(h("button", { type: "button", class: "j118Cat" + (c.key === ST.cat ? " on" : ""), "data-j118c": c.key, "aria-pressed": String(c.key === ST.cat),
    onclick: () => { ST.cat = c.key; paint(); } }, h("i", { text: c.icon }), h("span", { text: c.label }), h("em", { text: String(c.n) })));
  fillSel(R.catSel, cs.map((c) => [c.key, `${c.label} (${c.n})`]), ST.cat);
  fillSel(R.status, R.status._opts, ST.status); fillSel(R.sort, R.sort._opts, ST.sort);
  const rk = [...new Set(m.list.map((e) => e.rank))].sort((a, b) => RANKS.indexOf(a) - RANKS.indexOf(b));
  fillSel(R.rank, [["", "Any rank"], ...rk.filter(Boolean).map((r) => [r, RLAB[r]]), ...(rk.includes("") ? [["none", "Unranked"]] : [])], ST.rank); ST.rank = R.rank.value;
  const nats = [...new Set(m.list.map((e) => e.nat))].sort();
  fillSel(R.nat, [["", "Any nature"], ...nats.map((n) => [n, n])], ST.nat); ST.nat = R.nat.value;
  if(R.search.value !== ST.q) R.search.value = ST.q;
  // grid
  const v = view(m); R.grid.textContent = "";
  if(ST.sel && !m.by[ST.sel]) ST.sel = null;
  if(!ST.sel) ST.sel = (m.slots.find(Boolean)) || (v[0] && v[0].id) || null;
  R.count.textContent = v.length === m.list.length ? `${v.length} jutsu` : `${v.length} of ${m.list.length} jutsu`;
  if(!v.length) R.grid.append(h("div", { class: "j118Empty" }, h("b", { text: "No jutsu match" }), h("span", { text: " Try another word or clear a filter." }),
    h("button", { class: "j118Mini", type: "button", text: "Clear filters", onclick: () => { Object.assign(ST, { q: "", status: "all", rank: "", nat: "", cat: "all" }); paint(); } })));
  for(const e of v) R.grid.append(card(e));
  details();
}
function card(e){
  const ic = iconCache[e.id] || (iconCache[e.id] = icon(e.d));
  return h("button", { type: "button", role: "listitem", class: "j118Card" + (e.unlocked ? "" : " locked") + (e.slot >= 0 ? " eq" : "") + (ST.sel === e.id ? " sel" : "") + (e.gold ? " gold" : ""),
    "data-j118id": e.id, draggable: e.canEquip ? "true" : null, "aria-label": `${e.name}${e.unlocked ? "" : ", locked"}${e.slot >= 0 ? ", in slot " + (e.slot + 1) : ""}`,
    onclick: () => { ST.sel = e.id; ST.drawer = true; paint(); }, ondragstart: (ev) => { ST.drag = { id: e.id }; try { ev.dataTransfer.setData("text/plain", e.id); } catch (x) {} } },
    ic, h("span", { class: "j118CN", text: e.name }),
    h("span", { class: "j118CS" }, e.rank ? h("b", { class: "j118R r-" + e.rank, text: RLAB[e.rank] }) : null, e.d.ult ? h("b", { class: "j118R r-ult", text: "Ultimate" }) : null,
      h("span", { text: [e.nat, CLAB[e.cat]].filter((x, i, a) => x && a.indexOf(x) === i).join(" · ") })),
    e.slot >= 0 ? h("span", { class: "j118Eq", title: "Equipped", text: String(e.slot + 1) }) : null,
    e.unlocked ? null : h("span", { class: "j118Lk", title: "Locked", text: "🔒" }));
}
function row(k, v){ return v == null || v === "" ? null : h("div", { class: "j118Row" }, h("span", { text: k }), h("b", { text: String(v) })); }
function details(){
  const m = model, e = ST.sel && m.by[ST.sel]; R.det.textContent = "";
  R.det.append(h("button", { class: "j118Close", type: "button", "aria-label": "Close details", text: "×", onclick: () => { ST.drawer = false; paint(); } }));
  if(!e){ R.det.append(h("div", { class: "j118Mut", text: "Pick a jutsu to see what it does." })); return; }
  const d = e.d, s = stat(e, m);
  let mas = null; try { if(e.unlocked && m.c.S && m.c.S.masteryOf && m.p) mas = m.c.S.masteryOf(m.p, e.id); } catch (x) {}
  R.det.append(h("div", { class: "j118DH" }, icon(d, true), h("div", {}, h("h3", { text: e.name }),
    h("div", { class: "j118CS" }, e.rank ? h("b", { class: "j118R r-" + e.rank, text: RLAB[e.rank] }) : null, d.ult ? h("b", { class: "j118R r-ult", text: "Ultimate" }) : null,
      h("span", { text: e.slot >= 0 ? `Equipped · slot ${e.slot + 1} (key ${keyOf(e.slot)})` : e.unlocked ? "Unlocked" : "Locked" })))),
    d.desc ? h("p", { class: "j118Desc", text: d.desc }) : null,
    h("div", { class: "j118Rows" }, row("Nature", tlab(d.nature)), row("Category", CLAB[e.cat] === "Other" ? tlab(d.type) : CLAB[e.cat]), row("Clan", e.clanName),
      row("Chakra cost", s.cost != null ? s.cost : null), row("Cooldown", s.cooldown != null ? s.cooldown + "s" : null),
      row(s.damage > 0 ? "Damage" : "Effect", s.damage > 0 ? s.damage : "Utility (no direct damage)"),
      mas ? row("Mastery", `Lv ${mas.lvl} ${mas.tier || ""}`.trim() + (mas.casts != null ? ` · cast ${mas.casts}×` : "")) : null));
  if(!e.unlocked) R.det.append(h("div", { class: "j118Req" }, h("b", { text: "How to unlock" }), ...howToGet(e.id, d, m.c, m.p).map((t) => h("div", { text: t }))));
  else if(!e.canEquip) R.det.append(h("div", { class: "j118Req" }, h("div", { text: d.rin ? "Goes on the Rin bar (Shift+1–4), set from the Rin tab." : "This one can't go in a jutsu slot right now." })));
  const act = h("div", { class: "j118Act" });
  if(e.canEquip){
    if(e.slot >= 0){
      act.append(h("button", { class: "j118Btn", type: "button", "data-j118a": "unequip", text: "Unequip", onclick: () => unequip(e.slot) }),
        h("button", { class: "j118Btn ghost", type: "button", "data-j118a": "left", text: "◀", "aria-label": "Move left", disabled: e.slot === 0 || null, onclick: () => move(e.slot, e.slot - 1) }),
        h("button", { class: "j118Btn ghost", type: "button", "data-j118a": "right", text: "▶", "aria-label": "Move right", disabled: e.slot === m.slots.length - 1 || null, onclick: () => move(e.slot, e.slot + 1) }),
        h("button", { class: "j118Btn ghost", type: "button", "data-j118a": "place", text: "Move to slot…", onclick: () => { ST.place = e.id; ST.drawer = false; paint(); } }));
    } else {
      const f = firstEmpty();
      act.append(h("button", { class: "j118Btn main", type: "button", "data-j118a": "equip", text: f >= 0 ? `Equip (slot ${f + 1})` : "Equip: pick a slot",
        onclick: () => { if(f >= 0) equip(e.id, f); else { ST.place = e.id; ST.drawer = false; paint(); } } }),
        f >= 0 ? h("button", { class: "j118Btn ghost", type: "button", "data-j118a": "place", text: "Choose slot…", onclick: () => { ST.place = e.id; ST.drawer = false; paint(); } }) : null);
    }
  }
  R.det.append(act);
}
function slotClick(i){
  const m = model; if(!m) return;
  if(ST.place){ const id = ST.place; ST.place = null; equip(id, i); return; }
  if(m.slots[i]){ ST.sel = m.slots[i]; ST.drawer = true; } else if(ST.sel && m.by[ST.sel] && m.by[ST.sel].canEquip && m.by[ST.sel].slot < 0){ equip(ST.sel, i); return; }
  paint();
}
function dropOn(i){ const d = ST.drag; ST.drag = null; if(!d) return; if(d.slot != null) move(d.slot, i); else if(d.id) equip(d.id, i); }

// ---------------------------------------------------------------- watching the menu
function isJutsuTab(tb){ return !!(tb && tb.querySelector("[data-unslot],[data-empty]")); }
function check(){
  const tb = curTb; if(!tb) return;
  if(!isJutsuTab(tb)){ tb.classList.remove("j118On"); tb.classList.remove("j118Classic"); return; }
  const m = build(tb); if(!m){ return; }                          // no game data yet: the classic tab stays as it is
  const sig = m.slots.join(",") + "|" + m.list.filter((e) => e.unlocked).map((e) => e.id).join(",");
  const attached = root && root.parentNode === tb;
  if(attached && sig === lastSig){ model = m; return; }
  lastSig = sig; model = m;
  if(!root) root = skeleton();
  if(!attached){ const sc = R.grid.scrollTop; tb.prepend(root); R.grid.scrollTop = sc; }
  tb.classList.add("j118On"); paint();
}
function scan(){
  const menu = doc().getElementById("gameMenu"), tb = menu && menu.querySelector(".tabBody");
  if(tb !== curTb){ tbObs && tbObs.disconnect(); curTb = tb || null; lastSig = ""; if(tb){ tbObs = new MutationObserver(check); tbObs.observe(tb, { childList: true }); } }
  check();
}
export function boot(){
  if(booted || !W.document) return; booted = true;
  const ui = doc().getElementById("ui") || doc().body;
  uiObs = new MutationObserver(scan); uiObs.observe(ui, { childList: true }); scan();
}
const API = { VERSION, boot, equip, unequip, move, view: (st) => model && view(model, st), cats: () => model && cats(model), state: ST, model: () => model,
  refresh: () => { lastSig = ""; scan(); }, select: (id) => { ST.sel = id; paint(); } };
if(!W.SLjutsu118){ W.SLjutsu118 = API; if(W.document){ if(doc().readyState === "loading") doc().addEventListener("DOMContentLoaded", boot); else boot(); } }
export default API;
