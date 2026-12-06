"""InnoviaBurst V2 Phase 1.5 — The Burst signature sculpture (from the approved boards).

blender -b --factory-startup -P burst.py -- <variant 1|2|3> <mode> <outdir> [hdri]
modes: export | spark_dark | spark_light | system_dark | system_light | hero_dark | hero_light

Spark  = assembled twisted-lamella torus, energy core, orbit ring, nested hub rings.
System = every lamella unrolls into the pleated blade fan (same mesh, shape key "fan"),
         hub rings slide out along the axis and scale up (split band, perforated band,
         slotted ring, inner core, optical glass), energy channel along the axis.
All parts are separate objects; explode data lives in glTF extras (Y-up).
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix, Quaternion

argv = sys.argv[sys.argv.index('--') + 1:]
VAR, MODE, OUT = argv[0], argv[1], argv[2]
HDRI = argv[3] if len(argv) > 3 else None
HERE = os.path.dirname(os.path.abspath(__file__))
SAMPLES = int(os.environ.get('SAMPLES', '48')); RES = int(os.environ.get('RES', '1000'))
os.makedirs(OUT, exist_ok=True)

P = {  # three refinements within the approved direction
    '1': dict(N=40, beta=35, Rc=1.5, r=0.5, frac=0.9, thick=0.04, curve=0.05, alt=False, orbits=1, name='Lamella'),
    '2': dict(N=56, beta=46, Rc=1.45, r=0.56, frac=0.84, thick=0.026, curve=0.09, alt=False, orbits=1, name='Ribbon'),
    '3': dict(N=36, beta=30, Rc=1.5, r=0.5, frac=0.92, thick=0.04, curve=0.03, alt=True, orbits=2, name='Machined'),
}[VAR]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COLL = bpy.data.collections.new('Burst'); scene.collection.children.link(COLL)

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

def material(name, base, metal, rough, coat=0.0, aniso=0.0, trans=0.0, emit=None, es=0.0, mask=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat
    b.inputs['Anisotropic'].default_value = aniso; b.inputs['Transmission Weight'].default_value = trans
    if trans: b.inputs['IOR'].default_value = 1.47
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = es
    if mask:
        tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = bpy.data.images.load(os.path.join(HERE, 'tex', mask))
        nt.links.new(tex.outputs['Alpha'], b.inputs['Alpha'])
    return m

M = {
    'Titanium': material('Titanium', srgb('#a3a8ae'), 1.0, 0.24, aniso=0.7),
    'Graphite': material('Graphite', srgb('#2a2c31'), 1.0, 0.34, coat=0.3),
    'Ceramic': material('Ceramic', srgb('#f3f1eb'), 0.0, 0.32, coat=0.7),
    'Glass': material('Glass', (0.98, 0.98, 0.99), 0.0, 0.02, trans=1.0),
    'Vermilion': material('Vermilion', srgb('#ff5c35'), 0.0, 0.3, emit=srgb('#ff4a1a'), es=3.2),
    'Core': material('Core', srgb('#ff5c35'), 0.0, 0.4, emit=srgb('#ff4a1a'), es=2.2),
    'Perforated': material('Perforated', srgb('#a3a8ae'), 1.0, 0.28, aniso=0.5, mask='perforated.png'),
    'Slotted': material('Slotted', srgb('#3a3c42'), 1.0, 0.3, mask='slotted.png'),
}

def gl(v): return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]

def obj_from_bm(name, bm, mat, smooth=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); COLL.objects.link(o); o.data.materials.append(M[mat])
    for p in me.polygons: p.use_smooth = smooth
    o['material'] = mat
    return o

# ------------------------------------------------------------------ lamellae
N, beta = P['N'], math.radians(P['beta']); Rc, r = P['Rc'], P['r']
NPHI, NS = 56, 5
FAN_Z, RHO0, RHO1 = 1.25, 0.28, 2.25

def frames_torus(theta):
    er = Vector((math.cos(theta), math.sin(theta), 0)); et = Vector((-math.sin(theta), math.cos(theta), 0)); ez = Vector((0, 0, 1))
    up = (ez * math.cos(beta) + et * math.sin(beta)).normalized()
    wd = (et * math.cos(beta) - ez * math.sin(beta)).normalized()
    return er, up, wd

def lamella(i):
    theta = 2 * math.pi * i / N
    psi = theta  # fan angle
    er, up, wd = frames_torus(theta)
    ang_w = 2 * math.pi / N * P['frac']
    # fan frame: petal radial e_p in disc plane z=FAN_Z, pleat around radial
    ep = Vector((math.cos(psi), math.sin(psi), 0)); eq = Vector((-math.sin(psi), math.cos(psi), 0)); ez = Vector((0, 0, 1))
    pleat = beta * (1 if i % 2 == 0 else 0.6)
    fw = (eq * math.cos(pleat) + ez * math.sin(pleat)).normalized()
    def torus_pt(u, s):  # u in [0,1) around minor circle, s in [-1,1] across width
        phi = 2 * math.pi * u
        rad = Rc + r * math.cos(phi)
        c = er * (Rc + r * math.cos(phi)) + up * (r * math.sin(phi))
        w = ang_w * rad / 2
        return c + wd * (s * w) + (er * math.cos(phi) + up * math.sin(phi)) * (P['curve'] * (1 - s * s) * r)
    def fan_pt(u, s):
        rho = RHO0 + (RHO1 - RHO0) * u
        w = ang_w * rho / 2 * 1.05
        cup = -0.32 * (rho / RHO1) ** 2
        return ep * rho + Vector((0, 0, FAN_Z + cup)) + fw * (s * w) + ez * (P['curve'] * (1 - s * s) * 0.35)
    bm = bmesh.new()
    t = P['thick'] / 2
    grid = {}
    keys = []
    def normal(fn, u, s):
        du, ds = 1e-3, 1e-3
        a = fn(min(u + du, 0.999), s) - fn(max(u - du, 0), s); b = fn(u, min(s + ds, 1)) - fn(u, max(s - ds, -1))
        n = a.cross(b); return n.normalized() if n.length > 1e-9 else Vector((0, 0, 1))
    us = [k / (NPHI - 1) * 0.985 for k in range(NPHI)]  # open strip (tiny seam gap)
    ss = [-1 + 2 * j / (NS - 1) for j in range(NS)]
    layers = {}
    for side in (1, -1):
        for a, u in enumerate(us):
            for b, s in enumerate(ss):
                pt = torus_pt(u, s); pf = fan_pt(u, s)
                v = bm.verts.new(pt + normal(torus_pt, u, s) * t * side)
                keys.append((v, pf + normal(fan_pt, u, s) * t * side))
                layers[(side, a, b)] = v
    for side in (1, -1):
        for a in range(NPHI - 1):
            for b in range(NS - 1):
                q = [layers[(side, a, b)], layers[(side, a + 1, b)], layers[(side, a + 1, b + 1)], layers[(side, a, b + 1)]]
                bm.faces.new(q if side == 1 else q[::-1])
    # side walls (long edges) and end caps
    for a in range(NPHI - 1):
        for b in (0, NS - 1):
            q = [layers[(1, a, b)], layers[(1, a + 1, b)], layers[(-1, a + 1, b)], layers[(-1, a, b)]]
            bm.faces.new(q if b == NS - 1 else q[::-1])
    for a in (0, NPHI - 1):
        for b in range(NS - 1):
            q = [layers[(1, a, b)], layers[(1, a, b + 1)], layers[(-1, a, b + 1)], layers[(-1, a, b)]]
            bm.faces.new(q if a == 0 else q[::-1])
    bm.verts.index_update()
    fan_coords = [k[1].copy() for k in keys]
    mat = 'Graphite' if (P['alt'] and i % 2) else 'Titanium'
    o = obj_from_bm(f'Lamella_{i:02d}', bm, mat)
    o.shape_key_add(name='Basis'); sk = o.shape_key_add(name='fan')
    for v, co in zip(o.data.vertices, fan_coords): sk.data[v.index].co = co
    o['role'] = 'lamella'; o['index'] = i; o['explode'] = [0, 0, 0]; o['exp_scale'] = 1.0
    return o

lams = [lamella(i) for i in range(N)]

# ------------------------------------------------------------------ hub rings (assembled = nested in the torus hole)
def band(name, R, h, thickness, mat, arc=(0, 2 * math.pi), segs=160):
    bm = bmesh.new(); uv = bm.loops.layers.uv.verify()
    a0, a1 = arc; full = abs(a1 - a0 - 2 * math.pi) < 1e-6
    n = segs if full else segs + 1
    rows = []
    for rad in (R, R - thickness):
        for z in (-h / 2, h / 2):
            rows.append([bm.verts.new((rad * math.cos(a0 + (a1 - a0) * k / segs), rad * math.sin(a0 + (a1 - a0) * k / segs), z)) for k in range(n)])
    outer_lo, outer_hi, inner_lo, inner_hi = rows
    def strip(A, B, flip, vA, vB):
        for k in range(segs):
            k2 = (k + 1) % n if full else k + 1
            quad = [(A[k], k / segs, vA), (A[k2], (k + 1) / segs, vA), (B[k2], (k + 1) / segs, vB), (B[k], k / segs, vB)]
            if flip: quad = quad[::-1]
            f = bm.faces.new([q[0] for q in quad])
            for l, q in zip(f.loops, quad): l[uv].uv = (q[1], q[2])
    strip(outer_lo, outer_hi, False, 0.0, 1.0); strip(inner_lo, inner_hi, True, 0.0, 1.0)
    strip(outer_hi, inner_hi, False, 0.995, 0.995); strip(outer_lo, inner_lo, True, 0.005, 0.005)
    if not full:
        for k in (0, n - 1):
            f = bm.faces.new([outer_lo[k], outer_hi[k], inner_hi[k], inner_lo[k]])
            if k == 0: f.normal_flip()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj_from_bm(name, bm, mat)

def disc(name, R, h, mat, segs=96, dome=0.0):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=R, radius2=R, depth=h)
    if dome:
        for v in bm.verts:
            if v.co.z > 0: v.co.z += dome * (1 - (v.co.xy.length / R) ** 2)
    return obj_from_bm(name, bm, mat)

# exploded layout along the axis (+Z toward the fan), radius ~1.55 when exploded
HUB = [  # name, builder, assembled_scale, assembled_z, exploded_z
    ('SplitBand', lambda: band('SplitBand', 1.6, 0.58, 0.07, 'Titanium', arc=(math.radians(18), math.radians(342))), 0.6, 0.0, 0.35),
    ('PerforatedBand', lambda: band('PerforatedBand', 1.55, 0.55, 0.025, 'Perforated'), 0.55, 0.0, -0.4),
    ('SlottedRing', lambda: band('SlottedRing', 1.5, 0.52, 0.06, 'Slotted'), 0.5, 0.0, -1.1),
    ('Core', None, 0.45, 0.0, -1.75),
    ('Glass', lambda: disc('Glass', 1.05, 0.12, 'Glass', dome=0.08), 0.42, 0.0, -2.35),
]
hub = []
for name, build, sa, za, ze in HUB:
    if name == 'Core':
        o = band('Core', 1.15, 0.5, 0.35, 'Graphite')
        glow = band('CoreGlow', 0.82, 0.18, 0.04, 'Vermilion')
        glow.parent = o; glow['role'] = 'core_glow'; glow['explode'] = [0, 0, 0]; glow['exp_scale'] = 1.0
    else:
        o = build()
    o.scale = (sa, sa, sa); o.location = (0, 0, za)
    o['role'] = 'hub'; o['explode'] = gl((0, 0, ze - za)); o['exp_scale'] = round(1 / sa, 4)
    hub.append(o)

# ------------------------------------------------------------------ energy
def ring(name, R, tube, mat):
    bm = bmesh.new(); seg, mseg = 192, 12
    vs = []
    for i in range(seg):
        a = 2 * math.pi * i / seg; row = []
        for j in range(mseg):
            b = 2 * math.pi * j / mseg
            row.append(bm.verts.new(((R + tube * math.cos(b)) * math.cos(a), (R + tube * math.cos(b)) * math.sin(a), tube * math.sin(b))))
        vs.append(row)
    for i in range(seg):
        for j in range(mseg):
            bm.faces.new([vs[i][j], vs[(i + 1) % seg][j], vs[(i + 1) % seg][(j + 1) % mseg], vs[i][(j + 1) % mseg]])
    return obj_from_bm(name, bm, mat)

core = ring('EnergyCore', Rc, r * 0.3, 'Core'); core['role'] = 'energy_core'; core['explode'] = [0, 0, 0]; core['exp_scale'] = 0.0
orbits = []
for k in range(P['orbits']):
    o = ring(f'Orbit_{k}', 2.55 + 0.25 * k, 0.012, 'Vermilion')
    o.rotation_euler = (math.radians(68 + 14 * k), math.radians(-18 + 30 * k), math.radians(25))
    o['role'] = 'orbit'; o['explode'] = [0, 0, 0]; o['exp_scale'] = 1.0
    orbits.append(o)
chan = ring('Channel', 1.0, 0.016, 'Vermilion'); chan.scale = (1.25, 0.7, 2.6); chan.rotation_euler = (math.radians(90), 0, 0)
chan.location = (0, 0, -0.4); chan['role'] = 'channel'; chan['explode'] = [0, 0, 0]; chan['exp_scale'] = 1.0

# ------------------------------------------------------------------ export
def export():
    for o in COLL.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'burst-{VAR}.glb'), export_format='GLB', use_selection=True,
                              export_apply=False, export_extras=True, export_morph=True, export_morph_normal=True,
                              export_cameras=False, export_lights=False, export_yup=True, export_image_format='NONE')

# ------------------------------------------------------------------ staging
def stage(state, theme):
    exploded = state in ('system', 'hero')
    e = {'system': 1.0, 'hero': 1.15}.get(state, 0.0)
    for o in lams: o.data.shape_keys.key_blocks['fan'].value = 1.0 if exploded else 0.0
    for o in hub:
        sa = 1 / o['exp_scale']; s = sa + (1 - sa) * min(1.0, e)
        o.scale = (s, s, s); o.location.z += o['explode'][1] * e
    core.hide_render = exploded
    for o in orbits: o.hide_render = exploded
    chan.hide_render = not exploded
    root = bpy.data.objects.new('Root', None); COLL.objects.link(root)
    for o in list(COLL.objects):
        if o is not root and o.parent is None: o.parent = root
    if exploded:  # axis toward camera-left, rings receding right/back (as the hero board)
        a = Vector((-0.98, -0.12, 0.12) if state == 'hero' else (-0.86, -0.42, 0.16)).normalized()
        root.rotation_mode = 'QUATERNION'; root.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(a)
        root.location = (0.25, 0, 0)
    else:
        root.rotation_euler = (math.radians(70), math.radians(-10), math.radians(18))
    # centre the visible geometry on the origin
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in COLL.objects if o.type == 'MESH' and not o.hide_render for c in o.bound_box]
    if pts:
        mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        root.location -= (mn + mx) / 2
    if exploded:  # warm light living inside the rings
        for zz in (-0.4, -1.1):
            pl = bpy.data.lights.new('Inner', 'POINT'); pl.energy = 60; pl.color = srgb('#ff6a3d'); pl.shadow_soft_size = 0.4
            po = bpy.data.objects.new('Inner', pl); COLL.objects.link(po); po.parent = root; po.location = (0, 0, zz)
    bg = srgb('#101114') if theme == 'dark' else srgb('#f3f1eb')
    w = bpy.data.worlds.new('W'); scene.world = w; w.use_nodes = True; nt = w.node_tree; bgn = nt.nodes['Background']
    if HDRI:
        env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(HDRI)
        lp = nt.nodes.new('ShaderNodeLightPath'); mix = nt.nodes.new('ShaderNodeMixShader'); bg2 = nt.nodes.new('ShaderNodeBackground')
        bg2.inputs['Color'].default_value = (*bg, 1); bgn.inputs['Strength'].default_value = 0.7 if theme == 'dark' else 1.0
        nt.links.new(env.outputs['Color'], bgn.inputs['Color'])
        out = nt.nodes['World Output']
        nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
        nt.links.new(bgn.outputs['Background'], mix.inputs[1]); nt.links.new(bg2.outputs['Background'], mix.inputs[2])
        nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])
    def area(name, loc, size, sy, energy, target=(0, 0, 0)):
        d = bpy.data.lights.new(name, 'AREA'); d.shape = 'RECTANGLE'; d.size = size; d.size_y = sy; d.energy = energy
        o = bpy.data.objects.new(name, d); scene.collection.objects.link(o); o.location = loc
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y')
    k = 1.0 if theme == 'dark' else 0.75
    area('Key', (4.5, -5, 5.5), 3.5, 2, 900 * k); area('StripL', (-6, -1, 1.5), 0.5, 6, 650 * k)
    area('StripR', (6, 2.5, 1), 0.5, 5, 480 * k); area('Top', (0, 0, 7), 4, 4, 300 * k)
    cam = bpy.data.cameras.new('Cam'); cam.lens = 70
    co = bpy.data.objects.new('Cam', cam); scene.collection.objects.link(co); scene.camera = co
    dist = 15.0 if exploded else 13.0
    co.location = (0, -dist, dist * 0.18); co.rotation_euler = (math.radians(90 - 10), 0, 0)
    scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = SAMPLES
    scene.cycles.use_adaptive_sampling = True; scene.cycles.use_denoising = True
    scene.cycles.transmission_bounces = 8; scene.cycles.transparent_max_bounces = 16
    scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast' if theme == 'dark' else 'AgX - Base Contrast'
    scene.view_settings.exposure = 0.0 if theme == 'dark' else 0.35
    scene.render.resolution_x = RES; scene.render.resolution_y = int(RES * 0.66); scene.render.film_transparent = True
    scene.render.filepath = os.path.join(OUT, f'burst-{VAR}-{state}-{theme}.png')
    bpy.ops.render.render(write_still=True)

if MODE == 'export': export()
else:
    st, th = MODE.split('_'); stage(st, th)
print('DONE', VAR, MODE, len(COLL.objects))
