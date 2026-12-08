// A footballer: where they stand, how fast they can run with the legs they have left (stamina),
// and the moves that touch the ball: dribble, pass, lofted ball, shot and slide tackle.
import { BALL, KICK, PITCH, PLAYER } from './config.js';
import { kickBall, passSpeedFor } from './ball.js';
import { clamp, norm } from './math.js';
import { emptyLog } from './ratings.js';

export function createPlayer(team, slot, spot, name) {
  return {
    team,
    slot,
    role: spot.role,
    number: spot.number,
    name,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 0,
    stamina: 1,
    sprinting: false,
    kickCd: 0,
    slide: 0,
    slideX: 0,
    slideY: 0,
    stun: 0,
    dive: 0,
    diveX: 0,
    diveY: 0,
    run: 0, // animation phase of the stride
    celebrate: 0,
    log: emptyLog(), // what they did this match, for the ratings
    want: { x: 0, y: 0, sprint: false }, // the move the brain or the human asks for this step
    homeX: 0,
    homeY: 0,
  };
}

/** Top speed right now, given stamina, sprinting and whether the ball is at their feet. */
export function topSpeed(p, hasBall) {
  const base = p.sprinting ? PLAYER.sprint : PLAYER.jog;
  const legs = PLAYER.tiredSpeed + (1 - PLAYER.tiredSpeed) * clamp(p.stamina / 0.6, 0, 1);
  return base * legs * (hasBall ? PLAYER.dribbleSlowdown : 1);
}

/** Moves a player one step toward the velocity their `want` asks for, spending or recovering stamina. */
export function stepPlayer(p, dt, hasBall) {
  p.kickCd = Math.max(0, p.kickCd - dt);
  if (p.celebrate > 0) p.celebrate = Math.max(0, p.celebrate - dt);

  if (p.stun > 0) {
    p.stun -= dt;
    p.vx *= 1 - 6 * dt;
    p.vy *= 1 - 6 * dt;
  } else if (p.slide > 0) {
    p.slide -= dt;
    const sp = 9.5 * clamp(p.slide / PLAYER.slideTime + 0.25, 0, 1);
    p.vx = p.slideX * sp;
    p.vy = p.slideY * sp;
    if (p.slide <= 0) p.stun = 0.35;
  } else if (p.dive > 0) {
    p.dive -= dt;
    p.vx = p.diveX;
    p.vy = p.diveY;
    if (p.dive <= 0) p.stun = 0.45;
  } else {
    const w = p.want;
    const wl = Math.hypot(w.x, w.y);
    p.sprinting = w.sprint && wl > 0.1 && p.stamina > 0.02;
    const top = topSpeed(p, hasBall) * Math.min(1, wl);
    const tx = wl > 0 ? (w.x / wl) * top : 0;
    const ty = wl > 0 ? (w.y / wl) * top : 0;
    const dvx = tx - p.vx;
    const dvy = ty - p.vy;
    const dl = Math.hypot(dvx, dvy);
    const maxDv = PLAYER.accel * dt * (hasBall ? 0.8 : 1);
    if (dl > maxDv) {
      p.vx += (dvx / dl) * maxDv;
      p.vy += (dvy / dl) * maxDv;
    } else {
      p.vx = tx;
      p.vy = ty;
    }
    if (wl > 0.1) p.facing = Math.atan2(w.y, w.x);
  }

  if (p.sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  else p.stamina = Math.min(1, p.stamina + PLAYER.staminaRecover * dt * (Math.hypot(p.vx, p.vy) < 3 ? 1.8 : 1));

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Players may step a little beyond the lines (to take throw-ins and corners) but not into the stands.
  p.x = clamp(p.x, -1.5, PITCH.length + 1.5);
  p.y = clamp(p.y, -1.5, PITCH.width + 1.5);
  const sp = Math.hypot(p.vx, p.vy);
  p.run += sp * dt * 1.7;
}

/** Keeps the ball glued just ahead of its owner's feet, a touch further when they sprint. */
export function dribble(p, ball) {
  const reach = 0.55 + (p.sprinting ? 0.35 : 0) + Math.sin(p.run * 2) * 0.08;
  ball.x = p.x + Math.cos(p.facing) * reach;
  ball.y = p.y + Math.sin(p.facing) * reach;
  ball.z = 0;
  ball.vx = p.vx;
  ball.vy = p.vy;
  ball.vz = 0;
}

/** True when the ball is near enough, and low enough, for this player to take it. */
export function canReachBall(p, ball) {
  if (p.stun > 0 || p.kickCd > 0) return false;
  const reach = BALL.controlRadius + (p.role === 'GK' ? 0.5 : 0);
  return ball.z < BALL.controlHeight + (p.role === 'GK' ? 1.3 : 0) && Math.hypot(ball.x - p.x, ball.y - p.y) < reach;
}

/** Plays a ground pass, or a lofted one when `lob`, so the ball arrives near (tx, ty). Error grows when tired. */
export function passBall(p, ball, tx, ty, lob, accuracy, rng) {
  const err = (1 - accuracy) * 0.09 + (1 - p.stamina) * 0.03;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx) + rng.range(-err, err);
  if (lob) {
    // Flight time grows with distance; pick the lift that lands it near the target.
    const flight = clamp(0.55 + d / 26, 0.7, 2.1);
    const ground = d / flight / 0.9;
    kickBall(ball, Math.cos(ang), Math.sin(ang), clamp(ground, 8, 28), flight * 4.9 * KICK.lobLift * 1.6, 0);
  } else {
    const speed = clamp(passSpeedFor(d, 4), KICK.passMin, KICK.passMax);
    kickBall(ball, Math.cos(ang), Math.sin(ang), speed, 0.4, 0);
  }
  p.kickCd = PLAYER.kickCooldown;
  p.facing = ang;
}

/**
 * Strikes at goal toward (tx, ty) with `power` 0..1+ (over 1 skies it). The shot rises with power,
 * curls when struck across the body, and loses accuracy when tired or off balance.
 */
export function shootBall(p, ball, tx, ty, power, accuracy, rng) {
  const over = Math.max(0, power - 1);
  const pw = clamp(power, 0, 1);
  const err = (1 - accuracy) * 0.12 + (1 - p.stamina) * 0.05 + over * 0.15 + (p.sprinting ? 0.025 : 0);
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const ang = Math.atan2(dy, dx) + rng.range(-err, err);
  const speed = KICK.shotMin + (KICK.shotMax - KICK.shotMin) * pw;
  const d = Math.hypot(dx, dy);
  // Enough lift to rise toward the bar over the distance, more with power, much more when over-hit.
  const flight = d / speed;
  const lift = clamp(1.2 + pw * 2.2 + flight * 3.2, 1, 7.5) + over * KICK.overChargeLift + rng.range(-0.6, 0.6);
  const across = Math.sin(ang - p.facing);
  kickBall(ball, Math.cos(ang), Math.sin(ang), speed, lift, clamp(-across * 0.9, -0.7, 0.7));
  p.kickCd = PLAYER.kickCooldown;
  p.facing = ang;
}

/** Starts a slide tackle in the given direction; it costs stamina and leaves the player on the floor. */
export function startSlide(p, dx, dy) {
  if (p.slide > 0 || p.stun > 0) return false;
  const n = norm(dx, dy);
  if (n.x === 0 && n.y === 0) return false;
  p.slide = PLAYER.slideTime;
  p.slideX = n.x;
  p.slideY = n.y;
  p.facing = Math.atan2(n.y, n.x);
  p.stamina = Math.max(0, p.stamina - PLAYER.slideCost);
  return true;
}

/** A keeper's dive toward a point, fast and committed. */
export function startDive(p, tx, ty, time) {
  if (p.dive > 0 || p.stun > 0) return;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const t = Math.max(0.18, time);
  p.dive = Math.min(0.55, t);
  p.diveX = clamp(dx / t, -9, 9);
  p.diveY = clamp(dy / t, -9, 9);
  p.facing = Math.atan2(dy, dx);
}
