// Goalkeepers: stay on the line between the ball and the middle of the goal, step out a little as
// the ball comes close, dive at shots heading for the frame, and boot the ball upfield once held.
import { PITCH } from './config.js';
import { passBall, startDive } from './player.js';
import { ownGoalX } from './team.js';
import { clamp } from './math.js';

export function thinkKeeper(match, team, skill) {
  const k = team.players[0];
  const ball = match.ball;
  const gx = ownGoalX(team);
  const gy = PITCH.width / 2;

  if (ball.owner === k) {
    k.want.x = k.want.y = 0;
    k.hold = (k.hold || 0) + 1 / 60;
    if (k.hold > 0.9 && k.kickCd <= 0) {
      k.hold = 0;
      const tx = gx + team.dir * match.rng.range(40, 60);
      const ty = match.rng.range(PITCH.width * 0.2, PITCH.width * 0.8);
      passBall(k, ball, tx, ty, true, skill.accuracy, match.rng);
      match.onPass(k, null);
    }
    return;
  }
  k.hold = 0;

  // A shot coming in: where and when will it cross our goal line?
  const toward = (gx - ball.x) * ball.vx > 0 && Math.abs(ball.vx) > 6 && !ball.owner;
  if (toward) {
    const t = (gx - ball.x) / ball.vx;
    const cy = ball.y + ball.vy * t;
    if (t < 1.1 && Math.abs(cy - gy) < PITCH.goalWidth / 2 + 1.2) {
      const lineX = gx + team.dir * 0.8;
      if (Math.abs(cy - k.y) > 1.4 && t < 0.6 + skill.keeper * 0.2) startDive(k, lineX, cy, t);
      else {
        k.want.x = clamp(lineX - k.x, -1, 1);
        k.want.y = clamp(cy - k.y, -1, 1);
        k.want.sprint = true;
      }
      return;
    }
  }

  // Positioning: a point between ball and goal centre, further out when the ball is near.
  const bd = Math.hypot(ball.x - gx, ball.y - gy);
  const out = clamp(bd * 0.12, 0.8, 5);
  const tx = gx + ((ball.x - gx) / (bd || 1)) * out;
  const ty = clamp(gy + ((ball.y - gy) / (bd || 1)) * out, gy - PITCH.goalWidth / 2, gy + PITCH.goalWidth / 2);
  // Rush out for a loose ball in the six-yard area.
  const loose = !ball.owner && Math.abs(ball.x - gx) < 7 && Math.abs(ball.y - gy) < 9;
  const aimX = loose ? ball.x : tx;
  const aimY = loose ? ball.y : ty;
  const dx = aimX - k.x;
  const dy = aimY - k.y;
  const d = Math.hypot(dx, dy);
  k.want.x = d > 0.3 ? (dx / d) * Math.min(1, d / 2) : 0;
  k.want.y = d > 0.3 ? (dy / d) * Math.min(1, d / 2) : 0;
  k.want.sprint = loose;
}
