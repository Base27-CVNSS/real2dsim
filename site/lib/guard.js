// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// What a careful program does when the battery gets weak or a motor gets hot: first walk slowly, then stop, lie down on the belly, let the motors go, and stand up again when it can.
// Lying down has to go all the way. Half crouched, the knees carry more than they do standing tall, and the robot takes more current.
import { lowest } from './robot.js';
const smooth = x => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
/** cell: volts per cell under load, averaged over half a second. rail: share of the voltage the motors should get. near: degrees below the limit of the motor. dips: short drops of the voltage under `dip` of what it should be, counted over about two seconds: the average hides them, and they are what makes servos let go. load: seconds of more current than the supply may give all day. pace: share of the speed asked for. well: seconds without trouble until it walks at full speed again. shake: how fast the body rolls and pitches, rad/s averaged over half a second, and for how long, until the motors are cut off for good: with garbled commands nothing else helps. Walking robots stayed under 1.6, for moments 2.5; without a common ground they averaged 2.2 to 2.7. */
export const RULE = { dip: .75, slow: { cell: 3.55, rail: .9, near: 8, dips: 1.5 }, stop: { cell: 3.4, rail: .75, near: 0, dips: 4 }, back: { cell: 3.6, near: 25 }, load: 3, shake: [2.1, .4], pace: .5, well: 8, halt: .8, lie: 1.6, rest: 6, rise: 1.8, tries: 2 };
export class Guard {
  /** sim: see sim.js, power: see supply.js */
  constructor(sim, power) {
    this.sim = sim; this.power = power; const { an, rob, set } = sim; this.can = an.kind === 'quad' && an.legs.length === 4 && !set.joints.some(j => j.drive); this.wheels = an.kind === 'wheels';
    if (this.can) { const root = lowest({ ...rob, joints: [] }, []) ?? -.05, h = Math.max(.12, Math.min(.6, -root / an.reach)); this.lying = set.joints.map(j => j.stand); for (const g of an.legs) g.solve(h).forEach((v, k) => { this.lying[g.js[k].i] = v; }); } this.reset();
  }
  reset() { this.is = 'ok'; this.at = 0; this.v = this.w = null; this.from = null; this.tries = this.dips = this.load0 = this.calm = this.sway = this.wild = 0; this.asked = this.gave = null; }
  go(is) { this.is = is; this.at = this.sim.t; this.from = this.sim.state.q.slice(); const say = { slow: 'eased', halt: 'laid', cut: 'cut' }[is]; if (say) this.power.tell(say, { value: this.v }); }
  /** Once per turn of the controller. Gives the command that is really carried out. A command that stays the same is slowed down once, not again at every turn. dt: time since the last turn */
  ease(cmd, dt) { if (cmd !== this.gave) this.asked = cmd; return this.gave = this.rule(this.asked, dt); }
  rule(cmd, dt) {
    const { sim: { t }, power: p, is } = this, { w } = p, B = w.B, a = Math.min(1, dt / .5), hot = Math.max(...p.T), cellV = p.bat / B.cells, share = p.volt / w.rail; this.v = this.v == null ? cellV : this.v + a * (cellV - this.v); this.w = this.w == null ? share : this.w + a * (share - this.w); this.dips = this.dips * Math.exp(-dt / 2) + (p.lowest < RULE.dip * w.rail ? 1 : 0); p.lowest = p.volt; this.load0 = p.mean > (w.R?.amps ?? B.amps) ? this.load0 + dt : 0; const g = this.sim.d.qvel; this.sway += a * (Math.hypot(g[3], g[4]) - this.sway); this.wild = this.sway > RULE.shake[0] ? this.wild + dt : 0;
    if (is === 'cut') return [0, 0, 0]; if (this.can && t > .6 && !this.low && this.wild > RULE.shake[1]) { this.go('cut'); return [0, 0, 0]; } if (t < 1.5) return cmd;
    const over = r => this.v < r.cell || this.w < r.rail || hot > w.M.hot - r.near || this.dips > r.dips || this.load0 > (r === RULE.slow ? 1 : 2) * RULE.load; this.calm = over(RULE.slow) || this.v < RULE.back.cell ? 0 : this.calm + dt;
    if (is === 'ok' && over(RULE.slow)) this.go('slow'); else if (is === 'slow' && t - this.at > 1 && over(RULE.stop)) this.go('halt'); else if (is === 'slow' && this.calm > RULE.well) this.go('ok');
    else if (is === 'halt' && t - this.at > RULE.halt) this.go(this.can ? 'lie' : 'rest'); else if (is === 'lie' && t - this.at > RULE.lie) { this.go('rest'); this.tries++; }
    else if (is === 'rest' && t - this.at > RULE.rest && this.tries < RULE.tries && this.v > RULE.back.cell && hot < w.M.hot - RULE.back.near) this.go(this.can ? 'rise' : 'slow'); else if (is === 'rise' && t - this.at > RULE.rise) { this.sim.ctl?.reset(); this.go('slow'); }
    return this.is === 'ok' ? cmd : this.is === 'slow' ? cmd.map(v => v * RULE.pace) : [0, 0, 0];
  }
  /** Lying, or on the way down or up: the controller is not asked, and lying low is no fall. */
  get low() { return this.can && ['lie', 'rest', 'rise', 'cut'].includes(this.is); }
  /** The motors get no command at all. */
  get limp() { return this.can && (this.is === 'rest' || this.is === 'cut'); }
  /** The joint angles while the controller is not asked. */
  pose() { const { sim, lying, from, is } = this, u = !RULE[is] || is === 'rest' ? 1 : smooth((sim.t - this.at) / (RULE[is] * .9)); return sim.set.joints.map((j, i) => { const to = is === 'rise' ? j.stand : lying[i]; return from[i] + u * (to - from[i]); }); }
  save() { const { is, at, v, w, from, tries, dips, load0, calm, sway, wild } = this; return { is, at, v, w, from: from?.slice() ?? null, tries, dips, load0, calm, sway, wild }; }
  load(o) { Object.assign(this, { ...o, from: o.from?.slice() ?? null }); }
}
