import bpy
import bmesh
import math
import os

OUT_GLB = "/workspace/medsaver-dev/public/models/pillbox-weekly.glb"

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, base_color, metallic=0.0, roughness=0.35, transmission=0.0, ior=1.48, coat_weight=0.0, coat_roughness=0.08, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "IOR" in bsdf.inputs:
        bsdf.inputs["IOR"].default_value = ior
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat

def set_smooth(obj, angle_deg=35.0):
    mesh = obj.data
    for poly in mesh.polygons:
        poly.use_smooth = True

def add_bevel_box(name, size_x, size_y, size_z, location=(0, 0, 0), bevel_w=0.03, segs=3, mat=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(size_x, size_y, size_z), verts=bm.verts)
    bmesh.ops.bevel(
        bm,
        geom=list(bm.edges),
        offset=bevel_w,
        segments=segs,
        affect='EDGES',
        clamp_overlap=True,
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    bpy.context.scene.collection.objects.link(obj)
    return obj

def build_pillbox():
    clear_scene()

    mat_tray = make_mat(
        "MAT_Tray_Body",
        base_color=(0.06, 0.09, 0.08, 1.0),
        metallic=0.22,
        roughness=0.34,
        coat_weight=0.35,
        coat_roughness=0.18,
    )
    mat_well = make_mat(
        "MAT_Well_Floor",
        base_color=(0.09, 0.14, 0.11, 1.0),
        metallic=0.08,
        roughness=0.42,
    )
    mat_trim = make_mat(
        "MAT_Accent_Trim",
        base_color=(0.24, 0.92, 0.48, 1.0),
        metallic=0.15,
        roughness=0.22,
        coat_weight=0.6,
        emission=(0.22, 0.95, 0.48, 1.0),
        emission_strength=0.35,
    )
    mat_lid = make_mat(
        "MAT_Lid_Glass",
        base_color=(0.76, 0.98, 0.86, 1.0),
        metallic=0.0,
        roughness=0.09,
        transmission=0.82,
        ior=1.50,
        coat_weight=0.9,
        coat_roughness=0.04,
    )
    mat_hinge = make_mat(
        "MAT_Hinge_Metal",
        base_color=(0.74, 0.79, 0.76, 1.0),
        metallic=0.92,
        roughness=0.20,
    )
    mat_tablet = make_mat(
        "MAT_Tablet_Unit",
        base_color=(0.94, 0.96, 0.94, 1.0),
        metallic=0.0,
        roughness=0.28,
        coat_weight=0.45,
        coat_roughness=0.14,
    )
    mat_coin = make_mat(
        "MAT_Savings_Coin",
        base_color=(0.25, 0.94, 0.50, 1.0),
        metallic=0.65,
        roughness=0.22,
        coat_weight=0.5,
        emission=(0.18, 0.85, 0.42, 1.0),
        emission_strength=0.25,
    )

    # 7 compartments: x centers from -2.1 to +2.1, step 0.70
    # Outer chassis walls + bottom plate
    total_x = 5.04
    total_y = 1.12
    wall_t = 0.065
    base_h = 0.09
    wall_h = 0.36

    # Bottom floor plate
    add_bevel_box("SM_Pillbox_Floor", total_x, total_y, base_h, (0, 0, base_h * 0.5), bevel_w=0.025, segs=3, mat=mat_tray)
    # Front and back walls
    add_bevel_box("SM_Pillbox_Wall_Front", total_x, wall_t, wall_h, (0, -total_y * 0.5 + wall_t * 0.5, base_h + wall_h * 0.5 - 0.02), bevel_w=0.018, segs=2, mat=mat_tray)
    add_bevel_box("SM_Pillbox_Wall_Back", total_x, wall_t, wall_h, (0, total_y * 0.5 - wall_t * 0.5, base_h + wall_h * 0.5 - 0.02), bevel_w=0.018, segs=2, mat=mat_tray)

    # 8 vertical dividers (left end, 6 inner, right end)
    for i in range(8):
        x = -2.45 + i * 0.70
        thick = 0.07 if (i == 0 or i == 7) else 0.05
        add_bevel_box(f"SM_Pillbox_Divider_{i}", thick, total_y - 0.04, wall_h, (x, 0, base_h + wall_h * 0.5 - 0.02), bevel_w=0.015, segs=2, mat=mat_tray)

    # 7 inner well liners (subtle contrasting floor pads)
    for i in range(7):
        cx = -2.1 + i * 0.70
        add_bevel_box(f"SM_Well_Pad_{i}", 0.60, total_y - 0.16, 0.025, (cx, 0, base_h + 0.008), bevel_w=0.008, segs=2, mat=mat_well)

    # Front phosphor accent rail
    add_bevel_box("SM_Pillbox_Trim", total_x - 0.12, 0.035, 0.045, (0, -total_y * 0.5 - 0.005, base_h + 0.08), bevel_w=0.008, segs=2, mat=mat_trim)

    # Rear metallic hinge rod (oriented along X)
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.036, depth=total_x - 0.06, location=(0, total_y * 0.5 - 0.02, base_h + wall_h - 0.02), rotation=(0, math.pi * 0.5, 0))
    rod = bpy.context.active_object
    rod.name = "SM_Pillbox_Hinge"
    rod.data.materials.append(mat_hinge)
    set_smooth(rod)

    # 7 hinged translucent lids (slightly open at 28 deg so pills visibly drop in)
    hinge_y = total_y * 0.5 - 0.02
    hinge_z = base_h + wall_h - 0.01
    for i in range(7):
        cx = -2.1 + i * 0.70
        lid = add_bevel_box(f"SM_Lid_{i}", 0.63, total_y - 0.06, 0.045, (0, -(total_y - 0.06) * 0.5, 0.025), bevel_w=0.014, segs=2, mat=mat_lid)
        # Shift mesh origin to back hinge so rotation opens cleanly
        lid.location = (cx, hinge_y, hinge_z)
        for v in lid.data.vertices:
            v.co.y -= (total_y - 0.06) * 0.5
            v.co.z += 0.02
        lid.rotation_euler = (math.radians(-26.0 - (i % 2) * 3.0), 0.0, 0.0)

    # Reusable scored tablet mesh (placed at origin, hidden/scaled by Three.js when instancing)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.145)
    for v in bm.verts:
        v.co.z *= 0.42
        # Score groove along X
        if v.co.z > 0.02 and abs(v.co.y) < 0.025:
            v.co.z -= 0.016 * (1.0 - abs(v.co.y) / 0.025)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    tab_mesh = bpy.data.meshes.new("SM_Tablet_Unit")
    bm.to_mesh(tab_mesh)
    bm.free()
    tab_obj = bpy.data.objects.new("SM_Tablet_Unit", tab_mesh)
    tab_obj.location = (0, 0, -5.0)  # tucked out of sight until cloned
    tab_obj.data.materials.append(mat_tablet)
    set_smooth(tab_obj)
    bpy.context.scene.collection.objects.link(tab_obj)

    # Reusable savings coin mesh (chamfered disc)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.22, depth=0.055, location=(0, 0, -5.5))
    coin = bpy.context.active_object
    coin.name = "SM_Token_Coin"
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.bevel(offset=0.014, segments=2, affect='EDGES')
    bpy.ops.object.mode_set(mode='OBJECT')
    coin.data.materials.append(mat_coin)
    set_smooth(coin)

    # Export Draco-compressed GLB
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format='GLB',
        use_selection=False,
        export_apply=True,
        export_materials='EXPORT',
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print("EXPORTED:", OUT_GLB, "SIZE:", os.path.getsize(OUT_GLB), "bytes")

if __name__ == "__main__":
    build_pillbox()
