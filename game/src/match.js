// The match: creates it, runs one fixed step at a time through its states (kickoff, play, restart,
// goal, half time, full time), moves everyone, and keeps the statistics and the event queue the
// sound, the crowd and the captions read. The rules it applies live in referee.js, possession.js,
// restarts.js and fouls.js.
import { DIFFICULTY, MATCH, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { BALL_GOAL_EAST, ballSpeed, createBall, stepBall } from './ball.js';
import { dribble, stepPlayer } from './player.js';
import { createTeam, updateShape } from './team.js';
import { thinkTeam } from './brain.js';
import { thinkKeeper } from './keeper.js';
import { makeRandom } from './math.js';
import { chooseComputerTactic, TACTICS } from './tactics.js';
import { players, say, STATE_FULLTIME, STATE_GOAL, STATE_HALFTIME, STATE_KICKOFF, STATE_RESTART } from './referee.js';
import { resolvePossession } from './possession.js';
import { handleBallExit, setKickoff, stepKickoff, stepRestart } from './restarts.js';
import { createHistory, extendClip, recordFrame } from './replay.js';
import { humanSaving, shootoutKeeper, startShootout, STATE_PENS_WAIT, stepShootoutWait, watchKick } from './shootout.js';

export * from './referee.js';
export { switchPlayer } from './possession.js';
export { restartTaken } from './restarts.js';

const emptyStats = () => ({ shots: 0, onTarget: 0, passes: 0, tackles: 0, saves: 0, possession: 0, corners: 0, fouls: 0, yellows: 0, penalties: 0 });

export function createMatch({ home = 0, away = 1, human = 0, difficulty = 'normal', halfSeconds = MATCH.halfSeconds, seed = 7, knockout = false } = {}) {
  const teams = [createTeam(0, TEAMS[home], home, human === 0), createTeam(1, TEAMS[away], away, human === 1)];
  const match = {
    teams,
    ball: createBall(),
    rng: makeRandom(seed),
    skill: [DIFFICULTY[human === 0 ? 'normal' : difficulty], DIFFICULTY[human === 1 ? 'normal' : difficulty]],
    human,
    knockout, // a cup tie: level at full time goes to penalties
    shootout: null,
    history: createHistory(),
    replay: null,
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
      p.log.shots += 1;
      match.ball.lastTouch = p;
      match.ball.shotBy = p;
      match.ball.saveRolled = false;
      match.events.push({ type: 'shot', power: ballSpeed(match.ball) });
    },
    onPass: (p) => {
      match.stats[p.team.index].passes += 1;
      p.log.passes += 1;
      match.ball.lastTouch = p;
      match.ball.shotBy = null;
      match.events.push({ type: 'kick', power: ballSpeed(match.ball) });
    },
  };
  for (const t of teams) t.controlled = t.human ? t.players[4] : null;
  setKickoff(match, 0);
  return match;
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
  } else if (match.knockout && match.score[0] === match.score[1]) {
    // Cup ties need a winner.
    startShootout(match);
  } else {
    match.state = STATE_FULLTIME;
    match.ball.owner = null;
    say(match, 'Full time', 4);
  }
}

/** One step of a shoot-out kick: the walk-up, the strike, and the keeper; nobody else moves. */
function stepShootoutKick(match, dt, human) {
  const ball = match.ball;
  for (const p of players(match)) p.want.x = p.want.y = 0;
  if (human && !humanSaving(match)) human(match, dt);
  if (match.state === STATE_RESTART) {
    stepRestart(match, dt);
    moveEveryone(match, dt);
    return;
  }
  shootoutKeeper(match);
  moveEveryone(match, dt);
  const result = stepBall(ball, dt, []);
  if (result) {
    watchKick(match, dt, result === BALL_GOAL_EAST ? 'goal' : 'out');
    return;
  }
  resolvePossession(match, dt);
  if (match.shootout && match.state === 'play') watchKick(match, dt, null);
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
      p.want.sprint = false;
      if (p.celebrate > 0 && match.lastScorer) {
        // Team-mates run to the scorer.
        const s = match.lastScorer;
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (p !== s && d > 1.5) {
          p.want.x = (s.x - p.x) / d;
          p.want.y = (s.y - p.y) / d;
          p.want.sprint = true;
        } else if (p === s) {
          p.want.x = s.team.dir * -0.4;
          p.want.y = (s.y < PITCH.width / 2 ? -1 : 1) * 0.6;
        }
      }
      stepPlayer(p, dt, false);
    }
    extendClip(match);
    if (match.timer <= 0) setKickoff(match, 1 - match.goalTeam);
    return;
  }

  if (match.state === STATE_PENS_WAIT) {
    stepShootoutWait(match, dt);
    for (const p of players(match)) {
      p.want.x = p.want.y = 0;
      stepPlayer(p, dt, false);
    }
    return;
  }
  if (match.shootout) return stepShootoutKick(match, dt, human);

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
      stepKickoff(match, dt);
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
  recordFrame(match);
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
