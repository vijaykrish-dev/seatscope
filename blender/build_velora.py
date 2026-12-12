# Builds the Velora V-180 as a separable GLB from blender/spec.json.
# Run:  Blender -b --python blender/build_velora.py -- blender/spec.json public/models/velora.glb
#
# Coordinates follow the web app (three.js): x = lateral (A side negative),
# y = up (cabin floor = 0), z = toward the tail. V() maps them into Blender's
# Z-up space; the glTF exporter maps them back, so the GLB uses the same
# numbers as src/data/aircraft.js and the seat model.
#
# Object name prefixes tell the web app how to group parts:
#   Hull_*   static lower hull, nose, tail cone, fairing, cockpit glass
#   Upper_*  upper shell + window belt + interior lining/bins/ceiling (lifts away)
#   Cabin_*  static interior below the cut (lower lining, galleys)
#   Wing_* Engine_* Tail_* Nav_*   exterior parts
#   SeatPart_*  seat templates at the origin, instanced per seat by the app

import bpy, bmesh, json, math, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
SPEC = json.load(open(argv[0]))
OUT = argv[1]

A = SPEC['aircraft']
F = A['fuselage']
R = F['radius']
CY = F['centerY']
CS, CE = F['cabinStartZ'], F['cabinEndZ']
W = A['wing']
WIN = A['window']
ROWZ = SPEC['rowZ']
WINZ = SPEC['windowZ']
PITCH = A['seat']['pitch']
BIN_MODULES = 17

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def V(x, y, z):
    return Vector((x, -z, y))


# ---------------------------------------------------------------- materials
MATS = {}


def mat(name, color=(0.8, 0.8, 0.8), rough=0.5, metal=0.0, emit=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = 1.0
    MATS[name] = m
    return m


for n, c, r, mt, e in [
    ('Paint', (0.95, 0.95, 0.96), 0.3, 0.05, None), ('HullInner', (0.55, 0.55, 0.55), 0.8, 0, None),
    ('HullRim', (0.7, 0.7, 0.72), 0.6, 0.3, None), ('WindowOuter', (0.05, 0.07, 0.1), 0.05, 0.3, None),
    ('CockpitGlass', (0.03, 0.05, 0.08), 0.05, 0.4, None), ('WingTop', (0.86, 0.87, 0.89), 0.35, 0.1, None),
    ('WingBottom', (0.72, 0.74, 0.77), 0.45, 0.1, None), ('WingLE', (0.62, 0.64, 0.68), 0.3, 0.7, None),
    ('Flap', (0.78, 0.79, 0.81), 0.4, 0.1, None), ('Winglet', (0.09, 0.13, 0.36), 0.3, 0.05, None),
    ('Nacelle', (0.93, 0.93, 0.94), 0.25, 0.1, None), ('NacelleLip', (0.75, 0.76, 0.78), 0.2, 0.9, None),
    ('Intake', (0.06, 0.06, 0.07), 0.6, 0.4, None), ('Fan', (0.25, 0.26, 0.28), 0.35, 0.8, None),
    ('Spinner', (0.12, 0.12, 0.13), 0.3, 0.5, None), ('Exhaust', (0.45, 0.42, 0.4), 0.45, 0.8, None),
    ('TailPaint', (0.09, 0.13, 0.36), 0.3, 0.05, None), ('Stab', (0.9, 0.91, 0.92), 0.35, 0.05, None),
    ('NavRed', (1, 0.1, 0.1), 0.3, 0, (1, 0.1, 0.1)), ('NavGreen', (0.1, 1, 0.3), 0.3, 0, (0.1, 1, 0.3)),
    ('NavWhite', (1, 1, 1), 0.3, 0, (1, 1, 1)), ('Antenna', (0.2, 0.2, 0.22), 0.5, 0.2, None),
    ('Lining', (0.93, 0.92, 0.89), 0.7, 0, None), ('Reveal', (0.95, 0.94, 0.91), 0.6, 0, None),
    ('Pane', (0.8, 0.85, 0.9), 0.05, 0, None), ('Shade', (0.9, 0.89, 0.86), 0.8, 0, None),
    ('Bin', (0.96, 0.95, 0.93), 0.45, 0, None), ('PSU', (0.84, 0.83, 0.8), 0.6, 0, None),
    ('Latch', (0.2, 0.21, 0.23), 0.4, 0.3, None), ('ReadingLight', (1, 0.97, 0.9), 0.3, 0, (1, 0.95, 0.85)),
    ('Ceiling', (0.97, 0.96, 0.94), 0.6, 0, None), ('Cove', (1, 0.93, 0.8), 0.5, 0, (1, 0.9, 0.75)),
    ('Grille', (0.35, 0.36, 0.38), 0.8, 0, None), ('Galley', (0.86, 0.86, 0.85), 0.35, 0.3, None),
    ('Upholstery', (0.25, 0.3, 0.45), 0.85, 0, None), ('Headrest', (0.95, 0.94, 0.91), 0.9, 0, None),
    ('Frame', (0.17, 0.18, 0.2), 0.45, 0.6, None), ('Armpad', (0.12, 0.13, 0.15), 0.7, 0, None),
    ('Screen', (0.02, 0.03, 0.05), 0.15, 0, (0.03, 0.08, 0.16)), ('Tray', (0.22, 0.24, 0.28), 0.5, 0, None),
    ('Pocket', (0.14, 0.15, 0.18), 0.9, 0, None), ('Seal', (0.05, 0.05, 0.06), 0.7, 0, None),
    ('CockpitFrame', (0.06, 0.07, 0.09), 0.25, 0.3, None),
]:
    mat(n, c, r, mt, e)


# ---------------------------------------------------------------- helpers
def mk(name, verts, faces, mats, face_mats=None, smooth=True, recalc=False, merge=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([V(*p) for p in verts], [], faces)
    me.validate()
    for m in mats:
        me.materials.append(MATS[m])
    if face_mats:
        for p, fm in zip(me.polygons, face_mats):
            p.material_index = fm
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    if merge or recalc:
        bm = bmesh.new()
        bm.from_mesh(me)
        if merge:
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        if recalc:
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    for p in me.polygons:
        p.use_smooth = smooth
    return ob


def ctx(ob):
    return bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob], selected_editable_objects=[ob])


def apply_mods(ob):
    with ctx(ob):
        for m in list(ob.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)


def smooth_angle(ob, deg=40):
    with ctx(ob):
        try:
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg))
        except Exception:
            bpy.ops.object.shade_smooth()


def solidify(ob, t, offset=-1, mat_off=0, rim_off=0):
    m = ob.modifiers.new('solid', 'SOLIDIFY')
    m.thickness = t
    m.offset = offset
    m.use_even_offset = True
    m.material_offset = mat_off
    m.material_offset_rim = rim_off
    apply_mods(ob)


def bevel(ob, w, segs=2, angle=40):
    m = ob.modifiers.new('bevel', 'BEVEL')
    m.width = w
    m.segments = segs
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(angle)
    apply_mods(ob)


def boolean_diff(ob, cutter):
    m = ob.modifiers.new('cut', 'BOOLEAN')
    m.operation = 'DIFFERENCE'
    m.object = cutter
    try:
        m.solver = 'EXACT'
    except Exception:
        pass
    apply_mods(ob)


def remove(ob):
    bpy.data.objects.remove(ob, do_unlink=True)


def loft(rings, t0, t1, segs, closed=False):
    verts, faces = [], []
    cols = segs if closed else segs + 1
    for r in rings:
        for j in range(cols):
            t = t0 + (t1 - t0) * j / segs
            verts.append((math.cos(t) * r['rx'], r['cy'] + math.sin(t) * r['ry'], r['z']))
    for i in range(len(rings) - 1):
        for j in range(segs):
            a = i * cols + j
            b = i * cols + ((j + 1) % cols if closed else j + 1)
            faces.append((a, b, b + cols, a + cols))
    return verts, faces


def rr_loop(w, h, r, n=12):
    """Rounded rectangle, centred, counter-clockwise, as (u, v) points."""
    pts = []
    for cx, cy, a0 in [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)]:
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def on_wall(u, v, rad, side, theta_c, zc):
    """Map a (u along z, v along the wall) point onto a cylinder of radius rad."""
    th = theta_c + v / rad
    return (side * rad * math.cos(th), CY + rad * math.sin(th), zc + u)


def tube(loop_a, loop_b, base=0):
    """Quads joining two equal-length loops (indices offset by base)."""
    n = len(loop_a)
    return [(base + i, base + (i + 1) % n, base + n + (i + 1) % n, base + n + i) for i in range(n)]


THETA_WIN = math.asin((WIN['centerY'] - CY) / R)
BB = math.asin((A['belt']['bottomY'] - CY) / R)  # belt bottom angle: the shell cut line

# ---------------------------------------------------------------- fuselage
cab_rings = [{'z': CS + (CE - CS) * i / 8, 'rx': R, 'ry': R, 'cy': CY} for i in range(9)]

v, f = loft(cab_rings, math.pi - BB, 2 * math.pi + BB, 128)
hull_lower = mk('Hull_Lower', v, f, ['Paint', 'HullInner', 'HullRim'])
solidify(hull_lower, 0.07, -1, 1, 2)
smooth_angle(hull_lower, 35)

v, f = loft(cab_rings, BB, math.pi - BB, 128)
upper = mk('Upper_Shell', v, f, ['Paint', 'HullInner', 'HullRim'])
solidify(upper, 0.07, -1, 1, 2)

# window cutters through the skin (one window per seat row, both sides)
cv, cf = [], []
win_loop = rr_loop(WIN['width'], WIN['height'], 0.1)
for side in (1, -1):
    for zc in WINZ:
        base = len(cv)
        for rad in (R - 0.3, R + 0.15):
            for (u, vv) in win_loop:
                cv.append((side * rad * math.cos(THETA_WIN + vv / R), CY + rad * math.sin(THETA_WIN + vv / R), zc + u))
        n = len(win_loop)
        cf += tube(range(n), range(n), base)
        cf.append(tuple(base + i for i in range(n)))
        cf.append(tuple(base + n + i for i in reversed(range(n))))
cutters = mk('cutters', cv, cf, ['Paint'], smooth=False, recalc=True)
boolean_diff(upper, cutters)
remove(cutters)
smooth_angle(upper, 35)

# outer window panes: dark glass flush with the skin, only visible from outside
pv, pf = [], []
for side in (1, -1):
    for zc in WINZ:
        base = len(pv)
        for (u, vv) in win_loop:
            pv.append(on_wall(u, vv, R - 0.022, side, THETA_WIN, zc))
        idx = list(range(base, base + len(win_loop)))
        pf.append(tuple(idx if side > 0 else idx[::-1]))
mk('Upper_WindowOuter', pv, pf, ['WindowOuter'], smooth=False)
sv_, sf_ = [], []
seal_in = rr_loop(WIN['width'] + 0.004, WIN['height'] + 0.004, 0.102)
seal_out = rr_loop(WIN['width'] + 0.034, WIN['height'] + 0.034, 0.117)
for side in (1, -1):
    for zc in WINZ:
        base = len(sv_)
        for (u, vv) in seal_in:
            sv_.append(on_wall(u, vv, R + 0.0015, side, THETA_WIN, zc))
        for (u, vv) in seal_out:
            sv_.append(on_wall(u, vv, R + 0.0015, side, THETA_WIN, zc))
        q = tube(range(len(seal_in)), range(len(seal_in)), base)
        sf_ += q if side < 0 else [f[::-1] for f in q]
mk('Upper_WindowSeals', sv_, sf_, ['Seal'], smooth=False)


def nose_point(t, th, off=0.0):
    k = max(1 - t ** 2.1, 0) ** 0.5
    rx = R * k + off
    ry = R * k * (1 - 0.06 * t) + off
    return (math.cos(th) * rx, CY - 0.55 * t * t + math.sin(th) * ry, CS - t * F['noseLength'])


nose_rings = []
N = 56
for i in range(N + 1):
    s = (i / N) ** 1.7  # cluster rings near the tip
    t = 1 - s
    k = max(1 - t ** 2.1, 0) ** 0.5
    nose_rings.append({'z': CS - t * F['noseLength'], 'rx': R * k, 'ry': R * k * (1 - 0.06 * t), 'cy': CY - 0.55 * t * t})
v, f = loft(nose_rings, 0, 2 * math.pi, 128, closed=True)
nose = mk('Hull_Nose', v, f, ['Paint'], merge=True)

# cockpit: a dark frame band following the nose, with shaped windscreen and
# side panes inset in it (mullions are the gaps between panes)
H = math.pi / 2
def band_top(ph):
    return 0.80 - 0.05 * ph
def band_bot(ph):
    return 0.705 - 0.085 * ph ** 1.15
def nose_patch(ph0, ph1, side, top_fn, bot_fn, off, G=8):
    vs, fs = [], []
    for i in range(G + 1):
        ph = ph0 + (ph1 - ph0) * i / G
        th = H - ph if side > 0 else H + ph
        for j in range(G + 1):
            t = bot_fn(ph) + (top_fn(ph) - bot_fn(ph)) * j / G
            vs.append(nose_point(t, th, off))
    for i in range(G):
        for j in range(G):
            q = (i * (G + 1) + j, i * (G + 1) + j + 1, (i + 1) * (G + 1) + j + 1, (i + 1) * (G + 1) + j)
            fs.append(q if side > 0 else q[::-1])
    return vs, fs
gv, gf, fv, ff = [], [], [], []
for side in (1, -1):
    v, f = nose_patch(0.0, 1.12, side, lambda p: band_top(p) + 0.012, lambda p: band_bot(p) - 0.014, 0.004, 16)
    base = len(fv); fv += v; ff += [tuple(base + k for k in q) for q in f]
    for ph0, ph1 in [(0.022, 0.40), (0.43, 0.78), (0.81, 1.07)]:
        v, f = nose_patch(ph0, ph1, side, lambda p: band_top(p) - 0.004, lambda p: band_bot(p) + 0.006, 0.008)
        base = len(gv); gv += v; gf += [tuple(base + k for k in q) for q in f]
mk('Hull_CockpitFrame', fv, ff, ['CockpitFrame'], merge=True)
glass = mk('Hull_Cockpit', gv, gf, ['CockpitGlass'], recalc=False)

tail_rings = []
for i in range(48):
    t = i / 47
    k = 1 - 0.86 * t ** 1.25
    tail_rings.append({'z': CE + t * F['tailLength'], 'rx': R * k, 'ry': R * k, 'cy': CY + 1.25 * t ** 1.6})
end = tail_rings[-1]
tail_rings.append({**end, 'rx': 0.0, 'ry': 0.0})
v, f = loft(tail_rings, 0, 2 * math.pi, 128, closed=True)
mk('Hull_Tail', v, f, ['Paint'], merge=True)
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.16, depth=0.35, location=V(0, end['cy'], end['z'] + 0.1), rotation=(math.pi / 2, 0, 0))
apu = bpy.context.active_object
apu.name = 'Hull_APU'
apu.data.materials.append(MATS['Exhaust'])

# belly fairing where the wing meets the fuselage
bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1, location=V(0, -0.98, W['rootLeadingZ'] + W['rootChord'] * 0.48))
fair = bpy.context.active_object
fair.name = 'Hull_Fairing'
fair.scale = (1.72, 5.4, 0.62)  # Blender axes: x, y(= -z three), z(= y three)
fair.data.materials.append(MATS['Paint'])
with ctx(fair):
    bpy.ops.object.transform_apply(scale=True, location=False)
    bpy.ops.object.shade_smooth()


# ---------------------------------------------------------------- wings
def naca(c, tc):
    return 5 * tc * (0.2969 * math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4)


def foil_points(n=22, camber=0.025):
    cs = [(1 - math.cos(math.pi * i / n)) / 2 for i in range(n + 1)]
    upper = [(c, 1) for c in reversed(cs)]
    lower = [(c, -1) for c in cs[1:-1]]
    return upper + lower, camber


FOIL, CAMBER = foil_points()


def section_loft(stations, name, mats, face_mat_fn=None):
    """stations: dicts with o (leading-edge point), chord, n (thickness dir), cdir, tc."""
    verts, faces, fmats = [], [], []
    L = len(FOIL)
    for s in stations:
        o, n, cd = Vector(s['o']), Vector(s['n']), Vector(s.get('cdir', (0, 0, 1)))
        for (c, sgn) in FOIL:
            cam = CAMBER * 4 * c * (1 - c) * s.get('camber', 1)
            th = (cam + sgn * naca(c, s['tc']) * (1 if sgn > 0 else 0.85)) * s['chord']
            p = o + cd * c * s['chord'] + n * th
            verts.append(tuple(p))
    for k in range(len(stations) - 1):
        for i in range(L):
            a, b = k * L + i, k * L + (i + 1) % L
            faces.append((a, a + L, b + L, b))
            fmats.append(face_mat_fn(k, i) if face_mat_fn else 0)
    for k, rev in ((0, True), (len(stations) - 1, False)):
        cap = tuple(k * L + i for i in range(L))
        faces.append(cap[::-1] if rev else cap)
        fmats.append(0)
    return mk(name, verts, faces, mats, fmats, recalc=True)


TAN_SW = math.tan(math.radians(W['sweepDeg']))
TAN_DH = math.tan(math.radians(W['dihedralDeg']))
ROOT_X, TIP_X, KINK_X = 0.9, W['span'] - 0.4, 6.2
TE_ROOT = W['rootLeadingZ'] + W['rootChord']


def le_z(x):
    return W['rootLeadingZ'] + (x - 1.2) * TAN_SW


def te_z(x):
    te_kink = TE_ROOT + (KINK_X - 1.2) * 0.06
    if x <= KINK_X:
        return TE_ROOT + (x - 1.2) * 0.06
    te_tip = le_z(TIP_X) + W['tipChord'] + 0.15
    return te_kink + (x - KINK_X) * (te_tip - te_kink) / (TIP_X - KINK_X)


def wing_y(x):
    return W['rootY'] + (x - 1.2) * TAN_DH


phi = math.radians(W['dihedralDeg'])
nvec = (-math.sin(phi), math.cos(phi), 0)
st = []
for i in range(25):
    x = ROOT_X + (TIP_X - ROOT_X) * (i / 24) ** 0.9
    a = (x - ROOT_X) / (TIP_X - ROOT_X)
    st.append({'o': (x, wing_y(x), le_z(x)), 'chord': te_z(x) - le_z(x), 'n': nvec, 'tc': 0.105 + 0.02 * min(1, a * 4) - 0.03 * a, 'x': x, 'camber': min(1, a * 3)})
# blended winglet: the section turns up through ~80 degrees and sweeps back
p = Vector(st[-1]['o'])
chord = st[-1]['chord']
for k in range(1, 9):
    ang = math.radians(6 + 74 * min(1, k / 5))
    step = 0.16 if k <= 5 else 0.36
    p = p + Vector((math.cos(ang) * step, math.sin(ang) * step, 0.22 * step + 0.05))
    chord = max(0.55, chord - 0.14)
    st.append({'o': tuple(p), 'chord': chord, 'n': (-math.sin(ang), math.cos(ang), 0), 'tc': 0.09, 'x': 99, 'camber': 0.3})

NU = 23  # number of upper-surface foil points


def wing_mat(k, i):
    s = st[k]
    if s['x'] == 99 or st[k + 1]['x'] == 99:
        return 4
    c, sgn = FOIL[i]
    if c < 0.05:
        return 2
    if i < NU and c > 0.76 and 1.6 < s['x'] < 15.2:
        return 3
    return 0 if i < NU else 1


wing_r = section_loft(st, 'Wing_R', ['WingTop', 'WingBottom', 'WingLE', 'Flap', 'Winglet'], wing_mat)
smooth_angle(wing_r, 30)

# flap-track fairings under the trailing edge
for i, x in enumerate([3.4, 8.2, 10.9, 13.4]):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=V(x, wing_y(x) - 0.12, te_z(x) - 0.35))
    ft = bpy.context.active_object
    ft.name = f'Wing_Fairing_R{i}'
    ft.scale = (0.13, 1.25, 0.17)
    ft.data.materials.append(MATS['WingBottom'])
    with ctx(ft):
        bpy.ops.object.transform_apply(scale=True)
        bpy.ops.object.shade_smooth()


# ---------------------------------------------------------------- engines
def lathe(profile, segs, name, mats, mat_idx_fn, cx, cy, cz):
    verts, faces, fm = [], [], []
    for (r, z) in profile:
        for j in range(segs):
            a = 2 * math.pi * j / segs
            verts.append((cx + r * math.cos(a), cy + r * math.sin(a), cz + z))
    for i in range(len(profile) - 1):
        for j in range(segs):
            a = i * segs + j
            b = i * segs + (j + 1) % segs
            faces.append((a, b, b + segs, a + segs))
            fm.append(mat_idx_fn(i))
    return mk(name, verts, faces, mats, fm)


EX = W['engineSpan']
wy = wing_y(EX)
ER = 0.95
EY = wy - 0.32 - ER - 0.22
EZ = le_z(EX) - 2.35
outer = [(0.68, 0.62), (0.74, 0.16), (0.77, 0.06), (0.82, 0.0), (0.88, 0.03), (0.92, 0.12), (0.95, 0.4), (0.96, 0.9),
         (0.95, 1.7), (0.91, 2.5), (0.84, 3.1), (0.76, 3.55), (0.72, 3.75)]
nac = lathe(outer, 72, 'Engine_Nacelle_R', ['Nacelle', 'NacelleLip', 'Intake'], lambda i: 2 if i < 2 else (1 if i < 4 else 0), EX, EY, EZ)
smooth_angle(nac, 50)
core = [(0.64, 3.55), (0.56, 3.7), (0.48, 3.95), (0.38, 4.3), (0.22, 4.6), (0.04, 4.78)]
lathe(core, 48, 'Engine_Core_R', ['Exhaust'], lambda i: 0, EX, EY, EZ)
spin = [(0.0, 0.18), (0.08, 0.24), (0.16, 0.36), (0.22, 0.52), (0.24, 0.62)]
lathe(spin, 40, 'Engine_Spinner_R', ['Spinner'], lambda i: 0, EX, EY, EZ)
# fan blades
bv, bf = [], []
for b in range(22):
    a0 = 2 * math.pi * b / 22
    base = len(bv)
    for (r, tw) in [(0.23, 0.55), (0.74, 0.18)]:
        for d in (-1, 1):
            a = a0 + d * 0.11 * (0.4 if r > 0.5 else 1)
            bv.append((EX + r * math.cos(a), EY + r * math.sin(a), EZ + 0.6 + d * tw * 0.12))
    bf.append((base, base + 1, base + 3, base + 2))
mk('Engine_Fan_R', bv, bf, ['Fan'], smooth=False)
# pylon
py_st = []
for k, y in enumerate([EY + ER * 0.82, wy - 0.18]):
    py_st.append({'o': (EX, y, EZ + 0.7 + k * 0.9), 'chord': 3.7 - k * 0.6, 'n': (1, 0, 0), 'cdir': (0, 0.04 * k, 1), 'tc': 0.07, 'camber': 0})
section_loft(py_st, 'Engine_Pylon_R', ['Nacelle'])

# ---------------------------------------------------------------- tail
fin_st = []
for y, le, c in [(1.9, 14.9, 8.0), (2.6, 16.1, 6.8), (3.3, 16.9, 6.1), (5.0, 18.25, 4.7), (6.8, 19.65, 3.4), (8.6, 21.0, 2.3)]:
    fin_st.append({'o': (0, y, le), 'chord': c, 'n': (1, 0, 0), 'tc': 0.11, 'camber': 0})
fin = section_loft(fin_st, 'Tail_Fin', ['TailPaint'])
smooth_angle(fin, 35)
stab_st = []
for i in range(7):
    a = i / 6
    x = 0.4 + 6.0 * a
    stab_st.append({'o': (x, 1.25 + (x - 0.4) * TAN_DH, 18.4 + (x - 0.4) * math.tan(math.radians(32))), 'chord': 3.6 - 2.2 * a, 'n': (0, 1, 0), 'tc': 0.1, 'camber': 0})
stab = section_loft(stab_st, 'Tail_Stab_R', ['Stab'])
smooth_angle(stab, 35)

# small blade antennas and nav lights
for i, z in enumerate([-3.5, 6.0]):
    ant = [{'o': (0, CY + R - 0.05, z), 'chord': 0.45, 'n': (1, 0, 0), 'tc': 0.08, 'camber': 0},
           {'o': (0, CY + R + 0.32, z + 0.28), 'chord': 0.2, 'n': (1, 0, 0), 'tc': 0.08, 'camber': 0}]
    section_loft(ant, f'Hull_Antenna{i}', ['Antenna'])
for name, m, loc in [('Nav_Right', 'NavGreen', (W['span'] - 0.25, wing_y(W['span'] - 0.4) + 0.05, le_z(W['span'] - 0.4) + 0.3)),
                     ('Nav_Left', 'NavRed', (-(W['span'] - 0.25), wing_y(W['span'] - 0.4) + 0.05, le_z(W['span'] - 0.4) + 0.3)),
                     ('Nav_Tail', 'NavWhite', (0, end['cy'], end['z'] + 0.25)), ('Nav_Beacon', 'NavRed', (0, CY + R + 0.02, 1.5))]:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.07, location=V(*loc))
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(MATS[m])


def mirror_copy(ob, name):
    me = ob.data.copy()
    me.name = name
    bm = bmesh.new()
    bm.from_mesh(me)
    for vtx in bm.verts:
        vtx.co.x = -vtx.co.x
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


for o in list(scene.objects):
    if o.name.startswith(('Wing', 'Engine', 'Tail')) and '_R' in o.name:
        mirror_copy(o, o.name.replace('_R', '_L'))

# ---------------------------------------------------------------- cabin interior
R_IN = R - 0.14
Z0, Z1 = max(CS + 0.08, ROWZ[0] - 1.3), min(CE - 0.08, ROWZ[-1] + 0.9)
TH_CUT = math.asin((A['belt']['bottomY'] - CY) / R_IN)
TH_TOP = math.asin((1.72 - CY) / R_IN)
TH_FLOOR = math.asin((0.0 - CY) / R_IN)
lin_rings = [{'z': Z0 + (Z1 - Z0) * i / 8, 'rx': R_IN, 'ry': R_IN, 'cy': CY} for i in range(9)]

reveal_outer = rr_loop(WIN['width'], WIN['height'], 0.1)
reveal_inner = rr_loop(WIN['width'] + 0.1, WIN['height'] + 0.13, 0.15)

for side, tag in ((1, 'R'), (-1, 'L')):
    t0, t1 = (TH_CUT, TH_TOP) if side > 0 else (math.pi - TH_TOP, math.pi - TH_CUT)
    v, f = loft(lin_rings, t0, t1, 24)
    lin = mk(f'Upper_Lining_{tag}', v, f, ['Lining'])
    solidify(lin, 0.03, 1)
    cv, cf = [], []
    for zc in WINZ:
        base = len(cv)
        for rad in (R_IN - 0.25, R_IN + 0.2):
            for (u, vv) in reveal_inner:
                cv.append((side * rad * math.cos(THETA_WIN + vv / R_IN), CY + rad * math.sin(THETA_WIN + vv / R_IN), zc + u))
        n = len(reveal_inner)
        cf += tube(range(n), range(n), base)
        cf.append(tuple(base + i for i in range(n)))
        cf.append(tuple(base + n + i for i in reversed(range(n))))
    cut = mk('cut', cv, cf, ['Lining'], smooth=False, recalc=True)
    boolean_diff(lin, cut)
    remove(cut)
    smooth_angle(lin, 30)

    # window reveals (the tunnel from lining to skin), inner panes and shades
    rv, rf, pv2, pf2, sv, sf = [], [], [], [], [], []
    for wi, zc in enumerate(WINZ):
        base = len(rv)
        for (u, vv) in reveal_inner:
            rv.append(on_wall(u, vv, R_IN + 0.005, side, THETA_WIN, zc))
        for (u, vv) in reveal_outer:
            rv.append(on_wall(u, vv, R - 0.065, side, THETA_WIN, zc))
        rf += tube(range(len(reveal_inner)), range(len(reveal_inner)), base)
        pb = len(pv2)
        for (u, vv) in reveal_outer:
            pv2.append(on_wall(u * 0.98, vv * 0.98, R - 0.06, side, THETA_WIN, zc))
        idx = list(range(pb, pb + len(reveal_outer)))
        pf2.append(tuple(idx[::-1] if side > 0 else idx))
        h = ((wi * 2654435761) % 1000) / 1000  # deterministic: some shades part-drawn
        if h < 0.32:
            frac = 0.25 + 0.5 * ((wi * 40503) % 100) / 100
            hh = WIN['height'] + 0.1
            top, bot = hh / 2, hh / 2 - hh * frac
            sb = len(sv)
            for (u, vv) in [(-(WIN['width'] + 0.08) / 2, bot), ((WIN['width'] + 0.08) / 2, bot), ((WIN['width'] + 0.08) / 2, top), (-(WIN['width'] + 0.08) / 2, top)]:
                sv.append(on_wall(u, vv, R_IN + 0.045, side, THETA_WIN, zc))
            sf.append((sb, sb + 1, sb + 2, sb + 3) if side < 0 else (sb + 3, sb + 2, sb + 1, sb))
    mk(f'Upper_Reveals_{tag}', rv, rf, ['Reveal'])
    mk(f'Upper_Panes_{tag}', pv2, pf2, ['Pane'], smooth=False)
    if sv:
        mk(f'Upper_Shades_{tag}', sv, sf, ['Shade'], smooth=False)

    # lower lining (dado) with a return-air grille strip, stays put
    t0, t1 = (TH_FLOOR, TH_CUT) if side > 0 else (math.pi - TH_CUT, math.pi - TH_FLOOR)
    v, f = loft(lin_rings, t0, t1, 10)
    lo = mk(f'Cabin_LiningLow_{tag}', v, f, ['Lining'])
    solidify(lo, 0.03, 1)
    g0 = math.asin((0.02 - CY) / (R_IN - 0.01))
    g1 = math.asin((0.13 - CY) / (R_IN - 0.01))
    gr = [{**r, 'rx': R_IN - 0.012, 'ry': R_IN - 0.012} for r in lin_rings]
    v, f = loft(gr, *((g0, g1) if side > 0 else (math.pi - g1, math.pi - g0)), 3)
    mk(f'Cabin_Grille_{tag}', v, f, ['Grille'])

    # overhead bins: one module every two rows, with latches and a PSU strip below
    prof = [(1.04, 1.60), (1.66, 1.60), (1.62, 1.75), (1.42, 1.94), (1.12, 2.12), (1.02, 2.05), (0.975, 1.90), (0.985, 1.74)]
    bvv, bff, bfm, lv, lf = [], [], [], [], []
    # bins run the whole seated cabin in equal modules (rows no longer share one pitch)
    zb = max(CS + 0.15, ROWZ[0] - 0.78)
    mod_len = (min(CE - 0.12, ROWZ[-1] + 0.5) - zb) / BIN_MODULES
    for m in range(BIN_MODULES):
        z0, z1 = zb + m * mod_len, zb + (m + 1) * mod_len - 0.014
        base = len(bvv)
        for z in (z0, z1):
            for (x, y) in prof:
                bvv.append((side * x, y, z))
        n = len(prof)
        for i in range(n):
            j = (i + 1) % n
            q = (base + i, base + j, base + n + j, base + n + i)
            bff.append(q if side < 0 else q[::-1])
            bfm.append(1 if i == 0 else 0)
        cap0 = tuple(base + i for i in range(n))
        cap1 = tuple(base + n + i for i in reversed(range(n)))
        bff += [cap0 if side < 0 else cap0[::-1], cap1 if side < 0 else cap1[::-1]]
        bfm += [0, 0]
        # latch on the door face
        zc = (z0 + z1) / 2
        lb = len(lv)
        for (dy, dz) in [(-0.02, -0.07), (-0.02, 0.07), (0.02, 0.07), (0.02, -0.07)]:
            lv.append((side * 0.968, 1.80 + dy, zc + dz))
        lf.append((lb, lb + 1, lb + 2, lb + 3) if side > 0 else (lb + 3, lb + 2, lb + 1, lb))
    bins = mk(f'Upper_Bins_{tag}', bvv, bff, ['Bin', 'PSU'], bfm, recalc=True)
    bevel(bins, 0.01, 2, 35)
    smooth_angle(bins, 35)
    mk(f'Upper_Latches_{tag}', lv, lf, ['Latch'], smooth=False)

    # reading lights (three per row, facing down)
    rlv, rlf = [], []
    for z in ROWZ:
        for x in (1.16, 1.32, 1.48):
            b0 = len(rlv)
            for k in range(8):
                a = 2 * math.pi * k / 8
                rlv.append((side * (x + 0.028 * math.cos(a)), 1.592, z + 0.08 + 0.028 * math.sin(a)))
            ring = tuple(range(b0, b0 + 8))
            rlf.append(ring if side < 0 else ring[::-1])
    mk(f'Upper_ReadingLights_{tag}', rlv, rlf, ['ReadingLight'], smooth=False)

    # cove light strip along the inner top edge of the bins
    cvv = [(side * 1.09, 2.125, zb), (side * 1.15, 2.13, zb), (side * 1.15, 2.13, zb + BIN_MODULES * mod_len), (side * 1.09, 2.125, zb + BIN_MODULES * mod_len)]
    mk(f'Upper_Cove_{tag}', cvv, [(0, 1, 2, 3) if side < 0 else (3, 2, 1, 0)], ['Cove'], smooth=False)

# centre ceiling panel (arched, facing down)
zb = max(CS + 0.15, ROWZ[0] - 0.78)
ze = min(CE - 0.12, ROWZ[-1] + 0.5)
cvv, cff = [], []
NS = 18
for k in range(NS + 1):
    x = -1.13 + 2.26 * k / NS
    y = 2.13 + 0.27 * (1 - (x / 1.13) ** 2)
    cvv += [(x, y, zb), (x, y, ze)]
for k in range(NS):
    a = 2 * k
    cff.append((a, a + 1, a + 3, a + 2))
mk('Upper_Ceiling', cvv, cff, ['Ceiling'], recalc=False)

# galley and lavatory modules
# (the three-cabin layout fills the cabin, so these are shallow wall modules at each end)
for name, x, z, d in [('Cabin_GalleyFL', -1.02, CS + 0.2, 0.3), ('Cabin_GalleyFR', 1.02, CS + 0.2, 0.3),
                      ('Cabin_LavRL', -1.08, CE - 0.1, 0.16), ('Cabin_LavRR', 1.08, CE - 0.1, 0.16)]:
    bpy.ops.mesh.primitive_cube_add(size=1, location=V(x, 1.0, z))
    o = bpy.context.active_object
    o.name = name
    o.scale = (1.3, d, 2.0)
    o.data.materials.append(MATS['Galley'])
    with ctx(o):
        bpy.ops.object.transform_apply(scale=True)
    bevel(o, 0.03, 3, 40)
    smooth_angle(o, 35)

# ---------------------------------------------------------------- seat templates (seat-local)


def box(name, size, loc, mats, bev=0.0, segs=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=V(*loc))
    o = bpy.context.active_object
    o.name = name
    o.scale = (size[0], size[2], size[1])
    for m in mats:
        o.data.materials.append(MATS[m])
    with ctx(o):
        bpy.ops.object.transform_apply(scale=True, location=True)
    if bev:
        bevel(o, bev, segs, 50)
    smooth_angle(o, 40)
    return o


cush = box('SeatPart_Cushion', (0.44, 0.13, 0.47), (0, 0.41, -0.03), ['Upholstery'], 0.055, 6)

# seat back: a contoured side profile extruded across the seat width
back_prof = [(0.47, 0.19), (0.60, 0.175), (0.78, 0.19), (0.98, 0.225), (1.16, 0.255), (1.19, 0.28),
             (1.17, 0.33), (0.95, 0.345), (0.70, 0.335), (0.48, 0.30)]
bv, bf = [], []
for x in (-0.22, 0.22):
    for (y, z) in back_prof:
        bv.append((x, y, z))
n = len(back_prof)
for i in range(n):
    j = (i + 1) % n
    bf.append((i, j, n + j, n + i))
bf.append(tuple(range(n)))
bf.append(tuple(n + i for i in reversed(range(n))))
back = mk('SeatPart_Back', bv, bf, ['Upholstery'], recalc=True)
bevel(back, 0.05, 6, 30)
smooth_angle(back, 50)


def back_z(y):
    pts = [(1.17, 0.33), (0.95, 0.345), (0.70, 0.335), (0.48, 0.30)]
    for (y0, z0), (y1, z1) in zip(pts, pts[1:]):
        if y1 <= y <= y0:
            return z0 + (z1 - z0) * (y - y0) / (y1 - y0)
    return 0.33


def front_z(y):
    pts = [(0.47, 0.19), (0.60, 0.175), (0.78, 0.19), (0.98, 0.225), (1.16, 0.255)]
    for (y0, z0), (y1, z1) in zip(pts, pts[1:]):
        if y0 <= y <= y1:
            return z0 + (z1 - z0) * (y - y0) / (y1 - y0)
    return 0.25


def plate(name, x0, x1, y0, y1, zfn, dz, matn, facing):
    pv, pf = [], []
    G = 6
    for i in range(G + 1):
        y = y0 + (y1 - y0) * i / G
        for x in (x0, x1):
            pv.append((x, y, zfn(y) + dz))
    for i in range(G):
        a = 2 * i
        q = (a, a + 1, a + 3, a + 2)
        pf.append(q if facing > 0 else q[::-1])
    return mk(name, pv, pf, [matn], smooth=True)


plate('SeatPart_Headrest', -0.17, 0.17, 0.98, 1.16, front_z, -0.006, 'Headrest', -1)
plate('SeatPart_Screen', -0.12, 0.12, 0.905, 1.045, back_z, 0.008, 'Screen', 1)
plate('SeatPart_Tray', -0.19, 0.19, 0.64, 0.86, back_z, 0.006, 'Tray', 1)
plate('SeatPart_Pocket', -0.18, 0.18, 0.50, 0.62, back_z, 0.012, 'Pocket', 1)

# triple-seat frame: legs, beams and armrests for one 3-seat block (origin = middle seat)
parts = []
for x in (-0.36, 0.36):
    parts.append(box('_leg', (0.05, 0.34, 0.05), (x, 0.17, -0.14), ['Frame'], 0.01))
    parts.append(box('_leg', (0.05, 0.36, 0.05), (x, 0.18, 0.2), ['Frame'], 0.01))
    parts.append(box('_track', (0.06, 0.04, 0.5), (x, 0.02, 0.03), ['Frame'], 0.008))
for z in (-0.12, 0.18):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.024, depth=1.42, location=V(0, 0.33, z), rotation=(0, math.pi / 2, 0))
    c = bpy.context.active_object
    c.data.materials.append(MATS['Frame'])
    with ctx(c):
        bpy.ops.object.transform_apply(rotation=True, location=True)
        bpy.ops.object.shade_smooth()
    parts.append(c)
for x in (-0.72, -0.24, 0.24, 0.72):
    parts.append(box('_arm', (0.05, 0.05, 0.42), (x, 0.635, 0.03), ['Armpad'], 0.015))
    parts.append(box('_post', (0.04, 0.3, 0.05), (x, 0.47, 0.21), ['Frame'], 0.008))
with bpy.context.temp_override(active_object=parts[0], selected_editable_objects=parts, selected_objects=parts):
    bpy.ops.object.join()
parts[0].name = 'SeatPart_Frame3'

# UVs for textured parts: cube projection in metres (1 UV unit = 1 m), so a
# fabric or speckle texture keeps a believable physical scale everywhere.
def cube_uv(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            c = l.vert.co
            l[uv].uv = (c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y)
    bm.to_mesh(o.data)
    bm.free()
for o in scene.objects:
    if o.type == 'MESH' and (o.name.startswith('SeatPart_') or o.name.startswith('Upper_Lining') or o.name.startswith('Cabin_LiningLow')):
        cube_uv(o)

# ---------------------------------------------------------------- export
# Bake every transform so vertex positions are in aircraft space (the web
# livery shader reads object-space position).
for o in list(scene.objects):
    with ctx(o):
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in scene.objects:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False, export_apply=True, export_yup=True)
print('EXPORTED', OUT, len(scene.objects), 'objects')
for o in sorted(scene.objects, key=lambda o: o.name):
    print(f'  {o.name:28s} verts={len(o.data.vertices) if o.type == "MESH" else 0}')
