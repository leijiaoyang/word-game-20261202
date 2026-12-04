// WORDWELL — keyboard and mouse input. One job: turn browser events into a
// small queue of game actions the main loop drains each frame.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: [], // {type:'key', code, key} in the order they arrived
    clicks: [], // {x, y} in canvas coordinates
    mouse: { x: 0, y: 0, down: false },
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    input.keys.add(e.code);
    input.pressed.push({ type: 'key', code: e.code, key: e.key });
    // Keep the page from scrolling on game keys.
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  }
  canvas.addEventListener('pointerdown', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.clicks.push(p);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  window.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });

  // Drain and clear the queues; the loop calls this once per frame.
  input.drain = () => {
    const out = { pressed: input.pressed, clicks: input.clicks };
    input.pressed = [];
    input.clicks = [];
    return out;
  };
  return input;
}
