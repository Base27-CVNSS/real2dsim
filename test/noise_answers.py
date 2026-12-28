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

"""The numbers test/noise.mjs asks for, worked out a second way: the levels with PyYAML, the order of adding, cutting and scaling as in the observation manager of Isaac Lab and in compute_observations of legged_gym.   Called by test/noise.mjs"""
import json
import sys

import torch
import yaml

NAMES = {"velocity_commands": "command", "actions": "last_action"}


class Loader(yaml.SafeLoader):
    pass


Loader.add_multi_constructor("tag:yaml.org,2002:python/", lambda l, s, n: l.construct_sequence(n) if isinstance(n, yaml.SequenceNode) else l.construct_mapping(n) if isinstance(n, yaml.MappingNode) else l.construct_scalar(n))


def levels(file):
    group = yaml.load(open(file, encoding="utf-8"), Loader)["observations"]["policy"]
    assert group["enable_corruption"] is True
    out = {}
    for name, term in group.items():
        if isinstance(term, dict) and term.get("noise"):
            assert term["noise"]["operation"] == "add" and term["noise"]["func"].endswith("uniform_noise")
            out[NAMES.get(name, name)] = [term["noise"]["n_min"], term["noise"]["n_max"]]
    return out


def lab(t, rows):  # noise, clip, scale, then the history of each term, oldest first; the first moment fills all of it
    past = None
    for row in rows:
        now = []
        for raw, e, clip, scale in zip(row["raw"], row["e"], t["clip"], t["scale"]):
            o = torch.tensor(raw, dtype=torch.float64)
            if e is not None:
                o = o + torch.tensor(e, dtype=torch.float64)
            if clip:
                o = o.clip(min=clip[0], max=clip[1])
            now.append(o * torch.tensor(scale, dtype=torch.float64))
        past = [[o] * t["frames"] for o in now] if past is None else [[*p[1:], o] for p, o in zip(past, now)]
        yield torch.cat([torch.cat(p) for p in past])


def gym(t, rows):  # clip of the height map, scale, everything in one row, noise times the same scales, then the limit on all; frames newest first
    past = None
    for row in rows:
        obs, vec = [], []
        for raw, e, clip, scale in zip(row["raw"], row["e"], t["clip"], t["scale"]):
            o, s = torch.tensor(raw, dtype=torch.float64), torch.tensor(scale, dtype=torch.float64)
            obs.append((torch.clip(o, clip[0], clip[1]) if clip else o) * s)
            vec.append(torch.zeros_like(o) if e is None else torch.tensor(e, dtype=torch.float64) * s)
        buf = torch.cat(obs)
        buf += torch.cat(vec)
        buf = torch.clip(buf, -t["limit"], t["limit"])
        past = [buf] * t["frames"] if past is None else [buf, *past[:-1]]
        yield torch.cat(past)


ask = json.load(open(sys.argv[1], encoding="utf-8"))
if ask["do"] == "read":
    print(json.dumps([levels(f) for f in ask["files"]]))
else:
    out = []
    for t in ask["T"]:
        off = [float((x.float() - torch.tensor(r["x"], dtype=torch.float32)).abs().max()) for x, r in zip({"lab": lab, "gym": gym}[t["kind"]](t, t["rows"]), t["rows"])]
        out.append({"name": t["name"], "off": max(off), "n": sum(len(r["x"]) for r in t["rows"])})
    print(json.dumps(out))
