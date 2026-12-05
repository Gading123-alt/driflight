// A small seeded random number generator (mulberry32) plus the helpers the world builders use.
// The same seed gives the same star systems, which is what makes the screenshot scenes and a
// shared expedition repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random source with the range/pick helpers every generator below wants. */
export function createRng(seed) {
  const random = createRandom(seed);
  return {
    random,
    /** A float in [min, max). */
    range(min, max) {
      return min + random() * (max - min);
    },
    /** An integer in [min, max], both ends included. */
    int(min, max) {
      return min + Math.floor(random() * (max - min + 1));
    },
    /** One element of a non-empty array. */
    pick(list) {
      return list[Math.floor(random() * list.length)];
    },
    /** True with probability p. */
    chance(p) {
      return random() < p;
    },
  };
}
