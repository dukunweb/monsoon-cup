// How a goal replay looks: cinema bars, a blinking REPLAY tag, the slow-motion speed, a scrubber
// along the bottom, the scorer's line in the club's colours, and the ball's path drawn on the grass.
import { VIEW } from '../config.js';
import { projectRaw } from '../camera.js';
import { drawCrest } from './crest.js';

function text(ctx, str, x, y, size, colour = '#fff', align = 'left', weight = 800, font = 'system-ui, "Segoe UI", sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

/** The ball's path through the clip as a dotted line on the grass, in world space. */
export function drawBallPath(ctx, path, colour) {
  if (path.length < 2) return;
  ctx.save();
  ctx.setLineDash([5, 7]);
  ctx.lineCap = 'round';
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = colour;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  path.forEach((b, i) => {
    const s = projectRaw(b.x, b.y, 0);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.stroke();
  ctx.restore();
}

/** Everything on the glass during a replay. `k` is how far through the clip (0..1), `slow` the speed. */
export function drawReplayOverlay(ctx, match, clip, k, slow, t) {
  const bar = 58;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VIEW.width, bar);
  ctx.fillRect(0, VIEW.height - bar, VIEW.width, bar);
  // REPLAY tag, top left, with a blinking dot.
  ctx.fillStyle = '#d8232a';
  ctx.beginPath();
  ctx.roundRect(28, 13, 168, 32, 6);
  ctx.fill();
  if (Math.sin(t * 6) > -0.3) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(48, 29, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(124, 30);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  text(ctx, 'REPLAY', 0, 0, 22, '#fff', 'center', 900);
  ctx.restore();
  text(ctx, slow < 0.5 ? `◀◀  SLOW MOTION ×${slow.toFixed(1)}` : `◀◀  ×${slow.toFixed(1)}`, 214, 30, 14, '#ffe14d', 'left', 800);
  text(ctx, 'ANY KEY TO SKIP', VIEW.width - 28, 30, 12, 'rgba(255,255,255,0.6)', 'right', 700);
  // Scorer strip, bottom left, in the scoring club's colours.
  const g = match.goals[match.goals.length - 1];
  const team = clip.team !== null ? match.teams[clip.team] : g ? match.teams[g.team] : match.teams[0];
  const y = VIEW.height - bar;
  ctx.fillStyle = team.club.shirt;
  ctx.fillRect(0, y - 54, 520, 54);
  ctx.fillStyle = team.club.trim;
  ctx.fillRect(0, y - 6, 520, 6);
  drawCrest(ctx, team.club, 48, y - 28, 40);
  const ink = /^#(f|e|d)/i.test(team.club.shirt) ? '#0b1324' : '#fff';
  text(ctx, g ? `${g.name.toUpperCase()}  ${g.minute}'` : 'GOAL', 84, y - 36, 22, ink, 'left', 900);
  text(ctx, `${team.club.name.toUpperCase()}  ·  ${match.teams[0].club.short} ${match.score[0]}–${match.score[1]} ${match.teams[1].club.short}`, 84, y - 15, 12, ink, 'left', 800);
  // Scrubber along the bottom bar.
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(28, VIEW.height - 30, VIEW.width - 56, 4);
  ctx.fillStyle = '#d8232a';
  ctx.fillRect(28, VIEW.height - 30, (VIEW.width - 56) * k, 4);
  ctx.beginPath();
  ctx.arc(28 + (VIEW.width - 56) * k, VIEW.height - 28, 7, 0, Math.PI * 2);
  ctx.fill();
}
