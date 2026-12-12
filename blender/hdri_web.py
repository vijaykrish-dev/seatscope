# Converts the chosen HDRI into web assets: a 1k Radiance .hdr for lighting and
# reflections, and a 2k tonemapped JPEG for the visible sky.
import bpy, sys, numpy as np
src, out_hdr, out_jpg, shift = sys.argv[sys.argv.index('--') + 1:]
img = bpy.data.images.load(src)
# Rotate the environment about the vertical axis by rolling the equirect image,
# so the sun lands where the shot needs it (no runtime rotation to get wrong).
w, h = img.size
px0 = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
px0 = np.roll(px0, int(round(float(shift) * w)), axis=1)
img.pixels = px0.ravel()
lum = px0[..., :3] @ np.array([0.2126, 0.7152, 0.0722])
y, x = np.unravel_index(np.argmax(lum), lum.shape)
print('SUN u=%.4f v=%.4f' % ((x + 0.5) / w, (y + 0.5) / h))
a = img.copy(); a.scale(1024, 512)
a.filepath_raw = out_hdr; a.file_format = 'HDR'; a.save()
b = img.copy(); b.scale(2048, 1024)
px = np.array(b.pixels[:], dtype=np.float32).reshape(-1, 4)
rgb = px[:, :3] * 0.85
rgb = rgb / (1 + rgb * 0.35)  # soft shoulder keeps the sun from clipping hard
px[:, :3] = np.clip(rgb, 0, 1)
c = bpy.data.images.new('sky', 2048, 1024)
c.colorspace_settings.name = 'Linear Rec.709'
c.pixels = px.ravel()
c.filepath_raw = out_jpg; c.file_format = 'JPEG'
bpy.context.scene.render.image_settings.quality = 88
c.save()
print('ok')
