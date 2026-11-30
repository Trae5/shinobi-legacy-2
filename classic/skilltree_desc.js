// skilltree_desc.js - Shinobi Legacy: Remastered, up103c. Every Skill Tree description, generated from the real data, so it
// can never drift from what a skill does:
//   effects   each effect of a node: current rank -> next rank, the value at max rank, the limit for all skills together
//             (and the lower duel limit), and your total from every skill now (skilltree_data.js EFFECTS, rankFx, nextFx)
//   cost      SP per rank, the level per rank, prerequisites, gates and the exact reason a node is locked (skilltree.js canBuy)
//   jutsu     what the technique is from the game's own jutsu table: type, nature, power, chakra cost, cooldown, the game's
//             description, and the same numbers with your skills applied (skilltree.js jutsu(), the in-game path)
//   attrs     what one attribute point does in game.js (the coefficients below; up103c/test/desc_test.mjs reads them back
//             out of game.js, so a change there fails the test instead of leaving a stale line)
// The flavour line of each node is its hand-written description in skilltree_data.js.
// Pure functions: describe(D, A, p, id, J) -> { kind, name, flavour, rows, attr, cost, lvl, reqs, gates, why, tip, jutsu }.

// game.js stat builder, per attribute point (before clan multipliers)
export const ATTR_GAME = {
  str: [["melee damage", "pct", .08]],
  chk: [["max chakra", "flat", 8], ["chakra regen per second", "flat", .15], ["jutsu damage", "pct", .07]],
  agi: [["max stamina", "flat", 4], ["crit chance", "pct", .006], ["move speed", "flat", .12], ["shuriken damage", "pct", .05]],
  vit: [["max health", "flat", 12], ["stamina regen per second", "flat", .8]]
};
export const ATTR_LONG = { str: "Strength", chk: "Chakra", agi: "Agility", vit: "Vitality" };
const num = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
const r2 = (v) => Math.round(v * 100) / 100;
export const pct = (v) => { const x = Math.round(v * 1000) / 10; return (Number.isInteger(x) ? x : x.toFixed(1)) + "%"; };
export const up = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
// a value without its label, signed the way the effect works
export function val(kind, v){
  switch (kind){
    case "pct": case "stack": case "perlvl": return "+" + pct(v);
    case "neg": return "-" + pct(v);
    case "chance": return pct(v);
    case "sec": return "+" + r2(v) + " s";
    case "m": return "+" + (Math.round(v * 10) / 10) + " m";
    case "flag": return v > 0 ? "on" : "off";
    default: return "+" + r2(v);
  }
}
// one row per effect the node has at any rank
export function effectRows(D, A, p, n, r){
  r = Math.max(0, Math.min(n.max, r | 0));
  const keys = Object.keys(D.rankFx(n, n.max)), now = D.rankFx(n, r), at = D.rankFx(n, Math.min(n.max, r + 1)), top = D.rankFx(n, n.max);
  return keys.map((k) => {
    const E = D.EFFECTS[k] || { label: k, kind: "flat", cap: Infinity, pvp: Infinity }, kind = E.kind, label = E.label;
    const a = num(now[k]), b = num(at[k]), m = num(top[k]);
    let first = n.max; for(let i = 1; i <= n.max; i++) if(num(D.rankFx(n, i)[k]) > 0){ first = i; break; }   // a per-rank node may add it later
    let text;
    if(kind === "flag") text = r >= first ? `On: ${label} (since rank ${first})` : `Turns on at rank ${first}: ${label}`;
    else if(r >= n.max) text = `${val(kind, a)} ${label} (rank ${n.max}, mastered)`;
    else if(b === a) text = a ? `${val(kind, a)} ${label} (rank ${r + 1} adds no more)` : `${val(kind, m)} ${label} from rank ${first}`;
    else if(a === 0) text = `${val(kind, b)} ${label} at rank ${r + 1}`;
    else text = `${val(kind, a)} \u2192 ${val(kind, b)} ${label} (rank ${r} \u2192 ${r + 1})`;
    const maxText = n.max > 1 && kind !== "flag" ? `At rank ${n.max}: ${val(kind, m)}` : "";
    let capText = "";
    if(kind !== "attr" && kind !== "flag" && Number.isFinite(E.cap)){
      capText = `Limit from all skills: ${val(kind, E.cap)}` + (E.pvp === 0 ? "; no effect in duels" : E.pvp < E.cap ? `; in duels ${val(kind, E.pvp)}` : "");
      const tot = p && A && A.raw ? num(A.raw(k, p)) : 0;
      if(tot > 0) capText += `. Your total now: ${val(kind, Math.min(tot, E.cap))}` + (tot >= E.cap - 1e-9 ? " (at the limit: more adds nothing)" : "");
    }
    return { key: k, label, kind, now: a, next: b, max: m, text, maxText, capText };
  });
}
export function attrRows(p, n){
  const k = n.attr || (Object.keys(n.fx || {})[0] || "").replace("attr.", ""); if(!ATTR_GAME[k]) return [];
  const have = num(p && p.attrs && p.attrs[k]);
  return [`Each ${D_ATTR(k)} point: ` + ATTR_GAME[k].map(([l, kind, v]) => `${val(kind, v)} ${l}`).join(", "),
    `Your ${D_ATTR(k)} now: ${have}`];
}
const D_ATTR = (k) => ({ str: "STR", chk: "CHAKRA", agi: "AGI", vit: "VIT" })[k] || k;
export function reqList(D, A, p, n){
  const S = p.skills, out = [];
  for(const r of n.req){ const q = D.parseReq(r), m = D.NODES[q.id]; if(!m) continue;
    out.push({ ok: A.rankOf(S, q.id) >= q.rank, t: m.name + (q.rank > 1 ? " rank " + q.rank : "") + (m.cat !== n.cat ? " (" + D.CAT[m.cat].name + ")" : ""), id: q.id }); }
  if(n.any && n.anyN){ const have = n.any.filter((q) => A.rankOf(S, q) >= 1).length; out.push({ ok: have >= n.anyN, t: `Any ${n.anyN} of: ${n.any.map((q) => D.NODES[q].name).join(", ")} (you have ${have})` }); }
  return out;
}
export function gateList(D, A, p, n){
  const out = [], r = A.rankOf(p.skills, n.id), lvl = D.lvlOf(n, r + 1);
  if(n.jutsu){
    if(!n.grantOnly) out.push({ ok: num(p.level, 1) >= D.lvlOf(n, 1), t: "Level " + D.lvlOf(n, 1) });
    if(n.gate && n.gate.el) out.push({ ok: Array.isArray(p.elements) && p.elements.includes(n.gate.el), t: `${up(n.gate.el)} affinity` });
    return out;
  }
  if(r < n.max) out.push({ ok: num(p.level, 1) >= lvl, t: "Level " + lvl + (r ? " for rank " + (r + 1) : "") });
  if(n.gate && n.gate.sage) out.push({ ok: A.sageTier(p) >= n.gate.sage, t: `Sage progress ${n.gate.sage} (you: ${A.sageTier(p)})` });
  if(n.gate && n.gate.bl) out.push({ ok: D.blOk(n.gate, p.clan), t: n.gate.bl.includes("*") ? "Clans without their own branch only" : `${n.gate.bl.map(up).join(" / ")} bloodline only` });
  if(n.gate && n.gate.reb) out.push({ ok: num(p.reb) >= n.gate.reb, t: "Rebirth " + n.gate.reb });
  const R = D.RARITY[n.rar]; if(R.reb) out.push({ ok: num(p.reb) >= R.reb || num(p.level, 1) >= R.orLvl, t: `Mythic: a rebirth or level ${R.orLvl}` });
  if(n.excl){ const other = D.ORDER.filter((id) => D.NODES[id].excl === n.excl && id !== n.id); out.push({ ok: !other.some((id) => A.rankOf(p.skills, id) > 0), t: "Choice: only one of " + [n.name, ...other.map((id) => D.NODES[id].name)].join(" / ") }); }
  return out;
}
// the technique's own numbers (the game's jutsu table) and the same with your skills applied
export function jutsuFacts(A, p, n, J){
  if(!J) return null;
  const base = { power: num(J.power), cost: num(J.cost), cd: num(J.cooldown) };
  let mine = null;
  try { if(A && A.jutsu && p && p.skills){ const res = A.jutsu(p, J.id || n.jutsu, { cost: base.cost, cooldown: base.cd, damage: base.power, scale: 1, mastery: { lvl: 1 } }, J.element || null);
    if(res) mine = { power: num(res.damage, base.power), cost: num(res.cost, base.cost), cd: num(res.cooldown, base.cd) }; } } catch (e) {}
  const what = [J.type || "Technique", J.nature || (J.element ? up(J.element) + " Release" : "")].filter(Boolean).join(" \u00b7 ");
  const line = (o) => [o.power ? `${o.power} power` : "no direct damage", `${o.cost} chakra`, `${o.cd} s cooldown`].join(" \u00b7 ");
  const same = !mine || (mine.power === base.power && mine.cost === base.cost && mine.cd === base.cd);
  return { what, base, mine, baseText: line(base), mineText: same ? "" : "With your skills: " + line(mine), desc: String(J.desc || "") };
}
// everything the card and the tooltip say about one node
export function describe(D, A, p, id, J){
  const n = D.NODES[id]; if(!n) return null;
  const S = p.skills, r = A.rankOf(S, id), vis = A.visibility(p, id), st = A.nodeState(p, id), R = D.RARITY[n.rar], C = D.CAT[n.cat];
  const out = { id, kind: n.jutsu ? "jutsu" : n.attr ? "attr" : "skill", name: n.name, flavour: n.desc, rank: r, max: n.max, state: st, vis,
    rar: R.name, cat: C.name, rows: [], attr: [], cost: 0, lvl: 0, reqs: reqList(D, A, p, n), gates: gateList(D, A, p, n), why: "", tip: "", jutsu: null };
  if(vis === "sealed"){
    out.kind = "sealed"; out.name = n.grantOnly ? "Sealed technique" : "Hidden path";
    out.flavour = n.grantOnly ? `A sealed technique rests here. It cannot be bought: ${n.via} teaches it, and then it is written into your tree for free.`
      : "An advanced skill lies beyond this point. What it does stays hidden until you learn what it needs.";
    out.tip = out.name + ": " + (n.grantOnly ? "taught by " + n.via : "learn " + out.reqs.filter((x) => !x.ok).map((x) => x.t).join(", ") + " to reveal it");
    return out;
  }
  if(n.jutsu){
    const how = A.jutsuHow(p, id), cb = how ? { ok: false, why: "" } : A.canBuy(p, id, 1);
    out.name = J && J.name || n.name; out.jutsu = jutsuFacts(A, p, n, J); out.cost = D.costOf(n, 1); out.lvl = D.lvlOf(n, 1);
    out.how = how === "bought" ? `Learned with ${S.jb[id]} Skill Points.` : how === "affinity" ? `Known through your ${up(n.jel)} affinity.` : how === "free" ? "Learned for free (the game taught it)." : "";
    out.why = how ? "" : cb.why || "";
    const J1 = out.jutsu;
    out.tip = `${out.name} (${R.name} technique). ` + (J1 ? J1.what + ": " + J1.baseText + ". " : "") + (how ? out.how : n.grantOnly ? "Taught by " + n.via + "." : `Learn once for ${out.cost} SP` + (n.via ? ` or free at ${n.via}` : "") + "." + (out.why ? " Locked: " + out.why + "." : ""));
    return out;
  }
  out.rows = effectRows(D, A, p, n, r); out.attr = n.attr ? attrRows(p, n) : [];
  if(r < n.max){ out.cost = D.costOf(n, r + 1); out.lvl = D.lvlOf(n, r + 1); const cb = A.canBuy(p, id, 1); out.why = cb.ok ? "" : cb.why; }
  const first = out.rows[0];
  out.tip = `${n.name} (${R.name}, rank ${r}/${n.max}). ${n.desc} ` + (first ? first.text + (out.rows.length > 1 ? ` (+${out.rows.length - 1} more)` : "") + ". " : "")
    + (r >= n.max ? "Mastered." : `Next rank: ${out.cost} SP, level ${out.lvl}.` + (out.why ? " Locked: " + out.why + "." : ""));
  return out;
}
// short tooltips for the window's own buttons
export const BUTTON_TIPS = {
  close: "Close the Skill Tree (Esc)", menu: "Progress, search, categories and builds", zoomIn: "Zoom in (+)", zoomOut: "Zoom out (-)",
  center: "Centre on your progress or the selected skill (F)", reset: "Fit the tree back to the start view (0)",
  saveNew: "Save a copy of your current tree in a free build slot", compare: "Compare two builds side by side",
  presets: "Fill a free build slot with a ready-made plan", resetTree: "Refund every spent Skill Point (learned techniques stay)",
  switch: "Use this build (blocked in a fight and for 2 minutes after a switch)", preview: "Show this build on the tree without using it",
  rename: "Give this build a new name", del: "Delete this build (your current tree is not changed)", apply: "Apply this preset to a free build slot",
  learn: "Spend the Skill Points shown", cancel: "Do not spend", bulk: "Buy several ranks at once", filter: "Show only these skills",
  rarity: "Show only this rarity (click again to clear)", result: "Open this skill", tab: "Open this category (Q / E switch)", sheetClose: "Close the details"
};
