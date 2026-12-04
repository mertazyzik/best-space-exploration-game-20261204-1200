// main.js — the game loop: screens, camera, input wiring and the per-frame
// step. Everything else is a module with one job; this file conducts them.
import { ECONOMY, SCAN, SHIP, VIEW, WORLD } from './config.js';
import { createWorld, stepWorld, chartPercent, surveyedCount } from './world.js';
import { createShip, stepShip, shipSpeed } from './ship.js';
import { createSurvey, stepSurvey, dockTrade, nearestScannable } from './scan.js';
import { createLog, addLog, addToast, stepLog, clockText } from './log.js';
import { createAudio } from './audio.js';
import { createInput, createEdgeKeys } from './input.js';
import { drawFrame, drawTitle, drawEnd } from './render.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || WORLD.seed);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const audio = createAudio();
const input = createInput(canvas);
const edge = createEdgeKeys(input);

function newGame() {
  const world = createWorld(seed);
  const ship = createShip(world);
  const survey = createSurvey();
  const log = createLog();
  addLog(log, 0, 'Chart all 10 sites before T-00:00.', 'info');
  addLog(log, 0, 'HAVEN RING is home. Dock slow.', 'info');
  return {
    screen: 'title',
    paused: false,
    mapView: false,
    time: 0,
    timeLeft: WORLD.missionSeconds,
    data: 0,
    credits: ECONOMY.startCredits,
    sold: 0,
    stars: 0,
    loseReason: null,
    world,
    ship,
    survey,
    log,
    camera: { x: ship.x, y: ship.y, zoom: 1 },
    lastDockMsg: 0,
  };
}

let state = newGame();
window.__game = state; // the playtest driver reads this
window.__ready = false;
window.__error = null;
window.addEventListener('error', (event) => {
  window.__error = String(event.message || event.error || 'error');
});

// Screen px -> world coords, through the current camera.
input.toWorld = (clientX, clientY) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((clientX - rect.left) / rect.width) * VIEW.width;
  const py = ((clientY - rect.top) / rect.height) * VIEW.height;
  const cam = state.camera;
  return {
    x: cam.x + (px - VIEW.width / 2) / cam.zoom,
    y: cam.y + (py - VIEW.height / 2) / cam.zoom,
  };
};

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'surveyed') {
      const b = ev.body;
      state.data += b.data;
      state.credits += b.grant;
      addLog(state.log, state.time, `✓ ${b.name} surveyed — +${b.data} DATA, +${b.grant} CR`, 'find');
      addToast(state.log, `${b.name} SURVEYED`, b.blurb, 5, state.time);
      audio.discovered();
      statusEl.textContent = `${b.name} surveyed. ${surveyedCount(state.world)} of 10 sites charted.`;
      if (surveyedCount(state.world) === 10) endGame(true);
    } else if (ev.type === 'found') {
      addLog(state.log, state.time, `? Anomaly: ${ev.body.name} (${ev.body.kind})`, 'find');
      addToast(state.log, 'ANOMALY DETECTED', `${ev.body.name} — fly close and scan it`, 4, state.time);
      audio.scanPing(0.5);
    } else if (ev.type === 'docked') {
      addLog(state.log, state.time, 'Docked at HAVEN RING.', 'info');
      addToast(state.log, 'DOCKED — HAVEN RING', 'Hold 1 refuel · 2 repair · 3 sell data · ENTER undock', 4, state.time);
      audio.docked();
    } else if (ev.type === 'hit') {
      addLog(state.log, state.time, ev.star ? 'Hull scorched by VEYR! -10 HULL' : `Asteroid strike! -${ev.damage} HULL`, 'warn');
      audio.thud();
      if (state.ship.hull <= 0) endGame(false, 'hull');
    } else if (ev.type === 'ping') {
      audio.scanPing(ev.progress);
    }
  }
}

function endGame(won, reason) {
  if (won) {
    const timeBonus = state.timeLeft > 240 ? 1 : 0;
    const hullBonus = state.ship.hull > 70 ? 1 : 0;
    state.stars = 1 + timeBonus + hullBonus;
    state.screen = 'win';
    statusEl.textContent = `Sector charted! ${state.stars} stars.`;
  } else {
    state.loseReason = reason || 'time';
    state.screen = 'lose';
    statusEl.textContent = 'Mission failed.';
  }
  state.ship.autopilot = null;
  audio.setEngine(false);
}

function undock() {
  if (!state.ship.docked) return;
  state.ship.docked = false;
  state.ship.dockCooldown = 3; // fly clear before auto-dock can catch the ship
  state.ship.x = state.world.station.x + 70;
  state.ship.y = state.world.station.y + 40;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.angle = Math.atan2(-(state.world.station.y - WORLD.starY), -(state.world.station.x - WORLD.starX));
  addLog(state.log, state.time, 'Undocked. Fly safe, surveyor.', 'info');
  audio.blip(440, 0.1, 'sine', 0.15);
}

function updateCamera(dt) {
  const cam = state.camera;
  const wantZoom = state.mapView ? VIEW.mapZoom : 1;
  cam.zoom += (wantZoom - cam.zoom) * Math.min(1, dt * 4);
  const tx = state.mapView ? WORLD.starX : state.ship.x;
  const ty = state.mapView ? WORLD.starY : state.ship.y;
  const k = Math.min(1, dt * 5);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
}

function step(dt) {
  state.time += dt;
  if (state.screen !== 'play' || state.paused) {
    // Title / end screens keep the sector alive behind them; paused freezes.
    if (state.screen !== 'play') stepWorld(state.world, dt);
    updateCamera(dt);
    stepLog(state.log, state.time);
    return;
  }
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endGame(false, 'time');
    return;
  }

  const ship = state.ship;
  const controls = {
    thrust: input.pressed('KeyW') || input.pressed('ArrowUp'),
    left: input.pressed('KeyA') || input.pressed('ArrowLeft'),
    right: input.pressed('KeyD') || input.pressed('ArrowRight'),
    brake: input.pressed('KeyS') || input.pressed('ArrowDown'),
  };
  const scanHeld = input.pressed('KeyE');
  const click = input.consumeClick();
  if (click && !ship.docked) {
    // Click a body to fly to it; click empty space to fly there.
    ship.autopilot = { x: click.x, y: click.y };
    audio.blip(660, 0.06, 'sine', 0.1);
  }
  // Any stick input cancels the autopilot.
  if (controls.thrust || controls.left || controls.right || controls.brake) {
    ship.autopilot = null;
  }

  stepWorld(state.world, dt);
  const events = [];
  stepSurvey(state.survey, state.world, ship, scanHeld, dt, state.time, events);
  if (!ship.docked) stepShip(ship, controls, dt);
  handleEvents(events);

  // Docked trading: hold 1/2/3, throttled to 6 trades a second.
  if (ship.docked) {
    const trade = {
      fuel: input.pressed('Digit1'),
      repair: input.pressed('Digit2'),
      sell: input.pressed('Digit3'),
    };
    if ((trade.fuel || trade.repair || trade.sell) && state.time - state.lastDockMsg > 0.16) {
      state.lastDockMsg = state.time;
      const msg = dockTrade(state, ship, trade.fuel, trade.repair, trade.sell);
      if (msg) {
        state.survey.dockMessage = msg;
        state.survey.dockMessageUntil = state.time + 1.2;
        audio.blip(520, 0.07, 'sine', 0.12);
      }
    }
    if (state.survey.dockMessage && state.time > state.survey.dockMessageUntil) {
      state.survey.dockMessage = '';
    }
    if (edge.down('Enter')) undock();
  }

  // Out of fuel while adrift: a rescue tug tows the ship home for 20 CR.
  if (ship.fuel <= 0 && !ship.docked && shipSpeed(ship) < 12 && state.credits >= 20) {
    state.credits -= 20;
    ship.docked = true;
    ship.x = state.world.station.x + 70;
    ship.y = state.world.station.y + 40;
    ship.vx = 0;
    ship.vy = 0;
    addLog(state.log, state.time, 'Rescue tug towed you home. -20 CR.', 'warn');
    addToast(state.log, 'RESCUED BY TUG', 'Out of fuel — towed to HAVEN RING (-20 CR)', 4, state.time);
  }
  if (ship.fuel <= 0 && !ship.docked && shipSpeed(ship) < 12 && state.credits < 20) {
    addLog(state.log, state.time, 'Adrift, out of fuel, no credits for a tow…', 'warn');
  }

  audio.setEngine(ship.thrusting && !ship.docked);
  stepLog(state.log, state.time);
  updateCamera(dt);
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;

  if (edge.down('Enter')) {
    if (state.screen === 'title') {
      state.screen = 'play';
      undock();
      statusEl.textContent = 'Mission started. Chart all 10 sites.';
    } else if (state.screen === 'win' || state.screen === 'lose') {
      state = newGame();
      window.__game = state;
      state.screen = 'play';
      undock();
    }
  }
  if (edge.down('KeyM') && state.screen === 'play') {
    state.mapView = !state.mapView;
    audio.blip(700, 0.06, 'sine', 0.1);
  }
  if (edge.down('KeyP') && state.screen === 'play') {
    state.paused = !state.paused;
  }
  if (edge.down('KeyR') && (state.screen === 'play' || state.screen === 'win' || state.screen === 'lose')) {
    const keepScreen = state.screen;
    state = newGame();
    window.__game = state;
    state.screen = keepScreen === 'play' ? 'play' : 'title';
    if (state.screen === 'play') undock();
  }
  if (edge.down('KeyN')) {
    const muted = audio.toggleMute();
    addToast(state.log, muted ? 'SOUND OFF' : 'SOUND ON', '', 1.5, state.time);
  }

  step(dt);
  edge.sync(); // one sync per frame, after every edge check has run
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'win') drawEnd(ctx, state, true);
  else if (state.screen === 'lose') drawEnd(ctx, state, false);
  else drawFrame(ctx, state, state.camera);

  if (!window.__ready) window.__ready = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
