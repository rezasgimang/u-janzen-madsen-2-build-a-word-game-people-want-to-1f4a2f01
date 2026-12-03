// Seeded randomness for WORD TOWER: mulberry32, so a screenshot seed always
// stages the same tower and the same rack. Live play seeds from the clock.
/** A small fast PRNG with a 32-bit seed. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    /** Next float in [0, 1). */
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Integer in [0, n). */
    int(n) {
      return Math.floor(this.next() * n);
    },
    /** Pick one element of an array. */
    pick(array) {
      return array[this.int(array.length)];
    },
  };
}
