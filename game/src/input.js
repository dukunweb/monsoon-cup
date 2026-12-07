// Keyboard and mouse. WASD or arrows move, Shift sprints, the mouse aims. Left click or J passes
// (hold for a lofted ball), right click, Space or K charges a shot (release to strike) or slides
// in when defending, Q or middle click switches player, 1/2/3 pick the team tactic, P or Escape pauses.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouse: { x: 0, y: 0, moved: 0 },
    passDown: false,
    shootDown: false,
    pressed: new Set(), // keys/buttons pressed since the last frame
    released: new Set(),
  };
  const press = (name) => {
    input.pressed.add(name);
    if (name === 'pass') input.passDown = true;
    if (name === 'shoot') input.shootDown = true;
  };
  const release = (name) => {
    input.released.add(name);
    if (name === 'pass') input.passDown = false;
    if (name === 'shoot') input.shootDown = false;
  };
  const actionFor = (code) =>
    ({ KeyJ: 'pass', KeyK: 'shoot', Space: 'shoot', KeyQ: 'switch', KeyP: 'pause', Escape: 'pause', Enter: 'confirm', KeyC: 'camera', KeyM: 'mute', KeyO: 'settings', Digit1: 'tactic-defend', Digit2: 'tactic-balanced', Digit3: 'tactic-press' })[code];

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    const a = actionFor(e.code);
    if (a) press(a);
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    const a = actionFor(e.code);
    if (a) release(a);
  });
  const toView = (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    input.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  };
  canvas.addEventListener('mousemove', (e) => {
    toView(e);
    input.mouse.moved = performance.now();
  });
  canvas.addEventListener('mousedown', (e) => {
    toView(e);
    input.mouse.moved = performance.now();
    press(e.button === 0 ? 'pass' : e.button === 2 ? 'shoot' : 'switch');
    press('click');
  });
  canvas.addEventListener('mouseup', (e) => release(e.button === 0 ? 'pass' : e.button === 2 ? 'shoot' : 'switch'));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => {
    keys.clear();
    input.passDown = input.shootDown = false;
  });
  return input;
}

/** The movement the keys ask for, as a vector of length 0 or 1. */
export function moveVector(input) {
  const k = input.keys;
  let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  let y = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
  const l = Math.hypot(x, y);
  if (l > 0) {
    x /= l;
    y /= l;
  }
  return { x, y, sprint: k.has('ShiftLeft') || k.has('ShiftRight') };
}

/** Call once per frame after the game has read this frame's presses. */
export function endFrame(input) {
  input.pressed.clear();
  input.released.clear();
}
