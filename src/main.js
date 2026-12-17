/* Geode Warden - wires the game to the page: input, the frame loop, menus and scores. */
(function (root) {
  'use strict';
  const GW = root.GW;
  const doc = root.document;
  if (!doc) return;

  const canvas = doc.getElementById('game');
  const renderer = GW.render.createRenderer(canvas);
  const audio = GW.audio.createAudio();
  let storage = null;
  try { storage = root.localStorage; } catch (e) { storage = null; }
  const scores = GW.scores.createScoreTable(storage);
  const state = GW.game.createGame({ seed: Date.now() });

  const el = (id) => doc.getElementById(id);
  const ui = {
    title: el('title'), paused: el('paused'), gameover: el('gameover'), controls: el('controls'),
    chime: el('btnChime'), pause: el('btnPause'), mute: el('btnMute'), scoreList: el('scoreList'),
    finalScore: el('finalScore'), nameForm: el('nameForm'), nameInput: el('nameInput'),
    again: el('btnAgain'), toTitle: el('btnTitle'),
  };

  let paused = false;
  let lastNameUsed = '';
  try { lastNameUsed = (storage && storage.getItem('geode-warden-name')) || ''; } catch (e) { lastNameUsed = ''; }

  // ---- input ----
  const keys = new Set();
  const input = { move: 0, target: null, fire: false, chime: false };
  let pointerFire = false;
  let touchActive = false;
  let chimeQueued = false;
  let lastPointerMove = 0;

  const isTouch = 'ontouchstart' in root || (root.navigator && root.navigator.maxTouchPoints > 0);

  function setTargetFromPoint(x, y) {
    const [nx, ny] = renderer.pointerToWell(state, x, y);
    input.target = state.well.laneAtPoint(nx, ny);
    lastPointerMove = performance.now();
  }

  function gameKey(code) {
    return ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space', 'KeyZ', 'KeyX', 'ShiftLeft', 'ShiftRight', 'ArrowUp', 'ArrowDown'].includes(code);
  }

  root.addEventListener('keydown', (e) => {
    if (doc.activeElement === ui.nameInput) return;
    audio.ensure();
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (inGame()) togglePause();
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyM') { toggleMute(); return; }
    if ((e.code === 'Enter' || e.code === 'Space') && !ui.title.classList.contains('hidden')) {
      e.preventDefault();
      startGame();
      return;
    }
    if (gameKey(e.code)) e.preventDefault();
    if ((e.code === 'KeyX' || e.code.startsWith('Shift')) && !e.repeat) chimeQueued = true;
    keys.add(e.code);
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') input.target = null;
  });
  root.addEventListener('keyup', (e) => { keys.delete(e.code); });
  root.addEventListener('blur', () => { keys.clear(); pointerFire = false; if (inGame() && !paused) togglePause(); });

  canvas.addEventListener('mousemove', (e) => { if (!touchActive) setTargetFromPoint(e.clientX, e.clientY); });
  canvas.addEventListener('mousedown', (e) => {
    audio.ensure();
    if (touchActive) return;
    if (e.button === 2) { chimeQueued = true; return; }
    pointerFire = true;
    setTargetFromPoint(e.clientX, e.clientY);
  });
  root.addEventListener('mouseup', (e) => { if (e.button === 0) pointerFire = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function onTouch(e) {
    e.preventDefault();
    audio.ensure();
    touchActive = true;
    if (e.touches.length) {
      const tch = e.touches[0];
      setTargetFromPoint(tch.clientX, tch.clientY);
      pointerFire = true;
    } else {
      pointerFire = false;
    }
  }
  canvas.addEventListener('touchstart', onTouch, { passive: false });
  canvas.addEventListener('touchmove', onTouch, { passive: false });
  canvas.addEventListener('touchend', onTouch, { passive: false });
  canvas.addEventListener('touchcancel', onTouch, { passive: false });

  function press(btn, fn) {
    btn.addEventListener('click', (e) => { e.preventDefault(); audio.ensure(); fn(); });
    btn.addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true });
  }
  press(ui.chime, () => { chimeQueued = true; });
  press(ui.pause, () => togglePause());
  press(ui.mute, () => toggleMute());
  press(el('btnStart'), () => startGame());
  press(el('btnResume'), () => togglePause());
  press(el('btnQuit'), () => showTitle());
  press(ui.again, () => startGame());
  press(ui.toTitle, () => showTitle());

  ui.nameForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = ui.nameInput.value.toUpperCase();
    lastNameUsed = GW.scores.cleanName(name);
    try { if (storage) storage.setItem('geode-warden-name', lastNameUsed); } catch (err) { /* ignore */ }
    const rank = scores.add({ name: lastNameUsed, score: state.score, level: state.level });
    ui.nameInput.blur();
    ui.nameForm.classList.add('hidden');
    ui.finalScore.textContent = `${state.score.toLocaleString('en-US')} points, place ${rank} on the board`;
    ui.again.classList.remove('hidden');
    ui.toTitle.classList.remove('hidden');
    renderScores();
  });

  function readInput() {
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    input.move = (right ? 1 : 0) - (left ? 1 : 0);
    if (input.move) input.target = null;
    // Mouse users who stop moving and use keys again drop the pointer target.
    input.fire = keys.has('Space') || keys.has('KeyZ') || keys.has('ArrowUp') || pointerFire;
    input.chime = chimeQueued;
    chimeQueued = false;
    return input;
  }

  // ---- screens ----

  function inGame() {
    return ['ready', 'playing', 'dying', 'warp'].includes(state.mode);
  }

  function renderScores() {
    const list = scores.list();
    ui.scoreList.innerHTML = '';
    if (!list.length) {
      const li = doc.createElement('li');
      li.className = 'empty';
      li.textContent = 'No scores yet. Be the first warden.';
      ui.scoreList.appendChild(li);
      return;
    }
    for (const s of list) {
      const li = doc.createElement('li');
      const name = doc.createElement('span');
      name.textContent = s.name;
      const small = doc.createElement('small');
      small.textContent = `geode ${s.level} · ${s.date}`;
      const sc = doc.createElement('span');
      sc.className = 's';
      sc.textContent = s.score.toLocaleString('en-US');
      li.append(name, small, sc);
      ui.scoreList.appendChild(li);
    }
  }

  function showTitle() {
    paused = false;
    state.mode = 'title';
    ui.title.classList.remove('hidden');
    ui.paused.classList.add('hidden');
    ui.gameover.classList.add('hidden');
    ui.controls.classList.add('hidden');
    ui.chime.classList.add('hidden');
    audio.stopDrone();
    renderScores();
  }

  function startGame() {
    audio.ensure();
    audio.play('click');
    paused = false;
    ui.title.classList.add('hidden');
    ui.gameover.classList.add('hidden');
    ui.paused.classList.add('hidden');
    ui.controls.classList.remove('hidden');
    if (isTouch) ui.chime.classList.remove('hidden');
    keys.clear();
    pointerFire = false;
    GW.game.startGame(state, 1);
    renderer.handleEvents(state.events, state);
    playSounds(state.events);
    state.events = [];
    audio.startDrone();
    audio.setDroneLevel(state.level);
  }

  function togglePause() {
    if (!inGame()) return;
    paused = !paused;
    ui.paused.classList.toggle('hidden', !paused);
    ui.pause.textContent = paused ? '▶' : 'II';
    if (paused) pointerFire = false;
  }

  function toggleMute() {
    const muted = audio.toggleMute();
    ui.mute.classList.toggle('off', muted);
    try { if (storage) storage.setItem('geode-warden-muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  try {
    if (storage && storage.getItem('geode-warden-muted') === '1') {
      audio.setMuted(true);
      ui.mute.classList.add('off');
    }
  } catch (e) { /* ignore */ }

  function showGameOver() {
    audio.stopDrone();
    ui.controls.classList.add('hidden');
    ui.chime.classList.add('hidden');
    ui.gameover.classList.remove('hidden');
    ui.finalScore.textContent = `${state.score.toLocaleString('en-US')} points, reached geode ${state.level}`;
    if (scores.qualifies(state.score)) {
      ui.nameForm.classList.remove('hidden');
      ui.again.classList.add('hidden');
      ui.toTitle.classList.add('hidden');
      ui.nameInput.value = lastNameUsed;
      setTimeout(() => { if (!isTouch) ui.nameInput.focus(); }, 50);
    } else {
      ui.nameForm.classList.add('hidden');
      ui.again.classList.remove('hidden');
      ui.toTitle.classList.remove('hidden');
    }
  }

  function playSounds(events) {
    for (const ev of events) {
      switch (ev.type) {
        case 'explode': audio.play('explode', ev.enemy); break;
        case 'levelClear': audio.play('levelClear'); setTimeout(() => audio.play('warp'), 300); break;
        case 'levelStart': audio.play('levelStart'); audio.setDroneLevel(ev.level); break;
        case 'gameOver': audio.play('gameOver'); break;
        default: audio.play(ev.type);
      }
    }
  }

  // ---- loop ----

  function resize() {
    renderer.resize(root.innerWidth, root.innerHeight, Math.min(2, root.devicePixelRatio || 1));
  }
  root.addEventListener('resize', resize);
  resize();

  const STEP = 1 / 120;
  let acc = 0;
  let last = performance.now();
  let chimeShown = -1;

  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused && state.mode !== 'title' && state.mode !== 'gameOver') {
      acc += dt;
      const inp = readInput();
      while (acc >= STEP) {
        const events = GW.game.update(state, STEP, inp);
        inp.chime = false;
        if (events.length) {
          renderer.handleEvents(events, state);
          playSounds(events);
          if (events.some((e) => e.type === 'gameOver')) showGameOver();
        }
        acc -= STEP;
      }
    } else {
      acc = 0;
    }
    if (chimeShown !== state.chimes) {
      chimeShown = state.chimes;
      ui.chime.classList.toggle('used', state.chimes <= 0);
    }
    renderer.draw(state, dt, { paused, best: scores.best() });
    root.requestAnimationFrame(loop);
  }

  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden && inGame() && !paused) togglePause();
  });

  renderScores();
  root.requestAnimationFrame(loop);
  GW.app = { state, scores, startGame, showTitle, togglePause };
})(typeof globalThis !== 'undefined' ? globalThis : this);
