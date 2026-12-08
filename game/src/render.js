// Everything the eye sees: striped pitch and markings, two goals with nets,
// the crowd in the stands, the players and the ball (with a shadow that
// shrinks as a shot rises), the scoreboard and clock, and the title, goal,
// pause and full-time overlays.

import {
  AWAY_TEAM, BALL, CANVAS, FONT, GOAL, HOME_TEAM, PALETTE, PITCH, PLAYER,
} from './config.js';

const CROWD_COLOURS = ['#e8dcc3', '#d94f30', '#3a6fd8', '#f2c94c', '#7ec8e3', '#e88ca0', '#9fb27a'];

function formatClock(secondsLeft) {
  const total = Math.max(0, Math.ceil(secondsLeft));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');

  // The crowd is placed once, from the seeded generator, so every run of the
  // same seed draws the same faces in the stands.
  const crowd = [];
  for (let row = 0; row < 2; row += 1) {
    const y = row === 0 ? 66 : 596;
    for (let x = 20; x < CANVAS.width - 10; x += 13) {
      crowd.push({
        x: x + random() * 8,
        y: y + random() * 20,
        colour: CROWD_COLOURS[Math.floor(random() * CROWD_COLOURS.length)],
        phase: random() * Math.PI * 2,
      });
    }
  }

  function drawCrowd(time, excited) {
    for (const fan of crowd) {
      const jump = excited ? Math.abs(Math.sin(time * 9 + fan.phase)) * 7 : Math.sin(time * 1.4 + fan.phase) * 0.8;
      ctx.fillStyle = fan.colour;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    for (let stripe = 0; stripe < 10; stripe += 1) {
      ctx.fillStyle = stripe % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (stripe * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const boxWidth = 150;
      const boxHeight = 250;
      const sixWidth = 70;
      const sixHeight = 140;
      const x = side === 0 ? PITCH.x : PITCH.x + PITCH.width - boxWidth;
      ctx.strokeRect(x, PITCH.y + (PITCH.height - boxHeight) / 2, boxWidth, boxHeight);
      const sx = side === 0 ? PITCH.x : PITCH.x + PITCH.width - sixWidth;
      ctx.strokeRect(sx, PITCH.y + (PITCH.height - sixHeight) / 2, sixWidth, sixHeight);
      ctx.beginPath();
      ctx.arc(side === 0 ? PITCH.x + 108 : PITCH.x + PITCH.width - 108, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs and flags.
    for (const cx of [PITCH.x, PITCH.x + PITCH.width]) {
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = PALETTE.accent;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + (cy === PITCH.y ? -16 : 16));
        ctx.stroke();
        ctx.fillStyle = PALETTE.accent;
        ctx.beginPath();
        ctx.moveTo(cx, cy + (cy === PITCH.y ? -16 : 16));
        ctx.lineTo(cx + 10, cy + (cy === PITCH.y ? -12 : 12));
        ctx.lineTo(cx, cy + (cy === PITCH.y ? -8 : 8));
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = PALETTE.line;
      }
    }
  }

  function drawGoals() {
    const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
    for (const side of [0, 1]) {
      const netX = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      ctx.fillStyle = PALETTE.goalNet;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(netX, mouthTop, GOAL.depth, GOAL.mouth);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = PALETTE.goalPost;
      ctx.lineWidth = 4;
      ctx.strokeRect(netX, mouthTop, GOAL.depth, GOAL.mouth);
      ctx.fillStyle = PALETTE.goalPost;
      ctx.beginPath();
      ctx.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, mouthTop, 5, 0, Math.PI * 2);
      ctx.arc(side === 0 ? PITCH.x : PITCH.x + PITCH.width, mouthTop + GOAL.mouth, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayers(match) {
    for (const player of match.players) {
      const team = player.home ? HOME_TEAM : AWAY_TEAM;
      const shirt = player.role === 'keeper' ? team.keeperShirt : team.shirt;
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.shirtDark;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // A short tick shows which way the player faces.
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(player.x + player.faceX * (PLAYER.radius + 6), player.y + player.faceY * (PLAYER.radius + 6));
      ctx.stroke();
      // Shirt number.
      ctx.fillStyle = team.number;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.number), player.x, player.y + 0.5);
      // The controlled player gets a white ring and a stamina bar.
      if (player === match.controlled) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, PLAYER.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
        const barWidth = 44;
        const barX = player.x - barWidth / 2;
        const barY = player.y + PLAYER.radius + 10;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(barX - 1, barY - 1, barWidth + 2, 7);
        ctx.fillStyle = player.stamina > PLAYER.tiredBelow ? '#7ee081' : '#ff5d5d';
        ctx.fillRect(barX, barY, barWidth * (player.stamina / 100), 5);
      }
    }
  }

  function drawBall(match) {
    const ball = match.ball;
    // The shadow stays on the grass and shrinks as the ball rises.
    const shadowScale = Math.max(0.45, 1 - ball.z / 320);
    ctx.fillStyle = PALETTE.ballShadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y, BALL.radius * shadowScale, BALL.radius * 0.55 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const drawY = ball.y - ball.z;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, drawY, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x - 2, drawY - 1, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(match) {
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, 0, CANVAS.width, 56);
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(0, 56, CANVAS.width, 3);
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.hudText;
    const centre = CANVAS.width / 2;
    ctx.fillText(`${HOME_TEAM.short}  ${match.homeScore} — ${match.awayScore}  ${AWAY_TEAM.short}`, centre, 22);
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = PALETTE.title;
    ctx.fillText(formatClock(match.timeLeft), centre, 44);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.textAlign = 'left';
    ctx.fillText(HOME_TEAM.name, 24, 30);
    ctx.textAlign = 'right';
    ctx.fillText(AWAY_TEAM.name, CANVAS.width - 24, 30);
  }

  function drawPanel(title, lines) {
    ctx.fillStyle = PALETTE.panel;
    const width = 640;
    const height = 120 + lines.length * 34;
    const x = (CANVAS.width - width) / 2;
    const y = (CANVAS.height - height) / 2;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
    ctx.fillStyle = PALETTE.title;
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, CANVAS.width / 2, y + 58);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `20px ${FONT}`;
    lines.forEach((line, index) => {
      ctx.fillText(line, CANVAS.width / 2, y + 118 + index * 34);
    });
  }

  function draw(match, time) {
    ctx.fillStyle = PALETTE.page;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    drawScoreboard(match);
    drawCrowd(time, match.phase === 'goal');
    drawPitch();
    drawGoals();
    drawPlayers(match);
    drawBall(match);
    if (match.phase === 'title') {
      drawPanel('SUNSET STRIKERS', [
        '5-a-side football under the evening sun',
        'WASD / arrows — move    Shift — sprint (uses stamina)',
        'Space — shoot    X or click — pass    P — pause    R — restart',
        'Two minutes, most goals wins. Press Space or click to kick off.',
      ]);
    } else if (match.phase === 'goal') {
      drawPanel('GOAL!', [
        `${match.lastGoalTeam === 'home' ? HOME_TEAM.name : AWAY_TEAM.name} score`,
        `${HOME_TEAM.short} ${match.homeScore} — ${match.awayScore} ${AWAY_TEAM.short}`,
        'The crowd is on its feet.',
      ]);
    } else if (match.phase === 'fulltime') {
      drawPanel('FULL TIME', [
        `${HOME_TEAM.name} ${match.homeScore} — ${match.awayScore} ${AWAY_TEAM.name}`,
        match.homeScore > match.awayScore
          ? 'Sunset Strikers take the evening.'
          : match.homeScore < match.awayScore
            ? 'Northgate Rovers steal it at the death.'
            : 'Honours even under the sunset.',
        'Press R to play again.',
      ]);
    } else if (match.phase === 'paused') {
      drawPanel('PAUSED', [
        `${HOME_TEAM.short} ${match.homeScore} — ${match.awayScore} ${AWAY_TEAM.short}   ·   ${formatClock(match.timeLeft)} left`,
        'Press P to carry on, R to restart.',
      ]);
    }
  }

  return { draw };
}
