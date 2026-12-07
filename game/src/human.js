// Turns the human's keys and mouse into the steered player's moves. Tap pass for a ground pass to
// the team-mate nearest the aim, hold it for a lofted ball onto the cursor; hold shoot to fill the
// power bar and release to strike (too long and it flies over); without the ball shoot slides in.
import { KICK, PITCH } from './config.js';
import { passBall, shootBall, startSlide } from './player.js';
import { humanTeam, restartTaken, switchPlayer } from './match.js';
import { moveVector } from './input.js';
import { unproject } from './camera.js';
import { targetGoalX } from './team.js';

export function createHumanState() {
  return { target: null, passHeld: 0, shotHeld: 0, charging: false, passing: false, aim: { x: 0, y: 0 }, power: 0, mouseAim: false };
}

/** The teammate most in line with the aim direction, preferring nearer ones. */
function passTarget(p, ax, ay) {
  const dx = ax - p.x;
  const dy = ay - p.y;
  const dl = Math.hypot(dx, dy) || 1;
  let best = null;
  let bestScore = -Infinity;
  for (const m of p.team.players) {
    if (m === p) continue;
    const mx = m.x - p.x;
    const my = m.y - p.y;
    const ml = Math.hypot(mx, my) || 1;
    const along = (mx * dx + my * dy) / (ml * dl);
    const score = along * 2 - ml / 40;
    if (along > 0.55 && score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** Builds the function the match calls each step to steer the human side. */
export function makeHumanControl(state, input, camera) {
  return (match, dt) => {
    const team = humanTeam(match);
    if (!team || !team.controlled) return;
    const p = team.controlled;
    const ball = match.ball;
    const mv = moveVector(input);
    p.want.x = mv.x;
    p.want.y = mv.y;
    p.want.sprint = mv.sprint;

    // Aim: the mouse cursor when it was used lately, otherwise straight on (or at goal when idle).
    state.mouseAim = performance.now() - input.mouse.moved < 2500;
    if (state.mouseAim) {
      const g = unproject(camera, input.mouse.x, input.mouse.y);
      state.aim.x = g.x;
      state.aim.y = g.y;
    } else if (mv.x || mv.y) {
      state.aim.x = p.x + mv.x * 18;
      state.aim.y = p.y + mv.y * 18;
    } else {
      state.aim.x = targetGoalX(team);
      state.aim.y = PITCH.width / 2;
    }

    for (const name of ['defend', 'balanced', 'press']) if (input.pressed.has(`tactic-${name}`)) team.tactic = name;
    if (input.pressed.has('switch') && ball.owner !== p) switchPlayer(match);
    const hasBall = ball.owner === p;
    state.target = hasBall ? passTarget(p, state.aim.x, state.aim.y) : null;

    // Pass: measured on release, so a hold becomes a lofted ball.
    if (input.pressed.has('pass')) {
      state.passing = true;
      state.passHeld = 0;
      if (!hasBall && ball.owner && ball.owner.team !== team) switchPlayer(match);
    }
    if (state.passing) state.passHeld += dt;
    if (state.passing && !input.passDown) {
      state.passing = false;
      if (hasBall && p.kickCd <= 0) {
        const lob = state.passHeld >= KICK.passHoldForLob;
        let tx = state.aim.x;
        let ty = state.aim.y;
        const mate = lob ? null : passTarget(p, state.aim.x, state.aim.y);
        if (mate) {
          tx = mate.x + mate.vx * 0.5;
          ty = mate.y + mate.vy * 0.5;
        }
        passBall(p, ball, tx, ty, lob, 0.92, match.rng);
        match.onPass(p);
        restartTaken(match);
        if (mate) team.controlled = mate;
      }
    }

    // Shoot / slide.
    if (input.pressed.has('shoot')) {
      if (hasBall) {
        state.charging = true;
        state.shotHeld = 0;
      } else if (match.state === 'play') {
        const dx = (ball.x - p.x) || Math.cos(p.facing);
        const dy = (ball.y - p.y) || Math.sin(p.facing);
        startSlide(p, mv.x || mv.y ? mv.x * 0.4 + dx * 0.6 : dx, mv.x || mv.y ? mv.y * 0.4 + dy * 0.6 : dy);
      }
    }
    if (state.charging) {
      state.shotHeld += dt;
      state.power = state.shotHeld / KICK.shotChargeTime;
      if (!hasBall) state.charging = false;
      else if (!input.shootDown || state.power > 1.45) {
        state.charging = false;
        shootBall(p, ball, state.aim.x, state.aim.y, state.power, 0.94, match.rng);
        match.onShot(p);
        restartTaken(match);
        state.power = 0;
      }
    } else state.power = 0;
  };
}
