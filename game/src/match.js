// The match: its phases (title, play, goal celebration, full time), the
// two-minute clock, the score, kick-offs and restarts, the human's shots
// and passes, and stamina. AI and the ball's physics live in their own
// files; this file wires them into a match that can be played to the end.

import {
  AI, BALL, GOAL_CELEBRATION_SECONDS, GOAL, KICKOFF_FREEZE_SECONDS,
  MATCH_SECONDS, PITCH, PLAYER,
} from './config.js';
import { createTeams, choosePassTarget, aimAtGoal, updateAI } from './ai.js';
import { createBall, dribbleBall, kickBall, stepBall, tryTakeBall, separatePlayers, clampPlayerToPitch } from './physics.js';

function nearestHomePlayer(players, ball) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (!player.home) continue;
    const distance = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (distance < bestDistance) {
      best = player;
      bestDistance = distance;
    }
  }
  return best;
}

export function createMatch(random, audio) {
  const match = {
    players: createTeams(),
    ball: createBall(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2),
    phase: 'title',
    homeScore: 0,
    awayScore: 0,
    timeLeft: MATCH_SECONDS,
    controlled: null,
    lastGoalTeam: null,
    freezeTimer: 0,
    goalTimer: 0,
    // Shoot/pass pressed while a restart freeze is running: held here and
    // played once the freeze lifts, instead of being silently dropped
    // (main.js clears the one-shot controls after every step).
    pendingShoot: false,
    pendingPass: false,
    pendingPassPoint: null,
  };

  /** Put every player on their kick-off spot and the ball in the middle. */
  function setKickoff(kickoffTeam) {
    match.players = createTeams();
    match.ball = createBall(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
    const forward = match.players.find((player) => player.home === (kickoffTeam === 'home') && player.role === 'forward');
    match.ball.owner = forward;
    match.ball.lastTouch = kickoffTeam;
    dribbleBall(match.ball, forward);
    match.controlled = nearestHomePlayer(match.players, match.ball);
    match.freezeTimer = KICKOFF_FREEZE_SECONDS;
    match.pendingShoot = false;
    match.pendingPass = false;
    match.pendingPassPoint = null;
  }

  function reset() {
    match.homeScore = 0;
    match.awayScore = 0;
    match.timeLeft = MATCH_SECONDS;
    match.lastGoalTeam = null;
    match.goalTimer = 0;
    setKickoff('home');
    match.phase = 'title';
  }

  function startMatch() {
    setKickoff('home');
    match.phase = 'play';
    audio.ensureContext();
    audio.startCrowdMurmur();
    audio.playWhistle(1, 0.5);
  }

  function endMatch() {
    match.phase = 'fulltime';
    match.timeLeft = 0;
    audio.playWhistle(3, 0.4);
    audio.setCrowdExcited(false);
  }

  function onGoal(scoringTeam) {
    if (scoringTeam === 'home') match.homeScore += 1;
    else match.awayScore += 1;
    match.lastGoalTeam = scoringTeam;
    match.phase = 'goal';
    match.goalTimer = GOAL_CELEBRATION_SECONDS;
    audio.playCheer();
    audio.setCrowdExcited(true);
    audio.playWhistle(1, 0.4);
  }

  /** Give the ball to the nearest player of `team` after a stoppage. */
  function restartWithTeam(team, x, y) {
    const candidates = match.players.filter((player) => player.home === (team === 'home'));
    let best = candidates[0];
    let bestDistance = Infinity;
    for (const player of candidates) {
      const distance = Math.hypot(player.x - x, player.y - y);
      if (distance < bestDistance) {
        best = player;
        bestDistance = distance;
      }
    }
    match.ball.owner = best;
    match.ball.lastTouch = team;
    match.ball.x = x;
    match.ball.y = y;
    dribbleBall(match.ball, best);
    match.freezeTimer = KICKOFF_FREEZE_SECONDS;
    match.pendingShoot = false;
    match.pendingPass = false;
    match.pendingPassPoint = null;
  }

  function handleBallEvent(event) {
    const ball = match.ball;
    if (event === 'goal-home') {
      onGoal('home');
    } else if (event === 'goal-away') {
      onGoal('away');
    } else if (event === 'throw') {
      const receiving = ball.lastTouch === 'home' ? 'away' : 'home';
      restartWithTeam(receiving, ball.x, ball.y);
    } else if (event === 'goal-kick-home' || event === 'goal-kick-away') {
      const team = event === 'goal-kick-home' ? 'home' : 'away';
      const keeper = match.players.find((player) => player.home === (team === 'home') && player.role === 'keeper');
      match.ball.owner = keeper;
      match.ball.lastTouch = team;
      dribbleBall(match.ball, keeper);
      match.freezeTimer = KICKOFF_FREEZE_SECONDS;
      match.pendingShoot = false;
      match.pendingPass = false;
      match.pendingPassPoint = null;
    } else if (event === 'corner-home' || event === 'corner-away') {
      const team = event === 'corner-home' ? 'home' : 'away';
      const cornerX = team === 'home'
        ? PITCH.x + PITCH.width - 30
        : PITCH.x + 30;
      const cornerY = ball.y < PITCH.y + PITCH.height / 2 ? PITCH.y + 24 : PITCH.y + PITCH.height - 24;
      restartWithTeam(team, cornerX, cornerY);
    }
  }

  /** The human's shot: rising, toward the far corner of the away goal. */
  function shoot() {
    const carrier = match.ball.owner;
    if (!carrier || !carrier.home) return;
    const aim = aimAtGoal(carrier, random);
    kickBall(match.ball, aim.x, aim.y, BALL.shootSpeed, BALL.shootLift);
    match.ball.lastTouch = 'home';
    audio.playKick(true);
  }

  /** The human's pass: toward the click, or to the best-placed team-mate. */
  function pass(point) {
    const carrier = match.ball.owner;
    if (!carrier || !carrier.home) return;
    const home = match.players.filter((player) => player.home);
    const away = match.players.filter((player) => !player.home);
    if (point) {
      kickBall(match.ball, point.x, point.y, BALL.passSpeed, 0);
    } else {
      const target = choosePassTarget(carrier, home, away);
      if (target) kickBall(match.ball, target.x, target.y, BALL.passSpeed, 0);
      else kickBall(match.ball, carrier.x + 260, carrier.y, BALL.passSpeed, 0);
    }
    match.ball.lastTouch = 'home';
    audio.playKick(false);
  }

  function updateControlled(dt, controls) {
    const player = match.controlled;
    if (!player) return;
    const moving = controls.move !== null;
    const sprinting = moving && controls.sprint && player.stamina > 0;
    if (sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    let speed = PLAYER.baseSpeed;
    if (sprinting) speed *= PLAYER.sprintMultiplier;
    else if (player.stamina < PLAYER.tiredBelow) speed *= PLAYER.tiredMultiplier;
    // Steer the velocity straight toward what the keys ask for, so a bump
    // from another player never leaves the runner sliding sideways.
    const desiredVx = moving ? controls.move.x * speed : 0;
    const desiredVy = moving ? controls.move.y * speed : 0;
    const blend = Math.min(1, 12 * dt);
    player.vx += (desiredVx - player.vx) * blend;
    player.vy += (desiredVy - player.vy) * blend;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (moving) {
      player.faceX = controls.move.x;
      player.faceY = controls.move.y;
    }
    clampPlayerToPitch(player);
  }

  function update(dt, controls) {
    if (match.phase === 'goal') {
      match.goalTimer -= dt;
      if (match.goalTimer <= 0) {
        audio.setCrowdExcited(false);
        const conceding = match.lastGoalTeam === 'home' ? 'away' : 'home';
        setKickoff(conceding);
        match.phase = 'play';
      }
      return;
    }
    if (match.phase !== 'play') return;

    match.timeLeft -= dt;
    if (match.timeLeft <= 0) {
      endMatch();
      return;
    }

    if (match.freezeTimer > 0) {
      match.freezeTimer -= dt;
      // Hold shoot/pass pressed during the freeze instead of dropping them;
      // they fire on the first step after the freeze lifts.
      if (controls.shoot) match.pendingShoot = true;
      if (controls.pass) {
        match.pendingPass = true;
        match.pendingPassPoint = controls.passPoint ?? match.pendingPassPoint;
      }
      return;
    }

    // Who the human controls: the ball carrier, or the home player nearest the ball.
    match.controlled = match.ball.owner && match.ball.owner.home
      ? match.ball.owner
      : nearestHomePlayer(match.players, match.ball);

    const shootNow = controls.shoot || match.pendingShoot;
    const passNow = controls.pass || match.pendingPass;
    const passPointNow = controls.pass ? controls.passPoint : match.pendingPassPoint;
    match.pendingShoot = false;
    match.pendingPass = false;
    match.pendingPassPoint = null;
    if (shootNow) shoot();
    if (passNow) pass(passPointNow);

    updateControlled(dt, controls);
    updateAI(match.players, match.ball, match.controlled, dt, random, (hard) => audio.playKick(hard));
    const event = stepBall(match.ball, dt);
    if (event) {
      handleBallEvent(event);
    } else {
      tryTakeBall(match.ball, match.players);
    }
    separatePlayers(match.players, match.ball.owner);
    for (const player of match.players) clampPlayerToPitch(player);
  }

  reset();
  return { match, reset, startMatch, endMatch, update, setKickoff };
}

/**
 * Stage a deterministic screenshot scene: 'start' (title), 'play' (a
 * mid-match moment, 1-0, ball at the home forward's feet), 'goal' (the
 * celebration after a Sunset Strikers goal) or 'end' (full time, 2-1).
 * Nothing here needs a real kick — the state is set, then drawn.
 */
export function stageShot(name, created) {
  const { match, setKickoff } = created;
  created.reset();
  if (name === 'play') {
    setKickoff('home');
    match.homeScore = 1;
    match.awayScore = 0;
    match.timeLeft = 75;
    match.phase = 'play';
    const forward = match.players.find((player) => player.home && player.role === 'forward');
    forward.x = PITCH.x + PITCH.width / 2 + 60;
    forward.y = PITCH.y + PITCH.height / 2 - 10;
    match.ball.owner = forward;
    dribbleBall(match.ball, forward);
    match.controlled = forward;
    const chaser = match.players.find((player) => !player.home && player.role === 'midfield');
    chaser.x = forward.x + 70;
    chaser.y = forward.y + 40;
    return 'play';
  }
  if (name === 'goal') {
    setKickoff('home');
    match.homeScore = 2;
    match.awayScore = 0;
    match.timeLeft = 54;
    match.phase = 'goal';
    match.goalTimer = 2.0;
    match.lastGoalTeam = 'home';
    match.ball.owner = null;
    match.ball.x = PITCH.x + PITCH.width + GOAL.depth - 4;
    match.ball.y = PITCH.y + PITCH.height / 2;
    match.ball.z = 0;
    const forward = match.players.find((player) => player.home && player.role === 'forward');
    forward.x = PITCH.x + PITCH.width - 190;
    forward.y = PITCH.y + PITCH.height / 2 - 30;
    match.controlled = forward;
    return 'goal';
  }
  if (name === 'end') {
    setKickoff('home');
    match.homeScore = 2;
    match.awayScore = 1;
    match.timeLeft = 0;
    match.phase = 'fulltime';
    return 'fulltime';
  }
  match.phase = 'title';
  return 'title';
}
