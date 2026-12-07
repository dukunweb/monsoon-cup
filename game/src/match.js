// The referee and the rules: kickoffs, the clock and its two halves, who wins the ball, tackles,
// saves, goals, throw-ins, corners, goal kicks and full time. It also keeps the match statistics
// and a queue of events (kicks, whistles, goals) for the sound, the crowd and the captions.
import { DIFFICULTY, MATCH, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import {
  BALL_GOAL_EAST, BALL_GOAL_WEST, BALL_OUT_END_EAST, BALL_OUT_END_WEST, BALL_OUT_SIDE,
  ballSpeed, createBall, placeBall, stepBall,
} from './ball.js';
import { canReachBall, dribble, passBall, stepPlayer } from './player.js';
import { createTeam, lineUpForKickoff, nearestPlayer, ownGoalX, updateShape } from './team.js';
import { thinkTeam } from './brain.js';
import { thinkKeeper } from './keeper.js';
import { clamp, makeRandom } from './math.js';
import { chooseComputerTactic, TACTICS } from './tactics.js';

export const STATE_KICKOFF = 'kickoff';
export const STATE_PLAY = 'play';
export const STATE_GOAL = 'goal';
export const STATE_RESTART = 'restart';
export const STATE_HALFTIME = 'halftime';
export const STATE_FULLTIME = 'fulltime';

const emptyStats = () => ({ shots: 0, onTarget: 0, passes: 0, tackles: 0, saves: 0, possession: 0, corners: 0 });

export function createMatch({ home = 0, away = 1, human = 0, difficulty = 'normal', halfSeconds = MATCH.halfSeconds, seed = 7 } = {}) {
  const teams = [createTeam(0, TEAMS[home], home, human === 0), createTeam(1, TEAMS[away], away, human === 1)];
  const match = {
    teams,
    ball: createBall(),
    rng: makeRandom(seed),
    skill: [DIFFICULTY[human === 0 ? 'normal' : difficulty], DIFFICULTY[human === 1 ? 'normal' : difficulty]],
    human,
    halfSeconds,
    half: 1,
    time: 0,
    total: 0,
    score: [0, 0],
    stats: [emptyStats(), emptyStats()],
    goals: [],
    state: STATE_KICKOFF,
    timer: MATCH.kickoffDelay,
    restart: null,
    excite: 0.2,
    events: [],
    caption: null,
    feed: [],
    lastScorer: null,
    onShot: (p) => {
      match.stats[p.team.index].shots += 1;
      match.ball.lastTouch = p;
      match.ball.shotBy = p;
      match.ball.saveRolled = false;
      match.events.push({ type: 'shot', power: ballSpeed(match.ball) });
    },
    onPass: (p) => {
      match.stats[p.team.index].passes += 1;
      match.ball.lastTouch = p;
      match.ball.shotBy = null;
      match.events.push({ type: 'kick', power: ballSpeed(match.ball) });
    },
  };
  for (const t of teams) t.controlled = t.human ? t.players[4] : null;
  setKickoff(match, 0);
  return match;
}

export const players = (match) => match.teams[0].players.concat(match.teams[1].players);
export const humanTeam = (match) => (match.human >= 0 ? match.teams[match.human] : null);

/** The clock as the scoreboard shows it, in match minutes. */
export function clockMinutes(match) {
  const m = Math.floor(((match.half - 1) + Math.min(1, match.time / match.halfSeconds)) * 45);
  return m;
}

function say(match, text, seconds = 2.2) {
  match.caption = { text, t: seconds, life: seconds };
  match.feed.push({ minute: Math.max(1, clockMinutes(match)), text });
  if (match.feed.length > 6) match.feed.shift();
}

function setKickoff(match, teamIndex) {
  placeBall(match.ball, PITCH.length / 2, PITCH.width / 2);
  match.ball.owner = null;
  match.teams.forEach((t) => lineUpForKickoff(t, t.index === teamIndex));
  const taker = match.teams[teamIndex].players[4];
  match.state = STATE_KICKOFF;
  match.timer = MATCH.kickoffDelay;
  match.restart = { team: match.teams[teamIndex], taker, x: PITCH.length / 2, y: PITCH.width / 2, kind: 'kickoff' };
  if (match.teams[teamIndex].human) match.teams[teamIndex].controlled = taker;
}

/** Stops play and hands a restart (throw-in, corner, goal kick) to a team. */
function setRestart(match, team, x, y, kind) {
  const ball = match.ball;
  placeBall(ball, x, y);
  ball.owner = null;
  const keeperTakes = kind === 'goal kick';
  const taker = keeperTakes ? team.players[0] : nearestPlayer(team, x, y);
  match.state = STATE_RESTART;
  match.timer = MATCH.restartDelay;
  match.restart = { team, taker, x, y, kind };
  if (team.human) team.controlled = keeperTakes ? nearestPlayer(team, x, y) : taker;
  if (kind === 'corner') match.stats[team.index].corners += 1;
  match.events.push({ type: 'whistle', short: true });
  say(match, kind === 'corner' ? `Corner, ${team.club.name}` : kind === 'goal kick' ? 'Goal kick' : `Throw-in, ${team.club.short}`, 1.4);
}

/** The player on the human side who should be steered when the ball changes hands. */
function autoSwitch(match) {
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
function takeBall(match, p) {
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
function resolvePossession(match, dt) {
  const ball = match.ball;
  const all = players(match);
  const owner = ball.owner;
  if (owner) {
    for (const p of all) {
      if (p.team === owner.team || p.stun > 0) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (p.slide > 0 && d < 1.1) {
        ball.owner = null;
        ball.vx = p.slideX * 7 + match.rng.range(-1.5, 1.5);
        ball.vy = p.slideY * 7 + match.rng.range(-1.5, 1.5);
        ball.lastTouch = p;
        owner.stun = PLAYER.stunTime;
        match.stats[p.team.index].tackles += 1;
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
  match.state = STATE_GOAL;
  match.timer = MATCH.goalPause;
  match.goalTeam = scoringTeam.index;
  match.excite = 1;
  for (const p of scoringTeam.players) p.celebrate = MATCH.goalPause;
  match.events.push({ type: 'goal', team: scoringTeam.index });
  say(match, scorer ? `GOAL! ${scorer.name} ${minute}'` : `GOAL! Own goal ${minute}'`, MATCH.goalPause);
}

function handleBallExit(match, result) {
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
function stepRestart(match, dt) {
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

function moveEveryone(match, dt) {
  const ball = match.ball;
  for (const p of players(match)) stepPlayer(p, dt, ball.owner === p);
  // Players do not walk through each other.
  const all = players(match);
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < PLAYER.radius * 2) {
        const push = (PLAYER.radius * 2 - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }
  if (ball.owner) dribble(ball.owner, ball);
}

function endHalf(match) {
  match.events.push({ type: 'whistle', long: true });
  if (match.half === 1) {
    match.state = STATE_HALFTIME;
    match.timer = MATCH.halftimePause;
    say(match, 'Half time', MATCH.halftimePause);
  } else {
    match.state = STATE_FULLTIME;
    match.ball.owner = null;
    say(match, 'Full time', 4);
  }
}

/** Advances the whole match one fixed step. `human` (optional) steers the human side first. */
export function stepMatch(match, dt = STEP, human = null) {
  const ball = match.ball;
  match.total += dt;
  match.excite = Math.max(0.15, match.excite - dt * 0.12);
  if (match.caption) {
    match.caption.t -= dt;
    if (match.caption.t <= 0) match.caption = null;
  }
  if (match.state === STATE_FULLTIME) {
    for (const p of players(match)) {
      p.want.x = p.want.y = 0;
      stepPlayer(p, dt, false);
    }
    return;
  }
  if (match.state === STATE_HALFTIME) {
    match.timer -= dt;
    if (match.timer <= 0) {
      match.half = 2;
      match.time = 0;
      for (const t of match.teams) t.dir *= -1;
      for (const p of players(match)) p.stamina = Math.min(1, p.stamina + 0.35);
      setKickoff(match, 1);
    }
    return;
  }
  if (match.state === STATE_GOAL) {
    match.timer -= dt;
    stepBall(ball, dt, []);
    for (const p of players(match)) {
      p.want.x = p.want.y = 0;
      if (p.celebrate > 0 && match.lastScorer) {
        // Team-mates run to the scorer.
        const s = match.lastScorer;
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (p !== s && d > 1.5) {
          p.want.x = (s.x - p.x) / d;
          p.want.y = (s.y - p.y) / d;
        } else if (p === s) {
          p.want.x = s.team.dir * -0.4;
          p.want.y = (s.y < PITCH.width / 2 ? -1 : 1) * 0.6;
        }
      }
      stepPlayer(p, dt, false);
    }
    if (match.timer <= 0) setKickoff(match, 1 - match.goalTeam);
    return;
  }

  for (const t of match.teams) {
    if (!t.human && Math.floor(match.total) !== Math.floor(match.total - dt) && chooseComputerTactic(match, t)) say(match, `${t.club.short} switch to ${TACTICS[t.tactic].label.toLowerCase()}`, 1.8);
    t.inPossession = ball.owner ? ball.owner.team === t : ball.lastTouch ? ball.lastTouch.team === t : false;
    updateShape(t, ball);
    thinkTeam(match, t, match.skill[t.index]);
    thinkKeeper(match, t, match.skill[t.index]);
  }
  if (human) human(match, dt);

  if (match.state === STATE_KICKOFF || match.state === STATE_RESTART) {
    if (match.state === STATE_KICKOFF) {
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
      moveEveryone(match, dt);
      return;
    }
    // Opponents keep their distance from a restart.
    const r = match.restart;
    for (const p of players(match)) {
      if (p.team === r.team) continue;
      const d = Math.hypot(p.x - r.x, p.y - r.y);
      if (d < 7) {
        p.want.x = (p.x - r.x) / (d || 1);
        p.want.y = (p.y - r.y) / (d || 1);
      }
    }
    match.time += dt;
    stepRestart(match, dt);
    moveEveryone(match, dt);
    return;
  }

  // Open play.
  match.time += dt;
  moveEveryone(match, dt);
  const hits = [];
  const result = stepBall(ball, dt, hits);
  for (const h of hits) match.events.push({ type: h });
  if (hits.includes('post') || hits.includes('bar')) {
    match.excite = Math.min(1, match.excite + 0.4);
    say(match, hits.includes('bar') ? 'Off the crossbar!' : 'Off the post!', 1.6);
  }
  if (result) {
    handleBallExit(match, result);
    return;
  }
  resolvePossession(match, dt);
  if (ball.owner) match.stats[ball.owner.team.index].possession += dt;
  // Tension rises with the ball near either goal.
  const nearGoal = Math.min(ball.x, PITCH.length - ball.x);
  if (nearGoal < 22) match.excite = Math.min(0.85, match.excite + dt * 0.25);
  if (match.time >= match.halfSeconds && (ball.owner === null || nearGoal > 25)) endHalf(match);
}

/** True once the final whistle has gone. */
export const isOver = (match) => match.state === STATE_FULLTIME;
