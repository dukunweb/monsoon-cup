// Paints one frame of the match: the cached stadium, the crowd, the goals, players and ball in
// depth order, the human's markers, the rain, and the HUD on top.
import { PITCH, VIEW } from '../config.js';
import { buildStadium, drawBoards, drawGoalFrame } from './stadium.js';
import { createCrowd, drawCrowd } from './crowd.js';
import { drawAim, drawBall, drawControlMarker, drawPassTarget, drawPlayer } from './actors.js';
import { createRain, drawRain, drawSplashes } from './weather.js';
import { createSpray, drawSpray } from './spray.js';
import { drawCaption, drawDivePrompt, drawGoalBanner, drawHalftime, drawRadar, drawScoreboard, drawShootout } from './hud.js';
import { humanSaving } from '../shootout.js';
import { humanTeam, players, STATE_GOAL } from '../match.js';
import { drawDock } from './dock.js';

export function createScene(match) {
  return { stadium: buildStadium(), crowd: createCrowd(match.teams), rain: createRain(), spray: createSpray() };
}

/** Rebuilds the crowd colours when the clubs change. */
export function refreshCrowd(scene, match) {
  scene.crowd = createCrowd(match.teams);
  scene.spray = createSpray();
}

/**
 * Draws the world and HUD. `view` carries { t, camera, human (state from human.js) | null,
 * hud: boolean, rain: boolean, spray: boolean, underlay: (ctx) => void drawn on the grass under the players }.
 */
export function drawScene(ctx, scene, match, view) {
  const { camera, t } = view;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1324';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const z = camera.zoom;
  ctx.setTransform(z, 0, 0, z, VIEW.width / 2 - camera.fx * z + camera.shakeX, VIEW.height / 2 - camera.fy * z + camera.shakeY);
  ctx.drawImage(scene.stadium, 0, 0, VIEW.width, VIEW.height);
  if (view.underlay) view.underlay(ctx);

  // Which end's fans are home: team 0's crowd sits at the west end in the first half's layout.
  const goalSide = match.state === STATE_GOAL ? match.goalTeam : -1;
  drawCrowd(ctx, scene.crowd, t, match.excite, goalSide);
  if (view.rain !== false) drawSplashes(ctx, scene.rain, t);

  // Painter's order: the far goal frames sit behind players near them, so everything is sorted by y.
  const items = players(match).map((p) => ({ y: p.y, draw: () => drawPlayer(ctx, p, t) }));
  items.push({ y: match.ball.y + 0.05, draw: () => drawBall(ctx, match.ball) });
  for (const side of [0, 1]) items.push({ y: PITCH.width / 2 + PITCH.goalWidth / 2, draw: () => drawGoalFrame(ctx, side, z) });
  const team = humanTeam(match);
  if (view.human && team && team.controlled) items.push({ y: team.controlled.y - 0.01, draw: () => drawControlMarker(ctx, team.controlled, t) });
  if (view.human && view.human.target) items.push({ y: view.human.target.y - 0.01, draw: () => drawPassTarget(ctx, view.human.target, t) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();
  if (view.spray !== false && view.rain !== false) drawSpray(ctx, scene.spray);

  if (view.human && team && match.ball.owner === team.controlled && team.controlled) drawAim(ctx, match.ball, view.human.aim, view.human.power, t);
  drawBoards(ctx, PITCH.width + 4.5, -8, PITCH.length + 8, 0.9);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (view.rain !== false) drawRain(ctx, scene.rain, t);
  // Floodlit vignette.
  const v = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 260, VIEW.width / 2, VIEW.height / 2, 820);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,10,0.45)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (match.state === STATE_GOAL) {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, match.timer - 3.2) * 0.8})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (!view.hud) return;
  drawScoreboard(ctx, match);
  drawRadar(ctx, match, team ? team.controlled : null);
  drawCaption(ctx, match);
  drawGoalBanner(ctx, match);
  drawHalftime(ctx, match);
  drawShootout(ctx, match);
  if (view.human && humanSaving(match)) drawDivePrompt(ctx, match);
  const cardTeam = team || match.teams[0];
  const cardPlayer = (team && team.controlled) || (match.lastScorer && match.state === STATE_GOAL ? match.lastScorer : match.ball.owner) || cardTeam.players[3];
  drawDock(ctx, match, cardTeam, cardPlayer, view.human ? view.human.power : 0);
}
