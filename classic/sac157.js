/* up157 Baryon Mode: Final Sacrifice (client).
   While the server flag sacrificeLive is on (or for the owner previewing), turning on Baryon Mode first opens a confirm card that
   explains the cost and must be HELD (2 s: mouse / touch hold, hold Enter, hold controller A). The server records the commit
   (/api/s157/commit). From then on the sequence is irreversible: Baryon cannot be released or stepped down by hand, and a
   reload, reset or disconnect does not get out of it (the server settles a pending sacrifice on its own S157_MAX_MS after the
   commit; on the next load the client sees it and finishes). When Baryon Mode ends (timer, death, any other way) the beast is
   removed from the save at once (profile.powers.beast = null, sync 0; trust / unsealed maps kept) and the farewell plays:
     faint on the battlefield -> the personal beast realm (dark shallow water, a sky unique to each beast) -> the beast walks
     up and talks (original lines, unique per beast) -> fist bump close-up -> the beast fades, silence -> back on the
     battlefield: eyes open, struggle, one knee, hands, tears, the camera pulls away; movement stays locked a moment longer.
   It is a local 2D canvas overlay (no WebGL); the world keeps running for everyone else (the game's own SL.cineActive path).
   Skip: HOLD 2 s (Esc / Space, the on-screen chip, controller B). Nothing skips on a tap.
   Reused systems: Powers (game.js: enterForm / endForm / action / stepForm, the dn.baryon form, the dt beast table),
   baryon.js visuals (untouched, they follow the form), the intro2.js I2Audio synth, the game bus toasts, titlesOwned (the
   game's own "New title" toast text), __SL2saveProfile, SL.input.enabled, SL.cineActive / SL.cine.
   Server (srv203, /api/s157/*) owns the truth: the commit, the settle, the empty vessel, the farewell owed flag, the restore
   hand-off (up158 Project: Second Dawn is the only way back). The shared core157 block below is the same text on both sides.
   Hooks (hg157 guard, the hg153 pattern: never wrap twice, never past depth 32): Powers instance methods enterForm, endForm,
   action, stepForm (re-checked every 3 s, so a new game / new Powers instance is hooked too).
   Switches: localStorage.slSac157 = "0" or window.__slSac157 = false turns all of it off on this device (Baryon as before). */
const W = typeof window !== "undefined" ? window : globalThis;
export const VER = "up157.1";
/*hg157{ wrap guard: copy of hg156 with 157 tags */function hg157on(k){try{var v=W.localStorage&&W.localStorage.getItem(k);return v!=="0"&&v!=="off";}catch(e){return true;}}function hg157has(f,t){for(var i=0;f&&i<64;i++,f=f._sl157in)if(f._sl157===t||f["__"+t])return true;return false;}function hg157cap(f,dk,t){if(f&&(f[dk]|0)>=32){if(!hg157cap[t]){hg157cap[t]=1;try{console.warn("up157: "+t+" hook chain at the depth cap, not wrapping again");}catch(e){}}return true;}return false;}function hg157mark(w,f,dk,t){if(f)for(var k of Object.keys(f))if(k.startsWith("__"))w[k]=f[k];w[dk]=(f?(f[dk]|0):0)+1;w._sl157=t;w._sl157in=f||null;return w;}/*}hg157*/
export const HG = { on: hg157on, has: hg157has, cap: hg157cap, mark: hg157mark };

// -- core157 begin --
// up157 Final Sacrifice core: the same text runs in the client (m215/sac157.js) and the server (srv203). Rules only, no I/O.
const S157_VERSION = "s157.1";
const S157_FORM = "baryon";
// The game's own beast ids and names (game.js table dt). Original names, no canon names.
const S157_BEASTS = {
  ninetails: { name: "Nine-Tails Fox", tails: 9, rig: "fox" },
  onetail: { name: "One-Tail Sand Spirit", tails: 1, rig: "tan" },
  twotails: { name: "Two-Tails Flame Cat", tails: 2, rig: "cat" },
  threetails: { name: "Three-Tails Coral Turtle", tails: 3, rig: "turtle" },
  fourtails: { name: "Four-Tails Lava Ape", tails: 4, rig: "ape" },
  fivetails: { name: "Five-Tails Steam Horse", tails: 5, rig: "horse" },
  sixtails: { name: "Six-Tails Slug", tails: 6, rig: "slug" },
  seventails: { name: "Seven-Tails Beetle", tails: 7, rig: "beetle" },
  eighttails: { name: "Eight-Tails Ox-Octopus", tails: 8, rig: "ox" },
  tentails: { name: "Ten-Tails", tails: 10, rig: "ten" },
};
const S157_CONFIRM = "I UNDERSTAND";          // the confirm dialog sends this exact phrase with the commit
const S157_MAX_MS = 75000;                    // a pending sacrifice settles on its own this long after the commit
const S157_DESIGNATION = "Former Jinchuriki"; // profile designation (spec §7)
const S157_TITLE = "Final Sacrifice";         // the optional exclusive title (spec §7)
// up158 Project: Second Dawn stages. 0 = eligible, 6 = reunion done. up158 moves one stage at a time (no skipping).
const S157_DAWN = ["Eligible", "The Empty Vessel", "Forgotten Chakra", "The Ancient Relics", "The Beast's Echo", "Resurrection Ritual", "Reunion"];
const S157_DAWN_FINAL = 6;
const S157_HIST_MAX = 40, S157_TX_MAX = 40;
function S157_beastOk(b) { return typeof b === "string" && Object.prototype.hasOwnProperty.call(S157_BEASTS, b); }
function S157_n(v, lo, hi, d) { v = +v; if (!isFinite(v)) return d; return v < lo ? lo : v > hi ? hi : v; }
function S157_txt(v, max) { if (v == null) return ""; v = String(v).replace(/[\u0000-\u001f\u007f<>]/g, ""); return v.length > max ? v.slice(0, max) : v; }
// what the client reports about the beast at the moment of the commit (sanitized; the server never trusts more than this)
function S157_snap(s) {
  s = s && typeof s === "object" ? s : {};
  return { sync: Math.round(S157_n(s.sync, 0, 100, 0)), trust: Math.round(S157_n(s.trust, 0, 100, 0)), unsealed: s.unsealed === true,
    tails: Math.round(S157_n(s.tails, 0, 10, 0)), level: Math.round(S157_n(s.level, 1, 999, 1)), name: S157_txt(s.name, 24) };
}
function S157_newRec() {
  return { v: 1, state: "none", pend: null, former: null, restore: null, history: [], dawn: { eligible: false, stage: 0, at: 0, log: [] },
    cine: { seen: true, at: 0 }, n: { commits: 0, sacrifices: 0, restores: 0 }, tx: {}, txo: [] };
}
function S157_fix(r) {
  const N = S157_newRec();
  if (!r || typeof r !== "object") return N;
  for (const k of Object.keys(N)) if (r[k] === undefined || (N[k] !== null && (typeof r[k] !== typeof N[k] || Array.isArray(r[k]) !== Array.isArray(N[k])))) r[k] = N[k];
  if (!["none", "pending", "sacrificed", "restored"].includes(r.state)) r.state = "none";
  if (r.state === "pending" && !(r.pend && S157_beastOk(r.pend.beast))) { r.state = "none"; r.pend = null; }
  if (r.state === "sacrificed" && !(r.former && S157_beastOk(r.former.beast))) r.state = "none";
  if (r.former && !S157_beastOk(r.former.beast)) r.former = null;
  r.dawn.stage = Math.round(S157_n(r.dawn.stage, 0, S157_DAWN_FINAL, 0)); r.dawn.eligible = r.dawn.eligible === true;
  if (!Array.isArray(r.dawn.log)) r.dawn.log = [];
  if (r.history.length > S157_HIST_MAX) r.history.splice(0, r.history.length - S157_HIST_MAX);
  if (!r.tx || typeof r.tx !== "object" || Array.isArray(r.tx)) r.tx = {};
  return r;
}
// the public view every answer carries as `me`
function S157_view(r) {
  r = S157_fix(r);
  const f = r.former, sac = r.state === "sacrificed";
  return {
    state: r.state,
    beast: r.state === "pending" ? r.pend.beast : null,
    until: r.state === "pending" ? r.pend.at + S157_MAX_MS : 0,
    former: f ? { beast: f.beast, name: (S157_BEASTS[f.beast] || {}).name || f.beast, at: f.at } : null,
    vessel: sac,                                        // true: the vessel is empty, no beast may be sealed
    designation: sac ? S157_DESIGNATION : "",
    title: f ? S157_TITLE : "",
    dawn: { eligible: r.dawn.eligible, stage: r.dawn.stage, name: S157_DAWN[r.dawn.stage] },
    cine: sac && !r.cine.seen ? { beast: f.beast, snap: f.snap } : null, // the farewell still owed (disconnect / reload)
    restore: r.restore && !r.restore.acked ? { beast: r.restore.beast, snap: r.restore.snap, by: r.restore.by } : null,
    sacrifices: r.n.sacrifices | 0,
  };
}
// -- core157 end --

/* ---------------- state */
export const stats = { asks: 0, commits: 0, refused: {}, srvNo: {}, settles: 0, applied: 0, stripped: 0, restored: 0, cines: 0, skips: 0, seen: 0, calls: 0, errors: 0, lastErr: "", wraps: {} };
export const S = { ok: false, live: false, owner: false, v: "", nextFetch: 0, busy: false, me: null };
export const L = { pend: null, settling: false, settleAt: 0, seenOwed: null, cine: null, ask: null, lock: 0, inPrev: null, hpFloor: 0, localCine: null, played: {}, ackBusy: false, allow: 0, skew: 0 };
function err(e) { stats.errors++; try { stats.lastErr = String(e && e.message || e).slice(0, 200); } catch (x) {} }
function ls(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } }
export function killed() { if (W.__slSac157 === false) return true; const v = ls("slSac157"); return v === "0" || v === "off"; }
const F173 = (function () { try { return W.__slFreeze173 !== false && !(W.localStorage && W.localStorage.getItem("slFreeze173") === "0"); } catch (e) { return true; } })(); // up173f freeze fix
const Z173 = { f: F173, idle: 0, busy: 0 }; stats.f173 = Z173; let kc173 = null, kcT173 = 0, wg173 = null, wgT173 = 0; const HK173 = new WeakMap();
function killedC() { if (!F173) return killed(); if (W.__slSac157 === false) return true; const t = Date.now(); if (kc173 === null || t - kcT173 > 1000 || t < kcT173) { kcT173 = t; kc173 = killed(); } return kc173; }
function wgOn173() { const t = Date.now(); if (wg173 === null || t - wgT173 > 1000 || t < wgT173) { wgT173 = t; wg173 = hg157on("slWrapGuard"); } return wg173; }
export function active() { return !killed() && S.ok && (S.live || S.owner); } // new sacrifices: flag on, or the owner previewing
export function known() { return !killed() && S.ok && !!S.me; }              // an existing record is enforced whatever the flag says
const SLg = () => W.SL || null;
const game = () => { const s = SLg(); return (s && s.game) || W.__SL2game || null; };
const player = () => { const g = game(); return (g && g.player) || null; };
export const powers = () => { const g = game(); return (g && g.powers) || null; };
const ctx = () => { try { return W.__SL2cctx ? W.__SL2cctx() : null; } catch (e) { return null; } };
const now = () => Date.now();
const d = () => (typeof document !== "undefined" ? document : null);
function toast(text, kind) { try { const c = ctx(); if (c && c.bus && c.bus.emit) { c.bus.emit("toast", { text, kind: kind || "info" }); return; } if (W.SL && W.SL.hud && W.SL.hud.toast) W.SL.hud.toast(text); } catch (e) {} }
function sfx(n) { try { const c = ctx(); c && c.sfx && c.sfx[n] && c.sfx[n](); } catch (e) {} }
function refuse(why, m) { stats.refused[why] = (stats.refused[why] | 0) + 1; if (m) toast(m, "warn"); return false; }
function profile() { const P = powers(); return (P && P.p) || (W.SL && W.SL.profile) || null; }
function pw() { const P = powers(); if (P && P.pw) return P.pw; const p = profile(); return p && p.powers || null; }
function save() { try { if (typeof W.__SL2saveProfile === "function") W.__SL2saveProfile(); else if (W.SL && typeof W.SL.saveNow === "function") W.SL.saveNow(!1); } catch (e) { err(e); } }
export const pending = () => !!(L.pend || (S.me && S.me.state === "pending"));
const pendBeast = () => (L.pend && L.pend.beast) || (S.me && S.me.state === "pending" && S.me.beast) || null;

/* ---------------- server */
function base() { const b = W.SL_SERVER; return typeof b === "string" && /^https?:\/\//.test(b) ? b.replace(/\/+$/, "") : ""; }
function rid() { let s = ""; const a = "abcdefghijklmnopqrstuvwxyz0123456789"; for (let i = 0; i < 16; i++) s += a[(Math.random() * 36) | 0]; return s; }
function jget(k) { try { return JSON.parse(ls(k) || "null"); } catch (e) { return null; } }
function creds() {
  const c = jget("shinobi_cloud_v1"); if (c && typeof c.code === "string" && typeof c.dev === "string") { const dd = jget("sl_eco_w"); return { cc: c.code, dev: c.dev, ...(dd && dd.wid ? { wid: dd.wid } : {}) }; }
  const dd = jget("sl_eco_w"); return dd && dd.wid && dd.wsec ? { wid: dd.wid, wsec: dd.wsec } : null;
}
function tok() { try { const s = W.sessionStorage; return s && (s.getItem("sl_m154_tok") || s.getItem("sl_l149_tok") || s.getItem("sl_l148_tok")); } catch (e) { return null; } }
export async function call(method, path, body) {
  const f = W.fetch || globalThis.fetch; if (typeof f !== "function" || !base()) return { s: 0, j: {} };
  const t = tok(), qs = t ? "?token=" + encodeURIComponent(t) : ""; stats.calls++;
  try { const r = await f.call(W, base() + path + qs, { method, headers: method === "POST" ? { "content-type": "application/json" } : undefined, body: method === "POST" ? JSON.stringify(body || {}) : undefined, cache: "no-store" });
    let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j: j || {} }; } catch (e) { return { s: 0, j: {} }; }
}
// an s157 answer; anything else (older server, offline) keeps the feature off (an answer we can't read changes nothing local)
export function take(j, s) {
  if (s !== 200 || !j || j.ok !== true || typeof j.v !== "string" || !/^s157\./.test(j.v)) { if (s !== 0 && s !== 429) { S.ok = false; S.live = false; S.owner = false; } return false; }
  S.ok = true; S.live = j.live === true; S.owner = j.owner === true; S.v = j.v;
  if (typeof j.now === "number") L.skew = j.now - now();
  if (j.me && typeof j.me === "object") S.me = j.me; else if (!("me" in j)) S.me = S.me && S.me.state !== "none" ? S.me : null;
  return true;
}
export async function send(act, extra) {
  const c = creds(); if (!c) return { s: 0, j: {} };
  const r = await call("POST", "/api/s157/" + act, { ...c, ...(extra || {}), tx: (extra && extra.tx) || rid() });
  take(r.j, r.s); if (r.j && r.j.no) stats.srvNo[r.j.no] = (stats.srvNo[r.j.no] | 0) + 1; return r;
}
export async function refresh() {
  if (S.busy) { await S.busy; }   /* one read at a time; a caller during a read gets a fresh one after it */
  const go = (async () => { const c = creds(); const r = c ? await call("POST", "/api/s157/state", { ...c }) : await call("GET", "/api/s157/state"); if (JSON.stringify(creds() || null) !== JSON.stringify(c || null)) return r; /* the account changed during the read: drop it */ take(r.j, r.s); reconcile(); return r; })();
  S.busy = go; try { return await go; } finally { if (S.busy === go) S.busy = null; }
}
const NO_TXT = { off: "The Final Sacrifice isn't open yet", confirm: "The sacrifice needs your confirmation", beast: "Only the Nine-Tails can take Baryon Mode this far",
  pending: "A sacrifice is already under way", vessel: "Your vessel is empty", restore: "Your partner is returning, give it a moment", rate: "Too many requests, wait a moment" };

/* ---------------- what the client knows about the beast right now (sent with the commit; the server sanitizes it) */
export function snapNow() {
  const p = pw() || {}, b = p.beast, P = powers(), info = (P && typeof P.beast === "function" && P.beast()) || S157_BEASTS[b] || {}, pr = profile() || {};
  return { sync: +p.sync || 0, trust: p.trust && +p.trust[b] || 0, unsealed: !!(p.unsealed && p.unsealed[b]), tails: info.tails | 0, level: +pr.level || 1, name: String(pr.name || "").slice(0, 24) };
}

/* ---------------- 1: the confirm card (explicit, held; PC / touch / controller) */
export const HOLD_MS = 2000, SKIP_MS = 2000, SKIP_AFTER = 2;
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function lockInput(on) {
  const s = SLg(), I = s && s.input; if (!I) return;
  if (on) { if (L.inPrev === null) L.inPrev = I.enabled !== false; I.enabled = false; }
  else if (L.inPrev !== null) { const back = L.inPrev; L.inPrev = null; if (!L.ask && !L.cine && now() >= L.lock) I.enabled = back && !(s.vexSpeaking); }
}
export function ask(P) {
  const D = d(); if (!D || !D.body || L.ask) return false;
  const b = (pw() || {}).beast, name = (S157_BEASTS[b] || {}).name || "your tailed beast"; stats.asks++;
  const el = D.createElement("div"); el.id = "s157ask"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
  el.innerHTML = `<div class="s157card"><div class="s157kick">BARYON MODE</div><h2>The Final Sacrifice</h2>
<p>Baryon Mode burns your chakra and <b>${esc(name)}</b>'s life force together. When the timer runs out, your partner is gone.</p>
<ul><li>You lose the beast, its cloaks and chakra modes, its abilities and its inner realm.</li>
<li>Respawning, reloading or reconnecting will not undo it.</li>
<li>You keep your level, items, weapons and every other jutsu.</li>
<li>Only an ancient path may ever bring your partner back.</li></ul>
<div class="s157row"><button class="s157hold" type="button"><span class="s157fill"></span><span class="s157lbl">Hold to say: ${esc(S157_CONFIRM)}</span></button>
<button class="s157no" type="button">Not now</button></div><div class="s157hint">Hold the button, hold Enter or hold A for 2 seconds. Esc or B cancels.</div></div>`;
  D.body.appendChild(el); lockInput(true);
  const hold = el.querySelector(".s157hold"), fill = el.querySelector(".s157fill");
  const A = L.ask = { el, P, t0: 0, src: "", done: false, padA: false, padB: false };
  const start = (src) => { if (!A.t0) { A.t0 = now(); A.src = src; } }, stop = (src) => { if (A.src === src) { A.t0 = 0; A.src = ""; fill.style.width = "0%"; } };
  hold.addEventListener("pointerdown", (e) => { e.preventDefault(); start("ptr"); }); ["pointerup", "pointerleave", "pointercancel"].forEach((k) => hold.addEventListener(k, () => stop("ptr")));
  el.querySelector(".s157no").addEventListener("click", () => closeAsk(false));
  A.key = (e) => { if (e.code === "Escape") { e.preventDefault(); e.stopPropagation(); closeAsk(false); } else if (e.code === "Enter" || e.code === "NumpadEnter") { e.preventDefault(); e.stopPropagation(); if (e.type === "keydown") start("key"); else stop("key"); } };
  D.addEventListener("keydown", A.key, true); D.addEventListener("keyup", A.key, true);
  A.tick = () => { if (A.done) return; const g = padBtns(); if (!g.a) A.padA = true; if (g.a && A.padA) start("pad"); else stop("pad");   /* A must be let go once first: no confirm from a button already held */ if (g.b && !A.padB) closeAsk(false); A.padB = g.b;
    if (A.t0) { const k = Math.min(1, (now() - A.t0) / HOLD_MS); fill.style.width = (k * 100).toFixed(1) + "%"; if (k >= 1) closeAsk(true); } };
  return true;
}
export function closeAsk(yes) {
  const A = L.ask; if (!A || A.done) return; A.done = true; L.ask = null;
  try { const D = d(); D.removeEventListener("keydown", A.key, true); D.removeEventListener("keyup", A.key, true); A.el.remove(); } catch (e) {}
  lockInput(false); if (yes) commit(A.P).catch(err); else toast("Baryon Mode cancelled");
}
export async function commit(P) {
  P = P || powers(); if (!P) return false;
  const lock = typeof P.formLock === "function" ? P.formLock(S157_FORM) : null; if (lock) return refuse("lock", lock);
  const b = (pw() || {}).beast; if (!S157_beastOk(b)) return refuse("beast", "No tailed beast is sealed inside you");
  const r = await send("commit", { beast: b, confirm: S157_CONFIRM, snap: snapNow() });
  if (!(r.j && r.j.committed)) return refuse("srv", (r.j && NO_TXT[r.j.no]) || "Couldn't reach the server, so Baryon Mode stays sealed. Try again.");
  stats.commits++; L.pend = { beast: b, until: r.j.until || now() + S157_MAX_MS, t0: now() };
  L.allow++; let ok = false; try { ok = P.enterForm(S157_FORM, !1, !1); } finally { L.allow--; }
  if (ok) toast("There is no turning back now", "warn"); return ok;
}

/* ---------------- 2: the Powers hooks (hg157 guard) */
function wrapOne(P, k, mk) {
  const orig = P[k]; if (typeof orig !== "function") return false; const on = F173 ? wgOn173() : hg157on("slWrapGuard");
  if (orig.__s157 || (on && (hg157has(orig, "s157") || hg157cap(orig, "__slDepth", k)))) return true;
  if (F173) { const hk = HK173.get(P); if (hk && hk[k] === orig) return true; if (hk && hk[k] && hg157has(orig, "s157")) return true; }
  const w = mk(orig); if (on) hg157mark(w, orig, "__slDepth", "s157"); w.__s157 = 1;
  try { P[k] = w; stats.wraps[k] = (stats.wraps[k] | 0) + 1; if (F173) { const hk = HK173.get(P) || {}; hk[k] = w; HK173.set(P, hk); } return true; } catch (e) { return false; }
}
export function hookPowers(P) {
  P = P || powers(); if (!P) return false;
  wrapOne(P, "enterForm", (orig) => function (e, t, i) {
    if (killed()) return orig.apply(this, arguments);
    if (e === S157_FORM && !L.allow && active() && this.form !== S157_FORM) {
      if (S.me && S.me.vessel) return orig.apply(this, arguments);          // no beast: the game refuses it with its own text
      const lock = typeof this.formLock === "function" ? this.formLock(e) : null; if (lock) return orig.apply(this, arguments);
      if (i) return refuse("silent");                                      // never a sacrifice without the card
      ask(this); return false;
    }
    if (e !== S157_FORM && this.form === S157_FORM && pending()) return refuse("locked", "The Final Sacrifice can't be stopped now");
    return orig.apply(this, arguments);
  });
  wrapOne(P, "action", (orig) => function (e, t) {
    if (!killed() && e === S157_FORM && this.form === S157_FORM && pending()) return refuse("release", "The Final Sacrifice can't be stopped now");
    return orig.apply(this, arguments);
  });
  wrapOne(P, "stepForm", (orig) => function (e, t) {
    if (!killed() && e < 0 && this.form === S157_FORM && pending()) return refuse("step", "The Final Sacrifice can't be stopped now");
    return orig.apply(this, arguments);
  });
  wrapOne(P, "endForm", (orig) => function (e) {
    const was = this.form === S157_FORM, out = orig.apply(this, arguments);
    try { if (was && !killed() && pending()) settle("end"); } catch (x) { err(x); }
    return out;
  });
  return true;
}

/* ---------------- 3: settle, apply, enforce, restore */
export function settle(why) {
  const b = pendBeast(); if (!b || L.settling) return false; L.settling = true; stats.settles++;
  const pr = profile(), snap = (L.pend && L.pend.snap) || snapNow(); L.pend = null;
  applySacrifice(b);                     // local first: the commit is already on the server, which settles on its own anyway
  L.localCine = b; startCine(b, { snap, why, name: pr && pr.name });
  sendExpire().catch(err); return true;
}
async function sendExpire() {
  L.settleAt = now();
  const r = await send("expire", { tx: L.expTx || (L.expTx = rid()) });
  if (r.j && (r.j.sacrificed || (r.j.me && r.j.me.state !== "pending"))) { L.settling = false; L.expTx = null; return true; }
  return false; // retried from the loop
}
export function applySacrifice(beast) {
  const P = powers(), p = pw(), pr = profile(); if (!p) return false;
  try { if (P && P.form && typeof P.endForm === "function") { L.allow++; try { P.endForm(!1); } finally { L.allow--; } } } catch (e) { err(e); }
  if (p.beast) { p.beast = null; p.sync = 0; stats.applied++; }
  if (pr) { pr.s157 = { designation: S157_DESIGNATION, former: beast, at: now(), v: S157_VERSION };
    pr.titlesOwned = pr.titlesOwned || []; if (!pr.titlesOwned.includes(S157_TITLE)) { pr.titlesOwned.push(S157_TITLE); toast(`🏷 New title: "${S157_TITLE}" (pick it in Stats)`, "good"); } }
  save(); return true;
}
export function reconcile() {
  if (!known()) return;
  const me = S.me, p = pw(), P = powers();
  if (me.state === "pending") {
    if (!L.pend && !L.settling && !L.cine) L.pend = { beast: me.beast, until: me.until, t0: now() };
    if (P && P.form !== S157_FORM && !L.settling && !L.cine) settle("reload");   // reload / reconnect: no Baryon to come back to
    return;
  }
  L.pend = null;   /* the server says nothing is pending: a stale local pend must not settle twice */
  if (L.settling && me.state !== "pending") { L.settling = false; L.expTx = null; }
  const ok173 = !!(W.BEAST173 && W.BEAST173.okFor(me));   // up173: restored by the owner command on this device
  if (me.vessel && p && p.beast && !ok173) { p.beast = null; p.sync = 0; stats.stripped++; save(); toast("Your vessel is empty. Your partner gave everything at the end.", "warn"); }
  const pr = profile();
  if (me.vessel && !ok173 && pr && !(pr.s157 && pr.s157.designation)) { pr.s157 = { designation: me.designation, former: me.former && me.former.beast, at: me.former && me.former.at, v: S157_VERSION }; pr.titlesOwned = pr.titlesOwned || []; if (me.title && !pr.titlesOwned.includes(me.title)) pr.titlesOwned.push(me.title); save(); }
  if (me.cine && me.former && L.localCine === me.cine.beast) { L.played[me.former.at] = 1; L.localCine = null; }   /* this sacrifice already played here */
  if (me.cine && !L.cine && !L.played[me.former && me.former.at]) startCine(me.cine.beast, { snap: me.cine.snap, why: "owed", name: pr && pr.name, at: me.former && me.former.at });
  if (me.restore && !L.ackBusy) applyRestore(me.restore).catch(err);
}
export async function applyRestore(R) {
  const p = pw(), pr = profile(); if (!p || !R || !S157_beastOk(R.beast)) return false; L.ackBusy = true;
  try {
    try { if (W.BEAST173) W.BEAST173.restore(R.by === "owner" ? "owner" : "quest", pr, { server: 1 }); } catch (e) { err(e); }   // up173
    if (p.beast !== R.beast) { p.beast = R.beast; const s = R.snap || {}; p.sync = Math.max(0, Math.min(100, +s.sync || 0));
      p.trust = p.trust || {}; p.trust[R.beast] = Math.max(+p.trust[R.beast] || 0, +s.trust || 0); if (s.unsealed) { p.unsealed = p.unsealed || {}; p.unsealed[R.beast] = true; }
      if (pr && pr.s157) pr.s157.designation = ""; stats.restored++; save(); toast(`${(S157_BEASTS[R.beast] || {}).name || "Your partner"} is with you again`, "good"); }
    const r = await send("ack", {}); return !!(r.j && (r.j.acked || r.j.acked === false));
  } finally { L.ackBusy = false; }
}

/* ---------------- 4: the farewell (2D canvas, deterministic timeline) */
// per beast: the realm sky (top, horizon), the water tint, the beast's glow, the musical root (Hz) and its lines.
// Every line is original. P = the player speaks, B = the beast.
export const LOOK = {
  ninetails: { sky: ["#1a0605", "#6b1d0c"], water: "#1b0d0b", glow: "#ff6a1a", root: 146.8, fur: "#e8561a", eye: "#ff2a10" },
  onetail: { sky: ["#140f07", "#6e5428"], water: "#18130b", glow: "#e2c27a", root: 130.8, fur: "#cfa86c", eye: "#f3e08a" },
  twotails: { sky: ["#03101a", "#0c4a6e"], water: "#07121a", glow: "#4ac8ff", root: 155.6, fur: "#23306a", eye: "#9ee8ff" },
  threetails: { sky: ["#03120f", "#1d5e57"], water: "#061513", glow: "#6fe0c8", root: 110.0, fur: "#6a8a80", eye: "#ffb23a" },
  fourtails: { sky: ["#1a0703", "#7a2b08"], water: "#1c0d07", glow: "#ff8a2a", root: 98.0, fur: "#b8302a", eye: "#ffd04a" },
  fivetails: { sky: ["#10101a", "#5d6a8a"], water: "#10121a", glow: "#e8f0ff", root: 174.6, fur: "#ebe2d2", eye: "#ff6060" },
  sixtails: { sky: ["#0b1410", "#5e8a6a"], water: "#0b1410", glow: "#c8f0d8", root: 164.8, fur: "#dce8e6", eye: "#7a5aff" },
  seventails: { sky: ["#06130a", "#2f7a3a"], water: "#08130b", glow: "#8cff7a", root: 185.0, fur: "#5ab94a", eye: "#ffe04a" },
  eighttails: { sky: ["#0d0716", "#4a2a6e"], water: "#0d0a14", glow: "#c08aff", root: 87.3, fur: "#9a6a9a", eye: "#ffd27a" },
  tentails: { sky: ["#050508", "#2a2238"], water: "#08070c", glow: "#b0a0ff", root: 73.4, fur: "#4a3a6a", eye: "#ff3030" },
};
export const LINES = {
  ninetails: [["B", "So. The fire finally burned through both of us."], ["P", "I knew what Baryon would cost. I chose it anyway."],
    ["B", "I remember the first day. You were small and furious, shouting at my cage like it owed you something."],
    ["B", "Every fight since then I felt your heartbeat through the bars. Somewhere along the road it started to sound like mine."],
    ["P", "You were never my prisoner. Not to me."], ["B", "Then let a free beast choose too. I gave you the last of my chakra. Win with it."],
    ["B", "And don't you dare stop walking forward. Bump my fist, kid. One last time."]],
  onetail: [["B", "Quiet out here, isn't it? No wind. No sand. Just us."], ["P", "You always hated quiet."],
    ["B", "I hated being alone in it. You were the first one who stayed awake to listen to me."],
    ["B", "All those nights on the dunes, we argued until sunrise. I won most of them. Don't argue."],
    ["P", "I'm not arguing. Not tonight."], ["B", "Then hear this once: you were never the cage. You were the shelter."], ["B", "Give me your fist. Let the desert remember it."]],
  twotails: [["B", "They say cats always land on their feet. I suppose I finally didn't."], ["P", "You caught me every time I fell."],
    ["B", "You were reckless. I was proud. Together we were a very bright and very dangerous fire."],
    ["B", "I liked the way you never once flinched from my flames. Even the first time, when I meant to frighten you."],
    ["P", "You did frighten me. I stayed anyway."], ["B", "That is exactly why I chose you. Now hold your head up, little spark."], ["B", "One touch of the paw. Then go and burn brighter than I did."]],
  threetails: [["B", "Slowly now. There is no current here to fight."], ["P", "You always told me to slow down."],
    ["B", "And you never listened. You charged into every storm, and I pulled my shell over us both."],
    ["B", "I carried you through deep water you never even saw. I would carry you through it again."],
    ["P", "I saw it. I just never said thank you."], ["B", "You are saying it now. The tide hears everything, even what we don't say."], ["B", "Rest your hand against mine. Then swim on without me."]],
  fourtails: [["B", "Ha. Look at you, still standing. I trained that into you."], ["P", "You trained it into me with a lot of shouting."],
    ["B", "Mountains don't move unless something hits them hard enough. You hit me hard enough."],
    ["B", "Every time you got knocked down, I felt the lava in your chest rise up again. That was you, not me."],
    ["P", "It was both of us."], ["B", "Then keep half of it. Keep the half that gets back up."], ["B", "Fist. Now. A proper one, like I taught you."]],
  fivetails: [["B", "Breathe. The mist is thin here. You can see far."], ["P", "I can see you. That's enough."],
    ["B", "We ran a thousand roads together, you and I. You never once asked me to slow my stride."],
    ["B", "When you were tired, I lent you steam. When I was tired, you lent me your stubbornness."],
    ["P", "I'll keep running. I promise."], ["B", "Good. Run for both of us now, and never toward anything that isn't worth it."], ["B", "Raise your hand. Let us finish the race together."]],
  sixtails: [["B", "Don't cry yet. Bubbles pop if you cry on them."], ["P", "That isn't how bubbles work."],
    ["B", "Isn't it? You believed me for a whole summer. You were sweet like that."],
    ["B", "I healed your cuts, and you healed something in me I didn't know was broken. That was a fair trade."],
    ["P", "I don't want it to end."], ["B", "Nothing gentle ever truly ends. It just becomes part of whoever it touched."], ["B", "Touch my hand, softly. There. You'll carry me like that."]],
  seventails: [["B", "Ha! We flew so high today, didn't we? Higher than ever."], ["P", "Too high. We're not coming down together."],
    ["B", "You laughed the first time I lifted you off the ground. Nobody laughs. Everybody screams."],
    ["B", "I liked that about you. You always looked up first and worried later."],
    ["P", "Who's going to catch me now?"], ["B", "You will. You learned to fly a long time ago. You just liked the company."], ["B", "Wing to hand, then. Fly on, little friend."]],
  eighttails: [["B", "Listen. Even here there is a rhythm: the water, your heart, mine."], ["P", "Yours is slowing down."],
    ["B", "It is. But it kept time with yours through every storm and every tide. That is a long song."],
    ["B", "You used to drum on my horns when you couldn't sleep. Terrible beat. I loved it."],
    ["P", "I'll keep the beat. I won't let it stop."], ["B", "Good. A song only ends when the last one listening forgets it. So don't forget."], ["B", "Fist to fist. Strong and steady. That's the last note."]],
  tentails: [["B", "I am older than every mountain you have climbed. I did not expect to end in a puddle."], ["P", "It isn't a puddle. It's ours."],
    ["B", "Yes. Ours. Before you, I was only hunger and memory. You gave me a name I could stand."],
    ["B", "I watched the whole world through your eyes. It is smaller and kinder than I remembered."],
    ["P", "Then stay and keep watching."], ["B", "I will, in the only way left to me: through everything you do next."], ["B", "Your hand, vessel. Let the oldest chakra meet the youngest heart."]],
};
export const lineDur = (s) => Math.max(3.6, Math.min(8, 2.4 + 0.052 * String(s).length));
// the timeline: every segment, its start and end (seconds). The realm part (arrive..fade) is always >= 30 s.
export function timeline(beast) {
  const lines = LINES[beast] || LINES.ninetails, T = {}; let t = 0;
  const seg = (k, len) => { T[k] = [t, t + len]; t += len; };
  seg("faint", 6); seg("arrive", 8);
  const L0 = t, talk = []; for (const [who, text] of lines) { const len = lineDur(text); talk.push({ who, text, t0: t, t1: t + len }); t += len + 0.6; } T.talk = [L0, t];
  seg("bump", 9); seg("fade", 11); seg("after", 18);
  T.total = t; T.lines = talk; T.realm = T.fade[1] - T.arrive[0]; return T;
}
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const seg01 = (t, a) => ease((t - a[0]) / (a[1] - a[0]));
export function phaseAt(T, t) { for (const k of ["faint", "arrive", "talk", "bump", "fade", "after"]) if (t < T[k][1]) return k; return "end"; }
// the camera: x, y (scene units 0..1000 x 0..562) and zoom; crossfades between shots (no hard cut)
export function camAt(T, t) {
  const wide = { x: 500, y: 290, z: 1 }, ph = phaseAt(T, t);
  const shot = (who) => (who === "B" ? { x: 650, y: 220, z: 1.7 } : who === "P" ? { x: 340, y: 300, z: 1.9 } : wide);
  const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
  if (ph === "faint") return { x: 500, y: 290, z: 1 + 0.25 * seg01(t, T.faint) };
  if (ph === "arrive") return mix({ x: 500, y: 290, z: 1.25 }, wide, seg01(t, [T.arrive[0], T.arrive[0] + 2.5]));
  if (ph === "talk") { let prev = wide, cur = wide;
    for (let i = 0; i < T.lines.length; i++) { const l = T.lines[i]; if (t >= l.t0 - 0.3) { prev = i ? shot(T.lines[i - 1].who) : wide; cur = shot(l.who); if (t < l.t0 + 1.4) return mix(prev, cur, ease((t - l.t0 + 0.3) / 1.7)); } }
    return cur; }
  if (ph === "bump") { const last = shot((T.lines[T.lines.length - 1] || {}).who), close = { x: 500, y: 300, z: 2.6 };
    return t < T.bump[0] + 4 ? mix(last, close, seg01(t, [T.bump[0], T.bump[0] + 3])) : mix(close, { x: 500, y: 290, z: 1.6 }, seg01(t, [T.bump[1] - 2, T.bump[1]])); }
  if (ph === "fade") return mix({ x: 500, y: 290, z: 1.6 }, { x: 380, y: 300, z: 1.15 }, seg01(t, T.fade));
  if (ph === "after") { const a = T.after; return t < a[0] + 11 ? { x: 470, y: 380, z: 1.8 } : mix({ x: 470, y: 380, z: 1.8 }, { x: 500, y: 300, z: 0.75 }, seg01(t, [a[0] + 11, a[1]])); }
  return wide;
}
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }

export function drawBeast(g, beast, x, y, s, a, t, dis) {
  if (L.fig3d) return;   // up173: the real beast model draws it
  const Lk = LOOK[beast] || LOOK.ninetails, B = S157_BEASTS[beast] || S157_BEASTS.ninetails, rig = B.rig, tails = B.tails;
  if (a <= 0.01) return; g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(s, s);
  g.shadowColor = Lk.glow; g.shadowBlur = 30; g.fillStyle = Lk.fur; g.strokeStyle = Lk.fur;
  // tails (or tentacles), fanned behind
  g.lineCap = "round";
  for (let i = 0; i < tails; i++) { const k = tails > 1 ? i / (tails - 1) - 0.5 : 0, sw = Math.sin(t * 1.3 + i) * 0.08;
    g.lineWidth = rig === "ox" ? 22 : rig === "slug" || rig === "beetle" ? 0 : 18; if (!g.lineWidth) break;
    g.beginPath(); g.moveTo(60, -40); g.bezierCurveTo(130, -60 - 60 * Math.abs(k), 150 + 40 * k, -140 - 90 * (0.6 - Math.abs(k)), 120 + 140 * (k + sw), -230 + 60 * Math.abs(k)); g.stroke(); }
  if (rig === "beetle") { g.fillStyle = hexA(Lk.glow, 0.35); for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 70, -120, 40, 120, sx * 0.5 + Math.sin(t * 6) * 0.1, 0, Math.PI * 2); g.fill(); } g.fillStyle = Lk.fur; }
  // body
  g.beginPath(); if (rig === "slug") g.ellipse(0, -60, 120, 70, 0, 0, Math.PI * 2); else g.ellipse(0, -90, 90, 95, 0, 0, Math.PI * 2); g.fill();
  if (rig === "turtle") { g.fillStyle = hexA("#2a3a36", 1); g.beginPath(); g.ellipse(10, -110, 105, 80, 0, Math.PI, 0); g.fill(); g.fillStyle = Lk.fur; }
  // legs / arms (slug: none)
  if (rig !== "slug") for (const lx of [-50, 45]) { g.beginPath(); g.ellipse(lx, -12, 24, 34, 0, 0, Math.PI * 2); g.fill(); }
  // head
  const hy = rig === "slug" ? -130 : -205, hr = rig === "ape" ? 58 : 52;
  g.beginPath(); g.ellipse(0, hy, hr, hr * 0.9, 0, 0, Math.PI * 2); g.fill();
  if (rig === "fox" || rig === "cat") for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 20, hy - 40); g.lineTo(sx * 48, hy - (rig === "fox" ? 110 : 85)); g.lineTo(sx * 52, hy - 22); g.closePath(); g.fill(); }
  if (rig === "ox" || rig === "ten" || rig === "horse") for (const sx of [-1, 1]) { g.lineWidth = 12; g.beginPath(); g.moveTo(sx * 30, hy - 35); g.quadraticCurveTo(sx * 85, hy - 60, sx * 70, hy - 110); g.stroke(); }
  if (rig === "slug") for (const sx of [-1, 1]) { g.lineWidth = 8; g.beginPath(); g.moveTo(sx * 18, hy - 30); g.lineTo(sx * 30, hy - 80); g.stroke(); }
  if (rig === "fox" || rig === "cat" || rig === "horse") { g.beginPath(); g.ellipse(-48, hy + 14, 30, 18, 0, 0, Math.PI * 2); g.fill(); } // snout, facing the player (left)
  // eyes (the ten-tails has one)
  g.shadowBlur = 18; g.shadowColor = Lk.eye; g.fillStyle = Lk.eye;
  const eyes = rig === "ten" ? [[-12, hy - 8, 13]] : rig === "slug" ? [[-30, hy - 82, 7], [6, hy - 82, 7]] : [[-30, hy - 8, 8], [8, hy - 10, 8]];
  for (const [ex, ey, er] of eyes) { g.beginPath(); g.ellipse(ex, ey, er, er * (rig === "fox" || rig === "cat" ? 0.55 : 1), -0.2, 0, Math.PI * 2); g.fill(); }
  g.restore();
  if (dis > 0) { const R = rnd(beast.length * 97 + 7); g.save(); for (let i = 0; i < 90; i++) { const px = x + (R() - 0.5) * 220 * s, py = y - R() * 300 * s - dis * 220 * s * (0.4 + R()), pa = Math.max(0, (1 - dis) * (0.3 + R() * 0.7) * (a + 0.3));
      if (pa <= 0.01) continue; g.fillStyle = hexA(Lk.glow, pa); g.beginPath(); g.arc(px, py, (1.5 + R() * 3) * s, 0, Math.PI * 2); g.fill(); } g.restore(); }
}
// the player: a simple original silhouette (dark cloth, a glowing rim). pose: stand, faint, lie, rise, kneel, fist
export function drawPlayer(g, x, y, s, pose, k, rim) {
  if (L.fig3d) return;   // up173: the real player model draws it
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#15121a"; g.strokeStyle = "#15121a"; g.shadowColor = rim || "#ff8a3a"; g.shadowBlur = 14; g.lineCap = "round";
  const limb = (x1, y1, x2, y2, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  if (pose === "lie") { g.beginPath(); g.ellipse(0, -10, 55, 12, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(-62, -12, 11, 0, Math.PI * 2); g.fill(); limb(-20, -6, -40, 6, 7); g.restore(); return; }
  const knee = pose === "kneel" ? 1 : pose === "rise" ? 1 - k * 0.5 : 0, drop = knee * 26 + (pose === "faint" ? k * 40 : 0);
  limb(0, -50 + drop, -10, -25 + drop * 0.6, 9); limb(-10, -25 + drop * 0.6, -8, 0, 9);                 // back leg
  if (knee) { limb(0, -50 + drop, 18, -30 + drop * 0.7, 9); limb(18, -30 + drop * 0.7, 18, -4, 9); } else { limb(0, -50, 8, -25, 9); limb(8, -25, 10, 0, 9); }
  g.beginPath(); g.ellipse(0, -78 + drop, 15, 30, pose === "faint" ? k * 0.6 : pose === "kneel" ? 0.25 : 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(pose === "kneel" ? 8 : 0, -118 + drop, 12, 0, Math.PI * 2); g.fill();                   // head (looks down when kneeling)
  if (pose === "fist") { const r = Math.min(1, k); limb(8, -96, 8 + 40 * r, -96 - 20 * r, 7); g.beginPath(); g.arc(8 + 44 * r, -98 - 20 * r, 7, 0, Math.PI * 2); g.fill(); limb(-6, -96, -10, -60, 7); }
  else if (pose === "kneel") { limb(6, -95 + drop, 22, -80 + drop, 7); limb(-4, -95 + drop, 18, -84 + drop, 7); }  // hands held up in front
  else { limb(8, -96 + drop, 12, -60 + drop, 7); limb(-6, -96 + drop, -10, -60 + drop, 7); }
  g.restore();
}
// one frame of the whole farewell at time t (seconds). w, h: canvas pixels. Pure drawing: tests and the preview call it too.
export function drawFrame(g, w, h, beast, t, T) {
  T = T || timeline(beast); const Lk = LOOK[beast] || LOOK.ninetails, ph = phaseAt(T, t), cam = camAt(T, t);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.shadowBlur = 0; g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  const sc = Math.min(w / 1000, h / 562) * cam.z; g.setTransform(sc, 0, 0, sc, w / 2 - cam.x * sc, h / 2 - cam.y * sc);
  const out = { ph, cam, beastA: 0, playerPose: "", lineIx: -1, lid: 0, overlay: 1, silent: false };
  if (ph === "faint" || ph === "after") {
    const ground = "#2a2320", aft = ph === "after"; g.fillStyle = aft ? "#3a3532" : "#2b1208"; g.fillRect(-2000, -2000, 5000, 2370); g.fillStyle = ground; g.fillRect(-2000, 370, 5000, 2000);
    const R = rnd(31); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(20,18,18,${0.25 + R() * 0.4})`; g.beginPath(); g.ellipse(R() * 1000, 150 + R() * 200, 60 + R() * 120, 30 + R() * 50, 0, 0, Math.PI * 2); g.fill(); } // smoke
    for (let i = 0; i < 6; i++) { g.fillStyle = "#1a1615"; g.fillRect(80 + i * 160 + R() * 40, 260 + R() * 40, 26 + R() * 30, 120); }     // broken pillars
    if (!aft) { const k = seg01(t, T.faint), aura = 1 - k; if (aura > 0) { g.fillStyle = hexA("#ff5a1a", 0.45 * aura); g.beginPath(); g.ellipse(500, 300, 90 * (1 + k), 140 * (1 + k), 0, 0, Math.PI * 2); g.fill(); }
      drawPlayer(g, 500, 372, 1.3, "faint", k, "#ff6a2a"); out.playerPose = "faint"; out.overlay = 1; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(0,0,0,${ease((t - 3.5) / 2.5)})`; g.fillRect(0, 0, w, h); return out; }
    const a0 = T.after[0], u = t - a0; let pose = "lie", k = 0; if (u > 4) { pose = "rise"; k = Math.min(1, (u - 4) / 3); } if (u > 7) pose = "kneel";
    drawPlayer(g, 470, 380, 1.4, pose, k, "#6a6a80"); out.playerPose = pose;
    if (u > 8 && u < 13) { const tk = (u - 8) / 5; g.fillStyle = "rgba(150,200,255,0.8)"; for (let i = 0; i < 3; i++) { const ty = 380 - 160 + ((tk * 3 + i * 0.33) % 1) * 60; g.beginPath(); g.arc(470 + 10, ty, 2.2, 0, Math.PI * 2); g.fill(); } }  // tears
    g.setTransform(1, 0, 0, 1, 0, 0);
    const lid = u < 1.2 ? 1 : u < 2 ? 1 - ease((u - 1.2) / 0.8) * 0.6 : u < 2.4 ? 0.4 + ease((u - 2) / 0.4) * 0.6 : u < 3.6 ? 1 - ease((u - 2.4) / 1.2) : 0; out.lid = lid;   // eyes open (with a blink)
    if (lid > 0) { g.fillStyle = "#000"; g.fillRect(0, 0, w, h * lid / 2); g.fillRect(0, h - h * lid / 2, w, h * lid / 2); }
    out.overlay = 1 - ease((u - (T.after[1] - a0 - 3)) / 3); g.fillStyle = "rgba(0,0,0,0)"; return out;
  }
  // the realm: sky, horizon, shallow water with the reflection
  const fadeK = ph === "fade" ? seg01(t, T.fade) : 0, light = 1 - 0.65 * fadeK;
  const sky = g.createLinearGradient(0, -300, 0, 300); sky.addColorStop(0, Lk.sky[0]); sky.addColorStop(1, fadeK > 0 ? mixHex(Lk.sky[1], "#1a1d26", fadeK) : Lk.sky[1]);
  g.fillStyle = sky; g.fillRect(-2000, -2000, 5000, 2300);
  const R = rnd(beast.length * 13 + 3); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${(0.15 + R() * 0.5) * light})`; g.fillRect(R() * 1400 - 200, R() * 260 - 150, 1.6, 1.6); } // stars
  g.fillStyle = hexA(Lk.glow, 0.18 * light); g.beginPath(); g.ellipse(650, 40, 120, 120, 0, 0, Math.PI * 2); g.fill();           // a low moon in the beast's colour
  g.fillStyle = Lk.water; g.fillRect(-2000, 300, 5000, 2000);
  const ar = seg01(t, T.arrive), bx = ph === "arrive" ? 1000 - 360 * ar : 640, by = 300 + 80, bs = 0.95;
  let ba = ph === "arrive" ? Math.min(1, ar * 1.6) : 1, dis = 0;
  if (ph === "fade") { ba = 1 - seg01(t, [T.fade[0], T.fade[0] + 7]); dis = seg01(t, [T.fade[0], T.fade[0] + 8]); }
  out.beastA = ba; out.silent = ph === "fade" && t > T.fade[0] + 2.5;
  const bump = ph === "bump" ? seg01(t, [T.bump[0], T.bump[0] + 3]) : ph === "fade" ? 1 : 0;
  const ppose = ph === "bump" || (ph === "fade" && t < T.fade[0] + 3) ? "fist" : "stand"; out.playerPose = ppose;
  const drawAll = () => { drawBeast(g, beast, bx, by, bs, ba, t, dis); drawPlayer(g, 340, 380, 1.15, ppose, bump, Lk.glow);
    if (ph === "bump") { const p = Math.max(0, Math.sin((t - T.bump[0] - 3) * 2.2)); if (t > T.bump[0] + 3) { g.fillStyle = hexA(Lk.glow, 0.25 + 0.5 * p); g.beginPath(); g.arc(400, 255, 18 + 26 * p, 0, Math.PI * 2); g.fill(); } } };
  drawAll(); g.save(); g.translate(0, 760); g.scale(1, -1); g.globalAlpha = 0.22 * light; drawAll(); g.restore();   // reflection in the water
  g.strokeStyle = `rgba(255,255,255,${0.12 * light})`; g.lineWidth = 1.2; for (let i = 0; i < 7; i++) { const rr = ((t * 0.25 + i / 7) % 1); g.beginPath(); g.ellipse(340, 382, 30 + 220 * rr, (30 + 220 * rr) * 0.12, 0, 0, Math.PI * 2); g.globalAlpha = 1 - rr; g.stroke(); } g.globalAlpha = 1;
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (ph === "talk") out.lineIx = T.lines.findIndex((l) => t >= l.t0 && t < l.t1 + 0.6);
  const vig = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75); vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, `rgba(0,0,0,${0.55 + 0.3 * fadeK})`); g.fillStyle = vig; g.fillRect(0, 0, w, h);
  const inK = 1 - seg01(t, [T.arrive[0], T.arrive[0] + 2]), outK = ph === "fade" ? seg01(t, [T.fade[1] - 2, T.fade[1]]) : 0;
  if (inK > 0 || outK > 0) { g.fillStyle = `rgba(0,0,0,${Math.max(inK, outK)})`; g.fillRect(0, 0, w, h); }
  return out;
}
function mixHex(a, b, k) { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), m = (s) => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k); return `rgb(${m(16)},${m(8)},${m(0)})`; }

/* ---- the score: intro2.js I2Audio (the game's own synth). Events fire once each, in order; a skip stops them. */
let I2 = null;
async function loadI2() { if (I2 !== null) return I2; I2 = false; try { let q = new URL(import.meta.url).search; try { const gs = d() && d().querySelector('script[src*="game.js"]'); if (gs) q = new URL(gs.src, d().baseURI).search; } catch (x) {} const u = new URL("intro2.js" + q, import.meta.url).href; /* same query as game.js: the one shared intro2 module */ const m = await import(u); I2 = m && m.I2Audio ? m : false; } catch (e) { I2 = false; } return I2; }
export function score(T, beast) {
  const Lk = LOOK[beast] || LOOK.ninetails, f = Lk.root, E = [];
  E.push({ t: 0.2, k: "heart" }, { t: 1.4, k: "heart" }, { t: 2.8, k: "heart" }, { t: 3.6, k: "fall" });
  for (let i = 0; i < 3; i++) E.push({ t: T.arrive[0] + 2 + i * 1.8, k: "step", f: 40 + (f % 30) });
  for (let t = T.arrive[0]; t < T.fade[0] + 2; t += 4) E.push({ t, k: "pad", f });
  for (const l of T.lines) if (l.who === "B") E.push({ t: l.t0, k: "voice", f });
  E.push({ t: T.bump[0] + 3, k: "bump", f }); E.push({ t: T.fade[0] + 1.5, k: "chime", f });
  // T.fade[0]+2.5 .. T.fade[1]: silence (spec: no music while the beast disappears)
  E.push({ t: T.after[0], k: "wind" }, { t: T.after[0] + 6, k: "wind" }, { t: T.after[0] + 4, k: "far" }, { t: T.after[0] + 12, k: "wind" });
  return E.sort((a, b) => a.t - b.t);
}
function play(A, e) {
  if (!A || !A.ok) return; const t = A._t();
  try { A.out.gain.value = A.vol();
    if (e.k === "heart" || e.k === "wind") A.cue(e.k);
    else if (e.k === "fall") A._tone(t, 2.5, 220, 0.12, "sine", 55);
    else if (e.k === "step") A.boom(t, 0.35, e.f);
    else if (e.k === "pad") for (const m of [1, 1.2, 1.5]) A._tone(t, 4.8, e.f * m, 0.035, "sine");
    else if (e.k === "voice") { A._tone(t, 1.1, e.f / 2, 0.06, "sawtooth", e.f / 2.2); A._noise(t, 1.2, 300, 0.6, 0.05, "lowpass", 160); }
    else if (e.k === "bump") { A._tone(t, 0.3, 90, 0.5, "sine", 40); for (const m of [2, 3, 4]) A._tone(t + 0.1, 2.5, e.f * m, 0.04, "triangle"); }
    else if (e.k === "chime") A._tone(t, 2.2, e.f * 4, 0.05, "sine", e.f * 2);
    else if (e.k === "far") A.boom(t, 0.25, 50);
  } catch (x) {}
}

/* ---- the player of the farewell (overlay, skip, input lock, SL.cineActive) */
export function startCine(beast, o) {
  o = o || {}; if (!S157_beastOk(beast)) beast = "ninetails"; if (L.cine) return false;
  const T = timeline(beast), C = L.cine = { beast, T, t: 0, t0: now(), o, done: false, ev: score(T, beast), ei: 0, skipT0: 0, skipSrc: "", el: null, cv: null, g: null, sub: null, A: null, ownCine: false, wait: true };
  stats.cines++; L.played[o.at || "x"] = 1; lockInput(true); L.lock = Infinity;
  L.hpFloor = 0;
  const D = d();
  if (D && D.body) {
    const el = C.el = D.createElement("div"); el.id = "s157cine";
    el.innerHTML = `<canvas></canvas><div class="s157sub"><b></b><span></span></div><button class="s157skip" type="button"><i></i><span>Hold to skip</span></button>`;
    D.body.appendChild(el); C.cv = el.querySelector("canvas"); C.g = C.cv.getContext ? C.cv.getContext("2d") : null; C.sub = el.querySelector(".s157sub"); C.chip = el.querySelector(".s157skip");
    const st = (src) => { if (!C.skipT0 && C.t > SKIP_AFTER) { C.skipT0 = now(); C.skipSrc = src; } }, sp = (src) => { if (C.skipSrc === src) { C.skipT0 = 0; C.skipSrc = ""; } };
    C.chip.addEventListener("pointerdown", (e) => { e.preventDefault(); st("ptr"); }); ["pointerup", "pointerleave", "pointercancel"].forEach((k) => C.chip.addEventListener(k, () => sp("ptr")));
    C.key = (e) => { if (e.code === "Escape" || e.code === "Space") { e.preventDefault(); e.stopPropagation(); if (e.type === "keydown") st("key"); else sp("key"); } };
    D.addEventListener("keydown", C.key, true); D.addEventListener("keyup", C.key, true); C.st = st; C.sp = sp;
  }
  loadI2().then((m) => { if (m && !C.done) { try { C.A = new m.I2Audio((W.SL && W.SL.settings) || {}, null); C.A.resume(); } catch (e) {} } });
  return true;
}
function padBtns() { try { const n = W.navigator, ps = n && n.getGamepads ? n.getGamepads() : []; for (const p of ps || []) if (p && p.connected !== false && p.buttons) return { a: !!(p.buttons[0] && p.buttons[0].pressed), b: !!(p.buttons[1] && p.buttons[1].pressed) }; } catch (e) {} return { a: false, b: false }; }
export function cineTick(dt) {
  const C = L.cine; if (!C || C.done) return;
  const s = SLg();
  if (C.wait) { const p = player(), dead = p && (p.state === "dead" || p.hp <= 0); if ((s && s.cineActive && s.cine && !s.cine.__s157) || dead) return; C.wait = false; L.hpFloor = p && p.hp > 0 ? p.hp : 0;   // another cutscene / dead: wait; the floor is the hp you wake into the farewell with
    if (s) { C.ownCine = true; s.cineActive = true; s.cine = { __s157: 1, update() {}, end() { finishCine(true); }, get t() { return C.t; }, seek(k) { C.t = k; } }; } }
  C.t += Math.min(0.1, Math.max(0, dt));
  const p = player(); if (p && L.hpFloor > 0 && p.hp < L.hpFloor) p.hp = L.hpFloor;               // nobody can kill you while the farewell plays
  const g = padBtns(); if (C.st) { if (g.b) C.st("pad"); else C.sp("pad"); }
  if (C.skipT0) { const k = Math.min(1, (now() - C.skipT0) / SKIP_MS); if (C.chip) C.chip.style.setProperty("--k", k.toFixed(3)); if (k >= 1) { stats.skips++; return finishCine(true); } } else if (C.chip) C.chip.style.setProperty("--k", "0");
  while (C.ei < C.ev.length && C.ev[C.ei].t <= C.t) play(C.A, C.ev[C.ei++]);
  if (C.g && C.cv) { const D = d(), dpr = Math.min(2, W.devicePixelRatio || 1), cw = Math.round((C.cv.clientWidth || (W.innerWidth || 800)) * dpr), ch = Math.round((C.cv.clientHeight || (W.innerHeight || 450)) * dpr);
    if (C.cv.width !== cw || C.cv.height !== ch) { C.cv.width = cw; C.cv.height = ch; }
    b3on173(C); const r = drawFrame(C.g, cw, ch, C.beast, C.t, C.T); b3up173(C, r, cw, ch); if (C.el) C.el.style.opacity = String(Math.max(0, Math.min(1, r.overlay)));
    paintSub(C, r.lineIx); }
  if (C.t >= C.T.total) finishCine(false);
}
/* up173: the real models (BEAST173.cine3d), 2D only when off / lite / failed */
function b3on173(C) { if (C.b3 || C.b3no) return; C.b3no = 1; try { C.b3 = W.BEAST173 && W.BEAST173.cine3d ? W.BEAST173.cine3d(C.cv, C.beast, { glow: (LOOK[C.beast] || LOOK.ninetails).glow }) : null; } catch (e) { C.b3 = null; } L.fig3d = !!C.b3; }
function b3up173(C, r, cw, ch) { if (!C.b3) return; let ok = false; try { ok = C.b3.update(W.BEAST173.farewellArgs(r, C.T, C.t, cw, ch)); } catch (e) { ok = false; } if (!ok) { try { C.b3.dispose(); } catch (e) {} C.b3 = null; L.fig3d = false; } }
function paintSub(C, ix) {
  if (!C.sub) return; if (C.subIx === ix) return; C.subIx = ix;
  if (ix < 0) { C.sub.classList.remove("on"); return; }
  const l = C.T.lines[ix], nm = l.who === "B" ? (S157_BEASTS[C.beast] || {}).name : (C.o.name || "You");
  C.sub.querySelector("b").textContent = nm || ""; C.sub.querySelector("span").textContent = l.text; C.sub.classList.add("on");
}
export function finishCine(skipped) {
  const C = L.cine; if (!C || C.done) return; C.done = true; L.cine = null;
  try { C.b3 && C.b3.dispose(); } catch (e) {} C.b3 = null; L.fig3d = false;   // up173
  try { const D = d(); if (C.key) { D.removeEventListener("keydown", C.key, true); D.removeEventListener("keyup", C.key, true); } C.el && C.el.remove(); } catch (e) {}
  try { C.A && C.A.close(); } catch (e) {}
  const s = SLg(); if (C.ownCine && s && s.cine && s.cine.__s157) { s.cineActive = false; s.cine = null; }
  L.lock = now() + (skipped ? 1500 : 3500); L.hpFloor = 0;                        // no immediate movement after waking up
  L.seenOwed = { tx: rid() }; sendSeen().catch(err);
  toast(`${S157_DESIGNATION}. ${(S157_BEASTS[C.beast] || {}).name || "Your partner"} is gone, but not forgotten.`, "warn");
}
async function sendSeen() { const o = L.seenOwed; if (!o || o.busy) return; o.busy = true; try { const r = await send("seen", { tx: o.tx }); if (r.s === 200 && r.j && r.j.ok) { L.seenOwed = null; stats.seen++; } } finally { o.busy = false; } }
// test / owner preview only: plays the farewell of any beast with no server call and no save change
export function replay(beast) { if (L.cine) return false; return startCine(beast || "ninetails", { why: "replay", at: "replay" + now(), name: (profile() || {}).name }); }

/* ---------------- loop */
let hookT = 0, lastT = 0, retryT = 0;
export function tick(t) {
  t = t || now(); const dt = lastT ? (t - lastT) / 1000 : 0; lastT = t;
  if (killedC()) { if (L.ask) closeAsk(false); if (L.cine) finishCine(true); }
  if (t >= S.nextFetch) { S.nextFetch = t + (pending() || L.cine ? 15000 : S.live ? 90000 : 60000); refresh().catch(err); }
  if (t - hookT > 3000) { hookT = t; if (!killedC()) hookPowers(); }
  if (L.ask && L.ask.tick) L.ask.tick();
  if (L.cine) cineTick(dt); else if (L.inPrev !== null && t >= L.lock && !L.ask) lockInput(false);
  if (!killedC()) {
    const P = powers();
    if (pending() && P && P.form !== S157_FORM && !L.settling && !L.cine && L.allow === 0 && L.pend && t - (L.pend.t0 || 0) > 500) settle("lost");   // left Baryon some other way
    if (L.settling && t - retryT > 5000 && t - L.settleAt > 4000) { retryT = t; sendExpire().catch(err); }
    if (L.seenOwed && !L.seenOwed.busy && t - retryT > 5000) { retryT = t; sendSeen().catch(err); }
  }
}
function idle173() { return !L.ask && !L.cine && L.inPrev === null && !L.settling && !L.seenOwed && !pending(); }
function loop() { try { tick(); } catch (e) { err(e); } if (F173 && idle173()) { Z173.idle++; setTimeout(loop, 250); return; } Z173.busy++; W.requestAnimationFrame ? W.requestAnimationFrame(loop) : setTimeout(loop, 50); }
function css() { /* the stylesheet ships as sac157.css (linked by index.html) */ }
export const API = { VERSION: VER, CORE: { S157_VERSION, S157_BEASTS, S157_CONFIRM, S157_MAX_MS, S157_DESIGNATION, S157_TITLE, S157_DAWN, S157_view, S157_fix, S157_snap }, S, L, stats,
  active, killed, known, pending, refresh, replay, timeline, LINES, LOOK, drawFrame, state: () => (S.me ? JSON.parse(JSON.stringify(S.me)) : null) };
export function boot() {
  if (W.__s157Booted) return; W.__s157Booted = true; W.SLSac157 = API; css();
  loop();
}
if (typeof window !== "undefined" && !W.__s157NoBoot) boot();
