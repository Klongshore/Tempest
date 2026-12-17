const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { buildStandalone } = require('../scripts/build-standalone.js');

const rootDir = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

test('every script the page loads exists, with the game loop last', () => {
  const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  assert.ok(srcs.length >= 8);
  for (const s of srcs) assert.ok(fs.existsSync(path.join(rootDir, s)), s);
  assert.equal(srcs[srcs.length - 1], 'src/main.js');
});

test('every element the game code looks up is on the page', () => {
  const main = fs.readFileSync(path.join(rootDir, 'src/main.js'), 'utf8');
  const ids = [...main.matchAll(/(?:el|getElementById)\('([A-Za-z]+)'\)/g)].map((m) => m[1]);
  assert.ok(ids.length > 10);
  for (const id of ids) assert.match(html, new RegExp(`id="${id}"`), id);
});

test('the one-file build holds all the code and loads no outside files', () => {
  const out = buildStandalone();
  assert.ok(!/<script src=/.test(out));
  assert.ok(!/<link rel="stylesheet"/.test(out));
  assert.match(out, /src\/main\.js/);
  assert.match(out, /Geode Warden/);
});

test('the browser scripts load together without errors outside the page', () => {
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const f of ['rng', 'geometry', 'levels', 'game', 'scores', 'audio', 'render', 'main']) {
    vm.runInContext(fs.readFileSync(path.join(rootDir, `src/${f}.js`), 'utf8'), sandbox, { filename: f });
  }
  const s = sandbox.GW.game.createGame({ seed: 1 });
  sandbox.GW.game.startGame(s, 1);
  assert.equal(s.mode, 'ready');
});
