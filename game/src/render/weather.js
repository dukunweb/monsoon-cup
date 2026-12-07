// Monsoon rain: slanted streaks in the floodlight glow and little splashes on the wet grass.
// Driven by a seeded generator and the clock, so a screenshot of the same moment looks the same.
import { PITCH, VIEW } from '../config.js';
import { projectRaw } from '../camera.js';
import { makeRandom } from '../math.js';

export function createRain(count = 320) {
  const rng = makeRandom(3);
  const drops = [];
  for (let i = 0; i < count; i += 1) drops.push({ x: rng.range(0, VIEW.width + 200), y: rng.range(0, VIEW.height), v: rng.range(600, 900), l: rng.range(10, 22), a: rng.range(0.12, 0.35) });
  const splashes = [];
  for (let i = 0; i < 70; i += 1) splashes.push({ x: rng.range(0, PITCH.length), y: rng.range(0, PITCH.width), p: rng.range(0, 1) });
  return { drops, splashes };
}

/** Splashes on the grass, drawn in the world layer. */
export function drawSplashes(ctx, rain, t) {
  ctx.strokeStyle = 'rgba(220,240,255,0.35)';
  ctx.lineWidth = 0.8;
  for (const s of rain.splashes) {
    const k = (t * 1.3 + s.p) % 1;
    const p = projectRaw(s.x, s.y);
    ctx.globalAlpha = 1 - k;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 1 + k * p.s * 0.5, 0.5 + k * p.s * 0.15, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Streaks over everything, drawn in screen space. */
export function drawRain(ctx, rain, t) {
  ctx.lineWidth = 1;
  for (const d of rain.drops) {
    const y = (d.y + t * d.v) % (VIEW.height + 40) - 20;
    const x = ((d.x - t * d.v * 0.22) % (VIEW.width + 200) + VIEW.width + 200) % (VIEW.width + 200) - 100;
    ctx.strokeStyle = `rgba(200,220,255,${d.a})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - d.l * 0.22, y + d.l);
    ctx.stroke();
  }
}
