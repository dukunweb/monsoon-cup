// Monsoon Cup: every tuning number in one place. Distances are metres, times seconds, speeds m/s.
// The pitch runs along x (0 = west goal line, LENGTH = east goal line) and across y
// (0 = far touchline, WIDTH = near touchline, the one closest to the broadcast camera).

export const STEP = 1 / 60;

export const PITCH = {
  length: 100,
  width: 64,
  goalWidth: 7.32,
  goalHeight: 2.44,
  goalDepth: 2.2,
  boxDepth: 16.5,
  boxWidth: 40.3,
  sixDepth: 5.5,
  sixWidth: 18.32,
  circle: 9.15,
  spot: 11,
};

export const VIEW = { width: 1280, height: 720 };

/** Broadcast camera: a pinhole above the near touchline, looking across the pitch. */
export const CAMERA = {
  distance: 190, // ground distance from camera to the near touchline
  height: 158,
  focal: 2250,
  farLineY: 168, // screen y of the far touchline at zoom 1
  playZoom: 1.32,
};

export const BALL = {
  radius: 0.22,
  gravity: 9.81,
  rollFriction: 2.6, // m/s² deceleration while rolling
  rollDamping: 0.35, // extra proportional damping while rolling
  airDrag: 0.06,
  bounce: 0.52,
  controlRadius: 0.95,
  controlHeight: 1.1,
};

export const PLAYER = {
  radius: 0.45,
  jog: 6.2,
  sprint: 8.4,
  accel: 22,
  dribbleSlowdown: 0.86,
  staminaDrain: 0.11, // per second of sprinting
  staminaRecover: 0.035, // per second not sprinting
  tiredSpeed: 0.78, // speed factor at zero stamina
  tackleRange: 1.35,
  slideRange: 2.6,
  slideTime: 0.55,
  slideCost: 0.08,
  kickCooldown: 0.28,
  stunTime: 0.7,
};

export const KICK = {
  passMin: 9,
  passMax: 26,
  lobLift: 0.55,
  shotMin: 16,
  shotMax: 33,
  shotChargeTime: 0.9, // seconds to reach full power
  overChargeLift: 9, // vertical speed added when the bar is pushed past the top
  passHoldForLob: 0.24,
};

export const MATCH = {
  halfSeconds: 120, // real seconds per half by default (the clock shows 45 match minutes)
  kickoffDelay: 1.1,
  goalPause: 3.6,
  restartDelay: 1.0,
  halftimePause: 3.2,
};

/** The four clubs of the Monsoon Cup: invented names, kits drawn from their home towns. */
export const TEAMS = [
  { id: 'herons', name: 'Harbor Herons', short: 'HRN', shirt: '#f4f1e6', trim: '#1a7bd6', shorts: '#13325c', skin: '#e2b48c', crowd: ['#f4f1e6', '#1a7bd6'] },
  { id: 'vipers', name: 'Volcano Vipers', short: 'VLC', shirt: '#d8312a', trim: '#ffcf3f', shorts: '#2b1210', skin: '#b67a52', crowd: ['#d8312a', '#ffcf3f'] },
  { id: 'monks', name: 'Tea Hill Monks', short: 'THM', shirt: '#3aa35b', trim: '#f2e9c9', shorts: '#f2e9c9', skin: '#c99068', crowd: ['#3aa35b', '#f2e9c9'] },
  { id: 'kites', name: 'Night Market Kites', short: 'NMK', shirt: '#7b3fe4', trim: '#ff8a1f', shorts: '#1b1035', skin: '#8f5a3c', crowd: ['#7b3fe4', '#ff8a1f'] },
];

/** Six a side: a keeper and five outfielders. Home spots are fractions of the half the team defends. */
export const FORMATION = [
  { role: 'GK', x: 0.03, y: 0.5, number: 1 },
  { role: 'DF', x: 0.22, y: 0.3, number: 4 },
  { role: 'DF', x: 0.22, y: 0.7, number: 5 },
  { role: 'MF', x: 0.48, y: 0.5, number: 8 },
  { role: 'FW', x: 0.78, y: 0.28, number: 9 },
  { role: 'FW', x: 0.78, y: 0.72, number: 11 },
];

export const SURNAMES = [
  ['Ardi', 'Okafor', 'Lindqvist', 'Prasetyo', 'Moreau', 'Tanaka'],
  ['Basri', 'Nwosu', 'Halvorsen', 'Wibowo', 'Ferreira', 'Kimura'],
  ['Castell', 'Adeyemi', 'Rinaldi', 'Santoso', 'Duval', 'Park'],
  ['Danu', 'Mensah', 'Kowalski', 'Hidayat', 'Rocha', 'Sato'],
];

export const DIFFICULTY = {
  easy: { reaction: 0.42, accuracy: 0.6, press: 0.75, keeper: 0.7 },
  normal: { reaction: 0.28, accuracy: 0.8, press: 0.9, keeper: 0.85 },
  hard: { reaction: 0.16, accuracy: 0.93, press: 1.0, keeper: 0.95 },
};
