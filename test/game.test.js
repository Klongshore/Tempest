const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../src/game.js');
const { quietGame, addEnemy, run } = require('./helpers.js');

const { C, POINTS } = game;

test('a new game starts on geode one with three wardens, no score and a ready pause', () => {
  const s = game.createGame({ seed: 1 });
  assert.equal(s.mode, 'title');
  game.startGame(s, 1);
  assert.equal(s.mode, 'ready');
  assert.equal(s.lives, 3);
  assert.equal(s.score, 0);
  assert.equal(s.level, 1);
  assert.equal(s.chimes, 1);
  run(s, C.READY_TIME + 0.05);
  assert.equal(s.mode, 'playing');
});

test('holding pulse sends shots down the warden lane at a limited rate', () => {
  const s = quietGame(1);
  addEnemy(s, 'mote', 0, 0.01).z = -1; // keep the level from ending
  run(s, 0.5, { fire: true });
  assert.ok(s.shots.length > 0);
  assert.ok(s.shots.length <= C.MAX_SHOTS);
  assert.ok(s.shots.every((sh) => sh.lane === s.player.lane));
});

test('a pulse that meets a mote destroys it and scores its points', () => {
  const s = quietGame(1);
  addEnemy(s, 'mote', s.player.lane, 0.5);
  addEnemy(s, 'mote', (s.player.lane + 5) % s.well.laneCount, 0);
  const events = run(s, 0.4, { fire: true });
  assert.ok(events.some((e) => e.type === 'explode' && e.enemy === 'mote'));
  assert.equal(s.score, POINTS.mote);
});

test('a pulse in another lane leaves the mote alone', () => {
  const s = quietGame(1);
  const lane = (s.player.lane + 4) % s.well.laneCount;
  const e = addEnemy(s, 'mote', lane, 0.3);
  run(s, 0.3, { fire: true });
  assert.ok(s.enemies.includes(e));
  assert.equal(s.score, 0);
});

test('a struck geodite cracks into two skitters in the lanes beside it', () => {
  const s = quietGame(3);
  const lane = s.player.lane;
  addEnemy(s, 'geodite', lane, 0.4);
  const events = run(s, 0.25, { fire: true });
  assert.ok(events.some((e) => e.type === 'split'));
  const skitters = s.enemies.filter((e) => e.type === 'skitter');
  assert.equal(skitters.length, 2);
  const lanes = skitters.map((e) => e.lane).sort((a, b) => a - b);
  assert.deepEqual(lanes, [s.well.neighbor(lane, -1), s.well.neighbor(lane, 1)].sort((a, b) => a - b));
});

test('a geodite at the end of an open shelf cracks with one skitter staying in its lane', () => {
  const s = quietGame(4); // Opal Crescent is open
  assert.equal(s.well.closed, false);
  s.player.pos = 0; s.player.lane = 0;
  addEnemy(s, 'geodite', 0, 0.4);
  run(s, 0.25, { fire: true, target: 0 });
  const lanes = s.enemies.filter((e) => e.type === 'skitter').map((e) => e.lane).sort();
  assert.deepEqual(lanes, [0, 1]);
});

test('a shimmering prism shrugs off a pulse and a dull one breaks', () => {
  const s = quietGame(7);
  const p = addEnemy(s, 'prism', s.player.lane, 0.6);
  p.phase = 0.1; // shimmering
  addEnemy(s, 'mote', (s.player.lane + 6) % s.well.laneCount, 0);
  game._internal.fire(s);
  const ev = run(s, 0.25);
  assert.ok(ev.some((e) => e.type === 'deflect'));
  assert.ok(s.enemies.includes(p));
  p.phase = 1.3; // dull
  p.z = 0.6;
  s.player.cooldown = 0;
  game._internal.fire(s);
  run(s, 0.25);
  assert.ok(!s.enemies.includes(p));
  assert.equal(s.score, POINTS.prism);
});

test('a digging rootworm grows a vein that soaks up pulses before they pass it', () => {
  const s = quietGame(5);
  const lane = s.player.lane;
  const worm = addEnemy(s, 'rootworm', lane, 0);
  worm.targetZ = 0.5;
  run(s, 8);
  assert.ok(s.veins[lane] >= 0.49);
  // Remove the worm itself, then a pulse should hit the vein rather than a mote below it.
  s.enemies = s.enemies.filter((e) => e !== worm);
  const below = addEnemy(s, 'mote', lane, 0.2);
  below.z = 0.2;
  game._internal.fire(s);
  const ev = run(s, 0.4);
  assert.ok(ev.some((e) => e.type === 'veinChip'));
  assert.ok(s.veins[lane] < 0.5);
  assert.ok(s.enemies.includes(below));
});

test('a hovering spark flicks embers up its lane', () => {
  const s = quietGame(4);
  const lane = (s.player.lane + 5) % s.well.laneCount;
  const sp = addEnemy(s, 'spark', lane, 0.5);
  sp.stage = 'hover';
  sp.timer = 30;
  sp.hopTimer = 99;
  sp.fireTimer = 0.01;
  const ev = run(s, 0.1);
  assert.ok(ev.some((e) => e.type === 'ember'));
  assert.equal(s.embers.length, 1);
});

test('an ember reaching the rim in the warden lane costs a life', () => {
  const s = quietGame(4);
  addEnemy(s, 'mote', (s.player.lane + 6) % s.well.laneCount, 0);
  s.embers.push({ lane: s.player.lane, z: 0.97 });
  const ev = run(s, 0.2);
  assert.ok(ev.some((e) => e.type === 'playerDeath' && e.cause === 'ember'));
  assert.equal(s.lives, 2);
});

test('a pulse can knock an ember out of the air', () => {
  const s = quietGame(4);
  addEnemy(s, 'mote', (s.player.lane + 6) % s.well.laneCount, 0);
  s.embers.push({ lane: s.player.lane, z: 0.6 });
  game._internal.fire(s);
  const ev = run(s, 0.3);
  assert.ok(ev.some((e) => e.type === 'emberPop'));
  assert.equal(s.embers.length, 0);
  assert.equal(s.score, POINTS.ember);
});

test('a creature that reaches the rim latches on and crawls toward the warden', () => {
  const s = quietGame(1);
  const start = (s.player.lane + 3) % s.well.laneCount;
  const e = addEnemy(s, 'mote', start, 0.99);
  const ev = run(s, 0.2);
  assert.ok(ev.some((x) => x.type === 'latch'));
  assert.equal(e.latched, true);
  run(s, 0.6);
  assert.equal(Math.abs(s.well.stepsBetween(e.lane, s.player.lane)), 2);
});

test('a latched creature that reaches the warden takes a life unless pulsed first', () => {
  const s = quietGame(1);
  const e = addEnemy(s, 'mote', s.well.neighbor(s.player.lane, 1), 1);
  e.latched = true;
  e.slideTimer = 0.05;
  const ev = run(s, 0.6);
  assert.ok(ev.some((x) => x.type === 'playerDeath'));

  const s2 = quietGame(1);
  addEnemy(s2, 'mote', (s2.player.lane + 6) % s2.well.laneCount, 0);
  const e2 = addEnemy(s2, 'mote', s2.well.neighbor(s2.player.lane, 1), 1);
  e2.latched = true;
  e2.slideTimer = 0.05;
  const ev2 = run(s2, 0.6, { fire: true });
  assert.ok(!ev2.some((x) => x.type === 'playerDeath'));
  assert.ok(!s2.enemies.includes(e2));
});

test('the shatter chime clears every creature once per geode', () => {
  const s = quietGame(5);
  addEnemy(s, 'mote', 0, 0.3);
  addEnemy(s, 'spark', 2, 0.5);
  s.embers.push({ lane: 2, z: 0.6 });
  s.veins[3] = 0.4;
  s.queue = ['mote'];
  const ev = run(s, 1 / 120, { chime: true });
  assert.ok(ev.some((e) => e.type === 'chime'));
  assert.equal(s.enemies.length, 0);
  assert.equal(s.embers.length, 0);
  assert.equal(s.veins[3], 0);
  assert.equal(s.chimes, 0);
  assert.equal(s.score, POINTS.mote + POINTS.spark + POINTS.ember);
  addEnemy(s, 'mote', 0, 0.3);
  const ev2 = run(s, 1 / 120, { chime: true });
  assert.ok(!ev2.some((e) => e.type === 'chime'));
  assert.equal(s.enemies.length, 1);
});

test('crossing ten thousand points and then every twenty thousand earns an extra warden', () => {
  const s = quietGame(1);
  game._internal.addScore(s, 9999);
  assert.equal(s.lives, 3);
  game._internal.addScore(s, 1);
  assert.equal(s.lives, 4);
  game._internal.addScore(s, 20000);
  assert.equal(s.lives, 5);
  game._internal.addScore(s, 45000); // 75,000 passes 50,000 and 70,000
  assert.equal(s.lives, 7);
});

test('clearing the last creature pays a bonus, warps down and opens the next geode', () => {
  const s = quietGame(2);
  s.enemies = [];
  const ev = run(s, 1 / 120);
  const clear = ev.find((e) => e.type === 'levelClear');
  assert.ok(clear);
  assert.equal(clear.bonus, C.CLEAR_BONUS_PER_LEVEL * 2 + C.CHIME_BONUS);
  assert.equal(s.mode, 'warp');
  const ev2 = run(s, C.WARP_TIME + 0.05);
  assert.ok(ev2.some((e) => e.type === 'levelStart' && e.level === 3));
  assert.equal(s.level, 3);
  assert.equal(s.chimes, 1);
  assert.ok(s.queue.length > 0);
  assert.equal(s.veins.length, s.well.laneCount);
});

test('using the chime gives up the unused-chime bonus', () => {
  const s = quietGame(2);
  addEnemy(s, 'mote', 0, 0.2);
  const ev = run(s, 0.1, { chime: true });
  const clear = ev.find((e) => e.type === 'levelClear');
  assert.equal(clear.bonus, C.CLEAR_BONUS_PER_LEVEL * 2);
});

test('after losing a life the creatures sink back and play resumes from the bottom', () => {
  const s = quietGame(1);
  const far = addEnemy(s, 'mote', 3, 0.8);
  game._internal.killPlayer(s, 'test');
  assert.equal(s.mode, 'dying');
  run(s, C.DYING_TIME + 0.05);
  assert.equal(s.mode, 'ready');
  assert.ok(far.z < 0.1);
  assert.equal(s.player.lane, s.well.startLane());
  assert.equal(s.lives, 2);
});

test('losing the last warden ends the game', () => {
  const s = quietGame(1);
  s.lives = 1;
  addEnemy(s, 'mote', 3, 0.5);
  game._internal.killPlayer(s, 'test');
  const ev = run(s, C.DYING_TIME + 0.05);
  assert.ok(ev.some((e) => e.type === 'gameOver'));
  assert.equal(s.mode, 'gameOver');
});

test('steering toward a lane on a ring takes the short way round', () => {
  const s = quietGame(1);
  addEnemy(s, 'mote', 0, 0).z = -5;
  const n = s.well.laneCount;
  const target = s.well.wrap(s.player.lane - 2);
  run(s, 0.6, { target });
  assert.equal(s.player.lane, target);
  assert.ok(n > 4);
});

test('arrow keys move the warden one lane at a time and stop on a lane', () => {
  const s = quietGame(4);
  addEnemy(s, 'mote', 0, 0).z = -5;
  const start = s.player.lane;
  run(s, 0.1, { move: -1 });
  run(s, 0.3);
  assert.equal(s.player.lane, start - 1);
  assert.equal(s.player.pos, start - 1);
});

test('on an open shelf the warden cannot slide past the last lane', () => {
  const s = quietGame(4);
  addEnemy(s, 'mote', 0, 0).z = -5;
  run(s, 3, { move: 1 });
  assert.equal(s.player.lane, s.well.laneCount - 1);
});

test('creatures arrive one by one from the core up to the level limit', () => {
  const s = game.createGame({ seed: 3 });
  game.startGame(s, 1);
  const total = s.queue.length;
  run(s, C.READY_TIME + 3);
  assert.ok(s.enemies.length >= 1);
  assert.ok(s.queue.length < total);
  assert.ok(s.enemies.length <= s.config.maxAlive);
});

test('a long unattended run ends the game without broken numbers', () => {
  const s = game.createGame({ seed: 11 });
  game.startGame(s, 1);
  let steps = 0;
  while (s.mode !== 'gameOver' && steps < 120 * 600) {
    game.update(s, 1 / 120, {});
    for (const e of s.enemies) assert.ok(Number.isFinite(e.z));
    steps++;
  }
  assert.equal(s.mode, 'gameOver');
  assert.equal(s.lives, 0);
});

test('a busy player who keeps pulsing clears many geodes', () => {
  for (const seed of [1, 2, 3]) {
    const s = game.createGame({ seed });
    game.startGame(s, 1);
    let steps = 0;
    while (s.mode !== 'gameOver' && s.level < 6 && steps < 120 * 600) {
      let target = null;
      let best = -1;
      for (const e of s.enemies) if (e.z > best) { best = e.z; target = e.lane; }
      game.update(s, 1 / 120, { target, fire: true });
      steps++;
    }
    assert.ok(s.level >= 6, `seed ${seed} stopped at geode ${s.level}`);
  }
});
