// The Monsoon Cup itself: four clubs, two semi-finals and a final. You play your ties; the other
// tie is played out by the computer with the game's own rules (a fast, unseen match), so its
// score comes from real football rather than a dice roll. Every tie needs a winner, so level games
// go to a golden goal.
import { STEP } from './config.js';
import { createMatch, isOver, stepMatch } from './match.js';

export const STAGES = ['SEMI-FINAL', 'FINAL'];

/** A new cup with your club `you` drawn against `rival` in the first semi-final. */
export function createCup(you, rival) {
  const others = [0, 1, 2, 3].filter((i) => i !== you && i !== rival);
  return {
    you,
    round: 0,
    done: false,
    champion: null,
    ties: [
      { a: you, b: rival, score: null, winner: null, stage: 'SEMI-FINAL 1' },
      { a: others[0], b: others[1], score: null, winner: null, stage: 'SEMI-FINAL 2' },
      { a: null, b: null, score: null, winner: null, stage: 'FINAL' },
    ],
  };
}

/** The tie you play next, or null once you are out or the cup is over. */
export function yourTie(cup) {
  if (cup.done) return null;
  const tie = cup.ties[cup.round === 0 ? 0 : 2];
  return tie.a === cup.you || tie.b === cup.you ? tie : null;
}

function settle(tie, score, goldenGoal) {
  tie.score = score.slice();
  tie.goldenGoal = goldenGoal;
  tie.winner = score[0] > score[1] ? tie.a : tie.b;
}

/**
 * Plays a computer-vs-computer tie to the end, unseen. Half-length matches keep it quick; if the
 * golden goal still has not come after a minute, the side with more shots goes through.
 */
export function simulateTie(tie, seed) {
  const m = createMatch({ home: tie.a, away: tie.b, human: -1, halfSeconds: 45, seed, knockout: true });
  for (let i = 0; i < 260 / STEP && !isOver(m); i += 1) {
    stepMatch(m);
    m.events.length = 0;
  }
  if (m.score[0] === m.score[1]) m.score[m.stats[0].shots >= m.stats[1].shots ? 0 : 1] += 1;
  settle(tie, m.score, m.half === 3);
  return m;
}

/** Your tie is over: record it, play the rest of the round, and set up the final. */
export function advanceCup(cup, match, seed) {
  const tie = yourTie(cup);
  if (tie) {
    // Your club is always team 0 on the pitch, so turn the score round if you are listed second.
    const score = tie.a === cup.you ? match.score : [match.score[1], match.score[0]];
    settle(tie, score, match.half === 3);
  }
  if (cup.round === 0) {
    simulateTie(cup.ties[1], seed);
    cup.ties[2].a = cup.ties[0].winner;
    cup.ties[2].b = cup.ties[1].winner;
    cup.round = 1;
    if (!yourTie(cup)) {
      simulateTie(cup.ties[2], seed + 1);
      cup.done = true;
    }
  } else {
    cup.done = true;
  }
  if (cup.done) cup.champion = cup.ties[2].winner;
}
