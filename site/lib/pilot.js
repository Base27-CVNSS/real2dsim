// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.
// Drives the sample transporter through its work by itself: fetch a block from the storage, up the ramp, put it down in the transfer area, back for the next one.
// It is told the true position of the robot and of the blocks. A real robot has to find both with its sensors.
import { plan, THIN } from './rig.js';
const clip = (v, a) => Math.max(-a, Math.min(a, v)), turn = a => Math.atan2(Math.sin(a), Math.cos(a)), UP = Math.PI / 2;
class Halt extends Error { constructor(kind) { super(kind); this.kind = kind; } }
export class Pilot {
  /** match: see match.js. rig: the numbers the sample robot was made from. most: how many blocks to bring, 0 = until the time is up. */
  constructor(match, rig, most = 0) { this.m = match; this.rig = rig; this.P = plan(rig); this.most = most; this.brought = 0; this.now = 'start'; this.end = null; this.run = this.work(); }
  /** Once per 20 ms. Gives false when it has nothing more to do; end then says why. */
  tick() { if (this.end) return false; const s = this.m.sim; if (s.fallen) this.end = 'fell'; else if (this.m.power?.dead) this.end = 'power'; else if (this.m.power?.is === 'rest') this.end = 'rest'; else if (this.m.over) this.end = 'time'; else try { if (this.run.next().done) this.end ||= 'done'; } catch (e) { if (!(e instanceof Halt)) throw e; this.end = e.kind; } if (this.end) { s.cmd = [0, 0, 0]; return false; } return true; }
  get me() { const { p, R } = this.m.sim.state, k = this.m.o.side, a = Math.atan2(R[3], R[0]); return { x: k * p[0], y: p[1], a: k > 0 ? a : turn(Math.PI - a) }; } // everything is worked out for the blue side, red sees it in a mirror
  go(v, w) { const [V, , W] = this.m.sim.set.top; this.m.sim.cmd = [clip(v, V), 0, this.m.o.side * clip(w, W)]; }
  hand(lift, grip) { const H = this.m.hands; if (lift != null) H.set('lift', lift); if (grip != null) H.set('grip_left', grip); }
  *wait(s, until) { const t = this.m.sim.t; this.go(0, 0); while (this.m.sim.t - t < s) { if (until?.()) return true; yield; } return !until; }
  *lifted() { const k = this.m.hands.H.findIndex(h => h.name === 'lift'), H = this.m.hands; yield* this.wait(8, () => Math.abs(H.at[k] - H.goal[k]) < 1e-4); yield* this.wait(.12); }
  *face(a, near = .02) { const t0 = this.m.sim.t; let n = 0; while (n < 3) { const e = turn(a - this.me.a); n = Math.abs(e) < near ? n + 1 : 0; this.go(0, Math.sign(e) * Math.min(7 * Math.abs(e), .12 + Math.sqrt(5 * Math.abs(e)))); if (this.m.sim.t - t0 > 12) throw new Halt('stuck'); yield; } this.go(0, 0); }
  /** Along a straight line with heading a, ending at x, y. back: tail first. sure: asked once, 0.62 m before the end, while there is still room to stop; when it says no the robot stops and the answer is false. */
  *line(x, y, a, { back, v = 9, sure } = {}) { const t0 = this.m.sim.t, c = Math.cos(a), s = Math.sin(a), k = back ? -1 : 1; let d0 = null; while (true) { const q = this.me, d = k * ((x - q.x) * c + (y - q.y) * s), off = -(q.x - x) * s + (q.y - y) * c; d0 ??= Math.abs(d); if (d < .006) break; if (sure && d < .62) { if (!sure()) { this.go(0, 0); return false; } sure = null; } const u = Math.min(v, this.rig.speed, .04 + Math.sqrt(1.6 * d)), L = .28 + .2 * u, e = turn(a - k * Math.asin(clip(off / L, .8)) - q.a); this.go(k * u * Math.max(.2, Math.cos(e)), 2 * Math.max(u, .15) * Math.sin(e) / L); /* steers at a point of the line a little way ahead */ if (this.m.sim.t - t0 > 15 + 6 * d0) throw new Halt('stuck'); yield; } this.go(0, 0); return true; }
  *to(x, y) { const q = this.me; if (Math.hypot(x - q.x, y - q.y) < .05) return; const a = Math.atan2(y - q.y, x - q.x); yield* this.face(a, .08); yield* this.line(x, y, a); }
  next() { const { things: L, state: S, o } = this.m, z = this.m.field.zones.find(z => z.id === 'storage' && z.side === o.side); return L.map((t, k) => ({ t, k, p: this.m.pose(k).p })).filter(({ t, k }) => t.kind === 'earth' && t.side === o.side && !S[k].done && !S[k].out && !S[k].skip && this.m.within(k, z.rect)).sort((a, b) => Math.round(2 * (a.p[1] - b.p[1])) || Math.round(5 * o.side * (a.p[0] - b.p[0])) || b.p[2] - a.p[2])[0]; } // the front row first, from the ramp outwards, the upper block before the lower one
  /** How far off the fingers may be, on the side with less room: to the block between them and to the blocks beside it. */
  room(n, x, h) { const { m, rig } = this, out = rig.opening / 2 + THIN; return Math.min(rig.opening / 2 - h, ...m.things.map((t, k) => k !== n.k && t.kind === 'earth' ? m.pose(k).p : null).filter(p => p && Math.abs(p[1] - n.p[1]) < h && Math.abs(p[0] - n.p[0]) > h).map(p => Math.abs(m.o.side * p[0] - x) - h - out)); }
  /** Little room: stop in front of the block, look where the finger tips point, and back up for another go if they would touch something. */
  *aim(x, y, back, room) { const far = this.P.front + this.rig.reach; for (let i = 0; i < 4; i++) { yield* this.line(x, y, UP, { v: .5 }); yield* this.wait(.1); const q = this.me, e = turn(q.a - UP); if (Math.abs(q.x - far * Math.sin(e) - x) < Math.max(.0015, room - .002) && Math.abs(e) < .012) return; yield* this.line(x, back, UP, { back: true }); } }
  *work() {
    const { P, m } = this, lane = 4.75, yard = 3.55, run = 3.2, ramp = 3.5, shut = P.shut, rise = h => Math.max(0, h - P.low), target = m.target.rect; let first = true; m.start();
    while (!this.most || this.brought < this.most) {
      const n = this.next(); if (!n) return; const h = m.half[n.k], x = m.o.side * n.p[0], y = n.p[1], z = n.p[2]; if (rise(z) > this.rig.stroke) { m.state[n.k].skip = true; continue; } // out of reach of the lift
      this.now = 'fetch'; this.hand(rise(z), 0); if (first) { yield* this.to(lane, -3.2); yield* this.face(UP, .06); yield* this.line(lane, 2.8, UP); first = false; } yield* this.to(x, run); yield* this.face(UP); yield* this.lifted(); const room = this.room(n, x, h), end = y - h - P.front - .003, sure = () => { const q = this.me, e = turn(q.a - UP); return Math.abs(e) < .065 && Math.abs(q.x - (P.front + this.rig.reach) * Math.sin(e) - x) < room - .002; }; if (room < .01 || !(yield* this.line(x, end, UP, { v: .8, sure }))) { yield* this.aim(x, end - this.rig.reach - .037, run - .15, room); yield* this.line(x, end, UP, { v: .4 }); } // a robot that comes in crooked, or with little room, takes aim first
      this.now = 'grip'; this.hand(null, shut); yield* this.wait(.45); this.now = 'lift'; this.hand(rise(z) + .06); yield* this.lifted(); if (m.pose(n.k).p[2] - z < .03) { this.hand(null, 0); throw new Halt('slipped'); }
      yield* this.line(x, yard, UP, { back: true }); this.hand(rise(h + .16)); this.now = 'carry'; const west = Math.PI; if (x - ramp > .03) { yield* this.face(west, .05); yield* this.line(ramp, yard, west); } yield* this.face(UP + .75 * Math.PI, .3); yield* this.face(-UP); yield* this.line(ramp, target[2] + .04 + 2 * h + P.front, -UP);
      if (!m.state[n.k].held) { m.state[n.k].skip = true; this.hand(null, 0); this.now = 'lost'; } else { this.now = 'place'; this.hand(rise(h) - .002); yield* this.lifted(); this.hand(null, 0); yield* this.wait(.5); this.brought++; }
      this.now = 'back'; yield* this.line(ramp, target[3] + .1, -UP, { back: true }); this.hand(rise(.3)); yield* this.line(ramp, yard, -UP, { back: true });
    }
  }
}
