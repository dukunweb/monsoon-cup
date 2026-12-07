// The broadcast camera: a pinhole high above the near touchline, so the far side of the pitch is
// narrower and higher on screen. It can zoom in and follow the ball, and turn the mouse cursor back
// into a spot on the grass for aiming.
import { CAMERA, PITCH, VIEW } from './config.js';
import { clamp, lerp } from './math.js';

const H = CAMERA.height;
const F = CAMERA.focal;
const D = CAMERA.distance;
const HORIZON = CAMERA.farLineY - (H * F) / (D + PITCH.width);

export function createCamera() {
  return { zoom: 1, targetZoom: 1, fx: VIEW.width / 2, fy: VIEW.height / 2, shake: 0, shakeX: 0, shakeY: 0, follow: true };
}

/** Pixels per metre at depth y, before zoom. */
export const scaleAt = (y) => F / (D + PITCH.width - y);

/** World (x, y, z) to unzoomed screen coordinates. */
export function projectRaw(x, y, z = 0) {
  const zc = D + PITCH.width - y;
  return { x: VIEW.width / 2 + ((x - PITCH.length / 2) * F) / zc, y: HORIZON + ((H - z) * F) / zc, s: F / zc };
}

/** World to the final screen, through the camera's zoom and shake. */
export function project(cam, x, y, z = 0) {
  const p = projectRaw(x, y, z);
  return {
    x: (p.x - cam.fx) * cam.zoom + VIEW.width / 2 + cam.shakeX,
    y: (p.y - cam.fy) * cam.zoom + VIEW.height / 2 + cam.shakeY,
    s: p.s * cam.zoom,
  };
}

/** A screen point back onto the grass (z = 0). */
export function unproject(cam, sx, sy) {
  const rx = (sx - VIEW.width / 2 - cam.shakeX) / cam.zoom + cam.fx;
  const ry = (sy - VIEW.height / 2 - cam.shakeY) / cam.zoom + cam.fy;
  const zc = (H * F) / Math.max(1, ry - HORIZON);
  return { x: PITCH.length / 2 + ((rx - VIEW.width / 2) * zc) / F, y: D + PITCH.width - zc };
}

/** Eases zoom and focus toward the ball, keeping the view inside the stadium picture. */
export function updateCamera(cam, ball, dt, snap = false) {
  cam.zoom = snap ? cam.targetZoom : lerp(cam.zoom, cam.targetZoom, Math.min(1, dt * 2.5));
  const p = projectRaw(ball.x, ball.y, 0);
  const halfW = VIEW.width / 2 / cam.zoom;
  const halfH = VIEW.height / 2 / cam.zoom;
  const tx = clamp(p.x, halfW, VIEW.width - halfW);
  const ty = clamp(p.y - 20, halfH, VIEW.height - halfH);
  const k = snap ? 1 : Math.min(1, dt * 4);
  cam.fx = lerp(cam.fx, cam.zoom <= 1.001 ? VIEW.width / 2 : tx, k);
  cam.fy = lerp(cam.fy, cam.zoom <= 1.001 ? VIEW.height / 2 : ty, k);
  cam.shake = Math.max(0, cam.shake - dt * 2.5);
  cam.shakeX = cam.shake ? Math.sin(performance.now() * 0.09) * cam.shake * 6 : 0;
  cam.shakeY = cam.shake ? Math.cos(performance.now() * 0.11) * cam.shake * 4 : 0;
}
