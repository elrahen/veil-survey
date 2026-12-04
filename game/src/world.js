// The game's rules and state, with no drawing and no browser in it: the skiff's
// drift, scanning, fuel and hull, refuelling, belt collisions and the mission
// end. step() advances one fixed step and returns event flags, so the caller
// can play sounds and announce without the world knowing about screens.
import { REFUEL, SCAN, SECTOR, SHIP, SOL_SECONDS, START, SURVEY_TOTAL } from './config.js';
import { addEntry, createLog, discoveryCard } from './discoveries.js';
import { createSector, nearestUnscanned } from './sector.js';

export const EVENT_SCAN = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_REFUEL = 8;

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
}

export function createWorld(random) {
  const sector = createSector(random);
  const log = createLog();
  const home = sector.stations[0];
  const state = {
    sector, log,
    ship: { x: home.x + 90, y: home.y, vx: 0, vy: 0, angle: 0, thrusting: false },
    fuel: START.fuel,
    hull: START.hull,
    data: START.data,
    salvage: START.salvage,
    elapsed: 0,
    scannedCount: 0,
    scan: null,
    card: null,
    cardTimer: 0,
    waypoint: null,
    target: null,
    ended: null,
    endReason: '',
    shake: 0,
    hitCooldown: 0,
    trail: [],
    zoom: 1,
  };

  function sol() {
    return 1 + Math.floor(state.elapsed / SOL_SECONDS);
  }

  function reset() {
    for (const target of sector.bodies) target.scanned = false;
    log.entries.length = 0;
    state.ship.x = home.x + 90;
    state.ship.y = home.y;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = 0;
    state.fuel = START.fuel;
    state.hull = START.hull;
    state.data = START.data;
    state.salvage = START.salvage;
    state.elapsed = 0;
    state.scannedCount = 0;
    state.scan = null;
    state.card = null;
    state.cardTimer = 0;
    state.waypoint = null;
    state.target = null;
    state.ended = null;
    state.endReason = '';
    state.shake = 0;
    state.hitCooldown = 0;
    state.trail.length = 0;
    state.zoom = 1;
    addEntry(log, 1, 'info', 'Departed Lantern Station. Chart the Veil: 14 sites await.');
    const first = nearestUnscanned(sector, state.ship.x, state.ship.y);
    if (first) addEntry(log, 1, 'info', `Nearest signal: ${first.name} — ${first.hint}`);
  }

  /** The body in scan range of the ship, scanned or not, nearest first. */
  function bodyInRange() {
    let best = null;
    let bestDist = Infinity;
    for (const target of sector.bodies) {
      const dist = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
      if (dist < SCAN.range + target.radius && dist < bestDist) { bestDist = dist; best = target; }
    }
    return best;
  }

  function beginScan() {
    const target = bodyInRange();
    if (!target || target.scanned || state.scan || state.ended) return false;
    if (state.fuel < SHIP.scanCost) return false;
    state.scan = { target, progress: 0 };
    return true;
  }

  function completeScan(target) {
    if (target.scanned) return;
    target.scanned = true;
    state.scannedCount += 1;
    state.data += target.dataValue;
    state.salvage += target.salvage;
    state.fuel = Math.min(100, state.fuel + target.fuel);
    const next = nearestUnscanned(sector, state.ship.x, state.ship.y);
    state.card = discoveryCard(target, next);
    state.cardTimer = 4.5;
    addEntry(log, sol(), 'find', `${target.name} surveyed (+${target.dataValue} data). ${target.note}`);
    if (next) addEntry(log, sol(), 'info', `Next signal: ${next.name} — ${next.hint}`);
    if (state.scannedCount >= SURVEY_TOTAL) {
      state.ended = 'charted';
      state.endReason = 'Every site in the Veil is charted. The Charter will sing about this one.';
    }
  }

  /** Place the ship beside a body and complete its scan through the real path. Used only by the screenshot staging. */
  function stageScan(target) {
    if (target.scanned) return;
    state.scan = null;
    state.ship.x = target.x - target.radius - 90;
    state.ship.y = target.y;
    state.ship.vx = 0;
    state.ship.vy = 0;
    completeScan(target);
  }

  function step(dt, thrust, scanPressed) {
    let events = 0;
    if (state.ended) return events;
    state.elapsed += dt;
    if (state.cardTimer > 0) {
      state.cardTimer -= dt;
      if (state.cardTimer <= 0) state.card = null;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
    if (state.hitCooldown > 0) state.hitCooldown -= dt;

    const ship = state.ship;
    const thrusting = (thrust.x !== 0 || thrust.y !== 0) && state.fuel > 0;
    ship.thrusting = thrusting;
    if (thrusting) {
      const len = Math.hypot(thrust.x, thrust.y);
      ship.vx += (thrust.x / len) * SHIP.thrust * dt;
      ship.vy += (thrust.y / len) * SHIP.thrust * dt;
      ship.angle = Math.atan2(thrust.y, thrust.x);
      state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
    } else if (Math.hypot(ship.vx, ship.vy) > 4) {
      ship.angle = Math.atan2(ship.vy, ship.vx);
    }
    // Veyra's pull: gentle, and only felt close in.
    const dx = sector.star.x - ship.x;
    const dy = sector.star.y - ship.y;
    const starDist = Math.hypot(dx, dy);
    if (starDist > sector.star.radius && starDist < 1100) {
      const pull = sector.star.gravity / (starDist * starDist);
      ship.vx += (dx / starDist) * pull * dt * 60;
      ship.vy += (dy / starDist) * pull * dt * 60;
    }
    // Drag: drift decays slowly, so thrust and drift are both visible.
    ship.vx -= ship.vx * SHIP.drag * dt;
    ship.vy -= ship.vy * SHIP.drag * dt;
    clampSpeed(ship);
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(20, Math.min(SECTOR.width - 20, ship.x));
    ship.y = Math.max(20, Math.min(SECTOR.height - 20, ship.y));

    state.trail.push({ x: ship.x, y: ship.y, life: 0.55 });
    if (state.trail.length > 26) state.trail.shift();
    for (const dot of state.trail) dot.life -= dt;
    while (state.trail.length > 0 && state.trail[0].life <= 0) state.trail.shift();

    // Refuel beside a station, or scooping inside Brumal's rings.
    let refuelling = false;
    for (const station of sector.stations) {
      if (Math.hypot(station.x - ship.x, station.y - ship.y) < station.radius + 150) {
        if (state.fuel < 100) {
          state.fuel = Math.min(100, state.fuel + REFUEL.station * dt);
          refuelling = true;
        }
        if (state.hull < 100) state.hull = Math.min(100, state.hull + 4 * dt);
      }
    }
    const brumal = sector.bodies.find((b) => b.id === 'brumal');
    if (brumal && Math.hypot(brumal.x - ship.x, brumal.y - ship.y) < brumal.radius + 120 && state.fuel < 100) {
      state.fuel = Math.min(100, state.fuel + REFUEL.scoop * dt);
      refuelling = true;
    }
    if (refuelling) events |= EVENT_REFUEL;

    // Belt rocks: a hit costs hull, bounces the skiff and shakes the view.
    if (state.hitCooldown <= 0) {
      for (const belt of sector.belts) {
        for (const rock of belt.rocks) {
          const dist = Math.hypot(rock.x - ship.x, rock.y - ship.y);
          if (dist < rock.radius + 12) {
            state.hull = Math.max(0, state.hull - 9);
            ship.vx = -ship.vx * 0.55;
            ship.vy = -ship.vy * 0.55;
            state.shake = 1;
            state.hitCooldown = 1.1;
            addEntry(log, sol(), 'warn', `Rock strike in the belt — hull ${Math.round(state.hull)}%.`);
            events |= EVENT_HIT;
            break;
          }
        }
        if (events & EVENT_HIT) break;
      }
    }

    // Scanning: hold position in range and the scan fills; leaving range cancels it.
    if (scanPressed) beginScan();
    if (state.scan) {
      const target = state.scan.target;
      const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
      if (dist > SCAN.range + target.radius) {
        state.scan = null;
      } else {
        state.scan.progress += dt / SCAN.seconds;
        if (state.scan.progress >= 1) {
          state.scan = null;
          state.fuel = Math.max(0, state.fuel - SHIP.scanCost);
          completeScan(target);
          events |= EVENT_SCAN;
        }
      }
    }

    if (state.hull <= 0) {
      state.ended = 'lost';
      state.endReason = 'The hull gave out among the rocks. The Veil keeps its secrets — this time.';
      events |= EVENT_OVER;
    } else if (state.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 6) {
      let nearHelp = false;
      for (const station of sector.stations) {
        if (Math.hypot(station.x - ship.x, station.y - ship.y) < station.radius + 150) nearHelp = true;
      }
      if (!nearHelp && state.scannedCount < SURVEY_TOTAL) {
        state.ended = 'stranded';
        state.endReason = 'Out of fuel, adrift between the stars. A rescue skiff is on its way.';
        events |= EVENT_OVER;
      }
    }
    return events;
  }

  reset();
  return { state, sector, reset, step, beginScan, bodyInRange, stageScan, sol, nearestUnscanned: () => nearestUnscanned(sector, state.ship.x, state.ship.y) };
}
