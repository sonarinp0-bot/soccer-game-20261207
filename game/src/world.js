// The match itself: players, ball, goals, clock, stamina and the crowd. No drawing
// happens here; the renderer paints whatever this state holds. The world advances in
// fixed steps, so the same seed and the same inputs always replay the same match.

import { BALL, FIELD, FORMATION, GOALKEEPER, MATCH_SECONDS, PALETTE, PLAYER, TEAMS, TEAM_SIZE } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_OVER = 4;
export const EVENT_KICK = 8;
export const EVENT_SAVE = 16;
export const EVENT_KICKOFF = 32;

const KICKOFF_WAIT = 0.9;
const GOAL_WAIT = 2.6;
const STEAL_COOLDOWN = 0.45;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makePlayer(team, shirt, x, y) {
  return {
    team,
    shirt,
    x,
    y,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    stealAt: -10,
    faceX: team === 'home' ? 1 : -1,
    faceY: 0,
  };
}

function formationSpot(team, shirt, pitch) {
  if (shirt === 0) {
    return {
      x: team === 'home' ? pitch.x + 26 : pitch.x + pitch.width - 26,
      y: pitch.y + pitch.height / 2,
    };
  }
  const anchor = FORMATION[team][shirt - 1];
  return { x: pitch.x + anchor.x * pitch.width, y: pitch.y + anchor.y * pitch.height };
}

/** The crowd: fixed seats around the pitch, each with a colour, a bob phase and a speed. */
function buildCrowd(random) {
  const crowd = [];
  const pitch = FIELD.pitch;
  const colours = ['#f5c542', '#e8e8e8', '#2ea8ff', '#ff5340', '#7ee081', '#c9a0ff', '#ff9d5c'];
  for (let x = pitch.x + 10; x < pitch.x + pitch.width - 8; x += 17) {
    crowd.push({ x, y: pitch.y - 9, colour: random.pick(colours), phase: random.range(0, 6.28), speed: random.range(2.2, 4.2) });
    crowd.push({ x, y: pitch.y + pitch.height + 16, colour: random.pick(colours), phase: random.range(0, 6.28), speed: random.range(2.2, 4.2) });
  }
  for (let y = pitch.y + 16; y < pitch.y + pitch.height - 12; y += 17) {
    crowd.push({ x: pitch.x - 22, y, colour: random.pick(colours), phase: random.range(0, 6.28), speed: random.range(2.2, 4.2) });
    crowd.push({ x: pitch.x + pitch.width + 22, y, colour: random.pick(colours), phase: random.range(0, 6.28), speed: random.range(2.2, 4.2) });
  }
  return crowd;
}

export function createWorld(random) {
  const pitch = FIELD.pitch;
  const centreY = pitch.y + pitch.height / 2;

  const state = {
    players: [],
    ball: { x: pitch.x + pitch.width / 2, y: centreY, vx: 0, vy: 0, owner: null, ownerAt: 0, lastTouch: 'home' },
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    elapsed: 0,
    phase: 'kickoff',
    phaseTime: 0,
    kickoffTeam: 'home',
    controlled: 1,
    excitement: 0,
    confetti: [],
    crowd: buildCrowd(random),
    goalScorer: null,
  };

  function resetPositions(kickoffTeam) {
    state.players = [];
    for (const team of ['home', 'away']) {
      for (let shirt = 0; shirt < TEAM_SIZE; shirt += 1) {
        const spot = formationSpot(team, shirt, pitch);
        state.players.push(makePlayer(team, shirt, spot.x, spot.y));
      }
    }
    state.ball.x = pitch.x + pitch.width / 2;
    state.ball.y = centreY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.owner = kickoffTeam === 'home' ? state.players[1] : state.players[TEAM_SIZE + 1];
    state.ball.ownerAt = state.elapsed;
    state.ball.lastTouch = kickoffTeam;
    state.kickoffTeam = kickoffTeam;
    state.phase = 'kickoff';
    state.phaseTime = 0;
    state.controlled = kickoffTeam === 'home' ? 1 : TEAM_SIZE + 1;
  }

  function homeGoal() {
    return { x: pitch.x, mouthTop: centreY - FIELD.goalMouth / 2, mouthBottom: centreY + FIELD.goalMouth / 2 };
  }

  function awayGoal() {
    return { x: pitch.x + pitch.width, mouthTop: centreY - FIELD.goalMouth / 2, mouthBottom: centreY + FIELD.goalMouth / 2 };
  }

  function goalieOf(team) {
    return state.players.find((p) => p.team === team && p.shirt === 0);
  }

  function outfieldersOf(team) {
    return state.players.filter((p) => p.team === team && p.shirt !== 0);
  }

  function nearestOutfielder(team, x, y) {
    let best = null;
    let bestDistance = Infinity;
    for (const player of outfieldersOf(team)) {
      const d = distance(player.x, player.y, x, y);
      if (d < bestDistance) {
        bestDistance = d;
        best = player;
      }
    }
    return best;
  }

  function switchControl() {
    const ball = state.ball;
    if (ball.owner && ball.owner.team === 'home' && ball.owner.shirt !== 0) {
      state.controlled = state.players.indexOf(ball.owner);
      return;
    }
    const near = nearestOutfielder('home', ball.x, ball.y);
    if (near) state.controlled = state.players.indexOf(near);
  }

  function spawnConfetti(x, y) {
    for (let i = 0; i < 90; i += 1) {
      state.confetti.push({
        x,
        y,
        vx: random.range(-160, 160),
        vy: random.range(-260, -40),
        life: random.range(1.2, 2.4),
        colour: random.pick(PALETTE.confetti),
        size: random.range(3, 6),
      });
    }
  }

  function celebrate(team, scorer) {
    state.score[team] += 1;
    state.goalScorer = scorer;
    state.excitement = 1;
    state.phase = 'goal';
    state.phaseTime = 0;
    const goalX = team === 'home' ? pitch.x + pitch.width : pitch.x;
    spawnConfetti(goalX, centreY);
    return team === 'home' ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
  }

  function kickBall(player, tx, ty, speed) {
    const ball = state.ball;
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.owner = null;
    ball.lastTouch = player.team;
    return EVENT_KICK;
  }

  function bestPassTarget(player) {
    const mates = outfieldersOf(player.team).filter((m) => m !== player);
    let best = null;
    let bestScore = -Infinity;
    const wantX = player.team === 'home' ? 1 : -1;
    for (const mate of mates) {
      const dx = mate.x - player.x;
      const dy = mate.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      const forward = (dx / d) * wantX;
      const score = forward * 2 - d / 500;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function movePlayer(player, mx, my, sprint, dt) {
    const len = Math.hypot(mx, my);
    const nx = len > 0 ? mx / len : 0;
    const ny = len > 0 ? my / len : 0;
    const wantSprint = sprint && player.stamina > PLAYER.staminaFloor && len > 0;
    const top = wantSprint ? PLAYER.sprintSpeed : PLAYER.maxSpeed;
    const speed = player.stamina <= PLAYER.staminaFloor ? top * PLAYER.tiredFactor : top;
    player.vx += nx * PLAYER.accel * dt;
    player.vy += ny * PLAYER.accel * dt;
    const v = Math.hypot(player.vx, player.vy);
    if (v > speed) {
      player.vx = (player.vx / v) * speed;
      player.vy = (player.vy / v) * speed;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = clamp(player.x, pitch.x + PLAYER.radius, pitch.x + pitch.width - PLAYER.radius);
    player.y = clamp(player.y, pitch.y + PLAYER.radius, pitch.y + pitch.height - PLAYER.radius);
    if (len > 0) {
      player.faceX = nx;
      player.faceY = ny;
    }
    player.sprinting = wantSprint;
    if (wantSprint) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    if (v < 8) {
      player.vx *= 0.8;
      player.vy *= 0.8;
    }
  }

  /** Where an AI outfielder wants to be: hold shape off the ball, press on it, support with it. */
  function aiMove(player, dt) {
    const ball = state.ball;
    const anchor = formationSpot(player.team, player.shirt, pitch);
    const hasBall = ball.owner && ball.owner.team === player.team;
    const dir = player.team === 'home' ? 1 : -1;
    let tx = anchor.x;
    let ty = anchor.y;
    let sprint = false;
    if (ball.owner === player) {
      // Carry it forward: dribble up the pitch, veering away from the nearest marker.
      tx = player.x + dir * 160;
      ty = centreY + (player.y - centreY) * 0.4;
      let nearestFoe = null;
      let nearestD = Infinity;
      for (const foe of state.players) {
        if (foe.team === player.team) continue;
        const d = distance(player.x, player.y, foe.x, foe.y);
        if (d < nearestD) {
          nearestD = d;
          nearestFoe = foe;
        }
      }
      if (nearestFoe && nearestD < 110) {
        ty += player.y < nearestFoe.y ? -70 : 70;
      }
      sprint = true;
    } else if (!ball.owner) {
      const nearest = nearestOutfielder(player.team, ball.x, ball.y);
      if (nearest === player) {
        tx = ball.x;
        ty = ball.y;
        sprint = true;
      } else if (hasBall) {
        tx = anchor.x + dir * 90;
        ty = anchor.y + (ball.y - anchor.y) * 0.25;
      }
    } else if (ball.owner.team !== player.team) {
      const nearest = nearestOutfielder(player.team, ball.x, ball.y);
      if (nearest === player) {
        tx = ball.x;
        ty = ball.y;
        sprint = true;
      } else {
        // Cut the passing lane: sit between the ball and your own goal.
        tx = anchor.x + (ball.x - anchor.x) * 0.3;
        ty = anchor.y + (ball.y - anchor.y) * 0.3;
      }
    } else {
      tx = anchor.x + dir * 110;
      ty = anchor.y + (ball.y - anchor.y) * 0.3;
    }
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) movePlayer(player, dx / d, dy / d, sprint, dt);
    else movePlayer(player, 0, 0, false, dt);
  }

  function aiGoalie(player, dt) {
    const ball = state.ball;
    const ownGoalX = player.team === 'home' ? pitch.x : pitch.x + pitch.width;
    const lineX = player.team === 'home' ? ownGoalX + GOALKEEPER.lineOffset : ownGoalX - GOALKEEPER.lineOffset;
    const distToBall = distance(player.x, player.y, ball.x, ball.y);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const ballComing = (player.team === 'home' ? ball.vx < -60 : ball.vx > 60) && Math.abs(ball.y - centreY) < FIELD.goalMouth;
    let tx = lineX;
    let ty = clamp(ball.y, centreY - FIELD.goalMouth / 2 + 10, centreY + FIELD.goalMouth / 2 - 10);
    let speed = GOALKEEPER.trackSpeed;
    if (distToBall < GOALKEEPER.rushRange && ballComing && ballSpeed < GOALKEEPER.rushMaxBallSpeed) {
      tx = ball.x;
      ty = ball.y;
      speed = GOALKEEPER.rushSpeed;
    }
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      const step = Math.min(speed * dt, d);
      player.x += (dx / d) * step;
      player.y += (dy / d) * step;
      player.x = clamp(player.x, pitch.x - FIELD.goalDepth, pitch.x + pitch.width + FIELD.goalDepth);
      player.y = clamp(player.y, pitch.y + PLAYER.radius, pitch.y + pitch.height - PLAYER.radius);
    }
  }

  function aiKick(player, dt) {
    // The AI shoots when it is close and central, and passes when a marker closes in.
    const ball = state.ball;
    if (ball.owner !== player) return EVENT_NONE;
    const target = player.team === 'home' ? awayGoal() : homeGoal();
    const dist = distance(player.x, player.y, target.x, centreY);
    const central = Math.abs(player.y - centreY) < 100;
    if (dist < 300 && central) {
      const aimY = centreY + (player.y > centreY ? -36 : 36);
      return kickBall(player, target.x, aimY, BALL.shootSpeed);
    }
    let pressed = false;
    for (const foe of state.players) {
      if (foe.team !== player.team && distance(player.x, player.y, foe.x, foe.y) < 50) {
        pressed = true;
        break;
      }
    }
    if ((pressed && random.next() < dt * 2.5) || (dist < 420 && random.next() < dt * 0.5)) {
      const mate = bestPassTarget(player);
      if (mate) return kickBall(player, mate.x + mate.vx * 0.2, mate.y + mate.vy * 0.2, BALL.passSpeed);
    }
    return EVENT_NONE;
  }

  function stepBall(dt) {
    const ball = state.ball;
    let events = EVENT_NONE;
    if (ball.owner) {
      const owner = ball.owner;
      ball.x = owner.x + owner.faceX * BALL.dribbleOffset;
      ball.y = owner.y + owner.faceY * BALL.dribbleOffset;
      ball.x = clamp(ball.x, pitch.x + BALL.radius, pitch.x + pitch.width - BALL.radius);
      ball.y = clamp(ball.y, pitch.y + BALL.radius, pitch.y + pitch.height - BALL.radius);
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      return events;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const decay = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= decay;
    ball.vy *= decay;
    if (Math.hypot(ball.vx, ball.vy) < 12) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // Top and bottom walls always bounce.
    if (ball.y - BALL.radius < pitch.y) {
      ball.y = pitch.y + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.75;
    }
    if (ball.y + BALL.radius > pitch.y + pitch.height) {
      ball.y = pitch.y + pitch.height - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.75;
    }
    // Goal lines: inside the mouth, the ball's leading edge reaching the line is a
    // goal; outside it, the wall bounces. (An earlier version asked the ball's
    // centre to cross the line, but the bounce clamps the centre a radius short of
    // it, so no goal could ever be scored.)
    const inMouth = ball.y > centreY - FIELD.goalMouth / 2 && ball.y < centreY + FIELD.goalMouth / 2;
    if (ball.x - BALL.radius <= pitch.x) {
      if (inMouth) return celebrate('away', ball.lastTouch);
      ball.x = pitch.x + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.7;
    }
    if (ball.x + BALL.radius >= pitch.x + pitch.width) {
      if (inMouth) return celebrate('home', ball.lastTouch);
      ball.x = pitch.x + pitch.width - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.7;
    }
    // The keeper's body blocks a struck ball that comes at him: it bounces off
    // instead of flying through him. A ball aimed at the corner beats him.
    for (const team of ['home', 'away']) {
      const keeper = goalieOf(team);
      if (distance(keeper.x, keeper.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 2) {
        const towardGoal = team === 'home' ? ball.vx < 0 : ball.vx > 0;
        if (towardGoal && Math.hypot(ball.vx, ball.vy) > 200) {
          ball.vx = -ball.vx * 0.45 + random.range(-80, 80);
          ball.vy = -ball.vy * 0.45 + random.range(-120, 120);
          events |= EVENT_SAVE;
        }
      }
    }
    // A loose ball is picked up by the first player who reaches it.
    if (Math.hypot(ball.vx, ball.vy) < 480) {
      for (const player of state.players) {
        if (distance(player.x, player.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 2) {
          ball.owner = player;
          ball.ownerAt = state.elapsed;
          ball.lastTouch = player.team;
          if (player.shirt === 0) events |= EVENT_SAVE;
          break;
        }
      }
    }
    return events;
  }

  function stepSteals(dt) {
    const ball = state.ball;
    if (!ball.owner) return;
    const owner = ball.owner;
    for (const player of state.players) {
      if (player.team === owner.team || player === owner) continue;
      if (state.elapsed - player.stealAt < STEAL_COOLDOWN) continue;
      if (distance(player.x, player.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 4) {
        player.stealAt = state.elapsed;
        // A press does not always win the ball: a dribbler beats it a little over
        // half the time, so taking a man on is a real option.
        if (random.next() >= 0.45) continue;
        ball.owner = null;
        ball.vx = (ball.x - player.x) * 4 + random.range(-90, 90);
        ball.vy = (ball.y - player.y) * 4 + random.range(-60, 60);
        ball.lastTouch = player.team;
        break;
      }
    }
  }

  function stepConfetti(dt) {
    for (const piece of state.confetti) {
      piece.vy += 320 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.life -= dt;
    }
    state.confetti = state.confetti.filter((p) => p.life > 0 && p.y < FIELD.height + 20);
  }

  /**
   * Advance the match one step. `demo` runs an attract match behind the title screen:
   * the clock stays at kick-off and the match never ends, so a player starting late
   * still gets the full ninety seconds.
   */
  function step(dt, input, demo = false) {
    let events = EVENT_NONE;
    state.elapsed += dt;
    state.excitement = Math.max(0, state.excitement - dt * 0.25);
    stepConfetti(dt);

    if (state.phase === 'kickoff') {
      state.phaseTime += dt;
      if (state.phaseTime >= KICKOFF_WAIT) {
        state.phase = 'play';
        state.phaseTime = 0;
        events |= EVENT_KICKOFF;
      }
      return events;
    }
    if (state.phase === 'goal') {
      state.phaseTime += dt;
      if (state.phaseTime >= GOAL_WAIT) {
        resetPositions(state.score.home > state.score.away ? 'away' : 'home');
      }
      return events;
    }
    if (state.phase === 'over') return events;

    // Play: the clock runs, everyone moves, the ball moves. A demo match keeps its
    // clock and never blows the whistle.
    if (!demo) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'over';
        state.phaseTime = 0;
        return EVENT_OVER;
      }
    }

    const controlled = state.players[state.controlled];
    for (let i = 0; i < state.players.length; i += 1) {
      const player = state.players[i];
      if (player.shirt === 0) {
        aiGoalie(player, dt);
        continue;
      }
      if (player === controlled && input) {
        movePlayer(player, input.moveX, input.moveY, input.sprint, dt);
        continue;
      }
      // With no input (title demo, autopilot scenes), the controlled player is
      // driven by the AI like everyone else instead of standing still.
      aiMove(player, dt);
    }

    // The human player's kick: shoot, pass, or click to aim.
    if (input && controlled && state.ball.owner === controlled) {
      if (input.shoot) {
        const target = controlled.team === 'home' ? awayGoal() : homeGoal();
        const aimY = input.aimY !== null && input.aimY !== undefined ? input.aimY : centreY + (controlled.y > centreY ? -30 : 30);
        events |= kickBall(controlled, target.x, aimY, BALL.shootSpeed);
      } else if (input.pass) {
        const mate = bestPassTarget(controlled);
        if (mate) events |= kickBall(controlled, mate.x + mate.vx * 0.25, mate.y + mate.vy * 0.25, BALL.passSpeed);
      } else if (input.clickShoot) {
        events |= kickBall(controlled, input.clickX, input.clickY, BALL.shootSpeed * 0.85);
      }
    }
    // Goalkeeper distribution: a keeper who smothers the ball plays it out.
    for (const team of ['home', 'away']) {
      const keeper = goalieOf(team);
      if (state.ball.owner === keeper && state.elapsed - state.ball.ownerAt > 0.6) {
        const mate = bestPassTarget(keeper);
        if (mate) events |= kickBall(keeper, mate.x, mate.y, BALL.passSpeed);
      }
    }
    // AI kicks, then steals, then the ball. The human-controlled player kicks by
    // their own input above; with no input, the AI kicks for them too.
    for (const player of state.players) {
      if (player !== controlled || !input) {
        events |= aiKick(player, dt);
      }
    }
    stepSteals(dt);
    events |= stepBall(dt);
    if (state.phase === 'goal') return events;
    switchControl();
    return events;
  }

  function reset() {
    state.score = { home: 0, away: 0 };
    state.clock = MATCH_SECONDS;
    state.elapsed = 0;
    state.confetti = [];
    state.excitement = 0;
    state.goalScorer = null;
    resetPositions('home');
  }

  reset();

  return {
    state,
    step,
    reset,
    switchControl,
    goalieOf,
    nearestOutfielder,
    centreY,
  };
}
