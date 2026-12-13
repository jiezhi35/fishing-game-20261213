// Lantern Tide — a day on the pier.
// Cast, read the bobber, hook on the plunge, then fight the fish on tension:
// hold to reel, ease off on the surge, steer against the run. Sell the day's
// catch, buy better gear, fill the log, and mind the clock — the pier closes
// at ten and the strange fish only rise after dark.

import { VIEW, DAY, SPECIES, SPOTS, RODS, LINES, BAITS, WEATHERS, RARITY_NAMES, RARITY_COLORS } from './config.js';
import { makeRng, clamp, lerp } from './random.js';
import { drawSky, drawWater, drawPier, drawAngler, drawAmbientFish, drawParticles, roundRect } from './render.js';
import { drawFish, fishLength } from './fish.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { stageShot } from './shots.js';

const { w: W, h: H, waterY, bedY } = VIEW;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9);
const rng = makeRng(seed);
const shotMode = params.get('shot');

const SAVE_KEY = 'lantern-tide-v1';
function loadSave() {
  const fresh = { coins: 30, rod: 'twig', line: 'thread', bait: 'worm', owned: ['twig', 'thread', 'worm'], collection: {}, bestKg: 0, days: 0, karma: 0 };
  if (shotMode) return fresh;
  try { return { ...fresh, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') }; } catch { return fresh; }
}
const save = loadSave();
function persist() { if (!shotMode) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } } }

const g = {
  phase: 'title', // title idle charge cast wait bite fight caught shop log help dayend
  prevPhase: 'idle',
  clock: DAY.start, day: save.days + 1,
  weather: WEATHERS[0], spot: SPOTS[0],
  power: 0, powerDir: 1, aim: 0,
  bobber: null, hook: null, castT: 0, castFrom: null, castTo: null,
  waitT: 0, nibbleT: 0, nibblesLeft: 0, candidate: null, approach: null,
  biteT: 0, fight: null, tension: 0, reeling: false, steer: 0,
  caughtFish: null, today: [], soldToday: 0, releasedToday: 0,
  quest: null, questDone: false,
  ambient: [], particles: [], toasts: [], buttons: [],
  holding: false, paused: false, time: 0, message: '', messageT: 0,
  shopTab: 'sell', logScroll: 0, daySummary: null, gullT: 8,
};

const rod = () => RODS.find((r) => r.id === g.rodId) || RODS[0];
const line = () => LINES.find((l) => l.id === g.lineId) || LINES[0];
const bait = () => BAITS.find((b) => b.id === g.baitId) || BAITS[0];
g.rodId = save.rod; g.lineId = save.line; g.baitId = save.bait;

function say(text, secs = 3.2) { g.message = text; g.messageT = secs; statusEl.textContent = text; }
function toast(text, color = '#ffe9a8') { g.toasts.push({ text, color, t: 0 }); }

function newDay() {
  g.clock = DAY.start;
  g.weather = rng.pick(WEATHERS);
  g.today = []; g.soldToday = 0; g.releasedToday = 0; g.questDone = false;
  const target = rng.pick(SPECIES.filter((s) => s.rarity <= 2));
  g.quest = { species: target, need: rng.int(2, 3), got: 0, bonus: 40 + target.rarity * 25 };
  g.phase = 'idle'; g.bobber = null; g.fight = null; g.caughtFish = null;
  spawnAmbient();
  say(`Day ${g.day} — ${g.weather.name}. ${g.weather.blurb}`, 4.5);
  sfx.bell();
}

function speciesWeight(sp) {
  if (!sp.spots.includes(g.spot.id)) return 0;
  const hour = g.clock / 60;
  let w = [0, 100, 55, 26, 9, 2.2][sp.rarity];
  const [a, b] = sp.hours;
  const inHours = hour >= a && hour <= b;
  w *= inHours ? 1.6 : 0.16;
  if (sp.bait.includes(g.baitId)) w *= 2.4;
  if (g.weather.id === 'rain' && sp.depth > 0.6) w *= 1.4;
  if (g.weather.id === 'cloud') w *= 1.15;
  w *= 1 + save.karma * 0.01;
  return w;
}

function pickSpecies() {
  const pool = SPECIES.map((sp) => [sp, speciesWeight(sp)]).filter(([, w]) => w > 0);
  let total = pool.reduce((s, [, w]) => s + w, 0);
  let roll = rng.next() * total;
  for (const [sp, w] of pool) { roll -= w; if (roll <= 0) return sp; }
  return pool[0][0];
}

function rollFish(sp) {
  const t = Math.pow(rng.next(), 1.6); // most are modest, a few are stories
  const kg = +(sp.kg[0] + (sp.kg[1] - sp.kg[0]) * t).toFixed(2);
  const cm = Math.round(12 + Math.cbrt(kg) * 26 + rng.range(-2, 2));
  const value = Math.max(2, Math.round(sp.price * (0.55 + (kg / sp.kg[1]) * 1.15)));
  return { sp, kg, cm, value };
}

function spawnAmbient() {
  g.ambient = [];
  for (let i = 0; i < 9; i++) {
    const sp = pickSpecies();
    g.ambient.push({
      sp, x: rng.range(430, 1220),
      y: waterY + 46 + sp.depth * (bedY - waterY - 90) + rng.range(-16, 16),
      dir: rng.chance(0.5) ? 1 : -1, speed: rng.range(9, 26),
      len: fishLength(rng.range(sp.kg[0], sp.kg[0] + (sp.kg[1] - sp.kg[0]) * 0.35)) * 0.74,
      phase: rng.range(0, 6.28),
    });
  }
}

function splash(x, y, n = 16, color = '#eaf7ff') {
  for (let i = 0; i < n; i++) {
    g.particles.push({
      kind: 'drop', x, y, vx: rng.range(-70, 70), vy: rng.range(-190, -40),
      r: rng.range(1.4, 3.4), life: rng.range(0.35, 0.8), maxLife: 0.8, color,
    });
  }
  g.particles.push({ kind: 'ring', x, y: y + 3, r: 6, life: 0.9, maxLife: 0.9 });
  g.particles.push({ kind: 'ring', x, y: y + 3, r: 2, life: 1.2, maxLife: 1.2 });
}

function bubbles(x, y, n = 6) {
  for (let i = 0; i < n; i++) {
    g.particles.push({
      kind: 'bubble', x: x + rng.range(-14, 14), y: y + rng.range(-6, 10),
      vx: rng.range(-6, 6), vy: rng.range(-46, -22), r: rng.range(1.6, 4),
      life: rng.range(0.7, 1.6), maxLife: 1.6,
    });
  }
}

// ---- casting -------------------------------------------------------------

function startCharge() {
  if (g.phase !== 'idle') return;
  g.phase = 'charge'; g.power = 0; g.powerDir = 1;
}

function releaseCast() {
  if (g.phase !== 'charge') return;
  const reach = (0.34 + g.power * 0.62) * rod().cast;
  const windDrift = g.weather.id === 'wind' ? rng.range(-46, 30) : 0;
  const x = clamp(430 + reach * 760 + windDrift, 440, 1230);
  g.castFrom = { x: 486, y: waterY - 196 };
  g.castTo = { x, y: waterY + 4 };
  g.castT = 0; g.phase = 'cast';
  sfx.cast();
}

function landCast() {
  const x = g.castTo.x;
  splash(x, waterY + 2, 18);
  sfx.splash();
  if (rng.chance(g.spot.snag)) {
    say('Snagged on the bottom! The bait is lost — cast again.', 3);
    sfx.escape();
    g.phase = 'idle'; g.bobber = null;
    return;
  }
  const depthFrac = clamp(((x - 430) / 760) * g.spot.depth + 0.18, 0.15, 1);
  g.bobber = { x, y: waterY + 4, dip: 0, depthFrac };
  g.hook = { x, y: waterY + 40 + depthFrac * (bedY - waterY - 90) };
  scheduleBite();
  g.phase = 'wait';
  say('The bobber settles. Watch it — nibbles lie, the plunge doesn\'t.', 3.4);
}

function scheduleBite() {
  const depthMatch = 1 - Math.abs((g.candidateDepth ?? 0.5) - g.bobber.depthFrac);
  const base = rng.range(3.2, 8.5);
  g.waitT = base / (g.weather.bite * (0.7 + depthMatch * 0.6));
  g.nibblesLeft = rng.int(1, 3);
  g.nibbleT = g.waitT * rng.range(0.3, 0.55);
  g.candidate = rollFish(pickSpecies());
  g.candidateDepth = g.candidate.sp.depth;
  // a shadow slides in to inspect the bait
  g.approach = {
    sp: g.candidate.sp, x: g.hook.x + (rng.chance(0.5) ? 260 : -240),
    y: g.hook.y + rng.range(-8, 14), len: fishLength(g.candidate.kg), phase: rng.range(0, 6),
  };
}

function jig() {
  if (g.phase !== 'wait') return;
  g.bobber.dip = -7;
  splash(g.bobber.x, waterY + 2, 5);
  if (['spoon', 'glow', 'fly'].includes(g.baitId)) {
    g.waitT = Math.max(0.7, g.waitT - 0.9);
    say('You work the lure — something turns toward it…', 1.6);
  } else {
    g.waitT += 0.8;
    say('You twitch the bait. The shadow backs off a little.', 1.8);
  }
  sfx.nibble();
}

function startBite() {
  g.phase = 'bite';
  g.biteT = 0.95 - g.candidate.sp.rarity * 0.05;
  g.bobber.dip = 15;
  splash(g.bobber.x, waterY + 2, 12);
  bubbles(g.hook.x, g.hook.y, 8);
  sfx.bite();
  say('It plunges — HOOK IT! (Space / click)', 1.4);
}

function hookFish() {
  const f = g.candidate;
  const dist = 14 + ((g.bobber.x - 430) / 760) * 30;
  g.fight = {
    fish: f, dist, maxDist: dist + 26,
    stamina: 0.55 + f.sp.fight * 0.55 + f.kg * 0.05,
    runDir: rng.chance(0.5) ? 1 : -1, runT: rng.range(0.8, 1.8),
    surge: 0, surgeT: rng.range(1.2, 2.6), slackT: 0, strainT: 0,
    x: g.hook.x, y: g.hook.y, thrash: 0,
  };
  g.phase = 'fight';
  g.approach = null;
  sfx.hook();
  say(`Hooked! Something ${f.kg > 3 ? 'heavy' : 'lively'} — hold to reel, ease off on the surge.`, 3);
}

function loseFish(reason) {
  const name = g.fight ? g.fight.fish.sp.name : 'fish';
  say(reason === 'snap'
    ? `The line snaps! The ${name} is gone. (${line().name} can only take so much.)`
    : `It shakes free and is gone. The ${name} wins this one.`, 3.6);
  if (reason === 'snap') sfx.snap(); else sfx.escape();
  splash(g.fight ? g.fight.x : g.bobber.x, waterY + 2, 20);
  g.fight = null; g.bobber = null; g.phase = 'idle'; g.tension = 0;
}

function landFish() {
  const f = g.fight.fish;
  g.caughtFish = f;
  g.phase = 'caught';
  splash(430, waterY + 2, 26);
  sfx.catchFish(f.sp.rarity);
  say(`Landed a ${f.sp.name} — ${f.kg} kg!`, 3);
  g.fight = null; g.bobber = null; g.tension = 0;
}

function keepFish(release) {
  const f = g.caughtFish;
  if (!f) return;
  const entry = { id: f.sp.id, name: f.sp.name, kg: f.kg, cm: f.cm, value: f.value, rarity: f.sp.rarity, at: fmtClock(g.clock), spot: g.spot.name };
  g.today.push(entry);
  const c = save.collection[f.sp.id] || { count: 0, bestKg: 0 };
  c.count++; c.bestKg = Math.max(c.bestKg, f.kg);
  save.collection[f.sp.id] = c;
  save.bestKg = Math.max(save.bestKg, f.kg);
  if (release) {
    save.karma = Math.min(30, save.karma + 1);
    g.releasedToday++;
    entry.value = 0; entry.released = true;
    toast(`Released — the water remembers (+luck)`, '#a8e6c9');
    splash(470, waterY + 2, 14);
  } else {
    toast(`In the bucket · worth ${f.value} coins`, '#ffe9a8');
  }
  if (g.quest && !g.questDone && f.sp.id === g.quest.species.id) {
    g.quest.got++;
    if (g.quest.got >= g.quest.need) {
      g.questDone = true;
      save.coins += g.quest.bonus;
      toast(`Pier order filled! +${g.quest.bonus} coins`, '#ffc857');
      sfx.coin();
    } else toast(`Pier order: ${g.quest.got}/${g.quest.need} ${g.quest.species.name}`, '#bfe3ff');
  }
  persist();
  g.caughtFish = null;
  g.phase = 'idle';
  spawnAmbient();
}

// ---- update --------------------------------------------------------------

function update(dt) {
  g.time += dt;
  if (g.messageT > 0) g.messageT -= dt;
  for (const t of g.toasts) t.t += dt;
  g.toasts = g.toasts.filter((t) => t.t < 3.4);
  for (const p of g.particles) {
    p.life -= dt;
    if (p.kind === 'ring') p.r += dt * 46;
    else { p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt; if (p.kind === 'drop') p.vy += 620 * dt; }
  }
  g.particles = g.particles.filter((p) => p.life > 0 && p.y < waterY + 30);
  for (const f of g.ambient) {
    f.x += f.dir * f.speed * dt;
    if (f.x > 1250) f.dir = -1;
    if (f.x < 420) f.dir = 1;
  }
  g.gullT -= dt;
  if (g.gullT < 0) { g.gullT = rng.range(9, 22); if (g.clock < 19 * 60) sfx.gull(); }

  if (g.paused || g.frozen || ['title', 'shop', 'log', 'help', 'dayend', 'caught'].includes(g.phase)) return;

  g.clock += DAY.minutesPerSecond * dt;
  if (g.clock >= DAY.end) { endDay(); return; }

  if (g.phase === 'charge') {
    g.power += g.powerDir * dt * 0.85;
    if (g.power > 1) { g.power = 1; g.powerDir = -1; }
    if (g.power < 0) { g.power = 0; g.powerDir = 1; }
  } else if (g.phase === 'cast') {
    g.castT += dt * 1.15;
    if (g.castT >= 1) landCast();
  } else if (g.phase === 'wait') {
    g.waitT -= dt; g.nibbleT -= dt;
    g.bobber.dip = lerp(g.bobber.dip, Math.sin(g.time * 2.4) * 1.8, dt * 6);
    if (g.approach) {
      const a = g.approach;
      const tx = g.hook.x + Math.sin(g.time * 0.9) * 34;
      a.x = lerp(a.x, tx, dt * 0.55);
      a.y = lerp(a.y, g.hook.y + Math.sin(g.time * 1.7) * 7, dt * 0.8);
      if (rng.chance(dt * 0.7)) bubbles(a.x + 30, a.y, 2);
    }
    if (g.nibbleT <= 0 && g.nibblesLeft > 0) {
      g.nibblesLeft--;
      g.nibbleT = rng.range(0.8, 1.7);
      g.bobber.dip = rng.range(4, 8);
      splash(g.bobber.x, waterY + 2, 4);
      sfx.nibble();
      if (g.nibblesLeft === 1) say('A nibble… not yet. Wait for the plunge.', 1.8);
    }
    if (g.waitT <= 0) startBite();
  } else if (g.phase === 'bite') {
    g.biteT -= dt;
    g.bobber.dip = 15 + Math.sin(g.time * 26) * 3;
    if (g.approach) { g.approach.x = lerp(g.approach.x, g.hook.x, dt * 7); g.approach.y = lerp(g.approach.y, g.hook.y, dt * 7); }
    if (g.biteT <= 0) {
      say('Too slow — it spits the bait and drifts away.', 3);
      sfx.escape();
      g.phase = 'idle'; g.bobber = null; g.approach = null;
    }
  } else if (g.phase === 'fight') {
    updateFight(dt);
  }
}

function updateFight(dt) {
  const f = g.fight;
  const fish = f.fish;
  f.runT -= dt; f.surgeT -= dt;
  if (f.runT <= 0) { f.runDir = rng.chance(0.62) ? -f.runDir : f.runDir; f.runT = rng.range(0.9, 2.2); }
  if (f.surgeT <= 0) { f.surge = rng.range(0.5, 1) * clamp(f.stamina, 0.25, 1); f.surgeT = rng.range(1.6, 3.4); }
  f.surge = Math.max(0, f.surge - dt * 0.55);

  const steerBonus = g.steer === -f.runDir ? 0.16 : g.steer === f.runDir ? -0.1 : 0;
  const pull = 0.34 + fish.sp.fight * 0.3 + f.surge * 0.42 - steerBonus;
  const reelPull = g.reeling ? 0.52 * rod().control : 0.04;
  g.tension = clamp(lerp(g.tension, clamp(pull + reelPull - 0.34, 0, 1.15), dt * 5.5), 0, 1.15);

  const inZone = g.tension > 0.32 && g.tension < 0.82;
  if (g.reeling) {
    const gain = inZone ? 3.4 * rod().control : g.tension >= 0.82 ? 1.1 : 2.0;
    f.dist -= gain * dt * (f.stamina <= 0.05 ? 1.9 : 1);
    if (rng.chance(dt * 14)) sfx.reel();
  }
  f.dist += (f.surge * 2.6 + (g.reeling ? 0 : 0.85)) * fish.sp.fight * dt;
  if (inZone) f.stamina -= dt * (0.085 + fish.sp.fight * 0.03);
  else if (g.tension >= 0.82) f.stamina -= dt * 0.035;
  f.stamina = clamp(f.stamina, 0, 1.6);

  if (g.tension > 0.9) {
    f.strainT += dt;
    if (rng.chance(dt * 5)) sfx.creak();
    if (f.strainT > 0.55 * line().strength) { loseFish('snap'); return; }
  } else f.strainT = Math.max(0, f.strainT - dt * 1.6);

  if (g.tension < 0.14 && f.surge > 0.35) {
    f.slackT += dt;
    if (f.slackT > 2.2) { loseFish('escape'); return; }
  } else f.slackT = Math.max(0, f.slackT - dt);

  f.dist = clamp(f.dist, 0, f.maxDist + 8);
  const frac = clamp(f.dist / 44, 0, 1);
  f.x = 470 + frac * 700 + f.runDir * (18 + f.surge * 46);
  f.y = lerp(waterY + 66, g.hook ? g.hook.y : waterY + 200, clamp(f.dist / 30, 0.12, 1)) + Math.sin(g.time * 3.1) * 9;
  f.thrash = f.dist < 9 ? 1 : f.surge;
  if (f.thrash > 0.55 && rng.chance(dt * 9)) splash(f.x, waterY + 3, 7);
  if (rng.chance(dt * 3)) bubbles(f.x, f.y, 2);

  if (f.dist <= 2.4) landFish();
  else if (f.dist >= f.maxDist + 7) loseFish('escape');
}

function endDay() {
  const kept = g.today.filter((e) => !e.released);
  const value = kept.reduce((s, e) => s + e.value, 0);
  const best = g.today.reduce((m, e) => (e.kg > (m?.kg || 0) ? e : m), null);
  const grade = value >= 420 ? 'S — the pier keeper bows' : value >= 260 ? 'A — a fine day\'s fishing'
    : value >= 150 ? 'B — supper and then some' : value >= 70 ? 'C — honest work' : value > 0 ? 'D — the fish were smarter' : '— the water kept its secrets';
  g.daySummary = { value, best, grade, count: g.today.length, kept: kept.length };
  save.days = g.day;
  persist();
  g.phase = 'dayend';
  g.bobber = null; g.fight = null;
  sfx.bell();
}

// ---- shop & log ----------------------------------------------------------

function sellAll() {
  const kept = g.today.filter((e) => !e.released && !e.sold);
  const sum = kept.reduce((s, e) => s + e.value, 0);
  if (sum <= 0) { say('Nothing in the bucket to sell.', 2.4); sfx.denied(); return; }
  kept.forEach((e) => { e.sold = true; });
  save.coins += sum; g.soldToday += sum;
  persist(); sfx.coin();
  toast(`Sold ${kept.length} fish for ${sum} coins`, '#ffc857');
}

function buyOrEquip(kind, item) {
  const owned = save.owned.includes(item.id);
  if (!owned) {
    if (save.coins < item.price) { say(`Not enough coins for the ${item.name}.`, 2.4); sfx.denied(); return; }
    save.coins -= item.price; save.owned.push(item.id);
    sfx.buy(); toast(`Bought the ${item.name}`, '#a8e6c9');
  }
  if (kind === 'rod') { g.rodId = item.id; save.rod = item.id; }
  if (kind === 'line') { g.lineId = item.id; save.line = item.id; }
  if (kind === 'bait') { g.baitId = item.id; save.bait = item.id; }
  persist();
}

function cycleBait() {
  const owned = BAITS.filter((b) => save.owned.includes(b.id));
  const i = owned.findIndex((b) => b.id === g.baitId);
  g.baitId = owned[(i + 1) % owned.length].id;
  save.bait = g.baitId; persist();
  say(`Bait: ${bait().name}. ${bait().blurb}`, 2.2);
}

function setSpot(spot) {
  if (g.phase !== 'idle') { say('Reel in first, then move spots.', 2); return; }
  g.spot = spot;
  spawnAmbient();
  say(`${spot.name} — ${spot.blurb}`, 3);
}

// ---- drawing -------------------------------------------------------------

function fmtClock(mins) {
  const h = Math.floor(mins / 60), m = Math.floor(mins % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function button(x, y, w, h, label, action, opts = {}) {
  g.buttons.push({ x, y, w, h, action });
  ctx.fillStyle = opts.fill || 'rgba(16,34,46,0.82)';
  roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = opts.stroke || 'rgba(255,233,168,0.5)';
  ctx.lineWidth = opts.active ? 2.6 : 1.4;
  roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  ctx.fillStyle = opts.color || '#f4ecd8';
  ctx.font = `600 ${opts.size || 16}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function panel(x, y, w, h, title) {
  ctx.fillStyle = 'rgba(10,22,32,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(247,240,220,0.97)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.fillStyle = '#33404e';
  ctx.font = '700 30px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, x + 30, y + 46);
}

function drawHud() {
  ctx.fillStyle = 'rgba(12,28,40,0.78)';
  roundRect(ctx, 14, 12, 560, 52, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,168,0.4)'; ctx.lineWidth = 1.4;
  roundRect(ctx, 14, 12, 560, 52, 12); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9a8'; ctx.font = '700 21px Georgia, serif';
  ctx.fillText(`☀ Day ${g.day} · ${fmtClock(g.clock)}`, 30, 39);
  ctx.fillStyle = '#d9e8ee'; ctx.font = '600 16px Georgia, serif';
  const keptValue = g.today.filter((e) => !e.released && !e.sold).reduce((s, e) => s + e.value, 0);
  ctx.fillText(`${g.weather.name} · 🪙 ${save.coins} · bucket ${g.today.filter((e) => !e.released && !e.sold).length} (${keptValue})`, 196, 39);
  // day progress
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 30, 56, 528, 5, 3); ctx.fill();
  ctx.fillStyle = '#ffc857';
  roundRect(ctx, 30, 56, 528 * clamp((g.clock - DAY.start) / (DAY.end - DAY.start), 0, 1), 5, 3); ctx.fill();

  if (g.quest && !g.questDone) {
    ctx.fillStyle = 'rgba(12,28,40,0.66)';
    roundRect(ctx, 14, 72, 330, 34, 10); ctx.fill();
    ctx.fillStyle = '#bfe3ff'; ctx.font = '600 15px Georgia, serif';
    ctx.fillText(`✎ Pier order: ${g.quest.got}/${g.quest.need} ${g.quest.species.name} (+${g.quest.bonus})`, 26, 90);
  }

  button(852, 12, 96, 44, '📖 Log', () => openPanel('log'));
  button(956, 12, 96, 44, '🛖 Shop', () => openPanel('shop'));
  button(1060, 12, 96, 44, '? Help', () => openPanel('help'));
  button(1164, 12, 102, 44, isMuted() ? '🔇 Sound' : '🔊 Sound', () => { setMuted(!isMuted()); });

  // spot tabs + bait, bottom left over the water's edge
  SPOTS.forEach((s, i) => {
    button(14 + i * 168, H - 56, 160, 42, `${s.key} ${s.name}`, () => setSpot(s),
      { active: g.spot.id === s.id, fill: g.spot.id === s.id ? 'rgba(46,94,110,0.92)' : 'rgba(16,34,46,0.7)', size: 15 });
  });
  button(696, H - 56, 250, 42, `🪱 ${bait().name}  (Q)`, cycleBait, { size: 15 });
  button(954, H - 56, 312, 42, `🎣 ${rod().name} · ${line().name}`, () => openPanel('shop'), { size: 15 });
}

function openPanel(name) {
  if (['shop', 'log', 'help'].includes(g.phase)) { g.phase = g.prevPhase; return; }
  if (!['idle', 'title'].includes(g.phase)) { say('Finish this cast first.', 2); return; }
  g.prevPhase = g.phase;
  g.phase = name;
}

function drawLineAndBobber(tip) {
  let target = null;
  if (g.phase === 'cast') {
    const t = g.castT;
    const x = lerp(g.castFrom.x, g.castTo.x, t);
    const y = lerp(g.castFrom.y, g.castTo.y, t) - Math.sin(t * Math.PI) * 150;
    target = { x, y };
    ctx.fillStyle = '#e84a3a';
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y - 3, 4.6, Math.PI, 0); ctx.fill();
  } else if (g.bobber && ['wait', 'bite'].includes(g.phase)) {
    const bx = g.bobber.x, by = waterY + 2 + g.bobber.dip;
    target = { x: bx, y: by };
    ctx.fillStyle = '#e84a3a';
    ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(bx, by - 3.4, 5.4, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#33404e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx, by - 8); ctx.lineTo(bx, by - 17); ctx.stroke();
    ctx.fillStyle = '#ffc857';
    ctx.beginPath(); ctx.arc(bx, by - 19, 3.4, 0, Math.PI * 2); ctx.fill();
    // leader down to the bait
    ctx.strokeStyle = 'rgba(240,250,255,0.75)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(bx, by + 6);
    ctx.quadraticCurveTo(bx + Math.sin(g.time * 1.4) * 8, (by + g.hook.y) / 2, g.hook.x, g.hook.y);
    ctx.stroke();
    drawBait(g.hook.x, g.hook.y);
    if (g.phase === 'bite') {
      const pulse = 1 + Math.sin(g.time * 18) * 0.16;
      ctx.fillStyle = '#ffdf5e';
      ctx.font = `900 ${Math.round(54 * pulse)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#7a2c14'; ctx.lineWidth = 6;
      ctx.strokeText('!', bx, by - 44);
      ctx.fillText('!', bx, by - 44);
    }
  } else if (g.phase === 'fight' && g.fight) {
    target = { x: g.fight.x, y: g.fight.y };
  }
  if (target) {
    const sag = g.phase === 'fight' ? clamp(60 - g.tension * 70, 2, 60) : 46;
    ctx.strokeStyle = g.phase === 'fight' && g.tension > 0.82 ? 'rgba(255,110,90,0.95)' : 'rgba(245,250,255,0.9)';
    ctx.lineWidth = g.phase === 'fight' ? 2.2 : 1.7;
    ctx.beginPath();
    ctx.moveTo(tip.tipX, tip.tipY);
    ctx.quadraticCurveTo((tip.tipX + target.x) / 2, Math.max(tip.tipY, target.y) + sag, target.x, target.y);
    ctx.stroke();
  } else if (['idle', 'charge'].includes(g.phase)) {
    ctx.strokeStyle = 'rgba(245,250,255,0.75)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(tip.tipX, tip.tipY);
    ctx.quadraticCurveTo(tip.tipX + 26, tip.tipY + 74, tip.tipX + 8, tip.tipY + 128);
    ctx.stroke();
    drawBait(tip.tipX + 8, tip.tipY + 132);
  }
}

function drawBait(x, y) {
  const id = g.baitId;
  ctx.save(); ctx.translate(x, y);
  if (id === 'glow') {
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 30);
    glow.addColorStop(0, 'rgba(140,255,200,0.85)'); glow.addColorStop(1, 'rgba(140,255,200,0)');
    ctx.fillStyle = glow; ctx.fillRect(-32, -32, 64, 64);
    ctx.fillStyle = '#7dffc4';
    ctx.beginPath(); ctx.ellipse(0, 0, 5, 8, 0.4, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'spoon') {
    ctx.fillStyle = '#d9a441';
    ctx.beginPath(); ctx.ellipse(0, 0, 5, 10, 0.5 + Math.sin(g.time * 6) * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.ellipse(-1.6, -3, 2, 4.4, 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'fly') {
    ctx.fillStyle = '#c65b2e';
    ctx.beginPath(); ctx.ellipse(0, 0, 4, 7, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-6, -5, 7, 3, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -5, 7, 3, 0.7, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'shrimp') {
    ctx.strokeStyle = '#f2a18a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0.4, 4.4); ctx.stroke();
  } else if (id === 'crumb') {
    ctx.fillStyle = '#e8c47a';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c99b4e';
    ctx.beginPath(); ctx.arc(-2, -2, 2, 0, Math.PI * 2); ctx.fill();
  } else { // worm
    ctx.strokeStyle = '#c97b8a'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, -6);
    ctx.quadraticCurveTo(6, -2 + Math.sin(g.time * 5) * 3, -4, 4);
    ctx.quadraticCurveTo(4, 9, 8, 13);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFightHud() {
  const f = g.fight;
  const x = 390, y = 84, w = 500;
  ctx.fillStyle = 'rgba(12,28,40,0.8)';
  roundRect(ctx, x - 16, y - 14, w + 32, 96, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,168,0.45)'; ctx.lineWidth = 1.4;
  roundRect(ctx, x - 16, y - 14, w + 32, 96, 14); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4ecd8'; ctx.font = '700 17px Georgia, serif';
  ctx.fillText(`🎣 ${f.fish.sp.name}? · ${f.dist.toFixed(0)} m out`, x, y + 2);
  ctx.fillStyle = '#bfe3ff'; ctx.font = '700 16px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText(f.runDir > 0 ? 'runs → steer A' : '← runs · steer D', x + w, y + 2);
  ctx.textAlign = 'left';
  // stamina
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y + 14, w, 10, 5); ctx.fill();
  ctx.fillStyle = '#7fc98a';
  roundRect(ctx, x, y + 14, w * clamp(f.stamina / 1.4, 0, 1), 10, 5); ctx.fill();
  // tension with the sweet zone marked
  ctx.fillStyle = '#f4ecd8'; ctx.font = '600 14px Georgia, serif';
  ctx.fillText('LINE TENSION — keep the needle in the green', x, y + 40);
  const ty = y + 52;
  ctx.fillStyle = '#3a4a55'; roundRect(ctx, x, ty, w, 16, 8); ctx.fill();
  ctx.fillStyle = 'rgba(127,201,138,0.85)';
  ctx.fillRect(x + w * 0.32, ty, w * 0.5, 16);
  ctx.fillStyle = 'rgba(255,90,70,0.9)';
  ctx.fillRect(x + w * 0.9, ty, w * 0.1, 16);
  const nx = x + w * clamp(g.tension, 0, 1);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(nx, ty - 5); ctx.lineTo(nx - 7, ty - 15); ctx.lineTo(nx + 7, ty - 15); ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 1.6, ty, 3.2, 16);
  if (g.tension > 0.9) {
    ctx.fillStyle = '#ff8a76'; ctx.font = '900 19px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ EASE OFF — IT WILL SNAP!', x + w / 2, ty + 34);
  } else if (f.slackT > 0.4) {
    ctx.fillStyle = '#ffd98a'; ctx.font = '900 19px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ TOO SLACK — REEL!', x + w / 2, ty + 34);
  }
}

function drawCharge() {
  const x = 490, y = 120, w = 300;
  ctx.fillStyle = 'rgba(12,28,40,0.8)';
  roundRect(ctx, x - 14, y - 34, w + 28, 78, 12); ctx.fill();
  ctx.fillStyle = '#f4ecd8'; ctx.font = '700 16px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('CAST POWER — release to throw', x + w / 2, y - 14);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x, y, w, 18, 9); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7fc98a'); grad.addColorStop(0.7, '#ffc857'); grad.addColorStop(1, '#ff7a5c');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w * g.power, 18, 9); ctx.fill();
  // landing marker preview
  const reach = (0.34 + g.power * 0.62) * rod().cast;
  const mx = clamp(430 + reach * 760, 440, 1230);
  ctx.strokeStyle = 'rgba(255,233,168,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(mx, waterY + 6, 26, 7, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,233,168,0.9)'; ctx.font = '600 13px Georgia, serif';
  ctx.fillText(g.power < 0.4 ? 'shallows' : g.power < 0.75 ? 'mid-water' : 'the deep!', mx, waterY - 16);
}

function hintText() {
  switch (g.phase) {
    case 'idle': return 'Hold SPACE / mouse to charge a cast · 1–4 spots · Q bait · B shop · L log';
    case 'charge': return 'Release to cast — farther is deeper';
    case 'wait': return 'Watch the bobber… tap SPACE to jig the lure · hook only on the plunge';
    case 'bite': return 'NOW! Press SPACE / click to hook!';
    case 'fight': return 'HOLD to reel · release on the surge · A / D steer against the run';
    default: return '';
  }
}

function draw() {
  g.buttons = [];
  const sky = drawSky(ctx, g, g.time);
  drawWater(ctx, g, g.time, sky);
  drawAmbientFish(ctx, g, g.time);
  if (g.approach && ['wait', 'bite'].includes(g.phase)) {
    const a = g.approach;
    drawFish(ctx, a.sp, a.x, a.y, a.len, a.x < g.hook.x ? 1 : -1, g.time * 7 + a.phase, 0.95);
  }
  if (g.phase === 'fight' && g.fight) {
    const f = g.fight;
    drawFish(ctx, f.fish.sp, f.x, f.y, fishLength(f.fish.kg) * 1.12, f.runDir, g.time * (9 + f.thrash * 9), 1);
  }
  drawPier(ctx, g, g.time, sky);
  const tip = drawAngler(ctx, g, g.time);
  drawLineAndBobber(tip);
  drawParticles(ctx, g);

  if (g.phase !== 'title') drawHud();
  if (g.phase === 'charge') drawCharge();
  if (g.phase === 'fight') drawFightHud();

  // message + hint
  if (g.messageT > 0 && g.message) {
    ctx.font = '600 19px Georgia, serif';
    const w = ctx.measureText(g.message).width + 44;
    const my = g.phase === 'fight' ? 192 : 118;
    ctx.fillStyle = 'rgba(12,28,40,0.82)';
    roundRect(ctx, (W - w) / 2, my, w, 40, 12); ctx.fill();
    ctx.fillStyle = '#f4ecd8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(g.message, W / 2, my + 21);
  }
  const hint = hintText();
  if (hint && !['shop', 'log', 'help', 'caught', 'dayend', 'title'].includes(g.phase)) {
    ctx.font = '600 15.5px Georgia, serif';
    const w = ctx.measureText(hint).width + 36;
    ctx.fillStyle = 'rgba(12,28,40,0.66)';
    roundRect(ctx, (W - w) / 2, H - 96, w, 32, 10); ctx.fill();
    ctx.fillStyle = '#d9e8ee'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(hint, W / 2, H - 79);
  }
  g.toasts.forEach((t, i) => {
    ctx.globalAlpha = clamp(1 - (t.t - 2.6) / 0.8, 0, 1);
    ctx.font = '700 19px Georgia, serif';
    const w = ctx.measureText(t.text).width + 40;
    ctx.fillStyle = 'rgba(12,28,40,0.85)';
    roundRect(ctx, (W - w) / 2, 168 + i * 44, w, 38, 11); ctx.fill();
    ctx.fillStyle = t.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(t.text, W / 2, 188 + i * 44);
    ctx.globalAlpha = 1;
  });

  if (g.phase === 'title') drawTitle();
  else if (g.phase === 'caught') drawCaught();
  else if (g.phase === 'shop') drawShop();
  else if (g.phase === 'log') drawLog();
  else if (g.phase === 'help') drawHelp();
  else if (g.phase === 'dayend') drawDayEnd();
  if (g.paused) {
    ctx.fillStyle = 'rgba(10,22,32,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f4ecd8'; ctx.font = '700 44px Georgia, serif';
    ctx.textAlign = 'center'; ctx.fillText('Paused — P to resume', W / 2, H / 2);
  }
}

function drawTitle() {
  ctx.fillStyle = 'rgba(10,22,32,0.34)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 92px Georgia, serif';
  ctx.strokeStyle = 'rgba(40,26,10,0.85)'; ctx.lineWidth = 10;
  ctx.strokeText('Lantern Tide', W / 2, 150);
  ctx.fillText('Lantern Tide', W / 2, 150);
  ctx.fillStyle = '#f4ecd8'; ctx.font = 'italic 600 24px Georgia, serif';
  ctx.fillText('a day on the pier — cast, read the bobber, mind the tension', W / 2, 196);
  const known = Object.keys(save.collection).length;
  ctx.font = '600 18px Georgia, serif'; ctx.fillStyle = '#d9e8ee';
  ctx.fillText(`Day ${g.day} · 🪙 ${save.coins} · ${known}/${SPECIES.length} species in the log · best ${save.bestKg.toFixed(1)} kg`, W / 2, 238);
  button(W / 2 - 150, 276, 300, 62, '🎣  Start the day', () => newDay(), { size: 24, fill: 'rgba(46,94,110,0.95)' });
  button(W / 2 - 150, 352, 300, 52, 'How to fish', () => openPanel('help'), { size: 20 });
  ctx.font = '600 16px Georgia, serif'; ctx.fillStyle = 'rgba(244,236,216,0.85)';
  ctx.fillText('Four spots · six baits · dawn bass, dusk trout, and things that only rise by lantern light', W / 2, 452);
}

function drawCaught() {
  const f = g.caughtFish;
  panel(340, 92, 600, 500, '');
  ctx.textAlign = 'center';
  ctx.fillStyle = RARITY_COLORS[f.sp.rarity];
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`${'★'.repeat(f.sp.rarity)} ${RARITY_NAMES[f.sp.rarity].toUpperCase()} ${'★'.repeat(f.sp.rarity)}`, W / 2, 152);
  ctx.fillStyle = '#33404e'; ctx.font = '900 46px Georgia, serif';
  ctx.fillText(f.sp.name, W / 2, 202);
  // the fish, big, in a wash of water
  const grad = ctx.createLinearGradient(0, 226, 0, 396);
  grad.addColorStop(0, '#7fc4d8'); grad.addColorStop(1, '#2e6b8a');
  ctx.fillStyle = grad;
  roundRect(ctx, 400, 226, 480, 170, 14); ctx.fill();
  drawFish(ctx, f.sp, W / 2, 312, clamp(fishLength(f.kg) * 1.7, 180, 330), 1, g.time * 5, 1);
  ctx.fillStyle = '#33404e'; ctx.font = '700 26px Georgia, serif';
  ctx.fillText(`${f.kg.toFixed(2)} kg · ${f.cm} cm · worth ${f.value} coins`, W / 2, 442);
  const isNew = !save.collection[f.sp.id];
  const isBest = save.collection[f.sp.id] && f.kg > save.collection[f.sp.id].bestKg;
  ctx.font = 'italic 600 18px Georgia, serif'; ctx.fillStyle = '#8a6844';
  ctx.fillText(isNew ? '✦ New species for the log!' : isBest ? '✦ Your biggest yet!' : `Caught at ${g.spot.name}, ${fmtClock(g.clock)}`, W / 2, 476);
  button(430, 500, 200, 56, '🧺 Keep it', () => keepFish(false), { size: 21, fill: 'rgba(46,94,110,0.95)' });
  button(650, 500, 200, 56, '🌊 Release', () => keepFish(true), { size: 21, fill: 'rgba(90,110,90,0.92)' });
}

function drawShop() {
  panel(190, 62, 900, 596, '🛖 The Pier Shop');
  ctx.fillStyle = '#8a6844'; ctx.font = '700 21px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText(`🪙 ${save.coins} coins`, 1060, 108);
  const tabs = [['sell', 'Sell catch'], ['rod', 'Rods'], ['line', 'Lines'], ['bait', 'Baits']];
  tabs.forEach(([id, label], i) => {
    button(220 + i * 170, 122, 158, 42, label, () => { g.shopTab = id; },
      { active: g.shopTab === id, fill: g.shopTab === id ? 'rgba(46,94,110,0.95)' : 'rgba(120,100,70,0.85)', size: 17 });
  });
  ctx.textAlign = 'left';
  if (g.shopTab === 'sell') {
    const kept = g.today.filter((e) => !e.released && !e.sold);
    ctx.fillStyle = '#33404e'; ctx.font = '600 19px Georgia, serif';
    if (!kept.length) ctx.fillText('The bucket is empty. The fish are still out there, being smug.', 230, 216);
    kept.slice(0, 9).forEach((e, i) => {
      ctx.fillStyle = RARITY_COLORS[e.rarity]; ctx.font = '700 18px Georgia, serif';
      ctx.fillText('★'.repeat(e.rarity), 230, 212 + i * 36);
      ctx.fillStyle = '#33404e'; ctx.font = '600 19px Georgia, serif';
      ctx.fillText(`${e.name} — ${e.kg.toFixed(2)} kg · ${e.cm} cm · ${e.at}`, 330, 212 + i * 36);
      ctx.textAlign = 'right'; ctx.fillText(`${e.value} 🪙`, 1050, 212 + i * 36); ctx.textAlign = 'left';
    });
    const sum = kept.reduce((s, e) => s + e.value, 0);
    button(430, 560, 420, 58, sum ? `Sell all for ${sum} coins` : 'Nothing to sell', sellAll,
      { size: 22, fill: sum ? 'rgba(46,94,110,0.95)' : 'rgba(120,120,120,0.8)' });
  } else {
    const items = g.shopTab === 'rod' ? RODS : g.shopTab === 'line' ? LINES : BAITS;
    const equipped = g.shopTab === 'rod' ? g.rodId : g.shopTab === 'line' ? g.lineId : g.baitId;
    items.forEach((item, i) => {
      const y = 188 + i * 66;
      const owned = save.owned.includes(item.id);
      ctx.fillStyle = equipped === item.id ? 'rgba(127,201,138,0.28)' : 'rgba(120,100,70,0.12)';
      roundRect(ctx, 220, y, 840, 58, 11); ctx.fill();
      ctx.fillStyle = '#33404e'; ctx.font = '700 21px Georgia, serif';
      ctx.fillText(item.name, 242, y + 26);
      ctx.font = 'italic 600 16px Georgia, serif'; ctx.fillStyle = '#6b5a44';
      const stat = item.cast ? `cast ×${item.cast} · control ×${item.control}` : item.strength ? `strength ×${item.strength}` : '';
      ctx.fillText(`${item.blurb}${stat ? '  ·  ' + stat : ''}`, 242, y + 48);
      const label = equipped === item.id ? '✓ Equipped' : owned ? 'Equip' : `${item.price} 🪙 Buy`;
      button(900, y + 9, 140, 40, label, () => buyOrEquip(g.shopTab, item),
        { size: 16, fill: equipped === item.id ? 'rgba(90,140,90,0.92)' : save.coins >= item.price || owned ? 'rgba(46,94,110,0.95)' : 'rgba(140,110,90,0.85)' });
    });
  }
  button(1010, 76, 52, 44, '✕', () => openPanel('shop'), { size: 20, fill: 'rgba(140,80,60,0.92)' });
}

function drawLog() {
  panel(150, 52, 980, 616, '📖 The Catch Log');
  ctx.fillStyle = '#8a6844'; ctx.font = '600 17px Georgia, serif'; ctx.textAlign = 'left';
  const known = SPECIES.filter((s) => save.collection[s.id]).length;
  ctx.fillText(`${known}/${SPECIES.length} species · best ${save.bestKg.toFixed(1)} kg · released luck +${save.karma}`, 180, 118);
  // species grid
  SPECIES.forEach((sp, i) => {
    const col = i % 5, row = Math.floor(i / 5);
    const x = 180 + col * 188, y = 130 + row * 124;
    const c = save.collection[sp.id];
    ctx.fillStyle = c ? 'rgba(127,196,216,0.35)' : 'rgba(90,90,90,0.16)';
    roundRect(ctx, x, y, 176, 112, 11); ctx.fill();
    if (c) drawFish(ctx, sp, x + 88, y + 42, 86, 1, g.time * 4 + i, 1);
    else {
      ctx.save(); ctx.globalAlpha = 0.35;
      drawFish(ctx, { ...sp, body: '#5a6a72', belly: '#5a6a72', fin: '#46545c', pattern: 'plain' }, x + 88, y + 42, 86, 1, 0, 1);
      ctx.restore();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = c ? '#33404e' : '#8a8a8a'; ctx.font = '700 16px Georgia, serif';
    ctx.fillText(c ? sp.name : '???', x + 88, y + 88);
    ctx.font = '600 13.5px Georgia, serif'; ctx.fillStyle = RARITY_COLORS[sp.rarity];
    ctx.fillText(c ? `${'★'.repeat(sp.rarity)} ×${c.count} · best ${c.bestKg.toFixed(1)}kg` : '★'.repeat(sp.rarity), x + 88, y + 107);
    ctx.textAlign = 'left';
  });
  // today's catch
  const y0 = 522;
  ctx.fillStyle = '#33404e'; ctx.font = '700 19px Georgia, serif';
  const keptValue = g.today.filter((e) => !e.released).reduce((s, e) => s + e.value, 0);
  ctx.fillText(`Today: ${g.today.length} caught · bucket worth ${keptValue} · sold ${g.soldToday} · released ${g.releasedToday}`, 180, y0);
  ctx.font = '600 15.5px Georgia, serif'; ctx.fillStyle = '#5a4a38';
  const lineText = g.today.length
    ? g.today.map((e) => `${e.name} ${e.kg.toFixed(1)}kg${e.released ? ' (released)' : e.sold ? ' (sold)' : ''}`).join(' · ')
    : 'Nothing yet — the day is young and the water is patient.';
  wrapText(lineText, 180, y0 + 30, 920, 22, 3);
  button(1050, 66, 52, 44, '✕', () => openPanel('log'), { size: 20, fill: 'rgba(140,80,60,0.92)' });
}

function wrapText(text, x, y, maxW, lh, maxLines) {
  const words = text.split(' ');
  let lineStr = '', lines = 0;
  for (const word of words) {
    if (ctx.measureText(lineStr + word).width > maxW && lineStr) {
      ctx.fillText(lineStr, x, y + lines * lh); lines++; lineStr = '';
      if (lines >= maxLines) return;
    }
    lineStr += word + ' ';
  }
  if (lineStr && lines < maxLines) ctx.fillText(lineStr, x, y + lines * lh);
}

function drawHelp() {
  panel(290, 66, 700, 588, 'How to fish');
  const rows = [
    ['🎯 Cast', 'Hold SPACE / mouse to charge, release to throw. Farther casts fish deeper water.'],
    ['👀 Read the bobber', 'Nibbles are lies — small dips, rings, a shadow circling. Hook only when it PLUNGES with a !'],
    ['⚡ Hook', 'Press SPACE / click inside the plunge window. Too early or late and it spits the bait.'],
    ['🎣 Fight', 'HOLD to reel. Keep tension in the green: red snaps the line, slack lets it shake free.'],
    ['↔ Steer', 'A / D (or ← →) against the run to bleed off tension. Ease off when it surges.'],
    ['📍 Spots & hours', '1–4 move spots. Bass at dawn, trout at dusk, catfish and worse after dark.'],
    ['🪱 Bait & gear', 'Q cycles bait; each species has favourites. Sell the bucket, buy rods, lines, lures.'],
    ['✎ Pier order', 'Fill the daily order for a bonus. Releasing fish builds luck for rarer bites.'],
    ['🌙 The day', '06:00–22:00. Weather changes the bite. The lantern spot wakes up at night…'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 146 + i * 54;
    ctx.fillStyle = '#33404e'; ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(k, 330, y);
    ctx.font = '600 16.5px Georgia, serif'; ctx.fillStyle = '#5a4a38';
    wrapText(v, 330, y + 24, 620, 21, 2);
  });
  button(910, 80, 52, 44, '✕', () => openPanel('help'), { size: 20, fill: 'rgba(140,80,60,0.92)' });
}

function drawDayEnd() {
  const s = g.daySummary;
  panel(340, 110, 600, 470, `🌙 Day ${g.day} is done`);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#33404e'; ctx.font = '700 24px Georgia, serif';
  ctx.fillText(`${s.count} fish caught · ${s.kept} kept · bucket worth ${s.value} coins`, W / 2, 216);
  if (s.best) {
    const sp = SPECIES.find((x) => x.id === s.best.id);
    const grad = ctx.createLinearGradient(0, 240, 0, 380);
    grad.addColorStop(0, '#7fc4d8'); grad.addColorStop(1, '#2e6b8a');
    ctx.fillStyle = grad; roundRect(ctx, 420, 240, 440, 140, 14); ctx.fill();
    if (sp) drawFish(ctx, sp, W / 2, 310, clamp(fishLength(s.best.kg) * 1.7, 170, 340), 1, g.time * 5, 1);
    ctx.fillStyle = '#33404e'; ctx.font = '700 22px Georgia, serif';
    ctx.fillText(`Best of the day: ${s.best.name}, ${s.best.kg.toFixed(2)} kg`, W / 2, 420);
  } else {
    ctx.font = 'italic 600 20px Georgia, serif'; ctx.fillStyle = '#6b5a44';
    ctx.fillText('Not a single fish. The gulls send their regards.', W / 2, 320);
  }
  ctx.font = '900 30px Georgia, serif'; ctx.fillStyle = '#8a6844';
  ctx.fillText(s.grade, W / 2, 468);
  button(430, 496, 200, 56, '🛖 Sell & shop', () => { g.prevPhase = 'dayend'; g.phase = 'shop'; }, { size: 19, fill: 'rgba(120,100,70,0.92)' });
  button(650, 496, 200, 56, '☀ Next day', () => { g.day++; newDay(); }, { size: 21, fill: 'rgba(46,94,110,0.95)' });
}

// ---- input ---------------------------------------------------------------

function press() {
  if (g.paused) return;
  if (g.phase === 'idle') startCharge();
  else if (g.phase === 'bite') hookFish();
  else if (g.phase === 'wait') jig();
  else if (g.phase === 'fight') g.reeling = true;
}
function release() {
  if (g.phase === 'charge') releaseCast();
  g.reeling = false;
}

const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === ' ' || k === 'enter') { e.preventDefault(); if (!g.holding) { g.holding = true; press(); } }
  else if (k === 'a' || k === 'arrowleft') g.steer = -1;
  else if (k === 'd' || k === 'arrowright') g.steer = 1;
  else if (['1', '2', '3', '4'].includes(k)) setSpot(SPOTS[Number(k) - 1]);
  else if (k === 'q' || k === 'e') cycleBait();
  else if (k === 'b') openPanel('shop');
  else if (k === 'l') openPanel('log');
  else if (k === 'h') openPanel('help');
  else if (k === 'm') setMuted(!isMuted());
  else if (k === 'p' || k === 'escape') {
    if (['shop', 'log', 'help'].includes(g.phase)) openPanel(g.phase);
    else g.paused = !g.paused;
  }
});
addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === ' ' || k === 'enter') { g.holding = false; release(); }
  if ((k === 'a' || k === 'arrowleft') && g.steer === -1) g.steer = keys.has('d') ? 1 : 0;
  if ((k === 'd' || k === 'arrowright') && g.steer === 1) g.steer = keys.has('a') ? -1 : 0;
});

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}
canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e);
  const hit = [...g.buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { hit.action(); return; }
  if (!g.holding) { g.holding = true; press(); }
});
addEventListener('pointerup', () => { if (g.holding) { g.holding = false; release(); } });

function resize() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = W; canvas.height = H;
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
}
addEventListener('resize', resize);
resize();

// ---- boot ----------------------------------------------------------------

spawnAmbient();
g.weather = rng.pick(WEATHERS);
if (shotMode) stageShot(g, shotMode, { SPECIES, SPOTS, WEATHERS, rollFish, fishLength, spawnAmbient, save, fmtClock });

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for the end-to-end test: drive the same actions a player can.
window.__game = {
  g, save, newDay, startCharge, releaseCast, hookFish, keepFish, sellAll, setSpot, cycleBait,
  species: SPECIES, spots: SPOTS,
  forceBite() { if (g.phase === 'wait') { g.waitT = 0; } },
  setClock(mins) { g.clock = mins; },
};
