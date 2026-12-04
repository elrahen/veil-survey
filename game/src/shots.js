// Screenshot staging: ?shot=title|play|discovery|end&seed=7 plays the REAL
// rules forward with the autopilot, paints twice, then sets window.__shotReady.
// Screenshots are therefore genuine renders of the game's own code.
import { createWorld, runAutopilot } from './world.js';

export function stageShot(world, audio, mode, seed) {
  if (mode === 'title') {
    world.mode = 'title';
    return;
  }
  world.mode = 'play';
  if (mode === 'play') {
    runAutopilot(world, audio, (w) => w.charted.size >= 3, 9000);
    // Keep the ship near the third charted site so ship + planet + HUD all show.
    world.card = null;
    world.cardTimer = 0;
  } else if (mode === 'discovery') {
    runAutopilot(world, audio, (w) => w.card !== null, 9000);
    // Freeze the discovery card on screen.
    world.cardTimer = 999;
  } else if (mode === 'end') {
    runAutopilot(world, audio, (w) => w.mode === 'report', 12000);
  }
  if (world.mode === 'play' && mode !== 'discovery') {
    world.card = null;
    world.cardTimer = 0;
  }
}

export function parseShotQuery(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') || '7', 10);
  return { shot, seed: Number.isFinite(seed) ? seed : 7 };
}
