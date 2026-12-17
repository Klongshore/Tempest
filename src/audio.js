/* Geode Warden - sounds made on the fly with the Web Audio API (no sound files). */
(function (root) {
  'use strict';
  const GW = root.GW || (root.GW = {});

  function createAudio() {
    let ctx = null;
    let master = null;
    let muted = false;
    let drone = null;

    function ensure() {
      if (ctx) {
        if (ctx.state === 'suspended') ctx.resume();
        return true;
      }
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    }

    function tone(freq, dur, opts) {
      if (!ctx || muted) return;
      const o = opts || {};
      const t0 = ctx.currentTime + (o.delay || 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t0 + dur);
      const vol = o.vol == null ? 0.25 : o.vol;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.01, dur / 4));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    function noise(dur, opts) {
      if (!ctx || muted) return;
      const o = opts || {};
      const t0 = ctx.currentTime + (o.delay || 0);
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = o.filter || 'bandpass';
      filter.frequency.value = o.freq || 1800;
      filter.Q.value = o.q || 0.8;
      const g = ctx.createGain();
      g.gain.value = o.vol == null ? 0.3 : o.vol;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t0);
    }

    // A crystal "ting": a few bell partials.
    function bell(freq, dur, vol, delay) {
      [1, 2.76, 5.4].forEach((m, i) => tone(freq * m, dur / (i + 1), { vol: (vol || 0.15) / (i + 1.5), delay }));
    }

    const sounds = {
      shoot() { tone(1320, 0.07, { type: 'triangle', slide: 700, vol: 0.09 }); },
      explode(kind) {
        const base = { mote: 900, skitter: 1100, geodite: 600, rootworm: 400, spark: 1500, prism: 1800 }[kind] || 900;
        noise(0.18, { freq: base * 2, q: 1.5, vol: 0.22 });
        bell(base, 0.35, 0.14);
      },
      split() { tone(500, 0.2, { type: 'square', slide: 1200, vol: 0.06 }); },
      deflect() { tone(2400, 0.06, { type: 'square', vol: 0.05 }); },
      ember() { tone(300, 0.15, { type: 'sawtooth', slide: 900, vol: 0.05 }); },
      emberPop() { noise(0.08, { freq: 3000, vol: 0.12 }); },
      veinChip() { noise(0.06, { freq: 500, q: 3, vol: 0.18 }); },
      latch() { tone(180, 0.25, { type: 'square', slide: 120, vol: 0.08 }); },
      chime() {
        [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, 1.4, 0.2, i * 0.05));
        noise(0.6, { freq: 4000, q: 0.5, vol: 0.12 });
      },
      playerDeath() {
        noise(0.9, { freq: 700, q: 0.4, vol: 0.35 });
        tone(440, 1.0, { type: 'sawtooth', slide: 50, vol: 0.12 });
      },
      levelClear() { [392, 494, 587, 784, 988].forEach((f, i) => bell(f, 0.6, 0.16, i * 0.09)); },
      warp() { tone(120, 2.0, { type: 'sine', slide: 1600, vol: 0.12 }); },
      extraLife() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.12, delay: i * 0.08 })); },
      levelStart() { bell(330, 0.9, 0.12); bell(495, 0.9, 0.1, 0.12); },
      gameOver() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.12, delay: i * 0.25 })); },
      click() { tone(880, 0.05, { type: 'triangle', vol: 0.06 }); },
    };

    function startDrone() {
      if (!ctx || drone) return;
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const g = ctx.createGain();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.value = 55;
      o2.frequency.value = 82.6;
      lfo.frequency.value = 0.15;
      lfoGain.gain.value = 0.015;
      g.gain.value = 0.03;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      o1.connect(g);
      o2.connect(g);
      g.connect(master);
      o1.start();
      o2.start();
      lfo.start();
      drone = { o1, o2, lfo, g };
    }

    function stopDrone() {
      if (!drone) return;
      try { drone.o1.stop(); drone.o2.stop(); drone.lfo.stop(); } catch (e) { /* already stopped */ }
      drone = null;
    }

    return {
      ensure,
      play(name, arg) { if (sounds[name]) sounds[name](arg); },
      startDrone,
      stopDrone,
      setDroneLevel(level) {
        if (drone) drone.o2.frequency.value = 82.6 * Math.pow(1.0595, (level - 1) % 7);
      },
      isMuted() { return muted; },
      setMuted(m) {
        muted = !!m;
        if (master) master.gain.value = muted ? 0 : 0.5;
      },
      toggleMute() { this.setMuted(!muted); return muted; },
    };
  }

  GW.audio = { createAudio };
  if (typeof module === 'object' && module.exports) module.exports = GW.audio;
})(typeof globalThis !== 'undefined' ? globalThis : this);
