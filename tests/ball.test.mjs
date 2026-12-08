// The ball on its own: it rolls to a stop, a shot on target ends in the net, a wide one goes out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PITCH } from '../game/src/config.js';
import { BALL_GOAL_EAST, BALL_IN_PLAY, BALL_OUT_END_EAST, ballSpeed, createBall, kickBall, placeBall, stepBall } from '../game/src/ball.js';

const STEP = 1 / 60;

function runUntilExit(ball, seconds = 6) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const r = stepBall(ball, STEP, []);
    if (r) return r;
  }
  return BALL_IN_PLAY;
}

test('a rolled ball slows down and stops on the grass', () => {
  const b = createBall();
  kickBall(b, 1, 0, 8, 0);
  for (let i = 0; i < 10 / STEP; i += 1) stepBall(b, STEP, []);
  assert.ok(ballSpeed(b) < 0.05, `still rolling at ${ballSpeed(b)}`);
  assert.ok(b.x > PITCH.length / 2 + 5, 'it should have travelled');
});

test('a low shot at the middle of the east goal is a goal', () => {
  const b = createBall();
  placeBall(b, PITCH.length - 12, PITCH.width / 2);
  kickBall(b, 1, 0, 24, 1);
  assert.equal(runUntilExit(b), BALL_GOAL_EAST);
});

test('a shot well wide of the post goes out for a goal kick or corner', () => {
  const b = createBall();
  placeBall(b, PITCH.length - 12, PITCH.width / 2);
  kickBall(b, 1, 0.9, 24, 1);
  assert.equal(runUntilExit(b), BALL_OUT_END_EAST);
});

test('placing the ball clears its motion and spin', () => {
  const b = createBall();
  kickBall(b, 1, 1, 20, 5, 3);
  placeBall(b, 10, 10);
  assert.deepEqual([b.x, b.y, b.z, b.vx, b.vy, b.vz, b.spin], [10, 10, 0, 0, 0, 0, 0]);
});
