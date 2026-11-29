/* Shinobi Legacy: Remastered - Exams 2 (up42): the 3 persistent rivals.
   Seeded from the save (name + creation time), so every character gets the same three rivals forever.
   Stored in profile.exams.v2.rivals = [{seed,name,village,style,pers,ap,record:{w,l},met}] x3.
   All names and styles are original. Pure module: no DOM, no game access. */
const FIRST_M = ["Daisuke","Kenji","Tatsuo","Haruki","Shun","Toma","Ikki","Raiden","Kazuma","Jiro","Souta","Itsuki","Masaru","Ryuhei","Yasu","Kohei"];
const FIRST_F = ["Hotaru","Akane","Kaede","Mio","Asami","Kiyomi","Natsu","Fuyu","Yae","Chiyo","Sayo","Rui","Tsubame","Hinoe","Kasumi","Isuzu"];
const FAMILY = ["Kurozumi","Hanabusa","Amagiri","Tsukishiro","Hayabusa","Kagenori","Shirakawa","Akatsuchi","Ishigami","Mizuhara","Kasaragi","Tobikawa","Onizuka","Sakuraba","Nagumo","Kirisawa"];
export const VILLAGES = ["leaf","sand","mist","cloud","stone"];
export const VILLAGE_NAME = { leaf:"Hidden Leaf", sand:"Hidden Sand", mist:"Hidden Mist", cloud:"Hidden Cloud", stone:"Hidden Stone" };
const HAIR = ["#1c1c24","#5a3a26","#7a5234","#c9c9d6","#2a3f6a","#7a1e2a","#3c5a2a","#e9d7a0"];
const OUTFIT = ["#2e3a55","#553a2e","#2e5540","#4a2e55","#55502e","#2e4f55","#3a3a3a","#6a2a2a"];
const SKIN = ["#f4cfa8","#ffe0c4","#e8b88a","#c99366","#a8744a"];
const HAIRSTYLE_M = ["spiky","short","swept","long"], HAIRSTYLE_F = ["ponytail","long","bun","short"];
const BUILD = ["slim","lean","broad",""];
/* fighting styles: stats tweak the rival's 3D fighter (speed, damage, attack rhythm, guard) */
export const STYLES = {
  gale:   { id:"gale",   name:"Iron Gale",       desc:"A wind-guard turtle. Blocks a lot, punishes rushing.",      speed:.92, dmg:.9,  atk:1.15, guard:.35, icon:"🌪" },
  mirage: { id:"mirage", name:"Mirage Step",     desc:"Fast and slippery. Hard to pin down, light hits.",           speed:1.18, dmg:.85, atk:.95, guard:.12, icon:"🌫" },
  ember:  { id:"ember",  name:"Ember Fang",      desc:"All-out aggression. Hits hard, leaves openings.",            speed:1.05, dmg:1.18, atk:.8,  guard:.05, icon:"🔥" },
  hive:   { id:"hive",   name:"Hive Warden",     desc:"Keeps you at range with thrown steel.",                      speed:1.0,  dmg:.92, atk:1.0,  guard:.15, icon:"🐝", thrower:1 },
  stone:  { id:"stone",  name:"Bedrock Stance",  desc:"Slow, heavy, patient. Every hit you take hurts.",            speed:.86, dmg:1.25, atk:1.2,  guard:.25, icon:"🪨" },
  thread: { id:"thread", name:"Silk Thread",     desc:"Feints and counters. Waits for your mistake.",               speed:1.08, dmg:1.0,  atk:1.05, guard:.22, icon:"🕸" }
};
const STYLE_IDS = Object.keys(STYLES);
/* personalities: what they say */
export const PERS = {
  cocky:   { id:"cocky",   name:"Cocky",      lines:{ intro:"So you're the one everyone's talking about. Don't cry when I take the top spot.", again:"You again? Good. I wanted a rematch.", win:"Told you. Try to keep up next time.", lose:"Lucky. That's all that was. Lucky.", race:"Race you to the top. Loser buys ramen." } },
  stoic:   { id:"stoic",   name:"Stoic",      lines:{ intro:"...I've watched you train. You're worth fighting.", again:"We meet again. Show me what changed.", win:"You hesitated. That was the difference.", lose:"...Well fought. I will remember this.", race:"Climb. Words won't get you up a tree." } },
  bright:  { id:"bright",  name:"Bright",     lines:{ intro:"Hey! We're both in this exam? Let's both pass - but I'm still beating you!", again:"Rematch! I've been waiting all week for this!", win:"Yes! Okay okay, you were really close though!", lose:"Aaah! Next time for sure! That was amazing!", race:"First one up gets bragging rights!" } },
  bitter:  { id:"bitter",  name:"Bitter",     lines:{ intro:"Everything comes easy to you, doesn't it. Not today.", again:"Still standing in my way.", win:"Now you know how it feels.", lose:"...This isn't over.", race:"Don't fall. I want to beat you properly." } },
  honor:   { id:"honor",   name:"Honorable",  lines:{ intro:"A fair fight, then. No tricks, no excuses.", again:"I trained for this day. Let's give them a match to remember.", win:"A good match. Stand up - you earned the bow.", lose:"I yield the point and the match. You were better.", race:"May the better climber win." } },
  sly:     { id:"sly",     name:"Sly",        lines:{ intro:"Relax, I'm harmless. Mostly. Hehe.", again:"Oh, it's you. I've got something new for you.", win:"Did you see that coming? No? Good.", lose:"Hm. You read me. Annoying.", race:"Tree climbing? Easy. Watch this." } }
};
const PERS_IDS = Object.keys(PERS);

export function hash32(str){ let h = 2166136261 >>> 0; str = String(str); for(let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
export function rng(seed){ let a = seed >>> 0; return function(){ a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
export function seedOf(p){ return hash32(String((p && p.name) || "shinobi") + "|" + String((p && (p.created || p.createdAt)) || "") + "|ex2"); }

export function makeRivals(seed, homeVillage){
  const r = rng(seed); const used = new Set(), out = [];
  const styles = STYLE_IDS.slice(), pers = PERS_IDS.slice();
  const home = VILLAGES.includes(homeVillage) ? homeVillage : "leaf";
  const others = VILLAGES.filter(v => v !== home);
  for(let i = 0; i < 3; i++){
    const f = r() < .5; let name;
    for(let k = 0; k < 20; k++){ name = pick(r, f ? FIRST_F : FIRST_M) + " " + pick(r, FAMILY); if(!used.has(name.split(" ")[0]) && !used.has(name.split(" ")[1])) break; }
    name.split(" ").forEach(x => used.add(x));
    const si = Math.floor(r() * styles.length), st = styles.splice(si, 1)[0];
    const pi = Math.floor(r() * pers.length), pe = pers.splice(pi, 1)[0];
    const village = i === 0 ? home : others.splice(Math.floor(r() * others.length), 1)[0];
    const ap = { body: f ? "female" : "male", hairstyle: pick(r, f ? HAIRSTYLE_F : HAIRSTYLE_M), hair: pick(r, HAIR), eyes: "#2b2b33",
      outfit: pick(r, OUTFIT), skin: pick(r, SKIN), headband: "forehead", build: pick(r, BUILD) };
    out.push({ seed: (seed + i * 7919) >>> 0, name, village, style: st, pers: pe, ap, record: { w: 0, l: 0 }, met: 0, role: i === 0 ? "classmate" : "rival" });
  }
  return out;
}
/* make sure profile.exams.v2.rivals holds 3 valid rivals; never re-rolls existing ones */
export function ensureRivals(p, v2){
  if(!v2) return [];
  const ok = Array.isArray(v2.rivals) && v2.rivals.length === 3 && v2.rivals.every(x => x && typeof x.name === "string" && STYLES[x.style] && PERS[x.pers]);
  if(!ok){
    const fresh = makeRivals(seedOf(p), (p && (p.village || p.at)) || "leaf");
    const old = Array.isArray(v2.rivals) ? v2.rivals : [];
    v2.rivals = fresh.map((x, i) => (old[i] && typeof old[i].name === "string" && STYLES[old[i].style] && PERS[old[i].pers]) ? old[i] : x);
  }
  for(const x of v2.rivals){ if(!x.record || typeof x.record !== "object") x.record = { w: 0, l: 0 }; x.record.w = Math.max(0, x.record.w | 0); x.record.l = Math.max(0, x.record.l | 0); }
  return v2.rivals;
}
export function recordResult(rv, playerWon){ if(!rv) return; rv.record = rv.record || { w: 0, l: 0 }; if(playerWon) rv.record.w++; else rv.record.l++; rv.met = (rv.met | 0) + 1; }
export function line(rv, key){ const pe = PERS[rv && rv.pers] || PERS.honor; if(key === "intro" && rv && rv.met > 0) key = "again"; return pe.lines[key] || ""; }
export function first(rv){ return String((rv && rv.name) || "Rival").split(" ")[0]; }
