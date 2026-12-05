// The expedition simulation: the ship's drift and thrust, the scan that answers and the survey
// that lands, mining, docking at the Anchor, the rift gate, and the two ways an expedition ends —
// the Grand Survey completed, or the Lantern drifting silent with empty tanks. Pure rules, no
// drawing: render.js paints what is here, main.js feeds it input.
import { CAMPAIGN, DISCOVERIES, PLANET_TYPES, SCAN_HINTS, SHIP, STORES, SURVEY } from './config.js';
import { generateSystem, layoutSystem } from './worldgen.js';

export const EVENT_SCAN = 1;
export const EVENT_SURVEY = 2;
export const EVENT_MINE = 4;
export const EVENT_DOCK = 8;
export const EVENT_GATE = 16;
export const EVENT_HURT = 32;
export const EVENT_WIN = 64;
export const EVENT_STRANDED = 128;

/** What the ship can be doing with the action key, decided by what is in range. */
export const CONTEXT_NONE = 'none';
export const CONTEXT_SCAN = 'scan';
export const CONTEXT_SURVEY = 'survey';
export const CONTEXT_MINE = 'mine';
export const CONTEXT_DOCK = 'dock';
export const CONTEXT_GATE = 'gate';

const MAP = { left: 24, right: 960, top: 56, bottom: 696 };

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createWorld(rng) {
  const state = {
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, boosting: false },
    fuel: STORES.fuelStart,
    hull: STORES.hullStart,
    ore: 0,
    data: 0,
    systemData: 0,
    score: 0,
    time: 0,
    systemTime: 0,
    system: null,
    systemNumber: 1,
    context: CONTEXT_NONE,
    contextBody: null,
    surveyProgress: 0,
    mineProgress: 0,
    banner: null, // the discovery card on show: { title, text, gains, until }
    log: [],
    discoveries: 0,
    over: false,
    won: false,
    endReason: '',
  };

  function log(text, kind = 'info') {
    state.log.unshift({ text, kind, at: state.time });
    if (state.log.length > 40) state.log.length = 40;
  }

  function enterSystem(index, keepStores) {
    state.system = generateSystem(rng, index);
    state.systemTime = 0;
    state.systemData = 0;
    layoutSystem(state.system, 0);
    const { station } = state.system;
    state.ship.x = station.x + station.radius + 26;
    state.ship.y = station.y;
    state.ship.vx = 0;
    state.ship.vy = 12;
    state.ship.angle = Math.PI / 2;
    if (!keepStores) {
      state.fuel = STORES.fuelStart;
      state.hull = STORES.hullStart;
      state.ore = 0;
      state.data = 0;
    }
    log(`Entered the ${state.system.name}. Quota: ${state.system.quota} data.`, 'system');
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.discoveries = 0;
    state.systemNumber = 1;
    state.over = false;
    state.won = false;
    state.endReason = '';
    state.banner = null;
    state.log = [];
    enterSystem(0, false);
    log('The Lantern leaves the Anchor. The Reach is unmapped and the tanks are full.', 'system');
  }

  /** The planet or rock the action key would work on right now, and what it would do. */
  function senseContext() {
    const ship = state.ship;
    let best = null;
    let bestDist = Infinity;
    for (const planet of state.system.planets) {
      const d = distance(ship, planet) - planet.radius;
      if (d < bestDist) {
        bestDist = d;
        best = planet;
      }
    }
    state.contextBody = null;
    state.context = CONTEXT_NONE;
    // The gate first: a ship sitting on the open gate means to jump, whatever drifts nearby.
    if (state.system.gate.open && distance(ship, state.system.gate) <= state.system.gate.radius + 26) {
      state.context = CONTEXT_GATE;
      state.contextBody = state.system.gate;
      return;
    }
    if (best && !best.scanned && bestDist <= SURVEY.scanRange) {
      state.context = CONTEXT_SCAN;
      state.contextBody = best;
      return;
    }
    if (best && best.scanned && !best.surveyed && bestDist <= SURVEY.surveyRange) {
      state.context = CONTEXT_SURVEY;
      state.contextBody = best;
      return;
    }
    for (const rock of state.system.asteroids) {
      if (rock.ore <= 0) continue;
      if (distance(ship, rock) - rock.radius <= SURVEY.mineRange) {
        state.context = CONTEXT_MINE;
        state.contextBody = rock;
        return;
      }
    }
    if (distance(ship, state.system.station) - state.system.station.radius <= SURVEY.dockRange) {
      state.context = CONTEXT_DOCK;
      state.contextBody = state.system.station;
      return;
    }
  }

  function doScan(planet) {
    if (state.fuel < SURVEY.scanFuelCost) {
      log('Not enough fuel to run the long-range scan.', 'warn');
      return 0;
    }
    state.fuel -= SURVEY.scanFuelCost;
    planet.scanned = true;
    log(`${planet.name} — ${PLANET_TYPES[planet.type].label}. ${SCAN_HINTS[planet.type]}`, 'scan');
    return EVENT_SCAN;
  }

  function doSurvey(planet) {
    const type = PLANET_TYPES[planet.type];
    const dataGain = rng.int(type.data[0], type.data[1]);
    const oreGain = rng.int(type.ore[0], type.ore[1]);
    let found;
    if (rng.chance(0.16)) found = rng.pick(DISCOVERIES.hazard);
    else found = rng.pick(DISCOVERIES[planet.type]);
    planet.surveyed = true;
    planet.discovery = found;
    const gains = {
      data: dataGain + (found.data ?? 0),
      ore: oreGain + (found.ore ?? 0),
      fuel: found.fuel ?? 0,
      hull: found.hull ?? 0,
    };
    state.data += gains.data;
    state.systemData += gains.data;
    state.ore += gains.ore;
    state.fuel = Math.min(STORES.fuelMax, state.fuel + gains.fuel);
    state.hull = Math.max(0, state.hull + gains.hull);
    state.discoveries += 1;
    state.score += gains.data * 10 + gains.ore * 2;
    state.banner = { title: found.title, text: found.text, planet: planet.name, gains, until: state.time + 5 };
    log(`${planet.name}: ${found.title}. ${found.text}`, 'discovery');
    if (gains.hull < 0) return EVENT_SURVEY | EVENT_HURT;
    if (state.systemData >= state.system.quota && !state.system.gate.open) {
      state.system.gate.open = true;
      log(`Quota met in the ${state.system.name}. The rift gate is open — or dock and call it a survey.`, 'system');
    }
    return EVENT_SURVEY;
  }

  function doDock() {
    const fuelWanted = STORES.fuelMax - state.fuel;
    const fuelBought = Math.min(fuelWanted, state.ore / STORES.orePerFuel);
    const oreLeft = state.ore - fuelBought * STORES.orePerFuel;
    const hullWanted = STORES.hullMax - state.hull;
    const hullBought = Math.min(hullWanted, oreLeft / STORES.orePerHull);
    state.fuel += fuelBought;
    state.hull += hullBought;
    state.ore = oreLeft - hullBought * STORES.orePerHull;
    if (fuelBought > 0.5 || hullBought > 0.5) {
      log(`The Anchor trades: +${Math.round(fuelBought)} fuel, +${Math.round(hullBought)} hull. The dockmaster waves you on.`, 'dock');
      return EVENT_DOCK;
    }
    if (state.fuel < 10) {
      // No expedition ends parked at its own station: the emergency line always runs.
      state.fuel = 10;
      log('The Anchor\'s emergency line runs you 10 fuel, on the survey\'s tab. Make it count.', 'dock');
      return EVENT_DOCK;
    }
    log('Docked at the Anchor. Tanks and hull already sound — the Reach is waiting.', 'dock');
    return EVENT_DOCK;
  }

  function doGate() {
    if (state.systemNumber >= CAMPAIGN.systems) {
      state.won = true;
      state.over = true;
      state.score += Math.round(state.fuel) * 3 + state.ore * 2 + 300;
      state.endReason = 'The Grand Survey is complete. Every chart in the Reach now carries the Lantern\'s name.';
      log('The last chart is filed. The Grand Survey is complete.', 'system');
      return EVENT_GATE | EVENT_WIN;
    }
    if (state.fuel < CAMPAIGN.gateFuelCost) {
      log(`The rift gate needs ${CAMPAIGN.gateFuelCost} fuel to open. The Anchor trades ore for fuel.`, 'warn');
      return 0;
    }
    state.fuel -= CAMPAIGN.gateFuelCost;
    state.score += 150;
    state.systemNumber += 1;
    log(`The gate takes its toll of fuel and folds the Reach behind you.`, 'system');
    enterSystem(state.systemNumber - 1, true);
    return EVENT_GATE;
  }

  /** Collisions: planets and the star push the ship off and cost hull; rocks cost more. */
  function collide() {
    const ship = state.ship;
    let hurt = 0;
    const bodies = [...state.system.planets, state.system.star];
    for (const body of bodies) {
      const d = distance(ship, body);
      const min = body.radius + SHIP.radius - 2;
      if (d < min && d > 0.01) {
        const nx = (ship.x - body.x) / d;
        const ny = (ship.y - body.y) / d;
        ship.x = body.x + nx * min;
        ship.y = body.y + ny * min;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 1.6 * into * nx;
          ship.vy -= 1.6 * into * ny;
          if (into < -90) hurt = Math.max(hurt, Math.round((-into - 90) / 14));
        }
      }
    }
    for (const rock of state.system.asteroids) {
      const d = distance(ship, rock);
      const min = rock.radius + SHIP.radius - 2;
      if (d < min && d > 0.01) {
        const nx = (ship.x - rock.x) / d;
        const ny = (ship.y - rock.y) / d;
        ship.x = rock.x + nx * min;
        ship.y = rock.y + ny * min;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= 1.7 * into * nx;
          ship.vy -= 1.7 * into * ny;
          if (into < -60) hurt = Math.max(hurt, Math.round((-into - 60) / 10));
        }
      }
    }
    if (hurt > 0) {
      state.hull = Math.max(0, state.hull - hurt);
      log(`Impact. The hull takes ${hurt} damage — the Anchor's welders can mend it, for ore.`, 'warn');
      return EVENT_HURT;
    }
    return 0;
  }

  /**
   * Advance the world one fixed step. `control` is { turn, thrust, boost, held, pressed } —
   * turn in -1..1; held is the E key down (survey and mining channel over time), pressed is the
   * E key's fresh edge this step (scan, dock and gate fire once per press). Returns EVENT_* flags.
   */
  function step(dt, control) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    state.systemTime += dt;
    layoutSystem(state.system, state.systemTime);
    const ship = state.ship;

    ship.angle += control.turn * SHIP.turnRate * dt;
    if (control.turn !== 0) state.fuel = Math.max(0, state.fuel - SHIP.rcsBurn * dt);
    ship.thrusting = false;
    ship.boosting = false;
    if (control.thrust && state.fuel > 0) {
      const power = control.boost ? SHIP.thrust * SHIP.boostMultiplier : SHIP.thrust;
      ship.vx += Math.cos(ship.angle) * power * dt;
      ship.vy += Math.sin(ship.angle) * power * dt;
      state.fuel = Math.max(0, state.fuel - (control.boost ? SHIP.boostBurn : SHIP.fuelBurn) * dt);
      ship.thrusting = true;
      ship.boosting = control.boost;
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx *= SHIP.maxSpeed / speed;
      ship.vy *= SHIP.maxSpeed / speed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The chart's edge is a soft wall: the Reach ends, the ship turns back with a nudge.
    if (ship.x < MAP.left) { ship.x = MAP.left; ship.vx = Math.abs(ship.vx) * 0.6; }
    if (ship.x > MAP.right) { ship.x = MAP.right; ship.vx = -Math.abs(ship.vx) * 0.6; }
    if (ship.y < MAP.top) { ship.y = MAP.top; ship.vy = Math.abs(ship.vy) * 0.6; }
    if (ship.y > MAP.bottom) { ship.y = MAP.bottom; ship.vy = -Math.abs(ship.vy) * 0.6; }

    events |= collide();
    senseContext();

    if (control.pressed) {
      if (state.context === CONTEXT_SCAN) events |= doScan(state.contextBody);
      else if (state.context === CONTEXT_DOCK) events |= doDock();
      else if (state.context === CONTEXT_GATE) events |= doGate();
    }
    if (control.held) {
      if (state.context === CONTEXT_SURVEY) {
        state.surveyProgress += dt;
        if (state.surveyProgress >= SURVEY.surveySeconds) {
          state.surveyProgress = 0;
          events |= doSurvey(state.contextBody);
        }
      } else if (state.context === CONTEXT_MINE) {
        state.mineProgress += dt;
        if (state.mineProgress >= SURVEY.mineSecondsPerOre) {
          state.mineProgress = 0;
          state.contextBody.ore -= 1;
          state.ore += 1;
          state.score += 2;
          events |= EVENT_MINE;
          if (state.contextBody.ore === 0) log('The rock is hollowed out. Its ore rides in the Lantern\'s hold.', 'info');
        }
      }
    } else {
      state.surveyProgress = Math.max(0, state.surveyProgress - dt * 2);
      state.mineProgress = 0;
    }

    if (state.banner && state.time > state.banner.until) state.banner = null;

    if (state.hull <= 0) {
      state.over = true;
      state.endReason = 'The hull gives way among the unmapped stars. The Reach keeps the Lantern\'s charts.';
      return events | EVENT_STRANDED;
    }
    if (state.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 4 && state.context !== CONTEXT_DOCK) {
      state.over = true;
      state.endReason = 'Out of fuel and out of drift, the Lantern goes quiet. The survey ends one tank too short.';
      return events | EVENT_STRANDED;
    }
    return events;
  }

  return { state, reset, step };
}
