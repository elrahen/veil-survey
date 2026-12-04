// World rules: ship physics, scanning, fuel/hull, stations, belts, endings,
// and the autopilot that stages screenshots by playing the real rules.
import {
  WORLD_W, WORLD_H, STAR, SHIP_RADIUS, THRUST_ACCEL, MAX_SPEED, DRAG,
  FUEL_MAX, FUEL_START, FUEL_THRUST_PER_SEC, FUEL_SCAN_COST, SCAN_TIME, SCAN_RING,
  HULL_MAX, HULL_START, BELT_HIT_DAMAGE, BELT_HIT_COOLDOWN, STATION_RANGE,
  STATION_REFUEL_PER_SEC, STATION_REPAIR_PER_SEC, SCOOP_RANGE, SCOOP_PER_SEC,
  DRIFT_END_SECONDS, TOTAL_SITES,
} from './config.js';
import { SURVEY_SITES, STATIONS, buildSector } from './sector.js';
import { mulberry32 } from './random.js';

export function createWorld(seed = 7) {
  const rand = mulberry32(seed);
  const sector = buildSector(rand);
  const world = {
    seed,
    sector,
    mode: 'title', // title | play | paused | report
    ship: { x: 900, y: 950, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    camera: { x: 900, y: 950, zoom: 1 },
    fuel: FUEL_START,
    hull: HULL_START,
    data: 0,
    salvage: 0,
    charted: new Set(),
    log: ['Survey skiff Kite launched from Port Lumen.', 'Chart 14 sites. Refuel at stations — or skim Varn\u2019s rings.'],
    scan: null, // {site, progress}
    card: null, // last discovery, shown as a card
    cardTimer: 0,
    waypoint: null,
    targetSite: null,
    elapsed: 0,
    hitCooldown: 0,
    driftTimer: 0,
    endReason: '',
    endTitle: '',
    flash: 0,
    message: '',
    messageTimer: 0,
    scoopActive: false,
    refuelActive: false,
  };
  return world;
}

export function nearestSite(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const site of SURVEY_SITES) {
    const d = Math.hypot(site.x - x, site.y - y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return { site: best, dist: bestD };
}

export function nearestUncharted(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const site of SURVEY_SITES) {
    if (world.charted.has(site.id)) continue;
    const d = Math.hypot(site.x - x, site.y - y);
    if (d < bestD) { bestD = d; best = site; }
  }
  return { site: best, dist: bestD };
}

export function nearestStation(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const st of STATIONS) {
    const d = Math.hypot(st.x - x, st.y - y);
    if (d < bestD) { bestD = d; best = st; }
  }
  return { station: best, dist: bestD };
}

export function siteInScanRange(world, site) {
  const d = Math.hypot(site.x - world.ship.x, site.y - world.ship.y);
  return d <= site.radius + SCAN_RING;
}

export function startScan(world, audio) {
  if (world.scan || world.mode !== 'play') return false;
  for (const site of SURVEY_SITES) {
    if (world.charted.has(site.id)) continue;
    if (siteInScanRange(world, site)) {
      if (world.fuel < FUEL_SCAN_COST) {
        world.message = 'Not enough fuel to run a scan.';
        world.messageTimer = 2.5;
        return false;
      }
      world.scan = { site, progress: 0 };
      audio.scanPing();
      return true;
    }
  }
  world.message = 'No uncharted site in scan range — fly closer.';
  world.messageTimer = 2.5;
  return false;
}

export function finishScan(world, audio) {
  const { site } = world.scan;
  world.scan = null;
  world.fuel = Math.max(0, world.fuel - FUEL_SCAN_COST);
  world.charted.add(site.id);
  world.data += site.data;
  world.salvage += site.salvage;
  world.card = site;
  world.cardTimer = 5;
  world.log.push(`CHARTED ${site.name}  +${site.data} DATA  +${site.salvage} SALVAGE`);
  world.log.push(`Hint — ${site.hint}`);
  if (world.log.length > 40) world.log = world.log.slice(-40);
  audio.discoveryChord();
  if (world.charted.size >= TOTAL_SITES) {
    endMission(world, 'complete', 'SURVEY COMPLETE');
  }
}

function endMission(world, reason, title) {
  world.mode = 'report';
  world.endReason = reason;
  world.endTitle = title;
  world.scan = null;
  world.card = null;
}

export function missionRank(world) {
  if (world.endReason !== 'complete') return 'Mission ended early';
  if (world.data >= 600) return 'Rank: MASTER SURVEYOR';
  if (world.data >= 480) return 'Rank: SENIOR SURVEYOR';
  if (world.data >= 380) return 'Rank: SURVEYOR';
  return 'Rank: ROOKIE SURVEYOR';
}

export function updateWorld(world, dt, thrust, audio) {
  // thrust: {x, y} unit vector, or null. Returns nothing; mutates world.
  const ship = world.ship;
  world.elapsed += dt;
  world.hitCooldown = Math.max(0, world.hitCooldown - dt);
  world.flash = Math.max(0, world.flash - dt * 2);
  world.messageTimer = Math.max(0, world.messageTimer - dt);
  if (world.cardTimer > 0) world.cardTimer -= dt;
  if (world.cardTimer <= 0) world.card = null;

  const thrusting = !!thrust && world.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    ship.vx += thrust.x * THRUST_ACCEL * dt;
    ship.vy += thrust.y * THRUST_ACCEL * dt;
    world.fuel = Math.max(0, world.fuel - FUEL_THRUST_PER_SEC * dt);
    ship.angle = Math.atan2(thrust.y, thrust.x);
  } else if (Math.hypot(ship.vx, ship.vy) > 24) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }
  const dragF = Math.exp(-DRAG * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x = Math.min(WORLD_W - 40, Math.max(40, ship.x + ship.vx * dt));
  ship.y = Math.min(WORLD_H - 40, Math.max(40, ship.y + ship.vy * dt));
  if (ship.x <= 40 || ship.x >= WORLD_W - 40) ship.vx *= -0.4;
  if (ship.y <= 40 || ship.y >= WORLD_H - 40) ship.vy *= -0.4;

  // Scan progress
  if (world.scan) {
    const site = world.scan.site;
    if (!siteInScanRange(world, site)) {
      world.scan = null;
      world.message = 'Scan broken — you drifted out of range.';
      world.messageTimer = 2.5;
    } else {
      world.scan.progress += dt / SCAN_TIME;
      if (world.scan.progress >= 1) finishScan(world, audio);
    }
  }

  // Star heat
  const starD = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
  if (starD < STAR.heatRadius) {
    world.hull = Math.max(0, world.hull - 5 * dt);
    world.flash = Math.max(world.flash, 0.35);
    if (world.hull <= 0) endMission(world, 'burned', 'LOST TO THE STAR');
  }

  // Belt rock collisions
  if (world.hitCooldown <= 0 && world.mode === 'play') {
    for (const rock of world.sector.rocks) {
      const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (d < rock.r + SHIP_RADIUS) {
        world.hull = Math.max(0, world.hull - BELT_HIT_DAMAGE);
        world.hitCooldown = BELT_HIT_COOLDOWN;
        world.flash = 0.7;
        audio.hitThud();
        const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
        ship.vx += Math.cos(push) * 90;
        ship.vy += Math.sin(push) * 90;
        world.log.push(`Hull strike in the belt — ${BELT_HIT_DAMAGE} hull lost.`);
        if (world.hull <= 0) endMission(world, 'wrecked', 'HULL LOST IN THE BELT');
        break;
      }
    }
  }

  // Stations: refuel + repair
  world.refuelActive = false;
  for (const st of STATIONS) {
    const d = Math.hypot(st.x - ship.x, st.y - ship.y);
    if (d <= STATION_RANGE) {
      world.refuelActive = true;
      if (world.fuel < FUEL_MAX || world.hull < HULL_MAX) {
        const before = world.fuel;
        world.fuel = Math.min(FUEL_MAX, world.fuel + STATION_REFUEL_PER_SEC * dt);
        world.hull = Math.min(HULL_MAX, world.hull + STATION_REPAIR_PER_SEC * dt);
        if (Math.floor(world.fuel) !== Math.floor(before)) audio.refuelBlip();
      }
    }
  }

  // Gas-giant ring scooping at Varn
  world.scoopActive = false;
  const varn = SURVEY_SITES[2];
  const varnD = Math.hypot(varn.x - ship.x, varn.y - ship.y);
  if (varnD > varn.radius && varnD <= varn.radius + SCOOP_RANGE) {
    world.scoopActive = true;
    world.fuel = Math.min(FUEL_MAX, world.fuel + SCOOP_PER_SEC * dt);
  }

  // Adrift: out of fuel, far from help
  if (world.fuel <= 0 && !world.refuelActive && !world.scoopActive) {
    world.driftTimer += dt;
    if (world.driftTimer > DRIFT_END_SECONDS) endMission(world, 'adrift', 'ADRIFT — OUT OF FUEL');
  } else {
    world.driftTimer = 0;
  }

  // Camera follows the ship
  world.camera.x += (ship.x - world.camera.x) * Math.min(1, dt * 5);
  world.camera.y += (ship.y - world.camera.y) * Math.min(1, dt * 5);
}

// Autopilot: steer the real ship toward a goal point with the real physics.
// Returns a thrust vector. Used only by screenshot staging.
export function autopilotThrust(world, goalX, goalY) {
  const ship = world.ship;
  const dx = goalX - ship.x;
  const dy = goalY - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 12) return null;
  const wantSpeed = Math.min(MAX_SPEED * 0.85, 60 + dist * 0.55);
  const wantVx = (dx / dist) * wantSpeed;
  const wantVy = (dy / dist) * wantSpeed;
  const ax = (wantVx - ship.vx) * 2.2;
  const ay = (wantVy - ship.vy) * 2.2;
  const mag = Math.hypot(ax, ay);
  if (mag < 18) return null;
  return { x: ax / mag, y: ay / mag };
}

export function autopilotGoal(world) {
  const ship = world.ship;
  if (world.fuel < 30) {
    const { station } = nearestStation(world, ship.x, ship.y);
    return { x: station.x, y: station.y, kind: 'station' };
  }
  const { site } = nearestUncharted(world, ship.x, ship.y);
  if (!site) return null;
  // Aim for a point just inside the scan ring, on the near side.
  const dx = site.x - ship.x;
  const dy = site.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const standOff = Math.max(0, site.radius + 55);
  return {
    x: site.x - (dx / dist) * standOff,
    y: site.y - (dy / dist) * standOff,
    kind: 'site',
    site,
  };
}

// Run the real rules forward in fixed steps. Stops when stopWhen(world) is true.
export function runAutopilot(world, audio, stopWhen, maxSteps = 9000) {
  const dt = 1 / 60;
  const silent = { scanPing() {}, discoveryChord() {}, hitThud() {}, refuelBlip() {}, setThrust() {} };
  const snd = audio || silent;
  for (let i = 0; i < maxSteps; i += 1) {
    if (world.mode === 'report') break;
    if (stopWhen(world)) break;
    const goal = autopilotGoal(world);
    if (!goal) break;
    const goalSite = goal.site;
    if (goalSite && siteInScanRange(world, goalSite) && !world.charted.has(goalSite.id) && !world.scan) {
      startScan(world, snd);
    }
    const thrust = autopilotThrust(world, goal.x, goal.y);
    updateWorld(world, dt, thrust, snd);
    // Nudge out of the star's heat if the autopilot wanders too close.
    const starD = Math.hypot(world.ship.x - STAR.x, world.ship.y - STAR.y);
    if (starD < STAR.heatRadius + 60) {
      world.ship.x += ((world.ship.x - STAR.x) / (starD || 1)) * 4;
      world.ship.y += ((world.ship.y - STAR.y) / (starD || 1)) * 4;
    }
  }
  return world;
}
