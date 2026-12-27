// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: MPL-2.0
//
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Deterministic synthetic rock obstacles (cobbles and rockfall debris) seated directly onto any real2Dsim ground.
// Pure math, Z-up native, strictly convex polyhedra shared identically between browser physics (MuJoCo WASM),
// browser sensors (rays.js), height queries (height_scan / place), and Python (kit/real2dsim_obstacles.py).
// These rocks are synthetic stress-test obstacles, not measurements of the LiDAR ground; they are OFF by default.

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const r4 = v => +v.toFixed(4), r6 = v => +v.toFixed(6);

/** Same xorshift32 PRNG as lib/weather.js and kit/real2dsim_weather.py, so browser and Python place identical rocks. */
export class Dice {
  constructor(s = 1) { this.s = (s >>> 0) || 1; for (let i = 0; i < 8; i++) this.u(); }
  u() { let x = this.s; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; this.s = x >>> 0; return this.s / 4294967296; }
}

/** Eight strictly convex Z-up unit rock polyhedra (0-3 weathered cobbles, 4-7 fractured angular boulders).
 *  Each rests on z = 0, centered in XY with max XY radius 1.0, outward CCW faces. Verified against MuJoCo Qhull (< 1 um). */
export const SHAPES = [
  { kind: 'cobble', h: 0.7162, v: [0.113, 0.1745, 0.7162, 0.0674, -0.3865, 0.6288, -0.5297, 0.2363, 0.6111, 0.74, 0.0527, 0.6082, -0.4672, -0.4595, 0.5068, -0.0857, 0.7269, 0.5248, 0.5754, -0.5159, 0.4511, -0.8601, -0.0138, 0.4036, 0.7978, 0.5366, 0.3884, -0.13, -0.6681, 0.3266, -0.6253, 0.6283, 0.2924, 0.9781, -0.2081, 0.2602, -0.7176, -0.36, 0.2424, 0.2771, 0.7844, 0.189, 0.3184, -0.6295, 0.1828, -0.7846, 0.2073, 0.15, 0.7824, 0.2095, 0.095, -0.3139, -0.477, 0.1133, -0.2171, 0.4937, 0.0309, 0.3993, -0.2538, 0.0158, -0.3175, -0.0781, 0], f: [10, 5, 13, 2, 0, 5, 2, 7, 4, 2, 10, 7, 2, 5, 10, 8, 5, 0, 8, 13, 5, 8, 11, 16, 8, 16, 13, 1, 0, 2, 1, 2, 4, 14, 11, 6, 15, 7, 10, 18, 13, 16, 18, 20, 15, 18, 10, 13, 18, 15, 10, 3, 8, 0, 3, 0, 1, 3, 1, 6, 3, 6, 11, 3, 11, 8, 12, 4, 7, 12, 7, 15, 12, 15, 20, 9, 14, 6, 9, 1, 4, 9, 6, 1, 9, 4, 12, 19, 20, 18, 19, 18, 16, 19, 16, 11, 19, 11, 14, 17, 12, 20, 17, 20, 19, 17, 19, 14, 17, 14, 9, 17, 9, 12] },
  { kind: 'cobble', h: 0.7015, v: [0.3044, 0.0149, 0.7015, -0.2834, -0.3351, 0.6201, -0.1144, 0.4869, 0.6406, 0.5327, -0.3619, 0.5416, -0.8284, -0.0742, 0.5206, 0.6725, 0.4727, 0.5051, -0.0328, -0.6273, 0.4195, -0.7079, 0.5523, 0.4187, 0.9526, -0.1222, 0.3627, -0.7272, -0.4176, 0.3189, 0.2187, 0.7616, 0.2891, 0.4291, -0.5772, 0.2558, -0.9846, 0.175, 0.2251, 0.9212, 0.2883, 0.1946, -0.307, -0.5851, 0.1858, -0.363, 0.644, 0.1318, 0.6739, -0.2912, 0.1338, -0.7042, -0.1824, 0.1073, 0.3979, 0.4401, 0.0495, 0.0893, -0.4192, 0.0725, -0.4051, 0.1771, 0.0108, 0.2655, -0.0195, 0], f: [5, 0, 8, 5, 10, 2, 5, 2, 0, 3, 8, 0, 13, 5, 8, 13, 10, 5, 11, 8, 3, 11, 3, 6, 1, 3, 0, 1, 6, 3, 1, 0, 2, 1, 2, 4, 7, 2, 10, 7, 10, 15, 7, 15, 12, 7, 12, 4, 7, 4, 2, 18, 13, 21, 18, 15, 10, 18, 10, 13, 9, 6, 1, 9, 1, 4, 9, 4, 12, 9, 12, 17, 20, 18, 21, 20, 15, 18, 20, 12, 15, 20, 17, 12, 16, 13, 8, 16, 8, 11, 16, 21, 13, 19, 20, 21, 19, 17, 20, 19, 21, 16, 19, 16, 11, 14, 9, 17, 14, 17, 19, 14, 6, 9, 14, 11, 6, 14, 19, 11] },
  { kind: 'cobble', h: 0.7253, v: [0.1681, -0.1331, 0.7253, -0.4617, 0.0566, 0.6481, 0.4246, 0.3185, 0.633, -0.148, -0.5552, 0.6302, -0.4102, 0.4889, 0.5468, 0.854, -0.1431, 0.5556, -0.7748, -0.2871, 0.4928, 0.2404, 0.6515, 0.4489, 0.385, -0.7271, 0.4344, -0.8278, 0.3153, 0.3815, 0.9563, 0.2923, 0.3502, -0.5494, -0.7068, 0.3149, -0.2347, 0.715, 0.2922, 0.8506, -0.4406, 0.2532, -0.9046, -0.0694, 0.2382, 0.5305, 0.578, 0.2069, 0.0266, -0.7331, 0.1573, -0.5616, 0.4417, 0.1621, 0.7845, 0.0136, 0.0953, -0.541, -0.3175, 0.0758, 0.0279, 0.4234, 0.067, 0.1652, -0.1818, 0], f: [19, 11, 14, 19, 16, 11, 17, 19, 14, 17, 20, 19, 12, 20, 17, 8, 11, 16, 8, 16, 13, 6, 14, 11, 21, 13, 16, 21, 16, 19, 21, 19, 20, 9, 17, 14, 9, 14, 6, 9, 4, 12, 9, 12, 17, 15, 20, 12, 7, 4, 2, 7, 12, 4, 7, 15, 12, 7, 2, 10, 7, 10, 15, 3, 8, 0, 3, 11, 8, 3, 6, 11, 5, 0, 8, 5, 8, 13, 5, 13, 10, 5, 10, 2, 5, 2, 0, 1, 0, 2, 1, 2, 4, 1, 3, 0, 1, 6, 3, 1, 4, 9, 1, 9, 6, 18, 10, 13, 18, 13, 21, 18, 15, 10, 18, 21, 20, 18, 20, 15] },
  { kind: 'cobble', h: 0.7187, v: [-0.0484, 0.2313, 0.7187, 0.2747, -0.3221, 0.7106, -0.6105, 0.0687, 0.5972, 0.6138, 0.3544, 0.6314, -0.2529, -0.5769, 0.5493, -0.4297, 0.5114, 0.4904, 0.9535, -0.2613, 0.5007, -0.8463, -0.2581, 0.4203, 0.342, 0.7184, 0.3916, 0.2736, -0.7679, 0.3473, -0.7576, 0.2957, 0.3115, 0.9796, 0.2007, 0.2724, -0.5573, -0.5567, 0.2522, -0.2013, 0.6767, 0.2195, 0.7359, -0.4914, 0.1599, -0.7617, -0.0295, 0.1793, 0.4913, 0.4515, 0.106, -0.083, -0.5031, 0.087, -0.3834, 0.2821, 0.0794, 0.2676, -0.0239, 0], f: [5, 0, 8, 14, 19, 11, 14, 11, 6, 14, 6, 9, 14, 9, 17, 14, 17, 19, 16, 8, 11, 16, 11, 19, 3, 11, 8, 3, 6, 11, 3, 8, 0, 1, 3, 0, 1, 6, 3, 1, 4, 9, 1, 9, 6, 2, 0, 5, 2, 7, 4, 2, 1, 0, 2, 4, 1, 12, 17, 9, 12, 4, 7, 12, 9, 4, 13, 5, 8, 13, 8, 16, 18, 16, 19, 18, 13, 16, 18, 19, 17, 15, 17, 12, 15, 18, 17, 15, 12, 7, 10, 15, 7, 10, 7, 2, 10, 2, 5, 10, 5, 13, 10, 13, 18, 10, 18, 15] },
  { kind: 'boulder', h: 0.8175, v: [0.247, -0.3219, 0.8175, -0.2117, -0.1425, 0.7291, 0.294, -0.682, 0.6739, -0.5065, 0.2295, 0.6408, -0.1904, -0.4586, 0.5855, -0.5166, -0.0695, 0.4971, 0.0375, -0.6854, 0.4419, -0.611, 0.4012, 0.4088, -0.4541, 0.8521, 0.3204, 0.3866, -0.7632, 0.2983, 0.0912, 0.8157, 0.0884, 0.5185, -0.2696, 0.0663, 0.2459, 0.3513, 0.0331, 0.6696, 0.7428, 0], f: [8, 0, 13, 8, 12, 7, 2, 13, 0, 11, 12, 13, 11, 13, 2, 11, 2, 9, 11, 9, 5, 11, 7, 12, 11, 5, 7, 3, 8, 7, 3, 0, 8, 3, 7, 5, 10, 13, 12, 10, 8, 13, 10, 12, 8, 6, 9, 2, 6, 2, 4, 6, 5, 9, 6, 4, 5, 1, 5, 4, 1, 3, 5, 1, 0, 3, 1, 2, 0, 1, 4, 2] },
  { kind: 'boulder', h: 0.7797, v: [-0.3498, -0.0575, 0.7797, 0.3315, 0.7085, 0.039, -0.1787, -0.3293, 0.065, 0.3171, -0.0962, 0.4418, -0.6715, -0.4927, 0.4028, 0.2345, 0.0178, 0, 0.0966, 0.1076, 0.7147, -0.254, -0.3814, 0.5068, 0.0256, -0.3342, 0.3379, 0.4764, 0.2577, 0.104, -0.391, -0.4659, 0.2339, 0.1735, 0.9848, 0.1429, -0.5529, -0.2904, 0.6757, 0.5311, 0.5597, 0.2079, 0.2116, -0.1885, 0.1689], f: [6, 3, 13, 6, 13, 11, 6, 11, 0, 6, 0, 7, 6, 7, 3, 1, 11, 13, 12, 4, 7, 12, 7, 0, 12, 11, 4, 12, 0, 11, 9, 1, 13, 9, 5, 1, 9, 14, 5, 9, 13, 3, 9, 3, 14, 8, 3, 7, 8, 14, 3, 2, 14, 8, 2, 5, 14, 2, 4, 11, 2, 11, 1, 2, 1, 5, 10, 4, 2, 10, 2, 8, 10, 7, 4, 10, 8, 7] },
  { kind: 'boulder', h: 0.9794, v: [-0.0308, 0.333, 0.9794, -0.147, 0.5895, 0.8589, -0.2837, -0.1067, 0.8287, 0.3646, 0.7515, 0.8136, -0.0455, -0.3681, 0.7534, -0.024, 0.7996, 0.7383, 0.6393, 0.769, 0.6931, -0.3223, -0.3157, 0.6328, 0.2261, 0.9191, 0.6178, 0.0784, -0.5251, 0.5575, -0.2206, -0.4657, 0.437, 0.2645, -0.577, 0.3616, -0.4654, -0.2968, 0.3164, 0.741, -0.4355, 0.2863, -0.0442, -0.5334, 0.2411, -0.296, -0.3814, 0.1205, -0.4345, -0.1565, 0], f: [4, 13, 0, 1, 16, 12, 6, 0, 13, 6, 13, 16, 6, 16, 8, 2, 4, 0, 2, 1, 12, 2, 0, 1, 5, 8, 16, 5, 16, 1, 3, 1, 0, 3, 0, 6, 3, 5, 1, 3, 6, 8, 3, 8, 5, 15, 16, 13, 15, 13, 14, 15, 12, 16, 10, 12, 15, 10, 15, 14, 11, 14, 13, 7, 4, 2, 7, 10, 4, 7, 2, 12, 7, 12, 10, 9, 13, 4, 9, 11, 13, 9, 4, 10, 9, 10, 14, 9, 14, 11] },
  { kind: 'boulder', h: 0.9375, v: [0.3695, -0.7749, 0.9375, -0.9014, 0.3691, 0.3391, 0.294, 0.4882, 0.379, -0.1176, -0.1526, 0, 0.7717, -0.2285, 0.5785, 0.2471, -0.5456, 0.2593, -0.1903, 0.5473, 0.2793, 0.6714, 0.199, 0.4787, -0.6664, 0.1051, 0.0798, -0.9999, 0.017, 0.2394, -0.5118, 0.6303, 0.4388, 0.3658, -0.2339, 0.1596, -0.2871, 0.1408, 0.0199, 0.5594, -0.4486, 0.4189, 0.17, 0.0032, 0.0598, 0.1996, -0.7655, 0.5186, -0.0132, 0.327, 0.1197, -0.5699, 0.3832, 0.1795, 0.6093, -0.0604, 0.3192], f: [1, 9, 0, 1, 0, 10, 8, 9, 1, 7, 10, 0, 7, 2, 10, 7, 0, 4, 7, 4, 18, 7, 14, 2, 7, 18, 14, 17, 1, 10, 17, 8, 1, 15, 0, 9, 3, 9, 8, 3, 15, 9, 3, 5, 15, 13, 18, 4, 13, 15, 5, 13, 4, 0, 13, 0, 15, 11, 14, 18, 11, 3, 14, 11, 5, 3, 11, 13, 5, 11, 18, 13, 6, 10, 2, 6, 17, 10, 16, 17, 6, 16, 2, 14, 16, 6, 2, 12, 8, 17, 12, 17, 16, 12, 3, 8, 12, 14, 3, 12, 16, 14] },
];
const VERTS_STR = SHAPES.map(s => s.v.join(' '));

export const PRESETS = {
  none: { vi: 'Không có', en: 'None' },
  cobbles: { vi: 'Đá sỏi rải', en: 'Scattered cobbles', corridor: 1.5, embed: 0.32, perM: [0.8, 2.4], maxN: 85, big: 0.0, rSmall: [0.065, 0.145], rBig: [0.14, 0.22] },
  rockfall: { vi: 'Đá lở', en: 'Rockfall debris', corridor: 1.8, embed: 0.28, perM: [0.65, 1.85], maxN: 75, big: 0.45, rSmall: [0.075, 0.155], rBig: [0.16, 0.30] },
};

export const DEFAULT_OBS = { preset: 'none', seed: 1, density: 0.5, scale: 1.0 };

export function normalizeObstacles(o) {
  if (!o || o === 'none') return { ...DEFAULT_OBS };
  if (typeof o === 'string') return { ...DEFAULT_OBS, preset: PRESETS[o] ? o : 'none' };
  const preset = PRESETS[o.preset] ? o.preset : 'none';
  const seed = clamp(Math.floor(+o.seed || 1), 1, 999999);
  const density = r4(clamp(o.density == null ? 0.5 : +o.density, 0.2, 1.0));
  const scale = r4(clamp(o.scale == null ? 1.0 : +o.scale, 0.5, 1.8));
  return { preset, seed, density, scale };
}

export const obsKey = o => {
  const c = normalizeObstacles(o);
  return c.preset === 'none' ? '' : `${c.preset}:${c.seed}:${c.density.toFixed(2)}:${c.scale.toFixed(2)}`;
};

/** Quaternion [w, x, y, z] from ZYX intrinsic Euler angles (yaw, pitch, roll). */
function eulerQuat(yaw, pitch, roll) {
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2);
  const cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
  const cr = Math.cos(roll / 2), sr = Math.sin(roll / 2);
  return [
    cy * cp * cr + sy * sp * sr,
    cy * cp * sr - sy * sp * cr,
    cy * sp * cr + sy * cp * sr,
    sy * cp * cr - cy * sp * sr,
  ];
}

/** 3x3 rotation matrix (row-major) from unit quaternion [w, x, y, z]. */
export function quatMat(q) {
  const [w, x, y, z] = q;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y),
  ];
}

/** 3x4 affine matrix mapping unit shape local coordinates -> world coordinates. */
export function rockMatrix(rk) {
  const R = quatMat(rk.quat);
  return [
    R[0] * rk.sx, R[1] * rk.sy, R[2] * rk.sz, rk.x,
    R[3] * rk.sx, R[4] * rk.sy, R[5] * rk.sz, rk.y,
    R[6] * rk.sx, R[7] * rk.sy, R[8] * rk.sz, rk.z,
  ];
}

// Bare terrain helpers (mirrors lib/ground.js without circular import)
function bareHeight(g, x, y) {
  const u = (x - g.x0) / g.cell - 0.5, v = (y - g.y0) / g.cell - 0.5;
  const i = Math.min(g.nx - 2, Math.max(0, Math.floor(u)));
  const j = Math.min(g.ny - 2, Math.max(0, Math.floor(v)));
  const a = Math.min(1, Math.max(0, u - i)), b = Math.min(1, Math.max(0, v - j)), k = j * g.nx + i;
  return (g.z[k] * (1 - a) + g.z[k + 1] * a) * (1 - b) + (g.z[k + g.nx] * (1 - a) + g.z[k + g.nx + 1] * a) * b;
}

function bareState(g, x, y) {
  const i = Math.round((x - g.x0) / g.cell - 0.5), j = Math.round((y - g.y0) / g.cell - 0.5);
  return i < 0 || j < 0 || i >= g.nx || j >= g.ny ? 0 : g.state[j * g.nx + i];
}

/** Deterministically scatter strictly convex rocks along the walk corridor of a ground.
 *  Never places inside 1.15 m of start pose, never over unmeasured cells (state == 0), never inside g.boxes. */
export function placeObstacles(g, cfg) {
  const c = normalizeObstacles(cfg);
  if (c.preset === 'none' || !g) return [];
  const P = PRESETS[c.preset], D = new Dice(Math.imul(c.seed, 2654435761) ^ (c.preset === 'rockfall' ? 0x9e3779b9 : 0x517cc1b7));
  const u = (a, b) => a + (b - a) * D.u();

  // Build path polyline and cumulative arc length
  const W = g.walk && g.walk.length >= 2 ? g.walk : [[0, 0, 0, 0], [20, 10, 0, 0]];
  const cum = [0];
  for (let i = 1; i < W.length; i++) cum.push(cum[i - 1] + Math.hypot(W[i][1] - W[i - 1][1], W[i][2] - W[i - 1][2]));
  const totalLen = cum[cum.length - 1];
  const startX = W[0][1], startY = W[0][2];

  const samplePath = s => {
    const t = clamp(s, 0, totalLen);
    let i = 1;
    while (i < cum.length - 1 && cum[i] < t) i++;
    const seg = Math.max(1e-6, cum[i] - cum[i - 1]), f = (t - cum[i - 1]) / seg;
    const dx = W[i][1] - W[i - 1][1], dy = W[i][2] - W[i - 1][2], l = Math.hypot(dx, dy) || 1;
    return [W[i - 1][1] + f * dx, W[i - 1][2] + f * dy, dx / l, dy / l];
  };

  // Rockfall focuses 70% of debris around 2-4 deterministic fall zones along the path
  const zones = [];
  if (c.preset === 'rockfall' && totalLen > 3.5) {
    const nz = clamp(Math.floor(totalLen / 5.5), 2, 4);
    for (let z = 0; z < nz; z++) {
      const sMin = 2.0 + (totalLen - 3.0) * (z / nz);
      const sMax = 2.0 + (totalLen - 3.0) * ((z + 0.85) / nz);
      zones.push({ s: u(sMin, Math.max(sMin, sMax)), lat: u(-0.45, 0.45), spread: u(1.1, 2.0) });
    }
  }

  const effLen = clamp(totalLen, 6, 45);
  const target = Math.min(P.maxN, Math.max(4, Math.round(effLen * (P.perM[0] + (P.perM[1] - P.perM[0]) * c.density))));
  const boxes = g.boxes || [];
  const rocks = [];
  const maxTries = target * 14;

  // Natural geological stone tones (granite grey, warm sandstone, alpine slate)
  const PALETTE = [
    [0.54, 0.53, 0.50], [0.47, 0.46, 0.44], [0.58, 0.55, 0.49], [0.44, 0.45, 0.46],
    [0.51, 0.49, 0.45], [0.41, 0.42, 0.43], [0.56, 0.52, 0.46], [0.49, 0.50, 0.48],
  ];

  for (let attempt = 0; attempt < maxTries && rocks.length < target; attempt++) {
    const isBig = P.big > 0 && D.u() < P.big;
    const shape = isBig ? 4 + Math.floor(D.u() * 4) : (c.preset === 'cobbles' ? (D.u() < 0.85 ? Math.floor(D.u() * 4) : 4 + Math.floor(D.u() * 2)) : Math.floor(D.u() * 6));
    const baseR = (isBig ? u(P.rBig[0], P.rBig[1]) : u(P.rSmall[0], P.rSmall[1])) * c.scale;
    const sx = baseR * u(0.86, 1.14), sy = baseR * u(0.82, 1.12), sz = baseR * u(0.78, 1.16);
    const rFoot = Math.max(sx, sy);

    // Sample position along path (clustered for rockfall, uniform corridor for cobbles)
    let s, lat;
    if (zones.length && D.u() < 0.72) {
      const zn = zones[Math.floor(D.u() * zones.length)];
      // Sum of 2 uniforms (triangular distribution around zone center)
      s = zn.s + (D.u() + D.u() - 1) * zn.spread;
      lat = zn.lat + (D.u() + D.u() - 1) * (P.corridor * 0.85);
    } else {
      s = u(1.3, Math.max(1.5, totalLen - 0.5));
      lat = (D.u() * 2 - 1) * P.corridor;
    }
    if (s < 1.2 || s > totalLen - 0.35) continue;
    const [px, py, tx, ty] = samplePath(s);
    const x = px - ty * lat, y = py + tx * lat;

    // 1. Keep robot start zone strictly clear
    if (Math.hypot(x - startX, y - startY) < 1.15 + rFoot) continue;

    // 2. Measured cells only (center + 4 perimeter points)
    const pr = 0.85 * rFoot;
    if (!bareState(g, x, y) || !bareState(g, x + pr, y) || !bareState(g, x - pr, y) || !bareState(g, x, y + pr) || !bareState(g, x, y - pr)) continue;

    // 3. Do not overlap solid boxes on the ground
    let hitBox = false;
    for (let k = 0; k < boxes.length; k++) {
      const b = boxes[k], ang = b[6] || 0, ca = Math.cos(ang), sa = Math.sin(ang), dx = x - b[0], dy = y - b[1];
      if (Math.abs(dx * ca + dy * sa) < b[2] + rFoot + 0.05 && Math.abs(-dx * sa + dy * ca) < b[3] + rFoot + 0.05) { hitBox = true; break; }
    }
    if (hitBox) continue;

    // 4. Maintain spacing from already placed rocks
    let hitRock = false;
    for (let k = 0; k < rocks.length; k++) {
      const o = rocks[k];
      if (Math.hypot(x - o.x, y - o.y) < 0.85 * (rFoot + o.r)) { hitRock = true; break; }
    }
    if (hitRock) continue;

    // 5. Seat firmly into the local slope so no corner ever hovers
    const hc = bareHeight(g, x, y), hxp = bareHeight(g, x + pr, y), hxm = bareHeight(g, x - pr, y), hyp = bareHeight(g, x, y + pr), hym = bareHeight(g, x, y - pr);
    const gx = (hxp - hxm) / (2 * pr), gy = (hyp - hym) / (2 * pr);
    const yaw = u(0, 2 * Math.PI);
    const pitch = clamp(-Math.atan(gx) * 0.65 + u(-0.14, 0.14), -0.45, 0.45);
    const roll = clamp(Math.atan(gy) * 0.65 + u(-0.14, 0.14), -0.45, 0.45);
    const quat = eulerQuat(yaw, pitch, roll);
    const R = quatMat(quat);

    // Measure exact rotated local bounds
    const V = SHAPES[shape].v;
    let minZ = 1e9, maxZ = -1e9, maxR = 0;
    for (let i = 0; i < V.length; i += 3) {
      const vx = V[i] * sx, vy = V[i + 1] * sy, vz = V[i + 2] * sz;
      const wx = R[0] * vx + R[1] * vy + R[2] * vz;
      const wy = R[3] * vx + R[4] * vy + R[5] * vz;
      const wz = R[6] * vx + R[7] * vy + R[8] * vz;
      if (wz < minZ) minZ = wz;
      if (wz > maxZ) maxZ = wz;
      const rr = Math.hypot(wx, wy);
      if (rr > maxR) maxR = rr;
    }
    const hRock = maxZ - minZ;
    const minGround = Math.min(hc, hxp, hxm, hyp, hym);
    const z = minGround - minZ - P.embed * hRock;
    const top = z + maxZ;
    // Skip rocks whose top barely peeks above ground (< 2 cm)
    if (top - hc < 0.02) continue;

    const pal = PALETTE[Math.floor(D.u() * PALETTE.length)];
    const tint = u(0.90, 1.10);
    const tone = [r4(clamp(pal[0] * tint, 0.25, 0.78)), r4(clamp(pal[1] * tint, 0.25, 0.78)), r4(clamp(pal[2] * tint, 0.25, 0.78))];

    rocks.push({
      id: rocks.length, shape,
      x: r4(x), y: r4(y), z: r4(z), gz: r4(hc),
      quat: quat.map(r6),
      sx: r4(sx), sy: r4(sy), sz: r4(sz),
      r: r4(maxR), top: r4(top),
      tone,
      rgba: `${tone[0]} ${tone[1]} ${tone[2]} 1`,
    });
  }
  return rocks;
}

/** Shift placed rocks vertically onto an even z = 0 floor, preserving their exact XY positions and height above ground.
 *  Used by why.js (SWAPS.shape) to separate terrain slope from added rocks cleanly. */
export function flattenObstacles(rocks) {
  if (!rocks?.length) return [];
  return rocks.map(rk => ({ ...rk, z: r4(rk.z - rk.gz), top: r4(rk.top - rk.gz), gz: 0 }));
}

/** MuJoCo XML snippets for placed rocks: inline strictly convex meshes + static group="2" collision & raycast geoms. */
export function obstacleXML(rocks, mu = 0.8) {
  if (!rocks?.length) return { asset: '', body: '' };
  const asset = rocks.map((rk, i) => `    <mesh name="obs_${i}" vertex="${VERTS_STR[rk.shape]}" scale="${r4(rk.sx)} ${r4(rk.sy)} ${r4(rk.sz)}"/>`).join('\n');
  const body = rocks.map((rk, i) => `    <geom name="obs_${i}" type="mesh" mesh="obs_${i}" pos="${r4(rk.x)} ${r4(rk.y)} ${r4(rk.z)}" quat="${r6(rk.quat[0])} ${r6(rk.quat[1])} ${r6(rk.quat[2])} ${r6(rk.quat[3])}" friction="${mu} .01 .001" rgba="${rk.rgba}" contype="2" conaffinity="1" group="2"/>`).join('\n');
  return { asset, body };
}

/** Exact top Z of any placed rock covering (x, y), or baseZ if none (or lower).
 *  Used by height_scan, base_height, sim.place, sim.track, and stack.top so perceptive policies & spawn see rocks. */
export function obstacleHeight(rocks, x, y, baseZ = -1e9) {
  let best = baseZ;
  if (!rocks?.length) return best;
  for (let i = 0; i < rocks.length; i++) {
    const rk = rocks[i];
    if (rk.top <= best) continue;
    const dx = x - rk.x, dy = y - rk.y;
    if (dx * dx + dy * dy > rk.r * rk.r) continue;
    // Transform downward vertical ray origin (x, y, rk.top + 1) and dir (0, 0, -1) into shape local space
    const R = quatMat(rk.quat), isx = 1 / rk.sx, isy = 1 / rk.sy, isz = 1 / rk.sz;
    const oz0 = rk.top + 1 - rk.z;
    const ox = (R[0] * dx + R[3] * dy + R[6] * oz0) * isx;
    const oy = (R[1] * dx + R[4] * dy + R[7] * oz0) * isy;
    const oz = (R[2] * dx + R[5] * dy + R[8] * oz0) * isz;
    const d0 = -R[6] * isx, d1 = -R[7] * isy, d2 = -R[8] * isz;
    const s = SHAPES[rk.shape], V = s.v, F = s.f;
    let tMin = 1e9;
    for (let k = 0; k < F.length; k += 3) {
      const a = 3 * F[k], b = 3 * F[k + 1], c = 3 * F[k + 2];
      const v0x = V[a], v0y = V[a + 1], v0z = V[a + 2];
      const e1x = V[b] - v0x, e1y = V[b + 1] - v0y, e1z = V[b + 2] - v0z;
      const e2x = V[c] - v0x, e2y = V[c + 1] - v0y, e2z = V[c + 2] - v0z;
      const px = d1 * e2z - d2 * e2y, py = d2 * e2x - d0 * e2z, pz = d0 * e2y - d1 * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-12 && det < 1e-12) continue;
      const inv = 1 / det, sx0 = ox - v0x, sy0 = oy - v0y, sz0 = oz - v0z;
      const uu = (sx0 * px + sy0 * py + sz0 * pz) * inv;
      if (uu < -1e-6 || uu > 1 + 1e-6) continue;
      const qx = sy0 * e1z - sz0 * e1y, qy = sz0 * e1x - sx0 * e1z, qz = sx0 * e1y - sy0 * e1x;
      const vv = (d0 * qx + d1 * qy + d2 * qz) * inv;
      if (vv < -1e-6 || uu + vv > 1 + 1e-6) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (t > 0 && t < tMin) tMin = t;
    }
    if (tMin < 1e8) {
      const h = rk.top + 1 - tMin;
      if (h > best) best = h;
    }
  }
  return best;
}

/** Build raycast entries [{ mesh, A, obs }] for lib/rays.js World.things using caller's Mesh constructor. */
let cachedMeshes = null, cachedCtor = null;
export function obstacleMeshes(rocks, MeshCtor) {
  if (!rocks?.length) return [];
  if (!cachedMeshes || cachedCtor !== MeshCtor) {
    cachedCtor = MeshCtor;
    cachedMeshes = SHAPES.map(s => new MeshCtor(Float32Array.from(s.v), Uint16Array.from(s.f)));
  }
  return rocks.map(rk => ({ mesh: cachedMeshes[rk.shape], A: rockMatrix(rk), obs: rk }));
}
