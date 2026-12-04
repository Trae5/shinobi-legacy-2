// up94: the new Settings interface. One dark navy glass window: "SETTINGS" title, a "Saved automatically" tick, a square
// close button; a sidebar with live search, All Settings, Favourites (count badge) and grouped pages; settings as cards in
// a 2-column grid, each with a star (pin to Favourites), a name, a one-line description and its control.
// Same ctx, same settings object and the same storage (shinobi_legacy_settings_v1 through ctx.saveSettings): every key,
// value and default is the one the up78 menu (set78.js) writes. Every change applies live and is saved automatically.
// Favourites live in localStorage "slSet2Fav" (never in the game save). Off switch: localStorage.slSet2 = "0" opens the
// up78 menu instead (set78.js, unchanged). Extension rows (globalThis.slSettingsRows.add(cat, fn)) keep working.
import { renderSettingsPanel as render78 } from "./set78.js?v=up162";
// up162: Movement Style options come from mv.js (Classic, New and the default New 2); the old two if mv.js is not loaded
const MS = { opts(a) { try { const m = globalThis.__slMove; if (m && m.menu) return m.menu(a); } catch (e) {} return [["classic", "Classic"], ["new", "New"]]; },
  n2on() { try { const m = globalThis.__slMove; return !!(m && m.opts && m.opts().some((o) => o[0] === "new2")); } catch (e) { return false; } } };
export const VERSION = "set2.94";
const W = globalThis;
const FAV_KEY = "slSet2Fav";

// ---------------------------------------------------------------- pages
// [id, sidebar label, group, icon, hint]
export const PAGES = [
  ["gameplay", "Gameplay", "GAME", "run", "Movement, cinematics and story extras."],
  ["combat", "Combat", "GAME", "blade", "Shift lock, camera shake and your Chakra Unleash aura."],
  ["graphics", "Graphics", "DISPLAY & AUDIO", "monitor", "Quality, resolution, view distance and brightness."],
  ["interface", "Interface", "DISPLAY & AUDIO", "grid", "HUD, minimap, chat and other players."],
  ["audio", "Audio", "DISPLAY & AUDIO", "speaker", "Volume of music and sound effects."],
  ["access", "Accessibility", "DISPLAY & AUDIO", "heart", "Subtitles, voices, motion and chat filter."],
  ["keybinds", "Keybinds", "CONTROLS", "keys", "Click a key to rebind it. Esc cancels."],
  ["camtouch", "Camera & Touch", "CONTROLS", "touch", "Look sensitivity, invert Y and the on-screen buttons."],
  ["account", "Account", "ACCOUNT", "person", "Save slots, Cloud Save and backups."],
  ["server", "Server", "ACCOUNT", "server", "Game status, players online and ping."],
];
// extension rows registered under an old (up78) category id show on this page
export const ROW_HOMES = { gameplay: ["game"], graphics: ["video"], interface: ["interface", "hud"], audio: ["audio"], camtouch: ["controls"], account: ["account"], server: ["server"], access: ["access", "accessibility"], combat: ["combat"], keybinds: ["keybinds"] };
// key binding sections; any action not listed here shows under "Other" (so later modules' keys always appear)
export const KEY_SECTIONS = [
  ["Movement", ["forward", "back", "left", "right", "jump", "dodge", "shiftlock", "shiftside"]],
  ["Combat", ["block", "light", "heavy", "throw", "interact", "pill"]],
  ["Jutsu", ["jutsu1", "jutsu2", "jutsu3", "jutsu4", "jutsu5", "jutsu6", "jutsu7", "jutsu8", "jutsu9", "jutsu10"]],
  ["Clan & Transformations", ["rin1", "rin2", "rin3", "rin4", "origin", "beast", "sage", "gates", "realm", "formUp", "formDown", "formSkill", "fullbeast", "baryon", "susanoo", "sus9", "eyes", "eyec1", "eyec2", "eyec3", "eyec4", "mark", "clonesOff", "summon", "summonOff"]],
  ["Menus & Tools", ["menu", "inventory", "map", "stats", "wpnWheel"]],
];
const KEY_KW = { dodge: "dash flash step chain dodge", stats: "skill tree stats points", wpnWheel: "weapon wheel radial equip", realm: "inner realm meditate", menu: "pause", baryon: "mode", fullbeast: "tailed beast", shiftlock: "camera lock aim", mark: "mystic mark", summon: "summoning" };

const CSS = `:is(#settingsModal,#gameMenu,.modal):has(.s2)>.card{width:min(1180px,100%)!important;max-width:none!important;height:auto;max-height:none!important;background:none!important;border:0!important;box-shadow:none!important;overflow:visible;animation:none;padding:0!important}
.modal:has(.s2)>.card>header,.modal:has(.s2) .gmWrap>.tabs{display:none}
.modal:has(.s2) .card .body,.modal:has(.s2) .gmWrap .tabBody{padding:0!important;overflow:visible}
.modal:has(.s2.s2N){padding:0!important}:is(#settingsModal,#gameMenu,.modal):has(.s2.s2N)>.card{width:100%!important;height:100%;border-radius:0}
.modal:has(.s2.s2N) .card .body,.modal:has(.s2.s2N) .gmWrap,.modal:has(.s2.s2N) .gmWrap .tabBody{height:100%;flex:1}
.s2{--c:#5fd8ff;--b:#3b82ff;--l:#a8d4ff;--gold:#f1c75b;--line:rgba(168,212,255,.22);--line2:rgba(95,216,255,.55);--bg:rgba(6,13,30,.86);--bg2:rgba(13,28,58,.78);--tx:#e8f2ff;--mu:#93a9cc;--ease:cubic-bezier(.2,.8,.2,1);
  position:relative;display:grid;grid-template-rows:auto minmax(0,1fr);height:min(720px,calc(100dvh - 16px));min-height:340px;overflow:hidden;pointer-events:auto;color:var(--tx);
  font-family:"Segoe UI",system-ui,-apple-system,"Helvetica Neue",sans-serif;background:linear-gradient(165deg,rgba(12,24,52,.94),rgba(4,9,22,.96) 60%);
  border:1px solid var(--line);border-radius:12px;box-shadow:0 0 0 1px rgba(0,0,0,.6),0 30px 80px rgba(0,0,0,.7),0 0 24px rgba(40,140,255,.22),inset 0 1px 0 rgba(168,212,255,.16);
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);-webkit-user-select:none;user-select:none;animation:s2In .22s var(--ease)}
.s2 *{box-sizing:border-box}.s2 *:not(input){-webkit-tap-highlight-color:transparent}
.s2::before{content:"";position:absolute;inset:0;pointer-events:none;border-radius:inherit;background:radial-gradient(60% 40% at 15% 0,rgba(59,130,255,.16),transparent 70%),radial-gradient(50% 50% at 100% 100%,rgba(95,216,255,.08),transparent 70%)}
.s2.s2Out{animation:s2Out .14s ease forwards}
@keyframes s2In{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:none}}
@keyframes s2Out{to{opacity:0;transform:translateY(6px) scale(.99)}}
@keyframes s2Pg{from{opacity:0;transform:translateX(10px)}to{opacity:1;transform:none}}
@keyframes s2Fl{0%{opacity:.55}20%{opacity:1;color:#fff;text-shadow:0 0 10px var(--c)}100%{opacity:.75}}
.s2 svg.ic{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.s2Hd{position:relative;display:flex;align-items:center;gap:14px;padding:14px 16px 10px 22px;border-bottom:1px solid var(--line)}
.s2T{display:flex;align-items:center;gap:10px;margin:0;font-size:1.7rem;font-weight:800;letter-spacing:.14em;color:#f4f9ff;text-shadow:0 0 14px rgba(95,216,255,.35)}
.s2T svg.ic{width:28px;height:28px;color:var(--l)}
.s2Sv{margin-left:auto;display:flex;align-items:center;gap:6px;font-size:.82rem;color:var(--mu);opacity:.75}
.s2Sv svg.ic{width:15px;height:15px;color:var(--c)}
.s2Sv.on{animation:s2Fl 1.2s ease}
.s2X{width:42px;height:42px;display:grid;place-items:center;padding:0;cursor:pointer;color:var(--l);background:linear-gradient(180deg,rgba(26,46,90,.9),rgba(8,16,36,.9));border:1px solid var(--line2);border-radius:4px;box-shadow:inset 0 0 8px rgba(59,130,255,.25)}
.s2X:hover,.s2X:focus-visible{color:#fff;border-color:var(--c);box-shadow:0 0 12px rgba(95,216,255,.55),inset 0 0 8px rgba(95,216,255,.3);outline:none}
.s2X svg.ic{width:22px;height:22px}
.s2Bd{display:grid;grid-template-columns:250px minmax(0,1fr);gap:16px;min-height:0;padding:14px 16px 16px}
.s2Sd{display:flex;flex-direction:column;min-height:0;padding:10px;background:var(--bg);border:1px solid var(--line);border-radius:8px;box-shadow:inset 0 0 18px rgba(30,90,200,.16)}
.s2Q{position:relative;flex:none;margin-bottom:8px}
.s2Q svg.ic{position:absolute;left:10px;top:50%;transform:translateY(-50%);width:16px;height:16px;color:var(--mu);pointer-events:none}
.s2Q input{width:100%;height:40px;padding:0 34px 0 34px;color:var(--tx);font:500 .92rem/1 inherit;font-family:inherit;background:rgba(2,6,16,.75);border:1px solid var(--line);border-radius:6px;outline:none;-webkit-user-select:text;user-select:text;pointer-events:auto}
.s2Q input::placeholder{color:#6f84a8}
.s2Q input:focus{border-color:var(--c);box-shadow:0 0 0 1px rgba(95,216,255,.35),0 0 12px rgba(95,216,255,.25)}
.s2Qx{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:32px;height:32px;display:none;place-items:center;padding:0;background:none;border:0;color:var(--mu);cursor:pointer}
.s2Q.has .s2Qx{display:grid}.s2Qx svg.ic{width:14px;height:14px}
.s2Nav{flex:1;min-height:0;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#2b5bb0 transparent;padding-right:2px}
.s2G{margin:12px 6px 4px;font-size:.68rem;font-weight:800;letter-spacing:.14em;color:#7a92bb}
.s2Nav button{position:relative;display:flex;align-items:center;gap:11px;width:100%;min-height:42px;margin:2px 0;padding:8px 10px;color:#cddcf5;font:600 .94rem/1 inherit;font-family:inherit;text-align:left;background:none;border:1px solid transparent;border-radius:6px;cursor:pointer;transition:background .15s,border-color .15s,color .15s}
.s2Nav button:hover{background:rgba(59,130,255,.12);color:#fff}
.s2Nav button:focus-visible{outline:none;border-color:var(--line2)}
.s2Nav button.on{color:#fff;background:linear-gradient(90deg,rgba(59,130,255,.34),rgba(59,130,255,.08));border-color:var(--line2);box-shadow:inset 3px 0 0 var(--c),0 0 12px rgba(59,130,255,.22)}
.s2Nav button.on svg.ic{color:var(--c)}
.s2Nav button[data-page="fav"] svg.ic{color:var(--gold)}
.s2Bdg{margin-left:auto;min-width:22px;padding:3px 6px;text-align:center;font-size:.74rem;font-weight:800;color:#1b1406;background:linear-gradient(180deg,#ffe08a,#d9a83a);border-radius:10px}
.s2Bdg:empty,.s2Bdg[data-n="0"]{display:none}
.s2Mn{display:flex;flex-direction:column;min-height:0;padding:14px 16px 10px;background:var(--bg);border:1px solid var(--line);border-radius:8px;box-shadow:inset 0 0 22px rgba(30,90,200,.14)}
.s2Ph{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 14px;padding:0 2px 10px;margin-bottom:10px;border-bottom:1px solid var(--line)}
.s2Ph h2{display:flex;align-items:center;gap:9px;margin:0;font-size:1.35rem;font-weight:700;color:#fff}
.s2Ph h2 svg.ic{width:22px;height:22px;color:var(--c)}.s2Ph h2.fav svg.ic{color:var(--gold)}
.s2Ph small{font-size:.82rem;color:var(--mu)}
.s2Ph .s2Rst{margin-left:auto}
.s2Gr{flex:1;min-height:0;overflow-y:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:10px;padding:2px 6px 10px 2px;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#2b5bb0 transparent}
.s2Gr.s2Anim{animation:s2Pg .2s var(--ease)}
.s2Sec{grid-column:1/-1;display:flex;align-items:center;gap:10px;margin:8px 2px 0;font-size:.74rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--l)}
.s2Sec::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--line2),transparent)}
.s2Sec:first-child{margin-top:0}
.s2Sec .s2Btn{order:3;letter-spacing:.02em;text-transform:none}
.s2Card{position:relative;display:grid;grid-template-columns:28px minmax(0,1fr) auto;align-items:center;gap:6px 10px;min-height:66px;padding:9px 12px 9px 6px;
  background:linear-gradient(180deg,var(--bg2),rgba(6,13,30,.72));border:1px solid var(--line);border-radius:7px;box-shadow:inset 0 1px 0 rgba(168,212,255,.08);outline:none;transition:border-color .15s,box-shadow .15s,transform .15s}
.s2Card:hover{border-color:rgba(95,216,255,.4);box-shadow:0 0 12px rgba(59,130,255,.18),inset 0 1px 0 rgba(168,212,255,.12)}
.s2Card:focus-visible,.s2Card.kf{border-color:var(--c);box-shadow:0 0 0 1px rgba(95,216,255,.4),0 0 14px rgba(95,216,255,.3)}
.s2Card.wide{grid-column:1/-1}
.s2Card.warn{border-color:rgba(241,199,91,.55)}
.s2St{width:28px;height:40px;display:grid;place-items:center;padding:0;background:none;border:0;color:#5d6f90;cursor:pointer;transition:color .15s,transform .15s}
.s2St svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round}
.s2St:hover{color:var(--gold);transform:scale(1.12)}
.s2St.on{color:var(--gold)}.s2St.on svg{fill:currentColor;filter:drop-shadow(0 0 4px rgba(241,199,91,.6))}
.s2Tx{min-width:0}
.s2N{display:block;font-size:.98rem;font-weight:700;color:#f2f7ff;overflow-wrap:anywhere}
.s2D{display:block;margin-top:3px;font-size:.8rem;line-height:1.32;color:var(--mu)}
.s2W{display:block;margin-top:3px;font-size:.76rem;color:var(--gold)}
.s2W:empty{display:none}
.s2 mark{background:rgba(95,216,255,.28);color:#fff;border-radius:2px;padding:0 1px;box-shadow:0 0 0 1px rgba(95,216,255,.45)}
.s2C{display:flex;justify-content:flex-end;min-width:0}
.s2Tg{position:relative;display:flex;align-items:center;width:92px;height:36px;padding:0 12px 0 14px;cursor:pointer;font:800 .82rem/1 inherit;font-family:inherit;letter-spacing:.08em;color:#9fb2d4;
  background:linear-gradient(180deg,rgba(2,6,16,.9),rgba(10,20,44,.9));border:1px solid rgba(168,212,255,.32);border-radius:18px;box-shadow:inset 0 1px 4px #000;transition:background .2s,box-shadow .2s,border-color .2s,color .2s}
.s2Tg i{position:absolute;top:50%;left:12px;width:13px;height:13px;transform:translateY(-50%) rotate(45deg);background:linear-gradient(135deg,#d6e1f2,#6d7f9c);border:1px solid #c9d6ea;transition:left .2s var(--ease),background .2s,box-shadow .2s}
.s2Tg span{margin-left:auto}
.s2Tg.on{color:#fff;border-color:var(--c);background:linear-gradient(180deg,#2f6fe6,#1a47b0);box-shadow:0 0 12px rgba(95,216,255,.55),inset 0 1px 0 rgba(200,235,255,.45)}
.s2Tg.on span{margin-left:0;margin-right:auto}
.s2Tg.on i{left:calc(100% - 25px);background:linear-gradient(135deg,#eafcff,#5fd8ff);border-color:#eafcff;box-shadow:0 0 8px #5fd8ff}
.s2Tg:hover{border-color:var(--c)}.s2Tg:focus-visible{outline:none;box-shadow:0 0 0 2px rgba(95,216,255,.5)}
.s2Pk{display:grid;grid-template-columns:34px minmax(0,1fr) 34px;align-items:center;width:168px;height:36px;gap:3px}
.s2Pk b{text-align:center;font-size:.86rem;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.s2A{width:34px;height:34px;display:grid;place-items:center;padding:0;cursor:pointer;color:var(--l);background:rgba(2,6,16,.85);border:1px solid rgba(168,212,255,.3);border-radius:5px;transition:border-color .15s,box-shadow .15s}
.s2A:hover,.s2A:focus-visible{border-color:var(--c);color:#fff;box-shadow:0 0 8px rgba(95,216,255,.45);outline:none}
.s2A svg.ic{width:15px;height:15px}
.s2Sl{display:flex;align-items:center;gap:10px;width:190px}
.s2Sl input{--p:50%;flex:1;min-width:0;height:28px;margin:0;background:none;-webkit-appearance:none;appearance:none;cursor:pointer;pointer-events:auto}
.s2Sl input::-webkit-slider-runnable-track{height:5px;border-radius:3px;background:linear-gradient(90deg,#3b82ff,#5fd8ff var(--p),#1a2a4a var(--p))}
.s2Sl input::-moz-range-track{height:5px;border-radius:3px;background:linear-gradient(90deg,#3b82ff,#5fd8ff var(--p),#1a2a4a var(--p))}
.s2Sl input::-webkit-slider-thumb{-webkit-appearance:none;width:15px;height:15px;margin-top:-5px;transform:rotate(45deg);background:linear-gradient(135deg,#eafcff,#5fd8ff);border:1px solid #eafcff;box-shadow:0 0 8px #5fd8ff}
.s2Sl input::-moz-range-thumb{width:13px;height:13px;transform:rotate(45deg);border-radius:0;background:linear-gradient(135deg,#eafcff,#5fd8ff);border:1px solid #eafcff;box-shadow:0 0 8px #5fd8ff}
.s2Sl input:focus-visible{outline:none}
.s2Sl b{flex:none;min-width:48px;padding:5px 3px;text-align:center;font-size:.8rem;font-weight:700;color:#fff;background:rgba(2,6,16,.85);border:1px solid rgba(168,212,255,.3);border-radius:4px}
.s2V{max-width:230px;text-align:right;font-size:.84rem;font-weight:600;color:#cfe2ff}
.s2 .s2Btn,.s2 .fsBtn{min-height:36px;padding:7px 14px;cursor:pointer;white-space:nowrap;color:#fff;font:700 .82rem/1 inherit;font-family:inherit;letter-spacing:.02em;background:linear-gradient(180deg,rgba(59,130,255,.45),rgba(26,71,176,.45));border:1px solid rgba(95,216,255,.55);border-radius:5px;transition:box-shadow .15s,border-color .15s}
.s2 .s2Btn:hover,.s2 .s2Btn:focus-visible,.s2 .fsBtn:hover{border-color:var(--c);box-shadow:0 0 10px rgba(95,216,255,.5);outline:none}
.s2 .s2Btn.sm{min-height:30px;padding:5px 10px;font-size:.74rem;background:rgba(10,22,48,.9)}
.s2 .s2Btn.conf{border-color:var(--gold);color:var(--gold);box-shadow:0 0 10px rgba(241,199,91,.4)}
.s2 .s2Btn:disabled{opacity:.45;cursor:default;box-shadow:none}
.s2K{min-width:104px;font-family:ui-monospace,Menlo,Consolas,monospace!important}
.s2K.cap{border-color:var(--c);box-shadow:0 0 12px rgba(95,216,255,.6);animation:s2Fl 1s ease infinite}
.s2Slots{display:flex;flex-direction:column;gap:3px;font-size:.78rem;text-align:right;color:#cfe2ff}.s2Slot.cur b{color:var(--c)}.s2Slot b{margin-right:.4em}
.s2Em{grid-column:1/-1;display:flex;flex-direction:column;align-items:center;gap:8px;padding:48px 16px;text-align:center;color:var(--mu)}
.s2Em svg.ic{width:38px;height:38px;color:#3d5a8a}.s2Em b{color:#dbe8ff;font-size:1.02rem}
.s2Msg{grid-column:1/-1;padding:8px 12px;font-size:.84rem;color:#1b1406;background:linear-gradient(180deg,#ffe08a,#d9a83a);border-radius:6px}
.s2Msg:empty{display:none}
.s2 select{max-width:100%}
/* phones and short screens: the sidebar becomes a search row + a scrolling top tab strip, one card per row */
.s2.s2N{height:100%;min-height:0;border-radius:0;border-left:0;border-right:0}
.s2N .s2Hd{padding:calc(8px + var(--safe-t,0px)) calc(10px + var(--safe-r,0px)) 8px calc(14px + var(--safe-l,0px))}
.s2N .s2T{font-size:1.2rem}.s2N .s2T svg.ic{width:22px;height:22px}
.s2N .s2Sv span{display:none}
.s2N .s2X{width:44px;height:44px}
.s2N .s2Bd{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:8px;padding:8px calc(8px + var(--safe-r,0px)) calc(8px + var(--safe-b,0px)) calc(8px + var(--safe-l,0px))}
.s2N .s2Sd{padding:6px;border-radius:6px}
.s2N .s2Q{margin-bottom:6px}.s2N .s2Q input{height:44px;font-size:16px}
.s2N .s2Nav{display:flex;gap:6px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;padding:0 0 2px}
.s2N .s2Nav::-webkit-scrollbar{display:none}
.s2N .s2G{display:none}
.s2N .s2Nav button{flex:none;width:auto;min-height:44px;margin:0;padding:8px 12px;font-size:.86rem;white-space:nowrap}
.s2N .s2Nav button.on{box-shadow:inset 0 -3px 0 var(--c),0 0 10px rgba(59,130,255,.22)}
.s2N .s2Mn{padding:10px 8px 6px}
.s2N .s2Ph h2{font-size:1.1rem}
.s2N .s2Gr{grid-template-columns:minmax(0,1fr);gap:8px;padding-right:2px}
.s2N .s2Card{min-height:64px;grid-template-columns:40px minmax(0,1fr) auto;padding-left:2px}
.s2N .s2St{width:40px;height:44px}
.s2N .s2Tg{height:44px;width:96px}.s2N .s2A{width:42px;height:42px}.s2N .s2Pk{width:160px;height:44px;grid-template-columns:42px minmax(0,1fr) 42px}
.s2N .s2Sl{width:160px}.s2N .s2Sl input{height:44px}
.s2N .s2Btn,.s2N .fsBtn{min-height:44px}.s2N .s2 .s2Btn.sm{min-height:40px}
@media (max-width:460px){.s2N .s2Card{grid-template-columns:40px minmax(0,1fr)}.s2N .s2C{grid-column:1/-1;justify-content:stretch}.s2N .s2Tg,.s2N .s2Pk,.s2N .s2Sl{width:100%}.s2N .s2K{width:100%}}
@media (max-height:500px){.s2N .s2Hd{padding-top:4px;padding-bottom:4px}.s2N .s2Bd{grid-template-columns:200px minmax(0,1fr);grid-template-rows:minmax(0,1fr)}.s2N .s2Nav{flex-direction:column;overflow-y:auto;overflow-x:hidden}.s2N .s2Nav button{width:100%}}
@media (prefers-reduced-motion:reduce){.s2,.s2 *{animation:none!important;transition:none!important}}
.s2.s2RM,.s2.s2RM *{animation:none!important;transition:none!important}`;

const ICONS = {
  gear: "<circle cx='12' cy='12' r='3.2'/><path d='M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.8 1.8M16.8 16.8l1.8 1.8M5.4 18.6l1.8-1.8M16.8 7.2l1.8-1.8'/><circle cx='12' cy='12' r='6.6'/>",
  check: "<path d='m5 12.5 4.5 4.5L19 7.5'/>",
  x: "<path d='M6 6l12 12M18 6 6 18'/>",
  search: "<circle cx='11' cy='11' r='6.5'/><path d='m16 16 4.5 4.5'/>",
  all: "<rect x='4' y='4' width='6.5' height='6.5' rx='1'/><rect x='13.5' y='4' width='6.5' height='6.5' rx='1'/><rect x='4' y='13.5' width='6.5' height='6.5' rx='1'/><rect x='13.5' y='13.5' width='6.5' height='6.5' rx='1'/>",
  star: "<path d='m12 3.2 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.7l-5.4 3 1.2-6-4.5-4.2 6.1-.7z'/>",
  run: "<circle cx='14' cy='4.8' r='1.8'/><path d='M8 21l3-6 3 2.5V22M6 11l3.5-3 4 1 2.5 3.5 3 .5M11 15l2-5'/>",
  blade: "<path d='M19.5 4.5 9 15l-1.5-1.5L18 3h1.5zM7.5 13.5l3 3M6 15l3 3-2.5 2.5L4 18z'/>",
  monitor: "<rect x='3' y='4' width='18' height='12' rx='1.5'/><path d='M8 20h8M12 16v4'/>",
  grid: "<rect x='3.5' y='4' width='17' height='13' rx='1.5'/><path d='M3.5 8.5h17M8 8.5V17M8 20h8'/>",
  speaker: "<path d='M4 9h4l5-4v14l-5-4H4z'/><path d='M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11'/>",
  heart: "<path d='M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z'/>",
  keys: "<path d='M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3'/>",
  touch: "<path d='M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1-6 6h-.5a6 6 0 0 1-5-2.7L4 15a1.5 1.5 0 0 1 2.5-1.7L9 16'/>",
  person: "<circle cx='12' cy='8' r='4'/><path d='M4 21a8 8 0 0 1 16 0'/>",
  server: "<rect x='3' y='4' width='18' height='6' rx='1'/><rect x='3' y='14' width='18' height='6' rx='1'/><path d='M7 7h.01M7 17h.01M11 7h6M11 17h6'/>",
  left: "<path d='M15 5 8 12l7 7'/>", right: "<path d='m9 5 7 7-7 7'/>",
  empty: "<circle cx='11' cy='11' r='6.5'/><path d='m16 16 4.5 4.5M8.5 11h5'/>",
};
const svg = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;
function css() { const o = document.getElementById("s2Css"); if (o) { if (o.getAttribute("data-v") === VERSION) return; o.remove(); }
  const s = document.createElement("style"); s.id = "s2Css"; s.setAttribute("data-v", VERSION); s.textContent = CSS; document.head.append(s); }
const lsGet = (k) => { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (e) { return null; } };
const lsSet = (k, v) => { try { W.localStorage && W.localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const lsDel = (k) => { try { W.localStorage && W.localStorage.removeItem(k); } catch (e) {} };
export const off = () => lsGet("slSet2") === "0";
export function loadFavs() { try { const v = JSON.parse(lsGet(FAV_KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch (e) { return []; } }
const saveFavs = (l) => lsSet(FAV_KEY, JSON.stringify(l));
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function matches(meta, q) { const words = norm(q).trim().split(/\s+/).filter(Boolean); if (!words.length) return true; const hay = norm([meta.label, meta.desc, meta.kw, meta.page].join(" ")); return words.every((w) => hay.includes(w)); }
let lastPage = null;   // the page the menu reopens on (this session)

function renderSettingsPanel(p, root, a, B) {
  if (off()) return render78(p, root, a, B);
  const Y = (p.rows && p.rows.rows) || {};
  const { h: t, clear: J, keyName: K, ACTION_LABELS: U, DEFAULT_KEYS: H, saveSettings: $, saveMenuStyle: G, defaultSettings: Q, listSlots: Z, currentSlot: ee, SLOT_COUNT: te, slotUnlocked: ne, rankOf: oe,
    bus: F, EXTRA_KEYS: N, EXTRA_LABELS: ae, withExtra: se, sfx: u, MP_URL: ie, loadMpx: re, openBugReport: le, applyHud: O, exitToMenu: I } = p;
  const playing = () => !!(W.SL && W.SL.playing), pct = (e) => Math.round(e * 100) + "%";
  const ui = () => { try { u && u.ui && u.ui(); } catch (e) {} };
  css(); J(root);
  const R = Q(), RM = (() => { try { return !!(a.reduceMotion || (W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches)); } catch (e) { return false; } })();
  let favs = loadFavs(), page = lastPage || (favs.length ? "fav" : "gameplay"), q = "", saveT = 0, flashT = 0, msg = "";

  // ---- auto-save: every change applies live at once, and is written (and the tick flashes) a moment later ----
  const sv = t("div", { class: "s2Sv", id: "s2Saved", "aria-live": "polite" }); sv.innerHTML = svg("check") + "<span>Saved automatically</span>";
  const flash = () => { sv.classList.remove("on"); void sv.offsetWidth; sv.classList.add("on"); clearTimeout(flashT); flashT = setTimeout(() => sv.classList.remove("on"), 1300); };
  const saveNow = () => { if (!saveT) return; clearTimeout(saveT); saveT = 0; $(a); flash(); };
  const changed = () => { O(a); F.emit("settings", a); clearTimeout(saveT); saveT = setTimeout(() => { saveT = 1; saveNow(); }, 140); };
  const commitMenuStyle = () => { G(a.menuStyle); };

  // ---- card builders (same names and arguments as the up78 builders, so extension rows keep working) ----
  let curPage = "gameplay";
  const hl = (el, text) => { el.replaceChildren(); const s = String(text || ""), words = norm(q).trim().split(/\s+/).filter(Boolean); if (!words.length) { el.append(s); return; }
    const ns = norm(s); const marks = []; for (const w of words) { let i = ns.indexOf(w); while (i >= 0) { marks.push([i, i + w.length]); i = ns.indexOf(w, i + w.length); } }
    marks.sort((x, y) => x[0] - y[0]); let at = 0; for (const [b, e] of marks) { if (b < at) continue; if (b > at) el.append(s.slice(at, b)); el.append(t("mark", {}, s.slice(b, e))); at = e; } if (at < s.length) el.append(s.slice(at)); };
  const card = (meta, control, cls) => {
    meta.page = meta.page || curPage; meta.pageName = (PAGES.find((x) => x[0] === meta.page) || [0, ""])[1];
    const isFav = favs.includes(meta.fid);
    const st = t("button", { type: "button", class: "s2St" + (isFav ? " on" : ""), "data-star": meta.fid, "aria-pressed": isFav ? "true" : "false", "aria-label": (isFav ? "Unpin " : "Pin ") + meta.label, title: isFav ? "Remove from Favourites" : "Add to Favourites", onclick: (e) => { e.stopPropagation(); toggleFav(meta.fid); } });
    st.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${"m12 3.2 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.7l-5.4 3 1.2-6-4.5-4.2 6.1-.7z"}"/></svg>`;
    const nm = t("b", { class: "s2N" }), ds = t("small", { class: "s2D" }), wr = t("small", { class: "s2W" }); hl(nm, meta.label); hl(ds, meta.desc);
    const c = t("div", { class: "s2Card" + (cls ? " " + cls : ""), tabindex: "0", role: "group", "data-fid": meta.fid, "data-set": meta.key || meta.label, "aria-label": meta.label }, st, t("div", { class: "s2Tx" }, nm, ds, wr), t("div", { class: "s2C" }, control));
    c._meta = meta; c._warn = (s) => { wr.textContent = s || ""; c.classList.toggle("warn", !!s); }; return c;
  };
  const kwOf = (k) => (KW[k] || "");
  const row = (label, desc, control, key) => card({ fid: key ? "s:" + key : "r:" + label, label, desc, key, kw: kwOf(key || label) }, control);
  const arrow = (dir, label, attrs, fn) => { const b = t("button", Object.assign({ type: "button", class: "s2A", "aria-label": label + (dir < 0 ? " previous" : " next"), onclick: fn }, attrs)); b.innerHTML = svg(dir < 0 ? "left" : "right"); return b; };
  const pick = (key, label, desc, opts, cb) => {
    const v = t("b", {}), idx = () => Math.max(0, opts.findIndex((k) => k[0] === a[key])), paint = () => { v.textContent = opts[idx()][1]; };
    const step = (k) => { const n = (idx() + k + opts.length) % opts.length; a[key] = opts[n][0]; paint(); cb && cb(); changed(); ui(); };
    paint(); const c = card({ fid: "s:" + key, key, label, desc, kw: kwOf(key) + " " + opts.map((o) => o[1]).join(" ") }, t("span", { class: "s2Pk" }, arrow(-1, label, { "data-prev": key }, () => step(-1)), v, arrow(1, label, { "data-next": key }, () => step(1))));
    c._step = step; c._repaint = paint; return c;
  };
  const pill = (key, label, desc, opts, cb) => {   // a two-value setting: ON / OFF switch with a gem knob. opts[0] = the ON value
    const isOn = () => Math.max(0, opts.findIndex((k) => k[0] === a[key])) === 0;
    const sp = t("span", {}), b = t("button", { type: "button", class: "s2Tg", role: "switch", "data-pill": key, "aria-label": label, onclick: () => set(!isOn()) }, t("i", { "aria-hidden": "true" }), sp);
    const paint = () => { const on = isOn(); b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false"); sp.textContent = on ? opts[0][1] : opts[1][1]; };
    const set = (on) => { a[key] = opts[on ? 0 : 1][0]; paint(); cb && cb(); changed(); ui(); };
    paint(); const c = card({ fid: "s:" + key, key, label, desc, kw: kwOf(key) + " on off toggle" }, b);
    c._step = () => set(!isOn()); c._enter = c._step; c._repaint = paint; return c;
  };
  const onoff = (key, label, desc, on = "ON", offL = "OFF") => pill(key, label, desc, [[!0, /^(on|shown)$/i.test(on) ? "ON" : on], [!1, /^(off|hidden)$/i.test(offL) ? "OFF" : offL]]);
  const slide = (key, label, desc, min, max, step, fmt = pct) => {
    const val = () => a[key] ?? R[key];
    const box = t("b", {}, fmt(val())), fill = (el) => { try { el.style.setProperty("--p", ((val() - min) / (max - min) * 100).toFixed(1) + "%"); } catch (e) {} };
    const inp = t("input", { type: "range", min, max, step, value: val(), "aria-label": label, "data-range": key, oninput: (k) => { a[key] = parseFloat(k.target.value); box.textContent = fmt(a[key]); fill(inp); changed(); } });
    fill(inp); const c = card({ fid: "s:" + key, key, label, desc, kw: kwOf(key) + " slider" }, t("span", { class: "s2Sl" }, inp, box));
    const dec = (String(step).split(".")[1] || "").length;
    c._step = (d) => { const n = Math.min(max, Math.max(min, +(val() + d * step).toFixed(dec))); if (n === val()) return; a[key] = n; inp.value = n; box.textContent = fmt(n); fill(inp); changed(); };
    c._repaint = () => { inp.value = val(); box.textContent = fmt(val()); fill(inp); }; return c;
  };
  const act = (label, desc, text, fn, id) => { const b = t("button", { type: "button", class: "s2Btn", id, onclick: () => { ui(); fn(); } }, text); const c = card({ fid: "a:" + (id || label), label, desc, kw: kwOf(id || label) }, b); c._enter = () => b.click(); return c; };
  const info = (label, desc, text) => card({ fid: "i:" + label, label, desc, kw: kwOf(label) }, t("span", { class: "s2V" }, text));
  const sec = (title, extra) => t("div", { class: "s2Sec", role: "presentation" }, t("span", {}, title), extra || null);
  const KW = { sensitivity: "camera mouse look speed", invertY: "camera flip vertical", shiftSide: "shoulder camera shift lock aim", camShake: "screen shake impact hits", moveStyle: "animation animations walk run 2.0 flips new 2 guard block",
    playCine: "cinematic cutscene play", introSubs: "subtitles captions intro", introVoices: "voice speech tts intro", quality: "graphics detail performance fps low medium high auto", resScale: "resolution render scale pixel",
    drawDistance: "view distance fog far", brightness: "gamma light dark", showFps: "fps frame counter performance", muted: "mute sound silence", master: "volume", music: "volume bgm", sfx: "volume effects",
    touchSize: "mobile phone tablet buttons", touchAlpha: "mobile phone transparency buttons", hudScale: "hud size ui scale", showMinimap: "map hud", showTracker: "quest mission hud", waypoint: "marker arrow quest mission",
    chatFade: "chat messages fade", showPlayers: "players hide others multiplayer", showNames: "name tags players", chatFilter: "swear profanity censor chat", menuStyle: "main menu classic art", reduceMotion: "motion sickness shake accessibility dash",
    gkCine: "goku transformation cinematic", realmMed: "inner realm meditation r", realmWake: "death respawn inner realm awaken", fullscreen: "window fullscreen", auraKey: "chakra unleash aura key bind", auraColour: "chakra unleash aura colour color" };

  // ---- favourites ----
  const favN = t("span", { class: "s2Bdg", id: "s2FavN" });
  const paintFavN = () => { favN.textContent = String(favs.length); favN.setAttribute("data-n", String(favs.length)); };
  function toggleFav(fid) {
    ui(); const i = favs.indexOf(fid); i >= 0 ? favs.splice(i, 1) : favs.push(fid); saveFavs(favs); paintFavN();
    for (const s of grid.querySelectorAll(".s2St")) if (s.getAttribute("data-star") === fid) { const on = favs.includes(fid); s.classList.toggle("on", on); s.setAttribute("aria-pressed", on ? "true" : "false"); s.setAttribute("title", on ? "Remove from Favourites" : "Add to Favourites"); }
    if (page === "fav" && !q) render(fid);
  }

  // ---- key bindings ----
  const allActions = () => Object.keys({ ...H, ...N });
  const actLabel = (n) => U[n] || ae[n] || n;
  const users = (code, but) => code ? allActions().filter((x) => x !== but && a.keys[x] === code) : [];
  const auraApi = () => W.__ux75 && W.__ux75.CK ? W.__ux75 : null;
  const keyCard = (n) => {
    const b = t("button", { type: "button", class: "s2Btn s2K", "data-action": n, "aria-label": "Rebind " + actLabel(n) }, K(a.keys[n]));
    const c = card({ fid: "k:" + n, label: actLabel(n), desc: "Bound to " + K(a.keys[n]), kw: "key bind rebind keybind control " + (KEY_KW[n] || "") + " " + K(a.keys[n]), page: "keybinds" }, b);
    b.addEventListener("click", () => {
      ui(); b.textContent = "Press a key…"; b.classList.add("cap"); c._warn("Press the new key (hold Shift first for Shift+key). Esc cancels.");
      B.capture = (s) => {
        B.capture = null;
        if (s !== "Escape") {
          const was = a.keys[n], clash = users(s, n);
          for (const x of clash) a.keys[x] = was;   // the same swap the old menu did
          a.keys[n] = s; changed();
          msg = clash.length ? `${K(s)} was used by ${clash.map(actLabel).join(", ")}: swapped, ${clash.length > 1 ? "they are" : "it is"} now ${K(was)}.` : "";
        }
        render("k:" + n);
      };
    });
    const dup = users(a.keys[n], n); if (dup.length) c._warn("Also used by " + dup.map(actLabel).join(", "));
    else { const A = auraApi(); if (A && a.keys[n] && A.CK.key === a.keys[n]) c._warn("Also used by Chakra Unleash"); }
    c._enter = () => b.click(); return c;
  };
  const resetBtn = (label, fn, id) => { let armed = 0; const b = t("button", { type: "button", class: "s2Btn sm s2Rst", id, onclick: (e) => { e.stopPropagation(); ui();
    if (!armed) { b.textContent = "Confirm reset?"; b.classList.add("conf"); armed = setTimeout(() => { armed = 0; b.textContent = label; b.classList.remove("conf"); }, 3000); return; }
    clearTimeout(armed); armed = 0; fn(); } }, label); return b; };
  const resetKeys = (list) => { const D0 = { ...H, ...N }; for (const n of list) a.keys[n] = D0[n]; msg = ""; changed(); render(); };

  // ---- pages ----
  const BUILD = {
    gameplay: (e) => e(
      pick("moveStyle", "Movement Style", (MS.n2on() ? "New 2 (default) is the newest animation set: new guard poses, swings that follow through and heavier hit reactions, on the classic walk and run. " : "") + "Classic keeps the original walk, run and jump. New adds the 2.0 lean, turn bank, stop brace and flips.", MS.opts(a), () => { try { W.__slSetMove && W.__slSetMove(a.moveStyle); } catch (y) {} }),
      pill("playCine", "Play Cinematic", "Plays the short cinematic when you press Play.", [["on", "ON"], ["off", "OFF"]]),
      W.__SLr2key || lsGet("slRealm2Med") != null ? lsPill("realmMed", "slRealm2Med", "Inner Realm Meditation", "Pressing the Inner Realm key sits you down to meditate for a moment first.") : null,
      W.__SLr2down || lsGet("slRealm2Wake") != null ? lsPill("realmWake", "slRealm2Wake", "Awaken in Your Inner Realm", "When you fall in the Shinobi world you wake in your inner realm before the hospital.") : null,
      act("Watch the intro again", "Plays the intro cinematic right now.", "▶ Replay", () => W.SL && W.SL.replayIntro && W.SL.replayIntro(), "replayIntro"),
      act("Story Mode sneak peek", "Plays the Story Mode teaser right now.", "▶ Replay", () => W.SLStoryLaunch && W.SLStoryLaunch.playTeaser("settings"), "replayStoryTeaser"),
      act("Vex's message", "Hear Vex's speech again, with subtitles.", "▶ Play", () => W.SL && W.SL.replayVexSpeech && W.SL.replayVexSpeech(), "replayVex"),
      act("Ryukami reveal", "Watch the Celestial clan reveal again.", "☀ Watch", () => W.SL && W.SL.replayRyukami && W.SL.replayRyukami(), "replayRyukami")),
    combat: (e) => {
      e(pick("shiftSide", "Shift Lock Shoulder", "Which shoulder the camera sits over in shift lock. Swap any time with the shoulder key.", [["left", "Left"], ["right", "Right"]]),
        pick("camShake", "Camera Shake", "How much the screen shakes from hits, explosions, dashes and transformations.", [[1, "Full"], [0.5, "Low"], [0, "Off"]]));
      const A = auraApi();
      if (A) {
        const b = t("button", { type: "button", class: "s2Btn s2K", id: "s2AuraKey", "data-aura": "key" }, K(A.CK.key));
        const c = card({ fid: "u:auraKey", label: "Chakra Unleash Key", desc: "The key that bursts your chakra aura on and off (Shift + key picks the colour).", kw: KW.auraKey, page: "combat" }, b);
        const p0 = () => W.SL && (W.SL.profile || (W.SL.game && W.SL.game.profile));
        b.addEventListener("click", () => { ui(); const pr = p0(); if (!pr) { c._warn("Load a character first: this key is saved with your character."); return; }
          b.textContent = "Press a key…"; b.classList.add("cap");
          B.capture = (s) => { B.capture = null; if (s !== "Escape" && !/^Shift\+/.test(s)) { A.CK.key = s; pr.ux75 = pr.ux75 || {}; pr.ux75.key = s; try { W.SL.saveNow && W.SL.saveNow(false); } catch (x) {} flash(); } render("u:auraKey"); }; });
        const dup = Object.keys(a.keys || {}).filter((x) => a.keys[x] && a.keys[x] === A.CK.key); if (dup.length) c._warn("Also used by " + dup.map(actLabel).join(", "));
        e(c, A.openPicker ? act("Chakra Unleash Colour", "Pick the colour of your chakra aura from the colours you own.", "Choose colour", () => A.openPicker(), "s2AuraCol") : null);
      }
    },
    graphics: (e) => {
      const de = document.documentElement, can = !!(de.requestFullscreen || de.webkitRequestFullscreen);
      const v = t("b", {}, document.fullscreenElement ? "Fullscreen" : "Windowed");
      const flip = async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await (de.requestFullscreen || de.webkitRequestFullscreen).call(de); } catch (x) {} setTimeout(() => { v.textContent = document.fullscreenElement ? "Fullscreen" : "Windowed"; }, 300); };
      const fr = card({ fid: "s:fullscreen", label: "Window Mode", desc: can ? "Fullscreen hides the browser bars. Esc leaves fullscreen." : "This browser doesn't allow fullscreen for web games (iPhone Safari).", kw: KW.fullscreen },
        can ? t("span", { class: "s2Pk" }, arrow(-1, "Window mode", {}, flip), v, arrow(1, "Window mode", { "data-next": "fullscreen" }, flip)) : t("span", { class: "s2V" }, "Not supported here"));
      if (can) fr._step = flip;
      e(fr, pick("quality", "Graphics Quality", "Auto watches your FPS and turns detail up or down for you. Low is fastest, High is full detail.", [["auto", "Auto"], ["low", "Low"], ["medium", "Medium"], ["high", "High"]]),
        info("Graphics Level Now", "The detail level Auto picked for this device right now.", W.SL && W.SL.perf ? W.SL.perf.label() : "—"),
        pick("resScale", "Render Resolution", "Draws the 3D world at a lower resolution for more FPS. 100% is the sharpest.", [[1, "100%"], [0.85, "85%"], [0.7, "70%"], [0.5, "50%"]]),
        slide("drawDistance", "View Distance", "How far into the world you can see. Lower runs faster on older devices.", 70, 260, 10, (s) => s + " m"),
        slide("brightness", "Brightness", "Makes the whole game picture brighter or darker.", 0.7, 1.3, 0.05),
        onoff("showFps", "Show FPS", "Shows your frames per second and the graphics level in the corner."),
        W.__slPerf127 ? null : info("Frame Rate Limit", "The game runs at your screen's refresh rate.", "Coming in a later update"));
    },
    interface: (e) => e(
      slide("hudScale", "HUD Scale", "The size of the health bars, hotbar and mission tracker.", 0.8, 1.2, 0.05),
      onoff("showMinimap", "Minimap", "Shows the map in the corner of the screen."),
      onoff("showTracker", "Mission Tracker", "Shows your current mission under the minimap."),
      onoff("waypoint", "Mission Waypoint", "A gold marker and edge arrow that point to your next mission or quest step."),
      pick("chatFade", "Chat Fade", "While chat is closed, messages fade after this long. Opening chat shows them again.", [[10, "10 s"], [5, "5 s"], [20, "20 s"], [0, "Off"]]),
      onoff("showPlayers", "Show Other Players", "Hide other players in the world. Your duel opponent and party still show."),
      onoff("showNames", "Player Names", "Shows name tags above other players."),
      pick("menuStyle", "Main Menu Style", "The new art menu, or the classic menu with the live village behind it.", [["art", "New art"], ["classic", "Classic"]], () => { commitMenuStyle(); document.body.classList.toggle("classicMenu", a.menuStyle === "classic"); W.__mmRerender && W.__mmRerender(); })),
    audio: (e) => e(
      pill("muted", "Sound", "Turns every sound in the game on or off.", [[!1, "ON"], [!0, "OFF"]]),
      slide("master", "Master Volume", "The volume of everything in the game.", 0, 1, 0.05),
      slide("music", "Music", "The volume of the background music.", 0, 1, 0.05),
      slide("sfx", "Sound Effects", "The volume of hits, jutsu and menu sounds.", 0, 1, 0.05)),
    access: (e) => e(
      pill("introSubs", "Intro Subtitles", "Shows subtitles for the spoken lines in the intro.", [["on", "ON"], ["off", "OFF"]]),
      pill("introVoices", "Intro Voices", "Speaks the intro dialogue with your device's built-in voices.", [["on", "ON"], ["off", "OFF"]]),
      onoff("reduceMotion", "Reduced Motion", "Calmer dashes (half the camera kick and shake) and no menu animations. Your system setting also counts."),
      onoff("chatFilter", "Chat Filter", "Hides bad words in chat with ***.")),
    keybinds: (e) => {
      a.keys = a.keys || {}; se(a.keys);
      const all = allActions(), placed = new Set(KEY_SECTIONS.flatMap((s) => s[1])), secs = KEY_SECTIONS.map(([n, l]) => [n, l.filter((x) => all.includes(x))]);
      const other = all.filter((x) => !placed.has(x)); if (other.length) secs.push(["Other", other]);
      const dupAll = all.filter((n) => users(a.keys[n], n).length).length;
      e(t("div", { class: "s2Msg", id: "s2KeyMsg", role: "status" }, msg || (dupAll ? `${dupAll} keys share a key with another action (marked below).` : "")));
      for (const [name, list] of secs) { if (!list.length) continue; e(sec(name, resetBtn("Reset section", () => resetKeys(list), "s2Rst_" + name.replace(/\W+/g, "")))); for (const n of list) e(keyCard(n)); }
      e(info("Always On", "These controls can't be changed.", "Arrows move · Left Shift dodges · L-Ctrl shift lock · / or Enter opens chat · mouse: click to lock camera, left/right click attack, wheel zoom"));
    },
    camtouch: (e) => e(
      slide("sensitivity", "Camera Sensitivity", "How fast the camera turns with the mouse or your finger.", 0.3, 2.5, 0.1, (n) => n.toFixed(1) + "×"),
      onoff("invertY", "Invert Camera Y", "Moving up looks down and moving down looks up, like a flight game."),
      slide("touchSize", "Touch Button Size", "Phones and tablets: the size of the on-screen buttons.", 0.8, 1.3, 0.05),
      slide("touchAlpha", "Touch Button Opacity", "Phones and tablets: how solid or see-through the on-screen buttons are.", 0.4, 1, 0.05)),
    account: (e) => {
      const n = Z(), o = ee(), s = [];
      for (let i = 0; i < te; i++) { const l = n[i]; s.push(t("div", { class: "s2Slot" + (i === o ? " cur" : "") }, t("b", {}, `Slot ${i + 1}${i === o ? " ★" : ""}`), t("span", {}, l ? `${l.name} · Lv ${l.level} ${oe(l)}` : ne(i, n) ? "Empty" : "Locked (a shinobi at Kage rank unlocks it)"))); }
      playing() && e(act("Exit to main menu", "Saves your game and goes back to the main menu.", "⏏ Exit", () => I(W.SL), "fsExit"));
      e((() => { const c = act("Cloud Save", "Play on any device with your cloud code and PIN. No email, no password.", "☁ Open Cloud Save", () => re().then((i) => i.openCloud()).catch(() => c._warn("Cloud Save needs a connection to the game server.")), "fsCloud"); return c; })(),
        act("Report a Bug", "Tell us what went wrong. Recent errors are attached for you.", "🐞 Report", () => le(W.SL), "fsBug"));
      const sl = row("Save Slots", "Your characters on this device. Load them from Save Slots on the main menu.", t("div", { class: "s2Slots" }, ...s)); sl.classList.add("wide"); e(sl);
    },
    server: (e) => {
      const gs = t("b", {}, "Checking…"), on = t("b", {}, "…"), pg = t("b", {}, "…");
      const check = async () => { gs.textContent = on.textContent = pg.textContent = "…";
        try { const l = await (await fetch("/api/status?x=" + Date.now(), { cache: "no-store" })).json(); gs.textContent = l.shutdown ? "Closed (owner testing)" : "Open"; } catch (x) { gs.textContent = "Can't reach the game server"; }
        try { const l = performance.now(), x = await (await fetch(ie + "/mp/stats", { cache: "no-store" })).json(); pg.textContent = Math.round(performance.now() - l) + " ms"; on.textContent = String(+x.online || 0); } catch (x) { on.textContent = "Offline"; pg.textContent = "—"; } };
      e(row("Game Status", "Whether the game is open to everyone right now.", gs), row("Players Online", "Everyone connected to multiplayer right now, in every village.", on),
        row("Ping", "How long the multiplayer server takes to answer you.", pg), info("Server", "Everyone plays on the same shared server, so you can always meet your friends.", "One shared server"),
        act("Refresh", "Checks the server again.", "⟳ Check now", check, "fsRefresh"));
      check();
    },
  };
  // a switch kept by another module in its own localStorage flag ("0" = off, anything else / missing = on)
  function lsPill(id, lsk, label, desc) {
    const b = t("button", { type: "button", class: "s2Tg", role: "switch", "data-ls": lsk, "aria-label": label }, t("i", { "aria-hidden": "true" }), t("span", {}));
    const isOn = () => lsGet(lsk) !== "0", paint = () => { const o2 = isOn(); b.classList.toggle("on", o2); b.setAttribute("aria-checked", o2 ? "true" : "false"); b.lastChild.textContent = o2 ? "ON" : "OFF"; };
    const set = (o2) => { o2 ? lsDel(lsk) : lsSet(lsk, "0"); paint(); ui(); flash(); };
    b.addEventListener("click", () => set(!isOn())); paint();
    const c = card({ fid: "l:" + lsk, label, desc, kw: KW[id] || "" }, b); c._step = () => set(!isOn()); c._enter = c._step; return c;
  }
  const builders = { row, pick, onoff, slide, act, info, settings: a, h: t, pill, sec };
  function cardsOf(pg) {
    curPage = pg; const out = [], e = (...n) => { for (const x of n.flat()) if (x) { if (x._meta) x._meta.page = x._meta.page || pg; out.push(x); } };
    try { BUILD[pg](e); } catch (x) { console.warn("settings page", pg, x); }
    for (const k of ROW_HOMES[pg] || []) for (const fn of Y[k] || []) try { const o = fn(builders); o && e(...[].concat(o)); } catch (x) { console.warn("settings row", x); }
    for (const x of out) if (x._meta) { x._meta.page = pg; x._meta.pageName = (PAGES.find((y) => y[0] === pg) || [0, ""])[1]; }
    return out;
  }
  const keysOn = (cards) => cards.map((c) => c._meta && c._meta.key).filter(Boolean);

  // ---- layout ----
  const qIn = t("input", { type: "search", id: "s2Q", placeholder: "Search settings", "aria-label": "Search settings", autocomplete: "off", autocorrect: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "search" });
  const qx = t("button", { type: "button", class: "s2Qx", id: "s2Qx", "aria-label": "Clear search", onclick: () => { qIn.value = ""; onSearch(); qIn.focus(); } }); qx.innerHTML = svg("x");
  const qBox = t("div", { class: "s2Q" }, qIn, qx); qBox.insertAdjacentHTML ? qBox.insertAdjacentHTML("afterbegin", svg("search")) : null;
  const nav = t("nav", { class: "s2Nav", id: "s2Nav", role: "tablist", "aria-label": "Settings pages" });
  const navBtn = (id, label, ic, extra) => { const b = t("button", { type: "button", role: "tab", "data-page": id, "aria-label": label, onclick: () => go(id) }, extra || null); b.insertAdjacentHTML ? b.insertAdjacentHTML("afterbegin", svg(ic) + `<span>${label}</span>`) : b.append(label); if (extra) b.append(extra); return b; };
  nav.append(navBtn("all", "All Settings", "all"), navBtn("fav", "Favourites", "star", favN));
  let g0 = ""; for (const [id, label, grp, ic] of PAGES) { if (grp !== g0) { nav.append(t("div", { class: "s2G", role: "presentation" }, grp)); g0 = grp; } nav.append(navBtn(id, label, ic)); }
  const ttl = t("h2", { id: "s2Title" }), hint = t("small", { id: "s2Hint" }), ph = t("div", { class: "s2Ph" }, ttl, hint);
  const grid = t("div", { class: "s2Gr", id: "s2Grid", role: "list" });
  const xb = t("button", { type: "button", class: "s2X", id: "s2X", "aria-label": "Close settings", title: "Close (Esc)", onclick: () => { ui(); close(); } }); xb.innerHTML = svg("x");
  const title = t("h1", { class: "s2T" }); title.innerHTML = svg("gear") + "<span>SETTINGS</span>";
  const S = t("div", { class: "s2" + (RM ? " s2RM" : ""), id: "slSet2", role: "dialog", "aria-modal": "true", "aria-label": "Settings", style: { pointerEvents: "auto" } },
    t("div", { class: "s2Hd" }, title, sv, xb),
    t("div", { class: "s2Bd" }, t("aside", { class: "s2Sd" }, qBox, nav), t("section", { class: "s2Mn" }, ph, grid)));
  root.append(S);

  function setTitle(icon, text, h2cls) { ttl.className = h2cls || ""; if (ttl.insertAdjacentHTML) { ttl.innerHTML = svg(icon) + "<span></span>"; ttl.lastChild.textContent = text; } else ttl.textContent = text; ttl._text = text; }
  function render(focusFid) {
    const fid = focusFid || (document.activeElement && document.activeElement.closest && document.activeElement.closest(".s2Card") ? document.activeElement.closest(".s2Card").getAttribute("data-fid") : null);
    grid.replaceChildren(); grid.scrollTop = 0; grid.classList.remove("s2Anim"); void grid.offsetWidth; grid.classList.add("s2Anim");
    for (const b of nav.querySelectorAll("button")) { const on = !q && b.getAttribute("data-page") === page; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); }
    const oldRst = ph.querySelector(".s2Rst"); oldRst && oldRst.remove();
    const add = (...x) => grid.append(...x);
    if (q) {
      setTitle("search", "Search results"); let n = 0;
      for (const [id, label] of PAGES) { const cs = cardsOf(id).filter((c) => !c._meta || c.classList.contains("s2Sec") ? false : matches(c._meta, q)); if (!cs.length) continue; add(sec(label)); add(...cs); n += cs.length; }
      hint.textContent = n ? `${n} setting${n === 1 ? "" : "s"} match “${q}”` : "";
      if (!n) { const em = t("div", { class: "s2Em", id: "s2Empty" }); em.innerHTML = svg("empty"); em.append(t("b", {}, `No settings match “${q}”`), t("span", {}, "Try another word, like volume, camera or key.")); add(em); }
    } else if (page === "all") {
      setTitle("all", "All Settings"); hint.textContent = "Tap a star on any setting to pin it to Favourites.";
      for (const [id, label] of PAGES) { const cs = cardsOf(id); if (cs.length) { add(sec(label)); add(...cs); } }
    } else if (page === "fav") {
      setTitle("star", "Favourites", "fav"); hint.textContent = "Tap a star on any setting to pin it here.";
      const byFid = new Map(); for (const [id] of PAGES) for (const c of cardsOf(id)) if (c._meta && !byFid.has(c._meta.fid)) byFid.set(c._meta.fid, c);
      const cs = favs.map((f) => byFid.get(f)).filter(Boolean);
      if (cs.length) add(...cs); else { const em = t("div", { class: "s2Em", id: "s2Empty" }); em.innerHTML = svg("star"); em.append(t("b", {}, "No favourites yet"), t("span", {}, "Tap the star on any setting to pin it here.")); add(em); }
    } else {
      const P = PAGES.find((x) => x[0] === page); setTitle(P[3], P[1]); hint.textContent = P[4];
      const cs = cardsOf(page); add(...cs);
      if (page === "keybinds") ph.append(resetBtn("Reset all keybinds", () => resetKeys(allActions()), "s2RstAll"));
      else { const ks = keysOn(cs); if (ks.length) ph.append(resetBtn("Restore defaults", () => { for (const k of ks) { if (R[k] === undefined) delete a[k]; else a[k] = R[k]; } if (ks.includes("menuStyle")) { commitMenuStyle(); document.body.classList.toggle("classicMenu", a.menuStyle === "classic"); } changed(); render(); }, "s2RstPage")); }
    }
    if (fid) { const c = grid.querySelectorAll(".s2Card").find ? grid.querySelectorAll(".s2Card").find((x) => x.getAttribute("data-fid") === fid) : [...grid.querySelectorAll(".s2Card")].find((x) => x.getAttribute("data-fid") === fid); if (c && S.contains(document.activeElement)) try { c.focus(); } catch (x) {} }
  }
  function go(id) { if (id !== "all" && id !== "fav" && !PAGES.some((x) => x[0] === id)) return; ui(); page = lastPage = id; if (q) { q = ""; qIn.value = ""; qBox.classList.remove("has"); } msg = ""; render(); }
  function onSearch() { q = String(qIn.value || "").trim().slice(0, 60); qBox.classList.toggle("has", !!qIn.value); render(); }
  qIn.addEventListener("input", onSearch);
  paintFavN();

  // ---- the game counts this as an open window: menu flag, input off, mouse released ----
  let claimed = false;
  const claim = () => { const SL = W.SL; if (!SL || !SL.playing) return; if (!SL.menuOpen) { SL.menuOpen = true; claimed = true; }
    try { if (SL.input) { SL.input.enabled && (SL.input.enabled = false); SL.input.dragging = false; SL.input.wantLock = false; SL.input.releaseLock && SL.input.releaseLock(); } } catch (e) {}
    try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
    try { const lh = document.getElementById("lookHint"); lh && lh.classList.remove("show"); } catch (e) {} };
  claim();
  const onLock = () => { if (S.isConnected) claim(); };
  try { document.addEventListener("pointerlockchange", onLock); } catch (e) {}
  S.addEventListener("pointerdown", claim, true);

  // ---- phones / narrow ----
  const fit = () => { const w = W.innerWidth || 1280, hh = W.innerHeight || 800; S.classList.toggle("s2N", w <= 760 || hh <= 500); };
  fit(); addEventListener("resize", fit);
  render();

  // ---- close ----
  let closed = false, closing = false;
  function cleanup() { if (closed) return; closed = true; saveNow(); clearInterval(watch); for (const ty of ["keydown", "keyup", "keypress"]) removeEventListener(ty, onKey, !0); removeEventListener("resize", fit);
    try { document.removeEventListener("pointerlockchange", onLock); } catch (e) {} try { padRaf && cancelAnimationFrame(padRaf); } catch (e) {} if (B && B.capture) B.capture = null;
    const SL = W.SL; if (claimed && SL) { SL.menuOpen = false; try { if (SL.input && !document.querySelector(".modal.show")) SL.input.enabled = true; } catch (e) {} } }
  function close() {
    if (closed || closing) return; closing = true; saveNow();
    const fin = () => { const m = S.closest(".modal"); saveNow(); try { m && m.close ? m.close() : W.SL && W.SL.closeMenu && W.SL.closeMenu(); } catch (e) {} cleanup(); };
    if (RM || S.classList.contains("s2RM")) return fin();
    S.classList.add("s2Out"); setTimeout(fin, 140);
  }

  // ---- keys: Esc closes; arrows move between cards and change values; typing in the search box stays there ----
  const typing = (el) => { if (!el || !el.tagName) return false; if (el.isContentEditable) return true; const tg = el.tagName; if (tg === "TEXTAREA" || tg === "SELECT") return true;
    if (tg !== "INPUT") return false; const ty = String(el.type || el.getAttribute("type") || "text").toLowerCase(); return !/^(range|checkbox|radio|button|submit|reset|color)$/.test(ty); };
  const topmost = () => S.isConnected && !document.getElementById("slConf") && !document.querySelector("#rcModal.show,.rcModal.show,#uxCkPick");
  const cards = () => [...grid.querySelectorAll(".s2Card")];
  const navBtns = () => [...nav.querySelectorAll("button")];
  const curCard = () => { const ae = document.activeElement; return ae && ae.closest ? ae.closest(".s2Card") : null; };
  const stop = (e) => { e.preventDefault && e.preventDefault(); e.stopPropagation(); };
  const move = (d) => { const cs = cards(); if (!cs.length) return; const cc = curCard(); let i = cc ? cs.indexOf(cc) + d : d > 0 ? 0 : cs.length - 1; i = Math.max(0, Math.min(cs.length - 1, i)); cs[i].focus(); try { cs[i].scrollIntoView && cs[i].scrollIntoView({ block: "nearest" }); } catch (x) {} };
  const pageStep = (d) => { const ids = ["all", "fav", ...PAGES.map((x) => x[0])]; const i = Math.max(0, ids.indexOf(page)); go(ids[(i + d + ids.length) % ids.length]); };
  function onKey(e) {
    if (!S.isConnected) return;
    if (e.type !== "keydown") { if (typing(e.target) && S.contains(e.target)) e.stopPropagation(); return; }
    if (B && B.capture) return;   // a key is being rebound: the game's input hands the next key to the menu
    if (e.key === "Escape") { if (!topmost()) return; stop(e); ui(); close(); return; }
    if (typing(e.target)) { if (S.contains(e.target)) { e.stopPropagation(); if ((e.key === "ArrowDown" || e.key === "Enter") && e.target === qIn) { e.preventDefault && e.preventDefault(); move(1); } } return; }
    if (!topmost()) return;
    const ae = document.activeElement, k = e.key, cc = curCard();
    if ((k === "/" || (k === "f" && (e.ctrlKey || e.metaKey))) && !cc) { stop(e); qIn.focus(); return; }
    if (ae && nav.contains(ae)) {
      const bs = navBtns(), i = bs.indexOf(ae), vert = !S.classList.contains("s2N") || W.innerHeight <= 500;
      if ((vert && (k === "ArrowDown" || k === "ArrowUp")) || (!vert && (k === "ArrowRight" || k === "ArrowLeft"))) { stop(e); const n = bs[Math.max(0, Math.min(bs.length - 1, i + (k === "ArrowDown" || k === "ArrowRight" ? 1 : -1)))]; n.focus(); n.click(); return; }
      if ((vert && k === "ArrowRight") || (!vert && k === "ArrowDown")) { stop(e); move(1); return; }
      return;
    }
    if (k === "ArrowDown" || k === "ArrowUp") { stop(e); if (!cc && k === "ArrowUp") return; if (cc && k === "ArrowUp" && cards()[0] === cc) { const on = nav.querySelector("button.on") || navBtns()[0]; on && on.focus(); return; } move(k === "ArrowDown" ? 1 : -1); return; }
    if (k === "ArrowLeft" || k === "ArrowRight") {
      if (cc) { if (ae && ae.tagName === "INPUT") { e.stopPropagation(); return; } if (cc._step) { stop(e); cc._step(k === "ArrowRight" ? 1 : -1); } else if (k === "ArrowLeft") { stop(e); const on = nav.querySelector("button.on") || navBtns()[0]; on && on.focus(); } return; }
      return;
    }
    if ((k === "Enter" || k === " ") && cc && ae === cc && cc._enter) { stop(e); cc._enter(); return; }
    if (k === "PageDown" || k === "PageUp") { stop(e); pageStep(k === "PageDown" ? 1 : -1); return; }
    if ((k === "q" || k === "e" || k === "Q" || k === "E") && S.contains(ae)) { stop(e); pageStep(/e/i.test(k) ? 1 : -1); return; }
  }
  for (const ty of ["keydown", "keyup", "keypress"]) addEventListener(ty, onKey, !0);

  // ---- controller: D-pad / left stick move, A press, left/right change, B close, LB / RB page ----
  let padRaf = 0, padPrev = {}, padT = 0;
  const pad = () => { padRaf = 0; if (closed || !S.isConnected) return;
    let gp = null; try { gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((x) => x && x.connected); } catch (e) {}
    if (gp) { const now = performance.now(), b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed), ax = gp.axes || [];
      const st = { up: b(12) || ax[1] < -0.6, down: b(13) || ax[1] > 0.6, left: b(14) || ax[0] < -0.6, right: b(15) || ax[0] > 0.6, a: b(0), b: b(1), lb: b(4), rb: b(5) };
      const edge = (k) => st[k] && (!padPrev[k] || now - padT > 380);
      const fire = (k) => { padT = now; if (B && B.capture) return; const cc = curCard();
        if (k === "b") { close(); return; } if (k === "lb" || k === "rb") { pageStep(k === "rb" ? 1 : -1); return; }
        if (k === "up" || k === "down") { if (!cc && !nav.contains(document.activeElement)) { move(1); return; } onKey({ type: "keydown", key: k === "up" ? "ArrowUp" : "ArrowDown", target: document.activeElement, preventDefault() {}, stopPropagation() {} }); return; }
        if (k === "left" || k === "right") { onKey({ type: "keydown", key: k === "left" ? "ArrowLeft" : "ArrowRight", target: document.activeElement, preventDefault() {}, stopPropagation() {} }); return; }
        if (k === "a") { const ae = document.activeElement; if (cc && ae === cc && cc._enter) cc._enter(); else if (cc && ae === cc) { const x = cc.querySelector(".s2C button,.s2C input"); x && x.click && x.click(); } else if (ae && ae.click) ae.click(); } };
      for (const k of Object.keys(st)) { if (st[k] && !padPrev[k]) fire(k); else if (edge(k) && /up|down|left|right/.test(k)) fire(k); }
      padPrev = st; }
    padRaf = requestAnimationFrame(pad); };
  try { if (navigator.getGamepads) padRaf = requestAnimationFrame(pad); } catch (e) {}

  const watch = setInterval(() => { if (!S.isConnected || !S.offsetParent) cleanup(); }, 400);
  return S;
}
export { renderSettingsPanel };
