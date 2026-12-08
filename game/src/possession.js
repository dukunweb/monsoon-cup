// Who has the ball: tackles on the carrier, slide tackles (and the fouls they can be), keepers
// meeting shots, loose balls, and which player the human steers when the ball changes hands.
import { PITCH, PLAYER } from './config.js';
import { canReachBall } from './player.js';
import { nearestPlayer, ownGoalX } from './team.js';
import { clamp } from './math.js';
import { humanTeam, players, say } from './referee.js';
import { judgeSlide } from './fouls.js';

/** The player on the human side who should be steered when the ball changes hands. */
export function autoSwitch(match) {
  const t = humanTeam(match);
  if (!t) return;
  const ball = match.ball;
  if (ball.owner && ball.owner.team === t) {
    if (ball.owner.role !== 'GK') t.controlled = ball.owner;
    return;
  }
  const near = nearestPlayer(t, ball.x, ball.y);
  if (!t.controlled || Math.hypot(t.controlled.x - ball.x, t.controlled.y - ball.y) > Math.hypot(near.x - ball.x, near.y - ball.y) + 6) t.controlled = near;
}

export function switchPlayer(match) {
  const t = humanTeam(match);
  if (!t) return;
  const ball = match.ball;
  t.controlled = nearestPlayer(t, ball.x, ball.y, t.controlled) || t.controlled;
}

/** Gives the ball to a player, counting a won tackle or a save if it changed sides. */
export function takeBall(match, p) {
  const ball = match.ball;
  const prev = ball.lastTouch;
  ball.owner = p;
  ball.lastTouch = p;
  ball.shotBy = null;
  ball.vz = 0;
  ball.z = 0;
  if (prev && prev.team !== p.team) match.events.push({ type: 'turnover' });
  autoSwitch(match);
}

/** A keeper meeting a shot: catch it, push it wide, or be beaten. */
function keeperMeetsBall(match, k, stretch = 0) {
  const ball = match.ball;
  const speed = Math.hypot(ball.vx, ball.vy, ball.vz);
  if (!ball.shotBy || ball.shotBy.team === k.team) return takeBall(match, k);
  if (ball.saveRolled) return;
  ball.saveRolled = true;
  const skill = match.skill[k.team.index].keeper;
  // Harder the faster the shot, the further it is from the keeper's body, and the higher it rises.
  const height = ball.z > 2 ? 0.8 : 1;
  const chance = skill * clamp(1.35 - speed / 42, 0.3, 1) * (1 - stretch * 0.45) * height;
  if (match.rng.chance(chance)) {
    match.stats[k.team.index].saves += 1;
    k.log.saves += 1;
    match.stats[ball.shotBy.team.index].onTarget += 1;
    if (speed > 21) {
      // Parry: knocked away from goal and out to the side.
      ball.vx = -ball.vx * 0.3 + k.team.dir * 3;
      ball.vy = (ball.y < PITCH.width / 2 ? -1 : 1) * match.rng.range(5, 9);
      ball.vz = match.rng.range(2, 4);
      ball.lastTouch = k;
      ball.shotBy = null;
      match.events.push({ type: 'save', parry: true });
      say(match, `Pushed away by ${k.name}!`);
    } else {
      takeBall(match, k);
      match.events.push({ type: 'save', parry: false });
      say(match, `Safe hands, ${k.name}`);
    }
    match.excite = Math.min(1, match.excite + 0.35);
  } else {
    k.kickCd = 0.5; // beaten: the ball goes past
  }
}

/** Ball contests: tackles on the carrier, slides, and who picks up a loose ball. */
export function resolvePossession(match, dt) {
  const ball = match.ball;
  const all = players(match);
  const owner = ball.owner;
  if (owner) {
    for (const p of all) {
      if (p.team === owner.team || p.stun > 0) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (p.slide > 0 && d < 1.1) {
        if (judgeSlide(match, p, owner)) return;
        ball.owner = null;
        ball.vx = p.slideX * 7 + match.rng.range(-1.5, 1.5);
        ball.vy = p.slideY * 7 + match.rng.range(-1.5, 1.5);
        ball.lastTouch = p;
        owner.stun = PLAYER.stunTime;
        match.stats[p.team.index].tackles += 1;
        p.log.tackles += 1;
        match.events.push({ type: 'tackle' });
        if (p.team.human) say(match, `Great tackle, ${p.name}`, 1.4);
        return;
      }
      if (d < PLAYER.tackleRange && p.slide <= 0) {
        const press = p.team.human && p === p.team.controlled ? 0.7 : match.skill[p.team.index].press;
        const rate = 1.1 * press * (0.5 + p.stamina * 0.5) * (owner.sprinting ? 1.25 : 1);
        if (match.rng.chance(rate * dt)) {
          owner.stun = 0.25;
          match.stats[p.team.index].tackles += 1;
          p.log.tackles += 1;
          match.events.push({ type: 'tackle' });
          takeBall(match, p);
          return;
        }
      }
    }
    return;
  }
  // A shot passing the keeper: did it fly within reach as it crossed their line?
  const prev = ball.trail.length > 1 ? ball.trail[ball.trail.length - 2] : null;
  if (prev && ball.shotBy && !ball.saveRolled) {
    for (const t of match.teams) {
      const k = t.players[0];
      if (t === ball.shotBy.team || k.stun > 0) continue;
      const crossed = (prev.x - k.x) * (ball.x - k.x) <= 0;
      const reach = 1.5 + (k.dive > 0 ? 1.5 : 0);
      if (crossed && Math.abs(ball.y - k.y) < reach && ball.z < 2.75) {
        keeperMeetsBall(match, k, Math.abs(ball.y - k.y) / reach);
        if (ball.owner || !ball.shotBy) return;
      }
    }
  }
  let best = null;
  let bestD = Infinity;
  for (const p of all) {
    if (!canReachBall(p, ball)) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y) - (p.role === 'GK' ? 0.6 : 0);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return;
  const inOwnBox = best.role === 'GK' && Math.abs(ball.x - ownGoalX(best.team)) < PITCH.boxDepth && Math.abs(ball.y - PITCH.width / 2) < PITCH.boxWidth / 2;
  if (inOwnBox) keeperMeetsBall(match, best);
  else if (best.role !== 'GK' || ball.z < 1) takeBall(match, best);
}

