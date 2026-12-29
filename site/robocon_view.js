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
// Drawing for the Robocon page: the same camera, light and robot as on the main page, with the field and the loose things as MuJoCo knows them.
import * as THREE from './vendor/three/three.module.min.js'; import { View } from './view.js';
const V = THREE.Vector3;
function solid(o) { // one shape of the physics model
  if (o.type === 6) return new THREE.BoxGeometry(2 * o.size[0], 2 * o.size[1], 2 * o.size[2]); if (o.type === 2) return new THREE.SphereGeometry(o.size[0], 32, 20); if (o.type === 4) return new THREE.SphereGeometry(1, 28, 18).scale(...o.size); if (o.type === 3) return new THREE.CapsuleGeometry(o.size[0], 2 * o.size[1], 8, 20).rotateX(Math.PI / 2); if (o.type === 5) return new THREE.CylinderGeometry(o.size[0], o.size[0], 2 * o.size[1], 40).rotateX(Math.PI / 2);
  if (o.type === 7) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(o.mesh.v, 3)); G.setIndex(new THREE.BufferAttribute(o.mesh.f, 1)); const flat = G.toNonIndexed(); flat.computeVertexNormals(); return flat; } return null;
}
export class Arena extends View {
  constructor(canvas) { super(canvas); this.ctl.maxDistance = 18; this.ctl.enablePan = true; this.scene.fog.near = 26; this.scene.fog.far = 70; this.lights(1.5, 2.3); this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.camera.far = 14; this.sun.shadow.normalBias = .01; }
  /** The robot stands below the middle, because the field lies ahead of it. */
  fit() { super.fit(); const b = this.r.domElement.parentElement, w = b.clientWidth, h = b.clientHeight; if (!w || !h) return; if (w >= 900 || w > h) this.cam.setViewOffset(w, h, 0, -.14 * h, w, h); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); }
  /** Everything but the robot. Parts of the same colour and shape share their material. */
  field(shapes) {
    this.drop(this.room); const R = this.room = new THREE.Group(), looks = new Map(), of = new Map(); this.moving = of; for (const o of shapes) { const G = solid(o); if (!G) continue; const key = o.rgba.map(v => v.toFixed(3)).join(), paint = o.body === 0 && 2 * Math.min(...o.size.slice(0, 3)) < .004, look = `${key}${paint ? 'p' : ''}`; let M = looks.get(look); if (!M) { M = new THREE.MeshLambertMaterial({ color: new THREE.Color().setRGB(o.rgba[0], o.rgba[1], o.rgba[2], THREE.SRGBColorSpace), transparent: o.rgba[3] < 1, opacity: o.rgba[3] }); if (paint) Object.assign(M, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); looks.set(look, M); }
      const m = new THREE.Mesh(G, M); m.position.set(...o.p); if (paint && o.size[0] * o.size[1] < .1) m.position.z += .0015; /* a small mark lies on a large one */ m.quaternion.set(o.q[1], o.q[2], o.q[3], o.q[0]); m.castShadow = !paint; m.receiveShadow = true; if (o.body) { let g = of.get(o.body); if (!g) { g = new THREE.Group(); of.set(o.body, g); R.add(g); } if (o.type === 6 && o.size[0] > .05) { const E = new THREE.LineSegments(new THREE.EdgesGeometry(G), this.edge ||= new THREE.LineBasicMaterial({ color: 0x17281f, transparent: true, opacity: .45 })); m.add(E); } g.add(m); } else { m.updateMatrix(); m.matrixAutoUpdate = false; R.add(m); } }
    this.scene.add(R); this.fresh = true;
  }
  place(L) { if (!this.moving) return; for (let i = 0; i < L.length; i += 8) { const g = this.moving.get(L[i]); if (g) { g.position.set(L[i + 1], L[i + 2], L[i + 3]); g.quaternion.set(L[i + 5], L[i + 6], L[i + 7], L[i + 4]); } } }
  /** Blocks the referee took out of the game turn grey. */
  dead(list) { for (const b of list) { const g = this.moving?.get(b); if (!g || g.userData.dead) continue; g.userData.dead = true; g.traverse(m => { if (m.isMesh) m.material = this.grey ||= new THREE.MeshLambertMaterial({ color: 0x9aa19d }); }); } }
  behind(a, yaw) { this.fresh = false; const t = yaw + .36, L = 3.3; this.ctl.target.copy(a); this.ctl.target.z += .3; this.cam.position.set(a.x - L * Math.cos(t), a.y - L * Math.sin(t), a.z + 1.45); }
  follow(a, yaw) { super.follow(a, yaw); this.sun.position.set(a.x - 3, a.y - 2.4, a.z + 7); const C = this.sun.shadow.camera; if (C.right !== 3) { C.left = C.bottom = -3; C.right = C.top = 3; C.updateProjectionMatrix(); } }
  /** The whole field from above the start side. */
  above(side = 1) { this.fresh = false; this.still = this.at.clone(); const w = this.r.domElement.parentElement, up = w.clientHeight > w.clientWidth, far = up ? 1.5 : 1.04, y = up ? -.7 : -2.3; this.ctl.target.set(side * .3, y, 0); this.cam.position.set(side * (.3 + 5 * far), y - 10.4 * far, 9.8 * far); }
}
