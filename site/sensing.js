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

// The sensors on the robot: what becomes of their readings, where they sit, which way their X, Y and Z point and what they read along each of them.
// Every place of the page that names a sensor asks here, so that none of them can say something else.
import { T, num } from './lib/lang.js'; import { SENSORS, mount, trunk } from './lib/sensors.js'; import { hang } from './lib/mounts.js'; import { add, analyse, fk } from './lib/robot.js'; import { mountOf } from './checklist.js'; import { axisMap } from './frame.js';

// ---------- what becomes of the readings
/** The balance block runs the robot, with its sensor. */
export const balancing = S => S.brain?.kind === 'blocks' && !!S.brain.block?.on;
const coded = S => S.brain?.kind === 'code' || S.layers?.guide?.kind === 'code'; // only code typed on the page is given the readings
/** Every sensor on the robot: [{ id, name, job }]. job: 'balance' (it keeps the robot upright), 'wrong' (the same, with a wiring fault on purpose), 'code' (code of the visitor can read it), 'read' (its numbers are shown, nothing else). */
export function sensing(S) {
  const on = balancing(S), id = S.sense?.id, L = on ? [{ id: 'mpu', name: SENSORS.mpu.name, job: S.brain.how ? 'wrong' : 'balance' }] : [];
  if (SENSORS[id] && !(on && id === 'mpu')) L.push({ id, name: SENSORS[id].name, job: coded(S) ? 'code' : 'read' }); return L;
}
export const JOB = () => ({ balance: T('đang giữ thăng bằng', 'keeps the balance'), wrong: T('đang thử lỗi dây', 'testing bad wiring'), code: T('code của bạn đọc được', 'your code can read it'), read: T('chỉ xem số đo', 'readings only') });
/** What that means, in a sentence. */
export const MEANS = () => ({
  balance: T('Khối giữ thăng bằng đọc nó 50 lần mỗi giây để đặt chân đỡ.', 'The balance block reads it 50 times a second to place the feet.'), wrong: T('Dây đang để sai để thử. Chọn lại Cắm đúng ở bảng khối cảm biến.', 'It is wired wrongly on purpose. Pick Wired correctly in the sensor blocks panel.'),
  code: T('Code trên trang nhận số đo này trong biến sense.', 'Code on the page gets these readings in the variable sense.'), read: T('Số đo hiện ra để bạn xem. Bộ điều khiển đang chạy không dùng nó.', 'Its readings are shown to you. The controller that runs does not use them.'),
});
/** The colour of the tag that says so. */
export const LOOKS = { balance: '', wrong: 'red', code: '', read: 'from' };
/** The simple gait of the sensor blocks, with its sensor or without. */
export const blocksName = S => balancing(S) ? T('Khối MPU-6050', 'MPU-6050 blocks') : T('Dáng đi đơn giản', 'Simple gait');
/** For the top bar, where the end may be cut off: a sensor the robot does not use says so first. */
export const brief = S => sensing(S).map(o => ({ balance: T(`${o.name} giữ thăng bằng`, `${o.name} balancing`), wrong: T(`${o.name} lỗi dây`, `${o.name} miswired`), code: T(`code đọc ${o.name}`, `code reads ${o.name}`), read: T(`chỉ xem ${o.name}`, `viewing ${o.name}`) })[o.job]);

// ---------- where it sits
const boxes = new WeakMap(), standing = S => S.parsed.joints.map((j, i) => S.set?.joints?.[i]?.stand ?? Math.min(j.hi, Math.max(j.lo, 0)));
/** The place (m) and the axes of a sensor in the axes of the robot's body, or null. R: its columns are X, Y and Z of the sensor. now: where the links are, for a robot that moves; without it the robot stands. */
export function poseOf(S, id, now) {
  const s = SENSORS[id], rob = S.parsed; if (!s || !rob) return null; if (!boxes.has(rob)) boxes.set(rob, trunk(rob, S.kind ?? analyse(rob).kind));
  const q = id === S.sense?.id ? S.sense : {}, o = { ...(q.up != null ? { up: q.up / 100 } : {}), ...(q.pitch != null ? { pitch: q.pitch } : {}) }, m = q.id && s.give !== 'imu' ? mountOf(S, s) : null, F = m && (now || fk(rob, standing(S))), at = m && hang(rob, F, m, o) || mount(s, boxes.get(rob), o); return { at: at.at, R: at.R };
}
const AXES = ['x', 'y', 'z'], SIX = () => [[T('ra trước', 'forward'), T('ra sau', 'backward')], [T('sang trái', 'left'), T('sang phải', 'right')], [T('lên trên', 'up'), T('xuống dưới', 'down')]], side = (v, i) => SIX()[i][v[i] < 0 ? 1 : 0];
/** A direction in words. v: a unit vector in the axes of the body. */
export function heading(v) {
  const [i, j] = [0, 1, 2].sort((a, b) => Math.abs(v[b]) - Math.abs(v[a])), off = Math.round(Math.acos(Math.min(1, Math.abs(v[i]))) * 180 / Math.PI); return off < 2 ? side(v, i) : T(`${side(v, i)}, chếch ${off}° ${side(v, j)}`, `${side(v, i)}, tilted ${off}° ${side(v, j)}`);
}
/** Where it is, counted from the origin of the body in the robot file. */
export function placeOf(at) { const L = at.map((v, i) => [Math.round(Math.abs(v) * 100), i]).filter(([d]) => d).map(([d, i]) => `${d} cm ${side(at, i)}`); return L.length ? L.join(', ') : T('ngay gốc tọa độ của thân robot', 'right at the origin of the robot’s body'); }

// ---------- two pictures of it
/** The bones of the standing robot and the sensor with its axes, from one side. a, b: the body axes to the right and up in the picture, c: the one that points at the viewer, with its sign. */
function picture(S, P, [a, b, c, toward]) {
  const F = fk(S.parsed, standing(S)), B = boxes.get(S.parsed), col = k => [P.R[k], P.R[3 + k], P.R[6 + k]], bones = [], pts = [B[0], B[1], P.at]; for (const l of S.parsed.links) { if (l === S.parsed.root) continue; const p = F.get(l.parent).p, q = F.get(l).p; if (Math.hypot(...p.map((v, i) => v - q[i])) < .012) continue; bones.push([p, q]); pts.push(p, q); }
  const size = Math.max(...[0, 1, 2].map(i => Math.max(...pts.map(p => p[i])) - Math.min(...pts.map(p => p[i])))), len = .42 * size, tips = [0, 1, 2].map(k => add(P.at, col(k).map(v => v * len))), all = [...pts, ...tips], lo = i => Math.min(...all.map(p => p[i])), hi = i => Math.max(...all.map(p => p[i])), W = 200, H = 160, pad = 16, k = Math.min((W - 2 * pad) / (hi(a) - lo(a)), (H - 2 * pad) / (hi(b) - lo(b))), x = p => (W / 2 + k * (p[a] - (lo(a) + hi(a)) / 2)).toFixed(1), y = p => (H / 2 - k * (p[b] - (lo(b) + hi(b)) / 2)).toFixed(1);
  const arrow = i => { const v = col(i), t = tips[i], X = +x(P.at), Y = +y(P.at), dx = +x(t) - X, dy = +y(t) - Y, l = Math.hypot(dx, dy), n = AXES[i]; if (Math.hypot(v[a], v[b]) < .3) return `<g class="ax-${n}"><circle class="ax-ring" cx="${X}" cy="${Y}" r="8"/>${v[c] * toward > 0 ? `<circle class="ax-dot" cx="${X}" cy="${Y}" r="2.5"/>` : `<path d="M${X - 4.5} ${Y - 4.5}l9 9M${X + 4.5} ${Y - 4.5}l-9 9"/>`}<text x="${X - 17}" y="${Y + 19}">${n.toUpperCase()}</text></g>`; const u = dx / l, w = dy / l, f = (s, o) => `${(X + dx - 8 * u * s - w * o).toFixed(1)} ${(Y + dy - 8 * w * s + u * o).toFixed(1)}`; return `<g class="ax-${n}"><path d="M${X} ${Y}L${f(1, 0)}"/><path class="ax-tip" d="M${f(0, 0)}L${f(1, 4)}L${f(1, -4)}Z"/><text x="${(X + dx + 10 * u).toFixed(1)}" y="${(Y + dy + 10 * w + 4.5).toFixed(1)}">${n.toUpperCase()}</text></g>`; };
  const flat = i => Math.hypot(col(i)[a], col(i)[b]) >= .3; return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect class="ax-body" x="${x(B[0])}" y="${y(B[1])}" width="${(k * (B[1][a] - B[0][a])).toFixed(1)}" height="${(k * (B[1][b] - B[0][b])).toFixed(1)}" rx="5"/>${bones.map(([p, q]) => `<path class="ax-bone" d="M${x(p)} ${y(p)}L${x(q)} ${y(q)}"/>`).join('')}${[0, 1, 2].sort((i, j) => flat(i) - flat(j)).map(arrow).join('')}</svg>`;
}

// ---------- what it reads
const NONE = '–', sign = (v, d) => num(v, d).replace('-', '−'), D = 180 / Math.PI, mid = L => { if (!L.length) return 0; L.sort((a, b) => a - b); return L[L.length >> 1]; }, metres = v => v > 0 ? `${num(v, 2)} m` : NONE;
/** Half the opening of the cone round an axis in which the nearest point of a LiDAR counts, degrees. */
export const CONE = 10;
/** The readings of a scan along X, Y and Z of the sensor: three pairs of texts. */
export function along(o) {
  const s = SENSORS[o?.id]; if (!s) return null; if (s.give === 'imu') return AXES.map((_, i) => [sign(o.acc[i], 2), sign(o.gyro[i] * D, 1)]); if (s.give === 'one') return [[metres(o.distance), NONE], [NONE, NONE], [NONE, NONE]];
  if (s.give === 'points') { // the nearest point in a narrow cone either way along each axis
    const { P, p, R } = o, best = new Float64Array(6).fill(1e9), c = Math.cos(CONE / D); for (let i = 0; i < P.length; i += 3) { const x = P[i] - p[0], y = P[i + 1] - p[1], z = P[i + 2] - p[2], l = Math.sqrt(x * x + y * y + z * z); for (let k = 0; k < 3; k++) { const a = x * R[k] + y * R[3 + k] + z * R[6 + k], j = 2 * k + (a < 0 ? 1 : 0); if ((a < 0 ? -a : a) > c * l && l < best[j]) best[j] = l; } } return AXES.map((_, k) => [0, 1].map(j => best[2 * k + j] < 1e8 ? metres(best[2 * k + j]) : NONE));
  }
  const w = o.w || 8, h = o.h || 8, V = o.depth || o.zones; if (!V) return null; const step = w > 100 ? 4 : 1, at = (cx, cy) => { const L = []; for (let v = Math.floor(cy * h / 3); v < Math.ceil((cy + 1) * h / 3); v += step) for (let u = Math.floor(cx * w / 3); u < Math.ceil((cx + 1) * w / 3); u += step) if (V[v * w + u] > 0) L.push(V[v * w + u]); return metres(mid(L)); }; // the picture in nine parts: the middle, and those to the left, right, top and bottom of it
  return [[at(1, 1), NONE], [at(0, 1), at(2, 1)], [at(1, 0), at(1, 2)]];
}
/** Puts the readings of a scan into the table that is on the page. */
export function readAlong(o, root = document) { const t = root.querySelector(`[data-axes="${o.id}"]`), L = t && along(o); if (!L) return false; L.forEach((r, i) => r.forEach((v, j) => { const c = t.querySelector(`[data-ax="${i}${j}"]`); if (c && c.textContent !== v) c.textContent = v; })); return true; }

const HEADS = s => s.give === 'imu' ? [T('Gia tốc, m/s²', 'Acceleration, m/s²'), T('Tốc độ quay, °/s', 'Turning, °/s')] : s.give === 'points' ? [T('Gần nhất phía mũi tên', 'Nearest, arrow side'), T('Phía ngược lại', 'Other side')] : [T('Phía mũi tên', 'Arrow side'), T('Phía ngược lại', 'Other side')];
const HOW = s => ({
  imu: [T('Quay dương là quay theo bàn tay phải: ngón cái chỉ theo mũi tên, các ngón kia chỉ chiều quay. X là nghiêng trái phải, Y là chúi hay ngửa, Z là xoay trái phải.', 'Turning is positive by the right hand rule: the thumb follows the arrow, the fingers show the turn. X is roll, Y is pitch, Z is yaw.'), T('Đứng yên trên sàn bằng thì trục hướng lên đọc khoảng 9,81 m/s², hai trục kia gần 0. Con chip chưa chỉnh có thể lệch, khối giữ thăng bằng tự trừ phần lệch này lúc đứng yên.', 'Standing still on a level floor, the axis that points up reads about 9.81 m/s² and the other two are close to 0. A chip that was never calibrated is a little off. The balance block takes that away while the robot stands still.')],
  points: [T(`Mỗi ô là điểm gần nhất trong góc ${CONE}° quanh hướng đó, tính từ cảm biến. Dấu – là không có điểm nào ở đó.`, `Each cell is the nearest point within ${CONE}° of that direction, counted from the sensor. A – means there is no point there.`)],
  depth: [T('X là khoảng cách ở giữa ảnh. Y là phần bên trái và bên phải ảnh, Z là phần trên và phần dưới.', 'X is the distance in the middle of the picture. Y is its left and its right part, Z its top and its bottom part.'), T('Trục ở đây tính theo thân máy. Ảnh sâu trong ROS thường dùng trục khác: X sang phải, Y xuống dưới, Z ra trước.', 'These are the axes of the camera body. Depth pictures in ROS usually use others: X to the right, Y down, Z forward.')],
  zones: [T('X là khoảng cách ở giữa lưới ô. Y là các ô bên trái và bên phải, Z là các ô trên và dưới.', 'X is the distance in the middle of the grid. Y is the cells to the left and to the right, Z the ones at the top and the bottom.')],
  one: [T('Loại này chỉ đo một khoảng cách dọc theo X.', 'This one measures a single distance, along X.')],
})[s.give];
/** The part of the panel that shows the axes of the sensor on the robot. now: its last scan, if there is one. */
export function axes(S, id, now, fold) {
  const s = SENSORS[id], P = S.set && poseOf(S, id); if (!P) return ''; const L = now?.id === id && along(now) || AXES.map(() => ['…', '…']), way = i => heading([P.R[i], P.R[3 + i], P.R[6 + i]]);
  return `${axisMap(id, T(`Vị trí và ba trục của ${s.name}`, `Place and axes of the ${s.name}`), [[T('Nhìn từ bên phải', 'From the right'), picture(S, P, [0, 2, 1, -1])], [T('Nhìn từ trên xuống', 'From above'), picture(S, P, [0, 1, 2, 1])]], [T('Trục', 'Axis'), T('Chỉ về phía', 'Points'), ...HEADS(s)], AXES.map((n, i) => [n, way(i), ...L[i]]))}<p class="fine">${T('Đầu robot ở bên phải hình.', 'The robot’s head is on the right.')} ${T('Chỗ gắn:', 'Place:')} ${placeOf(P.at)}${P.at.every(v => Math.abs(v) < .005) ? '' : T(', tính từ gốc tọa độ của thân', ', from the origin of the body')}. ${T('Trục in trên module thật có thể khác, xem mạch in trước khi gắn.', 'The axes printed on the real module may differ, so look at the board before you mount it.')}</p>${fold(`axes-${id}`, T('Cách đọc bảng này', 'How to read this table'), [...HOW(s), T('Vòng tròn có chấm là mũi tên chỉ về phía bạn, có dấu x là chỉ ra xa.', 'A ring with a dot is an arrow that points at you, one with a cross points away.'), T('Trang dùng quy ước của ROS: khi cảm biến nằm thẳng, X ra trước, Y sang trái, Z lên trên.', 'The page follows the ROS convention: on a level sensor X is forward, Y left and Z up.')].map(t => `<p>${t}</p>`).join(''))}`;
}
