// Coral Post Flight — world layout: a bright midday archipelago, one runway
// island, a ring course over the lagoon, and three mail-drop pads.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const PLANE = {
  stallSpeed: 52,        // knots: below this the nose drops
  cruiseSpeed: 118,
  maxSpeed: 168,
  ceilingFt: 4200,
  turnRate: 0.62,        // rad/s at full bank
  climbRate: 26,         // ft/s at full pitch and cruise
  fuelBurn: 0.24,        // %/s at full throttle — a full sortie uses ~55%
};

export const ISLANDS = [
  { name: 'Postmark Isle', x: 0, y: -2600, r: 1280, hue: '#2e9e5b', sand: '#f2d492', runway: true },
  { name: 'Turtle Cay', x: -3400, y: -800, r: 950, hue: '#35a86b', sand: '#f6dd9e' },
  { name: 'Coral Fan', x: 3300, y: -1400, r: 1100, hue: '#2b9455', sand: '#eed28a' },
  { name: 'Palm Sisters', x: -2200, y: 2400, r: 820, hue: '#3cb371', sand: '#f8e3a8' },
  { name: 'Lighthouse Rock', x: 2600, y: 2200, r: 700, hue: '#27894e', sand: '#e8cc82', lighthouse: true },
  { name: 'Kite Atoll', x: 200, y: 4600, r: 1250, hue: '#31a363', sand: '#f4da96' },
  { name: 'Shellbank', x: -5200, y: 3200, r: 900, hue: '#2e9e5b', sand: '#f2d492' },
  { name: 'Mango Point', x: 5400, y: 600, r: 980, hue: '#35a86b', sand: '#f6dd9e' },
];

// The runway on Postmark Isle runs north (heading 000) at x = 0.
export const RUNWAY = { x: 0, yNear: -1500, yFar: -3700, width: 265, heading: 0 };

// Ring course: eight floating rings arcing over the lagoon, flown in order.
export const RINGS = [
  { x: 0, y: -900, alt: 620 },
  { x: 900, y: -100, alt: 760 },
  { x: 1900, y: 800, alt: 900 },
  { x: 2100, y: 1900, alt: 820 },
  { x: 1100, y: 2800, alt: 980 },
  { x: -300, y: 3300, alt: 860 },
  { x: -1600, y: 2600, alt: 740 },
  { x: -1900, y: 1200, alt: 640 },
];

// Mail pads: drop a parcel (SPACE) so it lands inside the painted circle.
export const PADS = [
  { name: 'Turtle Cay dock', x: -3400, y: -800, r: 420 },
  { name: 'Lighthouse Rock', x: 2600, y: 2200, r: 420 },
  { name: 'Kite Atoll village', x: 200, y: 4600, r: 460 },
];

export const MISSIONS = [
  { id: 'rings', title: 'MISSION 1 · RING COURSE', brief: 'Fly through all 8 coral rings in order. Follow the amber arrow.' },
  { id: 'mail', title: 'MISSION 2 · MAIL DROP', brief: 'Drop a parcel on each painted pad — SPACE to release, lead the target!' },
  { id: 'land', title: 'MISSION 3 · BRING HER HOME', brief: 'Land on the Postmark Isle runway: under 95 kt, gentle sink, lined up north.' },
];

// heading is radians, 0 = north (-y), clockwise. Start south of the rings,
// flying north toward ring 1 with the runway island beyond it.
export const START = { x: 0, y: 500, alt: 640, heading: 0, speed: 112, throttle: 0.62 };
