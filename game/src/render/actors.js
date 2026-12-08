// Everything on the grass that moves: the footballers (kit, number, running stride, slides and
// dives), the ball with its shadow, spin and speed trail, and the human's markers: the ring under
// the steered player, their stamina, the aim line and the shot power bar.
import { PITCH } from '../config.js';
import { projectRaw } from '../camera.js';

const BODY = 3.5; // players are drawn a little larger than life so kits read on a small screen
const KEEPER_KITS = ['#25d3c0', '#d6f24a'];

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

export function drawShadow(ctx, x, y, rx, ry, alpha = 0.35) {
  ctx.fillStyle = `rgba(0,10,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** The figure itself, feet at the origin, facing +x: legs, shorts, arms, shirt, head. */
function drawBody(ctx, p, s, swing, shirt, away) {
  const club = p.team.club;
  // Legs and socks.
  ctx.lineCap = 'round';
  for (const [k, sw] of [[0, swing], [1, -swing]]) {
    ctx.strokeStyle = k ? shade(club.skin, 0.85) : club.skin;
    ctx.lineWidth = s * 0.13;
    const hipX = (k ? -0.05 : 0.05) * s;
    const hipY = -s * 0.5;
    const footX = hipX + Math.sin(sw) * s * 0.5;
    const footY = -Math.cos(sw) * s * 0.02;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(footX, footY - s * 0.05);
    ctx.stroke();
    ctx.strokeStyle = club.trim;
    ctx.lineWidth = s * 0.14;
    ctx.beginPath();
    ctx.moveTo(hipX + (footX - hipX) * 0.55, hipY + (footY - hipY) * 0.55);
    ctx.lineTo(footX, footY - s * 0.05);
    ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.fillRect(footX - s * 0.06, footY - s * 0.07, s * 0.17, s * 0.07);
  }
  // Shorts.
  ctx.fillStyle = club.shorts;
  ctx.fillRect(-s * 0.17, -s * 0.62, s * 0.34, s * 0.17);
  // Arms behind the body swing opposite to the legs.
  ctx.strokeStyle = shade(club.skin, 0.8);
  ctx.lineWidth = s * 0.09;
  ctx.beginPath();
  ctx.moveTo(-s * 0.02, -s * 0.95);
  ctx.lineTo(-Math.sin(swing) * s * 0.3, -s * 0.66);
  ctx.stroke();
  // Shirt with a trim stripe.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(-s * 0.19, -s * 1.02, s * 0.38, s * 0.44, s * 0.08);
  ctx.fill();
  ctx.fillStyle = p.role === 'GK' ? '#111' : club.trim;
  ctx.fillRect(-s * 0.19, -s * 0.86, s * 0.38, s * 0.06);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Front arm.
  ctx.strokeStyle = club.skin;
  ctx.lineWidth = s * 0.09;
  ctx.beginPath();
  ctx.moveTo(s * 0.02, -s * 0.95);
  ctx.lineTo(Math.sin(swing) * s * 0.3 + (p.celebrate > 0 ? s * 0.1 : 0), p.celebrate > 0 ? -s * 1.35 : -s * 0.66);
  ctx.stroke();
  // Head and hair.
  ctx.fillStyle = club.skin;
  ctx.beginPath();
  ctx.arc(s * 0.02, -s * 1.15, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d140e';
  ctx.beginPath();
  ctx.arc(away ? s * 0.02 : -s * 0.01, -s * 1.19, s * 0.13, Math.PI * (away ? 0.9 : 1.05), Math.PI * (away ? 2.1 : 2.05));
  ctx.fill();
}

/** One footballer, drawn standing (or sliding, diving, celebrating) at their feet's screen point. */
export function drawPlayer(ctx, p, t) {
  const g = projectRaw(p.x, p.y, 0);
  const s = g.s * BODY;
  const club = p.team.club;
  const shirt = p.role === 'GK' ? KEEPER_KITS[p.team.index] : club.shirt;
  const flip = Math.cos(p.facing) < 0 ? -1 : 1;
  const away = Math.sin(p.facing) < -0.35; // running toward the far side: we see their back
  const lying = p.slide > 0 || p.dive > 0 || (p.stun > 0.3 && p.role !== 'GK');
  const swing = Math.sin(p.run) * Math.min(1, Math.hypot(p.vx, p.vy) / 5) * 0.55;
  // The monsoon has soaked the turf: each player stands on a dim, squashed mirror image of themselves.
  if (!lying) {
    ctx.save();
    ctx.globalAlpha = 0.26;
    ctx.translate(g.x, g.y + s * 0.02);
    ctx.scale(flip, -0.5);
    drawBody(ctx, p, s, swing, shirt, away);
    ctx.restore();
  }
  drawShadow(ctx, g.x + s * 0.15, g.y, s * 0.42, s * 0.12);
  // A ring in the club's trim colour under every player, so the sides read at a glance.
  ctx.strokeStyle = p.team.club.trim;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = Math.max(1.2, s * 0.05);
  ctx.beginPath();
  ctx.ellipse(g.x, g.y, s * 0.34, s * 0.11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (p.pressing && p.stun <= 0) {
    ctx.font = `800 ${Math.max(8, Math.round(s * 0.2))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const w = s * 0.62;
    ctx.fillStyle = '#e8392f';
    // Under the feet, so it never covers the name over the player you steer.
    ctx.fillRect(g.x - w / 2, g.y + s * 0.16, w, s * 0.24);
    ctx.fillStyle = '#fff';
    ctx.fillText('PRESS', g.x, g.y + s * 0.39);
  }

  const jump = p.celebrate > 0 ? Math.abs(Math.sin(t * 8 + p.slot)) * s * 0.35 : 0;

  ctx.save();
  ctx.translate(g.x, g.y);
  if (lying) {
    ctx.rotate(flip * (p.dive > 0 ? -1.25 : -1.35));
    ctx.translate(0, p.dive > 0 ? -s * 0.5 : 0);
  }
  if (flip < 0) ctx.scale(-1, 1);
  ctx.translate(0, -jump);
  drawBody(ctx, p, s, swing, shirt, away);
  ctx.restore();

  if (p.yellows > 0 && !lying) {
    ctx.fillStyle = '#ffd21f';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    for (let i = 0; i < p.yellows; i += 1) {
      ctx.fillRect(g.x + s * 0.24 + i * 4, g.y - jump - s * 1.32, s * 0.12, s * 0.17);
      ctx.strokeRect(g.x + s * 0.24 + i * 4, g.y - jump - s * 1.32, s * 0.12, s * 0.17);
    }
  }
  // Shirt number, drawn unflipped so it stays readable.
  if (!lying && s > 9) {
    ctx.fillStyle = p.role === 'GK' ? '#111' : shade(club.trim, 0.9);
    ctx.font = `800 ${Math.round(s * 0.24)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), g.x, g.y - jump - s * 0.72);
  }
}

/** The human's player: a bright ring at the feet, a pointer with the name, and a stamina strip. */
export function drawControlMarker(ctx, p, t) {
  const g = projectRaw(p.x, p.y, 0);
  const s = g.s * BODY;
  ctx.strokeStyle = '#ffe14d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(g.x, g.y, s * 0.55, s * 0.18, 0, 0, Math.PI * 2);
  ctx.stroke();
  const top = g.y - s * 1.5 - Math.sin(t * 6) * 1.5;
  ctx.fillStyle = '#ffe14d';
  ctx.beginPath();
  ctx.moveTo(g.x, top);
  ctx.lineTo(g.x - 5, top - 7);
  ctx.lineTo(g.x + 5, top - 7);
  ctx.fill();
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillText(p.name, g.x + 1, top - 8);
  ctx.fillStyle = '#fff';
  ctx.fillText(p.name, g.x, top - 9);
  // Stamina strip under the ring.
  const w = s * 1.1;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(g.x - w / 2, g.y + s * 0.26, w, 3);
  ctx.fillStyle = p.stamina > 0.5 ? '#5ef08a' : p.stamina > 0.25 ? '#ffd24d' : '#ff5a4d';
  ctx.fillRect(g.x - w / 2, g.y + s * 0.26, w * p.stamina, 3);
}

/** The team-mate a tap of pass would find: a cyan ring that pulses under their feet. */
export function drawPassTarget(ctx, p, t) {
  const g = projectRaw(p.x, p.y, 0);
  const s = g.s * BODY;
  const k = 1 + Math.sin(t * 7) * 0.08;
  ctx.strokeStyle = '#5fe3ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(g.x, g.y, s * 0.5 * k, s * 0.16 * k, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '800 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#5fe3ff';
  ctx.fillText('PASS', g.x, g.y + s * 0.22);
}

/** The aim: a dashed line from the ball to the target and a ring on the grass where it points. */
export function drawAim(ctx, ball, aim, power, t) {
  const a = projectRaw(ball.x, ball.y, 0);
  const b = projectRaw(aim.x, aim.y, 0);
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.lineDashOffset = -t * 30;
  ctx.strokeStyle = 'rgba(255,240,120,0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, b.s * 1.2, b.s * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (power > 0) drawPowerBar(ctx, a.x, a.y + a.s * 1.6, power);
}

/** The shot meter: fills green to yellow to red; past the top mark the shot will fly high. */
export function drawPowerBar(ctx, x, y, power) {
  const w = 54;
  const h = 7;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4);
  const f = Math.min(power, 1.45) / 1.45;
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, '#4ef07a');
  g.addColorStop(0.6, '#ffe14d');
  g.addColorStop(0.69, '#ff8a2a');
  g.addColorStop(1, '#ff3b30');
  ctx.fillStyle = g;
  ctx.fillRect(x - w / 2, y, w * f, h);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x - w / 2 + w * (1 / 1.45), y - 2, 1.5, h + 4);
}

/** The ball: shadow on the grass, a fading trail at speed, and the ball itself at its height. */
export function drawBall(ctx, ball) {
  const g = projectRaw(ball.x, ball.y, 0);
  const b = projectRaw(ball.x, ball.y, ball.z + 0.22);
  const r = Math.max(3, b.s * 0.42);
  drawShadow(ctx, g.x, g.y, r * (1.1 - Math.min(0.5, ball.z * 0.05)), r * 0.4, 0.45 - Math.min(0.3, ball.z * 0.03));
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 12 && !ball.owner && ball.trail.length > 2) {
    ctx.lineCap = 'round';
    for (let i = 1; i < ball.trail.length; i += 1) {
      const p0 = projectRaw(ball.trail[i - 1].x, ball.trail[i - 1].y, ball.trail[i - 1].z + 0.22);
      const p1 = projectRaw(ball.trail[i].x, ball.trail[i].y, ball.trail[i].z + 0.22);
      ctx.strokeStyle = `rgba(255,255,255,${(i / ball.trail.length) * 0.45})`;
      ctx.lineWidth = r * 1.4 * (i / ball.trail.length);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#fdfdf8';
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Panels that turn as the ball rolls.
  const turn = (ball.x + ball.y) * 1.6;
  ctx.fillStyle = '#e0412f';
  for (let i = 0; i < 3; i += 1) {
    const a = turn + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * r * 0.5, b.y + Math.sin(a) * r * 0.5, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
  ctx.stroke();
}

/** Depth for painter's order: things nearer the camera (larger y) are drawn later. */
export const depthOf = (y) => y;
export const GOAL_DEPTH = PITCH.width / 2 + PITCH.goalWidth / 2;
