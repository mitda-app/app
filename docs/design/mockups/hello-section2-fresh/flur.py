# Source of the hallway pictures (concept 2, Abspann): four puffer jackets on pegs, cloth-simulated and path-traced.
# pip install bpy, then: python flur.py sim sim.blend ; python flur.py desk|phone [empty] [draft] out.png
# The webp files got a plum tint in the shadows and the bright wall was set to flamingo afterwards.
import bpy, math, sys, os
from mathutils import Vector
args = sys.argv[1:]
MODE = args[0]            # sim | desk | phone
EMPTY = 'empty' in args
DRAFT = 'draft' in args
OUT = args[-1]
S = OUT if MODE == 'sim' else None

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple((x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4) for x in c) + (1,)

def mat(name, col, rough=.4, metal=0, sheen=0, bump=0, scale=400, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(col); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Coat Weight'].default_value = coat
    if bump:
        n = m.node_tree.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6
        t = m.node_tree.nodes.new('ShaderNodeTexCoord')
        u = m.node_tree.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .002
        m.node_tree.links.new(t.outputs['Object'], n.inputs['Vector'])
        m.node_tree.links.new(n.outputs['Fac'], u.inputs['Height']); m.node_tree.links.new(u.outputs['Normal'], b.inputs['Normal'])
    return m

def tube(name, centers, axes, seams, segs=72):
    """rings: center, (half width, half depth, right vector, front vector); seams: ring indexes that are stitched."""
    vs, fs = [], []
    n = len(centers)
    for c, (w, d, r, f) in zip(centers, axes):
        for s in range(segs):
            a = 2*math.pi*s/segs
            ca, sa = math.cos(a), math.sin(a)
            e = .8
            vs.append(c + r*(w*math.copysign(abs(ca)**e, ca)) + f*(d*math.copysign(abs(sa)**e, sa)))
    for i in range(n-1):
        for s in range(segs):
            t = (s+1) % segs
            fs.append((i*segs+s, i*segs+t, (i+1)*segs+t, (i+1)*segs+s))
    top, bot = len(vs), len(vs)+1
    vs.append(centers[0]); vs.append(centers[-1])
    for s in range(segs):
        t = (s+1) % segs
        fs.append((top, t, s)); fs.append((bot, (n-1)*segs+s, (n-1)*segs+t))
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs], [], fs); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    g = o.vertex_groups.new(name='seam'); pin = o.vertex_groups.new(name='pin')
    for i in seams: g.add(list(range(i*segs, (i+1)*segs)), 1, 'REPLACE')
    return o, pin, segs

def cloth(o, pinned, segs, pin, press, shrink=.22):
    for i, w in pinned: pin.add(list(range(i*segs, (i+1)*segs)), w, 'REPLACE')
    m = o.modifiers.new('Cloth', 'CLOTH'); s = m.settings
    s.quality = 10; s.mass = .25; s.air_damping = 3
    s.tension_stiffness = 25; s.compression_stiffness = 12; s.shear_stiffness = 10; s.bending_stiffness = .6
    s.use_pressure = True; s.uniform_pressure_force = press
    s.vertex_group_mass = 'pin'
    s.vertex_group_shrink = 'seam'; s.shrink_min = -.035; s.shrink_max = shrink
    s.effector_weights.gravity = .1
    m.collision_settings.use_collision = False
    m.point_cache.frame_end = 45
    return m

def ease(t): return t*t*(3-2*t)

def jacket(k, x, col, length, roll, width, hood, seed):
    top = 1.76
    sub = 10                      # rings per padded row
    R, F = Vector((1, 0, 0)), Vector((0, -1, 0))
    def rings(rows, f):
        C, A, seams = [], [], []
        for i in range(rows*sub+1):
            c, ax = f(i/(rows*sub), math.sin((i % sub)/sub*math.pi)**.75, i)
            C.append(c); A.append(ax)
            if i % sub == 0 and 0 < i < rows*sub: seams.append(i)
        return C, A, seams
    parts = []
    rows = round(length/roll)
    def body(t, puff, i):
        dz = t*length
        w = .085+(width-.085)*ease(min(1, dz/.27))**.75
        w *= 1+.06*t-.15*max(0, (t-.88)/.12)
        d = .060+.050*ease(min(1, dz/.25))
        return Vector((x, -.150, top-dz)), (w*(.965+.035*puff), d*(.74+.34*puff), R, F)
    C, A, seams = rings(rows, body)
    o, pin, sg = tube(f'j{k}_body', C, A, seams, 144); parts.append(o)
    n = len(C)-1
    cloth(o, [(0, 1), (1, 1), (n, .75), (n-1, .4)], sg, pin, 12, .07)
    for side in (-1, 1):
        L = length*.30+.40; m = round(L/(roll*.95))
        ph = seed*1.7+side
        K = [Vector((.075, 0, -.050)), Vector((width*.90, 0, -.135)), Vector((width*1.20, 0, -.30)), Vector((width*1.24+.01*math.sin(ph), 0, -.30-(L-.36)*.5)), Vector((width*1.20+.016*math.cos(ph), 0, -.30-(L-.36)))]
        def at(t):               # Catmull-Rom through K
            u = min(t, .9999)*(len(K)-1); q = int(u); u -= q
            g = lambda n: K[max(0, min(len(K)-1, n))]
            a, b, c, d = g(q-1), g(q), g(q+1), g(q+2)
            return .5*((2*b)+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3)
        def sleeve(t, puff, i):
            P = at(t); T = (at(min(1, t+.02))-at(max(0, t-.02))).normalized()
            r = .092*(.60+.40*ease(min(1, t*3.2)))*(1-.24*t)
            right = Vector((-T.z, 0, T.x))
            return Vector((x+side*P.x, -.150-.045*math.sin(t*2.4), top+P.z)), (r*(.94+.06*puff), r*(.72+.24*puff), Vector((right.x, 0, side*right.z)), Vector((0, -1, 0)))
        C, A, seams = rings(m, sleeve)
        o, pin, sg = tube(f'j{k}_sl{side}', C, A, seams, 80); parts.append(o)
        n = len(C)-1
        cloth(o, [(0, 1), (1, .9), (n, .7), (n-1, .4)], sg, pin, 11, .06)
        # knitted cuff
        c, (w, d, _, _) = C[-1], A[-1]
        def cuff(t, puff, i):
            return Vector((c.x, c.y, c.z+.01-t*.055)), (w*.72*(1-.06*t), d*.80, R, F)
        C2, A2, _ = rings(1, cuff); o, _, _ = tube(f'j{k}_cuff{side}', C2, A2, [], 80); parts.append(o)
    if hood:                      # a hood lying on the shoulders
        def col(t, puff, i):
            w = .10+.075*math.sin(min(1, t*1.25)*math.pi/2)
            d = .070+.045*math.sin(t*math.pi)
            return Vector((x, -.165, top+.085-t*.25)), (w*(.95+.05*puff), d*(.80+.24*puff), R, F)
        C, A, seams = rings(3, col)
    else:
        def col(t, puff, i):
            return Vector((x, -.158, top+.095-t*.15)), ((.092+.022*t)*(.95+.05*puff), (.070+.012*t)*(.80+.24*puff), R, F)
        C, A, seams = rings(2, col)
    o, pin, sg = tube(f'j{k}_collar', C, A, seams, 112); parts.append(o)
    n = len(C)-1
    cloth(o, [(n, 1), (n-1, .7), (0, .7)], sg, pin, 9, .06)
    return parts

JK = [  # x, colour, length, roll, half width, hood, seed
    (-1.66, '#FFC928', .72, .088, .225, False, 3),
    (-.98, '#F7A9D0', 1.06, .112, .215, True, 5),
    (-.30, '#5FCF9E', .74, .074, .228, True, 8),
    (.38, '#A98BFA', .84, .098, .220, False, 12),
]
ONLY = os.environ.get('ONLY')
COLS = [j[1] for j in JK]

if MODE == 'sim':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.frame_end = 45
    for k, j in enumerate(JK):
        if ONLY in (None, str(k)): jacket(k, *j)
    for f in range(1, 46):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    for o in [o for o in sc.objects if o.type == 'MESH']:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
        for p in me.polygons: p.use_smooth = True
    for o in list(sc.objects): 
        if o.type == 'EMPTY': bpy.data.objects.remove(o)
    bpy.ops.wm.save_as_mainfile(filepath=OUT)
    print('SIM DONE'); sys.exit()

# ---------- render
import os
HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.open_mainfile(filepath=os.path.join(HERE, os.environ.get('SIM', 'sim.blend')))
sc = bpy.context.scene
PH = MODE == 'phone'

nylon = [mat(f'nylon{i}', c, .46, sheen=.3, bump=.35, scale=150) for i, c in enumerate(COLS)]
dark = mat('dark', '#2A0A1E', .5)
brass = mat('brass', '#E9B08A', .22, metal=1)
wood = mat('wood', '#7A3A5E', .45, coat=.2)
wall = mat('wall', '#F9BFDD' if EMPTY else '#F3B4D3', .85, bump=.35, scale=90)
ringm = mat('loop', '#1C0615', .6)

for o in list(sc.objects):
    k = int(o.name[1]); body = 'body' in o.name
    o.data.materials.clear(); o.data.materials.append(dark if 'cuff' in o.name else nylon[k])
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1
    if EMPTY: o.hide_render = True; o.hide_viewport = True

dg = bpy.context.evaluated_depsgraph_get()
def strip(name, pts, r, m):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4
    sp = cu.splines.new('POLY'); sp.points.add(len(pts)-1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); cu.materials.append(m); return o

# zip down the front, laid onto the simulated cloth
if not EMPTY:
    for k, j in enumerate(JK):
        if f'j{k}_body' not in sc.objects: continue
        x = j[0]; pts = []
        objs = [sc.objects[f'j{k}_body'], sc.objects[f'j{k}_collar']]
        z = 1.80
        while z > 1.76-j[2]+.012:
            best = None
            for ob in objs:
                hit, loc, nor, _ = ob.ray_cast(Vector((x, -2, z)), Vector((0, 1, 0)))
                if hit and (best is None or loc.y < best.y): best = loc.copy()
            if best is not None: pts.append(best)
            z -= .006
        # soften so the zip bridges the seams a little
        for _ in range(6):
            pts = [pts[0]]+[(pts[i-1]+pts[i]*2+pts[i+1])/4 for i in range(1, len(pts)-1)]+[pts[-1]]
        o = strip(f'zip{k}', [tuple(p+Vector((0, .003, 0))) for p in pts], .008, dark)
        o.scale = (1, 1, 1)
        teeth = strip(f'teeth{k}', [tuple(p+Vector((0, -.004, 0))) for p in pts], .0028, brass)
        p = pts[int(len(pts)*.10)]
        strip(f'pull{k}', [tuple(p+Vector((.001, -.010, 0))), tuple(p+Vector((.004, -.013, -.045)))], .0045, brass)
        # loop from the neck to the peg
        strip(f'loop{k}', [(x-.02, -.10, 1.74), (x-.012, -.105, 1.912), (x+.012, -.105, 1.912), (x+.02, -.10, 1.74)], .004, ringm)

def box(name, c, s, m, bev=.006):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c); o = bpy.context.object; o.name = name; o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 4; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o
bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0), rotation=(math.pi/2, 0, 0)); bpy.context.object.data.materials.append(wall)
box('rail', (-.64, -.012, 1.90), (2.62, .024, .085), wood)
for j in JK:
    bpy.ops.mesh.primitive_cylinder_add(radius=.013, depth=.10, location=(j[0], -.07, 1.90), rotation=(math.pi/2, 0, 0), vertices=48); bpy.context.object.data.materials.append(brass)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.030, location=(j[0], -.135, 1.90), segments=64, ring_count=32); bpy.context.object.data.materials.append(brass)
    for p in bpy.context.object.data.polygons: p.use_smooth = True

def area(name, loc, target, size, power, col):
    l = bpy.data.lights.new(name, 'AREA'); l.energy = power; l.size = size; l.color = srgb(col)[:3]
    o = bpy.data.objects.new(name, l); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o); return o
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
if EMPTY:   # the light is on: the same hallway, bright
    bg.inputs[0].default_value = srgb('#FFE3F1'); bg.inputs[1].default_value = .55
    area('sun', (-3.2, -3.4, 4.2), (-.6, 0, 1.4), .5, 230, '#FFF1E2')
    area('fill', (2.5, -4, 2.2), (.5, 0, 1.2), 3, 60, '#FFD9EC')
else:       # dim: one lamp somewhere down the hall, left
    bg.inputs[0].default_value = srgb('#5A2247'); bg.inputs[1].default_value = .035
    area('lamp', (-2.6, -1.9, 3.1), (-1.0, 0, 1.25), .35, 44, '#FFC9A0')
    k = area('soft', (-1.6, -3.4, 1.2), (-.9, 0, 1.3), 1.6, 5, '#E79BFF'); k.data.spread = math.radians(70)

cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.rotation_euler = (math.pi/2, 0, 0)
r = sc.render
if PH:
    cam.sensor_fit = 'HORIZONTAL'; cam.lens = 85; co.location = (-.64, -6.6, 1.0); cam.shift_y = .0
    r.resolution_x, r.resolution_y = 780, 1560
    W = 2.92; D = 6.6; cam.lens = 36*D/W
    co.location.z = 1.90 + W*2*.10 - W          # the rail sits 14 % from the top edge
    cam.shift_y = 0
else:
    r.resolution_x, r.resolution_y = 1600, 1000
    W = 4.30; D = 6.6; cam.lens = 36*D/W
    co.location = (-2.16+W/2, -D, 2.36-W*.625*.5)
if ONLY: W = .95; cam.lens = 36*D/W; co.location = (JK[int(ONLY)][0], -D, 1.42); r.resolution_x = r.resolution_y = 1000
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24 if DRAFT else 260
sc.cycles.use_denoising = True
if DRAFT: r.resolution_percentage = 60
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices()
    for d in pr.devices: d.use = d.type != 'CPU'
    sc.cycles.device = 'GPU'
except Exception as e: print('cpu', e)
sc.view_settings.view_transform = 'Standard' if EMPTY else 'AgX'; sc.view_settings.look = 'None' if EMPTY else 'AgX - Medium High Contrast'
sc.view_settings.exposure = .25 if EMPTY else .28
r.image_settings.file_format = 'PNG'; r.filepath = OUT
bpy.ops.render.render(write_still=True)
print('RENDERED', OUT)
