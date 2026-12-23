// Prism Pier Kart — an original top-down kart racer.
// Eight karts, three laps around a lantern-lit harbour circuit, item crates,
// drift boosts and bubble traps. Pure canvas, no assets, no network.
'use strict';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';
const SEED = parseInt(params.get('seed') || '7', 10) || 7;

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry(SEED);
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
const fmtTime = (s) => {
  if (!isFinite(s) || s == null) return '--:--.-';
  const m = Math.floor(s / 60), sec = s - m * 60;
  return m + ':' + (sec < 10 ? '0' : '') + sec.toFixed(1);
};

// ---------------------------------------------------------------- track ----
const CONTROL = [
  [0, -520], [520, -570], [905, -385], [985, -55], [745, 175], [825, 515],
  [475, 765], [55, 705], [-265, 865], [-685, 725], [-945, 415], [-815, 55],
  [-1025, -265], [-700, -565], [-320, -465],
];
const TRACK_W = 168;               // asphalt width in world units
const HALF_W = TRACK_W / 2;
const SAMPLES = [];                // {x,y,tx,ty,nx,ny,curve}
(function buildTrack() {
  const per = 42, n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      SAMPLES.push({ x, y, tx: 1, ty: 0, nx: 0, ny: 1, curve: 0 });
    }
  }
  const N = SAMPLES.length;
  for (let i = 0; i < N; i++) {
    const a = SAMPLES[(i - 2 + N) % N], b = SAMPLES[(i + 2) % N];
    let dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const s = SAMPLES[i];
    s.tx = dx; s.ty = dy; s.nx = -dy; s.ny = dx;
  }
  for (let i = 0; i < N; i++) {
    const a = SAMPLES[i], b = SAMPLES[(i + 26) % N];
    a.curve = Math.abs(angDiff(Math.atan2(b.ty, b.tx), Math.atan2(a.ty, a.tx)));
  }
})();
const N = SAMPLES.length;
const ITEM_ROWS = [0.16, 0.40, 0.64, 0.87].map((f) => Math.floor(f * N));
const BOOST_PADS = [0.29, 0.55, 0.78].map((f) => Math.floor(f * N));

function sampleAt(prog) {
  const i = ((Math.floor(prog) % N) + N) % N;
  const j = (i + 1) % N, f = prog - Math.floor(prog);
  const a = SAMPLES[i], b = SAMPLES[j];
  return {
    x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f),
    tx: lerp(a.tx, b.tx, f), ty: lerp(a.ty, b.ty, f),
    nx: lerp(a.nx, b.nx, f), ny: lerp(a.ny, b.ny, f),
    curve: a.curve, idx: i,
  };
}
function nearestIdx(x, y, hint) {
  let best = hint, bestD = Infinity;
  for (let k = -46; k <= 46; k++) {
    const i = (((hint + k) % N) + N) % N;
    const s = SAMPLES[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
}

// ---------------------------------------------------------------- karts ----
const RACERS = [
  { name: 'YOU',   body: '#ffcf3f', trim: '#e23b3b', helmet: '#2b6cb0' },
  { name: 'Miso',  body: '#ff7a59', trim: '#7c2d12', helmet: '#fff3e0' },
  { name: 'Pico',  body: '#4cc9f0', trim: '#123a6d', helmet: '#ff5d8f' },
  { name: 'Juno',  body: '#b388ff', trim: '#3d1d7a', helmet: '#ffe082' },
  { name: 'Bram',  body: '#69d66f', trim: '#14532d', helmet: '#263238' },
  { name: 'Sable', body: '#f4f1de', trim: '#c0392b', helmet: '#c0392b' },
  { name: 'Otto',  body: '#ff9f1c', trim: '#5b3413', helmet: '#1565c0' },
  { name: 'Wren',  body: '#ef476f', trim: '#5e1030', helmet: '#a7f3d0' },
];
const LAPS = 3;
let karts = [], crates = [], bubbles = [], particles = [], skids = [];
let state = 'title';           // title | countdown | race | finished
let paused = false, muted = false;
let raceTime = 0, countT = 0, message = '', messageT = 0;
let finishOrder = [], finalStandings = [], shotFreeze = false;
let cam = { x: 0, y: -520, scale: H / 900 };
let decor = [];

function makeKart(i) {
  const r = RACERS[i];
  return {
    i, name: r.name, body: r.body, trim: r.trim, helmet: r.helmet,
    isPlayer: i === 0,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
    prog: 0, idx: 0, lane: 0, skill: 0.9 + rng() * 0.14,
    wobble: rng() * Math.PI * 2,
    item: null, itemT: 0, boostT: 0, shieldT: 0, spinT: 0, drift: 0,
    lapStart: 0, lapTimes: [], finished: false, finishTime: 0,
    offTrack: false, wheelSpin: 0,
  };
}

function gridSlot(slot) {
  // Two columns behind the start line, pole position closest to the line.
  const row = Math.floor(slot / 2), col = slot % 2;
  return { prog: -11 - row * 7.5, lane: col === 0 ? -38 : 38 };
}

function placeKart(k, prog, lane) {
  const s = sampleAt(prog);
  k.x = s.x + s.nx * lane;
  k.y = s.y + s.ny * lane;
  k.angle = Math.atan2(s.ty, s.tx);
  k.vx = 0; k.vy = 0; k.speed = 0;
  k.prog = prog; k.idx = s.idx; k.lane = lane;
}

function resetRace(seed) {
  rng = mulberry(seed);
  karts = RACERS.map((_, i) => makeKart(i));
  // Player starts 4th on the grid; AI shuffled around them.
  const order = [1, 2, 3, 0, 4, 5, 6, 7];
  order.forEach((kartIdx, slot) => {
    const g = gridSlot(slot);
    placeKart(karts[kartIdx], g.prog, g.lane);
  });
  crates = [];
  for (const row of ITEM_ROWS) {
    for (const lane of [-46, 0, 46]) {
      const s = sampleAt(row);
      crates.push({ x: s.x + s.nx * lane, y: s.y + s.ny * lane, row, lane, active: true, respawn: 0, bob: rng() * 6 });
    }
  }
  bubbles = []; particles = []; skids = [];
  finishOrder = []; finalStandings = [];
  raceTime = 0; message = ''; messageT = 0; paused = false;
  const p = karts[0];
  cam.x = p.x + 130; cam.y = p.y; cam.scale = H / 940;
  buildDecor();
}

function buildDecor() {
  const r = mulberry(1234);
  decor = [];
  let guard = 0;
  while (decor.length < 150 && guard++ < 4000) {
    const x = -1250 + r() * 2500, y = -820 + r() * 1950;
    let minD = Infinity;
    for (let i = 0; i < N; i += 6) {
      const s = SAMPLES[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < minD) minD = d;
    }
    if (Math.sqrt(minD) < HALF_W + 55) continue;
    const kind = r();
    decor.push({ x, y, kind: kind < 0.55 ? 'tree' : kind < 0.82 ? 'lantern' : 'rock', s: 0.7 + r() * 0.8, hue: r() });
  }
}

// ---------------------------------------------------------------- audio ----
let audioCtx = null;
function beep(freq, dur, type, vol, slideTo) {
  if (muted || SHOT) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, audioCtx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.08, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio is optional */ }
}
const sfx = {
  count: () => beep(440, 0.16, 'square', 0.05),
  go: () => beep(880, 0.4, 'square', 0.07),
  pickup: () => { beep(660, 0.1, 'sine', 0.08); setTimeout(() => beep(990, 0.14, 'sine', 0.08), 70); },
  boost: () => beep(220, 0.45, 'sawtooth', 0.05, 880),
  slip: () => beep(700, 0.4, 'sine', 0.08, 180),
  lap: () => { beep(784, 0.12, 'triangle', 0.09); setTimeout(() => beep(1047, 0.2, 'triangle', 0.09), 110); },
  finish: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.28, 'triangle', 0.1), i * 140)),
};

// --------------------------------------------------------------- driving ---
const ITEMS = {
  boost:  { label: 'Comet Boost', icon: '»', color: '#ff9f1c' },
  bubble: { label: 'Soap Bubble', icon: '○', color: '#7dd3fc' },
  shield: { label: 'Star Shield', icon: '★', color: '#fde68a' },
};
function rollItem(k) {
  const pos = standings().indexOf(k);
  const r = rng();
  if (pos <= 1) return r < 0.45 ? 'bubble' : r < 0.8 ? 'shield' : 'boost';
  if (pos >= 5) return r < 0.62 ? 'boost' : r < 0.85 ? 'shield' : 'bubble';
  return r < 0.42 ? 'boost' : r < 0.72 ? 'bubble' : 'shield';
}
function useItem(k) {
  if (!k.item || k.spinT > 0) return;
  const it = k.item; k.item = null;
  if (it === 'boost') { k.boostT = Math.max(k.boostT, 2.1); if (k.isPlayer) sfx.boost(); }
  if (it === 'shield') { k.shieldT = 6; if (k.isPlayer) sfx.pickup(); }
  if (it === 'bubble') {
    bubbles.push({
      x: k.x - Math.cos(k.angle) * 44, y: k.y - Math.sin(k.angle) * 44,
      owner: k.i, age: 0, r: 17,
    });
    if (k.isPlayer) sfx.pickup();
  }
}
function standings() {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.prog - a.prog;
  });
}
const playerPos = () => standings().indexOf(karts[0]) + 1;
const lapOf = (k) => clamp(Math.floor(k.prog / N) + 1, 1, LAPS);

function aiControl(k, dt) {
  const look = 26 + Math.abs(k.speed) * 0.075;
  const laneWander = Math.sin(raceTime * 0.35 + k.wobble) * 26;
  const s = sampleAt(k.prog + look);
  const tx = s.x + s.nx * (k.lane * 0.4 + laneWander);
  const ty = s.y + s.ny * (k.lane * 0.4 + laneWander);
  const want = Math.atan2(ty - k.y, tx - k.x);
  const diff = angDiff(want, k.angle);
  const steer = clamp(diff * 2.4, -1, 1);
  const curveAhead = sampleAt(k.prog + 34).curve;
  let target = 338 * k.skill * (1 - clamp(curveAhead * 0.85, 0, 0.52));
  // Gentle rubber-banding keeps the pack honest but beatable.
  const gap = k.prog - karts[0].prog;
  if (!k.isPlayer) target *= clamp(1 - gap * 0.00045, 0.93, 1.07);
  if (k.finished) target *= 0.72;
  return {
    steer,
    throttle: k.speed < target ? 1 : 0,
    brake: k.speed > target + 70 ? 1 : 0,
    drift: Math.abs(diff) > 0.62 && k.speed > 225,
  };
}

const keys = {};
let pointer = { down: false, x: 0, y: 0 };
function playerControl(k) {
  let steer = 0, throttle = 0, brake = 0;
  if (keys.ArrowLeft || keys.KeyA) steer -= 1;
  if (keys.ArrowRight || keys.KeyD) steer += 1;
  if (keys.ArrowUp || keys.KeyW) throttle = 1;
  if (keys.ArrowDown || keys.KeyS) brake = 1;
  if (pointer.down && state === 'race') {
    const wx = cam.x + (pointer.x - W / 2) / cam.scale;
    const wy = cam.y + (pointer.y - H / 2) / cam.scale;
    const diff = angDiff(Math.atan2(wy - k.y, wx - k.x), k.angle);
    steer = clamp(diff * 2.2, -1, 1);
    throttle = 1;
    if (Math.abs(diff) > 2.4) { throttle = 0; brake = 1; }
  }
  return { steer, throttle, brake, drift: !!(keys.ShiftLeft || keys.ShiftRight) };
}

function stepKart(k, ctrl, dt) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  const fSpeed = k.vx * fx + k.vy * fy;
  const latX = k.vx - fx * fSpeed, latY = k.vy - fy * fSpeed;
  k.speed = fSpeed;

  if (k.spinT > 0) {
    k.spinT -= dt;
    k.angle += dt * 9;
    k.vx *= Math.pow(0.12, dt); k.vy *= Math.pow(0.12, dt);
  } else {
    const drifting = ctrl.drift && Math.abs(fSpeed) > 165 && ctrl.steer !== 0;
    if (drifting) k.drift = Math.min(1, k.drift + dt * 1.5);
    else if (k.drift > 0) {
      if (k.drift > 0.55) { k.boostT = Math.max(k.boostT, 0.55 + k.drift * 0.6); if (k.isPlayer) sfx.boost(); }
      k.drift = 0;
    }
    const steerRate = (drifting ? 3.1 : 2.25) * clamp(Math.abs(fSpeed) / 150, 0, 1);
    k.angle += ctrl.steer * steerRate * dt * (fSpeed < -5 ? -1 : 1);

    const maxSpeed = k.boostT > 0 ? 478 : k.offTrack ? 205 : 350;
    let accel = 0;
    if (ctrl.throttle && fSpeed < maxSpeed) accel = k.boostT > 0 ? 430 : 300;
    if (ctrl.brake) accel = fSpeed > 30 ? -560 : -210;
    k.vx += fx * accel * dt;
    k.vy += fy * accel * dt;
    // Grip: bleed sideways velocity; drifting keeps more of it.
    const grip = Math.pow(drifting ? 0.55 : 0.0006, dt);
    k.vx -= latX * (1 - grip);
    k.vy -= latY * (1 - grip);
    const drag = Math.pow(k.offTrack ? 0.32 : 0.72, dt);
    if (!ctrl.throttle) { k.vx *= drag; k.vy *= drag; }
    if (drifting && rng() < 0.75) spawnParticle(k.x - fx * 20, k.y - fy * 20, 'smoke');
    if (drifting) skids.push({ x: k.x, y: k.y, a: k.angle, life: 5 });
  }
  if (k.boostT > 0) {
    k.boostT -= dt;
    spawnParticle(k.x - fx * 30, k.y - fy * 30, 'flame');
  }
  if (k.shieldT > 0) k.shieldT -= dt;

  k.x += k.vx * dt;
  k.y += k.vy * dt;
  k.wheelSpin += fSpeed * dt * 0.06;

  // Progress along the centreline (unwrapped) + off-track test.
  const near = nearestIdx(k.x, k.y, k.idx);
  let dIdx = near.idx - k.idx;
  if (dIdx > N / 2) dIdx -= N;
  if (dIdx < -N / 2) dIdx += N;
  const prevLap = Math.floor(k.prog / N);
  k.prog += dIdx;
  k.idx = near.idx;
  k.offTrack = near.dist > HALF_W - 6;
  if (near.dist > HALF_W + 120) {
    // Soft barrier at the island edge: push back toward the asphalt.
    const s = SAMPLES[near.idx];
    const dx = k.x - s.x, dy = k.y - s.y, d = Math.hypot(dx, dy) || 1;
    k.x = s.x + (dx / d) * (HALF_W + 120);
    k.y = s.y + (dy / d) * (HALF_W + 120);
    k.vx *= 0.55; k.vy *= 0.55;
  }
  const newLap = Math.floor(k.prog / N);
  if (state === 'race' && newLap > prevLap && prevLap >= 0) {
    k.lapTimes.push(raceTime - k.lapStart);
    k.lapStart = raceTime;
    if (k.isPlayer && !k.finished) {
      if (newLap >= LAPS) finishRace();
      else {
        message = newLap === LAPS - 1 ? 'FINAL LAP!' : 'LAP ' + (newLap + 1);
        messageT = 2.2; sfx.lap();
      }
    } else if (newLap >= LAPS && !k.finished) {
      k.finished = true; k.finishTime = raceTime; finishOrder.push(k);
    }
  }
}

function spawnParticle(x, y, kind) {
  particles.push({
    x, y, kind, life: kind === 'confetti' ? 2.6 : 0.55,
    vx: (rng() - 0.5) * (kind === 'confetti' ? 130 : 46),
    vy: (rng() - 0.5) * (kind === 'confetti' ? 130 : 46) + (kind === 'confetti' ? 60 : 0),
    s: 3 + rng() * 6, hue: rng() * 360, rot: rng() * 6,
  });
  if (particles.length > 700) particles.splice(0, particles.length - 700);
}

function stepWorld(dt) {
  raceTime += dt;
  for (const k of karts) {
    const ctrl = (k.isPlayer && !shotFreeze && state === 'race' && !autoPilot)
      ? playerControl(k) : aiControl(k, dt);
    stepKart(k, ctrl, dt);
    // AI spends its item a little while after picking it up.
    if (!k.isPlayer && k.item) {
      k.itemT -= dt;
      if (k.itemT <= 0) useItem(k);
    }
  }
  // Kart-on-kart bumps.
  for (let a = 0; a < karts.length; a++) {
    for (let b = a + 1; b < karts.length; b++) {
      const A = karts[a], B = karts[b];
      const dx = B.x - A.x, dy = B.y - A.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 38 * 38 && d2 > 0.01) {
        const d = Math.sqrt(d2), push = (38 - d) / 2;
        const nx = dx / d, ny = dy / d;
        A.x -= nx * push; A.y -= ny * push;
        B.x += nx * push; B.y += ny * push;
        const rel = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
        if (rel < 0) {
          A.vx += nx * rel * 0.6; A.vy += ny * rel * 0.6;
          B.vx -= nx * rel * 0.6; B.vy -= ny * rel * 0.6;
        }
      }
    }
  }
  // Item crates.
  for (const c of crates) {
    if (!c.active) {
      c.respawn -= dt;
      if (c.respawn <= 0) c.active = true;
      continue;
    }
    for (const k of karts) {
      if (k.item || k.spinT > 0) continue;
      const dx = k.x - c.x, dy = k.y - c.y;
      if (dx * dx + dy * dy < 36 * 36) {
        c.active = false; c.respawn = 6;
        k.item = rollItem(k); k.itemT = 1 + rng() * 2.4;
        for (let i = 0; i < 8; i++) spawnParticle(c.x, c.y, 'spark');
        if (k.isPlayer) { sfx.pickup(); message = ITEMS[k.item].label + ' — SPACE to use'; messageT = 1.6; }
        break;
      }
    }
  }
  // Boost pads.
  for (const padIdx of BOOST_PADS) {
    const s = SAMPLES[padIdx];
    for (const k of karts) {
      const dx = k.x - s.x, dy = k.y - s.y;
      if (dx * dx + dy * dy < 44 * 44 && k.boostT < 0.8) {
        k.boostT = 1.15;
        if (k.isPlayer) sfx.boost();
      }
    }
  }
  // Bubble traps.
  for (const bub of bubbles) {
    bub.age += dt;
    for (const k of karts) {
      if (k.i === bub.owner && bub.age < 1.2) continue;
      if (k.spinT > 0) continue;
      const dx = k.x - bub.x, dy = k.y - bub.y;
      if (dx * dx + dy * dy < (bub.r + 20) * (bub.r + 20)) {
        bub.age = 999;
        if (k.shieldT > 0) {
          k.shieldT = 0;
          for (let i = 0; i < 10; i++) spawnParticle(k.x, k.y, 'spark');
          if (k.isPlayer) { message = 'Shield saved you!'; messageT = 1.6; }
        } else {
          k.spinT = 1.25; k.item = null;
          for (let i = 0; i < 12; i++) spawnParticle(k.x, k.y, 'bubblePop');
          if (k.isPlayer) { sfx.slip(); message = 'You slipped on a soap bubble!'; messageT = 1.8; }
        }
        break;
      }
    }
  }
  bubbles = bubbles.filter((b) => b.age < 26);
  for (const p of particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 4; }
  particles = particles.filter((p) => p.life > 0);
  for (const s of skids) s.life -= dt;
  skids = skids.filter((s) => s.life > 0);
  if (messageT > 0) messageT -= dt;
}

let autoPilot = false;
function finishRace() {
  const p = karts[0];
  p.finished = true; p.finishTime = raceTime;
  finishOrder.push(p);
  const rest = karts.filter((k) => !k.finished).sort((a, b) => b.prog - a.prog);
  finalStandings = [...finishOrder, ...rest];
  state = 'finished';
  sfx.finish();
  for (let i = 0; i < 130; i++) {
    spawnParticle(p.x + (rng() - 0.5) * 520, p.y - 160 - rng() * 220, 'confetti');
  }
  try {
    const best = parseFloat(localStorage.getItem('prism-pier-best') || '0');
    if (!best || raceTime < best) localStorage.setItem('prism-pier-best', String(raceTime));
  } catch (e) { /* storage optional */ }
}

// -------------------------------------------------------------- rendering --
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function trackPath() {
  ctx.beginPath();
  ctx.moveTo(SAMPLES[0].x, SAMPLES[0].y);
  for (let i = 1; i < N; i++) ctx.lineTo(SAMPLES[i].x, SAMPLES[i].y);
  ctx.closePath();
}

function drawWorld(t) {
  // Harbour water.
  const grad = ctx.createLinearGradient(cam.x - 900, cam.y - 700, cam.x + 900, cam.y + 700);
  grad.addColorStop(0, '#0e4d64');
  grad.addColorStop(0.55, '#12708a');
  grad.addColorStop(1, '#0a3d5c');
  ctx.fillStyle = grad;
  ctx.fillRect(cam.x - W / cam.scale, cam.y - H / cam.scale, (W * 2) / cam.scale, (H * 2) / cam.scale);
  // Gentle wave sparkles (seeded positions, drifting with time).
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 90; i++) {
    const r = mulberry(9000 + i);
    const x = -1400 + r() * 2800 + Math.sin(t * 0.4 + i) * 9;
    const y = -950 + r() * 2150;
    ctx.beginPath(); ctx.ellipse(x, y, 16 + r() * 22, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Island: sand rim, then grass, hugging the circuit.
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  trackPath(); ctx.strokeStyle = '#e8d29a'; ctx.lineWidth = TRACK_W + 300; ctx.stroke();
  trackPath(); ctx.strokeStyle = '#58a65c'; ctx.lineWidth = TRACK_W + 238; ctx.stroke();
  trackPath(); ctx.strokeStyle = '#4c9a52'; ctx.lineWidth = TRACK_W + 150; ctx.stroke();
  // Mown stripes on the grass verge.
  ctx.save();
  trackPath(); ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = TRACK_W + 150;
  ctx.setLineDash([90, 90]); ctx.stroke(); ctx.restore();

  drawDecor(t);

  // Kerbs: alternating segments just outside the asphalt.
  for (let i = 0; i < N; i += 4) {
    const a = SAMPLES[i], b = SAMPLES[(i + 4) % N];
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = (i / 4) % 2 === 0 ? '#e23b3b' : '#f7f3e8';
    ctx.lineWidth = TRACK_W + 22; ctx.stroke();
  }
  // Asphalt with a soft centre sheen.
  trackPath(); ctx.strokeStyle = '#3c414e'; ctx.lineWidth = TRACK_W; ctx.stroke();
  trackPath(); ctx.strokeStyle = '#454b5a'; ctx.lineWidth = TRACK_W - 34; ctx.stroke();
  // Edge lines + dashed centre line.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const s = SAMPLES[i % N];
      const x = s.x + s.nx * side * (HALF_W - 7), y = s.y + s.ny * side * (HALF_W - 7);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4; ctx.stroke();
  }
  ctx.save();
  trackPath(); ctx.strokeStyle = 'rgba(255,220,120,0.55)'; ctx.lineWidth = 5;
  ctx.setLineDash([26, 34]); ctx.stroke(); ctx.restore();

  drawStartLine();
  drawGrandstand(t);
  drawBoostPads(t);
  // Skid marks.
  ctx.fillStyle = 'rgba(20,20,26,0.35)';
  for (const s of skids) {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
    ctx.globalAlpha = clamp(s.life / 5, 0, 1) * 0.8;
    ctx.fillRect(-16, -15, 30, 6); ctx.fillRect(-16, 9, 30, 6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  drawCrates(t);
  drawBubbles(t);
  // Karts sorted so lower ones overlap naturally.
  const sorted = [...karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(k, t);
  drawParticles();
}

function drawStartLine() {
  const s = SAMPLES[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  const cols = 8, rows = 3, cw = TRACK_W / cols, ch = 13;
  for (let rI = 0; rI < rows; rI++) {
    for (let cI = 0; cI < cols; cI++) {
      ctx.fillStyle = (rI + cI) % 2 === 0 ? '#14161c' : '#f7f3e8';
      ctx.fillRect(-ch * rows / 2 + rI * ch, -HALF_W + cI * cw, ch, cw);
    }
  }
  // Start gantry posts + banner.
  ctx.fillStyle = '#263238';
  ctx.fillRect(-7, -HALF_W - 34, 14, 30);
  ctx.fillRect(-7, HALF_W + 4, 14, 30);
  ctx.restore();
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx) + Math.PI / 2);
  const bw = TRACK_W + 74;
  const g = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
  g.addColorStop(0, '#e23b3b'); g.addColorStop(0.5, '#ff9f1c'); g.addColorStop(1, '#e23b3b');
  ctx.fillStyle = g;
  rr(-bw / 2, -118, bw, 40, 10); ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.font = '900 25px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PRISM PIER', 0, -97);
  ctx.restore();
}

function drawGrandstand(t) {
  const s = sampleAt(-46);
  const gx = s.x + s.nx * -(HALF_W + 118), gy = s.y + s.ny * -(HALF_W + 118);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  rr(-118, -34, 246, 96, 10); ctx.fill();
  ctx.fillStyle = '#31517d';
  rr(-124, -44, 246, 96, 10); ctx.fill();
  ctx.fillStyle = '#e23b3b';
  rr(-132, -58, 262, 26, 9); ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.font = '800 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LANTERN GRANDSTAND', 0, -39);
  const crowd = mulberry(4242);
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 26; i++) {
      const bounce = Math.sin(t * 5 + i * 1.7 + row) * 1.6;
      ctx.fillStyle = 'hsl(' + Math.floor(crowd() * 360) + ',72%,64%)';
      ctx.beginPath();
      ctx.arc(-108 + i * 8.6, -14 + row * 17 + bounce, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDecor(t) {
  for (const d of decor) {
    if (Math.abs(d.x - cam.x) > 1050 || Math.abs(d.y - cam.y) > 760) continue;
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.s, d.s);
    if (d.kind === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(7, 9, 26, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6d4c2f'; ctx.fillRect(-3, -2, 7, 14);
      const greens = ['#2e7d46', '#37995a', '#43b06a'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = greens[i];
        ctx.beginPath();
        ctx.arc((i - 1) * 11, -14 - (i === 1 ? 9 : 0), 19 - i * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,213,79,0.9)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(Math.sin(d.hue * 40 + i * 2.1) * 15, -16 + Math.cos(d.hue * 31 + i) * 10, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (d.kind === 'lantern') {
      ctx.strokeStyle = '#37474f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -22); ctx.stroke();
      const glow = 0.75 + Math.sin(t * 3 + d.hue * 20) * 0.25;
      const g = ctx.createRadialGradient(0, -28, 2, 0, -28, 30);
      g.addColorStop(0, 'rgba(255,214,120,' + (0.85 * glow) + ')');
      g.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, -28, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb74d';
      rr(-7, -37, 14, 18, 5); ctx.fill();
      ctx.fillStyle = '#e65100'; ctx.fillRect(-8, -40, 16, 4);
    } else {
      ctx.fillStyle = '#8d9aa5';
      ctx.beginPath();
      ctx.moveTo(-18, 10); ctx.lineTo(-8, -12); ctx.lineTo(10, -16); ctx.lineTo(20, 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(-8, -12); ctx.lineTo(10, -16); ctx.lineTo(14, -2); ctx.lineTo(-2, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawBoostPads(t) {
  for (const idx of BOOST_PADS) {
    const s = SAMPLES[idx];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    const pulse = 0.65 + Math.sin(t * 6) * 0.3;
    ctx.fillStyle = 'rgba(255,140,0,' + (0.28 * pulse + 0.18) + ')';
    rr(-34, -52, 68, 104, 12); ctx.fill();
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const x = -20 + i * 20;
      ctx.beginPath();
      ctx.moveTo(x - 8, -30); ctx.lineTo(x + 10, 0); ctx.lineTo(x - 8, 30);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawCrates(t) {
  for (const c of crates) {
    if (!c.active) continue;
    const bob = Math.sin(t * 3.2 + c.bob) * 4;
    ctx.save(); ctx.translate(c.x, c.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 20 - bob, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(-19, -19, 19, 19);
    g.addColorStop(0, '#7dd3fc'); g.addColorStop(0.5, '#c084fc'); g.addColorStop(1, '#f472b6');
    ctx.fillStyle = g;
    rr(-19, -19, 38, 38, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
    rr(-19, -19, 38, 38, 9); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }
}

function drawBubbles(t) {
  for (const b of bubbles) {
    ctx.save(); ctx.translate(b.x, b.y);
    const wob = 1 + Math.sin(t * 7 + b.x) * 0.06;
    ctx.scale(wob, 2 - wob > 1.06 ? 1 : wob);
    const g = ctx.createRadialGradient(-6, -7, 2, 0, 0, b.r + 4);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.45, 'rgba(165,224,255,0.55)');
    g.addColorStop(1, 'rgba(90,170,255,0.28)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(-6, -8, 5, 3, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawKart(k, t) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Shadow + player marker ring.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(4, 8, 27, 15, k.angle, 0, Math.PI * 2); ctx.fill();
  if (k.isPlayer && state !== 'title') {
    ctx.strokeStyle = 'rgba(255,213,79,' + (0.65 + Math.sin(t * 5) * 0.3) + ')';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 36, 26, k.angle, 0, Math.PI * 2); ctx.stroke();
  }
  if (k.shieldT > 0) {
    ctx.strokeStyle = 'rgba(253,230,138,0.9)'; ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 40;
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.rotate(k.angle);
  // Wheels.
  ctx.fillStyle = '#171a21';
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -18], [-16, 18]]) {
    rr(wx - 8, wy - 5, 16, 10, 4); ctx.fill();
    ctx.fillStyle = '#cfd8dc';
    ctx.beginPath(); ctx.arc(wx, wy, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#171a21';
  }
  // Body: nose, tub, side pods.
  const g = ctx.createLinearGradient(-24, 0, 28, 0);
  g.addColorStop(0, k.trim); g.addColorStop(0.35, k.body); g.addColorStop(1, k.body);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(28, -13, 12, -15);
  ctx.lineTo(-14, -16);
  ctx.quadraticCurveTo(-25, -15, -25, -6);
  ctx.lineTo(-25, 6);
  ctx.quadraticCurveTo(-25, 15, -14, 16);
  ctx.lineTo(12, 15);
  ctx.quadraticCurveTo(28, 13, 30, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  // Racing stripe + nose number.
  ctx.fillStyle = k.trim;
  ctx.fillRect(4, -4, 24, 8);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(19, 0, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.font = '900 10px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.i + 1), 19, 0.5);
  // Seat + driver + helmet.
  ctx.fillStyle = '#263238';
  rr(-17, -11, 17, 22, 6); ctx.fill();
  ctx.fillStyle = k.trim;
  ctx.beginPath(); ctx.ellipse(-6, 0, 9, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = k.helmet;
  ctx.beginPath(); ctx.arc(-4, 0, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(20,30,45,0.9)';
  ctx.beginPath(); ctx.ellipse(1.5, 0, 5, 7, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-7, -4, 3.4, 2, -0.6, 0, Math.PI * 2); ctx.fill();
  // Steering wheel + spoiler.
  ctx.strokeStyle = '#171a21'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(6, 0, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = k.trim;
  rr(-31, -19, 8, 38, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-31, -3, 8, 6);
  ctx.restore();
  // Name tag.
  ctx.save();
  ctx.translate(k.x, k.y - 42);
  ctx.font = '800 13px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(k.name).width + 14;
  ctx.fillStyle = k.isPlayer ? 'rgba(180,83,9,0.88)' : 'rgba(15,23,42,0.72)';
  rr(-w / 2, -11, w, 21, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(k.name, 0, 0);
  ctx.restore();
}

function drawParticles() {
  for (const p of particles) {
    const a = clamp(p.life / 0.55, 0, 1);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    if (p.kind === 'smoke') {
      ctx.fillStyle = 'rgba(235,238,245,' + (a * 0.5) + ')';
      ctx.beginPath(); ctx.arc(0, 0, p.s + (0.55 - p.life) * 22, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'flame') {
      ctx.fillStyle = 'rgba(255,' + Math.floor(120 + a * 110) + ',30,' + (a * 0.85) + ')';
      ctx.beginPath(); ctx.arc(0, 0, p.s * a + 2, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.fillStyle = 'hsl(' + Math.floor(p.hue) + ',85%,62%)';
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    } else {
      ctx.fillStyle = p.kind === 'spark' ? 'rgba(255,224,130,' + a + ')' : 'rgba(180,230,255,' + a + ')';
      ctx.beginPath(); ctx.arc(0, 0, p.s * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

// ------------------------------------------------------------------- HUD ---
let buttons = [];
function panel(x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(10,18,32,' + (alpha == null ? 0.78 : alpha) + ')';
  rr(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
  rr(x, y, w, h, 16); ctx.stroke();
}
function text(str, x, y, size, color, align, weight) {
  ctx.fillStyle = color || '#fff';
  ctx.font = (weight || 800) + ' ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function drawButton(id, x, y, w, h, label, primary) {
  const hover = pointer.x >= x && pointer.x <= x + w && pointer.y >= y && pointer.y <= y + h;
  buttons.push({ id, x, y, w, h });
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (primary) { g.addColorStop(0, hover ? '#ffb74d' : '#ff9f1c'); g.addColorStop(1, '#e65100'); }
  else { g.addColorStop(0, hover ? 'rgba(51,65,85,0.95)' : 'rgba(30,41,59,0.9)'); g.addColorStop(1, 'rgba(15,23,42,0.92)'); }
  ctx.fillStyle = g;
  rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
  rr(x, y, w, h, 14); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, 21, '#fff', 'center', 900);
}

function drawMinimap() {
  const mx = 22, my = H - 178, mw = 218, mh = 156;
  panel(mx, my, mw, mh, 0.66);
  const sx = (x) => mx + 14 + ((x + 1180) / 2360) * (mw - 28);
  const sy = (y) => my + 12 + ((y + 760) / 1780) * (mh - 24);
  ctx.beginPath();
  for (let i = 0; i <= N; i += 4) {
    const s = SAMPLES[i % N];
    if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y));
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.stroke();
  // Start tick.
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(sx(SAMPLES[0].x) - 2, sy(SAMPLES[0].y) - 7, 4, 14);
  for (const k of karts) {
    ctx.fillStyle = k.body;
    ctx.strokeStyle = k.isPlayer ? '#fff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = k.isPlayer ? 2.5 : 1.2;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 6 : 4.6, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

function drawHUD(t) {
  const p = karts[0];
  // Lap + clock (top-left).
  panel(22, 20, 252, 86);
  text('LAP', 42, 44, 17, '#93c5fd');
  text(lapOf(p) + ' / ' + LAPS, 42, 78, 38, '#fff');
  text(fmtTime(raceTime), 158, 52, 24, '#fde68a');
  const best = p.lapTimes.length ? Math.min(...p.lapTimes) : null;
  text('BEST ' + fmtTime(best), 158, 82, 15, '#cbd5e1');
  // Position (top-right).
  panel(W - 216, 20, 194, 86);
  text('POSITION', W - 196, 44, 16, '#93c5fd');
  const pos = state === 'finished' ? finalStandings.indexOf(p) + 1 : playerPos();
  const suffix = ['st', 'nd', 'rd'][pos - 1] || 'th';
  text(pos + suffix, W - 196, 80, 42, pos === 1 ? '#ffd54f' : '#fff');
  text('of 8', W - 92, 84, 19, '#cbd5e1');
  // Live order strip under position (the results panel replaces it at the end).
  if (state !== 'finished') {
    panel(W - 216, 116, 194, 8 * 24 + 16, 0.62);
    standings().forEach((k, i) => {
      const y = 138 + i * 24;
      ctx.fillStyle = k.body;
      ctx.beginPath(); ctx.arc(W - 192, y, 7, 0, Math.PI * 2); ctx.fill();
      text((i + 1) + '. ' + k.name, W - 176, y, 16, k.isPlayer ? '#ffd54f' : '#e2e8f0');
    });
  }
  // Speed + item (bottom-right; hidden once the results panel is up).
  if (state !== 'finished') {
  panel(W - 252, H - 128, 230, 106);
  const kmh = Math.round(Math.abs(p.speed) * 0.43);
  text(kmh + '', W - 226, H - 92, 44, p.boostT > 0 ? '#ffb74d' : '#fff');
  text('km/h', W - 162, H - 80, 16, '#94a3b8');
  // Item slot.
  const ix = W - 108, iy = H - 112;
  ctx.fillStyle = p.item ? ITEMS[p.item].color : 'rgba(255,255,255,0.12)';
  rr(ix, iy, 72, 72, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
  rr(ix, iy, 72, 72, 14); ctx.stroke();
  if (p.item) {
    text(ITEMS[p.item].icon, ix + 36, iy + 30, 38, '#1e293b', 'center', 900);
    text('SPACE', ix + 36, iy + 58, 12, '#1e293b', 'center', 900);
  } else {
    text('ITEM', ix + 36, iy + 36, 15, 'rgba(255,255,255,0.55)', 'center');
  }
  if (p.boostT > 0) text('BOOST!', W - 226, H - 44, 19, '#ffb74d');
  else if (p.shieldT > 0) text('SHIELD ' + p.shieldT.toFixed(0) + 's', W - 226, H - 44, 17, '#fde68a');
  else if (p.offTrack && state === 'race') text('OFF TRACK', W - 226, H - 44, 17, '#fca5a5');
  }
  drawMinimap();
  // Centre message.
  if (messageT > 0 && state === 'race') {
    ctx.save();
    ctx.globalAlpha = clamp(messageT, 0, 1);
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 12;
    text(message, W / 2, 128, 40, '#ffd54f', 'center', 900);
    ctx.restore();
  }
  if (state === 'countdown') {
    const n = Math.ceil(countT);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 18;
    text(countT > 0.15 ? String(n) : 'GO!', W / 2, H / 2 - 90, 110, countT > 0.15 ? '#fff' : '#69d66f', 'center', 900);
    ctx.restore();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = countT <= 3 - i ? '#e23b3b' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(W / 2 - 56 + i * 56, H / 2 + 6, 21, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3; ctx.stroke();
    }
  }
}

function drawTitle() {
  const g = ctx.createLinearGradient(0, 0, 760, 0);
  g.addColorStop(0, 'rgba(8,20,38,0.88)');
  g.addColorStop(1, 'rgba(8,20,38,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 760, H);
  text('PRISM PIER', 56, 108, 74, '#ffd54f', 'left', 900);
  text('K A R T', 58, 168, 54, '#ffffff', 'left', 900);
  text('Eight karts. Three laps. One lantern-lit harbour.', 58, 222, 21, '#bae6fd');
  text('Grab prism crates for a Comet Boost, a Soap Bubble', 58, 268, 18, '#e2e8f0', 'left', 600);
  text('trap or a Star Shield. Drift the bends, ride the', 58, 294, 18, '#e2e8f0', 'left', 600);
  text('orange boost pads, and cross the line first.', 58, 320, 18, '#e2e8f0', 'left', 600);
  panel(56, 356, 430, 128, 0.72);
  const rows = [
    ['W A S D / Arrows', 'drive'],
    ['SHIFT', 'drift (release for boost)'],
    ['SPACE / E', 'use item'],
    ['Mouse hold', 'steer + accelerate'],
    ['P pause · R restart · M mute', ''],
  ];
  rows.forEach((r, i) => {
    text(r[0], 76, 380 + i * 23, 16, '#ffd54f');
    text(r[1], 268, 380 + i * 23, 16, '#e2e8f0', 'left', 600);
  });
  drawButton('start', 56, 516, 250, 64, '▶  START RACE', true);
  let best = null;
  try { best = parseFloat(localStorage.getItem('prism-pier-best') || '0') || null; } catch (e) { /* ignore */ }
  if (best) text('Your best: ' + fmtTime(best), 58, 618, 18, '#fde68a');
  text('You start 4th on the grid — the yellow kart.', 58, 652, 16, '#94a3b8', 'left', 600);
}

function drawFinished() {
  panel(W - 492, 120, 428, 452, 0.9);
  const pos = finalStandings.indexOf(karts[0]) + 1;
  const titles = { 1: '🏆 YOU WIN!', 2: 'So close — 2nd!', 3: 'Podium finish!' };
  text(titles[pos] || 'Finished ' + pos + 'th', W - 278, 168, 40, pos === 1 ? '#ffd54f' : '#fff', 'center', 900);
  text('Your time  ' + fmtTime(karts[0].finishTime), W - 278, 210, 21, '#bae6fd', 'center');
  finalStandings.forEach((k, i) => {
    const y = 252 + i * 34;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255,159,28,0.28)';
      rr(W - 472, y - 15, 388, 31, 9); ctx.fill();
    }
    ctx.fillStyle = k.body;
    ctx.beginPath(); ctx.arc(W - 442, y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
    text((i + 1) + '.', W - 420, y, 19, '#cbd5e1');
    text(k.name, W - 386, y, 19, k.isPlayer ? '#ffd54f' : '#fff');
    text(k.finished ? fmtTime(k.finishTime) : '+' + Math.max(0, Math.round((karts[0].prog - k.prog) / 9)) + 'm',
      W - 104, y, 17, '#94a3b8', 'right', 600);
  });
  const laps = karts[0].lapTimes.map((s, i) => 'L' + (i + 1) + ' ' + fmtTime(s)).join('   ');
  text(laps, W - 278, 536, 16, '#cbd5e1', 'center', 600);
  drawButton('again', W - 452, 592, 348, 60, '↻  RACE AGAIN', true);
}

function render(t) {
  buttons = [];
  ctx.fillStyle = '#0a3d5c';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  drawWorld(t);
  ctx.restore();
  // Soft vignette.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(4,10,24,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  if (state === 'title') drawTitle();
  else {
    drawHUD(t);
    if (state === 'finished') drawFinished();
    if (paused) {
      ctx.fillStyle = 'rgba(6,12,24,0.62)';
      ctx.fillRect(0, 0, W, H);
      text('PAUSED', W / 2, H / 2 - 70, 56, '#fff', 'center', 900);
      drawButton('resume', W / 2 - 130, H / 2 - 20, 260, 58, 'RESUME', true);
      drawButton('restart', W / 2 - 130, H / 2 + 56, 260, 58, 'RESTART', false);
    }
  }
}

// ------------------------------------------------------------------ flow ---
function startRace() {
  resetRace((Math.random() * 1e9) | 0);
  state = 'countdown';
  countT = 3.4;
  autoPilot = false;
  shotFreeze = false;
  beep(440, 0.01, 'sine', 0.001); // unlock audio on the click/keypress
}
let lastCountShown = 4;

function update(dt, t) {
  if (paused || shotFreeze) return;
  if (state === 'countdown') {
    countT -= dt;
    const shown = Math.ceil(countT);
    if (shown !== lastCountShown && shown >= 1 && shown <= 3) { lastCountShown = shown; sfx.count(); }
    if (countT <= 0) {
      state = 'race';
      message = 'GO!'; messageT = 1.1;
      sfx.go();
      for (const k of karts) k.lapStart = 0;
    }
  } else if (state === 'race' || state === 'finished') {
    // Two physics substeps keep bumps and traps stable at any frame rate.
    stepWorld(dt / 2);
    stepWorld(dt / 2);
    if (state === 'finished') {
      for (const p of particles) { /* confetti already stepped */ }
    }
  } else if (state === 'title') {
    // Idle bobbing only; the grid waits under the title.
    for (const p of particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    particles = particles.filter((p) => p.life > 0);
  }
  // Camera follows the player with a little look-ahead; title frames the grid.
  const p = karts[0];
  let tx, ty, targetScale;
  if (state === 'title') {
    const s = sampleAt(-16);
    tx = s.x - 170; ty = s.y + 40; targetScale = H / 1020;
  } else if (state === 'finished') {
    tx = p.x + 300; ty = p.y; targetScale = H / 920;
  } else {
    tx = p.x + p.vx * 0.32; ty = p.y + p.vy * 0.32;
    targetScale = H / (900 + clamp(Math.abs(p.speed) - 380, 0, 260) * 0.55);
  }
  const k = 1 - Math.pow(0.0018, dt);
  cam.x = lerp(cam.x, tx, k);
  cam.y = lerp(cam.y, ty, k);
  cam.scale = lerp(cam.scale, targetScale, k * 0.7);
}

// ------------------------------------------------------------- shot mode ---
function setupShot() {
  resetRace(SEED);
  if (SHOT === 'start') {
    state = 'title';
    const s = sampleAt(-16);
    cam.x = s.x - 170; cam.y = s.y + 40; cam.scale = H / 1020;
  } else if (SHOT === 'play') {
    state = 'race';
    autoPilot = true;
    const base = N + ITEM_ROWS[1] - 56;   // lap 2, crates just ahead
    const offsets = [0, 52, 30, -26, -50, -76, -104, 78];
    const lanes = [-18, -40, 34, 42, -44, 12, -8, 48];
    karts.forEach((k, i) => {
      placeKart(k, base + offsets[i], lanes[i]);
      const s = sampleAt(k.prog);
      k.vx = s.tx * 335; k.vy = s.ty * 335; k.speed = 335;
      k.lapStart = 27.8;
    });
    raceTime = 41.6;
    karts[0].lapTimes = [27.8];
    karts[0].item = 'bubble';
    karts[0].boostT = 1.6;
    karts[2].item = 'boost';
    // A dropped bubble and a few skid marks sell the action.
    const bs = sampleAt(base - 34);
    bubbles.push({ x: bs.x + bs.nx * 30, y: bs.y + bs.ny * 30, owner: 3, age: 2, r: 17 });
    for (let i = 0; i < 15; i++) stepWorld(1 / 60);
    message = 'LAP 2'; messageT = 2;
    const p = karts[0];
    cam.x = p.x + p.vx * 0.3; cam.y = p.y + p.vy * 0.3; cam.scale = H / 940;
  } else if (SHOT === 'end') {
    state = 'race';
    autoPilot = true;
    const base = LAPS * N;
    const offsets = [34, -46, -88, -130, -176, -224, -272, -318];
    const lanes = [-16, 30, -38, 14, -24, 40, -6, 22];
    karts.forEach((k, i) => {
      placeKart(k, base + offsets[i], lanes[i]);
      const s = sampleAt(k.prog);
      k.vx = s.tx * 300; k.vy = s.ty * 300; k.speed = 300;
      k.lapTimes = [28.4, 27.9, 28.3];
    });
    raceTime = 84.6;
    karts[0].lapStart = 56.3;
    // Let the player cross, then settle into the results frame.
    finishRace();
    karts[0].finishTime = 84.6;
    for (let i = 0; i < 40; i++) {
      for (const k of karts) if (!k.isPlayer) stepKart(k, aiControl(k, 1 / 60), 1 / 60);
      for (const p of particles) { p.life -= 1 / 60; p.x += p.vx / 60; p.y += p.vy / 60; p.rot += 0.07; }
    }
    particles = particles.filter((p) => p.life > 0);
    const p = karts[0];
    cam.x = p.x + 300; cam.y = p.y; cam.scale = H / 920;
  }
  shotFreeze = true;
}

// ----------------------------------------------------------------- input ---
function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}
cv.addEventListener('pointermove', (e) => {
  const p = canvasPos(e); pointer.x = p.x; pointer.y = p.y;
  cv.style.cursor = buttons.some((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h)
    ? 'pointer' : 'default';
});
cv.addEventListener('pointerdown', (e) => {
  const p = canvasPos(e); pointer.x = p.x; pointer.y = p.y; pointer.down = true;
  const hit = buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) {
    pointer.down = false;
    if (hit.id === 'start' || hit.id === 'again' || hit.id === 'restart') startRace();
    if (hit.id === 'resume') paused = false;
  }
});
window.addEventListener('pointerup', () => { pointer.down = false; });
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'KeyE') {
    if (state === 'title') startRace();
    else if (state === 'race' && !paused) useItem(karts[0]);
    else if (state === 'finished') startRace();
  }
  if (e.code === 'Enter' && (state === 'title' || state === 'finished')) startRace();
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (state === 'race' || state === 'countdown') paused = !paused;
  }
  if (e.code === 'KeyR' && state !== 'title') startRace();
  if (e.code === 'KeyM') muted = !muted;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = W * (SHOT ? 1 : dpr);
  cv.height = H * (SHOT ? 1 : dpr);
  // Internal coordinates stay 1280x720; CSS stretches to the window.
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
}
window.addEventListener('resize', fitCanvas);

// ------------------------------------------------------------------ boot ---
resetRace(SEED);
if (SHOT) setupShot();
fitCanvas();
const statusEl = document.getElementById('status');
if (statusEl) statusEl.textContent = 'Prism Pier Kart: press Start Race, drive with WASD or arrow keys.';
let lastTs = performance.now();
function frame(ts) {
  const dt = clamp((ts - lastTs) / 1000, 0, 1 / 30);
  lastTs = ts;
  // Re-apply the backing-store scale each frame (render resets transform).
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  update(dt, ts / 1000);
  render(SHOT ? 12.5 : ts / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
