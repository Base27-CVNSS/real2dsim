// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: Apache-2.0
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     https://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// Rubber feet and hard bodies: who carries which grip, where a robot that lies on a slope starts to slide, whether the Python kit says the same, and whether the page lets it slide on.   node test/grip.mjs   (ONLY=sole|slope|kit|rest|page runs one part. PYTHON: the python with mujoco)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { gunzipSync, gzipSync } from 'node:zlib'; import { load } from './robot.mjs'; import { engine, ground } from './walk.mjs'; import { Sim } from '../site/lib/sim.js'; import { rubber } from '../site/lib/sole.js'; import { sceneXML, hfieldFile } from '../site/lib/ground.js'; import { robotFiles } from '../site/lib/package.js'; import { Wet, CALM, CLASSES } from '../site/lib/weather.js'; import { TABLE } from '../site/lib/weather_table.js'; import { rolling, LIE, MOST } from '../site/lib/still.js';
const part = p => !process.env.ONLY || process.env.ONLY === p, mj = await engine(), LIST = JSON.parse(fs.readFileSync('site/robots/robots.json')); let bad = 0; const say = (n, ok, more = '') => { bad += !ok; console.log(ok ? 'ok  ' : 'FAIL', n.padEnd(50), more); };
const make = (g, id, wet) => { const r = LIST.find(q => q.id === id); return new Sim(mj, g, load(`site/robots/${r.urdf}`), { wet, setup: r.setup ? { ready: JSON.parse(fs.readFileSync(`site/robots/${r.setup}`)) } : {} }); }, sky = (id, o = {}) => { const { vi, en, ...w } = TABLE.presets[id]; return { ...CALM, ...w, wind: 0, ...o }; };
const slope = (deg, surface) => { const nx = 320, ny = 100, cell = .05, t = Math.tan(deg * Math.PI / 180), x0 = -12, y0 = -2.5, z = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = (x0 + (i + .5) * cell) * t; return { g: { id: 'slope', name: 'slope', own: true, stats: {}, nx, ny, cell, x0, y0, z, state: new Uint8Array(nx * ny).fill(1), boxes: [], walk: [[0, 0, 0, 0], [1, 3, 0, 3 * t]] }, cls: new Uint8Array(nx * ny).fill(CLASSES.indexOf(surface)) }; };
const tip = s => { const q = s.d.qpos, [A, B, C, D] = [q[3], q[4], q[5], q[6]], c = Math.cos(.85), n = Math.sin(.85); q[3] = A * c - B * n; q[4] = A * n + B * c; q[5] = C * c + D * n; q[6] = D * c - C * n; q[2] += .12; mj.mj_forward(s.m, s.d); s.weather.restart(); }, once = s => { mj.mj_step(s.m, s.d); s.soil?.step(); s.weather.step(); };

// ---------- every ready robot: as many soles as feet or tyres, and nothing else is rubber
if (part('sole')) { const g = ground('duong-nhua'), want = { go2: [4, /_calf$/], spotmicro: [4, /_toe_link$/], unitree_g1: [2, /ankle_roll/], booster_t1: [2, /foot_link$/], clearpath_husky_a200: [4, /wheel/], clearpath_jackal_j100: [4, /wheel/] };
  for (const r of LIST) { const s = make(g, r.id), R = rubber(mj, s.m, s.d, s.set), on = new Set(), W = want[r.id]; let n = 0, all = 0; for (let i = 0; i < s.m.ngeom; i++) if (s.m.geom_bodyid[i] > 0) { all++; if (R[i]) { n++; on.add(s.m.body(s.m.geom_bodyid[i]).name); } } say(`rubber of ${r.id}`, W ? on.size === W[0] && [...on].every(b => W[1].test(b)) && n < all : on.size === (s.set.wheels || s.set.feet).length, `${n} of ${all} shapes, on ${[...on].join(' ')}`); s.free(); } }

// ---------- a robot that lies there slides from the angle whose tangent is the grip of its body, one that stands from that of its feet
if (part('slope')) for (const [id, w, surface, how, holds, slides] of [['go2', 'frost', 'packed_gravel', 'lies', 7, 10], ['spotmicro', 'frost', 'packed_gravel', 'lies', 7, 10], ['go2', 'frost', 'packed_gravel', 'stands', 12, 16], ['go2', 'ice', 'asphalt', 'lies', 1.5, 4]]) {
  const far = [holds, slides].map(deg => { const { g, cls } = slope(deg, surface), wet = new Wet(g, cls).set(sky(w)), s = make(g, id, wet), q = s.d.qpos; if (how === 'lies') tip(s); for (let i = 0; i < 1500; i++) once(s); const a = [q[0], q[1]]; for (let i = 0; i < 1500; i++) once(s); const o = Math.hypot(q[0] - a[0], q[1] - a[1]); s.free(); return o; }), u = new Wet(slope(0, surface).g, slope(0, surface).cls).set(sky(w)), mu = how === 'lies' ? u.shell[0] : u.mu[0]; say(`${id} ${how}, ${w}, ${surface}`, far[0] < .03 && far[1] > .5, `grip ${mu.toFixed(3)}, so ${(Math.atan(mu) * 57.3).toFixed(1)} deg: at ${holds} deg ${(100 * far[0]).toFixed(1)} cm in 3 s, at ${slides} deg ${(100 * far[1]).toFixed(0)} cm`); }

// ---------- the Python kit: the same shapes are rubber, the same grip in every cell and on every part
if (part('kit')) { const id0 = 'duong-nhua', g0 = ground(id0), raw = gunzipSync(fs.readFileSync(`site/data/${id0}.surface.gz`)), cls = new Uint8Array(raw), D = fs.mkdtempSync(path.join(os.tmpdir(), 'r2d-grip-')), { z, state, boxes, ...info } = g0, bits = new Uint8Array(Math.ceil(state.length / 8)); state.forEach((v, k) => { if (v) bits[k >> 3] |= 1 << (k & 7); });
  const W = { frost: sky('frost'), ice: sky('ice'), snow: sky('snow'), rain: sky('rain'), slippery: sky('frost', { grip: .1 }), good: sky('ice', { grip: .9 }) }, ids = LIST.map(r => r.id); for (const id of ids) { const F = path.join(D, id); fs.mkdirSync(F); const s = make(g0, id); fs.writeFileSync(`${F}/scene.xml`, sceneXML(g0)); fs.writeFileSync(`${F}/ground.hf`, hfieldFile(g0)); fs.writeFileSync(`${F}/ground.json`, JSON.stringify(info)); fs.writeFileSync(`${F}/ground_seen.bits`, bits); fs.writeFileSync(`${F}/ground_surface.gz`, gzipSync(raw)); for (const [n, x] of Object.entries(robotFiles(s.rob, s.an, s.set, g0.cell))) fs.writeFileSync(`${F}/${n}`, x); fs.writeFileSync(`${F}/robot.json`, JSON.stringify(s.set)); s.free(); }
  fs.writeFileSync(`${D}/w.json`, JSON.stringify(W)); fs.writeFileSync(`${D}/run.py`, `import sys, json, pathlib, numpy as np
sys.path.insert(0, sys.argv[1])
import real2dsim_env as E
D = pathlib.Path(sys.argv[2]); W = json.loads((D / "w.json").read_text()); out = {}
for f in sorted(p for p in D.iterdir() if p.is_dir()):
    for name, w in W.items():
        if name not in ("frost", "ice") and f.name != "go2": continue
        e = E.Env(f, weather=w); q = e.weather
        if f.name == "go2": (e.wet.mu.astype("<f4")).tofile(D / f"{name}.mu"); (e.wet.shell.astype("<f4")).tofile(D / f"{name}.shell")
        out[f.name + " " + name] = dict(sole=[int(i) for i in q.own[q.sole]], F=[float(v) for v in e.m.geom_friction[q.own, 0]])
(D / "out.json").write_text(json.dumps(out))
`); execFileSync(process.env.PYTHON || 'python', ['-B', '-X', 'utf8', `${D}/run.py`, path.resolve('kit'), D], { stdio: ['ignore', 'inherit', 'inherit'] }); const P = JSON.parse(fs.readFileSync(`${D}/out.json`));
  for (const [n, w] of Object.entries(W)) { const wet = new Wet(g0, cls).set(w); for (const k of ['mu', 'shell']) { const b = fs.readFileSync(`${D}/${n}.${k}`), v = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); let e = 0; v.forEach((x, i) => { e = Math.max(e, Math.abs(x - wet[k][i])); }); say(`Python, ${n}: ${k === 'mu' ? 'rubber' : 'hard parts'}`, v.length === wet[k].length && e < 1e-6, `largest difference ${e.toExponential(1)} in ${v.length} cells`); } }
  for (const [key, p] of Object.entries(P)) { const [id, n] = key.split(' '); if (!['frost', 'ice'].includes(n)) continue; const s = make(g0, id, new Wet(g0, cls).set(W[n])), q = s.weather, sole = q.own.filter((_, i) => q.sole[i]), F = q.own.map(i => s.m.geom_friction[3 * i]); let e = 0; F.forEach((v, i) => { e = Math.max(e, Math.abs(v - p.F[i])); }); say(`Python, ${id} in ${n}`, sole.join() === p.sole.join() && F.length === p.F.length && e < 1e-6, `${sole.length} soles, ${F.length} parts, grip of a part within ${e.toExponential(1)}`); s.free(); }
  fs.rmSync(D, { recursive: true }); }

// ---------- after a fall: time runs while the robot slides, and stops once it lies still, off the map, or after MOST seconds
if (part('rest')) for (const [name, deg, w, ok] of [['lies on frosted gravel, 4 deg', 4, 'frost', (t, x) => t < LIE + 1 && Math.abs(x) < 1], ['slides down frosted gravel, 14 deg', 14, 'frost', (t, x, off) => off && t < MOST], ['creeps down ice, 3 deg', 3, 'ice', (t, x, off) => off && t > 5]]) { const { g, cls } = slope(deg, w === 'ice' ? 'asphalt' : 'packed_gravel'), s = make(g, 'go2', new Wet(g, cls).set(sky(w))); tip(s); let n = 0; const x0 = s.d.qpos[0]; while (rolling(s, () => once(s)) && n < 4e4) n++; const t = n * s.dt, x = s.d.qpos[0] - x0, off = s.d.qpos[0] < g.x0 || Math.abs(s.d.qpos[1]) > 2.5; say(name, ok(t, x, off), `stopped after ${t.toFixed(1)} s, ${Math.abs(x).toFixed(1)} m further${off ? ', off the map' : ''}`); s.free(); }

if (part('rest')) for (const [name, v, shake, want] of [['still moving after a minute', .02, 0, MOST], ['trembles on the spot', 0, .1, LIE], ['lies still', 0, 0, .5]]) { const d = { qpos: [0, 0, 0], qvel: [v || shake] }, s = { d, dt: .002, g: { x0: -9, y0: -9, nx: 18, ny: 18, cell: 1 } }; let n = 1; while (rolling(s, () => { d.qpos[0] += v * s.dt; }) && n < 1e5) n++; say(name, Math.abs(n * s.dt - want) < .02, `time runs for ${(n * s.dt).toFixed(1)} s`); }

// ---------- the page: ten seconds without a command, time stands still for a robot that stands, not for one that slides
if (part('page')) { const inbox = []; globalThis.postMessage = m => { inbox.push(m); }; globalThis.onmessage = null; await import('../site/worker.js'); const send = (t, o = {}) => globalThis.onmessage({ data: { t, ...o } }), last = t => inbox.findLast(m => m.t === t), sleep = ms => new Promise(f => setTimeout(f, ms)), r = LIST.find(q => q.id === 'clearpath_jackal_j100'), M = {}; for (const l of load(`site/robots/${r.urdf}`).links) for (const s of [...l.vis, ...l.col]) if (s.file) M[s.file] = s.tri; await send('init', { lang: 'en' });
  for (const [name, deg, rests] of [['a car on level frosted gravel', 1, true], ['a car on frosted gravel, 14.5 deg', 14.5, false]]) { const { g, cls } = slope(deg, 'packed_gravel'); await send('ground', { g }); await send('robot', { urdf: fs.readFileSync(`site/robots/${r.urdf}`, 'utf8'), meshes: M, setup: {}, blocks: true, weather: sky('frost'), cls, key: String(deg) }); inbox.length = 0; const t = Date.now(); while (Date.now() - t < 25000 && !((last('state')?.clock ?? 0) > 10.6 || last('state')?.rests || last('state')?.fallen)) await sleep(30); await sleep(300); const a = last('state'); await sleep(500); const b = last('state'); say(name, rests ? b.rests && a.clock === b.clock : !b.rests && (b.clock > a.clock || !!b.fallen), `after ${b.clock.toFixed(1)} s ${b.rests ? 'time stands still' : b.fallen ? `the run ended: ${b.fallen}` : 'it still slides'}, ${Math.abs(b.q[0]).toFixed(2)} m down`); } }
console.log(bad ? `${bad} WRONG` : 'all as they should be'); process.exit(bad ? 1 : 0);
