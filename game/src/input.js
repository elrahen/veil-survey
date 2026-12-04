// Keyboard + mouse input: keys held, clicks queued, wheel zoom.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    clicks: [],
    mouseX: 0,
    mouseY: 0,
    wheelDelta: 0,
    pressed: new Set(),
  };
  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }
  window.addEventListener('keydown', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
    if (!event.repeat) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    input.keys.delete(key);
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('click', (event) => {
    const p = canvasPoint(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.clicks.push(p);
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.wheelDelta += event.deltaY;
  }, { passive: false });
  input.consumeClicks = () => {
    const list = input.clicks;
    input.clicks = [];
    return list;
  };
  input.consumePressed = () => {
    const list = new Set(input.pressed);
    input.pressed.clear();
    return list;
  };
  input.consumeWheel = () => {
    const d = input.wheelDelta;
    input.wheelDelta = 0;
    return d;
  };
  return input;
}

export function keyDown(pressed, ...names) {
  return names.some((n) => pressed.has(n));
}
