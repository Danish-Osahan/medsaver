import bpy
import bmesh
import math
import os
import sys
import time
from mathutils import Vector, Euler

# Import the existing MedSaver asset builder so geometry & materials stay 100% consistent
REPO_ROOT = "/workspace/medsaver-dev"
sys.path.insert(0, os.path.join(REPO_ROOT, "art", "blender"))
import build_medsaver_assets as assets

OUT_BASE = "/tmp/medsaver-renders"


def smoothstep(edge0, edge1, x):
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def build_molecule_rig():
    """
    Creates the glowing Paracetamol molecule (C8H9NO2) inside COL_RenderMolecule
    with parent empty + individually animatable atom/bond objects for smooth expansion.
    """
    mol_col = assets.get_or_create_collection("COL_RenderMolecule")
    mol_root = bpy.data.objects.new("RIG_Molecule_Root", None)
    assets.link_to_collection(mol_root, mol_col)

    mat_c = assets.make_principled_material(
        "MAT_Mol_C_V6", (0.78, 0.98, 0.86, 1.0), 0.15, 0.18,
        emission_color=(0.14, 0.95, 0.38, 1.0), emission_strength=0.55
    )
    mat_o = assets.make_principled_material(
        "MAT_Mol_O_V6", (1.0, 0.72, 0.25, 1.0), 0.12, 0.16,
        emission_color=(1.0, 0.50, 0.06, 1.0), emission_strength=1.25
    )
    mat_n = assets.make_principled_material(
        "MAT_Mol_N_V6", (0.30, 0.80, 1.0, 1.0), 0.12, 0.16,
        emission_color=(0.08, 0.62, 1.0, 1.0), emission_strength=1.25
    )
    mat_bond = assets.make_principled_material(
        "MAT_Mol_Bond_V6", (0.50, 0.96, 0.70, 1.0), 0.20, 0.22,
        emission_color=(0.35, 1.0, 0.56, 1.0), emission_strength=0.75
    )

    s = 0.20
    atom_defs = [
        (0.0, 0.0, 0.85, "C"),
        (0.74, 0.0, 0.42, "C"),
        (0.74, 0.0, -0.42, "C"),
        (0.0, 0.0, -0.85, "C"),
        (-0.74, 0.0, -0.42, "C"),
        (-0.74, 0.0, 0.42, "C"),
        (0.0, 0.0, 1.68, "O"),
        (0.0, 0.0, -1.68, "N"),
        (0.74, 0.28, -2.18, "C"),
        (1.45, 0.50, -1.78, "O"),
        (0.72, 0.34, -3.02, "C"),
    ]
    bond_defs = [(0,1),(1,2),(2,3),(3,4),(4,5),(5,0),(0,6),(3,7),(7,8),(8,9),(8,10)]

    atom_entries = []
    for i, (ax, ay, az, elem) in enumerate(atom_defs):
        base_pos = Vector((ax, ay, az)) * s
        rad = 0.072 if elem != "C" else 0.058
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=rad)
        m = bpy.data.meshes.new(f"MolAtom_V6_{i}")
        bm.to_mesh(m)
        bm.free()
        o = bpy.data.objects.new(f"MolAtom_V6_{i}", m)
        o.location = base_pos
        o.data.materials.append(mat_o if elem == "O" else (mat_n if elem == "N" else mat_c))
        assets.set_smooth(o)
        o.parent = mol_root
        assets.link_to_collection(o, mol_col)
        atom_entries.append((o, base_pos))

    bond_entries = []
    for bi, (a, b) in enumerate(bond_defs):
        p0 = atom_entries[a][1]
        p1 = atom_entries[b][1]
        diff = p1 - p0
        base_len = diff.length
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=12, radius1=0.020, radius2=0.020, depth=1.0)
        m = bpy.data.meshes.new(f"MolBond_V6_{bi}")
        bm.to_mesh(m)
        bm.free()
        o = bpy.data.objects.new(f"MolBond_V6_{bi}", m)
        o.location = (p0 + p1) * 0.5
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(diff.normalized())
        o.scale = (1.0, 1.0, base_len)
        o.data.materials.append(mat_bond)
        assets.set_smooth(o)
        o.parent = mol_root
        assets.link_to_collection(o, mol_col)
        bond_entries.append((o, a, b, base_len))

    return mol_root, atom_entries, bond_entries


def build_orbital_ring(parent_obj):
    """Thin phosphor scanner orbital ring whose lower arc fades cleanly via shader gradient."""
    col = assets.get_or_create_collection("COL_RenderMolecule")
    bm = bmesh.new()
    segs = 72
    tube_segs = 12
    R = 1.46
    r = 0.011
    rings = []
    for i in range(segs):
        theta = (2.0 * math.pi * i) / segs
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(tube_segs):
            phi = (2.0 * math.pi * j) / tube_segs
            cp, sp = math.cos(phi), math.sin(phi)
            x = (R + r * cp) * ct
            y = (R + r * cp) * st
            z = r * sp
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(segs):
        inext = (i + 1) % segs
        for j in range(tube_segs):
            jnext = (j + 1) % tube_segs
            bm.faces.new((rings[i][j], rings[inext][j], rings[inext][jnext], rings[i][jnext]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("SM_OrbitalRing_V6")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("SM_OrbitalRing_V6", mesh)
    assets.set_smooth(obj)

    # Emissive + transparent mix faded by local Y (so lower edge disappears cleanly)
    mat = bpy.data.materials.new("MAT_OrbitalRing_V6")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    mix = nt.nodes.new("ShaderNodeMixShader")
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    emis = nt.nodes.new("ShaderNodeEmission")
    emis.inputs["Color"].default_value = (0.12, 1.0, 0.38, 1.0)
    emis.inputs["Strength"].default_value = 1.25

    texcoord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    mapr = nt.nodes.new("ShaderNodeMapRange")
    mapr.inputs["From Min"].default_value = -0.8
    mapr.inputs["From Max"].default_value = 1.1
    mapr.inputs["To Min"].default_value = 0.0
    mapr.inputs["To Max"].default_value = 0.55
    mapr.clamp = True

    nt.links.new(texcoord.outputs["Object"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Y"], mapr.inputs["Value"])
    nt.links.new(mapr.outputs["Result"], mix.inputs["Fac"])
    nt.links.new(transp.outputs["BSDF"], mix.inputs[1])
    nt.links.new(emis.outputs["Emission"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])

    obj.data.materials.append(mat)
    obj.parent = parent_obj
    obj.rotation_euler = (math.radians(72), math.radians(-10), 0.0)
    obj.location = (0.0, 0.0, 0.04)
    assets.link_to_collection(obj, col)
    return obj


def setup_studio_scene(include_ring=False):
    assets.clear_scene()
    mats = assets.build_materials()

    # Upgrade green gelatin to true Cycles glass transmission (pre-rendered = 0 runtime cost!)
    green_bsdf = mats["green_gelatin"].node_tree.nodes.get("Principled BSDF")
    if green_bsdf:
        green_bsdf.inputs["Base Color"].default_value = (0.09, 0.90, 0.30, 1.0)
        green_bsdf.inputs["Roughness"].default_value = 0.07
        green_bsdf.inputs["IOR"].default_value = 1.49
        if "Transmission Weight" in green_bsdf.inputs:
            green_bsdf.inputs["Transmission Weight"].default_value = 0.84
        if "Coat Weight" in green_bsdf.inputs:
            green_bsdf.inputs["Coat Weight"].default_value = 1.0
        if "Coat Roughness" in green_bsdf.inputs:
            green_bsdf.inputs["Coat Roughness"].default_value = 0.025
        if "Emission Strength" in green_bsdf.inputs:
            green_bsdf.inputs["Emission Strength"].default_value = 0.14
        if "Subsurface Weight" in green_bsdf.inputs:
            green_bsdf.inputs["Subsurface Weight"].default_value = 0.05

    # Deepen gold lacquer slightly for rich studio highlights
    amber_bsdf = mats["amber_gelatin"].node_tree.nodes.get("Principled BSDF")
    if amber_bsdf:
        amber_bsdf.inputs["Base Color"].default_value = (0.72, 0.36, 0.03, 1.0)
        amber_bsdf.inputs["Metallic"].default_value = 0.58
        amber_bsdf.inputs["Roughness"].default_value = 0.18
        if "Coat Weight" in amber_bsdf.inputs:
            amber_bsdf.inputs["Coat Weight"].default_value = 1.0
        if "Coat Roughness" in amber_bsdf.inputs:
            amber_bsdf.inputs["Coat Roughness"].default_value = 0.05

    cap_obj, body_obj = assets.build_capsule_hero(mats)

    # Create hierarchical rig: Stage -> CapGroup, BodyGroup, MoleculeRoot, OrbitalRing
    rig_col = assets.get_or_create_collection("COL_Rig")
    stage = bpy.data.objects.new("RIG_Stage", None)
    cap_grp = bpy.data.objects.new("RIG_Cap", None)
    body_grp = bpy.data.objects.new("RIG_Body", None)
    for o in (stage, cap_grp, body_grp):
        assets.link_to_collection(o, rig_col)
    cap_grp.parent = stage
    body_grp.parent = stage

    cap_obj.parent = cap_grp
    body_obj.parent = body_grp
    for obj in bpy.data.collections["COL_Capsule"].objects:
        if obj.name.startswith("SM_Granules_"):
            obj.parent = body_grp

    mol_root, atom_entries, bond_entries = build_molecule_rig()
    mol_root.parent = stage

    ring_obj = build_orbital_ring(stage) if include_ring else None

    # Studio World: subtle dark emerald ambient for realistic reflections, transparent film!
    world = bpy.data.worlds.new("World_MedSaver_V6")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.012, 0.032, 0.022, 1.0)
    bg.inputs["Strength"].default_value = 0.9

    # Studio 3-point + dual rim + internal core glow point light
    lgt_col = assets.get_or_create_collection("COL_Lighting")

    def add_area(name, loc, target, energy, color, sx, sy=None):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.color = color
        ld.shape = "RECTANGLE" if sy else "SQUARE"
        ld.size = sx
        if sy:
            ld.size_y = sy
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        assets.link_to_collection(lo, lgt_col)
        return lo

    # Crisp overhead/front-right key softbox for long glossy specular streak
    add_area("LGT_Key", (2.6, -3.5, 2.9), (0, 0, 0.0), 190.0, (1.0, 0.98, 0.94), 1.2, 3.0)
    # Warm gold rim light on upper-left
    add_area("LGT_Rim_Gold", (-3.1, 1.9, 2.5), (0, 0, 0.55), 260.0, (1.0, 0.72, 0.25), 1.8, 2.0)
    # Phosphor green rim light on lower-right to backlight the glass transmission!
    add_area("LGT_Rim_Green", (2.9, 2.2, -1.8), (0, 0, -0.55), 280.0, (0.32, 1.0, 0.54), 2.0, 2.0)
    # Backlight specifically for glass refraction through the green gelatin wall
    add_area("LGT_Back_Glass", (0.2, 3.8, -0.6), (0, 0, -0.45), 140.0, (0.55, 1.0, 0.74), 2.4, 2.0)
    # Soft front-left fill
    add_area("LGT_Fill", (-2.9, -3.1, -0.6), (0, 0, 0.0), 46.0, (0.82, 0.97, 0.89), 2.8)

    # Internal core glow point light (scales with capsule split!)
    core_ld = bpy.data.lights.new(name="LGT_CoreGlow", type="POINT")
    core_ld.energy = 0.0
    core_ld.color = (0.38, 1.0, 0.58)
    core_ld.shadow_soft_size = 0.22
    core_lo = bpy.data.objects.new("LGT_CoreGlow", core_ld)
    core_lo.location = (0.0, 0.0, 0.05)
    core_lo.parent = stage
    assets.link_to_collection(core_lo, lgt_col)

    # 85mm telephoto product camera
    cam_data = bpy.data.cameras.new("CAM_V6")
    cam_data.lens = 56.0
    cam_obj = bpy.data.objects.new("CAM_V6", cam_data)
    cam_obj.location = (0.0, -11.6, 0.28)
    cam_obj.rotation_euler = (Vector((0.0, 0.0, 0.02)) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    assets.link_to_collection(cam_obj, lgt_col)
    bpy.context.scene.camera = cam_obj

    # Cycles CPU + OpenImageDenoise + AgX + Persistent Data + Transparent Film
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.transmission_bounces = 8
    scene.cycles.glossy_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.render.use_persistent_data = True
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.compression = 15

    return {
        "scene": scene,
        "cam": cam_obj,
        "stage": stage,
        "cap": cap_grp,
        "body": body_grp,
        "mol": mol_root,
        "atoms": atom_entries,
        "bonds": bond_entries,
        "core": core_ld,
        "ring": ring_obj,
    }


def apply_molecule_spread(rig, spread):
    for obj, base_pos in rig["atoms"]:
        obj.location = base_pos * spread
    for obj, a_idx, b_idx, base_len in rig["bonds"]:
        p0 = rig["atoms"][a_idx][1] * spread
        p1 = rig["atoms"][b_idx][1] * spread
        diff = p1 - p0
        obj.location = (p0 + p1) * 0.5
        obj.scale = (1.0, 1.0, diff.length)


def pose_hero(rig, t):
    """
    Seamless looping hero pose for t in [0, 1).
    Full 360-deg Z rotation + split open -> reveal molecule -> reseal.
    """
    angle = 2.0 * math.pi * t
    # Split envelope: 0 -> 1 from 0.14..0.38, hold open 0.38..0.68, 1 -> 0 from 0.68..0.90
    split_in = smoothstep(0.14, 0.38, t)
    split_out = 1.0 - smoothstep(0.68, 0.90, t)
    split = split_in * split_out

    rig["stage"].rotation_euler = (
        math.radians(8.0) + math.sin(angle) * math.radians(5.0),
        math.radians(-12.0) + math.cos(angle) * math.radians(4.0),
        angle + math.radians(18.0),
    )
    rig["stage"].location = (0.0, 0.0, math.sin(angle * 2.0) * 0.05)

    sep = 0.66 * split
    rig["cap"].location = (0.0, 0.0, sep)
    rig["cap"].rotation_euler = (math.radians(-4.0 * split), math.radians(8.0 * split), 0.0)
    rig["body"].location = (0.0, 0.0, -sep * 0.94)
    rig["body"].rotation_euler = (math.radians(4.0 * split), math.radians(-6.0 * split), 0.0)

    mol_scale = 0.12 + 0.92 * split
    rig["mol"].scale = (mol_scale, mol_scale, mol_scale)
    rig["mol"].location = (0.0, 0.0, 0.04)
    rig["mol"].rotation_euler = (
        math.radians(10.0) + math.sin(angle) * math.radians(10.0),
        math.radians(-12.0),
        -angle * 1.0 + math.radians(24.0),
    )
    rig["mol"].hide_render = split < 0.03
    for child in rig["mol"].children:
        child.hide_render = split < 0.03

    apply_molecule_spread(rig, 1.0 + 0.08 * split)
    rig["core"].energy = 18.0 * split


def pose_scroll(rig, p):
    """
    Cinematic scroll dissection pose for p in [0, 1].
    0.00..0.22: Branded shell rotating into view
    0.22..0.56: Capsule cracks open, green glass body + granules drop, molecule emerges
    0.56..0.86: Molecule expands & atoms separate to showcase active salt
    0.86..1.00: Iconic verdict hero pose
    """
    split = smoothstep(0.20, 0.56, p)
    expand = smoothstep(0.52, 0.86, p)

    rot_z = math.radians(-22.0) + p * math.radians(270.0)
    rot_x = math.radians(10.0) + math.sin(p * math.pi) * math.radians(10.0)
    rot_y = math.radians(-14.0) + math.sin(p * math.pi * 1.5) * math.radians(8.0)

    rig["stage"].rotation_euler = (rot_x, rot_y, rot_z)
    rig["stage"].location = (0.0, 0.0, 0.0)

    sep = 0.82 * split
    rig["cap"].location = (0.0, 0.0, sep)
    rig["cap"].rotation_euler = (math.radians(-5.0 * split), math.radians(9.0 * split), 0.0)
    rig["body"].location = (0.0, 0.0, -sep * 0.94)
    rig["body"].rotation_euler = (math.radians(5.0 * split), math.radians(-7.0 * split), 0.0)

    mol_scale = 0.14 + 0.88 * split + 0.16 * expand
    rig["mol"].scale = (mol_scale, mol_scale, mol_scale)
    rig["mol"].location = (0.0, 0.0, 0.04)
    rig["mol"].rotation_euler = (
        math.radians(12.0),
        math.radians(-10.0) + expand * math.radians(14.0),
        -p * math.radians(210.0) + math.radians(20.0),
    )
    hidden = split < 0.02
    rig["mol"].hide_render = hidden
    for child in rig["mol"].children:
        child.hide_render = hidden

    apply_molecule_spread(rig, 1.0 + 0.36 * expand)
    rig["core"].energy = 24.0 * split + 10.0 * expand

    if rig["ring"]:
        r_scale = 0.86 + 0.24 * split
        rig["ring"].scale = (r_scale, r_scale, r_scale)
        rig["ring"].rotation_euler = (
            math.radians(72.0),
            math.radians(-10.0),
            p * math.radians(110.0),
        )


def render_preview():
    out_dir = os.path.join(OUT_BASE, "preview")
    os.makedirs(out_dir, exist_ok=True)
    rig = setup_studio_scene(include_ring=True)
    s = rig["scene"]
    s.render.resolution_x = 960
    s.render.resolution_y = 600
    s.cycles.samples = 28

    checks = [
        ("scroll_95.png", lambda: pose_scroll(rig, 0.95)),
    ]
    for fname, fn in checks:
        t0 = time.time()
        fn()
        s.render.filepath = os.path.join(out_dir, fname)
        bpy.ops.render.render(write_still=True)
        print(f"[PREVIEW] {fname} in {time.time()-t0:.2f}s")


def render_hero(total_frames=120, samples=28):
    out_dir = os.path.join(OUT_BASE, "hero")
    os.makedirs(out_dir, exist_ok=True)
    rig = setup_studio_scene(include_ring=False)
    s = rig["scene"]
    # 768x720 tight studio framing so the split capsule fills ~82% of the hero stage height
    s.render.resolution_x = 768
    s.render.resolution_y = 720
    rig["cam"].location = (0.0, -6.75, 0.12)
    rig["cam"].rotation_euler = (Vector((0.0, 0.0, -0.04)) - rig["cam"].location).to_track_quat("-Z", "Y").to_euler()
    s.cycles.samples = samples

    t_start = time.time()
    for i in range(total_frames):
        t = i / float(total_frames)
        pose_hero(rig, t)
        s.render.filepath = os.path.join(out_dir, f"frame_{i:04d}.png")
        bpy.ops.render.render(write_still=True)
        if (i + 1) % 20 == 0 or i == 0:
            print(f"[HERO] {i+1}/{total_frames} elapsed={time.time()-t_start:.1f}s", flush=True)
    print(f"[HERO DONE] {total_frames} frames in {time.time()-t_start:.1f}s", flush=True)


def render_scroll(total_frames=216, samples=28):
    out_dir = os.path.join(OUT_BASE, "scroll")
    os.makedirs(out_dir, exist_ok=True)
    rig = setup_studio_scene(include_ring=True)
    s = rig["scene"]
    # 960x600 (16:10 retina-crisp for desktop 729x400 stage)
    s.render.resolution_x = 960
    s.render.resolution_y = 600
    rig["cam"].location = (0.0, -11.6, 0.28)
    rig["cam"].rotation_euler = (Vector((0.0, 0.0, 0.02)) - rig["cam"].location).to_track_quat("-Z", "Y").to_euler()
    s.cycles.samples = samples

    t_start = time.time()
    for i in range(total_frames):
        p = i / float(total_frames - 1)
        pose_scroll(rig, p)
        s.render.filepath = os.path.join(out_dir, f"frame_{i:04d}.png")
        bpy.ops.render.render(write_still=True)
        if (i + 1) % 16 == 0 or i == 0:
            print(f"[SCROLL] {i+1}/{total_frames} elapsed={time.time()-t_start:.1f}s", flush=True)
    print(f"[SCROLL DONE] {total_frames} frames in {time.time()-t_start:.1f}s", flush=True)


def main():
    argv = sys.argv
    mode = "preview"
    threads = 0
    if "--" in argv:
        extra = argv[argv.index("--") + 1:]
        for idx, arg in enumerate(extra):
            if arg == "--mode" and idx + 1 < len(extra):
                mode = extra[idx + 1]
            elif arg == "--threads" and idx + 1 < len(extra):
                threads = int(extra[idx + 1])

    if threads > 0:
        bpy.context.scene.render.threads_mode = "FIXED"
        bpy.context.scene.render.threads = threads

    if mode == "preview":
        render_preview()
    elif mode == "hero_preview":
        out_dir = os.path.join(OUT_BASE, "preview")
        os.makedirs(out_dir, exist_ok=True)
        rig = setup_studio_scene(include_ring=False)
        s = rig["scene"]
        s.render.resolution_x = 768
        s.render.resolution_y = 720
        rig["cam"].location = (0.0, -6.35, 0.16)
        rig["cam"].rotation_euler = (Vector((0.0, 0.0, 0.02)) - rig["cam"].location).to_track_quat("-Z", "Y").to_euler()
        s.cycles.samples = 24
        pose_hero(rig, 0.50)
        s.render.filepath = os.path.join(out_dir, "hero_50.png")
        bpy.ops.render.render(write_still=True)
        print("[HERO PREVIEW DONE]")
    elif mode == "hero":
        render_hero(total_frames=96, samples=24)
    elif mode == "scroll":
        render_scroll(total_frames=216, samples=28)
    else:
        raise ValueError(f"Unknown mode: {mode}")


if __name__ == "__main__":
    main()
