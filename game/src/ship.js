// ship.js — the survey ship Kestrel: Newtonian thrust, turning, braking and
// the click-to-fly autopilot. Physics only; drawing lives in render.js.
import { SHIP, WORLD } from './config.js';

export function createShip(world) {
  // Start parked beside Haven Ring, nose pointing away from the star.
  const s = world.station;
  return {
    x: s.x + 70,
    y: s.y + 40,
    vx: 0,
    vy: 0,
    angle: Math.atan2(-(s.y - WORLD.starY), -(s.x - WORLD.starX)),
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    braking: false,
    autopilot: null, // { x, y } world target, or null
    docked: true,
    dockCooldown: 0, // seconds after undocking during which auto-dock is off
    invulnerable: 0, // seconds of grace after a collision
  };
}

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
}

/** One physics step. `controls` is { thrust, left, right, brake } booleans. */
export function stepShip(ship, controls, dt) {
  ship.thrusting = false;
  ship.braking = false;
  if (ship.docked) return;

  // Autopilot steers toward its target and brakes on approach; the pilot can
  // grab the stick any time, which cancels it.
  let thrust = controls.thrust;
  let left = controls.left;
  let right = controls.right;
  let brake = controls.brake;
  if (ship.autopilot) {
    const dx = ship.autopilot.x - ship.x;
    const dy = ship.autopilot.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist < 26 && speed < 30) {
      ship.autopilot = null;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 0.12) {
        if (diff > 0) right = true;
        else left = true;
      }
      // Brake when the stopping distance is about the distance left.
      const stopDist = (speed * speed) / (2 * SHIP.brakeAccel) + 30;
      if (dist < stopDist && speed > 40) brake = true;
      else if (Math.abs(diff) < 0.6 && dist > 40) thrust = true;
    }
  }

  if (left) ship.angle -= SHIP.turnRate * dt;
  if (right) ship.angle += SHIP.turnRate * dt;

  if (thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurnThrust * dt);
    ship.thrusting = true;
  }
  if (brake && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const nx = ship.vx / speed;
      const ny = ship.vy / speed;
      const dec = Math.min(speed, SHIP.brakeAccel * dt);
      ship.vx -= nx * dec;
      ship.vy -= ny * dec;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurnBrake * dt);
      ship.braking = true;
    }
  }

  // A whisper of drag, so drift settles instead of lasting forever.
  ship.vx *= 1 - 0.012 * dt;
  ship.vy *= 1 - 0.012 * dt;
  clampSpeed(ship);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector edge is a soft wall: bounce back, gently.
  const m = 40;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - m) { ship.x = WORLD.width - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - m) { ship.y = WORLD.height - m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  if (ship.dockCooldown > 0) ship.dockCooldown -= dt;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
