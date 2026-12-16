# Title wordmarks for the start screen (Claude, Stage A finish). Draws "NIGHT TANKER" into a PNG so it looks the
# same on every phone (no web font to load). Fonts are free system fonts on the build box, drawn into an image.
#   python3 tools/title.py            -> assets/ui/title-moon.png (silver serif; the owner's pick, 15 Dec)
# The backdrop assets/ui/title-moon.jpg is the game's own moon shot (view=moon, letterbox off) at 1688x780.
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

TEXT = 'NIGHT TANKER'

def tracked(font, track, pad=40):
    # Lay the letters out one by one with extra spacing (tracking), return an L mask.
    widths = [font.getlength(ch) for ch in TEXT]
    asc, desc = font.getmetrics()
    W = int(sum(widths) + track * (len(TEXT) - 1)) + pad * 2
    H = asc + desc + pad * 2
    m = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(m)
    x = pad
    for ch, w in zip(TEXT, widths):
        d.text((x, pad), ch, font=font, fill=255)
        x += w + track
    return m.crop(m.getbbox()).copy() if m.getbbox() else m

def finish(mask, top, bottom, glow, glow_a, out, pad=36):
    W, H = mask.size
    m = Image.new('L', (W + pad * 2, H + pad * 2), 0); m.paste(mask, (pad, pad))
    W, H = m.size
    grad = Image.new('RGB', (1, H))
    for y in range(H):
        t = min(1, max(0, (y - pad) / max(1, H - 2 * pad)))
        grad.putpixel((0, y), tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    grad = grad.resize((W, H))
    halo = m.filter(ImageFilter.GaussianBlur(pad * 0.45)).point(lambda v: int(v * glow_a))
    img = Image.new('RGBA', (W, H), glow + (0,))
    img.putalpha(halo)
    letters = grad.convert('RGBA'); letters.putalpha(m)
    img = Image.alpha_composite(img, letters)
    img.save(out)
    print(out, img.size)

def main(outdir='assets/ui'):
    serif = ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf', 150)
    finish(tracked(serif, 62), (236, 238, 244), (150, 160, 178), (150, 175, 220), 0.35, f'{outdir}/title-moon.png')

if __name__ == '__main__':
    main(*sys.argv[1:])
