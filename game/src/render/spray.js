// Spray off the soaked pitch: sheets of water behind a slide tackle or a keeper's dive, a wake
// behind a ball skidding over the grass, a crown where it bounces, a burst off the boot when it is
// struck, and kicked-up drops under anyone sprinting or celebrating. Puddles throw twice as much.
// Seeded and stepped with the match, so a screenshot of the same moment shows the same drops.
import { projectRaw } from '../camera.js';
import { makeRandom } from '../math.js';
import { players } from '../match.js';
import { PUDDLES } from './weather.js';

const MAX = 600;
const GRAVITY = 9.8;

export function createSpray() {
  return { drops: [], rng: makeRandom(17), ballVz: 0 };
}

/** True when the spot (in metres) is standing water. */
export function inPuddle(x, y) {
  return PUDDLES.some((p) => ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 < 1);
}

/**
 * Throws `n` drops from (x, y, z). With a direction they fan out around it, otherwise all round;
 * `speed` is the sideways speed and `up` the upward speed, both in metres per second.
 */
export function emit(sp, x, y, z, n, speed, up, dir = null) {
  const { rng } = sp;
  const count = inPuddle(x, y) ? n * 2 : n;
  for (let i = 0; i < count; i += 1) {
    const a = dir === null ? rng.range(0, Math.PI * 2) : dir + rng.range(-0.75, 0.75);
    const s = speed * rng.range(0.35, 1);
    sp.drops.push({ x, y, z, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: up * rng.range(0.45, 1.2), age: 0, life: rng.range(0.35, 0.8), r: rng.range(0.6, 1.5) });
  }
  if (sp.drops.length > MAX) sp.drops.splice(0, sp.drops.length - MAX);
}

/** A burst where the ball is struck. */
export function strikeSpray(sp, ball, power) {
  if (ball.z > 0.4) return;
  emit(sp, ball.x, ball.y, 0.05, Math.round(6 + power * 0.5), 2 + power * 0.12, 2.5 + power * 0.1);
}

/** Moves the drops and makes new ones from what the players and the ball are doing. */
export function stepSpray(sp, match, dt) {
  const { rng } = sp;
  for (const p of players(match)) {
    const speed = Math.hypot(p.vx, p.vy);
    if (p.slide > 0 || p.dive > 0) {
      // A sheet of water off the leading boot, thrown forward and up.
      const dir = speed > 0.5 ? Math.atan2(p.vy, p.vx) : p.facing;
      emit(sp, p.x + Math.cos(dir) * 0.6, p.y + Math.sin(dir) * 0.6, 0.05, 3, 3.5 + speed * 0.35, 3.2, dir);
    } else if (p.celebrate > 0 && rng.chance(0.45)) {
      emit(sp, p.x, p.y, 0.02, 4, 2, 3);
    } else if (speed > 6 && rng.chance(inPuddle(p.x, p.y) ? 0.6 : 0.12)) {
      emit(sp, p.x, p.y, 0.02, 2, 1.2, 1.8, Math.atan2(-p.vy, -p.vx));
    }
  }
  const b = match.ball;
  if (!b.owner) {
    const speed = Math.hypot(b.vx, b.vy);
    if (b.z < 0.15 && speed > 5) emit(sp, b.x, b.y, 0.05, 1, 0.6 + speed * 0.08, 1.2 + speed * 0.06, Math.atan2(-b.vy, -b.vx) + Math.PI / 2 * (rng.chance(0.5) ? 1 : -1));
    if (sp.ballVz < -1.2 && b.vz > 0 && b.z < 0.3) emit(sp, b.x, b.y, 0.05, 12, 1.4 + speed * 0.1, 2 + Math.abs(sp.ballVz) * 0.25);
  }
  sp.ballVz = b.vz;

  for (const d of sp.drops) {
    d.age += dt;
    d.vz -= GRAVITY * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.z += d.vz * dt;
  }
  sp.drops = sp.drops.filter((d) => d.z > 0 && d.age < d.life);
}

/** The drops, as little bright beads catching the floodlights; drawn in the world layer. */
export function drawSpray(ctx, sp) {
  for (const d of sp.drops) {
    const p = projectRaw(d.x, d.y, d.z);
    const a = (1 - d.age / d.life) * 0.85;
    const r = Math.max(0.9, p.s * 0.075 * d.r);
    ctx.fillStyle = `rgba(225,240,255,${a.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
