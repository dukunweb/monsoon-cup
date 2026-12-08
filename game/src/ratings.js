// Player ratings out of ten and the man of the match, from what each player did: goals, shots,
// passes, tackles won, saves and fouls, the result, and for keepers and defenders the goals let in.

/** A fresh tally for one player's match. */
export const emptyLog = () => ({ goals: 0, shots: 0, passes: 0, tackles: 0, saves: 0, fouls: 0 });

/** One player's rating, 3.5 to 10, to one decimal. */
export function rate(match, p) {
  const l = p.log;
  const mine = match.score[p.team.index];
  const theirs = match.score[1 - p.team.index];
  let r = 6 + l.goals * 1.2 + l.shots * 0.15 + l.passes * 0.04 + l.tackles * 0.25 + l.saves * 0.45 - l.fouls * 0.35;
  r += mine > theirs ? 0.4 : mine < theirs ? -0.4 : 0;
  if (p.role === 'GK' || p.role === 'DF') r += theirs === 0 ? 0.6 : -0.25 * theirs;
  return Math.round(Math.min(10, Math.max(3.5, r)) * 10) / 10;
}

/** Every player with their rating, best first. */
export function ratings(match) {
  return match.teams.flatMap((t) => t.players).map((p) => ({ p, rating: rate(match, p) })).sort((a, b) => b.rating - a.rating || b.p.log.goals - a.p.log.goals);
}

/** The best-rated player; ties go to the one who scored more. */
export function manOfTheMatch(match) {
  return ratings(match)[0];
}
