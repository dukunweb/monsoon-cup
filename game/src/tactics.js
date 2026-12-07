// Team tactics: how high the block stands and how many players hunt the ball. The human picks one
// with keys 1, 2 and 3; the computer side changes its own with the score and the clock.

export const TACTICS = {
  defend: { label: 'DEFEND', key: '1', line: -0.09, hunters: 1, huntRange: 12 },
  balanced: { label: 'BALANCED', key: '2', line: 0, hunters: 1, huntRange: 22 },
  press: { label: 'HIGH PRESS', key: '3', line: 0.08, hunters: 2, huntRange: 38 },
};
export const TACTIC_ORDER = ['defend', 'balanced', 'press'];

export const tacticOf = (team) => TACTICS[team.tactic || 'balanced'];

/** The computer side's choice: chase the game when behind late on, sit deep when ahead. */
export function chooseComputerTactic(match, team) {
  const lead = match.score[team.index] - match.score[1 - team.index];
  const late = match.half === 2 && match.time > match.halfSeconds * 0.5;
  let next = 'balanced';
  if (lead < 0 && (late || lead <= -2)) next = 'press';
  else if (lead > 0 && late) next = 'defend';
  if (next !== team.tactic) {
    team.tactic = next;
    return true;
  }
  return false;
}
