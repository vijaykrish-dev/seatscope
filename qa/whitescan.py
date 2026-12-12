import sys, glob
from PIL import Image
for f in sorted(glob.glob(sys.argv[1] + '/*.png')):
    im = Image.open(f).convert('RGB').resize((250, 195))
    px = list(im.getdata())
    white = sum(1 for r, g, b in px if r > 232 and g > 232 and b > 228) / len(px)
    flag = '  <-- WHITE' if white > 0.35 else ''
    print(f.split('/')[-1], f'{white:.2f}', flag)
