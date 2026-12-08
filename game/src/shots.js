// The screenshot scenes behind ?shot=cover|goal|replay|pens|attack|end|title|cup. Each one plays a real computer-vs-
// computer match forward from a seed with the game's own rules, stops at the moment the scene asks
// for (a shot in flight, a goal, an attack, the final whistle) and shows that frame, so the same
// seed always gives the same picture.
import { CAMERA, STEP } from './config.js';
import { createMatch, isOver, players, stepMatch } from './match.js';
import { consumeEvents } from './effects.js';
import { stepConfetti } from './render/crowd.js';
import { stepSpray } from './render/spray.js';
import { createHumanState } from './human.js';
import { nearestPlayer, targetGoalX } from './team.js';
import { createCup, simulateTie } from './cup.js';

const LIMIT = 400; // seconds of play searched at most

function advance(match, scene, camera) {
  stepMatch(match);
  consumeEvents(match, scene, camera, null);
  stepConfetti(scene.crowd, STEP);
  stepSpray(scene.spray, match, STEP);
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
  if (name === 'cup') {
    // The bracket once the cup is over: every tie played out by the engine, Harbor Herons as you.
    const cup = createCup(0, 1);
    simulateTie(cup.ties[0], seed);
    simulateTie(cup.ties[1], seed + 1);
    cup.ties[2].a = cup.ties[0].winner;
    cup.ties[2].b = cup.ties[1].winner;
    simulateTie(cup.ties[2], seed + 2);
    cup.round = 1;
    cup.done = true;
    cup.champion = cup.ties[2].winner;
    const demo = createMatch({ home: cup.champion, away: cup.ties[2].a === cup.champion ? cup.ties[2].b : cup.ties[2].a, human: -1, halfSeconds: 600, seed });
    scene.refresh(demo);
    for (let i = 0; i < 12 / STEP; i += 1) advance(demo, scene, camera);
    return { match: demo, zoom: 1, human: null, screen: 'cup', cup };
  }
  if (name === 'pens') {
    // A cup semi-final gone to penalties: the next taker on the spot, the tally up top.
    const tie = createMatch({ home: 0, away: 1, human: -1, halfSeconds: 45, seed, knockout: true });
    tie.stage = 'SEMI-FINAL';
    scene.refresh(tie);
    for (let i = 0; i < 300 / STEP; i += 1) {
      advance(tie, scene, camera);
      const so = tie.shootout;
      if (so && so.kicks[0].length + so.kicks[1].length >= 7 && tie.state === 'restart' && tie.timer < 0.3) break;
    }
    camera.shake = 0;
    return { match: tie, zoom: 1.7, human: null, screen: 'play', focus: { x: 88, y: 30 } };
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
    // Frame the celebration above the GOAL banner: the scorer, the team-mates running to them, the net.
    const s = match.lastScorer || match.ball;
    return { match, zoom: 1.5, human: null, screen: 'play', focus: { x: (s.x + match.ball.x) / 2, y: (s.y + match.ball.y) / 2 + 3 } };
  }
  if (name === 'replay') {
    // The goal again, as the replay shows it: a moment before the ball crosses the line.
    for (let i = 0; i < maxSteps; i += 1) {
      advance(match, scene, camera);
      if (match.state === 'goal' && match.total > 20 && match.replay && match.replay.tail >= 70) break;
    }
    const clip = match.replay;
    clip.goalAt = clip.frames.length - clip.tail;
    clip.start = Math.max(0, clip.goalAt - 160);
    clip.at = clip.goalAt - 10;
    return { match, zoom: 1.55, human: null, screen: 'replay', focus: clip.frames[clip.at].ball };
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
  // cover: the broadcast view as you play it, team 0 attacking with a defender pressing, the human charging a shot.
  for (let i = 0; i < maxSteps; i += 1) {
    advance(match, scene, camera);
    const o = match.ball.owner;
    if (match.total > 40 && match.state === 'play' && o && o.team.index === 0 && o.role !== 'GK' && o.stun <= 0 && o.slide <= 0 && Math.abs(targetGoalX(o.team) - o.x) < 34 && players(match).some((p) => p.pressing && Math.hypot(p.x - o.x, p.y - o.y) < 6)) break;
  }
  showHuman(match, human);
  human.power = 0.7;
  human.target = nearestPlayer(match.teams[0], human.aim.x, human.aim.y, match.teams[0].controlled);
  for (const p of players(match)) p.celebrate = 0;
  return { match, zoom: CAMERA.playZoom, human, screen: 'play' };
}
