"""
Exports the pixel art (design direction A) into src/scene/pixel.generated.ts.

    python3 scripts/pixel/export.py

pix.py, scene_pixel.py, sprites.py, build_a.py and build_pixel.py are copies of the design
thread's generator (design/gen-src). Static layers (shop room, seasonal windows and counters,
the bungeoppang making frames) are baked here as SVG <rect> runs on the 96x84 board. The
character is drawn at runtime by src/scene/pixelChar.ts (a port of sprites.char) so every
species x outfit x mood works without shipping hundreds of sprites.
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.chdir(HERE)
from pix import Canvas, ell, box, tri
from scene_pixel import W, H, O, bg, fish, cavities, steam, sparkle
from sprites import DESS
from build_a import SEAS, season_layer

def counter_base(c):
    c.rect(0,56,W,3,'#f6dcb8'); c.rect(0,56,W,1,'#fff0d8'); c.rect(0,59,W,1,O)
    c.rect(0,60,W,24,'#c98552')
    for x in (6,30,66,90): c.rect(x,61,1,23,'#a86a3f')
    c.rect(0,60,W,1,'#8e5530')
    c.shape(box(34,64,28,12),'#fff7ee',O); c.rect(34,75,28,1,'#e9cdb9')
    c.shape(box(5,53,26,2),'#e9cdb9',O)

def deco(k):
    """Seasonal counter: the sign dessert, a tray of two, and the season's tool on the right."""
    from sprites import d_cake, d_cone, d_mont
    c = Canvas(W, H)
    if k == 'winter':
        fish(c,43,67)
        for i in range(2): fish(c,6+i*8,49)
        c.shape(box(62,51,30,5),'#5a5d6b',O); c.rect(62,51,30,1,'#8a8e9e'); c.rect(92,52,3,2,'#6b4a32'); c.set(95,52,O); c.set(95,53,O)
        cavities(c,'gold')
    if k == 'spring':
        d_cake(c,42,66); d_cake(c,7,45); d_cake(c,19,45)
        c.shape(box(73,53,3,3),'#c4c7d0',O); c.shape(box(66,52,17,2),'#e9cdb9',O)
        d_cake(c,69,44); c.set(74,42,'#fff6b0'); c.set(74,41,'#e8604c')
    if k == 'summer':
        d_cone(c,43,64)
        for i in range(3): d_cone(c,6+i*8,43)
        c.shape(box(63,48,30,8),'#8cc8f0',O); c.rect(63,48,30,1,'#cfe8fb')
        for i,col in enumerate(['#ffc0d0','#fff1c9','#b9e6c9']): c.shape(ell(68+i*10,47,4,2),col,O)
    if k == 'fall':
        d_mont(c,42,65); d_mont(c,6,44); d_mont(c,18,44)
        c.shape(ell(77,54,12,2),'#fff7ee',O)
        for x in (70,75,80,85): c.shape(ell(x,51,2.2,2),'#8a5a34',O); c.set(x-1,50,'#b07a4a')
    return c

def season_nosky(k):
    """The season layer without the window sky (and without the summer sun), so the app can paint the
    window for the time of day underneath: dawn, day, sunset or night."""
    c = season_layer(k)
    sky = set(SEAS[k]['sky'])
    for y in range(15, 37):
        for x in range(7, 29):
            if c.px.get((x, y)) in sky or (k == 'summer' and c.px.get((x, y)) in ('#ffe066', '#fff3a0')):
                del c.px[(x, y)]
    return c

def particles(k):
    s = SEAS[k]
    if not s['part']: return ''
    import random; r = random.Random(3); out = []
    for y in range(-1,38,8):
        for x in (9,15,21,26):
            xx = x+r.randint(-1,1); yy = y+r.randint(0,4); w = 1 if k == 'winter' else 2
            out.append(f'<rect x="{xx}" y="{yy}" width="{w}" height="1" fill="{s["part"]}"/>')
            out.append(f'<rect x="{xx}" y="{yy-40}" width="{w}" height="1" fill="{s["part"]}"/>')
    return ''.join(out)

# ---- winter making scene without the character (the app draws the person's own character) ----
def make_frame(i):
    c = Canvas(W, H)
    counter_base(c); fish(c,43,67)
    c.shape(box(62,51,30,5),'#5a5d6b',O); c.rect(62,51,30,1,'#8a8e9e'); c.rect(92,52,3,2,'#6b4a32'); c.set(95,52,O); c.set(95,53,O)
    n = 3 if i == 7 else 2
    for k in range(n): fish(c,6+k*8 if k<2 else 22,49 if k<2 else 47)
    mode = {0:'empty',1:'empty',2:'batter',5:'gold',6:'empty',7:'empty'}.get(i)
    if mode: cavities(c,mode)
    if i in (3,4):
        c.shape(box(62,48,30,3),'#8a8e9e',O); c.rect(62,48,30,1,'#b4b8c6'); c.rect(92,49,4,1,'#6b4a32')
        steam(c,44 if i==3 else 40, i==4)
    if i == 6:
        fish(c,64,38); sparkle(c,62,35); sparkle(c,78,33,'#ffffff'); sparkle(c,84,40)
        c.shape(ell(84,30,2.5,2.5),'#ffd24a','#8a5a1a'); c.set(84,30,'#e0a020'); c.set(83,29,'#fff3a0')
    if i == 7: sparkle(c,28,44,'#ffffff')
    return c

def diff(a, b, under):
    c = Canvas(W, H)
    for pos in set(a.px) | set(b.px):
        x, y = a.px.get(pos), b.px.get(pos)
        if x != y: c.px[pos] = y or under.px.get(pos) or '#ffe4d6'
    return c

def small(f, w=14, h=16, x=1, y=3):
    c = Canvas(w, h); f(c, x, y); return c.svg()

ASSETS = os.environ.get('PIXEL_ASSETS', '/mnt/project-files/design/pixel-assets')

def png_rects(name):
    """Rect runs from one of the design thread's 96x84 layer PNGs (transparent pixels skipped)."""
    from PIL import Image
    im = Image.open(os.path.join(ASSETS, name)).convert('RGBA')
    c = Canvas(W, H)
    for y in range(H):
        for x in range(W):
            r, g, b, a = im.getpixel((x, y))
            if a > 127: c.set(x, y, '#%02x%02x%02x' % (r, g, b))
    return c.svg()

def lamp_dither():
    """Checkerboard glow around the ceiling lamp (spec.json night_lamp_glow)."""
    out = []
    for (x, y) in ell(48, 22, 20, 13):
        if (x + y) % 2 == 0: out.append(f'<rect x="{x}" y="{y}" width="1" height="1"/>')
    return ''.join(out)

B = bg()
F = [make_frame(i) for i in range(8)]
DUR = [1.0,0.7,0.6,0.6,0.6,0.5,0.8,0.8]
data = {
    'W': W, 'H': H,
    'room': B.svg(),
    'counter': (lambda c: (counter_base(c), c.svg())[1])(Canvas(W, H)),
    'seasonNoSky': {k: season_nosky(k).svg() for k in SEAS},
    'daySky': {k: SEAS[k]['sky'] for k in SEAS},
    # time of day (design pixel-assets): window skies, the lamp switched on, its dithered glow
    'sky': {**{f'day_{k}': png_rects(f'10_sky_day_{k}.png') for k in SEAS}, **{t: png_rects(f'10_sky_{t}.png') for t in ('dawn', 'sunset', 'night')}},
    'lampOn': png_rects('60_lamp_on.png'),
    'lampGlow': lamp_dither(),
    'snow': {k: particles(k) for k in SEAS},
    'deco': {k: deco(k).svg() for k in SEAS},
    'makeBase': F[0].svg(),
    'makeFrames': [diff(F[0], F[i], B).svg() for i in range(1, 8)],
    'makeDur': DUR,
    'dessert': {'spring': small(DESS['spring'], 13, 12, 1, 2), 'summer': small(DESS['summer'], 12, 17, 1, 3), 'fall': small(DESS['fall'], 14, 12, 1, 1), 'winter': small(DESS['winter'], 13, 8, 1, 1)},
    'dessertBox': {'spring': [13, 12], 'summer': [12, 17], 'fall': [14, 12], 'winter': [13, 8]},
}
out = os.path.join(HERE, '..', '..', 'src', 'scene', 'pixel.generated.ts')
with open(out, 'w') as f:
    f.write('// Generated by scripts/pixel/export.py from the design thread\'s pixel generator. Do not edit by hand.\n')
    f.write('/* eslint-disable */\n')
    f.write("type S = 'spring' | 'summer' | 'fall' | 'winter';\n")
    f.write('export const PX: { W: number; H: number; room: string; counter: string; seasonNoSky: Record<S, string>; daySky: Record<S, string[]>; sky: Record<string, string>; lampOn: string; lampGlow: string; snow: Record<S, string>; deco: Record<S, string>; makeBase: string; makeFrames: string[]; makeDur: number[]; dessert: Record<S, string>; dessertBox: Record<S, number[]> } = ' + json.dumps(data, ensure_ascii=False) + ';\n')
print('wrote', os.path.relpath(out), os.path.getsize(out), 'bytes')
