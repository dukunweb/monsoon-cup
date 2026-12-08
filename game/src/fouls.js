// The referee's whistle on slide tackles. A slide that wins the ball from the front is clean; one
// that comes from behind, or from a tired defender, is likely a foul. A foul gives a free kick where
// it happened, or a penalty inside the box, and a reckless one from behind earns a yellow card.
import { PITCH } from './config.js';
import { ownGoalX } from './team.js';
import { say } from './referee.js';
import { setRestart } from './restarts.js';

/** True when (x, y) is inside the penalty area that `team` defends. */
export function inOwnBox(team, x, y) {
  return Math.abs(x - ownGoalX(team)) < PITCH.boxDepth && Math.abs(y - PITCH.width / 2) < PITCH.boxWidth / 2;
}

/** How the slide met the carrier: 1 straight from behind, -1 head on. */
function approachFromBehind(slider, victim) {
  return slider.slideX * Math.cos(victim.facing) + slider.slideY * Math.sin(victim.facing);
}

function book(match, slider) {
  slider.yellows = (slider.yellows || 0) + 1;
  slider.cardShown = 2.5;
  match.stats[slider.team.index].yellows += 1;
  match.events.push({ type: 'card' });
  say(match, slider.yellows > 1 ? `Second yellow for ${slider.name}: one more and they walk` : `Yellow card, ${slider.name}`, 2);
}

/**
 * Judges a slide tackle that reached the ball carrier. Returns true when it was a foul (the
 * restart is already given), false when it was clean and play goes on.
 */
export function judgeSlide(match, slider, victim) {
  const behind = approachFromBehind(slider, victim);
  const tired = slider.stamina < 0.3 ? 0.15 : 0;
  const chance = (behind > 0.4 ? 0.7 : 0.12) + tired;
  if (!match.rng.chance(chance)) return false;
  match.stats[slider.team.index].fouls += 1;
  slider.log.fouls += 1;
  victim.stun = 0.9;
  match.excite = Math.min(1, match.excite + 0.2);
  match.events.push({ type: 'whistle' });
  if (behind > 0.4 && match.rng.chance(0.55)) book(match, slider);
  const penalty = inOwnBox(slider.team, victim.x, victim.y);
  if (penalty) {
    const goalX = ownGoalX(slider.team);
    setRestart(match, victim.team, goalX + slider.team.dir * PITCH.spot, PITCH.width / 2, 'penalty');
  } else {
    setRestart(match, victim.team, victim.x, victim.y, 'free kick');
    say(match, `Foul by ${slider.name}, free kick`, 1.6);
  }
  return true;
}
