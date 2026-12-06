"""Cursor/ (the two downloaded packs) -> public/cursors/<pack>/*.png, public/css/cursor.css, public/js/cursor.js
Run from anywhere:  python tools/make-cursors.py   (needs Pillow)"""
import base64, io, json, struct, zipfile
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
SRC, PUB = ROOT / 'Cursor', ROOT / 'public'
# canvas per pack, so both arrows come out about the same size: Lads fills its 32 px (user: too big),
# Modest draws a normal 14x18 arrow inside 32 px and stays native
SIZES = {'modest': 32, 'lads': 24}
DEFAULT = 'modest'
NAMES = ['arrow', 'pointer', 'text', 'no', 'help', 'move', 'col', 'row', 'nwse', 'grab', 'grabbing']
FALLBACK = dict(zip(NAMES, ['default', 'pointer', 'text', 'not-allowed', 'help', 'move',
                            'col-resize', 'row-resize', 'nwse-resize', 'grab', 'grabbing']))
PARTS = {'p1': ('Blue', (56, 189, 248)), 'p2': ('Pink', (244, 114, 182))}   # Lads file, Modest tint


def scaled(im, x, y, canvas):
    """resize to the pack's size and move the hotspot with it"""
    k = size / canvas
    return im.resize((size, size), Image.LANCZOS), int(x * k), int(y * k)


def cur(data):
    """a .cur -> (image, hotspot x, hotspot y), from its 32 px image (some files hold several sizes)"""
    assert data[:4] == b'\0\0\2\0', 'expected a .cur'
    entries = [data[6 + 16 * i:22 + 16 * i] for i in range(struct.unpack('<H', data[4:6])[0])]
    entry, = [e for e in entries if e[0] == 32]
    x, y, length, offset = struct.unpack('<HHII', entry[4:])
    one = data[:4] + struct.pack('<H', 1) + entry[:12] + struct.pack('<I', 22) + data[offset:offset + length]
    im = Image.open(io.BytesIO(one)).convert('RGBA')
    return scaled(im, x, y, im.width)


def ani(data):
    """the frames of a .ani, in file order (these packs have no 'seq' or 'rate' chunk)"""
    assert b'seq ' not in data and b'rate' not in data
    out, j = [], data.index(b'fram') + 4
    while data[j:j + 4] == b'icon':
        n = struct.unpack('<I', data[j + 4:j + 8])[0]
        out.append(cur(data[j + 8:j + 8 + n]))
        j += 8 + n + (n & 1)
    return out


def png(im):
    b = io.BytesIO()
    im.save(b, 'PNG', optimize=True)
    return b.getvalue()


def lads():
    files = ['Cursor', 'SelectLink', 'SelectText', 'Unavailable', 'CursorHelp', 'Move',
             'ResizeHorizontal', 'ResizeVertical', 'ResizeDiagonal1', 'Move', 'Move']   # no grab hands in this pack
    static = {n: cur((SRC / (f + '.cur')).read_bytes()) for n, f in zip(NAMES, files)}
    parts = {p: ani((SRC / 'animated' / f'Loading{colour}.ani').read_bytes()) for p, (colour, _) in PARTS.items()}
    return static, parts


def modest():
    files = ['pointer', 'link', 'beam', 'unavailable', 'help', 'move', 'horz', 'vert', 'dgn1', 'move', 'move']   # its grab hands are a plain arrow
    archive, = SRC.glob('modest-dark*.zip')
    with zipfile.ZipFile(archive) as z:
        static = {n: cur(z.read(f'Windows/{f}.cur')) for n, f in zip(NAMES, files)}
    # no player colours in this pack: black becomes the colour, the light edge stays light
    im, x, y = static['arrow']
    parts = {}
    for p, (_, rgb) in PARTS.items():
        tint = ImageChops.screen(im.convert('RGB'), Image.new('RGB', im.size, rgb)).convert('RGBA')
        tint.putalpha(im.getchannel('A'))
        parts[p] = [(tint, x, y)]
    return static, parts


blocks, frames = [], {}
for pack, load in (('modest', modest), ('lads', lads)):
    size = SIZES[pack]
    static, parts = load()
    out = PUB / 'cursors' / pack
    out.mkdir(parents=True, exist_ok=True)
    variables = []
    for name in NAMES:
        im, x, y = static[name]
        (out / f'{name}.png').write_bytes(png(im))
        variables.append(f'  --cur-{name}: url(/cursors/{pack}/{name}.png) {x} {y}, {FALLBACK[name]};')
    selector = ':root' if pack == DEFAULT else f':root[data-cursor="{pack}"]'
    blocks.append(selector + ' {\n' + '\n'.join(variables) + '\n}\n')
    # inline data: so swapping 20 times a second never asks the server
    frames[pack] = {p: [f'url(data:image/png;base64,{base64.b64encode(png(im)).decode()}) {x} {y}, default'
                        for im, x, y in list_] for p, list_ in parts.items()}

(PUB / 'css' / 'cursor.css').write_text('/* made by tools/make-cursors.py: edit that, not this file */\n' + ''.join(blocks) + '''html { cursor: var(--cur-arrow); }
a[href], button, select, summary, label[for], [role="button"],
input:is([type="button"], [type="submit"], [type="reset"], [type="checkbox"], [type="radio"], [type="range"], [type="file"], [type="color"]) { cursor: var(--cur-pointer); }
input, textarea, [contenteditable="true"], .CodeMirror .CodeMirror-lines { cursor: var(--cur-text); }
.CodeMirror .CodeMirror-gutters, .CodeMirror .CodeMirror-scrollbar-filler { cursor: var(--cur-arrow); }
button:disabled, input:disabled, select:disabled, textarea:disabled { cursor: var(--cur-arrow); }
''', encoding='utf-8', newline='\n')

(PUB / 'js' / 'cursor.js').write_text('''// made by tools/make-cursors.py: edit that, not this file
// Cursors.use('modest' | 'lads') = the student's choice, kept in this browser
// Cursors.part('p1' | 'p2' | null) = the coloured arrow of the part the student holds
window.Cursors = (() => {
  const FRAMES = ''' + json.dumps(frames) + ''';
  const KEY = 'cursor-pack', DEFAULT = ''' + json.dumps(DEFAULT) + ''';
  const root = document.documentElement;
  let part = null, timer = 0;
  const pack = () => { try { return FRAMES[localStorage.getItem(KEY)] ? localStorage.getItem(KEY) : DEFAULT; } catch { return DEFAULT; } };
  function draw() {
    clearInterval(timer);
    root.dataset.cursor = pack();
    root.style.cursor = '';
    if (!part) return;
    const list = FRAMES[pack()][part];
    let i = 0;
    root.style.cursor = list[0];
    if (list.length > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timer = setInterval(() => { i = (i + 1) % list.length; root.style.cursor = list[i]; }, 50);
    }
  }
  // changed in another tab, or on the map while the mission frame is open
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) draw(); });
  draw();
  return {
    pack,
    holding: () => part,
    use(name) { try { localStorage.setItem(KEY, name); } catch {} draw(); },
    part(next) {
      next = next === 'p1' || next === 'p2' ? next : null;
      if (next === part) return;
      part = next;
      draw();
    },
  };
})();
''', encoding='utf-8', newline='\n')
print('ok')
