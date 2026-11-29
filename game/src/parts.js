// The parts a player can place, and the preset scenes the yard ships
// with: a tower to topple, a bridge to finish, a catapult to fire and a
// domino run to set off. Presets are built from the same spawn calls the
// player uses, so everything on screen is a real construction.
import { PARTS, PILLAR_LEFT, PILLAR_RIGHT, GROUND_Y } from './config.js';
import { makeBody, makeJoint } from './physics.js';
import { mulberry32, range } from './random.js';

export function spawnPart(world, kind, x, y, angle = 0) {
  const def = PARTS[kind];
  if (!def) return null;
  const body = makeBody({
    kind,
    shape: def.shape,
    x,
    y,
    angle,
    r: def.r,
    w: def.w,
    h: def.h,
    density: def.density,
    rest: def.rest,
    fric: def.fric,
    color: def.color,
  });
  world.bodies.push(body);
  return body;
}

// A rope is a chain of small circles strung between two points; the
// player drops one end and it hangs, ready to be welded to something.
export function spawnRope(world, x, y) {
  const links = 7;
  const spacing = 16;
  let prev = null;
  let first = null;
  for (let i = 0; i < links; i += 1) {
    const link = makeBody({
      kind: 'rope',
      shape: 'circle',
      x: x + i * 2,
      y: y + i * spacing,
      r: 6,
      density: 0.4,
      rest: 0.1,
      fric: 0.4,
      color: '#d8c49a',
    });
    world.bodies.push(link);
    if (!first) first = link;
    if (prev) {
      world.joints.push(makeJoint(prev, link, 0, 0, 0, 0, 'rope'));
    }
    prev = link;
  }
  return first;
}

let nextWeldId = 1000000;

export function weldBodies(world, a, b) {
  if (!a || !b || a === b) return null;
  // Weld at the midpoint between the two bodies: two anchor points,
  // one each side, plus a hold on the relative angle (see solveWeld),
  // so the joint resists rotation as well as separation. The anchors
  // sit as far apart as the smaller part allows.
  const halfA = a.shape === 'circle' ? a.r : a.w / 2;
  const halfB = b.shape === 'circle' ? b.r : b.w / 2;
  const off = Math.max(8, Math.min(35, halfA - 4, halfB - 4));
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const toLocal = (body, wx, wy) => {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const dx = wx - body.x;
    const dy = wy - body.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  };
  const a1 = toLocal(a, mx - off, my);
  const b1 = toLocal(b, mx - off, my);
  const a2 = toLocal(a, mx + off, my);
  const b2 = toLocal(b, mx + off, my);
  const joint = {
    id: nextWeldId,
    type: 'weld',
    a, b,
    ax1: a1.x, ay1: a1.y, bx1: b1.x, by1: b1.y,
    ax2: a2.x, ay2: a2.y, bx2: b2.x, by2: b2.y,
    restAngle: b.angle - a.angle,
    broken: false,
  };
  nextWeldId += 1;
  world.joints.push(joint);
  return [joint];
}

// ---- Presets -------------------------------------------------------------

export function presetTower(world, seed = 11) {
  const rng = mulberry32(seed);
  const cx = 250;
  const base = GROUND_Y;
  const crates = [];
  // A pyramid of crates, three wide at the bottom.
  const rows = [
    [cx - 56, cx, cx + 56],
    [cx - 28, cx + 28],
    [cx],
  ];
  rows.forEach((row, r) => {
    row.forEach((x) => {
      const c = spawnPart(world, 'crate', x + range(rng, -2, 2), base - 26 - r * 53, 0);
      crates.push(c);
    });
  });
  // The red crown crate the tower challenge wants knocked off.
  const crown = spawnPart(world, 'crate', cx, base - 26 - 3 * 53, 0);
  crown.color = '#c0392b';
  crown.crown = true;
  crates.push(crown);
  // A plank roof and a ball waiting on top, for weight.
  spawnPart(world, 'plank', cx, base - 26 - 3 * 53 - 40, 0);
  return crates;
}

export function presetBridge(world) {
  // Two pillars are static scenery; the bridge itself is the player's
  // job — the preset leaves two planks started and the rest to build.
  const y = PILLAR_LEFT.y - PILLAR_LEFT.h / 2 - 10;
  const left = spawnPart(world, 'plank', PILLAR_LEFT.x, y, 0);
  const right = spawnPart(world, 'plank', PILLAR_RIGHT.x, y, 0);
  // A steel ball waits on the left pillar, ready to roll across.
  const ball = spawnPart(world, 'ball', PILLAR_LEFT.x + 35, y - 40, 0);
  return { left, right, ball };
}

export function presetCatapult(world, seed = 23) {
  const bx = 940;
  const base = GROUND_Y;
  // Frame: a crate on the left and a stone post under the arm's
  // middle. The arm balances on the post like a seesaw — a real
  // contact, not a joint — so nothing drags the frame around, and it
  // holds its pose until the pin is cut.
  const back = spawnPart(world, 'crate', bx - 90, base - 26, 0);
  const post = makeBody({
    kind: 'post', shape: 'box', x: bx + 10, y: base - 30, w: 16, h: 60,
    density: 1, rest: 0.1, fric: 0.8, color: '#8d8578', static: true,
  });
  world.bodies.push(post);
  world.statics.push(post);
  // The arm rests across the post, its throwing (left) end low.
  // Clockwise spin flings that end up and to the right, toward the
  // target ring. The arm is three times as heavy as a plain beam, so
  // the crate riding on it cannot stall the swing with its own weight.
  const arm = spawnPart(world, 'beam', bx + 10, base - 80, -0.35);
  arm.catapultArm = true;
  arm.invMass /= 3;
  arm.invI /= 3;
  // The pin holds the throwing end down until the player fires.
  const anchor = makeBody({
    kind: 'anchor', shape: 'circle', x: bx - 79, y: base, r: 4,
    density: 1, rest: 0, fric: 0, color: '#000000', static: true,
  });
  world.bodies.push(anchor);
  const pin = makeJoint(anchor, arm, 0, 0, -89, 0, 'rod');
  pin.pin = true;
  world.joints.push(pin);
  // A crate sits in the arm's cup, ready to fly.
  const ammo = spawnPart(world, 'crate', bx - 79, base - 115, 0);
  ammo.catapultAmmo = true;
  return { back, post, arm, ammo, pin };
}

export function presetDomino(world, seed = 31) {
  const startX = 880;
  const gap = 42;
  const pieces = [];
  for (let i = 0; i < 5; i += 1) {
    const p = spawnPart(world, 'plank', startX + i * gap, GROUND_Y - 60, 0);
    // Stand the planks on end.
    p.angle = Math.PI / 2;
    p.x = startX + i * gap;
    p.y = GROUND_Y - 60;
    pieces.push(p);
  }
  const ball = spawnPart(world, 'ball', startX - 90, GROUND_Y - 22, 0);
  ball.vx = 320;
  return { pieces, ball };
}

export function presetStarterYard(world) {
  // The yard as it opens: a tower to topple, a bridge half built, a
  // catapult loaded, a few loose balls — and room to build.
  presetTower(world, 11);
  presetBridge(world);
  presetCatapult(world, 23);
  spawnPart(world, 'bouncy', 180, 300, 0);
  spawnPart(world, 'ball', 420, 200, 0);
  spawnPart(world, 'balloon', 700, 260, 0);
  spawnPart(world, 'wheel', 1150, GROUND_Y - 26, 0);
  spawnPart(world, 'plank', 1150, GROUND_Y - 70, 0.3);
}
