// Tumble Yard's world: the bodies, joints and particles, the tools
// acting on them, the three challenges and the score. It owns the step:
// physics first, then fuses, challenges and particles.
import { CHALLENGES, GROUND_Y, MAX_BODIES, MAX_JOINTS, PILLAR_LEFT, PILLAR_RIGHT, TARGET_ZONE, VIEW } from './config.js';
import { explode, makeBody, stepPhysics } from './physics.js';
import { mulberry32, range } from './random.js';
import { presetBridge, presetCatapult, presetDomino, presetStarterYard, presetTower, spawnPart, spawnRope, weldBodies } from './parts.js';

export function createWorld(seed = 7) {
  const world = {
    seed,
    rng: mulberry32(seed),
    bodies: [],
    joints: [],
    particles: [],
    grab: null,
    tool: 'move',
    paused: false,
    muted: false,
    gravityScale: 1,
    gravityName: 'Earth',
    score: 0,
    partsPlaced: 0,
    welds: 0,
    explosions: 0,
    time: 0,
    message: '',
    messageUntil: 0,
    challenges: {},
    catapultFired: false,
    // Static scenery: the floor is handled by the walls; the pillars
    // are real static bodies so planks can rest on them.
    statics: [],
  };
  for (const c of CHALLENGES) world.challenges[c.id] = { done: false, at: 0 };
  const pillar = (def) => {
    const b = makeBody({
      kind: 'pillar', shape: 'box', x: def.x, y: def.y, w: def.w, h: def.h,
      density: 1, rest: 0.1, fric: 0.8, color: '#8d8578', static: true,
    });
    world.bodies.push(b);
    world.statics.push(b);
    return b;
  };
  pillar(PILLAR_LEFT);
  pillar(PILLAR_RIGHT);
  // The yard's fence: the floor and walls are real static bodies, not
  // a clamp, so a resting crate gets two contact points against the
  // floor and nothing tips it over by rotation alone.
  const boundary = (kind, x, y, w, h) => {
    const b = makeBody({
      kind, shape: 'box', x, y, w, h,
      density: 1, rest: 0.1, fric: 0.8, color: '#000000', static: true,
    });
    world.bodies.push(b);
    world.statics.push(b);
    return b;
  };
  boundary('ground', 640, GROUND_Y + 20, 1400, 40);
  boundary('wall', -60, 320, 40, 800);
  boundary('wall', 1340, 320, 40, 800);
  boundary('wall', 640, -100, 1400, 40);
  return world;
}

export function resetWorld(world, preset = 'starter') {
  const seed = world.seed;
  const keepScore = world.score;
  const keepExplosion = world.onExplosion;
  const keepBreak = world.onBreak;
  const fresh = createWorld(seed);
  Object.assign(world, fresh);
  world.score = keepScore;
  world.onExplosion = keepExplosion;
  world.onBreak = keepBreak;
  if (preset === 'tower') presetTower(world, 11);
  else if (preset === 'bridge') presetBridge(world);
  else if (preset === 'catapult') presetCatapult(world, 23);
  else if (preset === 'domino') presetDomino(world, 31);
  else if (preset === 'empty') showMessage(world, 'Yard cleared — build something new.');
  else presetStarterYard(world);
  showMessage(world, preset === 'starter' ? 'Welcome to Tumble Yard — build something, then break it.' : `Preset loaded: ${preset}.`);
}

export function showMessage(world, text, seconds = 4) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

export function spawnAt(world, kind, x, y) {
  if (world.bodies.length >= MAX_BODIES) {
    showMessage(world, 'The yard is full — erase something first.');
    return null;
  }
  let body = null;
  if (kind === 'rope') {
    body = spawnRope(world, x, y);
  } else {
    body = spawnPart(world, kind, x, y, 0);
  }
  if (body) {
    world.partsPlaced += 1;
    world.score += 5;
  }
  return body;
}

export function eraseAt(world, x, y) {
  const body = bodyAt(world, x, y);
  if (!body || body.static) return false;
  removeBody(world, body);
  return true;
}

export function removeBody(world, body) {
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
  world.bodies = world.bodies.filter((b) => b !== body);
  if (world.grab && world.grab.body === body) world.grab = null;
}

export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const b = world.bodies[i];
    if (b.static) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const lx = (x - b.x) * c - (y - b.y) * s;
      const ly = (x - b.x) * s + (y - b.y) * c;
      if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
    }
  }
  return null;
}

export function weldAt(world, x, y) {
  const body = bodyAt(world, x, y);
  if (!body) return null;
  if (!world.weldFirst) {
    world.weldFirst = body;
    showMessage(world, 'Weld: first part picked — click a second part to join them.', 3);
    return null;
  }
  const first = world.weldFirst;
  world.weldFirst = null;
  if (first === body || world.joints.length >= MAX_JOINTS) {
    showMessage(world, 'Weld needs two different parts.');
    return null;
  }
  const joints = weldBodies(world, first, body);
  if (joints) {
    world.welds += 1;
    world.score += 25;
    showMessage(world, 'Welded! Two rods hold the parts together — pull hard enough and they snap.', 3);
  }
  return joints;
}

export function fireCatapult(world) {
  // Cut every pin holding a catapult arm down, then spin each arm
  // clockwise: its throwing end sweeps up and the crate in its cup
  // flies toward the target ring.
  let cut = 0;
  for (const j of world.joints) {
    if (j.pin) {
      j.broken = true;
      cut += 1;
    }
  }
  let arms = 0;
  for (const b of world.bodies) {
    if (b.catapultArm) {
      b.asleep = false;
      b.av += 5.5;
      // A wound spring drives the swing for a third of a second, so
      // the arm keeps accelerating through the release.
      b.boost = 0.35;
      arms += 1;
    }
    if (b.catapultAmmo) {
      b.asleep = false;
      b.vy -= 120;
    }
  }
  if (cut > 0 || arms > 0) {
    world.catapultFired = true;
    world.score += 10;
    showMessage(world, 'Catapult fired!');
    return true;
  }
  showMessage(world, 'Nothing to fire — build a catapult first (preset: Catapult).');
  return false;
}

export function quake(world) {
  for (const b of world.bodies) {
    if (b.static) continue;
    b.asleep = false;
    b.sleep = 0;
    b.vx += range(world.rng, -140, 140);
    b.vy += range(world.rng, -320, -60);
    b.av += range(world.rng, -3, 3);
  }
  showMessage(world, 'Quake! Everything in the yard just jumped.');
}

export function cycleGravity(world) {
  const modes = [
    { scale: 1, name: 'Earth' },
    { scale: 0.35, name: 'Moon' },
    { scale: 1.8, name: 'Jupiter' },
  ];
  const idx = modes.findIndex((m) => m.name === world.gravityName);
  const next = modes[(idx + 1) % modes.length];
  world.gravityScale = next.scale;
  world.gravityName = next.name;
  showMessage(world, `Gravity: ${next.name}.`);
}

function addParticles(world, x, y, count, colors, speed = 260) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const v = range(world.rng, speed * 0.3, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 60,
      life: range(world.rng, 0.4, 0.9),
      max: 0.9,
      size: range(world.rng, 2, 5),
      color: colors[Math.floor(world.rng() * colors.length) % colors.length],
    });
  }
  if (world.particles.length > 400) world.particles.splice(0, world.particles.length - 400);
}

function checkChallenges(world) {
  const done = (id, reward, text) => {
    const c = world.challenges[id];
    if (c.done) return;
    c.done = true;
    c.at = world.time;
    world.score += reward;
    showMessage(world, `Challenge complete: ${text} (+${reward})`, 5);
  };
  // Bridge: a steel ball resting on (or past) the right pillar.
  for (const b of world.bodies) {
    if (b.kind === 'ball' && b.x > PILLAR_RIGHT.x - 10 && b.y < PILLAR_RIGHT.y - 40) {
      done('bridge', 500, 'Bridge the Gap');
    }
    if (b.kind === 'crate' && b.x > TARGET_ZONE.x && b.x < TARGET_ZONE.x + TARGET_ZONE.w
      && b.y > TARGET_ZONE.y && b.y < TARGET_ZONE.y + TARGET_ZONE.h) {
      done('launch', 600, 'Launch the Crate');
    }
  }
  // Tower: the red crown crate has left the top of the tower.
  for (const b of world.bodies) {
    if (b.crown && (b.y > GROUND_Y - 90 || Math.abs(b.x - 250) > 160)) {
      done('tower', 400, 'Topple the Tower');
    }
  }
}

export function stepWorld(world, dt) {
  if (world.paused) return;
  world.time += dt;
  // A catapult arm's wound spring: steady clockwise torque while the
  // boost lasts, so the swing carries through the release.
  for (const b of world.bodies) {
    if (b.boost > 0) {
      b.asleep = false;
      b.av += 14 * dt;
      b.boost -= dt;
    }
  }
  const events = { impacts: [], explosions: [] };
  stepPhysics(world, events);
  for (const hit of events.impacts) {
    if (hit.power > 2400) {
      addParticles(world, hit.x, hit.y, 6, ['#ffd166', '#ffffff', '#f4a261'], 200);
    }
  }
  for (const boom of events.explosions) {
    removeBody(world, boom.body);
    explode(world, boom.x, boom.y, 260, 26);
    addParticles(world, boom.x, boom.y, 42, ['#ff6b35', '#ffd166', '#3a3a3a', '#ffffff'], 420);
    world.explosions += 1;
    world.score += 15;
    if (world.onExplosion) world.onExplosion(boom.x, boom.y);
  }
  for (const j of world.joints) {
    if (j.broken && !j.counted) {
      j.counted = true;
      const pa = { x: (j.a.x + j.b.x) / 2, y: (j.a.y + j.b.y) / 2 };
      addParticles(world, pa.x, pa.y, 8, ['#d8c49a', '#8f5f2c'], 160);
      if (world.onBreak) world.onBreak(pa.x, pa.y);
    }
  }
  world.joints = world.joints.filter((j) => !j.broken);
  // Particles drift and fade.
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    p.vx *= 0.99;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  checkChallenges(world);
}
