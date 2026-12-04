// WORDWELL — seeded random numbers. One job: deterministic randomness so a
// ?seed= run replays the same rain of letters.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  return mulberry32(seed);
}

// A number in [min, max).
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// An integer in [min, max].
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// One item from an array.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// A weighted letter from a {letter: weight} table.
export function weightedLetter(rng, weights) {
  let total = 0;
  for (const k in weights) total += weights[k];
  let roll = rng() * total;
  for (const k in weights) {
    roll -= weights[k];
    if (roll <= 0) return k;
  }
  return 'E';
}
