// Every tuning number and colour for Sunset Strikers in one place. The playfield is a
// fixed 1280x480 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. A match lasts MATCH_SECONDS of play; the clock on the
// scoreboard counts down from it.

export const FIELD = {
  width: 1280,
  height: 480,
  // The scoreboard strip across the top.
  hudHeight: 46,
  // The pitch itself, with room for the crowd around it.
  pitch: { x: 48, y: 58, width: 1184, height: 384 },
  goalDepth: 26,
  goalMouth: 112,
};

export const STEP = 1 / 60;
export const MATCH_SECONDS = 90;

/** How many players each side fields, goalkeeper included. */
export const TEAM_SIZE = 5;

export const PLAYER = {
  radius: 13,
  accel: 1500,
  maxSpeed: 238,
  sprintSpeed: 322,
  staminaMax: 100,
  staminaDrain: 26,
  staminaRegen: 17,
  staminaFloor: 20,
  tiredFactor: 0.85,
  kickRange: 30,
  dribbleRange: 24,
};

export const BALL = {
  radius: 8,
  friction: 0.95,
  maxSpeed: 940,
  passSpeed: 400,
  shootSpeed: 640,
  dribbleOffset: 16,
};

export const GOALKEEPER = {
  lineOffset: 26,
  trackSpeed: 200,
  rushSpeed: 250,
  rushRange: 130,
  /** A keeper only rushes a ball travelling slower than this; a struck shot beats him. */
  rushMaxBallSpeed: 450,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Sunset Strikers',
    short: 'SUN',
    colour: '#2ea8ff',
    dark: '#0b6fc4',
    trim: '#ffffff',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'Ember Rovers',
    short: 'EMB',
    colour: '#ff5340',
    dark: '#a11f10',
    trim: '#ffe9a8',
    attacksRight: false,
  },
};

/** Formation anchors, as fractions of the pitch, for each outfield shirt (1-4). */
export const FORMATION = {
  home: [
    { x: 0.3, y: 0.24 },
    { x: 0.3, y: 0.76 },
    { x: 0.55, y: 0.32 },
    { x: 0.55, y: 0.68 },
  ],
  away: [
    { x: 0.7, y: 0.24 },
    { x: 0.7, y: 0.76 },
    { x: 0.45, y: 0.32 },
    { x: 0.45, y: 0.68 },
  ],
};

export const PALETTE = {
  backdrop: '#0c1420',
  stand: '#16233a',
  grassA: '#2f9e4f',
  grassB: '#2a9247',
  line: '#eef6ee',
  hud: '#101a2c',
  hudEdge: '#2b3d5c',
  text: '#f4f7fa',
  muted: '#9fb0c8',
  gold: '#f5c542',
  ball: '#f8f9fa',
  panel: '#131f33',
  confetti: ['#f5c542', '#2ea8ff', '#ff5340', '#7ee081', '#ffffff'],
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-strikers.best';
