// up148 names config: the ONLY place technique display names, banners, instructor names, places and dialogue live.
// Ricky's explicit override (Dec 2, like up143): the technique display names are the real ones below. Instructor
// names, art and designs are original. Internal ids stay neutral (sphere*, blade*) everywhere else.
export const NAMES = {
  sphere1: "Rasengan", sphere2: "Greater Rasengan", sphere3: "Massive Rasengan",
  blade1: "Chidori", blade2: "Chidori Current", blade3: "Chidori Spear",
};
export const LINE = { sphere: "Rasengan", blade: "Chidori" };
export const BANNER = {
  sphere: "LEGENDARY TECHNIQUE ACQUIRED — RASENGAN",
  blade: "LEGENDARY TECHNIQUE ACQUIRED — CHIDORI",
  evolve: "TECHNIQUE EVOLVED",
};
export const ICONS = { sphere1: "🌀", sphere2: "🌀", sphere3: "🌀", blade1: "⚡", blade2: "⚡", blade3: "⚡" };
export const DESC = {
  sphere1: "A spinning sphere of pure chakra held in the palm. Close range, heavy knockback.",
  sphere2: "A larger, denser sphere that bursts on impact and hits everything around the target.",
  sphere3: "A sphere the size of a boulder, hurled at range. Breaks guards and crowds.",
  blade1: "Lightning chakra gathered in one hand, driven forward in a piercing dash. Stuns.",
  blade2: "The current jumps from the first target to the foes beside it.",
  blade3: "The lightning is shaped into a spear and thrown through a whole line of enemies.",
};
export const STAGE_NAMES = {
  focus: "Concentration", spin: "Rotation (water balloon)", burst: "Output (rubber ball)", shape: "Stabilization",
  affinity: "Lightning affinity", aura: "Aura hold", compress: "Compression precision", duel: "Duel the training opponent",
  sphere2: "Evolution challenge: Greater sphere", sphere3: "Evolution exam: Massive sphere",
  blade2: "Evolution challenge: Current", blade3: "Evolution exam: Spear",
  exam_sphere: "Mastery exam", exam_blade: "Mastery exam",
};
export const STAGE_HOW = {
  ring: "Tap when the ring closes on the core.", dir: "Swipe or press the arrow the water spins toward.",
  rapid: "Tap on every beat to keep the output up.", balance: "Lean left or right as the sphere drifts.",
  hold: "Press the shown key as the aura peaks.", duel: "Strike (S) or Block (B) as your opponent moves.",
};
// original instructors (names, looks and lines are new; nothing is taken from any other work)
export const INSTRUCTORS = {
  sphere: { id: "haruki", name: "Haruki Tsuzumi", role: "Wandering wind hermit", look: "grey travelling cloak, bamboo hat, a cracked jade bead on a cord",
    place: "Mistfall Basin", spots: ["Mistfall Basin spring (water source)", "Old training post rack (balloons and rubber balls)", "Stone Ring exam field"] },
  blade: { id: "kaida", name: "Kaida Hoshimura", role: "Storm-arena keeper", look: "short white hair, scarred forearm wrapped in blue cord, iron sandals",
    place: "Thundercrag Arena", spots: ["Thundercrag lightning arena", "Copper-spire exam ground"] },
};
export const TALK = {
  sphere: {
    first: ["You follow the trail of spinning leaves like you already know what made them.", "Chakra that turns in on itself... few can hold it. Show me you can hold still first."],
    back: ["Back again? Good. The water does not forget, and neither do I.", "Pick up where you left off."],
    deny: ["Not yet. Your chakra is too thin to shape this. Come back stronger."],
    pass: ["That is it. Feel the spin settle.", "Good. One more step."],
    fail: ["It burst in your hand. Again, calmer.", "You rushed it. The sphere obeys patience."],
    done: ["You hold the sphere. It is yours now. Use it, and it will grow with you."],
  },
  blade: {
    first: ["The air crackles around you. You came looking for the storm, then.", "Lightning answers speed. Show me your hands are faster than your fear."],
    back: ["You came back. The arena remembers your footprints.", "Your current is waiting."],
    deny: ["Too slow. The current would tear your arm apart. Train and return."],
    pass: ["Sharp. Again.", "There, the chirp of it. Keep it."],
    fail: ["It scattered. Narrow it.", "You flinched. Lightning punishes flinching."],
    done: ["That sound is yours now. Run with it."],
  },
};
// mysterious notifications: never name the technique before it is found
export const MYSTERY = ["✦ A strange chakra trace lingers here...", "✦ You feel something watching your training.", "✦ An old mark on the stone hums for a moment.", "✦ A scrap of a scroll, half burnt. Something about a hidden technique."];
export const RUMORS = [
  "Travellers whisper of a light that spins without wind near the misty springs.",
  "A trader swears he heard birds chirping inside a thunderstorm.",
  "Someone saw a hermit in a bamboo hat popping water balloons by hand.",
  "They say the old arena still sparks at night, though no one trains there.",
  "A child found a rubber ball with a hole torn clean through it.",
  "An intel report mentions an unknown technique that cuts through stone.",
];
export const ROUTE_NAMES = { scroll: "Hidden scroll", wander: "Wandering instructor", intel: "Village intel report", special: "A special encounter" };
export const STAT_NAMES = { level: "Level", chk: "Chakra", agi: "Agility", str: "Strength", vit: "Vitality", missions: "Missions done", kills: "Enemies defeated", bossKills: "Bosses defeated", mastery: "Mastery", trial: "Challenge passed" };
export const RARITY = { name: "Legendary", color: "#ffb547" };
export const UI = { button: "✦ Legends", title: "Legendary Techniques", unknown: "Undiscovered technique", hint: "Follow the clues. Some techniques are only whispered about." };
