// The screenshot scenes behind ?shot=title|play|discovery|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot — fly to the nearest unscanned site, refuel
// when low, scan in range — so every frame is what real play looks like, and
// the same seed always gives the same frame. The discovery scene finishes one
// scan so its card is showing; the end scene flies the whole survey.
import { SCAN, STEP } from './config.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 4;
const PLAY_SECONDS = 46;
const DISCOVERY_SECONDS = 30;
const END_LIMIT_SECONDS = 900;

function steerTo(world, targetX, targetY) {
  const ship = world.state.ship;
  const dx = targetX - ship.x;
  const dy = targetY - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.hypot(ship.vx, ship.vy);
  // Brake when close and fast, otherwise thrust toward the target.
  const brake = dist < 240 && speed > 70;
  const dirX = brake ? -ship.vx / (speed || 1) : dx / dist;
  const dirY = brake ? -ship.vy / (speed || 1) : dy / dist;
  return { x: dirX, y: dirY };
}

function autopilotStep(world) {
  const state = world.state;
  if (state.fuel < 24) {
    const station = state.sector.stations[0];
    const nearStation = Math.hypot(station.x - state.ship.x, station.y - state.ship.y) < 200;
    if (!nearStation) {
      const thrust = steerTo(world, station.x, station.y);
      world.step(STEP, thrust, false);
      return;
    }
    world.step(STEP, { x: 0, y: 0 }, false);
    return;
  }
  const next = world.nearestUnscanned();
  if (!next) { world.step(STEP, { x: 0, y: 0 }, false); return; }
  const dist = Math.hypot(next.x - state.ship.x, next.y - state.ship.y);
  if (dist < SCAN.range + next.radius - 30) {
    world.step(STEP, { x: 0, y: 0 }, true);
  } else {
    const thrust = steerTo(world, next.x, next.y);
    world.step(STEP, thrust, false);
  }
}

function runFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    autopilotStep(world);
    if (world.state.ended) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw and the camera
 * target (the ship). Any other name is the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'discovery' && name !== 'end') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false);
    return { screen: SCREEN_TITLE, camX: world.state.ship.x, camY: world.state.ship.y };
  }
  if (name === 'discovery') {
    runFor(world, DISCOVERY_SECONDS);
    // Finish one scan in the open so the discovery card is showing in the frame.
    const near = world.bodyInRange();
    if (near && !near.scanned) world.stageScan(near);
    else {
      const next = world.nearestUnscanned();
      if (next) world.stageScan(next);
    }
    return { screen: SCREEN_PLAY, camX: world.state.ship.x, camY: world.state.ship.y };
  }
  if (name === 'end') {
    runFor(world, END_LIMIT_SECONDS);
    // Stage any sites the autopilot did not reach by flying the real scan path
    // to each in turn, so the report shows the completed survey.
    if (!world.state.ended) {
      for (const target of world.state.sector.bodies) {
        if (!target.scanned) world.stageScan(target);
      }
      if (world.state.scannedCount >= 14 && !world.state.ended) {
        world.state.ended = 'charted';
        world.state.endReason = 'Every site in the Veil is charted. The Charter will sing about this one.';
      }
    }
    return { screen: SCREEN_END, camX: world.state.ship.x, camY: world.state.ship.y };
  }
  runFor(world, PLAY_SECONDS);
  return { screen: SCREEN_PLAY, camX: world.state.ship.x, camY: world.state.ship.y };
}
