// Full-screen cards: the title menu (pick your club, the opponent, friendly or cup, difficulty and length)
// drawn over a live computer-vs-computer match, and the full-time report with the goals, the team stats,
// every player's rating and the man of the match.
import { TEAMS, VIEW } from '../config.js';
import { drawCrest } from './crest.js';
import { shootoutGoals } from '../shootout.js';
import { manOfTheMatch, rate } from '../ratings.js';

export const LENGTHS = [
  { label: '2 min halves', seconds: 120 },
  { label: '3 min halves', seconds: 180 },
  { label: '1 min halves', seconds: 60 },
];
export const LEVELS = ['easy', 'normal', 'hard'];

function panel(ctx, x, y, w, h, r = 12, fill = 'rgba(8,14,26,0.88)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function text(ctx, str, x, y, size, colour = '#fff', align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

/** A small shirt icon in a club's colours. */
export function drawShirt(ctx, club, x, y, s) {
  ctx.fillStyle = club.shirt;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.5, y - s * 0.45);
  ctx.lineTo(x - s * 0.2, y - s * 0.55);
  ctx.lineTo(x + s * 0.2, y - s * 0.55);
  ctx.lineTo(x + s * 0.5, y - s * 0.45);
  ctx.lineTo(x + s * 0.62, y - s * 0.1);
  ctx.lineTo(x + s * 0.36, y - s * 0.02);
  ctx.lineTo(x + s * 0.36, y + s * 0.5);
  ctx.lineTo(x - s * 0.36, y + s * 0.5);
  ctx.lineTo(x - s * 0.36, y - s * 0.02);
  ctx.lineTo(x - s * 0.62, y - s * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = club.trim;
  ctx.fillRect(x - s * 0.36, y + s * 0.02, s * 0.72, s * 0.1);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawLogo(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.04);
  ctx.font = 'italic 900 74px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0b1324';
  ctx.strokeText('MONSOON CUP', 0, 0);
  const g = ctx.createLinearGradient(0, -36, 0, 36);
  g.addColorStop(0, '#ffe14d');
  g.addColorStop(1, '#ff8a1f');
  ctx.fillStyle = g;
  ctx.fillText('MONSOON CUP', 0, 0);
  ctx.restore();
  text(ctx, 'SIX-A-SIDE FOOTBALL UNDER THE FLOODLIGHTS AND THE RAIN', x, y + 52, 15, '#cfe3ff', 'center', 700);
}

/** The settings gear: a cog drawn in code, with its click region. */
export function drawGear(ctx, x, y, r = 18) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(8,14,26,0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e6ecf5';
  for (let i = 0; i < 8; i += 1) {
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-r * 0.16, -r * 0.95, r * 0.32, r * 0.4);
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(8,14,26,1)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return { x: x - r - 6, y: y - r - 6, w: (r + 6) * 2, h: (r + 6) * 2, action: 'settings' };
}

/** One side of the match-up: the crest large, the club's name, kit and arrows to change it. */
function drawClubCard(ctx, club, x, label, key, focused, t) {
  const y = 212;
  panel(ctx, x, y, 330, 300, 18, focused ? 'rgba(26,123,214,0.5)' : 'rgba(8,14,26,0.85)');
  ctx.fillStyle = club.shirt;
  ctx.fillRect(x, y, 330, 6);
  ctx.fillStyle = club.trim;
  ctx.fillRect(x, y + 6, 330, 3);
  text(ctx, label, x + 165, y + 30, 13, '#9fb4d1', 'center', 800);
  const bob = Math.sin(t * 2 + x) * 3;
  drawCrest(ctx, club, x + 165, y + 128 + bob, 140);
  text(ctx, club.name.toUpperCase(), x + 165, y + 232, 24, '#fff', 'center', 900);
  drawShirt(ctx, club, x + 140, y + 270, 30);
  ctx.fillStyle = club.shorts;
  ctx.fillRect(x + 168, y + 262, 22, 14);
  text(ctx, '◀', x + 30, y + 128, 34, '#ffe14d');
  text(ctx, '▶', x + 300, y + 128, 34, '#ffe14d');
  return [
    { x, y: y + 88, w: 60, h: 80, action: `${key}-` },
    { x: x + 270, y: y + 88, w: 60, h: 80, action: `${key}+` },
  ];
}

/**
 * The title menu: your club on the left, the opponent on the right, VS between, difficulty and
 * length below, and the settings gear. Returns the clickable regions.
 */
export function drawTitle(ctx, menu, t) {
  const regions = [];
  ctx.fillStyle = 'rgba(4,8,16,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawLogo(ctx, VIEW.width / 2, 100);
  regions.push(...drawClubCard(ctx, TEAMS[menu.home], 150, 'YOUR CLUB', 'home', menu.focus === 0, t));
  regions.push(...drawClubCard(ctx, TEAMS[menu.away], 800, menu.mode === 'cup' ? 'SEMI-FINAL OPPONENT' : 'OPPONENT', 'away', menu.focus === 1, t));
  ctx.save();
  ctx.translate(640, 350);
  ctx.rotate(-0.08);
  ctx.font = 'italic 900 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0b1324';
  ctx.strokeText('VS', 0, 0);
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('VS', 0, 0);
  ctx.restore();
  text(ctx, 'ESTADIO MONZÓN · 21:30 · HEAVY RAIN', 640, 410, 12, '#cfe3ff', 'center', 700);
  const opts = [
    [`MODE: ${menu.mode === 'cup' ? 'CUP' : 'FRIENDLY'}`, 'mode', 2],
    [`DIFFICULTY: ${menu.level.toUpperCase()}`, 'level', 3],
    [`LENGTH: ${LENGTHS[menu.length].label.toUpperCase()}`, 'length', 4],
  ];
  opts.forEach(([label, action, idx], i) => {
    const x = 262 + i * 258;
    panel(ctx, x, 532, 240, 44, 12, menu.focus === idx ? 'rgba(26,123,214,0.55)' : 'rgba(8,14,26,0.85)');
    text(ctx, label, x + 120, 554, 14, '#fff');
    regions.push({ x, y: 532, w: 240, h: 44, action });
  });
  const pulse = 1 + Math.sin(t * 4) * 0.03;
  ctx.save();
  ctx.translate(640, 620);
  ctx.scale(pulse, pulse);
  panel(ctx, -150, -28, 300, 56, 28, menu.focus === 5 ? '#ffe14d' : '#ffcf3f');
  text(ctx, menu.mode === 'cup' ? 'START THE CUP ▸' : 'KICK OFF ▸', 0, 1, 26, '#0b1324', 'center', 900);
  ctx.restore();
  regions.push({ x: 490, y: 592, w: 300, h: 56, action: 'start' });
  text(ctx, '←→ change club · ↑↓ choose · ENTER or click to play · O settings', 640, 678, 13, '#cfd8e6', 'center', 600);
  regions.push(drawGear(ctx, VIEW.width - 44, 44));
  return regions;
}

/** The settings card: sound, rain, camera, difficulty and match length, each a click to change. */
export function drawSettings(ctx, settings) {
  const regions = [];
  ctx.fillStyle = 'rgba(4,8,16,0.7)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 390, 120, 500, 470, 18);
  text(ctx, 'SETTINGS', 640, 162, 28, '#ffe14d', 'center', 900);
  const rows = [
    ['SOUND', settings.sound ? 'ON' : 'OFF', 'sound'],
    ['RAIN', settings.rain ? 'ON' : 'OFF', 'rain'],
    ['CAMERA', settings.zoom ? 'FOLLOW (ZOOMED)' : 'WHOLE PITCH', 'zoom'],
    ['DIFFICULTY', settings.level.toUpperCase(), 'level'],
    ['MATCH LENGTH', LENGTHS[settings.length].label.toUpperCase(), 'length'],
  ];
  rows.forEach(([label, value, action], i) => {
    const y = 200 + i * 62;
    panel(ctx, 420, y, 440, 50, 12, 'rgba(255,255,255,0.07)');
    text(ctx, label, 440, y + 25, 15, '#9fb4d1', 'left', 800);
    panel(ctx, 640, y + 8, 200, 34, 17, value === 'OFF' ? 'rgba(255,255,255,0.15)' : '#1a7bd6');
    text(ctx, value, 740, y + 25, 13, '#fff', 'center', 900);
    regions.push({ x: 420, y, w: 440, h: 50, action });
  });
  panel(ctx, 565, 520, 150, 44, 22, '#ffcf3f');
  text(ctx, 'DONE', 640, 543, 18, '#0b1324', 'center', 900);
  regions.push({ x: 565, y: 520, w: 150, h: 44, action: 'close' });
  return regions;
}

const STATS_X = 420; // centre of the team-stats column
const STATS_W = 300;

function statRow(ctx, label, a, b, y, pct = false) {
  const total = a + b || 1;
  text(ctx, pct ? `${Math.round((a / total) * 100)}%` : String(a), STATS_X - STATS_W / 2 - 14, y, 17, '#fff', 'right', 800);
  text(ctx, pct ? `${Math.round((b / total) * 100)}%` : String(b), STATS_X + STATS_W / 2 + 14, y, 17, '#fff', 'left', 800);
  text(ctx, label, STATS_X, y - 12, 11, '#9fb4d1', 'center', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(STATS_X - STATS_W / 2, y + 2, STATS_W, 6);
  return a + b ? a / (a + b) : 0.5;
}

/** A rating in a rounded badge, green for a great game, amber for a decent one, grey below. */
function ratingBadge(ctx, value, x, y, big = false) {
  const w = big ? 64 : 40;
  const h = big ? 40 : 22;
  panel(ctx, x - w / 2, y - h / 2, w, h, h / 2, value >= 8 ? '#2fbf71' : value >= 6.5 ? '#ffcf3f' : '#56627a');
  text(ctx, value.toFixed(1), x, y + 1, big ? 22 : 13, value >= 6.5 && value < 8 ? '#0b1324' : '#fff', 'center', 900);
}

/** What made a player's night, in a few words: "2 goals · 3 tackles · 14 passes". */
function summary(p) {
  const l = p.log;
  const parts = [];
  const add = (n, one, many) => { if (n) parts.push(`${n} ${n === 1 ? one : many}`); };
  add(l.goals, 'goal', 'goals');
  add(l.saves, 'save', 'saves');
  add(l.tackles, 'tackle', 'tackles');
  add(l.shots, 'shot', 'shots');
  add(l.passes, 'pass', 'passes');
  return parts.slice(0, 3).join(' · ') || 'a quiet night';
}

/** Man of the match on a gold card, then both line-ups with their ratings. */
function drawRatings(ctx, match) {
  const x0 = 660;
  text(ctx, 'PLAYER RATINGS', x0 + 230, 287, 11, '#9fb4d1', 'center', 700);
  const best = manOfTheMatch(match);
  panel(ctx, x0, 300, 460, 76, 14, 'rgba(255,207,63,0.13)');
  ctx.strokeStyle = 'rgba(255,207,63,0.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x0, 300, 460, 76, 14);
  ctx.stroke();
  drawCrest(ctx, best.p.team.club, x0 + 38, 338, 46);
  text(ctx, '★ MAN OF THE MATCH', x0 + 72, 318, 11, '#ffcf3f', 'left', 900);
  text(ctx, best.p.name.toUpperCase(), x0 + 72, 340, 22, '#fff', 'left', 900);
  text(ctx, `${best.p.team.club.short} #${best.p.number} · ${summary(best.p)}`, x0 + 72, 362, 12, '#c9d4e6', 'left', 600);
  ratingBadge(ctx, best.rating, x0 + 416, 338, true);
  match.teams.forEach((team, k) => {
    const cx = x0 + k * 240;
    team.players.forEach((p, i) => {
      const y = 404 + i * 33;
      panel(ctx, cx, y - 13, 220, 27, 8, p === best.p ? 'rgba(255,207,63,0.16)' : 'rgba(255,255,255,0.05)');
      panel(ctx, cx + 6, y - 9, 24, 19, 5, team.club.shirt);
      text(ctx, String(p.number), cx + 18, y + 1, 11, team.club.trim, 'center', 900);
      text(ctx, p.name, cx + 38, y + 1, 13, '#fff', 'left', 700);
      text(ctx, p.role, cx + 150, y + 1, 10, '#7f8da6', 'right', 800);
      ratingBadge(ctx, rate(match, p), cx + 190, y);
    });
  });
}

/** The full-time report. Returns the clickable regions ('rematch', 'menu'). */
export function drawFulltime(ctx, match, t) {
  const [a, b] = match.teams;
  ctx.fillStyle = 'rgba(4,8,16,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 140, 40, 1000, 640, 18);
  text(ctx, 'FULL TIME', 640, 82, 30, '#ffe14d', 'center', 900);
  drawCrest(ctx, a.club, 400, 156, 92);
  drawCrest(ctx, b.club, 880, 156, 92);
  text(ctx, `${match.score[0]}  –  ${match.score[1]}`, 640, 160, 64, '#fff', 'center', 900);
  text(ctx, a.club.name, 400, 222, 16, '#fff', 'center', 800);
  text(ctx, b.club.name, 880, 222, 16, '#fff', 'center', 800);
  const so = match.shootout;
  const pens = so && so.winner !== null ? shootoutGoals(so) : null;
  const winner = pens ? `${match.teams[so.winner].club.name.toUpperCase()} WIN ${Math.max(...pens)}–${Math.min(...pens)} ON PENALTIES` : match.score[0] === match.score[1] ? 'A DRAW IN THE RAIN' : `${match.teams[match.score[0] > match.score[1] ? 0 : 1].club.name.toUpperCase()} WIN`;
  if (match.stage) text(ctx, match.stage, 640, 112, 13, '#9fb4d1', 'center', 800);
  text(ctx, winner, 640, 222, 13, '#9fb4d1', 'center', 800);
  // Scorers, each under their club.
  // Each scorer once, with their minutes; a long list is cut short to fit under the crest.
  const scorers = (team) => {
    const by = new Map();
    for (const g of match.goals.filter((x) => x.team === team)) by.set(g.name, (by.get(g.name) || []).concat(`${g.minute}'`));
    const line = [...by].map(([name, mins]) => `${name} ${mins.join(' ')}`).join(', ');
    return line.length > 44 ? `${line.slice(0, 42)}…` : line;
  };
  const ga = scorers(0);
  const gb = scorers(1);
  text(ctx, ga || '—', 400, 252, 13, '#dfe6f2', 'center', 600);
  text(ctx, gb || '—', 880, 252, 13, '#dfe6f2', 'center', 600);

  const [sa, sb] = match.stats;
  const rows = [
    ['POSSESSION', sa.possession, sb.possession, true],
    ['SHOTS', sa.shots, sb.shots],
    ['ON TARGET', sa.onTarget, sb.onTarget],
    ['PASSES', sa.passes, sb.passes],
    ['TACKLES WON', sa.tackles, sb.tackles],
    ['SAVES', sa.saves, sb.saves],
    ['CORNERS', sa.corners, sb.corners],
    ['FOULS', sa.fouls, sb.fouls],
    ['YELLOW CARDS', sa.yellows, sb.yellows],
  ];
  rows.forEach(([label, x, y, pct], i) => {
    const yy = 304 + i * 34;
    const f = statRow(ctx, label, Math.round(x), Math.round(y), yy, pct);
    ctx.fillStyle = a.club.shirt === '#f4f1e6' ? '#7fb8f0' : a.club.shirt;
    ctx.fillRect(STATS_X - STATS_W / 2, yy + 2, STATS_W * f, 6);
    ctx.fillStyle = b.club.shirt;
    ctx.fillRect(STATS_X - STATS_W / 2 + STATS_W * f, yy + 2, STATS_W * (1 - f), 6);
  });
  drawRatings(ctx, match);
  const regions = [];
  const pulse = 1 + Math.sin(t * 4) * 0.02;
  if (match.knockout) {
    // A cup tie: one way on, back to the bracket.
    ctx.save();
    ctx.translate(640, 640);
    ctx.scale(pulse, pulse);
    panel(ctx, -120, -22, 240, 44, 22, '#ffcf3f');
    text(ctx, 'TO THE BRACKET ▸', 0, 1, 18, '#0b1324', 'center', 900);
    ctx.restore();
    regions.push({ x: 520, y: 618, w: 240, h: 44, action: 'cup-next' });
    return regions;
  }
  ctx.save();
  ctx.translate(540, 640);
  ctx.scale(pulse, pulse);
  panel(ctx, -90, -22, 180, 44, 22, '#ffcf3f');
  text(ctx, 'REMATCH ▸', 0, 1, 18, '#0b1324', 'center', 900);
  ctx.restore();
  panel(ctx, 650, 618, 180, 44, 22, 'rgba(255,255,255,0.15)');
  text(ctx, 'MENU', 740, 641, 18, '#fff', 'center', 900);
  regions.push({ x: 450, y: 618, w: 180, h: 44, action: 'rematch' }, { x: 650, y: 618, w: 180, h: 44, action: 'menu' });
  return regions;
}
