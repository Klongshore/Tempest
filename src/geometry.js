/* Geode Warden - well shapes, lanes and the depth projection.
 * Coordinates are normalized: roughly -1..1 with y pointing down.
 * z runs from 0 (the far, glowing core of the geode) to 1 (the rim where the warden stands).
 */
(function (root) {
  'use strict';
  const GW = root.GW || (root.GW = {});

  const TAU = Math.PI * 2;

  // Resample a polyline so that its points are evenly spaced along its length.
  function resample(points, count, closed) {
    const pts = closed ? points.concat([points[0]]) : points.slice();
    const segLen = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      segLen.push(d);
      total += d;
    }
    const out = [];
    const steps = closed ? count : count - 1;
    for (let k = 0; k < count; k++) {
      let target = (total * k) / steps;
      let i = 0;
      while (i < segLen.length - 1 && target > segLen[i]) {
        target -= segLen[i];
        i++;
      }
      const t = segLen[i] === 0 ? 0 : Math.min(1, target / segLen[i]);
      out.push([
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t,
      ]);
    }
    return out;
  }

  // A closed curve given by radius as a function of angle. Points are listed with the
  // angle decreasing, so a lower lane index sits to the left when the warden is at the bottom.
  function polar(radiusFn, scaleX, scaleY) {
    const dense = [];
    const n = 720;
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 - (i / n) * TAU; // start at the bottom of the screen
      const r = radiusFn(a);
      dense.push([Math.cos(a) * r * (scaleX || 1), Math.sin(a) * r * (scaleY || 1)]);
    }
    return dense;
  }

  function polygon(corners, rotation) {
    const dense = [];
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      for (let s = 0; s < 60; s++) {
        const t = s / 60;
        dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    if (rotation) {
      const c = Math.cos(rotation);
      const s = Math.sin(rotation);
      return dense.map(([x, y]) => [x * c - y * s, x * s + y * c]);
    }
    return dense;
  }

  function regular(sides, radius, rotation) {
    const corners = [];
    for (let i = 0; i < sides; i++) {
      const a = rotation - (i / sides) * TAU;
      corners.push([Math.cos(a) * radius, Math.sin(a) * radius]);
    }
    return polygon(corners, 0);
  }

  // Start a closed loop at the point nearest the bottom centre of the screen.
  function rotateToBottom(points) {
    let best = 0;
    let bestScore = -Infinity;
    points.forEach((p, i) => {
      const score = p[1] - Math.abs(p[0]) * 0.5;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    return points.slice(best).concat(points.slice(0, best));
  }

  // The ten geodes. Each has its own outline; open ones are shelves seen from above.
  const SHAPE_DEFS = [
    {
      name: 'Amethyst Hollow', closed: true, lanes: 16, vanish: [0, -0.04], far: 0.16,
      outline: () => polar(() => 0.9, 1.04, 0.92),
    },
    {
      name: 'Citrine Bloom', closed: true, lanes: 20, vanish: [0, -0.02], far: 0.16,
      outline: () => polar((a) => 0.74 + 0.2 * Math.cos(5 * (a - Math.PI / 2)), 1.05, 1),
    },
    {
      name: 'Emerald Step', closed: true, lanes: 16, vanish: [0, -0.04], far: 0.15,
      outline: () => polygon([
        [-0.55, 0.82], [-0.95, 0.42], [-0.95, -0.42], [-0.55, -0.82],
        [0.55, -0.82], [0.95, -0.42], [0.95, 0.42], [0.55, 0.82],
      ].reverse()),
    },
    {
      name: 'Opal Crescent', closed: false, lanes: 15, vanish: [0, -0.55], far: 0.1,
      outline: () => {
        const pts = [];
        for (let i = 0; i <= 200; i++) {
          const a = Math.PI * (0.92 - (i / 200) * 0.84); // from lower left to lower right
          pts.push([Math.cos(a) * 1.05, Math.sin(a) * 0.95 - 0.12]);
        }
        return pts;
      },
    },
    {
      name: 'Sapphire Hex', closed: true, lanes: 18, vanish: [0, -0.03], far: 0.15,
      outline: () => regular(6, 0.98, Math.PI / 2),
    },
    {
      name: 'Garnet Trefoil', closed: true, lanes: 18, vanish: [0, 0.02], far: 0.17,
      outline: () => polar((a) => 0.7 + 0.24 * Math.cos(3 * (a - Math.PI / 2)), 1.08, 1),
    },
    {
      name: 'Jade Ripple', closed: false, lanes: 14, vanish: [0, -0.6], far: 0.1,
      outline: () => {
        const pts = [];
        for (let i = 0; i <= 200; i++) {
          const x = -1 + (i / 200) * 2;
          pts.push([x * 1.02, 0.62 + Math.sin(x * Math.PI * 1.5) * 0.16]);
        }
        return pts;
      },
    },
    {
      name: 'Topaz Teardrop', closed: true, lanes: 16, vanish: [0, 0.08], far: 0.16,
      outline: () => polar((a) => {
        const t = (a - Math.PI / 2); // 0 at the bottom
        return 0.62 + 0.3 * Math.pow((1 - Math.cos(t)) / 2, 2.2);
      }, 1.1, 1.05),
    },
    {
      name: 'Quartz Saw', closed: false, lanes: 16, vanish: [0, -0.62], far: 0.1,
      outline: () => {
        const pts = [];
        const teeth = 4;
        for (let i = 0; i <= 400; i++) {
          const x = -1 + (i / 400) * 2;
          const phase = ((x + 1) / 2) * teeth % 1;
          const y = 0.46 + phase * 0.36;
          pts.push([x * 1.02, y]);
        }
        return pts;
      },
    },
    {
      name: 'Obsidian Rose', closed: true, lanes: 21, vanish: [0, -0.02], far: 0.15,
      outline: () => polar((a) => 0.8 + 0.13 * Math.cos(7 * (a - Math.PI / 2)), 1.04, 0.96),
    },
  ];

  function buildWell(index) {
    const def = SHAPE_DEFS[((index % SHAPE_DEFS.length) + SHAPE_DEFS.length) % SHAPE_DEFS.length];
    let dense = def.outline();
    let points;
    if (def.closed) {
      points = rotateToBottom(resample(dense, def.lanes * 4, true));
      points = resample(points, def.lanes, true);
      // Shift by half a lane so a lane (not a corner) sits at the bottom.
      const shifted = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        shifted.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      }
      points = rotateToBottom(shifted);
    } else {
      points = resample(dense, def.lanes + 1, false);
    }
    return new Well(def, points);
  }

  function Well(def, points) {
    this.name = def.name;
    this.closed = def.closed;
    this.points = points;
    this.laneCount = def.closed ? points.length : points.length - 1;
    this.vanish = def.vanish;
    this.far = def.far;
    this.k = 1 / def.far - 1;
  }

  Well.prototype.wrap = function (lane) {
    if (this.closed) return ((lane % this.laneCount) + this.laneCount) % this.laneCount;
    return Math.max(0, Math.min(this.laneCount - 1, lane));
  };

  // Neighbouring lane in a direction, or null at the end of an open shelf.
  Well.prototype.neighbor = function (lane, dir) {
    const next = lane + dir;
    if (this.closed) return this.wrap(next);
    if (next < 0 || next >= this.laneCount) return null;
    return next;
  };

  // Signed number of lane steps from a to b along the shortest path.
  Well.prototype.stepsBetween = function (a, b) {
    let d = b - a;
    if (this.closed) {
      const n = this.laneCount;
      d = ((d % n) + n) % n;
      if (d > n / 2) d -= n;
    }
    return d;
  };

  Well.prototype.startLane = function () {
    if (!this.closed) return Math.floor(this.laneCount / 2);
    // The lane whose middle is lowest on the screen.
    let best = 0;
    let bestY = -Infinity;
    for (let i = 0; i < this.laneCount; i++) {
      const m = this.laneMid(i, 1);
      if (m[1] > bestY) { bestY = m[1]; best = i; }
    }
    return best;
  };

  Well.prototype.scaleAt = function (z) {
    return 1 / (1 + this.k * (1 - z));
  };

  Well.prototype.project = function (p, z) {
    const s = this.scaleAt(z);
    return [this.vanish[0] + (p[0] - this.vanish[0]) * s, this.vanish[1] + (p[1] - this.vanish[1]) * s];
  };

  Well.prototype.laneEnds = function (lane, z) {
    const a = this.points[lane];
    const b = this.points[this.closed ? (lane + 1) % this.points.length : lane + 1];
    return [this.project(a, z), this.project(b, z)];
  };

  Well.prototype.laneMid = function (lane, z) {
    const [a, b] = this.laneEnds(lane, z);
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };

  Well.prototype.laneWidth = function (lane, z) {
    const [a, b] = this.laneEnds(lane, z);
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  };

  // Which lane a pointer at (x, y) in normalized coordinates points to.
  Well.prototype.laneAtPoint = function (x, y) {
    let best = 0;
    let bestScore = Infinity;
    if (this.closed) {
      const pa = Math.atan2(y - this.vanish[1], x - this.vanish[0]);
      for (let i = 0; i < this.laneCount; i++) {
        const m = this.laneMid(i, 1);
        const la = Math.atan2(m[1] - this.vanish[1], m[0] - this.vanish[0]);
        let d = Math.abs(pa - la);
        if (d > Math.PI) d = TAU - d;
        if (d < bestScore) { bestScore = d; best = i; }
      }
    } else {
      for (let i = 0; i < this.laneCount; i++) {
        const m = this.laneMid(i, 1);
        const d = Math.abs(m[0] - x) + Math.abs(m[1] - y) * 0.25;
        if (d < bestScore) { bestScore = d; best = i; }
      }
    }
    return best;
  };

  GW.geometry = {
    SHAPE_COUNT: SHAPE_DEFS.length,
    shapeNames: SHAPE_DEFS.map((d) => d.name),
    buildWell,
    resample,
  };
  if (typeof module === 'object' && module.exports) module.exports = GW.geometry;
})(typeof globalThis !== 'undefined' ? globalThis : this);
