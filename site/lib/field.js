// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// The field of a contest, built from one data file (site/data/robocon_2027.json): floors, ramps, fences, painted zones and the things to play with.
// When a new version of the rules changes a size, only the data file changes.
import { looseXML } from './loose.js';
const r = v => +v.toFixed(5), col = c => `${c.map(v => r(v / 255)).join(' ')} 1`;
export const inside = (R, x, y, e = 0) => x >= R[0] - e && x <= R[1] + e && y >= R[2] - e && y <= R[3] + e, flip = R => [-R[1], -R[0], R[2], R[3]];
/** Every solid and zone for both sides. side: 1 blue (x > 0), -1 red. */
export function sides(F) {
  const both = o => o.mirror ? [1, -1].map(side => ({ ...o, side, ...(side < 0 ? { ...(o.box && { box: [...flip(o.box), o.box[4], o.box[5]] }), ...(o.ramp && { ramp: [-o.ramp[1], -o.ramp[0], ...o.ramp.slice(2)] }), ...(o.rect && { rect: flip(o.rect) }) } : {}) })) : [{ ...o, side: 0 }]; return { solids: F.solids.flatMap(both), zones: F.zones.flatMap(both) };
}
/** The things to play with, in their places. o.size, o.mass: -1..1, how far inside the tolerance they are. mirror: what lies on the other side is there too. */
export function things(F, o = {}) {
  const { zones } = sides(F), out = [], paint = (k, side) => { const c = F.colours[k]; return Array.isArray(c[0]) ? c[side > 0 ? 1 : 0] : c; };
  for (const [kind, k] of Object.entries(F.objects)) {
    const size = k.size * (1 + (o.size || 0) * k.size_tolerance), mass = k.mass * (1 + (o.mass || 0) * k.mass_tolerance), one = (name, at, side, more = {}) => out.push({ name, kind, side, shape: k.shape, size, mass, mu: k.shape === 'ball' ? F.ball.friction : o.carton ?? F.friction.carton, ...(k.shape === 'ball' && { rolling: F.ball.rolling, rebound: F.ball.rebound }), at, paint: k.paint === 'halves' ? F.colours.earth : paint(k.paint, side), ...more });
    if (k.at.columns) for (const z of zones.filter(z => z.id === k.at.zone)) { const g = k.at.margin || 0, [x0, x1, y0, y1] = z.rect.map((v, i) => i % 2 ? v - g : v + g), { columns: C, rows: R, high: H } = k.at, gx = (x1 - x0 - size) / (C - 1), gy = (y1 - y0 - size) / (R - 1); for (let h = H - 1; h >= 0; h--) for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const x = z.side > 0 ? x0 + size / 2 + i * gx : x1 - size / 2 - i * gx; one(`${kind}_${z.side > 0 ? 'blue' : 'red'}_${out.filter(q => q.kind === kind && q.side === z.side).length + 1}`, [x, y0 + size / 2 + j * gy, size * (h + .5)], z.side); } } // the top ones first, from the ramp outwards
    else if (k.at.red_side) { const z = zones.find(z => z.id === k.at.zone).rect, cx = (z[0] + z[1]) / 2, cy = (z[2] + z[3]) / 2, n = k.at.red_side.length, turn = { L: 0, D: Math.PI / 2, R: Math.PI, U: -Math.PI / 2 }; k.at.red_side.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') one(`${kind}_${out.filter(q => q.kind === kind).length + 1}`, [cx + (i - (n - 1) / 2) * k.at.pitch, cy + ((n - 1) / 2 - j) * k.at.pitch, size / 2], 0, { yaw: turn[c] }); })); } // the first half of the paint is red and lies at -x
    else { const p = k.at.point, cup = F.solids.find(s => s.cup && Math.hypot(s.cup[0] - p[0], s.cup[1] - p[1]) < .01)?.cup, h = size / 2; one(kind, [p[0], p[1], cup ? cup[4] + Math.sqrt(Math.max(0, h * h - cup[5] ** 2)) : p[2] + h], 0); } // it rests on the rim of the bowl
  } return out;
}
/** The whole field. Gives { g: the ground for sim.js, extra: MuJoCo text for sceneXML, things, zones, floors: names of the solids one can stand on }. */
export function field(F, o = {}) {
  const { solids, zones } = sides(F), mu = o.floor ?? F.friction.floor, paint = (k, side) => { const c = F.colours[k]; return Array.isArray(c[0]) ? c[side < 0 ? 0 : 1] : c; }, solid = `friction="${r(mu)} .01 .001" condim="3" contype="2" conaffinity="1"`, asset = [], body = [], floors = [];
  const box = (b, name, c, how = solid) => `    <geom name="${name}" type="box" size="${[b[1] - b[0], b[3] - b[2], b[5] - b[4]].map(v => r(v / 2)).join(' ')}" pos="${[b[0] + b[1], b[2] + b[3], b[4] + b[5]].map(v => r(v / 2)).join(' ')}" rgba="${col(c)}" ${how}/>`, seen = 'contype="0" conaffinity="0" group="2"';
  for (const s of solids) { const name = s.side ? `${s.name}_${s.side > 0 ? 'blue' : 'red'}` : s.name, c = paint(s.paint, s.side); if (s.floor) floors.push(name);
    if (s.box) body.push(box(s.box, name, c)); else if (s.ramp) { const [x0, x1, low, high, z0, z1] = s.ramp; asset.push(`    <mesh name="${name}" vertex="${[[x0, low, z0], [x1, low, z0], [x0, high, z0], [x1, high, z0], [x0, high, z1], [x1, high, z1]].flat().map(r).join(' ')}"/>`); body.push(`    <geom name="${name}" type="mesh" mesh="${name}" rgba="${col(c)}" ${solid}/>`); }
    else { const [x, y, R, z0, z1, hole, deep] = s.cup, n = 16, w = (R - hole) / 2, m = (R + hole) / 2; body.push(`    <geom name="${name}" type="cylinder" size="${R} ${r((z1 - deep - z0) / 2)}" pos="${x} ${y} ${r((z1 - deep + z0) / 2)}" rgba="${col(c)}" ${solid}/>`); for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; body.push(`    <geom name="${name}_${i}" type="box" size="${r(w)} ${r(R * Math.tan(Math.PI / n))} ${r(deep / 2)}" pos="${r(x + m * Math.cos(a))} ${r(y + m * Math.sin(a))} ${r(z1 - deep / 2)}" euler="0 0 ${r(a)}" rgba="${col(c)}" ${solid}/>`); } } }
  zones.forEach((z, i) => { if (!z.paint) return; const c = paint(z.paint, z.side), [x0, x1, y0, y1] = z.rect, t = ['ground', 'level1'].includes(z.id) ? .0008 : .0016, w = z.outline; for (const [k, b] of (w ? [[x0, x1, y0, y0 + w], [x0, x1, y1 - w, y1], [x0, x0 + w, y0, y1], [x1 - w, x1, y0, y1]] : [[x0, x1, y0, y1]]).entries()) body.push(box([...b, z.z, z.z + t], `zone_${i}_${k}`, c, seen)); }); // paint has no body of its own
  const L = things(F, o), n = 60, cell = .25, half = n * cell / 2; body.push(...L.map(looseXML));
  return { g: { id: F.id, name: F.name, name_en: F.name_en, own: true, flat: true, nx: n, ny: n, cell, x0: -half, y0: -half, z: new Float32Array(n * n), state: new Uint8Array(n * n).fill(2), boxes: [], walk: [[0, 4.35, -5.15, 0], [1, 4.35, 1e3, 0]], stats: {} }, extra: { asset: asset.join('\n'), body: body.join('\n'), flag: '<flag sleep="enable"/>' }, things: L, solids, zones, floors };
}
