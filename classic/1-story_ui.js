/* ============================================================
   Shinobi Legacy: Remastered - Story Mode (up62): the interface.
   - the "shinobi intelligence archive" (STORY, TIMELINE, MISSIONS, MEMORIES, RELATIONSHIPS, SQUAD, CHARACTER, SETTINGS),
     every tab rendered from engine data by a pure renderer (renderTab) that tests run without a browser
   - dialogue box (speaker, portrait slot, typewriter, choices), cinematic layer (letterbox, captions, fades, painted
     cards, skip), origin creation screen, story slot picker, interact prompt, toasts, music cues (WebAudio, original)
   Imports nothing from the game; story_rt.js passes in what it needs.
   ============================================================ */
const W = globalThis;
const doc = () => W.document || null;

/* ---------- tiny DOM builder (the same shape the game uses) ---------- */
export function h(tag, attrs, ...kids){
  const d = doc(), e = d.createElement(tag);
  for(const [k, v] of Object.entries(attrs || {})){
    if(v == null || v === false) continue;
    if(k === "class") e.className = v; else if(k === "style" && typeof v === "object") Object.assign(e.style, v);
    else if(k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
    else if(k === "html") e.innerHTML = v; else e.setAttribute(k, v === true ? "" : v);
  }
  for(const c of kids.flat(9)){ if(c == null || c === false) continue; e.append(c.nodeType ? c : d.createTextNode(String(c))); }
  return e;
}

export const CSS = `
#slStArc,#slStDlg,#slStCine,#slStOrigin,#slStPick{--ink:#0b0c11;--ink2:#12141b;--line:rgba(217,180,106,.22);--gold:#d9b46a;--red:#c8323c;--txt:#ece6da;--mut:#9c958a;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--txt)}
#slStArc{position:fixed;inset:0;z-index:9400;display:flex;align-items:center;justify-content:center;background:rgba(4,5,8,.72);backdrop-filter:blur(3px)}
#slStArc .arc{position:relative;width:min(980px,100%);height:min(680px,100dvh);display:flex;flex-direction:column;background:linear-gradient(180deg,#14161e,#0b0c11 70%);border:1px solid var(--line);border-radius:6px;box-shadow:0 30px 90px rgba(0,0,0,.7);overflow:hidden}
#slStArc .arc:before{content:"";position:absolute;inset:6px;border:1px solid rgba(200,50,60,.25);border-radius:3px;pointer-events:none}
#slStArc header{display:flex;align-items:center;gap:12px;padding:14px 18px 8px}
#slStArc header .seal{width:34px;height:34px;border-radius:50%;border:1.5px solid var(--red);display:flex;align-items:center;justify-content:center;color:var(--red);font:700 16px serif}
#slStArc header h2{margin:0;font:600 13px/1.2 system-ui;letter-spacing:.28em;color:var(--gold)}
#slStArc header small{display:block;font-size:11px;letter-spacing:.08em;color:var(--mut);margin-top:3px}
#slStArc header .x{margin-left:auto;background:none;border:1px solid var(--line);color:var(--txt);border-radius:6px;width:34px;height:34px;font-size:16px;cursor:pointer}
#slStArc nav{display:flex;gap:2px;padding:0 14px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid var(--line)}
#slStArc nav::-webkit-scrollbar{display:none}
#slStArc nav button{flex:0 0 auto;background:none;border:0;border-bottom:2px solid transparent;color:var(--mut);font:600 11px system-ui;letter-spacing:.16em;padding:11px 10px 9px;cursor:pointer}
#slStArc nav button.on{color:var(--txt);border-bottom-color:var(--red)}
#slStArc .bd{flex:1;overflow:auto;padding:16px 20px 22px}
.slSt h3{margin:0 0 6px;font:600 17px/1.3 system-ui;color:#f3e7cf}
.slSt .k{font:600 10px system-ui;letter-spacing:.2em;color:var(--gold);text-transform:uppercase;margin:16px 0 8px}
.slSt p{margin:4px 0;font-size:13px;line-height:1.5;color:#cfc8bb}
.slSt .mut{color:var(--mut);font-size:12px}
.slSt .card{border:1px solid rgba(255,255,255,.07);border-left:2px solid var(--red);background:rgba(255,255,255,.025);border-radius:4px;padding:10px 12px;margin:0 0 8px}
.slSt .card.done{border-left-color:#5f8a5a}.slSt .card.ahead{border-left-color:#555;opacity:.7}
.slSt .obj{display:flex;gap:8px;font-size:13px;padding:3px 0;color:#e2dccf}.slSt .obj i{font-style:normal;width:16px;color:var(--gold)}
.slSt .obj.done{color:#8fb889}.slSt .obj.failed{color:#e07a7a}.slSt .obj.opt{color:#b9b0a0}.slSt .obj.missed{color:#777;text-decoration:line-through}
.slSt .tl{position:relative;padding-left:22px}.slSt .tl:before{content:"";position:absolute;left:7px;top:4px;bottom:4px;width:1px;background:var(--line)}
.slSt .tl .ev{position:relative;margin:0 0 12px}.slSt .tl .ev:before{content:"";position:absolute;left:-19px;top:5px;width:9px;height:9px;border-radius:50%;background:var(--red);box-shadow:0 0 0 3px #0b0c11}
.slSt .tl .ev b{font-size:13px;color:#f3e7cf}.slSt .tl .ev .age{font:600 10px system-ui;letter-spacing:.14em;color:var(--gold);margin-right:8px}
.slSt .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}
.slSt .mem{border:1px solid rgba(255,255,255,.07);border-radius:4px;padding:10px 12px;background:linear-gradient(160deg,rgba(217,180,106,.06),transparent)}
.slSt .mem b{display:block;font-size:13px;color:#f3e7cf;margin-bottom:4px}.slSt .mem .tone{font-size:10px;letter-spacing:.14em;color:var(--mut);text-transform:uppercase}
.slSt .rel{display:grid;grid-template-columns:38px 1fr;gap:10px;align-items:center;border-bottom:1px solid rgba(255,255,255,.05);padding:8px 0}
.slSt .pt{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 15px system-ui;background:#262833;border:1px solid var(--line);color:var(--gold)}
.slSt .bar{display:grid;grid-template-columns:76px 1fr 34px;gap:8px;align-items:center;font-size:11px;color:var(--mut);margin-top:3px}
.slSt .bar s{display:block;height:5px;background:#22242c;border-radius:3px;position:relative;overflow:hidden;text-decoration:none}
.slSt .bar s u{position:absolute;top:0;bottom:0;background:var(--gold);border-radius:3px;text-decoration:none}
.slSt .bar s u.neg{background:var(--red)}
.slSt dl{display:grid;grid-template-columns:130px 1fr;gap:6px 12px;margin:0;font-size:13px}.slSt dt{color:var(--mut)}.slSt dd{margin:0;color:#ece6da}
.slSt .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.slSt .btn,#slStOrigin .btn,#slStPick .btn{background:#1c1e27;border:1px solid var(--line);color:var(--txt);font:600 12px system-ui;letter-spacing:.06em;padding:9px 14px;border-radius:5px;cursor:pointer;min-height:38px}
.slSt .btn.pri,#slStOrigin .btn.pri,#slStPick .btn.pri{background:var(--red);border-color:var(--red);color:#fff}
.slSt .btn.ghost{background:none}
.slSt label.tg{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.05);font-size:13px}
.slSt select{background:#1c1e27;color:var(--txt);border:1px solid var(--line);border-radius:5px;padding:6px}
#slStDlg{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9350;width:min(760px,calc(100% - 20px));display:flex;gap:12px;align-items:flex-start;background:linear-gradient(180deg,rgba(18,19,26,.96),rgba(10,11,15,.97));border:1px solid var(--line);border-radius:6px;padding:14px 16px 12px;box-shadow:0 16px 50px rgba(0,0,0,.6);cursor:pointer;user-select:none}
#slStDlg.cine{z-index:9520}
#slStDlg .pt{flex:0 0 auto;width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 20px system-ui;background:#262833;border:1.5px solid var(--gold);color:var(--gold)}
#slStDlg .pt.nar{border-color:#555;color:#888;font-size:22px}
#slStDlg .tx{flex:1;min-width:0}
#slStDlg .who{font:600 11px system-ui;letter-spacing:.18em;color:var(--gold);text-transform:uppercase;margin-bottom:4px;min-height:13px}
#slStDlg .say{font-size:15px;line-height:1.55;color:#f1ebe0;min-height:46px}
#slStDlg .say.nar{font-style:italic;color:#d6cfc2}
#slStDlg .ch{display:flex;flex-direction:column;gap:6px;margin-top:10px}
#slStDlg .ch button{text-align:left;background:rgba(200,50,60,.08);border:1px solid rgba(200,50,60,.45);color:#f1ebe0;font-size:14px;padding:9px 12px;border-radius:5px;cursor:pointer}
#slStDlg .ch button:hover,#slStDlg .ch button:focus{background:rgba(200,50,60,.22);outline:none}
#slStDlg .ch button b{color:var(--gold);margin-right:8px;font-size:12px}
#slStDlg .nx{position:absolute;right:12px;bottom:8px;font-size:11px;color:var(--mut);animation:slStB 1.2s infinite}
@keyframes slStB{50%{opacity:.3}}
#slStCine{position:fixed;inset:0;z-index:9500;pointer-events:none}
#slStCine .lb{position:absolute;left:0;right:0;height:11vh;background:#000;transition:transform .6s ease}
#slStCine .lb.t{top:0}#slStCine .lb.b{bottom:0}
#slStCine .fade{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .9s ease}
#slStCine canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .8s ease}
#slStCine canvas.on{opacity:1}
#slStCine .cap{position:absolute;left:50%;bottom:calc(11vh + 18px);transform:translateX(-50%);width:min(820px,calc(100% - 28px));text-align:center;font-size:clamp(14px,2.2vw,19px);line-height:1.5;color:#f4eee2;text-shadow:0 2px 10px #000,0 0 2px #000;opacity:0;transition:opacity .5s}
#slStCine .cap.on{opacity:1}#slStCine .cap b{display:block;font:600 11px system-ui;letter-spacing:.22em;color:var(--gold);margin-bottom:4px;text-transform:uppercase}
#slStCine .skip{position:absolute;right:14px;top:calc(11vh + 10px);pointer-events:auto;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.25);color:#ddd;border-radius:5px;padding:6px 12px;font:600 11px system-ui;letter-spacing:.12em;cursor:pointer}
#slStCine .tint{position:absolute;inset:0;opacity:0;transition:opacity 2s;background:radial-gradient(120% 80% at 50% 0,rgba(255,70,20,.35),rgba(120,10,0,.18) 50%,transparent 80%);mix-blend-mode:screen}
#slStCine .tint.on{opacity:1}
#slStSky{position:fixed;inset:0;z-index:5;pointer-events:none;opacity:0;transition:opacity 3s;background:radial-gradient(110% 70% at 50% -10%,rgba(255,60,10,.28),rgba(90,0,0,.16) 55%,transparent 85%);mix-blend-mode:screen}
#slStSky.on{opacity:1}
#slStPrompt{position:fixed;left:50%;bottom:28%;transform:translateX(-50%);z-index:9300;display:none;align-items:center;gap:8px;background:rgba(10,11,15,.88);border:1px solid var(--gold,#d9b46a);color:#f3e7cf;border-radius:6px;padding:8px 14px;font:600 13px system-ui;cursor:pointer}
#slStPrompt kbd{border:1px solid #777;border-radius:4px;padding:1px 6px;font:600 11px monospace;color:#ddd}
#slStToast{position:fixed;left:50%;top:calc(70px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:9360;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none}
#slStToast div{background:rgba(10,11,15,.92);border:1px solid rgba(217,180,106,.5);color:#f3e7cf;border-radius:6px;padding:7px 14px;font:600 13px system-ui;box-shadow:0 8px 24px rgba(0,0,0,.5);animation:slStT 3.6s forwards}
@keyframes slStT{0%{opacity:0;transform:translateY(-6px)}8%,85%{opacity:1;transform:none}100%{opacity:0}}
#slStBan{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:9360;text-align:center;pointer-events:none;animation:slStT 4.2s forwards}
#slStBan small{display:block;font:600 11px system-ui;letter-spacing:.32em;color:#d9b46a}
#slStBan b{display:block;font:700 clamp(22px,4vw,36px) system-ui;letter-spacing:.06em;color:#f4eee2;text-shadow:0 3px 18px #000}
#slStBan span{display:block;font-size:13px;color:#cfc8bb;margin-top:4px;text-shadow:0 2px 8px #000}
.bnTrack.slStTrk{cursor:pointer;color:#f3d79a!important;pointer-events:auto}
#slStOrigin,#slStPick{position:fixed;inset:0;z-index:9600;overflow:auto;background:radial-gradient(120% 80% at 50% 0,#1b1418,#0b0c11 60%,#06070a)}
#slStOrigin .wrap,#slStPick .wrap{max-width:760px;margin:0 auto;padding:28px 18px 60px}
#slStOrigin h1,#slStPick h1{margin:0;font:600 12px system-ui;letter-spacing:.34em;color:var(--gold)}
#slStOrigin h2,#slStPick h2{margin:6px 0 18px;font:700 clamp(22px,4vw,30px) system-ui;color:#f4eee2}
#slStOrigin .f{margin:0 0 16px}#slStOrigin .f>b{display:block;font:600 10px system-ui;letter-spacing:.2em;color:var(--gold);margin-bottom:7px;text-transform:uppercase}
#slStOrigin input,#slStOrigin select{width:100%;box-sizing:border-box;background:#14161e;border:1px solid var(--line);color:var(--txt);border-radius:5px;padding:10px;font-size:15px}
#slStOrigin .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#slStOrigin .opts{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
#slStOrigin .opt{text-align:left;background:#14161e;border:1px solid var(--line);color:var(--txt);border-radius:5px;padding:10px 12px;cursor:pointer;font-size:13px}
#slStOrigin .opt.on{border-color:var(--red);background:rgba(200,50,60,.12)}
#slStOrigin .opt small{display:block;color:var(--mut);margin-top:4px;line-height:1.4}
#slStOrigin .err{color:#ff8a8a;font-size:13px;min-height:18px}
#slStPick .slot{display:flex;align-items:center;gap:12px;border:1px solid var(--line);border-radius:6px;padding:12px 14px;margin-bottom:10px;background:#12141b}
#slStPick .slot .i{flex:1}#slStPick .slot b{font-size:15px}#slStPick .slot small{display:block;color:var(--mut);margin-top:3px}
@media (max-width:560px){#slStArc .arc{height:100dvh;border-radius:0}#slStArc .bd{padding:12px 14px 18px}.slSt dl{grid-template-columns:105px 1fr}#slStOrigin .two{grid-template-columns:1fr}#slStDlg{bottom:8px;padding:12px}#slStDlg .pt{width:40px;height:40px;font-size:16px}#slStDlg .say{font-size:14px}}
`;
export function css(){ const d = doc(); if(!d || d.getElementById("slStCss")) return; const s = d.createElement("style"); s.id = "slStCss"; s.textContent = CSS; (d.head || d.body).append(s); }

/* ---------- toasts, banner, prompt ---------- */
export function toast(text){ const d = doc(); if(!d) return; css(); let t = d.getElementById("slStToast"); if(!t){ t = h("div", { id: "slStToast" }); d.body.append(t); } const n = h("div", {}, text); t.append(n); setTimeout(() => n.remove(), 3700); }
export function banner(kick, title, sub){ const d = doc(); if(!d) return; css(); const o = d.getElementById("slStBan"); o && o.remove(); const b = h("div", { id: "slStBan" }, h("small", {}, kick || ""), h("b", {}, title || ""), sub ? h("span", {}, sub) : null); d.body.append(b); setTimeout(() => b.remove(), 4300); }
let promptCb = null;
export function prompt(label, key, cb){
  const d = doc(); if(!d) return; css(); let p = d.getElementById("slStPrompt");
  if(!label){ if(p) p.style.display = "none"; promptCb = null; return; }
  if(!p){ p = h("div", { id: "slStPrompt", onclick: () => promptCb && promptCb() }); d.body.append(p); }
  promptCb = cb; const k = W.SL && W.SL.isTouch ? "" : (key || "E");
  if(p.dataset.l !== label + k){ p.dataset.l = label + k; p.replaceChildren(...(k ? [h("kbd", {}, k)] : []), h("span", {}, label)); }
  p.style.display = "flex";
}
export function sky(on){ const d = doc(); if(!d) return; css(); let s = d.getElementById("slStSky"); if(!s){ s = h("div", { id: "slStSky" }); d.body.append(s); } s.classList.toggle("on", !!on); }

/* ---------- portraits ---------- */
const PCOL = { mother: "#d98aa0", father: "#7ea6d9", guardian: "#b9a7e0", carrier: "#d9b46a", elder: "#9fd0c0", midwife: "#e6d6a8", genzo: "#c9b48a", kitten: "#bbbbbb" };
function portrait(key, who){
  const ch = (String(who || "").replace(/^(the |old |elder |midwife )/i, "").trim().charAt(0) || "·").toUpperCase();
  const e = h("div", { class: "pt" + (who ? "" : " nar") }, who ? ch : "❖");
  if(who && PCOL[key]) e.style.borderColor = e.style.color = PCOL[key];
  return e;
}

/* ---------- dialogue box ---------- */
/* dlg: a story_core Dialogue; opts: { speed, adapter, onNotes, cine } ; resolves { choices: [...] } */
export function runDialogue(dlg, opts){
  opts = opts || {}; const d = doc(); css();
  return new Promise(res => {
    if(!d || !dlg || dlg.done){ res({}); return; }
    const box = h("div", { id: "slStDlg", class: opts.cine ? "cine" : "", role: "dialog", "aria-live": "polite" });
    d.getElementById("slStDlg") && d.getElementById("slStDlg").remove();
    d.body.append(box);
    let typing = null, full = "", chosen = [];
    const speed = Math.max(.25, +opts.speed || 1);
    const finishType = () => { if(typing){ clearInterval(typing); typing = null; box.querySelector(".say").textContent = full; showChoices(); } };
    let L = null;
    const showChoices = () => {
      const c = box.querySelector(".ch"); if(!c || !L || !L.choices.length || c.childElementCount) return;
      L.choices.forEach((ch, i) => c.append(h("button", { onclick: ev => { ev.stopPropagation(); pick(i); } }, h("b", {}, String(i + 1)), ch.text)));
      try{ c.firstChild && c.firstChild.focus(); }catch(e){}
      box.querySelector(".nx") && box.querySelector(".nx").remove();
    };
    const paint = () => {
      L = dlg.line(); if(!L){ close(); return; }
      full = L.text;
      box.replaceChildren(portrait(L.portrait || L.speaker, L.who), h("div", { class: "tx" }, h("div", { class: "who" }, L.who || ""), h("div", { class: "say" + (L.who ? "" : " nar") }, ""), h("div", { class: "ch" })), L.choices.length ? null : h("div", { class: "nx" }, W.SL && W.SL.isTouch ? "tap ▸" : "click / space ▸"));
      const say = box.querySelector(".say"); let i = 0;
      typing = setInterval(() => { i += Math.max(1, Math.round(2 * speed)); say.textContent = full.slice(0, i); if(i >= full.length){ finishType(); } }, 18);
    };
    const advance = () => { if(typing){ finishType(); return; } if(L && L.choices.length) return; const r = dlg.next(0, opts.adapter); r && r.notes && opts.onNotes && opts.onNotes(r.notes); paint(); };
    const pick = i => { if(typing) finishType(); const r = dlg.next(i, opts.adapter); if(r){ chosen.push(r.choice); r.notes && opts.onNotes && opts.onNotes(r.notes); } opts.onChoice && opts.onChoice(r); paint(); };
    const key = ev => {
      if(!box.isConnected) return;
      const k = ev.code;
      if(L && L.choices.length && /^Digit[1-9]$/.test(k)){ const n = +k.slice(5) - 1; if(n < L.choices.length){ ev.preventDefault(); ev.stopImmediatePropagation(); pick(n); } return; }
      if(k === "Space" || k === "Enter" || k === "KeyE"){ if(ev.target && /INPUT|TEXTAREA/.test(ev.target.tagName)) return; if(L && L.choices.length && k !== "Space" && !typing){ return; } ev.preventDefault(); ev.stopImmediatePropagation(); advance(); }
    };
    const close = () => { W.removeEventListener("keydown", key, true); box.remove(); res({ choices: chosen }); };
    box.addEventListener("click", () => advance());
    W.addEventListener("keydown", key, true);
    paint();
  });
}

/* ---------- painted cards (2D, original, no assets) ---------- */
function rnd(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const CARDS = {
  _roofs(c, w, H, col, y0, r){ c.fillStyle = col; c.beginPath(); c.moveTo(0, H); let x = 0; while(x < w){ const bw = 40 + r() * 90, bh = y0 + r() * H * .12; c.lineTo(x, H - bh); c.lineTo(x + bw * .15, H - bh - 18 - r() * 16); c.lineTo(x + bw * .85, H - bh - 18 - r() * 16); c.lineTo(x + bw, H - bh); x += bw; } c.lineTo(w, H); c.closePath(); c.fill(); },
  seal(c, w, H, t){ const g = c.createRadialGradient(w / 2, H * .45, 10, w / 2, H * .45, Math.max(w, H) * .7); g.addColorStop(0, "#fff6c8"); g.addColorStop(.12 + .05 * Math.sin(t * 3), "#ffcf4a"); g.addColorStop(.35, "#b2380e"); g.addColorStop(1, "#140303"); c.fillStyle = g; c.fillRect(0, 0, w, H);
    c.save(); c.translate(w / 2, H * .45); c.rotate(t * .4); c.strokeStyle = "rgba(255,240,190,.75)"; c.lineWidth = 2; for(let i = 0; i < 3; i++){ c.beginPath(); c.arc(0, 0, 60 + i * 38 + Math.sin(t * 2 + i) * 4, 0, 7); c.stroke(); } for(let i = 0; i < 12; i++){ c.rotate(Math.PI / 6); c.fillStyle = "rgba(255,240,190,.6)"; c.fillRect(150, -2, 26, 4); } c.restore();
    CARDS._roofs(c, w, H, "#070202", H * .12, rnd(5)); },
  ember(c, w, H, t){ c.fillStyle = "#0a0505"; c.fillRect(0, 0, w, H); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#3a0a06"); g.addColorStop(1, "#0a0303"); c.fillStyle = g; c.fillRect(0, 0, w, H);
    const r = rnd(9); for(let i = 0; i < 70; i++){ const x = (r() * w + t * 30 * (r() + .2)) % w, y = (r() * H - t * 40 * (r() + .3) + H * 2) % H; c.fillStyle = `rgba(255,${120 + r() * 100 | 0},40,${.25 + r() * .5})`; c.fillRect(x, y, 2, 2); }
    const ex = w * (.3 + t * .05), ey = H * (.2 + t * .07); const eg = c.createRadialGradient(ex, ey, 2, ex, ey, 70); eg.addColorStop(0, "#fff2c0"); eg.addColorStop(.25, "#ff8a1a"); eg.addColorStop(1, "rgba(255,60,0,0)"); c.fillStyle = eg; c.beginPath(); c.arc(ex, ey, 70, 0, 7); c.fill();
    CARDS._roofs(c, w, H, "#030101", H * .1, rnd(11)); },
  dawn(c, w, H, t){ const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#2b3a63"); g.addColorStop(.55, "#e9a87a"); g.addColorStop(1, "#f6d9a0"); c.fillStyle = g; c.fillRect(0, 0, w, H); c.fillStyle = "rgba(255,240,200,.9)"; c.beginPath(); c.arc(w * .7, H * .62 - t * 6, 46, 0, 7); c.fill(); CARDS._roofs(c, w, H, "#2a2030", H * .14, rnd(3)); },
  storm(c, w, H, t){ c.fillStyle = "#151a24"; c.fillRect(0, 0, w, H); const r = rnd(2); c.strokeStyle = "rgba(180,200,230,.35)"; c.lineWidth = 1; for(let i = 0; i < 140; i++){ const x = (r() * w + t * 60) % w, y = (r() * H + t * 400 * (.6 + r())) % H; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y + 14); c.stroke(); } if((t * 1.3 % 3) < .08){ c.fillStyle = "rgba(220,230,255,.5)"; c.fillRect(0, 0, w, H); } CARDS._roofs(c, w, H, "#07090e", H * .14, rnd(4)); },
  festival(c, w, H, t){ c.fillStyle = "#120c1e"; c.fillRect(0, 0, w, H); const r = rnd(6); for(let i = 0; i < 40; i++){ const x = r() * w, y = H * (.25 + r() * .45) + Math.sin(t * 2 + i) * 4; const gg = c.createRadialGradient(x, y, 1, x, y, 16); gg.addColorStop(0, "rgba(255,200,120,.95)"); gg.addColorStop(1, "rgba(255,80,40,0)"); c.fillStyle = gg; c.beginPath(); c.arc(x, y, 16, 0, 7); c.fill(); } CARDS._roofs(c, w, H, "#07040c", H * .14, rnd(8)); },
  road(c, w, H, t){ const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1d2a3a"); g.addColorStop(1, "#3c4a3a"); c.fillStyle = g; c.fillRect(0, 0, w, H); const r = rnd(12); c.fillStyle = "#0d140e"; for(let i = 0; i < 26; i++){ const x = r() * w, s = 40 + r() * 90; c.beginPath(); c.moveTo(x, H * .8); c.lineTo(x + s * .3, H * .8 - s * 2); c.lineTo(x + s * .6, H * .8); c.fill(); } c.fillStyle = "#c98a3a"; c.beginPath(); c.arc(w * .5, H * .74, 10 + Math.sin(t * 6) * 2, 0, 7); c.fill(); c.fillStyle = "#0a0f0a"; c.fillRect(0, H * .8, w, H * .2); },
  cradle(c, w, H, t){ const g = c.createRadialGradient(w / 2, H * .55, 20, w / 2, H * .55, w * .7); g.addColorStop(0, "#f3dcb4"); g.addColorStop(.5, "#7a5638"); g.addColorStop(1, "#1a110b"); c.fillStyle = g; c.fillRect(0, 0, w, H); c.fillStyle = "rgba(255,248,235,.85)"; c.beginPath(); c.ellipse(w / 2, H * .6, 90, 46, 0, 0, 7); c.fill(); c.fillStyle = "#f0c9a6"; c.beginPath(); c.arc(w / 2 - 40, H * .56 + Math.sin(t * 2) * 1.5, 22, 0, 7); c.fill(); }
};
/* ---------- cinematic layer ---------- */
/* def: { shots: [{ dur, card, caption:{who,text}, fade, fx }] } ; hooks.onShot(shot, i) drives the 3D side, hooks.fmt(text) */
export function playCine(def, hooks){
  hooks = hooks || {}; const d = doc(); css();
  return new Promise(res => {
    const shots = (def && def.shots || []).filter(s => !hooks.cond || hooks.cond(s));
    if(!d || !shots.length){ res({ skipped: false }); return; }
    const cv = h("canvas"), cap = h("div", { class: "cap" }), fade = h("div", { class: "fade" }), tint = h("div", { class: "tint" });
    let skipped = false, raf = 0, timer = 0, card = null, t0 = 0, done = false;
    const skip = h("button", { class: "skip", onclick: () => end(true) }, "SKIP ▸▸");
    const root = h("div", { id: "slStCine" }, cv, tint, h("div", { class: "lb t" }), h("div", { class: "lb b" }), cap, fade, skip);
    d.getElementById("slStCine") && d.getElementById("slStCine").remove(); d.body.append(root);
    fade.style.opacity = "1";
    const draw = now => { if(done) return; if(card && CARDS[card]){ const w = cv.width = Math.min(1280, root.clientWidth || 960), H = cv.height = Math.round(w * (root.clientHeight || 540) / (root.clientWidth || 960)), c = cv.getContext("2d"); try{ CARDS[card](c, w, H, (now - t0) / 1000); }catch(e){} } raf = W.requestAnimationFrame ? W.requestAnimationFrame(draw) : 0; };
    const key = ev => { if(ev.code === "Escape"){ ev.preventDefault(); ev.stopImmediatePropagation(); end(true); } };
    W.addEventListener("keydown", key, true);
    const show = i => {
      if(i >= shots.length){ end(false); return; }
      const s = shots[i];
      try{ hooks.onShot && hooks.onShot(s, i); }catch(e){}
      card = s.card || null; cv.classList.toggle("on", !!card); t0 = (W.performance ? W.performance.now() : Date.now());
      tint.classList.toggle("on", !!(s.fx && s.fx.redsky));
      if(s.fx && s.fx.flash){ fade.style.transition = "none"; fade.style.background = s.fx.flash; fade.style.opacity = ".8"; setTimeout(() => { fade.style.transition = ""; fade.style.opacity = "0"; setTimeout(() => fade.style.background = "#000", 900); }, 60); }
      else fade.style.opacity = (i === 0 && s.fade === "in") || s.fade === "black" ? "1" : "0";
      if(i === 0 && s.fade === "in") setTimeout(() => fade.style.opacity = "0", 80);
      cap.classList.remove("on");
      setTimeout(() => { const c = s.caption || {}; cap.replaceChildren(...(c.who ? [h("b", {}, hooks.fmt ? hooks.fmt(c.who) : c.who)] : []), hooks.fmt ? hooks.fmt(c.text || "") : (c.text || "")); cap.classList.add("on"); }, 350);
      const dur = Math.max(1.5, +s.dur || 4) * 1000;
      if(s.fade === "out") setTimeout(() => fade.style.opacity = "1", dur - 900);
      timer = setTimeout(() => show(i + 1), dur);
    };
    const end = sk => { if(done) return; done = true; skipped = sk; clearTimeout(timer); W.cancelAnimationFrame && W.cancelAnimationFrame(raf); W.removeEventListener("keydown", key, true); fade.style.opacity = "1"; setTimeout(() => { root.remove(); res({ skipped }); }, sk ? 250 : 500); };
    raf = W.requestAnimationFrame ? W.requestAnimationFrame(draw) : 0;
    show(0);
  });
}

/* ---------- music cues (original, synthesized) ---------- */
let AC = null, MUS = null;
export function music(cue, vol){
  try{
    if(MUS){ const m = MUS; MUS = null; m.g.gain.setTargetAtTime(0, AC.currentTime, .6); setTimeout(() => { try{ m.stop(); }catch(e){} }, 2500); }
    if(!cue || cue === "none") return;
    const Ctx = W.AudioContext || W.webkitAudioContext; if(!Ctx) return;
    AC = AC || new Ctx(); if(AC.state === "suspended") AC.resume().catch(() => {});
    const g = AC.createGain(); g.gain.value = 0; g.connect(AC.destination); g.gain.setTargetAtTime((vol == null ? .5 : vol) * .16, AC.currentTime, 1.2);
    const nodes = [], ivs = [];
    const osc = (type, f, gain) => { const o = AC.createOscillator(), og = AC.createGain(); o.type = type; o.frequency.value = f; og.gain.value = gain; o.connect(og); og.connect(g); o.start(); nodes.push(o); return o; };
    const hit = (f, len, gain, type) => { const o = AC.createOscillator(), og = AC.createGain(), t = AC.currentTime; o.type = type || "sine"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f * .45), t + len); og.gain.setValueAtTime(gain, t); og.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(og); og.connect(g); o.start(t); o.stop(t + len + .05); };
    if(cue === "tension"){ osc("sawtooth", 55, .25); osc("sine", 82.4, .35); let n = 0; ivs.push(setInterval(() => { hit(n % 4 === 3 ? 70 : 95, .55, .9); if(n % 8 === 6) hit(140, .3, .5); n++; }, 620)); }
    else { const sc = cue === "dawn" ? [392, 440, 523, 587, 659] : [293.7, 329.6, 392, 440, 523.3]; osc("sine", sc[0] / 2, .12); let n = 0; ivs.push(setInterval(() => { const f = sc[(n * 3 + (n >> 2)) % sc.length] * (n % 7 === 0 ? 2 : 1); hit(f, 1.6, .28, "triangle"); n++; }, 900)); }
    MUS = { g, stop(){ ivs.forEach(clearInterval); nodes.forEach(o => { try{ o.stop(); }catch(e){} }); try{ g.disconnect(); }catch(e){} } };
  }catch(e){}
}

/* ---------- the archive: pure model + pure renderer ---------- */
export const TABS = ["story", "timeline", "missions", "memories", "relationships", "squad", "character", "settings"];
export const TAB_LABEL = { story: "STORY", timeline: "TIMELINE", missions: "MISSIONS", memories: "MEMORIES", relationships: "RELATIONSHIPS", squad: "SQUAD", character: "CHARACTER", settings: "SETTINGS" };
const ORIGIN_LABEL = { A: "The Night of Red Tails", A1: "The Night of Red Tails · the ember was sealed in you", A2: "The Night of Red Tails · shielded from the ember", standard: "A quiet birth" };
const FAMILY_LABEL = { both: "Both parents", mother: "Raised by your mother", father: "Raised by your father", orphan: "Raised by your grandmother" };
const BIRTH_LABEL = { redtails: "During the attack", dawn: "At first light", storm: "In a summer storm", festival: "On a festival night", road: "On the road home" };
const ageTxt = a => a === 0 ? "Newborn" : "Age " + a;
/* C = story_core module, ct = Content, st = story state, x = { rank, level, fmt } */
export function model(C, ct, st, x){
  x = x || {};
  const vars = C.varsOf(st), sm = C.summary(st, ct, { st, rankIdx: x.rankIdx || 0 });
  const eras = (ct.campaign.eras || []).map(e => ({ id: e.id, name: e.name, chapters: (ct.campaign.chapters || []).filter(c => c.era === e.id && ct.chapter(c.id)).map(c => {
    const ch = ct.chapter(c.id), done = st.done.chapters.includes(c.id), cur = st.cur && st.cur.chapter === c.id;
    const fits = C.reqOk(c.req, { st, rankIdx: x.rankIdx || 0 }) || done;
    const branchOf = c.req && (c.req.origin || c.req.village) && !fits;
    return branchOf ? null : { id: c.id, title: C.fmt(ch.title, vars), summary: C.fmt(ch.summary || "", vars), age: c.age, state: done ? "done" : cur ? "current" : fits ? "next" : "ahead" };
  }).filter(Boolean) })).filter(e => e.chapters.length);
  const cm = C.curMission(st, ct);
  const missionTitle = id => { const m = ct.mission(id); return m ? C.fmt(m.title, vars) : id; };
  const rels = Object.entries(st.rel).map(([id, r]) => ({ id, name: C.fmt(r.name || id, vars), role: r.role || "", trust: r.trust, friendship: r.friendship, rivalry: r.rivalry, respect: r.respect, flags: r.flags || [] }))
    .sort((a, b) => (b.trust + b.friendship + b.respect) - (a.trust + a.friendship + a.respect));
  const P = st.life.parents || {};
  const household = [];
  for(const [k, label] of [["mother", "Mother"], ["father", "Father"], ["guardian", "Grandmother"]]) if(P[k] && P[k].name) household.push({ id: k, name: P[k].name, role: label, status: P[k].status || "alive" });
  if(st.rel.kitten) household.push({ id: "kitten", name: C.fmt(st.rel.kitten.name || "The kitten", vars), role: "Pet", status: "alive" });
  return {
    title: ct.campaign.title || "Story", name: sm.name, age: st.life.age, ageText: ageTxt(st.life.age), era: sm.era, eras,
    current: st.cur ? { chapter: C.fmt((ct.chapter(st.cur.chapter) || {}).title || "", vars), summary: C.fmt((ct.chapter(st.cur.chapter) || {}).summary || "", vars), mission: cm && cm.m ? { title: C.fmt(cm.m.title, vars), briefing: C.fmt(cm.m.briefing || "", vars), stage: C.fmt((cm.m.stages[cm.ms.stage] || {}).title || "", vars), objectives: C.objectives(st, ct).map(o => ({ text: C.fmt(o.text, vars), st: o.st, optional: o.optional })) } : null } : null,
    next: !st.cur && sm.chapterId ? { id: sm.chapterId, title: C.fmt(sm.chapter || "", vars) } : null,
    upToDate: !st.cur && !sm.chapterId,
    timeline: st.timeline.map(e => ({ age: e.age, ageText: ageTxt(e.age), title: e.title, text: e.text, kind: e.kind })),
    missionsDone: st.done.missions.map(id => ({ id, title: missionTitle(id) })),
    missionsFailed: st.failed.map(f => ({ id: f.id, title: missionTitle(f.id), age: f.age })),
    memories: st.memories.slice().reverse().map(m => ({ title: m.title, text: m.text, tone: m.tone, ageText: ageTxt(m.age) })),
    rels, household, squad: st.life.squad || null, sensei: st.life.sensei || null,
    character: [
      ["Name", sm.name || "-"], ["Age", ageTxt(st.life.age)], ["Era", sm.era], ["Rank", x.rank || (st.life.age < 6 ? "None yet" : "Academy Student")],
      ["Level", x.level != null ? String(x.level) : "-"], ["Village", st.life.villageName || st.life.village], ["Clan", st.life.clanName || st.life.clan],
      ["Origin", ORIGIN_LABEL[st.life.origin] || st.life.origin], ["Born", BIRTH_LABEL[st.life.birth] || st.life.birth || "-"], ["Family", FAMILY_LABEL[st.life.family] || st.life.family],
      ...(st.life.seal ? [["Seal", "A small seal under the ribs. Asleep."]] : []),
      ["Chakra nature", st.life.nature || "Not yet awakened"], ["Chapters lived", String(st.done.chapters.length)]
    ],
    settings: Object.assign({}, st.settings), hotkey: x.hotkeyLabel || ";", checkpoint: (st.cps || []).length ? st.cps[st.cps.length - 1] : null
  };
}
/* H: an h() builder (DOM in the browser, a plain-object builder in tests); act: { resume, setSetting, save, restore, quit, close } */
export function renderTab(tab, M, H, act){
  act = act || {};
  const k = t => H("div", { class: "k" }, t), card = (cls, ...kids) => H("div", { class: "card " + (cls || "") }, ...kids);
  const objs = list => list.map(o => H("div", { class: "obj " + o.st + (o.optional ? " opt" : "") }, H("i", {}, o.st === "done" ? "✓" : o.st === "failed" ? "✕" : o.st === "missed" ? "–" : "◇"), o.text));
  switch(tab){
    case "story": return H("div", { class: "slSt" },
      H("h3", {}, M.title), H("p", { class: "mut" }, M.name + " · " + M.ageText + " · " + M.era),
      M.current ? [k("Now"), card("", H("h3", {}, M.current.chapter), H("p", {}, M.current.summary),
        M.current.mission ? [H("div", { class: "mut" }, M.current.mission.title + " · " + M.current.mission.stage), ...objs(M.current.mission.objectives)] : null,
        H("div", { class: "row" }, H("button", { class: "btn pri", onclick: () => act.resume && act.resume() }, M.current.mission ? "Back to it" : "Continue")))] : null,
      M.next ? [k("Next"), card("", H("h3", {}, M.next.title), H("div", { class: "row" }, H("button", { class: "btn pri", onclick: () => act.resume && act.resume() }, "Begin")))] : null,
      M.upToDate ? [k("Now"), card("done", H("p", {}, "Your chronicle is up to date. " + M.name + " is " + M.ageText.toLowerCase() + "."))] : null,
      ...M.eras.map(e => [k(e.name), ...e.chapters.map(c => card(c.state === "done" ? "done" : c.state === "ahead" ? "ahead" : "", H("b", {}, (c.state === "done" ? "✓ " : "") + c.title), H("span", { class: "mut" }, "  · " + (c.age === 0 ? "Newborn" : "Age " + c.age)), H("p", {}, c.summary)))]));
    case "timeline": return H("div", { class: "slSt" }, H("h3", {}, "Life timeline"), M.timeline.length ? H("div", { class: "tl" }, ...M.timeline.map(e => H("div", { class: "ev" }, H("span", { class: "age" }, e.ageText.toUpperCase()), H("b", {}, e.title), H("p", {}, e.text)))) : H("p", { class: "mut" }, "Nothing written yet."));
    case "missions": return H("div", { class: "slSt" },
      M.current && M.current.mission ? [k("Active"), card("", H("h3", {}, M.current.mission.title), H("p", {}, M.current.mission.briefing), H("div", { class: "mut" }, M.current.mission.stage), ...objs(M.current.mission.objectives))] : null,
      k("Completed"), M.missionsDone.length ? M.missionsDone.map(m => card("done", H("b", {}, "✓ " + m.title))) : H("p", { class: "mut" }, "None yet."),
      M.missionsFailed.length ? [k("Setbacks"), ...M.missionsFailed.map(m => card("ahead", H("b", {}, m.title), H("span", { class: "mut" }, "  · age " + m.age)))] : null);
    case "memories": return H("div", { class: "slSt" }, H("h3", {}, "Memories"), M.memories.length ? H("div", { class: "grid" }, ...M.memories.map(m => H("div", { class: "mem" }, H("span", { class: "tone" }, m.ageText + " · " + m.tone), H("b", {}, m.title), H("p", {}, m.text)))) : H("p", { class: "mut" }, "Too young to remember anything yet."));
    case "relationships": return H("div", { class: "slSt" }, H("h3", {}, "Relationships"), M.rels.length ? M.rels.map(r => H("div", { class: "rel" }, H("div", { class: "pt" }, (r.name.replace(/^(the |old |elder |midwife )/i, "").charAt(0) || "?").toUpperCase()),
      H("div", {}, H("b", {}, r.name), H("span", { class: "mut" }, r.role ? "  · " + r.role : ""), ...["trust", "friendship", "respect", "rivalry"].filter(key => key !== "rivalry" || r.rivalry).map(key => H("div", { class: "bar" }, H("span", {}, key), H("s", {}, H("u", { class: r[key] < 0 ? "neg" : "", style: { left: r[key] < 0 ? (50 + r[key] / 2) + "%" : "50%", width: Math.abs(r[key]) / 2 + "%" } })), H("span", {}, (r[key] > 0 ? "+" : "") + r[key]))))))
      : H("p", { class: "mut" }, "No one yet."));
    case "squad": return H("div", { class: "slSt" },
      M.squad ? [H("h3", {}, "Squad"), ...M.squad.map(s => card("", H("b", {}, s.name), H("span", { class: "mut" }, "  · " + (s.role || "teammate"))))] : [H("h3", {}, "Your people"), H("p", { class: "mut" }, "Too young for a squad. These are the people looking after you.")],
      M.sensei ? card("", H("b", {}, M.sensei.name), H("span", { class: "mut" }, "  · sensei")) : null,
      ...M.household.map(p => card(p.status === "lost" ? "ahead" : "", H("b", {}, p.name), H("span", { class: "mut" }, "  · " + p.role + (p.status === "lost" ? " · remembered" : "")))));
    case "character": return H("div", { class: "slSt" }, H("h3", {}, M.name), H("dl", {}, ...M.character.map(([a, b]) => [H("dt", {}, a), H("dd", {}, b)])));
    case "settings": {
      const tg = (key, label) => H("label", { class: "tg" }, H("span", {}, label), H("input", { type: "checkbox", checked: !!M.settings[key], onchange: e => act.setSetting && act.setSetting(key, !!e.target.checked) }));
      return H("div", { class: "slSt" }, H("h3", {}, "Story settings"),
        tg("skipSeen", "Skip cinematics I have already seen"), tg("waypoint", "Mark the next objective on the map"), tg("tracker", "Show the objective in the quest tracker"), tg("music", "Story music"),
        H("label", { class: "tg" }, H("span", {}, "Text speed"), H("select", { onchange: e => act.setSetting && act.setSetting("textSpeed", +e.target.value) }, ...[[.6, "Slow"], [1, "Normal"], [1.8, "Fast"]].map(([v, l]) => H("option", { value: String(v), selected: +M.settings.textSpeed === v }, l)))),
        H("p", { class: "mut" }, "Open the archive with " + M.hotkey + " (or tap the story line in the quest tracker). Story Mode saves on its own every checkpoint and whenever you quit."),
        H("div", { class: "row" }, H("button", { class: "btn", onclick: () => act.save && act.save() }, "Save now"),
          M.checkpoint ? H("button", { class: "btn", onclick: () => act.restore && act.restore() }, "Restore last checkpoint") : null,
          H("button", { class: "btn pri", onclick: () => act.quit && act.quit() }, "Save & return to main menu")));
    }
  }
  return H("div", {}, "");
}
let ARC = null;
export function openArchive(getModel, act, tab){
  const d = doc(); if(!d) return null; css();
  closeArchive();
  let cur = TABS.includes(tab) ? tab : "story";
  const body = h("div", { class: "bd" }), nav = h("nav", { role: "tablist" });
  const paint = () => { const M = getModel(); nav.replaceChildren(...TABS.map(t => h("button", { class: t === cur ? "on" : "", role: "tab", onclick: () => { cur = t; paint(); } }, TAB_LABEL[t]))); body.replaceChildren(renderTab(cur, M, h, Object.assign({}, act, { setSetting: (k2, v) => { act.setSetting && act.setSetting(k2, v); paint(); } }))); head.querySelector("small").textContent = M.name + " · " + M.ageText + " · " + M.era; };
  const head = h("header", {}, h("div", { class: "seal" }, "記"), h("div", {}, h("h2", {}, "SHINOBI INTELLIGENCE ARCHIVE"), h("small", {}, "")), h("button", { class: "x", "aria-label": "Close", onclick: () => closeArchive() }, "✕"));
  const root = h("div", { id: "slStArc", onclick: e => { if(e.target === root) closeArchive(); } }, h("div", { class: "arc" }, head, nav, body));
  const key = e => { if(e.code === "Escape"){ e.preventDefault(); e.stopImmediatePropagation(); closeArchive(); } };
  W.addEventListener("keydown", key, true);
  d.body.append(root); ARC = { root, key, paint, onClose: act.onClose }; paint();
  return ARC;
}
export function closeArchive(){ if(!ARC) return; const a = ARC; ARC = null; W.removeEventListener("keydown", a.key, true); a.root.remove(); try{ a.onClose && a.onClose(); }catch(e){} }
export const archiveOpen = () => !!ARC;
export function refreshArchive(){ try{ ARC && ARC.paint(); }catch(e){} }

/* ---------- origin creation ---------- */
/* data: { clans: [{id,name}], villages: [{id,name}], cfg, defaults:{body} } ; onDone(origin) */
export function openOrigin(data, onDone, onBack){
  const d = doc(); css(); const cfg = data.cfg || {};
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const S = { given: "", surname: "", clan: (data.clans[0] || {}).id, village: "leaf", body: "male", mother: pick(cfg.givenF || ["Akane"]), father: pick(cfg.givenM || ["Daisuke"]), guardian: pick(cfg.givenF || ["Tomoe"]), family: "both", origin: "A", birth: "redtails" };
  const err = h("div", { class: "err" });
  const root = h("div", { id: "slStOrigin" }); const wrap = h("div", { class: "wrap" }); root.append(wrap);
  const origins = () => (cfg.origins || []).filter(o => !o.req || !o.req.village || o.req.village.includes(S.village));
  const births = () => (cfg.births || []).filter(b => !b.only || b.only.includes(S.origin));
  const paint = () => {
    if(!origins().some(o => o.id === S.origin)) S.origin = (origins()[0] || {}).id || "standard";
    if(!births().some(b => b.id === S.birth)) S.birth = (births()[0] || {}).id;
    const clanName = (data.clans.find(c => c.id === S.clan) || {}).name || "";
    const inp = (key, ph, max) => { const i = h("input", { value: S[key], placeholder: ph || "", maxlength: String(max || 16), autocomplete: "off" }); i.addEventListener("input", () => { S[key] = i.value; }); return i; };
    const sel = (key, list, re) => { const s = h("select", {}, ...list.map(o => h("option", { value: o.id, selected: o.id === S[key] }, o.name))); s.addEventListener("change", () => { S[key] = s.value; if(re) paint(); }); return s; };
    const opts = (key, list) => h("div", { class: "opts" }, ...list.map(o => h("button", { class: "opt" + (o.id === S[key] ? " on" : ""), onclick: () => { S[key] = o.id; paint(); } }, h("b", {}, o.name), o.desc ? h("small", {}, o.desc) : null)));
    wrap.replaceChildren(
      h("h1", {}, "THE LIVING SHINOBI CHRONICLES"), h("h2", {}, "Who are you born as?"),
      h("p", { class: "mut", style: { color: "#9c958a", fontSize: "13px", margin: "-8px 0 18px" } }, "A brand-new life, from birth. Nothing from the Main World carries over, and nothing here carries back."),
      h("div", { class: "f two" }, h("div", {}, h("b", {}, "Given name"), inp("given", "e.g. Haruki")), h("div", {}, h("b", {}, "Family name"), inp("surname", clanName || "e.g. Amano", 20))),
      h("div", { class: "f two" }, h("div", {}, h("b", {}, "Village"), sel("village", data.villages, true)), h("div", {}, h("b", {}, "Clan"), sel("clan", data.clans, true))),
      h("div", { class: "f" }, h("b", {}, "Body"), opts("body", [{ id: "male", name: "Boy" }, { id: "female", name: "Girl" }])),
      h("div", { class: "f" }, h("b", {}, "Family"), opts("family", cfg.families || [])),
      h("div", { class: "f two" }, h("div", {}, h("b", {}, "Mother's name"), inp("mother", "", 16)), h("div", {}, h("b", {}, "Father's name"), inp("father", "", 16))),
      S.family === "orphan" ? h("div", { class: "f" }, h("b", {}, "Grandmother's name"), inp("guardian", "", 16)) : null,
      h("div", { class: "f" }, h("b", {}, "Origin"), opts("origin", origins())),
      h("div", { class: "f" }, h("b", {}, "Birth"), opts("birth", births())),
      err,
      h("div", { class: "row", style: { display: "flex", gap: "10px", flexWrap: "wrap" } },
        h("button", { class: "btn", onclick: () => { root.remove(); onBack && onBack(); } }, "Back"),
        h("button", { class: "btn pri", onclick: () => {
          const nm = String(S.given || "").trim(); const bad = data.nameError ? data.nameError(nm) : (nm.length < 2 ? "Enter a name" : "");
          if(bad){ err.textContent = "Given name: " + bad; return; }
          for(const k2 of ["mother", "father", "guardian"]) S[k2] = String(S[k2] || "").trim().slice(0, 16) || pick(k2 === "father" ? cfg.givenM || ["Daisuke"] : cfg.givenF || ["Akane"]);
          S.given = nm; S.surname = String(S.surname || "").trim().slice(0, 20) || clanName;
          root.remove(); onDone && onDone(Object.assign({}, S, { clanName, villageName: (data.villages.find(v => v.id === S.village) || {}).name || S.village }));
        } }, "Choose your look ▸")));
  };
  paint(); d.body.append(root);
  return root;
}

/* ---------- story slot picker (what SLStory.open() shows) ---------- */
export function openPicker(api, onBack){
  const d = doc(); if(!d) return null; css();
  const old = d.getElementById("slStPick"); old && old.remove();
  const root = h("div", { id: "slStPick" }), wrap = h("div", { class: "wrap" }); root.append(wrap);
  const close = () => { root.remove(); onBack && onBack(); };
  const when = t => { if(!t) return ""; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };
  const paint = () => {
    const slots = api.slots();
    wrap.replaceChildren(h("h1", {}, "STORY MODE"), h("h2", {}, "The Living Shinobi Chronicles"),
      h("p", { style: { color: "#9c958a", fontSize: "13px", margin: "-8px 0 18px" } }, "A separate game: a new life from birth, with its own saves. Your Main World character is not affected."),
      ...slots.map((s, i) => h("div", { class: "slot" },
        h("div", { class: "i" }, s && !s.broken ? [h("b", {}, s.name || "Unnamed"), h("small", {}, (s.age === 0 ? "Newborn" : "Age " + s.age) + " · " + s.done + " chapter" + (s.done === 1 ? "" : "s") + " · saved " + when(s.savedAt))] : s && s.broken ? [h("b", {}, "Unreadable save"), h("small", {}, "Story slot " + (i + 1))] : [h("b", {}, "Empty"), h("small", {}, "Story slot " + (i + 1))]),
        s && !s.broken ? h("button", { class: "btn pri", onclick: () => api.continueGame(i) }, "Continue") : null,
        s ? h("button", { class: "btn", onclick: () => { if(W.confirm && !W.confirm("Delete this story life? This cannot be undone.")) return; api.deleteSlot(i); paint(); } }, "Delete") : h("button", { class: "btn pri", onclick: () => api.newGame(i) }, "New life"))),
      h("div", { class: "row", style: { display: "flex", gap: "10px", marginTop: "14px" } }, h("button", { class: "btn", onclick: close }, "Back")));
  };
  paint(); d.body.append(root);
  return root;
}
