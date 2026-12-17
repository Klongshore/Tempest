const test = require('node:test');
const assert = require('node:assert/strict');
const levels = require('../src/levels.js');
const { createRng } = require('../src/rng.js');

test('the first geode sends only motes', () => {
  const q = levels.buildSpawnQueue(1, createRng(1));
  assert.ok(q.length >= 10);
  assert.ok(q.every((t) => t === 'mote'));
});

test('each creature first appears early on the geode that introduces it', () => {
  for (const [type, lv] of Object.entries(levels.UNLOCK)) {
    if (type === 'mote') continue;
    const q = levels.buildSpawnQueue(lv, createRng(7));
    assert.equal(q[2], type, `${type} on geode ${lv}`);
    const before = levels.buildSpawnQueue(lv - 1, createRng(7));
    assert.ok(!before.includes(type), `${type} should not appear before geode ${lv}`);
  }
});

test('later geodes are faster, busier and send more creatures', () => {
  const a = levels.levelConfig(1);
  const b = levels.levelConfig(12);
  assert.ok(b.speedMult > a.speedMult);
  assert.ok(b.enemyCount > a.enemyCount);
  assert.ok(b.spawnInterval < a.spawnInterval);
  assert.ok(b.maxAlive > a.maxAlive);
});

test('difficulty settings stop rising at sensible limits', () => {
  const far = levels.levelConfig(500);
  assert.ok(far.speedMult <= 3.2);
  assert.ok(far.enemyCount <= 44);
  assert.ok(far.spawnInterval >= 0.3);
  assert.ok(far.maxAlive <= 24);
});

test('after geode ten the shapes repeat with the same colours', () => {
  const a = levels.levelConfig(3);
  const b = levels.levelConfig(13);
  assert.equal(a.shapeIndex, b.shapeIndex);
  assert.equal(a.palette, b.palette);
  assert.equal(b.lap, 1);
});

test('the same seed gives the same arrival order', () => {
  assert.deepEqual(levels.buildSpawnQueue(9, createRng(5)), levels.buildSpawnQueue(9, createRng(5)));
});

test('every palette colour is a six digit hex colour', () => {
  for (const pal of levels.PALETTES) {
    for (const c of Object.values(pal)) assert.match(c, /^#[0-9a-f]{6}$/i);
  }
});
