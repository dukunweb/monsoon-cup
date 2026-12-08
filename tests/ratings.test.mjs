// Player ratings and the man of the match: the tallies agree with the team stats and the goal list,
// ratings stay on the scale, and the award goes to the best-rated player.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, isOver, stepMatch } from '../game/src/match.js';
import { manOfTheMatch, rate, ratings } from '../game/src/ratings.js';

function play(seed, opts = {}) {
  const m = createMatch({ home: 0, away: 1, human: -1, halfSeconds: 40, seed, ...opts });
  for (let i = 0; i < 300 * 60 && !isOver(m); i += 1) {
    stepMatch(m);
    m.events.length = 0;
  }
  return m;
}

test('each side\'s player tallies add up to its team stats', () => {
  for (const seed of [1, 2, 3]) {
    const m = play(seed);
    m.teams.forEach((t, k) => {
      const sum = (f) => t.players.reduce((n, p) => n + p.log[f], 0);
      assert.equal(sum('shots'), m.stats[k].shots, `shots, seed ${seed}`);
      assert.equal(sum('passes'), m.stats[k].passes, `passes, seed ${seed}`);
      assert.equal(sum('tackles'), m.stats[k].tackles, `tackles, seed ${seed}`);
      assert.equal(sum('saves'), m.stats[k].saves, `saves, seed ${seed}`);
      const scored = m.goals.filter((g) => g.team === k && !g.name.endsWith('(o.g.)')).length;
      assert.equal(sum('goals'), scored, `goals, seed ${seed}`);
    });
  }
});

test('ratings stay between 3.5 and 10 with one decimal', () => {
  const m = play(4);
  for (const { rating } of ratings(m)) {
    assert.ok(rating >= 3.5 && rating <= 10);
    assert.equal(Math.round(rating * 10), rating * 10);
  }
});

test('the man of the match has the best rating, and a hat-trick lifts a forward to the top', () => {
  const m = play(5);
  const best = manOfTheMatch(m);
  for (const p of m.teams.flatMap((t) => t.players)) assert.ok(rate(m, p) <= best.rating);
  const fw = m.teams[0].players.find((p) => p.role === 'FW');
  fw.log.goals += 3;
  assert.equal(manOfTheMatch(m).p, fw);
});

test('a penalty shoot-out leaves the ratings as the match left them', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const m = createMatch({ home: 0, away: 1, human: -1, halfSeconds: 45, seed, knockout: true });
    let before = null;
    for (let i = 0; i < 400 * 60 && !isOver(m); i += 1) {
      if (!before && m.shootout) before = m.teams.flatMap((t) => t.players.map((p) => ({ ...p.log })));
      stepMatch(m);
      m.events.length = 0;
    }
    if (!before) continue;
    assert.deepEqual(m.teams.flatMap((t) => t.players.map((p) => ({ ...p.log }))), before);
    return;
  }
  assert.fail('no seed went to penalties');
});
