# Table posters for the 12 teams, in the user's sleek style (flat clan colour, big emblem, big team letter).
#   python tools/make-team-posters.py   -> print/team-posters.pdf (12 A4 pages) + print/team-posters-preview.png
# Each page is a table tent: print A4 portrait at 100 % (no "fit to page"), fold on the dashed line,
# and the card reads upright from both sides of the table.
# Needs Python Playwright + Microsoft Edge, and internet (Bebas Neue / Barlow Condensed from Google Fonts, OFL).
import json, re, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'print'
OUT.mkdir(exist_ok=True)
clans = json.loads(subprocess.run(
    ['node', '-e', "const c=require('./clans.js');console.log(JSON.stringify(c.CLANS.map(x=>({id:x.id,name:x.name,thai:x.thai,color:x.color}))))"],
    cwd=ROOT, capture_output=True, text=True, encoding='utf-8', check=True).stdout)

def mix(hex1, hex2, t):   # t = share of hex2
    a = [int(hex1[i:i + 2], 16) for i in (1, 3, 5)]; b = [int(hex2[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(a, b))

def emblem(c, tint):
    svg = (ROOT / 'public' / 'clans' / f"{c['id']}.svg").read_text(encoding='utf-8')
    inner = re.search(r'<svg[^>]*>(.*)</svg>', svg, re.S).group(1)
    inner = re.sub('#FFFFFF', tint, inner, flags=re.I)        # the animal: a light tint of the clan colour
    return f'<g fill="{tint}">{inner}</g>'   # the logo sets its white on the outer <svg>; its cut-outs stay the clan colour

def face(c, team):
    bg = c['color']; tint = mix(bg, '#ffffff', .55); band = mix(bg, '#000000', .2)
    # one SVG for the art: emblem left, letter right overlapping it, the letter outlined in the background colour
    return f'''<div class="face" style="--bg:{bg};--band:{band}">
  <svg class="art" viewBox="0 0 200 100">
    <svg x="18" y="4" width="104" height="94" viewBox="0 0 120 112">{emblem(c, tint)}</svg>
    <text class="team" x="152" y="17">TEAM</text>
    <text class="letter" x="152" y="96">{team}</text>
  </svg>
  <div class="band"><div class="name">{c['name'].upper()}</div><div class="thai">{c['thai']}</div></div>
</div>'''

pages = []
for c in clans:
    for team in ('A', 'B'):
        f = face(c, team)
        pages.append(f'<section class="sheet"><div class="half top">{f}</div><div class="fold"></div><div class="half">{f}</div></section>')

thai_font = (ROOT / 'public' / 'fonts' / 'THSarabun-Bold.ttf').as_uri()
html = f'''<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow+Condensed:wght@500;600&display=block">
<style>
@font-face {{ font-family: Sarabun; src: url("{thai_font}"); }}
@page {{ size: A4 portrait; margin: 0; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; }}
.sheet {{ width: 210mm; height: 297mm; display: grid; grid-template-rows: 1fr 0 1fr; page-break-after: always; overflow: hidden; }}
.half {{ padding: 5mm; }}
.half.top {{ transform: rotate(180deg); }}      /* upside down on paper, upright once folded */
.fold {{ border-top: .3mm dashed #aaa; }}
.face {{ height: 100%; display: grid; grid-template-rows: 1fr auto; overflow: hidden; border-radius: 3mm;
  background: repeating-linear-gradient(-55deg, rgba(255,255,255,.07) 0 1.2mm, transparent 1.2mm 3mm), var(--bg); }}
.art {{ width: 100%; height: 100%; display: block; }}
.letter {{ font: 104px 'Bebas Neue'; fill: #fff; text-anchor: middle; }}
.team {{ font: 600 9px 'Barlow Condensed'; letter-spacing: 3.5px; fill: #fff; text-anchor: middle; }}
.band {{ background: var(--band); color: #fff; padding: 4mm 10mm 4.5mm; display: flex; align-items: baseline; justify-content: space-between; gap: 6mm; }}
.name {{ font: 600 11mm 'Barlow Condensed'; letter-spacing: 2.2mm; line-height: 1; }}
.thai {{ font: 700 10mm Sarabun; line-height: 1; opacity: .9; }}
</style></head><body>{''.join(pages)}</body></html>'''

src = OUT / 'team-posters.html'
src.write_text(html, encoding='utf-8')
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    pg = b.new_page(viewport={'width': 794, 'height': 1123})
    pg.goto(src.as_uri()); pg.wait_for_load_state('networkidle'); pg.evaluate('document.fonts.ready')
    for f in ("40px 'Bebas Neue'", "600 20px 'Barlow Condensed'"):
        if not pg.evaluate(f'document.fonts.check("{f}")'): raise SystemExit(f'Font did not load (needs internet): {f}')
    pg.pdf(path=str(OUT / 'team-posters.pdf'), prefer_css_page_size=True, print_background=True)
    for i, name in ((0, 'erawan-a'), (3, 'mayurawentai-b'), (11, 'khrutha-b')):   # page i = clan i//2, team A/B = i%2
        pg.locator('.sheet').nth(i).locator('.face').nth(1).screenshot(path=str(OUT / f'team-posters-preview-{name}.png'))
    b.close()
print('wrote', OUT / 'team-posters.pdf')
