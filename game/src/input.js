// Keyboard and mouse for Tumble Yard: number keys pick a tool, the
// pointer places parts, drags bodies, welds pairs and erases. The
// pointer position is converted from page pixels to yard coordinates.
import { TOOL_ORDER } from './config.js';

export function createInput(canvas, world, actions) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    moved: false,
    hover: null,
  };

  function toYard(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toYard(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.moved = true;
    input.hover = actions.bodyAt(p.x, p.y);
    if (input.mouse.down && world.tool === 'move' && world.grab) {
      world.grab.x = p.x;
      world.grab.y = p.y;
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const p = toYard(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    canvas.setPointerCapture(event.pointerId);
    if (world.tool === 'move') {
      const body = actions.bodyAt(p.x, p.y);
      if (body) {
        body.asleep = false;
        body.sleep = 0;
        body.grabbed = true;
        world.grab = { body, x: p.x, y: p.y };
      }
    } else if (world.tool === 'erase') {
      actions.erase(p.x, p.y);
    } else if (world.tool === 'weld') {
      actions.weld(p.x, p.y);
    } else {
      actions.spawn(world.tool, p.x, p.y);
    }
  });

  function release() {
    input.mouse.down = false;
    if (world.grab) {
      world.grab.body.grabbed = false;
      world.grab = null;
    }
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => {
    input.hover = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '9') {
      const idx = Number(key) - 1;
      if (TOOL_ORDER[idx]) actions.setTool(TOOL_ORDER[idx]);
      return;
    }
    if (key === '0') actions.setTool('erase');
    else if (key === ' ') {
      event.preventDefault();
      actions.togglePause();
    } else if (key === 'g') actions.cycleGravity();
    else if (key === 'c') actions.clear();
    else if (key === 'f') actions.fire();
    else if (key === 'q') actions.quake();
    else if (key === 'm') actions.toggleMute();
    else if (key === 'r') actions.reset();
  });

  return input;
}
