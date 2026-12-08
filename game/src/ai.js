// Team intelligence: where each player stands, who presses the ball, who
// makes the run, and what the goalkeepers do. The human always controls the
// home player nearest the ball; everyone else is driven here.

import { AI, BALL, FORMATION, GOAL, PITCH, PLAYER } from './config.js';
import { kickBall } from './physics.js';

/** Build both teams from the formation table; away is the mirror image. */
export function createTeams() {
  const players = [];
  for (const home of [true, false]) {
    FORMATION.forEach((slot, index) => {
      const fx = home ? slot.x : 1 - slot.x;
      players.push({
        home,
        role: slot.role,
        number: home ? index + 1 : index + 1,
        x: PITCH.x + fx * PITCH.width,
        y: PITCH.y + slot.y * PITCH.height,
        vx: 0,
        vy: 0,
        faceX: home ? 1 : -1,
        faceY: 0,
        stamina: PLAYER.staminaMax,
        shootCooldown: 0,
        passCooldown: 0,
      });
    });
  }
  return players;
}

/** The goal a team attacks: home shoots right, away shoots left. */
export function attackDirection(player) {
  return player.home ? 1 : -1;
}

/** A player's formation anchor, shifted a little toward the ball. */
export function formationSpot(player, ball) {
  const slot = FORMATION.find((entry) => entry.role === player.role)
    || FORMATION[FORMATION.length - 1];
  const fx = player.home ? slot.x : 1 - slot.x;
  const anchorX = PITCH.x + fx * PITCH.width;
  const anchorY = PITCH.y + slot.y * PITCH.height;
  const pull = player.role === 'keeper' ? 0 : 0.18;
  return {
    x: anchorX + (ball.x - anchorX) * pull,
    y: anchorY + (ball.y - anchorY) * pull,
  };
}

/** Steer a player toward a point at `speed`, with smooth acceleration. */
export function movePlayerToward(player, targetX, targetY, speed, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 4) {
    player.vx *= 0.8;
    player.vy *= 0.8;
  } else {
    player.vx += (dx / distance) * PLAYER.accel * dt;
    player.vy += (dy / distance) * PLAYER.accel * dt;
    const current = Math.hypot(player.vx, player.vy);
    if (current > speed) {
      player.vx = (player.vx / current) * speed;
      player.vy = (player.vy / current) * speed;
    }
    player.faceX = dx / distance;
    player.faceY = dy / distance;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
}

/** Stand still and shed speed: a presser that has closed down the carrier. */
export function holdPlayer(player, dt) {
  player.vx *= 0.8;
  player.vy *= 0.8;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
}

/** The teammate best placed to receive a pass: forward, open, and reachable. */
export function choosePassTarget(passer, teammates, opponents) {
  const forward = attackDirection(passer);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer || mate.role === 'keeper') continue;
    const forwardGain = (mate.x - passer.x) * forward;
    let nearestOpponent = Infinity;
    for (const opponent of opponents) {
      nearestOpponent = Math.min(nearestOpponent, Math.hypot(opponent.x - mate.x, opponent.y - mate.y));
    }
    const distance = Math.hypot(mate.x - passer.x, mate.y - passer.y);
    const score = forwardGain * 0.9 + Math.min(nearestOpponent, 200) * 0.8 - distance * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Pick a corner of the goal to aim a shot at. */
export function aimAtGoal(player, random) {
  const goalX = player.home
    ? PITCH.x + PITCH.width
    : PITCH.x;
  const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const mouthBottom = PITCH.y + (PITCH.height + GOAL.mouth) / 2;
  const corner = random() < 0.5 ? mouthTop + 16 : mouthBottom - 16;
  return { x: goalX, y: corner };
}

/** A goalkeeper holds the line, tracks the ball, and rushes a loose ball. */
function updateKeeper(keeper, ball, dt) {
  const lineX = keeper.home
    ? PITCH.x + AI.keeperLine
    : PITCH.x + PITCH.width - AI.keeperLine;
  const mouthTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const mouthBottom = PITCH.y + (PITCH.height + GOAL.mouth) / 2;
  const ballComing = ball.owner === null
    && Math.hypot(ball.vx, ball.vy) > 260
    && ((keeper.home && ball.vx > 0) || (!keeper.home && ball.vx < 0));
  const ballNear = Math.hypot(ball.x - keeper.x, ball.y - keeper.y) < AI.keeperRushRadius;
  if ((ballComing || ballNear) && ball.owner === null) {
    movePlayerToward(keeper, ball.x, ball.y, PLAYER.baseSpeed * 1.35, dt);
  } else {
    const trackY = Math.min(mouthBottom - 10, Math.max(mouthTop + 10, ball.y));
    movePlayerToward(keeper, lineX, trackY, PLAYER.baseSpeed * 1.15, dt);
  }
}

/** The away ball carrier dribbles upfield, shoots when close, passes when pressed. */
function updateAwayCarrier(carrier, teammates, opponents, ball, dt, random, onKick) {
  carrier.shootCooldown = Math.max(0, carrier.shootCooldown - dt);
  carrier.passCooldown = Math.max(0, carrier.passCooldown - dt);
  const goalX = PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  const distanceToGoal = Math.hypot(goalX - carrier.x, goalY - carrier.y);
  const pressed = opponents.some((opponent) => Math.hypot(opponent.x - carrier.x, opponent.y - carrier.y) < 42);
  if (distanceToGoal < 250 && carrier.shootCooldown <= 0) {
    const aim = aimAtGoal(carrier, random);
    kickBall(ball, aim.x, aim.y, BALL.shootSpeed * 0.9, BALL.shootLift * 0.8);
    ball.lastTouch = 'away';
    carrier.shootCooldown = 1.2;
    onKick(true);
    return;
  }
  if (pressed && carrier.passCooldown <= 0) {
    const target = choosePassTarget(carrier, teammates, opponents);
    if (target) {
      kickBall(ball, target.x, target.y, BALL.passSpeed, 0);
      ball.lastTouch = 'away';
      carrier.passCooldown = 1.0;
      onKick(false);
      return;
    }
  }
  const weave = Math.sin((carrier.x + carrier.y) * 0.02) * 40;
  movePlayerToward(carrier, goalX + 40, goalY + weave, PLAYER.baseSpeed * 0.95, dt);
}

/**
 * Drive every player the human is not controlling: home team-mates support
 * the attack or press, away players press, cover and counter, and both
 * goalkeepers hold their lines.
 */
export function updateAI(players, ball, controlled, dt, random, onKick) {
  const home = players.filter((player) => player.home);
  const away = players.filter((player) => !player.home);
  const ballCarrier = ball.owner;
  const homeHasBall = ballCarrier !== null && ballCarrier.home;
  const awayHasBall = ballCarrier !== null && !ballCarrier.home;

  for (const player of players) {
    if (player === controlled) continue;
    if (player.role === 'keeper') {
      updateKeeper(player, ball, dt);
      continue;
    }
    if (awayHasBall && player === ballCarrier) {
      updateAwayCarrier(player, away, home, ball, dt, random, onKick);
      continue;
    }
    const spot = formationSpot(player, ball);
    const distanceToBall = Math.hypot(player.x - ball.x, player.y - ball.y);
    const opponents = player.home ? away : home;
    const nearestOpponentToBall = opponents.reduce((best, opponent) => {
      const distance = Math.hypot(opponent.x - ball.x, opponent.y - ball.y);
      return best === null || distance < best.distance ? { player: opponent, distance } : best;
    }, null);
    const nearestHomeToBall = home
      .filter((mate) => mate.role !== 'keeper' && mate !== controlled)
      .reduce((best, mate) => {
        const distance = Math.hypot(mate.x - ball.x, mate.y - ball.y);
        return best === null || distance < best.distance ? { player: mate, distance } : best;
      }, null);

    if (player.home) {
      if (homeHasBall) {
        // Support the attack: push a step ahead of the carrier, spread wide.
        const forward = spot.x + 90;
        movePlayerToward(player, forward, spot.y, PLAYER.baseSpeed * 0.85, dt);
      } else if (ball.owner === null && distanceToBall < AI.chaseRadius) {
        movePlayerToward(player, ball.x, ball.y, PLAYER.baseSpeed * 1.02, dt);
      } else if (awayHasBall && nearestHomeToBall && nearestHomeToBall.player === player) {
        // Second presser: help the human close down the away carrier, but
        // stop a step away instead of barging into them.
        if (distanceToBall > 34) movePlayerToward(player, ball.x, ball.y, PLAYER.baseSpeed * 1.05, dt);
        else holdPlayer(player, dt);
      } else if (!awayHasBall && nearestOpponentToBall && nearestOpponentToBall.distance < AI.pressRadius
        && distanceToBall < AI.pressRadius && player !== controlled) {
        movePlayerToward(player, ball.x, ball.y, PLAYER.baseSpeed * 1.05, dt);
      } else {
        // Drop goal-side of the ball to cover.
        const coverX = Math.min(spot.x, ball.x + (player.home ? -70 : 70));
        movePlayerToward(player, coverX, spot.y, PLAYER.baseSpeed * 0.85, dt);
      }
    } else {
      if (awayHasBall) {
        const forward = spot.x - 90;
        movePlayerToward(player, forward, spot.y, PLAYER.baseSpeed * 0.85, dt);
      } else if (ball.owner === null && distanceToBall < AI.chaseRadius) {
        movePlayerToward(player, ball.x, ball.y, PLAYER.baseSpeed * 1.02, dt);
      } else if (distanceToBall < AI.pressRadius) {
        if (distanceToBall > 34) movePlayerToward(player, ball.x, ball.y, PLAYER.baseSpeed * 1.08, dt);
        else holdPlayer(player, dt);
      } else {
        const coverX = Math.max(spot.x, ball.x + 70);
        movePlayerToward(player, coverX, spot.y, PLAYER.baseSpeed * 0.85, dt);
      }
    }
  }
}
