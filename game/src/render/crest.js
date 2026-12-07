// Club crests, drawn in code: a shield in the club's colours with its emblem. The Harbor Herons
// carry a heron over the waves, the Volcano Vipers a smoking peak, the Tea Hill Monks a tea leaf
// on terraced hills, and the Night Market Kites a diamond kite with its tail.

function shield(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.55);
  ctx.lineTo(s * 0.5, -s * 0.55);
  ctx.lineTo(s * 0.5, s * 0.05);
  ctx.quadraticCurveTo(s * 0.45, s * 0.45, 0, s * 0.62);
  ctx.quadraticCurveTo(-s * 0.45, s * 0.45, -s * 0.5, s * 0.05);
  ctx.closePath();
}

function heron(ctx, s, c) {
  ctx.strokeStyle = c;
  ctx.fillStyle = c;
  ctx.lineWidth = s * 0.05;
  ctx.lineCap = 'round';
  // Waves.
  for (let i = 0; i < 2; i += 1) {
    ctx.beginPath();
    for (let k = 0; k <= 8; k += 1) {
      const x = -s * 0.36 + (k * s * 0.72) / 8;
      const y = s * (0.26 + i * 0.12) + Math.sin(k * 1.6) * s * 0.03;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Body, neck and beak.
  ctx.beginPath();
  ctx.ellipse(-s * 0.02, s * 0.02, s * 0.2, s * 0.09, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.12, -s * 0.04);
  ctx.quadraticCurveTo(s * 0.22, -s * 0.2, s * 0.08, -s * 0.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.08, -s * 0.3);
  ctx.lineTo(s * 0.3, -s * 0.27);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.04, s * 0.09);
  ctx.lineTo(-s * 0.04, s * 0.22);
  ctx.stroke();
}

function volcano(ctx, s, c, c2) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(-s * 0.4, s * 0.38);
  ctx.lineTo(-s * 0.1, -s * 0.12);
  ctx.lineTo(s * 0.1, -s * 0.12);
  ctx.lineTo(s * 0.4, s * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s * 0.12);
  ctx.lineTo(0, s * 0.12);
  ctx.lineTo(s * 0.1, -s * 0.12);
  ctx.closePath();
  ctx.fill();
  // Smoke puffs.
  for (const [x, y, r] of [[0, -0.24, 0.08], [0.1, -0.34, 0.07], [-0.02, -0.42, 0.06]]) {
    ctx.beginPath();
    ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function teaLeaf(ctx, s, c) {
  ctx.fillStyle = c;
  ctx.strokeStyle = c;
  ctx.lineWidth = s * 0.04;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(0, s * (0.2 + i * 0.1), s * (0.38 - i * 0.06), s * 0.05, 0, Math.PI, 0);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, s * 0.14);
  ctx.quadraticCurveTo(-s * 0.3, -s * 0.05, 0, -s * 0.42);
  ctx.quadraticCurveTo(s * 0.3, -s * 0.05, 0, s * 0.14);
  ctx.fill();
}

function kite(ctx, s, c, c2) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.42);
  ctx.lineTo(s * 0.24, -s * 0.08);
  ctx.lineTo(0, s * 0.2);
  ctx.lineTo(-s * 0.24, -s * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c2;
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.42);
  ctx.lineTo(0, s * 0.2);
  ctx.moveTo(-s * 0.24, -s * 0.08);
  ctx.lineTo(s * 0.24, -s * 0.08);
  ctx.stroke();
  ctx.strokeStyle = c;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.2);
  ctx.bezierCurveTo(s * 0.15, s * 0.3, -s * 0.15, s * 0.36, s * 0.05, s * 0.46);
  ctx.stroke();
}

const EMBLEMS = { herons: heron, vipers: volcano, monks: teaLeaf, kites: kite };

/** Draws a club's crest centred on (x, y), `size` pixels tall. */
export function drawCrest(ctx, club, x, y, size) {
  const s = size;
  ctx.save();
  ctx.translate(x, y);
  shield(ctx, s);
  ctx.fillStyle = club.shorts === club.trim ? club.shirt : club.shorts;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.strokeStyle = club.trim;
  ctx.stroke();
  // A band in the shirt colour across the top with the short name.
  ctx.save();
  shield(ctx, s);
  ctx.clip();
  ctx.fillStyle = club.shirt;
  ctx.fillRect(-s * 0.5, -s * 0.55, s, s * 0.2);
  ctx.restore();
  if (s >= 30) {
    ctx.font = `900 ${Math.round(s * 0.13)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = club.trim === club.shirt ? '#111' : club.trim;
    ctx.fillText(club.short, 0, -s * 0.45);
  }
  ctx.translate(0, s * 0.08);
  const emblem = EMBLEMS[club.id];
  const ink = club.shorts === club.trim ? club.trim : club.shirt;
  emblem(ctx, s * 0.82, ink === club.shirt && club.id === 'monks' ? '#f2e9c9' : ink, club.trim);
  ctx.restore();
}
