// Tiny deterministic PRNG (mulberry32) so seeded screenshots are reproducible.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed >>> 0);
  return {
    next,
    int(n) {
      return Math.floor(next() * n);
    },
    range(a, b) {
      return a + next() * (b - a);
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    }
  };
}
