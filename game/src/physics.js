// Tumble Yard's own 2D physics: circles and boxes under gravity, with
// impulse collisions (including rotation), distance joints (rods and
// ropes) solved positionally, a mouse spring for dragging, and a tiny
// sleep system so a tower that has settled stops jittering. Fixed step,
// no Math.random anywhere in the step: the same inputs always give the
// same yard.
import { GRAVITY, GROUND_Y, STEP, VIEW, WALLS } from './config.js';

let nextBodyId = 1;
let nextJointId = 1;

export function makeBody(def) {
  const body = {
    id: nextBodyId,
    kind: def.kind,
    shape: def.shape,
    x: def.x,
    y: def.y,
    vx: 0,
    vy: 0,
    angle: def.angle ?? 0,
    av: 0,
    rest: def.rest,
    fric: def.fric,
    color: def.color,
    static: !!def.static,
    balloon: def.kind === 'balloon',
    bomb: def.kind === 'bomb',
    fuse: def.kind === 'bomb' ? 2.6 : 0,
    sleep: 0,
    asleep: false,
    grabbed: false,
    flash: 0,
  };
  if (def.shape === 'circle') {
    body.r = def.r;
    const m = Math.PI * def.r * def.r * def.density * 0.001;
    body.invMass = body.static ? 0 : 1 / m;
    body.invI = body.static ? 0 : 1 / (0.5 * m * def.r * def.r);
  } else {
    body.w = def.w;
    body.h = def.h;
    const m = def.w * def.h * def.density * 0.001;
    body.invMass = body.static ? 0 : 1 / m;
    body.invI = body.static ? 0 : 12 / (m * (def.w * def.w + def.h * def.h));
  }
  nextBodyId += 1;
  return body;
}

export function makeJoint(a, b, ax, ay, bx, by, type) {
  // Rest length from the true world anchors (local offsets rotated by
  // each body's angle), or a rod would yank its bodies together.
  const pa = jointAnchor(a, ax, ay);
  const pb = jointAnchor(b, bx, by);
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  return {
    id: nextJointId,
    a,
    b,
    ax,
    ay,
    bx,
    by,
    type, // 'rod' holds its length both ways; 'rope' only when stretched
    rest: Math.hypot(dx, dy),
    broken: false,
  };
}

// World-space anchor of a joint end, honouring the body's rotation.
export function jointAnchor(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function boxCorners(body) {
  const hw = body.w / 2;
  const hh = body.h / 2;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const pts = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return pts.map(([px, py]) => ({ x: body.x + px * c - py * s, y: body.y + px * s + py * c }));
}

function project(points, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const depth = a.r + b.r - dist;
  if (depth <= 0) return null;
  const nx = dist > 0.001 ? dx / dist : 1;
  const ny = dist > 0.001 ? dy / dist : 0;
  return { nx, ny, depth, px: a.x + nx * a.r, py: a.y + ny * a.r };
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const lx = (circle.x - box.x) * c - (circle.y - box.y) * s;
  const ly = (circle.x - box.x) * s + (circle.y - box.y) * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  let dx = lx - cx;
  let dy = ly - cy;
  let dist = Math.hypot(dx, dy);
  let depth;
  let nx;
  let ny;
  if (dist > 0.001) {
    depth = circle.r - dist;
    if (depth <= 0) return null;
    nx = dx / dist;
    ny = dy / dist;
  } else {
    // Centre inside the box: push out along the shallowest face.
    const px = hw - Math.abs(lx);
    const py = hh - Math.abs(ly);
    if (px < py) {
      depth = circle.r + px;
      nx = lx >= 0 ? 1 : -1;
      ny = 0;
    } else {
      depth = circle.r + py;
      nx = 0;
      ny = ly >= 0 ? 1 : -1;
    }
  }
  // Rotate the normal back to world space.
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  const wnx = nx * wc - ny * ws;
  const wny = nx * ws + ny * wc;
  return { nx: wnx, ny: wny, depth, px: box.x + cx * wc - cy * ws, py: box.y + cx * ws + cy * wc };
}

function pointInBox(p, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const lx = (p.x - box.x) * c - (p.y - box.y) * s;
  const ly = (p.x - box.x) * s + (p.y - box.y) * c;
  return Math.abs(lx) <= box.w / 2 + 1 && Math.abs(ly) <= box.h / 2 + 1;
}

function collideBoxBox(a, b) {
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = project(ca, axis.x, axis.y);
    const pb = project(cb, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  // Face the normal from A towards B.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact manifold: every corner of one box inside the other. A
  // stack needs two contact points or it tips over on one corner.
  const inside = [];
  for (const p of ca) if (pointInBox(p, b)) inside.push(p);
  for (const p of cb) if (pointInBox(p, a)) inside.push(p);
  let points;
  if (inside.length === 0) {
    // Edge-to-edge: fall back to the midpoint of the two centres.
    points = [{ px: (a.x + b.x) / 2, py: (a.y + b.y) / 2 }];
  } else if (inside.length === 1) {
    points = [{ px: inside[0].x, py: inside[0].y }];
  } else {
    // Keep the two points furthest apart along the tangent.
    const tx = -ny;
    const ty = nx;
    let p1 = inside[0];
    let p2 = inside[0];
    let d1 = Infinity;
    let d2 = -Infinity;
    for (const p of inside) {
      const d = p.x * tx + p.y * ty;
      if (d < d1) {
        d1 = d;
        p1 = p;
      }
      if (d > d2) {
        d2 = d;
        p2 = p;
      }
    }
    points = [
      { px: p1.x, py: p1.y },
      { px: p2.x, py: p2.y },
    ];
  }
  return { nx, ny, depth: bestDepth, points };
}

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const hit = collideCircleCircle(a, b);
    if (!hit) return null;
    return { nx: hit.nx, ny: hit.ny, depth: hit.depth, points: [{ px: hit.px, py: hit.py }] };
  }
  if (a.shape === 'circle' && b.shape === 'box') {
    const hit = collideCircleBox(a, b);
    if (!hit) return null;
    return { nx: -hit.nx, ny: -hit.ny, depth: hit.depth, points: [{ px: hit.px, py: hit.py }] };
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    const hit = collideCircleBox(b, a);
    if (!hit) return null;
    return { nx: hit.nx, ny: hit.ny, depth: hit.depth, points: [{ px: hit.px, py: hit.py }] };
  }
  return collideBoxBox(a, b);
}

function contactVelocity(a, b, px, py) {
  const rx1 = px - a.x;
  const ry1 = py - a.y;
  const rx2 = px - b.x;
  const ry2 = py - b.y;
  const vax = a.vx - a.av * ry1;
  const vay = a.vy + a.av * rx1;
  const vbx = b.vx - b.av * ry2;
  const vby = b.vy + b.av * rx2;
  return { rx1, ry1, rx2, ry2, rvx: vbx - vax, rvy: vby - vay };
}

function applyPointImpulse(a, b, px, py, ix, iy) {
  const rx1 = px - a.x;
  const ry1 = py - a.y;
  const rx2 = px - b.x;
  const ry2 = py - b.y;
  a.vx -= ix * a.invMass;
  a.vy -= iy * a.invMass;
  a.av -= a.invI * (rx1 * iy - ry1 * ix);
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  b.av += b.invI * (rx2 * iy - ry2 * ix);
}

function positionalCorrection(a, b, hit) {
  const total = a.invMass + b.invMass;
  if (total <= 0) return;
  const slop = 0.5;
  const percent = 0.6;
  const push = Math.max(hit.depth - slop, 0) * percent;
  const cx = (hit.nx * push) / total;
  const cy = (hit.ny * push) / total;
  a.x -= cx * a.invMass;
  a.y -= cy * a.invMass;
  b.x += cx * b.invMass;
  b.y += cy * b.invMass;
}

function solveJoints(joints) {
  for (const joint of joints) {
    if (joint.broken) continue;
    if (joint.type === 'weld') {
      solveWeld(joint);
      continue;
    }
    const pa = jointAnchor(joint.a, joint.ax, joint.ay);
    const pb = jointAnchor(joint.b, joint.bx, joint.by);
    let dx = pb.x - pa.x;
    let dy = pb.y - pa.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) continue;
    const diff = dist - joint.rest;
    if (joint.type === 'rope' && diff <= 0) continue;
    // A rod stretched far past its rest length snaps: builds can be
    // broken. The +60 slack is the weld's give: a weld's rest length
    // is near zero (its two anchors start at one point), so the break
    // is judged on how far the anchors have been pulled apart.
    if (joint.type === 'rod' && dist > joint.rest * 1.8 + 60) {
      joint.broken = true;
      continue;
    }
    solveDistance(joint.a, pa, joint.b, pb, diff);
  }
}

// One distance constraint between two world anchors, corrected at the
// anchors with rotation included.
function solveDistance(a, pa, b, pb, diff) {
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const rax = pa.x - a.x;
  const ray = pa.y - a.y;
  const rbx = pb.x - b.x;
  const rby = pb.y - b.y;
  const rnA = rax * ny - ray * nx;
  const rnB = rbx * ny - rby * nx;
  const k = a.invMass + b.invMass + a.invI * rnA * rnA + b.invI * rnB * rnB;
  if (k <= 0) return;
  const lambda = (diff / k) * 0.5;
  a.x += lambda * a.invMass * nx;
  a.y += lambda * a.invMass * ny;
  a.angle += lambda * a.invI * rnA;
  b.x -= lambda * b.invMass * nx;
  b.y -= lambda * b.invMass * ny;
  b.angle -= lambda * b.invI * rnB;
}

// A weld: two distance constraints at two points plus a hold on the
// relative angle, so welded parts act as one rigid piece. Two rods
// alone leave a floppy mode (their length barely changes as the parts
// rotate); the angle term is what makes a welded bridge span a gap.
// Pulled past its limits the weld snaps like any rod.
function solveWeld(joint) {
  const a = joint.a;
  const b = joint.b;
  for (const [ax, ay, bx, by] of [
    [joint.ax1, joint.ay1, joint.bx1, joint.by1],
    [joint.ax2, joint.ay2, joint.bx2, joint.by2],
  ]) {
    const pa = jointAnchor(a, ax, ay);
    const pb = jointAnchor(b, bx, by);
    const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    if (dist > 60) {
      joint.broken = true;
      return;
    }
    if (dist > 0.001) solveDistance(a, pa, b, pb, dist);
  }
  let dAngle = (b.angle - a.angle - joint.restAngle) % (Math.PI * 2);
  if (dAngle > Math.PI) dAngle -= Math.PI * 2;
  if (dAngle < -Math.PI) dAngle += Math.PI * 2;
  if (Math.abs(dAngle) > 0.9) {
    joint.broken = true;
    return;
  }
  const totalI = a.invI + b.invI;
  if (totalI <= 0) return;
  const corr = dAngle * 0.5;
  a.angle += (corr * a.invI) / totalI;
  b.angle -= (corr * b.invI) / totalI;
}

function integrate(body, gravityScale, dt) {
  if (body.static || body.asleep) return;
  body.vy += GRAVITY * gravityScale * dt;
  if (body.balloon) {
    // Balloons rise: buoyancy beats gravity, with extra drag.
    body.vy -= GRAVITY * gravityScale * 1.18 * dt;
    body.vx *= 0.985;
    body.vy *= 0.985;
  }
  body.vx *= 0.998;
  body.vy *= 0.998;
  body.av *= 0.99;
  const speed = Math.hypot(body.vx, body.vy);
  if (speed > 1400) {
    body.vx = (body.vx / speed) * 1400;
    body.vy = (body.vy / speed) * 1400;
  }
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  body.angle += body.av * dt;
}

function clampToWalls(body) {
  if (body.static) return;
  const left = body.shape === 'circle' ? body.x - body.r : body.x - body.w / 2;
  const right = body.shape === 'circle' ? body.x + body.r : body.x + body.w / 2;
  const top = body.shape === 'circle' ? body.y - body.r : body.y - body.h / 2;
  const bottom = body.shape === 'circle' ? body.y + body.r : body.y + body.h / 2;
  if (left < WALLS.left) {
    body.x += WALLS.left - left;
    if (body.vx < 0) body.vx = -body.vx * body.rest;
  }
  if (right > WALLS.right) {
    body.x -= right - WALLS.right;
    if (body.vx > 0) body.vx = -body.vx * body.rest;
  }
  if (top < WALLS.top) {
    body.y += WALLS.top - top;
    if (body.vy < 0) body.vy = -body.vy * body.rest;
  }
  if (bottom > GROUND_Y) {
    body.y -= bottom - GROUND_Y;
    if (body.vy > 0) {
      body.vy = -body.vy * body.rest;
      if (Math.abs(body.vy) < 24) body.vy = 0;
    }
    body.av *= 0.86;
    if (Math.abs(body.av) < 0.02) body.av = 0;
  }
}

function updateSleep(body) {
  if (body.static || body.grabbed) {
    body.asleep = false;
    body.sleep = 0;
    return;
  }
  const speed = Math.hypot(body.vx, body.vy) + Math.abs(body.av) * 30;
  if (speed < 6 && body.y + (body.shape === 'circle' ? body.r : body.h / 2) >= GROUND_Y - 2) {
    body.sleep += 1;
    if (body.sleep > 45) {
      body.asleep = true;
      body.vx = 0;
      body.vy = 0;
      body.av = 0;
    }
  } else {
    body.sleep = 0;
    body.asleep = false;
  }
}

function wake(body) {
  body.asleep = false;
  body.sleep = 0;
}

/**
 * One fixed step of the world. `events` collects what happened for
 * sound and particles: { impacts: [{x, y, power}], breaks: [...],
 * explosions: [...] }. `grab` is { body, x, y } or null.
 */
export function stepPhysics(world, events) {
  const dt = STEP / 2;
  for (let sub = 0; sub < 2; sub += 1) {
    for (const body of world.bodies) integrate(body, world.gravityScale, dt);
    // Mouse spring: pull the grabbed body's anchor toward the pointer.
    if (world.grab) {
      const { body, x, y } = world.grab;
      if (!body.static) {
        wake(body);
        const dx = x - body.x;
        const dy = y - body.y;
        body.vx += dx * 42 * dt;
        body.vy += dy * 42 * dt;
        body.av *= 0.9;
      }
    }
    const contacts = [];
    const bodies = world.bodies;
    for (let i = 0; i < bodies.length; i += 1) {
      for (let j = i + 1; j < bodies.length; j += 1) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.static && b.static) continue;
        if (a.asleep && b.asleep) continue;
        const hit = collide(a, b);
        if (hit) contacts.push([a, b, hit]);
      }
    }
    // One accumulated-impulse solver per contact point: the normal
    // impulse only ever grows (a contact never pulls), friction is
    // capped by the normal impulse so far, and the bounce target is
    // set from the first iteration's approach speed. That is what
    // keeps a stack of planks standing instead of spinning apart.
    const solvers = [];
    for (const [a, b, hit] of contacts) {
      const rest = Math.min(a.rest, b.rest);
      const tx = -hit.ny;
      const ty = hit.nx;
      for (const point of hit.points) {
        const { rx1, ry1, rx2, ry2 } = contactVelocity(a, b, point.px, point.py);
        const rn1 = rx1 * hit.ny - ry1 * hit.nx;
        const rn2 = rx2 * hit.ny - ry2 * hit.nx;
        const rt1 = rx1 * ty - ry1 * tx;
        const rt2 = rx2 * ty - ry2 * tx;
        const kn = a.invMass + b.invMass + a.invI * rn1 * rn1 + b.invI * rn2 * rn2;
        const kt = a.invMass + b.invMass + a.invI * rt1 * rt1 + b.invI * rt2 * rt2;
        solvers.push({
          a, b,
          nx: hit.nx, ny: hit.ny, tx, ty,
          px: point.px, py: point.py,
          depth: hit.depth / hit.points.length,
          kn, kt, rest,
          mu: Math.sqrt(a.fric * b.fric),
          jn: 0, jt: 0, target: 0,
        });
      }
    }
    for (let iter = 0; iter < 10; iter += 1) {
      for (const s of solvers) {
        if (s.kn <= 0 || s.kt <= 0) continue;
        const { rvx, rvy } = contactVelocity(s.a, s.b, s.px, s.py);
        const vn = rvx * s.nx + rvy * s.ny;
        if (iter === 0) s.target = Math.max(0, -s.rest * vn);
        const djn = -(vn - s.target) / s.kn;
        const jnNew = Math.max(0, s.jn + djn);
        const dj = jnNew - s.jn;
        if (dj !== 0) {
          applyPointImpulse(s.a, s.b, s.px, s.py, dj * s.nx, dj * s.ny);
          s.jn = jnNew;
        }
        const after = contactVelocity(s.a, s.b, s.px, s.py);
        const vt = after.rvx * s.tx + after.rvy * s.ty;
        const djt = -vt / s.kt;
        const jtNew = Math.max(-s.mu * s.jn, Math.min(s.mu * s.jn, s.jt + djt));
        const dtj = jtNew - s.jt;
        if (dtj !== 0) {
          applyPointImpulse(s.a, s.b, s.px, s.py, dtj * s.tx, dtj * s.ty);
          s.jt = jtNew;
        }
      }
      for (let k = 0; k < 4; k += 1) solveJoints(world.joints);
    }
    for (const s of solvers) {
      if (s.jn > 900) {
        events.impacts.push({ x: s.px, y: s.py, power: s.jn });
        s.a.flash = 4;
        s.b.flash = 4;
      }
      const p = { nx: s.nx, ny: s.ny, depth: s.depth, px: s.px, py: s.py };
      positionalCorrection(s.a, s.b, p);
    }
    for (const body of world.bodies) clampToWalls(body);
    for (const body of world.bodies) updateSleep(body);
  }
  // Fuses tick once per step, outside the substeps.
  for (const body of [...world.bodies]) {
    if (body.bomb && !body.static) {
      body.fuse -= STEP;
      if (body.fuse <= 0) events.explosions.push({ x: body.x, y: body.y, body });
    }
  }
  for (const body of world.bodies) {
    if (body.flash > 0) body.flash -= 1;
  }
}

export function explode(world, x, y, radius, power) {
  for (const body of world.bodies) {
    if (body.static) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius) continue;
    wake(body);
    const fall = 1 - dist / radius;
    const nx = dist > 1 ? dx / dist : 0;
    const ny = dist > 1 ? dy / dist : -1;
    const impulse = power * fall;
    body.vx += nx * impulse * body.invMass * 60;
    body.vy += ny * impulse * body.invMass * 60 - 160 * fall;
    body.av += (nx * 4 - 2) * fall;
  }
}
