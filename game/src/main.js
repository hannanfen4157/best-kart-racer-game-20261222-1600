// Dune Dash Grand Prix — entry point. Fixed-step simulation (60 Hz) with an
// accumulator, canvas scaled to fit while keeping the 1280x720 stage, tiny
// WebAudio blips, and deterministic ?shot= staging for screenshots.
import { VIEW_H, VIEW_W } from './config.js';
import { createInput } from './input.js';
import { seedFromString } from './random.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { createRace, ordinal, stepRace } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(location.search);
const seed = seedFromString(params.get('seed'));
const shot = params.get('shot');

let race = createRace(seed);
let paused = false;
let muted = false;
let audio = null;

function blip(freq, dur = 0.12, type = 'square', gain = 0.04) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    osc.connect(g).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch {
    // Audio is decoration; never let it break the race.
  }
}

let lastPhase = race.phase;
let lastPlace = race.player.place;
let lastItem = race.player.item;
function watchEvents() {
  if (race.phase !== lastPhase) {
    if (race.phase === 'racing') blip(880, 0.25, 'square', 0.06);
    if (race.phase === 'finished') {
      blip(660, 0.18); setTimeout(() => blip(880, 0.18), 160); setTimeout(() => blip(1320, 0.3), 320);
    }
    lastPhase = race.phase;
  }
  if (race.player.place !== lastPlace) {
    blip(race.player.place < lastPlace ? 990 : 440, 0.09);
    lastPlace = race.player.place;
  }
  if (race.player.item && race.player.item !== lastItem) blip(1180, 0.1, 'triangle', 0.05);
  lastItem = race.player.item;
  status.textContent = race.phase === 'countdown'
    ? 'On the starting grid. Countdown running.'
    : `Lap ${Math.min(race.player.lap, 3)} of 3, position ${ordinal(race.player.place)} of 8.`;
}

function restart() {
  race = createRace(seed);
  paused = false;
  lastPhase = race.phase;
  lastPlace = race.player.place;
  lastItem = null;
}

const input = createInput(canvas, (action, data) => {
  if (action === 'restart') restart();
  else if (action === 'pause' && race.phase === 'racing') paused = !paused;
  else if (action === 'mute') muted = !muted;
  else if (action === 'confirm' && race.phase === 'finished') restart();
  else if (action === 'click') {
    if (race.phase === 'finished') {
      // Results "race again" button.
      if (data.x > VIEW_W / 2 - 150 && data.x < VIEW_W / 2 + 150 && data.y > VIEW_H / 2 + 188 && data.y < VIEW_H / 2 + 240) restart();
    } else if (race.phase === 'racing') {
      input.queueUseItem();
    }
  }
});

// Small debug/inspection handle (also handy for automated sanity checks):
// exposes the live race so lap/position/finish state can be read externally.
window.__duneDash = {
  get race() { return race; },
  restart,
};

if (shot) {
  stageShot(race, shot);
  render(ctx, race, 12.34);
  // Keep re-rendering the frozen staged scene so a screenshot taken at any
  // moment after load sees the same frame.
  const frozen = () => {
    render(ctx, race, 12.34);
    requestAnimationFrame(frozen);
  };
  requestAnimationFrame(frozen);
} else {
  const DT = 1 / 60;
  let acc = 0;
  let last = performance.now();
  const frame = (now) => {
    acc += Math.min(0.12, (now - last) / 1000);
    last = now;
    while (acc >= DT) {
      if (!paused) stepRace(race, input.snapshot(), DT, false);
      acc -= DT;
    }
    watchEvents();
    render(ctx, race, now / 1000);
    if (paused) {
      ctx.fillStyle = 'rgba(30,16,8,0.5)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⏸ PAUSED', VIEW_W / 2, VIEW_H / 2);
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillStyle = '#fff6e3';
      ctx.fillText('press P to resume', VIEW_W / 2, VIEW_H / 2 + 44);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
