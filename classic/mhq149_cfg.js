/* up149 Mission HQ display config (client only). Every name here is original to Shinobi Legacy. */
export const CATS = [
  { id: "D", label: "D-Rank", icon: "🍃", hint: "Errands and first steps" },
  { id: "C", label: "C-Rank", icon: "🗡", hint: "Patrols and escorts" },
  { id: "B", label: "B-Rank", icon: "⚔", hint: "Squad operations" },
  { id: "A", label: "A-Rank", icon: "🔥", hint: "High danger" },
  { id: "S", label: "S-Rank", icon: "☄", hint: "Village-level threats" },
  { id: "special", label: "Special", icon: "📜", hint: "Mission chains and legend intel" },
  { id: "village", label: "Village", icon: "🏯", hint: "Your Commander's orders and emergencies" },
  { id: "daily", label: "Daily", icon: "☀", hint: "Resets every day" },
  { id: "world", label: "World Events", icon: "🌐", hint: "This week, every village" },
];
export const VILLAGES = {
  leaf: { name: "Hidden Leaf Village", short: "Leaf", color: "#7fbf6a" },
  sand: { name: "Hidden Sand Village", short: "Sand", color: "#e0b25a" },
  mist: { name: "Hidden Mist Village", short: "Mist", color: "#7fb4d8" },
  cloud: { name: "Hidden Cloud Village", short: "Cloud", color: "#c9c3ff" },
  stone: { name: "Hidden Stone Village", short: "Stone", color: "#b89a7a" },
};
// one original Mission Commander per village (role "missions": talking to them opens Mission HQ)
export const COMMANDERS = {
  leaf: { id: "m149cmd_leaf", name: "Commander Kaede Asahina", color: "#2f4a3a", hair: "#3a2a1e", lines: ["The board never sleeps. Neither do I.", "Pick work your squad can finish."] },
  sand: { id: "m149cmd_sand", name: "Commander Nadira Sahl", color: "#6a4a26", hair: "#1e1a16", lines: ["The dunes keep no secrets from patient eyes.", "Water first, then glory."] },
  mist: { id: "m149cmd_mist", name: "Commander Isana Fuyutsuki", color: "#23384a", hair: "#a9c3d6", lines: ["Fog hides the careless. Be careful.", "The harbor needs steady hands."] },
  cloud: { id: "m149cmd_cloud", name: "Commander Raiko Takamine", color: "#3a3456", hair: "#f0f0f6", lines: ["Strike like the storm, then vanish.", "Every drill is a promise to the village."] },
  stone: { id: "m149cmd_stone", name: "Commander Gento Iwahara", color: "#4a3d33", hair: "#55493f", lines: ["Stone does not bend. Neither do we.", "Hold the wall, and the wall holds you."] },
};
// scene placement next to each village's spawn (local scene coords); board sits beside the Commander
export const PLACE = { leaf: [-6, 12], sand: [3, 13], mist: [-13, 12], cloud: [-5, -12], stone: [5, 12] };
export const OBJ = {
  kill: (o) => (o.t === "boss" ? `Defeat ${o.n} rogue captain${o.n > 1 ? "s" : ""}` : `Defeat ${o.n} rogue${o.n > 1 ? "s" : ""}`),
  collect: (o) => `Gather ${o.n} ${o.t === "herb" ? "Moonleaf Herb" : o.t}${o.n > 1 ? "s" : ""}`,
  train: (o) => `Land ${o.n} hits on training dummies`,
  jutsu: (o) => `Cast ${o.n} jutsu`,
  talk: () => "Report to a Mission Commander",
  read: (o) => `Read ${o.n} record${o.n > 1 ? "s" : ""}`,
  time: (o) => `Finish within ${Math.round(o.n / 60)} min`,
  noko: () => "Never get knocked out",
};
export const DIFF = { D: ["Easy", 1], C: ["Moderate", 2], B: ["Hard", 3], A: ["Severe", 4], S: ["Lethal", 5] };
export const UI = {
  title: "Mission HQ", hud: "Missions", accept: "Accept Mission", abandon: "Abandon", track: "Track", tracked: "Tracking",
  locked: "Locked", done: "Completed", active: "In progress", available: "Available", none: "No missions here yet.",
  history: "History", squad: "Squad", invite: "Invite", leave: "Leave squad", solo: "Solo", close: "Close",
  ownerTag: "Owner preview (live is off for players)", failed: "Mission failed", complete: "Mission Complete",
  pick: "Pick a mission to see the briefing.", emergency: "EMERGENCY", chain: "Mission chain", legend: "Open Legends",
  disc: "Open Discovery", oldBoard: "Classic board",
};
