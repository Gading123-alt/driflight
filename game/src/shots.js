// The screenshot scenes behind ?shot=cover|discovery|chart|gate. Each one flies the real rules
// forward from a fresh world with a simple autopilot — steer to a planet, brake on approach,
// station-keep through the survey — so every frame is a moment a player could reach, and the
// same seed always gives the same frame.
import { STEP, UPGRADES } from './config.js';
import { CONTEXT_MINE, CONTEXT_SCAN, CONTEXT_SURVEY } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const IDLE = { turn: 0, thrust: false, boost: false, held: false, pressed: false };

function angleDelta(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * One autopilot. flyTo aims the ship at a hover point off a body's surface, matching the body's
 * orbital drift, and works the action key when asked; the control it decides is left on
 * pilot.control for the caller to hand to world.step. Remembers each body's last position to
 * estimate its velocity.
 */
function createPilot(world) {
  const lastPos = new Map();
  const pilot = {
    control: { ...IDLE },
    flyTo(body, gap, workAction) {
      const state = world.state;
      const ship = state.ship;
      const last = lastPos.get(body);
      lastPos.set(body, { x: body.x, y: body.y });
      const bv = last ? { x: (body.x - last.x) / STEP, y: (body.y - last.y) / STEP } : { x: 0, y: 0 };
      const dx = body.x - ship.x;
      const dy = body.y - ship.y;
      const dist = Math.hypot(dx, dy);
      const surface = dist - (body.radius ?? 10);
      const rvx = ship.vx - bv.x;
      const rvy = ship.vy - bv.y;
      const relSpeed = Math.hypot(rvx, rvy);
      const control = { ...IDLE };
      // Desired closing speed falls as the gap closes, so the ship arrives instead of orbiting.
      const want = Math.min(120, Math.max(0, (surface - gap) * 1.1));
      const ux = dist > 0.01 ? dx / dist : 0;
      const uy = dist > 0.01 ? dy / dist : 0;
      const dvx = ux * want - rvx;
      const dvy = uy * want - rvy;
      const dv = Math.hypot(dvx, dvy);
      if (dv > 6) {
        const target = Math.atan2(dvy, dvx);
        const delta = angleDelta(ship.angle, target);
        control.turn = delta > 0.06 ? 1 : delta < -0.06 ? -1 : 0;
        control.thrust = Math.abs(delta) < 0.6;
        control.boost = dv > 90 && Math.abs(delta) < 0.3;
      }
      if (workAction) {
        if (state.context === CONTEXT_SCAN) control.pressed = true;
        else if (state.context === CONTEXT_SURVEY || state.context === CONTEXT_MINE) control.held = true;
      }
      pilot.control = control;
      return surface <= gap + 14 && relSpeed < 26;
    },
    cruise(steps) {
      for (let i = 0; i < steps; i += 1) world.step(STEP, { ...IDLE });
    },
  };
  return pilot;
}

/**
 * Set `world` to the named scene and return what main.js needs to paint it: the screen, whether
 * the chart is open, and the planet the course line points at.
 */
export function stageShot(name, world) {
  world.reset();
  const pilot = createPilot(world);
  const state = world.state;
  const planets = state.system.planets;

  /** Fly at a body for up to budgetSeconds; stops early once settled if settleMatters. */
  function fly(body, gap, workAction, budgetSeconds, settleMatters = false) {
    const steps = Math.floor(budgetSeconds / STEP);
    for (let i = 0; i < steps; i += 1) {
      const settled = pilot.flyTo(body, gap, workAction);
      world.step(STEP, pilot.control);
      if (settleMatters && settled) return true;
    }
    return false;
  }

  /** Scan, close in, and hold the survey on one planet until it completes or time runs out. */
  function survey(planet, budgetSeconds) {
    const steps = Math.floor(budgetSeconds / STEP);
    for (let i = 0; i < steps; i += 1) {
      pilot.flyTo(planet, planet.scanned ? 26 : 120, true);
      world.step(STEP, pilot.control);
      if (planet.surveyed) return true;
    }
    return planet.surveyed;
  }

  /** Hold station on the belt's richest rocks until the hold carries `want` ore (or time runs out). */
  function mine(want, budgetSeconds) {
    const steps = Math.floor(budgetSeconds / STEP);
    for (let i = 0; i < steps && state.ore < want; i += 1) {
      const rock = state.system.asteroids.filter((r) => r.ore > 0)
        .sort((a, b) => Math.hypot(a.x - state.ship.x, a.y - state.ship.y) - Math.hypot(b.x - state.ship.x, b.y - state.ship.y))[0];
      if (!rock) break;
      pilot.flyTo(rock, 8, true);
      world.step(STEP, pilot.control);
    }
  }

  /** Fly to the Anchor and fit the named upgrade with a number-key press, as a player would. */
  function refitAtAnchor(upgradeId) {
    const index = UPGRADES.findIndex((u) => u.id === upgradeId);
    if (index < 0 || state.ore < UPGRADES[index].cost) return false;
    fly(state.system.station, 20, false, 40, true);
    for (let i = 0; i < 90 && !state.upgrades[upgradeId]; i += 1) {
      world.step(STEP, { ...IDLE, buy: i === 2 ? index : -1 });
    }
    return Boolean(state.upgrades[upgradeId]);
  }

  if (name === 'discovery') {
    // Frozen a breath after the survey of a drifting site lands: the discovery card is fully
    // up over the wreck or comet, and the log has it. Falls back to a planet if the site
    // cannot be reached in the budget.
    const site = state.system.anomalies.find((a) => a.kind === 'derelict') ?? state.system.anomalies[0];
    if (!survey(site, 120)) survey(planets[1], 90);
    pilot.cruise(36);
    return { screen: SCREEN_PLAY, chart: false, target: null };
  }
  if (name === 'chart') {
    survey(planets[0], 90);
    survey(state.system.anomalies[0], 90);
    fly(planets[2], 130, false, 30);
    return { screen: SCREEN_PLAY, chart: true, target: null };
  }
  if (name === 'gate') {
    // Survey until the quota is met and the rift gate opens, then make for the gate.
    for (const planet of planets) {
      if (state.system.gate.open) break;
      survey(planet, 70);
    }
    fly(state.system.gate, 30, false, 25);
    pilot.cruise(20);
    return { screen: SCREEN_PLAY, chart: false, target: null };
  }
  if (name === 'dock') {
    // Verification scene (not a submitted screenshot): cargo in the hold and ore in hand,
    // parked at the Anchor so the trade & refit board is on screen.
    survey(planets[5] ?? planets[0], 90);
    mine(16, 60);
    fly(state.system.station, 20, false, 40, true);
    pilot.cruise(10);
    return { screen: SCREEN_PLAY, chart: false, target: null };
  }
  if (name === 'over') {
    // Verification scene (not a submitted screenshot): survey once, let the discovery card
    // fade, then sit becalmed on empty tanks so the real stranded ending fires in world.step.
    survey(planets[0], 90);
    pilot.cruise(330);
    state.fuel = 0;
    state.ship.vx = 0;
    state.ship.vy = 0;
    for (let i = 0; i < 30 && !state.over; i += 1) world.step(STEP, { ...IDLE });
    return { screen: SCREEN_OVER, chart: false, target: null };
  }
  if (name === 'win') {
    // Verification scene: stand at the last system's open gate and take it, so the real gate
    // logic completes the Grand Survey.
    survey(planets[0], 90);
    state.systemNumber = 3;
    state.system.gate.open = true;
    fly(state.system.gate, 4, false, 30, true);
    world.step(STEP, { turn: 0, thrust: false, boost: false, held: false, pressed: true });
    return { screen: SCREEN_OVER, chart: false, target: null };
  }
  // cover (and any other name): a planet and a drifting site surveyed, the belt mined, one
  // upgrade fitted at the Anchor, a second planet scanned on a flyby, and the ship en route
  // to a third with a course laid in — the whole loop on one screen.
  survey(planets[0], 90);
  survey(state.system.anomalies[0], 90);
  // Survey on until the hold carries a trade good, so the cover's CARGO figure is a real one.
  for (const planet of [planets[5], planets[4], planets[1]]) {
    if (Object.values(state.cargo).reduce((sum, n) => sum + n, 0) > 0) break;
    if (planet && !planet.surveyed) survey(planet, 90);
  }
  mine(12, 60);
  refitAtAnchor('laser');
  const second = planets[2];
  fly(second, 115, true, 45);
  const third = planets[3];
  fly(third, 280, false, 14);
  return { screen: SCREEN_PLAY, chart: false, target: third };
}
