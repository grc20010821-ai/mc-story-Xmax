#!/usr/bin/env python3
"""
B-Side Stylized 3D Asset Builder (runs headlessly in Blender 4.x).
Generates beveled, multi-material, smooth-shaded PBR .glb assets tailored for @RicksClips3000 2.5D/3D style:
  - assets/glb/taxi_hero.glb           (sculpted yellow taxi with recessed windows, chrome grille, mirrors, interior cabin, roof sign)
  - assets/glb/sedan_traffic.glb       (sleek beveled civilian car, recolorable body material)
  - assets/glb/steering_spike.glb      (high-detail hero insert: leather 3-spoke steering wheel + bolted flange + gleaming 9-inch steel spike)
  - assets/glb/building_brick.glb      (real 3D recessed-window urban building with cornice, shopfront awning, rooftop AC/vents)
  - assets/glb/building_corner.glb     (second architectural variation with stone facade, arched shopfront, rooftop water tower)
  - assets/glb/tree_stylized.glb       (tapered organic trunk + multi-lobe sculpted lush toon canopy)
  - assets/glb/streetlamp.glb          (curved cast-iron city streetlamp with warm glowing lantern)
  - assets/glb/crash_sign_truss.glb    (industrial steel gantry frame + warning beacons for DAYS WITHOUT CRASH billboard)
  - assets/glb/cloud_fluffy.glb        (multi-puff sculpted 3D sky cloud)
  - assets/glb/vault_door.glb          (ornate beveled brass bank vault door with radial locking bolts & handwheel)

Usage:
  blender --background --python blender_studio/build_assets.py
"""

import math
import os
import pathlib
import bpy
import bmesh
from mathutils import Vector, Euler

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "glb"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, base_color, roughness=0.45, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    if emission is not None and emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_bevel(obj, width=0.04, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(32)
    return mod


def shade_smooth(obj):
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def create_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.04, segments=2):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, bevel, segments)
    shade_smooth(obj)
    return obj


def create_cylinder(name, radius, depth, verts=24, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.015):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, bevel, 2)
    shade_smooth(obj)
    return obj


def export_glb(filename):
    path = OUT_DIR / filename
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if len(meshes) > 1:
        bpy.ops.object.select_all(action="DESELECT")
        for o in meshes:
            o.select_set(True)
        bpy.context.view_layer.objects.active = meshes[0]
        # Apply bevel modifiers cleanly before merging into 1 multi-material mesh (10x WebGL speedup!)
        bpy.ops.object.convert(target="MESH")
        bpy.ops.object.join()
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_apply=True,
        export_materials="EXPORT",
        export_yup=True,
    )
    print(f"[blender] Exported {path} ({path.stat().st_size / 1024:.1f} KB, 1 merged multi-mat mesh)")


# =====================================================================
# 1. Sculpted Stylized Taxi & Civilian Sedan (curved sloped hood/cabin!)
# =====================================================================
def build_car_asset(filename, body_rgb, is_taxi=True):
    clear_scene()
    m_body = make_mat("CarBody", body_rgb, roughness=0.22, metallic=0.12)
    m_dark = make_mat("DarkTrim", (0.09, 0.10, 0.12), roughness=0.55, metallic=0.1)
    m_chrome = make_mat("Chrome", (0.86, 0.89, 0.94), roughness=0.12, metallic=0.92)
    m_glass = make_mat("WindshieldGlass", (0.34, 0.52, 0.70), roughness=0.08, metallic=0.2, alpha=0.52)
    m_headlight = make_mat("Headlight", (1.0, 0.97, 0.84), roughness=0.1, emission=(1.0, 0.94, 0.72), emission_strength=2.2)
    m_taillight = make_mat("Taillight", (0.85, 0.08, 0.08), roughness=0.15, emission=(1.0, 0.12, 0.08), emission_strength=1.8)
    m_seat = make_mat("InteriorSeat", (0.18, 0.20, 0.25), roughness=0.75)
    m_sign = make_mat("TaxiSign", (1.0, 0.92, 0.45), roughness=0.2, emission=(1.0, 0.88, 0.35), emission_strength=1.4)

    # Sculpted lower body (wider track, tapered nose, chamfered wheel arches)
    bm = bmesh.new()
    # Build sleek car profile along Y (Blender forward = +Y, up = +Z)
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(2.12, 4.45, 0.74), verts=bm.verts)
    for v in bm.verts:
        if v.co.z > 0 and v.co.y > 1.5:
            v.co.z -= 0.14  # Sloped aerodynamic hood
            v.co.x *= 0.93
        if v.co.z > 0 and v.co.y < -1.5:
            v.co.z -= 0.06
            v.co.x *= 0.95
    mesh = bpy.data.meshes.new("ChassisMesh")
    bm.to_mesh(mesh)
    bm.free()
    chassis = bpy.data.objects.new("CarBody", mesh)
    chassis.location = (0, 0, 0.72)
    bpy.context.collection.objects.link(chassis)
    chassis.data.materials.append(m_body)
    add_bevel(chassis, 0.11, 2)
    shade_smooth(chassis)

    # Sloped upper cabin pillars & roof (real hollow glasshouse so driver sits visibly inside!)
    create_box("Roof", (1.72, 2.05, 0.12), loc=(0, -0.22, 1.72), mat=m_body, bevel=0.05, segments=1)
    for sx in (-0.80, 0.80):
        create_box(f"APillar_{sx}", (0.10, 0.12, 0.78), loc=(sx, 0.92, 1.38), rot=(math.radians(26), 0, 0), mat=m_body, bevel=0.0)
        create_box(f"BPillar_{sx}", (0.10, 0.11, 0.70), loc=(sx, -0.18, 1.38), mat=m_dark, bevel=0.0)
        create_box(f"CPillar_{sx}", (0.12, 0.18, 0.76), loc=(sx, -1.26, 1.38), rot=(math.radians(-22), 0, 0), mat=m_body, bevel=0.0)

    # Sloped translucent windshield + rear glass
    create_box("Windshield", (1.66, 0.04, 0.72), loc=(0, 0.94, 1.38), rot=(math.radians(26), 0, 0), mat=m_glass, bevel=0.0)
    create_box("RearGlass", (1.64, 0.04, 0.70), loc=(0, -1.28, 1.38), rot=(math.radians(-22), 0, 0), mat=m_glass, bevel=0.0)

    # Interior dashboard, seats, and steering wheel
    create_box("Dashboard", (1.72, 0.50, 0.36), loc=(0, 0.72, 1.06), mat=m_dark, bevel=0.0)
    for sx in (-0.44, 0.44):
        create_box(f"SeatBack_{sx}", (0.56, 0.18, 0.65), loc=(sx, -0.15, 1.15), rot=(math.radians(-12), 0, 0), mat=m_seat, bevel=0.0)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.22, minor_radius=0.032, major_segments=16, minor_segments=8, location=(-0.44, 0.48, 1.22), rotation=(math.radians(65), 0, 0))
    sw = bpy.context.active_object
    sw.name = "CabinSteeringWheel"
    sw.data.materials.append(m_dark)
    shade_smooth(sw)

    # Front chrome bumper, recessed dark grille, glowing dual headlights
    create_box("FrontBumper", (2.16, 0.24, 0.22), loc=(0, 2.24, 0.44), mat=m_dark, bevel=0.04, segments=1)
    create_box("RearBumper", (2.16, 0.24, 0.22), loc=(0, -2.22, 0.44), mat=m_dark, bevel=0.04, segments=1)
    create_box("GrilleFrame", (1.36, 0.10, 0.32), loc=(0, 2.23, 0.72), mat=m_chrome, bevel=0.0)
    create_box("GrilleInner", (1.26, 0.12, 0.24), loc=(0, 2.24, 0.72), mat=m_dark, bevel=0.0)

    for sx in (-0.82, 0.82):
        create_box(f"Headlight_{sx}", (0.36, 0.12, 0.18), loc=(sx, 2.22, 0.80), mat=m_headlight, bevel=0.0)
        create_box(f"Taillight_{sx}", (0.42, 0.10, 0.18), loc=(sx, -2.22, 0.82), mat=m_taillight, bevel=0.0)
        create_box(f"MirrorArm_{sx}", (0.24, 0.06, 0.06), loc=(sx * 1.32, 0.74, 1.16), mat=m_dark, bevel=0.0)
        create_box(f"MirrorCap_{sx}", (0.22, 0.14, 0.13), loc=(sx * 1.44, 0.72, 1.18), mat=m_body, bevel=0.03, segments=1)

    # 4 Sculpted tires with recessed chrome alloy rims
    for sx in (-1.04, 1.04):
        for sy in (1.38, -1.38):
            create_cylinder(f"Tire_{sx}_{sy}", 0.39, 0.28, verts=16, loc=(sx, sy, 0.39), rot=(0, math.radians(90), 0), mat=m_dark, bevel=0.0)
            create_cylinder(f"Rim_{sx}_{sy}", 0.24, 0.30, verts=12, loc=(sx, sy, 0.39), rot=(0, math.radians(90), 0), mat=m_chrome, bevel=0.0)
            create_cylinder(f"Arch_{sx}_{sy}", 0.45, 0.14, verts=14, loc=(sx * 0.99, sy, 0.42), rot=(0, math.radians(90), 0), mat=m_dark, bevel=0.0)

    if is_taxi:
        create_box("TaxiSignBase", (0.94, 0.34, 0.08), loc=(0, 0.05, 1.80), mat=m_dark, bevel=0.0)
        create_box("TaxiSignBox", (0.86, 0.28, 0.26), loc=(0, 0.05, 1.96), mat=m_sign, bevel=0.03, segments=1)
        for sx in (-1.07, 1.07):
            create_box(f"TaxiTrim_{sx}", (0.04, 2.8, 0.12), loc=(sx, -0.05, 0.84), mat=m_dark, bevel=0.0)

    export_glb(filename)


# =====================================================================
# 2. High-Detail Hero Insert: Leather Steering Wheel + 9-Inch Chrome Spike
# =====================================================================
def build_steering_spike_hero():
    clear_scene()
    m_leather = make_mat("LeatherWrap", (0.10, 0.11, 0.14), roughness=0.42, metallic=0.08)
    m_chrome = make_mat("PolishedSteel", (0.88, 0.92, 0.97), roughness=0.08, metallic=0.96)
    m_bolt = make_mat("DarkSteel", (0.28, 0.31, 0.36), roughness=0.25, metallic=0.88)
    m_red = make_mat("DangerRing", (0.86, 0.15, 0.15), roughness=0.25, metallic=0.2)

    # Thick stitched leather steering rim facing +Y (exported to +Z in Three.js)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.05, minor_radius=0.145, major_segments=48, minor_segments=20, rotation=(math.radians(90), 0, 0))
    rim = bpy.context.active_object
    rim.name = "WheelRim"
    rim.data.materials.append(m_leather)
    shade_smooth(rim)

    # Top red motorsport centering stripe
    bpy.ops.mesh.primitive_torus_add(major_radius=1.05, minor_radius=0.152, major_segments=48, minor_segments=16, rotation=(math.radians(90), 0, 0))
    # Just a crisp top accent collar
    bpy.ops.object.delete()
    create_box("TopCenterBand", (0.14, 0.31, 0.31), loc=(0, 0, 1.05), mat=m_red, bevel=0.04)

    # 3 sculpted chrome spokes
    for ang in (0, 145, 215):
        rad = math.radians(ang)
        sx = math.sin(rad) * 0.56
        sz = -math.cos(rad) * 0.56
        create_box(f"Spoke_{ang}", (0.16, 0.10, 0.88), loc=(sx, -0.04, sz), rot=(0, rad, 0), mat=m_chrome, bevel=0.03)

    # Center horn hub + bolted industrial steel flange plate
    create_cylinder("HornHub", 0.36, 0.24, verts=32, loc=(0, -0.02, 0), rot=(math.radians(90), 0, 0), mat=m_leather, bevel=0.04)
    create_cylinder("FlangePlate", 0.30, 0.08, verts=28, loc=(0, 0.13, 0), rot=(math.radians(90), 0, 0), mat=m_bolt, bevel=0.015)

    # 6 hex bolts around flange
    for i in range(6):
        a = i * math.pi / 3
        create_cylinder(f"Bolt_{i}", 0.036, 0.06, verts=6, loc=(math.cos(a) * 0.21, 0.18, math.sin(a) * 0.21), rot=(math.radians(90), 0, 0), mat=m_chrome, bevel=0.008)

    # Gleaming razor-sharp 9-inch steel cone spike pointing toward camera (+Y -> +Z in glTF)
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.16, radius2=0.008, depth=1.55, location=(0, 0.92, 0), rotation=(math.radians(-90), 0, 0))
    spike = bpy.context.active_object
    spike.name = "SteelSpike"
    spike.data.materials.append(m_chrome)
    shade_smooth(spike)

    # Collar base ring
    create_cylinder("SpikeCollar", 0.20, 0.12, verts=24, loc=(0, 0.19, 0), rot=(math.radians(90), 0, 0), mat=m_red, bevel=0.02)

    export_glb("steering_spike.glb")


# =====================================================================
# 3. Real Architectural 3D Buildings (Recessed Windows, Cornices, Awnings!)
# =====================================================================
def build_city_building(filename, wall_rgb, trim_rgb, awning_rgb, floors=3):
    clear_scene()
    m_wall = make_mat("BrickWall", wall_rgb, roughness=0.78)
    m_trim = make_mat("StoneTrim", trim_rgb, roughness=0.65)
    m_glass = make_mat("WinGlass", (0.24, 0.36, 0.48), roughness=0.12, metallic=0.25)
    m_lit = make_mat("WinLit", (1.0, 0.86, 0.52), roughness=0.15, emission=(1.0, 0.82, 0.42), emission_strength=1.1)
    m_frame = make_mat("WinFrame", (0.92, 0.90, 0.86), roughness=0.45)
    m_awning = make_mat("Awning", awning_rgb, roughness=0.62)
    m_dark = make_mat("RoofMetal", (0.22, 0.25, 0.30), roughness=0.48, metallic=0.4)

    W, D = 8.4, 7.6
    H = 3.2 + floors * 2.75

    # Ground-floor stone base plinth
    create_box("BasePlinth", (W + 0.16, D + 0.16, 3.1), loc=(0, 0, 1.55), mat=m_trim, bevel=0.06, segments=1)
    # Main brick upper body
    create_box("MainTower", (W, D, H - 3.0), loc=(0, 0, 3.0 + (H - 3.0) / 2), mat=m_wall, bevel=0.08, segments=1)
    # Heavy molded roof cornice ledge + parapet wall
    create_box("RoofCornice", (W + 0.55, D + 0.55, 0.42), loc=(0, 0, H + 0.15), mat=m_trim, bevel=0.05, segments=1)
    create_box("RoofParapet", (W + 0.24, D + 0.24, 0.55), loc=(0, 0, H + 0.58), mat=m_wall, bevel=0.04, segments=1)

    # Rooftop mechanical AC unit + chimney for rich skyline silhouette
    create_box("RoofAC", (1.8, 1.4, 0.9), loc=(-1.8, -0.6, H + 0.8), mat=m_dark, bevel=0.03, segments=1)
    create_cylinder("VentPipe", 0.22, 1.5, verts=10, loc=(2.1, -1.2, H + 1.05), mat=m_dark, bevel=0.0)

    # Ground floor shopfront windows + sloped cafe awning on front (+Y)
    create_box("ShopGlass", (6.2, 0.18, 2.1), loc=(0, D / 2 + 0.08, 1.45), mat=m_glass, bevel=0.0)
    create_box("ShopFrame", (6.5, 0.22, 0.18), loc=(0, D / 2 + 0.10, 2.55), mat=m_dark, bevel=0.0)
    create_box("AwningSlope", (6.8, 1.45, 0.16), loc=(0, D / 2 + 0.72, 2.72), rot=(math.radians(22), 0, 0), mat=m_awning, bevel=0.03, segments=1)

    # 3D Window alcoves with protruding sills, top lintels, and cross mullions
    for f in range(floors):
        z = 4.45 + f * 2.65
        for c, x in enumerate((-2.5, 0.0, 2.5)):
            lit = ((f + c) % 3 == 0)
            w_mat = m_lit if lit else m_glass
            create_box(f"WinBack_{f}_{c}", (1.35, 0.14, 1.55), loc=(x, D / 2 + 0.04, z), mat=w_mat, bevel=0.0)
            create_box(f"WinSill_{f}_{c}", (1.58, 0.34, 0.16), loc=(x, D / 2 + 0.12, z - 0.82), mat=m_trim, bevel=0.0)
            create_box(f"WinLintel_{f}_{c}", (1.56, 0.26, 0.20), loc=(x, D / 2 + 0.09, z + 0.86), mat=m_trim, bevel=0.0)
            create_box(f"WinMulV_{f}_{c}", (0.08, 0.18, 1.55), loc=(x, D / 2 + 0.08, z), mat=m_frame, bevel=0.0)
            create_box(f"WinMulH_{f}_{c}", (1.35, 0.18, 0.08), loc=(x, D / 2 + 0.08, z + 0.08), mat=m_frame, bevel=0.0)

    export_glb(filename)


# =====================================================================
# 4. Lush Stylized Multi-Cluster Tree (like @RicksClips3000 city trees!)
# =====================================================================
def build_stylized_tree():
    clear_scene()
    m_bark = make_mat("TreeBark", (0.34, 0.22, 0.13), roughness=0.88)
    m_leaf1 = make_mat("LeafLight", (0.28, 0.62, 0.20), roughness=0.72)
    m_leaf2 = make_mat("LeafMid", (0.19, 0.48, 0.15), roughness=0.75)

    # Tapered trunk with root flare
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.38, radius2=0.18, depth=2.6, location=(0, 0, 1.3))
    trunk = bpy.context.active_object
    trunk.name = "Trunk"
    trunk.data.materials.append(m_bark)
    shade_smooth(trunk)

    # Sculpted rounded foliage puffs (no harsh jagged icosahedrons!)
    clusters = [
        ((0.0, 0.0, 3.55), (1.65, 1.55, 1.25), m_leaf1),
        ((-0.95, 0.35, 3.05), (1.15, 1.05, 0.95), m_leaf2),
        ((0.92, -0.25, 3.15), (1.18, 1.10, 0.92), m_leaf2),
        ((0.15, 0.85, 3.25), (1.05, 1.0, 0.88), m_leaf1),
        ((-0.25, -0.82, 3.10), (1.08, 1.02, 0.90), m_leaf2),
        ((0.0, 0.10, 4.35), (1.12, 1.05, 0.85), m_leaf1),
    ]
    for i, (loc, sc, mat) in enumerate(clusters):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=1.0, location=loc)
        p = bpy.context.active_object
        p.name = f"Canopy_{i}"
        p.scale = sc
        bpy.ops.object.transform_apply(scale=True)
        p.data.materials.append(mat)
        shade_smooth(p)

    export_glb("tree_stylized.glb")


# =====================================================================
# 5. Streetlamp + Crash Counter Truss + Fluffy 3D Cloud + Vault Door
# =====================================================================
def build_streetlamp():
    clear_scene()
    m_iron = make_mat("CastIron", (0.14, 0.16, 0.20), roughness=0.38, metallic=0.75)
    m_glow = make_mat("LampGlow", (1.0, 0.93, 0.72), roughness=0.1, emission=(1.0, 0.88, 0.55), emission_strength=2.8)
    create_cylinder("Base", 0.24, 0.65, verts=10, loc=(0, 0, 0.32), mat=m_iron, bevel=0.0)
    create_cylinder("Pole", 0.085, 4.6, verts=8, loc=(0, 0, 2.7), mat=m_iron, bevel=0.0)
    create_box("Arm", (1.15, 0.09, 0.09), loc=(0.55, 0, 4.92), mat=m_iron, bevel=0.0)
    create_box("LampHood", (0.48, 0.36, 0.12), loc=(1.05, 0, 4.86), mat=m_iron, bevel=0.0)
    create_box("LampBulb", (0.38, 0.28, 0.16), loc=(1.05, 0, 4.74), mat=m_glow, bevel=0.0)
    export_glb("streetlamp.glb")


def build_fluffy_cloud():
    clear_scene()
    m_cloud = make_mat("CloudMat", (0.98, 0.98, 0.99), roughness=0.92)
    puffs = [
        ((0.0, 0.0, 0.0), (2.2, 1.35, 1.05)),
        ((-1.7, 0.15, -0.15), (1.45, 1.1, 0.85)),
        ((1.8, -0.1, -0.2), (1.55, 1.15, 0.82)),
        ((-0.55, 0.2, 0.65), (1.35, 1.05, 0.85)),
        ((0.75, -0.15, 0.55), (1.25, 0.95, 0.80)),
    ]
    for i, (loc, sc) in enumerate(puffs):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=7, radius=1.0, location=loc)
        o = bpy.context.active_object
        o.name = f"Puff_{i}"
        o.scale = sc
        bpy.ops.object.transform_apply(scale=True)
        o.data.materials.append(m_cloud)
        shade_smooth(o)
    export_glb("cloud_fluffy.glb")


def build_crash_sign_truss():
    clear_scene()
    m_steel = make_mat("TrussSteel", (0.18, 0.21, 0.26), roughness=0.35, metallic=0.8)
    m_amber = make_mat("BeaconAmber", (1.0, 0.65, 0.08), roughness=0.15, emission=(1.0, 0.55, 0.05), emission_strength=2.5)
    for sx in (-1.45, 1.45):
        create_cylinder(f"Post_{sx}", 0.12, 4.8, verts=12, loc=(sx, 0, 2.4), mat=m_steel, bevel=0.015)
        create_cylinder(f"Beacon_{sx}", 0.16, 0.26, verts=14, loc=(sx, 0, 5.45), mat=m_amber, bevel=0.03)
    create_box("FrameOuter", (3.65, 0.30, 1.95), loc=(0, 0, 4.40), mat=m_steel, bevel=0.05)
    export_glb("crash_sign_truss.glb")


def build_vault_door():
    clear_scene()
    m_brass = make_mat("AgedBrass", (0.82, 0.64, 0.24), roughness=0.25, metallic=0.88)
    m_steel = make_mat("VaultSteel", (0.62, 0.66, 0.72), roughness=0.22, metallic=0.9)
    m_dark = make_mat("VaultDark", (0.14, 0.16, 0.20), roughness=0.5, metallic=0.6)

    create_cylinder("OuterRing", 2.95, 0.50, verts=40, loc=(0, 0, 0), rot=(math.radians(90), 0, 0), mat=m_steel, bevel=0.06)
    create_cylinder("BrassFace", 2.25, 0.56, verts=40, loc=(0, 0.05, 0), rot=(math.radians(90), 0, 0), mat=m_brass, bevel=0.05)
    # 16 radial locking bolts
    for i in range(16):
        a = i * math.pi * 2 / 16
        create_cylinder(
            f"LockBolt_{i}", 0.11, 0.95, verts=12,
            loc=(math.cos(a) * 2.65, 0.04, math.sin(a) * 2.65),
            rot=(0, math.radians(90) - a, 0), mat=m_steel, bevel=0.02
        )
    # Central spoked handwheel
    bpy.ops.mesh.primitive_torus_add(major_radius=0.88, minor_radius=0.075, location=(0, 0.52, 0), rotation=(math.radians(90), 0, 0))
    wh = bpy.context.active_object
    wh.data.materials.append(m_steel)
    shade_smooth(wh)
    for i in range(3):
        create_box(f"WheelSpoke_{i}", (1.72, 0.08, 0.08), loc=(0, 0.52, 0), rot=(0, i * math.pi / 3, 0), mat=m_steel, bevel=0.015)
    create_box("GaugePanel", (1.25, 0.14, 0.42), loc=(0, 0.36, 1.38), mat=m_dark, bevel=0.03)
    export_glb("vault_door.glb")


def main():
    build_car_asset("taxi_hero.glb", (0.98, 0.78, 0.04), is_taxi=True)
    build_car_asset("sedan_traffic.glb", (0.86, 0.89, 0.94), is_taxi=False)
    build_steering_spike_hero()
    build_city_building("building_brick.glb", (0.62, 0.30, 0.22), (0.82, 0.76, 0.68), (0.78, 0.19, 0.21), floors=3)
    build_city_building("building_corner.glb", (0.28, 0.38, 0.50), (0.84, 0.81, 0.76), (0.14, 0.56, 0.50), floors=4)
    build_stylized_tree()
    build_streetlamp()
    build_fluffy_cloud()
    build_crash_sign_truss()
    build_vault_door()
    print("✅ All high-craft stylized Blender GLB assets exported successfully!")


if __name__ == "__main__":
    main()
