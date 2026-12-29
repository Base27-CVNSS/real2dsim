# Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
# SPDX-License-Identifier: MPL-2.0
#
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at https://mozilla.org/MPL/2.0/.

"""What a robot stands on when it is not a ball: the underside of a flat foot and the rim of a wheel, as small patches that know where they are.
Used by the ground that gives way (class Soil in real2dsim_env.py). Read from the model as MuJoCo built it, so a foot made of boxes, cylinders,
balls or meshes is treated alike. The web page runs the same steps (lib/sole.js): change both together."""
import math
from types import SimpleNamespace

import mujoco
import numpy as np

# HIGH: how far up a foot is looked at. MOST: patches per foot, each looked at in SUB x SUB places. RIM: steps round the wheel within ARC to both sides of its lowest point. LINE: how far apart its lines lie across the tyre
ROUND, HIGH, FINE, MOST, SUB, NEAR, ARC, RIM, LINE = 32, 0.06, 0.01, 400, 3, 0.02, 1.3, 128, 0.02
THIN = 0.005  # a shin of plastic can end 7 mm above the ball it stands on
WIDE = 0.0355  # how far round each point of its rim a wheel cuts at least, m. That of cells of 2.5 cm: with less, the bank ahead of the wheel would hold it harder the finer the map is


def lathe(p, sx=1.0, sy=1.0):
    """Turned profile (radius, height) round the z axis, as triangles."""
    a = 2 * np.pi * np.arange(ROUND + 1) / ROUND
    q = np.array([[(r * sx * math.cos(t), r * sy * math.sin(t), z) for t in a] for r, z in p])
    return np.array([t for k in range(len(p) - 1) for i in range(ROUND) for t in ((q[k, i], q[k, i + 1], q[k + 1, i]), (q[k, i + 1], q[k + 1, i + 1], q[k + 1, i]))])


def bow(r, z, lo, hi):
    return [(r * math.sin(a), z - r * math.cos(a)) for a in (lo + (hi - lo) * k / 12 for k in range(13))]


def skin(m, i):
    """One collision shape as triangles in its own axes."""
    a, b, c = map(float, m.geom_size[i])
    kind, pi, G = m.geom_type[i], math.pi, mujoco.mjtGeom
    if kind == G.mjGEOM_SPHERE:
        return lathe(bow(a, 0, 0, pi))
    if kind == G.mjGEOM_CAPSULE:
        return lathe(bow(a, -b, 0, pi / 2) + bow(a, b, pi / 2, pi))
    if kind == G.mjGEOM_ELLIPSOID:
        return lathe([(r, z * c) for r, z in bow(1, 0, 0, pi)], a, b)
    if kind == G.mjGEOM_CYLINDER:
        return lathe([(0, -b), (a, -b), (a, b), (0, b)])
    if kind == G.mjGEOM_BOX:
        s, out = (a, b, c), []
        for k in range(3):
            for w in (-1, 1):
                def at(p, q):
                    r = [0.0] * 3
                    r[k], r[(k + 1) % 3], r[(k + 2) % 3] = w * s[k], p * s[(k + 1) % 3], q * s[(k + 2) % 3]
                    return r
                out += [(at(-1, -1), at(1, -1), at(1, 1)), (at(-1, -1), at(1, 1), at(-1, 1))]
        return np.array(out)
    if kind == G.mjGEOM_MESH:
        g = m.geom_dataid[i]
        v, f = m.mesh_vertadr[g], m.mesh_faceadr[g]
        return m.mesh_vert[v + m.mesh_face[f:f + m.mesh_facenum[g]]].astype(float)
    return np.zeros((0, 3, 3))


def hull(p):
    s = sorted(map(tuple, p))

    def half(line):
        h = []
        for q in line:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (q[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (q[0] - h[-2][0]) <= 1e-9:
                h.pop()
            h.append(q)
        return h[:-1]
    return half(s) + half(s[::-1])


def underside(m, d, b, geoms):
    """The underside of these shapes as patches: middle, direction and size of each, in the axes of body b. The robot must stand upright in its usual pose, see soles()."""
    R, o = d.xmat[b].reshape(3, 3).copy(), d.xpos[b].copy()
    T = [skin(m, i) @ d.geom_xmat[i].reshape(3, 3).T + d.geom_xpos[i] for i in geoms]
    T = np.concatenate(T) if T else np.zeros((0, 3, 3))
    if not len(T):
        return None
    e = R[:2, 0] if np.hypot(*R[:2, 0]) >= 0.5 else R[:2, 1]
    ux, uy = e / np.hypot(*e)
    low = T[..., 2].min()
    top = low + HIGH
    U = np.stack([ux * T[..., 0] + uy * T[..., 1], -uy * T[..., 0] + ux * T[..., 1], T[..., 2]], -1)
    seen = [U[U[..., 2] <= top][:, :2]]
    for k in range(3):
        p, q = U[:, k], U[:, (k + 1) % 3]
        c = (p[:, 2] - top) * (q[:, 2] - top) < 0
        w = ((top - p[c, 2]) / (q[c, 2] - p[c, 2]))[:, None]
        seen.append(p[c, :2] + w * (q[c, :2] - p[c, :2]))
    seen = np.concatenate(seen)
    lo, L = seen.min(0), seen.max(0) - seen.min(0)
    h = max(FINE, math.sqrt(L[0] * L[1] / MOST))
    n = [SUB * max(8, math.ceil(v / h - 1e-6)) for v in L]
    s = L / n
    if not (s > 0).all():
        return None
    Z, N = np.full(n, 1e9), np.zeros((*n, 3))
    for A, B, C in U:
        D = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])
        if abs(D) < 1e-12:
            continue
        g = np.cross(B - A, C - A)
        g = g / (np.linalg.norm(g) * (-1 if D > 0 else 1))
        i0, i1, j0, j1 = (v for k in (0, 1) for v in (max(0, math.ceil((min(A[k], B[k], C[k]) - lo[k]) / s[k] - 0.5 - 1e-6)), min(n[k] - 1, math.floor((max(A[k], B[k], C[k]) - lo[k]) / s[k] - 0.5 + 1e-6))))
        if i1 < i0 or j1 < j0:
            continue
        x, y = (lo[0] + (np.arange(i0, i1 + 1) + 0.5) * s[0] - A[0])[:, None], (lo[1] + (np.arange(j0, j1 + 1) + 0.5) * s[1] - A[1])[None]
        p, q = (x * (C[1] - A[1]) - y * (C[0] - A[0])) / D, (y * (B[0] - A[0]) - x * (B[1] - A[1])) / D
        z = A[2] + p * (B[2] - A[2]) + q * (C[2] - A[2])
        part = Z[i0:i1 + 1, j0:j1 + 1]
        yes = (p >= -1e-6) & (q >= -1e-6) & (p + q <= 1 + 1e-6) & (z < part - 1e-9) & (z <= top)
        part[yes] = z[yes]
        N[i0:i1 + 1, j0:j1 + 1][yes] = g
    have = Z < 1e8
    u, v = np.meshgrid(lo[0] + (np.arange(n[0]) + 0.5) * s[0], lo[1] + (np.arange(n[1]) + 0.5) * s[1], indexing="ij")
    flat = lambda q: np.stack([ux * q[..., 0] - uy * q[..., 1], uy * q[..., 0] + ux * q[..., 1], q[..., 2]], -1)
    block = lambda q: q.reshape(n[0] // SUB, SUB, n[1] // SUB, SUB, *q.shape[2:]).sum((1, 3))
    got = block(have.astype(float))
    ok = got > 0
    if not ok.any():
        return None
    mid = block(np.where(have[..., None], np.stack([u, v, Z], -1), 0))[ok] / got[ok, None]
    way = block(np.where(have[..., None], N, 0))[ok]
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    near = Z < low + 0.01
    edge = [(a + p * s[0], c + q * s[1]) for a, c in zip(u[near], v[near]) for p in (-0.5, 0.5) for q in (-0.5, 0.5)]
    E = hull(edge)
    while len(E) > 16:
        E = E[::2]
    size = [np.ptp(u[near]) + s[0], np.ptp(v[near]) + s[1]]
    return dict(P=(flat(mid) - o) @ R, N=flat(way) @ R, size=got[ok] * s[0] * s[1] / np.maximum(0.2, -way[:, 2]), n=int(ok.sum()), edge=(flat(np.array([(*p, low) for p in E])) - o) @ R, b=float(min(size)))


def soles(m, d, robot):
    """Everything this robot stands on, or [] when nothing solid is found where it should be. robot: what robot.json holds."""
    was, out, did = d.qpos.copy(), [], set()
    firm = []
    for b in range(m.nbody):
        while b > 0 and not m.body_jntnum[b]:
            b = int(m.body_parentid[b])
        firm.append(b)
    body = lambda name: int(m.joint(name).bodyid[0])
    of = lambda b: [i for i in range(m.ngeom) if m.geom_contype[i] and m.geom_bodyid[i] > 0 and firm[m.geom_bodyid[i]] == b]
    d.qpos[:] = 0
    d.qpos[3] = 1
    d.qpos[7:7 + len(robot["joints"])] = [j["stand"] for j in robot["joints"]]
    mujoco.mj_kinematics(m, d)

    def add(b, floor):
        if b in did:
            return None
        g = of(b)
        s = underside(m, d, b, g) if g else None
        z = None if s is None else float((d.xpos[b, 2] + s["P"] @ d.xmat[b].reshape(3, 3)[2]).min())
        if z is None or z > floor:
            return None
        did.add(b)
        out.append(SimpleNamespace(shell=False, wheel=False, leg="wheels" not in robot, geoms=g, geom=g[0], body=b, down=-d.xmat[b].reshape(3, 3)[2], **s))
        return z

    if "wheels" in robot:
        for w in robot["wheels"]:
            b = body(w["joint"])
            g = next((i for i in of(b) if m.geom_type[i] == mujoco.mjtGeom.mjGEOM_ELLIPSOID), None)
            if g is not None:
                did.add(b)
                out.append(SimpleNamespace(shell=False, wheel=True, leg=False, geoms=[g], geom=g, body=b, r=float(m.geom_size[g, 0]), b=float(w.get("wide", 2 * m.geom_size[g, 2]))))
        if out:  # the rest of the robot is there too: a ball it slides on, or its belly once the wheels are deep
            for b in range(1, m.nbody):
                if firm[b] == b:
                    add(b, 1e9)
    else:
        for f in robot.get("feet", []):
            if robot.get("kind", "quad") != "quad" and not f.get("flat"):
                continue  # the page put a ball there because the file has no shape: nobody can weigh that
            b = body(f["joint"])
            for c in range(b + 1, m.nbody):
                if m.body_jntnum[c] and firm[m.body_parentid[c]] == b:
                    b = c
            z = add(b, 1e9)
            c = firm[m.body_parentid[b]]
            while z is not None and c > 1:  # a foot with a toe that moves is two soles
                add(c, z + NEAR)
                c = firm[m.body_parentid[c]]
    d.qpos[:] = was
    mujoco.mj_kinematics(m, d)
    return out


def rubber(m, d, robot):
    """Which shapes carry rubber: the tyres, and of every leg what reaches down to the sole in the usual pose. All the rest is hard plastic or metal.
    One bool per shape of the model; None when robot.json names neither foot nor wheel, then nobody can tell."""
    was, out, firm = d.qpos.copy(), np.zeros(m.ngeom, bool), []
    for b in range(m.nbody):
        while b > 0 and not m.body_jntnum[b]:
            b = int(m.body_parentid[b])
        firm.append(b)
    body = lambda name: int(m.joint(name).bodyid[0])
    of = lambda b: [i for i in range(m.ngeom) if m.geom_contype[i] and m.geom_bodyid[i] > 0 and firm[m.geom_bodyid[i]] == b]
    for w in robot.get("wheels") or []:
        g = next((i for i in of(body(w["joint"])) if m.geom_type[i] == mujoco.mjtGeom.mjGEOM_ELLIPSOID), None)
        if g is not None:
            out[g] = True
    d.qpos[:] = 0
    d.qpos[3] = 1
    d.qpos[7:7 + len(robot["joints"])] = [j["stand"] for j in robot["joints"]]
    mujoco.mj_kinematics(m, d)
    low = lambda i: float((d.geom_xpos[i, 2] + skin(m, i).reshape(-1, 3) @ d.geom_xmat[i].reshape(3, 3)[2]).min(initial=1e9))
    for f in [] if "wheels" in robot else robot.get("feet", []):
        b = body(f["joint"])
        for c in range(b + 1, m.nbody):
            if m.body_jntnum[c] and firm[m.body_parentid[c]] == b:
                b = c
        have = []
        while b > 1:
            have += [(i, low(i)) for i in of(b)]
            b = firm[m.body_parentid[b]]
        z = min((h for _, h in have), default=0)
        for i, h in have:
            out[i] |= h <= z + (THIN if robot.get("kind", "quad") == "quad" else NEAR)
    d.qpos[:] = was
    mujoco.mj_kinematics(m, d)
    return out if out.any() else None


def turn(q, v):
    """v turned by the quaternion q. v: (3,) or (n, 3)."""
    v, r = np.asarray(v, float), np.asarray(q[1:], float)
    c = np.cross(r, v)
    return v + 2 * (q[0] * c + np.cross(r, c))


def times(p, q):
    a, b = np.asarray(p[1:], float), np.asarray(q[1:], float)
    return np.r_[p[0] * q[0] - a @ b, p[0] * b + q[0] * a + np.cross(a, b)]


def parts(m, balls=()):
    """Everything else of a robot, for when it lies on the ground: thighs, arms, trunk. Every group of shapes that moves as one becomes patches all round, in the axes of
    its body, worked out from the model alone. A foot that has turned over counts here too. balls: feet that are weighed as balls, they only hide what lies inside them.
    Returns a dict from shape to body part; the patches are made by wrap() when a part first touches the ground."""
    firm, by, of = [], {}, {}
    for b in range(m.nbody):
        while b > 0 and not m.body_jntnum[b]:
            b = int(m.body_parentid[b])
        firm.append(b)
    for i in range(m.ngeom):
        b = firm[m.geom_bodyid[i]]
        if not m.geom_contype[i] or b <= 0:
            continue
        f = by.setdefault(b, SimpleNamespace(shell=True, wheel=False, body=b, geoms=[], hide=[], n=0, hist=[0.0] * 5, force=0.0, now=0.0, was=0.0, pen=0.0, deep=0.0, area=0.0, off=0))
        if i in balls:
            f.hide.append(i)
        else:
            f.geoms.append(i)
            of[i] = f
    return of


def outer(m, i):
    """A mesh touches the ground with its convex hull, everything else with its own skin."""
    g = int(m.geom_dataid[i])
    if m.geom_type[i] != mujoco.mjtGeom.mjGEOM_MESH or m.mesh_graphadr[g] < 0:
        return skin(m, i)
    a, v = int(m.mesh_graphadr[g]), int(m.mesh_vertadr[g])
    nv, nf = int(m.mesh_graph[a]), int(m.mesh_graph[a + 1])
    at = a + 2 + 3 * nv + 3 * nf
    return m.mesh_vert[v + m.mesh_graph[at:at + 3 * nf].reshape(-1, 3)].astype(float)


def within(m, i, p, walls):
    """Which of the points p, in the axes of shape i, are more than a millimetre inside it?"""
    e, (a, b, c), t, G, r = 0.001, map(float, m.geom_size[i]), m.geom_type[i], mujoco.mjtGeom, np.hypot(p[:, 0], p[:, 1])
    if t == G.mjGEOM_SPHERE:
        return np.hypot(r, p[:, 2]) < a - e
    if t == G.mjGEOM_CAPSULE:
        return np.hypot(r, np.maximum(0, np.abs(p[:, 2]) - b)) < a - e
    if t == G.mjGEOM_ELLIPSOID:
        return np.linalg.norm(p / (a, b, c), axis=1) < 1 - e / min(a, b, c)
    if t == G.mjGEOM_CYLINDER:
        return (r < a - e) & (np.abs(p[:, 2]) < b - e)
    if t == G.mjGEOM_BOX:
        return (np.abs(p) < np.array([a, b, c]) - e).all(1)
    return (p @ walls[:, :3].T < walls[:, 3] - e).all(1) if len(walls) else np.zeros(len(p), bool)


def wrap(m, f):
    own = []
    for i in f.geoms + f.hide:
        p, q, c = m.geom_pos[i].copy(), m.geom_quat[i].copy(), int(m.geom_bodyid[i])
        while c != f.body:
            p, q, c = turn(m.body_quat[c], p) + m.body_pos[c], times(m.body_quat[c], q), int(m.body_parentid[c])
        T, walls = outer(m, i), np.zeros((0, 4))
        if m.geom_type[i] == mujoco.mjtGeom.mjGEOM_MESH:
            w = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
            l = np.linalg.norm(w, axis=1)
            w, k = w[l >= 1e-12] / l[l >= 1e-12, None], T[l >= 1e-12, 0]
            w = np.where((w * k).sum(1, keepdims=True) < 0, -w, w)
            walls = np.c_[w, (w * k).sum(1)]
        own.append((i, p, q, turn(q, T.reshape(-1, 3)).reshape(-1, 3, 3) + p, walls))
    seen = own[:len(f.geoms)]
    every = np.concatenate([g[3] for g in seen])
    lo, hi = every.min((0, 1)), every.max((0, 1))
    area = np.linalg.norm(np.cross(every[:, 1] - every[:, 0], every[:, 2] - every[:, 0]), axis=1).sum() / 2
    h = max(FINE, math.sqrt(area / MOST))
    dim, keys, rows = np.floor((hi - lo) / h + 0.37).astype(int) + 1, [], []
    for g in seen:
        near = [o for o in own if o is not g and np.linalg.norm(o[1] - g[1]) < m.geom_rbound[o[0]] + m.geom_rbound[g[0]]]
        todo, small = g[3], []
        while len(todo):  # halve the longest side until every piece is as small as a patch
            L = np.linalg.norm(np.roll(todo, -1, 1) - todo, axis=2)
            k = np.zeros(len(todo), int)
            for e in (1, 2):
                k[L[:, e] > L[np.arange(len(todo)), k] + 1e-9] = e
            n = np.arange(len(todo))
            big = L[n, k] > 0.9 * h
            A, B, C = (todo[n, (k + j) % 3] for j in range(3))
            small.append(np.stack([A, B, C], 1)[~big])
            M = (A + B) / 2
            todo = np.concatenate([np.stack([A, M, C], 1)[big], np.stack([M, B, C], 1)[big]])
        t = np.concatenate(small)
        n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
        l = np.linalg.norm(n, axis=1)
        t, n, l = t[l >= 1e-14], n[l >= 1e-14], l[l >= 1e-14]
        c = t.mean(1)
        n = n / l[:, None] * np.where(((c - g[1]) * n).sum(1) < 0, -1, 1)[:, None]
        keep = np.ones(len(c), bool)
        for i, p, q, _, walls in near:
            keep &= ~within(m, i, turn(np.r_[q[0], -q[1:]], c - p), walls)
        c, n, l = c[keep], n[keep], l[keep]
        w, a = np.zeros(len(c), int), np.abs(n)
        for j in (1, 2):
            w[a[:, j] > a[np.arange(len(c)), w] + 1e-6] = j
        x, y, z = np.floor((c - lo) / h + 0.37).astype(int).T
        keys.append((((x * dim[1] + y) * dim[2] + z) * 3 + w) * 2 + (n[np.arange(len(c)), w] > 0))
        rows.append(np.c_[c, n, np.ones(len(c))] * (l / 2)[:, None])
    _, at = np.unique(np.concatenate(keys), return_inverse=True)
    rows = np.concatenate(rows)
    q = np.stack([np.bincount(at, rows[:, k]) for k in range(7)], 1)
    l = np.linalg.norm(q[:, 3:6], axis=1)
    q, l = q[l > 1e-12], l[l > 1e-12]
    f.P, f.N, f.size, f.n = q[:, :3] / q[:, 6:], q[:, 3:6] / l[:, None], q[:, 6], len(q)
    f.b = float(np.sort(hi - lo)[1])
    return f


def over(f, d):
    """Has this foot or wheel turned so far that it no longer meets the ground with its sole or its tread?"""
    return abs(d.geom_xmat[f.geom][8]) > 0.7 if f.wheel else -(d.xmat[f.body][6:] @ f.down) < 0.7


def face(f, d, pen):
    """Where the patches of a sole are now. pen: how deep the shape stands in the ground it touches, so that Z is the ground under it. A: area seen from above, U, V: how steeply it rises along x and y."""
    R = d.xmat[f.body].reshape(3, 3)
    f.X, f.Y, f.Z = d.xpos[f.body][:, None] + R @ f.P.T
    f.Z = f.Z + pen
    x, y, z = R @ f.N.T
    f.A = f.size * np.maximum(0, -z)
    s = np.maximum(0.7, -z)
    f.U, f.V = x / s, y / s


def rim(f, d, pen):
    """The same for a wheel: a hard cylinder. RIM + 1 points round its lower side times f.lines across. H: how far ahead of the axle each point round the rim lies, go: the way it rolls."""
    a, C = d.geom_xmat[f.geom].reshape(3, 3)[:, 2], d.geom_xpos[f.geom]
    k = math.sqrt(max(1e-9, 1 - a[2] * a[2]))
    e = np.array([a[0] * a[2] / k, a[1] * a[2] / k, -k])
    f.go = np.cross(a, e)
    f.lines = max(3, math.ceil(f.b / LINE - 1e-6))
    f.H = f.r * np.sin(ARC * (2 * np.arange(RIM + 1) / RIM - 1))
    f.across = f.b / f.lines * k
    out = np.sqrt(f.r * f.r - f.H * f.H)[:, None] * e + f.H[:, None] * f.go
    y = ((np.arange(f.lines) + 0.5) / f.lines - 0.5) * f.b
    P = C + out[:, None] + y[None, :, None] * a
    f.X, f.Y, f.Z = P[..., 0].ravel(), P[..., 1].ravel(), P[..., 2].ravel() + pen
    n = out / f.r
    s = np.maximum(0.7, -n[:, 2])
    f.U, f.V = np.repeat(n[:, 0] / s, f.lines), np.repeat(n[:, 1] / s, f.lines)


def settle(f, soil):
    """A patch is the middle of a piece of the shape, so over an edge or a corner all of them float a little above the ground that the shape does touch. air: by how much. What they carry is worked out where they really are, but the ground is cut where the shape touches it. G: how far each patch then is from the ground as it is now."""
    G = f.Z - soil.heights(soil.data, f.X, f.Y)
    f.air = max(0.0, float(G.min()))
    f.G = G - f.air


def bearing(f, soil, k, n):
    """What a sole or a wheel carries once it stands w lower, as a function of w."""
    S = f.S
    if not f.wheel:  # a patch that has been lifted off its own print carries nothing
        reach = 1.42 * max(soil.dx, soil.dy)
        f.gap = f.G - 0.001 - np.hypot(f.U, f.V) * reach
        f.area = float(f.A[(f.gap <= 0) & (S > 0)].sum())

        def flat(w):
            q = (f.gap <= w) & (S + w > 0)
            return k * float((f.A[q] * (S[q] + w) ** n).sum())
        return flat
    # the soil a wheel meets is compared with the untouched ground, piece by piece round the rim. roll: how far it has rolled one way since it was set down
    p, H, reach = soil.d.geom_xpos[f.geom].copy(), f.H, max(0.005, math.sqrt(2 * f.r * f.deep))
    if f.last is not None:
        f.roll = min(reach, max(-reach, f.roll + float((p - f.last) @ f.go)))
    f.last = p
    h, up = np.repeat(H, f.lines), np.maximum(0, S)
    c = float((up * h).sum() / up.sum()) if up.sum() > 0 else float(h[int(np.argmax(S))])
    step = np.diff(H)
    front = np.clip(0.5 + ((H[:-1] + H[1:]) / 2 - c) * np.sign(f.roll) / step, 0, 1)
    share = (step * f.across * (front + (1 - front) * (1 - abs(f.roll) / reach)))[:, None]
    Q = S.reshape(len(H), f.lines)

    def arc(w):  # the depth between two points round the rim is a straight line: this is its exact sum
        q = np.maximum(0, Q + w) ** (n + 1)
        a, b, A, B = Q[:-1] + w, Q[1:] + w, q[:-1], q[1:]
        far = np.abs(b - a) > 1e-9
        return k * float((share * np.where((a > 0) | (b > 0), np.where(far, (B - A) / ((n + 1) * np.where(far, b - a, 1)), np.maximum(0, a) ** n), 0)).sum())
    return arc


def splat(f, soil, go, top, most):
    """Lowers the ground under every patch by `go`, and the cells around it, or the facets between them would cut into the sole. Under a sole the cut leans the way the sole does where it stands deepest (patch `top`), or it would eat into the ground uphill.
    A part of a robot that lies there (shell) leans every way: each patch cuts along itself, and nothing goes deeper than its lowest point.
    Under a wheel each point cuts along its own part of the rim and no deeper than that point has gone: the bank ahead of the wheel has to stay, it is what holds a wheel back.
    Where the soil under it is packed as far as it goes, the wheel still presses that bank."""
    dx, dy, zs, reach = soil.dx, soil.dy, soil.zs, 1.42 * max(soil.dx, soil.dy)
    if f.wheel:
        reach = max(reach, WIDE)
        # a wheel has far more points round its rim than the ground has cells: away from the contact a few of them will do
        step = max(1, math.floor(0.4 * max(dx, 0.025) / (f.r * 2 * 1.3 / RIM)))
        pick = f.S + go >= np.where(np.repeat(np.arange(RIM + 1) % step > 0, f.lines), 0, -0.01)
    else:
        pick = (f.S + go + f.air >= -0.01) & ((not f.shell) | (f.A > 0))
    u, v = (f.X[pick] - soil.pos[0] + soil.rx) / dx, (f.Y[pick] - soil.pos[1] + soil.ry) / dy
    own, air = f.wheel or f.shell, 0.0 if f.wheel else f.air
    z, gx, gy = (f.Z[pick] - air - go - soil.pos[2]) / zs, (f.U[pick] if own else np.full(pick.sum(), f.U[top])) * dx / zs, (f.V[pick] if own else np.full(pick.sum(), f.V[top])) * dy / zs
    i, j = np.arange(int(2 * reach / dy) + 2), np.arange(int(2 * reach / dx) + 2)
    a, b = np.ceil(v - reach / dy)[:, None, None] + i[:, None], np.ceil(u - reach / dx)[:, None, None] + j[None]
    a, b = np.broadcast_arrays(a, b)
    ok = (a >= 0) & (a < soil.nr) & (b >= 0) & (b < soil.nc) & (((a - v[:, None, None]) * dy) ** 2 + ((b - u[:, None, None]) * dx) ** 2 < reach * reach)
    o = np.nonzero(ok)[0]
    a, b = a[ok].astype(int), b[ok].astype(int)
    e = np.maximum(max(0.0, (float(f.Z.min()) - air - go - soil.pos[2]) / zs) if f.shell else 0, z[o] + gx[o] * (b - u[o]) + gy[o] * (a - v[o]))
    if f.wheel:
        more = np.minimum(f.pen, (f.S[top] - f.S[pick]) / 2) / zs if most else np.zeros(len(u))
        deep = np.minimum(most or 9, np.maximum(0, f.S[pick] + go) + more * zs) / zs
        e = np.maximum(np.maximum(0, (z - more)[o] + gx[o] * (b - u[o]) + gy[o] * (a - v[o])), soil.source[a, b] - deep[o])
    np.minimum.at(soil.data, (a, b), e.astype(soil.data.dtype))
