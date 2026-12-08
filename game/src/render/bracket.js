// The cup bracket: two semi-finals feeding the final, each tie with both crests and its score,
// your club tagged, the winners' lines lit, and the trophy with the champion's crest once it is won.
import { TEAMS, VIEW } from '../config.js';
import { drawCrest } from './crest.js';

function panel(ctx, x, y, w, h, r = 12, fill = 'rgba(8,14,26,0.88)') {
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

/** The cup: a gold bowl on a stem and plinth, drawn in code. */
export function drawTrophy(ctx, x, y, s, shine = 0) {
  ctx.save();
  ctx.translate(x, y);
  const gold = ctx.createLinearGradient(-s * 0.5, 0, s * 0.5, 0);
  gold.addColorStop(0, '#9a6a12');
  gold.addColorStop(0.35 + shine * 0.1, '#ffe48a');
  gold.addColorStop(0.6, '#f0b62e');
  gold.addColorStop(1, '#8a5a0c');
  ctx.fillStyle = gold;
  ctx.strokeStyle = '#5a3a06';
  ctx.lineWidth = 2;
  // Handles.
  ctx.lineWidth = s * 0.07;
  ctx.strokeStyle = '#d9a12a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * s * 0.42, -s * 0.42, s * 0.16, s * 0.2, 0, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, side < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
    ctx.stroke();
  }
  // Bowl.
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, -s * 0.62);
  ctx.lineTo(s * 0.42, -s * 0.62);
  ctx.quadraticCurveTo(s * 0.4, -s * 0.12, s * 0.08, -s * 0.02);
  ctx.lineTo(s * 0.06, s * 0.22);
  ctx.quadraticCurveTo(s * 0.22, s * 0.3, s * 0.24, s * 0.38);
  ctx.lineTo(-s * 0.24, s * 0.38);
  ctx.quadraticCurveTo(-s * 0.22, s * 0.3, -s * 0.06, s * 0.22);
  ctx.lineTo(-s * 0.08, -s * 0.02);
  ctx.quadraticCurveTo(-s * 0.4, -s * 0.12, -s * 0.42, -s * 0.62);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#5a3a06';
  ctx.stroke();
  // Rim and plinth.
  ctx.fillStyle = '#ffe48a';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.62, s * 0.42, s * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(-s * 0.3, s * 0.38, s * 0.6, s * 0.2);
  ctx.fillStyle = '#d9a12a';
  ctx.fillRect(-s * 0.3, s * 0.45, s * 0.6, s * 0.04);
  ctx.restore();
}

/** One tie: two rows, crest, club, score; the winner bright, the loser dimmed. */
function drawTie(ctx, tie, x, y, w, you, label) {
  text(ctx, label, x + 4, y - 14, 12, '#9fb4d1', 'left', 800);
  [tie.a, tie.b].forEach((club, i) => {
    const ry = y + i * 58;
    const lost = tie.winner !== null && club !== tie.winner;
    panel(ctx, x, ry, w, 52, 10, club === you ? 'rgba(26,123,214,0.55)' : 'rgba(8,14,26,0.9)');
    if (club === null) {
      text(ctx, 'TO BE DECIDED', x + 70, ry + 26, 15, 'rgba(255,255,255,0.4)', 'left', 800);
      return;
    }
    const c = TEAMS[club];
    ctx.fillStyle = c.shirt;
    ctx.fillRect(x, ry + 8, 5, 36);
    ctx.globalAlpha = lost ? 0.45 : 1;
    drawCrest(ctx, c, x + 38, ry + 26, 38);
    text(ctx, c.name.toUpperCase(), x + 68, ry + 26, 17, '#fff', 'left', 900);
    if (club === you) {
      panel(ctx, x + w - 112, ry + 15, 40, 22, 6, '#ffe14d');
      text(ctx, 'YOU', x + w - 92, ry + 26, 11, '#0b1324', 'center', 900);
    }
    if (tie.score) {
      panel(ctx, x + w - 60, ry + 8, 48, 36, 8, lost ? 'rgba(255,255,255,0.1)' : '#f4f1e6');
      text(ctx, String(tie.score[i]), x + w - 36, ry + 27, 22, lost ? '#fff' : '#0b1324', 'center', 900);
    }
    ctx.globalAlpha = 1;
  });
  if (tie.pens) text(ctx, `PENALTIES ${tie.pens[0]}–${tie.pens[1]}`, x + w, y - 14, 11, '#ffe14d', 'right', 900);
}

/** A bracket line from a tie's winner across to the next round. */
function link(ctx, x0, y0, x1, y1, lit) {
  ctx.strokeStyle = lit ? '#ffe14d' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = lit ? 4 : 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo((x0 + x1) / 2, y0);
  ctx.lineTo((x0 + x1) / 2, y1);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

/** The whole bracket card. Returns the clickable regions. */
export function drawBracket(ctx, cup, t) {
  ctx.fillStyle = 'rgba(4,8,16,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(640, 64);
  ctx.rotate(-0.03);
  ctx.font = 'italic 900 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#0b1324';
  ctx.strokeText('THE MONSOON CUP', 0, 0);
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('THE MONSOON CUP', 0, 0);
  ctx.restore();
  const [s1, s2, fin] = cup.ties;
  const sub = cup.done ? 'THE CUP IS DECIDED' : cup.round === 0 ? 'SEMI-FINALS · WIN TWICE TO LIFT THE CUP' : 'THE FINAL';
  text(ctx, sub, 640, 110, 14, '#cfe3ff', 'center', 800);

  drawTie(ctx, s1, 90, 190, 400, cup.you, 'SEMI-FINAL 1');
  drawTie(ctx, s2, 90, 420, 400, cup.you, 'SEMI-FINAL 2');
  drawTie(ctx, fin, 590, 305, 400, cup.you, 'FINAL');
  link(ctx, 490, s1.winner === s1.a ? 216 : 274, 590, 331, s1.winner !== null);
  link(ctx, 490, s2.winner === s2.a ? 446 : 504, 590, 389, s2.winner !== null);
  link(ctx, 990, fin.winner === fin.a ? 331 : 389, 1060, 360, fin.winner !== null);

  // The trophy, and the champion's crest in front of it once the final is played.
  const won = cup.champion !== null;
  if (won) {
    const glow = ctx.createRadialGradient(1135, 330, 10, 1135, 330, 150);
    glow.addColorStop(0, 'rgba(255,225,77,0.45)');
    glow.addColorStop(1, 'rgba(255,225,77,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(985, 180, 300, 300);
  }
  drawTrophy(ctx, 1135, 330, 150, Math.sin(t * 2));
  if (won) {
    drawCrest(ctx, TEAMS[cup.champion], 1135, 300, 56);
    text(ctx, 'CHAMPIONS', 1135, 440, 20, '#ffe14d', 'center', 900);
    text(ctx, TEAMS[cup.champion].name.toUpperCase(), 1135, 466, 14, '#fff', 'center', 800);
  } else {
    text(ctx, 'THE CUP', 1135, 440, 16, 'rgba(255,255,255,0.6)', 'center', 900);
  }

  // What happens next.
  let label = 'MENU';
  let action = 'menu';
  let note = '';
  if (cup.done) {
    note = cup.champion === cup.you ? 'You lifted the Monsoon Cup!' : `${TEAMS[cup.champion].name} lift the cup.`;
    label = 'NEW CUP ▸';
    action = 'cup-new';
  } else if (yourTieOf(cup)) {
    label = cup.round === 0 ? 'PLAY SEMI-FINAL ▸' : 'PLAY THE FINAL ▸';
    action = 'cup-play';
  }
  if (note) text(ctx, note, 640, 576, 18, '#fff', 'center', 800);
  const pulse = 1 + Math.sin(t * 4) * 0.03;
  ctx.save();
  ctx.translate(640, 630);
  ctx.scale(pulse, pulse);
  panel(ctx, -160, -28, 320, 56, 28, '#ffcf3f');
  text(ctx, label, 0, 1, 24, '#0b1324', 'center', 900);
  ctx.restore();
  text(ctx, 'ENTER to continue · ESC for the menu', 640, 684, 13, '#cfd8e6', 'center', 600);
  return [{ x: 480, y: 602, w: 320, h: 56, action }];
}

const yourTieOf = (cup) => {
  const tie = cup.ties[cup.round === 0 ? 0 : 2];
  return !cup.done && (tie.a === cup.you || tie.b === cup.you);
};
