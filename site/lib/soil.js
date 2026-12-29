// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Ground that gives way under the feet. Off unless a person picks a soil; the measured ground is never edited.
// A foot keeps its normal MuJoCo contact with the height field. Its push is compared with what the soil carries at that depth, p = k z^n.
// Pushes harder than that lower the few cells under the foot. They never rise again, so a footprint stays until the robot is set down anew.
// The soils are fits to plate tests on ONE DRY SAND packed in different ways (Terramechanics
// Reference Data, UW-Madison, CC BY 4.0, zenodo.org/records/24634640): not mud, not wet, and not measured on this ground.
// A flat foot is weighed patch by patch, and so is a wheel, taken as a hard cylinder (Bekker): where it has rolled, only the front half still finds soil to press on.
// kit/real2dsim_env.py holds the same steps in Python: change both together.
import { T } from './lang.js'; import { face, rim, parts, wrap, over, outline, hull } from './sole.js';
export const SOILS = { firm: [1977225.4, .5019], medium: [1924476.1, .6910], loose: [371495.2, .8914] }; // k in Pa/m^n, n
/** Into how many parts each way a cell of the ground is split, so that the cells are about as small as a foot: 3 for 5 cm, 1 for 2 cm. Soles and wheels are wider and touch many cells at once: 2 for 5 cm. */
export const split = (cell, sole) => Math.max(1, Math.floor((sole ? 2 : 3) * cell / .05 + .5));
const SOLREF = [.008, 1.05], SOLIMP = [.9, .9, .001], EVERY = 2, TAU = .02, VMAX = .15, VMIN = .02, WINDOW = 3, LONG = 5, WIDE = .0355; // WIDE: how far round each point of its rim a wheel cuts at least, m. That of cells of 2.5 cm: with less, the bank ahead of the wheel would hold it harder the finer the map is
const SPAN = .85; // how much of the length that touches is drawn as deep as the middle: the ends of a round wheel stand higher

/** The same surface on a finer grid: MuJoCo makes two triangles of a cell, split from its lower left to its upper right corner. */
export function finer(g, R = split(g.cell)) {
  const nx = (g.nx - 1) * R + 1, ny = (g.ny - 1) * R + 1, z = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = Math.min(g.nx - 2, Math.floor(i / R)), r = Math.min(g.ny - 2, Math.floor(j / R)); z[j * nx + i] = tri(g.z, r * g.nx + c, g.nx, i / R - c, j / R - r); } return { nx, ny, z };
}
const tri = (z, k, nx, a, b) => { const p = z[k], s = z[k + nx + 1]; return a >= b ? p + a * (z[k + 1] - p) + b * (s - z[k + 1]) : p + b * (z[k + nx] - p) + a * (s - z[k + nx]); };

export const LEVELS = { get firm() { return T('Chắc, Go2 đứng yên lún khoảng 5 mm', 'Firm, a standing Go2 sinks about 5 mm'); }, get medium() { return T('Vừa, Go2 đứng yên lún khoảng 9 mm', 'Medium, a standing Go2 sinks about 9 mm'); } }, SOFT = new Set(['cong-truong']), sinks = g => !!g && (SOFT.has(g.id) || !!g.own); // offered on the page, and on every map a visitor brings: only its owner knows what it is made of. firm passed every limit; medium missed the page = Python one at 2 of 12 places and is here by the owner's decision

export class Soil {
  constructor(mj, m, d, feet, name) { // feet: [{ geom, r }] for balls, or what soles() of sole.js gives
    const [k, n] = SOILS[name], h = m.geom_dataid[0], s = m.hfield_size, p = m.geom_pos; Object.assign(this, { mj, m, d, k, n, name, nr: m.hfield_nrow[h], nc: m.hfield_ncol[h], rx: s[4 * h], ry: s[4 * h + 1], zs: s[4 * h + 2], pos: [p[0], p[1], p[2]] });
    this.dx = 2 * this.rx / (this.nc - 1); this.dy = 2 * this.ry / (this.nr - 1); this.source = Float32Array.from(m.hfield_data.subarray(0, this.nr * this.nc)); this.dt = m.opt.timestep * EVERY; this.zz = [0]; for (let i = 0; i < 400; i++) this.zz.push(1e-5 * (.2 / 1e-5) ** (i / 399));
    this.feet = feet.map(f => ({ ...f, hist: Array(f.geoms ? LONG : WINDOW).fill(0), F: 0, ...(f.geoms ? { deep: 0, roll: 0, last: null, area: 0 } : { cap: this.zz.map(z => this.unit(f.r, z)) }), off: 0, print: null })); for (const f of feet) if (!f.geoms) { m.geom_solref.set(SOLREF, 2 * f.geom); m.geom_solimp.set(SOLIMP, 5 * f.geom); } this.t = 0; this.prints = []; this.of = new Map(this.feet.flatMap(f => (f.geoms || [f.geom]).map(g => [g, f]))); this.limbs = parts(m, feet.filter(f => !f.geoms).map(f => f.geom)); this.down = []; // down: the parts that have touched the ground so far
  }
  unit(r, z) { // push for k = 1 when the lowest point of the ball is z under the untouched surface
    if (z <= 0) return 0; const a = z < r ? Math.sqrt(2 * r * z - z * z) : r, h = a / 199; let s = 0, was = 0; for (let i = 0; i < 200; i++) { const x = i * h, v = Math.max(0, z - (r - Math.sqrt(Math.max(0, r * r - x * x)))) ** this.n * 2 * Math.PI * x; if (i) s += (was + v) * h / 2; was = v; } return s;
  }
  law(f, F) { const L = f.cap, c = F / this.k, z = this.zz; let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (L[m] < c) a = m + 1; else b = m; } return a === 0 ? 0 : a >= L.length ? z.at(-1) : z[a - 1] + (z[a] - z[a - 1]) * (c - L[a - 1]) / (L[a] - L[a - 1]); }
  sourceZ(x, y) { const u = Math.min(Math.max((x - this.pos[0] + this.rx) / this.dx, 0), this.nc - 1.001), v = Math.min(Math.max((y - this.pos[1] + this.ry) / this.dy, 0), this.nr - 1.001), i = Math.floor(v), j = Math.floor(u); return this.pos[2] + this.zs * tri(this.source, i * this.nc + j, this.nc, u - j, v - i); }
  depth(f) { if (f.geoms) return f.deep; const p = this.d.geom_xpos, k = 3 * f.geom; return this.sourceZ(p[k], p[k + 1]) - (p[k + 2] - f.r); }
  ready() { for (const f of this.limbs.values()) if (!f.P) return wrap(this.m, f); } // makes the patches of one more part, for the page to do in quiet moments: some 20 ms each, too long in the middle of a fall
  step() { // after every mj_step
    const half = ++this.t % EVERY > 0, both = !!this.feet[0]?.geoms || this.down.length > 0; if (half && !both) return; const { d, feet } = this; /* both: soles and parts can hop along with the steps of the simulation, so their push is the mean of two steps in a row. A ball is read once */ for (const f of feet) { if (half && !f.geoms) continue; f.was = f.now; f.now = 0; f.pen = 0; f.over = !!f.geoms && over(f, d); } for (const f of this.down) { f.was = f.now; f.now = 0; f.pen = 0; } const n = d.ncon;
    if (n) { const C = d.contact, ef = d.efc_force; for (let i = 0; i < n; i++) { const c = C.get(i), g1 = c.geom1, g2 = c.geom2, o = g1 === 0 ? g2 : g2 === 0 ? g1 : -1, own = this.of.get(o); let f = own && !own.over ? own : null; if (!f && o >= 0 && !(this.side && this.side(o, c, half))) { f = this.limbs.get(o); if (f && !this.down.includes(f)) { if (!f.P) wrap(this.m, f); this.down.push(f); } } if (f && !(half && !f.geoms)) { const R = c.frame, a = c.efc_address; if (a >= 0) f.now += Math.abs(R[2] * ef[a] + (c.dim > 1 ? R[5] * ef[a + 1] + R[8] * ef[a + 2] : 0)); f.pen = Math.max(f.pen, -c.dist * Math.abs(R[2])); } c.delete(); } C.delete(); }
    if (half) return; if (both) for (const f of [...feet, ...this.down]) if (f.geoms) f.now = (f.now + (f.was || 0)) / 2; this.sink(d.geom_xpos); for (const f of this.down) this.tread(f, this.push(f));
  }
  push(f) { f.hist[(this.t / EVERY) % LONG] = f.now; const m = f.hist.slice().sort((a, b) => a - b)[LONG >> 1]; return f.F = Math.min(m, f.hist.reduce((a, b) => a + b, 0) / LONG); } // of a sole, a wheel or a part: the middle one of five readings leaves a spike out, their mean leaves out how it hops
  sink(p) { // feet pushing with f.now, f.pen deep in the surface, at p
    const { feet, dt } = this, slot = (this.t / EVERY) % WINDOW;
    for (const f of feet) {
      if (f.geoms) { this.tread(f, this.push(f)); continue; } f.hist[slot] = f.now; const F = f.F = f.hist.slice().sort((a, b) => a - b)[WINDOW >> 1]; const x = p[3 * f.geom], y = p[3 * f.geom + 1], z = p[3 * f.geom + 2]; // median: a one-step spike must not dig
      const u = (x - this.pos[0] + this.rx) / this.dx, v = (y - this.pos[1] + this.ry) / this.dy, i = Math.round(v), j = Math.round(u); if (i < 2 || i >= this.nr - 2 || j < 2 || j >= this.nc - 2) continue;
      if (F <= 1e-3 || f.now <= 0 || f.pen <= 0) { if (f.print && ++f.off > 8) { this.prints.push(f.print); f.print = null; } continue; }
      const low = z - f.r, depth = this.sourceZ(x, y) - low, want = this.law(f, F, i, j); f.off = 0; if (f.print && Math.hypot(f.print[0] - x, f.print[1] - y) > f.r) { this.prints.push(f.print); f.print = null; } if (depth > .001 && (!f.print || depth > f.print[2])) f.print = [x, y, depth, f.r];
      if (want <= depth) continue; const go = Math.min((want - depth) * dt / TAU, VMAX * dt, Math.max(.4 * f.pen, VMIN * dt)); this.press(i, j, u, v, low + f.pen - go, f.r); // never far away from the foot, never stuck behind a stiff contact
    }
  }
  /** The law under a sole, for the cell in the middle of its load. b: the shorter side of the sole. */
  soil(i, j, b) { return { k: this.k, n: this.n, most: .2 }; } // the plate tests give one k: how it changes with the size of a sole on this sand is not known
  /** A flat foot or a wheel that pushes with F: what do its patches carry where they are, and how much further must they go? */
  tread(f, F) {
    const { d, dt, nr, nc } = this, lost = () => { if (++f.off > 8) { if (f.print) { if (f.wheel) this.piece(f); else this.prints.push(f.print); } f.print = f.from = null; f.roll = 0; f.last = null; f.area = 0; f.put = null; f.calm = 0; } }; if (F <= 1e-3 || f.now <= 0 || f.pen <= 0) return lost(); f.off = 0; (f.wheel ? rim : face)(f, d, f.pen); const { X, Y, Z } = f, S = f.S ||= new Float64Array(f.n), q = this.m.hfield_data; const air = f.air = this.settle(f, q); let top = 0; for (let i = 0; i < f.n; i++) { S[i] = this.sourceZ(X[i], Y[i]) - Z[i]; if (S[i] > S[top]) top = i; } // S: how deep the ground under each patch has been pressed
    const u = (X[top] - this.pos[0] + this.rx) / this.dx, v = (Y[top] - this.pos[1] + this.ry) / this.dy, i = Math.floor(v + .5), j = Math.floor(u + .5); if (i < 2 || i >= nr - 2 || j < 2 || j >= nc - 2) return; const s = this.soil(i, j, f.b); f.deep = Math.max(0, S[top] + air); const { k, n } = s || { k: 0, n: 1 }, bear = f.wheel ? this.arc(f, k, n) : this.flat(f, k, n, q); this.mark(f); if (!s || bear(0) >= F) return;
    let a = 0, b = VMAX * TAU; if (bear(b) < F) a = b; else for (let c = 0; c < 18; c++) { const w = (a + b) / 2; if (bear(w) < F) a = w; else b = w; } const go = Math.min(a * dt / TAU, VMAX * dt, Math.max(.4 * f.pen, VMIN * dt), s.most - S[top] - air); const packed = f.wheel && a > s.most - S[top]; if (go > 0 || packed) this.splat(f, Math.max(0, go), q, top, packed && s.most);
  }
  /** A patch is the middle of a piece of the shape, so over an edge or a corner all of them float a little above the ground that the shape does touch. air: by how much. What they carry is worked out where they really are, but the ground is cut where the shape touches it. G: how far each patch then is from the ground as it is now. */
  settle(f, q) { if (f.wheel) return 0; const { X, Y, Z } = f, G = f.G ||= new Float64Array(f.n); let air = 1e9; for (let i = 0; i < f.n; i++) { G[i] = Z[i] - this.zAt(q, X[i], Y[i]); if (G[i] < air) air = G[i]; } if (!(air > 0)) return 0; for (let i = 0; i < f.n; i++) G[i] -= air; return air; }
  /** What a flat sole carries once it stands w lower. A patch that has been lifted off its own print carries nothing. */
  flat(f, k, n, q) {
    const { S, A, U, V, G } = f, reach = 1.42 * Math.max(this.dx, this.dy), gap = f.gap ||= new Float64Array(f.n); f.area = 0; for (let i = 0; i < f.n; i++) { gap[i] = G[i] - .001 - Math.hypot(U[i], V[i]) * reach; if (gap[i] <= 0 && S[i] > 0) f.area += A[i]; }
    return w => { let F = 0; for (let i = 0; i < f.n; i++) if (gap[i] <= w && S[i] + w > 0) F += A[i] * (S[i] + w) ** n; return k * F; };
  }
  /** What a wheel carries once it stands w lower: the soil it meets is compared with the untouched ground, piece by piece round the rim. roll: how far it has rolled one way since it was set down. */
  arc(f, k, n) {
    const { S, H, lines } = f, N = H.length, g = 3 * f.geom, p = Array.from(this.d.geom_xpos.subarray(g, g + 3)), l = Math.max(.005, Math.sqrt(2 * f.r * f.deep)); if (f.last) f.roll = Math.min(l, Math.max(-l, f.roll + (p[0] - f.last[0]) * f.go[0] + (p[1] - f.last[1]) * f.go[1] + (p[2] - f.last[2]) * f.go[2])); f.last = p;
    let c = 0, m = 0, top = 0; for (let i = 0; i < f.n; i++) { const h = H[Math.floor(i / lines)]; if (S[i] > 0) { c += S[i] * h; m += S[i]; } if (S[i] > S[top]) top = i; } c = f.mid = m > 0 ? c / m : H[Math.floor(top / lines)]; const way = Math.sign(f.roll), gone = Math.abs(f.roll) / l, share = f.share ||= new Float64Array(N); for (let i = 0; i + 1 < N; i++) { const front = Math.min(1, Math.max(0, .5 + ((H[i] + H[i + 1]) / 2 - c) * way / (H[i + 1] - H[i]))); share[i] = (H[i + 1] - H[i]) * f.across * (front + (1 - front) * (1 - gone)); }
    return w => { let F = 0; for (let j = 0; j < lines; j++) { let a = S[j] + w, A = a > 0 ? a ** (n + 1) : 0; for (let i = 1; i < N; i++) { const b = S[i * lines + j] + w, B = b > 0 ? b ** (n + 1) : 0; if (a > 0 || b > 0) F += share[i - 1] * (Math.abs(b - a) > 1e-9 ? (B - A) / ((n + 1) * (b - a)) : Math.max(0, a) ** n); a = b; A = B; } } return k * F; }; // the depth between two points round the rim is a straight line: this is its exact sum
  }
  zAt(q, x, y) { const u = Math.min(Math.max((x - this.pos[0] + this.rx) / this.dx, 0), this.nc - 1.001), v = Math.min(Math.max((y - this.pos[1] + this.ry) / this.dy, 0), this.nr - 1.001), i = Math.floor(v), j = Math.floor(u); return this.pos[2] + this.zs * tri(q, i * this.nc + j, this.nc, u - j, v - i); }
  /** Lowers the ground under every patch by `go`, and the cells around it, or the facets between them would cut into the sole. Under a sole the cut leans the way the sole does where it stands deepest (patch `top`), or it would eat into the ground uphill. Under a wheel each point cuts along its own part of the rim and no deeper than that point has gone: the bank ahead of the wheel has to stay, it is what holds a wheel back. Where the soil under it is packed as far as it goes, the wheel still presses that bank. */
  splat(f, go, q, top, most) {
    const { dx, dy, nr, nc, zs } = this, { X, Y, Z, S, U, V } = f, own = f.wheel, reach = Math.max(1.42 * Math.max(dx, dy), own ? WIDE : 0), z0 = this.pos[2], n = f.wheel ? f.H.length : f.n, base = f.shell ? (f.Z.reduce((a, b) => Math.min(a, b)) - (f.air || 0) - go - z0) / zs : 0, step = f.wheel ? Math.max(1, Math.floor(.4 * Math.max(dx, .025) / (f.r * 2 * 1.3 / (n - 1)))) : 1, l = f.wheel ? f.lines : 1; // a wheel has far more points round its rim than the ground has cells: away from the contact a few of them will do
    for (let h = 0; h < n; h++) for (let w = 0; w < l; w++) { const o = h * l + w; if (S[o] + go + (f.air || 0) < (h % step ? 0 : -.01) || (f.shell && !(f.A[o] > 0))) continue; const u = (X[o] - this.pos[0] + this.rx) / dx, v = (Y[o] - this.pos[1] + this.ry) / dy, z = (Z[o] - (f.air || 0) - go - z0) / zs, s = own || f.shell ? o : top, gx = U[s] * dx / zs, gy = V[s] * dy / zs, more = most ? Math.min(f.pen, (S[top] - S[o]) / 2) / zs : 0, deep = most ? Math.min(most, Math.max(0, S[o] + go) + more * zs) / zs : own ? Math.max(0, S[o] + go) / zs : 9, a1 = Math.min(nr - 1, Math.floor(v + reach / dy)), b1 = Math.min(nc - 1, Math.floor(u + reach / dx)); for (let a = Math.max(0, Math.ceil(v - reach / dy)); a <= a1; a++) for (let b = Math.max(0, Math.ceil(u - reach / dx)); b <= b1; b++) { const c = a * nc + b, e = Math.max(0, base, z - more + gx * (b - u) + gy * (a - v), this.source[c] - deep); if (e < q[c] && ((a - v) * dy) ** 2 + ((b - u) * dx) ** 2 < reach * reach) q[c] = e; } }
  }
  /** Keeps the print of a sole: [x, y, depth, size, outline, is it a piece of a track]. A foot leaves one where it stood deepest, a wheel a track in short pieces. Rolling ahead they lie edge to edge (true). A wheel dragged sideways, as when a car turns on the spot, wipes a strip as long as the part of it that touches, so there a piece takes in that length too (2). */
  piece(f) { const [a, b, u, v] = f.from, [l, r, x, y] = f.here, go = Math.hypot(x - u, y - v); const z = f.print[2]; if (!(z > .001 && go > .002 && go < 2 * f.r)) return; const w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, slip = Math.abs((x - u) * (b[0] - a[0]) + (y - v) * (b[1] - a[1])) / (w * go), c = SPAN * slip * Math.sqrt(Math.max(0, z * (2 * f.r - z))); let E = [...a, ...b, ...r, ...l], how = true; if (c > .005) { const long = (p, q) => { const m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, i = -(q[1] - p[1]) / m * c, j = (q[0] - p[0]) / m * c; return [p, q].flatMap(e => [[e[0] + i, e[1] + j], [e[0] - i, e[1] - j]]); }; E = hull([...long(a, b), ...long(l, r)]).flat(); how = 2; } this.prints.push([(x + u) / 2, (y + v) / 2, z, f.b / 2, E, how]); }
  mark(f) {
    const { d } = this, z = f.deep; if (f.wheel) {
      const g = 3 * f.geom, [x, y] = [0, 1].map(i => d.geom_xpos[g + i] + f.mid * f.go[i]), a = [d.geom_xmat[3 * g + 2], d.geom_xmat[3 * g + 5]], side = s => [x + s * f.b / 2 * a[0], y + s * f.b / 2 * a[1]]; if (!f.from || !f.print) { f.from = [side(-1), side(1), x, y]; f.print = [x, y, 0, f.b / 2, null]; }
      f.print[2] = Math.max(f.print[2], z); f.here = [side(-1), side(1), x, y]; if (Math.hypot(x - f.from[2], y - f.from[3]) < Math.max(.04, f.r / 4)) return; this.piece(f); f.from = f.here; f.print = [x, y, z, f.b / 2, null]; return;
    }
    if (f.shell) { // a part that lies there: once, when it goes no deeper, and again where it slides to
      if (z > (f.most || 0) + .001) { f.most = z; f.calm = 0; return; } if (++f.calm % 25 || !(z > .001)) return; f.most = z; const E = outline(f), x = E.reduce((s, e) => s + e[0], 0) / E.length, y = E.reduce((s, e) => s + e[1], 0) / E.length; if (E.length < 3 || (f.put && z < f.put[2] + .005 && Math.hypot(f.put[0] - x, f.put[1] - y) < f.size / 3)) return; f.put = [x, y, z, f.b / 2, E.flat()]; this.prints.push(f.put); return;
    }
    if (!(z > .001)) return; const b = f.body, R = d.xmat.subarray(9 * b, 9 * b + 9), O = d.xpos.subarray(3 * b, 3 * b + 3), at = f.edge.map(e => [O[0] + R[0] * e[0] + R[1] * e[1] + R[2] * e[2], O[1] + R[3] * e[0] + R[4] * e[1] + R[5] * e[2]]), cx = at.reduce((s, e) => s + e[0], 0) / at.length, cy = at.reduce((s, e) => s + e[1], 0) / at.length; if (f.print && Math.hypot(f.print[0] - cx, f.print[1] - cy) > f.size / 3) { this.prints.push(f.print); f.print = null; } if (!f.print || z > f.print[2]) { let on = 0, all = 0; for (let i = 0; i < f.n; i++) if (f.A[i] > 0) { all++; if (f.S[i] > .3 * z) on++; } const E = on < .6 * all ? outline(f) : at; f.print = E.length > 2 ? [cx, cy, z, f.b / 2, E.flat()] : null; } // a sole or a belly that only meets the high spots leaves the shape of those
  }
  press(i, j, u, v, base, r) {
    const { dx, dy, nr, nc, zs } = this, q = this.m.hfield_data, reach = 1.42 * Math.max(dx, dy), ri = Math.floor(r / dy) + 3, rj = Math.floor(r / dx) + 3, z0 = this.pos[2];
    for (let a = Math.max(0, i - ri); a < Math.min(nr, i + ri + 1); a++) for (let b = Math.max(0, j - rj); b < Math.min(nc, j + rj + 1); b++) { let s = Math.hypot((a - v) * dy, (b - u) * dx); if (s >= r + reach) continue; s = Math.max(0, s - reach); const e = Math.min(1, Math.max(0, (base + r - Math.sqrt(Math.max(0, r * r - s * s)) - z0) / zs)); if (e < q[a * nc + b]) q[a * nc + b] = e; } // a facet between two cells must not cut into the foot
  }
  rut(a, b) { return (this.source[a * this.nc + b] - this.m.hfield_data[a * this.nc + b]) * this.zs; }
  restore() { this.m.hfield_data.set(this.source); this.prints = []; this.t = 0; for (const f of this.feet) { f.hist.fill(0); f.F = 0; f.off = 0; f.print = null; if (f.geoms) { f.deep = f.roll = f.area = 0; f.last = f.from = null; } } for (const f of this.down) { f.hist.fill(0); f.F = f.now = f.deep = f.area = f.off = f.calm = f.most = 0; f.put = null; } this.down = []; }
}
