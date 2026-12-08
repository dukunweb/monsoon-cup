// The stadium that never moves, painted once into an offscreen canvas at twice the view's size:
// a stormy evening sky, the stands and their roofs, floodlight towers, the mown pitch with every
// marking in perspective, the goals with their nets, and the advertising boards on the far side.
import { PITCH, VIEW } from '../config.js';
import { projectRaw } from '../camera.js';
import { makeRandom } from '../math.js';
import { drawWetPitch } from './weather.js';

const SCALE = 2;
const L = PITCH.length;
const W = PITCH.width;

/** Moves to/lines to a list of world points on the grass (or at height z). */
function path(ctx, pts, close = false) {
  ctx.beginPath();
  pts.forEach(([x, y, z = 0], i) => {
    const p = projectRaw(x, y, z);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  if (close) ctx.closePath();
}

function quad(ctx, x0, y0, x1, y1, fill) {
  path(ctx, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true);
  ctx.fillStyle = fill;
  ctx.fill();
}

function arc(ctx, cx, cy, r, a0, a1, steps = 48) {
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  path(ctx, pts);
  ctx.stroke();
}

function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 200);
  g.addColorStop(0, '#0b1324');
  g.addColorStop(1, '#1d2d44');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, 220);
  const rng = makeRandom(11);
  ctx.fillStyle = 'rgba(150,170,200,0.06)';
  for (let i = 0; i < 40; i += 1) {
    ctx.beginPath();
    ctx.ellipse(rng.range(0, VIEW.width), rng.range(-10, 60), rng.range(60, 160), rng.range(10, 26), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A sloping stand: rows rising away from the pitch, painted as bands of concrete and seats. */
function drawStands(ctx) {
  // Far stand, along the far touchline.
  for (let r = 18; r >= 0; r -= 1) {
    const y0 = -6 - r * 1.6;
    const z0 = 0.8 + r * 1.1;
    path(ctx, [[-30, y0, z0], [L + 30, y0, z0], [L + 30, y0 - 1.6, z0 + 1.1], [-30, y0 - 1.6, z0 + 1.1]], true);
    ctx.fillStyle = r % 2 ? '#1b2333' : '#222b3d';
    ctx.fill();
  }
  // Roof edge and its shadow over the top rows.
  path(ctx, [[-30, -36, 23], [L + 30, -36, 23], [L + 30, -38, 26], [-30, -38, 26]], true);
  ctx.fillStyle = '#0e131d';
  ctx.fill();
  // End stands behind each goal line.
  for (const side of [-1, 1]) {
    for (let r = 14; r >= 0; r -= 1) {
      const x0 = side < 0 ? -7 - r * 1.6 : L + 7 + r * 1.6;
      const x1 = x0 + side * 1.6;
      const z0 = 0.8 + r * 1.1;
      path(ctx, [[x0, -8, z0], [x0, W + 8, z0], [x1, W + 8, z0 + 1.1], [x1, -8, z0 + 1.1]], true);
      ctx.fillStyle = r % 2 ? '#1a2131' : '#212a3b';
      ctx.fill();
    }
  }
  // The concrete walkway between stands and pitch.
  quad(ctx, -7, -6, L + 7, W + 7, '#2b3340');
}

function drawFloodlights(ctx) {
  for (const x of [-22, L + 22]) {
    const base = projectRaw(x, -34, 0);
    const top = projectRaw(x, -34, 46);
    ctx.strokeStyle = '#3c4658';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
    ctx.fillStyle = '#dfe9ff';
    ctx.fillRect(top.x - 18, top.y - 8, 36, 12);
    const glow = ctx.createRadialGradient(top.x, top.y, 2, top.x, top.y, 140);
    glow.addColorStop(0, 'rgba(255,250,225,0.75)');
    glow.addColorStop(0.25, 'rgba(255,245,210,0.22)');
    glow.addColorStop(1, 'rgba(255,245,210,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(top.x - 140, top.y - 140, 280, 280);
  }
}

function drawGrass(ctx) {
  quad(ctx, -6, -4, L + 6, W + 4, '#2c7a3a');
  // Mowing stripes, ten across the length.
  for (let i = 0; i < 10; i += 1) {
    quad(ctx, i * 10, 0, i * 10 + 10, W, i % 2 ? '#2f8a40' : '#349647');
  }
  // Fine texture and wet sheen under the lights.
  const rng = makeRandom(5);
  for (let i = 0; i < 2600; i += 1) {
    const p = projectRaw(rng.range(-5, L + 5), rng.range(-3, W + 3));
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(0,40,10,0.18)' : 'rgba(190,255,190,0.08)';
    ctx.fillRect(p.x, p.y, 1.5, 1);
  }
  const sheen = ctx.createRadialGradient(VIEW.width / 2, 330, 40, VIEW.width / 2, 380, 620);
  sheen.addColorStop(0, 'rgba(255,255,230,0.10)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = sheen;
  path(ctx, [[-6, -4], [L + 6, -4], [L + 6, W + 4], [-6, W + 4]], true);
  ctx.fill();
}

function drawMarkings(ctx) {
  ctx.strokeStyle = 'rgba(245,250,240,0.92)';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  path(ctx, [[0, 0], [L, 0], [L, W], [0, W]], true);
  ctx.stroke();
  path(ctx, [[L / 2, 0], [L / 2, W]]);
  ctx.stroke();
  arc(ctx, L / 2, W / 2, PITCH.circle, 0, Math.PI * 2, 64);
  for (const side of [0, 1]) {
    const gx = side ? L : 0;
    const s = side ? -1 : 1;
    const bw = PITCH.boxWidth / 2;
    const sw = PITCH.sixWidth / 2;
    path(ctx, [[gx, W / 2 - bw], [gx + s * PITCH.boxDepth, W / 2 - bw], [gx + s * PITCH.boxDepth, W / 2 + bw], [gx, W / 2 + bw]]);
    ctx.stroke();
    path(ctx, [[gx, W / 2 - sw], [gx + s * PITCH.sixDepth, W / 2 - sw], [gx + s * PITCH.sixDepth, W / 2 + sw], [gx, W / 2 + sw]]);
    ctx.stroke();
    // The arc at the top of the box: the part of the spot's circle outside the area.
    const a = Math.acos((PITCH.boxDepth - PITCH.spot) / PITCH.circle);
    if (side) arc(ctx, L - PITCH.spot, W / 2, PITCH.circle, Math.PI - a, Math.PI + a, 24);
    else arc(ctx, PITCH.spot, W / 2, PITCH.circle, -a, a, 24);
    const spot = projectRaw(gx + s * PITCH.spot, W / 2);
    ctx.fillStyle = 'rgba(245,250,240,0.92)';
    ctx.fillRect(spot.x - 2, spot.y - 1, 4, 2);
    // Corner arcs.
    arc(ctx, gx, 0, 1, side ? Math.PI / 2 : 0, side ? Math.PI : Math.PI / 2, 8);
    arc(ctx, gx, W, 1, side ? Math.PI : -Math.PI / 2, side ? Math.PI * 1.5 : 0, 8);
  }
  const c = projectRaw(L / 2, W / 2);
  ctx.fillRect(c.x - 2, c.y - 1, 4, 2);
}

/** Corner flags: a thin pole and a triangle of cloth. */
function drawFlags(ctx) {
  for (const [x, y] of [[0, 0], [L, 0], [0, W], [L, W]]) {
    const b = projectRaw(x, y, 0);
    const t = projectRaw(x, y, 1.6);
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.fillStyle = '#ffb21f';
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + 9 * (x ? -1 : 1), t.y + 3);
    ctx.lineTo(t.x, t.y + 6);
    ctx.fill();
  }
}

/** The back half of a goal (net and back frame); the posts are drawn later, among the players. */
export function drawGoalNet(ctx, side) {
  const gx = side ? L : 0;
  const back = side ? L + PITCH.goalDepth : -PITCH.goalDepth;
  const y0 = W / 2 - PITCH.goalWidth / 2;
  const y1 = W / 2 + PITCH.goalWidth / 2;
  const h = PITCH.goalHeight;
  ctx.fillStyle = 'rgba(230,235,245,0.10)';
  path(ctx, [[gx, y0, h], [back, y0, h * 0.75], [back, y1, h * 0.75], [gx, y1, h]], true);
  ctx.fill();
  path(ctx, [[back, y0, 0], [back, y1, 0], [back, y1, h * 0.75], [back, y0, h * 0.75]], true);
  ctx.fill();
  ctx.strokeStyle = 'rgba(235,240,250,0.35)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i <= 12; i += 1) {
    const y = y0 + ((y1 - y0) * i) / 12;
    path(ctx, [[gx, y, h], [back, y, h * 0.75], [back, y, 0]]);
    ctx.stroke();
  }
  for (let i = 0; i <= 6; i += 1) {
    const z = (h * 0.75 * i) / 6;
    path(ctx, [[back, y0, z], [back, y1, z]]);
    ctx.stroke();
    path(ctx, [[gx, y0, h * (0.25 + i * 0.125)], [back, y0, z], [back, y0, 0]]);
    ctx.stroke();
    path(ctx, [[gx, y1, h * (0.25 + i * 0.125)], [back, y1, z], [back, y1, 0]]);
    ctx.stroke();
  }
}

/** The frame: two posts and the crossbar, white and slightly shaded. */
export function drawGoalFrame(ctx, side, zoom = 1) {
  const gx = side ? L : 0;
  const y0 = W / 2 - PITCH.goalWidth / 2;
  const y1 = W / 2 + PITCH.goalWidth / 2;
  const h = PITCH.goalHeight;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#f6f7fb';
  ctx.lineWidth = 3.2 / Math.max(1, zoom * 0.8);
  path(ctx, [[gx, y0, 0], [gx, y0, h], [gx, y1, h], [gx, y1, 0]]);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  path(ctx, [[gx + (side ? 0.1 : -0.1), y0, 0], [gx + (side ? 0.1 : -0.1), y0, h], [gx + (side ? 0.1 : -0.1), y1, h], [gx + (side ? 0.1 : -0.1), y1, 0]]);
  ctx.stroke();
}

const BRANDS = [
  ['MONSOON CUP', '#0f5fa8', '#ffffff'],
  ['KOPI GUNUNG', '#4a2a17', '#ffd59a'],
  ['RAINLINE BOOTS', '#121212', '#7cf2c8'],
  ['SAMBAL & CO.', '#b3261e', '#fff3d6'],
  ['TIDE AIR', '#ffffff', '#0b62c4'],
  ['BAYU MOBILE', '#ffcc00', '#1b1b1b'],
];

/** A row of advertising boards along the given line (y), from x0 to x1. */
export function drawBoards(ctx, y, x0, x1, height = 0.9) {
  const width = 12;
  let i = y < 0 ? 0 : 3;
  for (let x = x0; x < x1; x += width) {
    const [text, bg, fg] = BRANDS[i % BRANDS.length];
    i += 1;
    path(ctx, [[x, y, 0], [x + width - 0.3, y, 0], [x + width - 0.3, y, height], [x, y, height]], true);
    ctx.fillStyle = bg;
    ctx.fill();
    const a = projectRaw(x + width / 2, y, height / 2);
    const px = projectRaw(x + width, y, 0).x - projectRaw(x, y, 0).x;
    ctx.fillStyle = fg;
    ctx.font = `800 ${Math.max(6, a.s * 0.62)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, a.x, a.y + 0.5, px * 0.9);
  }
}

/** Paints the whole fixed stadium once and returns the offscreen canvas. */
export function buildStadium() {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.width * SCALE;
  canvas.height = VIEW.height * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(SCALE, SCALE);
  drawSky(ctx);
  drawFloodlights(ctx);
  drawStands(ctx);
  drawGrass(ctx);
  drawWetPitch(ctx);
  drawMarkings(ctx);
  drawBoards(ctx, -4.2, -8, L + 8);
  drawFlags(ctx);
  drawGoalNet(ctx, 0);
  drawGoalNet(ctx, 1);
  return canvas;
}
