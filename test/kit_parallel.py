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
"""Six programs side by side in one package folder, each with its own weather, rocks or soft ground: every one must stand on its own scene, and nothing may stay behind.
   python test/kit_parallel.py <folder of a downloaded ground> [scenes per program]"""
import hashlib, multiprocessing as mp, sys; from pathlib import Path


def scenes(a):
    folder, seed, rounds = a; sys.path.insert(0, folder); import numpy as np, real2dsim_env as E; out = []
    for r in range(rounds):
        k = (seed + r) % 5; o = dict(soil=["firm", "medium"][seed % 2]) if k == 4 else dict(weather=["clear", "rain", "ice", "snow"][k], obstacles="random:0.7")
        try:
            m = E.Env(folder, seed=100 * seed + r, **o).m; out.append([hashlib.sha256(np.round(v, 6).tobytes()).hexdigest()[:10] for v in (m.geom_pos, m.geom_friction, m.hfield_data * m.hfield_size[0][2])])
        except Exception as e: out.append(f"{type(e).__name__}: {str(e)[:80]}")
    return out


if __name__ == "__main__":
    D, n = str(Path(sys.argv[1]).resolve()), int(sys.argv[2]) if len(sys.argv) > 2 else 5; before = {f.name for f in Path(D).iterdir()}; jobs = [(D, s, n) for s in range(6)]
    with mp.Pool(6) as p: together = p.map(scenes, jobs, chunksize=1)
    alone = [scenes(j) for j in jobs]; A, B = sum(together, []), sum(alone, []); broke = [q for q in A if isinstance(q, str)]; wrong = sum(a != b for a, b in zip(A, B) if not isinstance(a, str))
    left = {f.name for f in Path(D).iterdir()} - before - {"weather_basin.npz", "__pycache__"}; bad = 0
    for ok, name, t in ((not broke, "every program starts", broke[0] if broke else f"{len(A)} scenes"), (not wrong, "every program has its own ground, grip and rocks", f"{wrong} of {len(A)} wrong"), (not any(isinstance(q, str) for q in B), "one after the other as well", ""), (not left, "nothing stays behind in the folder", " ".join(sorted(left))[:120])):
        bad += not ok; print("ok  " if ok else "FAIL", name.ljust(50), t)
    print("all as they should be" if not bad else f"{bad} FAILED"); sys.exit(bool(bad))
