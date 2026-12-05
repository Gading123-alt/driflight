// Star system generation: one seeded system at a time — a star, its planets on slow orbits, a
// belt of mineable asteroids, the Anchor station where ore becomes fuel, and (once the quota is
// met) the rift gate out. Every name is assembled from syllables, every layout from the seed, so
// a system is the same on every visit and no two systems are alike.
import { CAMPAIGN, FIELD, LOG_PANEL, NAME_PARTS, PLANET_TYPES } from './config.js';

/** The right edge of the star map: where the survey log panel begins. */
const LOG_FREE_RIGHT = LOG_PANEL.x;

const TYPE_KEYS = Object.keys(PLANET_TYPES);

/** The star names the survey charts the Reach by; chosen by seed, one per system. */
const STAR_NAMES = ['Vesper', 'Caldera', 'Ostara', 'Meridian', 'Halcyon', 'Tessell', 'Umbra', 'Solace'];
const SYSTEM_EPITHETS = ['Reach', 'Shoal', 'Verge', 'Expanse', 'Drift', 'Marches'];

function planetName(rng, used) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const name = rng.pick(NAME_PARTS.head) + rng.pick(NAME_PARTS.tail);
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  return `Vey-${used.size}`;
}

/**
 * Build the system with the given index (0-based) from the expedition's random source.
 * Returns plain data; world.js owns everything that moves or changes.
 */
export function generateSystem(rng, systemIndex) {
  const star = {
    name: rng.pick(STAR_NAMES),
    x: rng.range(380, 460),
    y: rng.range(320, 390),
    radius: rng.range(30, 40),
    hue: rng.pick(['#ffd98a', '#ffb35c', '#fff3c4', '#ff9d76']),
  };
  const epithet = rng.pick(SYSTEM_EPITHETS);
  let planetCount = 6 + systemIndex + rng.int(0, 1); // later systems are wider and richer
  const used = new Set();
  const planets = [];
  const firstOrbit = 105;
  // How far the outermost orbit can reach without a planet (or its label) leaving the chart:
  // the tighter of the horizontal room and the squashed vertical room, less a planet's width.
  const reachX = Math.min(star.x, LOG_FREE_RIGHT - star.x) - 48;
  const reachY = (Math.min(star.y, FIELD.height - star.y) - 48) / 0.92;
  const reach = Math.min(reachX, reachY);
  let orbitStep = (reach - firstOrbit) / Math.max(1, planetCount - 1);
  while (orbitStep < 34 && planetCount > 5) {
    planetCount -= 1;
    orbitStep = (reach - firstOrbit) / Math.max(1, planetCount - 1);
  }
  for (let i = 0; i < planetCount; i += 1) {
    const type = TYPE_KEYS[Math.floor(rng.random() * TYPE_KEYS.length)];
    const orbit = firstOrbit + i * orbitStep + rng.range(-6, 6);
    planets.push({
      id: i,
      name: planetName(rng, used),
      type,
      orbit,
      angle: rng.range(0, Math.PI * 2),
      orbitSpeed: (rng.range(0.008, 0.02) * (rng.chance(0.25) ? -1 : 1)) / (1 + i * 0.22),
      radius: rng.range(14, 22),
      rings: type !== 'ocean' && rng.chance(0.3),
      moons: rng.int(0, 2),
      x: 0,
      y: 0,
      scanned: false,
      surveyed: false,
      discovery: null,
    });
  }
  // The Anchor station keeps a wide, safe berth in a corner away from the star.
  const corners = [
    { x: 92, y: 96 },
    { x: 892, y: 96 },
    { x: 92, y: 624 },
    { x: 892, y: 624 },
  ];
  const station = { ...corners[rng.int(0, 3)], radius: 30, angle: 0 };
  // The asteroid belt: two arcs of rock on wide orbits, each rock mineable a few times.
  const asteroids = [];
  const beltCount = 16 + systemIndex * 3;
  for (let i = 0; i < beltCount; i += 1) {
    const arc = rng.chance(0.5) ? 0 : Math.PI;
    const angle = arc + rng.range(-0.7, 0.7) + (i / beltCount) * 1.4;
    const orbit = rng.range(215, 265) + systemIndex * 12;
    asteroids.push({
      orbit,
      angle,
      orbitSpeed: 0.011,
      radius: rng.range(6, 12),
      spin: rng.range(0, Math.PI * 2),
      ore: rng.int(2, 5),
      x: 0,
      y: 0,
    });
  }
  // The rift gate holds the top centre of the chart, clear of every station berth.
  const gate = { x: 484, y: 84, radius: 24, open: false };
  return {
    index: systemIndex,
    name: `${star.name} ${epithet}`,
    star,
    planets,
    asteroids,
    station,
    gate,
    quota: CAMPAIGN.quota[Math.min(systemIndex, CAMPAIGN.quota.length - 1)],
  };
}

/** Place every orbiting body for time t (seconds since the system was entered). */
export function layoutSystem(system, t) {
  const { star } = system;
  for (const planet of system.planets) {
    const a = planet.angle + planet.orbitSpeed * t;
    planet.x = star.x + Math.cos(a) * planet.orbit;
    planet.y = star.y + Math.sin(a) * planet.orbit * 0.92;
  }
  for (const rock of system.asteroids) {
    const a = rock.angle + rock.orbitSpeed * t;
    rock.x = star.x + Math.cos(a) * rock.orbit;
    rock.y = star.y + Math.sin(a) * rock.orbit * 0.92;
  }
  system.station.angle = t * 0.15;
}
