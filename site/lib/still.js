// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Does the robot still go anywhere? The page may only let time stand still once it does not: on ice a robot can slide on for a long time without a command, or after it fell.

export const LIE = 8, MOST = 60, SLIDES = .01, DRIFTS = .03; // seconds after a fall that are always played, and at most. m/s over the last second that still count as sliding: for a robot that lies there, and for one that stands and creeps a little on soft tyres
/** The speed of the trunk over the last whole second of simulated time. */
export class Pace {
  constructor() { this.clear(); }
  clear() { this.t = null; this.v = 0; }
  see(t, p) { if (this.t == null || t < this.t) { this.t = t; this.p = [p[0], p[1], p[2]]; return; } if (t - this.t < 1) return; this.v = Math.hypot(p[0] - this.p[0], p[1] - this.p[1], p[2] - this.p[2]) / (t - this.t); this.t = t; this.p = [p[0], p[1], p[2]]; }
}
const off = (g, x, y) => x < g.x0 || y < g.y0 || x > g.x0 + g.nx * g.cell || y > g.y0 + g.ny * g.cell;
/** One step after a fall. True while there is still something to see: the robot moves, for LIE seconds in any case and for MOST at the longest, as long as it is on the ground of this map. */
export function rolling(sim, step) {
  const { d, dt, g } = sim, L = sim.rest ||= { n: 0, quiet: 0, pace: new Pace(), over: false }; if (L.over) return false; step(); L.n++; L.quiet = d.qvel.every(v => Math.abs(v) < .02) ? L.quiet + 1 : 0; L.pace.see(L.n * dt, d.qpos); const t = L.n * dt;
  L.over = L.quiet * dt > .5 || !Number.isFinite(d.qpos[2]) || t >= MOST || off(g, d.qpos[0], d.qpos[1]) || (t >= LIE && L.pace.v < SLIDES); return !L.over;
}
