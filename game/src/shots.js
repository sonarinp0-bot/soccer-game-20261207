// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (chase the ball, shoot when
// close and central, pass when a mate is free), so every frame is what a real match
// looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
const GOAL_LIMIT_SECONDS = 60;

/** Steer the controlled player: chase the ball, and shoot or pass when in range. */
function autopilot(world, random) {
  const state = world.state;
  const ball = state.ball;
  const me = state.players[state.controlled];
  if (!me) return { moveX: 0, moveY: 0, sprint: false, shoot: false, pass: false, clickShoot: false, clickX: 0, clickY: 0, aimY: null };
  const goalX = FIELD.pitch.x + FIELD.pitch.width;
  const centreY = FIELD.pitch.y + FIELD.pitch.height / 2;
  const distToGoal = Math.hypot(goalX - me.x, centreY - me.y);
  const input = { moveX: 0, moveY: 0, sprint: false, shoot: false, pass: false, clickShoot: false, clickX: 0, clickY: 0, aimY: null };
  if (ball.owner === me) {
    if (distToGoal < 250 && Math.abs(me.y - centreY) < 110) {
      input.shoot = true;
      input.aimY = centreY + (me.y > centreY ? -32 : 32);
      return input;
    }
    if (distToGoal < 430 && random.next() < 0.02) {
      input.pass = true;
      return input;
    }
    input.moveX = 1;
    input.moveY = me.y > centreY + 30 ? -0.6 : me.y < centreY - 30 ? 0.6 : 0;
    input.sprint = true;
    return input;
  }
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const len = Math.hypot(dx, dy) || 1;
  input.moveX = dx / len;
  input.moveY = dy / len;
  input.sprint = len > 120;
  return input;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * result to show. Any other name stages the title scene.
 */
export function stageShot(name, world, random) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, null, true);
    return { screen: SCREEN_TITLE, best: '' };
  }
  if (name === 'goal') {
    // A breakaway: the striker takes the ball in, shoots, and the frame is the
    // celebration. The keeper saves some attempts, so try a few fixed setups in
    // order until one finds the net; the sequence is the same every run.
    const state = world.state;
    const goalX = FIELD.pitch.x + FIELD.pitch.width;
    const centreY = FIELD.pitch.y + FIELD.pitch.height / 2;
    const aims = [-48, 48, -40, 40, 0];
    let scored = false;
    for (const aim of aims) {
      world.reset();
      const striker = state.players[3];
      state.phase = 'play';
      state.controlled = 3;
      state.ball.owner = striker;
      striker.x = goalX - 260;
      striker.y = centreY + (aim >= 0 ? -24 : 24);
      striker.faceX = 1;
      striker.faceY = 0;
      state.ball.x = striker.x + 16;
      state.ball.y = striker.y;
      for (let index = 0; index < GOAL_LIMIT_SECONDS / STEP; index += 1) {
        const events = world.step(STEP, autopilot(world, random));
        if (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) {
          scored = true;
          break;
        }
        if (world.state.phase === 'over') break;
      }
      if (scored) break;
    }
    // Let the celebration bloom for a beat before the frame.
    for (let index = 0; index < 1.1 / STEP; index += 1) world.step(STEP, null);
    return { screen: SCREEN_PLAY, best: '' };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world, random));
    if (events & EVENT_OVER) break;
  }
  const over = world.state.phase === 'over';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: '' };
}
