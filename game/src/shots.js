// Screenshot scenes (?shot=cover|cockpit|mail|landing): each stages the real
// world and flies it with a simple autopilot, so frames are genuine renders.
import { PADS, RINGS, STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';
import { bearingTo, wrapAngle } from './world.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function autopilot(state, tx, ty, talt, targetSpeed = 116) {
  const rel = wrapAngle(bearingTo(state, { x: tx, y: ty }) - state.heading);
  return {
    roll: clamp(rel * 1.6, -1, 1),
    pitch: clamp((talt - state.alt) / 320, -0.8, 0.8),
    throttle: clamp((targetSpeed - state.speed) / 26, -1, 1),
    drop: false,
  };
}

function fly(world, seconds, steer) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) world.step(STEP, steer(world.state));
}

export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  if (name === 'cockpit') {
    // Banked over Coral Fan, ring 3 ahead, instruments filling the frame.
    Object.assign(s, { x: 650, y: -160, alt: 850, heading: 2.18, speed: 118, throttle: 0.66, ring: 2, score: 500, camera: 'cockpit' });
    fly(world, 1.3, (st) => autopilot(st, RINGS[2].x, RINGS[2].y, RINGS[2].alt));
    s.message = 'Through ring 2 of 8! +250'; s.messageT = 4;
  } else if (name === 'mail') {
    // Mission 2: parcel under canopy, drop zone painted on Turtle Cay.
    Object.assign(s, {
      mission: 1, ring: 8, ringsFlown: 8, score: 2500, parcels: 5,
      x: -3380, y: 720, alt: 790, heading: 0.06, speed: 104, throttle: 0.55,
    });
    s.falling.push({ x: -3120, y: 120, alt: 600, vx: 4, vy: -52, valt: -26 });
    fly(world, 1.2, (st) => autopilot(st, PADS[0].x, PADS[0].y, 760, 104));
    s.message = 'Parcel away! Lead the pad — wind carries it forward.'; s.messageT = 4;
  } else if (name === 'landing') {
    // Mission 3: final approach, runway filling the windscreen.
    Object.assign(s, {
      mission: 2, ring: 8, ringsFlown: 8, dropsHit: 3, padsDone: [true, true, true],
      score: 3700, fuel: 41, x: 430, y: 700, alt: 390, heading: -0.14, speed: 88, throttle: 0.34,
    });
    fly(world, 2.0, (st) => autopilot(st, 0, -2200, 240, 86));
    s.message = 'Final approach — 88 kt, runway 36 in sight.'; s.messageT = 4;
  } else {
    // Cover: chase view, ring 1 dead ahead, runway island beyond it.
    Object.assign(s, { x: -720, y: 1350, alt: 710, heading: 0.3, speed: 114, throttle: 0.64 });
    fly(world, 1.4, (st) => autopilot(st, RINGS[0].x, RINGS[0].y, RINGS[0].alt));
    s.message = ''; s.messageT = 0;
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
