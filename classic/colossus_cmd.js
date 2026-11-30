/* colossus_cmd.js (up49): the TETSUGAMI command bar. You type (or say) what you want, the frame and crew answer.
   Pure logic, no DOM: parse(text) -> { intent, arg, conf } is forgiving (typos, slang, several words for one thing);
   exec(M, intent, arg, o) carries it out on the simulation and returns an in-character reply { who, text, ok }.
   colossus.js owns the input box (only while you are aboard, keys never leak to the game) and the log. */
import * as C from "./colossus_core.js?v=up59";
import * as L from "./colossus_lay.js?v=up59";
import * as KR from "./colossus_crew.js?v=up59";

/* each intent: words that trigger it (whole words or stems, checked after a light clean-up), most specific first */
export const INTENTS = [
  { id: "help",    w: ["help", "commands", "what can you do", "what can i say", "options", "?"] },
  { id: "eject",   w: ["eject", "bail", "get me out", "let me out", "abandon", "exit mech", "leave mech", "leave the mech", "get out"] },
  { id: "hangar",  w: ["go to hangar", "go home", "return to base", "go to base", "back to base", "dock", "hangar", "base", "rtb", "go back"] },
  { id: "repair",  w: ["repair", "fix", "patch", "heal", "mend", "restore"] },
  { id: "shield",  w: ["shield", "shields", "barrier", "defend", "protect", "guard up", "block"] },
  { id: "boost",   w: ["full power", "max power", "boost", "overdrive", "power up", "go all out", "turbo", "unleash", "full throttle"] },
  { id: "vent",    w: ["vent", "cool down", "cool off", "overheat", "heat"] },
  { id: "cannon",  w: ["cannon", "beam", "laser", "blast them"] },
  { id: "slam",    w: ["slam", "stomp", "ground pound", "smash"] },
  { id: "attack",  w: ["attack", "fire", "shoot", "kill", "engage", "hit", "punch", "fight", "destroy", "nearest", "get them", "go get"] },
  { id: "scan",    w: ["scan", "radar", "enemies", "anyone around", "threats", "look around", "search", "where are"] },
  { id: "follow",  w: ["follow me", "follow", "come with", "come here", "escort"] },
  { id: "hold",    w: ["hold", "stop", "stay", "wait", "halt", "freeze", "stand still"] },
  { id: "power",   w: ["mobility mode", "weapons mode", "defense mode", "defence mode", "balanced mode", "power mode", "mode"] },
  { id: "kneel",   w: ["kneel", "crouch", "stand up", "get up"] },
  { id: "crew",    w: ["crew", "ai on", "ai off", "autopilot", "deck hands", "who is aboard", "team"] },
  { id: "status",  w: ["status", "report", "how are we", "how are you", "damage", "health", "condition", "sitrep", "state", "chakra", "energy", "power level"] }
];
export const INTENT_IDS = INTENTS.map(i => i.id);

const clean = s => String(s || "").toLowerCase().replace(/[^a-z0-9?\s]/g, " ").replace(/\s+/g, " ").trim();
/* one-letter typo tolerance for words of 5+ letters (repiar, sheild, stauts) */
function near(a, b){
  if(a === b) return true; if(Math.abs(a.length - b.length) > 1 || b.length < 5) return false;
  let i = 0, j = 0, e = 0;
  while(i < a.length && j < b.length){
    if(a[i] === b[j]){ i++; j++; continue; }
    if(++e > 1) return false;
    if(a.length > b.length) i++; else if(b.length > a.length) j++;
    else if(a[i + 1] === b[j] && a[i] === b[j + 1]){ i += 2; j += 2; } else { i++; j++; }
  }
  return e + (a.length - i) + (b.length - j) <= 1;
}
function has(text, words, phrase){
  if(phrase.includes(" ")) return (" " + text + " ").includes(" " + phrase + " ");
  if(phrase === "?") return text === "?";
  return words.some(w => w === phrase || near(w, phrase) || (phrase.length >= 4 && w.startsWith(phrase)));
}
const SEC_WORDS = { head: ["head", "cockpit", "command"], chest: ["chest", "torso", "body"], reactor: ["reactor", "core", "engine"],
  larm: ["left arm", "larm"], rarm: ["right arm", "rarm"], lleg: ["left leg", "lleg"], rleg: ["right leg", "rleg"] };
/* up52: crew orders, checked before the word lists: where is <name> · send <name> to <room> · battle stations · rest · crew status */
const NOT_NAME = new Set(["the", "we", "are", "is", "they", "enemies", "enemy", "hostiles", "foes", "my", "our", "you", "it", "that", "this", "a", "an"]);
export function crewParse(text){
  if(/\b(battle ?stations?|general quarters|red alert|action stations|all hands to (your )?(posts|stations)|everyone to (your )?(stations|posts))\b/.test(text)) return { intent: "battle", arg: "" };
  if(/\b(crew status|status crew|status of (the )?crew|roll ?call|crew report|where is everyone|wheres everyone|where s everyone|where are (the )?crew|crew list)\b/.test(text)) return { intent: "crewstatus", arg: "" };
  let m = text.match(/\bsend ([a-z]+) (?:over |down |up )?(?:to )?(?:the )?(.+)$/); if(m && !NOT_NAME.has(m[1])) return { intent: "send", arg: m[1] + "|" + m[2] };
  m = text.match(/\bwhere (?:is |s |are )?([a-z]+)\b/); if(m && !NOT_NAME.has(m[1]) && !/^(going|we|it)$/.test(m[1])) return { intent: "where", arg: m[1] };
  if(/^(crew |everyone |all )?(rest|stand down|at ease|back to routine|all clear|relax|routine)( crew| everyone)?$/.test(text) || /\b(stand down|at ease|back to routine)\b/.test(text)) return { intent: "rest", arg: "" };
  return null;
}
/* up58: put the Colossus back in its hangar (stow / park / put it away / hide / store), checked before the word lists so
   "stow it in the hangar" is a stow, not the "go to hangar" autopilot */
export const STOW_RE = /\b(stow\w*|park|parking|hide|store|put (?:\w+ ){0,2}away|put (?:\w+ ){0,2}(?:back )?in(?:to)? (?:the )?hangar|lower (?:\w+ )?(?:into|in) (?:the )?hangar)\b/;
export function stowParse(text){ return STOW_RE.test(text) && !/\b(unpark|unstow|unhide|restore)\b/.test(text) ? { intent: "stow", arg: "" } : null; }
/* text -> { intent, arg, conf }. intent "unknown" when nothing fits. */
export function parse(input){
  const text = clean(input), words = text.split(" ").filter(Boolean);
  if(!text) return { intent: "none", arg: "", conf: 0 };
  const sw = stowParse(text); if(sw) return { ...sw, conf: 1, text };
  const cr = crewParse(text); if(cr) return { ...cr, conf: 1, text };
  let best = null;
  for(const I of INTENTS){
    for(const ph of I.w){ if(has(text, words, ph)){ const score = ph.length + (ph.includes(" ") ? 4 : 0); if(!best || score > best.score) best = { intent: I.id, score }; } }
  }
  if(!best) return { intent: "unknown", arg: "", conf: 0, text };
  let arg = "";
  if(best.intent === "repair"){ for(const s in SEC_WORDS) if(SEC_WORDS[s].some(w => has(text, words, w))){ arg = s; break; } if(!arg && /\barms?\b/.test(text)) arg = "arms"; if(!arg && /\blegs?\b/.test(text)) arg = "legs"; }
  if(best.intent === "power"){ arg = /mobil|speed|fast/.test(text) ? "mobility" : /weap|attack|damage/.test(text) ? "weapons" : /defen/.test(text) ? "defense" : "balanced"; }
  if(best.intent === "kneel") arg = /stand|get up/.test(text) ? "stand" : "kneel";
  if(best.intent === "crew") arg = /\boff\b|stop/.test(text) ? "off" : /\bon\b|start/.test(text) ? "on" : "";
  if(best.intent === "shield" && /\b(off|down|drop)\b/.test(text)) arg = "off";
  return { intent: best.intent, arg, conf: Math.min(1, best.score / 8), text };
}

export const HELP = "Try: where is Rin · send Botan to the kitchen · battle stations · rest · crew status · status · repair (reactor / left arm…) · full power · shields up · attack nearest · cannon · slam · scan · follow me · hold · go to hangar · stow (back in the hangar) · vent · mobility/weapons/defense mode · crew on/off · eject";
const pct = v => Math.round(v * 100) + "%";
const COOL = { attack: 0.8, cannon: 1, slam: 1, boost: 1, shield: 1, scan: 2, status: 1, repair: 2, hangar: 2, stow: 1, follow: 1, hold: 0.5, vent: 1, power: 0.5, kneel: 0.5, crew: 1, where: 0.3, send: 0.5, battle: 1, rest: 1, crewstatus: 1, help: 0.3, eject: 0.3, unknown: 0.3 };

/* run an intent on the mech. o = { W (combat bridge), ownerPos, site:[x,z], leave(), now } -> { who, text, ok, act } */
export function exec(M, intent, arg, o = {}){
  const say = (text, ok = true, who = "TETSUGAMI", act = "") => ({ who, text, ok, act });
  if(!M) return say("No frame answers. You are not aboard your own Colossus.", false);
  M._cmdCd = M._cmdCd || {}; const now = o.now != null ? o.now : M.t;
  if(intent !== "help" && intent !== "eject" && (M._cmdCd[intent] || 0) > now) return say("Still on it. Give me a second.", false);
  M._cmdCd[intent] = now + (COOL[intent] || 0.5);
  const R = C.ratios(M), ck = C.chakraState(M), low = (s) => C.SEC.filter(k => R[k] > 0 && R[k] < 1).sort((a, b) => R[a] - R[b])[0] || s;
  const dead = M.state === "dormant" || M.state === "boot" || !M.reactorOn;
  const tryUse = (id, nice) => { const why = C.canUse(M, id); if(why) return say(nice + " failed: " + why + ".", false); C.use(M, id, { W: o.W }); return say(nice + "!", true, "TETSUGAMI", id); };
  switch(intent){
    case "none": return say("", false);
    case "help": return say(HELP, true, "TETSUGAMI");
    case "status": {
      const worst = C.SEC.slice().sort((a, b) => R[a] - R[b])[0];
      const parts = ["Hull " + pct(C.SEC.reduce((s, k) => s + R[k], 0) / C.SEC.length), "energy " + Math.round(M.energy), "heat " + Math.round(M.heat)];
      if(ck.on) parts.push("chakra " + pct(ck.frac) + (ck.zero ? " (LOW POWER)" : ck.low ? " (weak)" : "") + " · power x" + ck.mul.toFixed(2));
      parts.push("mode " + M.power); if(R[worst] < 1) parts.push("worst: " + L.SEC_NAME[worst].split(" ·")[0] + " " + pct(R[worst]));
      if(dead) parts.push(M.state === "dormant" ? "dormant (take the pilot seat to wake me)" : "reactor offline");
      return say(parts.join(" · ") + ".");
    }
    case "repair": {
      let secs = arg === "arms" ? ["larm", "rarm"] : arg === "legs" ? ["lleg", "rleg"] : arg ? [arg] : [low("")];
      secs = secs.filter(s => s && R[s] < 1);
      if(!secs.length) return say(arg ? "That section is already at full strength." : "No damage to fix. We're whole.");
      const names = [];
      for(const s of secs){ const c = C.dispatchRepair(M, s, { order: true, crew: true }); if(c) names.push(c.name + " → " + L.SEC_NAME[s].split(" ·")[0]); }
      if(!names.length) return say("Nobody can reach that section right now. Use its repair panel yourself.", false);
      return say(names.join(", ") + ".", true, "Crew", "repair");
    }
    case "shield": if(arg === "off"){ M.shieldT = 0; return say("Shield down."); } if(dead) return say("Reactor's offline, no shield.", false); return tryUse("shield", "Shield up");
    case "boost": if(dead) return say("Reactor's offline.", false); if(!C.canUse(M, "overdrive")) return tryUse("overdrive", "Overdrive"); C.setPower(M, "weapons"); M._powerLock = true; return say("Overdrive is cooling down, so I've put full power to weapons.");
    case "cannon": if(dead) return say("Reactor's offline.", false); return tryUse("cannon", "Energy cannon");
    case "slam": if(dead) return say("Reactor's offline.", false); return tryUse("slam", "Ground slam");
    case "vent": { const why = C.vent(M); return why ? say("Can't vent: " + why + ".", false) : say("Venting heat. Heat now " + Math.round(M.heat) + "."); }
    case "attack": {
      if(dead) return say("I can't fight while the reactor is down.", false);
      const t = o.W ? C.pickTarget(M, o.W, false) : null;
      if(!t) return say("No hostiles in range.", false);
      M.order = "engage"; M._orderLock = true;
      if(!C.canUse(M, "cannon")){ C.use(M, "cannon", { W: o.W }); return say("Target locked. Firing the cannon!", true, "TETSUGAMI", "cannon"); }
      C.attack(M, "heavy"); return say("Target locked. Engaging!", true, "TETSUGAMI", "attack");
    }
    case "scan": {
      const foes = o.W ? o.W.foes() : []; if(!foes.length) return say("Scan clear. No hostiles within 400 m.");
      const d = foes.map(f => Math.hypot(f.pos.x - M.x, f.pos.z - M.z)).sort((a, b) => a - b);
      return say(foes.length + " hostile" + (foes.length > 1 ? "s" : "") + ", nearest " + Math.round(d[0]) + " m.");
    }
    case "follow": M.order = "follow"; M._orderLock = true; M.auto = null; return say(o.ownerPos ? "Following you." : "Follow mode set. Step outside and I'll keep up.");
    case "hold": M.order = "hold"; M._orderLock = true; M.auto = null; M.drive = { mx: 0, my: 0, run: false }; return say("Holding position.");
    case "hangar": {
      if(dead) return say("Reactor's offline, I can't walk.", false);
      const s = o.site; if(!s) return say("I don't know where the hangar is from here.", false);
      if(Math.hypot(M.x - s[0], M.z - s[1]) < 9) return say("We're on the hangar lift. Say stow (or press E) to put me away.");
      C.setAuto(M, s[0], s[1], { r: 9, why: "hangar" }); M.order = "hold"; return say("Autopilot set for the hangar lift. Touch the controls to take over.", true, "TETSUGAMI", "auto");   // up58: r 9 parks it on the lift
    }
    case "stow": {   // up58: o.stow() from colossus.js: "" started, "far" = not on the lift yet, else why not
      if(!o.stow) return say("Stowing works from the cockpit of your own Colossus, or at the hangar terminal.", false);
      const why = o.stow();
      if(why === "far"){ if(dead) return say("Reactor's offline, I can't walk to the hangar.", false); const s = o.site; if(!s) return say("I don't know where the hangar is from here.", false);
        C.setAuto(M, s[0], s[1], { r: 9, why: "hangar" }); M.order = "hold"; return say("Not on the lift yet. Autopilot set for the hangar: press E to stow once we dock.", true, "TETSUGAMI", "auto"); }
      return why ? say("Can't stow: " + why + ".", false) : say("Stowing. Everyone off at the pad; the lift takes me down.", true, "TETSUGAMI", "stow");
    }
    case "power": C.setPower(M, arg || "balanced"); M._powerLock = true; return say("Power to " + (arg || "balanced").toUpperCase() + ".");
    case "kneel": return arg === "stand" ? (M.state === "kneel" ? (M.state = "stand", say("Standing.")) : say("Already standing.")) : (C.kneel(M) ? say("Can't kneel now.", false) : say("Kneeling."));
    case "crew": {
      if(arg === "on" || arg === "off"){ M.aiOn = arg === "on"; if(!M.aiOn) C.crewOff(M); else C.crewFill(M); return say("AI crew " + arg.toUpperCase() + "."); }
      return say(KR.cmdStatus(M).text, true, "Crew");
    }
    case "where": { const r = KR.cmdWhere(M, arg); return say(r.text, r.ok, "Crew"); }
    case "send": { const [nm, rm] = String(arg).split("|"); const r = KR.cmdSend(M, nm, rm); return say(r.text, r.ok, "Crew"); }
    case "battle": { const r = KR.cmdBattle(M); return say(r.text, r.ok, "TETSUGAMI", "battle"); }
    case "rest": { const r = KR.cmdRest(M, o.W); return say(r.text, r.ok, "TETSUGAMI"); }
    case "crewstatus": { const r = KR.cmdStatus(M); return say(r.text, r.ok, "Crew"); }
    case "eject": if(o.leave){ o.leave(); return say("Hatch open. Out you go.", true, "TETSUGAMI", "eject"); } return say("Use the heel hatch or hold E.", false);
  }
  return say("I didn't catch that. " + HELP, false);
}
