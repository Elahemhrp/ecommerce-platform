"""Flat-illustration product renderer (Pillow). Draws each product kind on a transparent layer."""
import math
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

S = 1280
U = S / 100.0

def u(v): return v * U

def shade(c, f):
    if f >= 0: return tuple(int(v + (255 - v) * f) for v in c)
    return tuple(max(0, int(v * (1 + f))) for v in c)

def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def gradient(c1, c2, angle=0.0, size=(S, S)):
    w, h = size
    y, x = np.mgrid[0:h, 0:w]
    xs, ys = x / max(w - 1, 1), y / max(h - 1, 1)
    t = xs * math.sin(angle) + ys * math.cos(angle)
    t = (t - t.min()) / max(t.max() - t.min(), 1e-6)
    arr = np.zeros((h, w, 3), np.uint8)
    for i in range(3):
        arr[..., i] = (c1[i] + (c2[i] - c1[i]) * t).astype(np.uint8)
    return Image.fromarray(arr, "RGB")

def new_layer(): return Image.new("RGBA", (S, S), (0, 0, 0, 0))

def shape(layer, fn, c1, c2=None, angle=0.0, alpha=255):
    """Fill the region drawn by fn(draw, fill) with a (gradient) colour."""
    mask = Image.new("L", (S, S), 0)
    fn(ImageDraw.Draw(mask), 255)
    if alpha != 255:
        mask = mask.point(lambda p: p * alpha // 255)
    fill = gradient(c1, c2 or c1, angle) if c2 else Image.new("RGB", (S, S), c1)
    layer.paste(fill, (0, 0), mask)

def rr(d, box, r, fill):
    d.rounded_rectangle([u(box[0]), u(box[1]), u(box[2]), u(box[3])], radius=u(r), fill=fill)

def el(d, box, fill):
    d.ellipse([u(box[0]), u(box[1]), u(box[2]), u(box[3])], fill=fill)

def poly(d, pts, fill):
    d.polygon([(u(x), u(y)) for x, y in pts], fill=fill)

def line(d, pts, w, fill):
    d.line([(u(x), u(y)) for x, y in pts], fill=fill, width=int(u(w)), joint="curve")

def arc(d, box, a0, a1, w, fill):
    d.arc([u(box[0]), u(box[1]), u(box[2]), u(box[3])], a0, a1, fill=fill, width=int(u(w)))

def rrect(layer, box, r, c1, c2=None, angle=0.0, alpha=255):
    shape(layer, lambda d, f: rr(d, box, r, f), c1, c2, angle, alpha)

def ell(layer, box, c1, c2=None, angle=0.0, alpha=255):
    shape(layer, lambda d, f: el(d, box, f), c1, c2, angle, alpha)

def pg(layer, pts, c1, c2=None, angle=0.0, alpha=255):
    shape(layer, lambda d, f: poly(d, pts, f), c1, c2, angle, alpha)

def stroke_arc(layer, box, a0, a1, w, c1, c2=None, angle=0.0):
    shape(layer, lambda d, f: arc(d, box, a0, a1, w, f), c1, c2, angle)

def stroke_line(layer, pts, w, c, alpha=255):
    shape(layer, lambda d, f: line(d, pts, w, f), c, None, 0.0, alpha)

def rotate_layer(layer, deg, center=(50, 50)):
    return layer.rotate(deg, resample=Image.BICUBIC, center=(u(center[0]), u(center[1])))

def shadow(img, cx, cy, w, h, alpha=70):
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse([u(cx - w / 2), u(cy - h / 2), u(cx + w / 2), u(cy + h / 2)], fill=(20, 20, 40, alpha))
    sh = sh.filter(ImageFilter.GaussianBlur(u(2.2)))
    img.alpha_composite(sh)

# ------------------------------------------------------------------ kinds
DARK = (32, 34, 42)

def phone_front(L, x, y, w, h, color):
    rrect(L, (x, y, x + w, y + h), 4.2, shade(DARK, 0.12), shade(DARK, -0.2))
    rrect(L, (x + .9, y + .9, x + w - .9, y + h - .9), 3.5, shade(color, 0.25), shade(color, -0.45), 1.0)
    for r in range(3):
        for c in range(4):
            rrect(L, (x + 3 + c * (w - 6) / 4, y + 11 + r * 6.6, x + 3 + c * (w - 6) / 4 + 4.0, y + 11 + r * 6.6 + 4.0), 1.2, (255, 255, 255), None, 0, 120)
    ell(L, (x + w / 2 - .9, y + 2.4, x + w / 2 + .9, y + 4.2), (12, 12, 16))

def phone_back(L, x, y, w, h, color):
    rrect(L, (x, y, x + w, y + h), 4.2, shade(color, -0.4), shade(color, -0.6))
    rrect(L, (x + .6, y + .6, x + w - .6, y + h - .6), 3.7, shade(color, 0.22), shade(color, -0.18), 0.8)
    rrect(L, (x + 2.4, y + 2.4, x + 15, y + 15), 3.2, (26, 26, 32), (52, 54, 64))
    for (cx, cy) in [(x + 6.4, y + 6.4), (x + 11, y + 6.4), (x + 8.7, y + 11)]:
        ell(L, (cx - 2.5, cy - 2.5, cx + 2.5, cy + 2.5), (150, 156, 170), (60, 62, 72))
        ell(L, (cx - 1.8, cy - 1.8, cx + 1.8, cy + 1.8), (14, 14, 20), (44, 48, 70))
        ell(L, (cx - .9, cy - 1.1, cx - .1, cy - .3), (210, 220, 255))
    ell(L, (x + 12.8, y + 11.6, x + 13.9, y + 12.7), (255, 238, 190))

def draw_phone(color, rng):
    L = new_layer(); A = new_layer(); B = new_layer()
    phone_back(A, 20, 18, 27, 56, color)
    phone_front(B, 40, 26, 27, 56, color)
    A = rotate_layer(A, 7, (33, 46)); B = rotate_layer(B, -5, (53, 54))
    L.alpha_composite(A); L.alpha_composite(B)
    return L

def draw_laptop(color, rng):
    L = new_layer()
    rrect(L, (18, 18, 82, 62), 2.6, shade(DARK, .1), shade(DARK, -.2))
    rrect(L, (19.6, 19.6, 80.4, 60.4), 1.6, shade(color, .3), shade(color, -.5), 0.9)
    rrect(L, (24, 25, 46, 31), 1, (255, 255, 255), None, 0, 150)
    rrect(L, (24, 34, 54, 38), 1, (255, 255, 255), None, 0, 90)
    rrect(L, (24, 41, 50, 45), 1, (255, 255, 255), None, 0, 60)
    ell(L, (49.2, 19.8, 50.8, 21.0), (20, 20, 26))
    pg(L, [(8, 64), (92, 64), (88, 70.5), (12, 70.5)], (205, 210, 220), (150, 156, 168), 0)
    rrect(L, (40, 64, 60, 66.4), 1.2, (120, 124, 134), (96, 100, 110))
    return L

def draw_headphone(color, rng):
    L = new_layer()
    stroke_arc(L, (24, 10, 76, 62), 180, 360, 3.4, shade(DARK, .1), shade(DARK, -.1))
    stroke_arc(L, (26.5, 12.5, 73.5, 59.5), 190, 350, 1.2, shade(color, .1))
    for cx in (25.5, 74.5):
        rrect(L, (cx - 8.5, 34, cx + 8.5, 68), 8, shade(color, .22), shade(color, -.3), 0.7)
        rrect(L, (cx - 5.6, 38, cx + 5.6, 64), 5.6, shade(DARK, .15), shade(DARK, -.25))
        ell(L, (cx - 2.5, 46, cx + 2.5, 56), shade(color, .2), shade(color, -.2))
    return L

def draw_earbuds(color, rng):
    L = new_layer()
    rrect(L, (26, 50, 74, 80), 9, shade(color, .3), shade(color, -.25), 0.6)
    rrect(L, (26, 50, 74, 59), 8, shade(color, -.1), shade(color, -.35))
    ell(L, (47.5, 66, 52.5, 71), (255, 255, 255), None, 0, 200)
    for sgn, cx in ((-1, 36), (1, 64)):
        B = new_layer()
        rrect(B, (cx - 1.7, 22, cx + 1.7, 44), 1.7, shade(color, .35), shade(color, -.1))
        ell(B, (cx - 6, 14, cx + 6, 28), shade(color, .4), shade(color, -.2), 0.8)
        ell(B, (cx - 2.2, 18, cx + 2.2, 22), shade(DARK, .1))
        L.alpha_composite(rotate_layer(B, 14 * sgn, (cx, 40)))
    return L

def draw_watch(color, rng):
    L = new_layer()
    rrect(L, (38, 4, 62, 40), 5, shade(color, .1), shade(color, -.3))
    rrect(L, (38, 60, 62, 96), 5, shade(color, .1), shade(color, -.3))
    for y in (12, 20, 28, 68, 76, 84):
        rrect(L, (42, y, 58, y + 1.4), .7, shade(color, -.45), None, 0, 120)
    rrect(L, (28, 30, 72, 70), 11, (190, 196, 208), (112, 118, 132), 0.8)
    rrect(L, (30.4, 32.4, 69.6, 67.6), 9, (12, 14, 20), (28, 30, 44))
    rrect(L, (72, 42, 75, 52), 1.3, (150, 156, 168), (110, 116, 128))
    ell(L, (34, 38, 66, 62), (30, 34, 50), None, 0, 0)
    stroke_arc(L, (34, 37, 52, 55), 150, 450, 2.2, (255, 90, 90))
    stroke_arc(L, (46, 41, 64, 59), 200, 400, 2.2, (110, 230, 140))
    stroke_arc(L, (40, 45, 58, 63), 100, 300, 2.2, (90, 190, 255))
    rrect(L, (36, 34, 54, 37), 1, (255, 255, 255), None, 0, 200)
    return L

def tee_poly(long_sleeve=False):
    sl = 34 if not long_sleeve else 56
    return [(41, 17), (50, 24.5), (59, 17), (73, 21), (88, sl - 2), (80.5, sl + 7 if not long_sleeve else sl + 6), (71, 38),
            (71, 84), (29, 84), (29, 38), (19.5, sl + 7 if not long_sleeve else sl + 6), (12, sl - 2), (27, 21)]

def draw_tshirt(color, rng):
    L = new_layer()
    pg(L, tee_poly(), shade(color, .16), shade(color, -.3), 0.5)
    pg(L, [(41, 17), (50, 24.5), (59, 17), (56, 15), (50, 19), (44, 15)], shade(color, -.35))
    stroke_line(L, [(29, 38), (29.5, 84)], .5, shade(color, -.45), 80)
    pat = rng.choice(["plain", "stripe", "logo", "pocket"])
    if pat == "stripe":
        for y in (48, 56, 64, 72):
            rrect(L, (29.5, y, 70.5, y + 2.6), 0.2, shade(color, .55), None, 0, 200)
    elif pat == "logo":
        ell(L, (43, 44, 57, 58), shade(color, .6), shade(color, .35)); ell(L, (47, 48, 53, 54), shade(color, -.3))
    elif pat == "pocket":
        rrect(L, (55, 42, 66, 53), 1.5, shade(color, .05), shade(color, -.2))
    return L

def draw_hoodie(color, rng):
    L = new_layer()
    ell(L, (36, 9, 64, 34), shade(color, -.3), shade(color, -.5))
    pg(L, tee_poly(True), shade(color, .12), shade(color, -.32), 0.5)
    ell(L, (40, 10, 60, 30), shade(color, -.1), shade(color, -.4))
    ell(L, (43.5, 13, 56.5, 27), (30, 32, 40), None, 0, 150)
    stroke_line(L, [(46, 28), (45, 44)], .7, (235, 235, 240)); stroke_line(L, [(54, 28), (55, 44)], .7, (235, 235, 240))
    pg(L, [(36, 60), (64, 60), (68, 76), (32, 76)], shade(color, -.08), shade(color, -.35))
    rrect(L, (29.4, 80, 70.6, 84), 1.5, shade(color, -.35))
    return L

def draw_pants(color, rng):
    L = new_layer()
    pg(L, [(33, 12), (67, 12), (70, 88), (54, 88), (50, 38), (46, 88), (30, 88)], shade(color, .12), shade(color, -.32), 0.4)
    rrect(L, (33, 12, 67, 18), 1.4, shade(color, -.28))
    stroke_line(L, [(50, 18), (50, 38)], .45, shade(color, -.5))
    for sgn in (-1, 1):
        pg(L, [(50 + sgn * 15, 18), (50 + sgn * 6, 18), (50 + sgn * 9, 28), (50 + sgn * 15, 26)], shade(color, -.35), None, 0, 140)
    for xx in (35, 62):
        stroke_line(L, [(xx, 84), (xx + 2, 87)], .5, shade(color, -.45))
    return L

def draw_dress(color, rng):
    L = new_layer()
    stroke_line(L, [(41, 10), (43, 26)], 1.6, shade(color, -.2)); stroke_line(L, [(59, 10), (57, 26)], 1.6, shade(color, -.2))
    pg(L, [(38, 24), (62, 24), (60, 47), (40, 47)], shade(color, .2), shade(color, -.2), 0.6)
    pg(L, [(40, 47), (60, 47), (84, 90), (16, 90)], shade(color, .1), shade(color, -.38), 0.3)
    rrect(L, (39.6, 45, 60.4, 49.6), 1.2, shade(color, -.45))
    for k in range(-3, 4):
        stroke_line(L, [(50 + k * 3, 49), (50 + k * 9.5, 89)], .35, shade(color, -.5), 70)
    return L

def draw_sneaker(color, rng):
    L = new_layer()
    accent = shade(color, .65)
    rrect(L, (12, 68, 90, 78), 4.5, (246, 246, 250), (200, 202, 212), 0.0)
    pg(L, [(16, 68), (20, 42), (34, 36), (44, 44), (58, 52), (78, 58), (90, 68)], shade(color, .14), shade(color, -.32), 0.9)
    pg(L, [(20, 42), (34, 36), (44, 44), (30, 50), (20, 52)], shade(color, -.18), shade(color, -.4))
    pg(L, [(70, 58), (90, 68), (66, 68)], shade(color, .38), shade(color, .1), 0.2)
    for k in range(4):
        rrect(L, (36 + k * 6.2, 44 + k * 2.4, 43 + k * 6.2, 46.4 + k * 2.4), .7, (255, 255, 255), None, 0, 235)
    pg(L, [(26, 62), (44, 58), (66, 62), (66, 65), (44, 62), (26, 66)], accent)
    ell(L, (15.2, 52, 24, 68), (22, 22, 28), None, 0, 90)
    return L

def draw_backpack(color, rng):
    L = new_layer()
    stroke_arc(L, (40, 6, 60, 26), 180, 360, 2.2, shade(color, -.45))
    rrect(L, (26, 14, 74, 88), 13, shade(color, .18), shade(color, -.32), 0.5)
    rrect(L, (33, 54, 67, 84), 7, shade(color, -.05), shade(color, -.4), 0.0)
    rrect(L, (36, 58, 64, 60.4), 1.2, shade(color, -.55))
    ell(L, (48, 59.4, 52, 63), (215, 215, 222), (150, 152, 162))
    rrect(L, (33, 26, 67, 44), 6, shade(color, .05), shade(color, -.28))
    stroke_line(L, [(33, 35), (67, 35)], .6, shade(color, -.5))
    rrect(L, (22.6, 34, 26, 68), 1.5, shade(color, -.5))
    rrect(L, (74, 34, 77.4, 68), 1.5, shade(color, -.5))
    return L

def draw_handbag(color, rng):
    L = new_layer()
    stroke_arc(L, (31, 10, 69, 60), 180, 360, 2.6, shade(color, -.45))
    pg(L, [(20, 40), (80, 40), (87, 84), (13, 84)], shade(color, .16), shade(color, -.34), 0.5)
    pg(L, [(20, 40), (80, 40), (82, 56), (50, 66), (18, 56)], shade(color, .26), shade(color, -.1), 0.4)
    stroke_line(L, [(18, 56), (50, 66), (82, 56)], .6, shade(color, -.45))
    ell(L, (46.2, 61, 53.8, 68.6), (232, 196, 110), (170, 128, 52))
    return L

def draw_mug(color, rng):
    L = new_layer()
    stroke_arc(L, (60, 40, 84, 68), -80, 100, 4.2, shade(color, -.15), shade(color, -.4))
    pg(L, [(26, 28), (66, 28), (62, 80), (30, 80)], shade(color, .22), shade(color, -.32), 0.4)
    ell(L, (30, 78, 62, 84), shade(color, -.4))
    ell(L, (24.6, 22.5, 67.4, 34.5), shade(color, .45), shade(color, .15))
    ell(L, (27, 25, 65, 32), (86, 56, 40), (52, 32, 24))
    rrect(L, (30, 48, 62, 52), 1, (255, 255, 255), None, 0, 90)
    return L

def draw_bottle(color, rng):
    L = new_layer()
    rrect(L, (42, 8, 58, 19), 3, shade(DARK, .1), shade(DARK, -.2))
    rrect(L, (44, 18, 56, 24), 2, shade(color, .3))
    rrect(L, (36, 22, 64, 90), 11, shade(color, .22), shade(color, -.34), 0.6)
    rrect(L, (36, 44, 64, 56), 0, (255, 255, 255), None, 0, 170)
    ell(L, (44, 47, 56, 53), shade(color, -.25))
    rrect(L, (40, 28, 43, 84), 1.5, (255, 255, 255), None, 0, 90)
    return L

def draw_lamp(color, rng):
    L = new_layer()
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([u(14), u(10), u(86), u(70)], fill=(255, 226, 150, 120))
    L.alpha_composite(glow.filter(ImageFilter.GaussianBlur(u(7))))
    pg(L, [(31, 16), (69, 16), (80, 46), (20, 46)], (255, 236, 190), shade(color, .1), 0.0)
    pg(L, [(31, 16), (69, 16), (66, 20), (34, 20)], shade(color, -.25), None, 0, 140)
    rrect(L, (48.2, 46, 51.8, 74), 1.2, (176, 164, 140), (120, 108, 88))
    ell(L, (34, 70, 66, 82), shade(color, -.1), shade(color, -.45))
    rrect(L, (34, 74, 66, 80), 3, shade(color, -.2), shade(color, -.5))
    return L

def draw_perfume(color, rng):
    L = new_layer()
    rrect(L, (45, 14, 55, 30), 2, (232, 196, 110), (150, 112, 48))
    rrect(L, (47, 29, 53, 37), 1, (190, 195, 205), (130, 136, 148))
    rrect(L, (30, 36, 70, 86), 6, (255, 255, 255), (205, 215, 235), 0.7, 200)
    rrect(L, (32.5, 52, 67.5, 83.5), 4, shade(color, .3), shade(color, -.25), 0.3)
    rrect(L, (38, 58, 62, 74), 2, (255, 255, 255), None, 0, 215)
    rrect(L, (42, 63, 58, 65), .6, shade(color, -.35)); rrect(L, (45, 67, 55, 68.4), .6, shade(color, -.2))
    rrect(L, (34, 40, 37, 80), 1.4, (255, 255, 255), None, 0, 130)
    return L

def draw_lipstick(color, rng):
    L = new_layer()
    rrect(L, (42, 52, 58, 88), 3, (232, 196, 110), (150, 112, 48))
    rrect(L, (42, 52, 58, 58), 1.5, (120, 90, 40))
    rrect(L, (44, 44, 56, 54), 1.5, (80, 82, 92), (40, 42, 52))
    rrect(L, (45, 22, 55, 44), 4.6, shade(color, .2), shade(color, -.35), 0.4)
    pg(L, [(45, 30), (55, 22), (55, 28), (45, 36)], shade(color, .38), None, 0, 170)
    rrect(L, (46, 26, 48, 42), 1, (255, 255, 255), None, 0, 110)
    return L

def draw_jar(color, rng):
    L = new_layer()
    rrect(L, (26, 50, 74, 84), 8, (255, 255, 255), shade(color, .45), 0.5)
    rrect(L, (24, 36, 76, 52), 4, (232, 196, 110), (150, 112, 48))
    rrect(L, (32, 60, 68, 76), 3, (255, 255, 255), None, 0, 220)
    rrect(L, (38, 64, 62, 66), .8, shade(color, -.3)); rrect(L, (42, 69, 58, 70.6), .8, shade(color, -.1))
    rrect(L, (29, 54, 33, 80), 2, (255, 255, 255), None, 0, 130)
    return L

KINDS = {
    "phone": draw_phone, "laptop": draw_laptop, "headphone": draw_headphone, "earbuds": draw_earbuds, "watch": draw_watch,
    "tshirt": draw_tshirt, "hoodie": draw_hoodie, "pants": draw_pants, "dress": draw_dress, "sneaker": draw_sneaker,
    "backpack": draw_backpack, "handbag": draw_handbag, "mug": draw_mug, "bottle": draw_bottle, "lamp": draw_lamp,
    "perfume": draw_perfume, "lipstick": draw_lipstick, "jar": draw_jar,
}

def compose(kind, color, bg1, bg2, rng, variant=0):
    layer = KINDS[kind](color, rng)
    img = gradient(bg1, bg2, 0.7 + variant * 0.9).convert("RGBA")
    if variant == 1:
        # soft circle behind the product + slight tilt
        c = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(c).ellipse([u(16), u(16), u(84), u(84)], fill=(255, 255, 255, 90))
        img.alpha_composite(c)
        layer = layer.rotate(-9 if kind not in ("phone", "tshirt", "hoodie", "pants", "dress") else 6, resample=Image.BICUBIC, center=(S / 2, S / 2))
    shadow(img, 50, 90 if variant == 0 else 91, 52, 7)
    img.alpha_composite(layer)
    return img.convert("RGB").resize((640, 640), Image.LANCZOS)
