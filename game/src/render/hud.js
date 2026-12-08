// What sits on the glass: the scoreboard and match clock, the commentary caption, the big GOAL!
// banner, a radar of the whole pitch and the pause card.
import { PITCH, VIEW } from '../config.js';
import { clockMinutes, STATE_GOAL, STATE_HALFTIME } from '../match.js';
import { drawCrest } from './crest.js';

function panel(ctx, x, y, w, h, r = 8, fill = 'rgba(8,14,26,0.82)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function text(ctx, str, x, y, size, colour = '#fff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

/** Top-left scoreboard: club crests and codes, the score, the clock and the half. */
export function drawScoreboard(ctx, match) {
  const [a, b] = match.teams;
  const x = 18;
  const y = 16;
  panel(ctx, x, y, 412, 92, 10);
  // Crests and club codes either side of the score.
  drawCrest(ctx, a.club, x + 22, y + 24, 34);
  drawCrest(ctx, b.club, x + 242, y + 24, 34);
  text(ctx, a.club.short, x + 42, y + 23, 21);
  text(ctx, b.club.short, x + 262, y + 23, 21);
  panel(ctx, x + 102, y + 6, 116, 34, 6, '#f4f1e6');
  text(ctx, `${match.score[0]}  –  ${match.score[1]}`, x + 160, y + 24, 24, '#0b1324', 'center', 900);
  // Clock.
  const m = clockMinutes(match);
  const over = match.time > match.halfSeconds;
  const shown = `${String(Math.min(m, match.half * 45)).padStart(2, '0')}:${String(Math.floor((match.time / match.halfSeconds) * 45 * 60) % 60).padStart(2, '0')}`;
  panel(ctx, x + 324, y + 6, 80, 34, 6, '#1a7bd6');
  const clock = match.shootout ? 'PENS' : over ? `${match.half * 45}+` : shown;
  text(ctx, clock, x + 364, y + 24, 20, '#fff', 'center', 800);
  // Possession bar in the two clubs' colours.
  const pa = match.stats[0].possession;
  const pb = match.stats[1].possession;
  const share = pa + pb > 0 ? pa / (pa + pb) : 0.5;
  const bx = x + 96;
  const bw = 220;
  ctx.fillStyle = a.club.shirt;
  ctx.fillRect(bx, y + 76, bw * share, 6);
  ctx.fillStyle = b.club.shirt;
  ctx.fillRect(bx + bw * share, y + 76, bw * (1 - share), 6);
  text(ctx, `${Math.round(share * 100)}%`, bx - 8, y + 79, 11, '#fff', 'right', 800);
  text(ctx, `${100 - Math.round(share * 100)}%`, bx + bw + 8, y + 79, 11, '#fff', 'left', 800);
  text(ctx, 'POSS', x + 12, y + 79, 10, 'rgba(255,255,255,0.6)', 'left', 800);
  const halfLabel = match.shootout ? 'SHOOT-OUT' : match.half === 1 ? '1ST HALF' : '2ND HALF';
  text(ctx, halfLabel, x + 12, y + 57, 11, match.shootout ? '#ffe14d' : 'rgba(255,255,255,0.75)', 'left', 700);
  text(ctx, `MONSOON CUP · ${match.stage || 'FRIENDLY'}`, x + 400, y + 57, 11, 'rgba(255,255,255,0.75)', 'right', 700);
}

/** Lower-third commentary line. */
export function drawCaption(ctx, match) {
  const c = match.caption;
  if (!c || match.state === STATE_GOAL || match.state === 'fulltime') return;
  const a = Math.min(1, c.t * 3, (c.life - c.t) * 6 + 0.2);
  ctx.globalAlpha = a;
  ctx.font = '800 20px system-ui, sans-serif';
  const w = ctx.measureText(c.text).width + 40;
  panel(ctx, VIEW.width / 2 - w / 2, 92, w, 36, 18, 'rgba(8,14,26,0.85)');
  text(ctx, c.text, VIEW.width / 2, 110, 20, '#ffe14d', 'center');
  ctx.globalAlpha = 1;
}

/** The goal banner: club colours sweeping across, GOAL! and the scorer. */
export function drawGoalBanner(ctx, match) {
  if (match.state !== STATE_GOAL) return;
  const team = match.teams[match.goalTeam];
  const k = Math.min(1, (3.6 - match.timer) * 3);
  const y = 520;
  ctx.save();
  ctx.translate(0, y);
  ctx.fillStyle = team.club.shirt;
  ctx.fillRect(VIEW.width * (1 - k), 0, VIEW.width, 110);
  ctx.fillStyle = team.club.trim;
  ctx.fillRect(0, 0, VIEW.width * k, 10);
  ctx.fillRect(VIEW.width * (1 - k), 100, VIEW.width, 10);
  ctx.globalAlpha = k;
  ctx.font = 'italic 900 78px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText('GOAL!', VIEW.width / 2, 48);
  ctx.fillStyle = team.club.trim;
  ctx.fillText('GOAL!', VIEW.width / 2, 48);
  const g = match.goals[match.goals.length - 1];
  if (g) text(ctx, `${g.name.toUpperCase()}  ${g.minute}'   ·   ${team.club.name.toUpperCase()}  ${match.score[0]}–${match.score[1]}`, VIEW.width / 2, 92, 16, team.club.shorts === team.club.shirt ? '#111' : '#0b1324', 'center', 900);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** A small radar of the whole pitch: every player as a dot in kit colour, the ball in white. */
export function drawRadar(ctx, match, controlled) {
  const w = 170;
  const h = (w * PITCH.width) / PITCH.length;
  const x = VIEW.width - w - 18;
  const y = 16;
  panel(ctx, x - 6, y - 6, w + 12, h + 12, 8, 'rgba(8,14,26,0.7)');
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  const sx = w / PITCH.length;
  for (const t of match.teams) {
    for (const p of t.players) {
      ctx.fillStyle = p === controlled ? '#ffe14d' : t.club.shirt;
      ctx.beginPath();
      ctx.arc(x + p.x * sx, y + p.y * sx, p === controlled ? 3.6 : 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = t.club.trim;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + match.ball.x * sx - 1.5, y + match.ball.y * sx - 1.5, 3, 3);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(4,8,16,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 200, 260, 400, 170, 14);
  text(ctx, 'PAUSED', VIEW.width / 2, 300, 36, '#fff', 'center', 900);
  text(ctx, 'P or Esc to resume', VIEW.width / 2, 350, 16, '#cfd8e6', 'center', 600);
  text(ctx, 'Enter to quit to the menu', VIEW.width / 2, 380, 16, '#cfd8e6', 'center', 600);
}

/** A one-line strip shown in the half-time break. */
export function drawHalftime(ctx, match) {
  if (match.state !== STATE_HALFTIME) return;
  panel(ctx, VIEW.width / 2 - 220, 300, 440, 90, 14);
  text(ctx, 'HALF TIME', VIEW.width / 2, 330, 28, '#ffe14d', 'center', 900);
  const [a, b] = match.teams;
  text(ctx, `${a.club.name} ${match.score[0]} – ${match.score[1]} ${b.club.name}`, VIEW.width / 2, 365, 16, '#fff', 'center', 700);
}


/** The shoot-out tally, top centre: each club's crest and a mark for every kick (scored, missed, to come). */
export function drawShootout(ctx, match) {
  const so = match.shootout;
  if (!so) return;
  const slots = Math.max(5, so.kicks[0].length, so.kicks[1].length);
  const w = 150 + slots * 34;
  const x = VIEW.width / 2 - w / 2;
  const y = 150;
  panel(ctx, x, y, w, 104, 12);
  text(ctx, 'PENALTY SHOOT-OUT', VIEW.width / 2, y + 15, 12, '#ffe14d', 'center', 900);
  match.teams.forEach((t, row) => {
    const ry = y + 44 + row * 38;
    drawCrest(ctx, t.club, x + 26, ry, 28);
    text(ctx, t.club.short, x + 46, ry, 16, '#fff', 'left', 900);
    for (let i = 0; i < slots; i += 1) {
      const cx = x + 118 + i * 34;
      const kick = so.kicks[row][i];
      const next = so.winner === null && row === so.turn && i === so.kicks[row].length;
      ctx.beginPath();
      ctx.arc(cx, ry, 11, 0, Math.PI * 2);
      ctx.fillStyle = kick === true ? '#2fbf5b' : kick === false ? '#d8312a' : 'rgba(255,255,255,0.12)';
      ctx.fill();
      if (next) {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffe14d';
        ctx.stroke();
      }
      if (kick !== undefined) text(ctx, kick ? '✓' : '✕', cx, ry + 1, 13, '#fff', 'center', 900);
    }
    const goals = so.kicks[row].filter(Boolean).length;
    text(ctx, String(goals), x + w - 18, ry, 22, '#fff', 'right', 900);
  });
}

/** When you are in goal for a kick: how to pick your dive, and the choice so far. */
export function drawDivePrompt(ctx, match) {
  const so = match.shootout;
  const label = so.guess < 0 ? 'DIVE: UP ▲' : so.guess > 0 ? 'DIVE: DOWN ▼' : 'STAY IN THE MIDDLE';
  panel(ctx, VIEW.width / 2 - 210, 266, 420, 40, 20, 'rgba(26,123,214,0.9)');
  text(ctx, `YOU'RE IN GOAL · ↑ / ↓ TO PICK A SIDE · ${label}`, VIEW.width / 2, 286, 13, '#fff', 'center', 900);
}
