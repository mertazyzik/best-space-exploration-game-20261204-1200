// world.js — builds the sector and steps it: planets on their orbits, the
// station, drifting asteroids, the star's slow pulse. No rendering here.
import { ANOMALIES, ASTEROIDS, PLANETS, STATION, WORLD } from './config.js';
import { mulberry32, range } from './rng.js';

export function createWorld(seed) {
  const rng = mulberry32(seed ?? WORLD.seed);
  const planets = PLANETS.map((def) => ({
    ...def,
    angle: def.angle,
    x: WORLD.starX + Math.cos(def.angle) * def.orbit,
    y: WORLD.starY + Math.sin(def.angle) * def.orbit,
    surveyed: false,
    scanProgress: 0,
    // Seeded surface marks, so every planet keeps its own face.
    marks: Array.from({ length: def.detail === 'bands' ? 0 : 7 }, () => ({
      a: rng() * Math.PI * 2,
      r: range(rng, 0.1, 0.72) * def.radius,
      size: range(rng, 0.12, 0.3) * def.radius,
    })),
  }));
  const anomalies = ANOMALIES.map((def) => ({
    ...def,
    surveyed: false,
    scanProgress: 0,
    hidden: true, // not on the map until found by a scan or a fly-by
  }));
  const station = {
    ...STATION,
    x: WORLD.starX + Math.cos(STATION.angle) * STATION.orbit,
    y: WORLD.starY + Math.sin(STATION.angle) * STATION.orbit,
  };
  const asteroids = [];
  for (const belt of ASTEROIDS.beltRadii) {
    for (let i = 0; i < ASTEROIDS.countPerBelt; i += 1) {
      const a = rng() * Math.PI * 2;
      const r = belt + range(rng, -ASTEROIDS.beltWidth / 2, ASTEROIDS.beltWidth / 2);
      const spin = range(rng, -0.6, 0.6);
      const verts = [];
      const n = 7 + Math.floor(rng() * 3);
      for (let v = 0; v < n; v += 1) verts.push(range(rng, 0.7, 1.15));
      asteroids.push({
        x: WORLD.starX + Math.cos(a) * r,
        y: WORLD.starY + Math.sin(a) * r,
        radius: range(rng, ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
        vx: Math.cos(a + Math.PI / 2) * range(rng, 4, 10),
        vy: Math.sin(a + Math.PI / 2) * range(rng, 4, 10),
        rot: rng() * Math.PI * 2,
        spin,
        verts,
      });
    }
  }
  // Three parallax star layers, fixed to the world so the camera drift reads.
  const stars = [0, 1, 2].map((layer) => {
    const count = 90 - layer * 20;
    return Array.from({ length: count }, () => ({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      size: range(rng, 0.6, 1.4 + (2 - layer) * 0.5),
      twinkle: rng() * Math.PI * 2,
      depth: 0.25 + layer * 0.25,
    }));
  });
  return {
    time: 0,
    planets,
    anomalies,
    station,
    asteroids,
    stars,
    starPulse: 0,
  };
}

/** Advance orbits, the station and the asteroid drift by dt seconds. */
export function stepWorld(world, dt) {
  world.time += dt;
  world.starPulse += dt;
  for (const p of world.planets) {
    p.angle += p.speed * dt;
    p.x = WORLD.starX + Math.cos(p.angle) * p.orbit;
    p.y = WORLD.starY + Math.sin(p.angle) * p.orbit;
  }
  const s = world.station;
  s.angle += s.speed * dt;
  s.x = WORLD.starX + Math.cos(s.angle) * s.orbit;
  s.y = WORLD.starY + Math.sin(s.angle) * s.orbit;
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    // Keep asteroids inside the sector: wrap around the far edge.
    if (a.x < -60) a.x += WORLD.width + 120;
    if (a.x > WORLD.width + 60) a.x -= WORLD.width + 120;
    if (a.y < -60) a.y += WORLD.height + 120;
    if (a.y > WORLD.height + 60) a.y -= WORLD.height + 120;
  }
}

/** Every surveyable body, planets first, then anomalies. */
export function surveyTargets(world) {
  return [...world.planets, ...world.anomalies];
}

export function surveyedCount(world) {
  return surveyTargets(world).filter((t) => t.surveyed).length;
}

export function chartPercent(world) {
  return Math.round((surveyedCount(world) / surveyTargets(world).length) * 100);
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
