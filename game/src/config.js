// Shared constants for Comet Cup Soccer: pitch size, teams, match length, tuning.
// Every number here is picked for a 960x600 logical canvas; nothing is loaded
// from the network, so all art is drawn from these values at run time.

export const VIEW_W = 960;
export const VIEW_H = 600;

// Pitch rectangle (the scoreboard bar sits above it).
export const PITCH = { x: 48, y: 84, w: 864, h: 456 };
export const PITCH_CX = PITCH.x + PITCH.w / 2;
export const PITCH_CY = PITCH.y + PITCH.h / 2;

// Goals sit on the left and right touchlines.
export const GOAL_HALF = 46; // half the goal mouth height
export const GOAL_DEPTH = 14;

export const MATCH_SECONDS = 120; // one full match = 120 real seconds = 90 game minutes
export const QUICK_MATCH_SECONDS = 30; // ?quick=1: short match for play-testing

export const PLAYER_R = 13;
export const BALL_R = 8;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Crimson Comets',
    short: 'COM',
    kit: '#e23b3b', // shirt
    trim: '#ffffff', // shorts / socks trim
    skin: '#f2c89b',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Azure Arrows',
    short: 'ARR',
    kit: '#2f6fe0',
    trim: '#ffd23f',
    skin: '#8a5a3b',
    attackDir: -1, // attacks the left-hand goal
  },
};

// Formation spots, as fractions of the pitch from each team's own goal line.
export const FORMATION = [
  { role: 'GK', fx: 0.04, fy: 0.5 },
  { role: 'DF', fx: 0.26, fy: 0.28 },
  { role: 'DF', fx: 0.26, fy: 0.72 },
  { role: 'FW', fx: 0.52, fy: 0.32 },
  { role: 'FW', fx: 0.52, fy: 0.68 },
];

export const TUNING = {
  walkSpeed: 175,
  sprintSpeed: 255,
  sprintDrain: 26, // stamina per second while sprinting
  staminaRegen: 13, // stamina per second while not sprinting
  lowStaminaSpeed: 0.72, // speed factor under 25 stamina
  dribbleSpeed: 0.86, // speed factor while carrying the ball
  ballFriction: 0.85, // ground friction per second (exponential)
  ballAirDrag: 0.25,
  gravity: 950, // px/s^2 pulling a lifted ball down
  passSpeed: 430,
  shootSpeed: 560,
  shootLift: 210, // upward velocity that makes a shot rise
  tackleRange: 20,
  pickupRange: 20,
  passCooldown: 0.35,
  goalCelebrateSeconds: 2.6,
};
