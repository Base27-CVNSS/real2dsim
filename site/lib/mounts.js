// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Where the sensors sit on a robot, read from the links of its URDF or from a robot_policy_manifest.json. No dependencies: the page, the ray threads and the tests share this file.
// Every mount is given in the axes the simulated sensors use: x forward, y left, z up. A camera frame called "optical" has z forward, x right and y down, and is turned here.
import { fk, mul, rot, add, rpyR } from './robot.js'; import { SENSORS } from './sensors.js'; import { T } from './lang.js';
export const MANIFEST = 'robot_policy_manifest/1';

// ---------- what a link is, by its name
const words = s => String(s).replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const IS = { // in this order. Unitree calls its LiDAR "radar"
  imu: /^(imu|gyro|ahrs|ins)\d*$/, lidar: /^(lidar|laser|laserscan|scan|scanner|radar|velodyne|vlp\d*|livox|mid\d+|hesai|pandar\w*|ouster|os[012]|rplidar|hokuyo|robosense|rslidar|unilidar)$/, range: /^(ultrasound|ultrasonic|ultra|sonar|range|rangefinder|sr04|vl53\w*|tof\d*)$/,
  depth: /^(depth|realsense|d4\d\d\w*|l515|zed\w*|kinect|orbbec|astra|oak\w*|stereo)$/, camera: /^(camera|camara|cam|webcam|fisheye|rgb|imager|thermal)\d*$/,
}, PART = /^(cage|mount|bracket|holder|housing|cover|plate|parent|base|support|screw)$/, FLAT = /^(rplidar|hokuyo|laser|laserscan|scan)$/; // PART: the piece that carries a sensor, not the sensor. FLAT: names that usually mean a scanner with one level plane
export const kindOf = name => { const w = words(name); for (const k in IS) if (w.some(v => IS[k].test(v))) return k; return null; };
/** The kind of one of the sensors of the page. */
export const kindFor = s => s && ({ points: 'lidar', depth: 'depth', zones: 'range', one: 'range', imu: 'imu' })[s.give];

// ---------- axes
const OPTICAL = [0, -1, 0, 0, 0, -1, 1, 0, 0], UPSIDE = [0, 1, 0, 0, 0, 1, 1, 0, 0], SAME = [1, 0, 0, 0, 1, 0, 0, 0, 1]; // columns: forward, left and up of the sensor in the axes of the link. UPSIDE: z forward and y up
/** Which axis of a camera link looks out, when its name does not say. A camera that is not rolled has one level axis: y when x looks out, x when z does. */
const turned = R => Math.abs(R[8]) > .9 || Math.abs(R[7]) < .1 ? SAME : Math.abs(R[6]) < .1 ? R[7] > 0 ? UPSIDE : OPTICAL : SAME;
const alike = (R, e = 1e-3) => R.every((v, i) => Math.abs(v - SAME[i]) < e);

/** The sensors a robot carries: [{ id, link, kind, from, p, R, own, odd, flat }]. p, R: the sensor in the axes of the link. own: links that are the sensor itself and do not block it. odd: a camera frame that was never turned. */
export function mounts(rob, manifest = null) {
  const F = fk(rob, rob.joints.map(j => Math.min(j.hi, Math.max(j.lo, 0)))), at = new Map(), G = [];
  for (const l of rob.links) {
    const w = words(l.name), k = kindOf(l.name), up = l.joint?.type === 'fixed' ? at.get(l.parent) : null; let g = null;
    if (k === 'imu') g = { kind: k, links: [] }; else if (up && up.kind !== 'imu' && (k || w.includes('optical'))) { g = up; if (k === 'depth' && g.kind === 'camera') g.kind = 'depth'; } else if (k && !w.some(v => PART.test(v))) g = { kind: k, links: [] };
    if (!g) continue; if (!g.links.length) G.push(g); g.links.push(l); at.set(l, g);
  }
  const out = G.map(g => {
    const eye = g.kind === 'camera' || g.kind === 'depth', opt = eye ? g.links.filter(l => words(l.name).includes('optical')) : [], l = opt.find(l => words(l.name).includes('depth')) || opt[0] || g.links[0], R = F.get(l).R, m = { id: l.name, name: g.links[0].name, link: l.name, kind: g.kind, from: 'URDF', p: [0, 0, 0], R: opt.length ? OPTICAL : eye ? turned(R) : SAME, own: g.links.map(l => l.name) };
    if (opt.length && (R[8] > .9 || (alike(l.joint.R) && turned(F.get(l.parent).R) === SAME))) m.odd = true; // z would look along the top of the camera
    if (g.kind === 'lidar' && words(g.links[0].name).some(v => FLAT.test(v))) m.flat = true; return m;
  });
  for (const [i, e] of (manifest?.sensor_mounts ?? []).entries()) { // what the owner wrote wins over what was read from names
    const l = rob.links.find(l => l.name === e.link), kind = e.kind; if (!l) continue; const k = out.findIndex(m => m.kind === kind && m.own.includes(e.link)), was = k >= 0 ? out.splice(k, 1)[0] : null, given = e.xyz || e.rpy || e.axes, R = rpyR(e.rpy ?? [0, 0, 0]);
    out.push({ id: `manifest ${i}`, name: e.name || e.link, link: given ? e.link : was?.link ?? e.link, kind, from: 'manifest', p: e.xyz ?? [0, 0, 0], R: given || !was ? e.axes === 'optical' ? mul(R, OPTICAL) : R : was.R, own: was?.own ?? (kindOf(e.link) ? [e.link] : []), ...(SENSORS[e.sensor] ? { sensor: e.sensor } : {}), ...(was?.odd && !given ? { odd: true } : {}), ...(was?.flat ? { flat: true } : {}) });
  }
  return out;
}
/** The mounts one of the sensors of the page can use, best first. */
export const fitting = (list, s) => { const want = { points: ['lidar'], depth: ['depth', 'camera'], zones: ['range', 'depth', 'camera'], one: ['range', 'depth', 'camera'] }[s?.give] || []; return list.filter(m => want.includes(m.kind)).sort((a, b) => (b.sensor === s.id) - (a.sensor === s.id) || !!a.odd - !!b.odd || (a.from === 'URDF') - (b.from === 'URDF') || want.indexOf(a.kind) - want.indexOf(b.kind)); };
/** The place and turning of a mount in the axes of the body. F: fk() of the robot. o: { up, pitch } added by hand: metres up along the body, degrees further down. */
export function hang(rob, F, m, o = {}) {
  const l = rob.links.find(l => l.name === m.link); if (!l) return null; const { p, R } = F.get(l), a = (o.pitch ?? 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { at: add(add(p, rot(R, m.p)), [0, 0, o.up ?? 0]), R: mul(mul(R, m.R), [c, 0, s, 0, 1, 0, -s, 0, c]) };
}
/** Can this sensor see the floor the robot stands on? Half the opening angle is a cautious guess, since a URDF does not say it. */
export function sees(rob, m, Q) { if (m.kind === 'imu') return false; const H = hang(rob, fk(rob, Q), m), down = Math.asin(Math.max(-1, Math.min(1, -H.R[6]))) * 180 / Math.PI; return m.kind === 'lidar' ? !m.flat || Math.abs(down) > 10 : down + (m.kind === 'range' ? 12 : 29) > 10; }

// ---------- an ideal sensor
/** Takes the numbers of a scan without noise and leaves out what lies outside the range of the sensor. An ideal sensor has the reach and the view of the real one, and no noise and no weather. */
export function ideal(sensor, o, from = 0, by = 1) {
  const { s, r, kind } = sensor, out = v => !(v >= s.min && v <= s.max); for (let i = from; i < s.n; i += by) if (kind[i] && r[i] > 0 && (r[i] < s.min || r[i] > (s.most ? s.most(i) : s.max))) { kind[i] = 0; r[i] = 0; }
  if (o.zones) o.zones = o.zones.map(v => out(v) ? 0 : v); if (o.distance != null && out(o.distance)) o.distance = 0; return o;
}

// ---------- robot_policy_manifest.json
const no = (vi, en) => { throw new Error(T(vi, en)); }, three = (v, k, i) => { if (v == null) return undefined; if (!Array.isArray(v) || v.length !== 3 || !v.every(Number.isFinite)) no(`Bản khai robot, cảm biến ${i + 1}: "${k}" phải là 3 số.`, `Robot manifest, sensor ${i + 1}: "${k}" must be 3 numbers.`); return v; };
const KINDS = ['lidar', 'depth', 'camera', 'range', 'imu'];
export const isManifest = y => !!y && typeof y === 'object' && y.schema === MANIFEST;
export function readManifest(text) {
  let y; try { y = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { no(`Bản khai robot không phải JSON hợp lệ: ${e.message}`, `The robot manifest is not valid JSON: ${e.message}`); } if (!isManifest(y)) no(`Bản khai robot phải có "schema": "${MANIFEST}".`, `A robot manifest must have "schema": "${MANIFEST}".`);
  const L = y.sensor_mounts ?? [], N = y.needs ?? []; if (!Array.isArray(L) || L.length > 64) no('Bản khai robot: "sensor_mounts" phải là một danh sách, tối đa 64 mục.', 'Robot manifest: "sensor_mounts" must be a list of at most 64 entries.'); if (!Array.isArray(N) || N.some(k => !KINDS.includes(k))) no(`Bản khai robot: "needs" chỉ nhận ${KINDS.join(', ')}.`, `Robot manifest: "needs" takes ${KINDS.join(', ')} only.`); if (y.joints != null && (!Array.isArray(y.joints) || y.joints.some(j => typeof j !== 'string'))) no('Bản khai robot: "joints" phải là danh sách tên khớp.', 'Robot manifest: "joints" must be a list of joint names.');
  const sensor_mounts = L.map((e, i) => { if (!e || typeof e.link !== 'string' || typeof e.sensor !== 'string') no(`Bản khai robot, cảm biến ${i + 1}: cần "sensor" và "link".`, `Robot manifest, sensor ${i + 1}: "sensor" and "link" are needed.`); const id = e.sensor.replace(/_basic$/, '').replace(/^rplidar_a1$/, 'a1'), kind = KINDS.includes(id) ? id : Object.hasOwn(SENSORS, id) ? kindFor(SENSORS[id]) : no(`Bản khai robot, cảm biến ${i + 1}: không có loại "${e.sensor}". Dùng ${KINDS.join(', ')} hoặc một cảm biến của trang.`, `Robot manifest, sensor ${i + 1}: there is no kind "${e.sensor}". Use ${KINDS.join(', ')} or one of the sensors of the page.`); if (e.axes != null && !['body', 'optical'].includes(e.axes)) no(`Bản khai robot, cảm biến ${i + 1}: "axes" là "body" hoặc "optical".`, `Robot manifest, sensor ${i + 1}: "axes" is "body" or "optical".`); return { name: typeof e.name === 'string' ? e.name : undefined, sensor: id, kind, link: e.link, xyz: three(e.xyz, 'xyz', i), rpy: three(e.rpy, 'rpy', i), axes: e.axes }; });
  return { schema: MANIFEST, robot_name: typeof y.robot_name === 'string' ? y.robot_name : '', joints: y.joints ?? null, needs: [...new Set(N)], sensor_mounts, policy: y.policy && typeof y.policy === 'object' ? y.policy : null };
}
const rpyOf = R => { const p = Math.asin(Math.max(-1, Math.min(1, -R[6]))); return Math.abs(R[6]) > .999999 ? [Math.atan2(-R[5], R[4]), p, 0] : [Math.atan2(R[7], R[8]), p, Math.atan2(R[3], R[0])]; };
/** The manifest of the robot as it stands on the page. chosen: { id, mount, up, pitch } of the sensor that is switched on. extra: { sensor, p, R } of one that sits where the page put it, in the axes of the body. policy: the text of its policy.json. */
export function writeManifest({ rob, kind, list, needs = [], chosen = null, extra = null, policy = null }) {
  const r = v => +(+v).toFixed(6), sensor_mounts = list.map(m => { const mine = chosen?.mount === m.id, H = mine && (chosen.up || chosen.pitch) ? [chosen.up || 0, chosen.pitch || 0] : null, F = fk(rob, rob.joints.map(j => Math.min(j.hi, Math.max(j.lo, 0)))), L = F.get(rob.links.find(l => l.name === m.link)), tr = [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => L.R[i]), p = H ? add(m.p, rot(tr, [0, 0, H[0]])) : m.p, a = (H?.[1] ?? 0) * Math.PI / 180, R = mul(m.R, [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)]); return { name: m.name, sensor: mine ? chosen.id : m.sensor ?? m.kind, link: m.link, xyz: p.map(r), rpy: rpyOf(R).map(r), axes: 'body' }; }); if (extra) sensor_mounts.push({ name: extra.sensor, sensor: extra.sensor, link: rob.root.name, xyz: extra.p.map(r), rpy: rpyOf(extra.R).map(r), axes: 'body' });
  return { schema: MANIFEST, robot_name: rob.name, kind, joints: rob.joints.map(j => j.name), needs, sensor_mounts, ...(policy ? { policy: typeof policy === 'string' ? JSON.parse(policy) : policy } : {}) };
}
