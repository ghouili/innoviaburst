"""InnoviaBurst V2 signature sculptures.

blender -b --factory-startup -P sculpt.py -- <variant A|B|C> <mode> <outdir> [hdri]
mode: dark | light | exploded | export | all-renders

Every component is its own object (named, with custom props) so the web
exploded animation keeps working after export. Props use glTF (Y-up) axes.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
VARIANT, MODE, OUT = argv[0], argv[1], argv[2]
HDRI = argv[3] if len(argv) > 3 else None
SAMPLES = int(os.environ.get('SAMPLES', '96'))
RES = int(os.environ.get('RES', '1100'))
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COLL = bpy.data.collections.new('Sculpture'); scene.collection.children.link(COLL)

# ---------------------------------------------------------------- materials
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def material(name, base, metal, rough, coat=0.0, aniso=0.0, trans=0.0, ior=1.5, emit=None, emit_str=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = 0.08
    b.inputs['Anisotropic'].default_value = aniso
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['IOR'].default_value = ior
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_str
    return m

M = {
    'Titanium':  material('Titanium',  srgb('#9a9fa5'), 1.0, 0.30, aniso=0.65),
    'Graphite':  material('Graphite',  srgb('#26282d'), 1.0, 0.38, coat=0.3),
    'Ceramic':   material('Ceramic',   srgb('#f3f1eb'), 0.0, 0.34, coat=0.7),
    'Glass':     material('Glass',     (0.97, 0.975, 0.98), 0.0, 0.02, trans=1.0, ior=1.47),
    'Vermilion': material('Vermilion', srgb('#ff5c35'), 0.2, 0.28, coat=0.8),
    'Spark':     material('Spark',     srgb('#ff5c35'), 0.0, 0.4, emit=srgb('#ff6a40'), emit_str=18.0),
}

# ---------------------------------------------------------------- helpers
def gl(v):  # Blender Z-up -> glTF Y-up
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]

def finish(obj, mat, role, layer, explode=(0, 0, 0), **props):
    obj.data.materials.append(M[mat])
    obj['role'] = role; obj['layer'] = layer; obj['material'] = mat
    obj['explode'] = gl(explode)
    for k, v in props.items(): obj[k] = v
    for p in obj.data.polygons: p.use_smooth = True
    return obj

def add_uv(bm, kind):
    """lathe: u follows the turning direction (concentric brushing), v follows
    the profile. planar: XY projection. Needed for web anisotropy/tangents."""
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        if kind == 'lathe':
            us = [(math.atan2(l.vert.co.y, l.vert.co.x) / (2 * math.pi)) % 1.0 for l in f.loops]
            wrap = max(us) - min(us) > 0.5
            for l, u in zip(f.loops, us):
                if wrap and u < 0.5: u += 1.0
                l[uv].uv = (u * 4.0, l.vert.co.z + l.vert.co.xy.length)
        else:
            for l in f.loops: l[uv].uv = (l.vert.co.x, l.vert.co.y)

def link(name, bm, uv='planar'):
    add_uv(bm, uv)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); COLL.objects.link(ob); return ob

def lathe(name, profile, segs=128):
    """profile: list of (r, z, smooth). Hard corners split the vertex rings so
    machined edges stay crisp; smooth points share rings (domes, fillets)."""
    bm = bmesh.new()
    rings = []
    def ring(r, z):
        if r < 1e-4:
            v = bm.verts.new((0, 0, z)); return [v] * segs
        return [bm.verts.new((r * math.cos(2 * math.pi * i / segs), r * math.sin(2 * math.pi * i / segs), z)) for i in range(segs)]
    prev = None
    for i in range(len(profile) - 1):
        r0, z0, s0 = profile[i]; r1, z1, _ = profile[i + 1]
        a = prev if (prev is not None and s0) else ring(r0, z0)
        b = ring(r1, z1)
        for k in range(segs):
            k2 = (k + 1) % segs
            quad = [a[k], a[k2], b[k2], b[k]]
            uniq = list(dict.fromkeys(quad))
            if len(uniq) >= 3:
                try: bm.faces.new(uniq)
                except ValueError: pass
        prev = b
    bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.co.xy.length < 1e-4], dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return link(name, bm, 'lathe')

def chamfer_profile(pts, c=0.012):
    """Turn a hard polygon profile [(r,z)...] into one with small 45deg
    chamfers on every corner (highlights catch on them)."""
    out = []
    n = len(pts)
    for i, p in enumerate(pts):
        p = Vector(p)
        if i == 0 or i == n - 1: out.append((p.x, p.y, False)); continue
        a = (Vector(pts[i - 1]) - p).normalized(); b = (Vector(pts[i + 1]) - p).normalized()
        out.append(((p + a * c).x, (p + a * c).y, False)); out.append(((p + b * c).x, (p + b * c).y, False))
    return out

def extrude2d(name, outline, depth, bevel=0.01, z=0.0):
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for x, y in outline]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    top = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, 0, depth))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = link(name, bm)
    if bevel:
        md = ob.modifiers.new('Bevel', 'BEVEL'); md.width = bevel; md.segments = 3; md.limit_method = 'ANGLE'; md.harden_normals = True
        wn = ob.modifiers.new('WN', 'WEIGHTED_NORMAL'); wn.keep_sharp = True
    return ob

def stadium(length, width, n=24):
    r = width / 2; pts = []
    for i in range(n + 1):
        a = -math.pi / 2 + math.pi * i / n; pts.append((length - r + r * math.cos(a), r * math.sin(a)))
    for i in range(n + 1):
        a = math.pi / 2 + math.pi * i / n; pts.append((r * math.cos(a), r * math.sin(a)))
    return pts

def uv_sphere(name, r, loc, seg=48):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r)
    ob = link(name, bm); ob.location = loc; return ob

# ---------------------------------------------------------------- variant A: Core Cell
def variant_A():
    """Machined stack: graphite plinth, ceramic collar, vermilion band,
    titanium body wrapped in 16 slats, graphite bezel, optical glass dome
    holding the spark. Explodes vertically like an assembly drawing."""
    parts = [
        ('A_plinth', 'Graphite', 'Plinth', 1, [(0, -1.02), (1.06, -1.02), (1.14, -0.96), (1.14, -0.86), (1.08, -0.82), (0, -0.82)], -0.55),
        ('A_base_ring', 'Titanium', 'Base ring', 2, [(0.55, -0.80), (1.02, -0.80), (1.04, -0.78), (1.04, -0.70), (1.00, -0.69), (1.00, -0.66), (1.03, -0.65), (1.03, -0.62), (0.55, -0.62)], -0.32),
        ('A_collar', 'Ceramic', 'Ceramic collar', 3, [(0.55, -0.60), (0.97, -0.60), (1.00, -0.56), (1.00, -0.36), (0.97, -0.32), (0.55, -0.32)], -0.14),
        ('A_band', 'Vermilion', 'Signal band', 4, [(0.6, -0.30), (0.985, -0.30), (0.985, -0.255), (0.6, -0.255)], 0.02),
        ('A_body', 'Titanium', 'Titanium body', 5, [(0.55, -0.24), (0.90, -0.24), (0.93, -0.21), (0.93, 0.30), (0.90, 0.34), (0.55, 0.34)], 0.20),
        ('A_bezel', 'Graphite', 'Bezel', 6, [(0.55, 0.36), (0.99, 0.36), (1.02, 0.39), (1.02, 0.44), (0.90, 0.50), (0.72, 0.50), (0.72, 0.47), (0.55, 0.47)], 0.52),
    ]
    for name, mat, label, layer, prof, ez in parts:
        ob = lathe(name, chamfer_profile(prof, 0.01))
        finish(ob, mat, label, layer, explode=(0, 0, ez))
    # slats around the body (they slide out radially when exploded)
    n = 36
    for i in range(n):
        a = 2 * math.pi * i / n
        ob = extrude2d(f'A_slat_{i:02d}', [(-0.022, 0), (0.022, 0), (0.022, 0.52), (-0.022, 0.52)], 0.045, bevel=0.008)
        ob.rotation_euler = (math.pi / 2, 0, a + math.pi / 2)
        ob.location = (0.935 * math.cos(a), 0.935 * math.sin(a), -0.22)
        # extrude2d builds in XY then we stand it up; outward = (cos a, sin a)
        finish(ob, 'Titanium', 'Slat', 5, explode=(0.55 * math.cos(a), 0.55 * math.sin(a), 0.20), radial=1)
    # glass dome (smooth profile)
    dome = [(0.70, 0.50, False)]
    for k in range(0, 33):
        t = k / 32 * math.pi / 2
        dome.append((0.70 * math.cos(t) + 0.0001, 0.50 + 0.46 * math.sin(t), True))
    dome_in = [(0.66 * math.cos(t) + 0.0001, 0.50 + 0.42 * math.sin(t), True) for t in [(32 - k) / 32 * math.pi / 2 for k in range(33)]]
    prof = dome + dome_in + [(0.66, 0.50, False), (0.70, 0.50, False)]
    ob = lathe('A_dome', prof, segs=96); finish(ob, 'Glass', 'Optical dome', 7, explode=(0, 0, 1.05))
    floor = lathe('A_floor', chamfer_profile([(0, 0.47), (0.70, 0.47), (0.70, 0.50), (0, 0.50)], 0.006))
    finish(floor, 'Graphite', 'Core floor', 6, explode=(0, 0, 0.52))
    pin = lathe('A_pin', chamfer_profile([(0, 0.50), (0.05, 0.50), (0.05, 0.62), (0.03, 0.66), (0, 0.66)], 0.006), segs=48)
    finish(pin, 'Titanium', 'Ignition pin', 7, explode=(0, 0, 0.78))
    sp = uv_sphere('A_spark', 0.10, (0, 0, 0.74)); finish(sp, 'Spark', 'Spark', 8, explode=(0, 0, 1.28), spark=1)

# ---------------------------------------------------------------- variant B: Burst Deck
def variant_B():
    """A pivoting deck of machined leaves, like a precision swatch fan.
    Closed it is a monolith; the burst fans the leaves around the pivot."""
    mats = ['Graphite', 'Titanium', 'Graphite', 'Titanium', 'Vermilion', 'Titanium', 'Graphite', 'Titanium', 'Ceramic']
    n = len(mats); L, W, T, gap = 2.5, 0.56, 0.055, 0.012
    fan_total = math.radians(150)
    for i, mat in enumerate(mats):
        out = stadium(L, W)
        # cut a pivot-centred profile: leaf origin sits on the pivot
        ob = extrude2d(f'B_leaf_{i:02d}', [(x - W / 2, y) for x, y in out], T, bevel=0.012)
        z = -n * (T + gap) / 2 + i * (T + gap)
        ob.location = (0, 0, z)
        finish(ob, mat, 'Leaf', 2 + (i % 3), explode=(0, 0, (i - n / 2) * 0.14),
               fan=round(-fan_total / 2 + fan_total * i / (n - 1), 4), pivot=1)
    pin = lathe('B_pin', chamfer_profile([(0, -0.40), (0.11, -0.40), (0.11, 0.40), (0, 0.40)], 0.01), segs=64)
    finish(pin, 'Titanium', 'Pivot pin', 1, explode=(0, 0, 0))
    for s, z in ((1, 0.40), (-1, -0.40)):
        cap = lathe(f'B_cap_{"top" if s > 0 else "bot"}', chamfer_profile([(0, z), (0.19, z), (0.19, z + s * 0.07), (0.16, z + s * 0.10), (0, z + s * 0.10)][::(1 if s > 0 else -1)], 0.012), segs=64)
        finish(cap, 'Vermilion' if s > 0 else 'Graphite', 'Pivot cap', 6, explode=(0, 0, s * 0.95))
    lens = lathe('B_lens', [(0, 0.50, False)] + [(0.15 * math.cos(t), 0.50 + 0.07 * math.sin(t), True) for t in [k / 16 * math.pi / 2 for k in range(17)]][::-1][::-1], segs=64)
    finish(lens, 'Glass', 'Lens', 7, explode=(0, 0, 1.25))
    sp = lathe('B_spark', chamfer_profile([(0, 0.50), (0.07, 0.50), (0.07, 0.515), (0, 0.515)], 0.004), segs=48); finish(sp, 'Spark', 'Spark', 8, explode=(0, 0, 1.2), spark=1)

# ---------------------------------------------------------------- variant C: Aperture
def variant_C():
    """A lens-like disc: ceramic back, graphite housing, nine titanium iris
    blades, optical lens. The burst opens the iris and separates the layers."""
    back = lathe('C_back', chamfer_profile([(0, -0.30), (1.18, -0.30), (1.24, -0.25), (1.24, -0.16), (1.20, -0.12), (0, -0.12)], 0.012))
    finish(back, 'Ceramic', 'Ceramic back', 1, explode=(0, 0, -0.70))
    housing = lathe('C_housing', chamfer_profile([(0.98, -0.12), (1.22, -0.12), (1.22, 0.10), (1.18, 0.16), (1.04, 0.16), (1.04, 0.12), (0.98, 0.10)], 0.01))
    finish(housing, 'Graphite', 'Housing', 2, explode=(0, 0, -0.25))
    idx = lathe('C_index', chamfer_profile([(1.222, -0.03), (1.245, -0.03), (1.245, 0.02), (1.222, 0.02)], 0.004))
    finish(idx, 'Vermilion', 'Index ring', 2, explode=(0, 0, -0.25))
    n = 9
    for i in range(n):
        a = 2 * math.pi * i / n
        # crescent blade outline in local space, origin at pivot
        pts = []
        for k in range(25):
            t = k / 24; ang = math.radians(-10 + 120 * t)
            pts.append((0.0 + 1.02 * math.cos(ang) - 1.02, 1.02 * math.sin(ang) * 0.95))
        for k in range(25):
            t = 1 - k / 24; ang = math.radians(-10 + 120 * t)
            pts.append((0.0 + 0.72 * math.cos(ang) - 1.02 + 0.18, 0.72 * math.sin(ang) * 0.95 + 0.10))
        ob = extrude2d(f'C_blade_{i:02d}', pts, 0.022, bevel=0.006)
        ob.location = (1.02 * math.cos(a), 1.02 * math.sin(a), -0.08 + i * 0.008)
        ob.rotation_euler = (0, 0, a)
        finish(ob, 'Titanium', 'Iris blade', 3, explode=(0, 0, 0.12 + i * 0.03), iris=round(math.radians(38), 4), pivot=1)
    lens = [(0.0, 0.10, True)]
    prof = [(0.60 * math.sin(t), 0.10 + 0.26 * math.cos(t), True) for t in [k / 24 * math.pi / 2 for k in range(25)]]
    prof += [(0.60, 0.04, False)]
    prof += [(0.60 * math.cos(t), 0.04 - 0.10 * math.sin(t), True) for t in [k / 16 * math.pi / 2 for k in range(1, 17)]]
    ob = lathe('C_lens', prof, segs=96); finish(ob, 'Glass', 'Optical lens', 5, explode=(0, 0, 0.95))
    sp = uv_sphere('C_spark', 0.11, (0, 0, -0.02)); finish(sp, 'Spark', 'Spark', 4, explode=(0, 0, 0.55), spark=1)

{'A': variant_A, 'B': variant_B, 'C': variant_C}[VARIANT]()

# ---------------------------------------------------------------- export
def export():
    for o in COLL.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'sculpture-{VARIANT}.glb'), export_format='GLB',
                              use_selection=True, export_apply=True, export_extras=True,
                              export_cameras=False, export_lights=False, export_yup=True)

# ---------------------------------------------------------------- staging
def stage(theme, exploded):
    if exploded:
        for o in COLL.objects:
            e = o.get('explode'); o.location += Vector((e[0], -e[2], e[1]))
            if 'fan' in o: o.rotation_euler.z += o['fan']
            if 'iris' in o: o.rotation_euler.z += o['iris']
    pose = {'A': (math.radians(-6), 0), 'B': (math.radians(62), math.radians(-30)), 'C': (math.radians(62), math.radians(-14))}[VARIANT]
    root = bpy.data.objects.new('Root', None); COLL.objects.link(root)
    for o in list(COLL.objects):
        if o is not root: o.parent = root
    root.rotation_euler = (pose[0], 0, pose[1] + math.radians(18))
    if VARIANT == 'B' and not exploded:
        for o in COLL.objects:
            if 'fan' in o: o.rotation_euler.z += o['fan'] * 0.45
    if VARIANT == 'C' and not exploded:
        for o in COLL.objects:
            if 'iris' in o: o.rotation_euler.z += o['iris'] * 0.5
    bg = srgb('#101114') if theme == 'dark' else srgb('#f3f1eb')
    # cyclorama: floor toward camera (-Y), rounded cove, back wall (+Y)
    bm = bmesh.new(); floor_z = -1.35; R = 3.0; pts = [(-14, floor_z)]
    for k in range(17):
        t = k / 16 * math.pi / 2
        pts.append((4 + R * math.sin(t), floor_z + R * (1 - math.cos(t))))
    pts.append((4 + R, 10))
    verts = [[bm.verts.new((-16, y, z)), bm.verts.new((16, y, z))] for y, z in pts]
    for i in range(len(verts) - 1):
        bm.faces.new([verts[i][0], verts[i][1], verts[i + 1][1], verts[i + 1][0]])
    cyc = link('Cyc', bm)
    for p in cyc.data.polygons: p.use_smooth = True
    cm = material('Cyc', bg, 0.0, 0.6); cyc.data.materials.append(cm)
    if VARIANT == 'C': cyc.location.z -= 0.4
    # world
    w = bpy.data.worlds.new('W'); scene.world = w; w.use_nodes = True
    nt = w.node_tree; bgn = nt.nodes['Background']
    if HDRI:
        env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
        mapping = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
        mapping.inputs['Rotation'].default_value[2] = math.radians(120)
        nt.links.new(tc.outputs['Generated'], mapping.inputs['Vector']); nt.links.new(mapping.outputs['Vector'], env.inputs['Vector'])
        nt.links.new(env.outputs['Color'], bgn.inputs['Color'])
        bgn.inputs['Strength'].default_value = 0.55 if theme == 'dark' else 0.9
    # softboxes
    def area(name, loc, rot, size, energy, color=(1, 1, 1), shape='RECTANGLE', sy=None):
        d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.color = color; d.shape = shape
        d.size = size; d.size_y = sy or size
        o = bpy.data.objects.new(name, d); scene.collection.objects.link(o); o.location = loc; o.rotation_euler = rot
        return o
    key_e = 650 if theme == 'dark' else 520
    area('Key', (3.4, -3.2, 4.2), (math.radians(48), 0, math.radians(46)), 2.6, key_e, sy=1.4)
    area('StripL', (-4.2, 0.8, 1.6), (math.radians(90), 0, math.radians(-100)), 0.35, 420 if theme == 'dark' else 160, sy=4.5)
    area('StripR', (4.0, 1.6, 1.2), (math.radians(90), 0, math.radians(105)), 0.35, 300 if theme == 'dark' else 120, sy=4.0)
    area('Top', (0, 0.5, 5.5), (0, 0, 0), 3.0, 260)
    # camera
    cam = bpy.data.cameras.new('Cam'); cam.lens = 85 if VARIANT != 'B' else 70
    cam.dof.use_dof = True; cam.dof.aperture_fstop = 8.0
    co = bpy.data.objects.new('Cam', cam); scene.collection.objects.link(co); scene.camera = co
    dist = 11.5 if exploded else 8.6
    if VARIANT == 'B': dist += 0.8
    co.location = (0, -dist * math.cos(math.radians(12)), dist * math.sin(math.radians(12)) + 0.1)
    co.rotation_euler = (math.radians(90 - 12), 0, 0)
    cam.dof.focus_distance = dist
    # render
    scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'
    scene.cycles.samples = SAMPLES; scene.cycles.use_adaptive_sampling = True; scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True; scene.cycles.max_bounces = 10; scene.cycles.transmission_bounces = 8; scene.cycles.glossy_bounces = 6
    scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast' if theme == 'dark' else 'AgX - Base Contrast'
    scene.render.resolution_x = RES; scene.render.resolution_y = RES
    scene.render.filepath = os.path.join(OUT, f'render-{VARIANT}-{theme}{"-exploded" if exploded else ""}.png')
    bpy.ops.render.render(write_still=True)

if MODE == 'export': export()
elif MODE == 'exploded': stage('dark', True)
else: stage(MODE, False)
print('DONE', VARIANT, MODE, len(COLL.objects))
