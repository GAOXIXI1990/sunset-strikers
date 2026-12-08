// Sunset Strikers — every tuning number and colour in one place.
// The pitch is a fixed 1280x720 logical area; the renderer draws it 1:1,
// so no rule below depends on the screen size.

export const CANVAS = { width: 1280, height: 720 };

/** The pitch rectangle inside the canvas (stands sit above and below it). */
export const PITCH = { x: 60, y: 96, width: 1160, height: 480 };

/** Goal mouths: centred on each end line, opening onto the pitch. */
export const GOAL = { mouth: 150, depth: 26 };

export const STEP = 1 / 60;

/** A full match lasts two minutes of play. */
export const MATCH_SECONDS = 120;

/** How long the goal celebration holds the game after a goal. */
export const GOAL_CELEBRATION_SECONDS = 2.8;

/** Kick-off freeze after a restart, so the scorer can see the set-up. */
export const KICKOFF_FREEZE_SECONDS = 0.8;

export const BALL = {
  radius: 9,
  friction: 0.985,
  stopSpeed: 12,
  dribbleDistance: 20,
  controlRadius: 22,
  passSpeed: 520,
  shootSpeed: 780,
  shootLift: 260,
  gravity: 620,
  // After a kick, the kicker cannot take the ball back for this long, so
  // the ball gets a chance to leave their feet instead of being retaken
  // in the same step (pass: ~8.7 px, shot: ~13 px, both inside the
  // 37 px take radius). 0.3 s carries a pass ~150 px, well clear.
  noTakeSeconds: 0.3,
};

export const PLAYER = {
  radius: 15,
  baseSpeed: 205,
  sprintMultiplier: 1.38,
  tiredMultiplier: 0.72,
  tiredBelow: 22,
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 13,
  accel: 1500,
};

export const AI = {
  pressRadius: 260,
  chaseRadius: 320,
  keeperLine: 34,
  keeperSaveRadius: 40,
  keeperRushRadius: 150,
  teammateSpread: 150,
};

export const HOME_TEAM = {
  name: 'Sunset Strikers',
  short: 'SUN',
  shirt: '#e8501e',
  shirtDark: '#b93a10',
  shorts: '#2b2b33',
  number: '#ffffff',
  keeperShirt: '#f2c94c',
};

export const AWAY_TEAM = {
  name: 'Northgate Rovers',
  short: 'NOR',
  shirt: '#27408b',
  shirtDark: '#1a2c61',
  shorts: '#e8e8e8',
  number: '#ffffff',
  keeperShirt: '#37b24d',
};

/** Outfield line-ups: role and kick-off spot, in pitch fractions (0..1). */
export const FORMATION = [
  { role: 'keeper', x: 0.045, y: 0.5 },
  { role: 'defender', x: 0.28, y: 0.24 },
  { role: 'defender', x: 0.28, y: 0.76 },
  { role: 'midfield', x: 0.5, y: 0.32 },
  { role: 'forward', x: 0.66, y: 0.5 },
];

export const PALETTE = {
  page: '#101623',
  stand: '#1b2334',
  crowdDot: '#c8a24a',
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: '#f4f7ee',
  goalNet: '#e8eef2',
  goalPost: '#ffffff',
  ball: '#ffffff',
  ballShadow: 'rgba(0, 0, 0, 0.35)',
  hud: '#141a26',
  hudText: '#f4f7ee',
  hudMuted: '#9aa7bd',
  accent: '#ffb020',
  title: '#ffd166',
  panel: 'rgba(10, 14, 24, 0.82)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
