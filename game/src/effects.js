// Turns the match's event queue into what you see and hear: sounds, camera shake on a goal or a
// post, confetti from the scoring side's stand, water off the boot and the keeper's gloves, and the
// crowd's volume.
import { playEvent, setTension } from './audio.js';
import { throwConfetti } from './render/crowd.js';
import { emit, strikeSpray } from './render/spray.js';

export function consumeEvents(match, scene, camera, audio) {
  for (const e of match.events) {
    if (audio) playEvent(audio, e);
    if (e.type === 'goal') {
      camera.shake = 1;
      const club = match.teams[e.team].club;
      throwConfetti(scene.crowd, [club.shirt, club.trim, '#ffffff'], e.team);
    }
    if (scene.spray && (e.type === 'shot' || e.type === 'kick')) strikeSpray(scene.spray, match.ball, e.power || 10);
    if (scene.spray && e.type === 'save') emit(scene.spray, match.ball.x, match.ball.y, Math.max(0.3, match.ball.z), 14, 3, 2.5);
    if (e.type === 'post' || e.type === 'bar') camera.shake = Math.max(camera.shake, 0.5);
  }
  match.events.length = 0;
  if (audio) setTension(audio, match.excite);
}
