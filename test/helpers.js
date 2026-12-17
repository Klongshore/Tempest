const game = require('../src/game.js');

// A game on the given level that is already in play, with no creatures waiting to arrive.
function quietGame(level, seed) {
  const s = game.createGame({ seed: seed || 42 });
  game.startGame(s, level || 1);
  s.mode = 'playing';
  s.queue = [];
  s.events = [];
  return s;
}

function addEnemy(s, type, lane, z) {
  const e = game._internal.makeEnemy(s, type, lane, z);
  s.enemies.push(e);
  return e;
}

function run(s, seconds, input) {
  const events = [];
  const steps = Math.round(seconds * 120);
  for (let i = 0; i < steps; i++) {
    events.push(...game.update(s, 1 / 120, input || {}));
  }
  return events;
}

module.exports = { quietGame, addEnemy, run };
