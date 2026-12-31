// DroneLab VN modification: use the TowerPro MG996R product specifications.
// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Hobby servos as their makers sell them: the torque that stops them (kg·cm) and the time for 60 degrees without a load (s).
/** The numbers printed on the data sheet or in the shop, at the highest voltage given. */
export const SERVOS = { kg35: { kgcm: 35, sec: .11, volt: 7.4, like: 'DS3235' }, kg25: { kgcm: 25, sec: .14, volt: 6.8, like: 'DS3225' }, mg996r: { kgcm: 11, sec: .15, volt: 6, like: 'MG996R' } };
/** What a visitor may type in. */
export const LIMITS = { kgcm: [.5, 500], sec: [.02, 2] };
/** Other motors: the torque comes from the robot file, and the joint is this many times stiffer than the page guesses from the weight. */
export const GEARED = { motor: 3, soft: 1 };
/** How far off (rad) a servo has to be before it pulls with all it has: 2 degrees. No data sheet says this. */
export const HOLD = 2 * Math.PI / 180;
export const KGCM = .0980665; // N·m

/** The two numbers of a servo, or null when they make no sense. */
export function readServo(o) { const s = { kgcm: Number(o?.kgcm), sec: Number(o?.sec) }; return Object.entries(LIMITS).every(([k, [lo, hi]]) => s[k] >= lo && s[k] <= hi) ? s : null; }
/** The same in the units of the simulation, for setup() in robot.js: { tau (N·m), v0 (rad/s), kp (N·m/rad) } */
export const motor = ({ kgcm, sec }, hold = HOLD) => ({ tau: kgcm * KGCM, v0: Math.PI / 3 / sec, kp: kgcm * KGCM / hold });
