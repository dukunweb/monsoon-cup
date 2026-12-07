// The ball: position and velocity in three dimensions, bounce, roll, spin that curls it in the air,
// the posts and crossbar, and the nets that catch it. It knows nothing of players; the match
// decides who controls it.
import { BALL, PITCH } from './config.js';

export const BALL_IN_PLAY = 0;
export const BALL_GOAL_WEST = 1; // crossed the west goal line inside the goal
export const BALL_GOAL_EAST = 2;
export const BALL_OUT_SIDE = 3;
export const BALL_OUT_END_WEST = 4;
export const BALL_OUT_END_EAST = 5;

const POST_RADIUS = 0.07;

export function createBall() {
  return { x: PITCH.length / 2, y: PITCH.width / 2, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, lastTouch: null, inNet: false, trail: [] };
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = ball.vy = ball.vz = 0;
  ball.spin = 0;
  ball.inNet = false;
  ball.trail.length = 0;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Sends the ball off with a ground speed toward (dx, dy), a vertical speed and a curl. */
export function kickBall(ball, dx, dy, speed, lift, spin = 0) {
  const l = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / l) * speed;
  ball.vy = (dy / l) * speed;
  ball.vz = lift;
  ball.spin = spin;
  ball.owner = null;
}

/** Bounces the ball off a post (a vertical cylinder at px, py) when it is below the bar. */
function hitPost(ball, px, py) {
  if (ball.z > PITCH.goalHeight + BALL.radius) return false;
  const dx = ball.x - px;
  const dy = ball.y - py;
  const d = Math.hypot(dx, dy);
  const min = POST_RADIUS + BALL.radius;
  if (d >= min || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= 1.7 * vn * nx;
    ball.vy -= 1.7 * vn * ny;
  }
  ball.x = px + nx * min;
  ball.y = py + ny * min;
  return true;
}

/** Keeps a ball that went in inside the net: it slows hard and drops. */
function holdInNet(ball, side) {
  const back = side < 0 ? -PITCH.goalDepth + BALL.radius : PITCH.length + PITCH.goalDepth - BALL.radius;
  if ((side < 0 && ball.x < back) || (side > 0 && ball.x > back)) {
    ball.x = back;
    ball.vx *= -0.15;
  }
  const top = PITCH.width / 2 - PITCH.goalWidth / 2 + BALL.radius;
  const bottom = PITCH.width / 2 + PITCH.goalWidth / 2 - BALL.radius;
  if (ball.y < top) {
    ball.y = top;
    ball.vy *= -0.2;
  }
  if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy *= -0.2;
  }
  if (ball.z > PITCH.goalHeight - BALL.radius) {
    ball.z = PITCH.goalHeight - BALL.radius;
    ball.vz = Math.min(0, ball.vz);
  }
}

/**
 * Moves a free ball one step and reports what it crossed: a goal, the touchline or a goal line.
 * Also returns 'post' or 'bar' events through the `hits` array so the match can play a sound.
 */
export function stepBall(ball, dt, hits) {
  const prevX = ball.x;
  if (ball.owner) return BALL_IN_PLAY;

  const airborne = ball.z > 0.01 || ball.vz > 0.01;
  if (airborne) {
    ball.vz -= BALL.gravity * dt;
    const drag = 1 - BALL.airDrag * dt;
    ball.vx *= drag;
    ball.vy *= drag;
    // Curl: the spin turns the flight sideways while the ball is in the air.
    if (ball.spin !== 0) {
      const turn = ball.spin * dt; // radians the flight path bends this step
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const vx = ball.vx * c - ball.vy * s;
      ball.vy = ball.vx * s + ball.vy * c;
      ball.vx = vx;
      ball.spin *= 1 - 0.5 * dt;
    }
  } else {
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > 0) {
      const next = Math.max(0, sp - (BALL.rollFriction + BALL.rollDamping * sp) * dt);
      ball.vx *= next / sp;
      ball.vy *= next / sp;
    }
    ball.spin = 0;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z < 0) {
    ball.z = 0;
    if (ball.vz < -1.2) {
      ball.vz = -ball.vz * BALL.bounce;
      ball.vx *= 0.86;
      ball.vy *= 0.86;
      hits.push('bounce');
    } else ball.vz = 0;
  }

  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();

  const mouthTop = PITCH.width / 2 - PITCH.goalWidth / 2;
  const mouthBottom = PITCH.width / 2 + PITCH.goalWidth / 2;

  if (ball.inNet) {
    holdInNet(ball, ball.x < PITCH.length / 2 ? -1 : 1);
    return BALL_IN_PLAY;
  }

  for (const gx of [0, PITCH.length]) {
    if (hitPost(ball, gx, mouthTop) || hitPost(ball, gx, mouthBottom)) hits.push('post');
    // Crossbar: a horizontal bar across the mouth at goal height.
    if (Math.abs(ball.x - gx) < 0.3 && ball.y > mouthTop && ball.y < mouthBottom && Math.abs(ball.z - PITCH.goalHeight) < BALL.radius + 0.06) {
      ball.vz = -Math.abs(ball.vz) * 0.6 - 0.5;
      ball.vx *= -0.35;
      hits.push('bar');
    }
  }

  const inMouth = ball.y > mouthTop && ball.y < mouthBottom && ball.z < PITCH.goalHeight;
  if (prevX >= 0 && ball.x < 0) {
    if (inMouth) {
      ball.inNet = true;
      return BALL_GOAL_WEST;
    }
    return BALL_OUT_END_WEST;
  }
  if (prevX <= PITCH.length && ball.x > PITCH.length) {
    if (inMouth) {
      ball.inNet = true;
      return BALL_GOAL_EAST;
    }
    return BALL_OUT_END_EAST;
  }
  if (ball.y < -0.1 || ball.y > PITCH.width + 0.1) return BALL_OUT_SIDE;
  return BALL_IN_PLAY;
}

/**
 * Where a free ball will be after `t` seconds on the ground, ignoring bounces: the AI uses it to
 * run onto passes instead of chasing the ball's current spot.
 */
export function predictBall(ball, t) {
  if (ball.owner) return { x: ball.owner.x, y: ball.owner.y };
  let x = ball.x;
  let y = ball.y;
  let vx = ball.vx;
  let vy = ball.vy;
  const dt = 0.05;
  for (let s = 0; s < t; s += dt) {
    const sp = Math.hypot(vx, vy);
    if (sp < 0.05) break;
    const next = Math.max(0, sp - (BALL.rollFriction + BALL.rollDamping * sp) * dt);
    vx *= next / sp;
    vy *= next / sp;
    x += vx * dt;
    y += vy * dt;
  }
  return { x, y };
}

/** Distance a ball kicked along the ground at `speed` rolls before it stops. */
export function rollDistance(speed) {
  let d = 0;
  let v = speed;
  const dt = 0.02;
  while (v > 0.05) {
    v = Math.max(0, v - (BALL.rollFriction + BALL.rollDamping * v) * dt);
    d += v * dt;
  }
  return d;
}

/** The ground speed a pass needs to arrive at `distance` with roughly `arrive` m/s left. */
export function passSpeedFor(distance, arrive = 3) {
  let lo = 2;
  let hi = 40;
  for (let i = 0; i < 18; i += 1) {
    const mid = (lo + hi) / 2;
    if (rollDistance(mid) - rollDistance(arrive) < distance) lo = mid;
    else hi = mid;
  }
  return hi;
}
