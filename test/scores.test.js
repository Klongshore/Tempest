const test = require('node:test');
const assert = require('node:assert/strict');
const scores = require('../src/scores.js');

function memoryStorage(initial) {
  const data = Object.assign({}, initial);
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    data,
  };
}

test('an empty board accepts any positive score but not zero', () => {
  const t = scores.createScoreTable(memoryStorage());
  assert.equal(t.qualifies(0), false);
  assert.equal(t.qualifies(10), true);
  assert.equal(t.best(), 0);
});

test('only the five best scores are kept, highest first', () => {
  const st = memoryStorage();
  const t = scores.createScoreTable(st);
  [500, 100, 900, 300, 700, 200].forEach((sc, i) => t.add({ name: `P${i}`, score: sc, level: 2, date: '2026-12-17' }));
  assert.deepEqual(t.list().map((e) => e.score), [900, 700, 500, 300, 200]);
  assert.equal(t.qualifies(150), false);
  assert.equal(t.qualifies(250), true);
  assert.equal(t.best(), 900);
});

test('adding a score reports its place on the board', () => {
  const t = scores.createScoreTable(memoryStorage());
  assert.equal(t.add({ name: 'A', score: 100 }), 1);
  assert.equal(t.add({ name: 'B', score: 300 }), 1);
  assert.equal(t.add({ name: 'C', score: 200 }), 2);
});

test('saved scores come back after a reload', () => {
  const st = memoryStorage();
  scores.createScoreTable(st).add({ name: 'ZED', score: 4321, level: 4, date: '2026-12-17' });
  const again = scores.createScoreTable(st);
  assert.deepEqual(again.list(), [{ name: 'ZED', score: 4321, level: 4, date: '2026-12-17' }]);
});

test('damaged saved data is ignored instead of breaking the game', () => {
  const st = memoryStorage({ [scores.KEY]: '{not json' });
  assert.deepEqual(scores.createScoreTable(st).list(), []);
  const st2 = memoryStorage({ [scores.KEY]: JSON.stringify([{ name: 'X', score: 'lots' }, { name: 'Y', score: 50 }]) });
  assert.deepEqual(scores.createScoreTable(st2).list().map((e) => e.name), ['Y']);
});

test('storage that refuses writes still keeps scores for the visit', () => {
  const st = { getItem: () => null, setItem: () => { throw new Error('full'); } };
  const t = scores.createScoreTable(st);
  t.add({ name: 'Q', score: 10 });
  assert.equal(t.list().length, 1);
});

test('names are trimmed to ten safe characters and blank names get a default', () => {
  assert.equal(scores.cleanName('  <b>Hello</b> World!!  '), 'bHellob Wo');
  assert.equal(scores.cleanName(''), 'WARDEN');
});

test('dates are written as year-month-day', () => {
  assert.equal(scores.today(new Date(2026, 0, 5)), '2026-01-05');
});
