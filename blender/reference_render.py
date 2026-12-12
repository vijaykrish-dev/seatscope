# Cycles reference renders of the same GLB, HDRI and sun as the browser, to
# compare against the live view (evidence of the target, not a deliverable).
import bpy, sys, math
from mathutils import Vector
glb, hdri, out_dir = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene
for o in list(sc.objects):
    if o.name.startswith('SeatPart_'):
        o.hide_render = True
sc.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as e:
    print('gpu fallback', e)
sc.cycles.samples = 96
sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1400, 920
sc.view_settings.view_transform = 'AgX'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
nt = w.node_tree; env = nt.nodes.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(hdri)
nt.links.new(env.outputs['Color'], nt.nodes['Background'].inputs['Color']); nt.nodes['Background'].inputs['Strength'].default_value = 0.6
def V(x, y, z): return Vector((x, -z, y))
sun_dir = V(-0.402, 0.742, -0.537).normalized()
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.0; sun.angle = math.radians(0.6)
so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
so.rotation_euler = (-sun_dir).to_track_quat('-Z', 'Y').to_euler()
def cam(name, pos, target, lens):
    c = bpy.data.cameras.new(name); c.lens = lens; c.clip_start = 0.03; c.clip_end = 5000
    o = bpy.data.objects.new(name, c); sc.collection.objects.link(o)
    o.location = V(*pos); o.rotation_euler = (V(*target) - V(*pos)).to_track_quat('-Z', 'Y').to_euler()
    return o
# exterior: same 3/4 pose as the browser hero (az -2.42, el 0.2, dist 58, aim offset)
az, el, d = -2.42, 0.2, 58
c0 = (0, 0.6, 2.5)
pos = (c0[0] + math.cos(az) * math.cos(el) * d, c0[1] + math.sin(el) * d, c0[2] + math.sin(az) * math.cos(el) * d)
shots = [('ref-exterior', pos, (2.0, 0.6, 9.5), 50), ('ref-cabin-20C', (-0.51, 1.14, 6.31), (0.74, 0.86, 3.6), 26)]
for name, p, t, lens in shots:
    sc.camera = cam(name, p, t, lens)
    sc.render.filepath = f'{out_dir}/{name}.png'
    bpy.ops.render.render(write_still=True)
    print('RENDERED', name)
