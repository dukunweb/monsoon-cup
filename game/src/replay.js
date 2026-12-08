// Goal replays: the match keeps the last few seconds of open play as light snapshots (where the ball
// and every player were, which way they faced, what they were doing). When a goal goes in, those
// seconds become a clip the game plays back in slow motion from a lower, closer camera.
import { players } from './referee.js';

const KEEP = 5.5 * 60; // steps of history kept (5.5 s at 60 steps a second)
const FIELDS = ['x', 'y', 'vx', 'vy', 'facing', 'run', 'slide', 'dive', 'diveX', 'diveY', 'stun', 'celebrate', 'sprinting'];

export function createHistory() {
  return { frames: [], next: 0 };
}

/** Saves this step's positions into the ring of recent history. */
export function recordFrame(match) {
  const h = match.history;
  const b = match.ball;
  const frame = {
    ball: { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, owner: b.owner },
    players: players(match).map((p) => FIELDS.map((f) => p[f])),
    time: match.time,
  };
  if (h.frames.length < KEEP) h.frames.push(frame);
  else h.frames[h.next] = frame;
  h.next = (h.next + 1) % KEEP;
}

/** The history in time order, as a clip that ends at the goal. */
export function cutClip(match, scorer) {
  const h = match.history;
  const frames = h.frames.length < KEEP ? h.frames.slice() : h.frames.slice(h.next).concat(h.frames.slice(0, h.next));
  h.frames = [];
  h.next = 0;
  return { frames, scorer, team: scorer ? scorer.team.index : null, at: 0 };
}

/**
 * Puts the match's ball and players where they were in frame `i`, runs `draw`, then puts
 * everything back, so a replay never changes the live match.
 */
export function withFrame(match, clip, i, draw) {
  const frame = clip.frames[Math.max(0, Math.min(clip.frames.length - 1, Math.floor(i)))];
  const all = players(match);
  const b = match.ball;
  const savedBall = { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, owner: b.owner, trail: b.trail };
  const savedPlayers = all.map((p) => FIELDS.map((f) => p[f]));
  Object.assign(b, frame.ball);
  // The ball's streak in the replay: the last third of a second of its flight.
  const from = Math.max(0, Math.floor(i) - 20);
  b.trail = clip.frames.slice(from, Math.floor(i) + 1).map((f) => ({ x: f.ball.x, y: f.ball.y, z: f.ball.z }));
  all.forEach((p, k) => FIELDS.forEach((f, j) => { p[f] = frame.players[k][j]; }));
  try {
    draw(frame);
  } finally {
    Object.assign(b, savedBall);
    all.forEach((p, k) => FIELDS.forEach((f, j) => { p[f] = savedPlayers[k][j]; }));
  }
}

/** The path the ball took through the clip, for the dotted line drawn under the replay. */
export function ballPath(clip, upTo) {
  const out = [];
  for (let i = Math.max(0, upTo - 150); i <= upTo && i < clip.frames.length; i += 4) out.push(clip.frames[i].ball);
  return out;
}

/** Keeps filming for a moment after the goal (the ball in the net, the scorer wheeling away). */
export function extendClip(match) {
  const clip = match.replay;
  if (!clip || clip.tail >= 70) return;
  clip.tail = (clip.tail || 0) + 1;
  const b = match.ball;
  clip.frames.push({
    ball: { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, owner: b.owner },
    players: players(match).map((p) => FIELDS.map((f) => p[f])),
    time: match.time,
  });
}
