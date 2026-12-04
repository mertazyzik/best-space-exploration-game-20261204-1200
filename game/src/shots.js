// shots.js — the staged scenes behind ?shot=cover|title|scan|map. Each scene
// starts a real game, then plays it forward with the game's own step
// functions — a small autopilot flies, a real scan completes — so every
// screenshot is a render of the game itself, and the same seed always gives
// the same frame. Loaded after main.js; it only acts when ?shot= is set.
import { WORLD } from './config.js';
import { stepWorld, surveyedCount } from './world.js';
import { stepShip } from './ship.js';
import { stepSurvey } from './scan.js';
import { addLog, addToast } from './log.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (!shot) {
  // Normal play: nothing to stage.
} else {
  const game = window.__game;
  const STEP = 1 / 60;

  function runSim(seconds, controls) {
    const steps = Math.round(seconds / STEP);
    for (let i = 0; i < steps; i += 1) {
      game.time += STEP;
      stepWorld(game.world, STEP);
      const events = [];
      stepSurvey(game.survey, game.world, game.ship, controls.scan, STEP, game.time, events);
      if (!game.ship.docked) stepShip(game.ship, controls, STEP);
      for (const ev of events) {
        if (ev.type === 'surveyed') {
          const b = ev.body;
          game.data += b.data;
          game.credits += b.grant;
          addLog(game.log, game.time, `✓ ${b.name} surveyed — +${b.data} DATA, +${b.grant} CR`, 'find');
          addToast(game.log, `${b.name} SURVEYED`, b.blurb, 5, game.time);
        } else if (ev.type === 'found') {
          addLog(game.log, game.time, `? Anomaly: ${ev.body.name} (${ev.body.kind})`, 'find');
        }
      }
      game.timeLeft = Math.max(0, game.timeLeft - STEP);
    }
  }

  function flyTo(x, y) {
    game.ship.docked = false;
    game.ship.autopilot = { x, y };
    runSim(14, { thrust: false, left: false, right: false, brake: false, scan: false });
    game.ship.autopilot = null;
  }

  function parkNear(body, dist) {
    const a = Math.atan2(body.y - WORLD.starY, body.x - WORLD.starX);
    game.ship.docked = false;
    game.ship.x = body.x + Math.cos(a + 2.2) * (body.radius + dist);
    game.ship.y = body.y + Math.sin(a + 2.2) * (body.radius + dist);
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.ship.angle = Math.atan2(body.y - game.ship.y, body.x - game.ship.x);
    runSim(0.6, { thrust: false, left: false, right: false, brake: false, scan: false });
  }

  function survey(body) {
    parkNear(body, 120);
    runSim(3.0, { thrust: false, left: false, right: false, brake: false, scan: true });
  }

  function settleCamera() {
    game.camera.x = game.ship.x;
    game.camera.y = game.ship.y;
    game.camera.zoom = 1;
  }

  if (shot === 'title') {
    // Title screen over the live sector, ship parked at Haven Ring.
    game.screen = 'title';
    game.time = 8;
    settleCamera();
  } else if (shot === 'cover') {
    // Mid-flight: two planets surveyed, Kestrel cruising past Mirell with a
    // fresh scan on the log and the HUD full.
    game.screen = 'play';
    game.ship.docked = false;
    survey(game.world.planets[0]); // THESSA
    survey(game.world.planets[1]); // KARGUL
    flyTo(game.world.planets[2].x - 260, game.world.planets[2].y - 140); // toward MIRELL
    game.timeLeft = WORLD.missionSeconds - 152;
    settleCamera();
    game.camera.x = game.ship.x;
    game.camera.y = game.ship.y;
  } else if (shot === 'scan') {
    // The discovery moment: the scan ring closing on VEYR PRIME, log already
    // holding two surveys and an anomaly find.
    game.screen = 'play';
    game.ship.docked = false;
    survey(game.world.planets[0]); // THESSA
    const beacon = game.world.anomalies[1];
    beacon.hidden = false;
    addLog(game.log, game.time, `? Anomaly: ${beacon.name} (${beacon.kind})`, 'find');
    const veyr = game.world.planets[4];
    parkNear(veyr, 130);
    runSim(1.4, { thrust: false, left: false, right: false, brake: false, scan: true });
    game.timeLeft = WORLD.missionSeconds - 301;
    settleCamera();
  } else if (shot === 'map') {
    // The chart view: zoomed out over the whole sector, five sites surveyed,
    // the route to NYX plotted.
    game.screen = 'play';
    game.ship.docked = false;
    for (const p of game.world.planets.slice(0, 4)) survey(p);
    survey(game.world.anomalies[0]); // SS MERIDIAN
    const nyx = game.world.planets[6];
    game.ship.autopilot = { x: nyx.x, y: nyx.y };
    game.mapView = true;
    game.camera.x = WORLD.starX;
    game.camera.y = WORLD.starY;
    game.camera.zoom = 0.21;
    game.timeLeft = WORLD.missionSeconds - 428;
    addLog(game.log, game.time, 'Course plotted: NYX, the rogue moon.', 'info');
  }

  // The staged frame is ready; the loop keeps drawing it.
  window.__shotReady = true;
}
