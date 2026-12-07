// Drawing only: the world's state and the current screen in, pixels out. The 1280x480
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes, canvas text for the scoreboard and the panels, and a crowd that
// bounces harder when a goal goes in.

import { FIELD, FONT, PALETTE, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 120, line: 30, bottom: 64 };

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const trail = [];
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold = false) {
    const key = `${size}:${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawCrowd(state) {
    const bounce = 1 + state.excitement * 3;
    for (const fan of state.crowd) {
      const bob = Math.sin(state.elapsed * fan.speed + fan.phase) * (1.6 * bounce);
      circle(fan.x, fan.y + bob, 3.4, fan.colour);
    }
  }

  function drawPitch(state) {
    const pitch = FIELD.pitch;
    // Mowed stripes.
    const stripes = 8;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(pitch.x + (i * pitch.width) / stripes, pitch.y, pitch.width / stripes, pitch.height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 2.5;
    context.strokeRect(pitch.x, pitch.y, pitch.width, pitch.height);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(pitch.x + pitch.width / 2, pitch.y);
    context.lineTo(pitch.x + pitch.width / 2, pitch.y + pitch.height);
    context.stroke();
    context.beginPath();
    context.arc(pitch.x + pitch.width / 2, pitch.y + pitch.height / 2, 52, 0, Math.PI * 2);
    context.stroke();
    circle(pitch.x + pitch.width / 2, pitch.y + pitch.height / 2, 3, PALETTE.line);
    // Penalty boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? pitch.x : pitch.x + pitch.width;
      const dir = side === 0 ? 1 : -1;
      context.strokeRect(Math.min(x0, x0 + dir * 150), pitch.y + 62, 150, pitch.height - 124);
      context.strokeRect(Math.min(x0, x0 + dir * 62), pitch.y + 122, 62, pitch.height - 244);
      context.beginPath();
      context.arc(x0 + dir * 150, pitch.y + pitch.height / 2, 58, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      context.stroke();
    }
    // Corner arcs: a quarter circle inside each corner.
    const corners = [
      [pitch.x, pitch.y, 0, Math.PI / 2],
      [pitch.x + pitch.width, pitch.y, Math.PI / 2, Math.PI],
      [pitch.x, pitch.y + pitch.height, -Math.PI / 2, 0],
      [pitch.x + pitch.width, pitch.y + pitch.height, Math.PI, Math.PI * 1.5],
    ];
    for (const [cx, cy, from, to] of corners) {
      context.beginPath();
      context.arc(cx, cy, 14, from, to);
      context.stroke();
    }
  }

  function drawGoals() {
    const pitch = FIELD.pitch;
    const centreY = pitch.y + pitch.height / 2;
    const top = centreY - FIELD.goalMouth / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? pitch.x - FIELD.goalDepth : pitch.x + pitch.width;
      context.fillStyle = 'rgba(255,255,255,0.10)';
      context.fillRect(x0, top, FIELD.goalDepth, FIELD.goalMouth);
      context.strokeStyle = '#ffffff';
      context.lineWidth = 3;
      context.strokeRect(x0, top, FIELD.goalDepth, FIELD.goalMouth);
      context.strokeStyle = 'rgba(255,255,255,0.45)';
      context.lineWidth = 1;
      for (let x = x0 + 6; x < x0 + FIELD.goalDepth; x += 6) {
        context.beginPath();
        context.moveTo(x, top);
        context.lineTo(x, top + FIELD.goalMouth);
        context.stroke();
      }
      for (let y = top + 8; y < top + FIELD.goalMouth; y += 8) {
        context.beginPath();
        context.moveTo(x0, y);
        context.lineTo(x0 + FIELD.goalDepth, y);
        context.stroke();
      }
    }
  }

  function drawPlayers(state, controlled) {
    for (const player of state.players) {
      const team = TEAMS[player.team];
      const isControlled = state.players.indexOf(player) === controlled;
      // Shadow.
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.beginPath();
      context.ellipse(player.x + 2, player.y + PLAYER.radius - 2, PLAYER.radius * 0.9, 4, 0, 0, Math.PI * 2);
      context.fill();
      if (isControlled) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(player.x, player.y, PLAYER.radius + 5, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = PALETTE.gold;
        context.beginPath();
        context.moveTo(player.x, player.y - PLAYER.radius - 16);
        context.lineTo(player.x - 6, player.y - PLAYER.radius - 26);
        context.lineTo(player.x + 6, player.y - PLAYER.radius - 26);
        context.closePath();
        context.fill();
      }
      circle(player.x, player.y, PLAYER.radius, team.colour);
      context.strokeStyle = team.dark;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      context.stroke();
      // Facing tick.
      context.strokeStyle = team.trim;
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(player.x, player.y);
      context.lineTo(player.x + player.faceX * (PLAYER.radius + 5), player.y + player.faceY * (PLAYER.radius + 5));
      context.stroke();
      text(String(player.shirt + 1), player.x, player.y + 5, 15, '#ffffff', 'center', true);
      if (isControlled) {
        // Stamina bar under the controlled player.
        const width = 40;
        const ratio = player.stamina / 100;
        context.fillStyle = 'rgba(0,0,0,0.45)';
        context.fillRect(player.x - width / 2, player.y + PLAYER.radius + 6, width, 6);
        context.fillStyle = ratio > 0.35 ? '#7ee081' : '#ff9d5c';
        context.fillRect(player.x - width / 2, player.y + PLAYER.radius + 6, width * ratio, 6);
      }
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    trail.push({ x: ball.x, y: ball.y });
    if (trail.length > 7) trail.shift();
    for (let i = 0; i < trail.length; i += 1) {
      const point = trail[i];
      context.fillStyle = `rgba(255,255,255,${0.05 + (i / trail.length) * 0.12})`;
      context.beginPath();
      context.arc(point.x, point.y, 8 * (0.4 + (i / trail.length) * 0.6), 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(ball.x + 2, ball.y + 7, 9, 3.5, 0, 0, Math.PI * 2);
    context.fill();
    circle(ball.x, ball.y, 8, PALETTE.ball);
    context.fillStyle = '#222222';
    circle(ball.x - 2, ball.y - 2, 2.4, '#222222');
    circle(ball.x + 3, ball.y + 2, 1.8, '#222222');
    circle(ball.x + 1, ball.y - 4, 1.6, '#222222');
  }

  function drawConfetti(state) {
    for (const piece of state.confetti) {
      context.fillStyle = piece.colour;
      context.fillRect(piece.x, piece.y, piece.size, piece.size * 0.7);
    }
  }

  function drawScoreboard(state) {
    const { width, hudHeight } = FIELD;
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, width, hudHeight);
    context.fillStyle = PALETTE.hudEdge;
    context.fillRect(0, hudHeight - 2, width, 2);
    text('SUNSET CUP', 20, 30, 19, PALETTE.muted, 'left', true);
    const score = `${TEAMS.home.short}  ${state.score.home} — ${state.score.away}  ${TEAMS.away.short}`;
    text(score, width / 2, 31, 27, PALETTE.text, 'center', true);
    text(formatClock(state.clock), width - 20, 31, 26, PALETTE.gold, 'right', true);
    context.fillStyle = TEAMS.home.colour;
    context.fillRect(width / 2 - 118, 12, 12, 12);
    context.fillStyle = TEAMS.away.colour;
    context.fillRect(width / 2 + 106, 12, 12, 12);
  }

  function drawGoalBanner(state) {
    const team = state.score.home > state.score.away ? TEAMS.home : TEAMS.away;
    const y = FIELD.height / 2 - 30;
    context.fillStyle = 'rgba(10,16,28,0.72)';
    context.fillRect(0, y - 46, FIELD.width, 118);
    text('GOAL!', FIELD.width / 2, y + 8, 64, PALETTE.gold, 'center', true);
    text(`${team.name} score — ${state.score.home} : ${state.score.away}`, FIELD.width / 2, y + 52, 24, PALETTE.text, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(16,26,44,0.92)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.hudEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 22, PALETTE.gold, 'center', true);
  }

  const TITLE_LINES = [
    'Sunset Strikers vs Ember Rovers — a 90-second cup final.',
    'Move with WASD or arrows. Hold Shift to sprint (watch stamina).',
    'Space shoots, X passes, click the pitch to shoot there. P pauses.',
    '',
  ];
  const PAUSED_LINES = ['The match waits for you.'];
  const OVER_LINES = ['', ''];

  /** Paint one frame: stands, pitch, goals, players, ball, scoreboard, then any panel. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawCrowd(state);
    drawPitch(state);
    drawGoals();
    drawPlayers(state, screen === SCREEN_PLAY ? state.controlled : -1);
    drawBall(state);
    drawConfetti(state);
    drawScoreboard(state);
    if (state.phase === 'goal' && screen === SCREEN_PLAY) drawGoalBanner(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = best || '';
      drawPanel('SUNSET STRIKERS', TITLE_LINES, 'Press Space or click to kick off');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const home = state.score.home;
      const away = state.score.away;
      const result = home > away ? 'Sunset Strikers win the cup!' : away > home ? 'Ember Rovers take it — run it back?' : 'A draw — honours shared.';
      OVER_LINES[0] = `Full time: ${TEAMS.home.short} ${home} — ${away} ${TEAMS.away.short}`;
      OVER_LINES[1] = result;
      drawPanel('Full time', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
