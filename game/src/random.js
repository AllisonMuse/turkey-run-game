// Gobble Run 3D — a small seeded random number generator.
// The world is generated from a seed so a play-test can replay the exact
// same farm, and so two runs with the same seed build the same track.

function GobbleRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next: next,
    range: function (min, max) { return min + next() * (max - min); },
    int: function (min, max) { return Math.floor(min + next() * (max - min + 1)); },
    pick: function (list) { return list[Math.floor(next() * list.length)]; },
    chance: function (p) { return next() < p; },
  };
}

window.GobbleRandom = GobbleRandom;
