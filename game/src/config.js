// config.js — every number that defines the Veyr sector: its size, its bodies,
// the ship, the economy and the mission clock. One place to tune the game.
export const WORLD = {
  width: 3600,
  height: 2400,
  starX: 1800,
  starY: 1200,
  starRadius: 96,
  missionSeconds: 600, // 10:00 on the clock; chart everything before it runs out
  seed: 20261204,
};

export const SHIP = {
  radius: 14,
  thrustAccel: 150, // px / s^2 while the main engine burns
  turnRate: 3.4, // rad / s
  brakeAccel: 190, // px / s^2 while braking
  maxSpeed: 430,
  fuelBurnThrust: 1.35, // fuel per second of main-engine burn
  fuelBurnBrake: 0.7,
  hullMax: 100,
  fuelMax: 100,
};

export const SCAN = {
  range: 300, // px from a body's centre: close enough to hold a scan
  rate: 0.55, // progress per second at point-blank range
  farRate: 0.22, // progress per second at the edge of range
  dockRange: 150, // px from the station to dock
  dockSpeed: 55, // must be slower than this to dock
};

// The survey targets. Seven planets orbit the star; three anomalies hide in the
// dark between them. Chart all ten and the sector is yours.
export const PLANETS = [
  { id: 'thessa', name: 'THESSA', kind: 'Ice world', orbit: 300, angle: 0.6, speed: 0.011, radius: 34, base: '#9fd8ef', dark: '#3d6f8e', detail: 'craters', data: 25, grant: 30, blurb: 'Frozen methane seas. Ice cores read 4 billion years old.' },
  { id: 'kargul', name: 'KARGUL', kind: 'Volcanic world', orbit: 500, angle: 2.4, speed: 0.0085, radius: 42, base: '#e8632c', dark: '#5e1f08', detail: 'lava', data: 25, grant: 30, blurb: 'Eruption plumes reach orbit. The crust is still cooling.' },
  { id: 'mirell', name: 'MIRELL', kind: 'Ocean world', orbit: 740, angle: 4.4, speed: 0.0068, radius: 46, base: '#2f8fd0', dark: '#0d3d63', detail: 'clouds', data: 25, grant: 30, blurb: 'One ocean, no land. Something glows 9 km down.' },
  { id: 'ostra', name: 'OSTRA', kind: 'Desert ruin', orbit: 1000, angle: 1.5, speed: 0.0054, radius: 38, base: '#d9a45b', dark: '#6e4a1c', detail: 'ruins', data: 25, grant: 30, blurb: 'Buried streets under the dunes. Not ours. Not anyone\u2019s.' },
  { id: 'veyr', name: 'VEYR PRIME', kind: 'Gas giant', orbit: 1280, angle: 3.6, speed: 0.0042, radius: 80, base: '#c98f4e', dark: '#6b4423', detail: 'bands', data: 25, grant: 30, blurb: 'A storm wider than Thessa has raged here for centuries.' },
  { id: 'halcyon', name: 'HALCYON', kind: 'Ringed world', orbit: 1540, angle: 5.5, speed: 0.0034, radius: 52, base: '#b7c4d6', dark: '#4c5a70', detail: 'rings', data: 25, grant: 30, blurb: 'Its rings are shattered moon. The shards still sing.' },
  { id: 'nyx', name: 'NYX', kind: 'Rogue moon', orbit: 1720, angle: 0.2, speed: 0.0028, radius: 26, base: '#7d7a9e', dark: '#2c2a44', detail: 'craters', data: 25, grant: 30, blurb: 'It should not be here. Its orbit says it arrived.' },
];

export const ANOMALIES = [
  { id: 'meridian', name: 'SS MERIDIAN', kind: 'Derelict', x: 420, y: 900, radius: 18, data: 40, grant: 60, blurb: 'Derelict colony ship, crew manifest intact, crew absent.' },
  { id: 'beacon', name: 'OLD BEACON', kind: 'Signal', x: 2980, y: 1900, radius: 16, data: 40, grant: 60, blurb: 'A beacon older than the sector charts, still counting down.' },
  { id: 'comet', name: 'COMET K-77', kind: 'Comet', x: 2850, y: 420, radius: 20, data: 40, grant: 60, blurb: 'A comet with a metal heart. It ticks.' },
];

export const STATION = {
  id: 'haven',
  name: 'HAVEN RING',
  kind: 'Home station',
  orbit: 380,
  angle: 3.9,
  speed: 0.0095,
  radius: 30,
};

export const ECONOMY = {
  startCredits: 40,
  refuelRate: 2, // fuel per credit
  repairRate: 2, // hull per credit
  dataValue: 1, // credits per data sold at the station
};

export const ASTEROIDS = {
  beltRadii: [620, 1140],
  beltWidth: 130,
  countPerBelt: 34,
  minRadius: 9,
  maxRadius: 26,
  damage: 14, // hull lost per hit
  bounce: 0.55,
};

export const VIEW = {
  width: 1280,
  height: 720,
  mapZoom: 0.21, // zoomed-out chart view
};
