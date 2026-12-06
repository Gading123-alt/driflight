// Every tuning number, colour and word list for Driflight in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on the
// screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The right-hand strip the survey log panel occupies; the star map lives to its left. */
export const LOG_PANEL = { x: 984, width: 296 };

export const SHIP = {
  radius: 11,
  thrust: 150, // px per second squared, main engine
  boostMultiplier: 2.1,
  turnRate: 3.4, // radians per second
  maxSpeed: 340,
  fuelBurn: 1.15, // fuel per second of main thrust
  boostBurn: 3.1,
  rcsBurn: 0.12, // fuel per second of turning
};

/** What a fresh expedition starts with, and the tanks' sizes. */
export const STORES = {
  fuelStart: 100,
  fuelMax: 100,
  hullStart: 100,
  hullMax: 100,
  orePerFuel: 0.25, // ore charged per unit of fuel at the Anchor (4 fuel per ore)
  orePerHull: 0.2, // ore charged per point of hull repaired
};

export const SURVEY = {
  scanRange: 150, // press E inside this range to scan a planet
  scanFuelCost: 1,
  surveyRange: 64, // hold inside this range to survey
  surveySeconds: 2.2,
  mineRange: 46,
  mineSecondsPerOre: 0.55,
  dockRange: 58,
};

/** The Grand Survey: systems to complete, and the survey-data quota in each. */
export const CAMPAIGN = {
  systems: 3,
  quota: [55, 75, 95], // data needed per system, by index
  gateFuelCost: 12, // paid at the rift gate to jump to the next system
};

/** Planet kinds: how they look, what a survey tends to find, and how far out they live. */
export const PLANET_TYPES = {
  ember: { label: 'Ember World', near: '#ff9a5c', far: '#7a2d16', band: '#e56b3d', data: [14, 22], ore: [0, 3] },
  ocean: { label: 'Ocean World', near: '#7fd4ff', far: '#123f6e', band: '#3f9fd8', data: [12, 20], ore: [0, 2] },
  verdant: { label: 'Verdant World', near: '#9fe870', far: '#1d4d2a', band: '#57b25e', data: [13, 21], ore: [1, 4] },
  frost: { label: 'Frost World', near: '#eaf6ff', far: '#5d7ea6', band: '#bcd8f2', data: [11, 18], ore: [2, 5] },
  barren: { label: 'Barren World', near: '#d8c49a', far: '#5e4c2e', band: '#a98f5f', data: [9, 15], ore: [3, 7] },
  crystal: { label: 'Crystal World', near: '#e3b8ff', far: '#472a6e', band: '#a678e8', data: [16, 24], ore: [2, 6] },
  gasgiant: { label: 'Gas Giant', near: '#ffe3ae', far: '#8a4b1f', band: '#d89a4e', data: [10, 16], ore: [0, 1], radius: [27, 36] },
  rogue: { label: 'Rogue World', near: '#5d6f8c', far: '#0c1220', band: '#33455e', data: [18, 26], ore: [1, 3], radius: [12, 17] },
  shard: { label: 'Shard World', near: '#b8f2e4', far: '#1d4d44', band: '#4fae97', data: [12, 19], ore: [4, 8], radius: [13, 19] },
};

/**
 * Drifting sites that are not planets: two ride every system, and a survey of one pays in
 * salvage, fuel or a chart of the whole system. `weight` steers how often a kind is drawn.
 */
export const ANOMALY_TYPES = {
  derelict: { label: 'Derelict Hulk', weight: 3 },
  comet: { label: 'Long-Period Comet', weight: 3 },
  beacon: { label: 'Listening Beacon', weight: 2 },
};

/** The names the Reach gives its wrecks, comets and beacons; worldgen deals two per system. */
export const ANOMALY_NAMES = {
  derelict: ['The Hollow Saint', 'The Ninth Passenger', 'Widow of the Reach', 'The Cartographer\'s Error'],
  comet: ['Comet Veyra', 'Comet Long Goodbye', 'Comet Ashfall', 'Comet Second Thoughts'],
  beacon: ['The Listening Post', 'Beacon Unanswering', 'The Quiet Bell', 'Beacon Last Word'],
};

/** Cargo goods a survey can crate; the Anchor buys every unit at these ore prices. */
export const TRADE_GOODS = {
  'Prism Lenses': 6,
  'Choir Recordings': 5,
  'Ice Relics': 4,
  'Hulk Salvage': 5,
};

/** Ship upgrades sold at the Anchor for ore; bought with the number keys while docked. */
export const UPGRADES = [
  { id: 'tanks', name: 'Deep Tanks', cost: 14, blurb: '+40 fuel capacity' },
  { id: 'plating', name: 'Ablative Plating', cost: 14, blurb: '+40 hull, fitted whole' },
  { id: 'array', name: 'Long-Baseline Array', cost: 16, blurb: 'surveys 45% faster, +2 data a survey' },
  { id: 'laser', name: 'Mining Laser', cost: 10, blurb: 'mines ore twice as fast' },
];

/** Original two-part planet names, assembled from these syllables by the seeded random source. */
export const NAME_PARTS = {
  head: ['Ves', 'Tha', 'Ond', 'Kel', 'Mir', 'Zor', 'Anh', 'Bel', 'Cor', 'Dra', 'Es', 'Fal', 'Gor', 'Hel', 'Ist', 'Jun', 'Kar', 'Lor', 'Nym', 'Ost', 'Pel', 'Rhu', 'Sel', 'Tor', 'Ul', 'Vey', 'Wyn', 'Xal', 'Yor', 'Zel'],
  tail: ['ara', 'eth', 'ion', 'ora', 'une', 'ath', 'essa', 'imir', 'ond', 'ara', 'il', 'ome', 'ara', 'ys', 'ek', 'ova', 'un', 'is'],
};

/** What a survey can find, per planet kind: a title, a log line, and the stores it changes. */
export const DISCOVERIES = {
  ember: [
    { title: 'Glass Rivers', text: 'Rivers of black glass still run warm under the ash. The Lantern maps their course.', data: 4, ore: 0, fuel: 0, hull: 0 },
    { title: 'A Buried Bell', text: 'Something vast and bronze sleeps in the caldera. It does not ring. The crew does not ask it to.', data: 6, ore: 0, fuel: 0, hull: 0 },
    { title: 'Cinder Bloom', text: 'Flowers of spun carbon open only in the heat shimmer. Samples taken, gloves singed.', data: 3, ore: 1, fuel: 0, hull: 0 },
  ],
  ocean: [
    { title: 'The Choir Deep', text: 'Hydrophones hear slow chords rising from the trench. No source, no repeat, no explanation. The recording is crated for the Anchor\'s buyers.', data: 6, ore: 0, fuel: 0, hull: 0, good: ['Choir Recordings', 1] },
    { title: 'Tide Gardens', text: 'Coral terraces turn with the twin tides, farming the light. Brine samples secured.', data: 4, ore: 1, fuel: 0, hull: 0 },
    { title: 'A Calm That Charts Itself', text: 'The swell spells the coastline over and over. Navigation buys a copy.', data: 3, ore: 0, fuel: 0, hull: 0 },
  ],
  verdant: [
    { title: 'Walking Wood', text: 'The forest relocates at night, politely, a few metres at a time. Fences are useless. Notes taken.', data: 5, ore: 0, fuel: 0, hull: 0 },
    { title: 'Pollen Auroras', text: 'Spore clouds catch the starlight and burn green above the canopy. Filters on, wonder intact.', data: 4, ore: 1, fuel: 0, hull: 0 },
    { title: 'The Listening Grove', text: 'One grove repeats every sound made near it, a day later, perfectly. The crew waves. It waves back.', data: 6, ore: 0, fuel: 0, hull: 0 },
  ],
  frost: [
    { title: 'Hydrogen Snows', text: 'Fresh hydrogen snow over the poles: skimmers harvest fuel straight from the drifts.', data: 2, ore: 0, fuel: 14, hull: 0 },
    { title: 'A Frozen Fleet', text: 'Ships of ice, grown not built, stand in formation under the sheet. Nobody files a claim. Two relics are cut free for the hold.', data: 6, ore: 0, fuel: 0, hull: 0, good: ['Ice Relics', 2] },
    { title: 'Singing Ice', text: 'The sheet hums at 40 hertz when the wind crosses it. Recorded for the long nights.', data: 3, ore: 2, fuel: 0, hull: 0 },
  ],
  barren: [
    { title: 'The Ore Veil', text: 'A dusting of metal-rich regolith covers the north plain. Scoops come back heavy.', data: 2, ore: 4, fuel: 0, hull: 0 },
    { title: 'Marker Stones', text: 'Nine cairns in a perfect line, older than the dust around them. A tenth is missing. A tenth is expected.', data: 6, ore: 0, fuel: 0, hull: 0 },
    { title: 'A Dry Sea', text: 'Salt flats in the shape of a shoreline. Something here remembers water.', data: 3, ore: 2, fuel: 0, hull: 0 },
  ],
  crystal: [
    { title: 'The Tuning Forest', text: 'Crystal spires ring when the solar wind rises. The whole valley is an instrument at rest.', data: 6, ore: 1, fuel: 0, hull: 0 },
    { title: 'Prism Hearts', text: 'Dense prism cores, worth more as lenses than as ballast. Two are crated with care.', data: 3, ore: 2, fuel: 0, hull: 0, good: ['Prism Lenses', 2] },
    { title: 'A Star in Amber', text: 'One spire holds a trapped flare, still burning, very slowly. It is left exactly where it is.', data: 5, ore: 0, fuel: 0, hull: 0 },
  ],
  gasgiant: [
    { title: 'Skim Harvest', text: 'The Lantern skims the cream bands at hypersonic height and comes away with her tanks singing.', data: 2, ore: 0, fuel: 16, hull: 0 },
    { title: 'Storm Scripture', text: 'A storm the size of a continent has turned in the same place for three hundred years. Its lightning writes and erases the same sentence.', data: 6, ore: 0, fuel: 0, hull: 0 },
    { title: 'The Amber Deep', text: 'Down where the pressure makes weather out of light, something vast moves against the current. The survey does not follow.', data: 5, ore: 0, fuel: 0, hull: 0 },
  ],
  rogue: [
    { title: 'The Cold Archive', text: 'A world with no sun keeps its records in ice: strata of a billion winters, unopened. The Lantern reads the first page.', data: 8, ore: 0, fuel: 0, hull: 0 },
    { title: 'Cities in the Dark', text: 'Dead cities glitter under the ice, lit by their own slow geology. One relic is brought up, ticking faintly.', data: 7, ore: 0, fuel: 0, hull: 0, good: ['Ice Relics', 1] },
    { title: 'A Light Left On', text: 'One window, on a whole dark world, is still lit. The survey knocks. Nothing answers. The light stays on.', data: 5, ore: 0, fuel: 0, hull: 0 },
  ],
  shard: [
    { title: 'Vein Lightning', text: 'The fracture veins carry whole weather systems of static. Scoops come back heavy and humming.', data: 2, ore: 6, fuel: 0, hull: 0 },
    { title: 'The Broken Crown', text: 'The world wears its own fragments as a crown of orbiting shards. Whatever broke it aimed well.', data: 5, ore: 3, fuel: 0, hull: 0 },
    { title: 'Shardsong', text: 'The shards ring against each other in the solar wind, a slow percussion. One true shard is crated as a lens blank.', data: 4, ore: 0, fuel: 0, hull: 0, good: ['Prism Lenses', 1] },
  ],
  hazard: [
    { title: 'A Sudden Storm', text: 'The survey run crosses a charged storm band. The Lantern rides it out, scorched and wiser.', data: 2, ore: 0, fuel: 0, hull: -12 },
    { title: 'Gravel Squall', text: 'A squall of fine gravel sandblasts the bow plates. The log notes the sound: rain, backwards.', data: 2, ore: 0, fuel: 0, hull: -8 },
  ],
};

/** What a survey of a drifting site can find, per anomaly kind. `reveal` scans the whole system. */
export const ANOMALY_DISCOVERIES = {
  derelict: [
    { title: 'Hulk Salvage', text: 'The hulk\'s hold is cold but honest: machine salvage, crated and stamped for the Anchor.', data: 3, ore: 3, fuel: 0, hull: 0, good: ['Hulk Salvage', 2] },
    { title: 'The Ninth Passenger', text: 'The manifest lists nine souls. The bunks hold eight sleepers, all dreaming the same dream, all smiling. The Lantern backs away slowly.', data: 7, ore: 0, fuel: 0, hull: 0 },
    { title: 'Cold Stores', text: 'Her stores froze a century ago and kept: reaction mass and rations, still sealed, still good.', data: 2, ore: 2, fuel: 8, hull: 0 },
  ],
  comet: [
    { title: 'Volatile Ice', text: 'The Lantern rides the tail and skims volatile ice straight into the tanks. The comet does not mind. The comet is leaving.', data: 2, ore: 0, fuel: 18, hull: 0 },
    { title: 'The Long Goodbye', text: 'Etched on the nucleus in nine dead languages, the same sentence: we were here, it was beautiful, we are not sorry.', data: 6, ore: 0, fuel: 0, hull: 0 },
    { title: 'Tail Relics', text: 'The tail sheds antiques: ice older than the star it orbits, crated before it can sublimate away.', data: 4, ore: 0, fuel: 0, hull: 0, good: ['Ice Relics', 1] },
  ],
  beacon: [
    { title: 'The Beacon Answers', text: 'The beacon wakes, takes the Lantern\'s hail, and pours its whole chart of the system into the log. Every world stands scanned.', data: 5, ore: 0, fuel: 0, hull: 0, reveal: true },
    { title: 'A Message in the Static', text: 'Between the beacon\'s pulses, a second signal rides: coordinates, a date, and one word the translator refuses to render.', data: 7, ore: 0, fuel: 0, hull: 0 },
    { title: 'Dead Air', text: 'The beacon has been broadcasting a mayday for two hundred years, to a rescue that came and went. The survey logs it answered at last.', data: 4, ore: 0, fuel: 0, hull: 0 },
  ],
};

/** Lines the log opens with, and the flavour lines a plain scan reports per planet kind. */
export const SCAN_HINTS = {
  ember: 'Scan: rivers of glass, heat shimmer, a calm caldera.',
  ocean: 'Scan: one world-ocean, slow chords on the hydrophone band.',
  verdant: 'Scan: dense canopy, spore drift, clearings that move.',
  frost: 'Scan: hydrogen snows, sheet ice, a low steady hum.',
  barren: 'Scan: metal-rich dust, old shorelines, nine cairns.',
  crystal: 'Scan: spire fields, prism cores, a valley tuned to the wind.',
  gasgiant: 'Scan: banded storms, shepherd moons, a harvest in the skimming lanes.',
  rogue: 'Scan: no star to steer by. Ice, old cities, one light left on.',
  shard: 'Scan: a world in pieces, veins of static, ore in every fracture.',
};

/** What a plain scan reports when it first answers on a drifting site, per anomaly kind. */
export const ANOMALY_SCAN_HINTS = {
  derelict: 'Scan: a dead ship, cold a century, her hold sealed and her beacon dark.',
  comet: 'Scan: a nucleus of ancient ice, shedding a tail a million kilometres long.',
  beacon: 'Scan: a beacon still broadcasting on a band nobody has used in two hundred years.',
};

export const PALETTE = {
  space: '#05070f',
  panel: 'rgba(10, 16, 30, 0.88)',
  panelEdge: '#2c4a6e',
  text: '#e8f1ff',
  muted: '#8fa8c8',
  accent: '#6ee7ff',
  good: '#7dffb0',
  warn: '#ffd166',
  bad: '#ff7a7a',
  ore: '#ffc46b',
  data: '#6ee7ff',
  fuel: '#ffb35c',
};

export const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

/** Where the best expedition score is kept between visits (this browser only). */
export const BEST_KEY = 'driflight.best';
