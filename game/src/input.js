// Keyboard and mouse, read once a frame. Movement keys give a direction, Space shoots,
// X passes, Shift sprints, P pauses, and a mouse click shoots toward the spot clicked.
// The game also exposes the same shape to the screenshot autopilot, so a staged scene
// and a played scene go through the same code.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const KEYS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

export function createInput(canvas, onAction) {
  const held = { up: false, down: false, left: false, right: false };
  let sprint = false;
  let shootQueued = false;
  let passQueued = false;
  let clickQueued = null;
  let actions = 0;

  function keyDown(event) {
    const dir = KEYS[event.code];
    if (dir) {
      held[dir] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      shootQueued = true;
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyX' || event.code === 'KeyC') {
      passQueued = true;
      event.preventDefault();
    } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      sprint = true;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
    }
  }

  function keyUp(event) {
    const dir = KEYS[event.code];
    if (dir) held[dir] = false;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprint = false;
  }

  function pointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    clickQueued = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointerdown', pointerDown);

  return {
    /** The movement and kick for this frame; queued kicks are spent once read. */
    read() {
      const moveX = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      const moveY = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      const out = {
        moveX,
        moveY,
        sprint,
        shoot: shootQueued,
        pass: passQueued,
        clickShoot: false,
        clickX: 0,
        clickY: 0,
        aimY: null,
      };
      if (clickQueued) {
        out.clickShoot = true;
        out.clickX = clickQueued.x;
        out.clickY = clickQueued.y;
      }
      shootQueued = false;
      passQueued = false;
      clickQueued = null;
      return out;
    },
    /** Confirm/pause presses since the last read. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
