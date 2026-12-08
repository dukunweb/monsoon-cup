// The Monsoon Cup itself: four clubs, two semi-finals and a final. You play your ties; the other
// tie is played out by the computer with the game's own rules (a fast, unseen match), so its
// score comes from real football rather than a dice roll. Every tie needs a winner, so level games
// go to a penalty shoot-out.
import { STEP } from './config.js';
import { createMatch, isOver, stepMatch } from './match.js';
import { shootoutGoals } from './shootout.js';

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

/** Records a finished tie; `pens` is the shoot-out tally when there was one. */
function settle(tie, score, pens) {
  tie.score = score.slice();
  tie.pens = pens;
  const [a, b] = pens || score;
  tie.winner = a > b ? tie.a : tie.b;
}

/** The match's shoot-out tally, or null. */
const pensOf = (m) => (m.shootout && m.shootout.winner !== null ? shootoutGoals(m.shootout) : null);

/**
 * Plays a computer-vs-computer tie to the end, unseen, shoot-out and all. Short halves keep it quick.
 */
export function simulateTie(tie, seed) {
  const m = createMatch({ home: tie.a, away: tie.b, human: -1, halfSeconds: 45, seed, knockout: true });
  for (let i = 0; i < 260 / STEP && !isOver(m); i += 1) {
    stepMatch(m);
    m.events.length = 0;
  }
  settle(tie, m.score, pensOf(m));
  return m;
}

/** Your tie is over: record it, play the rest of the round, and set up the final. */
export function advanceCup(cup, match, seed) {
  const tie = yourTie(cup);
  if (tie) {
    // Your club is always team 0 on the pitch, so turn the score round if you are listed second.
    const flip = (pair) => (pair && tie.a !== cup.you ? [pair[1], pair[0]] : pair);
    settle(tie, flip(match.score), flip(pensOf(match)));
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
