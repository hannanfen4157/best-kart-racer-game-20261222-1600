// Deterministic seeded RNG (mulberry32) so staged scenes reproduce exactly.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function rngPick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

// Small string hash so ?seed= accepts words as well as numbers.
export function seedFromString(text) {
  if (text === null || text === undefined || text === '') return 1;
  const n = Number(text);
  if (Number.isFinite(n)) return Math.floor(Math.abs(n)) || 1;
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}
