const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../src/game.js');
const render = require('../src/render.js');
const { quietGame, addEnemy, run } = require('./helpers.js');

// A stand-in canvas that accepts every drawing call and checks the numbers it is given.
function fakeCanvas() {
  const calls = { count: 0, bad: [] };
  const check = (name, args) => {
    calls.count++;
    for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) calls.bad.push(name);
  };
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return (...a) => { check(prop, a); return gradient; };
      return (...a) => check(prop, a);
    },
    set(target, prop, value) { target[prop] = value; return true; },
  });
  return { canvas: { width: 0, height: 0, getContext: () => ctx }, calls };
}

test('every geode and every creature draws with sensible numbers', () => {
  const { canvas, calls } = fakeCanvas();
  const r = render.createRenderer(canvas);
  r.resize(800, 600, 2);
  assert.equal(canvas.width, 1600);
  for (let level = 1; level <= 10; level++) {
    const s = quietGame(level);
    const types = ['mote', 'skitter', 'geodite', 'rootworm', 'spark', 'prism'];
    types.forEach((t, i) => addEnemy(s, t, i % s.well.laneCount, 0.2 + i * 0.12));
    const latched = addEnemy(s, 'skitter', 7 % s.well.laneCount, 1);
    latched.latched = true;
    s.veins[1] = 0.5;
    s.embers.push({ lane: 2, z: 0.7 });
    game._internal.fire(s);
    const events = run(s, 0.2, { fire: true });
    r.handleEvents(events, s);
    r.draw(s, 1 / 60, { best: 1000 });
  }
  assert.ok(calls.count > 1000);
  assert.deepEqual(calls.bad, []);
});

test('the warp between geodes, the death burst and the pause screen all draw', () => {
  const { canvas, calls } = fakeCanvas();
  const r = render.createRenderer(canvas);
  r.resize(390, 844, 3);
  const s = quietGame(2);
  run(s, 1 / 120);
  assert.equal(s.mode, 'warp');
  for (let i = 0; i < 30; i++) { run(s, 0.07); r.draw(s, 0.07, {}); }
  const s2 = quietGame(1);
  addEnemy(s2, 'mote', 2, 0.4);
  game._internal.killPlayer(s2, 'test');
  r.handleEvents(s2.events, s2);
  r.draw(s2, 1 / 60, { paused: true });
  assert.ok(r.particleCount() > 0);
  assert.deepEqual(calls.bad, []);
});

test('a pointer over a lane rim on screen picks that lane', () => {
  const { canvas } = fakeCanvas();
  const r = render.createRenderer(canvas);
  r.resize(1000, 700, 1);
  const s = quietGame(1);
  const R = Math.min(1000 * 0.47, 700 * 0.41);
  const lane = 5;
  const m = s.well.laneMid(lane, 1);
  const x = 500 + m[0] * R;
  const y = 700 * 0.53 + m[1] * R;
  const [nx, ny] = r.pointerToWell(s, x, y);
  assert.equal(s.well.laneAtPoint(nx, ny), lane);
});
