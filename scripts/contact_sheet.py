# Builds screenshots-v1/contact-sheet.png from the numbered screenshots (needs Pillow).
import glob, os, sys
from PIL import Image, ImageDraw
d = sys.argv[1] if len(sys.argv) > 1 else '../screenshots-v1'
files = sorted(f for f in glob.glob(os.path.join(d, '[0-9]*.png')))
cols, scale, pad, label_h = 5, 0.5, 14, 26
imgs = [Image.open(f).convert('RGB') for f in files]
tw, th = int(imgs[0].width * scale), int(imgs[0].height * scale)
rows = -(-len(imgs) // cols)
sheet = Image.new('RGB', (cols * (tw + pad) + pad, rows * (th + label_h + pad) + pad), (18, 10, 39))
dr = ImageDraw.Draw(sheet)
for i, (f, im) in enumerate(zip(files, imgs)):
    x = pad + (i % cols) * (tw + pad)
    y = pad + (i // cols) * (th + label_h + pad)
    sheet.paste(im.resize((tw, th), Image.LANCZOS), (x, y + label_h))
    dr.text((x, y + 6), os.path.basename(f)[:-4], fill=(255, 211, 110))
sheet.save(os.path.join(d, 'contact-sheet.png'))
print('saved', sheet.size, len(imgs), 'images')
