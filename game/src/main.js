// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between title, play, paused and the end screen; the chart opens over play.
//
// ?seed=N fixes the expedition's star systems. ?shot=cover|discovery|chart|gate (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRng } from './random.js';
import {
  createWorld, EVENT_DOCK, EVENT_GATE, EVENT_HURT, EVENT_MINE, EVENT_SCAN, EVENT_STRANDED, EVENT_SURVEY, EVENT_WIN,
} from './world.js';
import { ACTION_ACT, ACTION_BUY, ACTION_CHART, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const view = { scale: 1, offsetX: 0, offsetY: 0, dpr: 1 };
const world = createWorld(createRng(seed));
const renderer = createRenderer(canvas, view);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const opts = { best: 0, target: scene.target, chart: scene.chart, muted: false };
  let painted = 0;
  function paint(now) {
    renderer.draw(world.state, scene.screen, opts, now ?? performance.now());
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else {
      status.textContent = `Driflight scene ${name}: data ${world.state.data}, discoveries ${world.state.discoveries}, log entries ${world.state.log.length}.`;
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, view);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let target = null;
  let chart = false;
  let muted = false;
  let accumulator = 0;
  let last = performance.now();
  /** The action key's fresh edge, taken by handleActions and spent by the first step after it. */
  let actEdge = false;
  /** The upgrade number key last pressed, spent the same way: an UPGRADES index, or -1. */
  let buyEdge = -1;

  world.reset();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    target = null;
    chart = false;
    actEdge = false;
    buyEdge = -1;
    screen = SCREEN_PLAY;
    announce('The expedition begins. Fly with W and the arrow keys; E works whatever is in reach.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(world.state.won ? `The Grand Survey is complete. Score ${world.state.score}.` : `The survey ends. Score ${world.state.score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_ACT) actEdge = true;
    ACTION_BUY.forEach((bit, i) => {
      if (actions & bit) buyEdge = i;
    });
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & (ACTION_CONFIRM | ACTION_ACT)) startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      actEdge = false;
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen === SCREEN_PLAY && (actions & ACTION_CHART)) {
      chart = !chart;
      announce(chart ? 'Survey chart open.' : 'Chart closed.');
    }
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click || screen !== SCREEN_PLAY) return;
    // A click on a planet (or near one) lays in a course; a click on empty space clears it.
    let nearest = null;
    let nearestDist = 46;
    for (const planet of world.state.system.planets) {
      const d = Math.hypot(planet.x - click.x, planet.y - click.y) - planet.radius;
      if (d < nearestDist) {
        nearestDist = d;
        nearest = planet;
      }
    }
    target = nearest;
    if (target) announce(`Course laid in for ${target.name}.`);
  }

  function step() {
    const pressed = actEdge;
    actEdge = false;
    const buy = buyEdge;
    buyEdge = -1;
    const events = world.step(STEP, {
      turn: input.turn(),
      thrust: input.thrust(),
      boost: input.boost(),
      held: input.actionHeld(),
      pressed,
      buy,
    });
    if (events & EVENT_SCAN) audio.scan();
    if (events & EVENT_SURVEY) {
      audio.survey();
      const b = world.state.banner;
      if (b) renderer.burst(world.state.ship.x, world.state.ship.y, '125, 255, 176');
    }
    if (events & EVENT_MINE) audio.mine();
    if (events & EVENT_DOCK) audio.dock();
    if (events & EVENT_GATE) audio.gate();
    if (events & EVENT_HURT) audio.hurt();
    if (events & EVENT_WIN) audio.win();
    if (events & EVENT_STRANDED) audio.stranded();
    if (world.state.over && screen === SCREEN_PLAY) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick();
    if (screen === SCREEN_TITLE) {
      // The title flies itself gently: the system turns, the Lantern drifts at her berth.
      while (accumulator >= STEP) {
        world.step(STEP, { turn: 0, thrust: false, boost: false, held: false, pressed: false });
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY && !chart) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, { best, target, chart, muted }, now);
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Driflight. Press Enter or click to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
