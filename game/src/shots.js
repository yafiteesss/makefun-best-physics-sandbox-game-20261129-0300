// The staged scenes behind ?shot=yard|collapse|build|flight. Each one
// plays the real rules forward from a fresh world for a fixed number of
// steps with a fixed seed, so the frame is what a real yard looks like
// and the same seed always stages the same frame. Nothing here edits
// the game: the screenshots are renders of the game's own code.
import { GROUND_Y, STEP } from './config.js';
import { createWorld, fireCatapult, stepWorld } from './world.js';
import { presetBridge, presetCatapult, presetDomino, presetStarterYard, presetTower, spawnPart, weldBodies } from './parts.js';

function runFor(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(world, STEP);
}

/**
 * Stage `world` (and `input`, for the ghost preview) into the named
 * scene. Names: yard, collapse, build, flight. Anything else is yard.
 * Returns the tool the scene wants selected.
 */
export function stageShot(name, world, input) {
  const fresh = createWorld(7);
  Object.assign(world, fresh);

  if (name === 'collapse') {
    // A tower, a steel ball dropped on it from above and a powder keg
    // with a short fuse at its base: step until the tower is mid-fall,
    // crates in the air, the keg about to blow.
    presetTower(world, 11);
    const ball = spawnPart(world, 'ball', 250, 40, 0);
    ball.vy = 420;
    const keg = spawnPart(world, 'bomb', 330, GROUND_Y - 20, 0);
    keg.fuse = 0.85;
    runFor(world, 1.15);
    return { tool: 'move' };
  }

  if (name === 'build') {
    // The bridge, finished: planks welded pillar to pillar, a steel
    // ball rolling across it, a little wheel-and-plank vehicle below,
    // and the ghost of the next plank at the pointer.
    const bridge = presetBridge(world);
    const y = 470 - 89 - 10;
    const mid1 = spawnPart(world, 'plank', 560, y, 0);
    const mid2 = spawnPart(world, 'plank', 680, y, 0);
    const mid3 = spawnPart(world, 'plank', 800, y - 2, 0);
    // Weld the whole span into one bridge, pillar to pillar, so it
    // holds while the ball rolls across it.
    weldBodies(world, bridge.left, mid1);
    weldBodies(world, mid1, mid2);
    weldBodies(world, mid2, mid3);
    weldBodies(world, mid3, bridge.right);
    // The ball the bridge preset left on the left pillar rolls across.
    bridge.ball.vx = 200;
    // A player-built vehicle: a plank chassis on two wheels, welded.
    const chassis = spawnPart(world, 'plank', 1080, GROUND_Y - 62, 0);
    const w1 = spawnPart(world, 'wheel', 1030, GROUND_Y - 26, 0);
    const w2 = spawnPart(world, 'wheel', 1130, GROUND_Y - 26, 0);
    weldBodies(world, chassis, w1);
    weldBodies(world, chassis, w2);
    w1.vx = 60;
    w2.vx = 60;
    chassis.vx = 60;
    runFor(world, 0.9);
    if (input) {
      input.mouse.x = 640;
      input.mouse.y = 300;
      input.moved = true;
    }
    return { tool: 'plank' };
  }

  if (name === 'flight') {
    // The catapult, fired: the arm has swung up and the crate is
    // mid-flight over the yard, heading for the target ring.
    presetCatapult(world, 23);
    spawnPart(world, 'balloon', 420, 300, 0);
    fireCatapult(world);
    runFor(world, 1.05);
    return { tool: 'move' };
  }

  // yard (the cover): the starter yard, a second and a half in — the
  // balloon rising, the bouncy ball mid-bounce, a steel ball rolling.
  presetStarterYard(world);
  const roller = spawnPart(world, 'ball', 420, 200, 0);
  roller.vx = 260;
  runFor(world, 1.5);
  return { tool: 'move' };
}
