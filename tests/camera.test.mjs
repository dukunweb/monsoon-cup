// The broadcast camera: the far touchline is narrower than the near one, and a point on the grass
// survives the trip to the screen and back (that is how the mouse aims).
import test from 'node:test';
import assert from 'node:assert/strict';
import { PITCH } from '../game/src/config.js';
import { createCamera, project, scaleAt, unproject } from '../game/src/camera.js';

test('things far away look smaller', () => {
  assert.ok(scaleAt(0) < scaleAt(PITCH.width));
});

test('screen to grass undoes grass to screen', () => {
  const cam = createCamera();
  for (const [x, y] of [[10, 10], [50, 32], [90, 55]]) {
    const s = project(cam, x, y, 0);
    const g = unproject(cam, s.x, s.y);
    assert.ok(Math.abs(g.x - x) < 0.01 && Math.abs(g.y - y) < 0.01, `${x},${y} came back as ${g.x},${g.y}`);
  }
});
