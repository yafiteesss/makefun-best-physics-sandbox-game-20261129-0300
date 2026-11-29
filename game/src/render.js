// Everything Tumble Yard shows: the canvas scene (sky, yard, parts with
// material texture, joints, particles, ghost preview) and the DOM
// around it (title bar, challenge list, build toolbar). No images, no
// fonts from the network — all drawing is code.
import { CHALLENGES, GROUND_Y, PARTS, PILLAR_LEFT, PILLAR_RIGHT, TARGET_ZONE, TOOL_LABELS, TOOL_ORDER, VIEW } from './config.js';
import { jointAnchor } from './physics.js';

const CLOUDS = [
  { x: 140, y: 80, s: 1.0 },
  { x: 480, y: 55, s: 0.7 },
  { x: 820, y: 95, s: 1.2 },
  { x: 1120, y: 60, s: 0.8 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#7ec8f7');
  sky.addColorStop(0.55, '#bfe6fb');
  sky.addColorStop(1, '#e8f7e3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1150, 90, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
  ctx.beginPath();
  ctx.arc(1150, 90, 62, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift slowly.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  for (const c of CLOUDS) {
    const cx = ((c.x + time * 6) % (VIEW.width + 220)) - 110;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, 62 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 34 * c.s, c.y + 8 * c.s, 36 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 36 * c.s, c.y + 8 * c.s, 38 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#9ed08a';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(220, 460, 460, 545);
  ctx.quadraticCurveTo(700, 620, 940, 540);
  ctx.quadraticCurveTo(1120, 480, 1280, 555);
  ctx.lineTo(1280, GROUND_Y);
  ctx.lineTo(0, GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function drawGround(ctx) {
  // Dirt.
  ctx.fillStyle = '#8a6a45';
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = '#7a5c3a';
  for (let x = 24; x < VIEW.width; x += 72) {
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y + 34, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grass strip.
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(0, GROUND_Y, VIEW.width, 12);
  ctx.fillStyle = '#4c8a3d';
  for (let x = 8; x < VIEW.width; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x + 5, GROUND_Y - 9);
    ctx.lineTo(x + 10, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }
  // Target ring for the catapult challenge.
  ctx.strokeStyle = '#e4572e';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(TARGET_ZONE.x, TARGET_ZONE.y, TARGET_ZONE.w, TARGET_ZONE.h);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(228, 87, 46, 0.12)';
  ctx.fillRect(TARGET_ZONE.x, TARGET_ZONE.y, TARGET_ZONE.w, TARGET_ZONE.h);
  ctx.fillStyle = '#e4572e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TARGET', TARGET_ZONE.x + TARGET_ZONE.w / 2, TARGET_ZONE.y - 8);
}

function drawPillar(ctx, def) {
  ctx.fillStyle = '#8d8578';
  ctx.fillRect(def.x - def.w / 2, def.y - def.h / 2, def.w, def.h);
  ctx.strokeStyle = '#6f675c';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i += 1) {
    const y = def.y - def.h / 2 + (def.h / 4) * i;
    ctx.beginPath();
    ctx.moveTo(def.x - def.w / 2, y);
    ctx.lineTo(def.x + def.w / 2, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#a39a8b';
  ctx.fillRect(def.x - def.w / 2 - 4, def.y - def.h / 2 - 8, def.w + 8, 12);
  ctx.fillStyle = '#5d564c';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STONE', def.x, def.y + 6);
}

function drawBody(ctx, body, time) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.shape === 'circle') {
    const r = body.r;
    if (body.kind === 'ball') {
      const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#cdd6e4');
      g.addColorStop(0.6, '#7d8aa0');
      g.addColorStop(1, '#4c5566');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#39404d';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (body.kind === 'bouncy') {
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#ff8a5c');
      g.addColorStop(1, '#c23a1d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    } else if (body.kind === 'wheel') {
      ctx.fillStyle = '#2e3138';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#17191d';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = '#c9ced6';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
        ctx.stroke();
      }
      ctx.fillStyle = '#e8b64c';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.kind === 'balloon') {
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#ffb3c8');
      g.addColorStop(1, '#d6336c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.9, r * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.45, r * 0.18, r * 0.28, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a6a45';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.05);
      ctx.quadraticCurveTo(6, r * 1.5, 0, r * 1.9);
      ctx.stroke();
    } else if (body.kind === 'bomb') {
      ctx.fillStyle = '#5a3a28';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3a2417';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = '#d8c49a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd94d';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KABOOM', 0, 1);
      ctx.textBaseline = 'alphabetic';
      // Fuse spark: blinks faster as the fuse runs out.
      const blink = Math.sin(time * 18) > 0;
      if (blink) {
        ctx.fillStyle = '#ffdf3d';
        ctx.beginPath();
        ctx.arc(0, -r - 4, 4 + Math.sin(time * 30) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (body.kind === 'rope') {
      ctx.fillStyle = '#d8c49a';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a8895c';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else {
    const w = body.w;
    const h = body.h;
    if (body.kind === 'plank' || body.kind === 'beam') {
      ctx.fillStyle = body.color;
      roundRect(ctx, -w / 2, -h / 2, w, h, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(90, 55, 20, 0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120, 75, 30, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 8, -h / 4);
      ctx.lineTo(w / 2 - 8, -h / 4);
      ctx.moveTo(-w / 2 + 8, h / 4);
      ctx.lineTo(w / 2 - 8, h / 4);
      ctx.stroke();
      ctx.fillStyle = '#5a3714';
      for (const nx of [-w / 2 + 10, w / 2 - 10]) {
        ctx.beginPath();
        ctx.arc(nx, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (body.kind === 'crate') {
      ctx.fillStyle = body.crown ? '#c0392b' : body.color;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = body.crown ? '#7d241a' : '#8a6a2f';
      ctx.lineWidth = 3;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2);
      ctx.lineTo(w / 2, h / 2);
      ctx.moveTo(w / 2, -h / 2);
      ctx.lineTo(-w / 2, h / 2);
      ctx.stroke();
      if (body.crown) {
        ctx.fillStyle = '#ffd94d';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
        ctx.textBaseline = 'alphabetic';
      }
    } else if (body.kind === 'pillar') {
      // Pillars are drawn by drawPillar in world space; here only a
      // fallback box so a rotated static never looks empty.
      ctx.fillStyle = body.color;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    } else if (body.kind === 'post') {
      // The catapult's stone fulcrum post.
      ctx.fillStyle = '#8d8578';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#a39a8b';
      ctx.fillRect(-w / 2 - 3, -h / 2 - 5, w + 6, 8);
      ctx.strokeStyle = '#6f675c';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    }
  }
  if (body.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${body.flash / 8})`;
    if (body.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, body.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-body.w / 2, -body.h / 2, body.w, body.h);
    }
  }
  ctx.restore();
}

function drawJoints(ctx, world) {
  for (const j of world.joints) {
    if (j.type === 'weld') {
      // A weld is two short dowels, one each side of the seam.
      for (const [ax, ay, bx, by] of [
        [j.ax1, j.ay1, j.bx1, j.by1],
        [j.ax2, j.ay2, j.bx2, j.by2],
      ]) {
        const a = jointAnchor(j.a, ax, ay);
        const b = jointAnchor(j.b, bx, by);
        ctx.strokeStyle = '#6b4a22';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.fillStyle = '#3d2a12';
        for (const p of [a, b]) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      continue;
    }
    const a = jointAnchor(j.a, j.ax, j.ay);
    const b = jointAnchor(j.b, j.bx, j.by);
    if (j.type === 'rod') {
      ctx.strokeStyle = '#6b4a22';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = '#3d2a12';
      for (const p of [a, b]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Rope: a sagging curve between the two anchors.
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 + 14;
      ctx.strokeStyle = '#d8c49a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.stroke();
    }
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, world, input) {
  const tool = world.tool;
  if (!PARTS[tool] || !input || !input.moved) return;
  const def = PARTS[tool];
  const x = input.mouse.x;
  const y = input.mouse.y;
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.translate(x, y);
  if (def.shape === 'circle') {
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(0, 0, def.r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = def.color;
    roundRect(ctx, -def.w / 2, -def.h / 2, def.w, def.h, 4);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(x, y, (def.r ?? def.w / 2) + 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawWorld(ctx, world, input) {
  const time = world.time;
  drawSky(ctx, time);
  drawGround(ctx);
  drawPillar(ctx, PILLAR_LEFT);
  drawPillar(ctx, PILLAR_RIGHT);
  drawJoints(ctx, world);
  for (const body of world.bodies) {
    if (body.kind === 'pillar' || body.kind === 'ground' || body.kind === 'wall' || body.kind === 'anchor') continue;
    drawBody(ctx, body, time);
  }
  drawParticles(ctx, world);
  // Drag line from the pointer to the grabbed body.
  if (world.grab) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(world.grab.x, world.grab.y);
    ctx.lineTo(world.grab.body.x, world.grab.body.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawGhost(ctx, world, input);
  if (world.paused) {
    ctx.fillStyle = 'rgba(20, 30, 50, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Space to resume', VIEW.width / 2, VIEW.height / 2 + 28);
  }
}

// ---- DOM: title bar, challenges, toolbar --------------------------------

export function buildUI(world, actions) {
  const top = document.getElementById('topbar');
  top.innerHTML = '';
  const title = document.createElement('div');
  title.className = 'title';
  title.innerHTML = '<b>TUMBLE YARD</b><span>physics sandbox</span>';
  top.appendChild(title);

  const stats = document.createElement('div');
  stats.className = 'stats';
  stats.id = 'stats';
  top.appendChild(stats);

  const challenges = document.createElement('div');
  challenges.className = 'challenges';
  challenges.id = 'challenges';
  for (const c of CHALLENGES) {
    const el = document.createElement('div');
    el.className = 'challenge';
    el.id = `challenge-${c.id}`;
    el.innerHTML = `<span class="tick">○</span><span class="cname">${c.title}</span><span class="chint">${c.hint}</span>`;
    challenges.appendChild(el);
  }
  top.appendChild(challenges);

  const msg = document.createElement('div');
  msg.className = 'message';
  msg.id = 'message';
  top.appendChild(msg);

  const bar = document.getElementById('toolbar');
  bar.innerHTML = '';
  const tools = document.createElement('div');
  tools.className = 'tools';
  for (const name of TOOL_ORDER) {
    const btn = document.createElement('button');
    btn.className = 'tool';
    btn.id = `tool-${name}`;
    btn.dataset.tool = name;
    btn.textContent = TOOL_LABELS[name];
    btn.title = name === 'move' ? 'Drag parts around (0)' : name === 'erase' ? 'Click a part to remove it' : name === 'weld' ? 'Click two parts to weld them' : name === 'rope' ? 'Drop a hanging rope' : `Place a ${TOOL_LABELS[name].toLowerCase()}`;
    btn.addEventListener('click', () => actions.setTool(name));
    tools.appendChild(btn);
  }
  bar.appendChild(tools);

  const acts = document.createElement('div');
  acts.className = 'actions';
  const mk = (id, label, fn, titleText) => {
    const b = document.createElement('button');
    b.className = 'act';
    b.id = id;
    b.textContent = label;
    b.title = titleText;
    b.addEventListener('click', fn);
    acts.appendChild(b);
    return b;
  };
  mk('act-fire', 'Fire!', () => actions.fire(), 'Fire the catapult (F)');
  mk('act-quake', 'Quake', () => actions.quake(), 'Shake the whole yard (Q)');
  mk('act-gravity', 'Gravity: Earth', () => actions.cycleGravity(), 'Cycle gravity: Earth / Moon / Jupiter (G)');
  mk('act-pause', 'Pause', () => actions.togglePause(), 'Pause / resume (Space)');
  mk('act-mute', 'Sound: On', () => actions.toggleMute(), 'Mute / unmute (M)');
  mk('act-clear', 'Clear', () => actions.clear(), 'Clear everything you built (C)');
  bar.appendChild(acts);

  const presets = document.createElement('div');
  presets.className = 'presets';
  presets.innerHTML = '<span>Presets:</span>';
  for (const [id, label] of [['tower', 'Tower'], ['bridge', 'Bridge'], ['catapult', 'Catapult'], ['domino', 'Domino']]) {
    const b = document.createElement('button');
    b.className = 'preset';
    b.textContent = label;
    b.addEventListener('click', () => actions.preset(id));
    presets.appendChild(b);
  }
  bar.appendChild(presets);
}

export function syncUI(world) {
  const stats = document.getElementById('stats');
  if (stats) {
    const parts = world.bodies.filter((b) => !b.static).length;
    const done = Object.values(world.challenges).filter((c) => c.done).length;
    stats.textContent = `Score ${world.score} · Parts ${parts} · Welds ${world.welds} · Challenges ${done}/3 · Gravity ${world.gravityName}`;
  }
  for (const c of CHALLENGES) {
    const el = document.getElementById(`challenge-${c.id}`);
    if (!el) continue;
    const done = world.challenges[c.id].done;
    el.classList.toggle('done', done);
    el.querySelector('.tick').textContent = done ? '✓' : '○';
  }
  const msg = document.getElementById('message');
  if (msg) {
    msg.textContent = world.time < world.messageUntil ? world.message : '';
  }
  for (const name of TOOL_ORDER) {
    const btn = document.getElementById(`tool-${name}`);
    if (btn) btn.classList.toggle('active', world.tool === name);
  }
  const pause = document.getElementById('act-pause');
  if (pause) pause.textContent = world.paused ? 'Resume' : 'Pause';
  const gravity = document.getElementById('act-gravity');
  if (gravity) gravity.textContent = `Gravity: ${world.gravityName}`;
  const mute = document.getElementById('act-mute');
  if (mute) mute.textContent = world.muted ? 'Sound: Off' : 'Sound: On';
}
