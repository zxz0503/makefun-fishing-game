// The bay's catalogue: every fish that swims in Lantern Bay, the three
// spots you can cast from, and the tackle the shop sells. Pure data plus
// small lookups; nothing here draws or simulates.

/**
 * A species of fish.
 * depth: preferred band as a fraction of the water column (0 surface, 1 floor).
 * hours: [from, to] in game-clock hours when it feeds hardest.
 * spots: spot ids where it can be caught at all.
 * fight: how hard it pulls during the reel-in (0 gentle, 1 brutal).
 * price: coins per kilogram at the shop counter.
 */
export const SPECIES = [
  {
    id: "sprat", name: "Silver Sprat", latin: "Clupea parva",
    body: "#c8d8dc", belly: "#eef4f2", fin: "#8fb4ba", stripe: null,
    length: 0.55, depth: [0.08, 0.3], hours: [5, 20], spots: ["pier", "reef"],
    rarity: 0.30, fight: 0.12, price: 14, kg: [0.1, 0.4],
    note: "Bait-shop staple. Schools glitter like spilled coins.",
  },
  {
    id: "perch", name: "Ember Perch", latin: "Perca favilla",
    body: "#d98a4b", belly: "#f4cf9e", fin: "#b4552d", stripe: "#7a3b22",
    length: 0.8, depth: [0.2, 0.5], hours: [6, 19], spots: ["pier", "reef"],
    rarity: 0.20, fight: 0.3, price: 34, kg: [0.3, 1.1],
    note: "Orange as a coal at dusk. Fights above its weight.",
  },
  {
    id: "mullet", name: "Grey Mullet", latin: "Mugil cinereus",
    body: "#93a7ad", belly: "#dfe7e4", fin: "#6d838c", stripe: "#5f757f",
    length: 0.95, depth: [0.1, 0.4], hours: [7, 18], spots: ["pier", "reef", "deep"],
    rarity: 0.14, fight: 0.38, price: 42, kg: [0.5, 1.8],
    note: "Nose-down grazer, suspicious of anything shiny.",
  },
  {
    id: "bream", name: "Lantern Bream", latin: "Abramis lucerna",
    body: "#c9a86a", belly: "#f0dfae", fin: "#a37f42", stripe: null,
    length: 0.9, depth: [0.35, 0.65], hours: [17, 23], spots: ["pier", "reef"],
    rarity: 0.11, fight: 0.42, price: 68, kg: [0.6, 2.2],
    note: "Rises when the pier lanterns are lit. The bay's namesake.",
  },
  {
    id: "pike", name: "Reed Pike", latin: "Esox harundo",
    body: "#6f8f5a", belly: "#d9e2bd", fin: "#4c6b3e", stripe: "#e4ecca",
    length: 1.35, depth: [0.25, 0.55], hours: [5, 11], spots: ["reef"],
    rarity: 0.08, fight: 0.62, price: 95, kg: [1.2, 4.5],
    note: "A green torpedo. Give it slack on the first run or lose it.",
  },
  {
    id: "grouper", name: "Copper Grouper", latin: "Epinephelus cuprum",
    body: "#a05c43", belly: "#d9a583", fin: "#7c4230", stripe: "#5f3122",
    length: 1.15, depth: [0.6, 0.95], hours: [8, 20], spots: ["reef", "deep"],
    rarity: 0.06, fight: 0.7, price: 140, kg: [1.5, 5.5],
    note: "Lives in the rocks and argues about leaving.",
  },
  {
    id: "eel", name: "Glass Eel", latin: "Anguilla vitrea",
    body: "#b9cdd6", belly: "#e8f2f4", fin: "#8fb0bc", stripe: null,
    length: 1.25, depth: [0.7, 1.0], hours: [19, 24], spots: ["deep"],
    rarity: 0.045, fight: 0.55, price: 210, kg: [0.4, 1.4],
    note: "Nearly transparent, entirely stubborn. Night water only.",
  },
  {
    id: "koi", name: "Moon Koi", latin: "Cyprinus luna",
    body: "#f2ede2", belly: "#ffffff", fin: "#d8cfc0", stripe: "#c84b3a",
    length: 1.05, depth: [0.15, 0.45], hours: [18, 22], spots: ["pier"],
    rarity: 0.035, fight: 0.5, price: 320, kg: [0.8, 2.6],
    note: "An escapee from somebody's garden pond. Worth a fortune, feels wrong.",
  },
  {
    id: "tuna", name: "Bluefin Runner", latin: "Thunnus cursus",
    body: "#3d6b96", belly: "#cfdde6", fin: "#2a4e70", stripe: "#e8c85a",
    length: 1.6, depth: [0.3, 0.7], hours: [9, 16], spots: ["deep"],
    rarity: 0.025, fight: 0.9, price: 260, kg: [4, 14],
    note: "Midday, deep water, and a line you trust. Or don't.",
  },
  {
    id: "leviathan", name: "The Old Lantern", latin: "—",
    body: "#546e7e", belly: "#93a9b4", fin: "#3c5464", stripe: "#ffd98a",
    length: 2.1, depth: [0.55, 0.9], hours: [20, 24], spots: ["deep"],
    rarity: 0.008, fight: 1.0, price: 900, kg: [9, 22],
    note: "Every pier has one story. This is Lantern Bay's.",
  },
];

export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

/** The three places to stand. castRange caps how far a perfect cast lands. */
export const SPOTS = [
  {
    id: "pier", name: "Lantern Pier", key: "1",
    blurb: "Shallow, friendly, close to the kettle.",
    water: ["#2e7d96", "#174a63", "#0c2c40"],
    floorY: 0.92, castRange: 0.62, depthLabel: "2–6 m",
  },
  {
    id: "reef", name: "Kelp Reef", key: "2",
    blurb: "Weed beds and ambush artists.",
    water: ["#2a7a7c", "#14524f", "#082f33"],
    floorY: 0.97, castRange: 0.8, depthLabel: "5–14 m",
  },
  {
    id: "deep", name: "The Deep Drop", key: "3",
    blurb: "The shelf falls away. So do fortunes.",
    water: ["#27567e", "#123a5c", "#071f36"],
    floorY: 1.04, castRange: 1.0, depthLabel: "15–40 m",
  },
];

export const SPOT_BY_ID = Object.fromEntries(SPOTS.map((s) => [s.id, s]));

/** Tackle upgrades. Each track is bought level by level at day's end. */
export const TACKLE = [
  {
    id: "rod", name: "Rod", icon: "rod",
    levels: [
      { name: "Bamboo pole", cost: 0, power: 1.0, blurb: "Grandfather's. It creaks with wisdom." },
      { name: "Split-cane rod", cost: 120, power: 1.18, blurb: "Casts farther, lands softer." },
      { name: "Carbon wand", cost: 340, power: 1.38, blurb: "Feather-light, casts like a rumour." },
      { name: "Tournament blank", cost: 800, power: 1.6, blurb: "The deep drop is yours." },
    ],
  },
  {
    id: "line", name: "Line", icon: "line",
    levels: [
      { name: "Twine, honestly", cost: 0, strength: 1.0, blurb: "Snaps if you look at it sternly." },
      { name: "Braided silk", cost: 100, strength: 1.25, blurb: "Forgives one bad surge." },
      { name: "Fluoro leader", cost: 300, strength: 1.55, blurb: "Nearly invisible, nearly unbreakable." },
      { name: "Harbour cable", cost: 720, strength: 1.9, blurb: "Moor a dinghy with it." },
    ],
  },
  {
    id: "lure", name: "Lure", icon: "lure",
    levels: [
      { name: "Bread ball", cost: 0, charm: 1.0, blurb: "The ducks approve." },
      { name: "Brass spinner", cost: 90, charm: 1.3, blurb: "Flashes like a falling coin." },
      { name: "Glow shrimp", cost: 260, charm: 1.65, blurb: "Dusk and night fish can't resist." },
      { name: "Lantern jig", cost: 640, charm: 2.1, blurb: "A tiny lamp the deep ones follow home." },
    ],
  },
];

export const TACKLE_BY_ID = Object.fromEntries(TACKLE.map((t) => [t.id, t]));

/** Sky palettes keyed by game-clock hour; interpolated in the renderer. */
export const SKY_STOPS = [
  { hour: 5, top: "#2c3e63", mid: "#7d6a8a", low: "#e8a37c", sun: "#ffb37c", sunY: 0.92, dark: 0.35 },
  { hour: 7, top: "#4a86b8", mid: "#9fc6d8", low: "#f6d9a8", sun: "#ffd98a", sunY: 0.55, dark: 0.08 },
  { hour: 12, top: "#3f8fc4", mid: "#a8d4e4", low: "#eaf3e8", sun: "#fff3c4", sunY: 0.16, dark: 0 },
  { hour: 16, top: "#4a7fb2", mid: "#b5c9cf", low: "#f2d5a0", sun: "#ffe3a1", sunY: 0.42, dark: 0.05 },
  { hour: 19, top: "#3a4a7d", mid: "#a86a7d", low: "#f2996b", sun: "#ff9e64", sunY: 0.88, dark: 0.22 },
  { hour: 21, top: "#16233f", mid: "#2c3e5e", low: "#5e5a78", sun: "#e8ecf4", sunY: 0.3, dark: 0.55 },
  { hour: 24, top: "#0d1830", mid: "#1d2c48", low: "#3a4460", sun: "#e8ecf4", sunY: 0.18, dark: 0.7 },
];

/** How eagerly a species feeds at a given hour and spot (0 = never). */
export function appetite(species, spotId, hour) {
  if (!species.spots.includes(spotId)) return 0;
  const [from, to] = species.hours;
  const inHours = hour >= from && hour <= to;
  const edge = Math.min(Math.abs(hour - from), Math.abs(hour - to));
  const timeFactor = inHours ? 1 : Math.max(0.04, 0.3 - edge * 0.08);
  return species.rarity * timeFactor;
}

/** Pick a species weighted by appetite; rng is a () => [0,1) function. */
export function rollSpecies(spotId, hour, rng) {
  let total = 0;
  const weights = SPECIES.map((s) => {
    const w = appetite(s, spotId, hour);
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

/** A caught fish's weight, skewed small with the odd heavyweight. */
export function rollWeight(species, rng) {
  const [lo, hi] = species.kg;
  const skew = Math.pow(rng(), 1.6);
  return Math.round((lo + (hi - lo) * skew) * 10) / 10;
}

export function fishValue(species, kg) {
  return Math.max(2, Math.round(species.price * kg));
}
