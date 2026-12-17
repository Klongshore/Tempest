/* Geode Warden - drawing with the 2D canvas. Reads the game state and never changes it. */
(function (root) {
  'use strict';
  const GW = root.GW || (root.GW = {});
  const gameLib = GW.game || (typeof require === 'function' ? require('./game.js') : null);

  const COLORS = {
    mote: '#ffcf6b',
    skitter: '#7dff7a',
    geodite: '#d07bff',
    rootworm: '#ff7a4d',
    spark: '#5ff2ff',
    prism: '#ffffff',
    ember: '#ff9b3d',
    vein: '#ff6a3d',
    player: '#fff6c9',
    playerEdge: '#ffcf4d',
    shot: '#fffbe6',
  };

  function createRenderer(canvas) {
    const ctx = canvas.getContext('2d');
    let width = 1;
    let height = 1;
    let dpr = 1;
    let particles = [];
    let flash = 0;
    let flashColor = '#ffffff';
    let shake = 0;
    let banner = null;
    let glints = [];
    let t = 0;

    function resize(w, h, ratio) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      dpr = ratio || 1;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      glints = [];
      for (let i = 0; i < 70; i++) {
        glints.push({ x: Math.random(), y: Math.random(), s: Math.random() * 1.6 + 0.4, p: Math.random() * 6 });
      }
    }

    function frame(state, zoom) {
      const R = Math.min(width * 0.47, height * 0.41);
      const cx = width / 2;
      const cy = height * 0.53;
      const well = state.well;
      const vx = well.vanish[0];
      const vy = well.vanish[1];
      const zf = zoom || 1;
      return {
        R,
        toScreen(p) {
          return [cx + (vx + (p[0] - vx) * zf) * R, cy + (vy + (p[1] - vy) * zf) * R];
        },
        fromScreen(x, y) {
          return [(x - cx) / R, (y - cy) / R];
        },
      };
    }

    // Normalized pointer coordinates for input handling.
    function pointerToWell(state, x, y) {
      return frame(state, 1).fromScreen(x, y);
    }

    function laneGeom(well, f, lane, z) {
      const [a, b] = well.laneEnds(lane, z);
      const A = f.toScreen(a);
      const B = f.toScreen(b);
      return {
        A, B,
        mid: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2],
        width: Math.hypot(B[0] - A[0], B[1] - A[1]),
        angle: Math.atan2(B[1] - A[1], B[0] - A[0]),
      };
    }

    function handleEvents(events, state) {
      const f = frame(state, 1);
      for (const ev of events) {
        switch (ev.type) {
          case 'explode': {
            const g = laneGeom(state.well, f, ev.lane, Math.min(1, ev.z));
            burst(g.mid, COLORS[ev.enemy] || '#fff', 14, g.width * 0.06 + 2);
            break;
          }
          case 'emberPop':
          case 'veinChip':
          case 'deflect': {
            const g = laneGeom(state.well, f, ev.lane, Math.min(1, ev.z));
            const col = ev.type === 'deflect' ? '#ffffff' : ev.type === 'veinChip' ? COLORS.vein : COLORS.ember;
            burst(g.mid, col, 6, g.width * 0.04 + 1.5);
            break;
          }
          case 'playerDeath': {
            const g = laneGeom(state.well, f, ev.lane, 1);
            burst(g.mid, COLORS.player, 40, g.width * 0.12 + 3);
            burst(g.mid, COLORS.playerEdge, 30, g.width * 0.08 + 2);
            flash = 0.5; flashColor = '#ff4040'; shake = 0.5;
            break;
          }
          case 'chime':
            flash = 0.7; flashColor = state.config.palette.core; shake = 0.25;
            break;
          case 'levelClear':
            banner = { text: 'Geode cleared', sub: `Bonus ${ev.bonus.toLocaleString('en-US')}`, time: 2.2 };
            break;
          case 'levelStart':
            banner = { text: `Geode ${ev.level}`, sub: ev.name, time: 1.8 };
            break;
          case 'extraLife':
            banner = { text: 'Extra warden!', sub: '', time: 1.4 };
            break;
          case 'respawn':
            banner = { text: 'Ready', sub: '', time: 1.4 };
            break;
          default:
            break;
        }
      }
    }

    function burst(pos, color, count, speed) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random()) * 60;
        particles.push({
          x: pos[0], y: pos[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.5 + Math.random() * 0.6, max: 1.1, color,
          size: 2 + Math.random() * 3, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
        });
      }
      if (particles.length > 600) particles = particles.slice(-600);
    }

    // ---- shapes ----

    function glowLine(points, color, w, closed, alpha) {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      if (closed) ctx.closePath();
      ctx.strokeStyle = color;
      ctx.globalAlpha = (alpha == null ? 1 : alpha) * 0.25;
      ctx.lineWidth = w * 4;
      ctx.stroke();
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.lineWidth = w;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function poly(points, fill, stroke, lw) {
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
    }

    function rotPts(cx, cy, angle, pts) {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      return pts.map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
    }

    function drawBackground(state) {
      const pal = state.config.palette;
      const g = ctx.createRadialGradient(width / 2, height * 0.5, 0, width / 2, height * 0.5, Math.max(width, height) * 0.75);
      g.addColorStop(0, pal.fillB);
      g.addColorStop(1, pal.bg);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
      for (const s of glints) {
        const a = 0.25 + 0.25 * Math.sin(t * 1.5 + s.p);
        ctx.globalAlpha = a;
        ctx.fillStyle = pal.rim;
        const x = s.x * width;
        const y = s.y * height;
        poly([[x, y - s.s * 2], [x + s.s, y], [x, y + s.s * 2], [x - s.s, y]], pal.rim);
      }
      ctx.globalAlpha = 1;
    }

    function drawWell(state, f, alpha) {
      const well = state.well;
      const pal = state.config.palette;
      const n = well.laneCount;
      const playerLane = state.mode === 'gameOver' ? -1 : state.player.lane;
      ctx.globalAlpha = alpha;
      for (let i = 0; i < n; i++) {
        const near = laneGeom(well, f, i, 1);
        const far = laneGeom(well, f, i, 0);
        const grad = ctx.createLinearGradient(near.mid[0], near.mid[1], far.mid[0], far.mid[1]);
        const lit = i === playerLane && (state.mode === 'playing' || state.mode === 'ready');
        grad.addColorStop(0, lit ? pal.edge : (i % 2 ? pal.fillA : pal.fillB));
        grad.addColorStop(1, pal.core);
        ctx.globalAlpha = alpha * (lit ? 0.55 : 0.38);
        poly([near.A, near.B, far.B, far.A], grad);
      }
      ctx.globalAlpha = alpha;
      // Facet edges running down into the core.
      const edgeCount = well.closed ? n : n + 1;
      for (let i = 0; i < edgeCount; i++) {
        const p = well.points[i];
        glowLine([f.toScreen(well.project(p, 1)), f.toScreen(well.project(p, 0))], pal.edge, 1.2, false, alpha * 0.8);
      }
      // Depth rings.
      for (const z of [0.25, 0.55, 0.8]) {
        const ring = well.points.map((p) => f.toScreen(well.project(p, z)));
        glowLine(ring, pal.edge, 0.8, well.closed, alpha * 0.25);
      }
      const rim = well.points.map((p) => f.toScreen(well.project(p, 1)));
      const core = well.points.map((p) => f.toScreen(well.project(p, 0)));
      glowLine(core, pal.core, 1.5, well.closed, alpha * 0.9);
      glowLine(rim, pal.rim, 2.2, well.closed, alpha);
      ctx.globalAlpha = 1;
    }

    function drawVeins(state, f) {
      const well = state.well;
      state.veins.forEach((len, lane) => {
        if (len <= 0) return;
        const pts = [];
        const steps = Math.max(3, Math.ceil(len * 14));
        for (let k = 0; k <= steps; k++) {
          const z = (len * k) / steps;
          const g = laneGeom(well, f, lane, z);
          const off = (k % 2 ? 1 : -1) * g.width * 0.12 * (k === 0 || k === steps ? 0 : 1);
          const nx = -Math.sin(g.angle + Math.PI / 2);
          pts.push([g.mid[0] + Math.cos(g.angle) * off, g.mid[1] + Math.sin(g.angle) * off + nx * 0]);
        }
        glowLine(pts, COLORS.vein, 2, false, 0.9);
        const tip = pts[pts.length - 1];
        poly(rotPts(tip[0], tip[1], t * 3, [[0, -3], [3, 0], [0, 3], [-3, 0]]), '#ffd2b0');
      });
    }

    function drawEnemy(state, f, e) {
      const g = laneGeom(state.well, f, e.lane, Math.min(1, e.z));
      const s = Math.max(3, g.width * 0.42);
      const [x, y] = g.mid;
      const a = g.angle;
      const col = COLORS[e.type];
      const pulse = e.latched ? 0.75 + 0.25 * Math.sin(t * 14) : 1;
      ctx.globalAlpha = pulse;
      switch (e.type) {
        case 'mote': {
          const pts = rotPts(x, y, a + t * 2, [[0, -s * 0.6], [s * 0.45, 0], [0, s * 0.6], [-s * 0.45, 0]]);
          ctx.globalAlpha = 0.25 * pulse;
          poly(rotPts(x, y, a, [[0, -s * 0.9], [s * 0.7, 0], [0, s * 0.9], [-s * 0.7, 0]]), col);
          ctx.globalAlpha = pulse;
          poly(pts, col, '#fff3c4', 1.2);
          break;
        }
        case 'skitter': {
          const legs = [];
          const wig = Math.sin(t * 20 + e.id) * 0.2;
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + wig;
            legs.push([Math.cos(ang) * s * 0.7, Math.sin(ang) * s * 0.7]);
            legs.push([Math.cos(ang + 0.52) * s * 0.25, Math.sin(ang + 0.52) * s * 0.25]);
          }
          poly(rotPts(x, y, a, legs), 'rgba(40,120,40,0.6)', col, 1.6);
          break;
        }
        case 'geodite': {
          const hex = (r, ox, oy) => {
            const pts = [];
            for (let k = 0; k < 6; k++) pts.push([ox + Math.cos(k * Math.PI / 3) * r, oy + Math.sin(k * Math.PI / 3) * r]);
            return pts;
          };
          poly(rotPts(x, y, a, hex(s * 0.42, -s * 0.28, s * 0.12)), 'rgba(90,30,140,0.85)', col, 1.4);
          poly(rotPts(x, y, a, hex(s * 0.42, s * 0.28, s * 0.12)), 'rgba(90,30,140,0.85)', col, 1.4);
          poly(rotPts(x, y, a, hex(s * 0.5, 0, -s * 0.2)), 'rgba(120,50,180,0.9)', '#f3d6ff', 1.6);
          break;
        }
        case 'rootworm': {
          const segs = [];
          for (let k = 0; k < 4; k++) {
            const off = (k - 1.5) * s * 0.32;
            const wob = Math.sin(t * 8 + k + e.id) * s * 0.12;
            segs.push([x + Math.cos(a) * off - Math.sin(a) * wob, y + Math.sin(a) * off + Math.cos(a) * wob]);
          }
          segs.forEach((p, k) => {
            ctx.beginPath();
            ctx.arc(p[0], p[1], s * (0.22 - k * 0.02), 0, Math.PI * 2);
            ctx.fillStyle = k === 0 ? '#ffb38a' : col;
            ctx.fill();
          });
          break;
        }
        case 'spark': {
          const spin = t * 6 + e.id;
          poly(rotPts(x, y, spin, [[0, -s * 0.55], [s * 0.18, 0], [0, s * 0.55], [-s * 0.18, 0]]), col);
          poly(rotPts(x, y, spin + Math.PI / 2, [[0, -s * 0.55], [s * 0.18, 0], [0, s * 0.55], [-s * 0.18, 0]]), col);
          ctx.beginPath();
          ctx.arc(x, y, s * 0.14, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          break;
        }
        case 'prism': {
          const shim = gameLib.isShimmering(e);
          const tri = rotPts(x, y, t * 2.5 + e.id, [[0, -s * 0.62], [s * 0.54, s * 0.31], [-s * 0.54, s * 0.31]]);
          if (shim) {
            const hues = ['#ff5d6c', '#ffd35c', '#5cffa1', '#6fa8ff', '#c79bff'];
            ctx.globalAlpha = 0.35 * pulse;
            poly(rotPts(x, y, -t * 3, [[0, -s * 0.9], [s * 0.8, s * 0.45], [-s * 0.8, s * 0.45]]), hues[Math.floor(t * 10) % hues.length]);
            ctx.globalAlpha = pulse;
            poly(tri, '#ffffff', '#ffffff', 2);
          } else {
            poly(tri, 'rgba(255,255,255,0.15)', '#e8f1ff', 1.6);
          }
          break;
        }
        default:
          break;
      }
      ctx.globalAlpha = 1;
    }

    function drawPlayer(state, f, zOverride) {
      const well = state.well;
      const z = zOverride == null ? 1 : zOverride;
      const lane = state.player.lane;
      const g = laneGeom(well, f, lane, z);
      const inner = laneGeom(well, f, lane, Math.max(0, z - 0.1));
      // Outward direction: away from the core.
      const ox = g.mid[0] - inner.mid[0];
      const oy = g.mid[1] - inner.mid[1];
      const ol = Math.hypot(ox, oy) || 1;
      const out = [(ox / ol) * g.width * 0.32, (oy / ol) * g.width * 0.32];
      const apex = [g.mid[0] + out[0], g.mid[1] + out[1]];
      const body = [g.A, apex, g.B, inner.mid];
      ctx.globalAlpha = 0.3;
      poly(body, COLORS.playerEdge);
      ctx.globalAlpha = 1;
      poly(body, 'rgba(255,220,120,0.35)', COLORS.player, 2);
      // Two prongs that ring when it fires.
      const prong = (P) => [P[0] + out[0] * 0.6 + (inner.mid[0] - P[0]) * 0.15, P[1] + out[1] * 0.6 + (inner.mid[1] - P[1]) * 0.15];
      glowLine([g.A, prong(g.A)], COLORS.playerEdge, 2);
      glowLine([g.B, prong(g.B)], COLORS.playerEdge, 2);
      ctx.beginPath();
      ctx.arc(g.mid[0] + out[0] * 0.3, g.mid[1] + out[1] * 0.3, Math.max(2, g.width * 0.08), 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    function drawShots(state, f) {
      for (const s of state.shots) {
        const g = laneGeom(state.well, f, s.lane, Math.max(0, s.z));
        const r = Math.max(1.5, g.width * 0.16);
        ctx.save();
        ctx.translate(g.mid[0], g.mid[1]);
        ctx.rotate(g.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.55, 0, 0, Math.PI * 2);
        ctx.strokeStyle = COLORS.shot;
        ctx.lineWidth = Math.max(1, r * 0.35);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawEmbers(state, f) {
      for (const em of state.embers) {
        const g = laneGeom(state.well, f, em.lane, Math.min(1, em.z));
        const r = Math.max(2, g.width * 0.14);
        const flick = 0.7 + 0.3 * Math.sin(t * 40 + em.z * 50);
        poly(rotPts(g.mid[0], g.mid[1], t * 9, [[0, -r], [r * 0.3, -r * 0.3], [r, 0], [r * 0.3, r * 0.3], [0, r], [-r * 0.3, r * 0.3], [-r, 0], [-r * 0.3, -r * 0.3]]),
          `rgba(255,${Math.floor(140 * flick)},60,0.95)`);
      }
    }

    function drawParticles(dt) {
      const keep = [];
      for (const p of particles) {
        p.life -= dt;
        if (p.life <= 0) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.rot += p.vr * dt;
        ctx.globalAlpha = Math.min(1, p.life / 0.4);
        poly(rotPts(p.x, p.y, p.rot, [[0, -p.size], [p.size * 0.5, p.size * 0.6], [-p.size * 0.5, p.size * 0.6]]), p.color);
        keep.push(p);
      }
      ctx.globalAlpha = 1;
      particles = keep;
    }

    function drawHud(state, best) {
      const fs = Math.max(13, Math.min(22, height * 0.032));
      const pal = state.config.palette;
      ctx.font = `700 ${fs}px "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(state.score.toLocaleString('en-US'), 14, 12);
      ctx.textAlign = 'center';
      ctx.fillStyle = pal.rim;
      ctx.fillText(`Best ${Math.max(best || 0, state.score).toLocaleString('en-US')}`, width / 2, 12);
      ctx.textAlign = 'left';
      ctx.font = `600 ${fs * 0.8}px "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.fillStyle = pal.core;
      ctx.fillText(`Geode ${state.level}  ${state.config.name}`, 14, 14 + fs * 1.2);

      // Lives and chime at the bottom left.
      const y = height - fs * 1.6;
      for (let i = 0; i < Math.min(state.lives, 8); i++) {
        const x = 18 + i * fs * 1.3;
        poly([[x - fs * 0.45, y], [x, y - fs * 0.55], [x + fs * 0.45, y], [x, y + fs * 0.25]], 'rgba(255,220,120,0.5)', COLORS.player, 1.5);
      }
      if (state.lives > 8) {
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`x${state.lives}`, 18 + 8 * fs * 1.3, y - fs * 0.4);
      }
      ctx.fillStyle = state.chimes > 0 ? pal.core : 'rgba(255,255,255,0.3)';
      ctx.fillText(state.chimes > 0 ? 'Chime ready' : 'Chime used', 14, y + fs * 0.5);
    }

    function drawBanner(dt) {
      if (!banner) return;
      banner.time -= dt;
      if (banner.time <= 0) { banner = null; return; }
      const fs = Math.max(22, Math.min(48, height * 0.065));
      ctx.globalAlpha = Math.min(1, banner.time / 0.4);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${fs}px "Trebuchet MS", "Segoe UI", sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(banner.text, width / 2, height * 0.2);
      if (banner.sub) {
        ctx.font = `600 ${fs * 0.55}px "Trebuchet MS", "Segoe UI", sans-serif`;
        ctx.fillStyle = '#ffe9a8';
        ctx.fillText(banner.sub, width / 2, height * 0.2 + fs * 0.9);
      }
      ctx.globalAlpha = 1;
    }

    function draw(state, dt, opts) {
      const o = opts || {};
      t += o.paused ? 0 : dt;
      const step = o.paused ? 0 : dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * shake * 16, (Math.random() - 0.5) * shake * 16);
        shake = Math.max(0, shake - step);
      }
      drawBackground(state);
      let zoom = 1;
      let alpha = 1;
      let playerZ = 1;
      if (state.mode === 'warp') {
        const p = 1 - Math.max(0, state.timer) / gameLib.C.WARP_TIME;
        zoom = 1 + p * p * 5;
        alpha = Math.max(0, 1 - p * 1.1);
        playerZ = Math.max(0, 1 - p * 1.2);
      }
      const f = frame(state, zoom);
      drawWell(state, f, alpha);
      if (state.mode !== 'title') {
        drawVeins(state, f);
        const sorted = state.enemies.slice().sort((a, b) => a.z - b.z);
        for (const e of sorted) drawEnemy(state, f, e);
        drawEmbers(state, f);
        drawShots(state, f);
        if (state.mode === 'playing' || state.mode === 'ready' || state.mode === 'warp') {
          if (state.mode !== 'ready' || Math.floor(t * 8) % 2 === 0 || state.timer < 0.8) drawPlayer(state, f, playerZ);
        }
      }
      drawParticles(step);
      ctx.restore();
      if (flash > 0) {
        ctx.globalAlpha = Math.min(0.6, flash);
        ctx.fillStyle = flashColor;
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1;
        flash = Math.max(0, flash - step * 1.5);
      }
      if (state.mode !== 'title') {
        drawHud(state, o.best);
        drawBanner(step);
      }
    }

    return { resize, draw, handleEvents, pointerToWell, particleCount: () => particles.length };
  }

  GW.render = { createRenderer, COLORS };
  if (typeof module === 'object' && module.exports) module.exports = GW.render;
})(typeof globalThis !== 'undefined' ? globalThis : this);
