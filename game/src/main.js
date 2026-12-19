// Coral Post Flight — boot, fixed-step loop, screens, sound hooks.
import { STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import {
  SCREEN_OVER, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_TITLE,
  drawOver, drawPause, drawTitle, drawWorld,
} from './render.js';
import {
  EVENT_CRASH, EVENT_DROP_HIT, EVENT_DROP_MISS, EVENT_MISSION,
  EVENT_RING, EVENT_WIN, createWorld,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const world = createWorld(seed);
const audio = createAudio();
let screen = SCREEN_TITLE;
let best = Number(localStorage.getItem('coral-post-best') ?? 0) || 0;

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, world);
  screen = staged.screen;
}

function startSortie() {
  world.reset();
  screen = SCREEN_PLAY;
  world.say('Take-off! Ring 1 is dead ahead, over the lagoon.');
  status.textContent = 'Sortie started. Mission 1: fly through 8 coral rings.';
}
function finishSortie() {
  screen = SCREEN_OVER;
  if (world.state.score > best) {
    best = world.state.score;
    localStorage.setItem('coral-post-best', String(best));
  }
  status.textContent = world.state.message;
}

const input = createInput(canvas, {
  onConfirm() {
    audio.ensure();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startSortie();
  },
  onPause() {
    if (screen === SCREEN_PLAY) screen = SCREEN_PAUSE;
    else if (screen === SCREEN_PAUSE) screen = SCREEN_PLAY;
  },
  onCamera() {
    world.state.camera = world.state.camera === 'cockpit' ? 'chase' : 'cockpit';
  },
  onMute() { audio.toggleMute(); },
  onRestart() { if (screen === SCREEN_PLAY || screen === SCREEN_OVER) startSortie(); },
});

function handleEvents(events) {
  if (events & EVENT_RING) audio.ring();
  if (events & EVENT_DROP_HIT) audio.dropHit();
  if (events & EVENT_DROP_MISS) audio.dropMiss();
  if (events & EVENT_MISSION) audio.mission();
  if (events & EVENT_CRASH) { audio.crash(); finishSortie(); }
  if (events & EVENT_WIN) { audio.touchdown(); audio.mission(); finishSortie(); }
}

let last = performance.now();
let acc = 0;
let warnAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (screen === SCREEN_PLAY && !shot) {
    acc += dt;
    const controls = input.read();
    let first = true;
    while (acc >= STEP) {
      // a queued parcel drop fires on the first sub-step only
      const events = world.step(STEP, first ? controls : { ...controls, drop: false });
      first = false;
      handleEvents(events);
      acc -= STEP;
      if (screen !== SCREEN_PLAY) { acc = 0; break; }
    }
    if (world.state.warning && now - warnAt > 900) { audio.warn(); warnAt = now; }
  } else if (screen === SCREEN_TITLE && !shot) {
    // gentle attract flight behind the title
    world.step(STEP, { roll: Math.sin(now / 2600) * 0.35, pitch: 0.05, throttle: 0, drop: false });
    if (world.state.over || world.state.alt < 300) world.reset();
  }
  audio.update(world.state, screen === SCREEN_PLAY);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world.state, world, best);
  else if (screen === SCREEN_PAUSE) drawPause(ctx, world.state, world);
  else if (screen === SCREEN_OVER) drawOver(ctx, world.state, world, best);
  else drawWorld(ctx, world.state, world);
}
requestAnimationFrame(frame);
