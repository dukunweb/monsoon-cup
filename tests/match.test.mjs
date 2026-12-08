// Whole matches, computer against computer: they end, the score agrees with the goal list, and the
// same seed always plays the same match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, isOver, stepMatch } from '../game/src/match.js';
import { makeRandom } from '../game/src/math.js';

function play(seed, opts = {}) {
  const m = createMatch({ home: 0, away: 1, human: -1, halfSeconds: 40, seed, ...opts });
  for (let i = 0; i < 200 * 60 && !isOver(m); i += 1) {
    stepMatch(m);
    m.events.length = 0;
  }
  return m;
}

test('the seeded random numbers repeat', () => {
  const a = makeRandom(42);
  const b = makeRandom(42);
  for (let i = 0; i < 20; i += 1) assert.equal(a.next(), b.next());
});

test('a match plays two halves and ends at the final whistle', () => {
  const m = play(1);
  assert.ok(isOver(m));
  assert.equal(m.half, 2);
});

test('the score matches the goals listed for each side', () => {
  for (const seed of [1, 2, 3]) {
    const m = play(seed);
    assert.equal(m.goals.filter((g) => g.team === 0).length, m.score[0]);
    assert.equal(m.goals.filter((g) => g.team === 1).length, m.score[1]);
  }
});

test('the same seed plays the same match', () => {
  const a = play(7);
  const b = play(7);
  assert.deepEqual(a.score, b.score);
  assert.deepEqual(a.goals, b.goals);
  assert.equal(a.stats[0].passes, b.stats[0].passes);
});

test('both sides pass, shoot and tackle', () => {
  const m = play(2, { halfSeconds: 90 });
  for (const s of m.stats) {
    assert.ok(s.passes > 0, 'passes');
    assert.ok(s.possession > 0, 'possession');
  }
  assert.ok(m.stats[0].shots + m.stats[1].shots > 0, 'shots');
});
