// mythic_core.js (up72) - The Mythic Collection Drop: pure rules, no DOM, no three.js.
// Balance numbers, damage falloff, wall/terrain line checks, safe zones, teleport validation, ownership/equip state,
// and the compact multiplayer codes. Everything here is deterministic so the Node tests can drive it directly.
export const VERSION = "my72.1";

/* ------------------------------------------------------------------ ids */
export const PACK_ITEMS = {
  ruined_god: ["jt_crimson_cataclysm", "jt_heavenfall", "sw_kurogane", "aura_crimson_ruin", "title_ruined_god", "elim_ruin", "awaken_ruin"],
  voidwalker: ["jt_voidstep", "jt_thousandfold", "sw_shinkai", "aura_voidwalker", "title_voidwalker", "elim_void", "awaken_void"],
};
export const ALL_IDS = [...PACK_ITEMS.ruined_god, ...PACK_ITEMS.voidwalker];
export const SLOTS = ["sword", "aura", "title", "elim", "awaken"];
const PSLOT = { jt: "jutsu", sw: "sword", aura: "aura", title: "title", elim: "elim", awaken: "awaken" };
export const slotOf = (id) => PSLOT[String(id).split("_")[0]] || "other";
export const isMythic = (id) => ALL_IDS.includes(id);
export const JUTSU_IDS = ALL_IDS.filter((x) => slotOf(x) === "jutsu");
export const TITLE_TEXT = { title_ruined_god: "Ruined God", title_voidwalker: "Voidwalker" };
export const THEME_OF = (id) => (PACK_ITEMS.voidwalker.includes(id) ? "void" : "ruin");

/* ------------------------------------------------------------------ balance
   Measured roster (m44 game.js; see up72/README.md): power median 30, p90 160; cooldown median 12 s, p90 40 s.
   Ultimates: vex_end 320/75 s, rin_judgment 220/45 s, vex_erasure 220/40 s, tj_exec 240/24 s, gj_purple 150/40 s.
   Top sustained power per cooldown second is about 10 to 13. The Mythic jutsu sit at 2.4 to 4.5 per second: strong single
   moments with long cooldowns, telegraphs and counterplay, never better sustained damage than the existing kit. */
export const BAL = {
  jt_crimson_cataclysm: {
    cooldown: 42, cost: 70, power: 190,         // centre damage before the caster's jutsu scaling
    charge: .55,                                // extra windup after the game's own 0.38 s hand signs (total ~0.93 s, punishable)
    speed: 24, range: 30, radius: .55,          // straight projectile, no homing, explodes on first enemy, wall or terrain
    blast: 6.5, edge: .35,                      // damage falls off linearly to 35% at the blast edge
    knock: 9, stun: .35,                        // brief stagger
  },
  jt_heavenfall: {
    cooldown: 90, cost: 110,
    raise: .5, warn: 1.1,                       // arm raise, then the telegraphed area is visible 1.1 s before the first strike
    area: 7, castRange: 22,                     // area radius, max distance from the caster (fixed at cast: does not follow anyone)
    strikes: [[0, 0, 40], [3.6, .9, 40], [3.6, 3.0, 40], [3.6, 5.1, 40], [0, 0, 90]], // [ring radius, angle, power]
    gap: .38, strikeR: 3.2, finalR: 4.6, edge: .5, finalKnock: 14, finalLaunch: 5, stun: .25,
    playerCap: .45,                             // a player target never takes more than 45% max HP from one cast (no guaranteed kills)
  },
  jt_voidstep: {
    cooldown: 24, cost: 30,
    assist: 14, cone: .34,                      // target assist: nearest enemy within 14 m and roughly in front (cos > 0.34)
    near: 2.2,                                  // land this far from the target, at its side (no attack is made)
    free: 9,                                    // with no target: straight blink forward
    maxRise: 3.5, iframe: .12,                  // can't blink up cliffs; i-frames only for the 0.12 s transit (not a free dodge)
  },
  jt_thousandfold: {
    cooldown: 75, cost: 90,
    range: 10, vanish: .3, slashes: 7, slashPow: 16, gap: .16, finalPow: 70, finalKnock: 8, leash: 6,
    // damage spread over 8 hits (7 x 16 + 70 = 182); a target that leaves 6 m of the starting spot stops being hit
  },
};
export const CD_FLOOR = .85;    // no cooldown bypass: a cast within 85% of the base cooldown of the last one is refused

/* ------------------------------------------------------------------ maths */
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function falloff(d, R, edge) { return 1 - (1 - edge) * clamp(d / Math.max(1e-6, R), 0, 1); }
export function blastDamage(power, scale, d, R, edge, targetR = 0) {
  const dd = Math.max(0, d - targetR); if (dd > R) return 0;
  return Math.round(power * scale * falloff(dd, R, edge));
}
export function heavenfallPoints(cx, cz, yaw, B = BAL.jt_heavenfall) {
  return B.strikes.map(([r, a, p], i) => ({ x: cx + Math.sin(yaw + a) * r, z: cz + Math.cos(yaw + a) * r, power: p, final: i === B.strikes.length - 1, t: B.warn + i * B.gap }));
}

/* ------------------------------------------------------------------ world checks */
// point-in-collider, same shape rules as the game's own collider test (circle or rotated box; .off colliders are open)
export function inCol(c, x, z, pad = 0) {
  if (!c || c.off) return false; const dx = x - c.x, dz = z - c.z;
  if (c.hw === undefined) return Math.hypot(dx, dz) < c.r + pad;
  const a = dx * c.cs - dz * c.sn, b = dx * c.sn + dz * c.cs; return Math.abs(a) < c.hw + pad && Math.abs(b) < c.hd + pad;
}
const COL_H = 7;   // the game treats colliders as 7 m tall walls
// march a segment a->b (x,y,z) in 0.5 m steps: blocked by a collider below its top, or by terrain rising above the line
export function lineBlocked(a, b, W, pad = .15) {
  const cols = (W && W.cols) || [], inC = (W && W.inCol) || inCol, gnd = W && W.groundAt;
  const minX = Math.min(a.x, b.x) - 8, maxX = Math.max(a.x, b.x) + 8, minZ = Math.min(a.z, b.z) - 8, maxZ = Math.max(a.z, b.z) + 8;
  const near = []; for (const c of cols) if (c && !c.off && c.x > minX && c.x < maxX && c.z > minZ && c.z < maxZ) near.push(c);
  const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / .5));
  for (let i = 1; i <= n; i++) {   // interior samples and the end point (short segments: a projectile's per-frame step)
    const k = i / n, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k;
    if (gnd && y < gnd(x, z) - .35) return { x, y, z, by: "terrain" };
    for (const c of near) if (inC(c, x, z, pad) && y < (gnd ? gnd(c.x, c.z) : 0) + COL_H) return { x, y, z, by: "wall" };
  }
  return null;
}
// safe zones: [{x, z, r, name}]. Inside one, mythic jutsu never damage players and Voidstep can't land.
export function safeAt(zones, x, z) { for (const s of zones || []) if (s && Math.hypot(x - s.x, z - s.z) < s.r) return s; return null; }
// Voidstep destination: range, walls on the way, not inside a collider, no cliff climb, not into a safe zone or locked area
export function validTeleport(from, to, W, B = BAL.jt_voidstep) {
  const gnd = W && W.groundAt, d = Math.hypot(to.x - from.x, to.z - from.z);
  if (d > B.assist + .01) return { ok: false, why: "range" };
  const ty = gnd ? gnd(to.x, to.z) : to.y;
  if (ty - from.y > B.maxRise) return { ok: false, why: "cliff" };
  for (const c of (W && W.cols) || []) if ((W.inCol || inCol)(c, to.x, to.z, .45)) return { ok: false, why: "wall" };
  if (lineBlocked({ x: from.x, y: from.y + 1, z: from.z }, { x: to.x, y: ty + 1, z: to.z }, W)) return { ok: false, why: "blocked" };
  const s = safeAt(W && W.zones, to.x, to.z); if (s && !safeAt(W.zones, from.x, from.z)) return { ok: false, why: "safe" };
  if (W && typeof W.locked === "function" && W.locked(to.x, to.z)) return { ok: false, why: "locked" };
  return { ok: true, y: ty };
}
// pull a blocked teleport back along its line until it is valid (never further than asked)
export function clampTeleport(from, to, W, B = BAL.jt_voidstep) {
  for (let k = 1; k >= .2; k -= .1) {
    const p = { x: from.x + (to.x - from.x) * k, y: to.y, z: from.z + (to.z - from.z) * k }, v = validTeleport(from, p, W, B);
    if (v.ok) return { ...p, y: v.y, k };
  }
  return null;
}
// the spot next to a target: at its side relative to the caster, so the caster lands near, not on top or inside
export function besideTarget(caster, target, near) {
  const dx = target.x - caster.x, dz = target.z - caster.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
  // 70 degrees round from the approach line, on the caster's right: a flank, not a free backstab
  const a = 1.22, rx = -ux * Math.cos(a) + uz * Math.sin(a), rz = -uz * Math.cos(a) - ux * Math.sin(a);
  return { x: target.x + rx * near, z: target.z + rz * near };
}

/* ------------------------------------------------------------------ cast gate (cooldown floor, ownership) */
export class Gate {
  constructor(now = () => Date.now()) { this.now = now; this.last = {}; }
  check(id, owned, preview) {
    if (!isMythic(id)) return { ok: true };
    if (!owned && !preview) return { ok: false, why: "You don't own this jutsu." };
    const b = BAL[id], t = this.last[id];
    if (b && t !== undefined && this.now() - t < b.cooldown * CD_FLOOR * 1000) return { ok: false, why: "Still recovering." };
    return { ok: true };
  }
  mark(id) { this.last[id] = this.now(); }
  refund(id, frac) { if (this.last[id] !== undefined && BAL[id]) this.last[id] -= BAL[id].cooldown * 1000 * frac; }
}

/* ------------------------------------------------------------------ ownership + equip (saved per character) */
// profile.mythic = { v:1, own:[ids last confirmed by the server], eq:{slot:id}, lastSw, prevW }
export class Store {
  constructor() { this.owned = new Set(); this.preview = false; this.eq = {}; this.known = false; this.listeners = []; }
  on(f) { this.listeners.push(f); }
  emit(k) { for (const f of this.listeners) try { f(k, this); } catch (e) {} }
  setOwned(list) {
    const next = new Set((Array.isArray(list) ? list : []).filter(isMythic)); this.known = true;
    const ch = next.size !== this.owned.size || [...next].some((x) => !this.owned.has(x)); this.owned = next;
    for (const k of Object.keys(this.eq)) if (!this.can(this.eq[k])) delete this.eq[k];
    if (ch) this.emit("owned"); return ch;
  }
  grant(ids) { const n = new Set(this.owned); for (const x of [].concat(ids || [])) if (isMythic(x)) n.add(x); return this.setOwned([...n]); }
  owns(id) { return this.owned.has(id); }
  can(id) { return isMythic(id) && (this.owned.has(id) || this.preview); }
  setPreview(on) { this.preview = !!on; if (!on) for (const k of Object.keys(this.eq)) if (!this.owned.has(this.eq[k])) delete this.eq[k]; this.emit("preview"); }
  equip(id) { const s = slotOf(id); if (!SLOTS.includes(s) || !this.can(id)) return false; this.eq[s] = id; this.emit("equip"); return true; }
  unequip(slot) { if (!this.eq[slot]) return false; delete this.eq[slot]; this.emit("equip"); return true; }
  setEquipped(o) {
    const n = {}; for (const s of SLOTS) { const v = o && o[s]; if (v && slotOf(v) === s && this.can(v)) n[s] = v; }
    const ch = JSON.stringify(n) !== JSON.stringify(this.eq); this.eq = n; if (ch) this.emit("equip"); return ch;
  }
  // load from / save to a character save; preview-only items are never written
  load(p) {
    const m = p && p.mythic; if (!m || typeof m !== "object") return;
    if (Array.isArray(m.own) && !this.known) this.owned = new Set(m.own.filter(isMythic));
    if (m.eq && typeof m.eq === "object") { const n = {}; for (const s of SLOTS) if (m.eq[s] && slotOf(m.eq[s]) === s && this.owned.has(m.eq[s])) n[s] = m.eq[s]; this.eq = n; }
  }
  save(p) {
    if (!p) return; const m = p.mythic && typeof p.mythic === "object" ? p.mythic : (p.mythic = { v: 1 });
    m.v = 1; m.own = [...this.owned].sort(); const eq = {}; for (const s of SLOTS) if (this.eq[s] && this.owned.has(this.eq[s])) eq[s] = this.eq[s]; m.eq = eq;
  }
}

/* ------------------------------------------------------------------ multiplayer codes
   Cast events ride the existing "ckev" relay ({k:"ck", id <= 24 chars}); old clients pass unknown ck ids to their
   ck.remoteEv, which ignores them. Looks ride in `sxp` ("sword:sw_kurogane,aura:aura_crimson_ruin,...") from the shop
   client, or in the same field written by this module when the shop client is absent. */
const J = { jt_crimson_cataclysm: "C", jt_heavenfall: "H", jt_voidstep: "V", jt_thousandfold: "T", elim: "E", awaken: "A", inspect: "I" };
const JR = Object.fromEntries(Object.entries(J).map(([k, v]) => [v, k]));
const enc = (v) => { const n = clamp(Math.round(v * 2) + 23328, 0, 46655); return n.toString(36).padStart(3, "0"); };   // 0.5 m steps, +-11.6 km
const dec = (s) => (parseInt(s, 36) - 23328) / 2;
export function evCode(kind, x, z, y = 0, extra = 0) { const k = J[kind]; if (!k) return null; return "my:" + k + enc(x) + enc(z) + enc(y) + (extra % 36).toString(36); }
export function evDecode(id) {
  const m = /^my:([A-Z])([0-9a-z]{3})([0-9a-z]{3})([0-9a-z]{3})([0-9a-z])$/.exec(String(id || "")); if (!m || !JR[m[1]]) return null;
  return { kind: JR[m[1]], x: dec(m[2]), z: dec(m[3]), y: dec(m[4]), extra: parseInt(m[5], 36) };
}
export function eqCode(eq) { return SLOTS.filter((k) => eq && eq[k] && slotOf(eq[k]) === k).map((k) => k + ":" + eq[k]).join(","); }
export function eqDecode(s) {
  const o = {}; if (typeof s !== "string" || s.length > 200) return o;
  for (const kv of s.split(",")) { const [k, v] = kv.split(":"); if (SLOTS.includes(k) && isMythic(v) && slotOf(v) === k) o[k] = v; }
  return o;
}
