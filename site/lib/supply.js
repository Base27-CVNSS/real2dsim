// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The supply of a robot: battery, step-down regulator and one kind of motor in every driven joint. Without it the simulation has a perfect supply, and a robot that walks there may reset its computer on the first step at home.
// Every step the motors ask for current, and the voltage is found at which battery and regulator can give just that much. A lower voltage makes every motor weaker and slower.
import { PARTS } from './electric.js'; import { motor as drive, most, battery, cell } from './power.js'; import { KGCM, motor as hobby } from './servo.js'; import { Guard } from './guard.js';
const clip = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, [d, a, b]) => { const x = Number(v); return v != null && v !== '' && Number.isFinite(x) ? clip(x, a, b) : d; };
/** What a visitor may type in: [default, smallest, largest]. */
export const TYPED = { servo: { volt: [6, 3, 60], kgcm: [20, .5, 500], sec: [.16, .02, 2], amp: [2.5, .1, 100], kg: [.06, .005, 5] }, battery: { cells: [2, 1, 14], ah: [2.2, .1, 40], mohm: [15, 1, 500], amps: [30, 1, 2000], kg: [.15, .01, 8] } };
/** What fits a small robot with servos, and what fits a large one. */
export const SMALL = { motor: 'kg35', shop: false, battery: 'ma5450s2', rail: 'd24v150f6', board: 'own', wire: 'awg18', length: .3, gnd: true, guard: false, load5: .5, charge: 1, plus: false }, LARGE = { motor: 'ak70', shop: false, battery: 'ma5200', rail: '', board: 'own', wire: 'awg14', length: .3, gnd: true, guard: false, load5: 3, charge: 1, plus: false };
export const TURN = { load5: [.5, 0, 5, .1], charge: [1, .05, 1, .05], length: [.3, .1, 2, .1] };
/** A choice with every part known and every number inside its limits. null: a perfect supply. rail: '' = the motors hang on the battery. board: the computer has a regulator of its own, or shares the one of the motors. shop: the servos are weaker, later and looser than on their sheet, see electric.js. plus: the weight of battery and regulators comes on top of the weight in the file. wire, length: the pair of wires to the motors, metres one way. gnd: the computer and the supply of the motors share their ground. guard: the program looks after the battery, see guard.js. */
export function readSupply(c, P = PARTS) {
  if (!c) return null; const o = { motor: P.servos[c.motor] || P.motors[c.motor] || c.motor === 'own' ? c.motor : SMALL.motor, shop: !!c.shop && !P.motors[c.motor], battery: P.batteries[c.battery] || c.battery === 'own' ? c.battery : SMALL.battery, rail: P.rails[c.rail] ? c.rail : '', board: c.board === 'shared' ? 'shared' : 'own', wire: P.wires[c.wire]?.ohm ? c.wire : P.servos[c.motor] || c.motor === 'own' ? SMALL.wire : LARGE.wire, length: num(c.length, TURN.length), gnd: c.gnd !== false, guard: !!c.guard, load5: num(c.load5, TURN.load5), charge: num(c.charge, TURN.charge), plus: !!c.plus };
  for (const [k, L] of Object.entries(TYPED)) o[`own_${k}`] = Object.fromEntries(Object.entries(L).map(([n, l]) => [n, num(c[`own_${k}`]?.[n], l)])); o.own_battery.cells = Math.round(o.own_battery.cells); return o;
}
/** Hobby servos only take an angle, so a robot with them cannot use a gait that asks for torque. */
export const angles = c => !!c && !PARTS.motors[c.motor];
/** One motor: free(V): speed without a load, rad/s. top(w, V): the most torque at that speed. loss(t, w, V): watts turned into heat. amps(V): current when it is held still and pulls with all it has. said: the current the sheet gives for that, when it cannot be true. shop: a servo that loses part of its torque in the gears and takes the same current for it. */
export function part(id, own, P = PARTS, shop = false) {
  const s = id === 'own' ? { name: '', kg: own.kg, volts: [[own.volt, own.kgcm, own.sec, own.amp]], range: null, idle: .005, hot: 70, size: [40, 20, 40] } : P.servos[id]; if (!s) { const m = drive(P, id), stall = V => Math.min(m.peak, m.w0 * V / 24 / m.slope); return { id, name: m.name, short: m.short, kg: m.kg, small: false, range: null, volt: 24, free: V => m.w0 * V / 24, stall, top: (w, V) => most(m, w, V), loss: (t, w) => m.loss(t, w), amps: V => m.loss(stall(V), 0) / V, out: m.out, heat: m.heat, hot: m.hot, url: P.motors[id].url }; }
  const T = s.volts.map(r => [r[0], r[1] * KGCM, Math.PI / 3 / r[2], r[3]]);
  const val = (V, k) => { if (V <= T[0][0]) return T[0][k] * V / T[0][0]; const i = T.findIndex(r => r[0] >= V); if (i < 0) return T.at(-1)[k]; const a = T[i - 1], b = T[i]; return a[k] + (b[k] - a[k]) * (V - a[0]) / (b[0] - a[0]); }, full = shop ? P.shop.torque : 1, stall = V => full * val(V, 1), free = V => val(V, 2);
  // A motor cannot give more than it takes: held still it draws at least torque × free speed / voltage. Some sheets print less than that, and then this least value counts.
  const [V1, t1, w1, a1] = T.at(-1), least = t1 * w1 / V1, real = Math.max(a1, least), ohmic = real * V1 / t1 ** 2, area = 2 * (s.size[0] * s.size[1] + s.size[0] * s.size[2] + s.size[1] * s.size[2]) / 1e6;
  return { id, name: s.name, short: s.name, kg: s.kg, small: true, range: s.range, volt: V1, kgcm: V => stall(V) / KGCM, sec: V => Math.PI / 3 / free(V), free, stall, top: (w, V) => { const t = stall(V); return clip(t * (1 - w / Math.max(1e-6, free(V))), 0, t); }, loss: (t, w, V) => ohmic * (t / full) ** 2 + (t * w > 0 ? t * w * (1 / full - 1) : -t * w * (1 - full)) + s.idle * V, amps: V => ohmic * val(V, 1) ** 2 / Math.max(V, 1e-6), said: a1 < .97 * least ? a1 : null, out: 1 / (P.guess.air_cooling * area), heat: s.kg * P.guess.heat, hot: s.hot, url: s.url };
}
/** Everything that follows from a choice: the parts, the voltage the motors get, and what setup() in robot.js needs. n: how many motors. */
export function wire(choice, n = 12, P = PARTS) {
  const c = readSupply(choice, P); if (!c) return null; const M = part(c.motor, c.own_servo, P, c.shop), B = battery(P, c), R = c.rail ? P.rails[c.rail] : null, R5 = P.regulators.d24v50f5, full = B.cells * cell(1), rail = R ? Math.min(R.volt, B.nominal - R.drop[0]) : B.nominal, high = R ? Math.min(R.volt, full - R.drop[0]) : full, tau = M.stall(rail), v0 = M.free(rail), kg = B.kg + (R?.kg || 0) + (c.board === 'own' ? R5.kg : 0);
  const G = P.guess, stall = n * M.amps(rail), checks = [];
  if (M.range) checks.push({ id: 'over', ok: high <= M.range[1] + 1e-9, bad: high > M.range[1] * G.burnt, value: high, limit: M.range[1] }, ...(rail < M.range[0] ? [{ id: 'under', ok: false, value: rail, limit: M.range[0] }] : []));
  if (R) checks.push({ id: 'in', ok: B.nominal >= R.in[0] && full <= R.in[1], bad: full > R.in[1] || full - R.drop[0] < 3, value: B.nominal, high: full, limit: R.in }); checks.push(R ? { id: 'stall', ok: stall <= R.amps, value: stall, limit: R.amps, peak: R.peak } : { id: 'pack', ok: stall <= B.amps, value: stall, limit: B.amps });
  const lead = 2 * c.length * P.wires[c.wire].ohm, most = Math.min(stall, R ? R.peak : B.amps); checks.push({ id: 'wire', ok: most * lead <= .06 * rail, value: most * lead, limit: .06 * rail, amp: most }); if (!c.gnd) checks.push({ id: 'gnd', ok: false, bad: true });
  return { c, M, late: c.shop ? P.shop.late : 0, play: c.shop ? P.shop.play * Math.PI / 180 : 0, B, R, R5, lead, rail, high, full, kg, tau, v0, n, stall, checks, burnt: !!M.range && high > M.range[1] * G.burnt, blown: !!R && full > R.in[1], V: { tau, v0, ...(M.small ? { kp: hobby({ kgcm: 1, sec: 1 }).kp * tau / KGCM } : {}), part: true } };
}
/** Runs beside the physics of one robot. sim: see sim.js. ideal: the motors stay as they are but the voltage never moves, which tells whether the supply made a robot fall. */
export class Supply {
  constructor(choice, sim, P = PARTS) { this.P = P; this.sim = sim; this.J = sim.set.joints.map((j, i) => j.part ? i : -1).filter(i => i >= 0); this.w = wire(choice, this.J.length, P); this.ideal = false; this.top = new Float64Array(sim.n); this.guard = this.w.c.guard ? new Guard(sim, this) : null; const G = P.guess, share = n => ((n * 37 + 11) % 24) / 12 - 1; /* no two servos are quite alike, but every run is */ this.logic = this.J.map((_, n) => this.w.M.small ? G.logic * (1 + G.spread * share(n)) : 0); this.reset(); }
  reset() {
    const { w, P: { guess: G } } = this, B = w.B; this.T = this.J.map(() => G.air_around); this.off = this.J.map(() => false); this.used = (1 - w.c.charge) * B.ah; this.volt = w.R ? Math.min(w.R.volt, this.open() - w.R.drop[0]) : this.open(); this.bat = this.open(); this.amp = this.rail = this.peak = 0; this.least = this.volt; this.mean = 0; this.sum = this.time = 0; this.until = 0; this.said = {}; this.dead = null; this.news = []; this.gone = this.J.map(() => -1); this.cooked = this.J.map(() => false); this.seed = 9127; this.bad = this.true = null; this.twitch = 0; this.lowest = this.volt; this.guard?.reset(); if (this.ideal) this.steady(); else if (w.burnt) this.stop('burnt'); else if (w.blown) this.stop('blown');
  }
  /** Nothing about the supply can go wrong from here on. */
  steady() { const { w } = this; this.dead = null; this.until = 0; this.off.fill(false); this.gone.fill(-1); this.volt = w.R ? w.R.volt : w.B.nominal; }
  stop(why) { this.dead = why; this.tell(why); }
  tell(kind, more) { if (!kind || this.said[kind]) return; this.said[kind] = true; this.news.push({ kind, t: this.sim.t, ...more }); this.sim.log?.event(kind, 'supply'); }
  open() { return this.w.B.cells * cell(1 - this.used / this.w.B.ah); }
  /** The computer is starting again: no pulses, so the motors let go. */
  get down() { return !!this.dead || this.sim.t < this.until || !!this.guard?.limp; }
  /** A servo whose own chip has lost its voltage, or whose winding is gone. */
  idle(n) { return this.off[n] || this.cooked[n] || this.gone[n] >= 0; }
  /** Copper that is hot carries less current at the same voltage. */
  warm(n) { return 1 + this.P.guess.copper_heat * Math.max(0, this.T[n] - 25); }
  random() { let t = this.seed = this.seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  /** Without a common ground a pulse has nothing to be measured against. A servo then sees no pulse, a wrong one or any other. Motors on a CAN bus only lose messages, and go on with the last one. */
  garble() {
    const { sim, J, w: { M }, P: { guess: { lost: L } } } = this, u = sim.d.ctrl; if (!this.bad) this.bad = J.map(i => u[i]); if (sim.k % 10 === 0) { const miss = !M.small && this.random() < L.can; J.forEach((i, n) => { const j = sim.set.joints[i]; if (!M.small) { if (!miss) this.bad[n] = u[i]; return; } const r = this.random(), s = this.random() * 2 - 1; if (r < L.none) return; this.bad[n] = r < L.none + L.wild ? j.stand + L.far * s : u[i] + L.off * s; }); this.tell('ground'); }
    this.true = J.map((i, n) => { const v = u[i]; u[i] = this.bad[n]; return v; });
  }
  /** Worn or cheap gears: inside the gap the joint is free, and it is held again at either end of it. */
  slip() {
    const { sim: { d, set }, J, w } = this, u = d.ctrl, half = w.play / 2, was = J.map(i => u[i]); for (const i of J) if (!set.joints[i].drive) { const q = d.qpos[7 + i], e = u[i] - q; u[i] = Math.abs(e) <= half ? q : u[i] - Math.sign(e) * half; } this.true ??= was;
  }
  /** What joint i can give at most right now, or null when it has no motor of this supply. */
  limit(i) { return this.sim.set.joints[i].part ? this.top[i] || 1e-9 : null; }
  before() {
    const { sim, w: { M, c, rail }, volt, J, down, P: { guess: G } } = this, { m, d } = sim, F = m.actuator_forcerange, v = d.qvel, k = sim.motors.o.torque; if (M.small) this.loosen(); this.true = null; if (!c.gnd && !this.ideal && !down) this.garble(); if (this.w.play) this.slip();
    for (let n = 0; n < J.length; n++) { const i = J[n], s = v[6 + i], idle = down || this.idle(n), h = k / this.warm(n), slack = M.small ? G.slack * M.stall(rail) : 0, a = idle ? slack : h * M.top(s, volt), b = idle ? slack : h * M.top(-s, volt); F[2 * i] = -b; F[2 * i + 1] = a; this.top[i] = idle ? 0 : h * M.stall(volt); }
  }
  /** The loop inside a servo sets a share of the voltage, so with half the voltage it holds its angle half as stiffly. A servo without power only drags: its gears are hard to turn from outside. */
  loosen() {
    const { sim: { m, motors: { was, o } }, J, w, down } = this, g = m.actuator_gainprm, b = m.actuator_biasprm, gs = g.length / m.nu, bs = b.length / m.nu, h = this.ideal ? o.stiffness : Math.min(1.1, this.volt / w.rail) * o.stiffness; for (let n = 0; n < J.length; n++) { const i = J[n], idle = down || this.idle(n); for (let j = 0; j < gs; j++) g[gs * i + j] = idle ? 0 : was.gain[gs * i + j] * h; for (let j = 0; j < bs; j++) b[bs * i + j] = idle ? (j === 2 ? -4 * w.tau : 0) : was.bias[bs * i + j] * h; }
  }
  /** A cell that is almost empty resists more: twice as much at the very end. The plugs stay as they are. */
  ohm() { const { B } = this.w, s = 1 - this.used / B.ah, z = this.P.guess.tired; return B.ohm + (s < z ? (1 - Math.max(0, s) / z) * B.mohm / 1000 : 0); }
  /** What battery and regulator can give when the motors run at V: { V: the voltage left for them, amp: their current, watt: taken from the battery, the heat in the wires with it, bat: its voltage }. A computer that shares the supply takes the same power at any voltage, so it asks for more current the lower the voltage gets. Below the 4.5 V of its board it is off and asks for nothing, and so it does while it starts again. */
  at(V) {
    const { w: { M, B, R, R5, c, lead }, want, speed, down, sim, P: { guess: G } } = this, k = sim.motors.o.torque; let W = 0; if (!down) for (let n = 0; n < want.length; n++) if (!this.idle(n)) { const s = speed[n], h = this.warm(n), t = clip(want[n], -k / h * M.top(-s, V), k / h * M.top(s, V)); W += Math.max(0, t * s + M.loss(t, s, V) * h); }
    const shared = c.board === 'shared', logic = sim.t < this.until || shared && V < G.board ? 0 : 5 * c.load5 / R5.eff, amp = (W + (shared ? logic : 0)) / V, watt = amp * (V + amp * lead) / (R ? R.eff : 1) + (shared ? 0 : logic), E = this.open(), D = E * E - 4 * this.ohm() * watt, bat = D > 0 ? (E + Math.sqrt(D)) / 2 : 0; return { amp, watt, bat, V: R ? amp > R.peak ? 0 : Math.min(R.volt, bat - R.drop[0] - (R.drop[1] - R.drop[0]) * amp / R.amps) - amp * lead : bat - amp * lead };
  }
  /** The voltage that settles, and what goes with it. Motors that ask for a fixed power can also be held at a much lower voltage and a much higher current; a supply that comes from its full voltage never gets there, so the search starts at the top. */
  settle(top) {
    let hi = Math.max(.1, top), s = this.at(hi); if (s.V >= hi - 1e-3) return { ...s, V: hi }; const least = .01 * hi, step = hi / 32; let lo = hi - step; while (lo > least && this.at(lo).V < lo) { hi = lo; lo = Math.max(least, lo - step); } for (let i = 0; i < 12; i++) { const x = (lo + hi) / 2; this.at(x).V >= x ? lo = x : hi = x; } return { ...this.at(lo), V: lo };
  }
  after() {
    const { sim, w: { M, B, R, R5, c }, J, P: { guess: G } } = this, { m, d, dt } = sim, g = m.actuator_gainprm, b = m.actuator_biasprm, gs = g.length / m.nu, bs = b.length / m.nu, q = d.qpos, v = d.qvel, u = d.ctrl; this.want = J.map(i => g[gs * i] * u[i] + b[bs * i] + b[bs * i + 1] * q[7 + i] + b[bs * i + 2] * v[6 + i]); this.speed = J.map(i => v[6 + i]);
    const top = R ? Math.min(R.volt, this.open() - R.drop[0]) : this.open(); const s = this.settle(top); let { V } = s;
    if (this.ideal) V = R ? R.volt : B.nominal; else this.used += s.watt / Math.max(1, s.bat || this.open()) * dt / 3600; this.volt = V; this.bat = s.bat || this.open() / 2; this.rail = s.amp; this.amp = s.watt / Math.max(1, this.bat); const f = d.actuator_force; let W = 0;
    for (let n = 0; n < J.length; n++) { const i = J[n], l = this.idle(n) || this.down ? 0 : M.loss(f[i], v[6 + i], V) * this.warm(n); W += l; this.T[n] += dt * (l - (this.T[n] - G.air_around) / M.out) / M.heat; if (this.T[n] >= M.hot) { if (!M.small && !this.ideal) this.off[n] = true; this.tell('hot', { joint: sim.set.joints[i].name, value: M.hot }); } else if (this.off[n] && this.T[n] < M.hot - 10) this.off[n] = false; } this.heat = W; if (this.true) J.forEach((i, n) => { u[i] = this.true[n]; }); if (this.ideal || sim.t < .5) return; // the first half second is the robot being set down
    this.time += dt; this.sum += this.amp * dt; this.mean += dt * (s.amp - this.mean); this.peak = Math.max(this.peak, s.amp); this.least = Math.min(this.least, V); this.lowest = Math.min(this.lowest, V); if (this.dead) return;
    if (M.small && !this.down) for (let n = 0; n < J.length; n++) { const name = sim.set.joints[J[n]].name; if (this.gone[n] >= 0) { if (V > 1.06 * this.logic[n] && sim.t - this.gone[n] > G.wake) this.gone[n] = -1; } else if (V < this.logic[n]) { this.gone[n] = sim.t; this.twitch++; this.tell('twitch', { joint: name, value: V }); } if (!this.cooked[n] && this.T[n] >= G.cooked) { this.cooked[n] = true; this.tell('cooked', { joint: name, value: this.T[n] }); } }
    if (this.bat < B.low && this.open() >= B.low) this.tell('harm', { value: this.bat / B.cells });
    if (V < .85 * top) this.tell('sag', { value: V, from: top }); if (R && this.mean > R.amps) this.tell('amps', { value: this.mean, limit: R.amps }); if (this.amp > B.amps) this.tell('strain', { value: this.amp, limit: B.amps });
    if (sim.t >= this.until + .3 && (c.board === 'shared' ? V < G.board : this.bat < R5.in[0])) { this.until = sim.t + G.reboot; this.tell('reboot', { value: c.board === 'shared' ? V : this.bat }); } if (this.used >= B.ah || this.open() < B.low) this.stop('flat');
  }
  /** One moment, to go on from later: see why.js. */
  save() { const { T, off, said, news, ...o } = this, keep = Object.fromEntries(['used', 'volt', 'bat', 'amp', 'rail', 'peak', 'least', 'mean', 'sum', 'time', 'until', 'dead'].map(k => [k, o[k]])); return { ...keep, T: T.slice(), off: off.slice(), said: { ...said }, gone: o.gone.slice(), cooked: o.cooked.slice(), seed: o.seed, bad: o.bad?.slice() ?? null, twitch: o.twitch, guard: o.guard?.save() }; }
  load({ guard, ...o }) { Object.assign(this, { ...o, T: o.T.slice(), off: o.off.slice(), said: { ...o.said }, gone: o.gone.slice(), cooked: o.cooked.slice(), bad: o.bad?.slice() ?? null, news: [] }); if (guard) this.guard?.load(guard); }
  /** For the screen. left: minutes until the battery is empty at the current drawn so far. */
  read() { const { w: { B }, sum, time, used } = this, mean = time ? sum / time : 0; return { volt: this.volt, bat: this.bat, amp: this.rail, take: this.amp, mean, peak: this.peak, least: this.least, hot: Math.max(...this.T), heat: this.heat || 0, charge: 1 - used / B.ah, left: time > 1 && mean ? (B.ah - used) / mean * 60 : null, down: this.down, dead: this.dead, said: Object.keys(this.said), n: this.J.length, idle: this.J.filter((_, n) => this.idle(n)).length, twitch: this.twitch, cell: this.bat / B.cells, guard: this.guard?.is ?? null }; }
}
