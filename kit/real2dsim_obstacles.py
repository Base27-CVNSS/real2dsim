# Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
# SPDX-License-Identifier: MPL-2.0
#
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.

"""Deterministic synthetic rock obstacles (cobbles and rockfall debris) matching site/lib/obstacles.js bit for bit.

Usage with real2dsim_env.py:
  env = Env(obstacles="cobbles")
  env = Env(obstacles="rockfall")
  env = Env(obstacles={"preset": "rockfall", "seed": 42, "density": 0.7, "scale": 1.2})
  env = Env(obstacles="random")          # draws a new rockfall/cobbles layout on every reset()
  env = Env(obstacles="random:0.8")      # scales density/size range around 0..1

These obstacles are synthetic convex polyhedra added for domain randomization and stress testing,
not LiDAR measurements of the ground. They are OFF by default."""

import math
import numpy as np


def _clamp(v, a, b):
    return a if v < a else b if v > b else v


def _r4(v):
    return round(float(v), 4)


def _r6(v):
    return round(float(v), 6)


def _fmt(v):
    s = f"{v:.6f}".rstrip("0").rstrip(".")
    return "0" if s == "-0" else s


class Dice:
    """Same xorshift32 PRNG as site/lib/obstacles.js and site/lib/weather.js."""

    def __init__(self, s=1):
        self.s = (int(s) & 0xFFFFFFFF) or 1
        for _ in range(8):
            self.u()

    def u(self):
        x = self.s
        x = (x ^ ((x << 13) & 0xFFFFFFFF)) & 0xFFFFFFFF
        x = (x ^ (x >> 17)) & 0xFFFFFFFF
        x = (x ^ ((x << 5) & 0xFFFFFFFF)) & 0xFFFFFFFF
        self.s = x
        return self.s / 4294967296.0


SHAPES = [
    {"kind": "cobble", "h": 0.7162, "v": [0.113, 0.1745, 0.7162, 0.0674, -0.3865, 0.6288, -0.5297, 0.2363, 0.6111, 0.74, 0.0527, 0.6082, -0.4672, -0.4595, 0.5068, -0.0857, 0.7269, 0.5248, 0.5754, -0.5159, 0.4511, -0.8601, -0.0138, 0.4036, 0.7978, 0.5366, 0.3884, -0.13, -0.6681, 0.3266, -0.6253, 0.6283, 0.2924, 0.9781, -0.2081, 0.2602, -0.7176, -0.36, 0.2424, 0.2771, 0.7844, 0.189, 0.3184, -0.6295, 0.1828, -0.7846, 0.2073, 0.15, 0.7824, 0.2095, 0.095, -0.3139, -0.477, 0.1133, -0.2171, 0.4937, 0.0309, 0.3993, -0.2538, 0.0158, -0.3175, -0.0781, 0], "f": [10, 5, 13, 2, 0, 5, 2, 7, 4, 2, 10, 7, 2, 5, 10, 8, 5, 0, 8, 13, 5, 8, 11, 16, 8, 16, 13, 1, 0, 2, 1, 2, 4, 14, 11, 6, 15, 7, 10, 18, 13, 16, 18, 20, 15, 18, 10, 13, 18, 15, 10, 3, 8, 0, 3, 0, 1, 3, 1, 6, 3, 6, 11, 3, 11, 8, 12, 4, 7, 12, 7, 15, 12, 15, 20, 9, 14, 6, 9, 1, 4, 9, 6, 1, 9, 4, 12, 19, 20, 18, 19, 18, 16, 19, 16, 11, 19, 11, 14, 17, 12, 20, 17, 20, 19, 17, 19, 14, 17, 14, 9, 17, 9, 12]},
    {"kind": "cobble", "h": 0.7015, "v": [0.3044, 0.0149, 0.7015, -0.2834, -0.3351, 0.6201, -0.1144, 0.4869, 0.6406, 0.5327, -0.3619, 0.5416, -0.8284, -0.0742, 0.5206, 0.6725, 0.4727, 0.5051, -0.0328, -0.6273, 0.4195, -0.7079, 0.5523, 0.4187, 0.9526, -0.1222, 0.3627, -0.7272, -0.4176, 0.3189, 0.2187, 0.7616, 0.2891, 0.4291, -0.5772, 0.2558, -0.9846, 0.175, 0.2251, 0.9212, 0.2883, 0.1946, -0.307, -0.5851, 0.1858, -0.363, 0.644, 0.1318, 0.6739, -0.2912, 0.1338, -0.7042, -0.1824, 0.1073, 0.3979, 0.4401, 0.0495, 0.0893, -0.4192, 0.0725, -0.4051, 0.1771, 0.0108, 0.2655, -0.0195, 0], "f": [5, 0, 8, 5, 10, 2, 5, 2, 0, 3, 8, 0, 13, 5, 8, 13, 10, 5, 11, 8, 3, 11, 3, 6, 1, 3, 0, 1, 6, 3, 1, 0, 2, 1, 2, 4, 7, 2, 10, 7, 10, 15, 7, 15, 12, 7, 12, 4, 7, 4, 2, 18, 13, 21, 18, 15, 10, 18, 10, 13, 9, 6, 1, 9, 1, 4, 9, 4, 12, 9, 12, 17, 20, 18, 21, 20, 15, 18, 20, 12, 15, 20, 17, 12, 16, 13, 8, 16, 8, 11, 16, 21, 13, 19, 20, 21, 19, 17, 20, 19, 21, 16, 19, 16, 11, 14, 9, 17, 14, 17, 19, 14, 6, 9, 14, 11, 6, 14, 19, 11]},
    {"kind": "cobble", "h": 0.7253, "v": [0.1681, -0.1331, 0.7253, -0.4617, 0.0566, 0.6481, 0.4246, 0.3185, 0.633, -0.148, -0.5552, 0.6302, -0.4102, 0.4889, 0.5468, 0.854, -0.1431, 0.5556, -0.7748, -0.2871, 0.4928, 0.2404, 0.6515, 0.4489, 0.385, -0.7271, 0.4344, -0.8278, 0.3153, 0.3815, 0.9563, 0.2923, 0.3502, -0.5494, -0.7068, 0.3149, -0.2347, 0.715, 0.2922, 0.8506, -0.4406, 0.2532, -0.9046, -0.0694, 0.2382, 0.5305, 0.578, 0.2069, 0.0266, -0.7331, 0.1573, -0.5616, 0.4417, 0.1621, 0.7845, 0.0136, 0.0953, -0.541, -0.3175, 0.0758, 0.0279, 0.4234, 0.067, 0.1652, -0.1818, 0], "f": [19, 11, 14, 19, 16, 11, 17, 19, 14, 17, 20, 19, 12, 20, 17, 8, 11, 16, 8, 16, 13, 6, 14, 11, 21, 13, 16, 21, 16, 19, 21, 19, 20, 9, 17, 14, 9, 14, 6, 9, 4, 12, 9, 12, 17, 15, 20, 12, 7, 4, 2, 7, 12, 4, 7, 15, 12, 7, 2, 10, 7, 10, 15, 3, 8, 0, 3, 11, 8, 3, 6, 11, 5, 0, 8, 5, 8, 13, 5, 13, 10, 5, 10, 2, 5, 2, 0, 1, 0, 2, 1, 2, 4, 1, 3, 0, 1, 6, 3, 1, 4, 9, 1, 9, 6, 18, 10, 13, 18, 13, 21, 18, 15, 10, 18, 21, 20, 18, 20, 15]},
    {"kind": "cobble", "h": 0.7187, "v": [-0.0484, 0.2313, 0.7187, 0.2747, -0.3221, 0.7106, -0.6105, 0.0687, 0.5972, 0.6138, 0.3544, 0.6314, -0.2529, -0.5769, 0.5493, -0.4297, 0.5114, 0.4904, 0.9535, -0.2613, 0.5007, -0.8463, -0.2581, 0.4203, 0.342, 0.7184, 0.3916, 0.2736, -0.7679, 0.3473, -0.7576, 0.2957, 0.3115, 0.9796, 0.2007, 0.2724, -0.5573, -0.5567, 0.2522, -0.2013, 0.6767, 0.2195, 0.7359, -0.4914, 0.1599, -0.7617, -0.0295, 0.1793, 0.4913, 0.4515, 0.106, -0.083, -0.5031, 0.087, -0.3834, 0.2821, 0.0794, 0.2676, -0.0239, 0], "f": [5, 0, 8, 14, 19, 11, 14, 11, 6, 14, 6, 9, 14, 9, 17, 14, 17, 19, 16, 8, 11, 16, 11, 19, 3, 11, 8, 3, 6, 11, 3, 8, 0, 1, 3, 0, 1, 6, 3, 1, 4, 9, 1, 9, 6, 2, 0, 5, 2, 7, 4, 2, 1, 0, 2, 4, 1, 12, 17, 9, 12, 4, 7, 12, 9, 4, 13, 5, 8, 13, 8, 16, 18, 16, 19, 18, 13, 16, 18, 19, 17, 15, 17, 12, 15, 18, 17, 15, 12, 7, 10, 15, 7, 10, 7, 2, 10, 2, 5, 10, 5, 13, 10, 13, 18, 10, 18, 15]},
    {"kind": "boulder", "h": 0.8175, "v": [0.247, -0.3219, 0.8175, -0.2117, -0.1425, 0.7291, 0.294, -0.682, 0.6739, -0.5065, 0.2295, 0.6408, -0.1904, -0.4586, 0.5855, -0.5166, -0.0695, 0.4971, 0.0375, -0.6854, 0.4419, -0.611, 0.4012, 0.4088, -0.4541, 0.8521, 0.3204, 0.3866, -0.7632, 0.2983, 0.0912, 0.8157, 0.0884, 0.5185, -0.2696, 0.0663, 0.2459, 0.3513, 0.0331, 0.6696, 0.7428, 0], "f": [8, 0, 13, 8, 12, 7, 2, 13, 0, 11, 12, 13, 11, 13, 2, 11, 2, 9, 11, 9, 5, 11, 7, 12, 11, 5, 7, 3, 8, 7, 3, 0, 8, 3, 7, 5, 10, 13, 12, 10, 8, 13, 10, 12, 8, 6, 9, 2, 6, 2, 4, 6, 5, 9, 6, 4, 5, 1, 5, 4, 1, 3, 5, 1, 0, 3, 1, 2, 0, 1, 4, 2]},
    {"kind": "boulder", "h": 0.7797, "v": [-0.3498, -0.0575, 0.7797, 0.3315, 0.7085, 0.039, -0.1787, -0.3293, 0.065, 0.3171, -0.0962, 0.4418, -0.6715, -0.4927, 0.4028, 0.2345, 0.0178, 0, 0.0966, 0.1076, 0.7147, -0.254, -0.3814, 0.5068, 0.0256, -0.3342, 0.3379, 0.4764, 0.2577, 0.104, -0.391, -0.4659, 0.2339, 0.1735, 0.9848, 0.1429, -0.5529, -0.2904, 0.6757, 0.5311, 0.5597, 0.2079, 0.2116, -0.1885, 0.1689], "f": [6, 3, 13, 6, 13, 11, 6, 11, 0, 6, 0, 7, 6, 7, 3, 1, 11, 13, 12, 4, 7, 12, 7, 0, 12, 11, 4, 12, 0, 11, 9, 1, 13, 9, 5, 1, 9, 14, 5, 9, 13, 3, 9, 3, 14, 8, 3, 7, 8, 14, 3, 2, 14, 8, 2, 5, 14, 2, 4, 11, 2, 11, 1, 2, 1, 5, 10, 4, 2, 10, 2, 8, 10, 7, 4, 10, 8, 7]},
    {"kind": "boulder", "h": 0.9794, "v": [-0.0308, 0.333, 0.9794, -0.147, 0.5895, 0.8589, -0.2837, -0.1067, 0.8287, 0.3646, 0.7515, 0.8136, -0.0455, -0.3681, 0.7534, -0.024, 0.7996, 0.7383, 0.6393, 0.769, 0.6931, -0.3223, -0.3157, 0.6328, 0.2261, 0.9191, 0.6178, 0.0784, -0.5251, 0.5575, -0.2206, -0.4657, 0.437, 0.2645, -0.577, 0.3616, -0.4654, -0.2968, 0.3164, 0.741, -0.4355, 0.2863, -0.0442, -0.5334, 0.2411, -0.296, -0.3814, 0.1205, -0.4345, -0.1565, 0], "f": [4, 13, 0, 1, 16, 12, 6, 0, 13, 6, 13, 16, 6, 16, 8, 2, 4, 0, 2, 1, 12, 2, 0, 1, 5, 8, 16, 5, 16, 1, 3, 1, 0, 3, 0, 6, 3, 5, 1, 3, 6, 8, 3, 8, 5, 15, 16, 13, 15, 13, 14, 15, 12, 16, 10, 12, 15, 10, 15, 14, 11, 14, 13, 7, 4, 2, 7, 10, 4, 7, 2, 12, 7, 12, 10, 9, 13, 4, 9, 11, 13, 9, 4, 10, 9, 10, 14, 9, 14, 11]},
    {"kind": "boulder", "h": 0.9375, "v": [0.3695, -0.7749, 0.9375, -0.9014, 0.3691, 0.3391, 0.294, 0.4882, 0.379, -0.1176, -0.1526, 0, 0.7717, -0.2285, 0.5785, 0.2471, -0.5456, 0.2593, -0.1903, 0.5473, 0.2793, 0.6714, 0.199, 0.4787, -0.6664, 0.1051, 0.0798, -0.9999, 0.017, 0.2394, -0.5118, 0.6303, 0.4388, 0.3658, -0.2339, 0.1596, -0.2871, 0.1408, 0.0199, 0.5594, -0.4486, 0.4189, 0.17, 0.0032, 0.0598, 0.1996, -0.7655, 0.5186, -0.0132, 0.327, 0.1197, -0.5699, 0.3832, 0.1795, 0.6093, -0.0604, 0.3192], "f": [1, 9, 0, 1, 0, 10, 8, 9, 1, 7, 10, 0, 7, 2, 10, 7, 0, 4, 7, 4, 18, 7, 14, 2, 7, 18, 14, 17, 1, 10, 17, 8, 1, 15, 0, 9, 3, 9, 8, 3, 15, 9, 3, 5, 15, 13, 18, 4, 13, 15, 5, 13, 4, 0, 13, 0, 15, 11, 14, 18, 11, 3, 14, 11, 5, 3, 11, 13, 5, 11, 18, 13, 6, 10, 2, 6, 17, 10, 16, 17, 6, 16, 2, 14, 16, 6, 2, 12, 8, 17, 12, 17, 16, 12, 3, 8, 12, 14, 3, 12, 16, 14]},
]
_VERTS_STR = [" ".join(_fmt(x) for x in s["v"]) for s in SHAPES]

PRESETS = {
    "none": {},
    "cobbles": {"corridor": 1.5, "embed": 0.32, "perM": (0.8, 2.4), "maxN": 85, "big": 0.0, "rSmall": (0.065, 0.145), "rBig": (0.14, 0.22)},
    "rockfall": {"corridor": 1.8, "embed": 0.28, "perM": (0.65, 1.85), "maxN": 75, "big": 0.45, "rSmall": (0.075, 0.155), "rBig": (0.16, 0.30)},
}

DEFAULT_OBS = {"preset": "none", "seed": 1, "density": 0.5, "scale": 1.0}


def level_of(o):
    """If o is 'random' or 'random:0.7', return the severity level 0..1; else None."""
    if not isinstance(o, str) or not o.startswith("random"):
        return None
    parts = o.split(":", 1)
    return _clamp(float(parts[1]) if len(parts) > 1 and parts[1] else 0.5, 0.0, 1.0)


def random_obstacles(level, rng):
    """Draw a deterministic obstacle configuration for domain randomization."""
    L = _clamp(float(level), 0.0, 1.0)
    seed = int(rng.integers(1, 999999))
    preset = "rockfall" if rng.random() < 0.3 + 0.5 * L else "cobbles"
    density = _r4(_clamp(0.25 + 0.65 * L + float(rng.uniform(-0.15, 0.15)), 0.2, 1.0))
    scale = _r4(_clamp(0.75 + 0.55 * L + float(rng.uniform(-0.15, 0.15)), 0.5, 1.8))
    return {"preset": preset, "seed": seed, "density": density, "scale": scale}


def normalize_obstacles(o):
    if not o or o == "none":
        return dict(DEFAULT_OBS)
    if isinstance(o, str):
        if o not in PRESETS:
            raise ValueError(f"obstacles must be one of {list(PRESETS)}, 'random[:level]', a dict, or None")
        return {**DEFAULT_OBS, "preset": o}
    if not isinstance(o, dict):
        raise ValueError("obstacles must be a preset name, 'random[:level]', a dict, or None")
    preset = o.get("preset", "none")
    if preset not in PRESETS:
        raise ValueError(f"unknown obstacle preset {preset!r}: choose from {list(PRESETS)}")
    seed = int(_clamp(math.floor(float(o.get("seed", 1) or 1)), 1, 999999))
    density = _r4(_clamp(float(o.get("density", 0.5) if o.get("density") is not None else 0.5), 0.2, 1.0))
    scale = _r4(_clamp(float(o.get("scale", 1.0) if o.get("scale") is not None else 1.0), 0.5, 1.8))
    return {"preset": preset, "seed": seed, "density": density, "scale": scale}


def _euler_quat(yaw, pitch, roll):
    cy, sy = math.cos(yaw / 2), math.sin(yaw / 2)
    cp, sp = math.cos(pitch / 2), math.sin(pitch / 2)
    cr, sr = math.cos(roll / 2), math.sin(roll / 2)
    return [
        cy * cp * cr + sy * sp * sr,
        cy * cp * sr - sy * sp * cr,
        cy * sp * cr + sy * cp * sr,
        sy * cp * cr - cy * sp * sr,
    ]


def _quat_mat(q):
    w, x, y, z = q
    return [
        1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
        2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
        2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y),
    ]


def _js_round(v):
    """Match JS Math.round (half towards +inf)."""
    return int(math.floor(v + 0.5))


def _bare_height(z, nx, ny, x0, y0, cell, x, y):
    u = (x - x0) / cell - 0.5
    v = (y - y0) / cell - 0.5
    i = min(nx - 2, max(0, math.floor(u)))
    j = min(ny - 2, max(0, math.floor(v)))
    a = min(1.0, max(0.0, u - i))
    b = min(1.0, max(0.0, v - j))
    return (float(z[j, i]) * (1 - a) + float(z[j, i + 1]) * a) * (1 - b) + (float(z[j + 1, i]) * (1 - a) + float(z[j + 1, i + 1]) * a) * b


def _bare_state(seen, nx, ny, x0, y0, cell, x, y):
    i = _js_round((x - x0) / cell - 0.5)
    j = _js_round((y - y0) / cell - 0.5)
    if i < 0 or j < 0 or i >= nx or j >= ny:
        return 0
    return int(seen[j, i])


def place_obstacles(ground, z, seen, cfg, boxes=None):
    """Deterministically scatter strictly convex rocks along the walk corridor (identical to site/lib/obstacles.js)."""
    c = normalize_obstacles(cfg)
    if c["preset"] == "none":
        return []
    P = PRESETS[c["preset"]]
    # Match JS 32-bit bitwise XOR of (seed * 2654435761)
    h_seed = (int(c["seed"] * 2654435761) & 0xFFFFFFFF) ^ (0x9E3779B9 if c["preset"] == "rockfall" else 0x517CC1B7)
    D = Dice(h_seed)
    u = lambda a, b: a + (b - a) * D.u()

    nx, ny = int(ground["nx"]), int(ground["ny"])
    x0, y0, cell = float(ground["x0"]), float(ground["y0"]), float(ground["cell"])
    W = ground.get("walk")
    if not W or len(W) < 2:
        W = [[0, 0, 0, 0], [20, 10, 0, 0]]
    cum = [0.0]
    for i in range(1, len(W)):
        cum.append(cum[-1] + math.hypot(W[i][1] - W[i - 1][1], W[i][2] - W[i - 1][2]))
    total_len = cum[-1]
    start_x, start_y = float(W[0][1]), float(W[0][2])

    def sample_path(s):
        t = _clamp(s, 0.0, total_len)
        i = 1
        while i < len(cum) - 1 and cum[i] < t:
            i += 1
        seg = max(1e-6, cum[i] - cum[i - 1])
        f = (t - cum[i - 1]) / seg
        dx, dy = W[i][1] - W[i - 1][1], W[i][2] - W[i - 1][2]
        l = math.hypot(dx, dy) or 1.0
        return W[i - 1][1] + f * dx, W[i - 1][2] + f * dy, dx / l, dy / l

    zones = []
    if c["preset"] == "rockfall" and total_len > 3.5:
        nz = int(_clamp(math.floor(total_len / 5.5), 2, 4))
        for zi in range(nz):
            s_min = 2.0 + (total_len - 3.0) * (zi / nz)
            s_max = 2.0 + (total_len - 3.0) * ((zi + 0.85) / nz)
            zones.append({"s": u(s_min, max(s_min, s_max)), "lat": u(-0.45, 0.45), "spread": u(1.1, 2.0)})

    eff_len = _clamp(total_len, 6.0, 45.0)
    target = min(P["maxN"], max(4, _js_round(eff_len * (P["perM"][0] + (P["perM"][1] - P["perM"][0]) * c["density"]))))
    boxes = boxes if boxes is not None else ground.get("boxes", [])
    rocks = []
    max_tries = target * 14

    PALETTE = [
        (0.54, 0.53, 0.50), (0.47, 0.46, 0.44), (0.58, 0.55, 0.49), (0.44, 0.45, 0.46),
        (0.51, 0.49, 0.45), (0.41, 0.42, 0.43), (0.56, 0.52, 0.46), (0.49, 0.50, 0.48),
    ]

    for _ in range(max_tries):
        if len(rocks) >= target:
            break
        is_big = P["big"] > 0 and D.u() < P["big"]
        if is_big:
            shape = 4 + math.floor(D.u() * 4)
        elif c["preset"] == "cobbles":
            shape = math.floor(D.u() * 4) if D.u() < 0.85 else 4 + math.floor(D.u() * 2)
        else:
            shape = math.floor(D.u() * 6)
        base_r = (u(*P["rBig"]) if is_big else u(*P["rSmall"])) * c["scale"]
        sx, sy, sz = base_r * u(0.86, 1.14), base_r * u(0.82, 1.12), base_r * u(0.78, 1.16)
        r_foot = max(sx, sy)

        if zones and D.u() < 0.72:
            zn = zones[math.floor(D.u() * len(zones))]
            s = zn["s"] + (D.u() + D.u() - 1.0) * zn["spread"]
            lat = zn["lat"] + (D.u() + D.u() - 1.0) * (P["corridor"] * 0.85)
        else:
            s = u(1.3, max(1.5, total_len - 0.5))
            lat = (D.u() * 2.0 - 1.0) * P["corridor"]
        if s < 1.2 or s > total_len - 0.35:
            continue
        px, py, tx, ty = sample_path(s)
        x, y = px - ty * lat, py + tx * lat

        if math.hypot(x - start_x, y - start_y) < 1.15 + r_foot:
            continue

        pr = 0.85 * r_foot
        if (
            not _bare_state(seen, nx, ny, x0, y0, cell, x, y)
            or not _bare_state(seen, nx, ny, x0, y0, cell, x + pr, y)
            or not _bare_state(seen, nx, ny, x0, y0, cell, x - pr, y)
            or not _bare_state(seen, nx, ny, x0, y0, cell, x, y + pr)
            or not _bare_state(seen, nx, ny, x0, y0, cell, x, y - pr)
        ):
            continue

        hit_box = False
        for b in boxes:
            ang = b[6] if len(b) > 6 and b[6] else 0.0
            ca, sa = math.cos(ang), math.sin(ang)
            dx, dy = x - b[0], y - b[1]
            if abs(dx * ca + dy * sa) < b[2] + r_foot + 0.05 and abs(-dx * sa + dy * ca) < b[3] + r_foot + 0.05:
                hit_box = True
                break
        if hit_box:
            continue

        hit_rock = False
        for o in rocks:
            if math.hypot(x - o["x"], y - o["y"]) < 0.85 * (r_foot + o["r"]):
                hit_rock = True
                break
        if hit_rock:
            continue

        hc = _bare_height(z, nx, ny, x0, y0, cell, x, y)
        hxp = _bare_height(z, nx, ny, x0, y0, cell, x + pr, y)
        hxm = _bare_height(z, nx, ny, x0, y0, cell, x - pr, y)
        hyp = _bare_height(z, nx, ny, x0, y0, cell, x, y + pr)
        hym = _bare_height(z, nx, ny, x0, y0, cell, x, y - pr)
        gx, gy = (hxp - hxm) / (2 * pr), (hyp - hym) / (2 * pr)
        yaw = u(0.0, 2.0 * math.pi)
        pitch = _clamp(-math.atan(gx) * 0.65 + u(-0.14, 0.14), -0.45, 0.45)
        roll = _clamp(math.atan(gy) * 0.65 + u(-0.14, 0.14), -0.45, 0.45)
        quat = _euler_quat(yaw, pitch, roll)
        R = _quat_mat(quat)

        V = SHAPES[shape]["v"]
        min_z, max_z, max_r = 1e9, -1e9, 0.0
        for i in range(0, len(V), 3):
            vx, vy, vz = V[i] * sx, V[i + 1] * sy, V[i + 2] * sz
            wx = R[0] * vx + R[1] * vy + R[2] * vz
            wy = R[3] * vx + R[4] * vy + R[5] * vz
            wz = R[6] * vx + R[7] * vy + R[8] * vz
            if wz < min_z:
                min_z = wz
            if wz > max_z:
                max_z = wz
            rr = math.hypot(wx, wy)
            if rr > max_r:
                max_r = rr
        h_rock = max_z - min_z
        min_ground = min(hc, hxp, hxm, hyp, hym)
        rz = min_ground - min_z - P["embed"] * h_rock
        top = rz + max_z
        if top - hc < 0.02:
            continue

        pal = PALETTE[math.floor(D.u() * len(PALETTE))]
        tint = u(0.90, 1.10)
        tone = [_r4(_clamp(pal[k] * tint, 0.25, 0.78)) for k in range(3)]
        rocks.append({
            "id": len(rocks),
            "shape": shape,
            "x": _r4(x), "y": _r4(y), "z": _r4(rz), "gz": _r4(hc),
            "quat": [_r6(q) for q in quat],
            "sx": _r4(sx), "sy": _r4(sy), "sz": _r4(sz),
            "r": _r4(max_r), "top": _r4(top),
            "tone": tone,
            "rgba": f"{_fmt(tone[0])} {_fmt(tone[1])} {_fmt(tone[2])} 1",
        })
    return rocks


def obstacle_xml(rocks, mu=0.8):
    """Return (asset_xml, worldbody_xml) for MuJoCo scene injection."""
    if not rocks:
        return "", ""
    assets = [
        f'    <mesh name="obs_{i}" vertex="{_VERTS_STR[rk["shape"]]}" scale="{_fmt(rk["sx"])} {_fmt(rk["sy"])} {_fmt(rk["sz"])}"/>'
        for i, rk in enumerate(rocks)
    ]
    geoms = [
        f'    <geom name="obs_{i}" type="mesh" mesh="obs_{i}" pos="{_fmt(rk["x"])} {_fmt(rk["y"])} {_fmt(rk["z"])}" quat="{_fmt(rk["quat"][0])} {_fmt(rk["quat"][1])} {_fmt(rk["quat"][2])} {_fmt(rk["quat"][3])}" friction="{_fmt(mu)} .01 .001" rgba="{rk["rgba"]}" contype="2" conaffinity="1" group="2"/>'
        for i, rk in enumerate(rocks)
    ]
    return "\n".join(assets), "\n".join(geoms)


def inject_xml(scene_text, rocks, mu=0.8):
    """Inject obstacle <mesh> and <geom> blocks into a MuJoCo scene XML string."""
    if not rocks:
        return scene_text
    asset, body = obstacle_xml(rocks, mu)
    out = scene_text.replace("</asset>", f"{asset}\n  </asset>", 1)
    out = out.replace("</worldbody>", f"{body}\n  </worldbody>", 1)
    return out


def obstacle_height(rocks, x, y, base_z=-1e9):
    """Exact top Z of any placed rock covering (x, y), or base_z if none/lower."""
    best = float(base_z)
    if not rocks:
        return best
    for rk in rocks:
        if rk["top"] <= best:
            continue
        dx, dy = x - rk["x"], y - rk["y"]
        if dx * dx + dy * dy > rk["r"] * rk["r"]:
            continue
        R = _quat_mat(rk["quat"])
        isx, isy, isz = 1.0 / rk["sx"], 1.0 / rk["sy"], 1.0 / rk["sz"]
        oz0 = rk["top"] + 1.0 - rk["z"]
        ox = (R[0] * dx + R[3] * dy + R[6] * oz0) * isx
        oy = (R[1] * dx + R[4] * dy + R[7] * oz0) * isy
        oz = (R[2] * dx + R[5] * dy + R[8] * oz0) * isz
        d0, d1, d2 = -R[6] * isx, -R[7] * isy, -R[8] * isz
        s = SHAPES[rk["shape"]]
        V, F = s["v"], s["f"]
        t_min = 1e9
        for k in range(0, len(F), 3):
            a, b, c = 3 * F[k], 3 * F[k + 1], 3 * F[k + 2]
            v0x, v0y, v0z = V[a], V[a + 1], V[a + 2]
            e1x, e1y, e1z = V[b] - v0x, V[b + 1] - v0y, V[b + 2] - v0z
            e2x, e2y, e2z = V[c] - v0x, V[c + 1] - v0y, V[c + 2] - v0z
            px, py, pz = d1 * e2z - d2 * e2y, d2 * e2x - d0 * e2z, d0 * e2y - d1 * e2x
            det = e1x * px + e1y * py + e1z * pz
            if -1e-12 < det < 1e-12:
                continue
            inv = 1.0 / det
            sx0, sy0, sz0 = ox - v0x, oy - v0y, oz - v0z
            uu = (sx0 * px + sy0 * py + sz0 * pz) * inv
            if uu < -1e-6 or uu > 1.0 + 1e-6:
                continue
            qx, qy, qz = sy0 * e1z - sz0 * e1y, sz0 * e1x - sx0 * e1z, sx0 * e1y - sy0 * e1x
            vv = (d0 * qx + d1 * qy + d2 * qz) * inv
            if vv < -1e-6 or uu + vv > 1.0 + 1e-6:
                continue
            t = (e2x * qx + e2y * qy + e2z * qz) * inv
            if 0.0 < t < t_min:
                t_min = t
        if t_min < 1e8:
            h = rk["top"] + 1.0 - t_min
            if h > best:
                best = h
    return best
