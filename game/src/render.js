// Rendering: pseudo-3D chase/cockpit view over a turquoise lagoon.
// Everything the brief demands is always on screen: aircraft in frame,
// lit instruments, terrain, runway/ring ahead, ALT · SPD · HDG on the HUD.
import { ISLANDS, MISSIONS, PADS, RINGS, RUNWAY, VIEW } from './config.js';
import { bearingTo, dist2d, headingVector, wrapAngle } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

const W = VIEW.width, H = VIEW.height;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Project a world point into screen space. Returns null behind the camera.
function project(state, wx, wy, walt) {
  const dx = wx - state.x, dy = wy - state.y;
  const f = headingVector(state.heading);
  const depth = dx * f.x + dy * f.y;            // ahead distance
  const side = dx * -f.y + dy * f.x;            // right-positive... check sign below
  if (depth < 60) return null;
  const focal = 760;
  const horizon = H * 0.46 + state.pitch * 90;
  return {
    x: W / 2 + (side / depth) * focal,
    y: horizon + ((state.alt - walt) / depth) * focal * 0.62,
    depth, scale: focal / depth,
  };
}

function skyAndSea(ctx, state) {
  const horizon = H * 0.46 + state.pitch * 90;
  ctx.save();
  ctx.translate(W / 2, horizon);
  ctx.rotate(-state.roll * 0.55);
  ctx.translate(-W / 2, -horizon);
  const sky = ctx.createLinearGradient(0, -200, 0, horizon);
  sky.addColorStop(0, '#2f9be8'); sky.addColorStop(0.65, '#7fd0f2'); sky.addColorStop(1, '#dff6fb');
  ctx.fillStyle = sky; ctx.fillRect(-500, -500, W + 1000, horizon + 500);
  // sun with a warm halo, fixed to the north-west sky
  const sunBearing = wrapAngle(-0.7 - state.heading);
  const sunX = W / 2 + Math.sin(sunBearing) * 900;
  if (Math.cos(sunBearing) > 0) {
    const halo = ctx.createRadialGradient(sunX, 105, 8, sunX, 105, 190);
    halo.addColorStop(0, 'rgba(255,244,190,0.95)'); halo.addColorStop(0.25, 'rgba(255,230,150,0.45)'); halo.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = halo; ctx.fillRect(sunX - 200, -90, 400, 400);
    ctx.fillStyle = '#fff6cf'; ctx.beginPath(); ctx.arc(sunX, 105, 42, 0, 7); ctx.fill();
  }
  // sea
  const sea = ctx.createLinearGradient(0, horizon, 0, H + 300);
  sea.addColorStop(0, '#37c8c0'); sea.addColorStop(0.35, '#17a8b8'); sea.addColorStop(1, '#0b7f9e');
  ctx.fillStyle = sea; ctx.fillRect(-500, horizon, W + 1000, H - horizon + 500);
  // moving wave streaks give speed over the water
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const seed = i * 137.5;
    const rel = ((seed + state.t * state.speed * 2.2) % 2600);
    const yy = horizon + 14 + (rel / 2600) ** 2 * (H - horizon);
    const xx = ((seed * 7.3 - state.x * 0.4) % (W + 300)) - 150;
    const len = 14 + (rel / 2600) * 90;
    ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + len, yy); ctx.stroke();
  }
  ctx.restore();
  return horizon;
}

function clouds(ctx, state) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 14; i++) {
    const wx = ((i * 1733) % 12000) - 6000;
    const wy = ((i * 2917) % 12000) - 6000;
    const p = project(state, wx, wy, 1500 + (i % 4) * 260);
    if (!p || p.depth > 9000) continue;
    const s = clamp(p.scale * 340, 8, 190);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, s, s * 0.32, 0, 0, 7);
    ctx.ellipse(p.x - s * 0.55, p.y + s * 0.12, s * 0.62, s * 0.24, 0, 0, 7);
    ctx.ellipse(p.x + s * 0.55, p.y + s * 0.1, s * 0.66, s * 0.26, 0, 0, 7);
    ctx.fill();
  }
}

function island(ctx, state, isl) {
  const p = project(state, isl.x, isl.y, 0);
  if (!p || p.depth > 11000) return;
  const rx = isl.r * p.scale, ry = rx * 0.30;
  if (rx < 4) return;
  // reef shallows, sand rim, green heart
  ctx.fillStyle = 'rgba(140,240,220,0.55)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 1.22, ry * 1.25, 0, 0, 7); ctx.fill();
  ctx.fillStyle = isl.sand;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.fill();
  ctx.fillStyle = isl.hue;
  ctx.beginPath(); ctx.ellipse(p.x, p.y - ry * 0.18, rx * 0.82, ry * 0.78, 0, 0, 7); ctx.fill();
  // palm / tree blobs, deterministic per island
  if (rx > 60) {
    for (let i = 0; i < 26; i++) {
      const a = (i * 2.399) % (Math.PI * 2);
      const rr = 0.25 + ((i * 37) % 60) / 100;
      const tx = p.x + Math.cos(a) * rx * 0.72 * rr * 1.4;
      const ty = p.y - ry * 0.18 + Math.sin(a) * ry * 0.6 * rr;
      const ts = clamp(rx * 0.055, 3, 26);
      ctx.fillStyle = i % 3 ? '#1f7a44' : '#46b96e';
      ctx.beginPath(); ctx.arc(tx, ty, ts, 0, 7); ctx.fill();
    }
  }
  if (isl.lighthouse && rx > 40) {
    const lh = clamp(rx * 0.34, 14, 120);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x - lh * 0.09, p.y - lh, lh * 0.18, lh);
    ctx.fillStyle = '#e8483f';
    ctx.fillRect(p.x - lh * 0.09, p.y - lh * 0.72, lh * 0.18, lh * 0.18);
    ctx.fillRect(p.x - lh * 0.09, p.y - lh * 0.36, lh * 0.18, lh * 0.18);
    ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(p.x, p.y - lh - 4, lh * 0.1, 0, 7); ctx.fill();
  }
  if (rx > 130) {
    ctx.font = `700 ${clamp(rx * 0.07, 13, 24)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,60,50,0.85)';
    ctx.fillText(isl.name.toUpperCase(), p.x, p.y + ry + 24);
  }
}

function runway(ctx, state) {
  const nearL = project(state, RUNWAY.x - RUNWAY.width, RUNWAY.yNear, 0);
  const nearR = project(state, RUNWAY.x + RUNWAY.width, RUNWAY.yNear, 0);
  const farL = project(state, RUNWAY.x - RUNWAY.width, RUNWAY.yFar, 0);
  const farR = project(state, RUNWAY.x + RUNWAY.width, RUNWAY.yFar, 0);
  if (!nearL || !nearR || !farL || !farR) return;
  ctx.fillStyle = '#3d4652';
  ctx.beginPath();
  ctx.moveTo(nearL.x, nearL.y); ctx.lineTo(nearR.x, nearR.y);
  ctx.lineTo(farR.x, farR.y); ctx.lineTo(farL.x, farL.y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(nearL.x, nearL.y); ctx.lineTo(farL.x, farL.y);
  ctx.moveTo(nearR.x, nearR.y); ctx.lineTo(farR.x, farR.y); ctx.stroke();
  // centreline dashes + threshold bars
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = clamp(nearL.scale * 14, 2, 9);
  ctx.setLineDash([26, 22]);
  const nc = project(state, RUNWAY.x, RUNWAY.yNear, 0);
  const fc = project(state, RUNWAY.x, RUNWAY.yFar, 0);
  ctx.beginPath(); ctx.moveTo(nc.x, nc.y); ctx.lineTo(fc.x, fc.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  for (let i = -2; i <= 2; i++) {
    const a = project(state, RUNWAY.x + i * 62, RUNWAY.yNear - 90, 0);
    const b = project(state, RUNWAY.x + i * 62, RUNWAY.yNear - 330, 0);
    if (a && b) ctx.fillRect(a.x - 4, b.y, 8, Math.max(3, a.y - b.y));
  }
  // windsock + hangar + post office with a coral roof
  const hangar = project(state, 520, -2100, 0);
  if (hangar && hangar.depth < 7000) {
    const s = clamp(hangar.scale * 330, 6, 190);
    ctx.fillStyle = '#f7f3e8'; ctx.fillRect(hangar.x - s / 2, hangar.y - s * 0.42, s, s * 0.42);
    ctx.fillStyle = '#e8483f';
    ctx.beginPath(); ctx.moveTo(hangar.x - s * 0.58, hangar.y - s * 0.42);
    ctx.lineTo(hangar.x, hangar.y - s * 0.72); ctx.lineTo(hangar.x + s * 0.58, hangar.y - s * 0.42); ctx.closePath(); ctx.fill();
    if (s > 70) {
      ctx.fillStyle = '#173a4d'; ctx.font = `800 ${s * 0.13}px system-ui`; ctx.textAlign = 'center';
      ctx.fillText('CORAL POST', hangar.x, hangar.y - s * 0.16);
    }
  }
}

function ring(ctx, state, r, index, active) {
  const p = project(state, r.x, r.y, r.alt);
  if (!p || p.depth > 9000) return;
  const rad = clamp(300 * p.scale, 6, active ? 300 : 170);
  if (p.x < -rad || p.x > W + rad) return;
  ctx.save();
  ctx.lineWidth = clamp(rad * 0.14, 3, 30);
  ctx.strokeStyle = active ? '#ffb020' : 'rgba(255,176,32,0.4)';
  ctx.shadowColor = active ? 'rgba(255,176,32,0.8)' : 'transparent';
  ctx.shadowBlur = active ? 26 : 0;
  ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, 7); ctx.stroke();
  ctx.strokeStyle = active ? '#fff3d6' : 'rgba(255,243,214,0.4)';
  ctx.lineWidth = clamp(rad * 0.05, 1.5, 9);
  ctx.beginPath(); ctx.arc(p.x, p.y, rad * 0.86, 0, 7); ctx.stroke();
  ctx.restore();
  if (active && rad > 26) {
    ctx.fillStyle = '#173a4d';
    ctx.font = `800 ${clamp(rad * 0.34, 15, 44)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.fillText(`RING ${index + 1}`, p.x, p.y - rad - 14);
  }
}

function pad(ctx, state, padObj, done, active) {
  const p = project(state, padObj.x, padObj.y, 0);
  if (!p || p.depth > 9000) return;
  const rx = padObj.r * p.scale, ry = rx * 0.3;
  if (rx < 5) return;
  ctx.fillStyle = done ? 'rgba(70,220,130,0.75)' : 'rgba(255,90,80,0.8)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = clamp(rx * 0.05, 2, 10);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 0.72, ry * 0.72, 0, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * 0.34, ry * 0.34, 0, 0, 7); ctx.stroke();
  if (active && rx > 40) {
    ctx.fillStyle = '#173a4d'; ctx.font = `800 ${clamp(rx * 0.16, 14, 30)}px system-ui`; ctx.textAlign = 'center';
    ctx.fillText(`✉ DROP ZONE · ${padObj.name.toUpperCase()}`, p.x, p.y - ry - 16);
  }
}

// The aircraft, drawn large in chase view: coral-striped seaplane with
// spinning prop, floats, mail sacks visible in the open cargo door.
function plane(ctx, state) {
  const cx = W / 2, cy = H * 0.585 + Math.sin(state.t * 2.1) * 4 - state.pitch * 26;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll * 0.72);
  const s = 0.9;
  // tail fin + horizontal stabiliser
  ctx.fillStyle = '#e8483f';
  ctx.beginPath(); ctx.moveTo(-14 * s, -58 * s); ctx.lineTo(6 * s, -118 * s); ctx.lineTo(30 * s, -112 * s); ctx.lineTo(26 * s, -52 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = `800 ${17 * s}px system-ui`; ctx.textAlign = 'center';
  ctx.fillText('✉', 8 * s, -82 * s);
  ctx.fillStyle = '#f4f7f5';
  ctx.beginPath(); ctx.moveTo(-118 * s, -34 * s); ctx.lineTo(118 * s, -34 * s); ctx.lineTo(96 * s, -14 * s); ctx.lineTo(-96 * s, -14 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8483f'; ctx.fillRect(-118 * s, -38 * s, 236 * s, 7 * s);
  // main wing (high wing, coral tips)
  const wingY = -46 * s;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(-300 * s, wingY + 16 * s); ctx.lineTo(-70 * s, wingY - 14 * s);
  ctx.lineTo(70 * s, wingY - 14 * s); ctx.lineTo(300 * s, wingY + 16 * s);
  ctx.lineTo(286 * s, wingY + 38 * s); ctx.lineTo(-286 * s, wingY + 38 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff7a59';
  ctx.beginPath(); ctx.moveTo(-300 * s, wingY + 16 * s); ctx.lineTo(-212 * s, wingY + 2 * s); ctx.lineTo(-206 * s, wingY + 36 * s); ctx.lineTo(-286 * s, wingY + 38 * s); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(300 * s, wingY + 16 * s); ctx.lineTo(212 * s, wingY + 2 * s); ctx.lineTo(206 * s, wingY + 36 * s); ctx.lineTo(286 * s, wingY + 38 * s); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(23,58,77,0.25)'; ctx.lineWidth = 2;
  for (const gx of [-180, -110, 110, 180]) { ctx.beginPath(); ctx.moveTo(gx * s, wingY - 2 * s); ctx.lineTo(gx * s, wingY + 34 * s); ctx.stroke(); }
  // fuselage
  const body = ctx.createLinearGradient(0, -70 * s, 0, 90 * s);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.55, '#eef6f4'); body.addColorStop(1, '#cfe4e2');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 8 * s, 62 * s, 92 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff7a59'; ctx.fillRect(-62 * s, 34 * s, 124 * s, 15 * s);
  ctx.fillStyle = '#173a4d'; ctx.font = `800 ${16 * s}px system-ui`;
  ctx.fillText('CORAL POST', 0, 68 * s);
  // canopy with pilot silhouette + lit glare
  ctx.fillStyle = '#1d5f7a';
  ctx.beginPath(); ctx.ellipse(0, -38 * s, 40 * s, 34 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(0, -34 * s, 13 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8483f'; ctx.beginPath(); ctx.arc(0, -40 * s, 14 * s, Math.PI, 0); ctx.fill();
  ctx.fillStyle = 'rgba(190,240,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-16 * s, -50 * s, 15 * s, 8 * s, -0.6, 0, 7); ctx.fill();
  // open cargo door with mail sacks
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(38 * s, 6 * s, 30 * s, 34 * s);
  ctx.fillStyle = '#f2d492';
  ctx.beginPath(); ctx.ellipse(50 * s, 22 * s, 12 * s, 14 * s, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(62 * s, 30 * s, 10 * s, 11 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#173a4d'; ctx.font = `800 ${11 * s}px system-ui`; ctx.fillText('✉', 50 * s, 27 * s);
  // struts + floats
  ctx.strokeStyle = '#5b7a86'; ctx.lineWidth = 6 * s;
  for (const dir of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(dir * 34 * s, 58 * s); ctx.lineTo(dir * 88 * s, 118 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dir * 20 * s, 20 * s); ctx.lineTo(dir * 92 * s, 116 * s); ctx.stroke();
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.ellipse(dir * 92 * s, 128 * s, 66 * s, 17 * s, dir * 0.05, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8483f'; ctx.fillRect(dir * 92 * s - 66 * s, 120 * s, 132 * s, 6 * s);
  }
  // propeller blur disc at the nose (top of frame side)
  ctx.fillStyle = 'rgba(240,250,255,0.28)';
  ctx.beginPath(); ctx.ellipse(0, -84 * s, 96 * s, 15 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(23,58,77,0.5)'; ctx.lineWidth = 5 * s;
  const pa = state.t * 46;
  ctx.beginPath();
  ctx.moveTo(Math.cos(pa) * 92 * s, -84 * s + Math.sin(pa) * 13 * s);
  ctx.lineTo(-Math.cos(pa) * 92 * s, -84 * s - Math.sin(pa) * 13 * s); ctx.stroke();
  ctx.fillStyle = '#173a4d'; ctx.beginPath(); ctx.arc(0, -84 * s, 10 * s, 0, 7); ctx.fill();
  ctx.restore();
}

// Cockpit frame for camera C: dashboard, yoke, pillars — instruments lit.
function cockpitFrame(ctx, state) {
  ctx.fillStyle = '#22303a';
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.62); ctx.quadraticCurveTo(W / 2, H * 0.5, W, H * 0.62);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e404c'; ctx.fillRect(0, H * 0.78, W, H * 0.22);
  // pillars
  ctx.fillStyle = '#1a262f';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(120, 0); ctx.lineTo(215, H * 0.66); ctx.lineTo(0, H * 0.72); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 120, 0); ctx.lineTo(W - 215, H * 0.66); ctx.lineTo(W, H * 0.72); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, 46);
  // yoke
  ctx.save(); ctx.translate(W * 0.64, H * 0.815); ctx.rotate(state.roll * 0.8);
  ctx.strokeStyle = '#10181e'; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.arc(0, 0, 68, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 84); ctx.stroke();
  ctx.fillStyle = '#e8483f'; ctx.beginPath(); ctx.arc(0, 6, 21, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '800 19px system-ui'; ctx.textAlign = 'center'; ctx.fillText('✉', 0, 13);
  ctx.restore();
  // throttle quadrant
  const tx = W * 0.83, ty = H * 0.79;
  ctx.fillStyle = '#16222a'; ctx.fillRect(tx - 30, ty - 95, 60, 150);
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(tx, ty + 42); ctx.lineTo(tx, ty - 78); ctx.stroke();
  const leverY = ty + 42 - state.throttle * 118;
  ctx.fillStyle = '#e8483f'; ctx.beginPath(); ctx.arc(tx, leverY, 19, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '800 15px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('THROTTLE', tx, ty + 76);
}

function dial(ctx, x, y, r, label, value, unit, frac, color) {
  ctx.fillStyle = '#10181e'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r - 2, 0, 7); ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = '#cfe8ef'; ctx.lineWidth = i % 5 ? 2 : 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12));
    ctx.lineTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4)); ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(na) * (r - 16), y + Math.sin(na) * (r - 16)); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
  ctx.font = `800 ${Math.round(r * 0.34)}px system-ui`; ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.fillText(value, x, y + r * 0.52);
  ctx.font = `700 ${Math.round(r * 0.24)}px system-ui`; ctx.fillStyle = '#ffd94d';
  ctx.fillText(`${label} ${unit}`, x, y - r * 0.42);
}

function instruments(ctx, state) {
  const baseY = H - 86;
  // lit instrument strip across the bottom in chase view too
  if (state.camera !== 'cockpit') {
    ctx.fillStyle = 'rgba(16,32,42,0.88)';
    ctx.beginPath(); ctx.roundRect(18, H - 168, 560, 150, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,77,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  }
  const hdgDeg = ((state.heading * 180 / Math.PI) % 360 + 360) % 360;
  const ox = state.camera === 'cockpit' ? 170 : 108;
  dial(ctx, ox, baseY, 62, 'ALT', String(Math.round(state.alt)), 'FT', state.alt / 4200, '#7fe3ff');
  dial(ctx, ox + 150, baseY, 62, 'SPD', String(Math.round(state.speed)), 'KT', state.speed / 180, '#ffb020');
  dial(ctx, ox + 300, baseY, 62, 'HDG', String(Math.round(hdgDeg)).padStart(3, '0') + '°', '', hdgDeg / 360, '#8dff9a');
  // artificial horizon
  const hx = ox + 450, hy = baseY;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, 62, 0, 7); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-state.roll);
  ctx.fillStyle = '#3fa9e0'; ctx.fillRect(-90, -90 + state.pitch * 26, 180, 90);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-90, state.pitch * 26, 180, 90);
  ctx.fillStyle = '#fff'; ctx.fillRect(-90, state.pitch * 26 - 2, 180, 4);
  ctx.restore();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx, hy, 62, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(hx - 34, hy); ctx.lineTo(hx - 10, hy); ctx.lineTo(hx, hy + 10); ctx.lineTo(hx + 10, hy); ctx.lineTo(hx + 34, hy); ctx.stroke();
  ctx.fillStyle = '#ffd94d'; ctx.font = '700 15px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', hx, hy - 70);
}

function hud(ctx, state, world) {
  const hdgDeg = ((state.heading * 180 / Math.PI) % 360 + 360) % 360;
  // top instrument bar: ALT · SPD · HDG big and unmissable
  ctx.fillStyle = 'rgba(10,38,52,0.82)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 290, 14, 620, 66, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(127,227,255,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  const cell = (x, label, value, color) => {
    ctx.fillStyle = '#9fd8e8'; ctx.font = '700 16px system-ui'; ctx.fillText(label, x, 38);
    ctx.fillStyle = color; ctx.font = '800 34px system-ui'; ctx.fillText(value, x, 72);
  };
  cell(W / 2 - 185, 'ALTITUDE', `${Math.round(state.alt)} FT`, '#7fe3ff');
  cell(W / 2 + 10, 'SPEED', `${Math.round(state.speed)} KT`, state.stall ? '#ff6b5e' : '#ffb020');
  cell(W / 2 + 205, 'HEADING', `${String(Math.round(hdgDeg)).padStart(3, '0')}°`, '#8dff9a');
  // mission card, top-left
  const mission = MISSIONS[Math.min(state.mission, MISSIONS.length - 1)];
  ctx.fillStyle = 'rgba(255,250,238,0.94)';
  ctx.beginPath(); ctx.roundRect(16, 14, 292, 132, 14); ctx.fill();
  ctx.strokeStyle = '#e8483f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8483f'; ctx.font = '800 17px system-ui';
  ctx.fillText(state.over ? 'SORTIE DEBRIEF' : mission.title, 32, 46);
  ctx.fillStyle = '#173a4d'; ctx.font = '600 16px system-ui';
  const progress = state.mission === 0 ? `Rings ${state.ring}/${RINGS.length}`
    : state.mission === 1 ? `Pads ${state.padsDone.filter(Boolean).length}/${PADS.length} · parcels ${state.parcels}`
    : 'Runway 36 · Postmark Isle';
  ctx.fillText(progress, 32, 74);
  ctx.font = '500 14.5px system-ui'; ctx.fillStyle = '#40606f';
  wrapText(ctx, mission.brief, 32, 98, 262, 19);
  // score + fuel + hull, top-right
  ctx.fillStyle = 'rgba(10,38,52,0.82)';
  ctx.beginPath(); ctx.roundRect(W - 308, 14, 292, 118, 14); ctx.fill();
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff'; ctx.font = '800 24px system-ui';
  ctx.fillText(`SCORE ${state.score}`, W - 288, 48);
  bar(ctx, W - 288, 62, 252, 18, state.fuel / 100, state.fuel < 18 ? '#ff6b5e' : '#ffb020', `FUEL ${Math.round(state.fuel)}%`);
  bar(ctx, W - 288, 94, 252, 18, state.hull / 100, '#8dff9a', `HULL ${Math.round(state.hull)}%`);
  // guide arrow to the current target
  const tgt = world.target();
  if (tgt && !state.over) {
    const rel = wrapAngle(bearingTo(state, tgt) - state.heading);
    const d = Math.round(dist2d(state, tgt) / 10) * 10;
    ctx.save(); ctx.translate(W / 2, 128); ctx.rotate(rel);
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(15, 14); ctx.lineTo(0, 5); ctx.lineTo(-15, 14); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#173a4d'; ctx.font = '800 17px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(`${d} m`, W / 2, 178);
  }
  if (state.warning && !state.over) {
    ctx.fillStyle = Math.floor(state.t * 3) % 2 ? '#e8483f' : '#ffb020';
    ctx.font = '800 30px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(`⚠ ${state.warning}`, W / 2, 262);
  }
  if (state.messageT > 0 && state.message) {
    ctx.fillStyle = 'rgba(10,38,52,0.85)';
    const wdt = Math.min(900, 60 + state.message.length * 10.5);
    ctx.beginPath(); ctx.roundRect(W / 2 - wdt / 2, 188, wdt, 46, 12); ctx.fill();
    ctx.fillStyle = '#fff6cf'; ctx.font = '700 21px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(state.message, W / 2, 218);
  }
  // controls strip
  ctx.fillStyle = 'rgba(10,38,52,0.72)';
  ctx.beginPath(); ctx.roundRect(W - 512, H - 56, 496, 42, 10); ctx.fill();
  ctx.fillStyle = '#dff6fb'; ctx.font = '600 14.5px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('←→ bank · ↑↓ pitch · SHIFT/CTRL throttle · SPACE drop · C camera', W - 264, H - 29);
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w * clamp(frac, 0, 1), h, 6); ctx.fill();
  ctx.fillStyle = '#0b2634'; ctx.font = '800 13px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h - 4.5);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) { ctx.fillText(line, x, yy); line = word; yy += lineHeight; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawWorld(ctx, state, world) {
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * state.shake, (Math.random() - 0.5) * 10 * state.shake);
  skyAndSea(ctx, state);
  clouds(ctx, state);
  // far-to-near islands, then runway, pads, rings
  const sorted = [...ISLANDS].sort((a, b) => dist2d(state, b) - dist2d(state, a));
  for (const isl of sorted) island(ctx, state, isl);
  runway(ctx, state);
  PADS.forEach((p, i) => pad(ctx, state, p, state.padsDone[i],
    state.mission === 1 && state.padsDone.findIndex((d) => !d) === i));
  RINGS.forEach((r, i) => { if (i >= state.ring && i <= state.ring + 1) ring(ctx, state, r, i, i === state.ring && state.mission === 0); });
  // falling parcels with little parachutes
  for (const p of state.falling) {
    const s = project(state, p.x, p.y, p.alt);
    if (!s) continue;
    const r = clamp(s.scale * 90, 4, 42);
    ctx.fillStyle = '#ff7a59';
    ctx.beginPath(); ctx.arc(s.x, s.y - r, r, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#173a4d'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.x - r, s.y - r); ctx.lineTo(s.x, s.y); ctx.moveTo(s.x + r, s.y - r); ctx.lineTo(s.x, s.y); ctx.stroke();
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(s.x - r * 0.4, s.y, r * 0.8, r * 0.7);
  }
  if (state.camera === 'cockpit') cockpitFrame(ctx, state);
  else plane(ctx, state);
  ctx.restore();
  instruments(ctx, state);
  hud(ctx, state, world);
}

export function drawTitle(ctx, state, world, best) {
  drawWorld(ctx, state, world);
  ctx.fillStyle = 'rgba(8,44,62,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb020'; ctx.font = '800 30px system-ui';
  ctx.fillText('✉  THE ARCHIPELAGO POSTAL SERVICE PRESENTS  ✉', W / 2, 150);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 96px system-ui';
  ctx.fillText('CORAL POST FLIGHT', W / 2, 248);
  ctx.fillStyle = '#dff6fb'; ctx.font = '600 26px system-ui';
  ctx.fillText('One seaplane, three missions, a lagoon full of islands waiting for their mail.', W / 2, 296);
  const lines = [
    '1 · RING COURSE — thread 8 coral rings over the lagoon',
    '2 · MAIL DROP — parachute parcels onto 3 painted pads',
    '3 · BRING HER HOME — land on the Postmark Isle runway',
    '',
    '←→ / A D bank      ↑↓ / W S pitch      SHIFT / CTRL throttle',
    'SPACE drop parcel      C cockpit / chase camera      P pause      M sound',
    'Watch your speed: stall below 52 kt. Watch the fuel gauge.',
  ];
  ctx.font = '600 23px system-ui'; ctx.fillStyle = '#fff6cf';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 356 + i * 36));
  ctx.fillStyle = '#ffb020'; ctx.font = '800 34px system-ui';
  ctx.fillText('PRESS ENTER OR CLICK TO TAKE OFF', W / 2, 356 + lines.length * 36 + 26);
  if (best > 0) { ctx.fillStyle = '#dff6fb'; ctx.font = '700 22px system-ui'; ctx.fillText(`Best sortie score: ${best}`, W / 2, 356 + lines.length * 36 + 66); }
}

export function drawOver(ctx, state, world, best) {
  drawWorld(ctx, state, world);
  ctx.fillStyle = state.won ? 'rgba(10,70,44,0.55)' : 'rgba(90,20,16,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 74px system-ui';
  ctx.fillText(state.won ? '✉ SORTIE COMPLETE!' : 'SORTIE OVER', W / 2, 210);
  ctx.font = '600 27px system-ui'; ctx.fillStyle = '#fff6cf';
  ctx.textAlign = 'left';
  wrapText(ctx, state.message, W / 2 - 420, 268, 840, 36);
  ctx.textAlign = 'center';
  const rows = [
    `Rings flown        ${state.ringsFlown} / ${RINGS.length}`,
    `Parcels delivered  ${state.dropsHit} / ${PADS.length}`,
    `Fuel remaining     ${Math.round(state.fuel)}%`,
    `Hull               ${Math.round(state.hull)}%`,
    state.bestLanding ? `Landing            ${state.bestLanding}` : '',
    `FINAL SCORE        ${state.score}${best >= state.score && best > 0 ? `   (best ${best})` : '   ★ new best!'}`,
  ].filter(Boolean);
  ctx.font = '700 28px ui-monospace, monospace'; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
  rows.forEach((row, i) => ctx.fillText(row, W / 2 - 300, 350 + i * 44));
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffb020'; ctx.font = '800 32px system-ui';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', W / 2, 350 + rows.length * 44 + 44);
}

export function drawPause(ctx, state, world) {
  drawWorld(ctx, state, world);
  ctx.fillStyle = 'rgba(8,44,62,0.6)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '900 72px system-ui';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.font = '600 26px system-ui'; ctx.fillStyle = '#dff6fb';
  ctx.fillText('P or ESC to resume · the mail can wait a moment', W / 2, H / 2 + 44);
}
