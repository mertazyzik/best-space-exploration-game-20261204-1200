// render.js — everything the player sees: the sector, the ship, the HUD with
// its resource figures, the discovery log, the minimap and the screens.
// Drawing only; the game state lives in world.js / ship.js / scan.js.
import { SCAN, SHIP, VIEW, WORLD } from './config.js';
import { chartPercent, distance, surveyTargets } from './world.js';
import { clockText } from './log.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const MONO = '"SF Mono", "Cascadia Code", Consolas, monospace';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(8, 14, 26, 0.78)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  const inner = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (inner > 0) {
    roundRect(ctx, x + 2, y + 2, inner, h - 4, 3);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(160, 200, 240, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 4);
  ctx.stroke();
  ctx.fillStyle = '#dfe9f5';
  ctx.font = `bold 11px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
}

function drawPlanet(ctx, p, time) {
  // Orbit path.
  ctx.strokeStyle = 'rgba(140, 180, 230, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(WORLD.starX, WORLD.starY, p.orbit, 0, Math.PI * 2);
  ctx.stroke();
  // Body.
  const g = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.35, p.radius * 0.1, p.x, p.y, p.radius);
  g.addColorStop(0, p.base);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 235, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Surface detail, seeded per planet in world.js.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.clip();
  if (p.detail === 'bands') {
    for (let i = -3; i <= 3; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 220, 170, 0.20)' : 'rgba(120, 70, 30, 0.20)';
      ctx.fillRect(p.x - p.radius, p.y + i * (p.radius / 3.2) - p.radius * 0.12, p.radius * 2, p.radius * 0.24);
    }
  } else if (p.detail === 'lava') {
    ctx.strokeStyle = 'rgba(255, 190, 60, 0.75)';
    ctx.lineWidth = 2;
    for (const m of p.marks) {
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(m.a) * m.r, p.y + Math.sin(m.a) * m.r, m.size * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (p.detail === 'clouds') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    for (const m of p.marks) {
      ctx.beginPath();
      ctx.ellipse(p.x + Math.cos(m.a) * m.r, p.y + Math.sin(m.a) * m.r, m.size, m.size * 0.45, m.a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.detail === 'ruins') {
    ctx.strokeStyle = 'rgba(40, 26, 8, 0.55)';
    ctx.lineWidth = 1.5;
    for (const m of p.marks) {
      const mx = p.x + Math.cos(m.a) * m.r;
      const my = p.y + Math.sin(m.a) * m.r;
      ctx.strokeRect(mx - m.size / 2, my - m.size / 2, m.size, m.size * 0.6);
    }
  } else {
    ctx.fillStyle = 'rgba(10, 25, 45, 0.35)';
    for (const m of p.marks) {
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(m.a) * m.r, p.y + Math.sin(m.a) * m.r, m.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (p.detail === 'rings') {
    ctx.strokeStyle = 'rgba(200, 215, 235, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.radius * 1.7, p.radius * 0.45, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Surveyed checkmark ring.
  if (p.surveyed) {
    ctx.strokeStyle = '#7be495';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Label, clear of the scan rings (drawn at radius +16 / +30).
  ctx.fillStyle = p.surveyed ? '#8fe8a8' : '#dfe9f5';
  ctx.font = `bold 12px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(p.surveyed ? `✓ ${p.name}` : p.name, p.x, p.y + p.radius + 38);
  ctx.fillStyle = 'rgba(190, 210, 235, 0.75)';
  ctx.font = `11px ${MONO}`;
  ctx.fillText(p.kind, p.x, p.y + p.radius + 54);
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.invulnerable > 0 && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  // Engine flame.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 42) * 5 + Math.random() * 4;
    const fg = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    fg.addColorStop(0, 'rgba(255, 210, 90, 0.95)');
    fg.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-11 - flick, 0);
    ctx.lineTo(-11, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept survey dart, teal with a gold spine.
  ctx.fillStyle = '#2ec4b6';
  ctx.strokeStyle = '#e8f6f3';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(4, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStation(ctx, station, time) {
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = '#c8d6ea';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200, 214, 234, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
    ctx.lineTo(Math.cos(a) * station.radius, Math.sin(a) * station.radius);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#dfe9f5';
  ctx.font = `bold 12px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('HAVEN RING', station.x, station.y + station.radius + 10);
  ctx.fillStyle = 'rgba(190, 210, 235, 0.75)';
  ctx.font = `11px ${MONO}`;
  ctx.fillText('dock · refuel · sell data', station.x, station.y + station.radius + 26);
}

function drawHud(ctx, state, world, ship, survey) {
  const W = VIEW.width;
  // Top bar.
  ctx.fillStyle = 'rgba(6, 12, 24, 0.72)';
  ctx.fillRect(0, 0, W, 46);
  ctx.strokeStyle = 'rgba(140, 180, 230, 0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 46.5);
  ctx.lineTo(W, 46.5);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 15px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STARFALL SURVEY', 14, 24);
  ctx.fillStyle = 'rgba(190, 210, 235, 0.8)';
  ctx.font = `11px ${MONO}`;
  ctx.fillText('KESTREL · VEYR SECTOR', 14, 38);
  bar(ctx, 250, 10, 190, 16, ship.fuel / SHIP.fuelMax, '#f4a259', 'FUEL', `${Math.round(ship.fuel)}`);
  bar(ctx, 250, 28, 190, 14, ship.hull / SHIP.hullMax, '#e4572e', 'HULL', `${Math.round(ship.hull)}`);
  bar(ctx, 452, 10, 150, 16, chartPercent(world) / 100, '#7be495', 'CHART', `${chartPercent(world)}%`);
  ctx.fillStyle = '#dfe9f5';
  ctx.font = `bold 13px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText(`DATA ${state.data}`, 614, 18);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`◈ ${state.credits} CR`, 614, 36);
  const tLeft = state.timeLeft;
  ctx.fillStyle = tLeft < 60 ? '#ff7a6b' : '#dfe9f5';
  ctx.font = `bold 16px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`T-${clockText(tLeft)}`, W - 14, 18);
  ctx.fillStyle = 'rgba(190, 210, 235, 0.8)';
  ctx.font = `11px ${MONO}`;
  ctx.fillText(`${surveyedCount(world)} / ${surveyTargets(world).length} SITES CHARTED`, W - 14, 36);

  // Discovery log, right side.
  const logX = W - 288;
  const logY = 58;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.66)';
  roundRect(ctx, logX, logY, 274, 148, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 230, 0.25)';
  roundRect(ctx, logX, logY, 274, 148, 8);
  ctx.stroke();
  ctx.fillStyle = '#8fd0ff';
  ctx.font = `bold 12px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('— DISCOVERY LOG —', logX + 12, logY + 16);
  ctx.font = `11px ${MONO}`;
  let ly = logY + 36;
  if (state.log.entries.length === 0) {
    ctx.fillStyle = 'rgba(190, 210, 235, 0.75)';
    ctx.fillText('No surveys yet. Fly to a planet', logX + 12, ly);
    ctx.fillText('and hold E to scan it.', logX + 12, ly + 15);
  }
  for (const e of state.log.entries.slice(0, 6)) {
    ctx.fillStyle = e.kind === 'find' ? '#7be495' : e.kind === 'warn' ? '#ff9a7a' : '#dfe9f5';
    ctx.fillText(e.text, logX + 12, ly);
    ly += 15;
  }

  // Bottom hint bar.
  ctx.fillStyle = 'rgba(6, 12, 24, 0.66)';
  ctx.fillRect(0, VIEW.height - 30, W, 30);
  ctx.fillStyle = 'rgba(200, 220, 245, 0.85)';
  ctx.font = `12px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('W thrust · A/D turn · S brake · E hold to scan · CLICK set course · M map · P pause', 14, VIEW.height - 15);

  drawMinimap(ctx, state, world, ship);
}

function surveyedCount(world) {
  return surveyTargets(world).filter((t) => t.surveyed).length;
}

function drawMinimap(ctx, state, world, ship) {
  const mw = 190;
  const mh = 126;
  const mx = VIEW.width - mw - 14;
  const my = VIEW.height - mh - 42;
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.72)';
  roundRect(ctx, mx, my, mw, mh, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140, 180, 230, 0.35)';
  roundRect(ctx, mx, my, mw, mh, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(mx + WORLD.starX * sx, my + WORLD.starY * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const p of world.planets) {
    ctx.fillStyle = p.surveyed ? '#7be495' : p.base;
    ctx.beginPath();
    ctx.arc(mx + p.x * sx, my + p.y * sy, p.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of world.anomalies) {
    if (a.hidden) continue;
    ctx.fillStyle = a.surveyed ? '#7be495' : '#ff9a7a';
    ctx.beginPath();
    ctx.arc(mx + a.x * sx, my + a.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + world.station.x * sx, my + world.station.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  // Ship marker with a white ring.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(mx + ship.x * sx, my + ship.y * sy, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2ec4b6';
  ctx.beginPath();
  ctx.arc(mx + ship.x * sx, my + ship.y * sy, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 210, 235, 0.8)';
  ctx.font = `10px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR CHART', mx + 8, my + 12);
}

function drawScanUi(ctx, world, ship, survey, time) {
  const t = survey.target;
  if (!t || ship.docked) return;
  const d = distance(ship.x, ship.y, t.x, t.y) - t.radius;
  if (d > SCAN.range + 40) return;
  // Pulsing ring around the target.
  const pulse = 1 + Math.sin(time * 4) * 0.06;
  ctx.strokeStyle = survey.scanning ? '#7be495' : 'rgba(143, 208, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(t.x, t.y, (t.radius + 16) * pulse, 0, Math.PI * 2);
  ctx.stroke();
  // Progress arc, outside the pulsing ring.
  if (t.scanProgress > 0) {
    ctx.strokeStyle = '#7be495';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 30, -Math.PI / 2, -Math.PI / 2 + t.scanProgress * Math.PI * 2);
    ctx.stroke();
  }
  const label = survey.scanning
    ? `SCANNING ${t.name} — ${Math.round(t.scanProgress * 100)}%`
    : `HOLD E TO SCAN ${t.name}`;
  ctx.fillStyle = survey.scanning ? '#8fe8a8' : '#dfe9f5';
  ctx.font = `bold 13px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(label, t.x, t.y - t.radius - 60);
  if (!survey.scanning) {
    ctx.fillStyle = 'rgba(190, 210, 235, 0.8)';
    ctx.font = `11px ${MONO}`;
    ctx.fillText(t.kind, t.x, t.y - t.radius - 44);
  }
}

function drawDockPanel(ctx, state, ship, survey) {
  if (!ship.docked) return;
  const W = VIEW.width;
  const px = W / 2 - 210;
  const py = 96;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.88)';
  roundRect(ctx, px, py, 420, 132, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 1.5;
  roundRect(ctx, px, py, 420, 132, 10);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 15px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('⚓ DOCKED — HAVEN RING', W / 2, py + 24);
  ctx.fillStyle = '#dfe9f5';
  ctx.font = `12px ${MONO}`;
  ctx.fillText('1  refuel   +2 fuel / 1 CR        2  repair   +2 hull / 1 CR', W / 2, py + 52);
  ctx.fillText(`3  sell data   ${state.data} data → +${state.data} CR`, W / 2, py + 74);
  ctx.fillStyle = 'rgba(190, 210, 235, 0.85)';
  ctx.fillText('Hold the key to trade · ENTER undock and fly', W / 2, py + 98);
  if (survey.dockMessage) {
    ctx.fillStyle = '#7be495';
    ctx.font = `bold 13px ${MONO}`;
    ctx.fillText(survey.dockMessage, W / 2, py + 118);
  }
}

function drawToasts(ctx, log, now) {
  let y = 60;
  ctx.textAlign = 'center';
  for (const t of log.toasts) {
    const alpha = Math.min(1, (t.until - now) / 0.8);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = 'rgba(6, 12, 24, 0.8)';
    const w = Math.max(ctx.measureText(t.text).width, t.sub ? ctx.measureText(t.sub).width : 0) + 44;
    roundRect(ctx, VIEW.width / 2 - w / 2, y, w, t.sub ? 52 : 34, 8);
    ctx.fill();
    ctx.strokeStyle = '#7be495';
    ctx.lineWidth = 1.5;
    roundRect(ctx, VIEW.width / 2 - w / 2, y, w, t.sub ? 52 : 34, 8);
    ctx.stroke();
    ctx.fillStyle = '#8fe8a8';
    ctx.font = `bold 15px ${MONO}`;
    ctx.fillText(t.text, VIEW.width / 2, y + 18);
    if (t.sub) {
      ctx.fillStyle = '#dfe9f5';
      ctx.font = `12px ${MONO}`;
      ctx.fillText(t.sub, VIEW.width / 2, y + 40);
    }
    ctx.globalAlpha = 1;
    y += t.sub ? 62 : 44;
  }
}

function drawAutopilot(ctx, ship) {
  if (!ship.autopilot) return;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.7)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.autopilot.x, ship.autopilot.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(ship.autopilot.x, ship.autopilot.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 11px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('COURSE SET', ship.autopilot.x, ship.autopilot.y - 16);
}

/** The full frame: world in camera space, then screen-space HUD. */
export function drawFrame(ctx, state, camera) {
  const { world, ship, survey, time } = state;
  const W = VIEW.width;
  const H = VIEW.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // Parallax starfield.
  for (const layer of world.stars) {
    for (const s of layer) {
      const px = camera.x + (s.x - camera.x) * s.depth;
      const py = camera.y + (s.y - camera.y) * s.depth;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + s.twinkle);
      ctx.globalAlpha = tw * (0.35 + s.depth * 0.5);
      ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(px, py, s.size, s.size);
    }
  }
  ctx.globalAlpha = 1;

  // The star Veyr, with a breathing glow.
  const pulse = 1 + Math.sin(world.starPulse * 1.1) * 0.03;
  const glow = ctx.createRadialGradient(WORLD.starX, WORLD.starY, WORLD.starRadius * 0.4, WORLD.starX, WORLD.starY, WORLD.starRadius * 3.2 * pulse);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(WORLD.starX, WORLD.starY, WORLD.starRadius * 3.2 * pulse, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(WORLD.starX - 20, WORLD.starY - 20, 8, WORLD.starX, WORLD.starY, WORLD.starRadius);
  core.addColorStop(0, '#fff3c4');
  core.addColorStop(0.55, '#ffb347');
  core.addColorStop(1, '#e8632c');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(WORLD.starX, WORLD.starY, WORLD.starRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 13px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('VEYR', WORLD.starX, WORLD.starY + WORLD.starRadius + 16);

  // Asteroid belts.
  ctx.fillStyle = '#8b93a3';
  for (const a of world.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i += 1) {
      const ang = (i / a.verts.length) * Math.PI * 2;
      const r = a.radius * a.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 230, 245, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  for (const p of world.planets) drawPlanet(ctx, p, time);
  drawStation(ctx, world.station, time);

  // Anomalies: a faint pulsing diamond until found, a marker after.
  for (const a of world.anomalies) {
    if (a.hidden) {
      const tw = 0.35 + 0.3 * Math.sin(time * 2.4 + a.x);
      ctx.globalAlpha = tw;
      ctx.strokeStyle = '#ff9a7a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 14);
      ctx.lineTo(a.x + 14, a.y);
      ctx.lineTo(a.x, a.y + 14);
      ctx.lineTo(a.x - 14, a.y);
      ctx.closePath();
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = a.surveyed ? '#7be495' : '#ff9a7a';
      ctx.font = `bold 13px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(a.surveyed ? `✓ ${a.name}` : `? ${a.name}`, a.x, a.y - 26);
      ctx.fillStyle = 'rgba(190, 210, 235, 0.75)';
      ctx.font = `11px ${MONO}`;
      ctx.fillText(a.kind, a.x, a.y - 12);
      ctx.strokeStyle = a.surveyed ? '#7be495' : '#ff9a7a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawAutopilot(ctx, ship);
  drawShip(ctx, ship, time); // docked on the title screen, flying in play
  drawScanUi(ctx, world, ship, survey, time);
  ctx.restore();

  // Screen-space UI.
  if (state.screen === 'play') {
    drawHud(ctx, state, world, ship, survey);
    drawDockPanel(ctx, state, ship, survey);
    drawToasts(ctx, state.log, state.time);
    if (state.paused) {
      ctx.fillStyle = 'rgba(4, 6, 13, 0.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#dfe9f5';
      ctx.font = `bold 34px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, H / 2 - 8);
      ctx.font = `15px ${MONO}`;
      ctx.fillText('P to resume · R to restart the mission', W / 2, H / 2 + 26);
    }
  }
}

export function drawTitle(ctx, state) {
  const { world, ship, time } = state;
  // The title's own backdrop camera: the station sits near the top edge,
  // clear of the text block, with the star glowing behind it.
  const backdrop = { x: ship.x, y: ship.y + 340, zoom: 1 };
  drawFrame(ctx, { ...state, screen: 'title' }, backdrop);
  const W = VIEW.width;
  const H = VIEW.height;
  ctx.fillStyle = 'rgba(4, 6, 13, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('STARFALL SURVEY', W / 2, 168);
  ctx.fillStyle = '#8fd0ff';
  ctx.font = `20px ${MONO}`;
  ctx.fillText('CHART THE VEYR SECTOR · ONE SHIP · TEN SITES · TEN MINUTES', W / 2, 208);
  ctx.fillStyle = '#dfe9f5';
  ctx.font = `15px ${MONO}`;
  const lines = [
    'Pilot the survey ship KESTREL. Scan all 7 planets and 3 hidden anomalies.',
    'Fuel burns when you thrust. Dock at HAVEN RING to refuel, repair and sell data.',
    'Asteroids hurt. The star is hotter. Chart 100% before the clock runs out.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 268 + i * 26));
  ctx.fillStyle = '#dfe9f5';
  ctx.font = `bold 14px ${MONO}`;
  ctx.fillText('W thrust · A / D turn · S brake · E hold to scan · CLICK set course · M map', W / 2, 372);
  ctx.fillStyle = '#7be495';
  ctx.font = `bold 22px ${MONO}`;
  ctx.fillText('— PRESS ENTER TO LAUNCH —', W / 2, 440);
  ctx.fillStyle = 'rgba(190, 210, 235, 0.75)';
  ctx.font = `12px ${MONO}`;
  ctx.fillText('An original game made for the make.fun space exploration bounty', W / 2, H - 24);
}

export function drawEnd(ctx, state, won) {
  drawFrame(ctx, { ...state, screen: 'play' }, state.camera);
  const W = VIEW.width;
  const H = VIEW.height;
  ctx.fillStyle = 'rgba(4, 6, 13, 0.68)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  if (won) {
    ctx.fillStyle = '#7be495';
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText('SECTOR CHARTED!', W / 2, 190);
    ctx.fillStyle = '#ffd166';
    ctx.font = `bold 30px ${MONO}`;
    ctx.fillText('★'.repeat(state.stars) + '☆'.repeat(3 - state.stars), W / 2, 248);
    ctx.fillStyle = '#dfe9f5';
    ctx.font = `16px ${MONO}`;
    ctx.fillText(`All 10 sites surveyed · ${state.data} data · ${state.sold} CR earned from sales`, W / 2, 300);
    ctx.fillText(`Hull ${Math.round(state.ship.hull)}% · ${clockText(state.timeLeft)} left on the clock`, W / 2, 330);
    ctx.fillText('The Veyr sector finally has a map — and your name is on it.', W / 2, 372);
  } else {
    ctx.fillStyle = '#ff7a6b';
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText(state.loseReason === 'hull' ? 'SHIP LOST' : 'TIME UP', W / 2, 190);
    ctx.fillStyle = '#dfe9f5';
    ctx.font = `16px ${MONO}`;
    const reason = state.loseReason === 'hull'
      ? 'KESTREL broke apart in the dark. The sector keeps its secrets.'
      : 'The mission window closed with the sector still unmapped.';
    ctx.fillText(reason, W / 2, 250);
    ctx.fillText(`${chartPercent(state.world)}% charted · ${surveyedCount(state.world)} of 10 sites surveyed`, W / 2, 292);
    ctx.fillText('The charts you made are saved. Fly again and finish the map.', W / 2, 334);
  }
  ctx.fillStyle = '#7be495';
  ctx.font = `bold 20px ${MONO}`;
  ctx.fillText('— PRESS ENTER TO FLY AGAIN —', W / 2, 430);
}
