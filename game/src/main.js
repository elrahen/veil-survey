// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), the camera follows
// the skiff, and the renderer paints what is there. The game moves between four
// screens: title, play, paused and the mission report.
//
// ?seed=N fixes the decoration. ?shot=title|play|discovery|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, SCAN, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_SCAN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, restartButtonRect, scanButtonRect, SCREEN_END, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, startButtonRect } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function runShot(name) {
  const scene = stageShot(name, world);
  const view = {
    camX: scene.camX, camY: scene.camY, zoom: scene.screen === SCREEN_TITLE ? 1 : 0.8, time: 2,
    nearBody: scene.screen === SCREEN_PLAY ? world.bodyInRange() : null, best: readBest(),
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let viewTime = 0;
  let camX = world.state.ship.x;
  let camY = world.state.ship.y;
  let zoom = 1;
  let pendingScan = false;
  let refuelSoundAt = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    camX = world.state.ship.x;
    camY = world.state.ship.y;
    zoom = 1;
    screen = SCREEN_PLAY;
    announce('Playing. Chart fourteen sites. Watch your fuel.');
  }

  function endGame() {
    screen = SCREEN_END;
    if (world.state.data > best) {
      best = world.state.data;
      saveBest(best);
    }
    announce(`Mission over. ${world.state.scannedCount} of 14 sites charted, ${Math.round(world.state.data)} data.`);
  }

  function screenToWorld(x, y) {
    return {
      x: (x - VIEW.width / 2) / zoom + camX,
      y: (y - VIEW.height / 2) / zoom + camY,
    };
  }

  function bodyAt(x, y) {
    const w = screenToWorld(x, y);
    let bestBody = null;
    let bestDist = Infinity;
    for (const target of world.state.sector.bodies) {
      const dist = Math.hypot(target.x - w.x, target.y - w.y);
      if (dist < target.radius + 26 && dist < bestDist) { bestDist = dist; bestBody = target; }
    }
    return bestBody;
  }

  function handleClick(click) {
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      if (inside(startButtonRect(), click.x, click.y)) startGame();
      return;
    }
    if (screen === SCREEN_END) {
      if (inside(restartButtonRect(), click.x, click.y)) startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) {
      screen = SCREEN_PLAY;
      return;
    }
    if (inside(scanButtonRect(), click.x, click.y)) {
      pendingScan = true;
      return;
    }
    const target = bodyAt(click.x, click.y);
    const w = screenToWorld(click.x, click.y);
    if (target) {
      world.state.target = target;
      world.state.waypoint = { x: target.x, y: target.y };
      announce(`Course set for ${target.name}.`);
    } else {
      world.state.target = null;
      world.state.waypoint = w;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_END) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_SCAN) pendingScan = true;
    const click = input.takeClick();
    if (click) handleClick(click);
    const wheel = input.takeWheel();
    if (wheel !== 0) zoom = Math.max(0.6, Math.min(1.6, zoom - wheel * 0.0008));
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, false);
      return;
    }
    const scanPressed = pendingScan;
    pendingScan = false;
    const events = world.step(STEP, input.thrust(), scanPressed);
    if (events & EVENT_SCAN) {
      audio.discovery();
      announce(`Surveyed: ${world.state.card ? world.state.card.title : 'a new site'}.`);
    }
    if (events & EVENT_HIT) {
      audio.thud();
      announce(`Rock strike. Hull ${Math.round(world.state.hull)} percent.`);
    }
    if (events & EVENT_OVER) endGame();
    if (world.state.ship.thrusting) audio.startHum();
    else audio.stopHum();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    viewTime += dt;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
        if (world.state.ended && screen === SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
      audio.stopHum();
    }
    // Camera: ease toward the ship, clamped inside the sector.
    const ship = world.state.ship;
    camX += (ship.x - camX) * 0.08;
    camY += (ship.y - camY) * 0.08;
    const halfW = VIEW.width / 2 / zoom;
    const halfH = VIEW.height / 2 / zoom;
    camX = Math.max(halfW - 200, Math.min(5600 - halfW + 200, camX));
    camY = Math.max(halfH - 200, Math.min(3800 - halfH + 200, camY));
    if (world.state.scan && viewTime - refuelSoundAt > 1) {
      audio.ping();
      refuelSoundAt = viewTime;
    }
    renderer.draw(world.state, screen, {
      camX, camY, zoom, time: viewTime,
      nearBody: screen === SCREEN_PLAY ? world.bodyInRange() : null,
      best,
    });
    void SCAN;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Veil Survey. Press Space or click Begin the Survey.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
