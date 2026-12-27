# Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
# SPDX-License-Identifier: Apache-2.0
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     https://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""Verifies Python kit obstacles parity with JS: identical placement, surface_height, MuJoCo physics,
raycast parity (< 1 mm against browser rays.js), random reset DR, and weather+obstacles composition.
Called from test/obstacles.mjs with PYTHON=..."""

import json
import sys
from pathlib import Path

import numpy as np

folder = Path(sys.argv[1])
ref = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
sys.path.insert(0, str(folder))

from real2dsim_env import Env
from real2dsim_sensors import OBJECT


def compare_rocks(py_rocks, js_rocks, label):
    assert len(py_rocks) == len(js_rocks), f"{label}: count mismatch py={len(py_rocks)} vs js={len(js_rocks)}"
    max_pos = 0.0
    max_quat = 0.0
    max_scale = 0.0
    for i, (a, b) in enumerate(zip(py_rocks, js_rocks)):
        assert a["shape"] == b["shape"], f"{label}[{i}]: shape {a['shape']} != {b['shape']}"
        max_pos = max(max_pos, abs(a["x"] - b["x"]), abs(a["y"] - b["y"]), abs(a["z"] - b["z"]))
        max_quat = max(max_quat, *(abs(u - v) for u, v in zip(a["quat"], b["quat"])))
        max_scale = max(max_scale, abs(a["sx"] - b["sx"]), abs(a["sy"] - b["sy"]), abs(a["sz"] - b["sz"]))
    assert max_pos < 2e-4 and max_quat < 2e-5 and max_scale < 2e-4, (
        f"{label}: drift pos={max_pos} quat={max_quat} scale={max_scale}"
    )
    print(f"ok   JS <-> Python parity ({label}): {len(py_rocks)} rocks, max_pos={max_pos:.6f} m")


# 1. Cobbles exact placement parity
env_cob = Env(folder, obstacles=ref["cfgCob"])
compare_rocks(env_cob.obstacles, ref["cob"], "cobbles")

# 2. Rockfall exact placement parity + surface_height + raycast parity (< 1 mm)
env_rock = Env(folder, obstacles=ref["cfgRock"], sensor="vl53")
compare_rocks(env_rock.obstacles, ref["rock"], "rockfall")
assert env_rock.sensor.world.objects, "Python sensor World must detect obstacle group=2 geoms"

O = np.array([r["o"] for r in ref["rays"]], dtype=float)
D = np.array([r["d"] for r in ref["rays"]], dtype=float)
max_ray_err = 0.0
max_h_err = 0.0
for idx, r in enumerate(ref["rays"]):
    t_py, k_py, _ = env_rock.sensor.world.ray(O[idx], D[idx:idx + 1], np.array([10.0]))
    assert int(k_py[0]) == OBJECT, f"ray {idx} expected OBJECT hit, got kind={k_py[0]}"
    max_ray_err = max(max_ray_err, abs(float(t_py[0]) - float(r["t"])))
    h_py = env_rock.surface_height(r["o"][0], r["o"][1])
    max_h_err = max(max_h_err, abs(h_py - float(r["h"])))

assert max_ray_err < 1e-3, f"raycast mismatch: {max_ray_err} m"
assert max_h_err < 2e-4, f"surface_height mismatch: {max_h_err} m"
print(f"ok   rays.js <-> MuJoCo mj_multiRay parity: max_ray_err={max_ray_err * 1000:.4f} mm, max_h_err={max_h_err * 1000:.4f} mm")

# 3. Stepping physics on rockfall scene stays finite and stable
o = env_rock.reset()
for _ in range(50):
    o, rew, done = env_rock.step(env_rock.still)
assert np.all(np.isfinite(o)), "non-finite obs after stepping with obstacles"
print("ok   Python Env stepping with rockfall obstacles stable")

# 4. Domain randomization obstacles="random" redraws layout on reset()
env_rand = Env(folder, obstacles="random", seed=123)
seed1 = env_rand.obstacle_cfg["seed"]
n1 = len(env_rand.obstacles)
env_rand.reset()
seed2 = env_rand.obstacle_cfg["seed"]
n2 = len(env_rand.obstacles)
assert seed1 != seed2 and n1 > 0 and n2 > 0, f"random obstacles did not redraw: {seed1} vs {seed2}"
print(f"ok   obstacles='random' redraws on reset() (seed {seed1} -> {seed2}, {n1} -> {n2} rocks)")

# 5. Weather + Obstacles compose cleanly together
env_both = Env(folder, weather="rain", obstacles=ref["cfgCob"], sensor="vl53")
assert env_both.weather is not None and len(env_both.obstacles) == len(ref["cob"])
o2, _, _ = env_both.step(env_both.still)
assert np.all(np.isfinite(o2))
print("ok   weather + obstacles + sensor compose cleanly")
