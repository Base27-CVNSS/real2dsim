// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Does a block help this robot? The robot walks with it and without it, on the same runs: shoved from the side, and up a slope.
// A run counts when the robot stays up AND gets at least half as far as it normally does. A block that keeps a robot up by walking on the spot gains nothing here.
// The numbers are searched on one set of runs and judged once on others, or the search would grade its own work.
import { Sim } from './sim.js'; import { Rnd } from './sensors.js'; import { setup } from './robot.js'; import { Blocks, FIRST, RANGE, pace } from './blocks.js';

/** Runs of each kind. */
export const COUNT = { normal: 6, find: 8, push: 24, slope: 24, plain: 12 };
export const RULE = { p: .01, half: .5, walk: [.8, 1.25], jerk: 1.4, weak: .15, hot: .5 }; // weak: motors that pull with all they have for more than this share of the time are too weak for the robot. hot: a shop that sells the DS3235 says to stay below half the torque printed on it when it runs for long
const TIME = { push: 8, slope: 12 }, WAIT = .6, SPEED = .1;

/** An even floor for four metres, then a slope of so many degrees. */
export function plane(deg) {
  const nx = 400, ny = 160, cell = .05, x0 = -4, y0 = -4, z = new Float32Array(nx * ny), k = Math.tan(deg * Math.PI / 180); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = Math.max(0, x0 + (i + .5) * cell) * k; z[0] += .01; // a field of heights needs some difference in it
  return { id: 'plane', name: 'plane', mission: '-', nx, ny, cell, x0, y0, z, state: new Uint8Array(nx * ny).fill(2), boxes: [], walk: [[0, 0, 0, 0], [20, 14, 0, 0]] };
}

/** Where the runs happen, one robot and one set of motors. Scenes are built once and used again: MuJoCo starts from the same state every time. */
export class Field {
  constructor({ mj, rob, an, opt }) { this.mj = mj; this.rob = rob; this.an = an; this.opt = opt; this.set = setup(rob, an, opt); this.sims = new Map(); }
  sim(deg) { let s = this.sims.get(deg); if (!s) { if (this.sims.size > 2) { const [k, o] = this.sims.entries().next().value; o.free(); this.sims.delete(k); } s = new Sim(this.mj, plane(deg), this.rob, { an: this.an, setup: this.opt }); this.sims.set(deg, s); } return s; }
  free() { for (const s of this.sims.values()) s.free(); this.sims.clear(); }
  /** j: { task: 'push' | 'slope' | 'stand', seed, kick (m/s, for a leg of 20 cm), deg, block, how }. Gives { fell, t, way: how far it got as a share of what was asked, jerk: how fast the joints are told to move, rad/s, peak: the largest torque of any joint, N·m, full: the share of the time a joint pulls with all it has, load: the torque of the hardest working joint over the whole run (root mean square) as a share of its limit } */
  run(j) {
    if (j.task === 'stand') return this.stand(); const s = this.sim(j.task === 'slope' ? j.deg : 0), tm = pace(this.an), rnd = new Rnd(Math.imul(j.seed, 2654435769)); for (let i = 0; i < 8; i++) rnd.u(); s.use(false); s.place(0, 0, 0); const c = new Blocks(this.an, s.set, { block: j.block, how: j.how, seed: j.seed, log: j.log }); s.use(c); for (let i = 0; i < s.n; i++) s.d.qpos[7 + i] += .03 * (2 * rnd.u() - 1);
    const v = SPEED * tm * (.8 + .4 * rnd.u()), at = 2.5 + 2 * rnd.u(), side = rnd.u() < .5 ? -1 : 1, kick = j.kick ? j.kick * tm * (.8 + .4 * rnd.u()) : 0, T = TIME[j.task], F = s.d.xfrc_applied, J = s.set.joints, sq = new Float64Array(s.n); let peak = 0, full = 0, k = 0;
    while (s.t < T && !s.fallen) { s.cmd = s.t < WAIT ? [0, 0, 0] : [v, 0, 0]; const on = kick && s.t >= at && s.t < at + .1, yaw = Math.atan2(s.state.R[3], s.state.R[0]), f = on ? side * kick * s.set.mass / .1 : 0; F[6] = -Math.sin(yaw) * f; F[7] = Math.cos(yaw) * f; s.step(); const A = s.d.actuator_force, R = s.m.actuator_forcerange; k++; for (let i = 0; i < s.n; i++) { const a = A[i], b = Math.abs(a); sq[i] += a * a; if (b > peak) peak = b; if (b >= .99 * (a > 0 ? R[2 * i + 1] : -R[2 * i])) full++; } }
    F[6] = F[7] = 0; return { fell: s.fallen === 'fell' || s.fallen === 'unstable', t: s.t / T, way: s.d.qpos[0] / (v * (T - WAIT)), jerk: c.jerk / Math.max(1, c.n), peak, full: full / Math.max(1, k * s.n), load: Math.max(...J.map((q, i) => Math.sqrt(sq[i] / Math.max(1, k)) / q.tau)) };
  }
  /** What it takes just to stand: the hardest working joint after two seconds, N·m and as a share of its limit. Unlike the load of a walk this hardly depends on how stiff the servo is taken to be, and it grows with the weight. */
  stand() {
    const s = this.sim(0), J = s.set.joints, sq = new Float64Array(s.n); let k = 0; s.use(false); s.place(0, 0, 0); s.use(new Blocks(this.an, s.set, { seed: 1 })); s.cmd = [0, 0, 0]; while (s.t < 4 && !s.fallen) { s.step(); if (s.t > 2) { k++; for (let i = 0; i < s.n; i++) sq[i] += s.d.actuator_force[i] ** 2; } }
    const L = J.map((q, i) => ({ tau: Math.sqrt(sq[i] / Math.max(1, k)), of: q.tau })).reduce((a, b) => b.tau / b.of > a.tau / a.of ? b : a); return { fell: !!s.fallen, tau: L.tau, share: L.tau / L.of };
  }
  *job(j) { return this.run(j); }
}

/** Chance that the side with a good runs of n is no better than the side with b of m (Fisher, one sided). */
export function luck(a, n, b, m) { const L = [0]; for (let i = 1; i <= n + m; i++) L[i] = L[i - 1] + Math.log(i); const C = (n, k) => L[n] - L[k] - L[n - k], K = a + b; let p = 0; for (let x = Math.max(a, K - m); x <= Math.min(n, K); x++) p += Math.exp(C(n, x) + C(m, K - x) - C(n + m, K)); return Math.min(1, p); }
const mid = a => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; }, mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const good = (r, far) => !r.fell && r.way >= RULE.half * far, seeds = (from, n) => Array.from({ length: n }, (_, i) => from + i);
/** Runs that decide are never the ones that were searched on. */
const BASE = k => 20000 * k, FIND = 1, SEEK = 101, LAST = 1001, DUEL = 5001, JUDGE = 10001, HAND = 15001, GEN = [48, 24, 24, 18], KEEP = 6;

/** What the robot does with the gait alone, and how hard a shove and how steep a slope it takes to make that difficult: about a third to a half of the runs go well. ask(job) gives a promise of one run. */
export async function measure(ask, o = {}) {
  const at = BASE(o.round ?? 0) + FIND, all = L => Promise.all(L.map(ask)), [still, ...N] = await all([{ id: 0, task: 'stand' }, ...seeds(at, COUNT.normal).map(seed => ({ id: 0, task: 'push', seed }))]), fell = N.filter(r => r.fell).length, far = mid(N.map(r => r.way)); const full = mean(N.map(r => r.full || 0)); if (fell > 1 || far < .35) return { ok: false, fell, far, n: N.length, full, still };
  const rate = async (L, make, most) => { let last = L[0]; for (const v of L) { const R = await all(seeds(at + 20, COUNT.find).map(seed => make(v, seed))); last = v; if (R.filter(r => good(r, far)).length / R.length <= most) break; } return last; };
  const kick = await rate([.5, .7, .9, 1.1, 1.3, 1.6, 2, 2.5], (kick, seed) => ({ id: 0, task: 'push', kick, seed }), .4), deg = await rate([4, 6, 8, 10, 12, 15], (deg, seed) => ({ id: deg, task: 'slope', deg, seed }), .5);
  return { ok: true, far, jerk: mean(N.map(r => r.jerk)), kick, deg, full, still };
}

const work = R => ({ peak: Math.max(...R.map(r => r.peak || 0)), full: mean(R.map(r => r.full || 0)), load: mean(R.map(r => r.load || 0)) }); // how hard the motors had to work
/** The same runs with the block and without it. m: what measure() gave. Gives { off, on: { push, slope, plain, peak, full, load }, n, p, kind } */
export async function compare(ask, m, block, o = {}) {
  const at = BASE(o.round ?? 0) + (o.hand ? HAND : JUDGE), jobs = [], out = {}; for (const arm of ['off', 'on']) for (const task of ['push', 'slope', 'plain']) for (const seed of seeds(at, COUNT[task])) jobs.push({ arm, kind: task, j: { id: task === 'slope' ? m.deg : 0, task: task === 'slope' ? 'slope' : 'push', kick: task === 'push' ? m.kick : 0, deg: m.deg, seed, ...(arm === 'on' ? { block, how: o.how } : {}) } });
  let done = 0; const R = await Promise.all(jobs.map(async q => { const r = await ask(q.j); o.tell?.({ done: ++done, of: jobs.length }); return r; })); for (const arm of ['off', 'on']) { const pick = k => R.filter((_, i) => jobs[i].arm === arm && jobs[i].kind === k), n = k => pick(k).filter(r => good(r, m.far)).length, plain = pick('plain'); out[arm] = { push: n('push'), slope: n('slope'), fell: [...pick('push'), ...pick('slope')].filter(r => r.fell).length, plain: { fell: plain.filter(r => r.fell).length, way: mid(plain.map(r => r.way)) }, ...work(R.filter((_, i) => jobs[i].arm === arm)) }; }
  return { ...out, n: { push: COUNT.push, slope: COUNT.slope, plain: COUNT.plain }, ...judge(out) };
}
/** kind: 'helps', 'mixed' (helps on the whole, but one of the two got worse: lost), 'maybe' (better, but it could be luck), 'same', 'worse', 'spoils' (it no longer walks as it did, whatever else it gains). */
export function judge({ off, on }) {
  const n = COUNT.push + COUNT.slope, a = on.push + on.slope, b = off.push + off.slope, p = luck(a, n, b, n), back = luck(b, n, a, n), w = on.plain.way / off.plain.way;
  const lost = ['push', 'slope'].filter(k => luck(off[k], COUNT[k], on[k], COUNT[k]) < .05);
  return { p, lost, kind: on.plain.fell > off.plain.fell || !(w >= RULE.walk[0] && w <= RULE.walk[1]) ? 'spoils' : p < RULE.p ? lost.length ? 'mixed' : 'helps' : back < .05 ? 'worse' : a - b >= 3 ? 'maybe' : 'same' };
}

/** Looks for numbers that suit this robot. o: { round, how, tell, start: the numbers it has now, first: where the search begins }. The best new ones have to beat those on runs neither has seen, or the robot keeps what it has. Gives { m, block, kept, duel: { was, now, of } good runs, tried, result }. Everything is drawn by a fixed rule, so the same robot gives the same answer. */
export async function tune(ask, o = {}) {
  const round = o.round ?? 0, at = BASE(round), rnd = new Rnd(Math.imul(4711 + round, 2654435769)), tell = q => o.tell?.(q); for (let i = 0; i < 8; i++) rnd.u(); tell({ stage: 'measure' }); const m = await measure(ask, o); if (!m.ok) return { m };
  const K = Object.keys(RANGE), dress = b => ({ on: 1, lim: FIRST.lim, ...Object.fromEntries(K.map(k => [k, +Math.min(RANGE[k][1], Math.max(RANGE[k][0], b[k])).toFixed(3)])) }), wide = k => RANGE[k][1] - RANGE[k][0], all = GEN.reduce((a, b) => a + b, 0); let done = 0, pool = [];
  const part = r => good(r, m.far) ? 1 : r.fell ? .3 * r.t : .3 + .5 * Math.max(0, Math.min(1, r.way / (RULE.half * m.far))), way = Z => mean(Z.map(r => r.way)) / m.far, walks = Z => Z.every(r => !r.fell) && way(Z) >= .9 && way(Z) <= 1.15 && mean(Z.map(r => r.jerk)) <= RULE.jerk * m.jerk; // stays up a while, stays up but gets nowhere, does it
  const plain = (block, from, n) => Promise.all(seeds(from, n).map(seed => ask({ id: 0, task: 'push', seed, block, how: o.how }))), hard = async (block, from, a, b) => (await Promise.all([...seeds(from, a).map((seed, i) => ask({ id: 0, task: 'push', kick: m.kick * [1, .8, 1.25][i % 3], seed, block, how: o.how })), ...seeds(from, b).map(seed => ask({ id: m.deg, task: 'slope', deg: m.deg, seed, block, how: o.how }))])).map(part); // shoves of three strengths tell more about a block than one
  const look = async block => { const Z = await plain(block, at + SEEK, 2), c = { block, f: -1 }; if (walks(Z)) { c.R = await hard(block, at + SEEK, 3, 2); c.f = mean(c.R); } tell({ stage: 'seek', done: ++done, of: all }); return c; }, more = async c => { if (c.R.length < 6) { c.R = [...c.R, ...await hard(c.block, at + SEEK + 3, 6, 5)]; c.f = mean(c.R); } return c; };
  for (const [g, n] of GEN.entries()) { // wide first, then around the best few, closer every time
    const near = pool.slice(0, KEEP), list = Array.from({ length: n }, (_, i) => { if (!near.length) return dress(i ? Object.fromEntries(K.map(k => [k, RANGE[k][0] + wide(k) * rnd.u()])) : o.first ?? FIRST); const a = near[Math.floor(rnd.u() * near.length)].block, b = near[Math.floor(rnd.u() * near.length)].block; return dress(Object.fromEntries(K.map(k => [k, (rnd.u() < .5 ? a : b)[k] + wide(k) * [0, .2, .12, .08][g] * (2 * rnd.u() - 1)]))); });
    const first = (await Promise.all(list.map(look))).filter(c => c.f >= 0).sort((a, b) => b.f - a.f); pool = [...pool, ...await Promise.all(first.slice(0, Math.ceil(n / 3)).map(more))].sort((a, b) => b.f - a.f); // only the better third is looked at closely
  }
  if (!pool.length) return { m, tried: done, block: null }; tell({ stage: 'pick' }); const last = await Promise.all(pool.slice(0, KEEP).map(async c => { const [Z, R] = await Promise.all([plain(c.block, at + LAST, 6), hard(c.block, at + LAST, 18, 14)]); return { block: c.block, f: walks(Z) ? mean(R) : -1 }; })); last.sort((a, b) => b.f - a.f); // the best few once more on other runs: the winner of a search is often just lucky
  const start = dress(o.start ?? FIRST), fresh = last[0].block, same = JSON.stringify(start) === JSON.stringify(fresh); let duel = null; if (!same) {
    let n = 0; const of = 2 * (COUNT.push + COUNT.slope + COUNT.plain), say = q => { tell({ stage: 'duel', done: ++n, of }); return q; }, run = (block, k, seed) => ask({ id: k === 'slope' ? m.deg : 0, task: k === 'slope' ? 'slope' : 'push', kick: k === 'push' ? m.kick : 0, deg: m.deg, seed, block, how: o.how }).then(say), score = async block => { const [Z, P, H] = await Promise.all(['plain', 'push', 'slope'].map(k => Promise.all(seeds(at + DUEL, COUNT[k]).map(seed => run(block, k, seed))))); const w = mid(Z.map(r => r.way)) / m.far; return { ok: Z.every(r => !r.fell) && w >= RULE.walk[0] && w <= RULE.walk[1], n: [...P, ...H].filter(r => good(r, m.far)).length }; };
    const [was, now] = await Promise.all([score(start), score(fresh)]); duel = { was: was.n, now: now.n, of: COUNT.push + COUNT.slope, better: now.ok === was.ok ? now.n > was.n : now.ok }; // a block that keeps the robot from walking normally, by the same rule as the verdict, loses whatever else it gains
  }
  const kept = !duel?.better, block = kept ? start : fresh; tell({ stage: 'judge', block }); return { m, block, kept, duel, tried: done, result: await compare(ask, m, block, { ...o, tell: q => tell({ stage: 'judge', ...q }) }) };
}
