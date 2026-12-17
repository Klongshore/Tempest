/* Geode Warden - game rules. No drawing or browser code lives here, so it can be tested in Node.
 *
 * The warden glides around the rim of a geode and sends resonance pulses down the lanes.
 * Crystal creatures climb from the glowing core toward the rim.
 */
(function (root) {
  'use strict';
  const GW = root.GW || (root.GW = {});
  const geometry = GW.geometry || (typeof require === 'function' ? require('./geometry.js') : null);
  const levels = GW.levels || (typeof require === 'function' ? require('./levels.js') : null);
  const rngLib = GW.rng || (typeof require === 'function' ? require('./rng.js') : null);

  const C = {
    START_LIVES: 3,
    FIRST_EXTRA: 10000,
    EXTRA_EVERY: 20000,
    SHOT_SPEED: 2.4,
    SHOT_COOLDOWN: 0.11,
    MAX_SHOTS: 7,
    LANE_SPEED: 10,
    HIT_RADIUS: 0.045,
    LATCH_GRACE: 0.2,
    EMBER_SPEED: 0.55,
    VEIN_CHIP: 0.12,
    READY_TIME: 1.6,
    DYING_TIME: 1.6,
    WARP_TIME: 2.2,
    CHIMES_PER_LEVEL: 1,
    CHIME_BONUS: 1000,
    CLEAR_BONUS_PER_LEVEL: 300,
  };

  const POINTS = { mote: 150, skitter: 200, geodite: 300, rootworm: 250, spark: 200, prism: 500, ember: 50, vein: 10 };
  const CLIMB = { mote: 0.16, skitter: 0.14, geodite: 0.1, rootworm: 0.09, spark: 0.17, prism: 0.12 };
  const SLIDE = { mote: 0.45, skitter: 0.3, geodite: 0.5, rootworm: 0.5, spark: 0.4, prism: 0.4 };
  const PRISM_CYCLE = 2.4;

  function createGame(options) {
    const opts = options || {};
    const state = {
      rng: rngLib.createRng(opts.seed != null ? opts.seed : Date.now()),
      mode: 'title',
      level: 1,
      config: null,
      well: null,
      score: 0,
      lives: C.START_LIVES,
      nextExtra: C.FIRST_EXTRA,
      chimes: C.CHIMES_PER_LEVEL,
      timer: 0,
      time: 0,
      player: { lane: 0, pos: 0, cooldown: 0 },
      shots: [],
      enemies: [],
      embers: [],
      veins: [],
      queue: [],
      spawnTimer: 0,
      nextId: 1,
      events: [],
      lastBonus: 0,
    };
    setLevel(state, opts.startLevel || 1);
    return state;
  }

  function setLevel(state, level) {
    state.level = level;
    state.config = levels.levelConfig(level);
    state.well = geometry.buildWell(state.config.shapeIndex);
    state.queue = levels.buildSpawnQueue(level, state.rng);
    state.enemies = [];
    state.shots = [];
    state.embers = [];
    state.veins = new Array(state.well.laneCount).fill(0);
    state.chimes = C.CHIMES_PER_LEVEL;
    state.spawnTimer = 0.6;
    placePlayer(state);
  }

  function placePlayer(state) {
    const lane = state.well.startLane();
    state.player.lane = lane;
    state.player.pos = lane;
    state.player.cooldown = 0;
  }

  function startGame(state, startLevel) {
    state.score = 0;
    state.lives = C.START_LIVES;
    state.nextExtra = C.FIRST_EXTRA;
    state.nextId = 1;
    setLevel(state, startLevel || 1);
    state.mode = 'ready';
    state.timer = C.READY_TIME;
    state.events.push({ type: 'levelStart', level: state.level, name: state.config.name });
  }

  function emit(state, ev) {
    state.events.push(ev);
  }

  function addScore(state, points) {
    state.score += points;
    while (state.score >= state.nextExtra) {
      state.lives += 1;
      state.nextExtra += C.EXTRA_EVERY;
      emit(state, { type: 'extraLife', lives: state.lives });
    }
  }

  function makeEnemy(state, type, lane, z) {
    const cfg = state.config;
    const rng = state.rng;
    const e = {
      id: state.nextId++,
      type,
      lane,
      z,
      latched: false,
      contact: 0,
      slideTimer: 0,
      hopTimer: rng.range(0.6, 1.1),
      phase: rng.range(0, PRISM_CYCLE),
      stage: 'climb',
      timer: 0,
      targetZ: 0,
      fireTimer: rng.range(0.8, cfg.emberInterval),
    };
    if (type === 'rootworm') {
      e.stage = 'dig';
      e.targetZ = rng.range(0.4, 0.72);
    }
    if (type === 'spark') {
      e.stage = 'rise';
      e.targetZ = rng.range(0.42, 0.62);
      e.timer = rng.range(6, 9);
    }
    return e;
  }

  function spawnEnemy(state, type, lane) {
    const e = makeEnemy(state, type, lane, 0);
    state.enemies.push(e);
    emit(state, { type: 'spawn', enemy: type, lane });
    return e;
  }

  function isShimmering(e) {
    return e.type === 'prism' && (e.phase % PRISM_CYCLE) < PRISM_CYCLE / 2;
  }

  function climbSpeed(state, type) {
    return CLIMB[type] * state.config.speedMult;
  }

  // ---- player ----

  function movePlayer(state, input, dt) {
    const well = state.well;
    const p = state.player;
    const step = C.LANE_SPEED * dt;
    if (input.move) {
      p.pos += input.move * step;
    } else if (input.target != null) {
      const target = well.wrap(input.target);
      const diff = well.closed ? stepsFloat(well, p.pos, target) : target - p.pos;
      if (Math.abs(diff) <= step) p.pos += diff;
      else p.pos += Math.sign(diff) * step;
    } else {
      // Settle onto the nearest lane when nothing is pressed.
      const nearest = Math.round(p.pos);
      const diff = nearest - p.pos;
      p.pos += Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
    }
    if (well.closed) {
      const n = well.laneCount;
      p.pos = ((p.pos % n) + n) % n;
    } else {
      p.pos = Math.max(0, Math.min(well.laneCount - 1, p.pos));
    }
    p.lane = well.wrap(Math.round(p.pos));
  }

  function stepsFloat(well, from, to) {
    const n = well.laneCount;
    let d = to - from;
    d = ((d % n) + n) % n;
    if (d > n / 2) d -= n;
    return d;
  }

  function fire(state) {
    const p = state.player;
    if (p.cooldown > 0 || state.shots.length >= C.MAX_SHOTS) return false;
    state.shots.push({ lane: p.lane, z: 1, prevZ: 1.04 });
    p.cooldown = C.SHOT_COOLDOWN;
    emit(state, { type: 'shoot', lane: p.lane });
    return true;
  }

  function useChime(state) {
    if (state.chimes <= 0) return false;
    state.chimes -= 1;
    for (const e of state.enemies) {
      addScore(state, POINTS[e.type]);
      emit(state, { type: 'explode', enemy: e.type, lane: e.lane, z: e.z });
    }
    for (const em of state.embers) addScore(state, POINTS.ember);
    state.enemies = [];
    state.embers = [];
    state.veins.fill(0);
    state.spawnTimer = Math.max(state.spawnTimer, 1.2);
    emit(state, { type: 'chime' });
    return true;
  }

  // ---- shots ----

  function updateShots(state, dt) {
    const keep = [];
    for (const s of state.shots) {
      s.prevZ = s.z;
      s.z -= C.SHOT_SPEED * dt;
      if (!resolveShot(state, s)) continue;
      if (s.z > 0) keep.push(s);
    }
    state.shots = keep;
  }

  // Returns true if the shot is still flying.
  function resolveShot(state, s) {
    const r = C.HIT_RADIUS;
    let hitEnemy = null;
    for (const e of state.enemies) {
      if (e.lane !== s.lane) continue;
      if (e.z >= s.z - r && e.z <= s.prevZ + r) {
        if (!hitEnemy || e.z > hitEnemy.z) hitEnemy = e;
      }
    }
    let hitEmber = null;
    for (const em of state.embers) {
      if (em.lane !== s.lane) continue;
      if (em.z >= s.z - r && em.z <= s.prevZ + r) {
        if (!hitEmber || em.z > hitEmber.z) hitEmber = em;
      }
    }
    const vein = state.veins[s.lane];
    const veinHit = vein > 0 && s.z <= vein ? vein : -1;

    // Whatever is nearest the rim is struck first.
    const enemyZ = hitEnemy ? hitEnemy.z : -1;
    const emberZ = hitEmber ? hitEmber.z : -1;
    const best = Math.max(enemyZ, emberZ, veinHit);
    if (best < 0) return true;

    if (best === enemyZ && hitEnemy) {
      hitCreature(state, hitEnemy);
    } else if (best === emberZ && hitEmber) {
      state.embers = state.embers.filter((x) => x !== hitEmber);
      addScore(state, POINTS.ember);
      emit(state, { type: 'emberPop', lane: hitEmber.lane, z: hitEmber.z });
    } else {
      state.veins[s.lane] = Math.max(0, vein - C.VEIN_CHIP);
      if (state.veins[s.lane] < 0.02) state.veins[s.lane] = 0;
      addScore(state, POINTS.vein);
      emit(state, { type: 'veinChip', lane: s.lane, z: vein });
    }
    return false;
  }

  function hitCreature(state, e) {
    if (isShimmering(e)) {
      emit(state, { type: 'deflect', lane: e.lane, z: e.z });
      return;
    }
    state.enemies = state.enemies.filter((x) => x !== e);
    addScore(state, POINTS[e.type]);
    emit(state, { type: 'explode', enemy: e.type, lane: e.lane, z: e.z });
    if (e.type === 'geodite') {
      const well = state.well;
      for (const dir of [-1, 1]) {
        const lane = well.neighbor(e.lane, dir);
        const child = makeEnemy(state, 'skitter', lane == null ? e.lane : lane, e.z);
        if (e.latched) {
          child.latched = true;
          child.z = 1;
          child.slideTimer = SLIDE.skitter;
        }
        state.enemies.push(child);
      }
      emit(state, { type: 'split', lane: e.lane, z: e.z });
    }
  }

  // ---- creatures ----

  function latch(state, e) {
    e.z = 1;
    e.latched = true;
    e.slideTimer = SLIDE[e.type] / Math.sqrt(state.config.speedMult);
    emit(state, { type: 'latch', enemy: e.type, lane: e.lane });
  }

  function hop(state, e) {
    const dir = state.rng.chance(0.5) ? -1 : 1;
    let lane = state.well.neighbor(e.lane, dir);
    if (lane == null) lane = state.well.neighbor(e.lane, -dir);
    if (lane != null) e.lane = lane;
  }

  function updateEnemy(state, e, dt) {
    const v = climbSpeed(state, e.type);
    const well = state.well;
    e.phase += dt;
    if (e.latched) {
      e.slideTimer -= dt;
      if (e.slideTimer <= 0) {
        const steps = well.stepsBetween(e.lane, state.player.lane);
        if (steps !== 0) e.lane = well.wrap(e.lane + Math.sign(steps));
        e.slideTimer = SLIDE[e.type] / Math.sqrt(state.config.speedMult);
      }
      return;
    }
    switch (e.type) {
      case 'skitter':
        e.z += v * dt;
        e.hopTimer -= dt;
        if (e.hopTimer <= 0) {
          hop(state, e);
          e.hopTimer = state.rng.range(0.6, 1.1) / Math.sqrt(state.config.speedMult);
        }
        break;
      case 'rootworm':
        if (e.stage === 'dig') {
          e.z = Math.min(e.targetZ, e.z + v * dt);
          state.veins[e.lane] = Math.max(state.veins[e.lane], e.z);
          if (e.z >= e.targetZ) { e.stage = 'rest'; e.timer = 2.5; }
        } else if (e.stage === 'rest') {
          e.timer -= dt;
          if (e.timer <= 0) e.stage = 'climb';
        } else {
          e.z += v * 0.7 * dt;
        }
        break;
      case 'spark':
        if (e.stage === 'rise') {
          e.z = Math.min(e.targetZ, e.z + v * dt);
          if (e.z >= e.targetZ) e.stage = 'hover';
        } else if (e.stage === 'hover') {
          e.timer -= dt;
          e.hopTimer -= dt;
          if (e.hopTimer <= 0) {
            const steps = well.stepsBetween(e.lane, state.player.lane);
            if (steps !== 0 && state.rng.chance(0.6)) {
              const lane = well.neighbor(e.lane, Math.sign(steps));
              if (lane != null) e.lane = lane;
            } else {
              hop(state, e);
            }
            e.hopTimer = state.rng.range(0.9, 1.5);
          }
          e.fireTimer -= dt;
          if (e.fireTimer <= 0) {
            state.embers.push({ lane: e.lane, z: e.z });
            emit(state, { type: 'ember', lane: e.lane, z: e.z });
            e.fireTimer = state.rng.range(0.7, 1.3) * state.config.emberInterval;
          }
          if (e.timer <= 0) e.stage = 'climb';
        } else {
          e.z += v * dt;
        }
        break;
      default:
        e.z += v * dt;
    }
    if (e.z >= 1) latch(state, e);
  }

  function updateEmbers(state, dt) {
    const keep = [];
    for (const em of state.embers) {
      em.z += C.EMBER_SPEED * state.config.speedMult * 0.7 * dt + C.EMBER_SPEED * 0.3 * dt;
      if (em.z >= 1) {
        if (em.lane === state.player.lane) {
          killPlayer(state, 'ember');
          return;
        }
        continue;
      }
      keep.push(em);
    }
    state.embers = keep;
  }

  function checkContact(state, dt) {
    for (const e of state.enemies) {
      if (!e.latched) continue;
      if (e.lane === state.player.lane) {
        e.contact += dt;
        if (e.contact > C.LATCH_GRACE) {
          killPlayer(state, e.type);
          return;
        }
      } else {
        e.contact = 0;
      }
    }
  }

  function updateSpawns(state, dt) {
    if (state.queue.length === 0) return;
    state.spawnTimer -= dt;
    if (state.spawnTimer > 0) return;
    if (state.enemies.length >= state.config.maxAlive) {
      state.spawnTimer = 0.3;
      return;
    }
    const type = state.queue.shift();
    const lane = state.rng.int(0, state.well.laneCount - 1);
    spawnEnemy(state, type, lane);
    state.spawnTimer = state.config.spawnInterval * state.rng.range(0.7, 1.3);
  }

  function killPlayer(state, cause) {
    if (state.mode !== 'playing') return;
    state.mode = 'dying';
    state.timer = C.DYING_TIME;
    state.lives -= 1;
    emit(state, { type: 'playerDeath', lane: state.player.lane, cause });
  }

  // After losing a life the creatures sink back toward the core and the level resumes.
  function respawn(state) {
    for (const e of state.enemies) {
      e.latched = false;
      e.contact = 0;
      e.z = Math.min(e.z, 0.1) * 0.5;
      if (e.type === 'rootworm') e.stage = 'climb';
      if (e.type === 'spark') { e.stage = 'rise'; e.timer = state.rng.range(6, 9); }
    }
    state.shots = [];
    state.embers = [];
    placePlayer(state);
    state.mode = 'ready';
    state.timer = C.READY_TIME;
    emit(state, { type: 'respawn' });
  }

  function checkLevelClear(state) {
    if (state.queue.length || state.enemies.length || state.embers.length) return;
    const bonus = C.CLEAR_BONUS_PER_LEVEL * state.level + state.chimes * C.CHIME_BONUS;
    state.lastBonus = bonus;
    addScore(state, bonus);
    state.mode = 'warp';
    state.timer = C.WARP_TIME;
    state.shots = [];
    emit(state, { type: 'levelClear', level: state.level, bonus, chimeBonus: state.chimes * C.CHIME_BONUS });
  }

  // ---- main step ----

  const NO_INPUT = { move: 0, target: null, fire: false, chime: false };

  function update(state, dt, input) {
    const inp = input || NO_INPUT;
    state.events = [];
    state.time += dt;
    switch (state.mode) {
      case 'ready':
        movePlayer(state, inp, dt);
        state.timer -= dt;
        if (state.timer <= 0) state.mode = 'playing';
        break;
      case 'playing':
        stepPlaying(state, dt, inp);
        break;
      case 'dying':
        for (const e of state.enemies) e.phase += dt;
        state.timer -= dt;
        if (state.timer <= 0) {
          if (state.lives <= 0) {
            state.mode = 'gameOver';
            emit(state, { type: 'gameOver', score: state.score, level: state.level });
          } else {
            respawn(state);
          }
        }
        break;
      case 'warp':
        state.timer -= dt;
        if (state.timer <= 0) {
          setLevel(state, state.level + 1);
          state.mode = 'ready';
          state.timer = C.READY_TIME;
          emit(state, { type: 'levelStart', level: state.level, name: state.config.name });
        }
        break;
      default:
        break;
    }
    return state.events;
  }

  function stepPlaying(state, dt, inp) {
    const p = state.player;
    p.cooldown = Math.max(0, p.cooldown - dt);
    movePlayer(state, inp, dt);
    if (inp.chime) useChime(state);
    if (inp.fire) fire(state);
    updateShots(state, dt);
    for (const e of state.enemies.slice()) {
      if (state.enemies.includes(e)) updateEnemy(state, e, dt);
    }
    // Shots fired at a creature that just reached the rim still count this step.
    for (const s of state.shots.slice()) {
      if (s.z > 0.9) {
        s.prevZ = Math.max(s.prevZ, 1.04);
        if (!resolveShot(state, s)) state.shots = state.shots.filter((x) => x !== s);
      }
    }
    updateEmbers(state, dt);
    if (state.mode !== 'playing') return;
    checkContact(state, dt);
    if (state.mode !== 'playing') return;
    updateSpawns(state, dt);
    checkLevelClear(state);
  }

  GW.game = {
    C,
    POINTS,
    createGame,
    startGame,
    update,
    isShimmering,
    // exposed for tests and tools
    _internal: { setLevel, spawnEnemy, makeEnemy, useChime, addScore, killPlayer, fire },
  };
  if (typeof module === 'object' && module.exports) module.exports = GW.game;
})(typeof globalThis !== 'undefined' ? globalThis : this);
