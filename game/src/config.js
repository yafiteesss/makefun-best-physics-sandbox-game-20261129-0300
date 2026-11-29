// Tumble Yard — tuning constants, materials and the playfield.
// One job: every number the rest of the game agrees on lives here.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const GRAVITY = 980;
export const GROUND_Y = 560;
export const MAX_BODIES = 220;
export const MAX_JOINTS = 160;

// World bounds: the yard is fenced in on the left, right and top so
// nothing ever leaves the screen; the floor is the ground line.
export const WALLS = {
  left: -40,
  right: VIEW.width + 40,
  top: -80,
};

// Static scenery the challenges are built around: two stone pillars
// with a gap between them (the bridge challenge) and a target ring
// painted on the ground for the catapult challenge.
export const PILLAR_LEFT = { x: 430, y: 470, w: 70, h: 178 };
export const PILLAR_RIGHT = { x: 810, y: 470, w: 70, h: 178 };
export const TARGET_ZONE = { x: 1060, y: 480, w: 130, h: 80 };

// The part catalogue: what the toolbar offers, what it costs in the
// sandbox (nothing — it is a sandbox) and how it behaves.
export const PARTS = {
  plank: { label: 'Plank', key: '1', shape: 'box', w: 120, h: 18, density: 1.0, rest: 0.1, fric: 0.6, color: '#b07a3f' },
  beam: { label: 'Beam', key: '2', shape: 'box', w: 190, h: 22, density: 1.0, rest: 0.1, fric: 0.6, color: '#8f5f2c' },
  ball: { label: 'Steel Ball', key: '3', shape: 'circle', r: 22, density: 2.2, rest: 0.25, fric: 0.35, color: '#7d8aa0' },
  bouncy: { label: 'Bouncy Ball', key: '4', shape: 'circle', r: 20, density: 0.8, rest: 0.85, fric: 0.25, color: '#e4572e' },
  crate: { label: 'Crate', key: '5', shape: 'box', w: 52, h: 52, density: 0.9, rest: 0.05, fric: 0.7, color: '#c99a4b' },
  wheel: { label: 'Wheel', key: '6', shape: 'circle', r: 26, density: 1.4, rest: 0.3, fric: 0.08, color: '#3c3f4a' },
  balloon: { label: 'Balloon', key: '7', shape: 'circle', r: 24, density: 0.12, rest: 0.5, fric: 0.2, color: '#e86a92' },
  bomb: { label: 'Powder Keg', key: '8', shape: 'circle', r: 20, density: 1.6, rest: 0.2, fric: 0.5, color: '#5a3a28' },
};

// Challenges: goals beyond free play. Each one is checked every step.
export const CHALLENGES = [
  {
    id: 'bridge',
    title: 'Bridge the Gap',
    hint: 'Lay planks across the two stone pillars, then roll a steel ball from the left pillar to the right one.',
    reward: 500,
  },
  {
    id: 'tower',
    title: 'Topple the Tower',
    hint: 'Knock the red crown crate off the top of the tower — balls, kegs, anything goes.',
    reward: 400,
  },
  {
    id: 'launch',
    title: 'Launch the Crate',
    hint: 'Use the catapult (or build your own) to land a crate inside the painted target ring.',
    reward: 600,
  },
];

export const TOOL_ORDER = [
  'move', 'plank', 'beam', 'ball', 'bouncy', 'crate', 'wheel', 'balloon', 'bomb', 'rope', 'weld', 'erase',
];

export const TOOL_LABELS = {
  move: 'Move',
  plank: 'Plank',
  beam: 'Beam',
  ball: 'Steel Ball',
  bouncy: 'Bouncy',
  crate: 'Crate',
  wheel: 'Wheel',
  balloon: 'Balloon',
  bomb: 'Keg',
  rope: 'Rope',
  weld: 'Weld',
  erase: 'Erase',
};
