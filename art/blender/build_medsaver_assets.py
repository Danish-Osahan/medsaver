import bpy
import bmesh
import math
import os
import random
from mathutils import Vector, Matrix, Euler

# ==============================================================================
# MedSaver 3D Asset Pipeline (Blender 4.2 Headless)
# Builds:
#   1. Hero Two-Part Pharmaceutical Capsule (Amber Cap + Phosphor Green Body)
#      with inner wall thickness, rolled lip, snap-fit locking dimples, and
#      72 internal sustained-release micro-granules.
#   2. Pharmaceutical Props:
#      - Round bi-convex scored tablet (Dolo 650 style)
#      - Oblong film-coated scored caplet
#      - 3x2 Aluminum Foil + Thermoformed PVC Blister Pack (5 tablets + 1 popped)
# Exports:
#   - public/models/capsule-hero.glb (Draco compressed)
#   - public/models/pharma-props.glb (Draco compressed)
# Renders:
#   - docs/screenshots/v2-capsule-render.png (Cycles 1024x1024 beauty shot)
#   - public/images/capsule-poster.png (Cycles 768x768 web fallback poster)
# ==============================================================================

REPO_ROOT = "/workspace/medsaver-dev"
MODELS_DIR = os.path.join(REPO_ROOT, "public", "models")
IMAGES_DIR = os.path.join(REPO_ROOT, "public", "images")
SHOTS_DIR = os.path.join(REPO_ROOT, "docs", "screenshots")

random.seed(42)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_or_create_collection(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_to_collection(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def set_smooth(obj):
    mesh = obj.data
    if hasattr(mesh, "polygons"):
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()


def make_principled_material(
    name,
    base_color=(0.8, 0.8, 0.8, 1.0),
    metallic=0.0,
    roughness=0.3,
    ior=1.45,
    transmission=0.0,
    coat_weight=0.0,
    coat_roughness=0.05,
    emission_color=(0.0, 0.0, 0.0, 1.0),
    emission_strength=0.0,
    alpha=1.0,
    subsurface_weight=0.0,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (300, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (0, 0)
    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["IOR"].default_value = ior
    bsdf.inputs["Alpha"].default_value = alpha

    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission_color
    if "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = subsurface_weight

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_foil_normal_image():
    """Generates a small 256x256 seamless diamond-embossed foil normal map in memory."""
    size = 256
    img = bpy.data.images.new("TEX_Foil_Normal", width=size, height=size, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    pixels = [0.0] * (size * size * 4)

    freq = 16.0  # 16 diamond cells across the tile
    strength = 0.32
    for y in range(size):
        v = y / size
        for x in range(size):
            u = x / size
            # Diamond micro-emboss height gradient
            a = (u + v) * freq * 2.0 * math.pi
            b = (u - v) * freq * 2.0 * math.pi
            dh_du = (math.cos(a) + math.cos(b)) * strength
            dh_dv = (math.cos(a) - math.cos(b)) * strength
            nx = -dh_du
            ny = -dh_dv
            nz = 1.0
            inv = 1.0 / math.sqrt(nx * nx + ny * ny + nz * nz)
            idx = (y * size + x) * 4
            pixels[idx] = nx * inv * 0.5 + 0.5
            pixels[idx + 1] = ny * inv * 0.5 + 0.5
            pixels[idx + 2] = nz * inv * 0.5 + 0.5
            pixels[idx + 3] = 1.0

    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def build_materials():
    mats = {}

    # Deep gold lacquer (Branded side - #D99A2B): opaque metallic-leaning gold
    # under a full clear coat, matching the Three.js override in capsule-scanner-3d.tsx
    mats["amber_gelatin"] = make_principled_material(
        "MAT_Gelatin_Amber",
        base_color=(0.694, 0.323, 0.024, 1.0),
        metallic=0.5,
        roughness=0.2,
        ior=1.5,
        transmission=0.0,
        coat_weight=1.0,
        coat_roughness=0.06,
        emission_color=(0.043, 0.016, 0.002, 1.0),
        emission_strength=0.18,
    )

    # Phosphor green translucent gelatin (Jan Aushadhi side - #6BFF8E)
    mats["green_gelatin"] = make_principled_material(
        "MAT_Gelatin_Phosphor",
        base_color=(0.046, 0.814, 0.187, 1.0),
        metallic=0.0,
        roughness=0.14,
        ior=1.49,
        transmission=0.5,
        coat_weight=1.0,
        coat_roughness=0.03,
        emission_color=(0.25, 1.0, 0.52, 1.0),
        emission_strength=0.12,
        subsurface_weight=0.15,
    )

    # Metallic subtle seam ring / inner collar accent
    mats["collar_gold"] = make_principled_material(
        "MAT_Capsule_Rim_Amber",
        base_color=(1.0, 0.72, 0.28, 1.0),
        metallic=0.35,
        roughness=0.18,
        coat_weight=0.8,
        coat_roughness=0.05,
        emission_color=(1.0, 0.68, 0.22, 1.0),
        emission_strength=0.18,
    )

    # Granules (sustained-release micro-pellets)
    mats["granule_pearl"] = make_principled_material(
        "MAT_Granule_Pearl",
        base_color=(0.91, 0.96, 0.93, 1.0),
        roughness=0.20,
        coat_weight=0.7,
        coat_roughness=0.08,
    )
    mats["granule_amber"] = make_principled_material(
        "MAT_Granule_Amber",
        base_color=(1.0, 0.68, 0.20, 1.0),
        roughness=0.16,
        coat_weight=0.85,
        coat_roughness=0.06,
        emission_color=(1.0, 0.65, 0.18, 1.0),
        emission_strength=0.28,
    )
    mats["granule_green"] = make_principled_material(
        "MAT_Granule_Phosphor",
        base_color=(0.30, 1.0, 0.54, 1.0),
        roughness=0.16,
        coat_weight=0.85,
        coat_roughness=0.06,
        emission_color=(0.32, 1.0, 0.56, 1.0),
        emission_strength=0.34,
    )

    # Pressed matte-satin tablet (Round scored Dolo 650 style)
    mats["tablet_pressed"] = make_principled_material(
        "MAT_Tablet_Pressed",
        base_color=(0.88, 0.92, 0.89, 1.0),
        metallic=0.0,
        roughness=0.58,
        coat_weight=0.06,
        coat_roughness=0.35,
    )

    # Film-coated satin caplet (emerald-tinted generic caplet)
    mats["tablet_coated"] = make_principled_material(
        "MAT_Tablet_Coated",
        base_color=(0.65, 0.96, 0.76, 1.0),
        metallic=0.0,
        roughness=0.24,
        coat_weight=0.45,
        coat_roughness=0.12,
        emission_color=(0.30, 0.95, 0.52, 1.0),
        emission_strength=0.04,
    )

    # Amber-coated tablet for blister contrast
    mats["tablet_amber"] = make_principled_material(
        "MAT_Tablet_Amber",
        base_color=(0.98, 0.74, 0.34, 1.0),
        metallic=0.0,
        roughness=0.28,
        coat_weight=0.40,
        coat_roughness=0.14,
    )

    # Aluminum foil backing with diamond micro-emboss normal map
    foil_mat = make_principled_material(
        "MAT_Foil_Aluminum",
        base_color=(0.74, 0.82, 0.77, 1.0),
        metallic=0.92,
        roughness=0.26,
        coat_weight=0.15,
        coat_roughness=0.20,
    )
    nt = foil_mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex_img = nt.nodes.new("ShaderNodeTexImage")
    tex_img.image = create_foil_normal_image()
    tex_img.location = (-500, -200)
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.45
    nmap.location = (-220, -200)
    nt.links.new(tex_img.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    mats["foil"] = foil_mat

    # Thermoformed clear PVC blister dome
    mats["blister_pvc"] = make_principled_material(
        "MAT_Blister_PVC",
        base_color=(0.88, 1.0, 0.93, 1.0),
        metallic=0.0,
        roughness=0.07,
        ior=1.52,
        transmission=0.86,
        coat_weight=1.0,
        coat_roughness=0.02,
    )

    return mats


def create_revolved_shell(name, profile_rz, segments=64, dimple_z=None, dimple_count=6, dimple_depth=0.012, dimple_width=0.06):
    """
    Revolves a 2D (r, z) closed-loop or open-pole profile around the Z axis (Blender Z-up -> glTF Y-up).
    profile_rz: list of (r, z) ordered from outer apex -> outer wall -> rolled lip -> inner wall -> inner apex.
    """
    bm = bmesh.new()
    rings = []

    for r, z in profile_rz:
        if r <= 1e-5:
            v = bm.verts.new((0.0, 0.0, z))
            rings.append([v])
        else:
            ring = []
            for s in range(segments):
                ang = (2.0 * math.pi * s) / segments
                rr = r
                # Optional snap-fit circumferential locking dimples on outer wall
                if dimple_z is not None and abs(z - dimple_z) < dimple_width and r > 0.39:
                    # Smooth bell curve around dimple_z and around each dimple angle
                    z_factor = math.cos(((z - dimple_z) / dimple_width) * (math.pi * 0.5)) ** 2
                    ang_mod = (ang * dimple_count) % (2.0 * math.pi)
                    ang_dist = min(ang_mod, 2.0 * math.pi - ang_mod)
                    if ang_dist < 0.85:
                        a_factor = math.cos((ang_dist / 0.85) * (math.pi * 0.5)) ** 2
                        rr -= dimple_depth * z_factor * a_factor
                ring.append(bm.verts.new((rr * math.cos(ang), rr * math.sin(ang), z)))
            rings.append(ring)

    # Connect consecutive rings
    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        if len(r0) == 1 and len(r1) > 1:
            pole = r0[0]
            for s in range(segments):
                sn = (s + 1) % segments
                bm.faces.new((pole, r1[sn], r1[s]))
        elif len(r0) > 1 and len(r1) == 1:
            pole = r1[0]
            for s in range(segments):
                sn = (s + 1) % segments
                bm.faces.new((r0[s], r0[sn], pole))
        elif len(r0) > 1 and len(r1) > 1:
            for s in range(segments):
                sn = (s + 1) % segments
                bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    set_smooth(obj)
    return obj


def build_capsule_hero(mats):
    col = get_or_create_collection("COL_Capsule")

    # ==========================================================================
    # 1. UPPER CAP (Branded Amber) - wider radius (0.445), rolled mouth at z=0
    # ==========================================================================
    r_out = 0.445
    wall = 0.036
    r_in = r_out - wall
    cyl_h = 0.62  # cylinder barrel height from mouth z=0 to dome base

    cap_profile = []
    # Outer dome (apex at z = cyl_h + r_out down to z = cyl_h)
    dome_steps = 16
    for i in range(dome_steps + 1):
        theta = (math.pi * 0.5) * (i / dome_steps)
        r = r_out * math.sin(theta)
        z = cyl_h + r_out * math.cos(theta)
        cap_profile.append((r, z))

    # Outer barrel with subtle circumferential locking groove near z = 0.24
    barrel_zs = [0.54, 0.44, 0.34, 0.28, 0.24, 0.20, 0.14, 0.08, 0.035]
    for z in barrel_zs:
        groove = 0.008 * math.exp(-((z - 0.24) / 0.032) ** 2)
        cap_profile.append((r_out - groove, z))

    # Rolled bevel lip at mouth (z=0) with slight flare for realistic telescoping seam
    lip_mid_r = (r_out + r_in) * 0.5 + 0.004
    lip_rad = wall * 0.5
    lip_steps = 6
    for i in range(lip_steps + 1):
        ang = (math.pi * i) / lip_steps  # 0 (outer) -> pi (inner)
        r = lip_mid_r + lip_rad * math.cos(ang)
        z = 0.018 - lip_rad * math.sin(ang)
        cap_profile.append((r, z))

    # Inner wall back up to inner dome
    for z in [0.06, 0.20, 0.40, cyl_h]:
        cap_profile.append((r_in, z))

    # Inner dome to apex
    inner_dome_steps = 10
    for i in range(1, inner_dome_steps + 1):
        theta = (math.pi * 0.5) * (1.0 - i / inner_dome_steps)
        r = r_in * math.sin(theta)
        z = cyl_h + r_in * math.cos(theta)
        cap_profile.append((r, z))

    cap_obj = create_revolved_shell(
        "SM_Capsule_Cap_Amber",
        cap_profile,
        segments=64,
        dimple_z=0.24,
        dimple_count=6,
        dimple_depth=0.013,
        dimple_width=0.055,
    )
    cap_obj.data.materials.append(mats["amber_gelatin"])
    link_to_collection(cap_obj, col)

    # ==========================================================================
    # 2. LOWER BODY (Jan Aushadhi Phosphor Green) - narrower radius (0.415)
    #    telescopes cleanly inside the Amber Cap with a tapered lead-in chamfer
    # ==========================================================================
    b_out = 0.412
    b_wall = 0.034
    b_in = b_out - b_wall
    b_cyl = 0.72  # slightly taller body

    body_profile = []
    # Inner dome apex at bottom (z = -(b_cyl + b_in)) going up inner wall -> lip -> outer wall -> outer dome apex
    for i in range(inner_dome_steps + 1):
        theta = (math.pi * 0.5) * (i / inner_dome_steps)
        r = b_in * math.sin(theta)
        z = -(b_cyl + b_in * math.cos(theta))
        body_profile.append((r, z))

    for z in [-0.50, -0.25, -0.05, 0.05, 0.14]:
        body_profile.append((b_in, z))

    # Tapered lead-in top rim (extends +0.18 above z=0 so it visibly slots into the cap!)
    # Rolled inner-to-outer lip at z = +0.18
    taper_out = b_out - 0.016
    taper_mid_r = (taper_out + b_in) * 0.5
    taper_rad = (taper_out - b_in) * 0.5
    for i in range(lip_steps + 1):
        ang = math.pi - (math.pi * i) / lip_steps  # pi (inner) -> 0 (outer)
        r = taper_mid_r + taper_rad * math.cos(ang)
        z = 0.175 + taper_rad * math.sin(ang)
        body_profile.append((r, z))

    # Tapered shoulder from z=0.16 down to z=0.0 (where it meets the cap mouth)
    body_profile.append((b_out - 0.010, 0.12))
    body_profile.append((b_out - 0.002, 0.04))
    body_profile.append((b_out, 0.0))

    # Subtle locking groove on body at z = -0.06
    for z in [-0.04, -0.08, -0.14, -0.35, -0.55, -b_cyl]:
        groove = 0.006 * math.exp(-((z + 0.06) / 0.025) ** 2)
        body_profile.append((b_out - groove, z))

    # Outer bottom dome to apex
    for i in range(1, dome_steps + 1):
        theta = (math.pi * 0.5) * (1.0 - i / dome_steps)
        r = b_out * math.sin(theta)
        z = -(b_cyl + b_out * math.cos(theta))
        body_profile.append((r, z))

    body_obj = create_revolved_shell(
        "SM_Capsule_Body_Green",
        body_profile,
        segments=64,
    )
    body_obj.data.materials.append(mats["green_gelatin"])
    link_to_collection(body_obj, col)

    # ==========================================================================
    # 3. SUSTAINED-RELEASE MICRO-GRANULES (clustered inside lower green body)
    # ==========================================================================
    granule_specs = [
        ("SM_Granules_Pearl", mats["granule_pearl"], 32),
        ("SM_Granules_Green", mats["granule_green"], 24),
        ("SM_Granules_Amber", mats["granule_amber"], 18),
    ]
    placed = []
    for gname, gmat, count in granule_specs:
        bm = bmesh.new()
        added = 0
        attempts = 0
        while added < count and attempts < 800:
            attempts += 1
            rad = random.uniform(0.048, 0.074)
            z = random.uniform(-0.96, 0.06)
            # Maximum radial envelope inside the lower body cavity
            if z < -b_cyl:
                dz = abs(z + b_cyl)
                max_r = max(0.0, math.sqrt(max(0.0, (b_in - rad - 0.015) ** 2 - dz ** 2)))
            else:
                max_r = b_in - rad - 0.022
            if max_r <= 0.01:
                continue
            r_dist = max_r * math.sqrt(random.random())
            ang = random.uniform(0.0, 2.0 * math.pi)
            pos = Vector((r_dist * math.cos(ang), r_dist * math.sin(ang), z))

            # Non-overlapping check
            ok = True
            for p_pos, p_rad in placed:
                if (pos - p_pos).length < (rad + p_rad) * 0.96:
                    ok = False
                    break
            if not ok:
                continue
            placed.append((pos, rad))
            bmesh.ops.create_icosphere(
                bm,
                subdivisions=2,
                radius=rad,
                matrix=Matrix.Translation(pos),
            )
            added += 1

        mesh = bpy.data.meshes.new(gname)
        bm.to_mesh(mesh)
        bm.free()
        gobj = bpy.data.objects.new(gname, mesh)
        gobj.data.materials.append(gmat)
        set_smooth(gobj)
        link_to_collection(gobj, col)

    return cap_obj, body_obj


def create_scored_round_tablet(name, radius=0.46, half_band=0.065, dome_h=0.075, score_depth=0.045, score_width=0.055):
    """
    Clean quad-topology bi-convex round pharmaceutical tablet with beveled belly band
    and a crisp diametral score groove along the X axis (no booleans!).
    """
    bm = bmesh.new()
    nx = 24
    ny = 24
    # Build top and bottom dome grids mapped onto a disk (elliptical grid mapping)
    def disk_xy(u, v):
        # Shirley-Chiu / elliptical square-to-disk mapping for clean quads
        x = u * math.sqrt(max(0.0, 1.0 - 0.5 * v * v))
        y = v * math.sqrt(max(0.0, 1.0 - 0.5 * u * u))
        return x * radius, y * radius

    def top_z(x, y):
        r2 = (x * x + y * y) / (radius * radius)
        dome = dome_h * max(0.0, 1.0 - r2 * 0.92) ** 0.75
        # Subtle bevel near edge
        edge_t = max(0.0, (math.sqrt(r2) - 0.85) / 0.15)
        bevel = -0.015 * (edge_t ** 2)
        # V-shaped diametral score groove along X (y near 0)
        score = 0.0
        if abs(y) < score_width and abs(x) < radius * 0.92:
            t = 1.0 - abs(y) / score_width
            end_fade = 1.0 - max(0.0, (abs(x) - radius * 0.76) / (radius * 0.16)) ** 2
            score = -score_depth * (t ** 1.35) * max(0.0, end_fade)
        return half_band + dome + bevel + score

    def bot_z(x, y):
        r2 = (x * x + y * y) / (radius * radius)
        dome = dome_h * max(0.0, 1.0 - r2 * 0.92) ** 0.75
        edge_t = max(0.0, (math.sqrt(r2) - 0.85) / 0.15)
        bevel = -0.015 * (edge_t ** 2)
        return -(half_band + dome + bevel)

    top_grid = []
    bot_grid = []
    for iy in range(ny + 1):
        v = -1.0 + 2.0 * (iy / ny)
        # Concentrate vertices slightly near y=0 for crisp score line
        v = math.copysign(abs(v) ** 1.18, v)
        t_row = []
        b_row = []
        for ix in range(nx + 1):
            u = -1.0 + 2.0 * (ix / nx)
            x, y = disk_xy(u, v)
            t_row.append(bm.verts.new((x, y, top_z(x, y))))
            b_row.append(bm.verts.new((x, y, bot_z(x, y))))
        top_grid.append(t_row)
        bot_grid.append(b_row)

    # Top and bottom faces
    for iy in range(ny):
        for ix in range(nx):
            bm.faces.new((top_grid[iy][ix], top_grid[iy][ix + 1], top_grid[iy + 1][ix + 1], top_grid[iy + 1][ix]))
            bm.faces.new((bot_grid[iy][ix], bot_grid[iy + 1][ix], bot_grid[iy + 1][ix + 1], bot_grid[iy][ix + 1]))

    # Perimeter belly band (with mid-ring for clean silhouette)
    perim_top = []
    perim_bot = []
    for ix in range(nx):
        perim_top.append(top_grid[0][ix])
        perim_bot.append(bot_grid[0][ix])
    for iy in range(ny):
        perim_top.append(top_grid[iy][nx])
        perim_bot.append(bot_grid[iy][nx])
    for ix in range(nx, 0, -1):
        perim_top.append(top_grid[ny][ix])
        perim_bot.append(bot_grid[ny][ix])
    for iy in range(ny, 0, -1):
        perim_top.append(top_grid[iy][0])
        perim_bot.append(bot_grid[iy][0])

    n_perim = len(perim_top)
    mid_ring = []
    for i in range(n_perim):
        p = (perim_top[i].co + perim_bot[i].co) * 0.5
        mid_ring.append(bm.verts.new((p.x * 1.012, p.y * 1.012, 0.0)))

    for i in range(n_perim):
        inext = (i + 1) % n_perim
        bm.faces.new((perim_top[i], mid_ring[i], mid_ring[inext], perim_top[inext]))
        bm.faces.new((mid_ring[i], perim_bot[i], perim_bot[inext], mid_ring[inext]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    set_smooth(obj)
    return obj


def create_scored_caplet(name, length=1.12, width=0.46, half_band=0.075, dome_h=0.095):
    """Oblong film-coated pharmaceutical caplet with crisp central score line."""
    bm = bmesh.new()
    nx = 28
    ny = 16
    half_w = width * 0.5
    straight_half = max(0.05, length * 0.5 - half_w)

    def caplet_xy(u, v):
        # Elliptical disk stretched along X into a stadium/caplet shape
        dx = u * math.sqrt(max(0.0, 1.0 - 0.5 * v * v))
        dy = v * math.sqrt(max(0.0, 1.0 - 0.5 * u * u))
        x = dx * (length * 0.5)
        # Keep sides fuller like a pharmaceutical caplet
        y = dy * half_w * (1.0 + 0.14 * (1.0 - dx * dx))
        return x, y

    def surf_z(x, y, scored=True):
        # Distance from stadium spine
        sx = max(-straight_half, min(straight_half, x))
        d2 = ((x - sx) ** 2 + y * y) / (half_w * half_w)
        d2 = min(1.0, d2)
        dome = dome_h * max(0.0, 1.0 - d2 * 0.90) ** 0.7
        score = 0.0
        if scored and abs(x) < 0.048 and abs(y) < half_w * 0.88:
            t = 1.0 - abs(x) / 0.048
            score = -0.048 * (t ** 1.3)
        return half_band + dome + score

    top_grid, bot_grid = [], []
    for iy in range(ny + 1):
        v = -1.0 + 2.0 * (iy / ny)
        t_row, b_row = [], []
        for ix in range(nx + 1):
            u = -1.0 + 2.0 * (ix / nx)
            u = math.copysign(abs(u) ** 1.15, u)
            x, y = caplet_xy(u, v)
            t_row.append(bm.verts.new((x, y, surf_z(x, y, True))))
            b_row.append(bm.verts.new((x, y, -surf_z(x, y, False))))
        top_grid.append(t_row)
        bot_grid.append(b_row)

    for iy in range(ny):
        for ix in range(nx):
            bm.faces.new((top_grid[iy][ix], top_grid[iy][ix + 1], top_grid[iy + 1][ix + 1], top_grid[iy + 1][ix]))
            bm.faces.new((bot_grid[iy][ix], bot_grid[iy + 1][ix], bot_grid[iy + 1][ix + 1], bot_grid[iy][ix + 1]))

    perim_top, perim_bot = [], []
    for ix in range(nx):
        perim_top.append(top_grid[0][ix]); perim_bot.append(bot_grid[0][ix])
    for iy in range(ny):
        perim_top.append(top_grid[iy][nx]); perim_bot.append(bot_grid[iy][nx])
    for ix in range(nx, 0, -1):
        perim_top.append(top_grid[ny][ix]); perim_bot.append(bot_grid[ny][ix])
    for iy in range(ny, 0, -1):
        perim_top.append(top_grid[iy][0]); perim_bot.append(bot_grid[iy][0])

    n_perim = len(perim_top)
    mid_ring = [bm.verts.new(((perim_top[i].co + perim_bot[i].co) * 0.5) * Vector((1.008, 1.015, 0.0))) for i in range(n_perim)]
    for i in range(n_perim):
        inext = (i + 1) % n_perim
        bm.faces.new((perim_top[i], mid_ring[i], mid_ring[inext], perim_top[inext]))
        bm.faces.new((mid_ring[i], perim_bot[i], perim_bot[inext], mid_ring[inext]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    set_smooth(obj)
    return obj


def build_blister_pack(mats, col):
    """
    3x2 Aluminum Foil + Thermoformed PVC Blister Pack with 5 seated tablets
    and 1 empty/popped cavity for authentic storytelling.
    """
    pack_w = 2.20
    pack_h = 1.45
    foil_t = 0.018

    # 1. Rounded aluminum foil backing card
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(pack_w, pack_h, foil_t), verts=bm.verts)
    # Bevel vertical corners for rounded pharmaceutical blister card
    vert_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 0.005]
    bmesh.ops.bevel(bm, geom=vert_edges, offset=0.14, segments=5, affect="EDGES", clamp_overlap=True)

    # Box-project UVs so diamond micro-emboss normal map tiles cleanly
    uv_layer = bm.loops.layers.uv.new("UVMap")
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            loop[uv_layer].uv = (co.x * 1.6, co.y * 1.6)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    foil_mesh = bpy.data.meshes.new("SM_Blister_Foil")
    bm.to_mesh(foil_mesh)
    bm.free()
    foil_obj = bpy.data.objects.new("SM_Blister_Foil", foil_mesh)
    foil_obj.data.materials.append(mats["foil"])
    set_smooth(foil_obj)
    link_to_collection(foil_obj, col)

    # 2. Thermoformed PVC blister domes (3x2 grid)
    centers = []
    for ix, x in enumerate([-0.68, 0.0, 0.68]):
        for iy, y in enumerate([-0.34, 0.34]):
            centers.append((x, y, ix == 2 and iy == 1))  # top-right cavity is empty/popped

    pvc_bm = bmesh.new()
    for (cx, cy, is_empty) in centers:
        # Build smooth rounded dome cavity on top of foil (z >= foil_t/2)
        dome_r = 0.255
        dome_h = 0.165 if not is_empty else 0.11  # slightly dented if popped
        segs = 28
        rings_n = 7
        rings = []
        for ir in range(rings_n + 1):
            t = ir / rings_n  # 0 (base flange) -> 1 (top)
            if ir == 0:
                r = dome_r * 1.12
                z = foil_t * 0.5
            else:
                ang = (math.pi * 0.5) * (ir / rings_n)
                r = dome_r * math.cos(ang * 0.96)
                z = foil_t * 0.5 + dome_h * math.sin(ang)
            if r < 1e-4:
                v = pvc_bm.verts.new((cx, cy, z))
                rings.append([v])
            else:
                ring = []
                for s in range(segs):
                    a = (2.0 * math.pi * s) / segs
                    ring.append(pvc_bm.verts.new((cx + r * math.cos(a), cy + r * math.sin(a), z)))
                rings.append(ring)

        for i in range(len(rings) - 1):
            r0, r1 = rings[i], rings[i + 1]
            if len(r1) == 1:
                for s in range(segs):
                    sn = (s + 1) % segs
                    pvc_bm.faces.new((r0[s], r0[sn], r1[0]))
            else:
                for s in range(segs):
                    sn = (s + 1) % segs
                    pvc_bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    bmesh.ops.recalc_face_normals(pvc_bm, faces=pvc_bm.faces)
    pvc_mesh = bpy.data.meshes.new("SM_Blister_PVC")
    pvc_bm.to_mesh(pvc_mesh)
    pvc_bm.free()
    pvc_obj = bpy.data.objects.new("SM_Blister_PVC", pvc_mesh)
    pvc_obj.data.materials.append(mats["blister_pvc"])
    set_smooth(pvc_obj)
    link_to_collection(pvc_obj, col)

    # 3. Seated pills inside the 5 filled cavities
    pill_objs = []
    for idx, (cx, cy, is_empty) in enumerate(centers):
        if is_empty:
            continue
        p = create_scored_round_tablet(
            f"SM_Blister_Pill_{idx}",
            radius=0.195,
            half_band=0.032,
            dome_h=0.038,
            score_depth=0.018,
            score_width=0.025,
        )
        p.location = (cx, cy, foil_t * 0.5 + 0.068)
        p.rotation_euler = (0.0, 0.0, idx * 0.55)
        p.data.materials.append(mats["tablet_amber"] if idx < 2 else mats["tablet_coated"])
        link_to_collection(p, col)
        pill_objs.append(p)

    return [foil_obj, pvc_obj] + pill_objs


def build_props(mats):
    col = get_or_create_collection("COL_Props")

    # Round scored tablet (Dolo 650 style)
    round_tab = create_scored_round_tablet("SM_Tablet_Round_Scored")
    round_tab.location = (-1.65, 0.0, 0.0)
    round_tab.data.materials.append(mats["tablet_pressed"])
    link_to_collection(round_tab, col)

    # Oblong film-coated scored caplet
    caplet = create_scored_caplet("SM_Tablet_Caplet_Scored")
    caplet.location = (1.65, 0.0, 0.0)
    caplet.data.materials.append(mats["tablet_coated"])
    link_to_collection(caplet, col)

    # 3x2 Blister pack centered at origin
    blister_objs = build_blister_pack(mats, col)

    return [round_tab, caplet] + blister_objs


def export_collection_glb(collection_name, filepath):
    bpy.ops.object.select_all(action="DESELECT")
    col = bpy.data.collections[collection_name]
    tri_total = 0
    for obj in col.objects:
        obj.select_set(True)
        if obj.type == "MESH":
            tri_total += sum(len(p.vertices) - 2 for p in obj.data.polygons)

    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    size_kb = os.path.getsize(filepath) / 1024.0
    print(f"[EXPORT] {os.path.basename(filepath)} | {len(col.objects)} objs | {tri_total} tris | {size_kb:.1f} KB")
    return tri_total, size_kb


def setup_hero_beauty_render(cap_obj, body_obj, mats):
    """
    Sets up a Product Hero Shot studio rig (per lighting/references/cinematic-light-rigs.md)
    and renders the split capsule with glowing Paracetamol molecule inside on obsidian #070B09.
    """
    # Hide props collection for the hero capsule beauty render
    bpy.data.collections["COL_Props"].hide_render = True

    # Pose capsule split open at a heroic angle
    cap_obj.location = (0.0, 0.0, 0.62)
    cap_obj.rotation_euler = (math.radians(-6), math.radians(14), math.radians(12))
    body_obj.location = (0.0, 0.0, -0.56)
    body_obj.rotation_euler = (math.radians(5), math.radians(-10), math.radians(-8))

    # Also shift granules down with the body
    for obj in bpy.data.collections["COL_Capsule"].objects:
        if obj.name.startswith("SM_Granules_"):
            obj.location = body_obj.location
            obj.rotation_euler = body_obj.rotation_euler

    # Build a crisp glowing Paracetamol molecule inside the gap for the beauty render
    mol_col = get_or_create_collection("COL_RenderMolecule")
    mat_c = make_principled_material("MAT_Mol_C", (0.85, 0.96, 0.90, 1.0), 0.15, 0.22, emission_color=(0.35, 1.0, 0.56, 1.0), emission_strength=0.45)
    mat_o = make_principled_material("MAT_Mol_O", (1.0, 0.68, 0.24, 1.0), 0.10, 0.18, emission_color=(1.0, 0.65, 0.18, 1.0), emission_strength=1.4)
    mat_n = make_principled_material("MAT_Mol_N", (0.35, 1.0, 0.58, 1.0), 0.10, 0.18, emission_color=(0.35, 1.0, 0.58, 1.0), emission_strength=1.5)
    mat_bond = make_principled_material("MAT_Mol_Bond", (0.50, 0.95, 0.68, 1.0), 0.20, 0.25, emission_color=(0.35, 1.0, 0.56, 1.0), emission_strength=0.55)

    # Benzene ring + OH + NH-CO-CH3 (scaled to sit inside the gap around Z=0.05)
    s = 0.195
    atoms = [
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
    bonds = [(0,1),(1,2),(2,3),(3,4),(4,5),(5,0),(0,6),(3,7),(7,8),(8,9),(8,10)]
    mol_offset = Vector((0.0, 0.0, 0.16))
    mol_rot = Euler((math.radians(10), math.radians(-14), math.radians(24)), "XYZ").to_matrix()

    atom_pts = []
    for i, (ax, ay, az, elem) in enumerate(atoms):
        pt = mol_rot @ (Vector((ax, ay, az)) * s) + mol_offset
        atom_pts.append(pt)
        rad = 0.068 if elem != "C" else 0.056
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=rad)
        m = bpy.data.meshes.new(f"MolAtom_{i}")
        bm.to_mesh(m); bm.free()
        o = bpy.data.objects.new(f"MolAtom_{i}", m)
        o.location = pt
        o.data.materials.append(mat_o if elem == "O" else (mat_n if elem == "N" else mat_c))
        set_smooth(o)
        link_to_collection(o, mol_col)

    for bi, (a, b) in enumerate(bonds):
        p0, p1 = atom_pts[a], atom_pts[b]
        diff = p1 - p0
        length = diff.length
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=12, radius1=0.020, radius2=0.020, depth=length)
        m = bpy.data.meshes.new(f"MolBond_{bi}")
        bm.to_mesh(m); bm.free()
        o = bpy.data.objects.new(f"MolBond_{bi}", m)
        o.location = (p0 + p1) * 0.5
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(diff.normalized())
        o.data.materials.append(mat_bond)
        set_smooth(o)
        link_to_collection(o, mol_col)

    # Studio World (#070B09 obsidian dark ambient)
    world = bpy.data.worlds.new("World_MedSaver")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.004, 0.010, 0.007, 1.0)
    bg.inputs["Strength"].default_value = 0.75

    # Lighting collection: Product Hero Shot 3-point + dual rim lights
    lgt_col = get_or_create_collection("COL_Lighting")

    def add_area_light(name, loc, target, energy, color, size, size_y=None):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.color = color
        ld.shape = "RECTANGLE" if size_y else "SQUARE"
        ld.size = size
        if size_y:
            ld.size_y = size_y
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        direction = Vector(target) - Vector(loc)
        lo.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        link_to_collection(lo, lgt_col)
        return lo

    # Key softbox (crisp specular stripe down the glossy gelatin)
    add_area_light("LGT_Key", (2.6, -3.4, 2.8), (0, 0, 0.0), 160.0, (1.0, 0.98, 0.95), 1.4, 2.8)
    # Amber left/top rim light
    add_area_light("LGT_Rim_Amber", (-3.2, 1.8, 2.4), (0, 0, 0.6), 240.0, (1.0, 0.68, 0.22), 1.8, 1.8)
    # Phosphor green right/bottom rim light
    add_area_light("LGT_Rim_Green", (3.0, 2.0, -2.0), (0, 0, -0.6), 220.0, (0.35, 1.0, 0.56), 1.8, 1.8)
    # Soft cool fill from front-left
    add_area_light("LGT_Fill", (-2.8, -3.0, -0.8), (0, 0, 0.0), 38.0, (0.78, 0.96, 0.86), 2.5)

    # 85mm telephoto Product Hero Camera
    cam_data = bpy.data.cameras.new("CAM_Hero")
    cam_data.lens = 85.0
    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = 9.2
    cam_data.dof.aperture_fstop = 4.0
    cam_obj = bpy.data.objects.new("CAM_Hero", cam_data)
    cam_obj.location = (0.0, -9.2, 0.08)
    cam_obj.rotation_euler = (Vector((0, 0, 0.05)) - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
    link_to_collection(cam_obj, lgt_col)
    bpy.context.scene.camera = cam_obj

    # Cycles CPU + OpenImageDenoise + AgX
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 64
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.transmission_bounces = 8
    scene.cycles.glossy_bounces = 6
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass

    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    # 1. Beauty render (960x960)
    scene.render.resolution_x = 960
    scene.render.resolution_y = 960
    scene.render.resolution_percentage = 100
    beauty_path = os.path.join(SHOTS_DIR, "v2-capsule-render.png")
    scene.render.filepath = beauty_path
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] Saved beauty render: {beauty_path} ({os.path.getsize(beauty_path)/1024:.1f} KB)")

    # 2. Poster fallback (640x640)
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    poster_path = os.path.join(IMAGES_DIR, "capsule-poster.png")
    scene.render.filepath = poster_path
    bpy.ops.render.render(write_still=True)
    print(f"[RENDER] Saved web poster: {poster_path} ({os.path.getsize(poster_path)/1024:.1f} KB)")


def main():
    clear_scene()
    mats = build_materials()
    cap_obj, body_obj = build_capsule_hero(mats)
    build_props(mats)

    # Export clean unposed hero capsule + props GLBs BEFORE posing for the beauty render
    export_collection_glb("COL_Capsule", os.path.join(MODELS_DIR, "capsule-hero.glb"))
    export_collection_glb("COL_Props", os.path.join(MODELS_DIR, "pharma-props.glb"))

    # Render Cycles beauty still & static fallback poster
    setup_hero_beauty_render(cap_obj, body_obj, mats)


if __name__ == "__main__":
    main()
