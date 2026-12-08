// The penalty shoot-out that settles a level cup tie: five kicks each at the same end, then sudden
// death. Every kick is a real penalty played with the match's own rules (the taker, the ball, the
// keeper's dive); this module only sets each kick up, watches how it ends and keeps the tally.
// When you defend, you choose where your keeper dives before the kick: up, down or stay put.
import { PITCH } from './config.js';
import { ballSpeed } from './ball.js';
import { startDive } from './player.js';
import { players, say, STATE_FULLTIME, STATE_PLAY, STATE_RESTART } from './referee.js';
import { setRestart } from './restarts.js';

const ORDER = [4, 3, 2, 1, 5]; // outfield shirts in kicking order; the keeper never takes one
const KICKS = 5;
export const STATE_PENS_WAIT = 'pens-wait';

/** Level at full time in a cup tie: line everyone up for the shoot-out. */
export function startShootout(match) {
  match.shootout = { kicks: [[], []], log: [], how: null, turn: 0, guess: 0, flight: 0, winner: null, stats: match.stats.map((s) => ({ ...s })), logs: players(match).map((p) => ({ ...p.log })) };
  match.ball.owner = null;
  match.excite = 1;
  say(match, 'PENALTIES! Five kicks each', 2.6);
  match.state = STATE_PENS_WAIT;
  match.timer = 2.4;
}

const goals = (row) => row.filter(Boolean).length;

/** True once one side cannot be caught, or sudden death has a winner. */
export function decided(so) {
  const [a, b] = so.kicks;
  const [ga, gb] = [goals(a), goals(b)];
  if (a.length <= KICKS && b.length <= KICKS) {
    const leftA = KICKS - a.length;
    const leftB = KICKS - b.length;
    if (ga > gb + leftB || gb > ga + leftA) return true;
    return a.length === KICKS && b.length === KICKS && ga !== gb;
  }
  return a.length === b.length && ga !== gb;
}

/** Sets up the next kick: kicker at the spot of the east goal, the other keeper on the line, everyone else in the centre circle. */
function nextKick(match) {
  const so = match.shootout;
  const kicking = match.teams[so.turn];
  const saving = match.teams[1 - so.turn];
  // Both sides face the same goal: the kickers attack east, the keeper defends it.
  kicking.dir = 1;
  saving.dir = -1;
  const n = so.kicks[so.turn].length;
  const taker = kicking.players[ORDER[n % ORDER.length]];
  setRestart(match, kicking, PITCH.length - PITCH.spot, PITCH.width / 2, 'penalty');
  // The next name on the list takes it; everyone else waits arm in arm in the centre circle.
  match.restart.taker = taker;
  if (kicking.human) kicking.controlled = taker;
  match.feed.pop(); // setRestart announced an ordinary penalty; say who steps up instead
  say(match, `Kick ${n + 1}: ${taker.name} steps up for ${kicking.club.short}`, 1.6);
  players(match).forEach((p, i) => {
    p.vx = p.vy = 0;
    p.dive = p.stun = p.slide = 0;
    p.pressing = false;
    if (p === taker) {
      p.x = PITCH.length - PITCH.spot - 4;
      p.y = PITCH.width / 2 + 1.5;
    } else if (p === saving.players[0]) {
      p.x = PITCH.length - 0.6;
      p.y = PITCH.width / 2;
    } else {
      const row = p.team === kicking ? -1 : 1;
      p.x = PITCH.length / 2 + ((i % 6) - 2.5) * 1.5;
      p.y = PITCH.width / 2 + row * 2;
      p.facing = 0;
    }
  });
  match.timer = 1.4;
  so.flight = 0;
  so.dived = false;
  // A computer keeper guesses a side before the kick, as keepers do; yours waits for your call.
  so.guess = saving.human ? 0 : match.rng.pick([-1, 0, 1]);
}

function record(match, scored) {
  const so = match.shootout;
  const r = so.kicks[so.turn];
  r.push(scored);
  so.log.push(so.how); // how each kick ended: goal, held, saved, out, stopped, late
  match.events.push({ type: scored ? 'goal' : 'ooh', team: so.turn });
  const taker = match.ball.shotBy || match.ball.lastTouch;
  say(match, `${scored ? 'SCORED' : 'MISSED'}: ${taker ? taker.name : '?'} · ${goals(so.kicks[0])}–${goals(so.kicks[1])}`, 1.8);
  match.ball.owner = null;
  match.ball.vx = match.ball.vy = match.ball.vz = 0;
  if (decided(so)) {
    so.winner = goals(so.kicks[0]) > goals(so.kicks[1]) ? 0 : 1;
    match.stats = so.stats; // the shoot-out's kicks do not count in the match statistics
    players(match).forEach((p, i) => { p.log = so.logs[i]; }); // nor in the player ratings
    match.state = STATE_FULLTIME;
    match.events.push({ type: 'whistle', long: true });
    say(match, `${match.teams[so.winner].club.name} win ${Math.max(...so.kicks.map(goals))}–${Math.min(...so.kicks.map(goals))} on penalties!`, 4);
    return;
  }
  so.turn = 1 - so.turn;
  match.state = STATE_PENS_WAIT;
  match.timer = 1.8;
}

/** The pause between kicks. Returns true while the shoot-out holds the match. */
export function stepShootoutWait(match, dt) {
  match.timer -= dt;
  if (match.timer <= 0) nextKick(match);
}

/** Called each open-play step during the shoot-out: has this kick ended? */
export function watchKick(match, dt, exitResult) {
  const so = match.shootout;
  const ball = match.ball;
  so.flight += dt;
  const away = so.flight > 0.8 && ball.vx < 0; // parried or rebounding back out
  so.how = exitResult || (ball.owner ? (ball.owner.role === 'GK' ? 'held' : 'touched') : away ? 'saved' : so.flight > 3 ? 'late' : 'stopped');
  if (exitResult === 'goal') return record(match, true);
  if (exitResult) return record(match, false);
  if (ball.owner || away || so.flight > 3 || (so.flight > 0.6 && ballSpeed(ball) < 1.5)) record(match, false);
}

/** The keeper dives the way they guessed (yours: the way you chose) as soon as the kick is struck. */
export function shootoutKeeper(match) {
  const so = match.shootout;
  const saving = match.teams[1 - so.turn];
  if (match.state !== STATE_PLAY || so.dived) return;
  const k = saving.players[0];
  so.dived = true;
  if (so.guess !== 0) startDive(k, PITCH.length - 0.8, PITCH.width / 2 + so.guess * 2.4, 0.45);
}

/** For the human defending a kick: whether they are choosing a dive right now. */
export const humanSaving = (match) => Boolean(match.shootout) && match.state === STATE_RESTART && match.teams[1 - match.shootout.turn].human;

export const shootoutGoals = (so) => so.kicks.map(goals);
