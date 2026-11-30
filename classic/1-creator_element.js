// up68: the element spin moves from the first load into the character creator.
// Loaded by game.js next to cc.js (Gw imports it, same ?v= query) and hooked by two tiny game.js edits:
//   Gw  -> run(ccModule, deps, opts, kit)   wraps cc.js creator2 and adds an "Element" tab
//   zu  -> SLce.apply(profile, args, fx)    writes the rolled elements into the new profile with the game's own Fp
// Same odds (the game's Ex with its weights and luck multiplier), same two slots, same rule (the two must differ),
// one free spin per slot exactly like the old first-load spin (the first roll of an empty slot is free).
// Old saves with no element still get the old spin on load (game.js o_ is untouched).
const W = typeof window !== "undefined" ? window : globalThis;
const KEY = "shinobi_legacy_pending_el";
export const cfg = { rng: null, spinMs: 2200 };

const ls = () => { try{ return W.localStorage || null; }catch(e){ return null; } };
const storyOn = () => !!W.__slStoryOn;
const storySlot = () => { try{ return (W.__slStoryBoot && W.__slStoryBoot.slot | 0) || 0; }catch(e){ return 0; } };
function keyFor(slot){ return storyOn() ? "slCE_story_" + storySlot() : KEY; }
function readPend(slot){
  const s = ls(); if(!s) return null;
  try{ const v = JSON.parse(s.getItem(keyFor(slot)) || "null"); if(v && Array.isArray(v.el) && (storyOn() || v.slot === slot)) return v; }catch(e){}
  return null;
}
function writePend(slot, el){ const s = ls(); if(!s) return; try{ s.setItem(keyFor(slot), JSON.stringify({ slot, el, t: Date.now() })); }catch(e){} }
function clearPend(){ const s = ls(); if(!s) return; try{ s.removeItem(keyFor()); }catch(e){} }

/* Which creator opens get the element step: every new character in the Main World, and Story Mode's new life
   (Story Mode opens the real creator in "edit" mode before any profile is loaded). The in-game "change your look"
   (edit mode with a loaded profile) never shows it. */
export function wants(opts){
  const mode = (opts && opts.mode) || "new";
  if(mode === "new") return true;
  if(mode === "edit" && storyOn()){ const sl = W.SL; return !(sl && sl.profile); }
  return false;
}

function css(doc){
  if(doc.getElementById("ceStyle")) return;
  const st = doc.createElement("style"); st.id = "ceStyle";
  st.textContent = `
.cc2 #ceBody .ceSlot{margin:10px 0 16px;padding:10px;border-radius:14px;border:1px solid rgba(212,169,84,.25);background:rgba(0,0,0,.25)}
.cc2 #ceBody .ceSlot.need{border-color:#e2bb68;box-shadow:0 0 0 1px rgba(226,187,104,.35) inset}
.cc2 #ceBody .ceRes{min-height:22px;margin-top:8px;font-weight:800}
.cc2 #ceBody .ceRes small{display:block;font-weight:600;color:rgba(243,233,214,.7)}
.cc2 #ceBody .ceBtn{width:100%;margin-top:8px;height:46px;border-radius:12px;border:1px solid #f3d48a;background:linear-gradient(180deg,#e9c16a,#b8852f 60%,#946421);color:#1d1306;font-weight:900;letter-spacing:.06em;cursor:pointer}
.cc2 #ceBody .ceBtn.alt{background:rgba(255,255,255,.05);color:#f3e2bf;border-color:rgba(212,169,84,.45)}
.cc2 #ceBody .ceBtn:disabled{opacity:.45;cursor:default}
.cc2 #ceBody .ceOdds{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;font-size:12px}
.cc2 #ceBody .ceOdds span{padding:3px 8px;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
.cc2 #ceBody .ceAff{font-size:12px;color:#ffb36a;margin-top:6px}
.cc2 #ceBody p{font-size:13px;color:rgba(243,233,214,.75);margin:6px 0}
.cc2 #ceNote{font-size:12px;color:#ffcf7a;padding:0 20px 6px}
.cc2 #creatorDone[aria-disabled="true"]{filter:grayscale(.55) brightness(.8)}`;
  doc.head.append(st);
}

export function run(cc, deps, opts, kit){
  if(!wants(opts) || !kit || !kit.Ex || !kit.Xl || !kit.lt) return cc.creator2(deps, opts);
  if(!kit.JT) kit = { ...kit, JT: n => ({ name: kit.lt[n].name, short: (kit.Wa ? kit.Wa[n] + " " : "") + kit.lt[n].name.replace(" Release", ""), color: kit.lt[n].color, tier: kit.Bs ? kit.Bs(n) : "Common" }) };
  const doc = W.document || globalThis.document, h = deps.h, sfx = deps.sfx || kit.V || {};
  const slot = (() => { try{ return deps.currentSlot ? deps.currentSlot() : 0; }catch(e){ return 0; } })();
  const prev = readPend(slot);
  const st = { el: prev ? [prev.el[0] || null, prev.el[1] || null].map(e => kit.lt[e] ? e : null) : [null, null], busy: false };
  if(st.el[0] && st.el[0] === st.el[1]) st.el[1] = null;
  const story = (opts.mode || "new") !== "new";
  const userDone = opts.onDone;
  let ret = null;
  const o2 = { ...opts, onDone: a => {
    try{ if(a && typeof a === "object") a.elements = st.el.slice(); }catch(e){}
    if(story) W.__slCEstash = { el: st.el.slice(), t: Date.now() };
    else clearPend();
    return userDone(a);
  } };
  ret = cc.creator2(deps, o2);
  try{ decorate(); }catch(e){ try{ console.warn("up68 element step", e); }catch(e2){} }
  return ret;

  function decorate(){
    const root = ret && ret.el; if(!root) return;
    const tabs = root.querySelector(".ccTabs"), body = root.querySelector("#ccBody"), done = root.querySelector("#creatorDone");
    if(!tabs || !body || !done) return;
    css(doc);
    if(ret.state) ret.state.elements = st.el.slice();
    const tab = h("button", { class: "ccTab", role: "tab", "data-cctab": "element", id: "ccTab_element" }, h("i", {}, "\u{1F300}"), "Element");
    const clanTab = root.querySelector("#ccTab_clan");
    if(clanTab) clanTab.after(tab); else if(tabs.firstChild) tabs.firstChild.before(tab); else tabs.append(tab);
    const pane = h("div", { class: "ccBody", id: "ceBody", style: { display: "none" } });
    body.after(pane);
    const note = h("div", { id: "ceNote" }, "");
    const lock = root.querySelector("#ccLockNote");
    if(lock && lock.parentNode) lock.after(note);
    let open = false;
    const setOn = id => tabs.querySelectorAll(".ccTab").forEach(t => { const c = t.getAttribute("data-cctab") === id; t.classList.toggle("on", c); t.setAttribute("aria-selected", String(c)); });
    const show = () => { open = true; body.style.display = "none"; pane.style.display = ""; setOn("element"); paint(); };
    const hide = () => { if(!open) return; open = false; pane.style.display = "none"; body.style.display = ""; };
    tab.addEventListener("click", ev => { ev.stopPropagation(); if(!open){ try{ sfx.ui && sfx.ui(); }catch(e){} show(); } });
    tabs.addEventListener("click", ev => {
      const t = ev.target && ev.target.closest ? ev.target.closest(".ccTab") : null;
      if(!t || t === tab || !open) return;
      hide(); setOn(t.getAttribute("data-cctab"));
    }, true);
    // Create stays locked until element 1 is spun: the click is caught before cc.js finishes the character
    const wouldFinish = () => {
      const s = ret.state || {};
      if(story) return true;
      let nameOk = true; try{ nameOk = !(cc.nameError && cc.nameError(s.name)); }catch(e){}
      const rolling = ret.roller && ret.roller.state && ret.roller.state.rolling;
      return nameOk && !!s.clan && !rolling;
    };
    root.addEventListener("click", ev => {
      const d = ev.target && ev.target.closest ? ev.target.closest("#creatorDone") : null;
      if(!d) return;
      if(st.busy || (!st.el[0] && wouldFinish())){
        ev.stopImmediatePropagation(); ev.preventDefault();
        try{ sfx.error && sfx.error(); }catch(e){}
        show();
        const b = pane.querySelector("#ceSpin0"); if(b){ b.classList.remove("shake"); b.offsetWidth; b.classList.add("shake"); try{ b.scrollIntoView && b.scrollIntoView({ block: "center" }); }catch(e){} }
      }
    }, true);
    const reels = [null, null];
    const tierCol = t => (kit.en && kit.en[t]) || "#fff";
    function oddsFor(i){
      const ex = i ? [st.el[0]].filter(Boolean) : [];
      let rows = null; try{ rows = kit.d2 ? kit.d2(ex) : null; }catch(e){}
      if(!rows){ const pool = kit.Xl.filter(x => !ex.includes(x.id)), tot = pool.reduce((a, x) => a + x.w, 0); rows = pool.map(x => ({ ...x, pct: x.w / tot * 100 })); }
      return h("div", { class: "ceOdds" }, rows.map(r => h("span", { style: { color: kit.lt[r.id].color, borderColor: tierCol(r.tier) } }, `${kit.Wa[r.id]} ${kit.lt[r.id].name.replace(" Release", "")} ${+r.pct.toFixed(1)}%`)));
    }
    function affLine(){
      const s = ret.state || {}, c = s.clan && kit.me && kit.me[s.clan], aff = c && c.aff;
      if(!aff || !kit.lt[aff]) return null;
      const has = st.el.includes(aff);
      return h("div", { class: "ceAff" }, has ? `\u{1F525} ${c.name} affinity: ${kit.lt[aff].name} boosted (\u221215% chakra, 1.5\u00D7 xp)` : `${c.name} affinity: ${kit.lt[aff].name} gets a clan boost if you roll it`);
    }
    function slotBox(i){
      const e = st.el[i];
      if(!reels[i]){ try{ reels[i] = kit.dw(kit.Xl.map(x => x.id), kit.JT, e || kit.Xl[0].id); }catch(err){ reels[i] = null; } }
      const info = e ? kit.JT(e) : null;
      const can = !e && !st.busy && (i === 0 || !!st.el[0]);
      const btn = h("button", { class: "ceBtn" + (i ? " alt" : ""), id: "ceSpin" + i, disabled: !can, onclick: () => spin(i) },
        e ? `\u2714 Element ${i + 1} rolled` : st.busy ? "Spinning\u2026" : i ? "\u{1F300} Spin element 2 (optional)" : "\u{1F300} Spin your element");
      const res = h("div", { class: "ceRes", id: "ceRes" + i, style: { color: info ? info.color : "" } },
        info ? `${kit.Wa[e]} ${kit.lt[e].name}` : i ? "Optional: free now, or later in Menu \u2192 Bloodline \u2192 Elements" : "Not rolled yet",
        info ? h("small", { style: { color: tierCol(info.tier) } }, `${info.tier} \u00B7 +${Math.round((kit.zp[info.tier] || .1) * 100)}% damage on ${kit.lt[e].name} jutsu \u00B7 1.5\u00D7 mastery xp`) : null);
      return h("div", { class: "ceSlot" + (!i && !e ? " need" : ""), "data-ceslot": String(i) },
        h("h4", {}, `Element ${i + 1}`, h("em", {}, i ? "second nature" : "required")),
        reels[i] ? reels[i].el : null, btn, res, e ? null : oddsFor(i));
    }
    function paint(){
      const ex = ret.state; if(ex) ex.elements = st.el.slice();
      const need = !st.el[0];
      done.setAttribute("aria-disabled", String(need));
      done.setAttribute("title", need ? "Spin your element first" : "");
      note.textContent = need ? "\u{1F300} Spin your element (Element tab) before you begin." : "";
      note.style.display = need ? "" : "none";
      const dot = tab.querySelector(".dot");
      if(need && !dot) tab.append(h("span", { class: "dot" })); else if(!need && dot) dot.remove();
      if(!open) return;
      const top = pane.scrollTop;
      while(pane.children.length) pane.children[0].remove();
      pane.append(h("div", { class: "ccPane", "data-ccpane": "element" },
        h("div", { class: "ccSec" }, h("h4", {}, "Chakra nature", h("em", {}, st.el[0] ? kit.lt[st.el[0]].name : "Spin to discover")),
          h("p", {}, "You carry two chakra natures. Jutsu of an element you hold hit harder and train its mastery 1.5\u00D7 faster. The two must be different. Each slot gets one free spin here; rerolls later use Element Spin Scrolls."),
          affLine()),
        slotBox(0), slotBox(1)));
      pane.scrollTop = top;
    }
    async function spin(i){
      if(st.busy || st.el[i] || (i && !st.el[0])) return;
      st.busy = true; paint();
      const ex = [st.el[1 - i]].filter(Boolean);
      const el = kit.Ex(cfg.rng || Math.random, ex);
      st.el[i] = null;
      try{ if(reels[i]) await reels[i].spin(el, cfg.spinMs); }catch(e){}
      st.el[i] = el; st.busy = false;
      writePend(slot, st.el.slice());
      if(ret.state) ret.state.elements = st.el.slice();
      try{ sfx.rollReveal && sfx.rollReveal(kit.JT(el).tier); }catch(e){}
      try{ kit.ZT && kit.ZT(el); }catch(e){}
      paint();
      return el;
    }
    ret.element = { state: st, show, hide, spin, paint, isOpen: () => open };
    // cc.js re-renders its own clan pane when the clan roll lands; keep the affinity line in step on the next open
    paint();
  }
}

/* zu hook: put the creator's elements into the brand-new profile the same way the old spin did (Fp: slot, starter
   element jutsu, jutsu-slot cleanup). Invalid or duplicate values are refused by Fp itself. */
export function apply(p, args, fx){
  try{
    if(!p || !fx || !fx.Fp || !fx.zr) return p;
    let el = args && Array.isArray(args.elements) ? args.elements : null;
    if(!el && storyOn() && W.__slCEstash && Array.isArray(W.__slCEstash.el)){ el = W.__slCEstash.el; W.__slCEstash = null; clearPend(); }
    if(!el || !el[0]) return p;
    fx.zr(p);
    for(let i = 0; i < 2; i++) if(el[i] && !p.elements[i]) fx.Fp(p, i, el[i]);
    if(p.elements[0]) p.elRoll.cc = 1;
  }catch(e){ try{ console.warn("up68 apply", e); }catch(e2){} }
  return p;
}

W.SLce = { run, apply, wants, cfg, KEY };
