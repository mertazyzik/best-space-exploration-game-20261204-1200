// input.js — keyboard and mouse, kept in one place. Keys are tracked by code
// (KeyW, ArrowUp, ...) so layouts do not matter; clicks arrive as world
// coordinates through the camera the caller supplies.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    queued: new Set(), // codes pressed since the last frame sync (catches fast taps)
    click: null, // { x, y } in world coordinates, consumed by the game loop
    mouseWorld: null,
    toWorld: null, // set by main.js: screen px -> world coords
    pressed(code) {
      return this.keys.has(code);
    },
    consumeClick() {
      const c = this.click;
      this.click = null;
      return c;
    },
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    input.keys.add(event.code);
    input.queued.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  canvas.addEventListener('mousedown', (event) => {
    if (input.toWorld) input.click = input.toWorld(event.clientX, event.clientY);
  });
  canvas.addEventListener('mousemove', (event) => {
    if (input.toWorld) input.mouseWorld = input.toWorld(event.clientX, event.clientY);
  });
  return input;
}

/** Edge-triggered key helper: true only on the frame the key went down. */
export function createEdgeKeys(input) {
  const prev = new Set();
  return {
    down(code) {
      // A queued press counts even if the key was already released.
      if (input.queued.has(code)) return true;
      const isDown = input.pressed(code);
      const edge = isDown && !prev.has(code);
      return edge;
    },
    sync() {
      prev.clear();
      for (const code of input.keys) prev.add(code);
      input.queued.clear();
    },
  };
}
