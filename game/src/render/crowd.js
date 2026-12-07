// The crowd: about four thousand fans on the stands, home colours at the west end, away colours at
// the east, neutrals in between. They sway with the tension, and when the ball crosses the line the
// scoring side's fans leap, wave scarves and throw confetti.
import { PITCH } from '../config.js';
import { projectRaw } from '../camera.js';
import { makeRandom } from '../math.js';

const NEUTRAL = ['#d9d4c7', '#8b97a8', '#5c6b80', '#c2a37a', '#3f4a5c', '#e6e1d4'];

export function createCrowd(teams) {
  const rng = makeRandom(23);
  const fans = [];
  const seat = (x, y, z, side) => {
    const p = projectRaw(x, y, z);
    // Side 0 = home end, 1 = away end; the middle of the far stand mixes both.
    const t = teams[side].club;
    const colour = rng.chance(0.72) ? t.crowd[rng.chance(0.65) ? 0 : 1] : rng.pick(NEUTRAL);
    fans.push({ x: p.x, y: p.y, s: p.s, side, colour, skin: rng.pick(['#f0c9a0', '#c98e62', '#8a5634', '#e0b088']), phase: rng.range(0, Math.PI * 2), flag: rng.chance(0.03) });
  };
  for (let r = 0; r < 18; r += 1) {
    for (let x = -26; x < PITCH.length + 26; x += 0.95) {
      if (rng.chance(0.08)) continue; // empty seats
      const side = x < PITCH.length / 2 - 6 ? 0 : x > PITCH.length / 2 + 6 ? 1 : rng.chance(0.5) ? 0 : 1;
      seat(x + rng.range(-0.2, 0.2), -6.8 - r * 1.6, 1.9 + r * 1.1, side);
    }
  }
  for (const side of [0, 1]) {
    for (let r = 0; r < 14; r += 1) {
      for (let y = -6; y < PITCH.width + 8; y += 1.05) {
        if (rng.chance(0.08)) continue;
        const x = side === 0 ? -7.8 - r * 1.6 : PITCH.length + 7.8 + r * 1.6;
        seat(x, y + rng.range(-0.2, 0.2), 1.9 + r * 1.1, side);
      }
    }
  }
  // Far fans first so nearer ones overlap them.
  fans.sort((a, b) => a.s - b.s);
  return { fans, confetti: [], rng: makeRandom(99) };
}

/**
 * Draws every fan. `excite` 0..1 sets how much they bob; `goalSide` (0/1 or -1) is the team whose
 * fans are celebrating; `t` is time in seconds.
 */
export function drawCrowd(ctx, crowd, t, excite, goalSide) {
  for (const f of crowd.fans) {
    const party = f.side === goalSide;
    const amp = party ? 6 : excite * 2.2;
    const hop = Math.max(0, Math.sin(t * (party ? 11 : 5) + f.phase)) * amp * f.s * 0.12;
    const w = Math.max(1.6, f.s * 0.42);
    const h = Math.max(2.2, f.s * 0.62);
    const y = f.y - hop;
    ctx.fillStyle = f.colour;
    ctx.fillRect(f.x - w / 2, y - h, w, h);
    ctx.fillStyle = f.skin;
    ctx.fillRect(f.x - w * 0.3, y - h - w * 0.55, w * 0.6, w * 0.55);
    if (party || (f.flag && excite > 0.5)) {
      // Arms (or a scarf) raised.
      ctx.fillStyle = party ? f.colour : f.skin;
      ctx.fillRect(f.x - w * 0.7, y - h - w * 1.1, w * 0.3, w * 1.1);
      ctx.fillRect(f.x + w * 0.4, y - h - w * 1.1, w * 0.3, w * 1.1);
    }
    if (f.flag) {
      const wave = Math.sin(t * 4 + f.phase) * 3;
      ctx.fillStyle = f.colour;
      ctx.fillRect(f.x, y - h - 12, 1, 12);
      ctx.fillRect(f.x + 1, y - h - 12 + wave * 0.3, 9, 6);
    }
  }
  drawConfetti(ctx, crowd, t);
}

/** Throws a burst of confetti from the scoring side's end of the ground. */
export function throwConfetti(crowd, colours, side) {
  const rng = crowd.rng;
  for (let i = 0; i < 220; i += 1) {
    const x = side === 0 ? rng.range(0, 420) : rng.range(860, 1280);
    crowd.confetti.push({ x, y: rng.range(-20, 140), vx: rng.range(-30, 30), vy: rng.range(-60, 30), c: rng.pick(colours), r: rng.range(0, 6), life: rng.range(2, 4) });
  }
}

export function stepConfetti(crowd, dt) {
  for (const c of crowd.confetti) {
    c.vy += 60 * dt;
    c.vx *= 1 - dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.life -= dt;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.life > 0);
}

function drawConfetti(ctx, crowd, t) {
  for (const c of crowd.confetti) {
    ctx.fillStyle = c.c;
    const w = 3 + Math.sin(t * 9 + c.r) * 2;
    ctx.fillRect(c.x, c.y, w, 3);
  }
}
