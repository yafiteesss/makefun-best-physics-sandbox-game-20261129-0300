// Tumble Yard — boot, loop and screens. The loop runs the world at a
// fixed step with an accumulator; with ?shot=<name> it instead stages
// one deterministic scene and draws it once, for the screenshots.
import { STEP, VIEW } from './config.js';
import { createWorld, resetWorld, stepWorld, showMessage, spawnAt, eraseAt, weldAt, bodyAt, fireCatapult, quake, cycleGravity } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { buildUI, drawWorld, syncUI } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = createWorld(7);
const audio = createAudio();
world.onExplosion = (x, y) => audio.boom();
world.onBreak = () => audio.snap();

const actions = {
  setTool(tool) {
    world.tool = tool;
    world.weldFirst = null;
    audio.click();
    syncUI(world);
  },
  spawn(kind, x, y) {
    if (world.bodies.length >= 220) return;
    audio.unlock();
    spawnAt(world, kind, x, y);
    syncUI(world);
  },
  erase(x, y) {
    if (eraseAt(world, x, y)) audio.pop();
    syncUI(world);
  },
  weld(x, y) {
    if (weldAt(world, x, y)) audio.click();
    syncUI(world);
  },
  bodyAt(x, y) {
    return bodyAt(world, x, y);
  },
  fire() {
    audio.unlock();
    if (fireCatapult(world)) audio.snap();
    syncUI(world);
  },
  quake() {
    quake(world);
    audio.thud(3000);
    syncUI(world);
  },
  cycleGravity() {
    cycleGravity(world);
    audio.click();
    syncUI(world);
  },
  togglePause() {
    world.paused = !world.paused;
    audio.click();
    syncUI(world);
  },
  toggleMute() {
    world.muted = !world.muted;
    audio.setMuted(world.muted);
    syncUI(world);
  },
  clear() {
    resetWorld(world, 'empty');
    syncUI(world);
  },
  reset() {
    resetWorld(world, 'starter');
    syncUI(world);
  },
  preset(name) {
    resetWorld(world, name);
    syncUI(world);
  },
};

const input = createInput(canvas, world, actions);
buildUI(world, actions);

// A fresh yard on load.
resetWorld(world, 'starter');

// Screenshot mode: ?shot=yard|collapse|build|flight stages one scene
// and draws it once — no loop, no clock, no randomness past the seed.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, world, input);
  world.tool = staged.tool;
  world.message = '';
  drawWorld(ctx, world, input);
  syncUI(world);
  document.title = `SHOT-READY:${shot}`;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      stepWorld(world, STEP);
      acc -= STEP;
    }
    drawWorld(ctx, world, input);
    syncUI(world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Surface errors in the title so a headless run can see them.
window.addEventListener('error', (event) => {
  document.title = `ERR:${event.message}`;
});
window.__tumble = { world, canvas };
