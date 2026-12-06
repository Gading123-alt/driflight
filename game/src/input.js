// Keyboard and pointer input. Held keys steer and thrust the ship; one-shot presses (confirm,
// pause, the action key's edge, the chart toggle, mute) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice. The pointer is
// reported in the game's logical coordinates through the view main.js shares with the renderer.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_ACT = 4;
export const ACTION_CHART = 8;
export const ACTION_MUTE = 16;
/** Number keys 1–4, one bit each: buying the matching upgrade while docked at the Anchor. */
export const ACTION_BUY = [32, 64, 128, 256];
const BUY_KEYS = new Map(ACTION_BUY.map((bit, i) => [`Digit${i + 1}`, bit]));

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const ACT = new Set(['KeyE', 'Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CHART = new Set(['Tab', 'KeyM']);
const MUTE = new Set(['KeyN']);

export function createInput(canvas, view) {
  const held = { left: false, right: false, up: false, boost: false, act: false };
  let actions = 0;
  let click = null;
  const pointer = { x: 0, y: 0 };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - view.offsetX) / view.scale,
      y: (event.clientY - rect.top - view.offsetY) / view.scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (UP.has(event.code)) held.up = true;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.boost = true;
    else if (ACT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_ACT;
      held.act = true;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (CHART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CHART;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (BUY_KEYS.has(event.code)) {
      if (!event.repeat) actions |= BUY_KEYS.get(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (UP.has(event.code)) held.up = false;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') held.boost = false;
    else if (ACT.has(event.code)) held.act = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.boost = held.act = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    pointer.x = p.x;
    pointer.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    pointer.x = p.x;
    pointer.y = p.y;
    click = p;
    actions |= ACTION_CONFIRM;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    turn() {
      return (held.right ? 1 : 0) - (held.left ? 1 : 0);
    },
    thrust() {
      return held.up;
    },
    boost() {
      return held.boost;
    },
    actionHeld() {
      return held.act;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click in logical coordinates, once. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    pointer() {
      return pointer;
    },
  };
}
