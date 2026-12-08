// Monsoon rain: slanted streaks in two depths that light up where they cross the floodlight beams,
// standing water on the pitch with rings where the drops land, and warm pools of light on the
// grass. Driven by a seeded generator and the clock, so a screenshot of the same moment looks the same.
import { PITCH, VIEW } from '../config.js';
import { projectRaw } from '../camera.js';
import { makeRandom } from '../math.js';

/** Puddles in world metres: { x, y, rx, ry } with the radii along the length and the width. */
export const PUDDLES = (() => {
  const rng = makeRandom(21);
  const out = [];
  for (let i = 0; i < 6; i += 1) out.push({ x: rng.range(6, PITCH.length - 6), y: rng.range(3, PITCH.width - 3), rx: rng.range(1.6, 3.2), ry: rng.range(0.8, 1.6) });
  // The goalmouths take the most wear and hold the most water.
  out.push({ x: 4.5, y: PITCH.width / 2 + 1, rx: 3.4, ry: 2.2 }, { x: PITCH.length - 4.5, y: PITCH.width / 2 - 1.5, rx: 3.6, ry: 2 });
  return out;
})();

/** Two floodlight beams, from the towers above the corners of the far stand, down onto the pitch. */
const BEAMS = [
  { from: [-60, -40], to: [[170, VIEW.height], [760, VIEW.height]] },
  { from: [VIEW.width + 60, -40], to: [[520, VIEW.height], [1110, VIEW.height]] },
];

export function createRain(count = 420) {
  const rng = makeRandom(3);
  const drops = [];
  for (let i = 0; i < count; i += 1) drops.push({ x: rng.range(0, VIEW.width + 200), y: rng.range(0, VIEW.height), v: rng.range(650, 950), l: rng.range(12, 24), a: rng.range(0.14, 0.32), w: 1 });
  // A nearer, sparser layer: thicker, longer and faster, as if just in front of the lens.
  for (let i = 0; i < 46; i += 1) drops.push({ x: rng.range(0, VIEW.width + 200), y: rng.range(0, VIEW.height), v: rng.range(1300, 1700), l: rng.range(38, 60), a: rng.range(0.1, 0.2), w: 2.2 });
  const splashes = [];
  for (let i = 0; i < 70; i += 1) splashes.push({ x: rng.range(0, PITCH.length), y: rng.range(0, PITCH.width), p: rng.range(0, 1), r: 1 });
  // Rings bloom more often on standing water.
  for (const pd of PUDDLES) {
    for (let i = 0; i < 5; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      const k = Math.sqrt(rng.range(0, 0.7));
      splashes.push({ x: pd.x + Math.cos(a) * pd.rx * k, y: pd.y + Math.sin(a) * pd.ry * k, p: rng.range(0, 1), r: 1.6 });
    }
  }
  return { drops, splashes };
}

function ellipsePath(ctx, pd, steps = 28) {
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const p = projectRaw(pd.x + Math.cos(a) * pd.rx, pd.y + Math.sin(a) * pd.ry);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

/** Standing water and the floodlights' pools of light, painted once into the stadium picture. */
export function drawWetPitch(ctx) {
  // Warm pools where the towers aim, and a cooler wash between them.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, a] of [[PITCH.length * 0.2, PITCH.width * 0.4, 300, 0.07], [PITCH.length * 0.8, PITCH.width * 0.4, 300, 0.07]]) {
    const c = projectRaw(x, y);
    const g = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, r);
    g.addColorStop(0, `rgba(255,244,205,${a})`);
    g.addColorStop(1, 'rgba(255,244,205,0)');
    ctx.fillStyle = g;
    ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2);
  }
  ctx.restore();
  for (const pd of PUDDLES) {
    const c = projectRaw(pd.x, pd.y);
    ellipsePath(ctx, pd);
    const g = ctx.createLinearGradient(0, c.y - pd.ry * c.s, 0, c.y + pd.ry * c.s);
    g.addColorStop(0, 'rgba(160,195,220,0.16)');
    g.addColorStop(0.5, 'rgba(10,45,35,0.22)');
    g.addColorStop(1, 'rgba(160,195,220,0.12)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,230,255,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // The floodlight caught on the water's surface.
    ctx.fillStyle = 'rgba(255,250,230,0.16)';
    ctx.beginPath();
    ctx.ellipse(c.x - pd.rx * c.s * 0.25, c.y - pd.ry * c.s * 0.25, pd.rx * c.s * 0.35, Math.max(1, pd.ry * c.s * 0.12), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Rings on the grass and the puddles, drawn in the world layer. */
export function drawSplashes(ctx, rain, t) {
  ctx.strokeStyle = 'rgba(225,242,255,0.45)';
  ctx.lineWidth = 0.8;
  for (const s of rain.splashes) {
    const k = (t * 1.3 + s.p) % 1;
    const p = projectRaw(s.x, s.y);
    ctx.globalAlpha = 1 - k;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, (1 + k * p.s * 0.5) * s.r, (0.5 + k * p.s * 0.15) * s.r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function streaks(ctx, rain, t, tint, boost) {
  for (const d of rain.drops) {
    const span = VIEW.height + d.l * 2;
    const y = (d.y + t * d.v) % span - d.l;
    const x = ((d.x - t * d.v * 0.22) % (VIEW.width + 200) + VIEW.width + 200) % (VIEW.width + 200) - 100;
    ctx.lineWidth = d.w;
    ctx.strokeStyle = `rgba(${tint},${Math.min(0.85, d.a * boost)})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - d.l * 0.22, y + d.l);
    ctx.stroke();
  }
}

function beamPath(ctx, b) {
  ctx.beginPath();
  ctx.moveTo(b.from[0], b.from[1]);
  ctx.lineTo(b.to[0][0], b.to[0][1]);
  ctx.lineTo(b.to[1][0], b.to[1][1]);
  ctx.closePath();
}

/** Streaks over everything, drawn in screen space; inside the beams the rain glows. */
export function drawRain(ctx, rain, t) {
  ctx.lineCap = 'round';
  streaks(ctx, rain, t, '200,220,255', 1);
  for (const b of BEAMS) {
    ctx.save();
    beamPath(ctx, b);
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(b.from[0], b.from[1], (b.to[0][0] + b.to[1][0]) / 2, VIEW.height);
    g.addColorStop(0, 'rgba(255,246,215,0.12)');
    g.addColorStop(0.6, 'rgba(255,246,215,0.03)');
    g.addColorStop(1, 'rgba(255,246,215,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    streaks(ctx, rain, t, '255,248,225', 1.6);
    ctx.restore();
  }
  ctx.lineCap = 'butt';
}
