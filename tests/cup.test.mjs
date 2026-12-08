// The knockout cup and its penalty shoot-outs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceCup, createCup, simulateTie, yourTie } from '../game/src/cup.js';
import { decided } from '../game/src/shootout.js';
import { createMatch, isOver, stepMatch } from '../game/src/match.js';

const so = (a, b) => ({ kicks: [a, b] });
const Y = true;
const N = false;

test('a shoot-out ends as soon as one side cannot be caught', () => {
  assert.equal(decided(so([Y, Y, Y], [N, N, N])), true); // 3-0 with two kicks each left
  assert.equal(decided(so([Y, Y, Y], [N, N])), false); // the second side can still draw level
  assert.equal(decided(so([Y, Y, Y, Y, N], [Y, Y, Y, Y, N])), false); // level after five: sudden death
  assert.equal(decided(so([Y, Y, Y, Y, N, Y], [Y, Y, Y, Y, N, N])), true);
  assert.equal(decided(so([Y, Y, Y, Y, N, Y], [Y, Y, Y, Y, N])), false); // the reply is still to come
});

test('the cup draws your club and your pick in the first semi-final, the other two in the second', () => {
  const cup = createCup(2, 0);
  assert.deepEqual([cup.ties[0].a, cup.ties[0].b], [2, 0]);
  assert.deepEqual([cup.ties[1].a, cup.ties[1].b].sort(), [1, 3]);
  assert.equal(yourTie(cup), cup.ties[0]);
});

test('every simulated tie has a winner, on penalties if it was level', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const tie = { a: 0, b: 1, score: null, winner: null };
    simulateTie(tie, seed);
    assert.ok(tie.winner === 0 || tie.winner === 1);
    if (tie.score[0] === tie.score[1]) {
      assert.ok(tie.pens, `seed ${seed}: a level tie needs a shoot-out`);
      assert.notEqual(tie.pens[0], tie.pens[1]);
    }
  }
});

test('the cup runs from the semi-finals to a champion', () => {
  const cup = createCup(0, 1);
  const semi = createMatch({ home: 0, away: 1, human: -1, halfSeconds: 30, seed: 5, knockout: true });
  while (!isOver(semi)) {
    stepMatch(semi);
    semi.events.length = 0;
  }
  advanceCup(cup, semi, 11);
  const [s1, s2, fin] = cup.ties;
  assert.ok(s1.winner !== null && s2.winner !== null);
  assert.deepEqual([fin.a, fin.b], [s1.winner, s2.winner]);
  if (s1.winner === 0) {
    assert.equal(yourTie(cup), fin);
    advanceCup(cup, semi, 12); // replaying the same result as the final is enough for the bookkeeping
  }
  assert.equal(cup.done, true);
  assert.equal(cup.champion, fin.winner);
});
