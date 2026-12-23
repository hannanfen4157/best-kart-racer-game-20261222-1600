// The canyon circuit: a closed Catmull-Rom spline through hand-placed control
// points, sampled into an even centerline with tangents and normals. Everything
// else (progress, AI steering, minimap, rendering) reads from these samples.
import { TRACK_HALF_WIDTH } from './config.js';
import { makeRng, rngRange } from './random.js';

// Control points (world units). The start/finish straight is the bottom edge,
// running left-to-right through the first points.
const CONTROL = [
  [-620, 520], [-180, 560], [300, 560], [720, 500],
  [980, 300], [900, 40], [1040, -260], [820, -520],
  [420, -420], [260, -640], [-140, -560], [-420, -700],
  [-820, -540], [-700, -220], [-980, 60], [-900, 360],
];

const SAMPLES_PER_SEGMENT = 26;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      pts.push(catmull(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = pts.length;
  const samples = [];
  let length = 0;
  for (let i = 0; i < count; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[(i + 1) % count];
    const [px, py] = pts[(i - 1 + count) % count];
    let tx = nx - px;
    let ty = ny - py;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    const segLen = Math.hypot(nx - x, ny - y);
    samples.push({ x, y, tx, ty, nx: -ty, ny: tx, dist: length, segLen });
    length += segLen;
  }
  // Start line sits a little along the bottom straight.
  const startIndex = Math.floor(count * 0.055);
  return { samples, count, length, startIndex, halfWidth: TRACK_HALF_WIDTH };
}

// Point at a fractional sample index, offset sideways by `lane` world units.
export function pointAt(track, indexFloat, lane = 0) {
  const count = track.count;
  const wrapped = ((indexFloat % count) + count) % count;
  const i = Math.floor(wrapped);
  const f = wrapped - i;
  const a = track.samples[i];
  const b = track.samples[(i + 1) % count];
  const x = a.x + (b.x - a.x) * f;
  const y = a.y + (b.y - a.y) * f;
  const nx = a.nx + (b.nx - a.nx) * f;
  const ny = a.ny + (b.ny - a.ny) * f;
  return { x: x + nx * lane, y: y + ny * lane, angle: Math.atan2(a.ty, a.tx) };
}

// Nearest sample to (x,y), searching a window around a hint index so karts
// never snap to a parallel part of the circuit.
export function nearestIndex(track, x, y, hint) {
  const count = track.count;
  let best = hint;
  let bestD = Infinity;
  for (let off = -40; off <= 40; off++) {
    const i = (((hint + off) % count) + count) % count;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function lateralOffset(track, index, x, y) {
  const s = track.samples[index];
  return (x - s.x) * s.nx + (y - s.y) * s.ny;
}

// Desert dressing placed once per seed: mesas far out, cacti/rocks/scrub near
// the ribbon but never on it.
export function buildScenery(track, seed) {
  const rng = makeRng(seed * 7919 + 13);
  const items = [];
  const clearOfTrack = (x, y, margin) => {
    for (let i = 0; i < track.count; i += 4) {
      const s = track.samples[i];
      const dx = s.x - x;
      const dy = s.y - y;
      if (dx * dx + dy * dy < margin * margin) return false;
    }
    return true;
  };
  const scatter = (kind, tries, margin, sizeLo, sizeHi) => {
    for (let t = 0; t < tries; t++) {
      const x = rngRange(rng, -1500, 1500);
      const y = rngRange(rng, -1050, 950);
      if (!clearOfTrack(x, y, margin)) continue;
      items.push({ kind, x, y, size: rngRange(rng, sizeLo, sizeHi), rot: rng() * Math.PI * 2, tone: rng() });
    }
  };
  scatter('mesa', 60, 430, 130, 300);
  scatter('cactus', 260, TRACK_HALF_WIDTH + 46, 16, 34);
  scatter('rock', 220, TRACK_HALF_WIDTH + 34, 10, 30);
  scatter('scrub', 320, TRACK_HALF_WIDTH + 26, 8, 20);
  scatter('bones', 26, TRACK_HALF_WIDTH + 60, 16, 26);
  items.sort((a, b) => a.y - b.y);
  return items;
}
