// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Blocks for a robot that has no sensor and no policy yet: an MPU-6050, the lean worked out from it, a rule that keeps the robot up, and the gait they act on.
// Everything here also runs on a small board: sketch.js writes the same sums as C++. Keep the two alike, test/blocks.mjs holds them against each other.
import { fkLeg, jacLeg, rot, tr } from './robot.js'; import { SENSORS, Rnd } from './sensors.js';
const clip = (v, a) => Math.max(-a, Math.min(a, v)), smooth = x => x * x * (3 - 2 * x), G = 9.81;

/** The angles that put a foot at a place. Always three rounds, so that the page and the board never stop at different ones. */
export function solve(g, want, q0) {
  const q = q0.slice(), c = (v, a, b) => Math.max(a, Math.min(b, v));
  for (let n = 0; n < 3; n++) {
    const p = fkLeg(g, q), C = jacLeg(g, q), e = want.map((v, i) => v - p[i]), A = [0, 0, 0, 0, 0, 0, 0, 0, 0], lam = 1e-4 * g.reach * g.reach + 1e-7; for (const v of C) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[3 * i + j] += v[i] * v[j]; A[0] += lam; A[4] += lam; A[8] += lam;
    const d = A[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * A[7] - A[4] * A[6]), y = [(e[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (e[1] * A[8] - A[5] * e[2]) + A[2] * (e[1] * A[7] - A[4] * e[2])) / d, (A[0] * (e[1] * A[8] - A[5] * e[2]) - e[0] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * e[2] - e[1] * A[6])) / d, (A[0] * (A[4] * e[2] - e[1] * A[7]) - A[1] * (A[3] * e[2] - e[1] * A[6]) + e[0] * (A[3] * A[7] - A[4] * A[6])) / d];
    C.forEach((v, k) => { q[k] = c(q[k] + c(v[0] * y[0] + v[1] * y[1] + v[2] * y[2], -.4, .4), g.js[k].lo, g.js[k].hi); });
  }
  return q;
}

/** The gait: seconds for one step cycle and height of a step, for a leg of 20 cm (longer legs are slower), and the share of the time a foot stands. */
export const GAIT = { T: .5, duty: .62, lift: .2 };
/** What can be set on the balance block: [lowest, highest]. kz: level the body by leg length. ks, ksd: put the next foot where the robot leans to, by angle and by speed. dead: swaying that is left alone, rad/s. shove: from this rate of sideways roll on it counts as a shove, rad/s. low, wide: crouch and spread during a shove, as a share of the standing height. tau: how long the gyro is trusted before the accelerometer corrects it, s. */
export const RANGE = { lean: [0, 1.2], kz: [0, 1], ks: [-.3, .9], ksd: [0, .3], dead: [.1, 3], shove: [.3, 4], low: [0, .12], wide: [0, .3], tau: [.4, 1.5] };
/** A lean that lasts longer than about this many seconds is a slope, not a fall: feet are placed against the rest only, or the robot would walk back down every hill. */
export const HILL = 2;
export const OFF = { on: 0, lean: 0, kz: 0, ks: 0, ksd: 0, dead: 0, shove: 1, low: 0, wide: 0, tau: .5, lim: .35 };
/** Where the sliders stand before anything was tuned, on geared motors. */
export const FIRST = { on: 1, lim: .35, lean: .8, kz: .1, ks: .6, ksd: .11, dead: 1, shove: 1, low: .05, wide: .1, tau: 1.1 };
/** And on hobby servos: found by tune() on a SpotMicro with DS3235 servos, rounded, then judged on 480 runs nothing was chosen on (five robots: three servos, 35 ms late, or as sold in shops). 219 of 240 shoves held, 95 with FIRST; 231 of 240 slopes, 239 with FIRST. A Go2 on geared motors climbs no slope with these. */
export const SERVO = { on: 1, lim: .35, lean: .65, kz: .22, ks: .24, ksd: .22, dead: 1.15, shove: .3, low: .1, wide: .23, tau: .5 };
export const first = servo => servo ? SERVO : FIRST;
/** Longer legs swing slower: times go with this, speeds too. */
export const pace = an => Math.sqrt(an.reach / .2);
/** The highest speeds this gait is asked for: forward, sideways (m/s), turning (rad/s). */
export const top = an => { const t = pace(an); return [.12 * t, .06 * t, .4 / t]; };

/** Why these blocks do not fit a robot, or '': 'wheels', 'biped' or 'legs' (not four of them), 'joints' (a leg without exactly three turning joints). */
export const misfit = an => an.kind === 'wheels' ? 'wheels' : an.kind === 'biped' ? 'biped' : an.kind !== 'quad' || an.legs.length !== 4 ? 'legs' : an.legs.some(g => g.js.length !== 3 || g.js.some(j => !['revolute', 'continuous'].includes(j.type))) ? 'joints' : '';

/** The numbers of a block out of a file, or null when they make no sense. */
export function readBlock(d) { const K = Object.keys(RANGE); return d && typeof d === 'object' && K.every(k => Number.isFinite(d[k]) && d[k] >= RANGE[k][0] && d[k] <= RANGE[k][1]) ? { on: d.on ? 1 : 0, lim: FIRST.lim, ...Object.fromEntries(K.map(k => [k, d[k]])) } : null; }

/** The gait and the balance block, 50 times a second. In: the command, and what the MPU says. Out: an angle for every joint. */
export class Walk {
  constructor(an, set, block = OFF, gait = GAIT) {
    this.L = an.reach; this.tm = pace(an); this.g = gait; this.b = block; this.set = set; this.h = set.height; this.dt = .02; this.legs = an.legs.map((g, i) => { const q0 = g.js.map(j => set.joints[j.i].stand); return { g, q0, home: fkLeg(g, q0), ph: i === 0 || i === 3 ? 0 : .5 }; }); this.zero = { roll: 0, pitch: 0, g: [0, 0, 0] }; this.start();
  }
  start() { this.t = 0; this.amp = 0; this.roll = this.pitch = 0; this.hill = [0, 0]; this.rate = [0, 0]; this.soft = [0, 0]; this.wild = 0; for (const l of this.legs) { l.q = l.q0.slice(); l.to = [0, 0]; } }
  /** The robot stands still on even ground: what the sensor says now is zero. A: [{ acc, gyro }] */
  calibrate(A) { const n = A.length, s = (k, i) => A.reduce((a, o) => a + o[k][i], 0) / n; this.zero = { g: [0, 1, 2].map(i => s('gyro', i)), roll: Math.atan2(s('acc', 1), s('acc', 2)), pitch: Math.atan2(-s('acc', 0), s('acc', 2)) }; }
  /** The lean, from the gyro for the moment and from the accelerometer in the long run. */
  feel(acc, gyro) {
    const { dt, b, zero: z } = this, gx = gyro[0] - z.g[0], gy = gyro[1] - z.g[1], ar = Math.atan2(acc[1], acc[2]) - z.roll, ap = Math.atan2(-acc[0], acc[2]) - z.pitch, a = b.tau * this.tm / (b.tau * this.tm + dt);
    this.roll = a * (this.roll + gx * dt) + (1 - a) * ar; this.pitch = a * (this.pitch + gy * dt) + (1 - a) * ap; this.rate = [gx, gy];
  }
  /** Where every foot should be, in the axes of the body. */
  feet(cmd) {
    const { g, dt, tm, L, b } = this, T = g.T * tm, on = Math.hypot(...cmd) > .01; this.amp = Math.max(0, Math.min(1, this.amp + (on ? 1 : -1) * dt / T)); this.t += dt / T; const Ts = g.duty * T;
    this.hill = this.hill.map((v, i) => v + dt / (HILL * tm + dt) * ((i ? this.pitch : this.roll) - v)); const f = 1 - Math.exp(-dt / (.03 * tm)); this.soft = this.soft.map((v, i) => v + f * (this.rate[i] - v)); const [wr, wp] = this.soft, ur = b.on ? clip(b.kz * this.roll, b.lim) : 0, up = b.on ? clip(b.kz * this.pitch, b.lim) : 0, sx = b.on ? clip(b.lean * this.hill[1], .4) * this.h : 0, sy = b.on ? -clip(b.lean * this.hill[0], .4) * this.h : 0, fall = (a, w) => b.on ? clip(b.ks * a + b.ksd * tm * w, .6) * this.h : 0, big = v => Math.sign(v) * Math.max(0, Math.abs(v) - b.dead / tm), dy = -fall(this.roll - this.hill[0], big(wr)), dx = fall(this.pitch - this.hill[1], big(wp)); this.wild = b.on ? Math.max(0, this.wild - dt / (.6 * tm), Math.min(1, Math.abs(wr) * tm / b.shove - 1)) : 0;
    return this.legs.map(l => {
      const H = l.home, ph = (this.t + l.ph) % 1, vx = cmd[0] - cmd[2] * H[1], vy = cmd[1] + cmd[2] * H[0], sw = ph >= g.duty, u = sw ? (ph - g.duty) / (1 - g.duty) : ph / g.duty, k = (sw ? smooth(u) - .5 : .5 - u) * Ts * this.amp;
      if (sw) { const m = Math.min(1, dt / Math.max(dt, (1 - ph) * T)); l.to = [l.to[0] + (dx - l.to[0]) * Math.min(1, 3 * m), l.to[1] + (dy - l.to[1]) * Math.min(1, 3 * m)]; } else l.to = l.to.map(v => v * (1 - dt / Ts)); // a foot in the air goes to the side the robot falls to, one on the ground gives the shift back slowly
      return [H[0] + vx * k + l.to[0] + sx, H[1] + vy * k + l.to[1] + sy + this.wild * b.wide * this.h * Math.sign(H[1]), H[2] + this.wild * b.low * this.h + (sw ? Math.sin(Math.PI * u) * g.lift * L * this.amp : 0) + ur * H[1] - up * H[0]];
    });
  }
  targets(cmd) { const out = this.set.joints.map(j => j.stand); this.feet(cmd).forEach((p, i) => { const l = this.legs[i]; l.q = solve(l.g, p, l.q); l.g.js.forEach((j, k) => { out[j.i] = l.q[k]; }); }); return out; }
}

/** Ways to put the MPU on: as it should be, not plugged in, turned by a quarter. */
export const WIRING = ['', 'unplugged', 'turned'];
/** One MPU-6050 with the errors its maker allows. Every seed is another chip. */
export class Mpu {
  constructor(seed, how = '') { const s = this.s = SENSORS.mpu; this.how = how; this.rnd = new Rnd(Math.imul(seed + 77, 2654435769)); for (let i = 0; i < 8; i++) this.rnd.u(); const r = () => 2 * this.rnd.u() - 1; this.a0 = s.acc0.map(v => v * r()); this.g0 = [0, 1, 2].map(() => s.gyro0 * r()); }
  read(acc, gyro) { const { s, rnd } = this; let a = acc, w = gyro; if (this.how === 'unplugged') { a = [0, 0, G]; w = [0, 0, 0]; } if (this.how === 'turned') { a = [a[1], -a[0], a[2]]; w = [w[1], -w[0], w[2]]; } return { acc: a.map((v, i) => v + this.a0[i] + s.acc * rnd.n()), gyro: w.map((v, i) => v + this.g0[i] + s.gyro * rnd.n()) }; }
}

/** The blocks as a controller for sim.use(). It knows the MPU and its own clock, nothing else: not the speed, not the joints, not the ground. saw: what the MPU said last. o: { block, how, seed, log } */
export class Blocks {
  static reads = ['base_ang_vel', 'projected_gravity', 'command'];
  constructor(an, set, o = {}) { this.hz = 50; this.most = top(an); this.walk = new Walk(an, set, o.block ?? OFF); this.mpu = new Mpu(o.seed ?? 1, o.how); this.log = o.log; const A = Array.from({ length: 100 }, () => this.mpu.read([0, 0, G], [0, 0, 0])); this.walk.calibrate(A); this.log?.push({ still: A }); this.reset(); }
  reset() { this.walk.start(); this.was = this.saw = null; this.prev = null; this.jerk = this.n = 0; }
  step(s, ask) {
    const cmd = ask.map((v, i) => clip(v, this.most[i])), V = rot(s.R, s.v), a = this.was ? V.map((v, i) => (v - this.was[i]) / .02 + (i === 2 ? G : 0)) : [0, 0, G]; this.was = V; const m = this.saw = this.mpu.read(rot(tr(s.R), a), s.w); this.walk.feel(m.acc, m.gyro); const out = this.walk.targets(cmd);
    if (this.prev) { this.jerk += out.reduce((t, v, i) => t + Math.abs(v - this.prev[i]), 0) / out.length / .02; this.n++; } this.prev = out; this.log?.push({ cmd, acc: m.acc, gyro: m.gyro, out }); return out;
  }
}
