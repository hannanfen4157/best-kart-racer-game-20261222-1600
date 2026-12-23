// Race simulation: karts, AI drivers, item crates, hazards, laps and places.
// Pure fixed-step logic with no DOM access, so staged screenshots can run the
// exact same simulation headlessly through an autopilot.
import { KART_RADIUS, RACERS, TOTAL_LAPS, ITEM_KEYS } from './config.js';
import { buildScenery, buildTrack, lateralOffset, nearestIndex, pointAt } from './track.js';
import { makeRng, rngPick, rngRange } from './random.js';

const MAX_SPEED = 330;
const ACCEL = 265;
const BRAKE = 420;
const REVERSE_MAX = 90;
const TURN_RATE = 2.65;
const BOOST_SPEED = 470;
const SPIN_TIME = 1.15;

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createRace(seed) {
  const track = buildTrack();
  const rng = makeRng(seed * 104729 + 7);
  const scenery = buildScenery(track, seed);

  const karts = RACERS.map((r, i) => {
    // Two-wide grid behind the start line, pole position at the front.
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -38 : 38;
    const idx = track.startIndex - 6 - row * 7;
    const spot = pointAt(track, idx, col);
    return {
      id: i,
      name: r.name,
      body: r.body,
      trim: r.trim,
      skill: r.skill,
      isPlayer: i === 0,
      x: spot.x, y: spot.y, angle: spot.angle,
      speed: 0,
      sample: ((Math.round(idx) % track.count) + track.count) % track.count,
      progress: idx - track.startIndex, // unwrapped samples relative to the line
      lap: 1,
      lapStart: 0,
      lapTimes: [],
      finished: false,
      finishTime: null,
      place: i + 1,
      item: null,
      boost: 0,
      shield: 0,
      spin: 0,
      offTrack: false,
      lane: rngRange(rng, -42, 42),
      laneTimer: rngRange(rng, 2, 6),
      aiItemTimer: rngRange(rng, 2.5, 6),
      wheel: 0,
    };
  });

  // Item crates in rows of three across the ribbon, evenly around the lap.
  const crates = [];
  const crateRows = 9;
  for (let r = 0; r < crateRows; r++) {
    const idx = track.startIndex + Math.floor(((r + 1) / (crateRows + 1)) * track.count);
    for (const lane of [-46, 0, 46]) {
      const p = pointAt(track, idx, lane);
      crates.push({ x: p.x, y: p.y, index: idx, lane, ready: true, timer: 0, bob: rng() * Math.PI * 2 });
    }
  }

  return {
    seed, track, scenery, karts, crates,
    hazards: [], // dropped tumbleweeds
    particles: [],
    rng,
    phase: 'countdown', // countdown -> racing -> finished (player done)
    countdown: 3.999,
    time: 0,
    message: '',
    messageTimer: 0,
    player: karts[0],
  };
}

function say(race, text, seconds = 2.2) {
  race.message = text;
  race.messageTimer = seconds;
}

function spawnPuffs(race, x, y, color, n, spread = 60, life = 0.55, size = 7) {
  for (let i = 0; i < n; i++) {
    const a = race.rng() * Math.PI * 2;
    const v = race.rng() * spread;
    race.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.6 + race.rng() * 0.7), maxLife: life, color,
      size: size * (0.6 + race.rng() * 0.9),
    });
  }
}

export function useItem(race, kart) {
  if (!kart.item || kart.spin > 0 || kart.finished) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'chili') {
    kart.boost = Math.max(kart.boost, 1.9);
    spawnPuffs(race, kart.x, kart.y, '#ff8a3c', 14, 90, 0.5, 9);
    if (kart.isPlayer) say(race, 'TURBO CHILI! 🔥');
  } else if (item === 'shield') {
    kart.shield = 9;
    if (kart.isPlayer) say(race, 'CACTUS SHIELD UP 🌵');
  } else if (item === 'weed') {
    const bx = kart.x - Math.cos(kart.angle) * 34;
    const by = kart.y - Math.sin(kart.angle) * 34;
    race.hazards.push({ x: bx, y: by, owner: kart.id, age: 0, spin: race.rng() * 6 });
    if (kart.isPlayer) say(race, 'TUMBLEWEED DROPPED 🌀');
  }
  return true;
}

function spinOut(race, kart) {
  if (kart.shield > 0) {
    kart.shield = 0;
    spawnPuffs(race, kart.x, kart.y, '#3fbf5a', 16, 110, 0.6, 8);
    if (kart.isPlayer) say(race, 'SHIELD SAVED YOU! 🌵');
    return;
  }
  kart.spin = SPIN_TIME;
  kart.speed *= 0.25;
  spawnPuffs(race, kart.x, kart.y, '#e8c07a', 18, 120, 0.7, 9);
  if (kart.isPlayer) say(race, 'SPUN OUT! 💫');
}

// Steering/throttle decision for an AI kart (and the shot-mode autopilot,
// which drives the player kart with skill 1.02 so staged finishes are wins).
export function aiControls(race, kart, skillBoost = 0) {
  const lookahead = 16 + Math.abs(kart.speed) * 0.055;
  const target = pointAt(race.track, kart.sample + lookahead, kart.lane);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = wrapAngle(desired - kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  // Brake for sharp bends ahead: compare track heading now vs further on.
  const ahead = pointAt(race.track, kart.sample + 34, 0);
  const here = race.track.samples[kart.sample];
  const bend = Math.abs(wrapAngle(ahead.angle - Math.atan2(here.ty, here.tx)));
  const cornerSpeed = MAX_SPEED * (kart.skill + skillBoost) * (bend > 0.85 ? 0.52 : bend > 0.5 ? 0.68 : bend > 0.28 ? 0.84 : 1);
  const throttle = kart.speed < cornerSpeed ? 1 : 0;
  const brake = kart.speed > cornerSpeed + 55 ? 1 : 0;
  return { steer, throttle, brake };
}

function stepKart(race, kart, controls, dt) {
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 9;
    kart.speed = Math.max(0, kart.speed - 260 * dt);
  } else {
    const grip = kart.offTrack ? 0.62 : 1;
    const speedFactor = Math.min(1, Math.abs(kart.speed) / 120);
    kart.angle += controls.steer * TURN_RATE * grip * speedFactor * dt * (kart.speed < 0 ? -1 : 1);
    const top = (kart.boost > 0 ? BOOST_SPEED : MAX_SPEED) * (kart.isPlayer ? 1 : kart.skill);
    if (controls.throttle) kart.speed += ACCEL * dt * (kart.boost > 0 ? 1.5 : 1);
    if (controls.brake) {
      kart.speed -= (kart.speed > 4 ? BRAKE : ACCEL * 0.55) * dt;
    }
    // Rolling drag toward the (possibly sand-reduced) top speed.
    const cap = kart.offTrack && kart.boost <= 0 ? top * 0.46 : top;
    if (kart.speed > cap) kart.speed = Math.max(cap, kart.speed - 300 * dt);
    kart.speed = Math.max(-REVERSE_MAX, kart.speed);
    if (!controls.throttle && !controls.brake) {
      const drag = 90 * dt;
      kart.speed = Math.abs(kart.speed) <= drag ? 0 : kart.speed - Math.sign(kart.speed) * drag;
    }
  }
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;
  kart.wheel += kart.speed * dt * 0.09;

  // Track position bookkeeping.
  const prevSample = kart.sample;
  kart.sample = nearestIndex(race.track, kart.x, kart.y, kart.sample);
  let delta = kart.sample - prevSample;
  if (delta > race.track.count / 2) delta -= race.track.count;
  if (delta < -race.track.count / 2) delta += race.track.count;
  kart.progress += delta;
  kart.offTrack = Math.abs(lateralOffset(race.track, kart.sample, kart.x, kart.y)) > race.track.halfWidth;

  // Dust when charging through sand, flames while boosting.
  if (kart.offTrack && Math.abs(kart.speed) > 90 && race.rng() < 0.5) {
    spawnPuffs(race, kart.x, kart.y, '#dcab5e', 1, 40, 0.6, 8);
  }
  if (kart.boost > 0) {
    const bx = kart.x - Math.cos(kart.angle) * 22;
    const by = kart.y - Math.sin(kart.angle) * 22;
    race.particles.push({
      x: bx, y: by, vx: -Math.cos(kart.angle) * 60, vy: -Math.sin(kart.angle) * 60,
      life: 0.32, maxLife: 0.32, color: race.rng() < 0.5 ? '#ff8a3c' : '#ffd23f', size: 10,
    });
  }

  // Lap / finish detection from unwrapped progress.
  if (!kart.finished && race.phase !== 'countdown') {
    const lapsDone = Math.floor(kart.progress / race.track.count);
    if (lapsDone >= TOTAL_LAPS) {
      kart.finished = true;
      kart.finishTime = race.time;
      kart.lapTimes.push(race.time - kart.lapStart);
      if (kart.isPlayer) {
        race.phase = 'finished';
        say(race, 'FINISH! 🏁', 4);
      }
    } else if (lapsDone + 1 > kart.lap && kart.progress > 0) {
      kart.lap = lapsDone + 1;
      kart.lapTimes.push(race.time - kart.lapStart);
      kart.lapStart = race.time;
      if (kart.isPlayer) {
        say(race, kart.lap === TOTAL_LAPS ? 'FINAL LAP! 🔔' : `LAP ${kart.lap} / ${TOTAL_LAPS}`);
      }
    }
  }
}

function updatePlaces(race) {
  const sorted = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, i) => { k.place = i + 1; });
  race.standings = sorted;
}

// controls: {steer:-1..1, throttle:0/1, brake:0/1, useItem:boolean} for the
// player; when autopilot is true the player kart is AI-driven instead.
export function stepRace(race, controls, dt, autopilot = false) {
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.time = 0;
      for (const k of race.karts) k.lapStart = 0;
      say(race, 'GO! 🏁', 1.4);
    }
    return;
  }
  race.time += dt;
  race.messageTimer = Math.max(0, race.messageTimer - dt);

  for (const kart of race.karts) {
    let c;
    if (kart.isPlayer && !autopilot) {
      c = controls;
      if (controls.useItem) useItem(race, kart);
    } else {
      c = aiControls(race, kart, kart.isPlayer ? 0.012 : 0);
      kart.laneTimer -= dt;
      if (kart.laneTimer <= 0) {
        kart.lane = rngRange(race.rng, -46, 46);
        kart.laneTimer = rngRange(race.rng, 2.5, 6);
      }
      if (kart.item) {
        kart.aiItemTimer -= dt;
        if (kart.aiItemTimer <= 0) {
          useItem(race, kart);
          kart.aiItemTimer = rngRange(race.rng, 2.5, 6);
        }
      }
    }
    if (kart.finished) c = aiControls(race, kart, -0.25); // victory cruise
    stepKart(race, kart, c, dt);
  }

  // Gentle kart-to-kart bumping.
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i];
      const b = race.karts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = KART_RADIUS * 1.7;
      if (d2 > 0.01 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.5;
        a.x -= dx * push; a.y -= dy * push;
        b.x += dx * push; b.y += dy * push;
        const slower = Math.min(a.speed, b.speed);
        a.speed = slower + (a.speed - slower) * 0.6;
        b.speed = slower + (b.speed - slower) * 0.6;
      }
    }
  }

  // Item crates.
  for (const crate of race.crates) {
    if (!crate.ready) {
      crate.timer -= dt;
      if (crate.timer <= 0) crate.ready = true;
      continue;
    }
    for (const kart of race.karts) {
      if (kart.item || kart.finished) continue;
      const dx = kart.x - crate.x;
      const dy = kart.y - crate.y;
      if (dx * dx + dy * dy < 34 * 34) {
        kart.item = rngPick(race.rng, ITEM_KEYS);
        crate.ready = false;
        crate.timer = 6;
        spawnPuffs(race, crate.x, crate.y, '#ffd23f', 10, 80, 0.45, 7);
        if (kart.isPlayer) say(race, 'GOT AN ITEM! Press SPACE');
        break;
      }
    }
  }

  // Tumbleweed hazards.
  for (const h of race.hazards) {
    h.age += dt;
    h.spin += dt * 4;
    h.x += Math.cos(h.spin * 0.3) * 6 * dt;
    for (const kart of race.karts) {
      if (kart.finished || kart.spin > 0) continue;
      if (h.owner === kart.id && h.age < 1.2) continue;
      const dx = kart.x - h.x;
      const dy = kart.y - h.y;
      if (dx * dx + dy * dy < 30 * 30) {
        h.age = 999;
        spinOut(race, kart);
        break;
      }
    }
  }
  race.hazards = race.hazards.filter((h) => h.age < 25);

  // Particles.
  for (const p of race.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
  }
  race.particles = race.particles.filter((p) => p.life > 0);

  updatePlaces(race);
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
