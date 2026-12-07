// Simple computer control for every player the human is not steering: the nearest player goes to
// the ball, everyone else walks back to their formation spot, and whoever has the ball either
// shoots when close to goal or plays it forward to a team-mate further up the pitch.
import { PITCH } from './config.js';
import { passBall, shootBall } from './player.js';
import { nearestPlayer, targetGoalX } from './team.js';

/** Points a player's `want` at a spot; sprint when far away. */
function moveTo(p, x, y, sprintFar = 12) {
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.6) {
    p.want.x = 0;
    p.want.y = 0;
    p.want.sprint = false;
    return;
  }
  const s = Math.min(1, d / 3);
  p.want.x = (dx / d) * s;
  p.want.y = (dy / d) * s;
  p.want.sprint = d > sprintFar && p.stamina > 0.3;
}

/** The team-mate furthest up the pitch that is still ahead of the carrier, or null. */
function forwardOption(p) {
  let best = null;
  let bestGain = 3;
  for (const m of p.team.players) {
    if (m === p || m.role === 'GK') continue;
    const gain = (m.x - p.x) * p.team.dir;
    if (gain > bestGain && Math.hypot(m.x - p.x, m.y - p.y) < 35) {
      bestGain = gain;
      best = m;
    }
  }
  return best;
}

/** What the player on the ball does: shoot, pass forward, or run at goal. */
function carryBall(match, p, skill) {
  const gx = targetGoalX(p.team);
  const gy = PITCH.width / 2;
  const toGoal = Math.hypot(gx - p.x, gy - p.y);
  if (p.kickCd > 0) return;
  if (toGoal < 22 && match.rng.chance(0.05 + (22 - toGoal) * 0.01)) {
    const aimY = gy + match.rng.range(-2.8, 2.8);
    shootBall(p, match.ball, gx, aimY, match.rng.range(0.55, 0.95), skill.accuracy, match.rng);
    match.onShot(p);
    return;
  }
  const mate = forwardOption(p);
  if (mate && match.rng.chance(0.018)) {
    const lob = Math.hypot(mate.x - p.x, mate.y - p.y) > 24;
    passBall(p, match.ball, mate.x + mate.team.dir * 2, mate.y, lob, skill.accuracy, match.rng);
    match.onPass(p, mate);
    return;
  }
  moveTo(p, gx, gy + (p.y - gy) * 0.4, 0);
  p.want.sprint = p.stamina > 0.5 && toGoal > 25;
}

/** Sets `want` for every computer-steered outfield player of a team. */
export function thinkTeam(match, team, skill) {
  const ball = match.ball;
  const chaser = nearestPlayer(team, ball.x, ball.y);
  for (const p of team.players) {
    if (p.role === 'GK' || p === team.controlled) continue;
    if (ball.owner === p) carryBall(match, p, skill);
    else if (p === chaser && (!ball.owner || ball.owner.team !== team)) moveTo(p, ball.x, ball.y, 6 / skill.press);
    else moveTo(p, p.homeX, p.homeY);
  }
}
