// Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
// SPDX-License-Identifier: Apache-2.0
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain one at https://mozilla.org/MPL/2.0/.

// Synthetic convex rock obstacles: strict convexity, deterministic placement, slope seating, height_scan,
// rays.js hits, MuJoCo WASM collisions, Why-did-it-fall separation, and JS <-> Python kit parity.
//   node test/obstacles.mjs
//   PYTHON=python node test/obstacles.mjs   (also runs test/kit_obstacles.py in official MuJoCo)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ground, engine } from './walk.mjs';
import { load } from './robot.mjs';
import { SHAPES, placeObstacles, flattenObstacles, obstacleXML, obstacleHeight, obsKey, normalizeObstacles } from '../site/lib/obstacles.js';
import { height, surfaceHeight, stateAt, sceneXML } from '../site/lib/ground.js';
import { World, MODEL } from '../site/lib/rays.js';
import { Sim } from '../site/lib/sim.js';
import { TERMS } from '../site/lib/policy.js';
import { top, dress, PLAIN } from '../site/lib/stack.js';
import { Bench, Tape, judge, suspects } from '../site/lib/why.js';
import { kitFiles, body } from '../site/lib/package.js';
import { setLang } from '../site/lib/lang.js';

setLang('en');
let bad = 0;
const say = (ok, name, text = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name.padEnd(42), text); };

// 1. Strict convexity & normalization of all 8 embedded rock shapes
{
  let convexOk = true, detail = '';
  for (let si = 0; si < SHAPES.length; si++) {
    const { v, f, h } = SHAPES[si], nv = v.length / 3, nt = f.length / 3;
    let minZ = 1e9, maxZ = -1e9, maxR = 0;
    for (let i = 0; i < nv; i++) {
      minZ = Math.min(minZ, v[3 * i + 2]);
      maxZ = Math.max(maxZ, v[3 * i + 2]);
      maxR = Math.max(maxR, Math.hypot(v[3 * i], v[3 * i + 1]));
    }
    if (Math.abs(minZ) > 1e-4 || Math.abs(maxZ - h) > 1e-4 || maxR > 1.001) {
      convexOk = false; detail = `shape ${si} bounds minZ=${minZ} maxZ=${maxZ} maxR=${maxR}`; break;
    }
    for (let t = 0; t < nt; t++) {
      const a = 3 * f[3 * t], b = 3 * f[3 * t + 1], c = 3 * f[3 * t + 2];
      const e1 = [v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2]];
      const e2 = [v[c] - v[a], v[c + 1] - v[a + 1], v[c + 2] - v[a + 2]];
      const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const nl = Math.hypot(...n);
      if (nl < 1e-4) { convexOk = false; detail = `shape ${si} degenerate tri ${t}`; break; }
      const u = n.map(x => x / nl);
      for (let i = 0; i < nv; i++) {
        const d = (v[3 * i] - v[a]) * u[0] + (v[3 * i + 1] - v[a + 1]) * u[1] + (v[3 * i + 2] - v[a + 2]) * u[2];
        if (d > 2e-5) { convexOk = false; detail = `shape ${si} tri ${t} non-convex dot=${d}`; break; }
      }
      if (!convexOk) break;
    }
    if (!convexOk) break;
  }
  say(convexOk, 'all 8 rock shapes strictly convex', detail || `${SHAPES.length} shapes verified`);
}

// 2. Placement determinism & safety invariants across steep and flat grounds
const gRoad = ground('duong-nhua');
const gSlope = ground('doc-rung');
say(placeObstacles(gRoad, { preset: 'none', seed: 1 }).length === 0, 'preset none produces 0 rocks');
say(obsKey({ preset: 'none' }) === '' && obsKey({ preset: 'rockfall', seed: 7 }) === 'rockfall:7:0.50:1.00', 'obsKey canonical format');
say(!sceneXML(gRoad).includes('obs_'), 'default sceneXML has zero obstacle geoms');

const cfgCob = normalizeObstacles({ preset: 'cobbles', seed: 17, density: 0.6, scale: 1.0 });
const cfgRock = normalizeObstacles({ preset: 'rockfall', seed: 42, density: 0.65, scale: 1.15 });
const cob1 = placeObstacles(gRoad, cfgCob), cob2 = placeObstacles(gRoad, cfgCob), cobDiff = placeObstacles(gRoad, { ...cfgCob, seed: 18 });
say(cob1.length >= 10 && JSON.stringify(cob1) === JSON.stringify(cob2), 'placement deterministic for same seed', `${cob1.length} cobbles`);
say(JSON.stringify(cob1) !== JSON.stringify(cobDiff), 'different seeds give different layouts');

for (const [label, g, cfg] of [['duong-nhua rockfall', gRoad, cfgRock], ['doc-rung rockfall', gSlope, cfgRock], ['doc-rung cobbles', gSlope, cfgCob]]) {
  const rocks = placeObstacles(g, cfg);
  const sx0 = g.walk[0][1], sy0 = g.walk[0][2];
  let startClear = true, measuredOnly = true, noBoxOverlap = true, seatedOk = true;
  for (const rk of rocks) {
    if (Math.hypot(rk.x - sx0, rk.y - sy0) < 1.15) startClear = false;
    if (!stateAt(g, rk.x, rk.y)) measuredOnly = false;
    for (const b of g.boxes) {
      const ang = b[6] || 0, ca = Math.cos(ang), sa = Math.sin(ang), dx = rk.x - b[0], dy = rk.y - b[1];
      if (Math.abs(dx * ca + dy * sa) < b[2] + 0.01 && Math.abs(-dx * sa + dy * ca) < b[3] + 0.01) noBoxOverlap = false;
    }
    const gz = height(g, rk.x, rk.y);
    if (!(rk.top > gz + 0.015 && rk.z < gz + 0.05)) seatedOk = false;
  }
  say(rocks.length >= 8 && startClear && measuredOnly && noBoxOverlap && seatedOk, `invariants on ${label}`, `${rocks.length} rocks, start=${startClear}, seen=${measuredOnly}, box=${noBoxOverlap}, seat=${seatedOk}`);
}

// 3. surfaceHeight, obstacleHeight, stack.top & policy.height_scan
const gWithRocks = { ...gRoad, obstacles: placeObstacles(gRoad, cfgRock) };
{
  const rk = gWithRocks.obstacles[0];
  const bare = height(gWithRocks, rk.x, rk.y);
  const surf = surfaceHeight(gWithRocks, rk.x, rk.y);
  const stTop = top(gWithRocks, rk.x, rk.y);
  const farBare = height(gWithRocks, gRoad.walk[0][1], gRoad.walk[0][2]);
  const farSurf = surfaceHeight(gWithRocks, gRoad.walk[0][1], gRoad.walk[0][2]);
  say(surf > bare + 0.02 && Math.abs(surf - stTop) < 1e-9, 'surfaceHeight & stack.top see rock tops', `bare=${bare.toFixed(3)} surf=${surf.toFixed(3)} top=${rk.top.toFixed(3)}`);
  say(Math.abs(farSurf - farBare) < 1e-9, 'surfaceHeight equals height away from rocks');
  const hs = TERMS.height_scan.get({ s: { p: [rk.x, rk.y, rk.top + 0.5], R: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, g: gWithRocks }, { x: [0], y: [0], offset: 0.5 });
  const hsBare = TERMS.height_scan.get({ s: { p: [rk.x, rk.y, rk.top + 0.5], R: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, g: gRoad }, { x: [0], y: [0], offset: 0.5 });
  say(hs[0] < hsBare[0] - 0.02, 'policy height_scan reflects rock elevation', `with=${hs[0].toFixed(3)} bare=${hsBare[0].toFixed(3)}`);
}

// 4. Browser rays.js hits every rock accurately without erasing real LiDAR points
const wRocks = new World(gWithRocks);
{
  let hits = 0, maxErr = 0;
  for (const rk of gWithRocks.obstacles.slice(0, 10)) {
    const oz = rk.top + 2.0;
    const t = wRocks.ray(rk.x, rk.y, oz, 0, 0, -1, 10);
    const expectedH = obstacleHeight(gWithRocks.obstacles, rk.x, rk.y, height(gWithRocks, rk.x, rk.y));
    const hitZ = oz - t;
    if (wRocks.kind === MODEL) hits++;
    maxErr = Math.max(maxErr, Math.abs(hitZ - expectedH));
  }
  const hiddenCount = wRocks.hide.reduce((a, b) => a + b, 0);
  say(hits === Math.min(10, gWithRocks.obstacles.length) && maxErr < 1e-3 && hiddenCount === 0, 'rays.js hits rocks & keeps LiDAR points', `hits=${hits}, err=${(maxErr * 1000).toFixed(3)}mm, hidden=${hiddenCount}`);
}

// 5. MuJoCo WASM 4.2 physical collision + Why-did-it-fall causal separation
const mj = await engine();
const go2 = load('site/robots/go2/go2.urdf');
{
  const sBare = new Sim(mj, gRoad, go2);
  const sObs = new Sim(mj, gWithRocks, go2);
  say(sObs.m.ngeom === sBare.m.ngeom + gWithRocks.obstacles.length, 'MuJoCo WASM adds exact obstacle geom count', `bare=${sBare.m.ngeom} with=${sObs.m.ngeom}`);
  sBare.free(); sObs.free();

  // Construct a targeted boulder right in front of Go2 along its heading on duong-nhua to verify real contact & Why-did-it-fall
  const s0 = new Sim(mj, gRoad, go2);
  const x0 = gRoad.walk[0][1], y0 = gRoad.walk[0][2];
  s0.place(x0, y0, null);
  const yaw = s0.at[2], cx = Math.cos(yaw), sy = Math.sin(yaw);
  const bx = x0 + 0.9 * cx, by = y0 + 0.9 * sy, bz = height(gRoad, bx, by);
  const wallRock = { id: 0, shape: 6, x: +bx.toFixed(4), y: +by.toFixed(4), z: +(bz - 0.08).toFixed(4), gz: +bz.toFixed(4), quat: [1, 0, 0, 0], sx: 0.42, sy: 0.42, sz: 0.42, r: 0.42, top: +(bz - 0.08 + 0.42 * SHAPES[6].h).toFixed(4), tone: [0.5, 0.5, 0.48], rgba: '0.5 0.5 0.48 1' };
  const gBlock = { ...gRoad, obstacles: [wallRock] };
  const s1 = new Sim(mj, gBlock, go2);
  s1.place(x0, y0, null);
  let hitRock = false;
  s0.cmd = [0.5, 0, 0]; s1.cmd = [0.5, 0, 0];
  for (let k = 0; k < 2000 && !s1.fallen; k++) {
    s0.step(); s1.step();
    const ncon = s1.d.ncon;
    if (ncon && !hitRock) {
      const C = s1.d.contact;
      for (let q = 0; q < ncon; q++) {
        const c = C.get(q), g1 = c.geom1, g2 = c.geom2; c.delete();
        if ((s1.m.geom_group[g1] === 2 && s1.m.geom_bodyid[g1] === 0) || (s1.m.geom_group[g2] === 2 && s1.m.geom_bodyid[g2] === 0)) { hitRock = true; break; }
      }
      C.delete?.();
    }
  }
  const d0 = Math.hypot(s0.d.qpos[0] - x0, s0.d.qpos[1] - y0);
  const d1 = Math.hypot(s1.d.qpos[0] - x0, s1.d.qpos[1] - y0);
  say(hitRock && d1 < d0 - 0.25, 'MuJoCo WASM physical collision stops robot', `contact=${hitRock}, bare=${d0.toFixed(2)}m, rock=${d1.toFixed(2)}m`);

  // Verify Why-did-it-fall suspects() & plan() separation
  const L = { guide: { kind: 'hand' }, others: { kind: 'hold' }, motors: { ...PLAIN } };
  const tape = new Tape(s1, L, null);
  say(!suspects({ tape, g: gRoad }).includes('obstacles'), 'suspects() omits obstacles when OFF');
  say(suspects({ tape, g: gBlock }).includes('obstacles'), 'suspects() includes obstacles when ON');
  const flatRocks = flattenObstacles(gBlock.obstacles);
  say(flatRocks.length === 1 && Math.abs((flatRocks[0].top - 0) - (wallRock.top - wallRock.gz)) < 1e-3, 'flattenObstacles keeps rock height over z=0');
  const B = new Bench({ mj, g: gBlock, rob: go2, an: s1.an, opt: {}, wet: null, soil: null, tape, mind: s => s.use(null), solid: true, plainer: null, end: { k: s1.k, qpos: Array.from(s1.d.qpos.subarray(0, 7 + s1.n)) } });
  say(B.plan('obstacles').moved && B.plan('obstacles').ground.obstacles.length === 0, 'Bench.plan(obstacles) strips only rocks');
  say(B.plan('shape').moved && B.plan('shape').ground.obstacles.length === 1, 'Bench.plan(shape) keeps rocks on even floor');
  say(B.plan('all').moved && B.plan('all').ground.obstacles.length === 0, 'Bench.plan(all) clears both slope and rocks');
  B.free(); s0.free(); s1.free();
}

// 6. Optional Python kit & official MuJoCo parity (PYTHON=... node test/obstacles.mjs)
if (process.env.PYTHON) {
  const dir = 'test/tmp/obs_kit';
  fs.rmSync(dir, { recursive: true, force: true });
  const asset = async p => new Uint8Array(fs.readFileSync(p.startsWith('kit/') ? p : path.join('site', p)));
  const files = await kitFiles(gRoad, {
    asset,
    trunk: await body(asset),
    surface: fs.readFileSync('site/data/duong-nhua.surface.gz'),
    dots: fs.readFileSync('site/data/duong-nhua.dots.gz'),
    licence: { 'GROUND.txt': 'test' },
    things: null,
  });
  for (const [k, v] of Object.entries(files)) {
    const out = path.join(dir, k);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, v);
  }
  const groundDir = path.join(dir, `real2dsim_${gRoad.id}`);
  const { z, state, scene, cls, known, boxes, n, ...info } = gRoad;
  fs.writeFileSync(path.join(groundDir, 'ground.json'), JSON.stringify(info));
  // Reference rays from JS World on rockfall layout
  const refRays = gWithRocks.obstacles.slice(0, 10).map(rk => {
    const oz = rk.top + 1.5;
    const t = wRocks.ray(rk.x, rk.y, oz, 0, 0, -1, 10);
    return { o: [rk.x, rk.y, oz], d: [0, 0, -1], t, kind: wRocks.kind, h: surfaceHeight(gWithRocks, rk.x, rk.y) };
  });
  const refFile = path.join(dir, 'js_ref.json');
  fs.writeFileSync(refFile, JSON.stringify({ cfgCob, cfgRock, cob: cob1, rock: gWithRocks.obstacles, rays: refRays }));
  try {
    const out = execFileSync(process.env.PYTHON, ['test/kit_obstacles.py', groundDir, refFile], { encoding: 'utf8' });
    console.log(out.trim().replace(/^/gm, '     '));
    say(true, 'Python kit & official MuJoCo parity', 'all Python checks passed');
  } catch (e) {
    say(false, 'Python kit & official MuJoCo parity', String(e.stdout || '') + String(e.stderr || e.message));
  }
} else {
  console.log('     Python parity skipped (set PYTHON=path/to/python to run test/kit_obstacles.py)');
}

console.log(bad ? `${bad} FAILED` : 'all obstacle checks passed');
process.exit(bad ? 1 : 0);
