// A side: its club, which way it attacks this half, its six players, and the shape they keep.
// The shape slides with the ball and stretches when the team has it, compacts when it does not.
import { FORMATION, PITCH, SURNAMES } from './config.js';
import { createPlayer } from './player.js';
import { clamp, lerp } from './math.js';
import { tacticOf } from './tactics.js';

export function createTeam(index, club, clubIndex, human) {
  const team = { index, club, dir: index === 0 ? 1 : -1, human, players: [], controlled: null, inPossession: false, tactic: 'balanced' };
  FORMATION.forEach((spot, slot) => {
    team.players.push(createPlayer(team, slot, spot, SURNAMES[clubIndex % SURNAMES.length][slot]));
  });
  return team;
}

/** The goal line x this team defends and the one it attacks. */
export const ownGoalX = (team) => (team.dir > 0 ? 0 : PITCH.length);
export const targetGoalX = (team) => (team.dir > 0 ? PITCH.length : 0);

/** Turns a fraction "along our attacking direction" (0 = own goal line, 1 = theirs) into a pitch x. */
export const alongX = (team, f) => (team.dir > 0 ? f * PITCH.length : PITCH.length - f * PITCH.length);

/** How far up the pitch, 0..1 in this team's attacking direction, a pitch x lies. */
export const progressOf = (team, x) => (team.dir > 0 ? x / PITCH.length : 1 - x / PITCH.length);

/** Lines the team up in its own half for a kickoff. */
export function lineUpForKickoff(team, kicking) {
  for (const p of team.players) {
    const spot = FORMATION[p.slot];
    let f = spot.x * 0.5;
    if (spot.role === 'FW') f = kicking ? 0.47 : 0.36;
    if (spot.role === 'MF') f = kicking ? 0.44 : 0.33;
    let y = spot.y * PITCH.width;
    if (kicking && p.slot === 4) y = PITCH.width / 2 - 0.3;
    if (kicking && p.slot === 3) y = PITCH.width / 2 + 6;
    p.x = alongX(team, f);
    p.y = y;
    p.vx = p.vy = 0;
    p.facing = team.dir > 0 ? 0 : Math.PI;
    p.slide = p.stun = p.dive = 0;
  }
}

/**
 * Updates every player's home spot: the formation pushed up when attacking, pulled back and narrowed
 * when defending, and slid toward the ball's side and depth.
 */
export function updateShape(team, ball) {
  const ballF = progressOf(team, ball.x);
  const ballY = ball.y / PITCH.width;
  const line = tacticOf(team).line;
  for (const p of team.players) {
    const spot = FORMATION[p.slot];
    let f;
    let y;
    if (spot.role === 'GK') {
      f = 0.025;
      y = lerp(0.5, ballY, 0.15);
    } else if (team.inPossession) {
      // Attack: the whole block moves up behind the ball, the forwards stretch the last line.
      const push = lerp(0.0, 0.32, ballF);
      f = clamp(spot.x * 0.95 + push, 0.08, spot.role === 'FW' ? 0.9 : 0.78);
      y = lerp(spot.y, ballY, 0.18);
      if (spot.role === 'FW') y = lerp(spot.y < 0.5 ? 0.18 : 0.82, ballY, 0.12);
    } else {
      // Defence: a compact block between the ball and our goal.
      const drop = lerp(0.24, 0.0, ballF);
      f = clamp(spot.x * 0.78 - drop + ballF * 0.22, 0.06, Math.max(0.12, ballF - 0.04));
      y = lerp(0.5 + (spot.y - 0.5) * 0.75, ballY, 0.32);
    }
    if (spot.role !== 'GK') f = clamp(f + line, 0.05, 0.92);
    p.homeX = alongX(team, f);
    p.homeY = clamp(y, 0.06, 0.94) * PITCH.width;
  }
}

/** The outfield player of this team nearest to a point, optionally skipping one. */
export function nearestPlayer(team, x, y, skip = null, includeKeeper = false) {
  let best = null;
  let bestD = Infinity;
  for (const p of team.players) {
    if (p === skip || (!includeKeeper && p.role === 'GK')) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
