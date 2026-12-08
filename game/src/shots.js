// The screenshot scenes behind ?shot=cover|goal|attack|end|title. Each one plays a real computer-vs-
// computer match forward from a seed with the game's own rules, stops at the moment the scene asks
// for (a shot in flight, a goal, an attack, the final whistle) and shows that frame, so the same
// seed always gives the same picture.
import { STEP } from './config.js';
import { createMatch, isOver, players, stepMatch } from './match.js';
import { consumeEvents } from './effects.js';
import { stepConfetti } from './render/crowd.js';
import { createHumanState } from './human.js';
import { nearestPlayer, targetGoalX } from './team.js';

const LIMIT = 400; // seconds of play searched at most

function advance(match, scene, camera) {
  stepMatch(match);
  consumeEvents(match, scene, camera, null);
  stepConfetti(scene.crowd, STEP);
}

/** Hands the human's markers to team 0 for display: the nearest player to the ball is "steered". */
function showHuman(match, human) {
  const t = match.teams[0];
  match.human = 0;
  t.human = true;
  t.controlled = match.ball.owner && match.ball.owner.team === t ? match.ball.owner : nearestPlayer(t, match.ball.x, match.ball.y);
  human.aim.x = targetGoalX(t);
  human.aim.y = 32 + 1.6;
}

/**
 * Builds the named scene. Returns { match, zoom, human, screen } where screen is 'play' or 'end'.
 * `scene` and `camera` are the live ones (for confetti and shake).
 */
export function stageShot(name, seed, scene, camera) {
  const half = name === 'end' ? 60 : 150;
  if (name === 'title') {
    // The menu over a computer-vs-computer match between the two clubs on show.
    const demo = createMatch({ home: 2, away: 3, human: -1, halfSeconds: 600, seed });
    scene.refresh(demo);
    for (let i = 0; i < 20 / STEP; i += 1) advance(demo, scene, camera);
    return { match: demo, zoom: 1, human: null, screen: 'title', menu: { home: 2, away: 3 } };
  }
  const match = createMatch({ home: 0, away: 1, human: -1, difficulty: 'normal', halfSeconds: half, seed });
  scene.refresh(match);
  const human = createHumanState();
  const maxSteps = LIMIT / STEP;
  let zoom = 1;
  if (name === 'end') {
    for (let i = 0; i < maxSteps * 2 && !isOver(match); i += 1) advance(match, scene, camera);
    for (let i = 0; i < 60; i += 1) advance(match, scene, camera);
    return { match, zoom, human: null, screen: 'end' };
  }
  if (name === 'goal') {
    let after = -1;
    for (let i = 0; i < maxSteps; i += 1) {
      advance(match, scene, camera);
      if (match.state === 'goal' && after < 0 && match.total > 20) after = 0;
      if (after >= 0 && (after += 1) > 185) break;
    }
    camera.shake = 0;
    // Frame the celebration: the scorer and the team-mates running to them, the net behind.
    const s = match.lastScorer || match.ball;
    return { match, zoom: 1.15, human: null, screen: 'play', focus: { x: (s.x + match.ball.x) / 2, y: (s.y + match.ball.y) / 2 - 4 } };
  }
  if (name === 'attack') {
    // Team 0 on the ball, inside 30 m of goal, the human charging a shot.
    for (let i = 0; i < maxSteps; i += 1) {
      advance(match, scene, camera);
      const o = match.ball.owner;
      if (match.total > 30 && match.state === 'play' && o && o.team.index === 0 && o.role !== 'GK' && Math.abs(targetGoalX(o.team) - o.x) < 30) break;
    }
    showHuman(match, human);
    human.power = 0.82;
    human.target = nearestPlayer(match.teams[0], human.aim.x, human.aim.y, match.teams[0].controlled);
    return { match, zoom: 1.45, human, screen: 'play' };
  }
  // cover: the whole pitch, team 0 attacking with a defender pressing, the human charging a shot.
  for (let i = 0; i < maxSteps; i += 1) {
    advance(match, scene, camera);
    const o = match.ball.owner;
    if (match.total > 40 && match.state === 'play' && o && o.team.index === 0 && o.role !== 'GK' && o.stun <= 0 && Math.abs(targetGoalX(o.team) - o.x) < 34 && players(match).some((p) => p.pressing && Math.hypot(p.x - o.x, p.y - o.y) < 6)) break;
  }
  showHuman(match, human);
  human.power = 0.7;
  human.target = nearestPlayer(match.teams[0], human.aim.x, human.aim.y, match.teams[0].controlled);
  for (const p of players(match)) p.celebrate = 0;
  return { match, zoom: 1, human, screen: 'play' };
}
