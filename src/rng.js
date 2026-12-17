/* Geode Warden - small seeded random number generator (mulberry32). */
(function (root) {
  'use strict';
  const GW = root.GW || (root.GW = {});

  function createRng(seed) {
    let a = (seed >>> 0) || 0x9e3779b9;
    function next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      next,
      range(min, max) { return min + (max - min) * next(); },
      int(min, maxInclusive) { return min + Math.floor(next() * (maxInclusive - min + 1)); },
      pick(list) { return list[Math.floor(next() * list.length)]; },
      chance(p) { return next() < p; },
    };
  }

  GW.rng = { createRng };
  if (typeof module === 'object' && module.exports) module.exports = GW.rng;
})(typeof globalThis !== 'undefined' ? globalThis : this);
