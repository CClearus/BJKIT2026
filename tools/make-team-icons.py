"""Team icons for the Unity board: one "<clan> on a Stick.png" (a clan fan on a stick, transparent PNG)
becomes two standees, <clan>-a.png and <clan>-b.png, with a small white pennant tied to the stick:
Team A's pennant flies to the right, Team B's to the left, so the two teams read apart even when tiny and side by side.

  python tools/make-team-icons.py                 # every "<clan> on a Stick.png" in Game/BJKIT/Art/TeamIcons
  python tools/make-team-icons.py "C:/path/khrutha on a Stick.png"   # one file (also copied into Art/TeamIcons)

Output: Game/BJKIT/Assets/Resources/TeamIcons/<clan>-a.png / -b.png. The stick is centred in the picture and its
bottom is the bottom edge, so Unity can plant it in the sand with the sprite pivot at (0.5, 0).
BoardTeams.cs looks the pictures up by team id ("khrutha-a"); a clan without pictures gets the drawn letter card. """
import glob, os, shutil, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'Game', 'BJKIT', 'Art', 'TeamIcons')
OUT = os.path.join(ROOT, 'Game', 'BJKIT', 'Assets', 'Resources', 'TeamIcons')
HEIGHT = 640          # px of the finished picture
SS = 2                # supersampling for the pennant
FONT = 'C:/Windows/Fonts/arialbd.ttf'


def build(src):
    clan = os.path.basename(src).replace(' on a Stick.png', '').strip().lower().replace(' ', '-')
    im = Image.open(src).convert('RGBA')
    x0, y0, x1, y1 = im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
    im = im.crop((x0, y0, x1, y1))
    w, h = im.size
    # the stick: the opaque columns of a row near the bottom
    row = [x for x in range(w) if im.getpixel((x, h - 25))[3] > 10]
    sl, sr = min(row), max(row)
    cx = (sl + sr) / 2
    # wide enough for the fan AND for the pennant sticking out of either side of the stick
    half = int(max(cx, w - cx, (sr - sl) / 2 + int(h * 0.44) + 12)) + 4
    # fan colour (for the letter): the most common strongly-coloured opaque pixel of the top half
    small = im.crop((0, 0, w, h // 2)).resize((60, 30))
    px = [p for p in small.getdata() if p[3] > 200 and max(p[:3]) - min(p[:3]) > 25]
    fan = max(set(px), key=px.count)[:3] if px else (200, 70, 60)
    ink = tuple(int(c * 0.55) for c in fan)

    stick_top = int(h * 0.70)          # the stick starts under the fan: tie the pennant on the lower part
    flag_h = int(h * 0.19)
    flag_w = int(h * 0.44)
    fy = int(h * 0.83) - flag_h // 2
    font = ImageFont.truetype(FONT, int(flag_h * 0.80 * SS))
    outs = {}
    for team, side in (('a', 1), ('b', -1)):
        canvas = Image.new('RGBA', (half * 2, h), (0, 0, 0, 0))
        canvas.alpha_composite(im, (int(round(half - cx)), 0))
        # pennant on its own supersampled layer
        lw, lh = (flag_w + 12) * SS, (flag_h + 12) * SS
        layer = Image.new('RGBA', (lw, lh), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        # attached edge on the stick side, swallow-tail on the free end
        ax = 6 * SS if side == 1 else lw - 6 * SS               # x of the stick edge
        fx = lw - 6 * SS if side == 1 else 6 * SS               # x of the free end
        notch = fx - side * flag_h * SS * 0.42
        top, bot = 6 * SS, lh - 6 * SS
        poly = [(ax, top), (fx, top), (notch, (top + bot) / 2), (fx, bot), (ax, bot)]
        d.polygon(poly, fill=(255, 255, 255, 255), outline=ink + (255,), width=5 * SS)
        # the letter sits in the wide part of the flag
        txt = team.upper()
        bb = d.textbbox((0, 0), txt, font=font)
        mid = (ax + notch) / 2
        d.text((mid - (bb[0] + bb[2]) / 2, (lh - (bb[1] + bb[3])) / 2), txt, font=font, fill=fan + (255,))
        layer = layer.resize((lw // SS, lh // SS), Image.LANCZOS)
        px0 = half + (int(round((sr - cx))) - 2 if side == 1 else -int(round(cx - sl)) + 2 - layer.width)
        canvas.alpha_composite(layer, (px0, fy - 6))
        outs[team] = canvas.resize((int(canvas.width * HEIGHT / h), HEIGHT), Image.LANCZOS)
    os.makedirs(OUT, exist_ok=True)
    for team, img in outs.items():
        p = os.path.join(OUT, f'{clan}-{team}.png')
        img.save(p, optimize=True)
        print('wrote', os.path.relpath(p, ROOT), img.size)


if __name__ == '__main__':
    os.makedirs(ART, exist_ok=True)
    files = sys.argv[1:]
    for f in files:
        dst = os.path.join(ART, os.path.basename(f))
        if os.path.abspath(f) != os.path.abspath(dst):
            shutil.copy2(f, dst)
    for f in sorted(glob.glob(os.path.join(ART, '* on a Stick.png'))):
        build(f)
