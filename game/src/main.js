// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The match moves between title, play, goal
// celebration, paused and full time.
//
// ?seed=N fixes the crowd and the kick-off jitter. ?shot=start|play|goal|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createMatch, stageShot } from './match.js';
import { createInput, ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT } from './input.js';
import { createRenderer } from './render.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const audio = createAudio();
const created = createMatch(random, audio);
const { match } = created;
const renderer = createRenderer(canvas, random);

function runShot(name) {
  stageShot(name, created);
  // A fixed clock for the crowd's bobbing, so the same shot always renders
  // the same pixels.
  const shotTime = 8.0;
  let painted = 0;
  function paint() {
    renderer.draw(match, shotTime);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let paused = false;
  let phaseBeforePause = 'play';
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function handleActions() {
    const { actions, clickPoint } = input.takeActions();
    const controls = {
      move: input.moveDirection(),
      sprint: input.isSprinting(),
      shoot: Boolean(actions & ACTION_SHOOT),
      pass: Boolean(actions & ACTION_PASS),
      passPoint: clickPoint,
    };
    if (actions & ACTION_RESTART) {
      created.reset();
      created.startMatch();
      paused = false;
      announce('Playing. Sunset Strikers 0, Northgate Rovers 0.');
      // A fresh kick-off: anything pressed with the restart is not a shot or a pass.
      return { ...controls, shoot: false, pass: false, passPoint: null };
    }
    if (match.phase === 'title') {
      if (actions & ACTION_CONFIRM) {
        created.startMatch();
        announce('Playing. Sunset Strikers 0, Northgate Rovers 0.');
        // Space/click starts the match; it is not also a shot or a pass,
        // or the kick-off freeze would buffer it and fire it 0.8 s later.
        return { ...controls, shoot: false, pass: false, passPoint: null };
      }
      return controls;
    }
    if (match.phase === 'fulltime') {
      if (actions & ACTION_CONFIRM) {
        created.reset();
        created.startMatch();
        announce('Playing. Sunset Strikers 0, Northgate Rovers 0.');
        return { ...controls, shoot: false, pass: false, passPoint: null };
      }
      return controls;
    }
    if (actions & ACTION_PAUSE) {
      paused = !paused;
      if (paused) {
        phaseBeforePause = match.phase;
        match.phase = 'paused';
      } else {
        match.phase = phaseBeforePause;
      }
      announce(paused ? 'Paused.' : 'Playing.');
    }
    return controls;
  }

  let controls = { move: null, sprint: false, shoot: false, pass: false, passPoint: null };

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Take latched actions only on a frame that will use them. A frame
    // that ticks without reaching a step would otherwise clear a shoot or
    // pass before the match ever saw it (takeActions clears on read), so
    // on a fast display a single press could be silently dropped. Menu
    // and paused frames always take them, so confirm/pause/restart stay live.
    const willUpdate = !paused && (match.phase === 'play' || match.phase === 'goal') && accumulator >= STEP;
    if (willUpdate || match.phase === 'title' || match.phase === 'fulltime' || paused) {
      controls = handleActions();
    }
    if (!paused && (match.phase === 'play' || match.phase === 'goal')) {
      while (accumulator >= STEP && (match.phase === 'play' || match.phase === 'goal')) {
        created.update(STEP, controls);
        controls = { ...controls, shoot: false, pass: false, passPoint: null };
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(match, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (match.phase === 'play' || match.phase === 'goal')) {
      paused = true;
      phaseBeforePause = match.phase;
      match.phase = 'paused';
      announce('Paused.');
    }
  });

  announce('Sunset Strikers. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
