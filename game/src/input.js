// Keyboard and mouse input, kept apart from the game logic: the world asks
// this module what the player is doing, and the menus ask what was clicked.
//
// Keys: arrows or WASD to move, Space / Up / W to jump, Down / S to duck and
// hide, P to pause, M to mute, Enter to confirm. The canvas also reports
// clicks in game coordinates, so the title, shop and end screens are buttons.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas) {
  const keys = new Set();
  const actions = { bits: 0 };
  let click = null;
  let hover = { x: -1, y: -1 };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onKeyDown(event) {
    const key = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key.length === 1 ? key.toLowerCase() : key);
    if (key === ' ' || key === 'Enter') actions.bits |= ACTION_CONFIRM;
    if (key === 'p' || key === 'P' || key === 'Escape') actions.bits |= ACTION_PAUSE;
    if (key === 'm' || key === 'M') actions.bits |= ACTION_MUTE;
  }

  function onKeyUp(event) {
    const key = event.key;
    keys.delete(key.length === 1 ? key.toLowerCase() : key);
  }

  function onPointerDown(event) {
    click = canvasPoint(event);
  }

  function onPointerMove(event) {
    hover = canvasPoint(event);
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);

  return {
    // -1, 0 or 1: which way the player is steering this frame.
    direction() {
      const left = keys.has('ArrowLeft') || keys.has('a');
      const right = keys.has('ArrowRight') || keys.has('d');
      if (left && !right) return -1;
      if (right && !left) return 1;
      return 0;
    },
    jumping() {
      return keys.has('ArrowUp') || keys.has('w') || keys.has(' ');
    },
    ducking() {
      return keys.has('ArrowDown') || keys.has('s');
    },
    // One-shot actions since the last call (confirm / pause / mute).
    takeActions() {
      const bits = actions.bits;
      actions.bits = 0;
      return bits;
    },
    // The latest click in canvas coordinates, consumed once.
    takeClick() {
      const point = click;
      click = null;
      return point;
    },
    hover() {
      return hover;
    },
    // Number keys 1-5 for the shop, consumed once.
    digit() {
      for (const key of ['1', '2', '3', '4', '5']) {
        if (keys.has(key)) {
          keys.delete(key);
          return Number(key);
        }
      }
      return 0;
    },
  };
}
