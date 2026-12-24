/* owner.js - Shinobi Legacy owner panel (up23 rework). Loaded lazily by game.js (same ?v= as game.js)
   the first time the owner opens the panel or the gate. Everything owner-only reads
   SL.admin.unlocked, which game.js answers from SLOwnerAuth (owk.js).
   Tabs: Player, Items, World, Powers, Server, Debug. Each card renders inside its own try/catch,
   so a broken card shows an error line and the rest of the panel (and the game) keeps going.
   Game logic is not duplicated here: every change goes through the game's own admin ops
   (the same functions the old panel and the /commands used). */
export const VERSION = "own1.0";

const W = typeof window !== "undefined" ? window : globalThis;
try{ if(!W.SLOwnerAuth) await import(new URL("owk.js" + new URL(import.meta.url).search, import.meta.url).href); }catch(e){ console.warn("owner auth core failed to load", e); }
const auth = () => W.SLOwnerAuth || null;
const isUnlocked = () => { try{ const a = auth(); return !!(a && a.unlocked()); }catch(e){ return false; } };

export const TABS = [["player", "Player", "👤"], ["items", "Items", "🎒"], ["world", "World", "🗺"], ["powers", "Powers", "👁"], ["server", "Server", "🌐"], ["codes", "Reward Codes", "🎁"], ["debug", "Debug", "🛠"]];
export const SUBS = {
  player: [["overview", "Overview"], ["identity", "Identity"], ["stats", "Stats"], ["prog", "Progression"], ["jutsu", "Jutsu"]],
  items: [["spawn", "Item spawner"]],
  world: [["world", "Time, teleport & spawns"]],
  powers: [["eyes", "Eyes & bloodlines"], ["rin", "Rin Clan"], ["beasts", "Sealed Beasts"], ["marks", "Marks"], ["clans", "Clan tools"]],
  server: [["status", "Status & server code"], ["launch", "Story Launch"], ["control", "Game control"], ["clans", "Clans & tournaments"], ["mp", "Multiplayer"], ["events", "Events"], ["keshav", "Keshav"], ["luck", "Luck"], ["testers", "Testers"]], codes: [["manage", "Codes"], ["history", "Redemptions"], ["log", "Owner log"]],
  debug: [["console", "Console"], ["log", "Action log"], ["saves", "Saves"], ["security", "Security"]]
};
const NEED_PLAYER = new Set(["player", "items", "world", "powers"]);
const SLOT_KEYS = ["shinobi_legacy_save_v1", "shinobi_legacy_save_v1_s2", "shinobi_legacy_save_v1_s3", "shinobi_legacy_save_v1_s4", "shinobi_legacy_save_v1_s5"];
const RARITY_ORDER = ["mythical", "secret mythic", "secret", "celestial", "legendary", "epic", "rare", "uncommon", "common"];
const RARITY_COLOR = { mythical: "#ff4d6d", "secret mythic": "#ffb81c", secret: "#ffcf4a", celestial: "#fff1b8", legendary: "#ffae3a", epic: "#b46bff", rare: "#4fa3ff", uncommon: "#4fd16a", common: "#c8c8c8" };
const DEFAULT_MP = "https://shinobi-server.sites.tab.bot";
export const rarityKey = it => String((it && it.rarity) || "common").trim().toLowerCase();
export const rarityRank = it => { const i = RARITY_ORDER.indexOf(rarityKey(it)); return i < 0 ? RARITY_ORDER.length : i; };

/* ---------------- tiny DOM helper (own copy so the panel does not depend on game internals) ---------------- */
const PROPS = new Set(["value", "checked", "selected", "disabled", "id", "type", "hidden", "min", "max", "step", "placeholder", "title", "width", "height", "htmlFor", "name", "autocomplete"]);
export function el(tag, attrs, ...kids){
  const e = document.createElement(tag);
  if(attrs) for(const k of Object.keys(attrs)){
    const v = attrs[k];
    if(v == null || (v === false && k !== "value")) continue;
    if(k === "class") e.className = v;
    else if(k === "style"){ if(typeof v === "string") e.style.cssText = v; else Object.assign(e.style, v); }
    else if(k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else if(PROPS.has(k)) e[k] = v;
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  for(const c of kids.flat(9)) if(c != null && c !== false && c !== true) e.append(typeof c === "object" ? c : String(c));
  return e;
}
const clear = n => { while(n && n.firstChild) n.firstChild.remove(); return n; };
const $ = (s, r) => (r || document).querySelector(s);
const stop = e => e.stopPropagation();

const CSS = `#adminPanel .ownSub{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}#adminPanel .ownSub .chip.on{outline:2px solid #ffb02e}
#adminPanel .ownErr{color:#ff8a8a;font-size:12px}#adminPanel .ownNeed{background:#3a2a10;color:#ffcf7a;border-radius:8px;padding:1px 8px;font-size:11px;margin-left:6px}
#adminPanel .ownSearch{width:100%;max-width:340px}#adminPanel button[disabled]{opacity:.45;cursor:not-allowed}
#adminPanel .adTabs button .ic{margin-right:4px}#adminGate .adRem{display:flex;gap:6px;align-items:center;justify-content:center;font-size:13px;opacity:.85}
@media (max-width:640px){#adminPanel .adTabs button .lb{display:none}#adminPanel .adTabs button .ic{font-size:18px;margin:0}#adminPanel .adBody{padding-bottom:80px}}`;

export function create(SL, ops, I, shim){
  let root = null, body = null, statusEl = null, tab = "player", gate = null, gateT = 0;
  const sub = { player: "overview", items: "spawn", world: "world", powers: "eyes", server: "status", codes: "manage", debug: "console" };
  const lines = [], hist = []; let hi = 0;
  const net = { api: null, apiData: null, mp: null, mpData: null };
  const X = () => { try{ return I() || {}; }catch(e){ return {}; } };
  const sfx = k => { try{ const V = X().sfx; V && V[k] && V[k](); }catch(e){} };
  const toast = (text, kind) => { try{ X().bus.emit("toast", { text, kind }); }catch(e){} };
  const playing = () => !!(SL.profile && SL.game && SL.game.player);
  const P = () => SL.profile;
  const inputOff = () => { try{ SL.input.enabled = false; SL.input.releaseLock && SL.input.releaseLock(); }catch(e){} };
  const inputBack = () => { try{ if(!SL.menuOpen && !(SL.hud && SL.hud.dialogOpen)) SL.input.enabled = true; }catch(e){} };
  const serverCode = () => { const a = auth(); return a ? a.serverCode() : ""; };
  const mpUrl = () => { const u = X().MP_URL; return typeof u === "string" && /^https:/.test(u) ? u : DEFAULT_MP; };

  /* ---------------- status line + action wrapper ---------------- */
  function say(m, bad){ if(!statusEl) return; statusEl.textContent = String(m == null ? "" : m); statusEl.classList.toggle("bad", !!bad); statusEl.classList.remove("flash"); void statusEl.offsetWidth; statusEl.classList.add("flash"); }
  const act = (fn, rerender = true) => (...a) => {
    try{ const r = fn(...a); if(typeof r === "string" && r) say(r); sfx("ui"); if(rerender) render(); return r; }
    catch(e){ say(e && e.message || String(e), true); sfx("error"); return null; }
  };
  function confirmBox(msg, fn){
    const box = el("div", { class: "adConfirm", role: "alertdialog", "aria-label": "Confirm" },
      el("div", { class: "adGateCard" }, el("h2", {}, "Are you sure?"), el("p", {}, msg),
        el("div", { class: "row" }, el("button", { class: "btn", id: "adNo", onclick: () => box.remove() }, "Cancel"),
          el("button", { class: "btn danger", id: "adYes", onclick: () => { box.remove(); act(fn)(); } }, "Yes, do it"))));
    box.addEventListener("keydown", e => { if(e.key === "Escape"){ box.remove(); } e.stopPropagation(); });
    ($("#ui") || document.body).append(box);
    return box;
  }

  /* ---------------- widgets (also handed to lk.js, which expects the old helper shapes) ---------------- */
  const card = (title, ...kids) => el("div", { class: "adCard" }, title ? el("h3", {}, title) : null, ...kids);
  const kv = (...pairs) => el("div", { class: "adKv" }, ...pairs.flatMap(([k, v]) => [el("b", {}, k), v == null ? "" : v]));
  const btn = (label, fn, cls = "", extra = {}) => el("button", { class: "btn small " + cls, onclick: act(fn), ...extra }, label);
  const chips = (pairs, cur, fn, attr) => el("div", { class: "adChips" }, pairs.map(([v, label]) => el("button", { class: "chip" + (cur === v ? " on" : ""), [attr || "data-v"]: v, onclick: act(() => fn(v)) }, label)));
  const toggle = (label, on, fn, id) => el("button", { class: "adToggle" + (on ? " on" : ""), id: id || null, role: "switch", "aria-checked": String(!!on), onclick: act(() => fn(!on)) }, el("i"), label);
  const numIn = (attrs) => { const n = el("input", { type: "number", inputmode: "decimal", ...attrs }); n.addEventListener("keydown", e => { e.key === "Enter" && n.blur(); stop(e); }); return n; };
  const num = (label, val, fn, { id, step = 1, ph, hint, cap } = {}) => {
    if(cap != null) hint = `${val === "" || val == null ? (ph ?? "—") : val} / ${cap}` + (hint ? " · " + hint : "");
    const n = numIn({ step, value: val ?? "", placeholder: ph ?? "", id: id || null, "aria-label": label + (cap != null ? ` (max ${cap})` : "") });
    n.addEventListener("change", () => act(fn)(n.value));
    return el("label", { class: "adField" }, el("span", {}, label), n, hint ? el("small", {}, hint) : null);
  };
  const text = (label, val, fn, { id, ph, max = 32 } = {}) => {
    const t = el("input", { type: "text", value: val ?? "", placeholder: ph || "", maxlength: String(max), id: id || null, "aria-label": label });
    t.addEventListener("change", () => act(fn)(t.value)); t.addEventListener("keydown", e => { e.key === "Enter" && t.blur(); stop(e); });
    return el("label", { class: "adField wide" }, el("span", {}, label), t);
  };
  const muted = s => el("p", { class: "muted" }, s);
  const row = (...k) => el("div", { class: "adRow" }, ...k);
  const lab = s => el("div", { class: "adLab" }, s);
  const wave2 = s => el("div", { class: "adW2", "aria-disabled": "true" }, el("span", {}, s), el("span", { class: "pill" }, "Wave 2"));
  const need = (s = "needs server") => el("span", { class: "ownNeed" }, s);
  const smallIn = (id, v, min, max) => numIn({ id, value: String(v), min: String(min), max: String(max), style: { width: "70px" } });
  const sel = (id, opts, cur) => { const s = el("select", { id }, opts.map(([v, l]) => el("option", { value: v, selected: v === cur }, l))); s.addEventListener("keydown", stop); return s; };
  const safe = (name, fn) => { try{ const r = fn(); return r == null ? null : r; }catch(e){ console.warn("owner panel card", name, e); return card(name, el("p", { class: "ownErr" }, "This section could not load: " + (e && e.message || e))); } };

  /* ---------------- views ---------------- */
  const V = {};

  /* ===== Player ===== */
  V.player_overview = () => {
    const x = X(), L = P(), O = SL.game.player, st = SL.game.powers.status(), d = x.derived(L), clan = x.CLANS[L.clan] || {}, vil = x.VILLAGES[L.village] || {};
    return [
      safe("Your shinobi", () => card("Your shinobi", kv(["Name", L.name + (L.title ? `  « ${L.title} »` : "")], ["Level / rank", `Lv ${L.level} · ${x.rankOf(L)}`],
        ["Clan / village", `${clan.name || L.clan} · ${vil.full || vil.name || L.village}`], ["HP / chakra", `${Math.ceil(O.hp)}/${O.maxHp} · ${Math.floor(O.chakra)}/${O.maxChakra}`],
        ["STR CHK AGI VIT", `${L.attrs.str} · ${L.attrs.chk} · ${L.attrs.agi} · ${L.attrs.vit}`], ["Ryo", String(L.ryo)],
        ["Eyes", st.eyes.length ? st.eyes.map(e => e.name + (e.stageName ? ` (${e.stageName})` : "")).join(", ") : "none"],
        ["Sealed beast", st.beast ? `${st.beast} · sync ${Math.floor(st.sync)}` : "none"],
        ["Special", [st.sage && "Sage Mode", st.gates && "Eight Gates"].filter(Boolean).join(", ") || "none"],
        ["Crit / jutsu power", `${Math.round(d.crit * 100)}% · ×${d.jutsuMul.toFixed(2)}`]))),
      safe("Quick controls", () => card("Quick controls", row(
        toggle("God mode", L.godmode, v => ops.godmode(v), "adGod"),
        btn("Heal & refill", () => { const p = SL.game.player; p.hp = p.maxHp; p.chakra = p.maxChakra; p.stamina = p.maxStamina; p.dead = false; return "Fully restored"; }, "", { id: "adHeal" }),
        btn("Kill all enemies", () => ops.killAll(), "danger", { id: "adKillAll0" }),
        btn("Unlock everything", () => ops.unlockAll(), "primary", { id: "adUnlockAll" })))),
      safe("Record", () => card("Record", kv(["Rogues defeated", String((L.kills | 0) - (L.bossKills | 0))], ["Bosses defeated", String(L.bossKills | 0)],
        ["Missions done", String(((L.missions || {}).done || []).length)], ["Play time", `${Math.round((L.playSeconds || 0) / 60)} min`])))
    ];
  };
  V.player_identity = () => {
    const x = X(), L = P(), A = L.appearance || {};
    const sw = (list, cur, fn) => el("div", { class: "adChips" }, list.map(c => el("button", { class: "sw" + (cur === c ? " on" : ""), style: { background: c }, "aria-label": c, onclick: act(() => fn(c)) })));
    const shinobiClans = Object.values(x.CLANS).filter(c => !x.clanWorld || x.clanWorld(c.id) !== "bleach");
    return [
      safe("Identity", () => card("Identity", el("div", { class: "adGrid2" }, text("Name", L.name, v => ops.setName(v), { id: "adName", max: 20 }), text("Title (nameplate + HUD)", L.title, v => ops.setTitle(v), { id: "adTitle", ph: "e.g. Shadow of the Village" })),
        lab("Title presets"), chips([["", "None"], ...(x.TITLES || []).map(t => [t, t])], L.title || "", v => ops.setTitle(v), "data-title"))),
      safe("Rank", () => card("Rank", chips([["", "Follow level"], ...x.RANKS.map(r => [r.name, r.name])], L.rankOverride || "", v => ops.setRank(v), "data-rank"), muted("An owner rank counts for requirements (e.g. Jonin-only missions)."))),
      safe("Clan", () => card("Clan (bloodline)", chips(shinobiClans.map(c => [c.id, c.name]), L.clan, v => ops.setClan(v), "data-clan"),
        x.CLANS[L.clan] && x.CLANS[L.clan].passive ? muted(x.CLANS[L.clan].passive.name + ": " + x.CLANS[L.clan].passive.desc) : null)),
      safe("Village", () => card("Village", chips(Object.values(x.VILLAGES).map(v => [v.id, v.name]), L.village, v => ops.setVillage(v), "data-village"), muted("Switching rebuilds the world in that village's colours and moves you to its plaza."))),
      safe("Appearance", () => card("Appearance", lab("Body"), chips([["male", "Male"], ["female", "Female"]], A.body, v => ops.setLook("body", v)),
        lab("Hair"), chips(x.HAIR.map(o => [o.id, o.name]), A.hairstyle, v => ops.setLook("hairstyle", v)),
        lab("Hair colour"), sw(x.HAIRC, A.hair, v => ops.setLook("hair", v)),
        lab("Eye colour (base, under any dojutsu)"), sw(x.EYEC, A.eyes, v => ops.setLook("eyes", v)),
        lab("Outfit"), sw(x.OUTFIT, A.outfit, v => ops.setLook("outfit", v)),
        lab("Headband"), chips(x.HEADBAND.map(o => [o.id, o.name]), A.headband, v => ops.setLook("headband", v)),
        row(btn("Open full look editor", () => { close(); SL.editLook && SL.editLook(); return ""; }, "", { id: "adLook" }))))
    ];
  };
  V.player_stats = () => {
    const x = X(), C = x.CAPS, L = P(), over = L.over || {}, base = x.derived({ ...L, over: {} });
    return [
      safe("Level", () => card("Level & progress", el("div", { class: "adGrid" },
        num("Level", L.level, v => ops.setLevel(v), { id: "adLevel", cap: C.level }), num("XP", L.xp, v => ops.setXp(v), { id: "adXp", hint: `next level at ${x.xpFor(L.level)}` }),
        num("Attribute points", L.points, v => ops.setPoints(v), { id: "adPoints", cap: C.points }), num("Ryo", L.ryo, v => ops.setRyo(v), { id: "adRyo", cap: C.ryo })))),
      safe("Attributes", () => card(`Attributes (cap ${C.attr} each)`, el("div", { class: "adGrid" },
        ...[["str", "STR · melee"], ["chk", "CHAKRA · jutsu & pool"], ["agi", "AGI · speed & crit"], ["vit", "VIT · health"]].map(([k, l]) => num(l, L.attrs[k], v => ops.setAttr(k, v), { id: "adAttr_" + k, cap: C.attr }))))),
      safe("Pools", () => card("Pools & regeneration", muted("Leave a box empty to use the normal value (shown in grey). Numbers above a cap are clamped to it."), el("div", { class: "adGrid" },
        ...[["maxHp", "Max HP"], ["maxChakra", "Max chakra"], ["maxStamina", "Max stamina"], ["hpRegen", "HP regen /s"], ["chakraRegen", "Chakra regen /s"], ["staminaRegen", "Stamina regen /s"]]
          .map(([k, l]) => num(l, over[k], v => ops.setOverride(k, v), { id: "adOver_" + k, step: "any", ph: String(Math.round(base[k] * 10) / 10), cap: C[k] }))))),
      safe("Caps", () => card("Hard caps (nothing can exceed these)", el("p", { class: "muted", id: "adCaps" },
        `Level ${C.level} · each attribute ${C.attr} · points ${C.points} · ryo ${Number(C.ryo).toLocaleString()} · HP ${Number(C.maxHp).toLocaleString()} · chakra ${Number(C.maxChakra).toLocaleString()} · stamina ${C.maxStamina} · regen ${C.hpRegen}/s · melee & jutsu ×${C.meleeMul} · crit ${C.crit * 100}% · armor ${C.armor * 100}% · stacked modes: ×${C.modeMul} damage, ${C.modeReduction * 100}% reduction max · one hit ${Number(C.hitDamage).toLocaleString()} · jutsu damage ${C.jutsuDamage} · item stack ${C.itemStack} · run ${C.speed} m/s · dash ${C.dash} m/s`))),
      safe("Result", () => { const d = x.derived(L); return card("Result", kv(["Max HP / chakra / stamina", `${d.maxHp} / ${d.maxChakra} / ${d.maxStamina}`],
        ["Regen HP / chakra / stamina", `${d.hpRegen.toFixed(1)} / ${d.chakraRegen.toFixed(1)} / ${d.staminaRegen.toFixed(1)}`], ["Melee ×, jutsu ×", `${d.meleeMul.toFixed(2)} · ${d.jutsuMul.toFixed(2)}`],
        ["Crit · speed", `${Math.round(d.crit * 100)}% · ${d.speed.toFixed(1)} m/s`],
        ["Movement caps", el("span", { id: "adSpeedCap" }, `run speed capped at ${x.SPEEDCAP} m/s (2× base ${x.BASESPEED})${d.speedCapped ? ` · your stats ask for ${d.speedRaw.toFixed(1)} m/s` : ""} · dashes and blinks ≤ ${x.DASHCAP} m/s`)])); })
    ];
  };
  V.player_prog = () => {
    const x = X(), L = P(), cm = x.clanM(L) || {}, clan = x.CLANS[L.clan] || {};
    const out = [];
    out.push(safe("Progression", () => { const s = x.summary(L), top = Object.keys(L.jm || {}).map(k => [k, x.jmast(L, k).lvl]).sort((a, b) => b[1] - a[1]).slice(0, 4), t = L.tourney || {};
      return card(`Progression · ${L.name}`, el("div", { class: "adKv", id: "adPgView" },
        el("b", {}, "Clan"), `${(x.CLANS[s.clan] || {}).name || s.clan} · mastery ${s.cm}/10${s.aw ? " · AWAKENED" : ""}`,
        el("b", {}, "Eyes"), s.eyes.length ? s.eyes.map(e => e.replace(/(\d+)$/, " $1")).join(", ") : "none",
        el("b", {}, "Beast"), s.beast ? `${(x.BEASTS[s.beast[0]] || {}).name || s.beast[0]} · sync ${s.beast[1]} · control ${s.beast[2]} · ${s.beast[3]}` : "none",
        el("b", {}, "Elements"), s.el.length ? s.el.map(([k, v]) => `${(x.ELEMENTS[k] || {}).name || k} ${v}`).join(", ") : "all Lv 1",
        el("b", {}, "Top jutsu"), top.length ? top.map(([k, v]) => `${x.JUTSU[k] ? x.JUTSU[k].name : k} ${v}`).join(", ") : "none yet",
        el("b", {}, "Tournaments"), `${t.champs || 0} won · ${t.finals || 0} finals · ${t.wins || 0} duels won`)); }));
    out.push(safe("Clan mastery", () => { const n = smallIn("adClanLv", cm.lvl || 1, 1, 10);
      return card(`Clan · ${clan.name || L.clan} (${clan.rarity || "?"})`, muted(`Mastery ${cm.lvl}/10 · ${x.awakened(L) ? "AWAKENED" : "not awakened"}`),
        row(n, btn("Set clan mastery", () => ops.clanMastery(n.value), "primary", { id: "adClanSet" }), btn("Force awaken", () => ops.clanAwaken(), "danger", { id: "adClanAwake" }))); }));
    out.push(safe("Elements", () => card("Element mastery", el("div", { class: "adCards" }, Object.keys(x.ELEMENTS).map(k => { const n = smallIn("adEl_" + k, x.elemLv(L, k).lvl, 1, 10);
      return row(el("b", { style: { minWidth: "80px" } }, x.ELEMENTS[k].name), n, btn("Set", () => ops.elementLv(k, n.value), "", { "data-adel": k })); })))));
    out.push(safe("Jutsu mastery", () => { const ids = Object.keys(x.JUTSU).filter(k => (L.unlocked || []).includes(k) || (x.BASICJ || []).includes(k) || L.jutsuSlots.includes(k));
      const s = sel("adJmSel", ids.map(k => [k, x.JUTSU[k].name])), n = smallIn("adJmLv", 10, 1, 10);
      return card("Jutsu mastery", row(s, n, btn("Set mastery", () => ops.jutsuMastery(s.value, n.value), "primary", { id: "adJmSet" }))); }));
    out.push(safe("Reset progression", () => card("Reset progression (this character)", muted('Wipes only the chosen progress. Level, items, eyes and beasts you own stay. "Reward claims" lets milestone rewards pay one more time.'),
      el("div", { class: "adChips" }, [["clan", "Clan mastery"], ["eyes", "Eye XP"], ["beast", "Beast sync"], ["elements", "Elements"], ["jutsu", "Jutsu mastery"], ["rewards", "Reward claims"]]
        .map(([k, l]) => el("button", { class: "chip", "data-adreset": k, onclick: () => confirmBox(`Reset ${l} for ${L.name}?`, () => ops.resetProgress(k)) }, "♻ " + l))))));
    return out;
  };
  let jFilter = "";
  V.player_jutsu = () => {
    const x = X(), L = P(), known = new Set(x.known(L)), always = new Set([...(x.BASICJ || []), (x.CLANS[L.clan] || {}).signature].filter(Boolean));
    const out = [safe("Slots", () => card("Slots", el("div", { class: "adChips" }, L.jutsuSlots.map((id, i) => x.JUTSU[id] ? el("span", { class: "pill big" }, `${i + 1}: ${x.JUTSU[id].icon} ${x.JUTSU[id].name}`) : null)),
      row(btn("Unlock every jutsu", () => ops.unlockAllJutsu(), "primary", { id: "adUnlockAllJ" }))))];
    out.push(safe("Jutsu database", () => {
      const list = el("div", { class: "adList", id: "adJList" }), q = el("input", { type: "search", class: "ownSearch", id: "adJSearch", placeholder: "Search jutsu…", value: jFilter, "aria-label": "Search jutsu" });
      const fill = () => {
        clear(list); const f = jFilter.trim().toLowerCase(); let n = 0, shown = 0;
        for(const [id, j] of Object.entries(x.JUTSU)){
          if(f && !(String(j.name).toLowerCase().includes(f) || String((globalThis.__slJN && globalThis.__slJN.oldOf(id)) || "").toLowerCase().includes(f) || id.includes(f) || String(j.nature || "").toLowerCase().includes(f))) continue;
          n++; if(shown >= 40) continue; shown++;
          const s = x.jstat(L, id), have = known.has(id);
          list.append(el("div", { class: "adJ" + (have ? "" : " off"), "data-jutsu": id },
            el("div", { class: "t" }, el("span", { class: "ic" }, globalThis.__slJN ? globalThis.__slJN.ic(j, j.icon) : j.icon), el("b", {}, j.name), el("small", { class: "muted" }, `${j.nature} · ${j.type}`),
              j.custom ? el("button", { class: "btn small danger", onclick: () => confirmBox(`Delete custom jutsu ${j.name}?`, () => ops.deleteCustom(id)) }, "Delete") : null),
            el("div", { class: "adGrid3" }, num("Damage", s.damage, v => ops.setJutsuMod(id, "damage", v), { id: `adJd_${id}`, step: "any" }),
              num("Chakra cost", s.cost, v => ops.setJutsuMod(id, "cost", v), { id: `adJc_${id}`, step: "any" }), num("Cooldown s", s.cooldown, v => ops.setJutsuMod(id, "cooldown", v), { id: `adJk_${id}`, step: "any" })),
            row(always.has(id) || j.custom ? el("span", { class: "pill" }, j.custom ? "custom" : "always known") : toggle(have ? "Unlocked" : "Locked", have, v => ops.unlockJutsu(id, v)),
              ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => el("button", { class: "btn small" + (L.jutsuSlots[k - 1] === id ? " primary" : ""), "data-slot": `${id}:${k}`, onclick: act(() => ops.assignSlot(k, id)) }, "Slot " + k)))));
        }
        list.append(muted(n > shown ? `Showing ${shown} of ${n}. Type in the search box to find the rest.` : `${n} jutsu.`));
      };
      q.addEventListener("input", () => { jFilter = q.value; fill(); }); q.addEventListener("keydown", stop);
      fill();
      return card("Jutsu database · every technique", muted("Damage is the base hit before your stats; Black Flame damage is per second of burn."), q, list);
    }));
    out.push(safe("Custom jutsu", () => {
      const f = { name: el("input", { type: "text", id: "cjName", maxlength: "24", placeholder: "e.g. Crimson Dragon" }), element: sel("cjElement", Object.entries(x.ELEMENTS).map(([k, v]) => [k, v.name])),
        color: el("input", { type: "color", id: "cjColor", value: "#ff6a2a" }), damage: el("input", { type: "number", id: "cjDamage", value: "80" }), cost: el("input", { type: "number", id: "cjCost", value: "30" }),
        cooldown: el("input", { type: "number", id: "cjCooldown", value: "5" }), shape: sel("cjShape", [["projectile", "Projectile"], ["aoe", "AOE blast around you"], ["dash", "Dash strike"]]),
        slot: sel("cjSlot", [["", "Don't slot it"], ["1", "Put on slot 1"], ["2", "Put on slot 2"], ["3", "Put on slot 3"], ["4", "Put on slot 4"]]) };
      f.element.addEventListener("change", () => { const e = x.ELEMENTS[f.element.value]; e && e.color && (f.color.value = e.color); });
      Object.values(f).forEach(i => i.addEventListener("keydown", stop));
      const F = (l, i) => el("label", { class: "adField" }, el("span", {}, l), i);
      return card("Create a custom jutsu", el("div", { class: "adGrid" }, el("label", { class: "adField wide" }, el("span", {}, "Name"), f.name), F("Element", f.element), F("Colour", f.color), F("Damage", f.damage), F("Chakra cost", f.cost), F("Cooldown s", f.cooldown), F("Shape", f.shape), F("Slot", f.slot)),
        row(btn("Create jutsu", () => { const j = ops.createCustom({ name: f.name.value, element: f.element.value, color: f.color.value, damage: f.damage.value, cost: f.cost.value, cooldown: f.cooldown.value, shape: f.shape.value });
          if(f.slot.value) ops.assignSlot(f.slot.value, j.id); return `Created ${j.name}${f.slot.value ? " on slot " + f.slot.value : ""}`; }, "primary", { id: "cjCreate" })));
    }));
    return out;
  };

  /* ===== Items ===== */
  let iFilter = "", iRarity = "all";
  V.items_spawn = () => {
    const x = X(), L = P(), ITEMS = x.ITEMS || {};
    const colorOf = it => { let r = null; try{ r = x.rarityOf && x.rarityOf(it); }catch(e){} const k = rarityKey(it);
      const name = k.replace(/\b\w/g, c => c.toUpperCase()); if(r && r.color && (r.name || "").toLowerCase() === k) return r; return { name, color: RARITY_COLOR[k] || (r && r.color) || "#c8c8c8" }; };
    const out = [safe("Equipped", () => card("Equipped", kv(...["weapon", "armor", "feet", "head", "face", "shoulder", "arms", "back"].filter(s => s in (L.equipment || {}) || ["weapon", "armor", "feet", "head"].includes(s)).map(s => {
      const it = ITEMS[(L.equipment || {})[s]]; return [s, it ? el("span", { style: { color: colorOf(it).color } }, `${it.icon} ${it.name}`) : el("span", { class: "muted" }, "empty")]; })),
      row(el("button", { class: "btn small danger", id: "adClearInv", onclick: () => confirmBox("Delete every item you carry (and unequip everything)?", () => ops.clearInventory()) }, "Clear whole inventory"))))];
    if(globalThis.__ux98 && globalThis.__ux98.ownerCard) out.push(safe("Soul Society cosmetics", () => globalThis.__ux98.ownerCard({ card, btn, row, muted, el })));
    out.push(safe("Item spawner", () => {
      const all = Object.values(ITEMS).filter(it => it && it.id && it.name).sort((a, b) => rarityRank(a) - rarityRank(b) || String(a.name).localeCompare(String(b.name)));
      const rset = [...new Set(all.map(rarityKey))].sort((a, b) => (RARITY_ORDER.indexOf(a) + 1 || 99) - (RARITY_ORDER.indexOf(b) + 1 || 99));
      const box = el("div", { class: "adItems", id: "adItemList" }), q = el("input", { type: "search", class: "ownSearch", id: "adISearch", placeholder: "Search items…", value: iFilter, "aria-label": "Search items" });
      const rchips = el("div", { class: "adChips", id: "adRarity" });
      const drawChips = () => { clear(rchips); for(const r of ["all", ...rset]) rchips.append(el("button", { class: "chip" + (iRarity === r ? " on" : ""), "data-rarity": r, onclick: () => { iRarity = r; drawChips(); fill(); } }, r === "all" ? "All" : r.replace(/\b\w/g, c => c.toUpperCase()))); };
      const fill = () => {
        clear(box); const f = iFilter.trim().toLowerCase(); let n = 0, shown = 0;
        for(const it of all){
          if(iRarity !== "all" && rarityKey(it) !== iRarity) continue;
          if(f && !(String(it.name).toLowerCase().includes(f) || String(it.id).toLowerCase().includes(f) || String(it.kind || "").includes(f))) continue;
          n++; if(shown >= 60) continue; shown++;
          const c = colorOf(it), have = (L.inventory || {})[it.id] || 0, eq = Object.values(L.equipment || {}).includes(it.id);
          const qty = numIn({ value: it.kind === "ammo" ? "50" : "1", min: "1", "aria-label": "Quantity", class: "q" });
          box.append(el("div", { class: "adItem", style: { borderColor: c.color }, "data-item": it.id },
            el("div", { class: "t" }, el("span", { class: "ic" }, it.icon || "•"), el("b", { style: { color: c.color } }, it.name), el("span", { class: "pill", style: { background: c.color, color: "#111" } }, c.name),
              have ? el("span", { class: "pill" }, "×" + have) : null, eq ? el("span", { class: "pill", style: { background: "#3a6" } }, "Equipped") : null),
            el("div", { class: "muted d" }, it.desc || ""),
            row(qty, btn("Give", () => ops.giveItem(it.id, qty.value), "primary", { "data-give": it.id }),
              it.kind === "equip" || it.slot ? btn(eq ? "Unequip" : "Equip", () => ops.equip(it.id), "", { "data-equip": it.id }) : null,
              it.kind === "scroll" && have ? btn("Read", () => x.readScroll(L, it.id) || "Nothing happened") : null)));
        }
        box.append(muted(n > shown ? `Showing ${shown} of ${n}. Search or pick a rarity to narrow it.` : `${n} item${n === 1 ? "" : "s"}.`));
      };
      q.addEventListener("input", () => { iFilter = q.value; fill(); }); q.addEventListener("keydown", stop);
      drawChips(); fill();
      return card("Item spawner · every item in the game", q, rchips, box);
    }));
    return out;
  };

  /* ===== World ===== */
  function drawMap(cv){
    const x = X(), g = cv.getContext && cv.getContext("2d"); if(!g) return;
    const R = x.WORLDR, S = cv.width, k = S / (R * 2), px = v => (v + R) * k, pl = SL.game.player;
    g.fillStyle = "#4f7d40"; g.fillRect(0, 0, S, S); g.fillStyle = "#2d5a2e"; g.fillRect(px(-95), px(-200), 190 * k, 150 * k);
    g.strokeStyle = "#3fa8e0"; g.lineWidth = 9 * k; g.beginPath();
    for(let z = -200; z <= 200; z += 8){ const rx = x.riverX(z); z === -200 ? g.moveTo(px(rx), px(z)) : g.lineTo(px(rx), px(z)); }
    g.stroke(); g.fillStyle = "#c9a46b"; g.beginPath(); g.arc(px(0), px(0), x.PLAZAR * k, 0, Math.PI * 2); g.fill(); g.font = "bold 11px sans-serif"; g.textAlign = "center";
    for(const [, t] of Object.entries(x.TP)){ const h = x.home(SL.profile), at = t.at || [h.x, h.z];
      g.fillStyle = "#ffcf4a"; g.beginPath(); g.arc(px(at[0]), px(at[1]), 4, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillText(String(t.name).replace(/ \(.*\)/, ""), px(at[0]), px(at[1]) - 7); }
    for(const e of SL.game.enemies || []) if(!e.dead && !e.isDummy){ g.fillStyle = e.isBoss ? "#ff2020" : "#ff7a5a"; g.beginPath(); g.arc(px(e.pos.x), px(e.pos.z), e.isBoss ? 4 : 2.5, 0, 7); g.fill(); }
    if(pl){ g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 2; g.beginPath(); g.arc(px(pl.pos.x), px(pl.pos.z), 5, 0, 7); g.fill(); g.stroke(); }
  }
  V.world_world = () => {
    const x = X(), L = P(), G = SL.game;
    return [
      safe("Time & weather", () => { const fmt = t => `${String(Math.floor(t * 24)).padStart(2, "0")}:${String(Math.floor(t * 24 % 1 * 60)).padStart(2, "0")}`;
        const r = el("input", { type: "range", min: "0", max: "24", step: "0.25", value: String(G.time * 24), id: "adTime", "aria-label": "Time of day" }), o = el("b", {}, fmt(G.time));
        r.addEventListener("input", () => { try{ ops.setTime(Number(r.value) / 24); o.textContent = fmt(G.time); }catch(e){ say(e.message, true); } });
        return card("Time & weather", el("div", { class: "adField wide" }, el("span", {}, "Time of day"), row(r, o)),
          row(toggle("Freeze time", L.world.frozen, v => ops.freeze(v), "adFreeze"), toggle("Rain", L.world.rain, v => ops.rain(v), "adRain"), toggle("Fog", L.world.fog, v => ops.fog(v), "adFog")),
          chips([["6", "Dawn"], ["12", "Noon"], ["18.5", "Sunset"], ["23", "Night"]], null, v => ops.setTime(Number(v) / 24))); }),
      safe("Teleport", () => { const cv = el("canvas", { id: "adMap", width: 400, height: 400, "aria-label": "World map: tap to teleport" });
        try{ drawMap(cv); }catch(e){}
        cv.addEventListener("click", e => { const b = cv.getBoundingClientRect(), R = x.WORLDR; act(() => ops.teleport({ x: (e.clientX - b.left) / b.width * R * 2 - R, z: (e.clientY - b.top) / b.height * R * 2 - R }))(); });
        return card("Teleport", chips(Object.entries(x.TP).map(([k, t]) => [k, t.name]), null, k => ops.teleport(k), "data-tp"), muted("Tap anywhere on the map to teleport there."), cv,
          row(toggle("Click the HUD minimap to teleport", !!L.admMinimapTp, v => { L.admMinimapTp = v; const m = $("#minimap"); m && m.classList.toggle("adTp", v); ops.save(); return v ? "Minimap teleport on: click the minimap" : "Minimap teleport off"; }, "adMmTp"))); }),
      safe("Spawn", () => { const lv = numIn({ value: "3", min: "1", id: "adSpawnLv", "aria-label": "Rogue level" }), npc = sel("adNpc", (x.NPCS || []).map(n => [n.id, n.name]));
        return card("Spawn & enemies", row(el("label", { class: "adField" }, el("span", {}, "Rogue level"), lv), btn("Spawn rogue", () => ops.spawn("rogue", lv.value), "primary", { id: "adSpawnRogue" }),
            btn("Spawn dummy", () => ops.spawn("dummy"), "", { id: "adSpawnDummy" }), btn("Spawn boss", () => ops.spawn("boss"), "danger", { id: "adSpawnBoss" })),
          row(el("label", { class: "adField" }, el("span", {}, "Villager"), npc), btn("Spawn NPC", () => ops.spawnNpc(npc.value), "", { id: "adSpawnNpc" })),
          row(btn("Kill all enemies", () => ops.killAll(), "danger", { id: "adKillAll" }), toggle("God mode", L.godmode, v => ops.godmode(v), "adGod2")),
          muted(`${(G.enemies || []).filter(e => !e.dead && !e.isDummy).length} enemies alive in the world.`)); })
    ];
  };

  /* ===== Powers ===== */
  V.powers_eyes = () => {
    const x = X(), L = P(), pw = SL.game.powers, out = [];
    out.push(safe("Spirit Colossus", () => { const s = SL.game.sus; if(!s) return card("🛡 Spirit Colossus (testing)", muted("Spirit Colossus is not loaded in this world."));
      return card("🛡 Spirit Colossus (testing)", muted("Normally only Undying Mirror Eye owners can raise it. Force lets you test it on any character (this session only)."),
        row(toggle("Force Spirit Colossus", !!s.force, v => { s.force = v; return v ? "Spirit Colossus forced on (session)" : "Spirit Colossus back to Undying-Eye-only"; }, "adSusForce"),
          el("button", { class: "btn small", id: "adSusStrain", onclick: e => { const nx = { auto: "on", on: "off", off: "auto" }[s.strainMode || "auto"]; s.strainMode = nx; e.target.textContent = `Eye strain: ${nx}`; toast(`Spirit Colossus eye strain: ${nx === "auto" ? "by mastery" : nx === "on" ? "always" : "never"}`); } }, `Eye strain: ${s.strainMode || "auto"}`),
          btn("Give Undying Mirror Eye", () => ops.setEye("eternal", 1), "", { id: "adSusEms" }),
          btn("Raise / release now", () => { s.cd = 0; L.eyesOn = true; L.eyesOff = false; s.toggle(); return s.on() ? "Spirit Colossus raised" : "Spirit Colossus released"; }, "primary", { id: "adSusNow" }),
          btn("Reset cooldown", () => { s.cd = 0; return "Spirit Colossus ready"; }, "", { id: "adSusCd" }))); }));
    out.push(safe("Dojutsu", () => { const box = el("div", { class: "adCards" });
      for(const [id, d] of Object.entries(x.DOJUTSU)){
        if(d.wave !== 1){ box.append(wave2(d.name)); continue; }
        const inc = x.eyeStage(L, id), cur = (L.powers.eyes || {})[id] || 0, max = d.maxStage || 1;
        const opts = [[0, "None"], ...Array.from({ length: max }, (_, i) => [i + 1, max > 1 ? (d.stageNames || [])[i] || "Stage " + (i + 1) : "Granted"])];
        box.append(el("div", { class: "adEye", style: { borderColor: d.color } }, el("div", { class: "t" }, el("i", { class: "eyeDot", style: { background: d.color } }), d.name, inc && !cur ? el("span", { class: "pill" }, "included") : null),
          muted(d.desc), el("div", { class: "adChips" }, opts.map(([v, l]) => el("button", { class: "chip" + (cur === v ? " on" : ""), "data-eye": `${id}:${v}`, onclick: act(() => ops.setEye(id, v)) }, l)))));
      }
      return card("Dojutsu (eyes) · stack as many as you want", box, muted("Granted eyes glow on your character (two different eyes show one in each socket) and show as HUD badges.")); }));
    out.push(safe("Custom dojutsu", () => { const ce = L.customEye || {}, nm = el("input", { type: "text", id: "adCeName", value: ce.name || "Custom dojutsu", maxlength: "24" }), col = el("input", { type: "color", id: "adCeCol", value: ce.color || "#ff7ad8" });
      const pat = sel("adCePat", ["tomoe", "pinwheel", "rings", "cycle", "ems", "rinnesh", "tensei", "jougan", "blood", "custom", "slit"].map(p => [p, p]), ce.pattern || "custom"); nm.addEventListener("keydown", stop);
      return card("👁 Custom dojutsu designer (owner only)", row(nm, col, pat, btn("Give me this eye", () => ops.customEye(nm.value, col.value, pat.value), "primary", { id: "adCeGo" })), muted("Shows in the Eye Catalog for the owner only.")); }));
    out.push(safe("Evolution", () => card("Dojutsu evolution (forces the step, skips its requirements)", el("div", { class: "adChips" }, (x.EVO || []).map(s => { const st = x.evoState(L, s);
      return el("button", { class: "chip" + (st.done ? " on" : ""), "data-adevo": s.id, onclick: act(() => ops.eyeEvolve(s.id)) }, (st.done ? "✓ " : "") + s.name); })))));
    out.push(safe("Special powers", () => { const box = el("div", { class: "adCards" });
      box.append(el("div", { class: "adEye", style: { borderColor: "#ff9a20" } }, el("div", { class: "t" }, "🐸 Sage Mode", L.powers.sage ? el("span", { class: "pill" }, pw.sageT > 0 ? `active ${Math.ceil(pw.sageT)}s` : "learned") : null),
        muted(x.POWERS.sage.desc), row(toggle("Learned", L.powers.sage, v => ops.grantSage(v), "adSage"), btn("Activate now", () => ops.activateSage(), "primary", { id: "adSageGo" }))));
      box.append(el("div", { class: "adEye", style: { borderColor: "#50e070" } }, el("div", { class: "t" }, "⛩ Eight Gates", L.powers.gates ? el("span", { class: "pill" }, pw.gate ? `gate ${pw.gate} open` : "learned") : null),
        muted(x.POWERS.gates.desc), row(toggle("Learned", L.powers.gates, v => ops.grantGates(v), "adGates")),
        el("div", { class: "adChips" }, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(g => el("button", { class: "chip" + (pw.gate === g ? " on" : ""), "data-gate": g, onclick: act(() => ops.setGate(g)) }, g ? "Gate " + g : "Closed")))));
      for(const [id, w] of Object.entries(x.W2 || {})){ const on = x.hasW2(L, id);
        box.append(el("div", { class: "adEye", style: { borderColor: "#ffd060" } }, el("div", { class: "t" }, "✨ " + ((x.POWERS[id] || {}).name || id), on ? el("span", { class: "pill" }, "awakened") : null),
          muted(`${w.effect} Players: ${w.req}.`), row(toggle("Granted", on, v => ops.w2Grant(id, v), "adW2_" + id)))); }
      return card("Special powers", box, muted("Kekkei Genkai releases add their technique to your jutsu list (equip it in Jutsu).")); }));
    return out;
  };
  V.powers_rin = () => {
    const x = X(), L = P(), rin = SL.game.rin, st = rin.status(), stage = st.stage, known = new Set(x.known(L)), RM = x.RINM || [], done = RM.filter(m => L.missions.done.includes(m.id)).length, names = x.RINEYE.rinshogan.stageNames;
    const out = [];
    out.push(safe("Rin Clan", () => card("Rin Clan · 輪一族", kv(["Clan", (x.CLANS[L.clan] || {}).name + (L.clan !== "rin" && x.rinOwner(L) ? " (owner-granted Rin powers)" : "")],
      ["Rinshōgan", stage ? `Stage ${stage} · ${names[stage - 1]}` : "none / dormant"],
      ["Techniques", `${Object.keys(x.RINJ).filter(k => known.has(k)).length} / ${Object.keys(x.RINJ).length} learned · bar: ${L.rin.slots.map(k => k ? x.RINJ[k].name : "—").join(", ")}`],
      ["Divine Origin", st.canOrigin ? st.origin > 0 ? `ACTIVE ${Math.ceil(st.origin)}s` : "unlocked" : "locked"], ["Rin missions", `${done} / ${RM.length} done · records ${L.rin.records.length}/6`]),
      row(btn(L.clan === "rin" ? "You are Rin ✔" : "Give me the Rin Clan", () => ops.giveRinClan(), "primary", { id: "adRinClan" }), btn("Unlock all Rin techniques", () => ops.unlockRinTechniques(), "", { id: "adRinTech" })))));
    out.push(safe("Rinshōgan stage", () => card("Rinshōgan stage", el("div", { class: "adChips" }, [0, 1, 2, 3, 4].map(s => el("button", { class: "chip" + (stage === s ? " on" : ""), "data-rinstage": s, onclick: act(() => ops.grantRinshogan(s)) }, s ? `${s} · ${names[s - 1]}` : "None"))),
      muted("Stacks with every other eye: two different eyes show one in each socket."))));
    out.push(safe("Rin techniques", () => card("Rin techniques · edit stats", el("div", { class: "adJlist" }, Object.entries(x.RINJ).map(([id, j]) => { const m = (L.jmods || {})[id] || {};
      return el("div", { class: "adJ" }, el("div", { class: "t" }, j.icon + " " + j.name, el("span", { class: "pill" }, known.has(id) ? "learned" : "locked"), el("span", { class: "muted" }, ` stage ${j.rinStage}`)),
        el("div", { class: "adGrid" }, num("Damage", m.damage, v => ops.setJutsuMod(id, "damage", v), { ph: String(j.power), id: `adRinDmg_${id}` }), num("Chakra cost", m.cost, v => ops.setJutsuMod(id, "cost", v), { ph: String(j.cost) }),
          num("Cooldown s", m.cooldown, v => ops.setJutsuMod(id, "cooldown", v), { ph: String(j.cooldown), step: "any" }))); })))));
    out.push(safe("Divine Origin", () => { const om = (L.rin.mods && L.rin.mods.origin) || {}, E = x.ORIGIN;
      return card("Divine Origin (神源)", muted(E.desc), row(toggle("Unlocked", L.rin.origin, v => ops.unlockOrigin(v), "adOriginUnlock"), btn(st.origin > 0 ? "Active" : "Activate now", () => ops.activateOrigin(), "primary", { id: "adOriginGo" })),
        el("div", { class: "adGrid" }, [["duration", "Duration s"], ["cooldown", "Recharge s"], ["dmg", "Damage ×"], ["armor", "Damage taken cut (0-0.95)"], ["speed", "Speed × (capped)"], ["chakraMul", "Chakra pool ×"], ["chakraRegen", "Chakra regen /s"], ["cdMul", "Cooldown speed (0.5 = 2× faster)"]]
          .map(([k, l]) => num(l, om[k], v => ops.setOriginMod(k, v), { ph: String(E[k]), step: "any", id: "adOrigin_" + k })))); }));
    out.push(safe("Eye appearance", () => { const e = L.rin.eye || {}, c1 = el("input", { type: "color", id: "adRinC1", value: e.c1 || x.RINEYE.rinshogan.color }), c2 = el("input", { type: "color", id: "adRinC2", value: e.c2 || x.RINEYE.rinshogan.color2 });
      const up = () => act(() => ops.setRinEye(c1.value, c2.value), false)(); c1.addEventListener("input", up); c2.addEventListener("input", up);
      return card("Rin eye appearance", row(el("label", { class: "adField" }, el("span", {}, "Outer (iris)"), c1), el("label", { class: "adField" }, el("span", {}, "Divine core"), c2)),
        el("div", { class: "adChips" }, [["#e0102c", "#4a1080", "Crimson / violet"], ["#ffcf4a", "#1a1a1a", "Gold / black"], ["#3ab8ff", "#f0f0ff", "Azure / white"], ["#2fe07a", "#0a3a20", "Emerald"]]
          .map(([a, b, l]) => el("button", { class: "chip", onclick: act(() => ops.setRinEye(a, b)) }, l)), el("button", { class: "chip", onclick: act(() => ops.setRinEye(null)) }, "Reset")),
        muted("Shows on your character right away (the Divine core shows at stage 4).")); }));
    out.push(safe("Progression bypass", () => card("Rin mission bypass", kv(...RM.map(m => [m.title, x.rinMissionState(L, m)])),
      row(btn("Complete next Rin mission", () => ops.completeRinMission(), "", { id: "adRinNext" }), btn("Complete every Rin mission", () => ops.completeAllRin(), "", { id: "adRinAll" })))));
    out.push(safe("Remove / reset", () => card("Remove / reset", row(el("button", { class: "btn small danger", id: "adRinReset", onclick: () => confirmBox("Remove every Rin ability and reset Rin progress?", () => ops.resetRin()) }, "Remove & reset Rin abilities")),
      muted("Giving Rin powers to other players: use Server → Multiplayer → edit a player (it sends /commands to them)."))));
    return out;
  };
  V.powers_beasts = () => {
    const x = X(), L = P(), pw = SL.game.powers, mine = L.powers.beast, out = [];
    out.push(safe("Sealed beasts", () => { const box = el("div", { class: "adCards" });
      for(const [id, b] of Object.entries(x.BEASTS)){
        if(b.wave !== 1){ box.append(wave2(b.name)); continue; }
        const me = mine === id;
        box.append(el("div", { class: "adEye", style: { borderColor: b.color } }, el("div", { class: "t" }, el("i", { class: "eyeDot", style: { background: b.color } }), b.name, me ? el("span", { class: "pill" }, "sealed in you") : null),
          muted(b.desc), row(me ? el("button", { class: "btn small danger", "data-unseal": id, onclick: () => confirmBox(`Unseal ${b.name}? Its sync is lost.`, () => ops.sealBeast(null)) }, "Unseal")
            : btn(mine ? "Replace with this beast" : "Seal into me", () => ops.sealBeast(id), "primary", { "data-seal": id }))));
      }
      return card("Sealed beasts", box); }));
    if(mine && x.BEASTS[mine]){
      out.push(safe("Beast Host controls", () => { const s = pw.status(), sync = el("input", { type: "range", min: "0", max: "100", step: "1", value: String(Math.round(s.sync)), id: "adSync", "aria-label": "Beast sync" }), so = el("b", {}, String(Math.round(s.sync)));
        sync.addEventListener("input", () => { so.textContent = sync.value; try{ ops.setSync(sync.value); }catch(e){ say(e.message, true); } });
        const tv = (L.powers.trust || {})[mine] || 0, tr = el("input", { type: "range", min: "0", max: "100", step: "1", value: String(tv), id: "adTrust", "aria-label": "Beast trust" }), to = el("b", {}, String(tv));
        tr.addEventListener("input", () => { to.textContent = tr.value; try{ ops.setTrust(tr.value); }catch(e){ say(e.message, true); } });
        const sl = x.beastSync ? x.beastSync(L, mine) : null, syncLv = smallIn("adBSync", sl ? sl.sync : 1, 1, 10), trustN = smallIn("adBTrust", tv, 0, 100);
        return card("Beast Host controls", el("div", { class: "adField wide" }, el("span", {}, "Beast sync meter (fills as you hit and get hit)"), row(sync, so)),
          row(toggle("Partial cloak (G)", s.cloak, v => ops.cloak(v), "adCloak"), btn("Put Beast Bomb on slot 3", () => ops.assignSlot(3, "beastbomb"))),
          el("div", { class: "adField wide" }, el("span", {}, "Inner Realm trust (30: slower cloak drain · 60: stronger cloak · 90: upgraded Beast Bomb)"), row(tr, to)),
          sl ? row(muted(`Sync Lv ${sl.sync}/10 · control Lv ${sl.cc} · ${(sl.rel || {}).name || ""}`)) : null,
          row(syncLv, btn("Set sync level", () => ops.beastSyncLv(syncLv.value), "primary", { id: "adBSyncSet" }), trustN, btn("Set trust", () => ops.beastTrust(trustN.value), "", { id: "adBTrustSet" })),
          row(btn("Enter the Inner Realm now", () => { const r = ops.enterRealm(); return r; }, "primary", { id: "adRealm" })),
          el("div", { class: "adField wide" }, el("span", {}, `Inner Realm gate: ${(L.powers.unsealed || {})[mine] ? "OPEN: the beast is free" : "sealed (open it at trust 100 in the realm)"}`),
            row(btn("Unseal now", () => ops.unsealBeast(true), "", { id: "adUnseal" }), btn("Seal again", () => ops.unsealBeast(false), "", { id: "adReseal" })))); }));
    }
    out.push(safe("Forms", () => { const s = pw.status(), F = (l, f, fn) => btn(l, fn, s.form === f ? "primary" : "", { "data-form": f });
      return card("Sealed Beast Mode ladder (instant grant + activate)", muted(`Now: ${s.cloak ? s.formName : "no form"}`),
        row(btn("Grant every form", () => ops.grantForms(true), "primary", { id: "adGrantForms" }), btn("Remove grant", () => ops.grantForms(false), "", { id: "adUngrantForms" }), btn("Release form", () => ops.releaseForm(), "danger", { id: "adFormOff" }), btn("Unlock Spirit Colossus Fusion", () => ops.grantFusion(true), "", { id: "adFusion" })),
        row(...[1, 2, 3, 4, 5, 6, 7].map(t => btn(`${t} tail${t > 1 ? "s" : ""}`, () => ops.activateForm("v1", t), s.form === "v1" && s.tails === t ? "primary" : "", { "data-tails": t }))),
        row(F("KCM 1", "kcm1", () => ops.activateForm("kcm1")), F("KCM 2", "kcm2", () => ops.activateForm("kcm2")), F("Sage + KCM 2", "sagekcm", () => ops.activateForm("sagekcm")), F("Six Paths Sage", "so6p", () => ops.activateForm("so6p")), F("Baryon", "baryon", () => ops.activateForm("baryon")))); }));
    return out;
  };
  V.powers_marks = () => {
    const m = W.__SL2marks, L = P();
    if(!m || !m.REGISTRY) return [card("Mystic Marks", muted("The marks module is still loading (or failed to load). Try again in a moment."), row(btn("↻ Refresh", () => "", "", { id: "adMkRefresh" })))];
    return [safe("Mystic Marks", () => {
      const eq = m.equipped(L), S = (m.api && m.api.S) || {};
      const rows = m.REGISTRY.filter(r => r.listed !== false || r.owner).map(r => { const d = m.isDiscovered(r.id, L), cd = Math.ceil((m.cooldownLeft(r.id, L) || 0) / 1000);
        return el("div", { class: "adJ", "data-mark": r.id }, el("div", { class: "t" }, el("b", {}, `${r.glyph || ""} ${r.fullName || r.name}`), el("span", { class: "pill" }, r.rarity || ""), r.owner ? el("span", { class: "pill" }, "owner only") : null,
            el("span", { class: "muted" }, d ? (eq === r.id ? " equipped" : " discovered") : " not discovered"), cd > 0 ? el("span", { class: "muted" }, ` · cooldown ${cd}s`) : null),
          row(d ? btn(eq === r.id ? "Unequip" : "Equip", () => { m.equip(eq === r.id ? null : r.id); return eq === r.id ? "Mark unequipped" : `${r.name} equipped`; }, "", { "data-mkeq": r.id }) : muted(r.owner ? "Unlock the owner panel to use it." : "Players discover it in the world (the save is signed, the panel does not fake it)."))); });
      return card("Mystic Marks", muted(`State: ${S.phase || "idle"}${S.activeId ? " · " + S.activeId : ""}. Kurogami 黒神 exists only while this owner session is unlocked.`),
        row(btn("Activate / release equipped mark", () => { const ok = m.toggle("owner"); return ok ? "Mark toggled" : "Mark not ready (" + (W.__SL2markMsg || "cooldown") + ")"; }, "primary", { id: "adMkToggle" }),
          btn("Force release", () => { m.deactivate("manual"); return "Mark released"; }, "", { id: "adMkOff" })), ...rows);
    })];
  };
  V.powers_clans = () => {
    const x = X(), L = P(), out = [];
    out.push(safe("Clan roll", () => { const f = ops.forcedRoll(), pre = el("pre", { class: "adLog", id: "adOddsOut" }, "");
      return card("Clan roll (owner)", muted(`Force the next roll (new character or reroll) for testing. ${f ? "Next roll: " + ((x.CLANS[f] || {}).name || f) : "Next roll: random"}`),
        el("div", { class: "adChips" }, el("button", { class: "chip" + (f ? "" : " on"), "data-force": "off", onclick: act(() => ops.forceRoll("off")) }, "Random"),
          ...(x.ROLL || []).filter(c => !x.clanWorld || x.clanWorld(c.id) !== "bleach").filter((c, i, a) => a.findIndex(o => o.id === c.id) === i)
            .map(c => el("button", { class: "chip" + (f === c.id ? " on" : ""), "data-force": c.id, onclick: act(() => ops.forceRoll(c.id)) }, (x.CLANS[c.id] || {}).name || c.id))),
        row(el("button", { class: "btn small", id: "adOdds", onclick: () => { try{ pre.textContent = ops.rollOdds(2e5); }catch(e){ say(e.message, true); } } }, "Simulate 200,000 rolls"), btn("+3 Clan Spins", () => ops.giveSpins(3), "", { id: "adSpins" })), pre); }));
    out.push(safe("Ryukami", () => { const n = smallIn("adCelStep", (L.cel && L.cel.step) || 0, 0, 6);
      return card("Ryukami (Celestial) powers", muted(`Celestial path ${(L.cel && L.cel.step) || 0}/6 · ${L.clan === "celestial" ? "Ryukami clan" : "not Ryukami (grant also works on any clan)"}`),
        row(btn("☀ Grant all Ryukami powers", () => ops.celGrant(), "primary", { id: "adCelGrant" }), n, btn("Set path step", () => ops.celStep(n.value), "", { id: "adCelStepSet" }), btn("Ascend now", () => ops.celGod(), "danger", { id: "adCelGod" }))); }));
    out.push(safe("Clan pack", () => { const box = el("div", { id: "adClanPack" }); try{ x.clanPack(SL, box, ops); }catch(e){ box.append(el("p", { class: "ownErr" }, "Clan pack tools failed: " + e.message)); } return card("Clan pack tools", box); }));
    return out;
  };

  /* ===== Server ===== */
  async function fetchJson(url, body, ms = 8000){
    const ac = typeof AbortController === "function" ? new AbortController() : null, to = ac && setTimeout(() => ac.abort(), ms);
    try{
      const r = await fetch(url, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: ac && ac.signal } : { cache: "no-store", signal: ac && ac.signal });
      let j; try{ j = await r.json(); }catch(e){ j = { error: r.ok ? "the answer was not JSON" : "server error " + r.status, notJson: true }; }
      if(!j || typeof j !== "object") j = { value: j };
      j.http = r.status; if(!j.status || typeof j.status !== "object") j.status = r.status; if(!r.ok && !j.error) j.error = "server error " + r.status; /* up69 */
      return j;
    }catch(e){ return { error: "No connection to the server", status: 0, http: 0, offline: true }; }
    finally{ to && clearTimeout(to); }
  }
  async function probe(force){
    if(!force && net.api !== null && net.mp !== null) return;
    const [a, m, st] = await Promise.all([fetchJson("/api/status?x=" + Date.now(), null, 5000), fetchJson(mpUrl() + "/", null, 5000), fetchJson(mpUrl() + "/mp/stats", null, 5000)]);
    net.api = !a.error && !a.notJson && ("epoch" in a || "shutdown" in a || "mobileLock" in a); net.apiData = net.api ? a : a;
    net.mp = !m.error || !st.error; net.mpData = { root: m, stats: st };
  }
  const ctlState = s => !s || typeof s !== "object" ? "Now: unknown (server not reached)" : "Now: " + (s.shutdown ? "⛔ shut down" + (s.until ? " until " + new Date(s.until + Date.now() - (s.now || Date.now())).toLocaleTimeString() : " until you reopen it") + (s.message ? ` · \"${s.message}\"` : "") : "✅ open") + " · you " + (s.ownerPlay === false ? "are blocked too" : "can still play during a shutdown") + " · mobile " + (s.mobileLock === true ? "🔒 locked" : "open"); /* up69 */
  const apiErr = j => j.error === "unknown action" || j.error === "Unknown admin action" ? "The live server is an older version that does not know this button yet. Deploy up63/srv/worker.js (or newer), then try again." : j.error === "token required" ? "The server now wants a sign-in token: type the server owner code again in Server → Status & server code." : j.expired ? "Your server sign-in expired: type the server owner code again in Server → Status & server code." : j.error === "locked" ? `The server says: too many tries, wait ${j.wait}s.` : j.error === "wrong code" ? `The server did not accept the server owner code${j.left != null ? ` (${j.left} tries left)` : ""}.` : j.error || "The server did not answer";
  async function apiAdmin(action, extra = {}){
    const code = serverCode();
    if(!code) return { error: "Set the server owner code first (Server → Status & server code)." };
    const a = auth(), body = a ? a.withAuth({ code, action, ...extra }, action) : { code, action, ...extra };
    const j = await fetchJson("/api/admin", body);
    if(j.notJson || j.http === 404) j.error = "needs server: this copy of the game is not on the Tab site, so /api/admin does not exist here";
    return j;
  }
  const serverDep = (name, fn) => safe(name, () => { const box = el("div", {}, muted("Loading…")); Promise.resolve().then(fn).then(n => { clear(box); n && box.append(n); }).catch(e => { clear(box).append(el("p", { class: "ownErr" }, name + " could not load: " + (e && e.message || e))); }); return box; });
  const apiCard = (title, build) => serverDep(title, async () => { await probe(); const c = card(title); if(net.api === false){ c.querySelector("h3").append(need()); c.append(muted("This needs the game's site API (/api), which only exists when the game runs on the Tab site. Here every button below would fail, so they are off.")); }
    build(c, net.api !== false); return c; });

  V.server_status = () => {
    const a = auth(), out = [];
    out.push(safe("Server owner code", () => {
      const cur = serverCode(), inp = el("input", { type: "password", id: "adSrvCode", placeholder: cur ? "•••• set (type to replace)" : "Server owner code", autocomplete: "off" }), rem = el("input", { type: "checkbox", id: "adSrvRem", checked: !!(a && a.serverCodeRemembered()) });
      inp.addEventListener("keydown", stop);
      return card("Server owner code", muted("Your panel password unlocks this panel on this device. The game's servers (the Tab site /api and the multiplayer server) still check their own owner code, the one they were set up with. Type that code here once so the server buttons, Multiplayer, Events, Keshav and your 👑 crown keep working. It is kept only in this browser."),
        row(inp, el("label", { class: "adRem" }, rem, " Remember on this device"), btn("Save", () => { if(!inp.value.trim() && !cur) throw new Error("Type the server owner code"); a.setServerCode(inp.value.trim() || cur, rem.checked); return "Server owner code saved for this " + (rem.checked ? "device" : "session"); }, "primary", { id: "adSrvSave" }),
          btn("Forget", () => { a.setServerCode("", false); return "Server owner code forgotten"; }, "", { id: "adSrvForget" })),
        muted(cur ? `Server code: set${a && a.serverCodeRemembered() ? " (remembered on this device)" : " (this session only)"}.` : "Server code: not set."));
    }));
    out.push(serverDep("Live status", async () => {
      await probe(true);
      const ad = net.apiData || {}, mr = (net.mpData || {}).root || {}, ms = (net.mpData || {}).stats || {};
      return card("Live status", kv(
        ["Game server", net.mp ? `🟢 ${mpUrl().replace("https://", "")} · ${mr.game || "Shinobi Legacy"} · ${+(ms.online ?? mr.online) || 0} online` : el("span", {}, `🔴 ${mpUrl().replace("https://", "")} not reachable`)],
        ["Site API (/api)", net.api ? `🟢 ${ad.shutdown ? "game DOWN" + (ad.until ? " until " + new Date(ad.until).toLocaleTimeString() : "") : "game open"} · mobile ${ad.mobileLock !== false ? "locked" : "open"} · build ${ad.build || "?"}` : el("span", {}, "not on this host", need())],
        ["Disabled clans", net.api ? ((ad.disabledClans || []).join(", ") || "none") : "—"],
        ["Luck", net.api && ad.luck ? `×${ad.luck.mult}${ad.luck.until ? " until " + new Date(ad.luck.until).toLocaleTimeString() : ""}` : "—"],
        ["This page", `${location.host || "local file"} · build ${W.SL_BUILD || "?"}`]),
        row(btn("↻ Refresh", () => { net.api = net.mp = null; return "Refreshing…"; }, "", { id: "adSrvRefresh" })));
    }));
    return out;
  };
  V.server_launch = () => { const L = W.SLStoryLaunch; if (L && L.ownerCards) { try { return L.ownerCards({ apiCard, el, row, muted, confirmBox, apiAdmin, apiErr, numIn, stop, ops, kv, card }); } catch (e) { return [card("Story Launch", muted("Story Launch could not load: " + (e && e.message || e)))]; } } return [card("Story Launch", muted("story_launch.js is not loaded on this page."))]; };
  V.server_control = () => [
    apiCard("Every player (site API)", (c, on) => {
      const msg = el("div", { class: "adMsg", id: "adCtlMsg" }), mins = numIn({ id: "ownMins", min: "0", placeholder: "minutes (blank = until I reopen)" }), txt = el("input", { type: "text", id: "ownText", maxlength: "140", placeholder: "message players see (optional)" });
      txt.addEventListener("keydown", stop);
      const st = el("p", { class: "muted", id: "adCtlState" }, ctlState(net.apiData)); /* up69 */
      const run = async (action, extra, ok) => { msg.textContent = "Working…"; const j = await apiAdmin(action, extra); msg.textContent = j.ok ? ok(j) : apiErr(j); if(j.ok && j.status && typeof j.status === "object"){ net.apiData = j.status; st.textContent = ctlState(j.status); } j.ok && ops.log && ops.log(action, Object.values(extra || {})); };
      c.append(st, row(mins, txt),
        row(el("button", { class: "btn small danger", id: "ownDown", disabled: !on, onclick: () => confirmBox(Number(mins.value) > 0 ? `Shut the game down for everyone for ${Number(mins.value)} min?` : "Shut the game down for everyone until you reopen it?", () => { run("shutdown", { minutes: Number(mins.value) > 0 ? Number(mins.value) : 0, message: txt.value }, () => "⛔ Game is shut down for everyone."); return ""; }) }, "⛔ Shut down"),
          el("button", { class: "btn small primary", id: "ownOpen", disabled: !on, onclick: () => run("open", {}, () => "✅ Game is open again.") }, "✅ Reopen now")),
        row(el("button", { class: "btn small", id: "adOwnPlayOn", disabled: !on, onclick: () => run("owner_play", { on: true }, () => "👑 You can keep playing while the game is shut down.") }, "👑 Let me play during a shutdown"),
          el("button", { class: "btn small", id: "adOwnPlayOff", disabled: !on, onclick: () => run("owner_play", { on: false }, () => "🔒 A shutdown now blocks your multiplayer too (full lock).") }, "🔒 Block me too")), /* up69 */
        row(el("button", { class: "btn small danger", id: "adMobLock", disabled: !on, onclick: () => run("mobile_lock", {}, () => "🔒 Phones and tablets now see the \"mobile unavailable\" screen. Your panel password still gets you in.") }, "🔒 Lock mobile"),
          el("button", { class: "btn small primary", id: "adMobUnlock", disabled: !on, onclick: () => run("mobile_unlock", {}, () => "🔓 Mobile players can play again.") }, "🔓 Unlock mobile")),
        row(el("button", { class: "btn small danger", id: "adResetAll", disabled: !on, onclick: () => confirmBox("Reset EVERY player's save slots? Everyone starts fresh. This cannot be undone.", () => {
          const code = serverCode(); if(!code) throw new Error("Set the server owner code first");
          msg.textContent = "Working…"; X().md().resetEveryone(code).then(r => { msg.textContent = r.ok ? "✅ Reset done. Reloading…" : r.error; }).catch(e => { msg.textContent = "Reset failed: " + e.message; }); return ""; }) }, "♻ Reset everyone's slots")),
        msg);
    })
  ];
  V.server_clans = () => [
    apiCard("Clans on the roll wheel", (c, on) => {
      const x = X(), msg = el("div", { class: "adMsg", id: "adClanMsg" }), grid = el("div", { class: "adClanGrid", id: "adClans", style: { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: "6px", margin: "6px 0" } });
      let off = new Set((net.apiData && net.apiData.disabledClans) || []);
      const ids = [...new Set((x.ROLL || []).map(c => c.id))];
      const draw = () => { clear(grid); for(const id of ids){ const cl = x.CLANS[id]; if(!cl) continue; const isOn = !off.has(id);
        grid.append(el("button", { class: "btn small", "data-clan-toggle": id, disabled: !on, "aria-pressed": String(isOn), onclick: () => flip(id, !isOn), style: { background: isOn ? "#173322" : "#3a1414", border: "1px solid " + (isOn ? "#3fbf6a" : "#a33"), color: "#f2f2f2" } }, cl.name, " · ", el("b", {}, isOn ? "ON" : "OFF"))); } };
      const flip = async (id, v) => { msg.textContent = "Working…"; const j = await apiAdmin("clans", { id, on: v });
        if(!j.ok){ msg.textContent = apiErr(j); return; }
        off = new Set((j.status && j.status.disabledClans) || []); try{ (await x.clanOff()).setClanOff([...off]); }catch(e){}
        ops.log && ops.log("clan" + (v ? "On" : "Off"), [id]); draw(); msg.textContent = v ? `✅ ${x.CLANS[id].name} is back on the wheel.` : `⛔ ${x.CLANS[id].name} is off the wheel for everyone (players who have it keep it).`; };
      draw(); c.append(muted("OFF takes a clan out of every player's clan roll and pauses its quest line. ON puts it back with progress intact."), grid, msg);
    }),
    apiCard("Tournaments", (c, on) => {
      const stateEl = el("div", { class: "adKv", id: "adTnState" }, el("b", {}, "Tournament"), "checking…"), msg = el("div", { class: "adMsg", id: "adTnMsg" });
      const mins = smallIn("adTnMins", 2, 1, 60), every = smallIn("adTnEvery", 2, 1, 48);
      const show = t => { clear(stateEl); if(!t || t.none){ stateEl.append(el("b", {}, "Tournament"), "none scheduled"); return; }
        stateEl.append(el("b", {}, "Tournament"), `${t.status} · starts ${new Date(t.startAt).toLocaleTimeString()} · ${(t.entrants || []).length}/${t.size}`, el("b", {}, "Schedule"), t.cfg ? t.cfg.on ? `every ${t.cfg.every} h` : "off" : "?"); };
      const run = async (action, extra = {}) => { msg.textContent = "Working…"; const j = await apiAdmin(action, extra); if(j.ok){ ops.log && ops.log(action, Object.values(extra)); show(j.t); msg.textContent = "✅ Done"; } else msg.textContent = apiErr(j); };
      if(on) fetchJson("/api/tourney?x=" + Date.now()).then(j => j.error ? (clear(stateEl), stateEl.append(el("b", {}, "Tournament"), "server offline")) : show(j.t));
      c.append(stateEl, row(mins, el("button", { class: "btn small primary", id: "adTnStart", disabled: !on, onclick: () => run("t_start", { minutes: Number(mins.value) }) }, "⚔ Start one (sign-ups for N min)"),
        el("button", { class: "btn small danger", id: "adTnCancel", disabled: !on, onclick: () => run("t_cancel") }, "Cancel current")),
        row(every, el("button", { class: "btn small", id: "adTnSched", disabled: !on, onclick: () => run("t_schedule", { every: Number(every.value), on: true }) }, "Auto-schedule every N hours"),
          el("button", { class: "btn small", id: "adTnOff", disabled: !on, onclick: () => run("t_schedule", { every: Number(every.value), on: false }) }, "Schedule off"),
          el("button", { class: "btn small", id: "adTnHof", disabled: !on, onclick: () => confirmBox("Clear the hall of champions?", () => { run("t_hof_clear"); return ""; }) }, "Clear hall of champions")), msg);
    })
  ];
  const banCard = () => safe("Bans", () => { /* up69: /mp/admin ban + unban had no button */
    const msg = el("div", { class: "adMsg", id: "adBanMsg" }), list = el("div", { id: "adBanList" }), mins = numIn({ id: "adBanMins", min: "0", placeholder: "minutes (blank = forever)" }), why = el("input", { type: "text", id: "adBanWhy", maxlength: "80", placeholder: "reason (optional)" });
    why.addEventListener("keydown", stop);
    const call = async (op, extra = {}) => { const code = serverCode(); if(!code) return { error: "Set the server owner code first (Server → Status & server code)." }; return fetchJson(mpUrl() + "/mp/admin", { ownerCode: code, op, ...extra }); };
    const go = async (op, extra, ok) => { msg.textContent = "Working…"; const j = await call(op, extra); if(!j.ok){ msg.textContent = apiErr(j); return; } ops.log && ops.log(op, Object.values(extra)); msg.textContent = ok; draw(); };
    const draw = async () => { clear(list).append(muted("Loading…")); const j = await call("online"); clear(list); if(!j.ok){ list.append(muted(apiErr(j))); return; }
      const ps = (j.players || []).filter(p => !p.owner), bans = j.bans || {};
      list.append(el("b", {}, "Online players")); if(!ps.length) list.append(muted("Nobody else is online."));
      for(const p of ps) list.append(row(el("span", {}, `${p.name} · ${p.village || "?"} · Lv ${p.lvl}`), el("button", { class: "btn small danger", "data-ban": p.id, onclick: () => confirmBox(`Ban ${p.name}${Number(mins.value) > 0 ? " for " + Number(mins.value) + " min" : ""}?`, () => { go("ban", { target: p.id, minutes: Number(mins.value) > 0 ? Number(mins.value) : 0, reason: why.value }, `⛔ ${p.name} is banned.`); return ""; }) }, "Ban")));
      list.append(el("b", {}, "Banned")); const keys = Object.keys(bans); if(!keys.length) list.append(muted("No bans."));
      for(const k of keys){ const b = bans[k] || {}; list.append(row(el("span", {}, `${b.name || k} · ${b.until ? "until " + new Date(b.until).toLocaleString() : "forever"}${b.reason ? " · " + b.reason : ""}`), el("button", { class: "btn small", "data-unban": k, onclick: () => go("unban", { key: k }, `✅ ${b.name || k} is unbanned.`) }, "Unban"))); } };
    draw();
    return card("⛔ Ban / unban players", muted("A ban stops that device's moves, chat and leaderboard entry on the multiplayer server. Owners are not listed."), row(mins, why, btn("↻ Refresh", () => { draw(); return "Refreshing…"; }, "", { id: "adBanRefresh" })), list, msg); });
  const codeHint = () => serverCode() ? null : el("p", { class: "ownErr" }, "Set the server owner code first (Server → Status & server code).");
  V.server_mp = () => [serverDep("Multiplayer", async () => { const box = el("div", { id: "adMpBox" }); const hint = codeHint(); hint && box.append(hint);
    try{ const m = await X().mp(); m.adminView(box, serverCode); }catch(e){ box.append(card("Multiplayer", muted("The multiplayer tools could not load. Check the connection."))); } return box; }), banCard()]; /* up69 */
  V.server_events = () => [safe("Events", () => { const box = el("div", { id: "adEvBox" }); const hint = codeHint(); hint && box.append(hint); X().events(SL, box, serverCode); return box; })];
  V.server_keshav = () => [serverDep("Keshav", async () => { await probe(); const c = card("KESHAV · LIMITED ADMIN"); if(net.api === false){ c.querySelector("h3").append(need()); c.append(muted("Keshav's permissions live on the site API (/api), which only exists on the Tab site.")); return c; }
    const hint = codeHint(); if(hint){ c.append(hint); return c; }
    const md = await X().md(); c.append(muted("Keshav opens Menu → Staff and types his own code. Everything here is saved on the game's server."), md.kaOwnerBox(serverCode)); return c; })];
  const codesView = m => [serverDep("Reward Codes", async () => { const box = el("div", { id: "adCodes" }); try{ const M = await import(new URL("codes_owner.js?v=up73", import.meta.url).href); M.view(box, m, { card, say, apiAdmin, apiErr, el, goSub: k => { sub.codes = k; render(); } }); }catch(e){ box.append(card("🎁 Reward Codes", muted("The reward code tools could not load (offline)."))); } return box; })]; /* up73 */
  V.codes_manage = () => codesView("manage"); V.codes_history = () => codesView("history"); V.codes_log = () => codesView("log");
  V.server_luck = () => [serverDep("Luck", async () => { const box = el("div", { id: "adLuck" }); try{ const L = await X().luck(); L.view(box, { card, chips, btn, say, render, apiAdmin, apiErr, ops, F: X().LUCKF }); /* up69 */ }catch(e){ box.append(card("🍀 Luck", muted("The luck tools could not load (offline)."))); } return box; })];
  V.server_testers = () => {
    const x = X(), cur = W.SL_BLEACH_OPEN;
    return [safe("Testers", () => card("Bleach world (Soul Society) lock", muted(`index.html sets SL_BLEACH_OPEN = ${JSON.stringify(cur)}. "testers" opens it for the owner (unlocked panel) and test servers. The chips below change it for this browser tab only, for testing; reload puts the index.html value back. The real switch for everyone is SL_BLEACH_OPEN in index.html.`),
      chips([["false", "Locked for everyone"], ["testers", "Owner + testers"], ["true", "Open for everyone"]], String(cur), v => { W.SL_BLEACH_OPEN = v === "true" ? true : v === "false" ? false : "testers"; return "Bleach flag for this tab: " + v; }, "data-bleach"),
      muted("Right now Soul Society is " + (typeof x.bleachLocked === "function" ? (x.bleachLocked() ? "LOCKED" : "OPEN") : "unknown") + " for you."),
      kv(["Game server", mpUrl()], ["Test server", /testserver/.test(mpUrl()) ? "yes (pubtest host)" : "no (live)"]),
      muted("Forcing the next clan roll for testers is in Powers → Clan tools.")))];
  };

  /* ===== Debug ===== */
  function runCmd(cmd){
    const s = String(cmd || "").trim(); if(!s) return null;
    hist.push(s); hi = hist.length; lines.push("> " + s);
    let r = null;
    try{
      r = X().cmd(ops, s);
      if(r && r.confirm){ lines.push("? " + r.confirm + " (confirm in the dialog)"); confirmBox(r.confirm, () => { const o = r.run(); lines.push(String(o)); const lg = $("#adLog"); lg && (lg.textContent = lines.join("\n")); return o; }); }
      else { const o = String((r && r.out) || "done"); lines.push(o); say(o.split("\n")[0]); }
    }catch(e){ lines.push("✖ " + e.message); say(e.message, true); }
    while(lines.length > 200) lines.shift();
    return r;
  }
  V.debug_console = () => {
    const log = el("pre", { class: "adLog", id: "adLog", "aria-live": "polite" }, lines.join("\n") || "Type /help for every command."), cmd = el("input", { type: "text", id: "adCmd", placeholder: "/command  (try /help)", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Command" });
    const go = () => { const v = cmd.value; cmd.value = ""; runCmd(v); log.textContent = lines.join("\n"); log.scrollTop = log.scrollHeight; cmd.focus && cmd.focus(); };
    cmd.addEventListener("keydown", e => { e.stopPropagation(); if(e.key === "Enter") go(); if(e.key === "ArrowUp" && hist.length){ hi = Math.max(0, hi - 1); cmd.value = hist[hi] || ""; e.preventDefault(); } if(e.key === "ArrowDown"){ hi = Math.min(hist.length, hi + 1); cmd.value = hist[hi] || ""; } if(e.key === "Escape") close(); });
    return [card("Command console", log, row(cmd, el("button", { class: "btn small primary", id: "adRun", onclick: go }, "Run")),
      el("div", { class: "adChips" }, ["/help", "/godmode", "/giverin", "/rinstage 4", "/divineorigin on", "/setlevel 50", "/givesharingan 3", "/giverinnegan", "/givetailedbeast ninetails", "/givesagemode", "/giveitem samehada", "/spawnnpc rogue 5", "/teleport shrine", "/unlockall"]
        .map(c => el("button", { class: "chip", onclick: () => { cmd.value = c; cmd.focus && cmd.focus(); } }, c))),
      playing() ? null : muted("Most commands need a loaded shinobi."))];
  };
  V.debug_log = () => [safe("Action log", () => { const lg = (ops.readLog ? ops.readLog() : []).slice(-40).reverse();
    return card("Admin action log (this device, last 200 kept)", el("pre", { class: "adLog", id: "adActLog" }, lg.length ? lg.map(e => `${new Date(e.t).toLocaleString()}  ${e.ok ? "✓" : "✖"} ${e.op}(${(e.a || []).join(", ")})  ${e.r}`).join("\n") : "Nothing logged yet."),
      row(el("button", { class: "btn small danger", id: "adClearLog", onclick: () => confirmBox("Clear the admin action log?", () => ops.clearLog()) }, "Clear log"))); })];
  V.debug_saves = () => [safe("Saves", () => {
    const slots = SLOT_KEYS.map((k, i) => { let p = null; try{ p = JSON.parse(localStorage.getItem(k) || "null"); }catch(e){}
      return row(el("b", {}, `Slot ${i + 1}`), p ? `${p.name || "?"} · Lv ${p.level || "?"}` : el("span", { class: "muted" }, "empty"),
        el("button", { class: "btn small danger", "data-delslot": i, disabled: !p, onclick: () => confirmBox(`Delete slot ${i + 1}${p ? " (" + p.name + ")" : ""} on this device? This cannot be undone.`, () => { localStorage.removeItem(k); return `Slot ${i + 1} deleted on this device`; }) }, "🗑 Delete")); });
    return card("Save slots on this device", muted("Only the slot you pick is deleted, and only after you confirm. Nothing here touches other players."),
      ...slots, row(btn("💾 Save now", () => { if(!playing()) throw new Error("No shinobi loaded"); return ops.save(true) ? "Saved to this device" : "Could not save"; }, "primary", { id: "adSave2" })));
  })];
  V.debug_security = () => {
    const a = auth();
    return [safe("Security", () => { const t = a ? a.tries() : {};
      return card("Owner access on this device", kv(["Panel", isUnlocked() ? "unlocked" : "locked"], ["Remembered on this device", a && a.remembered() ? "yes" : "no (this browser session only)"], ["Wrong tries", `${t.failed || 0} (locks after 5)`]),
        row(a && a.remembered() ? btn("Forget this device", () => { a.forgetDevice(); return "This device will ask for the password next session"; }, "", { id: "adForget" }) : null,
          btn("🔒 Lock panel now", () => { lockAll(); return "Locked"; }, "danger", { id: "adLock" })),
        muted("The password is checked in this browser against a salted, stretched hash; it is never stored. Honest limit: on a public static site anyone who edits the code in their own browser can skip a client check. It keeps players out of the panel; server actions are checked by the servers.")); }),
    safe("Future server key", () => { const k = a && a.serverKey(); const out = el("code", { id: "adSrvKey" }, k ? k.slice(0, 6) + "…" : "unlock first");
      return card("Server proof key (for a future server login)", muted("Not used by today's servers. When the server learns to check owner proofs, paste this key into its settings once; the panel will then send a signed proof instead of a plaintext code."),
        row(out, btn("Show", () => { out.textContent = k || "unlock first"; return ""; }, "", { id: "adSrvKeyShow" }))); }),
    safe("Panel check", () => { const res = el("pre", { class: "adLog", id: "adSelfTest" }, "");
      return card("Panel self-check", muted("Renders every tab off-screen and lists any section that fails."), row(el("button", { class: "btn small", id: "adSelf", onclick: () => { res.textContent = selfTest().join("\n"); } }, "Run check")), res); })];
  };

  function selfTest(){
    const out = [], keepT = tab, keepS = { ...sub };
    for(const [t] of TABS) for(const [s] of SUBS[t]){
      if(NEED_PLAYER.has(t) && !playing()){ out.push(`${t}/${s}: skipped (no shinobi loaded)`); continue; }
      if(t === "server" && s !== "status" && s !== "testers"){ out.push(`${t}/${s}: needs the network, not run`); continue; }
      try{ const host = document.createElement("div"); const nodes = (V[t + "_" + s] || (() => []))(); [].concat(nodes).forEach(n => n && host.append(n));
        const errs = [...(host.querySelectorAll ? host.querySelectorAll(".ownErr") : [])].length; out.push(`${t}/${s}: ${errs ? errs + " section(s) failed" : "ok"}`); }
      catch(e){ out.push(`${t}/${s}: FAILED ${e.message}`); }
    }
    tab = keepT; Object.assign(sub, keepS); return out;
  }

  /* ---------------- shell ---------------- */
  function build(){
    if(!$("#ownCss")){ const s = el("style", { id: "ownCss" }); s.textContent = CSS; (document.head || document.body).append(s); }
    const nav = el("nav", { class: "adTabs", role: "tablist" });
    for(const [k, l, ic] of TABS) nav.append(el("button", { role: "tab", "data-adtab": k, "aria-label": l, onclick: () => { tab = k; sfx("ui"); render(); } }, el("span", { class: "ic" }, ic), el("span", { class: "lb" }, l)));
    body = el("div", { class: "adBody" });
    statusEl = el("div", { class: "adStatus", role: "status", "aria-live": "polite" }, "Changes apply instantly and save to this device.");
    root = el("section", { id: "adminPanel", class: "adPanel", "aria-label": "Owner panel" },
      el("header", {}, el("div", { class: "adLogo" }, el("span", { class: "k" }, "影"), el("div", {}, el("b", {}, "SHINOBI LEGACY"), el("small", {}, "Owner Panel"))),
        el("div", { class: "adHead" }, el("button", { class: "btn small primary", id: "adSave", onclick: () => { try{ say(playing() && ops.save(true) ? "Saved to this device" : "Nothing to save", !playing()); }catch(e){ say(e.message, true); } } }, "💾 Save"),
          el("button", { class: "x", id: "adClose", "aria-label": "Close owner panel", onclick: () => close() }, "×"))),
      nav, body, statusEl);
    root.addEventListener("keydown", e => { if(e.key === "Escape"){ close(); e.stopPropagation(); } });
    ($("#ui") || document.body).append(root);
  }
  function render(){
    if(!root || !body) return;
    if(!isUnlocked()){ close(); return; }
    if(NEED_PLAYER.has(tab) && !playing() && tab === "player" && !render.picked) tab = "server";
    root.querySelectorAll(".adTabs button").forEach(b => { const on = b.dataset ? b.dataset.adtab === tab : b.getAttribute("data-adtab") === tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
    const keep = body.scrollTop; clear(body);
    const subs = SUBS[tab] || [];
    if(subs.length > 1) body.append(el("div", { class: "ownSub", role: "tablist" }, subs.map(([k, l]) => el("button", { class: "chip" + (sub[tab] === k ? " on" : ""), "data-adsub": `${tab}:${k}`, onclick: () => { sub[tab] = k; sfx("ui"); render(); } }, l))));
    if(NEED_PLAYER.has(tab) && !playing()){ body.append(card("No shinobi loaded", el("p", {}, "Press Play (or create a character), then open this panel again with ` or the ⚡ Admin button. Server and Debug work from the main menu."))); return; }
    const fn = V[tab + "_" + sub[tab]];
    let nodes = [];
    try{ nodes = fn ? fn() : []; }catch(e){ console.warn("owner panel tab", tab, e); nodes = [card("This tab could not load", el("p", { class: "ownErr" }, String(e && e.message || e)))]; }
    [].concat(nodes).forEach(n => n && body.append(n));
    body.scrollTop = keep;
  }
  function open(t){
    try{
      if(!isUnlocked()){ prompt(); return; }
      if(t){ const [a, b] = String(t).split(":"); if(SUBS[a]){ tab = a; render.picked = true; if(b && SUBS[a].some(s => s[0] === b)) sub[a] = b; } else if(t === "luck" || t === "events" || t === "keshav" || t === "online"){ tab = "server"; sub.server = t === "online" ? "mp" : t; render.picked = true; } }
      const gm = $("#gameMenu.show"); gm && gm.close && gm.close();
      const sm = $("#shopModal"); sm && sm.close && sm.close();
      root || build();
      root.classList.add("show"); inputOff(); attach(); render(); sfx("ui");
    }catch(e){ console.warn("owner panel open", e); toast("The owner panel hit an error: " + (e && e.message || e), "warn"); }
  }
  function close(){
    if(!root || !root.classList.contains("show")) return;
    root.classList.remove("show"); inputBack();
    try{ playing() && ops.save(true); }catch(e){}
  }
  const isOpen = () => !!(root && root.classList.contains("show"));

  /* ---------------- gate ---------------- */
  function prompt(){
    if($("#adminGate")) return;
    if(isUnlocked()){ open(); return; }
    const gm = $("#gameMenu.show"); gm && gm.close && gm.close();
    const a = auth();
    const inp = el("input", { type: "password", id: "adminCode", autocomplete: "current-password", autocapitalize: "off", autocorrect: "off", spellcheck: "false", maxlength: "64", "aria-label": "Owner password" });
    const msg = el("p", { class: "adMsg", role: "status" }, a ? " " : "The login could not load. Check the connection and try again.");
    const rem = el("input", { type: "checkbox", id: "adminRemember" });
    const go = el("button", { class: "btn primary", id: "adminSubmit", onclick: () => submit() }, "Unlock");
    const g = el("div", { id: "adminGate", class: "adGate", role: "dialog", "aria-label": "Owner access" }, el("div", { class: "adGateCard" }, el("div", { class: "adSeal" }, "封"), el("h2", {}, "Owner access"),
      el("p", { class: "muted" }, "Enter the owner password."), inp, el("label", { class: "adRem" }, rem, " Remember this device"), msg,
      el("div", { class: "row" }, el("button", { class: "btn", id: "adminCancel", onclick: () => done() }, "Cancel"), go)));
    const done = () => { clearTimeout(gateT); g.remove(); gate = null; inputBack(); };
    const tick = () => { clearTimeout(gateT); if(!g.isConnected || !a) return; const w = a.waitLeft(); if(w > 0){ msg.textContent = `Too many tries. Wait ${Math.ceil(w / 1000)}s.`; inp.disabled = go.disabled = true; gateT = setTimeout(tick, 1000); } else if(inp.disabled){ inp.disabled = go.disabled = false; msg.textContent = " "; } };
    const submit = async () => {
      if(!a || inp.disabled) return;
      if(!inp.value.trim()){ msg.textContent = "Type the owner password."; return; }
      inp.disabled = go.disabled = true; msg.textContent = "Checking…";
      const pw = inp.value; inp.value = "";
      let r; try{ r = await a.login(pw, rem.checked); }catch(e){ r = { ok: false, msg: "Could not check the password." }; }
      if(!g.isConnected) return;
      inp.disabled = go.disabled = false;
      if(r.ok){ sfx("levelup"); done(); attach(); open(); return; }
      sfx("error"); msg.textContent = r.msg || "Wrong password.";
      const c = g.querySelector(".adGateCard"); c && (c.classList.remove("shake"), void c.offsetWidth, c.classList.add("shake"));
      if(r.locked) tick(); else inp.focus && inp.focus();
    };
    inp.addEventListener("keydown", e => { if(e.key === "Enter") submit(); if(e.key === "Escape") done(); e.stopPropagation(); });
    g.addEventListener("keydown", e => { if(e.key === "Escape") done(); e.stopPropagation(); });
    ($("#ui") || document.body).append(g); gate = g; inputOff(); tick();
    setTimeout(() => { inp.focus && inp.focus(); }, 30);
  }

  /* ---------------- HUD buttons + minimap teleport ---------------- */
  function mmClick(e){
    const L = SL.profile; if(!isUnlocked() || !L || !L.admMinimapTp || !SL.game || !SL.game.player) return;
    const c = e.currentTarget, r = c.getBoundingClientRect(), w = c.width, k = w / r.width, dx = (e.clientX - r.left) * k - w / 2, dy = (e.clientY - r.top) * k - w / 2;
    const yaw = SL.game.cam.yaw, s = (SL.hud && SL.hud.mmScale) || 1.6, p = SL.game.player;
    act(() => ops.teleport({ x: p.pos.x + (dx * Math.cos(yaw) + dy * Math.sin(yaw)) / s, z: p.pos.z + (-dx * Math.sin(yaw) + dy * Math.cos(yaw)) / s }), false)();
  }
  function attach(){
    try{
      if(!isUnlocked()){ document.querySelectorAll(".adHudBtn").forEach(b => b.remove()); return; }
      for(const s of [".hudBtns", ".tmenu"]){ const h = $(s); h && !h.querySelector(".adHudBtn") && h.append(el("button", { class: "adHudBtn", onclick: () => open() }, "⚡ Admin")); }
      const mm = $("#minimap"); if(mm && !mm.dataset.adm){ mm.dataset.adm = "1"; mm.addEventListener("click", mmClick); }
      mm && SL.profile && mm.classList.toggle("adTp", !!SL.profile.admMinimapTp);
    }catch(e){}
  }
  function lockAll(){ const a = auth(); a && a.lock(true); close(); attach(); }
  const a0 = auth(); a0 && a0.on(u => { attach(); if(!u) close(); });

  /* old main-menu 🛡 button: now opens the new panel on the Server tab (gate first) */
  function openServer(){ if(!isUnlocked()){ prompt(); return; } open("server:status"); }

  return { open, close, isOpen, toggle: () => isOpen() ? close() : open(), prompt, run: runCmd, render, confirm: confirmBox, attach, openServer, selfTest, lock: lockAll, _V: V, _state: () => ({ tab, sub: { ...sub } }) };
}
