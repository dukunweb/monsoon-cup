// Shared by the rules modules: the match states, the player lists, the clock as the scoreboard
// shows it, and say(), which puts a line in the caption and the live feed.

export const STATE_KICKOFF = 'kickoff';
export const STATE_PLAY = 'play';
export const STATE_GOAL = 'goal';
export const STATE_RESTART = 'restart';
export const STATE_HALFTIME = 'halftime';
export const STATE_FULLTIME = 'fulltime';

export const players = (match) => match.teams[0].players.concat(match.teams[1].players);
export const humanTeam = (match) => (match.human >= 0 ? match.teams[match.human] : null);

/** The clock as the scoreboard shows it, in match minutes. */
export function clockMinutes(match) {
  const m = Math.floor(((match.half - 1) + Math.min(1, match.time / match.halfSeconds)) * 45);
  return m;
}

export function say(match, text, seconds = 2.2) {
  match.caption = { text, t: seconds, life: seconds };
  match.feed.push({ minute: Math.max(1, clockMinutes(match)), text });
  if (match.feed.length > 6) match.feed.shift();
}

