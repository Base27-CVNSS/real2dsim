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

// Persistent user setup (robot, mechanics, real hardware, sensor) across grounds and page reloads.
// Ephemeral run state (position, elapsed time, fallen state, trail) is intentionally excluded.
import { T, num } from './lib/lang.js';
import { PARTS } from './lib/electric.js';
import { readSupply } from './lib/supply.js';
import { analyse } from './lib/robot.js';
import { SENSORS } from './lib/sensors.js';
import { FIRST, readBlock } from './lib/blocks.js';
import { GEARED, SERVOS, readServo } from './lib/servo.js';
import { JOB, sensing } from './sensing.js';

export const STORAGE_KEY = 'real2dsim_user_setup_v1';

const SHORT_BOT = {
  go2: 'Go2',
  spotmicro: 'SpotMicro',
  unitree_g1: 'G1',
  booster_t1: 'T1',
  clearpath_husky_a200: 'Husky',
  clearpath_jackal_j100: 'Jackal',
};

/** Exact count of driven actuators for the loaded robot (matches MuJoCo electric assignment). */
export function actuatorCount(S) {
  if (S.set?.wheels) return S.set.wheels.filter(w => !w.idle).length;
  const powered = S.set?.joints?.filter(j => j.part) || [];
  if (powered.length) return new Set(powered.map(j => j.name)).size;
  if (S.parsed) {
    const an = analyse(S.parsed);
    if (an.wheels?.length) return an.wheels.filter(w => !w.idle).length;
    if (an.legs?.length) return new Set(an.legs.flatMap(g => g.js.map(j => j.name))).size;
  }
  return S.set?.joints?.length || 12;
}

const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));

/** The balance block, in one fixed order of fields. run: what it does on the robot, '' when it is not on it. null: nothing worth keeping, or not readable. */
function tidyBlock(d) {
  const num = d && readBlock({ ...d.num, on: 1 }), own = d && readServo(d.own);
  if (!num || !own || !['', 'on', 'off'].includes(d.run) || !Object.hasOwn({ own: 1, ...SERVOS, ...GEARED }, d.servo)) return null;
  return { run: d.run, by: ['tuned', 'hand'].includes(d.by) ? d.by : '', servo: d.servo, own: { kgcm: own.kgcm, sec: own.sec }, num };
}
/** The block as it is now: kept while it runs the robot, and also when its numbers were tuned or set by hand. */
function blockNow(S) {
  const B = S.blk, run = S.brain?.kind === 'blocks' ? S.brain.block?.on ? 'on' : 'off' : '';
  return B && (run || B.by) ? tidyBlock({ run, by: B.by, servo: B.servo, own: B.own, num: B.block ?? FIRST }) : null;
}

/** Build a clean, deterministic snapshot of user setup (no ephemeral simulation state). */
export function snapshot(S) {
  const o = S.opt || {}, q = S.sense || {};
  const power = o.power ? readSupply(o.power) : null;
  const joints = {};
  if (o.joints && typeof o.joints === 'object') {
    for (const k of Object.keys(o.joints).sort()) {
      const j = o.joints[k];
      if (j && Object.keys(j).length) joints[k] = clone(j);
    }
  }
  return {
    v: 1,
    robotId: S.bot?.sample ? (S.bot.id || '') : '',
    robotName: S.bot?.name || '',
    sample: !!S.bot?.sample,
    opt: {
      strength: Number.isFinite(o.strength) ? o.strength : 1,
      stiffness: Number.isFinite(o.stiffness) ? o.stiffness : 1,
      height: Number.isFinite(o.height) ? o.height : null,
      kg: Number.isFinite(o.kg) ? o.kg : null,
      joints,
      power,
    },
    sense: {
      id: q.by ? '' : q.id || '', // the MPU that came with the block is kept with the block
      up: q.up ?? null,
      pitch: q.pitch ?? null,
      models: !!q.models,
      clean: !!q.clean,
      mount: q.mount ?? null,
    },
    block: blockNow(S),
  };
}

/** Load and sanitize saved setup from localStorage. Returns null if missing or invalid. */
export function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || d.v !== 1 || typeof d !== 'object') return null;
    const opt = d.opt || {}, s = d.sense || {};
    return {
      v: 1,
      robotId: typeof d.robotId === 'string' ? d.robotId : '',
      robotName: typeof d.robotName === 'string' ? d.robotName : '',
      sample: d.sample !== false,
      opt: {
        strength: Number.isFinite(opt.strength) ? opt.strength : 1,
        stiffness: Number.isFinite(opt.stiffness) ? opt.stiffness : 1,
        height: Number.isFinite(opt.height) ? opt.height : null,
        kg: Number.isFinite(opt.kg) ? opt.kg : null,
        joints: opt.joints && typeof opt.joints === 'object' ? opt.joints : {},
        power: opt.power ? readSupply(opt.power) : null,
      },
      sense: {
        id: typeof s.id === 'string' && (!s.id || SENSORS[s.id]) ? s.id : '',
        up: Number.isFinite(s.up) ? s.up : null,
        pitch: Number.isFinite(s.pitch) ? s.pitch : null,
        models: !!s.models,
        clean: !!s.clean,
        mount: typeof s.mount === 'string' ? s.mount : null,
      },
      block: tidyBlock(d.block),
    };
  } catch {
    return null;
  }
}

/** Convert a saved opt record into the shape expected by useRobot(b, opt). */
export function toRuntimeOpt(saved) {
  if (!saved?.opt) return {};
  const o = saved.opt, out = {
    strength: o.strength,
    stiffness: o.stiffness,
    height: o.height,
    joints: clone(o.joints || {}),
  };
  if (o.kg != null) out.kg = o.kg;
  if (o.power) out.power = readSupply(o.power);
  return out;
}

export function saveSetup(S) {
  const snap = snapshot(S);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snap)); } catch { }
  return snap;
}

export function clearSetup() {
  try { localStorage.removeItem(STORAGE_KEY); } catch { }
}

/** True when current setup differs from the last saved snapshot (or from factory defaults if nothing saved yet). */
export function isDirty(S, saved) {
  if (!S.bot) return false;
  const now = snapshot(S);
  if (saved) return JSON.stringify(now) !== JSON.stringify(saved);
  const defId = S.list?.[0]?.id || 'go2';
  const isDefault = now.sample && now.robotId === defId && !now.opt.power && now.opt.kg == null
    && now.opt.strength === 1 && now.opt.stiffness === 1 && now.opt.height == null
    && !Object.keys(now.opt.joints).length && !now.sense.id && !now.block;
  return !isDefault;
}

const shortBat = c => {
  if (c.battery === 'own') return `${c.own_battery.cells}S ${Math.round(c.own_battery.ah * 1000)}mAh`;
  const b = PARTS.batteries[c.battery];
  return b ? `${b.cells}S ${Math.round(b.ah * 1000)}mAh` : '';
};

const shortRail = c => {
  if (!c.rail) return T('Nối thẳng', 'Direct');
  if (c.rail === 'd24v150f6') return 'Pololu 6V';
  if (c.rail === 'd24v150f7') return 'Pololu 7.5V';
  if (c.rail === 'ubec6') return 'UBEC 6V';
  if (c.rail === 'ubec7') return 'UBEC 7.4V';
  return PARTS.rails[c.rail]?.name || c.rail;
};

/** Compact one-line summary for the floating Mini Setup Summary HUD. */
export function formatSummary(S) {
  if (!S.bot) return T('Đang tải cấu hình…', 'Loading setup…');
  const bot = SHORT_BOT[S.bot.id] || S.bot.name;
  const c = S.opt?.power ? readSupply(S.opt.power) : null;
  const items = [bot];
  if (c) {
    const n = actuatorCount(S);
    const m = PARTS.motors[c.motor] || PARTS.servos[c.motor];
    const mLabel = c.motor === 'own' ? T('Tự nhập', 'Custom') : (m?.short || m?.name || c.motor);
    items.push(`${mLabel}${c.shop ? T(' (hàng thực tế)', ' (as sold)') : ''} ×${n}`);
    items.push(`${shortBat(c)}${c.charge < 0.99 ? ` (${num(100 * c.charge, 0)}%)` : ''}`);
    items.push(shortRail(c));
    items.push(PARTS.wires[c.wire]?.name || c.wire);
    items.push(c.gnd ? T('GND: Chung', 'GND: Shared') : T('GND: Chưa nối', 'GND: Open'));
  } else {
    items.push(T('Nguồn hoàn hảo', 'Perfect supply'));
    if (S.opt?.kg != null) items.push(`${num(S.opt.kg, 1)} kg`);
  }
  for (const o of sensing(S)) items.push(`${o.name}: ${JOB()[o.job]}`);
  return items.join(' | ');
}
