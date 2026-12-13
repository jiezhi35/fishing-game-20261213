// Scene painting: sky by the clock, harbour backdrop, pier and angler,
// and the cut-away water where the fish actually are. Pure drawing —
// every decision lives in main.js, every number in config.js.

import { VIEW } from './config.js';
import { clamp, lerp } from './random.js';
import { drawFish } from './fish.js';

const { w: W, h: H, waterY, bedY } = VIEW;

// sky palettes keyed by hour: [top, horizon, waterTop, waterDeep, sun]
const SKIES = [
  [6, '#5b7fb8', '#f6c177', '#3d7ea6', '#173f57', '#ffd9a0'],
  [9, '#6fb3e0', '#cfe9f2', '#3f96bd', '#1a5570', '#fff3c4'],
  [13, '#5aa9dd', '#d8f0f4', '#3590b8', '#17506e', '#fff8d6'],
  [17, '#6d8fc4', '#f2c98a', '#39779e', '#1b4763', '#ffdf9e'],
  [19.5, '#4a4a86', '#f08a5d', '#2e5f7e', '#14344c', '#ffb37a'],
  [21, '#1d2347', '#5a4a7a', '#1e4258', '#0b2436', '#e8ecff'],
  [22, '#141a38', '#3d3560', '#17364a', '#081c2c', '#e8ecff'],
];

function hexLerp(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',')})`;
}

export function skyAt(hour) {
  let i = 0;
  while (i < SKIES.length - 2 && hour > SKIES[i + 1][0]) i++;
  const a = SKIES[i], b = SKIES[i + 1];
  const t = clamp((hour - a[0]) / (b[0] - a[0]), 0, 1);
  return {
    top: hexLerp(a[1], b[1], t), horizon: hexLerp(a[2], b[2], t),
    waterTop: hexLerp(a[3], b[3], t), waterDeep: hexLerp(a[4], b[4], t),
    sun: hexLerp(a[5], b[5], t), dark: clamp((hour - 18.5) / 3, 0, 1),
  };
}

export function drawSky(ctx, g, t) {
  const hour = g.clock / 60;
  const sky = skyAt(hour);
  const grad = ctx.createLinearGradient(0, 0, 0, waterY);
  grad.addColorStop(0, sky.top); grad.addColorStop(1, sky.horizon);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, waterY);

  // stars fade in with the dark
  if (sky.dark > 0.05) {
    ctx.fillStyle = `rgba(255,255,255,${0.75 * sky.dark})`;
    for (let i = 0; i < 90; i++) {
      const x = (i * 167.3) % W, y = (i * 89.7) % (waterY - 90);
      const tw = 0.6 + 0.4 * Math.sin(t * 2 + i * 1.7);
      ctx.globalAlpha = sky.dark * tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // sun arcs across; moon takes the late shift
  const dayT = clamp((hour - 6) / 14, 0, 1);
  const sunX = lerp(150, 1130, dayT), sunY = waterY - 40 - Math.sin(dayT * Math.PI) * 210;
  if (hour < 20.2) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
    glow.addColorStop(0, 'rgba(255,240,190,0.85)'); glow.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = glow; ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
    ctx.fillStyle = sky.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#eef1ff';
    ctx.beginPath(); ctx.arc(1080, 82, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = sky.top;
    ctx.beginPath(); ctx.arc(1094, 74, 22, 0, Math.PI * 2); ctx.fill();
  }

  // clouds drift with the weather's wind
  const cloudN = g.weather.id === 'sun' ? 4 : 8;
  ctx.fillStyle = g.weather.id === 'rain' ? 'rgba(90,100,120,0.55)' : 'rgba(255,255,255,0.72)';
  for (let i = 0; i < cloudN; i++) {
    const speed = g.weather.id === 'wind' ? 26 : 7;
    const x = ((i * 331 + t * speed) % (W + 320)) - 160;
    const y = 42 + (i % 4) * 38;
    const s = 0.8 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(x, y, 62 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 40 * s, y + 6, 44 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 44 * s, y + 7, 40 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // far hills and the lighthouse point
  ctx.fillStyle = hexLerp('#7fa6b8', '#232c52', sky.dark);
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  ctx.quadraticCurveTo(240, waterY - 118, 520, waterY - 54);
  ctx.quadraticCurveTo(800, waterY - 130, 1280, waterY - 66);
  ctx.lineTo(W, waterY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = hexLerp('#5d8a9c', '#1a2244', sky.dark);
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  ctx.quadraticCurveTo(360, waterY - 62, 760, waterY - 30);
  ctx.quadraticCurveTo(1060, waterY - 70, 1280, waterY - 26);
  ctx.lineTo(W, waterY); ctx.closePath(); ctx.fill();

  // lighthouse on the point, beam sweeping after dark
  const lx = 1188, ly = waterY - 58;
  ctx.fillStyle = '#e8e2d4'; ctx.fillRect(lx - 9, ly - 66, 18, 66);
  ctx.fillStyle = '#c65b4a';
  ctx.fillRect(lx - 9, ly - 52, 18, 11); ctx.fillRect(lx - 9, ly - 30, 18, 11);
  ctx.fillStyle = '#33404e'; ctx.fillRect(lx - 11, ly - 78, 22, 13);
  if (sky.dark > 0.25) {
    const ang = Math.sin(t * 0.35) * 0.5 - 0.25;
    const beam = ctx.createLinearGradient(lx, ly - 72, lx - 420, ly - 72 + Math.tan(ang) * -420);
    beam.addColorStop(0, `rgba(255,240,180,${0.34 * sky.dark})`);
    beam.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 72);
    ctx.lineTo(lx - 430, ly - 108 + Math.sin(t * 0.35) * 60);
    ctx.lineTo(lx - 430, ly - 36 + Math.sin(t * 0.35) * 60);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(lx, ly - 72, 6, 0, Math.PI * 2); ctx.fill();
  }

  // gulls
  ctx.strokeStyle = `rgba(40,55,70,${0.75 - sky.dark * 0.5})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const gx = ((i * 389 + t * (14 + i * 3)) % (W + 120)) - 60;
    const gy = 78 + i * 26 + Math.sin(t * 1.3 + i * 2) * 7;
    const flap = Math.sin(t * 7 + i * 1.9) * 5;
    ctx.beginPath();
    ctx.moveTo(gx - 11, gy + flap); ctx.quadraticCurveTo(gx - 3, gy - 4, gx, gy);
    ctx.quadraticCurveTo(gx + 3, gy - 4, gx + 11, gy + flap);
    ctx.stroke();
  }
  return sky;
}

export function drawWater(ctx, g, t, sky) {
  const grad = ctx.createLinearGradient(0, waterY, 0, H);
  grad.addColorStop(0, sky.waterTop); grad.addColorStop(1, sky.waterDeep);
  ctx.fillStyle = grad; ctx.fillRect(0, waterY, W, H - waterY);

  // light rays slanting down
  ctx.save();
  ctx.globalAlpha = 0.1 - sky.dark * 0.06;
  ctx.fillStyle = '#fff6d8';
  for (let i = 0; i < 5; i++) {
    const x = 180 + i * 240 + Math.sin(t * 0.22 + i) * 26;
    ctx.beginPath();
    ctx.moveTo(x, waterY); ctx.lineTo(x + 52, waterY);
    ctx.lineTo(x + 150, bedY); ctx.lineTo(x + 40, bedY);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // bed: sand, stones, weed, reeds at the cove, rocks at the lantern spot
  ctx.fillStyle = hexLerp('#8a7a58', '#2c2c3a', sky.dark);
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, bedY + Math.sin(x * 0.011 + g.spot.sky) * 9);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(60,58,52,0.55)';
  for (let i = 0; i < 26; i++) {
    const x = (i * 173 + g.spot.sky * 97) % W;
    ctx.beginPath(); ctx.ellipse(x, bedY + 12 + (i % 3) * 8, 13 + (i % 4) * 6, 6 + (i % 3) * 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  const weedN = g.spot.id === 'cove' ? 30 : 15;
  ctx.strokeStyle = hexLerp('#3f7d5a', '#1d3a30', sky.dark);
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < weedN; i++) {
    const x = 60 + ((i * 211 + g.spot.sky * 131) % (W - 120));
    const hgt = 44 + (i % 5) * 17;
    const sway = Math.sin(t * 1.1 + i * 1.3) * 9;
    ctx.beginPath();
    ctx.moveTo(x, bedY + 16);
    ctx.quadraticCurveTo(x + sway * 0.4, bedY + 16 - hgt * 0.6, x + sway, bedY + 16 - hgt);
    ctx.stroke();
  }
  if (g.spot.id === 'rocks') {
    ctx.fillStyle = '#4c4a55';
    for (const [x, s] of [[880, 70], [1010, 96], [1140, 58]]) {
      ctx.beginPath();
      ctx.moveTo(x - s, bedY + 22); ctx.lineTo(x - s * 0.4, bedY - s * 0.75);
      ctx.lineTo(x + s * 0.3, bedY - s); ctx.lineTo(x + s, bedY + 22);
      ctx.closePath(); ctx.fill();
    }
  }
  if (g.spot.id === 'cove') { // reed wall on the right bank
    ctx.strokeStyle = hexLerp('#5c8a4e', '#24402c', sky.dark);
    ctx.lineWidth = 4;
    for (let i = 0; i < 22; i++) {
      const x = 1090 + i * 9;
      const sway = Math.sin(t * 1.4 + i) * 6;
      ctx.beginPath(); ctx.moveTo(x, waterY + 66);
      ctx.quadraticCurveTo(x + sway, waterY - 40, x + sway * 1.6, waterY - 96 - (i % 4) * 16);
      ctx.stroke();
    }
  }

  // surface sparkle and wave lines
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 3; r++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = waterY + 3 + r * 9 + Math.sin(x * 0.02 + t * (1.6 + r * 0.5)) * 2.4;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.globalAlpha = 0.5 - r * 0.14; ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // rain rings
  if (g.weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(220,240,255,0.5)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 34; i++) {
      const x = (i * 149.7 + Math.floor(t * 3) * 61) % W;
      const ph = (t * 1.8 + i * 0.37) % 1;
      ctx.globalAlpha = (1 - ph) * 0.6;
      ctx.beginPath(); ctx.ellipse(x, waterY + 8 + (i % 5) * 7, 4 + ph * 15, 1.6 + ph * 4, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(210,230,250,0.4)';
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const x = (i * 97.3 + t * 260) % W, y = (i * 61.7 + t * 520) % waterY;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 13);
    }
    ctx.stroke();
  }
}

export function drawPier(ctx, g, t, sky) {
  // posts down into the water
  ctx.fillStyle = '#5d4630';
  for (const x of [70, 190, 310]) ctx.fillRect(x, waterY - 26, 15, 190);
  ctx.fillStyle = 'rgba(30,40,50,0.25)';
  for (const x of [70, 190, 310]) ctx.fillRect(x, waterY + 4, 15, 186);
  // deck planks
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? '#8a6844' : '#7c5c3a';
    ctx.fillRect(28 + i * 40, waterY - 34, 38, 13);
  }
  ctx.fillStyle = '#6b4e30'; ctx.fillRect(24, waterY - 21, 372, 7);

  // tackle box, bucket, coiled rope
  ctx.fillStyle = '#b84a3a'; ctx.fillRect(52, waterY - 62, 56, 28);
  ctx.fillStyle = '#93392c'; ctx.fillRect(52, waterY - 62, 56, 8);
  ctx.strokeStyle = '#5e2a20'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(80, waterY - 62, 13, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#7d94a6';
  ctx.beginPath();
  ctx.moveTo(322, waterY - 34); ctx.lineTo(330, waterY - 68); ctx.lineTo(362, waterY - 68); ctx.lineTo(370, waterY - 34);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(140,200,230,0.8)';
  ctx.beginPath(); ctx.ellipse(346, waterY - 68, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9b083'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(150, waterY - 37, 22, 6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(150, waterY - 40, 15, 4.5, 0, 0, Math.PI * 2); ctx.stroke();

  // lantern post — lit from dusk, brighter at the rocks
  const lx = 392;
  ctx.fillStyle = '#4c3a28'; ctx.fillRect(lx, waterY - 168, 7, 134);
  ctx.fillRect(lx - 4, waterY - 176, 34, 6);
  const lit = sky.dark > 0.08 || g.spot.id === 'rocks';
  if (lit) {
    const flicker = 0.9 + Math.sin(t * 9) * 0.06 + Math.sin(t * 23) * 0.04;
    const glow = ctx.createRadialGradient(lx + 22, waterY - 152, 4, lx + 22, waterY - 152, 120 * flicker);
    glow.addColorStop(0, 'rgba(255,205,120,0.55)'); glow.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = glow; ctx.fillRect(lx - 110, waterY - 285, 270, 270);
    ctx.fillStyle = 'rgba(255,215,140,0.22)';
    ctx.beginPath(); ctx.ellipse(lx + 60, waterY + 26, 130, 15, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = lit ? '#ffd98a' : '#c8cfd4';
  ctx.fillRect(lx + 13, waterY - 168, 18, 26);
  ctx.strokeStyle = '#33404e'; ctx.lineWidth = 2.5;
  ctx.strokeRect(lx + 13, waterY - 168, 18, 26);
  ctx.beginPath(); ctx.moveTo(lx + 22, waterY - 176); ctx.lineTo(lx + 22, waterY - 168); ctx.stroke();
}

// The angler: seated on a crate, rod bending with the fight. Returns the
// rod tip so main.js can hang the line from it.
export function drawAngler(ctx, g, t) {
  const x = 238, deckY = waterY - 34;
  const lean = g.phase === 'fight' ? -8 - g.tension * 10 : g.phase === 'charge' ? -4 - g.power * 7 : Math.sin(t * 1.2) * 1.6;
  // crate
  ctx.fillStyle = '#96754c'; ctx.fillRect(x - 34, deckY - 34, 62, 34);
  ctx.strokeStyle = '#75582f'; ctx.lineWidth = 3; ctx.strokeRect(x - 34, deckY - 34, 62, 34);
  ctx.beginPath(); ctx.moveTo(x - 34, deckY - 34); ctx.lineTo(x + 28, deckY); ctx.moveTo(x + 28, deckY - 34); ctx.lineTo(x - 34, deckY); ctx.stroke();
  // legs
  ctx.strokeStyle = '#3e4a5e'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 4, deckY - 36); ctx.lineTo(x + 30, deckY - 30); ctx.lineTo(x + 34, deckY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 14, deckY - 34); ctx.lineTo(x + 12, deckY - 24); ctx.lineTo(x + 10, deckY - 3); ctx.stroke();
  // boots
  ctx.fillStyle = '#2c2c34';
  ctx.fillRect(x + 26, deckY - 9, 22, 9); ctx.fillRect(x + 2, deckY - 8, 22, 9);
  // coat body
  ctx.fillStyle = '#d97742';
  ctx.beginPath();
  ctx.moveTo(x - 26, deckY - 34);
  ctx.quadraticCurveTo(x - 30 + lean, deckY - 92, x - 6 + lean, deckY - 104);
  ctx.quadraticCurveTo(x + 24 + lean, deckY - 100, x + 26, deckY - 52);
  ctx.quadraticCurveTo(x + 26, deckY - 34, x + 10, deckY - 32);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b85a2c'; ctx.fillRect(x - 26, deckY - 44, 52, 8);
  // head, hat, scarf
  const hx = x + 2 + lean, hy = deckY - 122;
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(hx, hy, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b23a';
  ctx.beginPath(); ctx.ellipse(hx + 2, hy - 10, 27, 7, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(hx, hy - 11, 16, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#8a5a20'; ctx.fillRect(hx - 16, hy - 14, 32, 5);
  ctx.fillStyle = '#2c2c34';
  ctx.beginPath(); ctx.arc(hx + 10, hy + 1, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a8643a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(hx + 9, hy + 7, 5, 0.2, 1.8); ctx.stroke();
  ctx.fillStyle = '#3f7d8c';
  ctx.beginPath(); ctx.ellipse(hx - 2, hy + 19, 15, 7, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(hx - 16, hy + 20, 9, 26 + Math.sin(t * 2.2) * 2);

  // arms to the rod grip
  const gripX = x + 52 + lean, gripY = deckY - 78;
  ctx.strokeStyle = '#d97742'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(x + 14 + lean, deckY - 88); ctx.lineTo(gripX - 6, gripY + 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6 + lean, deckY - 80); ctx.lineTo(gripX + 16, gripY - 8); ctx.stroke();
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(gripX - 4, gripY + 4, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX + 17, gripY - 9, 6.5, 0, Math.PI * 2); ctx.fill();

  // rod: a quadratic whose bend follows power / tension
  const bend = g.phase === 'fight' ? g.tension * 120 : g.phase === 'charge' ? g.power * 60 : g.phase === 'bite' ? 26 : 8;
  const back = g.phase === 'charge' ? g.power * 46 : 0;
  const tipX = gripX + 196 - bend * 0.55 - back;
  const tipY = gripY - 118 + bend * 0.62 - back * 0.7;
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gripX - 26, gripY + 16);
  ctx.quadraticCurveTo(gripX + 90 - back * 0.4, gripY - 66 - back * 0.5, tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = '#8a5f36'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(gripX - 26, gripY + 16);
  ctx.quadraticCurveTo(gripX + 90 - back * 0.4, gripY - 66 - back * 0.5, tipX, tipY);
  ctx.stroke();
  // reel
  ctx.fillStyle = '#33404e';
  ctx.beginPath(); ctx.arc(gripX + 8, gripY + 13, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c8cfd4';
  ctx.beginPath(); ctx.arc(gripX + 8, gripY + 13, 5.5, 0, Math.PI * 2); ctx.fill();
  if (g.reeling) {
    const a = t * 22;
    ctx.strokeStyle = '#33404e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(gripX + 8, gripY + 13);
    ctx.lineTo(gripX + 8 + Math.cos(a) * 15, gripY + 13 + Math.sin(a) * 15); ctx.stroke();
  }
  return { tipX, tipY };
}

export function drawAmbientFish(ctx, g, t) {
  for (const f of g.ambient) {
    drawFish(ctx, f.sp, f.x, f.y + Math.sin(t * 1.6 + f.phase) * 4, f.len, f.dir, t * 6 + f.phase, 0.82);
  }
}

export function drawParticles(ctx, g) {
  for (const p of g.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'ring') {
      ctx.strokeStyle = 'rgba(230,248,255,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (p.kind === 'bubble') {
      ctx.strokeStyle = 'rgba(220,245,255,0.8)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = p.color || '#eaf7ff';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
