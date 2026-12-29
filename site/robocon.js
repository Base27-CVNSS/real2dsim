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
// The Robocon page: a field, loose blocks and a robot that can grip them. It talks to robocon_worker.js, fills the panels and draws.
import { Arena } from './robocon_view.js'; import { panels, told, doing, unit } from './robocon_panels.js'; import { parseURDF } from './lib/robot.js'; import { expand, sort, meshesFor } from './lib/intake.js'; import { openPack } from './lib/loose.js'; import { NEW, RIG } from './lib/rig.js'; import * as wired from './robocon_power.js'; import { PARTS } from './lib/electric.js'; import { readChoice } from './lib/power.js'; import { T, setLang, lang, num } from './lib/lang.js';
const $ = i => document.getElementById(i), S = { F: null, o: { side: 1, size: 0, mass: 0, take: 4 }, rig: NEW(), choice: readChoice(PARTS), own: { top: RIG.speed[0], pad: RIG.pad[0] }, robot: null, made: null, packs: [], log: [], folds: {}, tab: null, err: '', packErr: '', auto: false, closed: false, tell: null };

// ---------- words
function words(l) { // the file holds English, data-vi and data-vi-label hold Vietnamese
  document.documentElement.lang = l; for (const e of document.querySelectorAll('[data-vi]')) { e.dataset.en ??= e.textContent; e.textContent = e.dataset[l]; } for (const e of document.querySelectorAll('[data-vi-label]')) { e.dataset.enLabel ??= e.getAttribute('aria-label'); e.setAttribute('aria-label', e.dataset[l + 'Label']); }
  const b = $('tongue'), [long, short] = l === 'vi' ? ['English', 'EN'] : ['Tiếng Việt', 'VI']; b.lang = l === 'vi' ? 'en' : 'vi'; b.firstChild.textContent = long; b.lastChild.textContent = short; b.setAttribute('aria-label', `${long} (${short})`);
}
{ let l = new URLSearchParams(location.search).get('lang'); try { l ||= localStorage.getItem('r2d.lang'); } catch { } if (l !== 'vi' && l !== 'en') l = (navigator.languages || [navigator.language]).some(x => /^vi\b/i.test(x)) ? 'vi' : 'en'; setLang(l); words(l); }
$('tongue').onclick = () => { const l = lang() === 'vi' ? 'en' : 'vi'; setLang(l); words(l); try { localStorage.setItem('r2d.lang', l); } catch { } send('lang', { lang: l }); hint(''); status(); draw(); };
const label = (e, vi, en) => { if (e.dataset.vi === vi && e.dataset.en === en) return; e.dataset.vi = vi; e.dataset.en = en; e.textContent = e.dataset[lang()]; }, text = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
let hintT; const hint = (t, ms = 6000) => { clearTimeout(hintT); $('hint').textContent = t; $('hint').hidden = !t; if (t && ms) hintT = setTimeout(() => { $('hint').hidden = true; }, ms); };
const loading = t => { $('load').hidden = !t; if (t) label($('loadText'), ...t); };

// ---------- physics thread
const view = new Arena($('view')), W = new Worker('robocon_worker.js', { type: 'module' }), send = (t, o = {}) => W.postMessage({ t, ...o }); let latest = null, asked = '', later = 0; window.robocon = { S, view };
W.onerror = e => { loading(null); hint(T(`MuJoCo không chạy được trong trình duyệt này: ${e.message || 'cần bản trình duyệt mới hơn'}`, `MuJoCo does not run in this browser: ${e.message || 'a newer browser is needed'}`), 0); };
/** why: 'robot' or 'pack' when a file of the visitor is new in the scene, so that it can be taken out again if it does not work */
const build = (why = '') => { clearTimeout(later); later = setTimeout(() => { asked = why; S.auto = false; send('build', { rig: S.rig, choice: S.choice, robot: S.robot && { urdf: S.robot.urdf, meshes: S.robot.meshes }, o: { ...S.o, take: S.o.take ? 4 : 0, top: S.own.top, pad: S.own.pad, packs: S.packs } }); }, 120); };
W.onmessage = ({ data: m }) => {
  if (m.t === 'pose') { latest = m; return; } if (m.t === 'engine') return build();
  if (m.t === 'built') { S.made = m; asked = ''; S.log = []; S.closed = false; latest = null; view.setRobot(parseURDF(m.sample ? m.urdf : S.robot.urdf, S.robot?.meshes), m.set); view.field(m.shapes); loading(null); parts(); status(); return draw(); }
  if (m.t === 'error') { loading(null); if (asked === 'robot') { S.robot = null; S.err = m.text; build(); open('robot'); } else if (asked === 'pack') { S.packs.pop(); S.packErr = m.text; build(); open('things'); } else hint(m.text, 0); asked = ''; return; }
  if (m.t === 'hand') { S.auto = false; S.closed = (S.tell?.hands[gripper()?.k] || 0) > .004; return status(); }
  if (m.t === 'again') { S.log = []; S.closed = false; view.field(S.made.shapes); return status(); }
  if (m.t === 'tell') { S.tell = m; if (S.tab === 'power' && $('powerNow')) $('powerNow').innerHTML = wired.live(m.power); if (m.events.length) { S.log.push(...m.events); hint(told(m.events.at(-1))); if (S.tab === 'judge') draw(); } if (m.dead.length) view.dead(m.dead); if (m.pilot?.end && S.auto) S.auto = false; if (S.made && S.robot && S.tab === 'robot') S.made.hands.forEach((h, i) => { h.at = m.hands[i]; }); status(); }
};
document.addEventListener('visibilitychange', () => send('pause', { on: document.hidden }));

// ---------- which joint is the lift and which one closes the gripper: by name, then by the way it moves
let lift = null, grip = null; const gripper = () => grip;
function parts() { const H = S.made.hands.map((h, k) => ({ ...h, k })).filter(h => !h.like), by = r => H.find(h => r.test(h.name)); grip = by(/grip|claw|finger|jaw|clamp|kep/i) || null; lift = by(/lift|elev|raise|mast|nang/i) || H.filter(h => h !== grip).sort((a, b) => b.slide - a.slide || b.hi - b.lo - a.hi + a.lo)[0] || null; for (const b of document.querySelectorAll('[data-jog]')) b.hidden = !lift; $('grip').hidden = !grip; $('hands').hidden = !lift && !grip; $('auto').hidden = !!S.robot; }
const jog = way => { if (lift) send('jog', { name: lift.name, way }); }, clamp = () => { if (!grip) return; S.closed = !S.closed; send('set', { name: grip.name, v: S.closed ? grip.hi : grip.lo }); status(); };

// ---------- the line under the scene
const fine = matchMedia('(pointer: fine)');
function status() {
  const m = S.tell, L = S.F?.match.seconds ?? 180, left = Math.ceil(L - (m?.clock || 0)), n = S.made?.things.length ?? 0, got = S.log.filter(e => e.kind === 'delivered').length, p = m?.pilot, last = S.log.at(-1);
  text('mPoints', String(m?.points ?? 0)); text('mBlocks', String(got)); text('mTime', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`); $('auto').dataset.on = S.auto; label($('autoText'), S.auto ? 'Dừng' : 'Chạy mẫu', S.auto ? 'Stop' : 'Sample run'); $('grip').setAttribute('aria-pressed', S.closed);
  label($('isRobot'), S.robot ? S.robot.name : 'Xe mẫu', S.robot ? S.robot.name : 'Sample'); { const w = PARTS.motors[S.choice.wheel]; label($('isPower'), ...S.robot ? ['Theo URDF', 'From the URDF'] : w ? [w.short, w.short] : ['Tự nhập', 'Typed in']); } label($('isField'), S.o.side > 0 ? 'Đội xanh' : 'Đội đỏ', S.o.side > 0 ? 'Blue team' : 'Red team'); label($('isThings'), `${n + S.packs.length} vật`, `${n + S.packs.length} things`); label($('isJudge'), m?.running ? `${m.points} điểm` : 'Chưa chạy', m?.running ? `${m.points} points` : 'Not started');
  if (!S.made) return; const [is, state, more] = m?.fallen ? ['bad', T('Xe đổ.', 'It fell over.'), T('Bấm Về vạch xuất phát để thử lại.', 'Press Back to start to try again.')] : S.auto && p ? ['go', T('Chạy mẫu.', 'Sample run.'), doing(p)] : p?.end && !m.over ? ['wait', T('Đã dừng.', 'Stopped.'), doing(p)] : m?.over ? ['wait', T('Hết giờ.', 'Time is up.'), T(`Được ${m.points} điểm.`, `${m.points} points.`)]
    : m?.running ? ['go', T('Bạn lái.', 'You drive.'), m.carried ? T(`Đang mang ${m.carried} khối.`, `Carrying ${m.carried} ${m.carried > 1 ? 'blocks' : 'block'}.`) : last ? told(last) : steer()] : ['wait', T('Sẵn sàng.', 'Ready.'), steer()];
  $('mState').dataset.is = is; delete $('mState').dataset.vi; delete $('mState').dataset.en; text('mState', state); text('mNote', m && m.pace < .8 && m.running && !m.over ? T('Máy bạn tính không kịp nên mọi thứ chậm hơn thời gian thật.', 'Your computer cannot keep up, so everything runs in slow motion.') : more);
}
const steer = () => fine.matches ? T('W A S D để lái, giữ Shift để đi chậm.', 'W A S D to drive, hold Shift to go slowly.') : T('Kéo cần tròn để lái.', 'Drag the round stick to drive.');

// ---------- driving
const key = {}, stick = [0, 0], TURN = 1.8, c1 = v => Math.max(-1, Math.min(1, v)); function drive() { const slow = key.shift ? .25 : 1, f = (key.w || key.arrowup ? 1 : 0) - (key.s || key.arrowdown ? 1 : 0) + stick[1], y = (key.a || key.arrowleft ? 1 : 0) - (key.d || key.arrowright ? 1 : 0) - stick[0], v = S.robot ? S.own.top : S.made?.rig?.speed ?? S.rig.speed; send('cmd', { v: [c1(f) * v * slow, 0, c1(y) * TURN * slow] }); }
const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox', MOVE = /^([wasd]|shift|arrow(up|down|left|right))$/;
addEventListener('keydown', e => { if (e.key === 'Escape' && S.tab) return open(null); if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k.startsWith('arrow') && e.target.type === 'range') return; if (MOVE.test(k)) { if (k !== 'shift') e.preventDefault(); if (!key[k]) { key[k] = 1; if (k !== 'shift' || key.w || key.a || key.s || key.d) drive(); } } else if ((k === 'r' || k === 'f') && !key[k]) { key[k] = 1; jog(k === 'r' ? 1 : -1); } else if (k === 'g' && !e.repeat) clamp(); });
addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (!key[k]) return; key[k] = 0; if (MOVE.test(k)) drive(); else jog(0); }); addEventListener('blur', () => { const on = Object.keys(key).filter(k => key[k]); for (const k of on) key[k] = 0; if (on.some(k => MOVE.test(k))) drive(); if (key.r === 0 || key.f === 0) jog(0); });
{ const p = $('pad'), k = $('knob'), R = () => p.clientWidth / 2 - 14; let on = null; const mv = e => { if (e.pointerId !== on) return; const b = p.getBoundingClientRect(), r = R(); let x = e.clientX - b.left - b.width / 2, y = b.height / 2 - (e.clientY - b.top); const l = Math.hypot(x, y); if (l > r) { x *= r / l; y *= r / l; } k.style.transform = `translate(${x}px, ${-y}px)`; const z = v => Math.abs(v / r) < .12 ? 0 : (v / r) * Math.abs(v / r); stick[0] = z(x); stick[1] = z(y); drive(); }, up = e => { if (e.pointerId !== on) return; on = null; k.style.transform = ''; stick[0] = stick[1] = 0; drive(); }; p.onpointerdown = e => { on = e.pointerId; p.setPointerCapture(on); mv(e); }; p.onpointermove = mv; p.onpointerup = p.onpointercancel = up; } // squared, so that small moves are slow
for (const b of document.querySelectorAll('[data-jog]')) { const way = +b.dataset.jog, stop = () => { if (b.dataset.on) { delete b.dataset.on; jog(0); } }; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); b.dataset.on = 1; jog(way); }; b.onpointerup = b.onpointercancel = b.onblur = stop; b.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); b.dataset.on = 1; jog(way); } }; b.onkeyup = stop; }
$('grip').onclick = clamp; $('again').onclick = () => { S.auto = false; send('again'); view.fresh = true; hint(''); }; $('auto').onclick = () => { S.auto = !S.auto; S.log = []; if (S.auto) { view.field(S.made.shapes); view.fresh = true; } else S.closed = (S.tell?.hands[grip?.k] || 0) > .004; send('pilot', { on: S.auto }); hint(''); status(); }; $('whole').onclick = () => view.above(S.o.side);

// ---------- files dropped anywhere on the page
const walk = async (e, at = '') => e.isFile ? [{ name: e.name, path: at + e.name, file: await new Promise((a, b) => e.file(a, b)) }] : (await Promise.all(await (async () => { const r = e.createReader(), o = []; for (; ;) { const k = await new Promise((a, b) => r.readEntries(a, b)); if (!k.length) return o; o.push(...k); } })().then(k => k.map(x => walk(x, `${at}${e.name}/`))))).flat();
let deep = 0; addEventListener('dragenter', e => { e.preventDefault(); deep++; $('over').hidden = false; }); addEventListener('dragleave', () => { if (--deep <= 0) { deep = 0; $('over').hidden = true; } }); addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', async e => { e.preventDefault(); deep = 0; $('over').hidden = true; const it = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean); take((await Promise.all(it.map(x => walk(x)))).flat()); });
$('files').onchange = e => { take([...e.target.files].map(f => ({ name: f.name, path: f.webkitRelativePath || f.name, file: f }))); e.target.value = ''; };
async function take(all) { // a robot or a pack of things, told apart by what the file says
  S.err = S.packErr = ''; const list = (await expand(all)).map(f => ({ ...f, path: f.path.replace(/\\/g, '/') })); let bot = null, thing = false; for (const f of sort(list).urdf) { const t = await f.file.text(); if (/<robot[\s>]/.test(t)) bot ||= { f, t }; else if (/<mujoco[\s>]/.test(t)) thing = true; }
  if (bot) { try { const meshes = await meshesFor(bot.t, list), rob = parseURDF(bot.t, meshes); S.robot = { name: rob.name || bot.f.name, urdf: bot.t, meshes }; build('robot'); } catch (x) { S.err = x.message; } return open('robot'); }
  if (thing) { try { const pack = await openPack(list), k = S.packs.length; S.packs.push({ pack, at: [[2.2, -4.3], [1.9, 4.3], [-2.2, -4.3], [-1.9, 4.3]][k % 4].map((v, i) => i ? v : v * S.o.side), yaw: 0 }); /* the open corners, off the way of the sample robot */ build('pack'); } catch (x) { S.packErr = x.message; } return open('things'); }
  hint(T('Trang cần file URDF của robot, hoặc gói có file MuJoCo (.xml).', 'The page needs a robot as URDF, or a pack with a MuJoCo file (.xml).'), 9000);
}
const save = (name, u) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u])); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

// ---------- panels
function draw() {
  const t = S.tab, b = $('body'), was = b.contains(document.activeElement) && [...document.activeElement.attributes].filter(a => a.name.startsWith('data-')).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join(''), at = b.scrollTop, same = b.dataset.tab === String(t); for (const e of document.querySelectorAll('[data-tab][aria-controls]')) e.setAttribute('aria-expanded', e.dataset.tab === t); $('panel').hidden = !t; document.body.classList.toggle('open', !!t); if (!t) return;
  const [title, html] = panels(S)[t](); $('title').textContent = title; b.innerHTML = html; b.dataset.tab = t; b.scrollTop = same ? at : 0; if (same && was) b.querySelector(was)?.focus({ preventScroll: true });
}
function open(t) { const was = S.tab, back = !t && $('panel').contains(document.activeElement); S.tab = t; draw(); if (t && t !== was) $('title').focus({ preventScroll: true }); if (back) document.querySelector(`[data-tab="${was}"]`)?.focus(); }
for (const b of document.querySelectorAll('nav [data-tab]')) b.onclick = () => open(S.tab === b.dataset.tab ? null : b.dataset.tab); $('close').onclick = () => open(null);
$('body').addEventListener('toggle', e => { if (e.target.dataset?.fold) S.folds[e.target.dataset.fold] = e.target.open; }, true);
const shown = t => { const o = t.previousElementSibling, v = +t.value, d = t.dataset; if (d.tune) o.textContent = wired.shown(d.tune, v); else if (d.rig) o.textContent = unit(d.rig, v); else if (d.own) o.textContent = unit(d.own === 'top' ? 'speed' : 'pad', v); else if (d.mu) o.textContent = num(v, 2); else if (d.turn) o.textContent = `${v}°`; else if (d.joint) { const h = S.made.hands.find(h => h.name === d.joint); o.textContent = h.slide ? `${num(1000 * v, 0)} mm` : `${num(v * 180 / Math.PI, 0)}°`; } };
$('body').addEventListener('input', e => { const t = e.target; if (t.type !== 'range') return; shown(t); if (t.dataset.joint) send('set', { name: t.dataset.joint, v: +t.value }); });
$('body').addEventListener('change', e => { const t = e.target, d = t.dataset, v = +t.value, c = S.tab === 'power' && wired.typed(t, S); if (c) { S.choice = c; draw(); build(); } else if (d.rig) { S.rig[d.rig] = v; build(); } else if (d.own) { S.own[d.own] = v; build(); } else if (d.mu) { S.o[d.mu] = v; build(); } else if (d.turn) { S.packs[d.turn].yaw = v * Math.PI / 180; build(); } else if (d.tick) { S.o[d.tick] = t.checked ? 4 : 0; build(); } else if (d.at) { const [i, k] = d.at.split(' '), x = Number(t.value.replace(',', '.')); if (Number.isFinite(x)) { S.packs[i].at[k] = Math.max(-5.5, Math.min(5.5, x)); build(); } } });
$('body').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, c = S.tab === 'power' && wired.press(b, S); if (c) { S.choice = c; status(); draw(); return build(); } for (const k of ['side', 'size', 'mass']) if (d[k] !== undefined) { S.o[k] = +d[k]; draw(); return build(); }
  if (d.off !== undefined) { S.packs.splice(+d.off, 1); draw(); return build(); } if (d.do === 'open' || d.do === 'pack') return $('files').click(); if (d.do === 'sample') { S.robot = null; S.err = ''; return build(); } if (d.do === 'urdf') return save('transporter.urdf', S.made.urdf);
});

// ---------- every frame
function frame() { requestAnimationFrame(frame); if (latest) { view.pose(latest.q); view.place(latest.L); view.draw(); } } new ResizeObserver(() => { if (latest) view.draw(); }).observe($('stage'));
(async () => { try { const r = await fetch('data/robocon_2027.json'); if (!r.ok) throw new Error(T('Không tải được số đo của sân. Kiểm tra mạng rồi mở lại trang.', 'Could not load the sizes of the field. Check your connection and reload the page.')); S.F = await r.json(); send('init', { lang: lang(), field: S.F }); frame(); } catch (e) { loading(null); hint(e.message, 0); } })();
