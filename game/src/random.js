// Seeded random numbers: the same seed paints the same starfield every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededRange(rand, min, max) {
  return min + rand() * (max - min);
}

export function seededPick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}
