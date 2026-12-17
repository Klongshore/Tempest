const test = require('node:test');
const assert = require('node:assert/strict');
const geometry = require('../src/geometry.js');

test('every geode has a name, at least twelve lanes and finite points', () => {
  assert.equal(geometry.SHAPE_COUNT, 10);
  for (let i = 0; i < geometry.SHAPE_COUNT; i++) {
    const w = geometry.buildWell(i);
    assert.ok(w.name.length > 0);
    assert.ok(w.laneCount >= 12, `${w.name} has ${w.laneCount} lanes`);
    for (const p of w.points) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]));
  }
});

test('geode names are all different', () => {
  assert.equal(new Set(geometry.shapeNames).size, geometry.shapeNames.length);
});

test('closed geodes wrap lanes around while open shelves stop at the ends', () => {
  const ring = geometry.buildWell(0);
  assert.equal(ring.closed, true);
  assert.equal(ring.neighbor(0, -1), ring.laneCount - 1);
  assert.equal(ring.neighbor(ring.laneCount - 1, 1), 0);
  const shelf = geometry.buildWell(3);
  assert.equal(shelf.closed, false);
  assert.equal(shelf.neighbor(0, -1), null);
  assert.equal(shelf.neighbor(shelf.laneCount - 1, 1), null);
  assert.equal(shelf.wrap(99), shelf.laneCount - 1);
});

test('shortest lane path on a ring goes the short way round', () => {
  const ring = geometry.buildWell(0);
  const n = ring.laneCount;
  assert.equal(ring.stepsBetween(0, 1), 1);
  assert.equal(ring.stepsBetween(0, n - 1), -1);
  assert.equal(ring.stepsBetween(2, 2), 0);
});

test('the warden starts near the bottom middle of every geode', () => {
  for (let i = 0; i < geometry.SHAPE_COUNT; i++) {
    const w = geometry.buildWell(i);
    const m = w.laneMid(w.startLane(), 1);
    assert.ok(Math.abs(m[0]) < 0.25, `${w.name} start x ${m[0]}`);
    assert.ok(m[1] > 0.3, `${w.name} start y ${m[1]}`);
  }
});

test('pressing left from the start moves the warden to the left side of the screen', () => {
  for (let i = 0; i < geometry.SHAPE_COUNT; i++) {
    const w = geometry.buildWell(i);
    const start = w.startLane();
    const left = w.laneMid(w.neighbor(start, -1), 1);
    const here = w.laneMid(start, 1);
    assert.ok(left[0] <= here[0] + 1e-9, `${w.name}`);
  }
});

test('lanes shrink toward the core as depth goes down', () => {
  for (let i = 0; i < geometry.SHAPE_COUNT; i++) {
    const w = geometry.buildWell(i);
    const lane = w.startLane();
    assert.ok(w.laneWidth(lane, 1) > w.laneWidth(lane, 0.5));
    assert.ok(w.laneWidth(lane, 0.5) > w.laneWidth(lane, 0));
  }
});

test('pointing at a lane on the rim selects that lane', () => {
  for (let i = 0; i < geometry.SHAPE_COUNT; i++) {
    const w = geometry.buildWell(i);
    for (let lane = 0; lane < w.laneCount; lane++) {
      const m = w.laneMid(lane, 1);
      assert.equal(w.laneAtPoint(m[0], m[1]), lane, `${w.name} lane ${lane}`);
    }
  }
});

test('resampling spaces points evenly along a straight line', () => {
  const pts = geometry.resample([[0, 0], [1, 0], [3, 0]], 4, false);
  assert.deepEqual(pts.map((p) => Math.round(p[0] * 1000) / 1000), [0, 1, 2, 3]);
});
