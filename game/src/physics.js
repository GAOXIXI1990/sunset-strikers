// The ball's motion: friction, a rising shot (height `z` with gravity and a
// shrinking shadow), dribble follow, and what happens at each line of the
// pitch. Goals, throw-ins, goal kicks and corners are reported as events;
// match.js decides the restart.

import { BALL, GOAL, PITCH, PLAYER } from './config.js';

export function createBall(x, y) {
  return { x, y, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: null, lastKicker: null, noTakeTimer: 0 };
}

/** Put the ball at the controlled player's feet, just ahead of where they face. */
export function dribbleBall(ball, owner) {
  ball.x = owner.x + owner.faceX * BALL.dribbleDistance;
  ball.y = owner.y + owner.faceY * BALL.dribbleDistance;
  // A dribble never carries the ball over a line: clamp it inside the pitch
  // so a shot from the goal line still aims at the goal, never backwards.
  ball.x = Math.min(PITCH.x + PITCH.width - BALL.radius, Math.max(PITCH.x + BALL.radius, ball.x));
  ball.y = Math.min(PITCH.y + PITCH.height - BALL.radius, Math.max(PITCH.y + BALL.radius, ball.y));
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  // Owned again: any kick no-take window is over.
  ball.lastKicker = null;
  ball.noTakeTimer = 0;
}

/** Launch the ball toward a point at `speed`, with an optional rising lift. */
export function kickBall(ball, targetX, targetY, speed, lift) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  // Remember who kicked it: they may not take it straight back while the
  // ball is still at their feet (see tryTakeBall).
  ball.lastKicker = ball.owner;
  ball.noTakeTimer = BALL.noTakeSeconds;
  ball.owner = null;
  ball.vx = (dx / length) * speed;
  ball.vy = (dy / length) * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 0);
}

/**
 * Advance a free ball one step. Returns null while the ball is in play, or
 * one of 'goal-home', 'goal-away', 'throw', 'goal-kick', 'corner' when it
 * crosses a line. A ball high in the air (`z` above the crossbar line) still
 * counts when it crosses a goal line — a rising shot is a goal, not a bounce.
 */
export function stepBall(ball, dt) {
  if (ball.owner) {
    dribbleBall(ball, ball.owner);
    return null;
  }
  if (ball.noTakeTimer > 0) ball.noTakeTimer = Math.max(0, ball.noTakeTimer - dt);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vz -= BALL.gravity * dt;
  ball.z += ball.vz * dt;
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = Math.abs(ball.vz) > 60 ? -ball.vz * 0.35 : 0;
  }
  const drag = Math.pow(BALL.friction, dt * 60);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const top = PITCH.y + BALL.radius;
  const bottom = PITCH.y + PITCH.height - BALL.radius;
  const left = PITCH.x + BALL.radius;
  const right = PITCH.x + PITCH.width - BALL.radius;
  const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const mouthBottom = PITCH.y + (PITCH.height + GOAL.mouth) / 2;

  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.55;
    return 'throw';
  }
  if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.55;
    return 'throw';
  }
  if (ball.x < left) {
    if (ball.y > mouthTop && ball.y < mouthBottom) return 'goal-away';
    ball.x = left;
    ball.vx = Math.abs(ball.vx) * 0.55;
    return ball.lastTouch === 'away' ? 'goal-kick-home' : 'corner-away';
  }
  if (ball.x > right) {
    if (ball.y > mouthTop && ball.y < mouthBottom) return 'goal-home';
    ball.x = right;
    ball.vx = -Math.abs(ball.vx) * 0.55;
    return ball.lastTouch === 'home' ? 'goal-kick-away' : 'corner-home';
  }
  return null;
}

/** If a free, low ball is within reach of a player, that player takes it. */
export function tryTakeBall(ball, players) {
  if (ball.owner || ball.z > 26) return null;
  let best = null;
  let bestDistance = BALL.controlRadius + PLAYER.radius;
  for (const player of players) {
    // The kicker is barred while the no-take window runs, so a kick is
    // not undone in the same step; anyone else may still intercept it.
    if (ball.noTakeTimer > 0 && player === ball.lastKicker) continue;
    const distance = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (distance < bestDistance) {
      best = player;
      bestDistance = distance;
    }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best.home ? 'home' : 'away';
    dribbleBall(ball, best);
  }
  return best;
}

/** Keep a player inside the pitch (goalkeepers may step a little behind their line). */
export function clampPlayerToPitch(player) {
  const margin = player.role === 'keeper' ? GOAL.depth : 0;
  player.x = Math.min(PITCH.x + PITCH.width + margin, Math.max(PITCH.x - margin, player.x));
  player.y = Math.min(PITCH.y + PITCH.height - PLAYER.radius, Math.max(PITCH.y + PLAYER.radius, player.y));
}

/**
 * Push overlapping players apart so the pack does not collapse into one dot.
 * The ball carrier holds their ground: the other player takes the whole push,
 * so a presser cannot shove the carrier sideways along the goal line.
 */
export function separatePlayers(players, ballOwner) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (distance > 0.01 && distance < min) {
        const overlap = min - distance;
        const nx = dx / distance;
        const ny = dy / distance;
        if (a === ballOwner) {
          b.x += nx * overlap;
          b.y += ny * overlap;
        } else if (b === ballOwner) {
          a.x -= nx * overlap;
          a.y -= ny * overlap;
        } else {
          const push = overlap / 2;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }
}
