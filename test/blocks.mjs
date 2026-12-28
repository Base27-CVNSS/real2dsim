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

// The sensor blocks: which robots they take, what the page concludes, that a run repeats, and that the C++ of the download gives the angles of the page. The last part needs g++ and says so when there is none.   node test/blocks.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync, spawnSync } from 'node:child_process'; import { load } from './robot.mjs'; import { engine } from './walk.mjs';
import { analyse, setup } from '../site/lib/robot.js'; import { Blocks, Mpu, FIRST, OFF, RANGE, misfit, readBlock, top } from '../site/lib/blocks.js'; import { COUNT, Field, RULE, judge, measure, plane, tune } from '../site/lib/tune.js'; import { SERVOS, GEARED, motor, readServo } from '../site/lib/servo.js'; import { files, header, order, sketch, PINS } from '../site/lib/sketch.js'; import { Sim } from '../site/lib/sim.js'; import { FORMAT, readStack, writeStack } from '../site/lib/stack.js'; import { setLang } from '../site/lib/lang.js';
setLang('en'); let bad = 0; const say = (n, ok, more = '') => { bad += !ok; console.log(ok ? 'ok  ' : 'FAIL', n, more); }, throws = f => { try { f(); return ''; } catch (e) { return e.message; } };
const list = JSON.parse(fs.readFileSync('site/robots/robots.json')), GO2 = 'site/robots/go2/go2.urdf', SPOT = 'test/robots/spotmicro/spot_micro.urdf', mj = await engine();

{ // which robots
  const why = Object.fromEntries(list.map(r => [r.id, misfit(analyse(load(`site/robots/${r.urdf}`)))])); say('ready robots', why.go2 === '' && why.unitree_g1 === 'biped' && why.clearpath_husky_a200 === 'wheels', JSON.stringify(why)); say('SpotMicro', misfit(analyse(load(SPOT))) === '');
}
{ // what a file may say
  say('a block survives being written and read', JSON.stringify(readBlock({ ...FIRST })) === JSON.stringify(FIRST)); for (const [n, d] of Object.entries({ 'too large': { ...FIRST, ks: 99 }, 'not a number': { ...FIRST, tau: 'x' }, 'nothing': null })) say(`refused: ${n}`, readBlock(d) === null);
}
{ // the words the page ends with
  const n = { push: COUNT.push, slope: COUNT.slope }, o = (push, slope, way = .95, fell = 0) => ({ push, slope, fell: 0, plain: { fell, way } }), kind = (a, b) => judge({ off: a, on: b, n }).kind;
  say('verdicts', kind(o(5, 5), o(20, 20)) === 'helps' && kind(o(8, 8), o(8, 9)) === 'same' && kind(o(8, 8), o(12, 12)) === 'maybe' && kind(o(20, 20), o(5, 5)) === 'worse' && kind(o(1, 14), o(24, 6)) === 'mixed'); say('a robot that stops walking is not helped', kind(o(5, 5), o(24, 24, .5)) === 'spoils' && kind(o(5, 5), o(24, 24, .95, 2)) === 'spoils');
}
{ // the search, on a made-up robot that does best with ks near 0, far from where the search starts: it has to get there, count only fresh runs in the verdict, and give the same answer twice
  const seen = [], fake = async j => { seen.push(j); const q = Math.abs(Math.sin(j.seed * 12.9898) * 43758.5453) % 1, good = j.block?.on ? .95 - .9 * Math.abs(j.block.ks) : .3; return !j.kick && j.task === 'push' ? { fell: false, way: .95, jerk: 1, t: 1 } : { fell: q > good, way: q > good ? .3 : .9, jerk: 1, t: q > good ? .5 : 1 }; }, a = await tune(fake, { round: 3 }), used = seen.splice(0), b = await tune(fake, { round: 3 });
  say('the search leaves a bad start', a.m.ok && Math.abs(a.block.ks) < FIRST.ks / 2 && a.result.kind === 'helps', `ks ${a.block?.ks}, ${a.result?.kind}`); say('the same answer twice', JSON.stringify(a) === JSON.stringify(b)); const last = used.slice(-2 * (COUNT.push + COUNT.slope + COUNT.plain)), before = new Set(used.slice(0, -last.length).filter(j => j.block?.on).map(j => `${j.task} ${j.seed}`)); say('the verdict uses fresh runs', last.every(j => !before.has(`${j.task} ${j.seed}`)), `${last.length} runs`);
  const m = await measure(async () => ({ fell: true, way: 0, jerk: 0, t: .2 }), {}); say('a gait that cannot stand is not tuned', !m.ok && m.fell > 1);
}
{ // the runs themselves
  const rob = load(SPOT), an = analyse(rob), F = new Field({ mj, rob, an, opt: { servo: motor(SERVOS.kg35) } }), one = j => JSON.stringify(F.run(j)), j = { task: 'push', kick: .7, seed: 4, block: FIRST }, a = one(j); one({ ...j, seed: 5, task: 'slope', deg: 8 }); say('a run repeats to the last digit', a === one(j), a); { const k = { ...j, seed: 9, kick: 2.5, block: OFF }; one(k); say('whatever ran before it', a === one(j)); } say('the block changes something', a !== one({ ...j, block: OFF })); F.free();
  const Z = new Mpu(1, 'unplugged').read([1, 2, 3], [1, 2, 3]); const near = (a, b, d) => a.every((v, i) => Math.abs(v - b[i]) < d); say('an unplugged sensor always says level and still', near(Z.acc, [0, 0, 9.81], 1.2) && near(Z.gyro, [0, 0, 0], .5), JSON.stringify(Z)); const Y = new Mpu(1, 'turned').read([5, 0, 9.81], [3, 0, 0]); say('a turned one mixes up the axes', Math.abs(Y.acc[1]) > 3.5 && Math.abs(Y.gyro[1]) > 2.4, JSON.stringify(Y)); say('the gait asks only for the MPU', JSON.stringify(Blocks.reads) === '["base_ang_vel","projected_gravity","command"]');
}
{ // the motors
  const rob = load(SPOT), an = analyse(rob), near = (a, b) => Math.abs(a - b) < 1e-3; for (const [n, q] of Object.entries(SERVOS)) {
    const M = motor(q), mine = rob.joints[2].name, s = new Sim(mj, plane(0), rob, { an, setup: { servo: M, strength: 3, stiffness: 3, joints: { [mine]: { tau: 9 } } } }), R = s.m.actuator_forcerange, at = f => { for (let i = 0; i < s.n; i++) s.d.qvel[6 + i] = f * M.v0; s.motors.fade(); return s.set.joints.every((j, i) => { const t = j.name === mine ? 9 : q.kgcm * .0980665; return near(R[2 * i], -t * Math.min(1, 1 + f)) && near(R[2 * i + 1], t * Math.max(0, 1 - f)); }); };
    say(`${n}: all its torque at rest, half at half speed, none beyond, and a number typed for one joint wins`, at(0) && at(.5) && at(1.4) && s.set.joints[0].from.tau === 'servo' && s.set.joints.find(j => j.name === mine).from.tau === 'you'); s.free(); }
  const F = new Field({ mj, rob, an, opt: { servo: motor(SERVOS.mg996r) } }), m = await measure(async j => F.run(j)); { const G = new Field({ mj, rob, an, opt: { servo: motor(SERVOS.kg35), kg: 2.65 } }), H = new Field({ mj, rob, an, opt: { servo: motor(SERVOS.kg35) } }), a = G.stand(), b = H.stand(); G.free(); H.free(); say('half the weight takes half the torque to stand', !a.fell && !b.fell && a.share > 0 && Math.abs(a.tau / b.tau - .5) < .06, `${a.tau.toFixed(2)} and ${b.tau.toFixed(2)} N·m`); } say('a servo that is too weak is called weak', !m.ok && m.full > RULE.weak, JSON.stringify(m)); F.free(); const s = new Sim(mj, plane(0), rob, { an, setup: { stiffness: GEARED.motor } }); say('other motors keep their torque at any speed', s.motors.fast === null && !s.set.joints.some(j => j.v0)); s.free();
  say('a servo with impossible numbers is refused', [null, {}, { kgcm: 0, sec: .1 }, { kgcm: 20, sec: 0 }, { kgcm: 'x', sec: .1 }, { kgcm: 9999, sec: .1 }].every(o => readServo(o) === null) && readServo({ kgcm: '20', sec: '.16' }).kgcm === 20);
}
{ // robot_stack.json
  const st = { format: FORMAT, layers: { legs: { module: 'blocks', block: { ...FIRST, ks: .4 }, stiffness: 8 } } }, r = readStack(JSON.stringify(st)); say('robot_stack.json brings the block back', r.legs?.kind === 'blocks' && r.legs.block.ks === .4 && r.legs.stiffness === 8); const sv = readStack(JSON.stringify(writeStack({ robot: 'x', ground: 'y', guide: { kind: 'hand' }, legs: { kind: 'blocks', block: FIRST, servo: { kgcm: 25, sec: .14 } }, others: { kind: 'hold' }, motors: { delay: 0, torque: 1, stiffness: 1 } }))).legs; say('and the servo', sv.servo?.kgcm === 25 && sv.servo.sec === .14 && sv.stiffness === undefined, JSON.stringify(sv)); say('and refuses a wrong one', !!throws(() => readStack(JSON.stringify({ ...st, layers: { legs: { module: 'blocks', block: { ks: 99 } } } }))));
}
{ // the download
  const rob = load(GO2), an = analyse(rob), set = setup(rob, an, { stiffness: GEARED.motor }), f = files(an, set, { name: 'A "robot" */ \\ \n#error x', block: FIRST, drive: { times: 3, tau: 45, guess: false }, result: null, m: null }), ino = f['real2dsim_balance/real2dsim_balance.ino'];
  say('three files', Object.keys(f).length === 3, Object.keys(f).join(', ')); say('servos are off after the download', /const bool SERVOS_READY = false;/.test(ino)); say('says it was never tried', [ino, f['README.txt']].every(t => t.includes('[Experimental / Untested]'))); say('a robot name cannot leave its comment', !/^\s*#error/m.test(ino)); say('twelve joints, each once', new Set(order(an, set).map(j => j.i)).size === 12);
  const pwm = sketch(an, set, 'x', 'pwm'), pins = [...pwm.matchAll(/^  \{ (\d+), 1, 1500 \}/gm)].map(m => +m[1]), bad = [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 15, 20, 21, 22, 24, 28, 29, 30, 31, 34, 35, 36, 37, 38, 39]; // needed to start, Serial, flash, I2C, not there, input only
  say('straight from an ESP32: twelve pins, each once, none that does something else', pins.length === 12 && new Set(pins).size === 12 && !pins.some(p => bad.includes(p)) && pins.join() === PINS.join(), pins.join()); say('and nothing about a PCA9685 in it, nothing about LEDC in the other', /\bPCA\b/.test(ino) && !/ledc/.test(ino) && /ledcAttach\(/.test(pwm) && !/\bPCA\b/.test(pwm)); say('its servos are off as well', /const bool SERVOS_READY = false;/.test(pwm)); say('the sums are the same', files(an, set, { name: 'x', block: FIRST, out: 'pwm', drive: { times: 3, tau: 45 }, result: null, m: null })['real2dsim_balance/blocks.h'] === f['real2dsim_balance/blocks.h']);
}
{ // the C++ against the page, step by step
  const cc = ['g++', 'clang++'].find(c => spawnSync(c, ['--version']).status === 0); if (!cc) console.log('SKIP the C++ against the page: no g++ here');
  else for (const [name, file, opt, kick] of [['SpotMicro', SPOT, { servo: motor(SERVOS.kg35) }, 1], ['Go2', GO2, { stiffness: GEARED.motor }, 1]]) {
    const rob = load(file), an = analyse(rob), set = setup(rob, an, opt), F = new Field({ mj, rob, an, opt }), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blocks-')), L = [], want = []; for (let seed = 1; seed <= 6; seed++) { const log = [], j = { task: seed % 2 ? 'push' : 'slope', deg: 8, kick, seed, block: FIRST, log }; F.run(j); L.push('0 0 0 0 0 0 0 0 0 0'); for (const r of log) if (r.still) { for (const m of r.still) L.push([1, 0, 0, 0, ...m.acc, ...m.gyro].join(' ')); L.push('2 0 0 0 0 0 0 0 0 0'); } else { L.push([3, ...r.cmd, ...r.acc, ...r.gyro].join(' ')); want.push(r.out); } }
    fs.writeFileSync(path.join(dir, 'blocks.h'), header(an, set, FIRST)); fs.writeFileSync(path.join(dir, 'a.cpp'), '#include <stdio.h>\n#include "blocks.h"\nint main() { float r[10]; for (;;) { for (int i = 0; i < 10; i++) if (scanf("%f", r + i) != 1) return 0; const int k = (int)r[0]; if (k == 0) { blocks::start(); blocks::stillBegin(); } else if (k == 1) blocks::stillAdd(r + 4, r + 7); else if (k == 2) blocks::stillEnd(); else { blocks::feel(r + 4, r + 7); const float *q = blocks::step(r + 1); for (int j = 0; j < 12; j++) printf("%.9g ", q[j]); printf("\\n"); } } }\n');
    execFileSync(cc, ['-O1', '-Wall', '-Werror', '-ffp-contract=off', '-o', path.join(dir, 'a'), path.join(dir, 'a.cpp'), '-lm']); const got = execFileSync(path.join(dir, 'a'), { input: L.join('\n'), maxBuffer: 1 << 28 }).toString().trim().split('\n').map(l => l.trim().split(/\s+/).map(Number)), O = order(an, set), off = want.map((q, k) => Math.max(...O.map((j, i) => Math.abs(q[j.i] - got[k][i])))).sort((a, b) => a - b); say(`the C++ gives the angles of the page: ${name}`, got.length === want.length && off[Math.floor(.99 * off.length)] < 1e-3, `${off.length} steps, 99 of 100 within ${off[Math.floor(.99 * off.length)].toExponential(1)} rad, worst ${off.at(-1).toExponential(1)}`); F.free(); fs.rmSync(dir, { recursive: true });
  }
}
console.log(bad ? `${bad} FAILED` : 'all as they should be'); process.exit(bad ? 1 : 0);
