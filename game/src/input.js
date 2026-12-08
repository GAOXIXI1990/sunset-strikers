// Keyboard and mouse input. Movement keys are read as a held set every
// frame; action keys (shoot, pass, pause, restart, confirm) are latched as
// one-shot actions the game loop takes once.

export const ACTION_SHOOT = 1;
export const ACTION_PASS = 2;
export const ACTION_PAUSE = 4;
export const ACTION_RESTART = 8;
export const ACTION_CONFIRM = 16;

const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let sprintHeld = false;
  let clickPoint = null;

  function onKeyDown(event) {
    const move = MOVE_KEYS[event.code];
    if (move) {
      held.add(move);
      event.preventDefault();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      sprintHeld = true;
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    if (event.code === 'Space') {
      actions |= ACTION_SHOOT | ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyX') {
      actions |= ACTION_PASS;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyR') {
      actions |= ACTION_RESTART;
    } else if (event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
    }
  }

  function onKeyUp(event) {
    const move = MOVE_KEYS[event.code];
    if (move) held.delete(move);
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprintHeld = false;
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    clickPoint = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    actions |= ACTION_PASS | ACTION_CONFIRM;
  }

  function onBlur() {
    held.clear();
    sprintHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('blur', onBlur);

  /** The held movement direction this frame, normalised, or null when idle. */
  function moveDirection() {
    let x = 0;
    let y = 0;
    if (held.has('left')) x -= 1;
    if (held.has('right')) x += 1;
    if (held.has('up')) y -= 1;
    if (held.has('down')) y += 1;
    if (x === 0 && y === 0) return null;
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  /** Take the latched actions and clear them; also take the last click point. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    const point = clickPoint;
    clickPoint = null;
    return { actions: taken, clickPoint: point };
  }

  return { moveDirection, takeActions, isSprinting: () => sprintHeld };
}
