// Keyboard and mouse input. Held keys give a thrust vector; one-shot presses
// (confirm, pause, scan, mute, restart) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost or counted twice.
// Pointer position is reported in canvas pixels; clicks are queued the same way.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const SCAN_KEYS = new Set(['KeyE']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  let wheel = 0;

  function keyDown(event) {
    const code = event.code;
    if (UP.has(code) || DOWN.has(code) || LEFT.has(code) || RIGHT.has(code)) held.add(code);
    else if (CONFIRM.has(code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (SCAN_KEYS.has(code)) { if (!event.repeat) actions |= ACTION_SCAN; }
    else if (PAUSE.has(code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (MUTE.has(code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else if (RESTART.has(code)) { if (!event.repeat) actions |= ACTION_RESTART; }
    else return;
    event.preventDefault();
  }

  function keyUp(event) {
    held.delete(event.code);
  }

  function pointerMove(event) {
    const rect = target.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * target.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * target.height;
  }

  function pointerDown(event) {
    pointerMove(event);
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointermove', pointerMove);
  target.addEventListener('pointerdown', pointerDown);
  target.addEventListener('wheel', (event) => { wheel += event.deltaY; event.preventDefault(); }, { passive: false });

  return {
    mouse,
    /** Thrust vector from held keys, -1..1 on each axis. */
    thrust() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        if (LEFT.has(code)) x -= 1;
        if (RIGHT.has(code)) x += 1;
        if (UP.has(code)) y -= 1;
        if (DOWN.has(code)) y += 1;
      }
      return { x, y };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The click since the last call, or null. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    /** Accumulated wheel delta since the last call. */
    takeWheel() {
      const taken = wheel;
      wheel = 0;
      return taken;
    },
  };
}
