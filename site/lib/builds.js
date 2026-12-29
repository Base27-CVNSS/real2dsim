// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Five sample TR builds (from balanced baseline to classic mechanical mistakes) and four coupled trade-off sliders.
// Every build only changes real physical parameters in rig.js and power.js — no fake handicaps or scripted failures.
import { T } from './lang.js';
import { NEW, readRig } from './rig.js';
import { CHOICE, readChoice } from './power.js';

const clip = (v, a, b) => Math.max(a, Math.min(b, v));
const round1 = v => Math.round(v * 10) / 10;

/** Four discrete lift/gripper actuator tiers for the coupled trade-off cabinet: bigger actuator = stronger, heavier on the nose, higher raw squeeze. */
export const ACTUATOR_TIERS = [
  { level: 0, motor: 'm2006', nose: 0, squeeze: 18, spool: 44, vi: 'Nhẹ (M2006 · +0 kg mũi)', en: 'Light (M2006 · +0 kg nose)' },
  { level: 1, motor: 'm3508', nose: 0, squeeze: 28, spool: 40, vi: 'Cân bằng (M3508 · +0 kg mũi)', en: 'Balanced (M3508 · +0 kg nose)' },
  { level: 2, motor: 'ak60', nose: 2.5, squeeze: 52, spool: 40, vi: 'Mạnh (AK60-6 · +2,5 kg mũi)', en: 'Strong (AK60-6 · +2.5 kg nose)' },
  { level: 3, motor: 'ak70', nose: 5.5, squeeze: 85, spool: 44, vi: 'Quá khổ (AK70-10 · +5,5 kg mũi)', en: 'Oversized (AK70-10 · +5.5 kg nose)' },
];

/** Five classic mechanical TR builds, from balanced baseline to real student design errors. */
export const TR_BUILDS = [
  {
    id: 'balanced',
    tag: () => [T('Chuẩn đối chiếu', 'Baseline'), 'known'],
    name: () => T('1. TR Chuẩn cân bằng', '1. Balanced TR'),
    mistake: () => T('Khung đầm, trọng tâm thấp và đối xứng, tỉ số truyền 1:1 hợp lý.', 'Low, centered CoM, symmetrical frame, balanced 1:1 gearing.'),
    symptom: () => T('Chạy êm, leo dốc 3,5 m mượt, phanh không chúi đầu.', 'Drives smoothly, climbs the 3.5 m ramp cleanly, brakes flat.'),
    lesson: () => T('Dùng làm chuẩn đối chiếu trước khi thử các bản lỗi cơ khí.', 'Baseline reference before trying the mechanical failure builds.'),
    rig: { frame: 19, width: .62, wheel: .0625, speed: 1.2, stroke: .5, lift: .4, reach: .225, opening: .38, squeeze: 25, pad: .6, nose: 0, bias: 0, tyre: .7 },
    choice: { wheel: 'm3508', gear: 1, lift: 'm3508', spool: 40, grip: 'm2006', pinion: 20, battery: 'ma5200', charge: 1, gnd: true, guard: true },
  },
  {
    id: 'nose_heavy',
    tag: () => [T('Nặng đầu', 'Nose-heavy'), 'red'],
    name: () => T('2. Đầu nặng — Servo quá khổ', '2. Nose-heavy — Oversized servos'),
    mistake: () => T('Lắp cụm nâng/kẹp AK70 quá khổ (+5,5 kg) ở mũi trên khung nhẹ, hẹp và pin 2000 mAh.', 'Oversized AK70 lift/gripper (+5.5 kg) on a light, narrow frame and a small 2000 mAh pack.'),
    symptom: () => T('Chấm CoM sát trục trước; nâng khối hay phanh gấp dễ nhấc bánh sau, leo dốc dễ chúi/lật và sụt áp.', 'CoM rides the front axle; lifting or braking lifts the rear wheels, pitches on the ramp, and sags the pack.'),
    lesson: () => T('Cơ cấu chấp hành quá dư lực làm nặng mũi, phá cân bằng trọng tâm và rút dòng lớn.', 'Oversized actuators add nose mass, break CoM balance, and draw heavier peak current.'),
    rig: { frame: 11, width: .50, wheel: .0625, speed: 1.4, stroke: .55, lift: .45, reach: .235, opening: .38, squeeze: 55, pad: .65, nose: 5.5, bias: 0, tyre: .7 },
    choice: { wheel: 'm3508', gear: 1, lift: 'ak70', spool: 44, grip: 'ak70', pinion: 20, battery: 'ma2000', charge: 1, gnd: true, guard: true },
  },
  {
    id: 'speed_greedy',
    tag: () => [T('Thiếu mô-men', 'Torque starved'), 'red'],
    name: () => T('3. Tỉ số truyền sai (Ham tốc độ)', '3. Wrong gear ratio (Speed-greedy)'),
    mistake: () => T('Dùng M2006 truyền tăng tốc 0,5:1 với bánh lớn 170 mm và tang nâng quá to 96 mm.', 'M2006 motors on tall 0.5:1 gearing with 170 mm wheels and an oversized 96 mm lift spool.'),
    symptom: () => T('Chạy sàn phẳng rất nhanh nhưng leo dốc 3,5 m đuối đứng bánh, nóng máy và xệ tay nâng ở 100% tải.', 'Fast on flat floor, but stalls and overheats on the 3.5 m ramp while the lift saturates at 100%.'),
    lesson: () => T('Tỉ số truyền là đánh đổi trực tiếp giữa tốc độ mặt phẳng và lực kéo leo dốc / nâng tải.', 'Gearing directly trades flat speed against hill-climbing thrust and lift margin.'),
    rig: { frame: 24, width: .62, wheel: .085, speed: 2.8, stroke: .5, lift: .9, reach: .225, opening: .38, squeeze: 25, pad: .6, nose: 1.5, bias: 0, tyre: .7 },
    choice: { wheel: 'm2006', gear: .5, lift: 'm2006', spool: 96, grip: 'm2006', pinion: 20, battery: 'ma3750', charge: 1, gnd: true, guard: true },
  },
  {
    id: 'heavy_slick',
    tag: () => [T('Trượt & trôi', 'Heavy & slick'), 'red'],
    name: () => T('4. Xe nặng + bánh ít bám', '4. Heavy frame + slick tyres'),
    mistake: () => T('Nhồi khung nặng 42 kg đi kèm lốp cứng ma sát thấp (μ = 0,20).', 'Overbuilt 42 kg chassis on hard low-grip tyres (μ = 0.20).'),
    symptom: () => T('Vào cua văng đuôi, phanh xong trôi dài đâm đổ khối, leo dốc báo trượt bánh (Slip).', 'Fishtails in turns, slides past blocks on braking, and spins wheels on the ramp (Slip).'),
    lesson: () => T('Quán tính lớn cùng độ bám kém phá hỏng độ chính xác khi căn càng 380 mm vào khối 350 mm.', 'Excess inertia and low traction spoil precision when aligning a 380 mm claw onto a 350 mm block.'),
    rig: { frame: 42, width: .66, wheel: .0625, speed: 1.8, stroke: .5, lift: .4, reach: .225, opening: .38, squeeze: 30, pad: .6, nose: 0, bias: 0, tyre: .20 },
    choice: { wheel: 'ak60', gear: 1.2, lift: 'm3508', spool: 40, grip: 'm2006', pinion: 20, battery: 'ma5200', charge: 1, gnd: true, guard: true },
  },
  {
    id: 'asymmetric',
    tag: () => [T('Lệch ngang', 'Off-center'), 'red'],
    name: () => T('5. Lệch tải không đối xứng', '5. Asymmetric lateral load'),
    mistake: () => T('Đặt khối pin và cụm tải lệch hẳn +20 cm sang một bên trục dọc.', 'Battery and payload mass mounted +20 cm off the centerline.'),
    symptom: () => T('Bấm đi thẳng nhưng xe tự kéo lệch quỹ đạo, leo dốc dễ trượt xoay ngang và CoM dạt mép.', 'Pulls off-straight when driving forward, yaws on the ramp, and CoM dot drifts toward the side.'),
    lesson: () => T('Phân bổ khối lượng đối xứng hai bên trục xe quyết định khả năng đi thẳng và bám dốc.', 'Lateral weight symmetry directly controls straight tracking and slope stability.'),
    rig: { frame: 19, width: .58, wheel: .0625, speed: 1.4, stroke: .5, lift: .4, reach: .225, opening: .38, squeeze: 25, pad: .6, nose: 0, bias: .20, tyre: .55 },
    choice: { wheel: 'm3508', gear: 1, lift: 'm3508', spool: 40, grip: 'm2006', pinion: 20, battery: 'ma5200', charge: 1, gnd: true, guard: true },
  },
];

export const buildById = id => TR_BUILDS.find(b => b.id === id) || null;

/** Applies one of the 5 preset TR builds, returning fresh { rig, choice }. */
export function applyBuild(P, id) {
  const b = buildById(id) || TR_BUILDS[0];
  return {
    id: b.id,
    rig: readRig({ ...NEW(), ...b.rig }),
    choice: readChoice(P, { ...CHOICE, ...b.choice }),
  };
}

/** Identifies which preset matches the current rig + choice, or 'custom' if modified. */
export function detectBuild(rig, choice) {
  for (const b of TR_BUILDS) {
    const rOk = Object.entries(b.rig).every(([k, v]) => Math.abs((rig?.[k] ?? 0) - v) <= (k === 'tyre' || k === 'bias' ? .015 : .02));
    const cOk = ['wheel', 'lift', 'grip', 'battery', 'gear', 'spool'].every(k =>
      typeof b.choice[k] === 'number' ? Math.abs((choice?.[k] ?? 0) - b.choice[k]) <= .05 : choice?.[k] === b.choice[k]
    );
    if (rOk && cOk) return b.id;
  }
  return 'custom';
}

/** Current position of the 4 coupled trade-off sliders, derived from rig + choice. */
export function readTradeoffs(rig, choice) {
  const liftId = choice?.lift || 'm3508';
  const tier = ACTUATOR_TIERS.findIndex(t => t.motor === liftId);
  return {
    frame: clip(rig?.frame ?? 19, 10, 42),
    act: tier >= 0 ? tier : (rig?.nose >= 4 ? 3 : rig?.nose >= 1.5 ? 2 : 1),
    gear: clip(choice?.gear ?? 1, .5, 3),
    tyre: clip(rig?.tyre ?? .7, .2, 1),
  };
}

/** Applies one coupled trade-off slider change, coupling real mass, stance, CoM nose weight, speed/torque and grip. */
export function applyTradeoff(P, rig, choice, key, rawVal) {
  const r = readRig(rig), c = readChoice(P, choice), v = Number(rawVal);
  if (!Number.isFinite(v)) return { rig: r, choice: c };
  if (key === 'frame') {
    const f = clip(v, 10, 42);
    const w = +(0.50 + 0.22 * (f - 10) / 32).toFixed(2);
    return { rig: readRig({ ...r, frame: f, width: w }), choice: c };
  }
  if (key === 'act') {
    const t = ACTUATOR_TIERS[clip(Math.round(v), 0, ACTUATOR_TIERS.length - 1)];
    return {
      rig: readRig({ ...r, nose: t.nose, squeeze: t.squeeze }),
      choice: readChoice(P, { ...c, lift: t.motor, grip: t.motor, spool: t.spool }),
    };
  }
  if (key === 'gear') {
    const g = round1(clip(v, .5, 3));
    const sp = round1(clip(1.6 / g, .4, 2.8));
    return { rig: readRig({ ...r, speed: sp }), choice: readChoice(P, { ...c, gear: g }) };
  }
  if (key === 'tyre') {
    const mu = +clip(v, .2, 1).toFixed(2);
    return { rig: readRig({ ...r, tyre: mu }), choice: c };
  }
  return { rig: r, choice: c };
}
