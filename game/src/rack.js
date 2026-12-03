// The tile bag and the rack for WORD TOWER. Tiles are drawn from a
// Scrabble-style bag (counts in config.js); the rack always holds RACK_SIZE
// tiles, refilled after every placement. All letters are uppercase.
import { BAG_COUNTS, RACK_SIZE } from './config.js';

/** A fresh bag: an array of single-letter tiles, shuffled by the given random. */
export function createBag(random) {
  const bag = [];
  for (const [letter, count] of Object.entries(BAG_COUNTS)) {
    for (let i = 0; i < count; i += 1) bag.push(letter);
  }
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = random.int(i + 1);
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

/** Deal a completely fresh shuffled bag, discarding whatever is left. */
function freshBag(bag, random) {
  bag.length = 0;
  for (const [letter, count] of Object.entries(BAG_COUNTS)) {
    for (let i = 0; i < count; i += 1) bag.push(letter);
  }
  if (random) {
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = random.int(i + 1);
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
}

/** Draw one tile from the bag. When the bag runs low, a completely fresh
 * shuffled bag is dealt in: drawing from the last few leftover tiles would
 * hand the rack the same rare consonants over and over. */
export function drawTile(bag, random) {
  if (bag.length < RACK_SIZE) freshBag(bag, random);
  return bag.length === 0 ? null : bag.pop();
}

/**
 * The rack: an array of tiles plus the bag it draws from. `rack.tiles` is the
 * visible hand; `rack.used` marks the tiles the current typed word reserved.
 */
export function createRack(random) {
  const bag = createBag(random);
  const rack = { bag, tiles: [], used: [], random };
  refill(rack);
  return rack;
}

/** Top the rack back up to RACK_SIZE tiles (or as many as the bag allows). */
export function refill(rack) {
  while (rack.tiles.length < RACK_SIZE) {
    const tile = drawTile(rack.bag, rack.random);
    if (tile === null) break;
    rack.tiles.push(tile);
    rack.used.push(false);
  }
}

/** Index of a free tile showing `letter`, or -1 when the rack has none left. */
export function freeTile(rack, letter) {
  for (let i = 0; i < rack.tiles.length; i += 1) {
    if (!rack.used[i] && rack.tiles[i] === letter) return i;
  }
  return -1;
}

/** Reserve a tile for the typed word; returns its index or -1. */
export function takeTile(rack, letter) {
  const i = freeTile(rack, letter);
  if (i >= 0) rack.used[i] = true;
  return i;
}

/** Release a reserved tile back to the rack. */
export function releaseTile(rack, index) {
  if (index >= 0 && index < rack.used.length) rack.used[index] = false;
}

/** Remove the reserved tiles of a placed word and refill the rack. The spent
 * tiles go back into the bag, so the pool never runs dry and its letter mix
 * stays Scrabble-like no matter how many words a round places: a finite bag
 * would slowly drain of the common letters every word spends and leave only
 * the rare ones nobody wants. */
export function spendUsed(rack) {
  const kept = [];
  const keptUsed = [];
  for (let i = 0; i < rack.tiles.length; i += 1) {
    if (!rack.used[i]) {
      kept.push(rack.tiles[i]);
      keptUsed.push(false);
    } else {
      rack.bag.splice(rack.random.int(rack.bag.length + 1), 0, rack.tiles[i]);
    }
  }
  rack.tiles = kept;
  rack.used = keptUsed;
  refill(rack);
}

/** Exchange every free tile for a fresh one from the bag: a full refresh,
 * so a rack gone stale with letters no word wants can be cleared at once.
 * The bag is refreshed first when it is low, because returning tiles as fast
 * as they are drawn would otherwise keep a nearly-empty bag from ever
 * dealing fresh tiles. */
export function swapAll(rack, random) {
  if (rack.bag.length < RACK_SIZE) freshBag(rack.bag, random);
  const free = [];
  for (let i = 0; i < rack.tiles.length; i += 1) if (!rack.used[i]) free.push(i);
  for (const at of free) {
    rack.bag.splice(random.int(rack.bag.length), 0, rack.tiles[at]);
    const fresh = drawTile(rack.bag, random);
    if (fresh === null) break;
    rack.tiles[at] = fresh;
  }
  return free.length;
}

/** The rack's free letters as a string, for the word finder. */
export function freeLetters(rack) {
  let out = '';
  for (let i = 0; i < rack.tiles.length; i += 1) {
    if (!rack.used[i]) out += rack.tiles[i].toLowerCase();
  }
  return out;
}
