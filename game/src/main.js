// Boot and the one loop: input is read every frame, the vale advances in fixed 1/60 s steps (several in a
// slow frame, none in a fast one), and the renderer paints what is there. Screens: title, play, paused,
// fallen. ?seed=N fixes the world; ?shot=day|gather|craft|night stages one scene by playing the real rules
// forward with the shots.js pilot, paints it twice, and sets window.__shotReady for a screenshot.
import { BEST_KEY, DAY_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createSimulation } from './simulation.js';
import { stageShot } from './shots.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';

const SCREEN_TITLE = 'title';
const SCREEN_PLAY = 'play';
const SCREEN_PAUSED = 'paused';
const SCREEN_FALL = 'fallen';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const simulation = createSimulation(world);
const renderer = createRenderer(canvas);
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let accumulator = 0;
let last = performance.now();
let best = readBest();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // private windows: the best lasts this visit only
  }
}

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const clock = name === 'night' ? DAY_SECONDS * 0.72 : DAY_SECONDS * 0.2;
  const ticks = stageShot(world, simulation, name, clock);
  for (let index = 0; index < ticks; index += 1) {
    simulation.step(STEP, { dirX: 0, dirY: 0, sprint: false, pressed: new Set(), attack: false, eat: false });
  }
  renderer.draw(world);
  let painted = 1;
  function repaint() {
    renderer.draw(world);
    painted += 1;
    if (painted >= 2) window.__shotReady = true;
    else requestAnimationFrame(repaint);
  }
  requestAnimationFrame(repaint);
}

function startGame() {
  world.reset();
  simulation.resetSim();
  accumulator = 0;
  last = performance.now();
  screen = SCREEN_PLAY;
  announce('Emberfall Vale. Gather reeds. Build fire. Survive the Gloam.');
}

function pressedThisTick() {
  const pressed = new Set();
  if (input.take('KeyE')) pressed.add('gather');
  if (input.take('KeyF')) pressed.add('buildPyre');
  if (input.take('KeyG')) pressed.add('buildWardstone');
  if (input.take('Digit1')) pressed.add('craftTorch');
  if (input.take('Digit2')) pressed.add('craftBlade');
  if (input.take('Digit3')) pressed.add('craftPoultice');
  if (input.take('Digit4')) pressed.add('craftWardstone');
  return pressed;
}

function frame(now) {
  requestAnimationFrame(frame);
  accumulator += Math.min((now - last) / 1000, MAX_FRAME);
  last = now;

  const confirm = input.peek('Space') || input.peek('Enter') || input.peek('click');
  const pause = input.peek('KeyP') || input.peek('Escape');

  if (screen === SCREEN_TITLE || screen === SCREEN_FALL) {
    if (confirm) {
      input.take('Space');
      input.take('Enter');
      input.take('click');
      input.take('KeyP');
      input.take('Escape');
      startGame();
    }
  } else if (screen === SCREEN_PAUSED) {
    if (pause || confirm) {
      input.take('KeyP');
      input.take('Escape');
      input.take('Space');
      input.take('Enter');
      input.take('click');
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    accumulator = 0;
  } else if (screen === SCREEN_PLAY) {
    if (pause) {
      input.take('KeyP');
      input.take('Escape');
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else {
      const eat = input.take('Space');
      const attack = input.take('click');
      const pressed = pressedThisTick();
      let guard = 0;
      while (accumulator >= STEP && guard < 6 && screen === SCREEN_PLAY) {
        simulation.step(STEP, {
          dirX: input.axisX(),
          dirY: input.axisY(),
          sprint: input.sprinting(),
          pressed,
          attack,
          eat,
        });
        pressed.clear();
        accumulator -= STEP;
        guard += 1;
        if (world.state.lost) {
          screen = SCREEN_FALL;
          if (world.state.score > best) {
            best = world.state.score;
            saveBest(best);
          }
          announce('The lamp is out. Your score: ' + world.state.score + '.');
        }
      }
      input.flush();
    }
  }
  renderer.draw(world, screen);
}

if (params.has('debug')) window.__vale = { world, simulation, get screen() { return screen; } };

if (shot) runShot(shot);
else {
  announce("Emberfall Vale. Press Space or click to light the wick.");
  screen = SCREEN_TITLE;
  requestAnimationFrame(frame);
}
