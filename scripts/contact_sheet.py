# Builds screenshots-v1/contact-sheet.png from the numbered screenshots (needs Pillow).
import glob, os, sys
from PIL import Image, ImageDraw
d = sys.argv[1] if len(sys.argv) > 1 else '../screenshots-v2'
# night shots (n..) first, then day shots (d..)
files = sorted(glob.glob(os.path.join(d, '[nd][0-9]*.png')), key=lambda f: (os.path.basename(f)[0] != 'n', os.path.basename(f)))
cols, scale, pad, label_h = 7, 0.42, 12, 24
imgs = [Image.open(f).convert('RGB') for f in files]
tw, th = int(imgs[0].width * scale), int(imgs[0].height * scale)
rows = -(-len(imgs) // cols)
sheet = Image.new('RGB', (cols * (tw + pad) + pad, rows * (th + label_h + pad) + pad), (40, 40, 48))
dr = ImageDraw.Draw(sheet)
for i, (f, im) in enumerate(zip(files, imgs)):
    x = pad + (i % cols) * (tw + pad)
    y = pad + (i // cols) * (th + label_h + pad)
    sheet.paste(im.resize((tw, th), Image.LANCZOS), (x, y + label_h))
    dr.text((x, y + 6), os.path.basename(f)[:-4], fill=(255, 255, 255))
sheet.save(os.path.join(d, 'contact-sheet.png'))
print('saved', sheet.size, len(imgs), 'images')
