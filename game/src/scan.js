// scan.js — the survey loop: hold a scan near a body, dock at Haven Ring to
// refuel, repair and sell data, and bounce off asteroids. It returns the
// events the game loop turns into log lines, toasts and sounds.
import { ASTEROIDS, ECONOMY, SCAN, SHIP, WORLD } from './config.js';
import { distance, surveyTargets } from './world.js';
import { shipSpeed } from './ship.js';

export function createSurvey() {
  return {
    target: null, // body currently being scanned
    scanning: false,
    docked: false,
    dockMessage: '',
    dockMessageUntil: 0,
  };
}

/** Nearest surveyable body inside scan range, or null. */
export function nearestScannable(world, ship) {
  let best = null;
  let bestDist = Infinity;
  for (const t of surveyTargets(world)) {
    if (t.surveyed) continue;
    const d = distance(ship.x, ship.y, t.x, t.y) - t.radius;
    if (d < SCAN.range && d < bestDist) {
      best = t;
      bestDist = d;
    }
  }
  return best;
}

/**
 * Step scanning, docking and collisions. `events` collects plain objects the
 * caller acts on: { type: 'surveyed'|'docked'|'undocked'|'hit'|'found', ... }.
 * `scanHeld` is true while the player holds the scan key.
 */
export function stepSurvey(survey, world, ship, scanHeld, dt, now, events) {
  // Flying close to a hidden anomaly reveals it on the chart.
  for (const a of world.anomalies) {
    if (a.hidden && distance(ship.x, ship.y, a.x, a.y) < 420) {
      a.hidden = false;
      events.push({ type: 'found', body: a });
    }
  }

  // Docking: slow and close to Haven Ring (not right after undocking).
  const st = world.station;
  const dockDist = distance(ship.x, ship.y, st.x, st.y);
  const speed = shipSpeed(ship);
  if (!ship.docked && ship.dockCooldown <= 0 && dockDist < SCAN.dockRange + st.radius && speed < SCAN.dockSpeed) {
    ship.docked = true;
    ship.vx = 0;
    ship.vy = 0;
    ship.autopilot = null;
    events.push({ type: 'docked' });
  }

  if (ship.docked) {
    // Parked beside the station: refuel, repair, sell data — one credit at a time.
    const needFuel = SHIP.fuelMax - ship.fuel;
    const needHull = SHIP.hullMax - ship.hull;
    survey.docked = true;
    return;
  }
  survey.docked = false;

  // Scanning: hold the key near an unsurveyed body; closer scans faster.
  const target = nearestScannable(world, ship);
  survey.target = target;
  survey.scanning = Boolean(target && scanHeld);
  if (survey.scanning) {
    const edge = distance(ship.x, ship.y, target.x, target.y) - target.radius;
    const closeness = 1 - Math.min(1, Math.max(0, edge / SCAN.range));
    const rate = SCAN.farRate + (SCAN.rate - SCAN.farRate) * closeness;
    target.scanProgress = Math.min(1, target.scanProgress + rate * dt);
    if (target.scanProgress >= 1) {
      target.surveyed = true;
      events.push({ type: 'surveyed', body: target });
    } else if (Math.floor(target.scanProgress * 20) !== Math.floor((target.scanProgress - rate * dt) * 20)) {
      events.push({ type: 'ping', progress: target.scanProgress });
    }
  } else if (target) {
    // Progress decays slowly when the scan is dropped, never instantly.
    target.scanProgress = Math.max(0, target.scanProgress - 0.08 * dt);
  }

  // Asteroid collisions: a thud, hull damage, a bounce, brief grace.
  if (ship.invulnerable <= 0) {
    for (const a of world.asteroids) {
      const d = distance(ship.x, ship.y, a.x, a.y);
      if (d < a.radius + SHIP.radius - 2) {
        const nx = (ship.x - a.x) / (d || 1);
        const ny = (ship.y - a.y) / (d || 1);
        ship.x = a.x + nx * (a.radius + SHIP.radius);
        ship.y = a.y + ny * (a.radius + SHIP.radius);
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          ship.vx -= (1 + ASTEROIDS.bounce) * into * nx;
          ship.vy -= (1 + ASTEROIDS.bounce) * into * ny;
        }
        ship.hull = Math.max(0, ship.hull - ASTEROIDS.damage);
        ship.invulnerable = 1.2;
        events.push({ type: 'hit', damage: ASTEROIDS.damage });
        break;
      }
    }
  }

  // The star itself is hot: brushing it costs hull.
  const starD = distance(ship.x, ship.y, WORLD.starX, WORLD.starY);
  if (starD < WORLD.starRadius + SHIP.radius + 6 && ship.invulnerable <= 0) {
    ship.hull = Math.max(0, ship.hull - 10);
    ship.invulnerable = 1.2;
    const nx = (ship.x - WORLD.starX) / (starD || 1);
    const ny = (ship.y - WORLD.starY) / (starD || 1);
    ship.vx = nx * 160;
    ship.vy = ny * 160;
    events.push({ type: 'hit', damage: 10, star: true });
  }
}

/**
 * Spend credits while docked. Called once per frame with the player's intent.
 * Returns a short message for the dock panel, or '' when nothing happened.
 */
export function dockTrade(state, ship, wantFuel, wantRepair, wantSell) {
  let msg = '';
  if (wantFuel && ship.fuel < SHIP.fuelMax && state.credits >= 1) {
    const buy = Math.min(ECONOMY.refuelRate, SHIP.fuelMax - ship.fuel);
    ship.fuel += buy;
    state.credits -= 1;
    msg = `+${buy} FUEL`;
  }
  if (wantRepair && ship.hull < SHIP.hullMax && state.credits >= 1) {
    const fix = Math.min(ECONOMY.repairRate, SHIP.hullMax - ship.hull);
    ship.hull += fix;
    state.credits -= 1;
    msg = `+${fix} HULL`;
  }
  if (wantSell && state.data > 0) {
    const value = state.data * ECONOMY.dataValue;
    state.credits += value;
    state.sold += value;
    state.data = 0;
    msg = `SOLD DATA +${value} CR`;
  }
  return msg;
}
