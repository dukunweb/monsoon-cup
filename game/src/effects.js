// Turns the match's event queue into what you see and hear: sounds, camera shake on a goal or a
// post, confetti from the scoring side's stand, and the crowd's volume.
import { playEvent, setTension } from './audio.js';
import { throwConfetti } from './render/crowd.js';

export function consumeEvents(match, scene, camera, audio) {
  for (const e of match.events) {
    if (audio) playEvent(audio, e);
    if (e.type === 'goal') {
      camera.shake = 1;
      const club = match.teams[e.team].club;
      throwConfetti(scene.crowd, [club.shirt, club.trim, '#ffffff'], e.team);
    }
    if (e.type === 'post' || e.type === 'bar') camera.shake = Math.max(camera.shake, 0.5);
  }
  match.events.length = 0;
  if (audio) setTension(audio, match.excite);
}
