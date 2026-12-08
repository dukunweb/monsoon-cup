// Monsoon Cup: boots the game, runs the fixed-step loop, and moves between the title menu, the cup
// bracket, the match, the goal replay, the pause card and the full-time report. ?shot=<scene>&seed=<n> shows a screenshot scene.
import { STEP, TEAMS, VIEW, CAMERA, MATCH } from './config.js';
import { createInput, endFrame } from './input.js';
import { createMatch, isOver, stepMatch } from './match.js';
import { createHumanState, makeHumanControl } from './human.js';
import { createCamera, updateCamera } from './camera.js';
import { createScene, drawScene, refreshCrowd } from './render/scene.js';
import { stepConfetti } from './render/crowd.js';
import { stepSpray } from './render/spray.js';
import { drawFulltime, drawGear, drawSettings, drawTitle, LENGTHS, LEVELS } from './render/screens.js';
import { drawPause } from './render/hud.js';
import { createAudio, setMuted, unlockAudio } from './audio.js';
import { consumeEvents } from './effects.js';
import { stageShot } from './shots.js';
import { ballPath, withFrame } from './replay.js';
import { drawBallPath, drawReplayOverlay } from './render/replayview.js';
import { advanceCup, createCup, yourTie } from './cup.js';
import { drawBracket } from './render/bracket.js';
import { humanSaving } from './shootout.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const input = createInput(canvas);
const audio = createAudio();
const camera = createCamera();
const menu = { home: 0, away: 1, mode: 'friendly', level: 'normal', length: 0, focus: 5 };
// Settings: difficulty and length are shared with the menu; the rest change the match as it runs.
const settings = { sound: true, rain: true, zoom: true, get level() { return menu.level; }, get length() { return menu.length; } };

const app = {
  mode: 'title',
  match: createMatch({ home: 0, away: 1, human: -1, halfSeconds: 600, seed: 3 }),
  human: createHumanState(),
  regions: [],
  clock: 0,
};
const scene = createScene(app.match);
scene.refresh = (m) => refreshCrowd(scene, m);
let control = makeHumanControl(app.human, input, camera);

function announce(text) {
  if (status.textContent !== text) status.textContent = text;
}

function startMatch() {
  // In the cup your opponent is whoever the bracket says; otherwise the one picked on the menu.
  const tie = app.cup ? yourTie(app.cup) : null;
  const rival = tie ? (tie.a === app.cup.you ? tie.b : tie.a) : menu.away;
  const away = rival === menu.home ? (menu.home + 1) % TEAMS.length : rival;
  app.match = createMatch({ home: menu.home, away, human: 0, difficulty: menu.level, halfSeconds: LENGTHS[menu.length].seconds, seed: (Date.now() & 0xffff) + 1, knockout: Boolean(tie) });
  if (tie) app.match.stage = app.cup.round === 0 ? 'SEMI-FINAL' : 'FINAL';
  refreshCrowd(scene, app.match);
  app.human = createHumanState();
  control = makeHumanControl(app.human, input, camera);
  camera.targetZoom = settings.zoom ? CAMERA.playZoom : 1;
  app.mode = 'match';
  announce(`Kick off: ${app.match.teams[0].club.name} against ${app.match.teams[1].club.name}`);
}

function toTitle() {
  app.mode = 'title';
  app.cup = null;
  app.match = createMatch({ home: menu.home, away: menu.away === menu.home ? (menu.home + 1) % 4 : menu.away, human: -1, halfSeconds: 600, seed: 3 });
  refreshCrowd(scene, app.match);
  camera.targetZoom = 1;
}

function menuAction(action) {
  const cycle = (v, d) => (v + d + TEAMS.length) % TEAMS.length;
  if (action === 'home-') menu.home = cycle(menu.home, -1);
  if (action === 'home+') menu.home = cycle(menu.home, 1);
  if (action === 'away-') menu.away = cycle(menu.away, -1);
  if (action === 'away+') menu.away = cycle(menu.away, 1);
  if (menu.away === menu.home) menu.away = cycle(menu.away, action === 'away-' ? -1 : 1);
  if (action === 'level') menu.level = LEVELS[(LEVELS.indexOf(menu.level) + 1) % LEVELS.length];
  if (action === 'length') menu.length = (menu.length + 1) % LENGTHS.length;
  if (action === 'mode') menu.mode = menu.mode === 'cup' ? 'friendly' : 'cup';
  if ((action === 'start' && menu.mode === 'cup') || action === 'cup-new') {
    app.cup = createCup(menu.home, menu.away === menu.home ? (menu.home + 1) % TEAMS.length : menu.away);
    app.mode = 'bracket';
    return;
  }
  if (action === 'start' || action === 'rematch' || action === 'cup-play') startMatch();
  if (action === 'cup-next') {
    advanceCup(app.cup, app.match, (Date.now() & 0xffff) + 7);
    app.mode = 'bracket';
    camera.targetZoom = 1;
  }
  if (action === 'menu') toTitle();
  if (action === 'settings') {
    app.back = app.mode;
    app.mode = 'settings';
  }
  if (action === 'close') app.mode = app.back || 'title';
  if (action === 'sound') {
    settings.sound = !settings.sound;
    setMuted(audio, !settings.sound);
  }
  if (action === 'rain') settings.rain = !settings.rain;
  if (action === 'zoom') {
    settings.zoom = !settings.zoom;
    if (app.back === 'match') camera.targetZoom = settings.zoom ? CAMERA.playZoom : 1;
  }
  if (action.startsWith('home') || action.startsWith('away')) {
    app.match.teams[0].club = TEAMS[menu.home];
    app.match.teams[1].club = TEAMS[menu.away];
    refreshCrowd(scene, app.match);
  }
}

function clickRegions() {
  if (!input.pressed.has('click')) return false;
  const { x, y } = input.mouse;
  const hit = app.regions.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  if (hit) menuAction(hit.action);
  return Boolean(hit);
}

function titleKeys() {
  const k = input.keys;
  const tap = (code) => input.pressed.has(code) || (k.has(code) && !app.held?.has(code));
  const rowActions = [['home-', 'home+'], ['away-', 'away+'], ['mode', 'mode'], ['level', 'level'], ['length', 'length'], [null, null]];
  if (tap('ArrowUp') || tap('KeyW')) menu.focus = (menu.focus + 5) % 6;
  if (tap('ArrowDown') || tap('KeyS')) menu.focus = (menu.focus + 1) % 6;
  const [left, right] = rowActions[menu.focus];
  if ((tap('ArrowLeft') || tap('KeyA')) && left) menuAction(left);
  if ((tap('ArrowRight') || tap('KeyD')) && right) menuAction(right);
  if (input.pressed.has('confirm')) menuAction('start');
  app.held = new Set(k);
}

/** Replays start two and a half seconds before the goal and slow right down as the ball goes in. */
function startReplay(m) {
  const clip = m.replay;
  clip.shown = true;
  clip.goalAt = clip.frames.length - (clip.tail || 0);
  clip.start = Math.max(0, clip.goalAt - 160);
  clip.at = clip.start;
  app.mode = 'replay';
  app.replayZoom = camera.targetZoom;
  camera.targetZoom = 1.55;
}

function replaySpeed(clip) {
  const d = Math.abs(clip.at - clip.goalAt);
  return d < 40 ? 0.3 : 0.7;
}

function stepReplay(m, dt) {
  const clip = m.replay;
  clip.at += replaySpeed(clip) * dt * 60;
  const skip = input.pressed.size > 0 && [...input.pressed].some((k) => k !== 'mute');
  if (clip.at >= clip.frames.length - 1 || skip) {
    app.mode = 'match';
    m.timer = Math.min(m.timer, 0.7);
    camera.targetZoom = app.replayZoom;
    return;
  }
  const b = clip.frames[Math.floor(clip.at)].ball;
  stepConfetti(scene.crowd, dt);
  updateCamera(camera, b, dt);
}

function update(dt) {
  if (input.pressed.has('click') || input.keys.size > 0) unlockAudio(audio);
  if (input.pressed.has('mute')) menuAction('sound');
  if (input.pressed.has('settings') && ['title', 'match', 'paused'].includes(app.mode)) menuAction('settings');
  if (input.pressed.has('camera') && app.mode === 'match') camera.targetZoom = camera.targetZoom > 1.01 ? 1 : CAMERA.playZoom;
  const m = app.match;
  if (app.mode === 'title') {
    titleKeys();
    clickRegions();
    stepMatch(m, dt);
    consumeEvents(m, scene, camera, null);
  } else if (app.mode === 'settings') {
    clickRegions();
    if (input.pressed.has('pause') || input.pressed.has('confirm')) menuAction('close');
    return;
  } else if (app.mode === 'bracket') {
    clickRegions();
    if (input.pressed.has('confirm')) {
      const c = app.cup;
      menuAction(c.done ? 'cup-new' : yourTie(c) ? 'cup-play' : 'menu');
    } else if (input.pressed.has('pause')) toTitle();
    stepMatch(m, dt);
    m.events.length = 0;
  } else if (app.mode === 'replay') {
    stepReplay(m, dt);
    return;
  } else if (app.mode === 'match') {
    if (clickRegions()) return;
    if (input.pressed.has('pause')) {
      app.mode = 'paused';
      return;
    }
    if (humanSaving(m)) {
      // In goal for a shoot-out kick: up or down picks the side to dive, nothing stays central.
      const k = input.keys;
      m.shootout.guess = k.has('ArrowUp') || k.has('KeyW') ? -1 : k.has('ArrowDown') || k.has('KeyS') ? 1 : m.shootout.guess;
    }
    stepMatch(m, dt, control);
    consumeEvents(m, scene, camera, audio);
    if (isOver(m) && m.caption === null) app.mode = 'fulltime';
    // After the first moments of celebration, the goal again in slow motion.
    if (m.replay && !m.replay.shown && m.state === 'goal' && m.timer < MATCH.goalPause - 1.8 && m.replay.frames.length > 60) startReplay(m);
    announce(`${m.teams[0].club.short} ${m.score[0]}, ${m.teams[1].club.short} ${m.score[1]}`);
  } else if (app.mode === 'paused') {
    if (input.pressed.has('pause')) app.mode = 'match';
    if (input.pressed.has('confirm')) toTitle();
  } else if (app.mode === 'fulltime') {
    stepMatch(m, dt);
    if (input.pressed.has('confirm')) menuAction(m.knockout ? 'cup-next' : 'rematch');
    else if (input.pressed.has('pause') && !m.knockout) toTitle();
    else clickRegions();
  }
  stepConfetti(scene.crowd, dt);
  stepSpray(scene.spray, m, dt);
  updateCamera(camera, m.ball, dt);
}

function renderReplay(m, t) {
  const clip = m.replay;
  const team = clip.team !== null ? m.teams[clip.team] : m.teams[m.goalTeam];
  withFrame(m, clip, clip.at, () => {
    const path = ballPath(clip, Math.floor(clip.at));
    drawScene(ctx, scene, m, { camera, t, human: null, hud: false, rain: settings.rain, spray: false, underlay: (c) => drawBallPath(c, path, team.club.trim) });
  });
  const k = (clip.at - clip.start) / Math.max(1, clip.frames.length - 1 - clip.start);
  drawReplayOverlay(ctx, m, clip, k, replaySpeed(clip), t);
}

function render(t) {
  const m = app.match;
  if (app.mode === 'replay') {
    renderReplay(m, t);
    return;
  }
  const under = app.mode === 'settings' ? app.back : app.mode;
  const humanView = under === 'match' || under === 'paused' ? app.human : null;
  drawScene(ctx, scene, m, { camera, t, human: humanView, hud: under !== 'title' && under !== 'bracket', rain: settings.rain });
  if (under === 'title') app.regions = drawTitle(ctx, menu, t);
  else if (under === 'bracket') app.regions = drawBracket(ctx, app.cup, t);
  else if (under === 'fulltime') app.regions = drawFulltime(ctx, m, t);
  else app.regions = [drawGear(ctx, VIEW.width - 230, 44)];
  if (app.mode === 'settings') app.regions = drawSettings(ctx, settings);
  if (app.mode === 'paused') drawPause(ctx);
}

/** Fits the 1280x720 canvas inside the window, letterboxed. */
function fit() {
  const s = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * s)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * s)}px`;
}
window.addEventListener('resize', fit);
fit();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  // Screenshot mode: build the scene, draw one still frame, no loop.
  const staged = stageShot(shot, Number(params.get('seed') || 1), scene, camera);
  app.match = staged.match;
  camera.targetZoom = staged.zoom;
  camera.zoom = staged.zoom;
  updateCamera(camera, staged.focus || staged.match.ball, 0, true);
  camera.shake = camera.shakeX = camera.shakeY = 0;
  const t = staged.match.total;
  if (staged.menu) Object.assign(menu, staged.menu);
  if (staged.screen === 'replay') renderReplay(staged.match, 0.2);
  else drawScene(ctx, scene, staged.match, { camera, t, human: staged.human, hud: !['title', 'cup'].includes(staged.screen), rain: true });
  if (staged.screen === 'title') drawTitle(ctx, menu, 0);
  if (staged.screen === 'cup') drawBracket(ctx, staged.cup, 0);
  if (staged.screen === 'play') drawGear(ctx, VIEW.width - 230, 44);
  if (staged.screen === 'end') drawFulltime(ctx, staged.match, 0);
  if (params.get('panel') === 'settings') drawSettings(ctx, settings);
  document.body.dataset.ready = '1';
} else {
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      update(STEP);
      endFrame(input);
      acc -= STEP;
    }
    render(now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
