// Full-screen cards: the title menu (pick your club, the opponent, difficulty and match length)
// drawn over a live computer-vs-computer match, and the full-time report with the goals and stats.
import { TEAMS, VIEW } from '../config.js';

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

/**
 * The title menu. Returns the clickable regions: { x, y, w, h, action } with actions such as
 * 'home-', 'home+', 'away-', 'away+', 'level', 'length', 'start'.
 */
export function drawTitle(ctx, menu, t) {
  const regions = [];
  ctx.fillStyle = 'rgba(4,8,16,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawLogo(ctx, VIEW.width / 2, 120);
  const rows = [
    ['YOUR CLUB', 'home'],
    ['OPPONENT', 'away'],
  ];
  rows.forEach(([label, key], i) => {
    const y = 240 + i * 120;
    const club = TEAMS[menu[key]];
    const focus = menu.focus === i;
    panel(ctx, 340, y - 48, 600, 100, 14, focus ? 'rgba(26,123,214,0.55)' : 'rgba(8,14,26,0.82)');
    text(ctx, label, 380, y - 30, 12, '#9fb4d1', 'left', 800);
    drawShirt(ctx, club, 640 - 150, y + 8, 50);
    text(ctx, club.name.toUpperCase(), 540, y + 8, 26, '#fff', 'left', 900);
    text(ctx, '◀', 380, y + 8, 30, '#ffe14d');
    text(ctx, '▶', 900, y + 8, 30, '#ffe14d');
    regions.push({ x: 350, y: y - 20, w: 60, h: 56, action: `${key}-` });
    regions.push({ x: 870, y: y - 20, w: 60, h: 56, action: `${key}+` });
  });
  const opts = [
    [`DIFFICULTY: ${menu.level.toUpperCase()}`, 'level', 2],
    [`LENGTH: ${LENGTHS[menu.length].label.toUpperCase()}`, 'length', 3],
  ];
  opts.forEach(([label, action, idx], i) => {
    const x = 340 + i * 306;
    panel(ctx, x, 432, 294, 48, 12, menu.focus === idx ? 'rgba(26,123,214,0.55)' : 'rgba(8,14,26,0.82)');
    text(ctx, label, x + 147, 456, 16, '#fff');
    regions.push({ x, y: 432, w: 294, h: 48, action });
  });
  const pulse = 1 + Math.sin(t * 4) * 0.03;
  ctx.save();
  ctx.translate(640, 530);
  ctx.scale(pulse, pulse);
  panel(ctx, -150, -30, 300, 60, 30, menu.focus === 4 ? '#ffe14d' : '#ffcf3f');
  text(ctx, 'KICK OFF ▸', 0, 1, 26, '#0b1324', 'center', 900);
  ctx.restore();
  regions.push({ x: 490, y: 500, w: 300, h: 60, action: 'start' });
  text(ctx, '↑↓ choose · ←→ change · ENTER or click to play', 640, 590, 14, '#cfd8e6', 'center', 600);
  panel(ctx, 220, 620, 840, 70, 12, 'rgba(8,14,26,0.75)');
  text(ctx, 'WASD move · SHIFT sprint (uses stamina) · MOUSE aim · LEFT CLICK / J: pass, hold for a lofted ball', 640, 642, 13, '#e6ecf5', 'center', 600);
  text(ctx, 'RIGHT CLICK / SPACE / K: hold to charge a shot, release to strike · without the ball: slide tackle · Q switch player', 640, 666, 13, '#e6ecf5', 'center', 600);
  return regions;
}

function statRow(ctx, label, a, b, y, pct = false) {
  const total = a + b || 1;
  text(ctx, pct ? `${Math.round((a / total) * 100)}%` : String(a), 420, y, 18, '#fff', 'right', 800);
  text(ctx, pct ? `${Math.round((b / total) * 100)}%` : String(b), 860, y, 18, '#fff', 'left', 800);
  text(ctx, label, 640, y - 12, 12, '#9fb4d1', 'center', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(440, y + 2, 400, 6);
  return a / total;
}

/** The full-time report. Returns the clickable regions ('rematch', 'menu'). */
export function drawFulltime(ctx, match, t) {
  const [a, b] = match.teams;
  ctx.fillStyle = 'rgba(4,8,16,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 290, 40, 700, 640, 18);
  text(ctx, 'FULL TIME', 640, 82, 30, '#ffe14d', 'center', 900);
  drawShirt(ctx, a.club, 400, 160, 70);
  drawShirt(ctx, b.club, 880, 160, 70);
  text(ctx, `${match.score[0]}  –  ${match.score[1]}`, 640, 160, 64, '#fff', 'center', 900);
  text(ctx, a.club.name, 400, 222, 16, '#fff', 'center', 800);
  text(ctx, b.club.name, 880, 222, 16, '#fff', 'center', 800);
  const winner = match.score[0] === match.score[1] ? 'A DRAW IN THE RAIN' : `${match.teams[match.score[0] > match.score[1] ? 0 : 1].club.name.toUpperCase()} WIN`;
  text(ctx, winner, 640, 222, 13, '#9fb4d1', 'center', 800);
  // Scorers, each under their club.
  const ga = match.goals.filter((g) => g.team === 0).map((g) => `${g.name} ${g.minute}'`).join(', ');
  const gb = match.goals.filter((g) => g.team === 1).map((g) => `${g.name} ${g.minute}'`).join(', ');
  text(ctx, ga || '—', 330, 259, 13, '#dfe6f2', 'left', 600);
  text(ctx, gb || '—', 950, 259, 13, '#dfe6f2', 'right', 600);

  const [sa, sb] = match.stats;
  const rows = [
    ['POSSESSION', sa.possession, sb.possession, true],
    ['SHOTS', sa.shots, sb.shots],
    ['ON TARGET', sa.onTarget, sb.onTarget],
    ['PASSES', sa.passes, sb.passes],
    ['TACKLES WON', sa.tackles, sb.tackles],
    ['SAVES', sa.saves, sb.saves],
    ['CORNERS', sa.corners, sb.corners],
  ];
  rows.forEach(([label, x, y, pct], i) => {
    const yy = 312 + i * 46;
    const f = statRow(ctx, label, Math.round(x), Math.round(y), yy, pct);
    ctx.fillStyle = a.club.shirt === '#f4f1e6' ? '#7fb8f0' : a.club.shirt;
    ctx.fillRect(440, yy + 2, 400 * f, 6);
    ctx.fillStyle = b.club.shirt;
    ctx.fillRect(440 + 400 * f, yy + 2, 400 * (1 - f), 6);
  });
  const regions = [];
  const pulse = 1 + Math.sin(t * 4) * 0.02;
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
