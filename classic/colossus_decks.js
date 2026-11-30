/* colossus_decks.js (up51): the TETSUGAMI multi-deck interior, as pure data (no imports, no THREE, no DOM).
   colossus_lay.js merges these rooms, doors, lifts and terminals into its own lists before it builds its lookup maps,
   so the walker, the AI crew routes, the renderer and the damage system treat them exactly like the original rooms.

   Where the decks are (rest pose, root-local metres, +z forward, y up from the soles):
   - the DORSAL HQ PACK: an armoured module on the Colossus's back (x -10..10, z -16.2..-6.8, y 35..59.5), five stacked
     levels, each a corridor along the front (z -9.8..-6.8) with rooms behind it (z -16.2..-9.8). The Dorsal Lift (east
     end) stops at every level; service platforms (west end) chain the levels as the always-working backup.
       54   COMMAND DECK      door to the reactor hall's upper catwalk, spine lift + service lift up to the Main Cockpit (head)
       48   OPERATIONS DECK   an observation window into the reactor hall
       42   ENGINEERING DECK  door to the reactor hall floor (the Main Reactor Chamber)
       38.6 CREW DECK
       35   LOWER DECK        door to the hip deck; the Cargo Bay hangs under the hip deck (service lift down)
   - the original rooms keep their place and job: the head is the Main Cockpit, the reactor hall the Main Reactor Chamber.
   Every room sits in one damage section (sec), so a hit on that section lights up, sparks and jams that room. */

const PX0 = -10, PX1 = 10, CZ0 = -9.8, CZ1 = -6.8, RZ0 = -16.2, RZ1 = CZ0;
export const PACK = { x0: PX0, x1: PX1, cz0: CZ0, cz1: CZ1, rz0: RZ0, rz1: RZ1 };
export const LEVELS = [
  { id: "lower", y: 35, top: 38.4, name: "Lower Deck", short: "LOWER", col: "#ffb44a" },
  { id: "crew", y: 38.6, top: 41.8, name: "Crew Deck", short: "CREW", col: "#8fffb0" },
  { id: "eng", y: 42, top: 47.8, name: "Engineering Deck", short: "ENG", col: "#7fd4ff" },
  { id: "ops", y: 48, top: 53.8, name: "Operations Deck", short: "OPS", col: "#ff8a6a" },
  { id: "cmd", y: 54, top: 59.5, name: "Command Deck", short: "CMD", col: "#2ee8c8" }
];
export const LEVEL = Object.fromEntries(LEVELS.map(l => [l.id, l]));

const room = (id, sec, part, box, o = {}) => ({ id, sec, part, box, noFloor: false, name: o.name || id, slabs: [], solids: o.solids || [],
  spawn: o.spawn || [(box[0] + box[3]) / 2, box[1], (box[2] + box[5]) / 2], win: o.win || [], sign: o.sign || "" });

/* ------------------------------------------------------------------ rooms
   kind = what the renderer furnishes, func = what the room is for (shown on the deck map and the door signs) */
export const XROOMS = [], INFO = {}, XDOORS = [], XPANELS = [];
const info = (id, deck, kind, func, icon) => { INFO[id] = { deck, kind, func, icon }; };
// a corridor per level (with the lift shaft in its east end and service platforms along its front wall)
for(const lv of LEVELS){
  const id = "dk_" + lv.id + "C", sec = lv.id === "cmd" ? "head" : lv.id === "eng" ? "reactor" : "chest";
  const win = lv.id === "ops" ? [{ axis: "z", at: CZ1, u0: -3, u1: 3, v0: 49.2, v1: 51.6 }] : [];
  XROOMS.push(room(id, sec, "torso", [PX0, lv.y, CZ0, PX1, lv.top, CZ1], { name: lv.name + " · Corridor", spawn: [-1.2, lv.y, -8.9], win, sign: lv.short + " DECK" }));
  info(id, lv.id, "corridor", "Deck corridor: doors to every room, the Dorsal Lift (east end), service lifts (west end)", "≡");
}
// rooms behind each corridor: [id, name, x0, x1, door x, sec, kind, func, icon, solids (in room-local helpers below)]
const ROWS = {
  lower: [
    ["dk_heavy", "Heavy Machinery Room", -10, -3.4, -6.7, "rleg", "heavy", "Leg actuators: service both legs (+15%), helps a fallen frame stand", "⚙"],
    ["dk_aux", "Auxiliary Power Room", -3.4, 1.4, -1.0, "reactor", "aux", "Backup generator: keeps the lifts running when the reactor is down, restarts the core", "⚡"],
    ["dk_fuel", "Fuel Systems Room", 1.4, 5.6, 3.5, "lleg", "fuel", "Coolant and fuel lines: purge the coolant to dump all heat", "⛽"],
    ["dk_escape", "Emergency Escape Section", 5.6, 10, 6.4, "chest", "escape", "Escape pod: get out of the Colossus fast", "⇲"]
  ],
  crew: [
    ["dk_bath", "Bathrooms", -10, -7.4, -8.7, "chest", "bath", "Wash up: clears burns, poison and bleeding, a little healing", "≈"],
    ["dk_quarters", "Crew Quarters", -7.4, -3.6, -5.5, "chest", "quarters", "Your locker (paint schemes) and a bunk to rest", "⌂"],
    ["dk_sleep", "Sleeping Rooms", -3.6, 0, -1.8, "chest", "sleep", "Bunks: sleep to fully recover health and chakra", "☾"],
    ["dk_kitchen", "Kitchen", 0, 3.0, 1.5, "chest", "kitchen", "Galley: cook rations to eat in the mess hall", "♨"],
    ["dk_mess", "Mess Hall", 3.0, 6.0, 4.5, "chest", "mess", "Eat a ration: +40% health over 12 s", "☕"],
    ["dk_lounge", "Lounge", 6.0, 10, 6.7, "chest", "lounge", "Service record of the frame and the crew, music", "♪"]
  ],
  eng: [
    ["dk_boiler", "Boiler Room", -10, -4.6, -7.3, "reactor", "boiler", "Heat and pressure: vent steam, balance the pressure", "♨"],
    ["dk_engine", "Engine Room", -4.6, 0.8, -1.9, "reactor", "engine", "Drive train: sprint drive on/off", "⚙"],
    ["dk_power", "Power Control Room", 0.8, 5.0, 2.9, "reactor", "power", "Power control: cycle balanced, mobility, weapons, defense", "⚡"],
    ["dk_shop", "Mechanical Workshop", 5.0, 10, 6.0, "chest", "shop", "Repairs and maintenance: fix the worst section with spare parts", "🔧"]
  ],
  ops: [
    ["dk_med", "Medical Bay", -10, -5.4, -7.7, "chest", "med", "Treatment bed: heals you over time", "✚"],
    ["dk_armory", "Armory", -5.4, -1.8, -3.6, "chest", "armory", "Your weapon, armor and pack, and reloading the frame's launchers", "⚔"],
    ["dk_train", "Training Room", -1.8, 3.6, 0.9, "chest", "train", "Combat drill: run to each lit pad against the clock, best score kept", "◎"],
    ["dk_equip", "Equipment Storage", 3.6, 6.0, 4.8, "chest", "equip", "Take repair kits (up to 3): each makes the next repair job stronger", "▣"],
    ["dk_repair", "Repair Station", 6.0, 10, 6.7, "chest", "repair", "Arm bay: repair both arms (+25%)", "🔩"]
  ],
  cmd: [
    ["dk_cmd", "Command Center", -10, -3.6, -6.8, "head", "cmd", "Mission table: set a waypoint (nearest hostile, world boss, hangar), shown on every display", "★"],
    ["dk_comms", "Communications Room", -3.6, 0.6, -1.5, "head", "comms", "Comms: crew roll call and allies in range", "📡"],
    ["dk_radar", "Radar Room", 0.6, 5.0, 2.8, "head", "radar", "Long-range scan: reveals hostiles on the cockpit radar and HUD", "◉"],
    ["dk_nav", "Navigation Room", 5.0, 10, 6.0, "head", "nav", "Plot a course to the waypoint and engage the autopilot", "➶"]
  ]
};
const lv2y = id => LEVEL[id].y;
for(const lv of LEVELS){
  for(const [id, name, x0, x1, dx, sec, kind, func, icon] of ROWS[lv.id]){
    const y = lv.y, cx = (x0 + x1) / 2, solids = [];
    // the furniture that you bump into (kept away from the door and the room centre so the room stays walkable)
    const back = (a, b, d = 1.0, h = 1.1) => solids.push([a, y, RZ0, b, y + h, RZ0 + d]);
    if(kind === "heavy") back(x0 + 0.4, x0 + 2.6, 1.6, 2.4);
    if(kind === "aux") back(x0 + 0.5, x0 + 2.3, 1.4, 1.8);
    if(kind === "fuel") back(x1 - 1.6, x1 - 0.3, 1.3, 2.6);
    if(kind === "sleep"){ back(x0 + 0.1, x0 + 1.0, 2.1, 0.6); back(x1 - 1.0, x1 - 0.1, 2.1, 0.6); }
    if(kind === "quarters") back(x0 + 0.1, x0 + 1.0, 2.1, 0.6);
    if(kind === "kitchen") back(x0 + 0.1, x1 - 0.1, 0.7, 0.95);
    if(kind === "mess") solids.push([cx - 0.7, y, -13.6, cx + 0.7, y + 0.78, -12.2]);
    if(kind === "lounge") solids.push([x1 - 1.4, y, -15.6, x1 - 0.3, y + 0.5, -12.4]);
    if(kind === "boiler") solids.push([x0 + 0.6, y, -15.4, x0 + 2.8, y + 4.8, -13.0]);
    if(kind === "engine") solids.push([cx - 1.3, y, -14.6, cx + 1.3, y + 1.6, -12.6]);
    if(kind === "shop") solids.push([x1 - 2.4, y, -13.4, x1 - 0.6, y + 0.9, -12.4]);
    if(kind === "med") solids.push([x0 + 0.5, y, -14.0, x0 + 1.4, y + 0.7, -11.9]);
    if(kind === "armory") back(x0 + 0.1, x1 - 0.1, 0.55, 2.0);
    if(kind === "equip") back(x0 + 0.1, x1 - 0.1, 0.8, 2.2);
    if(kind === "repair") solids.push([x1 - 2.0, y, -14.8, x1 - 0.4, y + 1.0, -12.8]);
    if(kind === "cmd") solids.push([cx - 1.2, y, -13.8, cx + 1.2, y + 0.95, -12.2]);
    if(kind === "radar") solids.push([cx - 0.8, y, -13.8, cx + 0.8, y + 0.9, -12.2]);
    // up61: furniture that was drawn with nothing to bump into (you could stand inside it and the camera saw only flat colour)
    // flagged prop: "drawn": the deck art already draws them, so no block or plinth is added on top
    const drawn = (a, b, d, h) => { back(a, b, d, h); solids[solids.length - 1].prop = "drawn"; };
    // (0.45 deep at most on a back wall with a station on it: a crew member's stand point there is 0.8 m off the wall)
    if(kind === "power") drawn(x0 + 0.2, x0 + 4.0, 0.45, 2.6);                                   // the four power cabinets
    if(kind === "quarters") drawn(x0 + 1.8, x0 + 3.6, 0.45, 2.3);                                // the locker bank
    if(kind === "fuel"){ drawn(x0 + 0.04, x0 + 0.76, 0.8, 2.6); drawn(x0 + 1.74, x0 + 2.46, 0.8, 2.6); }   // the two upright tanks
    if(kind === "heavy") drawn(x0 + 3.2, x0 + 6.2, 0.4, 2.6);                                    // the actuator board on the back wall
    if(kind === "nav") solids.push([cx - 1.1, y, -13.6, cx + 1.1, y + 0.95, -12.4]);
    const spawn = [Math.max(x0 + 0.6, Math.min(x1 - 0.6, dx)), y, -10.8];
    XROOMS.push(room(id, sec, "torso", [x0, y, RZ0, x1, lv.top, RZ1], { name, solids, spawn, sign: name.toUpperCase() }));
    info(id, lv.id, kind, func, icon);
    const hw = Math.min(0.8, (x1 - x0) / 2 - 0.02), dl = Math.max(x0, dx - hw), dr = Math.min(x1, Math.min(7.4, dx + hw));
    XDOORS.push({ id: "dkd_" + id.slice(3), kind: "door", wall: "z", sec, part: "torso", a: "dk_" + lv.id + "C", b: id, box: [dl, y, -10.8, dr, y + 2.4, -8.8], name: name + " door" });
  }
}
// connections to the original rooms
XDOORS.push({ id: "dkd_hipLow", kind: "door", wall: "z", sec: "chest", part: "pelvis", a: "hip", b: "dk_lowerC", box: [-4.5, 35, -7.8, -2.5, 37.4, -4.2], name: "Lower Deck door" });
XDOORS.push({ id: "dkd_hallEng", kind: "door", wall: "z", sec: "reactor", part: "torso", a: "chestLo", b: "dk_engC", box: [-4.5, 42, -7.8, -2.5, 44.4, -5.6], name: "Engineering Deck door" });
XDOORS.push({ id: "dkd_hallCmd", kind: "door", wall: "z", sec: "head", part: "torso", a: "chestUp", b: "dk_cmdC", box: [-4.5, 54, -7.8, -2.5, 56.4, -5.6], name: "Command Deck door" });
// the cargo bay under the hip deck (between the thighs, behind the hip skirt)
XROOMS.push(room("dk_cargo", "chest", "pelvis", [-5.5, 29.0, -5.0, 4.4, 34.0, 5.0], { name: "Cargo Bay", spawn: [0.8, 29.0, 2.6], sign: "CARGO BAY",
  solids: [[-4.3, 29.0, -4.9, -2.4, 30.4, -2.6], [2.6, 29.0, 1.2, 4.3, 30.9, 3.0], [2.8, 29.0, 3.4, 4.3, 29.9, 4.9]] }));
info("dk_cargo", "lower", "cargo", "Supply storage: spare parts for repairs; restocks at the hangar", "▤");

/* ------------------------------------------------------------------ the Dorsal Lift (east end of every corridor) */
export const XELEVS = [
  { id: "dorsal", name: "Dorsal Lift", sec: "chest", part: "torso", x: 8.8, z: -8.3, w: 2.4, d: 2.4, face: "-x", speed: 6,
    stops: LEVELS.map(lv => ({ room: "dk_" + lv.id + "C", y: lv.y, name: lv.name })) }
];
/* ------------------------------------------------------------------ service platforms (west end, along the front wall) */
export const XPLATS = [
  { id: "pkLow", sec: "chest", part: "torso", x: -9.0, z: -7.6, y0: 35, y1: 38.6, a: "dk_lowerC", b: "dk_crewC", yaw: Math.PI, name: "Lower-Crew service lift" },
  { id: "pkCrew", sec: "chest", part: "torso", x: -5.6, z: -7.6, y0: 38.6, y1: 42, a: "dk_crewC", b: "dk_engC", yaw: Math.PI, name: "Crew-Engineering service lift" },
  { id: "pkEng", sec: "reactor", part: "torso", x: -9.0, z: -7.6, y0: 42, y1: 48, a: "dk_engC", b: "dk_opsC", yaw: Math.PI, name: "Engineering-Operations service lift" },
  { id: "pkOps", sec: "head", part: "torso", x: -5.6, z: -7.6, y0: 48, y1: 54, a: "dk_opsC", b: "dk_cmdC", yaw: Math.PI, name: "Operations-Command service lift" },
  { id: "cargoLift", sec: "chest", part: "pelvis", x: -4.7, z: 4.2, y0: 29.0, y1: 35, a: "dk_cargo", b: "hip", yaw: Math.PI, name: "Cargo Bay service lift" }
];

/* ------------------------------------------------------------------ terminals (interact with E). kind -> colossus_int.js */
const P = (id, kind, sec, roomId, at, name, free) => XPANELS.push({ id, kind, sec, room: roomId, at, name, free: !!free });   // free: the furniture is the terminal (no wall panel)
const RB = (x, y) => [x, y, -15.5];   // on the back wall of a pack room
for(const lv of LEVELS) P("dt_" + lv.id, "deckmap", lv.id === "cmd" ? "head" : "chest", "dk_" + lv.id + "C", [2.2, lv.y, -9.2], lv.name + " map terminal");
P("dt_heavy", "actuator", "rleg", "dk_heavy", RB(-1.8 - 3.0, 35), "Leg actuator maintenance");
P("dt_aux", "aux", "reactor", "dk_aux", RB(0.4, 35), "Auxiliary generator");
P("dt_fuel", "coolant", "lleg", "dk_fuel", RB(2.6, 35), "Coolant purge valve");
P("dt_escape", "escape", "chest", "dk_escape", RB(8.6, 35), "Escape pod hatch");
P("dt_bath", "wash", "chest", "dk_bath", RB(-8.7, 38.6), "Washroom");
P("dt_locker", "locker", "chest", "dk_quarters", RB(-4.6, 38.6), "Your locker (paint schemes)");
P("dt_bunk", "rest", "chest", "dk_quarters", [-6.6, 38.6, -13.5], "Bunk · rest", true);
P("dt_sleep", "sleep", "chest", "dk_sleep", [-1.8, 38.6, -13.4], "Bunks · sleep", true);
P("dt_galley", "galley", "chest", "dk_kitchen", [1.5, 38.6, -14.6], "Galley · cook a ration", true);
P("dt_mess", "mess", "chest", "dk_mess", [4.5, 38.6, -11.4], "Mess table · eat a ration", true);
P("dt_lounge", "lounge", "chest", "dk_lounge", RB(7.4, 38.6), "Lounge board · service record, music");
P("dt_boiler", "boiler", "reactor", "dk_boiler", RB(-6.0, 42), "Boiler steam vent");
P("dt_press", "pressure", "reactor", "dk_boiler", [-4.95, 42, -12.0], "Pressure gauges · balance");
P("dt_engine", "engine", "reactor", "dk_engine", RB(-3.6, 42), "Drive train control");
P("dt_power", "powerctl", "reactor", "dk_power", RB(2.9, 42), "Power control board");
P("dt_shop", "workshop", "chest", "dk_shop", RB(6.6, 42), "Workshop repair bench");
P("dt_med", "medbed", "chest", "dk_med", [-8.0, 48, -13.0], "Treatment bed", true);
P("dt_armory", "armory", "chest", "dk_armory", [-3.6, 48, -15.0], "Armory rack", true);
P("dt_drill", "drill", "chest", "dk_train", [-1.2, 48, -10.6], "Combat drill console");
P("dt_equip", "equip", "chest", "dk_equip", [4.8, 48, -14.8], "Repair kit shelf", true);
P("dt_armbay", "armbay", "chest", "dk_repair", RB(7.2, 48), "Arm bay control");
P("dt_mission", "mission", "head", "dk_cmd", [-6.8, 54, -11.4], "Mission table", true);
P("dt_comms", "comms", "head", "dk_comms", RB(-1.5, 54), "Comms console");
P("dt_radar", "radar", "head", "dk_radar", [2.8, 54, -11.4], "Radar scope · long-range scan", true);
P("dt_nav", "nav", "head", "dk_nav", [7.5, 54, -11.6], "Navigation table · plot a course", true);
P("dt_cargo", "cargo", "chest", "dk_cargo", [-4.9, 29.0, 0.0], "Cargo manifest · load supplies");
// in the original rooms: the cockpit's mode selector and diagnostics, the reactor monitor, and lockdown overrides
P("dt_mode", "transform", "head", "head", [-5.1, 62, -2.6], "Frame mode selector");
P("dt_diag", "diag", "head", "head", [5.1, 62, 0.4], "Damage diagnostics");
P("dt_rmon", "reactorMon", "reactor", "chestLo", [-10.3, 42, 1.0], "Reactor monitor");

/* ------------------------------------------------------------------ decks as the map shows them (top to bottom) */
export const DECKS = [
  { id: "cmd", name: "Command Deck", col: "#2ee8c8", rooms: ["head", "dk_cmdC", "dk_cmd", "dk_comms", "dk_radar", "dk_nav"] },
  { id: "ops", name: "Operations Deck", col: "#ff8a6a", rooms: ["dk_opsC", "dk_med", "dk_armory", "dk_train", "dk_equip", "dk_repair"] },
  { id: "eng", name: "Engineering Deck", col: "#7fd4ff", rooms: ["chestLo", "chestUp", "dk_engC", "dk_boiler", "dk_engine", "dk_power", "dk_shop"] },
  { id: "crew", name: "Crew Deck", col: "#8fffb0", rooms: ["dk_crewC", "dk_quarters", "dk_sleep", "dk_kitchen", "dk_mess", "dk_lounge", "dk_bath"] },
  { id: "lower", name: "Lower Deck", col: "#ffb44a", rooms: ["hip", "dk_lowerC", "dk_heavy", "dk_aux", "dk_fuel", "dk_escape", "dk_cargo"] },
  { id: "limbs", name: "Arms & Legs", col: "#c9a24a", rooms: ["lshoulder", "lfore", "rshoulder", "rfore", "lknee", "lfoot", "rknee", "rfoot"] }
];
// the original rooms on the map
info("head", "cmd", "cockpit", "Main Cockpit: pilot, commander and weapons seats, mode selector, diagnostics", "▲");
info("chestLo", "eng", "reactor", "Main Reactor Chamber: reactor operator, power distribution, shutdown, monitor", "☢");
info("chestUp", "eng", "catwalk", "Reactor catwalks: defense operator, blast doors to the shoulders", "⌗");
info("hip", "lower", "hip", "Hip deck: leg control systems, stabilizers, leg lifts", "⊕");
for(const s of ["l", "r"]){ const side = s === "l" ? "Left" : "Right";
  info(s + "shoulder", "limbs", "limb", side + " shoulder joint room", "◢"); info(s + "fore", "limbs", "limb", side + " arm weapon station", "✊");
  info(s + "knee", "limbs", "limb", side + " knee hydraulics", "◣"); info(s + "foot", "limbs", "limb", side + " foot stabilizers and heel hatch", "▾"); }
export const ROOM_DECK = Object.fromEntries(DECKS.flatMap(d => d.rooms.map(r => [r, d.id])));
void lv2y;
