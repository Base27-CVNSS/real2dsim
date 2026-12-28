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

// The weight of the robot typed in by a visitor: it must do exactly what editing every mass in the URDF would do, and nothing when it is left alone.   node test/weight.mjs
import fs from 'node:fs'; import { engine } from './walk.mjs'; import { load } from './robot.mjs';
import { analyse, setup, robotXML, parseURDF, readKg, weights } from '../site/lib/robot.js'; import { Sim } from '../site/lib/sim.js'; import { plane } from '../site/lib/tune.js'; import { preflight } from '../site/lib/preflight.js'; import { SERVOS, motor } from '../site/lib/servo.js'; import { files } from '../site/lib/sketch.js'; import { FIRST } from '../site/lib/blocks.js'; import { readStack, writeStack } from '../site/lib/stack.js'; import { setLang } from '../site/lib/lang.js';
setLang('en'); let bad = 0; const say = (n, ok, more = '') => { bad += !ok; console.log(ok ? 'ok  ' : 'FAIL', n, more); }, SPOT = 'test/robots/spotmicro/spot_micro.urdf', mj = await engine();
const LIST = [...JSON.parse(fs.readFileSync('site/robots/robots.json')).map(r => ({ id: r.id, at: `site/robots/${r.urdf}`, ready: r.setup && JSON.parse(fs.readFileSync(`site/robots/${r.setup}`)) })), { id: 'spotmicro', at: SPOT }], xml = (rob, an, set) => JSON.stringify(robotXML(rob, an, set, [0, 0, 1], .3, .05));
const total = s => { let m = 0; for (let i = 1; i < s.m.nbody; i++) m += s.m.body_mass[i]; return m; }, held = l => l.inertial ? 1 : 0;
/** The same robot from a file in which every mass and inertia is k times as large. */
const edited = (rob, k) => { const text = rob.text.replace(/(<mass\s+value=")([^"]+)/g, (_, a, v) => a + Number(v) * k).replace(/<inertia\s[^>]*>/g, t => t.replace(/(i[xyz]{2}=")([^"]+)/g, (_, a, v) => a + Number(v) * k)), meshes = {}; for (const l of rob.links) for (const s of [...l.vis, ...l.col]) if (s.file) meshes[s.file] = s.tri; return parseURDF(text, meshes); };

for (const r of LIST) {
  const rob = load(r.at), an = analyse(rob), was = setup(rob, an, { ready: r.ready }), same = setup(rob, an, { ready: r.ready, kg: null }); say(`${r.id}: nothing typed, nothing changed`, JSON.stringify(was) === JSON.stringify(same) && !('mass_in_file' in was)); if (!rob.mass) continue;
  for (const k of [.6, 1.7]) {
    const kg = readKg(rob.mass * k), a = setup(rob, an, { ready: r.ready, kg }), other = edited(rob, kg / rob.mass), oan = analyse(other), b = setup(other, oan, { ready: r.ready }), num = t => t.match(/-?\d+(\.\d+)?(e-?\d+)?/g).map(Number), x = num(xml(rob, an, a)), y = num(xml(other, oan, b)), off = Math.max(...x.map((v, i) => Math.abs(v - y[i]) / Math.max(1e-6, Math.abs(y[i]))));
    say(`${r.id}: ${kg} kg does what editing the file does`, x.length === y.length && off < 2e-6 && a.mass === kg && a.mass_in_file === +rob.mass.toFixed(3), `largest difference ${off.toExponential(1)}`);
    const s = new Sim(mj, plane(0), rob, { an, setup: { ready: r.ready, kg } }), light = rob.links.filter(l => !held(l)).length * .001, t = total(s); s.free(); say(`${r.id}: MuJoCo weighs it`, Math.abs(t - kg) < .001 * kg + light, `${t.toFixed(3)} kg`);
  }
}
{ // a file without any mass
  const full = load(SPOT), meshes = {}; for (const l of full.links) for (const s of [...l.vis, ...l.col]) if (s.file) meshes[s.file] = s.tri; const rob = parseURDF(full.text.replace(/<inertial>[\s\S]*?<\/inertial>/g, ''), meshes), an = analyse(rob), look = o => preflight({ rob, an, set: setup(rob, an, o) }).items.filter(i => i.id.startsWith('mass')).map(i => `${i.level} ${i.id}`).join();
  const s = new Sim(mj, plane(0), rob, { an, setup: { kg: 3.2, servo: motor(SERVOS.kg35) } }), t = total(s); s.cmd = [0, 0, 0]; while (s.t < 4 && !s.fallen) s.step(); const z = s.d.qpos[2], up = s.set.height; say('no mass in the file: the weight typed is shared out, and it stands', Math.abs(t - 3.2) < .01 && !s.fallen && z > .8 * up, `${t.toFixed(3)} kg, stands ${(100 * z).toFixed(1)} of ${(100 * up).toFixed(1)} cm`); s.free();
  say('and the check is no longer red', look({}) === 'red mass_none' && look({ kg: 3.2 }) === 'yellow mass_shared', `${look({})} | ${look({ kg: 3.2 })}`); const W = [...weights(rob, setup(rob, an, { kg: 3.2 })).values()].filter(Boolean); say('every share is a real body', W.every(w => { const [a, b, c] = [w.I[0], w.I[4], w.I[8]]; return w.m > 0 && a > 0 && b > 0 && c > 0 && a + b > c && b + c > a && a + c > b; }), `${W.length} parts`);
}
{ // what may be typed
  say('nonsense is refused', ['', null, undefined, 'x', 0, -3, .05, 5300, Infinity, NaN].every(v => readKg(v) === null) && readKg('3.2') === 3.2 && readKg(.1) === .1 && readKg(1000) === 1000);
  const o = { robot: 'spot', ground: 'x', guide: { kind: 'hand' }, legs: { kind: 'blocks', block: FIRST, servo: { kgcm: 25, sec: .14 } }, others: { kind: 'hold' }, motors: { delay: 0, torque: 1, stiffness: 1 } }, back = q => readStack(JSON.stringify(q)), wrong = v => { try { back({ ...writeStack(o), robot_mass_kg: v }); return false; } catch (e) { return /robot_mass_kg/.test(e.message); } }; say('stack.json carries it', back(writeStack({ ...o, kg: 3.2 })).kg === 3.2 && back(writeStack(o)).kg === null && !('robot_mass_kg' in writeStack(o))); say('and refuses nonsense', [0, -1, 'x', 5300, null].every(wrong));
  const rob = load(SPOT), an = analyse(rob), read = kg => files(an, setup(rob, an, { kg, servo: motor(SERVOS.kg35) }), { name: 'x', block: FIRST, out: 'pca', drive: SERVOS.kg35, result: null, m: null })['README.txt']; say('the download says which weight was used', /a robot of 3\.2 kg, as you typed/.test(read(3.2)) && /a robot of 5\.3 kg, as its URDF says/.test(read(null)));
}
console.log(bad ? `${bad} FAILED` : 'all as they should be'); process.exit(bad ? 1 : 0);
