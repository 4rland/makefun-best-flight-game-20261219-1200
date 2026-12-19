// Flight model and sortie rules: throttle/speed/stall, banked turns, ring
// checks, parcel drops with gravity, fuel and hull, landing judgement.
import { ISLANDS, MISSIONS, PADS, PLANE, RINGS, RUNWAY, START } from './config.js';

export const EVENT_RING = 1;
export const EVENT_DROP_HIT = 2;
export const EVENT_DROP_MISS = 4;
export const EVENT_MISSION = 8;
export const EVENT_CRASH = 16;
export const EVENT_WIN = 32;
export const EVENT_WARN = 64;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// heading 0 = north (-y), clockwise positive (east = +x)
export const headingVector = (h) => ({ x: Math.sin(h), y: -Math.cos(h) });
export function bearingTo(from, to) {
  return Math.atan2(to.x - from.x, -(to.y - from.y));
}
export const dist2d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createWorld(seed = 1) {
  const state = {};
  function reset() {
    Object.assign(state, {
      seed, t: 0,
      x: START.x, y: START.y, alt: START.alt, heading: START.heading,
      speed: START.speed, throttle: START.throttle,
      roll: 0, pitch: 0, vspeed: 0,
      fuel: 100, hull: 100, score: 0,
      mission: 0, ring: 0, padsDone: [false, false, false], parcels: 6,
      falling: [], message: '', messageT: 0,
      stall: false, warning: '', over: false, won: false, landed: false,
      ringsFlown: 0, dropsHit: 0, bestLanding: '',
      camera: 'chase', shake: 0,
    });
  }
  reset();

  function say(text) { state.message = text; state.messageT = 4; }

  function target() {
    if (state.mission === 0) return RINGS[state.ring] ?? null;
    if (state.mission === 1) {
      const i = state.padsDone.findIndex((d) => !d);
      return i < 0 ? null : PADS[i];
    }
    return { x: RUNWAY.x, y: (RUNWAY.yNear + RUNWAY.yFar) / 2, alt: 0 };
  }

  function dropParcel() {
    if (state.parcels <= 0 || state.over) return 0;
    state.parcels -= 1;
    const v = headingVector(state.heading);
    const groundSpeed = state.speed * 1.15; // world units/s
    state.falling.push({
      x: state.x, y: state.y, alt: state.alt,
      vx: v.x * groundSpeed, vy: v.y * groundSpeed, valt: state.vspeed,
    });
    say(`Parcel away! ${state.parcels} left in the hold.`);
    return 0;
  }

  function advanceMission(events) {
    state.mission += 1;
    state.score += 500;
    if (state.mission < MISSIONS.length) say(`${MISSIONS[state.mission].title} — ${MISSIONS[state.mission].brief}`);
    return events | EVENT_MISSION;
  }

  function crash(reason) {
    state.over = true; state.won = false; state.shake = 1;
    say(reason);
    return EVENT_CRASH;
  }

  // input: {roll:-1..1, pitch:-1..1, throttle:-1..1, drop:bool}
  function step(dt, input) {
    if (state.over) return 0;
    let events = 0;
    state.t += dt;
    if (state.messageT > 0) state.messageT -= dt;
    state.shake = Math.max(0, state.shake - dt * 2);

    // --- controls answer at every speed, but authority fades near the stall
    const authority = clamp((state.speed - 30) / 60, 0.25, 1);
    const targetRoll = clamp(input.roll, -1, 1) * 0.95;
    state.roll += (targetRoll - state.roll) * Math.min(1, dt * 5);
    const targetPitch = clamp(input.pitch, -1, 1);
    state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 4);
    state.throttle = clamp(state.throttle + input.throttle * dt * 0.55, 0, 1);
    if (state.fuel <= 0) state.throttle = 0;

    // --- energy: throttle pushes, climbing and turning bleed speed
    const thrust = state.throttle * 46;
    const drag = (state.speed - 40) * 0.34 + Math.abs(state.roll) * 7;
    state.speed = clamp(state.speed + (thrust - drag - state.pitch * 13) * dt, 0, PLANE.maxSpeed);
    state.stall = state.speed < PLANE.stallSpeed;
    if (state.stall) state.pitch = Math.max(state.pitch - dt * 1.6, -1);

    // --- banked turn + climb
    state.heading = wrapAngle(state.heading + Math.sin(state.roll) * PLANE.turnRate * authority * dt * (118 / Math.max(60, state.speed)));
    const lift = clamp((state.speed - PLANE.stallSpeed) / 40, 0, 1.15);
    state.vspeed = state.pitch * PLANE.climbRate * lift * authority - (state.stall ? 34 : 0);
    state.alt += state.vspeed * dt;
    if (state.alt > PLANE.ceilingFt) { state.alt = PLANE.ceilingFt; state.vspeed = Math.min(state.vspeed, 0); }

    const v = headingVector(state.heading);
    const groundSpeed = state.speed * 1.15;
    state.x += v.x * groundSpeed * dt;
    state.y += v.y * groundSpeed * dt;
    state.x = clamp(state.x, -9000, 9000);
    state.y = clamp(state.y, -9000, 9000);

    // --- fuel: a sortie is a decision, not a screensaver
    state.fuel = Math.max(0, state.fuel - state.throttle * PLANE.fuelBurn * dt - 0.02 * dt);
    state.warning = state.stall ? 'STALL — nose down, add throttle!'
      : state.fuel < 18 ? 'LOW FUEL — head home soon'
      : state.alt < 160 && state.vspeed < -14 ? 'SINK RATE!' : '';
    if (state.warning) events |= EVENT_WARN;

    if (input.drop) events |= dropParcel();

    // --- falling parcels
    for (const p of state.falling) {
      p.valt -= 55 * dt;
      p.alt += p.valt * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - dt * 0.25); p.vy *= (1 - dt * 0.25);
      if (p.alt <= 0 && !p.done) {
        p.done = true;
        let hit = -1;
        PADS.forEach((pad, i) => { if (!state.padsDone[i] && dist2d(p, pad) < pad.r) hit = i; });
        if (hit >= 0) {
          state.padsDone[hit] = true; state.dropsHit += 1; state.score += 400;
          say(`Direct hit — mail delivered to ${PADS[hit].name}! +400`);
          events |= EVENT_DROP_HIT;
          if (state.mission === 1 && state.padsDone.every(Boolean)) events = advanceMission(events);
        } else {
          say('Splash! The parcel missed the pad.');
          events |= EVENT_DROP_MISS;
        }
      }
    }
    state.falling = state.falling.filter((p) => !p.done);

    // --- ring course
    if (state.mission === 0) {
      const ring = RINGS[state.ring];
      if (ring && dist2d(state, ring) < 300 && Math.abs(state.alt - ring.alt) < 230) {
        state.ring += 1; state.ringsFlown += 1; state.score += 250;
        say(state.ring >= RINGS.length ? 'Ring course complete! +250' : `Through ring ${state.ring} of ${RINGS.length}! +250`);
        events |= EVENT_RING;
        if (state.ring >= RINGS.length) events = advanceMission(events);
      }
    }

    // --- ground contact: runway landing, water/terrain crash, or a scrape
    // (floats kiss the surface a few feet up; over the runway, ground
    // effect settles her from 12 ft so a gentle flare still lands)
    const overRunway = Math.abs(state.x - RUNWAY.x) < RUNWAY.width
      && state.y < RUNWAY.yNear + 300 && state.y > RUNWAY.yFar - 300;
    if ((state.alt <= 4 || (overRunway && state.alt <= 12)) && state.vspeed <= 2) {
      const onRunway = overRunway;
      const aligned = Math.abs(wrapAngle(state.heading - RUNWAY.heading)) < 0.35
        || Math.abs(wrapAngle(state.heading - RUNWAY.heading - Math.PI)) < 0.35;
      if (onRunway && aligned && state.speed < 102 && state.vspeed > -20) {
        state.alt = 0; state.landed = true; state.over = true;
        const gentle = state.vspeed > -7 && state.speed < 82;
        state.bestLanding = gentle ? 'Silk-smooth touchdown' : 'Firm but safe touchdown';
        if (state.mission >= 2) {
          state.won = true;
          state.score += 800 + Math.round(state.fuel) * 5 + Math.round(state.hull) * 3;
          say(`${state.bestLanding} on Postmark Isle. Sortie complete!`);
          events |= EVENT_WIN;
        } else {
          state.won = false;
          say('You landed early — the postmaster wants the full sortie flown!');
          events |= EVENT_CRASH;
        }
      } else if (onRunway) {
        events |= crash(state.speed >= 98 ? 'Too fast — you ran off the runway into the lagoon!' : 'Hard arrival — the floats dug in and flipped her.');
      } else {
        const overIsland = ISLANDS.some((i) => dist2d(state, i) < i.r * 0.8);
        events |= crash(overIsland ? 'Into the palms! The mail is scattered over the island.' : 'Ditched in the lagoon — the mail is soggy.');
      }
    }
    return events;
  }

  return { state, reset, step, target, say };
}
