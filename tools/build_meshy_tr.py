#!/usr/bin/env python3
# Copyright (c) 2026 Phan Tran Anh Quan (Jokejoker-designer)
# SPDX-License-Identifier: Apache-2.0
"""
Builds the ABU Robocon 2027 compliant custom PBR URDF (`site/robots/robocon_tr_meshy/`)
from the four remeshed Meshy GLB parts (chassis, mecanum wheel, lift mast, gripper finger).

Each GLB's vertex positions, normals, and tangents are pre-rotated (det = +1) and scaled
into exact URDF meter coordinates, and its 4K PNG PBR textures are resized and JPEG-compressed
to keep the entire 4-part PBR robot well under 1.5 MB for instant web loading.
"""
import io
import json
import math
import os
import struct
import sys
import numpy as np
from PIL import Image

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT_DIR = os.path.join(REPO_ROOT, "site", "robots", "robocon_tr_meshy")
MESH_DIR = os.path.join(OUT_DIR, "meshes")


def read_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF" and version == 2, f"Not a glTF 2.0 GLB: {path}"
    jlen, jtype = struct.unpack_from("<I4s", data, 12)
    assert jtype == b"JSON"
    gltf = json.loads(data[20 : 20 + jlen].decode("utf-8"))
    bin_off = 20 + jlen
    blen, btype = struct.unpack_from("<I4s", data, bin_off)
    assert btype == b"BIN\x00"
    bin_data = bytearray(data[bin_off + 8 : bin_off + 8 + blen])
    return gltf, bin_data


def write_glb(path, gltf, bin_data):
    while len(bin_data) % 4 != 0:
        bin_data.append(0)
    gltf["buffers"] = [{"byteLength": len(bin_data)}]
    jbytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(jbytes) % 4 != 0:
        jbytes += b" "
    total = 12 + 8 + len(jbytes) + 8 + len(bin_data)
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(jbytes), b"JSON"))
        f.write(jbytes)
        f.write(struct.pack("<I4s", len(bin_data), b"BIN\x00"))
        f.write(bin_data)


def accessor_array(gltf, bin_data, acc_idx):
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    comp_map = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
    cnt_map = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    dtype = comp_map[acc["componentType"]]
    cols = cnt_map[acc["type"]]
    n = acc["count"]
    arr = np.frombuffer(bin_data, dtype=dtype, count=n * cols, offset=off).reshape(n, cols).copy()
    return arr, off


def process_glb(src_path, dst_path, rot3, scale, align_fn, tex_sizes, metallic_fac=0.26, rough_fac=0.68):
    gltf, bin_data = read_glb(src_path)
    R = np.asarray(rot3, dtype=np.float64)
    assert abs(np.linalg.det(R) - 1.0) < 1e-6, "Rotation must be right-handed (det=+1)"

    # Transform all primitives (POSITION, NORMAL, TANGENT)
    pos_all = []
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            attrs = prim["attributes"]
            pos, _ = accessor_array(gltf, bin_data, attrs["POSITION"])
            pos_t = (pos @ R.T) * scale
            pos_all.append(pos_t)
    cat = np.vstack(pos_all)
    bmin, bmax = cat.min(axis=0), cat.max(axis=0)
    shift = np.asarray(align_fn(bmin, bmax), dtype=np.float64)

    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            attrs = prim["attributes"]
            # POSITION
            p_idx = attrs["POSITION"]
            pos, p_off = accessor_array(gltf, bin_data, p_idx)
            pos_new = ((pos @ R.T) * scale + shift).astype(np.float32)
            bin_data[p_off : p_off + pos_new.nbytes] = pos_new.tobytes()
            gltf["accessors"][p_idx]["min"] = [float(v) for v in pos_new.min(axis=0)]
            gltf["accessors"][p_idx]["max"] = [float(v) for v in pos_new.max(axis=0)]
            # NORMAL
            if "NORMAL" in attrs:
                n_idx = attrs["NORMAL"]
                nrm, n_off = accessor_array(gltf, bin_data, n_idx)
                nrm_new = (nrm @ R.T).astype(np.float64)
                lens = np.linalg.norm(nrm_new, axis=1, keepdims=True)
                nrm_new = np.divide(nrm_new, np.maximum(lens, 1e-8)).astype(np.float32)
                bin_data[n_off : n_off + nrm_new.nbytes] = nrm_new.tobytes()
                gltf["accessors"][n_idx].pop("min", None)
                gltf["accessors"][n_idx].pop("max", None)
            # TANGENT (vec4: xyz rotated, w handedness preserved)
            if "TANGENT" in attrs:
                t_idx = attrs["TANGENT"]
                tan, t_off = accessor_array(gltf, bin_data, t_idx)
                txyz = (tan[:, :3] @ R.T).astype(np.float64)
                lens = np.linalg.norm(txyz, axis=1, keepdims=True)
                txyz = np.divide(txyz, np.maximum(lens, 1e-8))
                tan_new = np.concatenate([txyz, tan[:, 3:4]], axis=1).astype(np.float32)
                bin_data[t_off : t_off + tan_new.nbytes] = tan_new.tobytes()

    # Tune PBR factors for hemisphere + directional light without IBL environment map
    for mat in gltf.get("materials", []):
        pbr = mat.setdefault("pbrMetallicRoughness", {})
        pbr["metallicFactor"] = metallic_fac
        pbr["roughnessFactor"] = rough_fac

    # Rebuild BIN buffer cleanly while resizing & JPEG-compressing embedded textures
    img_bvs = {img["bufferView"]: idx for idx, img in enumerate(gltf.get("images", [])) if "bufferView" in img}
    new_bin = bytearray()
    for bv_idx, bv in enumerate(gltf.get("bufferViews", [])):
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        off = bv.get("byteOffset", 0)
        blen = bv["byteLength"]
        raw = bytes(bin_data[off : off + blen])
        if bv_idx in img_bvs:
            img_idx = img_bvs[bv_idx]
            sz, qual = tex_sizes.get(img_idx, (512, 82))
            im = Image.open(io.BytesIO(raw)).convert("RGB")
            if im.size[0] > sz or im.size[1] > sz:
                im = im.resize((sz, sz), Image.Resampling.LANCZOS)
            out_io = io.BytesIO()
            im.save(out_io, format="JPEG", quality=qual, optimize=True)
            raw = out_io.getvalue()
            gltf["images"][img_idx]["mimeType"] = "image/jpeg"
        bv["byteOffset"] = len(new_bin)
        bv["byteLength"] = len(raw)
        new_bin.extend(raw)

    write_glb(dst_path, gltf, new_bin)
    fmin = bmin + shift
    fmax = bmax + shift
    return os.path.getsize(dst_path), fmin.tolist(), fmax.tolist()


def build_urdf():
    return """<?xml version="1.0"?>
<!-- ABU Robocon 2027 Transporter (TR) built with custom Meshy PBR hardware meshes (chassis, Mecanum wheels, GT2 lift mast, CNC gripper fingers). Fits Rule 11.5 (<=700 mm start box), Rule 11.6 (<=1400x1000x1200 mm stretched), and Rule 11.8 (<=60 kg combined). -->
<robot name="robocon_tr_meshy">
  <material name="alu"><color rgba="0.78 0.80 0.82 1"/></material>
  <material name="dark"><color rgba="0.18 0.20 0.22 1"/></material>
  <material name="tyre"><color rgba="0.13 0.14 0.15 1"/></material>
  <material name="pad"><color rgba="0.28 0.30 0.32 1"/></material>

  <link name="base_link">
    <inertial>
      <origin xyz="-0.045 0 0.115"/>
      <mass value="15.5"/>
      <inertia ixx="0.273" iyy="0.273" izz="0.495" ixy="0" ixz="0" iyz="0"/>
    </inertial>
    <visual>
      <origin xyz="0 0 0.115"/>
      <geometry><box size="0.438 0.438 0.140"/></geometry>
      <material name="alu"/>
    </visual>
    <collision>
      <origin xyz="0 0 0.115"/>
      <geometry><box size="0.438 0.438 0.140"/></geometry>
    </collision>
  </link>

  <link name="front_left_wheel">
    <inertial>
      <mass value="1.0"/>
      <inertia ixx="0.0013" iyy="0.0021" izz="0.0013" ixy="0" ixz="0" iyz="0"/>
    </inertial>
    <visual>
      <origin rpy="1.5707963 0 0"/>
      <geometry><cylinder radius="0.065" length="0.055"/></geometry>
      <material name="tyre"/>
    </visual>
    <collision>
      <origin rpy="1.5707963 0 0"/>
      <geometry><cylinder radius="0.065" length="0.055"/></geometry>
    </collision>
  </link>
  <joint name="front_left_wheel_joint" type="continuous">
    <parent link="base_link"/>
    <child link="front_left_wheel"/>
    <origin xyz="0.165 0.252 0.065"/>
    <axis xyz="0 1 0"/>
    <limit effort="18" velocity="32"/>
  </joint>

  <link name="front_right_wheel">
    <inertial>
      <mass value="1.0"/>
      <inertia ixx="0.0013" iyy="0.0021" izz="0.0013" ixy="0" ixz="0" iyz="0"/>
    </inertial>
    <visual>
      <origin rpy="1.5707963 0 0"/>
      <geometry><cylinder radius="0.065" length="0.055"/></geometry>
      <material name="tyre"/>
    </visual>
    <collision>
      <origin rpy="1.5707963 0 0"/>
      <geometry><cylinder radius="0.065" length="0.055"/></geometry>
    </collision>
  </link>
  <joint name="front_right_wheel_joint" type="continuous">
    <parent link="base_link"/>
    <child link="front_right_wheel"/>
    <origin xyz="0.165 -0.252 0.065"/>
    <axis xyz="0 1 0"/>
    <limit effort="18" velocity="32"/>
  </joint>

  <link name="back_left_wheel">
    <inertial>
      <mass value="1.0"/>
      <inertia ixx="0.0013" iyy="0.0021" izz="0.0013" ixy="0" ixz="0" iyz="0"/>
    </inertial>
    <visual>
      <origin rpy="1.5707963 0 0"/>
      <geometry><cylinder radius="0.065" length="0.055"/></geometry>
      <material name="tyre"/>
    </visual>
    <collision>
      <origin rpy="1.5707963 0 0"/>
      <geometry><cylinder radius="0.065" length="0.055"/></geometry>
    </collision>
  </link>
  <joint name="back_left_wheel_joint" type="continuous">
    <parent link="base_link"/>
    <child link="back_left_wheel"/>
    <origin xyz="-0.165 0.252 0.065"/>
    <axis xyz="0 1 0"/>
    <limit effort="18" velocity="32"/>
  </joint>

  <link name="back_right_wheel">
    <inertial>
      <mass value="1.0"/>
      <inertia ixx="0.0013" iyy="0.0021" izz="0.0013" ixy="0" ixz="0" iyz="0"/>
    </inertial>
    <visual>
      <origin rpy="1.5707963 0 0"/>
      <geometry><cylinder radius="0.065" length="0.055"/></geometry>
      <material name="tyre"/>
    </visual>
    <collision>
      <origin rpy="1.5707963 0 0"/>
      <geometry><cylinder radius="0.065" length="0.055"/></geometry>
    </collision>
  </link>
  <joint name="back_right_wheel_joint" type="continuous">
    <parent link="base_link"/>
    <child link="back_right_wheel"/>
    <origin xyz="-0.165 -0.252 0.065"/>
    <axis xyz="0 1 0"/>
    <limit effort="18" velocity="32"/>
  </joint>

  <link name="mast">
    <inertial>
      <origin xyz="0 0 0.310"/>
      <mass value="2.0"/>
      <inertia ixx="0.070" iyy="0.065" izz="0.008" ixy="0" ixz="0" iyz="0"/>
    </inertial>
    <visual>
      <origin xyz="0 0 0.310"/>
      <geometry><box size="0.050 0.196 0.620"/></geometry>
      <material name="alu"/>
    </visual>
    <collision>
      <origin xyz="0 0 0.310"/>
      <geometry><box size="0.050 0.196 0.620"/></geometry>
    </collision>
  </link>
  <joint name="mast_joint" type="fixed">
    <parent link="base_link"/>
    <child link="mast"/>
    <origin xyz="0.205 0 0.060"/>
  </joint>

  <link name="carriage">
    <inertial>
      <origin xyz="0 0 0"/>
      <mass value="1.2"/>
      <inertia ixx="0.022" iyy="0.001" izz="0.022" ixy="0" ixz="0" iyz="0"/>
    </inertial>
    <visual>
      <origin xyz="0 0 0"/>
      <geometry><box size="0.028 0.456 0.044"/></geometry>
      <material name="dark"/>
    </visual>
    <collision>
      <origin xyz="0 0 0"/>
      <geometry><box size="0.028 0.456 0.044"/></geometry>
    </collision>
  </link>
  <joint name="lift" type="prismatic">
    <parent link="base_link"/>
    <child link="carriage"/>
    <origin xyz="0.256 0 0.105"/>
    <axis xyz="0 0 1"/>
    <limit lower="0" upper="0.48" effort="260" velocity="0.55"/>
  </joint>

  <link name="left_finger">
    <inertial>
      <origin xyz="0.095 0.025 0"/>
      <mass value="0.4"/>
      <inertia ixx="0.0005" iyy="0.0016" izz="0.0016" ixy="0" ixz="0" iyz="0"/>
    </inertial>
    <visual>
      <origin xyz="0.098 0.011 0"/>
      <geometry><box size="0.196 0.022 0.048"/></geometry>
      <material name="pad"/>
    </visual>
    <collision>
      <origin xyz="0.098 0.011 0"/>
      <geometry><box size="0.196 0.022 0.056"/></geometry>
    </collision>
  </link>
  <joint name="grip_left" type="prismatic">
    <parent link="carriage"/>
    <child link="left_finger"/>
    <origin xyz="0.012 0.195 0"/>
    <axis xyz="0 -1 0"/>
    <limit lower="0" upper="0.145" effort="32" velocity="0.22"/>
  </joint>

  <link name="right_finger">
    <inertial>
      <origin xyz="0.095 -0.025 0"/>
      <mass value="0.4"/>
      <inertia ixx="0.0005" iyy="0.0016" izz="0.0016" ixy="0" ixz="0" iyz="0"/>
    </inertial>
    <visual>
      <origin xyz="0.098 -0.011 0"/>
      <geometry><box size="0.196 0.022 0.048"/></geometry>
      <material name="pad"/>
    </visual>
    <collision>
      <origin xyz="0.098 -0.011 0"/>
      <geometry><box size="0.196 0.022 0.056"/></geometry>
    </collision>
  </link>
  <joint name="grip_right" type="prismatic">
    <parent link="carriage"/>
    <child link="right_finger"/>
    <origin xyz="0.012 -0.195 0"/>
    <axis xyz="0 1 0"/>
    <limit lower="0" upper="0.145" effort="32" velocity="0.22"/>
    <mimic joint="grip_left"/>
  </joint>
</robot>
"""


def main():
    if len(sys.argv) < 2:
        sys.exit("python tools/build_meshy_tr.py <folder with the four GLB files>")
    src_dir = sys.argv[1]
    os.makedirs(MESH_DIR, exist_ok=True)

    # 1. Chassis: glTF (gx, gy, gz) -> URDF (ux=gx, uy=-gz, uz=gy), bottom at z=0.045
    sz_ch, ch_min, ch_max = process_glb(
        os.path.join(src_dir, "chassis.glb"),
        os.path.join(MESH_DIR, "chassis.glb"),
        rot3=[[1, 0, 0], [0, 0, -1], [0, 1, 0]],
        scale=0.230,
        align_fn=lambda lo, hi: [-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, 0.045 - lo[2]],
        tex_sizes={0: (768, 84), 1: (512, 82), 2: (512, 80)},
        metallic_fac=0.24,
        rough_fac=0.68,
    )

    # 2. Mecanum wheel: glTF (gx, gy, gz) -> URDF (ux=gx, uy=-gz, uz=gy), axle along Y, Ø 130 mm centered at origin
    sz_wh, wh_min, wh_max = process_glb(
        os.path.join(src_dir, "wheel.glb"),
        os.path.join(MESH_DIR, "wheel.glb"),
        rot3=[[1, 0, 0], [0, 0, -1], [0, 1, 0]],
        scale=0.130 / 1.894,
        align_fn=lambda lo, hi: [-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -(lo[2] + hi[2]) / 2],
        tex_sizes={0: (512, 84), 1: (384, 80), 2: (384, 78)},
        metallic_fac=0.28,
        rough_fac=0.64,
    )

    # 3. Lift mast: glTF (gx, gy, gz) -> URDF (ux=gz, uy=gx, uz=gy), belt facing +X, stepper -X, bottom at z=0, height 0.620 m
    sz_ms, ms_min, ms_max = process_glb(
        os.path.join(src_dir, "mast.glb"),
        os.path.join(MESH_DIR, "mast.glb"),
        rot3=[[0, 0, 1], [1, 0, 0], [0, 1, 0]],
        scale=0.620 / 1.903,
        align_fn=lambda lo, hi: [-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]],
        tex_sizes={0: (512, 84), 1: (384, 80), 2: (384, 78)},
        metallic_fac=0.26,
        rough_fac=0.66,
    )

    # 4. Left gripper finger: glTF (gx, gy, gz) -> URDF (ux=gy, uy=-gx, uz=gz), base at x=0, tip at x=+0.200, inner rubber pad at y=0
    sz_fg, fg_min, fg_max = process_glb(
        os.path.join(src_dir, "finger.glb"),
        os.path.join(MESH_DIR, "finger.glb"),
        rot3=[[0, 1, 0], [-1, 0, 0], [0, 0, 1]],
        scale=0.200 / 1.904,
        align_fn=lambda lo, hi: [-lo[0], -lo[1], -(lo[2] + hi[2]) / 2],
        tex_sizes={0: (512, 84), 1: (384, 80), 2: (384, 78)},
        metallic_fac=0.24,
        rough_fac=0.68,
    )

    with open(os.path.join(OUT_DIR, "robot.urdf"), "w", encoding="utf-8", newline="\n") as f:
        f.write(build_urdf())

    setup = {
        "top": [1.5, 0, 2.5],
        "visuals": {
            "base_link": {"glb": "meshes/chassis.glb"},
            "front_left_wheel": {"glb": "meshes/wheel.glb"},
            "front_right_wheel": {"glb": "meshes/wheel.glb", "rpy": [0, 0, round(math.pi, 6)]},
            "back_left_wheel": {"glb": "meshes/wheel.glb", "rpy": [0, 0, round(math.pi, 6)]},
            "back_right_wheel": {"glb": "meshes/wheel.glb"},
            "mast": {"glb": "meshes/mast.glb"},
            "left_finger": {"glb": "meshes/finger.glb"},
            "right_finger": {"glb": "meshes/finger.glb", "rpy": [round(math.pi, 6), 0, 0]},
        },
    }
    with open(os.path.join(OUT_DIR, "setup.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(setup, f, indent=2)
        f.write("\n")

    with open(os.path.join(OUT_DIR, "LICENSE"), "w", encoding="utf-8", newline="\n") as f:
        f.write(
            "Robocon TR Meshy Custom Model (site/robots/robocon_tr_meshy/)\n"
            "Copyright (c) 2026 Phan Tran Anh Quan (Real2Sim3D), 3D visual meshes generated with Meshy.\n"
            "Visual meshes (meshes/*.glb): Creative Commons Attribution 4.0 International (CC BY 4.0).\n"
            "URDF assembly and setup (robot.urdf, setup.json): Apache License, Version 2.0 (Apache-2.0).\n"
        )

    total_kb = (sz_ch + sz_wh + sz_ms + sz_fg) / 1024
    print(f"chassis.glb: {sz_ch/1024:.1f} KB  bounds={np.round(ch_min,3).tolist()} -> {np.round(ch_max,3).tolist()}")
    print(f"wheel.glb:   {sz_wh/1024:.1f} KB  bounds={np.round(wh_min,3).tolist()} -> {np.round(wh_max,3).tolist()}")
    print(f"mast.glb:    {sz_ms/1024:.1f} KB  bounds={np.round(ms_min,3).tolist()} -> {np.round(ms_max,3).tolist()}")
    print(f"finger.glb:  {sz_fg/1024:.1f} KB  bounds={np.round(fg_min,3).tolist()} -> {np.round(fg_max,3).tolist()}")
    print(f"TOTAL GLBs:  {total_kb:.1f} KB ({total_kb/1024:.2f} MB)")


if __name__ == "__main__":
    main()
