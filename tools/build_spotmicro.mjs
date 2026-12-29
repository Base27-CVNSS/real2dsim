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

// SpotMicro of mike4192 (MIT) as a ready robot of the site: thinner meshes, and inertias a simulator can use in place of the 100 and 1000 kg·m² in the original. Masses, sizes and joint limits stay.   node tools/build_spotmicro.mjs
import fs from 'fs'; import path from 'path'; import { load } from '../test/robot.mjs';
const IN = 'test/robots/spotmicro', OUT = 'site/robots/spotmicro', CELL = 2, SMALL = { 'foot.stl': 1 }; // millimetres: corners that fall into the same small cube become one
function thin(b, cell) {
  const n = b.readUInt32LE(80), at = new Map(), sum = [], F = [], seen = new Set();
  for (let i = 0; i < n; i++) { const f = []; for (let k = 0; k < 3; k++) { const o = 84 + 50 * i + 12 + 12 * k, v = [b.readFloatLE(o), b.readFloatLE(o + 4), b.readFloatLE(o + 8)], key = v.map(a => Math.round(a / cell)).join(); let j = at.get(key); if (j === undefined) at.set(key, j = sum.push([0, 0, 0, 0]) - 1); v.forEach((a, c) => { sum[j][c] += a; }); sum[j][3]++; f.push(j); } const id = [...f].sort((a, c) => a - c).join(); if (new Set(f).size === 3 && !seen.has(id)) { seen.add(id); F.push(f); } }
  const V = sum.map(s => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]), o = Buffer.alloc(84 + 50 * F.length); o.writeUInt32LE(F.length, 80);
  F.forEach((f, i) => { const [a, c, d] = f.map(j => V[j]), u = c.map((x, k) => x - a[k]), w = d.map((x, k) => x - a[k]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...m) || 1; [...m.map(x => x / l), ...a, ...c, ...d].forEach((x, k) => o.writeFloatLE(x, 84 + 50 * i + 4 * k)); }); return [o, F.length];
}
const rob = load(`${IN}/spot_micro.urdf`), I = Object.fromEntries(rob.links.filter(l => rob.odd.includes(l.name)).map(l => [l.name, l.inertial.I[0]])); let tri = 0, u = fs.readFileSync(`${IN}/spot_micro.urdf`, 'utf8').replace(/\r\n/g, '\n');
fs.mkdirSync(`${OUT}/meshes`, { recursive: true });
for (const f of fs.readdirSync(`${IN}/stl`)) { const to = f.toLowerCase(), [b, n] = thin(fs.readFileSync(path.join(IN, 'stl', f)), SMALL[to] || CELL); fs.writeFileSync(`${OUT}/meshes/${to}`, b); tri += n; }
u = u.replace(/filename="stl\/([^"]+)"/g, (_, f) => `filename="meshes/${f.toLowerCase()}"`).replace(/<!-- =+ -->\n(<!-- \|.*\n)+<!-- =+ -->\n/, '<!-- SpotMicro. Original robot by KDY0523, URDF by Florian Wilk, changed by mike4192 (MIT, see LICENSE). Changed here: thinner meshes, and inertias estimated from size and mass. The effort limit of 1000 says nothing about a real servo. -->\n').replace('<robot name="spot_micro_rviz">', '<robot name="spotmicro">')
  .replace(/(<link name="([^"]+)">)([\s\S]*?)(<\/link>)/g, (all, a, name, body, z) => I[name] === undefined ? all : a + body.replace(/<inertia [^>]*\/>/, `<inertia ixx="${I[name]}" ixy="0" ixz="0" iyy="${I[name]}" iyz="0" izz="${I[name]}"/>`) + z);
fs.writeFileSync(`${OUT}/spotmicro.urdf`, u); fs.copyFileSync(`${IN}/LICENSE`, `${OUT}/LICENSE`); const now = load(`${OUT}/spotmicro.urdf`);
if (now.odd.length || now.missing.length || now.mass !== rob.mass) throw new Error(`not the same robot: ${now.odd} ${now.missing} ${now.mass} ${rob.mass}`); console.log(`SpotMicro: ${tri} triangles, ${now.mass.toFixed(2)} kg, ${Object.keys(I).length} inertias replaced`);
