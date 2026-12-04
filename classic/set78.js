// up78: the new Settings menu (dark blue ninja look). Same ctx, same settings object, same storage keys and values as
// the old set.js (up74): every row writes exactly what the old row wrote, changes apply live, Apply saves (and now
// closes), Back undoes unsaved changes and closes (same as before), Restore Defaults asks, then resets this category.
// Categories: Game (Gameplay), Video, Audio, Controls, Interface, Account. Top tabs and the left sidebar stay in sync.
// Extension rows (globalThis.slSettingsRows.add(cat, fn)) keep working; the old "server" category shows under Account.
const CSS = `:is(#settingsModal,#gameMenu,.modal):has(.fset)>.card{width:min(1320px,100%)!important;max-width:none!important;height:auto;max-height:none!important;background:none!important;border:0!important;box-shadow:none!important;overflow:visible;animation:none}
.modal:has(.fset)>.card>header,.modal:has(.fset) .gmWrap>.tabs{display:none}
.modal:has(.fset) .card .body,.modal:has(.fset) .gmWrap .tabBody{padding:0!important;overflow:visible}
.fset{--b1:#3d8bff;--b2:#1f5fe0;--bl:rgba(84,156,255,.62);--bg:rgba(5,14,44,.80);--tx:#eaf2ff;--mu:#a9bfe6;position:relative;display:grid;grid-template-rows:auto minmax(0,1fr) auto;height:min(800px,calc(100dvh - 16px));min-height:360px;overflow:hidden;color:var(--tx);font-family:"Segoe UI",system-ui,-apple-system,"Helvetica Neue",sans-serif;background:radial-gradient(70% 60% at 55% 42%,#1c4fc4 0,#0e2f8a 38%,#081a55 70%,#040c2c 100%);border:1px solid var(--bl);border-radius:10px;box-shadow:0 30px 90px rgba(0,0,0,.75),0 0 0 1px rgba(10,30,90,.9),0 0 28px rgba(50,130,255,.35);-webkit-user-select:none;user-select:none}
.fset *{box-sizing:border-box}
.fsScene{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;transform:translateZ(0);will-change:transform;contain:strict}
.fsTop,.fsBody,.fsBar{position:relative;z-index:2}
.fsTop{display:flex;align-items:stretch;gap:18px;padding:10px 18px 0}
.fsLogo{position:relative;flex:none;width:250px;height:92px;display:flex;flex-direction:column;justify-content:center;padding-left:14px;transform:skewX(-9deg)}
.fsLogo svg{position:absolute;left:-26px;top:-18px;width:300px;height:130px;z-index:-1}
.fsLogo b{display:block;font:italic 900 2.55rem/0.92 "Segoe UI Black","Arial Black","Helvetica Neue",Impact,sans-serif;letter-spacing:.01em;color:#fff;background:linear-gradient(180deg,#ffffff 0,#e8f1ff 45%,#7fb0ff 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(2px 3px 0 #04102e) drop-shadow(0 0 10px rgba(70,150,255,.75))}
.fsLogo b+b{margin-left:42px}
.fsBw .fsLogo b+b{display:none}.fsBw .fsLogo b{font-size:2.2rem}
.fsTabs{flex:1;display:flex;align-items:stretch;align-self:flex-end;min-width:0;margin-top:20px;background:linear-gradient(180deg,rgba(6,18,60,.86),rgba(4,12,40,.92));border:1px solid var(--bl);border-bottom:0;border-radius:8px 8px 0 0;box-shadow:0 0 14px rgba(40,120,255,.28),inset 0 1px 0 rgba(140,190,255,.18);overflow-x:auto;scrollbar-width:none}
.fsTabs::-webkit-scrollbar{display:none}
.fsTabs button{position:relative;flex:1 0 76px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:60px;padding:8px 6px 9px;background:none;border:0;color:#c9d8f5;font-family:inherit;font-weight:600;font-size:.84rem;line-height:1;cursor:pointer}
.fsTabs button+button::before{content:"";position:absolute;left:0;top:22%;bottom:22%;width:1px;background:linear-gradient(180deg,transparent,rgba(110,170,255,.55),transparent)}
.fsTabs button:hover{color:#fff;background:radial-gradient(60% 70% at 50% 100%,rgba(70,140,255,.22),transparent)}
.fsTabs button.on{color:#fff;background:radial-gradient(70% 90% at 50% 100%,rgba(70,150,255,.5),rgba(40,100,230,.08) 70%,transparent);text-shadow:0 0 10px rgba(120,190,255,.9)}
.fsTabs button.on::after{content:"";position:absolute;left:14%;right:14%;bottom:0;height:3px;border-radius:2px;background:linear-gradient(90deg,transparent,#8cc4ff 20%,#fff 50%,#8cc4ff 80%,transparent);box-shadow:0 0 10px #4f9dff,0 0 18px #2f7dff}
.fsTabs svg{width:26px;height:26px}
.fset svg.ic{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
.fset svg.ic .f{fill:currentColor;stroke:none}
.fsBody{display:grid;grid-template-columns:190px minmax(0,1fr) 290px;gap:16px;min-height:0;padding:16px 18px 12px}
.fsPan{background:var(--bg);border:1px solid var(--bl);border-radius:6px;box-shadow:0 0 14px rgba(40,120,255,.25),inset 0 0 22px rgba(20,60,160,.35),inset 0 1px 0 rgba(150,200,255,.16)}
.fsSide{display:flex;flex-direction:column;gap:6px;align-self:start;padding:10px 8px}
.fsSide button{position:relative;display:flex;align-items:center;gap:12px;min-height:44px;padding:8px 12px;background:none;border:1px solid transparent;border-radius:4px;color:#d7e3fb;font-family:inherit;font-weight:600;font-size:.95rem;line-height:1;text-align:left;cursor:pointer}
.fsSide button svg{width:24px;height:24px}
.fsSide button:hover{background:rgba(60,120,240,.16);color:#fff}
.fsSide button.on{color:#fff;background:linear-gradient(90deg,rgba(40,110,255,.55),rgba(30,80,220,.28));border-color:#7db6ff;box-shadow:0 0 12px rgba(70,150,255,.75),inset 0 0 10px rgba(120,190,255,.35);text-shadow:0 0 8px rgba(150,205,255,.9)}
.fsSide button.on::after{content:"";position:absolute;right:-9px;top:50%;width:14px;height:14px;transform:translateY(-50%) rotate(45deg);background:#2c6cf0;border-top:1px solid #7db6ff;border-right:1px solid #7db6ff;box-shadow:4px -4px 8px rgba(70,150,255,.5)}
.fsMid{display:flex;flex-direction:column;min-height:0;padding:0 0 6px}
.fsBrush{position:relative;display:inline-block;align-self:flex-start;margin:-14px 0 4px -8px;padding:6px 46px 8px 18px;font:italic 900 1.45rem/1.1 "Segoe UI Black","Arial Black","Helvetica Neue",Impact,sans-serif;letter-spacing:.01em;color:#fff;transform:skewX(-7deg);text-shadow:2px 2px 0 #000a,0 0 12px rgba(90,160,255,.7);background:linear-gradient(90deg,#01050f 0,#061230 55%,rgba(6,18,48,.6) 85%,transparent);clip-path:polygon(0 12%,6% 2%,60% 6%,86% 0,92% 16%,100% 28%,93% 46%,99% 66%,90% 84%,95% 100%,40% 94%,4% 100%,1% 70%)}
.fsList{flex:1;min-height:0;overflow-y:auto;padding:2px 14px 8px 18px;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#2f6fe0 transparent}
.fsSec{margin:14px 0 2px;padding:0 2px 4px;font-size:.72rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#7fb0ff}
.fsSec:first-child{margin-top:4px}
.fsRow{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:16px;min-height:48px;padding:5px 4px 5px 10px;border-bottom:1px solid rgba(110,165,255,.2);border-radius:3px;outline:none}
.fsRow.on{background:linear-gradient(90deg,rgba(60,130,255,.2),rgba(60,130,255,0) 85%)}
.fsRow:focus-visible{box-shadow:inset 0 0 0 1px #8cc4ff,0 0 10px rgba(80,160,255,.45)}
.fsL{font-weight:700;font-size:.97rem;color:#f2f7ff;min-width:0}
.fsRd{display:none;grid-column:1/-1;margin:2px 0 4px;font-size:.8rem;line-height:1.35;color:var(--mu)}
.fsC{display:flex;justify-content:flex-end;min-width:0}
.fsPill{display:grid;grid-template-columns:1fr 1fr;width:160px;height:38px;padding:2px;background:rgba(3,10,32,.9);border:1px solid rgba(100,160,255,.45);border-radius:5px;box-shadow:inset 0 1px 4px #000}
.fsPill button{min-height:32px;background:none;border:0;border-radius:3px;color:#bcd0f2;font-family:inherit;font-weight:600;font-size:.88rem;line-height:1;cursor:pointer}
.fsPill button:hover{color:#fff}
.fsPill button.on{color:#fff;background:linear-gradient(180deg,#3f8dff,#1a56d8);box-shadow:0 0 10px rgba(70,150,255,.8),inset 0 1px 0 rgba(200,230,255,.5);border:1px solid #8cc4ff}
.fsSl{display:flex;align-items:center;gap:12px;width:200px}
.fsSl input{--p:50%;flex:1;min-width:0;height:22px;margin:0;background:none;-webkit-appearance:none;appearance:none;cursor:pointer}
.fsSl input::-webkit-slider-runnable-track{height:5px;border-radius:3px;background:linear-gradient(90deg,#5aa6ff 0,#2d74ff var(--p),#1b2c55 var(--p))}
.fsSl input::-moz-range-track{height:5px;border-radius:3px;background:linear-gradient(90deg,#5aa6ff 0,#2d74ff var(--p),#1b2c55 var(--p))}
.fsSl input::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;margin-top:-6.5px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff,#bfe0ff 45%,#4f9dff);border:1px solid #d9ecff;box-shadow:0 0 10px #4f9dff}
.fsSl input::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff,#bfe0ff 45%,#4f9dff);border:1px solid #d9ecff;box-shadow:0 0 10px #4f9dff}
.fsSl b,.fsV{font-size:.84rem;font-weight:700;color:#fff}
.fsSl b{flex:none;min-width:50px;padding:6px 4px;text-align:center;background:rgba(3,10,32,.9);border:1px solid rgba(100,160,255,.45);border-radius:4px}
.fsV{max-width:280px;text-align:right;color:#cfe0ff;font-weight:600}
.fsPick{display:grid;grid-template-columns:34px minmax(0,1fr) 34px;align-items:center;width:200px;height:36px;gap:4px}
.fsPick b{text-align:center;font-size:.9rem;font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fsA{width:34px;height:34px;display:grid;place-items:center;padding:0;background:rgba(3,10,32,.9);border:1px solid rgba(100,160,255,.55);border-radius:4px;color:#d8e9ff;cursor:pointer}
.fsA svg{width:16px;height:16px}.fsA:hover{border-color:#9fd0ff;color:#fff;box-shadow:0 0 8px rgba(80,160,255,.6)}
.fset .fsBtn{min-height:36px;padding:7px 14px;background:linear-gradient(180deg,rgba(40,100,230,.55),rgba(20,60,170,.55));border:1px solid #6ea8ff;border-radius:5px;color:#fff;font-family:inherit;font-weight:700;font-size:.82rem;line-height:1;letter-spacing:.03em;cursor:pointer;white-space:nowrap}
.fset .fsBtn:hover{box-shadow:0 0 10px rgba(80,160,255,.7)}
.fset .fsBtn.primary{background:linear-gradient(180deg,#3f8dff,#1a56d8);border-color:#a6d2ff}
.fsKey{min-width:120px;font-family:ui-monospace,Menlo,Consolas,monospace!important}
.fsSlots{display:flex;flex-direction:column;gap:3px;font-size:.8rem;text-align:right;color:#cfe0ff}.fsSlot.cur b{color:#9fd0ff}.fsSlot b{margin-right:.4em}
.fsDesc{position:relative;display:flex;flex-direction:column;overflow:hidden;padding:0 0 12px;min-height:0}
.fsDesc .fsBrush{font-size:1.35rem;margin:10px 0 4px -2px;max-width:calc(100% - 4px)}
.fsDesc p{position:relative;z-index:1;margin:6px 16px 0;font-size:.92rem;line-height:1.45;color:#dbe7ff}
.fsEmb{position:absolute;left:50%;bottom:-6%;width:88%;max-width:280px;transform:translateX(-50%);opacity:.5;pointer-events:none}
.fsBar{display:flex;align-items:center;justify-content:flex-end;gap:0;min-height:54px;padding:6px 18px 8px;background:linear-gradient(180deg,rgba(3,10,34,0),rgba(3,10,34,.85) 40%);border-top:1px solid rgba(100,160,255,.35)}
.fsStat{margin-right:auto;padding-right:10px;font-size:.84rem;color:#9fd0ff}
.fsBar>button{display:flex;align-items:center;gap:9px;min-height:44px;padding:6px 18px;background:none;border:0;color:#e6efff;font-family:inherit;font-weight:600;font-size:.95rem;line-height:1;cursor:pointer;position:relative}
.fsBar>button+button::before{content:"";position:absolute;left:0;top:25%;bottom:25%;width:1px;background:rgba(120,175,255,.5)}
.fsBar>button:hover{color:#fff;text-shadow:0 0 8px rgba(120,190,255,.9)}
.fsBar>button svg{width:26px;height:26px}
.fsBar>button.fsSm{font-size:.8rem;color:#a9c3ee;padding:6px 12px}.fsBar>button.fsSm svg{width:18px;height:18px}
.fsBar>#fsApply svg{color:#fff;filter:drop-shadow(0 0 4px #4f9dff)}
.fsConf{position:absolute;inset:0;z-index:5;display:grid;place-items:center;background:rgba(2,6,20,.66)}
.fsConf>div{width:min(420px,92%);padding:18px 20px;background:linear-gradient(180deg,#0b1f5c,#071640);border:1px solid #7db6ff;border-radius:8px;box-shadow:0 0 24px rgba(60,140,255,.55);text-align:center}
.fsConf b{display:block;font-size:1.1rem;margin-bottom:6px}.fsConf p{margin:0 0 14px;color:#cfe0ff;font-size:.9rem}
.fsConf .fsBtn{min-width:120px;min-height:42px;margin:0 6px}
.modal:has(.fset.fsN){padding:0!important}:is(#settingsModal,#gameMenu,.modal):has(.fset.fsN)>.card{width:100%!important;height:100%;border-radius:0}
.modal:has(.fset.fsN) .card .body,.modal:has(.fset.fsN) .gmWrap,.modal:has(.fset.fsN) .gmWrap .tabBody{height:100%;flex:1}
.fset.fsN{height:100%;min-height:0;border-radius:0;border-left:0;border-right:0}
.fsN .fsTop{padding:calc(4px + var(--safe-t,0px)) calc(8px + var(--safe-r,0px)) 0 calc(8px + var(--safe-l,0px));gap:8px}
.fsN .fsLogo{width:96px;height:52px;padding-left:4px}.fsN .fsLogo svg{left:-14px;top:-10px;width:130px;height:72px}
.fsN .fsLogo b{font-size:1.05rem}.fsN .fsLogo b+b{margin-left:16px}
.fsN .fsTabs{margin-top:4px}
.fsN .fsTabs button{flex:1 0 62px;min-height:52px;font-size:.7rem;padding:6px 4px 7px}
.fsN .fsTabs svg{width:22px;height:22px}
.fsN .fsBody{grid-template-columns:minmax(0,1fr);padding:10px calc(8px + var(--safe-r,0px)) 6px calc(8px + var(--safe-l,0px))}
.fsN .fsSide,.fsN .fsDesc{display:none}
.fsN .fsBrush{font-size:1.15rem;margin-top:-10px}
.fsN .fsList{padding:2px 8px 6px 10px}
.fsN .fsRow{min-height:52px;padding:6px 2px 4px 6px;row-gap:2px}
.fsN .fsRd{display:block}
.fsN .fsPill{width:130px;height:42px}.fsN .fsPill button{min-height:36px}
.fsN .fsA{width:40px;height:40px}.fsN .fsPick{width:170px;height:42px;grid-template-columns:40px minmax(0,1fr) 40px}
.fsN .fsSl{width:170px}.fsN .fsSl input{height:40px}
.fsN .fset .fsBtn,.fsN .fsBtn{min-height:42px}
.fsN .fsBar{flex-wrap:wrap;justify-content:center;padding:4px calc(6px + var(--safe-r,0px)) calc(6px + var(--safe-b,0px)) calc(6px + var(--safe-l,0px))}
.fsN .fsStat{flex-basis:100%;text-align:center;margin:0;padding:2px 0;font-size:.78rem}
.fsN .fsStat:empty{display:none}
.fsN .fsBar>button{flex:1 1 auto;justify-content:center;min-height:44px;padding:6px 8px;font-size:.86rem}
.fsN .fsBar>button.fsSm span{display:none}
@media (max-width:440px){.fsN .fsRow{grid-template-columns:minmax(0,1fr)}.fsN .fsC{justify-content:stretch}.fsN .fsPill,.fsN .fsPick,.fsN .fsSl{width:100%}.fsN .fsLogo{display:none}}
@media (max-height:500px){.fsN .fsLogo{display:none}.fsN .fsTabs button{min-height:44px;flex-direction:row;gap:6px}.fsN .fsRow{min-height:46px}}
@media (prefers-reduced-motion:reduce){.fset *{transition:none!important}}`;

const ICONS = {
  shuriken: "<path d='M12 2.2c1.2 3.1 2.2 5.2 4.1 6.6l-4.1 3.2z'/><path d='M21.8 12c-3.1 1.2-5.2 2.2-6.6 4.1L12 12z'/><path d='M12 21.8c-1.2-3.1-2.2-5.2-4.1-6.6L12 12z'/><path d='M2.2 12c3.1-1.2 5.2-2.2 6.6-4.1L12 12z'/><circle cx='12' cy='12' r='1.6'/>",
  monitor: "<rect x='3' y='4' width='18' height='12' rx='1.5'/><path d='M8 20h8M12 16v4'/>",
  speaker: "<path d='M4 9h4l5-4v14l-5-4H4z'/><path d='M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11'/>",
  gamepad: "<path d='M7 8h10a4 4 0 0 1 4 4v1.5a2.5 2.5 0 0 1-4.6 1.4L15 13H9l-1.4 1.9A2.5 2.5 0 0 1 3 13.5V12a4 4 0 0 1 4-4z'/><path d='M7.5 10.5v3M6 12h3M15.5 11h.01M17.5 13h.01'/>",
  grid: "<rect x='4' y='4' width='6.5' height='6.5' rx='1'/><rect x='13.5' y='4' width='6.5' height='6.5' rx='1'/><rect x='4' y='13.5' width='6.5' height='6.5' rx='1'/><rect x='13.5' y='13.5' width='6.5' height='6.5' rx='1'/>",
  palette: "<path d='M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.6-2.1-.5-1.3.3-2.4 1.7-2.4H17a4 4 0 0 0 4-4c0-5-4-9.5-9-9.5z'/><circle class='f' cx='7.5' cy='11' r='1.2'/><circle class='f' cx='10' cy='7' r='1.2'/><circle class='f' cx='14.5' cy='7' r='1.2'/>",
  person: "<circle cx='12' cy='8' r='4'/><path d='M4 21a8 8 0 0 1 16 0'/>",
  restore: "<path d='M4.5 12a7.5 7.5 0 1 0 2.2-5.3'/><path d='M4.5 4v4.2h4.2'/>",
  back: "<circle cx='12' cy='12' r='9.3'/><path d='M13.5 8 9.5 12l4 4'/>",
  check: "<circle cx='12' cy='12' r='9.3'/><path d='m7.8 12.3 2.8 2.8 5.6-5.9'/>",
  left: "<path d='M15 5 8 12l7 7'/>",
  right: "<path d='m9 5 7 7-7 7'/>",
  exit: "<path d='M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10'/>",
  bug: "<rect x='7' y='8' width='10' height='12' rx='5'/><path d='M12 8v12M9 5l1.5 3M15 5l-1.5 3M3 13h4M17 13h4M4 8l3 2M20 8l-3 2M4 19l3-2M20 19l-3-2'/>",
};
// [id, top tab label, sidebar label, top icon, side icon]
export const CATS = [["game", "Game", "Gameplay", "shuriken", "shuriken"], ["video", "Video", "Video", "monitor", "monitor"], ["audio", "Audio", "Audio", "speaker", "speaker"],
  ["controls", "Controls", "Controls", "gamepad", "gamepad"], ["interface", "Interface", "Interface", "grid", "palette"], ["account", "Account", "Account", "person", "person"]];
// extension rows registered under an old category id show under its new home
export const ROW_HOMES = { game: ["game"], video: ["video"], audio: ["audio"], controls: ["controls"], interface: ["interface", "hud"], account: ["account", "server"] };

function css() { if (document.getElementById("fsetCss")) { const o = document.getElementById("fsetCss"); if (o.getAttribute("data-v") === "up78") return; o.remove(); }
  const s = document.createElement("style"); s.id = "fsetCss"; s.setAttribute("data-v", "up78"); s.textContent = CSS; document.head.append(s); }
function icon(h, name) { const i = h("i", { class: "fsI", "aria-hidden": "true", style: { display: "contents" } }); i.innerHTML = `<svg class="ic" viewBox="0 0 24 24">${ICONS[name] || ""}</svg>`; return i; }

// ---- the ink-wash background, drawn procedurally as one SVG (village, pagodas, clouds, mist) ----
function pagoda(x, base, w, tiers) {
  let d = "", y = base, rw = w, bodyH = w * 0.42;
  for (let i = 0; i < tiers; i++) {
    const bw = rw * 0.62; d += `M${x - bw / 2} ${y}V${y - bodyH}H${x + bw / 2}V${y}Z`; y -= bodyH;
    const rh = rw * 0.26; d += `M${x - rw * 0.62} ${y + 2}Q${x - rw * 0.42} ${y - rh * 0.2} ${x - rw * 0.32} ${y - rh}H${x + rw * 0.32}Q${x + rw * 0.42} ${y - rh * 0.2} ${x + rw * 0.62} ${y + 2}Z`;
    y -= rh * 0.9; rw *= 0.8; bodyH *= 0.86;
  }
  d += `M${x - 1.6} ${y}V${y - w * 0.7}H${x + 1.6}V${y}Z`; return d;
}
function house(x, base, w) { const h = w * 0.45; return `M${x} ${base}V${base - h}H${x + w}V${base}Z M${x - w * 0.18} ${base - h + 2}Q${x + w * 0.1} ${base - h - w * 0.05} ${x + w * 0.2} ${base - h - w * 0.32}H${x + w * 0.8}Q${x + w * 0.9} ${base - h - w * 0.05} ${x + w * 1.18} ${base - h + 2}Z`; }
function swirl(cx, cy, r, turns) { let d = "", n = Math.round(turns * 28); for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * Math.PI * 2, rr = r * (1 - t * 0.82); d += (i ? "L" : "M") + (cx + Math.cos(a) * rr).toFixed(1) + " " + (cy + Math.sin(a) * rr * 0.62).toFixed(1); } return d; }
function cloud(cx, cy, s) { return `M${cx - 60 * s} ${cy}a${26 * s} ${22 * s} 0 0 1 ${40 * s} ${-18 * s}a${32 * s} ${28 * s} 0 0 1 ${56 * s} ${-6 * s}a${26 * s} ${22 * s} 0 0 1 ${36 * s} ${24 * s}Z`; }
export function sceneSvg(bw) {
  let vil = "";
  if (!bw) {
    const L = [[70, 820, 92, 4], [205, 850, 70, 3], [330, 870, 54, 3], [1330, 850, 80, 4], [1460, 820, 100, 5], [1560, 870, 60, 3]];
    for (const p of L) vil += pagoda(...p);
    for (let i = 0; i < 11; i++) vil += house(10 + i * 38 + (i % 3) * 7, 900 - (i % 2) * 8, 34 + (i % 3) * 6) + house(1230 + i * 34, 905 - (i % 2) * 10, 30 + (i % 4) * 5);
  }
  let sw = "";
  for (const [x, y, r, t] of [[260, 900, 120, 1.6], [470, 905, 80, 1.4], [1180, 900, 110, 1.6], [1430, 905, 140, 1.7], [1520, 130, 90, 1.5], [1380, 70, 60, 1.3], [90, 250, 70, 1.4], [760, 905, 60, 1.3]]) sw += `<path d="${swirl(x, y, r, t)}"/>`;
  let cl = ""; for (const [x, y, s] of [[300, 905, 2.2], [1250, 905, 2.4], [620, 912, 1.6], [1530, 160, 1.4], [150, 270, 1.1], [980, 915, 1.8]]) cl += `<path d="${cloud(x, y, s)}"/>`;
  return `<svg class="fsScene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
<radialGradient id="fsG1" cx=".55" cy=".45" r=".6"><stop offset="0" stop-color="#3f7dff" stop-opacity=".32"/><stop offset="1" stop-color="#3f7dff" stop-opacity="0"/></radialGradient>
<linearGradient id="fsG2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a2a80" stop-opacity="0"/><stop offset="1" stop-color="#020a2c" stop-opacity=".95"/></linearGradient>
<filter id="fsInk" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="3" seed="7"/><feDisplacementMap in="SourceGraphic" scale="14"/></filter></defs>
<rect width="1600" height="900" fill="url(#fsG1)"/>
<g filter="url(#fsInk)"><path d="M0 640Q160 520 300 600T620 560T900 620T1220 540T1600 600V900H0Z" fill="#3a6fd8" opacity=".16"/><path d="M0 720Q200 640 380 700T760 680T1120 720T1600 690V900H0Z" fill="#1b4bb8" opacity=".22"/>
${bw ? "" : `<path d="${vil}" fill="#06143f" opacity=".92"/>`}</g>
<g fill="none" stroke="#5f9bff" stroke-width="3" stroke-linecap="round" opacity=".42">${sw}</g>
<g fill="#0c2c86" stroke="#4f8dff" stroke-width="2" opacity=".55">${cl}</g>
<rect y="560" width="1600" height="340" fill="url(#fsG2)"/></svg>`;
}
const LOGO_SPLASH = `<svg viewBox="0 0 300 130" aria-hidden="true"><path d="M8 92C40 60 90 38 160 30c40-5 80 2 128-14-34 26-70 34-112 40-46 6-92 20-150 58z" fill="#1d5bff" opacity=".55"/><path d="M30 104c50-26 110-40 190-46 20-2 46-6 70-16-30 22-64 30-104 34-52 4-100 14-156 40z" fill="#0b2a8a" opacity=".85"/><path d="M14 40c12-12 30-22 44-24-12 8-22 18-28 30zM250 92c10 2 24 0 36-8-8 12-20 18-34 18z" fill="#3f8dff" opacity=".6"/></svg>`;
const EMBLEM = `<svg class="fsEmb" viewBox="0 0 200 200" aria-hidden="true"><g fill="rgba(60,130,255,.16)" stroke="rgba(120,180,255,.55)" stroke-width="2.2">
<circle cx="100" cy="100" r="78" fill="none"/><circle cx="100" cy="100" r="70" fill="none" stroke-width="1"/>
<path d="M100 22c8 26 16 42 34 54l-34 24z"/><path d="M178 100c-26 8-42 16-54 34l-24-34z"/><path d="M100 178c-8-26-16-42-34-54l34-24z"/><path d="M22 100c26-8 42-16 54-34l24 34z"/>
<circle cx="100" cy="100" r="12" fill="rgba(6,20,60,.9)"/></g><g fill="none" stroke="rgba(110,170,255,.45)" stroke-width="3" stroke-linecap="round"><path d="${swirl(40, 186, 34, 1.4)}"/><path d="${swirl(170, 190, 28, 1.3)}"/></g></svg>`;

function inBleach() { try { const S = window.SL, b = S && S.bw; return !!((b && b.active) || (document.body && document.body.classList && document.body.classList.contains("bwOn"))); } catch (e) { return false; } }

// up162: Movement Style options come from mv.js (Classic, New and the default New 2); the old two if mv.js is not loaded
const MS = { opts(a) { try { const m = globalThis.__slMove; if (m && m.menu) return m.menu(a); } catch (e) {} return [["classic", "Classic"], ["new", "New"]]; },
  n2on() { try { const m = globalThis.__slMove; return !!(m && m.opts && m.opts().some((o) => o[0] === "new2")); } catch (e) { return false; } } };
function renderSettingsPanel(p, root, a, B) {
  const Y = (p.rows && p.rows.rows) || {};
  const { h: t, clear: J, keyName: K, ACTION_LABELS: U, DEFAULT_KEYS: H, saveSettings: $, saveMenuStyle: G, defaultSettings: Q, listSlots: Z, currentSlot: ee, SLOT_COUNT: te, slotUnlocked: ne, rankOf: oe,
    bus: F, EXTRA_KEYS: N, EXTRA_LABELS: ae, withExtra: se, sfx: u, MP_URL: ie, loadMpx: re, openBugReport: le, applyHud: O, exitToMenu: I } = p;
  const playing = () => !!(window.SL && window.SL.playing), pct = (e) => Math.round(e * 100) + "%";
  const ui = () => { try { u && u.ui && u.ui(); } catch (e) {} };
  css(); J(root);
  const R = Q(), bw = inBleach();
  let w = JSON.stringify(a), dirty = false, m = "game";
  const stat = t("span", { class: "fsStat", id: "fsStat", "aria-live": "polite" });
  const changed = () => { O(a); F.emit("settings", a); dirty = JSON.stringify(a) !== w; stat.textContent = dirty ? "Unsaved changes: Apply keeps them, Back undoes them" : ""; };
  const save = () => { $(a); O(a); w = JSON.stringify(a); dirty = false; stat.textContent = "Saved ✓"; ui(); };
  const commitMenuStyle = () => { const e = JSON.parse(w); e.menuStyle = a.menuStyle; w = JSON.stringify(e); G(a.menuStyle); };
  const revert = () => { if (!dirty) return; const e = JSON.parse(w); for (const r of Object.keys(a)) r in e || delete a[r]; Object.assign(a, e); dirty = false; O(a); F.emit("settings", a); };

  // ---- info panel ----
  const dT = t("h3", { class: "fsBrush", id: "fsDescT" }), dP = t("p", { id: "fsDescP" });
  const D = t("aside", { class: "fsDesc fsPan", id: "fsDesc", "aria-live": "polite" }, dT, dP); D.insertAdjacentHTML ? D.insertAdjacentHTML("beforeend", EMBLEM) : null;
  const info = (name, desc) => { dT.textContent = name; dP.textContent = desc; };
  const list = t("div", { class: "fsList", id: "fsList", role: "list" });
  const head = t("h2", { class: "fsBrush", id: "fsHead" });
  let keysHere = [];

  // ---- row builders (same signatures as the old ones, so extension rows keep working) ----
  const row = (label, desc, control, key) => {
    if (key) keysHere.push(key);
    const r = t("div", { class: "fsRow", tabindex: "0", role: "listitem", "data-set": key || label, "aria-label": label }, t("span", { class: "fsL" }, label), t("span", { class: "fsC" }, control), t("small", { class: "fsRd" }, desc));
    const on = () => { list.querySelectorAll(".fsRow.on").forEach((l) => l.classList.remove("on")); r.classList.add("on"); info(label, desc); };
    r.addEventListener("pointerenter", on); r.addEventListener("focusin", on); r.addEventListener("pointerdown", on);
    r._desc = desc; return r;
  };
  const arrowBtn = (dir, label, attrs, fn) => { const b = t("button", Object.assign({ type: "button", class: "fsA", "aria-label": label + (dir < 0 ? " previous" : " next"), onclick: fn }, attrs)); b.innerHTML = `<svg class="ic" viewBox="0 0 24 24">${ICONS[dir < 0 ? "left" : "right"]}</svg>`; return b; };
  const pick = (key, label, desc, opts, cb) => {
    const v = t("b", {}), idx = () => Math.max(0, opts.findIndex((k) => k[0] === a[key])), paint = () => { v.textContent = opts[idx()][1]; };
    const step = (k) => { const n = (idx() + k + opts.length) % opts.length; a[key] = opts[n][0]; paint(); cb && cb(); changed(); ui(); };
    paint();
    const r = row(label, desc, t("span", { class: "fsPick" }, arrowBtn(-1, label, { "data-prev": key }, () => step(-1)), v, arrowBtn(1, label, { "data-next": key }, () => step(1))), key);
    r._step = step; return r;
  };
  const pill = (key, label, desc, opts, cb) => {
    const idx = () => Math.max(0, opts.findIndex((k) => k[0] === a[key]));
    const bs = opts.map(([, l], i) => t("button", { type: "button", "data-pill": key, "data-i": String(i), "aria-pressed": "false", onclick: () => set(i) }, l));
    const paint = () => { const c = idx(); bs.forEach((b, i) => { b.classList.toggle("on", i === c); b.setAttribute("aria-pressed", i === c ? "true" : "false"); }); };
    const set = (i) => { if (opts[i][0] === a[key] && idx() === i) return; a[key] = opts[i][0]; paint(); cb && cb(); changed(); ui(); };
    paint();
    const r = row(label, desc, t("span", { class: "fsPill", role: "group", "aria-label": label }, ...bs), key);
    r._step = () => set(1 - idx()); r._enter = r._step; return r;
  };
  const onoff = (key, label, desc, on = "On", off = "Off") => pill(key, label, desc, [[!0, on], [!1, off]]);
  const slide = (key, label, desc, min, max, step, fmt = pct) => {
    const val = () => a[key] ?? R[key];
    const box = t("b", {}, fmt(val())), fill = (el) => { try { el.style.setProperty("--p", ((val() - min) / (max - min) * 100).toFixed(1) + "%"); } catch (e) {} };
    const inp = t("input", { type: "range", min, max, step, value: val(), "aria-label": label, "data-range": key, oninput: (k) => { a[key] = parseFloat(k.target.value); box.textContent = fmt(a[key]); fill(inp); changed(); } });
    fill(inp);
    const r = row(label, desc, t("span", { class: "fsSl" }, inp, box), key);
    const dec = (String(step).split(".")[1] || "").length;
    r._step = (d) => { const n = Math.min(max, Math.max(min, +(val() + d * step).toFixed(dec))); if (n === val()) return; a[key] = n; inp.value = n; box.textContent = fmt(n); fill(inp); changed(); };
    return r;
  };
  const act = (label, desc, text, fn, id) => { const b = t("button", { type: "button", class: "fsBtn", id, onclick: () => { ui(), fn(); } }, text); const r = row(label, desc, b); r._enter = () => b.click(); return r; };
  const show = (label, desc, text) => row(label, desc, t("span", { class: "fsV" }, text));
  const sec = (title) => t("div", { class: "fsSec", role: "presentation" }, title);

  // ---- top tabs and sidebar (kept in sync) ----
  const tabs = t("nav", { class: "fsTabs", id: "fsTabs", role: "tablist", "aria-label": "Settings categories" });
  const side = t("aside", { class: "fsSide fsPan", id: "fsSide", "aria-label": "Settings categories" });
  const go = (id) => { if (!CATS.some((c) => c[0] === id)) return; ui(); m = id; render(); };
  for (const [id, top, sd, i1, i2] of CATS) {
    tabs.append(t("button", { type: "button", "data-stab": id, role: "tab", "aria-label": top, "aria-selected": "false", onclick: () => go(id) }, icon(t, i1), t("span", {}, top)));
    side.append(t("button", { type: "button", "data-side": id, "aria-label": sd, onclick: () => go(id) }, icon(t, i2), t("span", {}, sd)));
  }

  function render() {
    keysHere = []; list.replaceChildren(); list.scrollTop = 0;
    tabs.querySelectorAll("button").forEach((n) => { const on = n.getAttribute("data-stab") === m; n.classList.toggle("on", on); n.setAttribute("aria-selected", on ? "true" : "false"); });
    side.querySelectorAll("button").forEach((n) => n.classList.toggle("on", n.getAttribute("data-side") === m));
    const cat = CATS.find((c) => c[0] === m); head.textContent = cat[2] + " Settings";
    const e = (...n) => list.append(...n);
    if (m === "game") {
      e(sec("Camera & Movement"),
        slide("sensitivity", "Camera Sensitivity", "How fast the camera turns when you move the mouse or drag your finger.", 0.3, 2.5, 0.1, (n) => n.toFixed(1) + "×"),
        onoff("invertY", "Invert Camera Y", "Moving up looks down and moving down looks up, like a flight game."),
        pick("shiftSide", "Shift Lock Shoulder", "Which shoulder the camera sits over in shift lock. Swap it any time with the shoulder key (L).", [["left", "Left"], ["right", "Right"]]),
        pick("camShake", "Camera Shake", "How much the screen shakes from hits, explosions and transformations.", [[1, "Full"], [0.5, "Low"], [0, "Off"]]),
        pick("moveStyle", "Movement Style", (MS.n2on() ? "New 2 (default) is the newest animation set: new guard poses, swings that follow through and heavier hit reactions, on the classic walk and run. " : "") + "Classic keeps the original walk, run and jump. New adds the 2.0 lean, turn bank, stop brace and flips.", MS.opts(a), () => { const x = JSON.parse(w); x.moveStyle = a.moveStyle; w = JSON.stringify(x); try { window.__slSetMove && window.__slSetMove(a.moveStyle); } catch (y) {} }),
        sec("Story & Cinematics"),
        pill("playCine", "Play Cinematic", "Plays the short cinematic when you press Play.", [["on", "On"], ["off", "Off"]]),
        pill("introSubs", "Intro Subtitles", "Shows subtitles for the spoken lines in the intro.", [["on", "On"], ["off", "Off"]]),
        pill("introVoices", "Intro Voices", "Speaks the intro dialogue with your device's built-in voices.", [["on", "On"], ["off", "Off"]]),
        act("Watch the intro again", "Plays the intro cinematic right now.", "▶ Replay", () => window.SL && window.SL.replayIntro && window.SL.replayIntro(), "replayIntro"),
        act("Story Mode sneak peek", "Plays the Story Mode teaser right now.", "▶ Replay", () => window.SLStoryLaunch && window.SLStoryLaunch.playTeaser("settings"), "replayStoryTeaser"),
        act("Vex's message", "Hear Vex's speech again, with subtitles.", "▶ Play", () => window.SL && window.SL.replayVexSpeech && window.SL.replayVexSpeech(), "replayVex"),
        act("Ryukami reveal", "Watch the Celestial clan reveal again.", "☀ Watch", () => window.SL && window.SL.replayRyukami && window.SL.replayRyukami(), "replayRyukami"));
    } else if (m === "video") {
      const de = document.documentElement, can = !!(de.requestFullscreen || de.webkitRequestFullscreen);
      const v = t("b", {}, document.fullscreenElement ? "Fullscreen" : "Windowed");
      const flip = async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await (de.requestFullscreen || de.webkitRequestFullscreen).call(de); } catch (x) {} setTimeout(() => { v.textContent = document.fullscreenElement ? "Fullscreen" : "Windowed"; }, 300); };
      const fr = row("Window Mode", can ? "Fullscreen hides the browser bars. Press Esc to leave fullscreen." : "This browser doesn't allow fullscreen for web games (iPhone Safari).",
        can ? t("span", { class: "fsPick" }, arrowBtn(-1, "Window mode", {}, flip), v, arrowBtn(1, "Window mode", { "data-next": "fullscreen" }, flip)) : t("span", { class: "fsV" }, "Not supported here"));
      if (can) fr._step = flip;
      e(sec("Display"), fr,
        pick("quality", "Graphics Quality", "Auto watches your FPS and turns detail up or down for you. Low is fastest, High is full detail.", [["auto", "Auto"], ["low", "Low"], ["medium", "Medium"], ["high", "High"]]),
        show("Graphics Level Now", "The detail level Auto picked for this device right now. It keeps adjusting while you play.", window.SL && window.SL.perf ? window.SL.perf.label() : "—"),
        pick("resScale", "Render Resolution", "Draws the 3D world at a lower resolution for more FPS. 100% is the sharpest.", [[1, "100%"], [0.85, "85%"], [0.7, "70%"], [0.5, "50%"]]),
        slide("drawDistance", "View Distance", "How far into the world you can see. Lower runs faster on older devices.", 70, 260, 10, (s) => s + " m"),
        slide("brightness", "Brightness", "Makes the whole game picture brighter or darker.", 0.7, 1.3, 0.05),
        sec("Performance"),
        onoff("showFps", "Show FPS", "Shows your frames per second and the graphics level in the corner of the screen."),
        ...(globalThis.__slPerf127 ? [] : [show("Frame Rate Limit", "The game runs at your screen's refresh rate.", "Coming in a later update")]));
    } else if (m === "audio") {
      e(sec("Sound"), pill("muted", "Sound", "Turns every sound in the game on or off.", [[!1, "On"], [!0, "Off"]]),
        slide("master", "Master Volume", "The volume of everything in the game.", 0, 1, 0.05),
        slide("music", "Music", "The volume of the background music.", 0, 1, 0.05),
        slide("sfx", "Sound Effects", "The volume of hits, jutsu and menu sounds.", 0, 1, 0.05));
    } else if (m === "controls") {
      keysHere.push("keys"); se(a.keys); e(sec("Key Bindings"));
      for (const n of Object.keys({ ...H, ...N })) {
        const b = t("button", { type: "button", class: "fsBtn fsKey", "data-action": n, onclick: () => { b.textContent = "Press a key…"; b.classList.add("primary"); B.capture = (s) => { if (s !== "Escape") { for (const [i, l] of Object.entries(a.keys)) l === s && i !== n && (a.keys[i] = a.keys[n]); a.keys[n] = s; changed(); } render(); }; } }, K(a.keys[n]));
        const r = row(U[n] || ae[n], "Click, then press the new key (hold Shift first for a Shift+key combo). Esc cancels. If the key is already used, the two actions swap.", b); r._enter = () => b.click(); e(r);
      }
      e(show("Always On", "These controls can't be changed.", "Arrows move · tap Left Shift to dodge (Shift+1-4 is the clan bar) · L-Ctrl shift lock · / or Enter open chat (Enter sends, Esc closes) · mouse: click to lock camera, left/right click attack, wheel zoom"),
        sec("Touch Controls"),
        slide("touchSize", "Touch Button Size", "Phones and tablets: the size of the on-screen buttons.", 0.8, 1.3, 0.05),
        slide("touchAlpha", "Touch Button Opacity", "Phones and tablets: how solid or see-through the on-screen buttons are.", 0.4, 1, 0.05));
    } else if (m === "interface") {
      e(sec("HUD"),
        slide("hudScale", "HUD Scale", "The size of the health bars, hotbar and mission tracker.", 0.8, 1.2, 0.05),
        onoff("showMinimap", "Minimap", "Shows the map in the corner of the screen."),
        onoff("showTracker", "Mission Tracker", "Shows your current mission under the minimap."),
        onoff("waypoint", "Mission Waypoint", "A gold marker and an edge arrow that point to your current mission or quest step, with the distance."),
        sec("Chat & Players"),
        pick("chatFade", "Chat Fade", "While chat is closed, each message fades away after this long. Opening chat shows the history again.", [[10, "10 s"], [5, "5 s"], [20, "20 s"], [0, "Off"]]),
        onoff("showPlayers", "Show Other Players", "Turn off to hide other players in the world. Your duel opponent and party still show."),
        onoff("showNames", "Player Names", "Shows name tags above other players."),
        onoff("chatFilter", "Chat Filter", "Hides bad words in chat with ***."),
        sec("Menus"),
        pick("menuStyle", "Main Menu Style", "The new art menu, or the classic menu with the live village behind it.", [["art", "New art"], ["classic", "Classic"]], () => { commitMenuStyle(); document.body.classList.toggle("classicMenu", a.menuStyle === "classic"); window.__mmRerender && window.__mmRerender(); }));
    } else {
      const n = Z(), o = ee(), s = [];
      for (let i = 0; i < te; i++) { const l = n[i]; s.push(t("div", { class: "fsSlot" + (i === o ? " cur" : "") }, t("b", {}, `Slot ${i + 1}${i === o ? " ★" : ""}`), t("span", {}, l ? `${l.name} · Lv ${l.level} ${oe(l)}` : ne(i, n) ? "Empty" : "Locked (a shinobi at Kage rank unlocks it)"))); }
      e(sec("Save & Account"));
      playing() && e(act("Exit to main menu", "Saves your game and goes back to the main menu.", "⏏ Exit", () => I(window.SL), "fsExit"));
      e(act("Cloud Save", "Play on any device with your cloud code and PIN. No email, no password.", "☁ Open Cloud Save", () => re().then((i) => i.openCloud()).catch(() => info("Cloud Save", "Cloud Save needs a connection to the game server.")), "fsCloud"),
        row("Save Slots", "Your characters on this device. Load them from Save Slots on the main menu; new ones start in Character Creation.", t("div", { class: "fsSlots" }, ...s)));
      const gs = t("b", {}, "Checking…"), on = t("b", {}, "…"), pg = t("b", {}, "…");
      const check = async () => { gs.textContent = on.textContent = pg.textContent = "…";
        try { const l = await (await fetch("/api/status?x=" + Date.now(), { cache: "no-store" })).json(); gs.textContent = l.shutdown ? "Closed (owner testing)" : "Open"; } catch (x) { gs.textContent = "Can't reach the game server"; }
        try { const l = performance.now(), x = await (await fetch(ie + "/mp/stats", { cache: "no-store" })).json(); pg.textContent = Math.round(performance.now() - l) + " ms"; on.textContent = String(+x.online || 0); } catch (x) { on.textContent = "Offline"; pg.textContent = "—"; } };
      e(sec("Server"), row("Game Status", "Whether the game is open to everyone right now.", gs), row("Players Online", "Everyone connected to multiplayer right now, in every village.", on),
        row("Ping", "How long the multiplayer server takes to answer you.", pg),
        show("Server", "Everyone plays on the same Shinobi Legacy server, so you can always meet your friends.", "One shared server"),
        act("Refresh", "Checks the server again.", "⟳ Check now", check, "fsRefresh"));
      check();
    }
    const ext = []; for (const k of ROW_HOMES[m] || [m]) for (const fn of Y[k] || []) ext.push(fn);
    for (const fn of ext) try { const o = fn({ row, pick, onoff, slide, act, info: show, settings: a, h: t, pill, sec }); o && e(...[].concat(o)); } catch (o) { console.warn("settings row", o); }
    const r = list.querySelector(".fsRow"); r ? (r.classList.add("on"), info(r.getAttribute("aria-label"), r._desc || "")) : info(head.textContent, "");
    if (conf) closeConf();
  }

  // ---- Restore Defaults (asks first, resets only this category) ----
  let conf = null;
  const closeConf = () => { if (conf) { conf.remove(); conf = null; } };
  const restore = () => {
    for (const e of keysHere) { if (e === "keys") a[e] = { ...H, ...N }; else if (R[e] === undefined) delete a[e]; else a[e] = R[e]; }
    if (keysHere.includes("menuStyle")) document.body.classList.toggle("classicMenu", a.menuStyle === "classic");
    changed(); render(); ui(); stat.textContent = (dirty ? "Defaults restored. Apply keeps them, Back undoes them" : "Already at the defaults");
  };
  const askRestore = () => {
    ui(); if (!keysHere.length) { stat.textContent = "Nothing to restore in " + CATS.find((c) => c[0] === m)[2]; return; }
    closeConf(); const nm = CATS.find((c) => c[0] === m)[2];
    const no = t("button", { type: "button", class: "fsBtn", id: "fsConfNo", onclick: () => { ui(); closeConf(); } }, "Cancel");
    conf = t("div", { class: "fsConf", id: "fsConf", role: "alertdialog", "aria-label": "Restore defaults" }, t("div", {}, t("b", {}, "Restore Defaults?"), t("p", {}, `Every ${nm} setting goes back to its default.`),
      no, t("button", { type: "button", class: "fsBtn primary", id: "fsConfYes", onclick: () => { closeConf(); restore(); } }, "Restore")));
    S.append(conf); try { no.focus(); } catch (x) {}
  };

  const close = () => { closeConf(); revert(); const e = S.closest(".modal"); e && e.close ? e.close() : window.SL && window.SL.closeMenu && window.SL.closeMenu(); };
  const apply = () => { save(); close(); };
  const barBtn = (id, ic, label, fn, cls) => t("button", { type: "button", id, class: cls || null, "aria-label": label, onclick: fn }, icon(t, ic), t("span", {}, label));

  const logo = t("div", { class: "fsLogo", "aria-hidden": "true" }); logo.innerHTML = LOGO_SPLASH + (bw ? "<b>SETTINGS</b>" : "<b>SHINOBI</b><b>LEGACY</b>");
  const S = t("div", { class: "fset" + (bw ? " fsBw" : ""), id: "fset", role: "region", "aria-label": "Settings" });
  S.innerHTML = sceneSvg(bw);
  S.append(t("div", { class: "fsTop" }, logo, tabs),
    t("div", { class: "fsBody" }, side, t("section", { class: "fsMid fsPan" }, head, list), D),
    t("div", { class: "fsBar" }, stat,
      playing() ? barBtn("fsMain", "exit", "Exit to Main Menu", () => { ui(); I(window.SL); }, "fsSm") : null,
      barBtn("fsBug", "bug", "Report a Bug", () => { ui(); le(window.SL); }, "fsSm"),
      barBtn("fsReset", "restore", "Restore Defaults", askRestore),
      barBtn("fsBack", "back", "Back", () => { ui(); close(); }),
      barBtn("fsApply", "check", "Apply", apply)));
  root.append(S);

  // ---- narrow screens / phones: no info panel, no sidebar (the top tabs remain), descriptions under rows ----
  const fit = () => { const W = window.innerWidth || globalThis.innerWidth || 1280, Hh = window.innerHeight || globalThis.innerHeight || 800; S.classList.toggle("fsN", W <= 760 || Hh <= 500); };
  fit(); addEventListener("resize", fit);
  render();

  // ---- keys: Escape = Back, arrows move / change, Q/E or PageUp/PageDown switch category, typing stays in boxes ----
  const typing = (el) => { if (!el || !el.tagName) return false; if (el.isContentEditable) return true; const tg = el.tagName; if (tg === "TEXTAREA" || tg === "SELECT") return true;
    if (tg !== "INPUT") return false; const ty = String(el.type || el.getAttribute("type") || "text").toLowerCase(); return !/^(range|checkbox|radio|button|submit|reset|color)$/.test(ty); };
  const topmost = () => S.isConnected && !!S.closest(".modal") && !document.getElementById("slConf") && !document.querySelector("#rcModal.show,.rcModal.show");
  const rows = () => [...list.querySelectorAll(".fsRow")];
  const curRow = () => { const ae = document.activeElement; return ae && ae.closest ? ae.closest(".fsRow") : null; };
  const stop = (e) => { e.preventDefault && e.preventDefault(); e.stopPropagation(); };
  const onKey = (e) => {
    if (!S.isConnected) return;
    if (e.type !== "keydown") { if (typing(e.target) && S.contains(e.target)) e.stopPropagation(); return; }
    if (B && B.capture) return;   // a key is being rebound: the game's input hands it to the menu
    if (e.key === "Escape") { if (!topmost()) return; stop(e); if (conf) { closeConf(); return; } ui(); close(); return; }
    if (typing(e.target)) { if (S.contains(e.target)) e.stopPropagation(); return; }   // typing in a box: no game hotkeys
    if (!topmost()) return;
    const ae = document.activeElement, inside = !!(ae && S.contains(ae));
    if (conf) return;   // the Restore Defaults question is open: Tab / Enter / Space work on its buttons
    const k = e.key, cr = curRow(), rs = rows();
    if (k === "ArrowDown" || k === "ArrowUp") {
      if (!rs.length) return; stop(e);
      let i = cr ? rs.indexOf(cr) + (k === "ArrowDown" ? 1 : -1) : 0; i = Math.max(0, Math.min(rs.length - 1, i)); rs[i].focus(); try { rs[i].scrollIntoView && rs[i].scrollIntoView({ block: "nearest" }); } catch (x) {} return;
    }
    if (k === "ArrowLeft" || k === "ArrowRight") {
      const d = k === "ArrowRight" ? 1 : -1;
      if (ae && ae.closest && (ae.closest(".fsTabs") || ae.closest(".fsSide"))) { stop(e); const i = CATS.findIndex((c) => c[0] === m), n = CATS[(i + d + CATS.length) % CATS.length][0]; go(n); const b = (ae.closest(".fsTabs") ? tabs : side).querySelector(`[data-${ae.closest(".fsTabs") ? "stab" : "side"}="${n}"]`); b && b.focus(); return; }
      if (cr) { if (ae && ae.tagName === "INPUT") { e.stopPropagation(); return; } if (cr._step) { stop(e); cr._step(d); } return; }
      return;
    }
    if ((k === "Enter" || k === " ") && cr && ae === cr && cr._enter) { stop(e); cr._enter(); return; }
    if (k === "PageDown" || k === "PageUp" || ((k === "e" || k === "q" || k === "E" || k === "Q") && inside)) { stop(e); const i = CATS.findIndex((c) => c[0] === m), d = (k === "PageDown" || k === "e" || k === "E") ? 1 : -1; go(CATS[(i + d + CATS.length) % CATS.length][0]); return; }
  };
  for (const ty of ["keydown", "keyup", "keypress"]) addEventListener(ty, onKey, !0);
  const watch = setInterval(() => { if (!S.isConnected || !S.offsetParent) { clearInterval(watch); for (const ty of ["keydown", "keyup", "keypress"]) removeEventListener(ty, onKey, !0); removeEventListener("resize", fit); revert(); } }, 400);
  return S;
}
export { renderSettingsPanel };
