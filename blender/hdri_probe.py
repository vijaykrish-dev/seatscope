# Probe HDRIs: write a small tonemapped preview and report the sun direction
# (brightest region) in three.js coordinates for equirect mapping.
import bpy, sys, math, numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]
for path in argv:
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]
    lum = px @ np.array([0.2126, 0.7152, 0.0722])
    y, x = np.unravel_index(np.argmax(lum), lum.shape)
    u, v = (x + 0.5) / w, (y + 0.5) / h            # v=0 bottom row in Blender pixels
    phi = (u - 0.5) * 2 * math.pi                    # longitude
    theta = (v - 0.5) * math.pi                      # latitude, + up
    # three.js equirect: dir = (-cos(lat)*cos? ...) -> use standard: x = cos(lat)*sin(lon)?? report raw
    print(f'{path.split("/")[-1]}: {w}x{h} max={lum.max():.0f} at u={u:.3f} v={v:.3f} elev={math.degrees(theta):.1f} lon={math.degrees(phi):.1f} meanTop={lum[h//2:].mean():.2f} meanBottom={lum[:h//2].mean():.2f}')
    small = np.clip(px[::8, ::8] / (1 + px[::8, ::8]), 0, 1) ** (1 / 2.2)
    out = bpy.data.images.new('p', small.shape[1], small.shape[0])
    out.pixels = np.concatenate([small, np.ones(small.shape[:2] + (1,))], axis=2).ravel()
    out.filepath_raw = '/Users/vijay-zsdch1636/Desktop/seatscope/assets-src/preview/' + path.split('/')[-1].replace('.hdr', '.png')
    out.file_format = 'PNG'
    out.save()
