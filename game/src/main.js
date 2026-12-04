// Main loop: owns the canvas, wires input to the world rules, and paints
// the title, play, pause and report screens.
import { VIEW_W, VIEW_H } from './config.js';
import { createWorld, updateWorld, startScan, nearestSite, nearestStation } from './world.js';
import { createInput, keyDown } from './input.js';
import { createAudio } from './audio.js';
import { renderWorld, renderTitle, renderReport, SCAN_BUTTON, START_BUTTON, RESTART_BUTTON, screenToWorld } from './render.js';
import { stageShot, parseShotQuery } from './shots.js';
import { SURVEY_SITES, STATIONS } from './sector.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
let world = createWorld(7);
let shotMode = null;
let paints = 0;

function inRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function restart() {
  const seed = world.seed;
  world = createWorld(seed);
  world.mode = 'play';
}

function handleClicks() {
  for (const click of input.consumeClicks()) {
    audio.ensure();
    if (world.mode === 'title') {
      if (inRect(click, START_BUTTON)) world.mode = 'play';
      continue;
    }
    if (world.mode === 'report') {
      if (inRect(click, RESTART_BUTTON)) restart();
      continue;
    }
    if (world.mode === 'paused') {
      world.mode = 'play';
      continue;
    }
    if (world.mode !== 'play') continue;
    if (inRect(click, SCAN_BUTTON)) {
      startScan(world, audio);
      continue;
    }
    if (world.card) {
      world.card = null;
      world.cardTimer = 0;
      continue;
    }
    const wp = screenToWorld(world, click.x, click.y);
    // Clicking a body (or a station) sets a course to it.
    let target = null;
    for (const site of SURVEY_SITES) {
      if (Math.hypot(site.x - wp.x, site.y - wp.y) <= site.radius + 60) target = site;
    }
    let stationTarget = null;
    for (const st of STATIONS) {
      if (Math.hypot(st.x - wp.x, st.y - wp.y) <= st.radius + 60) stationTarget = st;
    }
    if (target) {
      world.waypoint = { x: target.x, y: target.y };
      world.targetSite = target;
      world.message = `Course set — ${target.name}.`;
      world.messageTimer = 2.5;
    } else if (stationTarget) {
      world.waypoint = { x: stationTarget.x, y: stationTarget.y };
      world.targetSite = stationTarget;
      world.message = `Course set — ${stationTarget.name} (refuel).`;
      world.messageTimer = 2.5;
    } else {
      world.waypoint = wp;
      world.targetSite = null;
    }
  }
}

function handleKeys(pressed) {
  if (keyDown(pressed, 'm')) audio.toggleMute();
  if (keyDown(pressed, 'r') && world.mode !== 'title') restart();
  if (world.mode === 'title') {
    if (keyDown(pressed, ' ', 'Enter')) {
      audio.ensure();
      world.mode = 'play';
    }
    return;
  }
  if (world.mode === 'report') {
    if (keyDown(pressed, 'r')) restart();
    return;
  }
  if (keyDown(pressed, 'p', 'Escape')) {
    world.mode = world.mode === 'paused' ? 'play' : 'paused';
  }
  if (world.mode === 'play' && keyDown(pressed, 'e')) startScan(world, audio);
}

function thrustFromKeys() {
  let x = 0;
  let y = 0;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) y += 1;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) x += 1;
  if (x === 0 && y === 0) return null;
  const mag = Math.hypot(x, y);
  return { x: x / mag, y: y / mag };
}

function frame(timeMs, lastMs) {
  const dt = Math.min(0.05, (timeMs - lastMs) / 1000 || 0.016);
  const pressed = input.consumePressed();
  handleKeys(pressed);
  handleClicks();
  const wheel = input.consumeWheel();
  if (wheel !== 0) {
    world.camera.zoom = Math.min(1.6, Math.max(0.55, world.camera.zoom * (wheel > 0 ? 0.92 : 1.09)));
  }
  if (world.mode === 'play') {
    const thrust = thrustFromKeys();
    updateWorld(world, dt, thrust, audio);
    audio.setThrust(!!thrust && world.fuel > 0);
    // Clear a reached waypoint.
    if (world.waypoint && Math.hypot(world.waypoint.x - world.ship.x, world.waypoint.y - world.ship.y) < 60) {
      world.waypoint = null;
    }
  } else {
    audio.setThrust(false);
  }
  const time = timeMs / 1000;
  if (world.mode === 'title') renderTitle(ctx, world, time);
  else if (world.mode === 'report') renderReport(ctx, world);
  else renderWorld(ctx, world, time);
  paints += 1;
  if (shotMode && paints >= 2) window.__shotReady = true;
  requestAnimationFrame((next) => frame(next, timeMs));
}

// Screenshot staging runs before the first painted frame.
const { shot, seed } = parseShotQuery(window.location.search);
if (shot) {
  shotMode = shot;
  world = createWorld(seed);
  stageShot(world, audio, shot, seed);
  if (shot === 'end' && world.mode !== 'report') {
    // Autopilot ran out of steps: force a complete report from charted sites.
    world.mode = 'report';
    world.endReason = 'complete';
    world.endTitle = 'SURVEY COMPLETE';
  }
  if (shot === 'play') {
    // Centre the camera on the ship for a composed play shot.
    world.camera.x = world.ship.x;
    world.camera.y = world.ship.y;
    world.camera.zoom = 1;
  }
}

requestAnimationFrame((first) => frame(first, first));
window.__veilSurvey = { get world() { return world; } };
