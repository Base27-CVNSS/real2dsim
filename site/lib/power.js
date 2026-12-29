// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Real motors, a battery and the parts between them, for the Robocon page. A strong motor weighs more, draws more and gets hot, and the floor only takes so much push: this file works that out.
// Per motor: torque falls with speed and with the voltage that is left, losses = copper (torque squared) + idling + gears, and the losses heat one lump of metal.
const RPM = Math.PI / 30, V0 = 24, G = 9.81, clip = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, d, a, b) => { const x = Number(v); return v != null && v !== '' && Number.isFinite(x) ? clip(x, a, b) : d; };
/** What a visitor may type in: [default, smallest, largest]. */
export const OWN = { motor: { n0: [450, 10, 5000], nm: [2, .05, 60], rpm: [400, 5, 5000], amp: [5, .1, 80], peak: [4, .05, 150], kg: [.4, .02, 5] }, battery: { cells: [6, 1, 14], ah: [4, .2, 40], mohm: [20, 1, 500], amps: [100, 1, 2000], kg: [.6, .05, 8] } };
export const CHOICE = { wheel: 'm3508', gear: 1, lift: 'm3508', spool: 40, grip: 'm2006', pinion: 20, bore: 16, bar: 1.5, tank: 1.5, battery: 'ma5200', reg5: 'd24v50f5', load5: 3, reg12: '', load12: 0, gnd: true, guard: true }; // gnd: computer and motor supply share their ground. guard: the program slows down and stops when the battery gets weak
/** Slides of this part of the page: [default, smallest, largest, step]. */
export const TUNE = { gear: [1, .5, 4, .1], spool: [40, 16, 100, 2], pinion: [20, 8, 60, 1], bar: [1.5, .5, 8, .1], tank: [1.5, .3, 3, .1], load5: [3, 0, 20, .5], load12: [0, 0, 15, .5], charge: [1, .05, 1, .05] };
/** When the program steps in: volts per cell under load, averaged over half a second, degrees below the limit of a motor, and the share of the speed that is left. */
export const CARE = { slow: 3.55, stop: 3.4, near: 8, pace: .5 };
/** A choice with every part known and every number inside its limits. */
export function readChoice(P, c = {}) {
  const has = (L, v, d) => v === 'own' || L[v] ? v : d, o = { ...CHOICE }; for (const [k, [d, lo, hi]] of Object.entries(TUNE)) o[k] = num(c?.[k], d, lo, hi); o.wheel = has(P.motors, c?.wheel, CHOICE.wheel); o.lift = has(P.motors, c?.lift, CHOICE.lift); o.grip = c?.grip === 'air' ? 'air' : has(P.motors, c?.grip, CHOICE.grip); o.battery = has(P.batteries, c?.battery, CHOICE.battery); o.bore = P.air.bores.includes(Number(c?.bore)) ? Number(c.bore) : CHOICE.bore;
  o.reg5 = P.regulators[c?.reg5]?.volt === 5 ? c.reg5 : CHOICE.reg5; o.reg12 = P.regulators[c?.reg12]?.volt === 12 ? c.reg12 : ''; if (!o.reg12) o.load12 = 0; o.gnd = c?.gnd !== false; o.guard = c?.guard !== false; for (const k of ['motor', 'battery']) o[`own_${k}`] = Object.fromEntries(Object.entries(OWN[k]).map(([n, [d, lo, hi]]) => [n, num(c?.[`own_${k}`]?.[n], d, lo, hi)])); o.own_battery.cells = Math.round(o.own_battery.cells); return o;
}
/** One motor in the units of the simulation. w0: speed without a load at 24 V (rad/s), slope: speed lost per N m, cont: what it can give all day. loss(torque, speed): watts turned into heat. */
export function motor(P, id, own) {
  const g = P.guess, m = id === 'own' ? { name: '', short: '', kg: own.kg, n0: Math.max(own.n0, own.rpm * 1.02), idle: null, at: [own.nm, own.rpm, own.amp], peak: Math.max(own.peak, own.nm), hot: null } : P.motors[id], [t1, n1, a1] = m.at, w0 = m.n0 * RPM, w1 = n1 * RPM, idle = m.idle != null ? V0 * m.idle : g.idle * V0 * a1, all = Math.max(.05 * V0 * a1, V0 * a1 - t1 * w1);
  const cu = m.stall ? V0 * m.stall[1] / m.stall[0] ** 2 : m.wire ? .75 * m.wire[0] / (m.wire[1] * m.wire[2]) ** 2 : g.copper * all / t1 ** 2, drag = Math.max(0, (all - idle * w1 / w0 - cu * t1 * t1) / (t1 * w1)), loss = (t, w) => cu * t * t + idle * Math.min(2, Math.abs(w) / w0) + drag * Math.abs(t * w), hot = m.hot ?? g.hot;
  return { id, name: m.name, short: m.short, pwm: !!m.pwm, kg: m.kg, w0, slope: (w0 - w1) / t1, cont: t1, peak: m.peak, hot, loss, out: (hot - g.air_around) / loss(t1, w1), heat: m.kg * g.heat };
}
/** The most torque it gives at this speed (rad/s, in the direction it turns) and this voltage. */
export const most = (m, w, volt = V0) => clip((m.w0 * volt / V0 - w) / m.slope, 0, m.peak);
/** Voltage of one resting lithium cell, by the share of its charge that is left. A guess that fits common LiPo cells. */
const CELL = [[0, 3.2], [.05, 3.45], [.1, 3.6], [.2, 3.7], [.4, 3.78], [.6, 3.87], [.8, 4], [1, 4.2]];
export const cell = s => { const x = clip(s, 0, 1), i = Math.max(1, CELL.findIndex(c => c[0] >= x)), [a, u] = CELL[i - 1], [b, v] = CELL[i]; return u + (v - u) * (x - a) / (b - a); };
export const battery = (P, c) => { const b = c.battery === 'own' ? { name: '', ...c.own_battery } : P.batteries[c.battery]; return { ...b, nominal: 3.7 * b.cells, full: 4.2 * b.cells, low: 3 * b.cells, ohm: (b.mohm + P.guess.wires) / 1000 }; };
const area = bore => Math.PI * (bore / 2000) ** 2;
/** The numbers of the sample robot that follow from the parts: { rig, parts: [{ what, name, kg }], checks }. rig: as in rig.js, with frame instead of mass. */
export function fit(P, rig, choice) {
  const c = readChoice(P, choice), W = motor(P, c.wheel, c.own_motor), L = motor(P, c.lift, c.own_motor), air = c.grip === 'air', H = air ? null : motor(P, c.grip, c.own_motor), B = battery(P, c), R5 = P.regulators[c.reg5], R12 = c.reg12 ? P.regulators[c.reg12] : null, g = P.guess, hand = air ? P.air.kg : H.kg, nose = rig.nose || 0;
  const parts = [['frame', '', rig.frame], ...(nose > 0 ? [['nose', '', nose]] : []), ['wheel', W.short, 4 * W.kg], ['lift', L.short, L.kg], ['grip', air ? '' : H.short, hand], ['battery', B.name, B.kg], ['regulator', '', R5.kg + (R12?.kg || 0)]].map(([what, name, kg]) => ({ what, name, kg })), mass = parts.reduce((s, p) => s + p.kg, 0), r = c.spool / 2000, able = air ? c.bar * 1e5 * area(c.bore) * P.air.share : H.peak * g.spool / (c.pinion / 2000) / 2;
  const top = .9 * W.w0 / c.gear * rig.wheel, rises = .9 * L.w0 * r, out = { ...rig, mass, hand, torque: W.peak * c.gear * g.belt, speed: Math.min(rig.speed, top), lift: Math.min(rig.lift, rises), pull: L.peak * g.spool / r, squeeze: air ? able : Math.min(rig.squeeze, able), force: air ? able : Math.min(rig.squeeze, able) }, U = P.rules;
  const checks = [{ id: 'nominal', ok: B.nominal <= U.nominal + 1e-9, value: B.nominal, limit: U.nominal }, { id: 'highest', ok: B.full <= U.highest + 1e-9, value: B.full, limit: U.highest }, ...(air ? [{ id: 'bar', ok: c.bar <= U.bar + 1e-9, value: c.bar, limit: U.bar }] : []), ...[[R5, c.load5], [R12, c.load12]].filter(q => q[0]).flatMap(([R, a]) => [{ id: `amps${R.volt}`, ok: a <= R.amps, value: a, limit: R.amps, name: R.name }, ...(B.full > R.in[1] ? [{ id: `in${R.volt}`, ok: false, value: B.full, limit: R.in[1], name: R.name }] : [])])];
  return { c, rig: out, parts, checks, W, L, H, B, R5, R12, top, rises, able };
}
/** What the wheels ask for, worked out on paper: push of the motors, grip of the floor, and the torque per motor that turning on the spot, the ramp and a push take. mu: friction of the floor, slope: of the ramp, base: half the distance between the axles. */
export function sums(f, { mu = .7, slope = .6 / 3.5, rolling = .015, base = .16 } = {}) {
  const { rig, W, c, B } = f, m = rig.mass, r = rig.wheel, k = c.gear * .95, floor = mu * m * G, motors = 4 * W.peak * k / r, all = 4 * W.cont * k / r, a = Math.atan(slope), climb = m * G * (Math.sin(a) + rolling * Math.cos(a)), q = base / (rig.width / 2 - .02), spin = floor * q / Math.hypot(q, 1), w = rig.speed / r * c.gear, draw = F => { const t = F * r / 4 / k; return 4 * (t * w + W.loss(t, w)) / B.nominal; };
  return { mass: m, floor, motors, push: Math.min(floor, motors), all, climb, spin, spinShare: spin / all, climbShare: climb / all, amps: draw(climb), burst: draw(Math.min(floor, motors)), speed: rig.speed, turns: motors > spin, climbs: motors > climb };
}
/** Runs beside the physics: every step it says what each motor can give right now, and afterwards counts what it took from the battery. match: see match.js */
export class Power {
  constructor(P, f, sim, H) {
    this.P = P; this.f = f; this.sim = sim; const g = P.guess, c = f.c, W = sim.an.wheels, by = n => H.find(h => h.name === n), lift = by('lift'), grip = H.filter(h => /^grip_/.test(h.name)); this.wheels = W.map(w => ({ i: w.i, k: c.gear, eff: g.belt })); this.lift = { i: lift.i, k: 2000 / c.spool, eff: g.spool }; this.grip = grip.map(h => h.i); this.squeeze = f.rig.force; this.span = Object.fromEntries(H.map(h => [h.i, [h.lo, h.hi]])); this.reset();
    if (!c.gnd) { const M = sim.motors, give = M.give; M.give = (t, k, u) => give.call(M, this.garble(t, k, u), k, u); }
    this.rail = [[f.R5, c.load5], [f.R12, c.load12]].filter(q => q[0]).map(([R, a]) => ({ R, watt: R.volt * a / R.eff, bad: a > R.amps || f.B.full > R.in[1] })); this.dead = this.rail.some(q => q.bad) ? 'rail' : null;
  }
  random() { let t = this.seed = this.seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  /** Without a common ground: a motor on a CAN bus misses messages and goes on with the last one, a driver that takes pulses reads wrong ones. See also supply.js. */
  garble(target, k, u) {
    const { f, wheels, lift, grip, P: { guess: { lost: L } } } = this, all = [...wheels.map(w => [w.i, f.W]), [lift.i, f.L], ...(f.H ? grip.map(i => [i, f.H]) : [])]; this.got ||= Object.fromEntries(all.map(([i]) => [i, u[i]])); const out = target.slice();
    if (k % 10 === 0) for (const [i, m] of all) { const r = this.random(), s = this.random(), q = this.span[i], top = f.rig.speed / f.rig.wheel; if (!m.pwm) { if (r >= L.can) this.got[i] = target[i]; } else if (r >= L.none) this.got[i] = r < L.none + L.wild ? q ? q[0] + s * (q[1] - q[0]) : (2 * s - 1) * top : target[i] * (1 + L.off * (2 * s - 1)); } for (const [i] of all) out[i] = this.got[i]; if (!this.unheard) { this.unheard = true; this.tell('ground'); } return out;
  }
  /** What the program makes of a command when it looks after the battery: half the speed, then nothing. A command that stays the same is slowed down once. */
  ease(cmd) {
    if (cmd !== this.gave) this.asked = cmd; const { f, sim: { dt } } = this, v = this.volt / f.B.cells; this.soft = this.soft == null ? v : this.soft + dt / .5 * (v - this.soft); this.hours = (this.hours || 0) + dt; if (this.is !== 'rest' && this.hours > 1) { if (this.is === 'slow' && this.soft < CARE.stop && this.hours - this.since > 1) { this.is = 'rest'; this.tell('rest'); } else if (this.is === 'ok' && (this.soft < CARE.slow || this.M.wheel.some(u => u.T > u.m.hot - CARE.near))) { this.is = 'slow'; this.since = this.hours; this.tell('eased'); } }
    return this.gave = this.is === 'ok' ? this.asked : this.asked.map(q => this.is === 'slow' ? q * CARE.pace : 0);
  }
  reset() { this.seed = 9127; this.got = this.gave = this.asked = this.soft = null; this.is = 'ok'; this.hours = 0; this.unheard = false; const { f } = this, T = this.P.guess.air_around, on = (m, n) => Array.from({ length: n }, () => ({ m, T, off: false, hold: 0, derate: 1 })); this.M = { wheel: on(f.W, 4), lift: on(f.L, 1), grip: f.H ? on(f.H, 1) : [] }; this.used = (1 - f.c.charge) * f.B.ah; this.amp = this.top = 0; this.volt = this.least = f.B.cells * cell(f.c.charge); this.bar = f.c.grip === 'air' ? Math.max(this.P.rules.bar, f.c.bar) : null; this.hot = T; this.strain = 0; this.news = []; this.x = null; this.thin = this.strained = false; this.throttled = false; this.throttleSaid = {}; this.liftLoad = this.wheelLoad = 0; this.sag = 0; this.dead = this.rail?.some(q => q.bad) ? 'rail' : null; }
  tell(kind, more) { this.news.push({ kind, ...more }); }
  /** Before a step: the limits of all motors at their present speed, including thermal throttling down to 50% near the limit. */
  before() {
    const { sim: { m, d }, volt, dead } = this, F = m.actuator_forcerange, v = d.qvel, set = (i, u, k, eff, cap = Infinity) => { const w = v[6 + i] * k, go = u.off || dead ? 0 : eff * k * (u.derate ?? 1); F[2 * i] = -Math.min(cap, go * most(u.m, -w, volt)); F[2 * i + 1] = Math.min(cap, go * most(u.m, w, volt)); };
    this.wheels.forEach((w, n) => set(w.i, this.M.wheel[n], w.k, w.eff)); set(this.lift.i, this.M.lift[0], this.lift.k, this.lift.eff);
    if (this.M.grip.length) { const u = this.M.grip[0], k = 2000 / this.f.c.pinion; for (const i of this.grip) set(i, u, k, .5 * this.P.guess.spool, this.squeeze); } else { const n = Math.min(this.bar, this.f.c.bar) * 1e5 * area(this.f.c.bore) * this.P.air.share; for (const i of this.grip) { F[2 * i] = -n; F[2 * i + 1] = n; } }
  }
  /** After a step: heat, thermal throttling (50% derate + 3 s cut-off hold), current, sag and charge. */
  after() {
    const { sim: { m, d, dt }, f, P } = this, a = d.actuator_force, v = d.qvel, F = m.actuator_forcerange; let watt = 0, thr = false;
    const run = (u, t, w) => { const l = u.off ? 0 : u.m.loss(t, w); if (!u.off) watt += Math.max(0, t * w + l); u.T += dt * (l - (u.T - P.guess.air_around) / u.m.out) / u.m.heat; return u; };
    const heat = (u, what) => {
      if (!u.off && u.T >= u.m.hot) { u.off = true; u.hold = 3; u.derate = 0; this.tell('hot', { what }); }
      else if (u.off) { u.hold = Math.max(0, u.hold - dt); if (u.hold <= 0 && u.T < u.m.hot - 10) { u.off = false; u.derate = 1; } }
      else if (u.T >= u.m.hot - 15) { u.derate = clip(1 - .5 * (u.T - (u.m.hot - 15)) / 15, .5, 1); thr = true; if (!this.throttleSaid[what]) { this.throttleSaid[what] = true; this.tell('throttle', { what }); } }
      else { u.derate = 1; }
      this.hot = Math.max(this.hot, u.T);
    };
    this.wheels.forEach((w, n) => heat(run(this.M.wheel[n], a[w.i] / w.k / w.eff, v[6 + w.i] * w.k), 'wheel')); heat(run(this.M.lift[0], a[this.lift.i] / this.lift.k / this.lift.eff, v[6 + this.lift.i] * this.lift.k), 'lift');
    this.throttled = thr || this.M.wheel.some(u => u.off) || this.M.lift[0].off;
    const limLift = Math.max(1, Math.abs(F[2 * this.lift.i + 1])); this.liftLoad = clip(Math.abs(a[this.lift.i]) / limLift, 0, 1);
    this.wheelLoad = Math.max(...this.wheels.map(w => { const lim = Math.max(1, Math.abs(F[2 * w.i + 1])); return clip(Math.abs(a[w.i]) / lim, 0, 1); }));
    if (this.M.grip.length) { const k = 2000 / f.c.pinion; heat(run(this.M.grip[0], this.grip.reduce((s, i) => s + a[i], 0) / k / P.guess.spool, v[6 + this.grip[0]] * k), 'grip'); }
    else { const x = this.grip.map(i => d.qpos[7 + i]); if (this.x) for (let i = 0; i < x.length; i++) this.bar = Math.max(0, this.bar - Math.abs(x[i] - this.x[i]) * area(f.c.bore) * 1000 / f.c.tank * (Math.min(this.bar, f.c.bar) + 1)); this.x = x; if (this.bar < f.c.bar && !this.thin) { this.thin = true; this.tell('air'); } }
    if (this.dead !== 'rail') for (const q of this.rail) watt += q.watt; const E = f.B.cells * cell(1 - this.used / f.B.ah), R = f.B.ohm, D = E * E - 4 * R * watt; this.volt = D > 0 ? (E + Math.sqrt(D)) / 2 : E / 2; this.sag = Math.max(0, E - this.volt); this.amp = watt / this.volt; this.used += this.amp * dt / 3600; this.top = Math.max(this.top, this.amp); this.least = Math.min(this.least, this.volt);
    if (this.amp > f.B.amps) { this.strain += dt; if (this.strain > .1 && !this.strained) { this.strained = true; this.tell('strain', { amp: this.amp, limit: f.B.amps }); } } else this.strain = 0;
    if (!this.dead && (this.used >= f.B.ah || this.volt < f.B.low)) { this.dead = 'flat'; this.tell('flat'); } else if (!this.dead) for (const q of this.rail) if (this.volt < q.R.in[0]) { this.dead = 'brown'; this.tell('brown'); }
  }
  /** For the screen. */
  read() { const T = L => L.length ? Math.max(...L.map(u => u.T)) : null; return { volt: this.volt, amp: this.amp, top: this.top, least: this.least, used: this.used, left: 1 - this.used / this.f.B.ah, wheel: T(this.M.wheel), lift: T(this.M.lift), grip: T(this.M.grip), bar: this.bar, dead: this.dead, guard: this.is, liftLoad: this.liftLoad, wheelLoad: this.wheelLoad, throttled: this.throttled, sag: this.sag }; }
}
