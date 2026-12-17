/* Geode Warden - level settings, colours and the order creatures arrive in. */
(function (root) {
  'use strict';
  const GW = root.GW || (root.GW = {});
  const geometry = GW.geometry || (typeof require === 'function' ? require('./geometry.js') : null);

  // One mineral colour scheme per geode.
  const PALETTES = [
    { rim: '#c79bff', edge: '#8a5cff', fillA: '#2a1150', fillB: '#1c0b38', core: '#f0d8ff', bg: '#0a0414' },
    { rim: '#ffd35c', edge: '#e09a1a', fillA: '#3d2a06', fillB: '#2a1c03', core: '#fff3c4', bg: '#0e0902' },
    { rim: '#5cffa1', edge: '#18b862', fillA: '#08341d', fillB: '#052414', core: '#d4ffe6', bg: '#020b06' },
    { rim: '#ffc4ee', edge: '#7fd8ff', fillA: '#262046', fillB: '#1a1532', core: '#ffffff', bg: '#07060f' },
    { rim: '#6fa8ff', edge: '#2f63e0', fillA: '#0b1d4a', fillB: '#071335', core: '#d8e6ff', bg: '#02050f' },
    { rim: '#ff5d6c', edge: '#c2183a', fillA: '#3e0812', fillB: '#2a050c', core: '#ffd6dc', bg: '#0e0204' },
    { rim: '#7dffcf', edge: '#2fb58c', fillA: '#0b3328', fillB: '#06231b', core: '#dbfff2', bg: '#020a07' },
    { rim: '#ffa94d', edge: '#d9661a', fillA: '#3d1d06', fillB: '#2a1303', core: '#ffe5c7', bg: '#0e0602' },
    { rim: '#e8f1ff', edge: '#9aa9c9', fillA: '#1f2533', fillB: '#141824', core: '#ffffff', bg: '#05060a' },
    { rim: '#b28cff', edge: '#ff4fa3', fillA: '#1b0f26', fillB: '#100817', core: '#ffd1f0', bg: '#030205' },
  ];

  // The level where each creature first shows up.
  const UNLOCK = { mote: 1, skitter: 2, geodite: 3, spark: 4, rootworm: 5, prism: 7 };
  const TYPES = Object.keys(UNLOCK);

  function levelConfig(level) {
    const lv = Math.max(1, Math.floor(level));
    const shapeIndex = (lv - 1) % geometry.SHAPE_COUNT;
    const lap = Math.floor((lv - 1) / geometry.SHAPE_COUNT);
    const weights = {
      mote: lv >= 10 ? 3 : 5,
      skitter: lv >= UNLOCK.skitter ? 3 : 0,
      geodite: lv >= UNLOCK.geodite ? 2 : 0,
      spark: lv >= UNLOCK.spark ? 2 : 0,
      rootworm: lv >= UNLOCK.rootworm ? 1.6 : 0,
      prism: lv >= UNLOCK.prism ? 1.4 + lap * 0.4 : 0,
    };
    return {
      level: lv,
      shapeIndex,
      lap,
      name: geometry.shapeNames[shapeIndex],
      palette: PALETTES[shapeIndex],
      speedMult: Math.min(1 + (lv - 1) * 0.09, 3.2),
      enemyCount: Math.min(10 + lv * 2, 44),
      spawnInterval: Math.max(1.3 - (lv - 1) * 0.06, 0.3),
      maxAlive: Math.min(6 + lv, 24),
      emberInterval: Math.max(2.2 - (lv - 1) * 0.09, 0.7),
      weights,
    };
  }

  function pickWeighted(weights, rng) {
    let total = 0;
    for (const t of TYPES) total += weights[t];
    let r = rng.next() * total;
    for (const t of TYPES) {
      r -= weights[t];
      if (r < 0 && weights[t] > 0) return t;
    }
    return 'mote';
  }

  // The list of creatures for a level, in arrival order.
  function buildSpawnQueue(level, rng) {
    const cfg = levelConfig(level);
    const queue = [];
    for (let i = 0; i < cfg.enemyCount; i++) {
      queue.push(i < 2 ? 'mote' : pickWeighted(cfg.weights, rng));
    }
    // Make sure a newly met creature appears early in the level it is introduced.
    for (const t of TYPES) {
      if (UNLOCK[t] === cfg.level && t !== 'mote') {
        queue[2] = t;
        if (!queue.slice(3).includes(t)) queue[Math.floor(queue.length / 2)] = t;
      }
    }
    return queue;
  }

  GW.levels = { PALETTES, UNLOCK, TYPES, levelConfig, buildSpawnQueue };
  if (typeof module === 'object' && module.exports) module.exports = GW.levels;
})(typeof globalThis !== 'undefined' ? globalThis : this);
