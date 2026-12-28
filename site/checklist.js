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

// The check before the robot moves, as people read it. What is checked is in lib/preflight.js, all events are handled in app.js.
import { T } from './lib/lang.js'; import { TERM } from './brains.js'; import { fitting } from './lib/mounts.js'; import { esc } from './panels.js';
const list = L => `<ul class="checks">${L.map(i => `<li class="is-${i.level}"><b>${esc(i.title)}</b>${i.text ? `<span>${esc(i.text)}</span>` : ''}</li>`).join('')}</ul>`, of = (c, k) => c.items.filter(i => i.level === k);
/** S.check: what the physics thread found, and `held` while the robot waits for an answer. has(n): is the level of the page at least n. */
export function checklist(S, fold, has) {
  const c = S.check; if (!c || (!has(2) && !c.count.red && !c.count.yellow)) return ''; const [R, Y, G] = ['red', 'yellow', 'green'].map(k => of(c, k)), tag = (n, k, t) => n ? `<span class="tag ${k}">${n} ${t}</span>` : '';
  return `<section class="check"><h3>${T('Kiểm trước khi chạy', 'Check before it runs')}</h3><p class="counts">${tag(R.length, 'not', T('thiếu', 'missing'))}${tag(Y.length, 'guess', T('nên đọc', 'to read'))}${tag(G.length, '', T('đủ', 'fine'))}</p>
    ${R.length ? list(R) : ''}${c.held ? `<div class="bad" role="alert"><p>${c.stop ? T('Policy chưa chạy được. Sửa mục đỏ rồi thả lại file.', 'The policy cannot run yet. Correct the red items and drop the files again.') : T('Mô phỏng đang dừng, trang chưa hỏi policy lần nào. Chạy tiếp thì kết quả chỉ để xem thử.', 'The simulation is paused and the policy has not been asked for anything. If you run it now, take the result as a rough try.')}</p>${c.stop ? '' : `<div class="row"><button type="button" id="anyway">${T('Vẫn chạy', 'Run anyway')}</button></div>`}</div>` : R.length ? `<p class="fine">${T('Đang chạy dù còn mục đỏ, theo lựa chọn của bạn.', 'Running with red items open, as you chose.')}</p>` : ''}
    ${Y.length ? fold('checkRead', T(`${Y.length} điều nên đọc trước`, `${Y.length} ${Y.length === 1 ? 'thing' : 'things'} to read first`), list(Y), has(2)) : ''}${G.length ? fold('checkFine', T(`${G.length} mục đã đủ`, `${G.length} ${G.length === 1 ? 'item is' : 'items are'} fine`), list(G)) : ''}
    ${has(3) && c.inputs.length ? fold('checkInputs', T('Robot thật lấy đầu vào của policy từ đâu', 'Where a real robot gets the policy’s input'), `<table class="gets"><thead><tr><th scope="col">${T('Đầu vào', 'Input')}</th><th scope="col">${T('Trên robot thật', 'On a real robot')}</th></tr></thead>${c.inputs.map(t => `<tr class="is-${t.level}"><td>${esc(TERM(t.name))}</td><td>${esc(t.from)}</td></tr>`).join('')}</table><p class="fine">${S.layers.noise.from ? T('Trên trang, các số này lấy từ mô phỏng, đang cộng thêm nhiễu theo lựa chọn ở mục Policy.', 'On this page they come from the simulation, with the noise chosen in the Policy panel added.') : T('Trên trang, mọi số này lấy thẳng từ mô phỏng, không có sai số. Muốn thử có nhiễu thì mở mục Policy.', 'On this page all of them come straight from the simulation, without any error. To try them with noise, open the Policy panel.')}</p>`) : ''}
    ${has(3) ? `<div class="row"><button type="button" id="saveManifest">${T('Lưu bản khai robot', 'Save robot manifest')}</button></div><p class="fine">${T('File robot_policy_manifest.json ghi tên khớp và chỗ gắn cảm biến, kèm policy.json nếu đang mở policy. Sửa xong thả lại vào trang.', 'robot_policy_manifest.json holds the joint names and the sensor mounts, with policy.json inside when a policy is open. Edit it and drop it back on the page.')}</p>` : ''}</section>`;
}
/** A short line for the other panels while the robot waits. */
export const waits = S => S.check?.held ? `<div class="bad" role="alert"><p>${T('Robot đang chờ: bảng kiểm còn mục đỏ.', 'The robot is waiting: the check has red items.')}</p><div class="row"><button type="button" data-tab="robot">${T('Xem bảng kiểm', 'Open the check')}</button></div></div>` : '';

/** The mount in use: the one chosen, or the best one the robot has. null: the place the page picks from the shape of the body. */
export const mountOf = (S, s) => { const q = S.sense, L = fitting(S.check?.mounts ?? [], s); return q.mount === 'page' ? null : L.find(m => m.id === q.mount) ?? L[0] ?? null; };
/** Noise or none, and where the sensor sits. */
export function wearing(S, s) {
  const q = S.sense, L = fitting(S.check?.mounts ?? [], s), m = mountOf(S, s), way = (v, t) => `<button type="button" data-clean="${v}" aria-pressed="${!!q.clean === !!v}">${t}</button>`;
  return `<div class="segment" role="group" aria-label="${T('Sai số của cảm biến', 'Errors of the sensor')}">${way(0, T('Có nhiễu', 'With noise'))}${way(1, T('Lý tưởng', 'Ideal'))}</div><p class="fine">${q.clean ? T('Vẫn giữ tầm đo và góc nhìn của loại này, bỏ sai số và ảnh hưởng của thời tiết.', 'Keeps the range and the view of this model, without its errors and without weather.') : T('Rung và lệch theo tài liệu của hãng, thêm ảnh hưởng của thời tiết nếu đang bật.', 'Noise and offsets follow the maker’s documents, plus the weather if it is on.')} ${T('Nút này chỉ đổi số đo của cảm biến đang gắn. Nhiễu trong đầu vào của policy chỉnh ở mục Policy.', 'This only changes the readings of the sensor on the robot. Noise in the policy’s input is set in the Policy panel.')}</p>
    ${S.scan?.id === q.id && S.blocked ? `<p class="warn">${T('Thân robot che hơn nửa số tia. Thử nâng cảm biến lên hoặc đổi chỗ gắn.', 'The robot’s own body blocks more than half of the rays. Raise the sensor or choose another mount.')}</p>` : ''}
    ${L.length ? `<label class="field"><span>${T('Chỗ gắn', 'Mount')}</span><select id="mountAt">${[...L.map(o => [o.id, `${o.name}${o.from === 'manifest' ? T(', theo bản khai', ', from the manifest') : ', URDF'}`]), ['page', T('Chỗ trang tự chọn', 'The place the page picks')]].map(([v, t]) => `<option value="${esc(v)}" ${(m?.id ?? 'page') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>${m?.odd ? `<p class="warn">${T('Trục camera ở chỗ này chưa xoay nên nó nhìn lên trời.', 'The camera axes here are not turned, so it looks at the sky.')}</p>` : ''}` : s.give === 'imu' ? '' : `<p class="fine">${T('Robot này không ghi chỗ gắn loại cảm biến này, trang tự chọn chỗ.', 'This robot names no place for this kind of sensor, so the page picks one.')}</p>`}`;
}
