// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Errors on what a policy is told. A policy on this page gets the true numbers of the simulation; the sensors of a real robot do not give those.
// Trainers add noise to the input for that reason, and write into their settings how much. The same is done here, in the same place: Isaac Lab adds it before a value is cut and scaled, legged_gym adds it to the height map after the cut. It is off until somebody switches it on.
//   { min, max }   evenly spread between the two      { mean, std }   bell-shaped      a number per entry, or a list with one per number
// Nothing here is measured on a robot: no drift, no lag, no temperature. real2dsim_policy.py does the same draws in Python, so the same number of the draw gives the same errors in both.
import { Rnd } from './sensors.js';

/** The levels Isaac Lab publishes for its walking tasks (velocity_env_cfg.py, release 2.1), plus or minus, in the units of each input. A start for people whose files say nothing, and no statement about their robot. */
export const COMMON = { base_lin_vel: .1, base_ang_vel: .2, projected_gravity: .05, joint_pos: .01, joint_pos_abs: .01, joint_vel: 1.5, height_scan: .1 };
/** What a robot has to measure. Commands, the previous action and the step clock come out of its own computer and carry no error. */
export const MEASURED = ['base_lin_vel', 'base_ang_vel', 'projected_gravity', 'joint_pos', 'joint_pos_abs', 'joint_vel', 'joint_torque', 'height_scan', 'base_height', 'quat', 'rpy', 'roll_pitch'];
export const MOST = 5, OFF = { from: '', level: 1, seed: 1, own: {} };
const at = (v, i) => Array.isArray(v) ? v[i] : v, good = v => Array.isArray(v) ? v.length > 0 && v.every(Number.isFinite) : Number.isFinite(v);
/** Is this a level as described above, for an input of n numbers? */
export function level(q, n) { if (!q || typeof q !== 'object') return false; const two = 'std' in q ? [q.mean ?? 0, q.std] : [q.min, q.max]; return two.every(v => good(v) && (!Array.isArray(v) || n == null || v.length === n)) && Array.from({ length: Math.max(...two.map(v => Array.isArray(v) ? v.length : 1)) }, (_, i) => 'std' in q ? at(q.std, i) >= 0 : at(q.min, i) <= at(q.max, i)).every(Boolean); }

/** The errors of one run. P: what settings.bind() made. o: { from: 'training' | 'own', level: times as strong, seed: the number of the draw, own: { input: plus or minus } } */
export class Noise {
  constructor(P, o) { this.key = key(o); this.by = o.level ?? 1; this.seed = o.seed ?? 1; this.L = P.terms.map(t => o.from === 'training' ? t.noise ?? null : o.own?.[t.name] > 0 ? { min: -o.own[t.name], max: o.own[t.name] } : null); this.reset(); }
  /** Starts the draw again. other: another run of the same kind, for the repeated runs of why.js. */
  reset(other = 0) { this.rnd = new Rnd(Math.imul(this.seed + 1000003 * other, 2654435769)); for (let i = 0; i < 8; i++) this.rnd.u(); }
  /** What is added to the n numbers of input j, or null. */
  draw(j, n) { const q = this.L[j], { rnd, by } = this; if (!q) return null; return Array.from({ length: n }, (_, i) => by * ('std' in q ? at(q.mean ?? 0, i) + at(q.std, i) * rnd.n() : at(q.min, i) + (at(q.max, i) - at(q.min, i)) * rnd.u())); }
  late(j) { return !!this.L[j]?.after_clip; }
}
const key = o => JSON.stringify([o.from, o.level ?? 1, o.seed ?? 1, o.from === 'own' ? Object.entries(o.own ?? {}).filter(e => e[1] > 0).sort() : 0]);
/** Puts errors on the input of the policy a robot is run by, or takes them off. With the same choice as before the draw goes on where it was. */
export function noisy(sim, o) { const c = sim.ctl; if (!c?.P) return; if (!o?.from) c.noise = null; else if (c.noise?.key !== key(o)) c.noise = new Noise(c.P, o); }
/** What can be said and set about the policy in use: { inputs: what it reads that a robot has to measure, given: the levels of training by input, from, unread }, or null for a controller that is not read this way. */
export function about(c) {
  const P = c?.P; if (!P) return null; const given = {}; for (const t of P.terms) if (t.noise) given[t.name] = t.noise; return { inputs: [...new Set(P.terms.map(t => t.name))].filter(n => MEASURED.includes(n)), given, from: P.told.noise_from ?? null, unread: P.told.noise_unread ?? [] };
}
/** The choice as it is written to stack.json, and back. Gives OFF for a file that says nothing, and null for one that makes no sense. */
export const writeNoise = o => o?.from ? { from: o.from, level: o.level, seed: o.seed, ...(o.from === 'own' ? { plus_minus: Object.fromEntries(Object.entries(o.own).filter(e => e[1] > 0)) } : {}) } : undefined;
export function readNoise(d) {
  if (d == null) return { ...OFF, own: {} }; const own = d.plus_minus ?? {}, level = d.level ?? 1, seed = d.seed ?? 1; if (!['training', 'own'].includes(d.from) || !(level >= 0 && level <= MOST) || !(Number.isInteger(seed) && seed >= 1 && seed < 1e6) || typeof own !== 'object' || Array.isArray(own) || !Object.entries(own).every(([k, v]) => MEASURED.includes(k) && Number.isFinite(v) && v >= 0)) return null;
  return { from: d.from, level, seed, own: { ...own } };
}
