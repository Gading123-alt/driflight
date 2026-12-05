// The screenshot scenes behind ?shot=cover|discovery|chart|gate. Each one flies the real rules
// forward from a fresh world with a simple autopilot — steer to a planet, brake on approach,
// station-keep through the survey — so every frame is a moment a player could reach, and the
// same seed always gives the same frame.
import { STEP } from './config.js';
import { CONTEXT_SCAN, CONTEXT_SURVEY } from './world.js';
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
        else if (state.context === CONTEXT_SURVEY) control.held = true;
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

  if (name === 'discovery') {
    // Frozen a breath after the survey lands: the discovery card is fully up, the log has it.
    survey(planets[1], 90);
    pilot.cruise(36);
    return { screen: SCREEN_PLAY, chart: false, target: null };
  }
  if (name === 'chart') {
    survey(planets[0], 90);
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
  // cover (and any other name): one planet surveyed, a second scanned on a flyby, and the ship
  // en route to a third with a course laid in — the whole loop on one screen.
  survey(planets[0], 90);
  const second = planets[2];
  fly(second, 115, true, 45);
  const third = planets[3];
  fly(third, 280, false, 14);
  return { screen: SCREEN_PLAY, chart: false, target: third };
}
