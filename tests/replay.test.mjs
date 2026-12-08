// Goal replays: the history stays bounded, a goal cuts a clip, and showing a frame never moves the
// live match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, players, stepMatch } from '../game/src/match.js';
import { withFrame } from '../game/src/replay.js';

test('the history keeps only the last few seconds', () => {
  const m = createMatch({ home: 0, away: 1, human: -1, seed: 3 });
  for (let i = 0; i < 20 * 60; i += 1) stepMatch(m);
  assert.ok(m.history.frames.length <= 5.5 * 60);
});

test('a goal leaves a clip, and drawing any frame of it puts everyone back afterwards', () => {
  const m = createMatch({ home: 0, away: 1, human: -1, halfSeconds: 600, seed: 2 });
  for (let i = 0; i < 400 * 60 && !m.replay; i += 1) {
    stepMatch(m);
    m.events.length = 0;
  }
  assert.ok(m.replay, 'expected a goal within 400 s');
  assert.ok(m.replay.frames.length > 60);
  const before = JSON.stringify(players(m).map((p) => [p.x, p.y, p.facing]).concat([[m.ball.x, m.ball.y, m.ball.z]]));
  let seen = null;
  withFrame(m, m.replay, 10, () => {
    seen = [m.ball.x, m.ball.y];
  });
  const after = JSON.stringify(players(m).map((p) => [p.x, p.y, p.facing]).concat([[m.ball.x, m.ball.y, m.ball.z]]));
  assert.equal(after, before);
  assert.deepEqual(seen, [m.replay.frames[10].ball.x, m.replay.frames[10].ball.y]);
});
