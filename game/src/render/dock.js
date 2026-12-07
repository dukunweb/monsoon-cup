// The bottom dock of the match screen: the steered player's card (number, name, role, stamina and
// shot power), the live commentary feed with match minutes, and the team tactic switch with the
// controls beneath it.
import { VIEW } from '../config.js';
import { TACTIC_ORDER, TACTICS } from '../tactics.js';

const Y = VIEW.height - 64;
const ROLE_NAMES = { GK: 'KEEPER', DF: 'DEFENDER', MF: 'MIDFIELD', FW: 'FORWARD' };

function box(ctx, x, w, fill = 'rgba(8,14,26,0.86)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, Y, w, 54, 10);
  ctx.fill();
}

function label(ctx, str, x, y, size, colour, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function meter(ctx, x, y, w, f, colour) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, 6);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, f)), 6);
}

/** Player card: kit-coloured number tile, name and role, stamina and shot meters. */
function drawPlayerCard(ctx, p, power) {
  const x = 14;
  box(ctx, x, 290);
  if (!p) return;
  const club = p.team.club;
  ctx.fillStyle = club.shirt;
  ctx.beginPath();
  ctx.roundRect(x + 8, Y + 8, 38, 38, 6);
  ctx.fill();
  label(ctx, String(p.number), x + 27, Y + 28, 20, club.trim === '#f2e9c9' ? '#1b1b1b' : club.trim, 'center', 900);
  label(ctx, p.name.toUpperCase(), x + 56, Y + 15, 15, '#fff');
  label(ctx, `${ROLE_NAMES[p.role]} · ${club.short}`, x + 280, Y + 15, 10, '#9fb4d1', 'right', 800);
  label(ctx, 'STAMINA', x + 56, Y + 31, 9, '#9fb4d1');
  meter(ctx, x + 108, Y + 28, 170, p.stamina, p.stamina > 0.5 ? '#4ef07a' : p.stamina > 0.25 ? '#ffd24d' : '#ff5a4d');
  label(ctx, 'SHOT', x + 56, Y + 44, 9, '#9fb4d1');
  meter(ctx, x + 108, Y + 41, 170, Math.min(power, 1.45) / 1.45, power > 1 ? '#ff5a4d' : '#ffcf3f');
}

/** The last two commentary lines, newest at the bottom. */
function drawFeed(ctx, match) {
  const x = 314;
  const w = 470;
  box(ctx, x, w);
  label(ctx, 'LIVE', x + 12, Y + 14, 10, '#ff5a4d', 'left', 900);
  label(ctx, 'MATCH FEED', x + 42, Y + 14, 10, '#9fb4d1', 'left', 800);
  const lines = match.feed.slice(-2);
  lines.forEach((l, i) => {
    label(ctx, `${l.minute}'`, x + 12, Y + 30 + i * 15, 12, '#ffe14d', 'left', 900);
    label(ctx, l.text, x + 44, Y + 30 + i * 15, 12, i === lines.length - 1 ? '#fff' : '#b8c4d6', 'left', 600);
  });
  if (lines.length === 0) label(ctx, 'Kick off under the floodlights', x + 12, Y + 32, 12, '#b8c4d6', 'left', 600);
}

/** Tactic chips (1, 2, 3) with the active one lit, and the controls underneath. */
function drawTactics(ctx, team) {
  const x = 794;
  const w = VIEW.width - x - 14;
  box(ctx, x, w);
  label(ctx, 'TACTIC', x + 12, Y + 15, 10, '#9fb4d1', 'left', 800);
  let cx = x + 64;
  for (const name of TACTIC_ORDER) {
    const t = TACTICS[name];
    const on = team && team.tactic === name;
    const text = `${t.key} ${t.label}`;
    ctx.font = '800 11px system-ui, sans-serif';
    const tw = ctx.measureText(text).width + 16;
    ctx.fillStyle = on ? (name === 'press' ? '#ff6a2a' : '#1a7bd6') : 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.roundRect(cx, Y + 5, tw, 20, 10);
    ctx.fill();
    label(ctx, text, cx + tw / 2, Y + 15, 11, '#fff', 'center', 800);
    cx += tw + 6;
  }
  label(ctx, 'WASD move · SHIFT sprint · L-CLICK pass (hold: lob) · R-CLICK shoot / slide · Q switch', x + 12, Y + 40, 10, '#cfd8e6', 'left', 600);
}

/** The whole dock. `player` is the card's player, `power` the shot meter (0 when not charging). */
export function drawDock(ctx, match, team, player, power) {
  drawPlayerCard(ctx, player, power);
  drawFeed(ctx, match);
  drawTactics(ctx, team);
}
