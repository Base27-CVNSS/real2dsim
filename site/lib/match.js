// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.
// One robot in one contest: the field, the loose things, the hands of the robot, and a referee for the transporter's part of the 2027 rules.
// The referee looks at what touches what. It is an aid for practice, the real referees decide.
import { T } from './lang.js'; import { analyse, quatR } from './robot.js'; import { Sim } from './sim.js'; import { field, inside } from './field.js'; import { hands, motors, gears, Hands, extent, outline } from './rig.js'; import { placePacks, shapes, whose, calm } from './loose.js'; import { Power } from './power.js';
const LOOK = 10; // physics steps between two looks of the referee: 20 ms
export class Match {
  /** o: { side: 1 blue, -1 red; top: [m/s, 0, rad/s]; floor, carton, pad: friction; size, mass: -1..1 within the tolerance; take: seconds until the builder robot, which is not simulated, has taken a delivered block, 0 = never; packs: [{ pack, at, yaw }], power: { parts, fit }: real motors and a battery, see power.js, only for the sample robot } */
  constructor(mj, F, rob, o = {}) {
    this.F = F; this.o = o = { side: 1, take: 4, pad: .6, ...o }; const an = analyse(rob); if (an.kind !== 'wheels') throw new Error(T('Chế độ Robocon mới nhận robot chạy bằng bánh.', 'The Robocon mode takes robots on wheels only, for now.')); const f = this.field = field(F, o), P = placePacks(mj, o.packs || []); this.H = hands(rob, an);
    const extra = { ...f.extra, asset: [f.extra.asset, P.asset].filter(Boolean).join('\n'), body: [f.extra.body, P.body].filter(Boolean).join('\n'), tail: gears(this.H) }, s = this.sim = new Sim(mj, f.g, rob, { an, friction: o.floor ?? F.friction.floor, setup: { joints: { ...motors(this.H), ...(o.power && Object.fromEntries(an.wheels.map(w => [w.j.name, { kd: rob.mass * 9.81 * w.r / an.wheels.length / .4 }]))) }, /* every motor follows the asked speed equally closely, a strong one is not a stiffer driver */ ready: { top: o.top || [1, 0, 1.5] } }, extra }); this.rob = rob; this.hands = s.others = new Hands(this.H);
    const { m } = s, W = this.who = whose(m), names = new Map(f.floors.map(n => [mj.mj_name2id(m, 5, n), n])); this.floors = names; this.things = f.things.map((t, i) => ({ ...t, ...W.free[i + 1] })); this.half = this.things.map(t => t.size / 2); calm(m, W, this.things.length, s.n, F.ball); m.opt.impratio = 50; // a block that is held does not creep out of the pads
    for (const w of an.wheels) { const k = 6 + w.i, load = rob.mass * 9.81 / an.wheels.length; if (!m.dof_frictionloss[k]) m.dof_frictionloss[k] = F.friction.rolling * load * w.r; } /* what a tyre loses while it rolls */
    const held = new Set(this.H.flatMap(h => { const all = l => [l, ...l.kids.flatMap(all)]; return all(h.link); })), first = W.top; rob.links.forEach((l, i) => { if (held.has(l)) for (let g = 0; g < m.ngeom; g++) if (m.geom_bodyid[g] === first + i) { m.geom_priority[g] = 2; m.geom_condim[g] = 4; this.grip = [...this.grip || [], g]; } }); this.pad(o.pad); this.power = o.power ? new Power(o.power.parts, o.power.fit, s, this.H) : null; // the hands bring their own friction, whatever they hold
    this.allowed = f.zones.filter(z => ['storage', 'transfer', 'spot'].includes(z.id)); this.shared = f.zones.filter(z => ['sky', 'mustika'].includes(z.id)); this.home = f.zones.find(z => z.id === 'start' && z.side === o.side); this.target = f.zones.find(z => z.id === 'transfer' && z.side === o.side); this.place();
  }
  shapes() { return shapes(this.sim.m, this.who.robot); }
  pad(mu) { const { m } = this.sim; for (const g of this.grip || []) m.geom_friction[3 * g] = mu; this.o.pad = mu; }
  place() { // everything back to where it was before the start signal
    const [x0, x1, y0, y1] = this.home.rect; this.sim.place((x0 + x1) / 2, (y0 + y1) / 2, Math.PI / 2); this.power?.reset(); this.rested = false; this.from = null; this.over = false; this.points = 0; this.events = []; this.said = 0; this.touch = { ground: false, ramp: false }; this.parked = 0; this.was = {}; this.carried = 0; this.state = this.things.map(() => ({ held: false, had: false, done: null, out: null, free: 0, how: null, no: false })); this.seen = null;
  }
  start() { if (this.from == null) { this.from = this.sim.t; } }
  get clock() { return this.from == null ? 0 : Math.min(this.F.match.seconds, this.sim.t - this.from); }
  say(kind, more = {}) { this.said++; this.events.push({ t: this.clock, kind, ...more }); if (this.events.length > 200) this.events.shift(); }
  once(kind, on, more) { if (on && !this.was[kind]) this.say(kind, more); this.was[kind] = on; }
  step() { const s = this.sim, E = this.power; if (this.over || s.fallen || E?.dead) s.cmd = [0, 0, 0]; if (s.cmd[0] || s.cmd[2]) this.start(); if (E?.f.c.guard && !E.dead) { s.cmd = E.ease(s.cmd); if (E.is === 'rest' && !this.rested) { this.rested = true; this.hands.push.fill(0); this.hands.set('lift', -1e9); } } E?.before(); if (s.step() === false) return false; if (E) { E.after(); for (const { kind, ...more } of E.news.splice(0)) this.say(kind, more); } if (s.k % LOOK === 0) this.look(); }
  pose(k) { const { d } = this.sim, q = this.things[k].q, a = d.qpos; return { p: [a[q], a[q + 1], a[q + 2]], R: quatR([a[q + 3], a[q + 4], a[q + 5], a[q + 6]]) }; }
  within(k, R) { const { p, R: M } = this.pose(k), h = this.things[k].shape === 'ball' ? [this.half[k], this.half[k]] : [0, 1].map(i => this.half[k] * (Math.abs(M[3 * i]) + Math.abs(M[3 * i + 1]) + Math.abs(M[3 * i + 2]))); return p[0] - h[0] >= R[0] && p[0] + h[0] <= R[1] && p[1] - h[1] >= R[2] && p[1] + h[1] <= R[3]; }
  look() {
    const { sim: s, who, things: L, state: S, o } = this, { d, m } = s, C = d.contact, n = d.ncon, N = L.length, on = L.map(() => ({ robot: false, floor: false, by: [], bad: null })), touch = { ground: false, ramp: false }, thing = g => { const k = who.of[m.geom_bodyid[g]]; return k > 0 && k <= N ? k - 1 : -1; };
    for (let i = 0; i < n; i++) { const c = C.get(i), a = c.geom1, b = c.geom2, live = c.efc_address >= 0, up = Math.abs(c.frame[2]), x = c.pos[0], y = c.pos[1], z = c.pos[2]; c.delete(); if (!live) continue; const A = who.of[m.geom_bodyid[a]], B = who.of[m.geom_bodyid[b]], ka = thing(a), kb = thing(b);
      if (A === 0 || B === 0) { const g = A === 0 ? b : a, k = A === 0 ? kb : ka; if (k >= 0) on[k].robot = true; else if (g === 0) touch.ground = true; else if (/^(ramp|stair)/.test(this.floors.get(g) || '')) touch.ramp = true; continue; }
      if (ka >= 0 && kb >= 0) { on[ka].by.push(kb); on[kb].by.push(ka); continue; } const k = ka >= 0 ? ka : kb; if (k < 0) continue; const g = ka >= 0 ? b : a, flat = up > .5; on[k].floor = true; if (flat && L[k].kind === 'earth' && (g === 0 || this.floors.has(g)) && !this.allowed.some(q => (q.side === L[k].side || !q.side) && Math.abs(q.z - z) < .03 && inside(q.rect, x, y, .004))) on[k].bad = [x, y, z];
    }
    this.touch = touch; const seen = new Set(); let carried = 0; // carried: everything that hangs together with the robot and stands on nothing
    for (let k = 0; k < N; k++) if (on[k].robot && !seen.has(k)) { const G = [k]; seen.add(k); for (let i = 0; i < G.length; i++) for (const j of on[G[i]].by) if (!seen.has(j)) { seen.add(j); G.push(j); } if (!G.some(j => on[j].floor)) { carried += G.length; for (const j of G) S[j].had = true; } }
    this.carried = carried; const live = this.from != null && !this.over;
    for (let k = 0; k < N; k++) { const q = S[k], w = on[k], t = L[k]; if (q.out) continue; if (w.robot) { q.held = true; q.free = s.t; q.how = { ...touch }; if (q.no && !w.floor) q.no = false; } else if (q.held && s.t - q.free > .2) q.held = false;
      if (t.kind === 'earth' && w.bad && !q.done?.bad && live) { q.done = { ...q.done, bad: s.t }; this.say('failed', { name: t.name, at: w.bad }); }
      if (live && q.had && !q.held && !q.done && !q.no && t.side !== -o.side && this.within(k, this.target.rect)) { const p = this.pose(k).p, v = d.qvel.slice(t.v, t.v + 3); if (p[2] - this.half[k] > this.target.z - .01 && Math.hypot(...v) < .05) { if (q.how?.ground) { q.no = true; this.say('early', { name: t.name }); } else { q.done = { ok: s.t }; this.points += this.F.match.transfer_points; this.say('delivered', { name: t.name, ramp: !!q.how?.ramp }); } } }
      if (q.done && !q.held && ((q.done.bad && s.t - q.done.bad > 2) || (!q.done.bad && o.take > 0 && s.t - q.done.ok > o.take))) { q.out = q.done.bad ? 'failed' : 'taken'; this.aside(k); }
    }
    if (live) { this.once('carry', carried > this.F.limits.transporter_carries, { n: carried }); if (s.k % (5 * LOOK) === 0) this.reach(); if (s.t - this.from >= this.F.match.seconds) { this.over = true; this.say('over'); } this.once('fell', !!s.fallen); }
  }
  aside(k) { const { d } = this.sim, t = this.things[k], a = this.parked++, x = this.o.side * (6.1 + .42 * Math.floor(a / 12)), y = -5 + .42 * (a % 12); d.qpos.set([x, y, this.half[k] + .001, 1, 0, 0, 0], t.q); d.qvel.fill(0, t.v, t.v + 6); d.qacc_warmstart.fill(0, t.v, t.v + 6); } // behind the fence
  reach() { // nothing of the transporter may stand over Level 1 or over the other half, and it may only stretch so far
    const s = this.sim, q = s.state.q, side = this.o.side, one = this.field.solids.find(z => z.name === 'level1').box, e = .005; let over = null; for (const [x, y] of outline(this.rob, q, s.state)) { if (x > one[0] + e && x < one[1] - e && y > one[2] + e && y < one[3] - e) over = 'level1'; else if (side * x < -e && !this.shared.some(z => inside(z.rect, x, y))) over ||= 'half'; } this.once('area', !!over, { over });
    const [l, w, h] = this.stretch = extent(this.rob, q).size, [a, b, c] = this.F.limits.stretched; this.once('size', Math.max(l, w) > a + e || Math.min(l, w) > b + e || h > c + e, { size: [l, w, h] });
  }
  /** The checks before the start signal: [{ id, ok, value, limit }] */
  checks() { const q = this.sim.set.joints.map(j => j.stand), E = extent(this.rob, q).size, L = this.F.limits, e = 5e-4; return [{ id: 'length', ok: Math.max(E[0], E[1]) <= L.start[0] + e, value: Math.max(E[0], E[1]), limit: L.start[0] }, { id: 'height', ok: E[2] <= L.start[2] + e, value: E[2], limit: L.start[2] }, { id: 'mass', ok: this.sim.set.mass <= L.mass_both, value: this.sim.set.mass, limit: L.mass_both }, ...(this.power?.f.checks || [])]; }
  /** Where every body in the drawing is: its number, place and turn. The parts of a pack that stand still are bodies too. */
  poses(out) { const { d, m } = this.sim, B = this.drawn ||= [...new Set(this.shapes().map(o => o.body))].filter(b => b > 0); out ||= new Float32Array(8 * B.length); B.forEach((b, i) => { out[8 * i] = b; out.set(d.xpos.subarray(3 * b, 3 * b + 3), 8 * i + 1); out.set(d.xquat.subarray(4 * b, 4 * b + 4), 8 * i + 4); }); return out; }
  free() { this.sim.free(); }
}
