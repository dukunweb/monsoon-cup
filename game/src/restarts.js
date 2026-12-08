// Restarts and goals: the kickoff, throw-ins, corners, goal kicks, free kicks and penalties, what
// happens when the ball leaves the pitch, and the goal itself.
import { MATCH, PITCH } from './config.js';
import { BALL_GOAL_EAST, BALL_GOAL_WEST, BALL_OUT_END_WEST, BALL_OUT_SIDE, placeBall } from './ball.js';
import { passBall, shootBall } from './player.js';
import { lineUpForKickoff, nearestPlayer, ownGoalX } from './team.js';
import { clamp } from './math.js';
import { cutClip } from './replay.js';
import { clockMinutes, players, say, STATE_GOAL, STATE_KICKOFF, STATE_PLAY, STATE_RESTART } from './referee.js';

export function setKickoff(match, teamIndex) {
  placeBall(match.ball, PITCH.length / 2, PITCH.width / 2);
  match.ball.owner = null;
  match.teams.forEach((t) => lineUpForKickoff(t, t.index === teamIndex));
  const taker = match.teams[teamIndex].players[4];
  match.history.frames = []; // a replay never cuts across a restart
  match.history.next = 0;
  match.state = STATE_KICKOFF;
  match.timer = MATCH.kickoffDelay;
  match.restart = { team: match.teams[teamIndex], taker, x: PITCH.length / 2, y: PITCH.width / 2, kind: 'kickoff' };
  if (match.teams[teamIndex].human) match.teams[teamIndex].controlled = taker;
}

/** Stops play and hands a restart (throw-in, corner, goal kick) to a team. */
/** For a penalty: everyone but the taker and the defending keeper waits outside the box. */
function clearTheBox(match, team, taker, spotX) {
  const goalX = spotX < PITCH.length / 2 ? 0 : PITCH.length;
  const edge = goalX + Math.sign(PITCH.length / 2 - goalX) * (PITCH.boxDepth + 2);
  let k = 0;
  for (const p of players(match)) {
    if (p === taker || (p.role === 'GK' && p.team !== team)) continue;
    if (p.role === 'GK') continue;
    p.x = edge + Math.sign(PITCH.length / 2 - goalX) * (k % 2) * 2;
    p.y = PITCH.width / 2 - 12 + (k * 24) / 9;
    p.vx = p.vy = 0;
    k += 1;
  }
  taker.x = spotX + Math.sign(PITCH.length / 2 - goalX) * 2.5;
  taker.y = PITCH.width / 2;
}

export function setRestart(match, team, x, y, kind) {
  const ball = match.ball;
  placeBall(ball, x, y);
  ball.owner = null;
  const keeperTakes = kind === 'goal kick';
  const taker = keeperTakes ? team.players[0] : kind === 'penalty' ? team.players[4] : nearestPlayer(team, x, y);
  if (kind === 'penalty') clearTheBox(match, team, taker, x);
  match.history.frames = [];
  match.history.next = 0;
  match.state = STATE_RESTART;
  match.timer = MATCH.restartDelay;
  match.restart = { team, taker, x, y, kind };
  if (team.human) team.controlled = keeperTakes ? nearestPlayer(team, x, y) : taker;
  if (kind === 'corner') match.stats[team.index].corners += 1;
  match.events.push({ type: 'whistle', short: true });
  if (kind === 'penalty') {
    match.stats[team.index].penalties += 1;
    match.excite = 1;
    say(match, `PENALTY to ${team.club.name}!`, 2.4);
  } else if (kind !== 'free kick') say(match, kind === 'corner' ? `Corner, ${team.club.name}` : kind === 'goal kick' ? 'Goal kick' : `Throw-in, ${team.club.short}`, 1.4);
}

function goalScored(match, scoringTeam) {
  const ball = match.ball;
  const toucher = ball.lastTouch;
  const own = toucher && toucher.team !== scoringTeam;
  const scorer = own ? null : toucher;
  match.score[scoringTeam.index] += 1;
  if (ball.shotBy && ball.shotBy.team === scoringTeam) match.stats[scoringTeam.index].onTarget += 1;
  const minute = Math.max(1, clockMinutes(match));
  match.goals.push({ team: scoringTeam.index, name: scorer ? scorer.name : `${toucher ? toucher.name : '?'} (o.g.)`, minute });
  match.lastScorer = scorer;
  if (scorer) scorer.log.goals += 1;
  match.replay = cutClip(match, scorer);
  match.state = STATE_GOAL;
  match.timer = MATCH.goalPause;
  match.goalTeam = scoringTeam.index;
  match.excite = 1;
  for (const p of scoringTeam.players) p.celebrate = MATCH.goalPause;
  match.events.push({ type: 'goal', team: scoringTeam.index });
  say(match, scorer ? `GOAL! ${scorer.name} ${minute}'` : `GOAL! Own goal ${minute}'`, MATCH.goalPause);
}

export function handleBallExit(match, result) {
  const ball = match.ball;
  const last = ball.lastTouch ? ball.lastTouch.team : match.teams[0];
  const other = match.teams[1 - last.index];
  if (result === BALL_GOAL_WEST || result === BALL_GOAL_EAST) {
    const lineX = result === BALL_GOAL_WEST ? 0 : PITCH.length;
    const scorer = match.teams.find((t) => ownGoalX(t) !== lineX);
    goalScored(match, scorer);
    return;
  }
  if (result === BALL_OUT_SIDE) {
    setRestart(match, other, clamp(ball.x, 1, PITCH.length - 1), ball.y < 0 ? 0 : PITCH.width, 'throw-in');
    return;
  }
  const lineX = result === BALL_OUT_END_WEST ? 0 : PITCH.length;
  const defending = match.teams.find((t) => ownGoalX(t) === lineX);
  const attacking = match.teams[1 - defending.index];
  if (last === defending) setRestart(match, attacking, lineX === 0 ? 0.6 : PITCH.length - 0.6, ball.y < PITCH.width / 2 ? 0.6 : PITCH.width - 0.6, 'corner');
  else setRestart(match, defending, lineX === 0 ? 5.5 : PITCH.length - 5.5, PITCH.width / 2 + (ball.y < PITCH.width / 2 ? -5 : 5), 'goal kick');
  if (ball.shotBy && match.rng.chance(0.8)) {
    match.events.push({ type: 'ooh' });
    match.excite = Math.min(1, match.excite + 0.3);
  }
}

/** Runs the restart: the taker walks to the ball, waits, then plays it (the human plays their own). */
export function stepRestart(match, dt) {
  const r = match.restart;
  const ball = match.ball;
  const t = r.taker;
  const dx = r.x - t.x;
  const dy = r.y - t.y;
  const d = Math.hypot(dx, dy);
  const humanTakes = r.team.human && r.team.controlled === t;
  if (d > 0.7) {
    t.want.x = dx / d;
    t.want.y = dy / d;
    t.want.sprint = d > 6;
    return false;
  }
  t.x = r.x - Math.cos(t.facing) * 0.5;
  t.y = r.y - Math.sin(t.facing) * 0.5;
  t.vx = t.vy = 0;
  t.want.x = t.want.y = 0;
  ball.owner = t;
  ball.lastTouch = t;
  match.timer -= dt;
  // Face into the pitch.
  const goalX = ownGoalX(r.team) === 0 ? PITCH.length : 0;
  t.facing = Math.atan2(PITCH.width / 2 - r.y, (goalX - r.x) * 0.5 + (PITCH.length / 2 - r.x) * 0.5);
  if (humanTakes && match.timer > -5) return match.timer <= 0; // play resumes when the human kicks
  if (match.timer > 0) return false;
  // Computer taker: a corner is crossed into the box, anything else goes to a nearby team-mate.
  const toGoal = Math.abs(goalX - r.x) + Math.abs(PITCH.width / 2 - r.y) * 0.5;
  if (r.kind === 'penalty' || (r.kind === 'free kick' && toGoal < 28)) {
    // Spot kicks and free kicks in range go for goal, aimed inside a post.
    const side = match.rng.chance(0.5) ? -1 : 1;
    shootBall(t, ball, goalX, PITCH.width / 2 + side * match.rng.range(1.6, 3.2), r.kind === 'penalty' ? 0.75 : 0.85, match.skill[r.team.index].accuracy, match.rng);
    match.onShot(t);
    match.state = STATE_PLAY;
    match.restart = null;
    return true;
  }
  if (r.kind === 'corner') {
    const tx = goalX - Math.sign(goalX - r.x || 1) * match.rng.range(6, 11);
    passBall(t, ball, tx, PITCH.width / 2 + match.rng.range(-5, 5), true, match.skill[r.team.index].accuracy, match.rng);
  } else if (r.kind === 'goal kick') {
    passBall(t, ball, PITCH.length / 2 + r.team.dir * match.rng.range(-8, 12), match.rng.range(14, PITCH.width - 14), true, 0.8, match.rng);
  } else {
    const mate = nearestPlayer(r.team, t.x + r.team.dir * 8, t.y, t);
    passBall(t, ball, mate.x, mate.y, false, match.skill[r.team.index].accuracy, match.rng);
  }
  match.onPass(t);
  match.state = STATE_PLAY;
  match.restart = null;
  return true;
}

/** Called by the human code when the human kicks during a restart. */
export function restartTaken(match) {
  if (match.state === STATE_RESTART || match.state === STATE_KICKOFF) {
    match.state = STATE_PLAY;
    match.restart = null;
  }
}


/** The kickoff: the taker stands over the ball, then plays it back to the midfielder on the whistle. */
export function stepKickoff(match, dt) {
  const ball = match.ball;
  match.timer -= dt;
  const r = match.restart;
  ball.owner = r.taker;
  r.taker.x = r.x - r.team.dir * 0.6;
  r.taker.y = r.y;
  r.taker.facing = r.team.dir > 0 ? 0 : Math.PI;
  r.taker.vx = r.taker.vy = 0;
  if (match.timer <= 0 && !(r.team.human && r.team.controlled === r.taker && match.timer > -4)) {
    match.events.push({ type: 'whistle' });
    const mate = r.team.players[3];
    passBall(r.taker, ball, mate.x, mate.y, false, 1, match.rng);
    match.onPass(r.taker);
    match.state = STATE_PLAY;
    match.restart = null;
  }
  for (const p of players(match)) if (p !== r.taker) p.want.x = p.want.y = 0;
}
