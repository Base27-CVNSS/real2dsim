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

// Single source of truth for the real2Dsim workspace shell: 4 top-bar tabs, horizontal sub-tabs inside each panel,
// and modal dialogs for reference/export tasks. Add or remove features here so navigation stays predictable.
import { T } from './lib/lang.js';

export const SHELL_TABS = [
  { id: 'robot', min: 1, subs: ['models', 'mech'] },
  { id: 'env', min: 1, subs: ['ground', 'weather', 'obstacles'] },
  { id: 'hardware', min: 2, subs: ['motors', 'power', 'sense'] },
  { id: 'control', min: 3, subs: ['policy', 'diag'] },
];

export const DEFAULT_SUB = () => ({ robot: 'models', env: 'ground', hardware: 'motors', control: 'policy', check: '' });

export const TAB_TITLE = () => ({
  robot: T('Robot', 'Robot'),
  env: T('Môi trường', 'Environment'),
  hardware: T('Phần cứng', 'Hardware'),
  control: T('Điều khiển', 'Control'),
  check: T('Kiểm map', 'Map check'),
});

export const SUB_LABEL = () => ({
  models: T('Mẫu robot', 'Models'),
  mech: T('Cơ khí', 'Mechanics'),
  ground: T('Sân & Mặt đất', 'Ground'),
  weather: T('Thời tiết', 'Weather'),
  obstacles: T('Đá cản', 'Obstacles'),
  motors: T('Động cơ', 'Motors'),
  power: T('Pin & Dây', 'Power & Wire'),
  sense: T('Cảm biến', 'Sensors'),
  blocks: T('Cảm biến', 'Sensors'),
  policy: T('Policy', 'Policy'),
  diag: T('Chẩn đoán', 'Diagnostics'),
  guide: T('Hướng dẫn', 'Guide'),
  source: T('Nguồn & Giấy phép', 'Sources & Licences'),
});

// Legacy and deep-link route aliases -> canonical [mainTab, subTab] or modal.
const PANEL_ALIAS = {
  robot: ['robot', null],
  models: ['robot', 'models'],
  mech: ['robot', 'mech'],
  env: ['env', null],
  ground: ['env', 'ground'],
  weather: ['env', 'weather'],
  obstacles: ['env', 'obstacles'],
  hardware: ['hardware', null],
  motors: ['hardware', 'motors'],
  power: ['hardware', 'power'],
  sense: ['hardware', 'sense'],
  blocks: ['hardware', 'blocks'],
  control: ['control', null],
  policy: ['control', 'policy'],
  diag: ['control', 'diag'],
  map: ['control', 'diag'],
  check: ['check', ''],
};

const MODAL_ALIAS = {
  help: ['help', 'guide'],
  source: ['help', 'source'],
  export: ['export', 'all'],
  get: ['export', 'all'],
};

/** Resolve any tab/modal name (canonical or legacy) to { kind: 'panel'|'modal', id, sub }. */
export function resolveRoute(target, sub, currentSubs = DEFAULT_SUB()) {
  if (!target) return null;
  if (MODAL_ALIAS[target]) {
    const [id, defSub] = MODAL_ALIAS[target];
    return { kind: 'modal', id, sub: sub || defSub };
  }
  const hit = PANEL_ALIAS[target];
  if (!hit) return { kind: 'panel', id: target, sub: sub || '' };
  const [id, forcedSub] = hit;
  return { kind: 'panel', id, sub: sub || forcedSub || currentSubs[id] || '' };
}

/** Sub-tab list for a main panel, filtered cleanly by current level when appropriate. */
export function subItemsFor(tab, level = 3) {
  const L = SUB_LABEL(), def = SHELL_TABS.find(x => x.id === tab);
  if (!def) return [];
  const subs = tab === 'robot' && level < 2 ? ['models'] : def.subs;
  return subs.map(id => [id, L[id]]);
}
