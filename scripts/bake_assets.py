#!/usr/bin/env python3
"""
BETWEEN — Pixel-Art Sprite, Emissive Mask, Tileset, Portrait & Entity Baker.
Generates atmospheric, Bayer-dithered, rim-lit pixel art atlases
(REPLACED x Katana ZERO x Hades cosmic temple quality).
"""
import math
import os
import random
from PIL import Image, ImageDraw

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "src", "assets")
os.makedirs(OUT_DIR, exist_ok=True)

# 4x4 Ordered Bayer Matrix normalized to [0, 1)
BAYER_4X4 = (
    (0 / 16.0,  8 / 16.0,  2 / 16.0, 10 / 16.0),
    (12 / 16.0, 4 / 16.0, 14 / 16.0,  6 / 16.0),
    (3 / 16.0, 11 / 16.0,  1 / 16.0,  9 / 16.0),
    (15 / 16.0, 7 / 16.0, 13 / 16.0,  5 / 16.0),
)

# Curated Cosmic Psychedelic Palette
C = {
    "void":      (8, 9, 18, 255),
    "ink":       (16, 18, 34, 255),
    "slate_xs":  (22, 25, 45, 255),
    "slate_dk":  (30, 35, 60, 255),
    "slate_md":  (48, 55, 88, 255),
    "slate_lt":  (76, 86, 128, 255),
    "slate_hi":  (118, 132, 180, 255),
    "slate_rim": (166, 184, 224, 255),

    "cloak_xs":  (14, 12, 30, 255),
    "cloak_dk":  (24, 20, 48, 255),
    "cloak_md":  (44, 36, 82, 255),
    "cloak_lt":  (74, 58, 124, 255),
    "cloak_hi":  (112, 92, 168, 255),
    "cloak_rim": (152, 140, 218, 255),

    "cyan_xs":   (12, 48, 72, 255),
    "cyan_dk":   (20, 96, 128, 255),
    "cyan_md":   (46, 198, 226, 255),
    "cyan_lt":   (112, 234, 248, 255),
    "cyan_hi":   (186, 252, 255, 255),

    "gold_xs":   (68, 38, 16, 255),
    "gold_dk":   (128, 78, 28, 255),
    "gold_md":   (204, 144, 52, 255),
    "gold_lt":   (242, 194, 88, 255),
    "gold_hi":   (255, 238, 168, 255),

    "mag_xs":    (54, 14, 58, 255),
    "mag_dk":    (106, 26, 102, 255),
    "mag_md":    (194, 56, 168, 255),
    "mag_lt":    (238, 108, 212, 255),
    "mag_hi":    (255, 184, 244, 255),

    "crim_xs":   (58, 10, 26, 255),
    "crim_dk":   (118, 22, 46, 255),
    "crim_md":   (206, 48, 76, 255),
    "crim_lt":   (246, 98, 114, 255),
    "crim_hi":   (255, 174, 164, 255),

    "mantis_xs": (10, 28, 26, 255),
    "mantis_dk": (18, 56, 48, 255),
    "mantis_md": (42, 118, 90, 255),
    "mantis_lt": (88, 188, 138, 255),
    "mantis_hi": (176, 248, 202, 255),

    "moss_dk":   (24, 62, 52, 255),
    "moss_md":   (46, 104, 82, 255),

    "white":     (250, 248, 255, 255),
    "clear":     (0, 0, 0, 0),
}

RAMPS = {
    "slate":  [C["void"], C["ink"], C["slate_xs"], C["slate_dk"], C["slate_md"], C["slate_lt"], C["slate_hi"], C["slate_rim"]],
    "cloak":  [C["void"], C["cloak_xs"], C["cloak_dk"], C["cloak_md"], C["cloak_lt"], C["cloak_hi"], C["cloak_rim"]],
    "gold":   [C["gold_xs"], C["gold_dk"], C["gold_md"], C["gold_lt"], C["gold_hi"], C["white"]],
    "cyan":   [C["cyan_xs"], C["cyan_dk"], C["cyan_md"], C["cyan_lt"], C["cyan_hi"], C["white"]],
    "mag":    [C["mag_xs"], C["mag_dk"], C["mag_md"], C["mag_lt"], C["mag_hi"], C["white"]],
    "crim":   [C["crim_xs"], C["crim_dk"], C["crim_md"], C["crim_lt"], C["crim_hi"], C["white"]],
    "mantis": [C["void"], C["mantis_xs"], C["mantis_dk"], C["mantis_md"], C["mantis_lt"], C["mantis_hi"]],
}


def clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else (hi if v > hi else v)


def with_alpha(col, a):
    return (col[0], col[1], col[2], int(clamp(a, 0, 255)))


def bayer(x, y):
    return BAYER_4X4[int(y) & 3][int(x) & 3]


def dither_ramp(ramp, t, x, y):
    t = clamp(t, 0.0, 1.0)
    n = len(ramp) - 1
    pos = t * n
    i0 = int(pos)
    if i0 >= n:
        return ramp[n]
    frac = pos - i0
    return ramp[i0 + 1] if frac > bayer(x, y) else ramp[i0]


def px(img, x, y, col):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), col)


def blend_px(img, x, y, col):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < img.width and 0 <= y < img.height:
        sa = col[3] / 255.0
        if sa <= 0:
            return
        if sa >= 1.0:
            img.putpixel((x, y), col)
            return
        dr, dg, db, da = img.getpixel((x, y))
        out_a = sa + (da / 255.0) * (1.0 - sa)
        if out_a <= 1e-6:
            return
        r = int((col[0] * sa + dr * (da / 255.0) * (1.0 - sa)) / out_a)
        g = int((col[1] * sa + dg * (da / 255.0) * (1.0 - sa)) / out_a)
        b = int((col[2] * sa + db * (da / 255.0) * (1.0 - sa)) / out_a)
        img.putpixel((x, y), (r, g, b, int(clamp(out_a * 255.0, 0, 255))))


def line_px(img, x0, y0, x1, y1, col, blend=False):
    x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
    dx = abs(x1 - x0)
    dy = -abs(y1 - y0)
    sx = 1 if x0 < x1 else -1
    sy = 1 if y0 < y1 else -1
    err = dx + dy
    fn = blend_px if blend else px
    while True:
        fn(img, x0, y0, col)
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy


def fill_poly(img, pts, col):
    ImageDraw.Draw(img).polygon([(int(round(x)), int(round(y))) for x, y in pts], fill=col)


def fill_ellipse(img, cx, cy, rx, ry, col):
    ImageDraw.Draw(img).ellipse([int(round(cx - rx)), int(round(cy - ry)), int(round(cx + rx)), int(round(cy + ry))], fill=col)


def point_in_poly(x, y, pts):
    inside = False
    n = len(pts)
    j = n - 1
    for i in range(n):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / ((yj - yi) if abs(yj - yi) > 1e-9 else 1e-9) + xi):
            inside = not inside
        j = i
    return inside


def dither_poly(img, pts, ramp, dir_x=-0.65, dir_y=-0.75, t_min=0.1, t_max=0.95):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x0, x1 = int(math.floor(min(xs))), int(math.ceil(max(xs)))
    y0, y1 = int(math.floor(min(ys))), int(math.ceil(max(ys)))
    projs = [p[0] * dir_x + p[1] * dir_y for p in pts]
    pmin, pmax = min(projs), max(projs)
    span = max(1e-5, pmax - pmin)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if point_in_poly(x + 0.5, y + 0.5, pts):
                u = (x * dir_x + y * dir_y - pmin) / span
                t = t_min + clamp(u) * (t_max - t_min)
                px(img, x, y, dither_ramp(ramp, t, x, y))


def outline_sprite(diff, x0, y0, w, h, outline_col=C["void"], alpha_thresh=190):
    """Crisp 1px dark silhouette outline around solid sprite pixels."""
    sub = diff.crop((x0, y0, x0 + w, y0 + h))
    src = sub.load()
    to_draw = []
    for y in range(h):
        for x in range(w):
            if src[x, y][3] < 32:
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] >= alpha_thresh:
                        to_draw.append((x0 + x, y0 + y))
                        break
    for x, y in to_draw:
        px(diff, x, y, outline_col)


def draw_octahedron(img, cx, cy, r, ramp, ox=0, oy=0, emi_img=None, emi_col=None):
    """Draws a shaded 3D rotating crystal diamond/octahedron."""
    top = (cx, cy - r)
    bot = (cx, cy + r)
    left = (cx - r * 0.8, cy)
    right = (cx + r * 0.8, cy)
    mid = (cx - r * 0.15, cy + r * 0.1)
    # 4 visible faces with distinct lighting
    fill_poly(img, [top, left, mid], ramp[min(len(ramp) - 1, 4)])
    fill_poly(img, [top, right, mid], ramp[min(len(ramp) - 1, 3)])
    fill_poly(img, [bot, left, mid], ramp[2])
    fill_poly(img, [bot, right, mid], ramp[1])
    line_px(img, top[0], top[1], mid[0], mid[1], ramp[-1])
    line_px(img, left[0], left[1], mid[0], mid[1], ramp[-1])
    if emi_img and emi_col:
        px(emi_img, mid[0], mid[1], C["white"])
        line_px(emi_img, top[0], top[1], mid[0], mid[1], emi_col)


# =====================================================================
# 1. PSYCHONAUT (Row 0 & Row 1, 32x32 cells)
# =====================================================================
def draw_psychonaut(diff, emi, ox, oy, mode="idle", frame=0):
    """32x32 hooded cosmic wanderer: layered Bayer cloak, runes, flowing scarf, shaded boots & Prism Blade."""
    bob = [0, -1, 0, 1][frame % 4] if mode == "idle" else ([0, -1, 0, -1][frame % 4] if mode == "run" else 0)
    lean = 2 if mode == "run" else (5 if mode == "dash" else (2 if "slash" in mode else 0))
    cx = ox + 15 + (2 if mode == "dash" else 0)
    cy = oy + 18 + bob

    # --- Dash motion smears behind character ---
    if mode == "dash":
        for sy_off, len_s, col in [(-9, 13, C["cyan_md"]), (-5, 15, C["cloak_rim"]), (-1, 14, C["cyan_lt"]), (3, 12, C["mag_md"]), (6, 10, C["cyan_dk"])]:
            for dx in range(len_s):
                a = int(190 * (1.0 - dx / len_s))
                blend_px(diff, cx - 3 - dx, cy + sy_off, with_alpha(col, a))
                blend_px(emi, cx - 3 - dx, cy + sy_off, with_alpha(col, int(a * 0.85)))

    # --- Meditate levitating cosmic halo behind head ---
    if mode == "meditate":
        cy -= 2
        for a in range(0, 360, 10):
            rad = math.radians(a)
            hx = cx + math.cos(rad) * 11
            hy = cy - 4 + math.sin(rad) * 8
            col = C["gold_hi"] if (a % 45 == 0) else C["gold_md"]
            px(diff, hx, hy, col)
            blend_px(emi, hx, hy, with_alpha(col, 220 if a % 45 == 0 else 130))
        # Subtle inner cyan ring
        for a in range(0, 360, 20):
            rad = math.radians(a)
            hx = cx + math.cos(rad) * 8
            hy = cy - 4 + math.sin(rad) * 5.5
            blend_px(emi, hx, hy, with_alpha(C["cyan_md"], 110))

    # --- Billowing multi-tone scarf ---
    wave1 = math.sin(frame * 1.55) * 2.4
    wave2 = math.cos(frame * 1.55 + 0.8) * 2.6
    s_len = 13 if mode in ("run", "dash") else 10
    scarf_pts = [
        (cx - 1 + lean // 2, cy - 6),
        (cx - 6 - lean // 2, cy - 5 + wave1 * 0.5),
        (cx - s_len - lean // 2, cy - 2 + wave2),
        (cx - s_len - lean // 2 + 2, cy + 1 + wave2),
        (cx - 6 - lean // 2, cy - 1 + wave1 * 0.4),
        (cx, cy - 3),
    ]
    dither_poly(diff, scarf_pts, RAMPS["cyan"], -0.4, -0.9, 0.15, 0.72)
    # Bright top scarf edge & tail glow
    line_px(diff, cx - 1 + lean // 2, cy - 6, cx - s_len - lean // 2, cy - 2 + wave2, C["cyan_lt"])
    line_px(emi, cx - 4, cy - 4 + wave1 * 0.3, cx - s_len - lean // 2, cy - 2 + wave2, with_alpha(C["cyan_md"], 180), blend=True)
    px(emi, cx - s_len - lean // 2, cy - 2 + wave2, C["cyan_hi"])

    # --- Shaded Legs & Boots ---
    if mode == "run":
        l_off = [-4, -1, 4, 1][frame % 4]
        r_off = [4, 1, -4, -1][frame % 4]
        l_lift = [0, -1, 0, -2][frame % 4]
        r_lift = [0, -2, 0, -1][frame % 4]
        # Back leg
        line_px(diff, cx - 1, cy + 4, cx - 2 + l_off, cy + 10 + l_lift, C["cloak_xs"])
        line_px(diff, cx - 2 + l_off, cy + 10 + l_lift, cx + l_off, cy + 11 + l_lift, C["slate_dk"])
        px(diff, cx + l_off, cy + 11 + l_lift, C["gold_dk"])
        # Front leg
        line_px(diff, cx + 1, cy + 4, cx + 2 + r_off, cy + 10 + r_lift, C["slate_dk"])
        line_px(diff, cx + 2 + r_off, cy + 10 + r_lift, cx + 4 + r_off, cy + 11 + r_lift, C["slate_md"])
        px(diff, cx + 4 + r_off, cy + 11 + r_lift, C["gold_md"])
    elif mode == "meditate":
        fill_ellipse(diff, cx, cy + 6, 7, 3, C["cloak_dk"])
        line_px(diff, cx - 6, cy + 6, cx + 6, cy + 6, C["cloak_md"])
    elif mode == "dash":
        line_px(diff, cx - 3, cy + 4, cx - 9, cy + 9, C["slate_dk"])
        line_px(diff, cx + 2, cy + 4, cx + 7, cy + 10, C["slate_md"])
        px(diff, cx + 7, cy + 10, C["gold_lt"])
    else:
        # Idle stance with shaded boots
        line_px(diff, cx - 2, cy + 5, cx - 3, cy + 11, C["cloak_xs"])
        line_px(diff, cx - 3, cy + 11, cx - 1, cy + 11, C["slate_md"])
        px(diff, cx - 1, cy + 11, C["gold_dk"])
        line_px(diff, cx + 2, cy + 5, cx + 3, cy + 11, C["slate_dk"])
        line_px(diff, cx + 3, cy + 11, cx + 5, cy + 11, C["slate_lt"])
        px(diff, cx + 5, cy + 11, C["gold_md"])

    # --- Layered Hooded Cloak with Bayer Dithering & Rune Hem ---
    sway = [-1, 0, 1, 0][frame % 4] if mode == "idle" else 0
    cloak = [
        (cx + lean, cy - 10),
        (cx + 6 + lean // 2, cy - 3),
        (cx + 7 + sway, cy + 7),
        (cx + 2, cy + 8),
        (cx - 3, cy + 9),
        (cx - 8 + sway, cy + 6),
        (cx - 6 + lean // 2, cy - 3),
    ]
    dither_poly(diff, cloak, RAMPS["cloak"], -0.75, -0.55, 0.12, 0.86)
    # Crisp draped cloak fold highlights & shadows
    line_px(diff, cx + lean - 1, cy - 9, cx - 5 + sway, cy + 5, C["cloak_hi"])
    line_px(diff, cx + lean - 2, cy - 8, cx - 6 + sway, cy + 2, C["cloak_rim"])
    line_px(diff, cx + 2, cy - 3, cx + 4 + sway, cy + 7, C["cloak_xs"])
    line_px(diff, cx - 2, cy - 1, cx - 1 + sway, cy + 7, C["cloak_lt"])
    # Ornate gold & cyan rune hem
    line_px(diff, cx - 7 + sway, cy + 6, cx + 6 + sway, cy + 6, C["gold_dk"])
    for rx_off in (-4, 0, 4):
        px(diff, cx + rx_off + sway, cy + 6, C["gold_lt"] if rx_off == 0 else C["cyan_md"])
        blend_px(emi, cx + rx_off + sway, cy + 6, with_alpha(C["gold_md"] if rx_off == 0 else C["cyan_md"], 150))
    # Chest sash buckle
    px(diff, cx + lean // 2, cy - 2, C["gold_lt"])
    px(emi, cx + lean // 2, cy - 2, with_alpha(C["gold_hi"], 160))

    # --- Sculpted Hood & Glowing Third-Eye Visor ---
    hood = [
        (cx + lean - 2, cy - 13),
        (cx + lean + 4, cy - 11),
        (cx + lean + 5, cy - 6),
        (cx + lean + 1, cy - 4),
        (cx + lean - 4, cy - 5),
        (cx + lean - 5, cy - 9),
    ]
    dither_poly(diff, hood, RAMPS["cloak"], -0.7, -0.7, 0.2, 0.95)
    line_px(diff, cx + lean - 4, cy - 9, cx + lean - 2, cy - 13, C["cloak_rim"])
    # Hood dark face recess
    fill_ellipse(diff, cx + lean + 1, cy - 7, 3, 2, C["void"])
    # Luminous cyan visor slit + golden third-eye crown dot
    line_px(diff, cx + lean - 1, cy - 7, cx + lean + 3, cy - 7, C["cyan_hi"])
    line_px(emi, cx + lean - 1, cy - 7, cx + lean + 3, cy - 7, C["cyan_hi"])
    px(diff, cx + lean + 2, cy - 7, C["white"])
    px(emi, cx + lean + 2, cy - 7, C["white"])
    px(diff, cx + lean + 1, cy - 10, C["gold_hi"])
    px(emi, cx + lean + 1, cy - 10, C["gold_hi"])

    # --- Prism Blade & Katana-ZERO Slash Motion Smears ---
    if mode == "slash1":
        # Wide sweeping upward cyan-white smear arc
        for r_arc in range(9, 14):
            for a_deg in range(-65, 30, 6):
                ar = math.radians(a_deg)
                ax, ay = cx + 1 + math.cos(ar) * r_arc, cy - 2 + math.sin(ar) * r_arc
                fade = clamp((a_deg + 65) / 95.0)
                col = C["white"] if r_arc == 12 and fade > 0.6 else (C["cyan_hi"] if r_arc >= 11 else C["cyan_md"])
                al = int(230 * fade)
                blend_px(diff, ax, ay, with_alpha(col, al))
                blend_px(emi, ax, ay, with_alpha(col, al))
        # Crystalline Prism Blade
        line_px(diff, cx + 2, cy - 1, cx + 13, cy - 11, C["cyan_hi"])
        line_px(diff, cx + 3, cy, cx + 12, cy - 9, C["white"])
        line_px(emi, cx + 2, cy - 1, cx + 13, cy - 11, C["cyan_hi"])
        px(diff, cx + 2, cy - 1, C["gold_lt"])
    elif mode == "slash2":
        # Wide sweeping downward magenta-cyan smear arc
        for r_arc in range(9, 14):
            for a_deg in range(-25, 70, 6):
                ar = math.radians(a_deg)
                ax, ay = cx + 1 + math.cos(ar) * r_arc, cy + math.sin(ar) * r_arc
                fade = clamp((70 - a_deg) / 95.0)
                col = C["white"] if r_arc == 12 and fade > 0.6 else (C["mag_hi"] if r_arc >= 11 else C["mag_md"])
                al = int(230 * fade)
                blend_px(diff, ax, ay, with_alpha(col, al))
                blend_px(emi, ax, ay, with_alpha(col, al))
        line_px(diff, cx + 2, cy + 1, cx + 13, cy + 9, C["mag_hi"])
        line_px(diff, cx + 3, cy, cx + 12, cy + 7, C["white"])
        line_px(emi, cx + 2, cy + 1, cx + 13, cy + 9, C["mag_hi"])
        px(diff, cx + 2, cy + 1, C["gold_lt"])
    elif mode == "slash3":
        # Blazing horizontal prism cleave + golden shock streaks
        for dy_s in (-2, -1, 0, 1, 2):
            col = C["white"] if dy_s == 0 else (C["gold_hi"] if abs(dy_s) == 1 else C["cyan_md"])
            al = 240 if abs(dy_s) <= 1 else 140
            for dx_s in range(0, 16):
                fade = clamp(dx_s / 15.0)
                blend_px(diff, cx - 1 + dx_s, cy - 1 + dy_s, with_alpha(col, int(al * (0.4 + 0.6 * fade))))
                blend_px(emi, cx - 1 + dx_s, cy - 1 + dy_s, with_alpha(col, int(al * (0.4 + 0.6 * fade))))
        line_px(diff, cx, cy - 1, cx + 14, cy - 1, C["white"])
        px(diff, cx, cy - 1, C["gold_md"])
    elif mode == "meditate":
        # Levitating Prism Blade horizontally across knees
        line_px(diff, cx - 7, cy + 2, cx + 7, cy + 2, C["cyan_lt"])
        line_px(emi, cx - 6, cy + 2, cx + 6, cy + 2, C["cyan_hi"])
        px(diff, cx, cy + 2, C["gold_hi"])
    elif mode != "dash":
        # Poised crystalline Prism Blade with faceted tip & gold crossguard
        hilt_x, hilt_y = cx + 4, cy + 1
        tip_x, tip_y = cx + 10, cy - 7
        line_px(diff, hilt_x, hilt_y, tip_x, tip_y, C["cyan_md"])
        line_px(diff, hilt_x + 1, hilt_y, tip_x, tip_y + 1, C["cyan_lt"])
        px(diff, tip_x, tip_y, C["white"])
        line_px(emi, hilt_x + 1, hilt_y - 1, tip_x, tip_y, C["cyan_hi"])
        px(diff, hilt_x, hilt_y, C["gold_lt"])
        px(diff, hilt_x - 1, hilt_y - 1, C["gold_dk"])

    outline_sprite(diff, ox, oy, 32, 32)


# =====================================================================
# 2. ENEMIES (Row 2, y=64, 32x32 cells)
# =====================================================================
def draw_thought_loop(diff, emi, ox, oy, frame):
    """Obsidian-and-gold twisted Möbius ring with Bayer-shaded segments & cyclopean eye."""
    cx, cy = ox + 16, oy + 16
    ang0 = frame * 0.75
    samples = 72
    pts_data = []
    for i in range(samples):
        a = ang0 + i * (math.tau / samples)
        rx = 10.5 + math.sin(a * 2.0 + frame * 1.1) * 1.6
        ry = 7.5 + math.cos(a * 2.0) * 1.4
        z = math.sin(a * 2.0 + frame * 0.8)  # depth for 3D overlap & shading
        x = cx + math.cos(a) * rx
        y = cy + math.sin(a) * ry
        pts_data.append((z, i, a, x, y))
    # Back-to-front painter's order
    pts_data.sort(key=lambda d: d[0])
    for z, i, a, x, y in pts_data:
        light = clamp(0.45 + 0.3 * z - 0.25 * math.cos(a) - 0.25 * math.sin(a))
        is_gold = (i % 9 < 2)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if abs(dx) + abs(dy) <= 1:
                    l_mod = clamp(light + (-0.15 if dy > 0 else 0.12) + (-0.1 if dx > 0 else 0.1))
                    ramp = RAMPS["gold"] if is_gold else RAMPS["slate"]
                    px(diff, x + dx, y + dy, dither_ramp(ramp, l_mod, x + dx, y + dy))
        if is_gold and z > -0.2:
            px(emi, x, y, C["gold_hi"])

    # Central eerie eye suspended in void
    fill_ellipse(diff, cx, cy, 4, 4, C["void"])
    fill_ellipse(diff, cx, cy, 3, 3, C["mag_dk"])
    fill_ellipse(diff, cx, cy, 2, 2, C["mag_lt"])
    line_px(diff, cx, cy - 2, cx, cy + 2, C["white"])
    fill_ellipse(emi, cx, cy, 2, 2, C["mag_hi"])
    px(emi, cx, cy, C["white"])
    # Orbiting spark motes
    for m in range(2):
        ma = ang0 + m * math.pi + 0.6
        mx, my = cx + math.cos(ma) * 13, cy + math.sin(ma) * 10
        px(diff, mx, my, C["cyan_hi"])
        px(emi, mx, my, C["cyan_hi"])
    outline_sprite(diff, ox, oy, 32, 32)


def draw_cortisol_spike(diff, emi, ox, oy, frame):
    """Jagged multi-faceted crimson-obsidian crystal cluster with glowing magma veins."""
    cx, cy = ox + 16, oy + 16 + (frame % 2)
    outer = [
        (cx, cy - 13), (cx + 4, cy - 5), (cx + 11, cy - 3), (cx + 6, cy + 3),
        (cx + 8, cy + 12), (cx + 1, cy + 7), (cx - 8, cy + 12), (cx - 6, cy + 3),
        (cx - 11, cy - 3), (cx - 4, cy - 5),
    ]
    dither_poly(diff, outer, RAMPS["crim"], -0.7, -0.7, 0.04, 0.42)
    # Lit top-left crystal facets
    dither_poly(diff, [(cx, cy - 13), (cx, cy), (cx - 4, cy - 5)], RAMPS["crim"], -0.8, -0.6, 0.45, 0.90)
    dither_poly(diff, [(cx - 11, cy - 3), (cx, cy), (cx - 4, cy - 5)], RAMPS["crim"], -0.8, -0.6, 0.32, 0.80)
    # Deep shadowed right crystal facets for sharp 3D bevel
    dither_poly(diff, [(cx, cy - 13), (cx + 4, cy - 5), (cx, cy)], RAMPS["crim"], -0.6, -0.7, 0.06, 0.30)
    dither_poly(diff, [(cx, cy), (cx + 11, cy - 3), (cx + 6, cy + 3)], RAMPS["crim"], -0.6, -0.7, 0.03, 0.22)
    # Crisp specular ridge lines
    line_px(diff, cx, cy - 12, cx, cy + 5, C["crim_hi"])
    line_px(diff, cx, cy - 12, cx - 4, cy - 5, C["white"])
    line_px(diff, cx - 10, cy - 3, cx - 1, cy, C["crim_lt"])
    # Pulsing hot internal energy fissure
    line_px(diff, cx, cy - 6, cx, cy + 4, C["gold_hi"])
    line_px(diff, cx - 3, cy - 1, cx + 3, cy + 1, C["crim_hi"])
    line_px(emi, cx, cy - 7, cx, cy + 5, C["gold_hi"])
    line_px(emi, cx - 4, cy - 1, cx + 4, cy + 1, C["crim_hi"])
    px(emi, cx, cy - 1, C["white"])
    # Floating tiny crystal splinters
    sp_y = cy - 9 if frame == 0 else cy - 11
    px(diff, cx - 8, sp_y, C["crim_lt"])
    px(diff, cx + 8, sp_y + 1, C["crim_md"])
    px(emi, cx - 8, sp_y, C["crim_hi"])
    outline_sprite(diff, ox, oy, 32, 32)


def draw_static_weaver(diff, emi, ox, oy, frame):
    """Hooded astral glitch-wisp weaving cosmic geometry & split dual-color orbs."""
    cx, cy = ox + 16, oy + 16 + (-1 if frame else 1)
    for a in range(0, 360, 45):
        r = math.radians(a + frame * 22)
        hx, hy = cx + math.cos(r) * 10, cy - 5 + math.sin(r) * 7
        px(diff, hx, hy, C["gold_dk"])
        blend_px(emi, hx, hy, with_alpha(C["cyan_md"], 110))

    robe = [(cx, cy - 11), (cx + 9, cy + 9), (cx + 4, cy + 12), (cx, cy + 9), (cx - 4, cy + 12), (cx - 9, cy + 9)]
    dither_poly(diff, robe, RAMPS["cloak"], -0.7, -0.6, 0.15, 0.8)
    for y in range(cy - 6, cy + 10, 2):
        w = max(1, int((y - (cy - 11)) * 0.34))
        shift = (1 if (y + frame) % 4 == 0 else -1) if y % 4 == 0 else 0
        col = C["cyan_dk"] if ((y + frame) % 4 == 0) else C["mag_dk"]
        line_px(diff, cx - w + shift, y, cx + w + shift, y, col)
    line_px(diff, cx, cy, cx, cy + 8, C["cyan_md"])
    line_px(emi, cx, cy + 1, cx, cy + 7, with_alpha(C["cyan_hi"], 180), blend=True)

    mask = [(cx, cy - 11), (cx + 5, cy - 6), (cx, cy - 1), (cx - 5, cy - 6)]
    dither_poly(diff, mask, RAMPS["cyan"], -0.7, -0.7, 0.35, 0.95)
    px(diff, cx - 2, cy - 6, C["white"])
    px(diff, cx + 2, cy - 6, C["white"])
    px(diff, cx, cy - 8, C["gold_hi"])
    fill_poly(emi, [(cx, cy - 9), (cx + 3, cy - 6), (cx, cy - 3), (cx - 3, cy - 6)], C["cyan_hi"])
    px(emi, cx, cy - 8, C["gold_hi"])

    ly = cy + (2 if frame else -2)
    ry = cy + (-2 if frame else 2)
    fill_ellipse(diff, cx - 10, ly, 2, 2, C["mag_lt"])
    px(diff, cx - 10, ly, C["white"])
    fill_ellipse(emi, cx - 10, ly, 2, 2, C["mag_hi"])
    fill_ellipse(diff, cx + 10, ry, 2, 2, C["cyan_lt"])
    px(diff, cx + 10, ry, C["white"])
    fill_ellipse(emi, cx + 10, ry, 2, 2, C["cyan_hi"])
    outline_sprite(diff, ox, oy, 32, 32)


def draw_ego_sentinel(diff, emi, ox, oy, frame):
    """Heavy obsidian-and-brass temple guardian with sculpted crowned helm & recessed solar core."""
    cx, cy = ox + 16, oy + 16
    bob = -1 if frame else 0

    # Heavy tapered armored torso & waist greaves
    torso = [(cx - 10, cy - 5 + bob), (cx + 10, cy - 5 + bob), (cx + 8, cy + 8), (cx + 5, cy + 12), (cx - 5, cy + 12), (cx - 8, cy + 8)]
    dither_poly(diff, torso, RAMPS["slate"], -0.75, -0.5, 0.12, 0.72)
    line_px(diff, cx - 8, cy - 1 + bob, cx + 8, cy - 1 + bob, C["void"])
    line_px(diff, cx - 6, cy + 8, cx + 6, cy + 8, C["gold_dk"])

    # Angled layered brass pauldrons sloping outward
    for side in (-1, 1):
        p_pts = [
            (cx + side * 5, cy - 7 + bob),
            (cx + side * 12, cy - 5 + bob),
            (cx + side * 13, cy + 1 + bob),
            (cx + side * 7, cy + 1 + bob),
        ]
        dither_poly(diff, p_pts, RAMPS["gold"], -0.7, -0.7, 0.15 if side > 0 else 0.35, 0.62 if side > 0 else 0.90)
        line_px(diff, cx + side * 5, cy - 7 + bob, cx + side * 12, cy - 5 + bob, C["gold_hi"] if side < 0 else C["gold_lt"])

    # Towering pointed obsidian sentinel crown-helm
    helm = [
        (cx, cy - 14 + bob),
        (cx + 5, cy - 10 + bob),
        (cx + 5, cy - 4 + bob),
        (cx, cy - 2 + bob),
        (cx - 5, cy - 4 + bob),
        (cx - 5, cy - 10 + bob),
    ]
    dither_poly(diff, helm, RAMPS["slate"], -0.7, -0.7, 0.22, 0.92)
    # Brass brow horns
    line_px(diff, cx - 5, cy - 10 + bob, cx - 7, cy - 13 + bob, C["gold_lt"])
    line_px(diff, cx + 5, cy - 10 + bob, cx + 7, cy - 13 + bob, C["gold_md"])
    line_px(diff, cx - 3, cy - 7 + bob, cx + 3, cy - 7 + bob, C["gold_hi"])
    line_px(emi, cx - 3, cy - 7 + bob, cx + 3, cy - 7 + bob, C["gold_hi"])
    px(emi, cx, cy - 7 + bob, C["white"])

    # Recessed hexagonal solar barrier core + radiating veins
    fill_ellipse(diff, cx, cy + 3, 4, 4, C["void"])
    fill_ellipse(diff, cx, cy + 3, 2, 3, C["gold_lt"])
    px(diff, cx, cy + 3, C["white"])
    fill_ellipse(emi, cx, cy + 3, 2, 3, C["gold_hi"])
    px(emi, cx, cy + 3, C["white"])
    for vx in (-6, 6):
        line_px(diff, cx + (vx // 2), cy + 3, cx + vx, cy + 5, C["gold_md"])
        blend_px(emi, cx + vx, cy + 5, with_alpha(C["gold_hi"], 175))
    outline_sprite(diff, ox, oy, 32, 32)


# =====================================================================
# 3. BOSS: THE DEFAULT MODE (Row 3-4, y=96, 64x64 cells)
# =====================================================================
def draw_boss_default_mode(diff, emi, ox, oy, frame):
    """64x64 Chapter I Boss: THE DEFAULT MODE — towering neural-vault mask & concentric brass rings."""
    cx, cy = ox + 32, oy + 32
    bob = -2 if frame else 0

    # 1. Dual Concentric Engraved Brass Astrolabe Rings
    for rx, ry, count, spd in [(27, 24, 64, 0.35), (21, 19, 48, -0.45)]:
        for i in range(count):
            a = i * (math.tau / count) + frame * spd
            x = cx + math.cos(a) * rx
            y = cy + math.sin(a) * ry + bob * 0.5
            light = clamp(0.5 - 0.3 * math.cos(a) - 0.3 * math.sin(a))
            is_node = (i % 8 == 0)
            col = C["gold_hi"] if is_node else dither_ramp(RAMPS["gold"], light, x, y)
            px(diff, x, y, col)
            if is_node:
                fill_ellipse(diff, x, y, 1, 1, C["gold_hi"])
                fill_ellipse(emi, x, y, 1, 1, C["gold_hi"])
                px(emi, x, y, C["white"])

    # 2. Floating Shattered Obsidian Rune Tablets (4 corner guardians)
    tablets = [(-22, -16, 2), (22, -16, -2), (-23, 14, -2), (23, 14, 2)]
    for tx_o, ty_o, phase in tablets:
        tbob = phase if frame else -phase
        tx = cx + tx_o
        ty = cy + ty_o + tbob
        tab = [(tx - 4, ty - 6), (tx + 4, ty - 5), (tx + 3, ty + 6), (tx - 3, ty + 5)]
        dither_poly(diff, tab, RAMPS["slate"], -0.7, -0.7, 0.15, 0.72)
        line_px(diff, tx - 4, ty - 6, tx + 4, ty - 5, C["slate_rim"])
        line_px(diff, tx, ty - 3, tx, ty + 3, C["cyan_lt"])
        line_px(diff, tx - 2, ty, tx + 2, ty, C["gold_lt"])
        line_px(emi, tx, ty - 3, tx, ty + 3, C["cyan_hi"])
        px(emi, tx, ty, C["gold_hi"])

    # 3. Massive Stepped Monolith Pauldrons
    for side in (-1, 1):
        sx = cx + side * 18
        sy = cy - 1 - bob // 2
        pts = [(sx - side * 2, sy - 11), (sx + side * 6, sy - 7), (sx + side * 8, sy + 10), (sx - side * 4, sy + 12)]
        dither_poly(diff, pts, RAMPS["slate"], -0.7, -0.6, 0.18 if side > 0 else 0.3, 0.65 if side > 0 else 0.88)
        line_px(diff, sx - side * 2, sy - 11, sx + side * 6, sy - 7, C["gold_md"])
        line_px(diff, sx + side * 2, sy - 4, sx + side * 2, sy + 6, C["cyan_md"])
        line_px(emi, sx + side * 2, sy - 4, sx + side * 2, sy + 6, C["cyan_hi"])

    # 4. Ornate Obsidian Cathedral Mask
    mask = [
        (cx, cy - 25 + bob), (cx + 8, cy - 18 + bob), (cx + 15, cy - 10 + bob),
        (cx + 14, cy + 12 + bob), (cx + 6, cy + 23 + bob), (cx, cy + 26 + bob),
        (cx - 6, cy + 23 + bob), (cx - 14, cy + 12 + bob), (cx - 15, cy - 10 + bob),
        (cx - 8, cy - 18 + bob),
    ]
    dither_poly(diff, mask, RAMPS["slate"], -0.75, -0.55, 0.08, 0.72)

    left_plane = [(cx, cy - 24 + bob), (cx - 14, cy - 9 + bob), (cx - 13, cy + 11 + bob), (cx, cy + 24 + bob), (cx, cy + 3 + bob)]
    dither_poly(diff, left_plane, RAMPS["slate"], -0.8, -0.6, 0.22, 0.82)
    line_px(diff, cx, cy - 25 + bob, cx - 15, cy - 10 + bob, C["slate_rim"])
    line_px(diff, cx - 15, cy - 10 + bob, cx - 14, cy + 12 + bob, C["slate_hi"])

    line_px(diff, cx, cy - 24 + bob, cx, cy - 1 + bob, C["gold_md"])
    line_px(diff, cx - 12, cy - 9 + bob, cx + 12, cy - 9 + bob, C["gold_lt"])
    line_px(diff, cx - 10, cy + 6 + bob, cx + 10, cy + 6 + bob, C["gold_dk"])
    for side in (-1, 1):
        line_px(diff, cx + side * 7, cy - 17 + bob, cx + side * 12, cy - 9 + bob, C["gold_md"])
        line_px(diff, cx + side * 11, cy + 2 + bob, cx + side * 6, cy + 20 + bob, C["gold_dk"])

    for side in (-1, 1):
        ex0, ey0 = cx + side * 11, cy - 5 + bob
        ex1, ey1 = cx + side * 3, cy - 2 + bob
        line_px(diff, ex0, ey0 - 1, ex1, ey1 - 1, C["void"])
        line_px(diff, ex0, ey0, ex1, ey1, C["gold_hi"])
        line_px(diff, ex0, ey0 + 1, ex1, ey1 + 1, C["gold_md"])
        line_px(emi, ex0, ey0, ex1, ey1, C["gold_hi"])
        px(emi, (ex0 + ex1) // 2, (ey0 + ey1) // 2, C["white"])

    gem = [(cx, cy - 19 + bob), (cx + 4, cy - 13 + bob), (cx, cy - 8 + bob), (cx - 4, cy - 13 + bob)]
    dither_poly(diff, gem, RAMPS["mag"], -0.7, -0.7, 0.35, 0.98)
    fill_poly(emi, [(cx, cy - 18 + bob), (cx + 3, cy - 13 + bob), (cx, cy - 9 + bob), (cx - 3, cy - 13 + bob)], C["mag_hi"] if frame == 0 else C["white"])
    px(emi, cx, cy - 13 + bob, C["white"])

    cracks = [
        [(cx, cy + 1 + bob), (cx - 2, cy + 8 + bob), (cx + 1, cy + 15 + bob), (cx, cy + 22 + bob)],
        [(cx + 3, cy + 2 + bob), (cx + 9, cy + 9 + bob), (cx + 11, cy + 14 + bob)],
        [(cx - 5, cy - 12 + bob), (cx - 9, cy - 14 + bob)],
    ]
    for path in cracks:
        for i in range(len(path) - 1):
            line_px(diff, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1], C["crim_hi"])
            line_px(emi, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1], C["crim_hi"] if frame else C["crim_lt"])
            px(emi, path[i][0], path[i][1], C["gold_hi"])

    for gy in (9, 13, 17):
        line_px(diff, cx - 7, cy + gy + bob, cx - 3, cy + gy + bob, C["gold_dk"])
        line_px(diff, cx + 3, cy + gy + bob, cx + 7, cy + gy + bob, C["gold_dk"])

    outline_sprite(diff, ox, oy, 64, 64)


# =====================================================================
# 4. FLOOR TILES & ANIMATED BRAZIER (Row 5, y=160, 32x32 cells)
# =====================================================================
def draw_floor_tile(diff, emi, ox, oy, variant=0):
    """32x32 carved cosmic temple flagstones with 3D mortar bevels, Bayer stone texture & subtle inlays."""
    rng = random.Random(307 + variant * 53)
    for y in range(32):
        for x in range(32):
            if x == 31 or y == 31:
                col = C["void"]
            elif x == 0 or y == 0:
                col = C["slate_md"] if (x + y) % 2 == 0 else C["slate_dk"]
            elif x == 1 or y == 1:
                col = C["slate_dk"]
            else:
                noise = (rng.random() - 0.5) * 0.22
                grad = 0.34 - (x + y) * 0.002 + noise
                col = dither_ramp([C["ink"], C["slate_xs"], C["slate_dk"], C["slate_md"]], clamp(grad, 0.08, 0.72), x, y)
            px(diff, ox + x, oy + y, col)

    if variant in (0, 2):
        line_px(diff, ox + 1, oy + 16, ox + 30, oy + 16, C["ink"])
        line_px(diff, ox + 1, oy + 17, ox + 30, oy + 17, C["slate_md"])
        px(diff, ox + 3, oy + 3, C["gold_dk"])
        px(diff, ox + 28, oy + 28, C["gold_dk"])

    if variant == 1:
        pts = [(16, 6), (26, 16), (16, 26), (6, 16)]
        for i in range(4):
            p0, p1 = pts[i], pts[(i + 1) % 4]
            col = C["slate_lt"] if i in (0, 3) else C["void"]
            line_px(diff, ox + p0[0], oy + p0[1], ox + p1[0], oy + p1[1], col)
        line_px(diff, ox + 16, oy + 10, ox + 22, oy + 16, C["gold_dk"])
        line_px(diff, ox + 22, oy + 16, ox + 16, oy + 22, C["gold_xs"])
        line_px(diff, ox + 16, oy + 22, ox + 10, oy + 16, C["gold_xs"])
        line_px(diff, ox + 10, oy + 16, ox + 16, oy + 10, C["gold_dk"])
        px(diff, ox + 16, oy + 16, C["gold_md"])
    elif variant == 2:
        crack = [(5, 8), (11, 13), (15, 16), (20, 14), (26, 19)]
        for i in range(len(crack) - 1):
            line_px(diff, ox + crack[i][0], oy + crack[i][1], ox + crack[i + 1][0], oy + crack[i + 1][1], C["void"])
        for cx_p, cy_p in [(11, 13), (15, 16), (20, 14)]:
            px(diff, ox + cx_p, oy + cy_p, C["cyan_dk"])
            blend_px(emi, ox + cx_p, oy + cy_p, with_alpha(C["cyan_md"], 90))
    elif variant == 3:
        for a in range(0, 360, 12):
            r = math.radians(a)
            rx, ry = ox + 16 + math.cos(r) * 10, oy + 16 + math.sin(r) * 10
            col = C["slate_md"] if math.sin(r) < 0 else C["ink"]
            px(diff, rx, ry, col)
            if a % 90 == 0:
                px(diff, rx, ry, C["gold_dk"])
        px(diff, ox + 16, oy + 16, C["slate_lt"])
    elif variant == 4:
        line_px(diff, ox + 16, oy + 2, ox + 16, oy + 29, C["ink"])
        line_px(diff, ox + 2, oy + 16, ox + 29, oy + 16, C["ink"])
        line_px(diff, ox + 16, oy + 3, ox + 16, oy + 28, C["cyan_xs"])
        line_px(diff, ox + 3, oy + 16, ox + 28, oy + 16, C["cyan_xs"])
        for a in range(0, 360, 30):
            r = math.radians(a)
            px(diff, ox + 16 + math.cos(r) * 5, oy + 16 + math.sin(r) * 5, C["gold_dk"])
        px(diff, ox + 16, oy + 16, C["cyan_md"])
        for k in range(5, 27, 2):
            blend_px(emi, ox + 16, oy + k, with_alpha(C["cyan_dk"], 95))
            blend_px(emi, ox + k, oy + 16, with_alpha(C["cyan_dk"], 95))
        blend_px(emi, ox + 16, oy + 16, with_alpha(C["cyan_lt"], 140))


def draw_brazier(diff, emi, ox, oy, frame=0):
    """32x32 ornate bronze & obsidian cosmic brazier with 3 animated flickering flame frames."""
    cx, cy = ox + 16, oy + 19

    bowl = [(cx - 8, cy + 1), (cx + 8, cy + 1), (cx + 6, cy + 7), (cx + 4, cy + 11), (cx - 4, cy + 11), (cx - 6, cy + 7)]
    dither_poly(diff, bowl, RAMPS["slate"], -0.7, -0.5, 0.15, 0.72)
    line_px(diff, cx - 8, cy + 1, cx + 8, cy + 1, C["gold_lt"])
    line_px(diff, cx - 7, cy + 2, cx + 7, cy + 2, C["gold_dk"])
    line_px(diff, cx - 5, cy + 7, cx + 5, cy + 7, C["gold_dk"])
    line_px(diff, cx - 5, cy + 11, cx + 5, cy + 11, C["slate_lt"])
    line_px(diff, cx - 5, cy, cx + 5, cy, C["gold_md"])
    line_px(emi, cx - 4, cy, cx + 4, cy, C["crim_lt"])

    lean_x = [0, -2, 2][frame % 3]
    tip_h = [13, 12, 14][frame % 3]
    flame_outer = [
        (cx + lean_x, cy - tip_h),
        (cx + 5 + lean_x // 2, cy - 5),
        (cx + 4, cy),
        (cx - 4, cy),
        (cx - 5 + lean_x // 2, cy - 5),
    ]
    dither_poly(diff, flame_outer, RAMPS["gold"], 0.0, 0.8, 0.25, 0.75)
    flame_core = [
        (cx + lean_x // 2, cy - tip_h + 4),
        (cx + 2, cy - 3),
        (cx, cy),
        (cx - 2, cy - 3),
    ]
    fill_poly(diff, flame_core, C["gold_hi"])
    px(diff, cx, cy - 2, C["white"])

    dither_poly(emi, flame_outer, RAMPS["gold"], 0.0, 0.8, 0.45, 0.92)
    fill_poly(emi, flame_core, C["white"])
    sparks = [
        [(cx - 2, cy - 14), (cx + 3, cy - 11)],
        [(cx - 4, cy - 12), (cx + 1, cy - 15)],
        [(cx + 3, cy - 15), (cx - 2, cy - 11)],
    ][frame % 3]
    for sx, sy in sparks:
        px(diff, sx, sy, C["gold_hi"])
        px(emi, sx, sy, C["gold_hi"])

    outline_sprite(diff, ox, oy, 32, 32)


# =====================================================================
# 5. PILLAR & PORTAL (Row 6, y=192)
# =====================================================================
def draw_pillar(diff, emi, ox, oy):
    """32x64 ornate carved 2.5D temple pillar with fluted stonework, mossy/gold capital & glowing runes."""
    plinth = [(ox + 2, oy + 53), (ox + 30, oy + 53), (ox + 31, oy + 62), (ox + 1, oy + 62)]
    dither_poly(diff, plinth, RAMPS["slate"], -0.7, -0.5, 0.12, 0.68)
    line_px(diff, ox + 2, oy + 53, ox + 30, oy + 53, C["slate_hi"])
    line_px(diff, ox + 3, oy + 57, ox + 29, oy + 57, C["gold_dk"])

    for y in range(17, 54):
        for x in range(5, 27):
            nx = (x - 16) / 11.0
            flute = math.cos((x - 16) * 0.9) * 0.14
            light = clamp(0.46 - nx * 0.34 + flute - (y - 17) * 0.002)
            col = dither_ramp(RAMPS["slate"], light, x, y)
            if (y > 46 or y < 22) and ((x * 7 + y * 13) % 19 == 0):
                col = C["moss_md"] if nx < 0.2 else C["moss_dk"]
            px(diff, ox + x, oy + y, col)

    for y in range(23, 49):
        px(diff, ox + 15, oy + y, C["void"])
        px(diff, ox + 16, oy + y, C["gold_md"] if y % 3 else C["cyan_lt"])
        px(diff, ox + 17, oy + y, C["slate_lt"])
        if y % 2 == 0:
            col_e = C["cyan_hi"] if y in (28, 36, 44) else with_alpha(C["gold_md"], 150)
            blend_px(emi, ox + 16, oy + y, col_e)
    for gy in (28, 36, 44):
        line_px(diff, ox + 14, oy + gy, ox + 18, oy + gy, C["cyan_lt"])
        line_px(emi, ox + 14, oy + gy, ox + 18, oy + gy, C["cyan_hi"])

    cap_top = [(ox + 4, oy + 4), (ox + 28, oy + 4), (ox + 30, oy + 10), (ox + 2, oy + 10)]
    dither_poly(diff, cap_top, RAMPS["slate"], -0.6, -0.8, 0.45, 0.92)
    cap_front = [(ox + 2, oy + 10), (ox + 30, oy + 10), (ox + 28, oy + 18), (ox + 4, oy + 18)]
    dither_poly(diff, cap_front, RAMPS["slate"], -0.7, -0.4, 0.2, 0.72)
    line_px(diff, ox + 4, oy + 4, ox + 28, oy + 4, C["slate_rim"])
    line_px(diff, ox + 2, oy + 10, ox + 30, oy + 10, C["gold_lt"])
    line_px(diff, ox + 4, oy + 17, ox + 28, oy + 17, C["gold_md"])
    px(diff, ox + 16, oy + 13, C["cyan_hi"])
    px(emi, ox + 16, oy + 13, C["cyan_hi"])

    outline_sprite(diff, ox, oy, 32, 64)


def draw_portal(diff, emi, ox, oy):
    """64x64 grand glowing dimensional Portal Archway with carved stepped stonework & swirling vortex."""
    cx, cy = ox + 32, oy + 36

    for y in range(oy + 2, oy + 62):
        for x in range(ox + 4, ox + 60):
            dx, dy = x - cx, y - cy
            if dy <= 0:
                dist = math.hypot(dx, dy)
                if 17 <= dist <= 26:
                    ang = math.atan2(dy, dx)
                    block_seam = abs((ang % (math.pi / 8)) - 0.04) < 0.06
                    light = clamp(0.48 - dx * 0.015 - dy * 0.015 + (0.15 if dist > 23 else -0.05))
                    if block_seam:
                        col = C["void"]
                    elif 21.5 <= dist <= 22.5:
                        col = C["gold_md"] if dx < 0 else C["gold_dk"]
                    else:
                        col = dither_ramp(RAMPS["slate"], light, x, y)
                    px(diff, x, y, col)

    for side in (-1, 1):
        jx0 = cx + side * 17
        jx1 = cx + side * 26
        x_lo, x_hi = min(jx0, jx1), max(jx0, jx1)
        jamb = [(x_lo, cy), (x_hi, cy), (x_hi, cy + 23), (x_lo, cy + 23)]
        dither_poly(diff, jamb, RAMPS["slate"], -0.7, -0.3, 0.25 if side < 0 else 0.12, 0.78 if side < 0 else 0.52)
        fill_poly(diff, [(x_lo - 1, cy + 19), (x_hi + 1, cy + 19), (x_hi + 1, cy + 24), (x_lo - 1, cy + 24)], C["slate_dk"])
        line_px(diff, x_lo, cy, x_hi, cy, C["gold_lt"])
        for ry in (cy + 5, cy + 10, cy + 15):
            rx = cx + side * 21
            px(diff, rx, ry, C["cyan_lt"])
            px(emi, rx, ry, C["cyan_hi"])

    # Swirling concentric dimensional vortex inside arch (smooth radial falloff)
    for y in range(cy - 18, cy + 22):
        for x in range(cx - 16, cx + 17):
            dx = (x - cx) / 16.0
            dy = (y - (cy + 2)) / 19.0
            r = math.hypot(dx, dy)
            if r <= 1.0 and (y >= cy or r <= 0.98):
                a = math.atan2(dy, dx)
                spiral = math.sin(a * 4.0 + r * 11.0) * 0.5 + 0.5
                t = clamp((1.0 - r) * 0.86 + spiral * 0.24)
                col_d = dither_ramp([C["cloak_xs"], C["cyan_dk"], C["cyan_md"], C["cyan_lt"], C["white"]], t, x, y)
                px(diff, x, y, col_d)
                e_t = clamp((1.0 - r) * 0.92 + spiral * 0.22 - 0.18)
                if e_t > 0.06:
                    col_e = dither_ramp([C["cyan_xs"], C["cyan_dk"], C["cyan_md"], C["cyan_lt"], C["cyan_hi"], C["white"]], e_t, x, y)
                    alpha_e = int(clamp((1.0 - r * 0.75) * e_t * 280, 20, 255))
                    blend_px(emi, x, y, with_alpha(col_e, alpha_e))

    gem = [(cx, cy - 28), (cx + 5, cy - 22), (cx, cy - 16), (cx - 5, cy - 22)]
    dither_poly(diff, gem, RAMPS["gold"], -0.7, -0.7, 0.35, 0.98)
    fill_poly(emi, [(cx, cy - 26), (cx + 3, cy - 22), (cx, cy - 18), (cx - 3, cy - 22)], C["gold_hi"])
    px(emi, cx, cy - 22, C["white"])
    outline_sprite(diff, ox, oy, 64, 64)


# =====================================================================
# 6. PROJECTILES & AETHER SHARD (Row 8, y=256, 16x16 cells)
# =====================================================================
def bake_projectiles(diff, emi):
    # 0: Player Fractal Bolt (x=0)
    fill_poly(diff, [(8, 257), (14, 264), (8, 271), (2, 264)], C["cyan_dk"])
    fill_poly(diff, [(8, 258), (12, 264), (8, 270), (4, 264)], C["cyan_md"])
    fill_poly(diff, [(8, 260), (10, 264), (8, 268), (6, 264)], C["white"])
    fill_poly(emi, [(8, 258), (13, 264), (8, 270), (3, 264)], C["cyan_hi"])
    px(emi, 8, 264, C["white"])

    # 1: Deflected Super Bolt (x=16)
    fill_poly(diff, [(24, 257), (31, 264), (24, 271), (17, 264)], C["gold_md"])
    fill_poly(diff, [(24, 259), (29, 264), (24, 269), (19, 264)], C["gold_hi"])
    line_px(diff, 24, 257, 24, 271, C["white"])
    line_px(diff, 17, 264, 31, 264, C["white"])
    fill_poly(emi, [(24, 257), (31, 264), (24, 271), (17, 264)], C["gold_hi"])
    fill_ellipse(emi, 24, 264, 2, 2, C["white"])

    # 2: Enemy Spike Bolt (x=32)
    fill_poly(diff, [(40, 257), (46, 264), (40, 271), (34, 264)], C["crim_dk"])
    fill_poly(diff, [(40, 259), (44, 264), (40, 269), (36, 264)], C["crim_md"])
    line_px(diff, 40, 259, 40, 269, C["gold_hi"])
    fill_poly(emi, [(40, 259), (44, 264), (40, 269), (36, 264)], C["crim_hi"])
    px(emi, 40, 264, C["white"])

    # 3: Enemy Orb (x=48)
    fill_ellipse(diff, 56, 264, 6, 6, C["mag_dk"])
    fill_ellipse(diff, 56, 264, 4, 4, C["mag_md"])
    fill_ellipse(diff, 56, 264, 2, 2, C["white"])
    fill_ellipse(emi, 56, 264, 5, 5, C["mag_hi"])
    fill_ellipse(emi, 56, 264, 2, 2, C["white"])

    # 4: Aether Shard (x=64)
    draw_octahedron(diff, 72, 264, 6, RAMPS["gold"], emi_img=emi, emi_col=C["gold_hi"])
    fill_poly(emi, [(72, 259), (75, 264), (72, 269), (69, 264)], C["gold_hi"])
    px(diff, 72, 264, C["cyan_hi"])
    px(emi, 72, 264, C["white"])


# =====================================================================
# 7. IN-WORLD CHAMBER ENTITIES (Row 9-10, y=288, 64x64 cells)
# =====================================================================
def draw_inworld_mantis(diff, emi, ox, oy):
    """64x64 In-world Mantis Observer standing behind tall glowing emerald/obsidian observation slit."""
    cx, cy = ox + 32, oy + 32

    frame_outer = [(ox + 12, oy + 4), (ox + 52, oy + 4), (ox + 54, oy + 60), (ox + 10, oy + 60)]
    dither_poly(diff, frame_outer, RAMPS["slate"], -0.7, -0.5, 0.1, 0.65)
    line_px(diff, ox + 12, oy + 4, ox + 52, oy + 4, C["slate_rim"])
    line_px(diff, ox + 14, oy + 6, ox + 50, oy + 6, C["gold_dk"])

    gx0, gy0, gx1, gy1 = ox + 18, oy + 8, ox + 46, oy + 54
    for y in range(gy0, gy1):
        for x in range(gx0, gx1):
            t = clamp(0.18 + 0.12 * math.sin((y - gy0) * 0.25))
            px(diff, x, y, dither_ramp(RAMPS["mantis"], t, x, y))
            blend_px(emi, x, y, with_alpha(C["mantis_md"], 48))

    fill_poly(diff, [(cx - 10, oy + 53), (cx - 6, oy + 34), (cx + 6, oy + 34), (cx + 10, oy + 53)], C["void"])
    line_px(diff, cx - 7, oy + 50, cx - 5, oy + 37, C["mantis_dk"])
    line_px(diff, cx - 5, oy + 37, cx - 1, oy + 42, C["mantis_md"])
    line_px(diff, cx + 7, oy + 50, cx + 5, oy + 37, C["mantis_xs"])
    line_px(diff, cx + 5, oy + 37, cx + 1, oy + 42, C["mantis_dk"])
    fill_poly(diff, [(cx - 8, oy + 18), (cx + 8, oy + 18), (cx + 2, oy + 32), (cx - 2, oy + 32)], C["mantis_xs"])
    line_px(diff, cx - 8, oy + 18, cx - 2, oy + 32, C["mantis_md"])
    line_px(diff, cx - 3, oy + 18, cx - 9, oy + 10, C["mantis_md"])
    line_px(diff, cx + 3, oy + 18, cx + 9, oy + 10, C["mantis_dk"])
    fill_poly(diff, [(cx - 9, oy + 18), (cx - 2, oy + 21), (cx - 4, oy + 26), (cx - 9, oy + 23)], C["void"])
    fill_poly(diff, [(cx + 9, oy + 18), (cx + 2, oy + 21), (cx + 4, oy + 26), (cx + 9, oy + 23)], C["void"])
    line_px(diff, cx - 7, oy + 21, cx - 4, oy + 22, C["mantis_hi"])
    line_px(diff, cx + 7, oy + 21, cx + 4, oy + 22, C["mantis_lt"])
    line_px(emi, cx - 7, oy + 21, cx - 4, oy + 22, C["mantis_hi"])
    line_px(emi, cx + 7, oy + 21, cx + 4, oy + 22, C["mantis_lt"])
    px(diff, cx + 5, oy + 22, C["gold_hi"])
    px(emi, cx + 5, oy + 22, C["gold_hi"])

    for bar_y in (oy + 29, oy + 44):
        line_px(diff, gx0, bar_y, gx1 - 1, bar_y, C["slate_dk"])
    for k in range(18):
        blend_px(diff, gx0 + 3 + k, gy0 + 18 - k, with_alpha(C["mantis_hi"], 70))
        blend_px(diff, gx0 + 8 + k, gy0 + 36 - k, with_alpha(C["mantis_hi"], 55))

    line_px(diff, gx0, gy0, gx1 - 1, gy0, C["mantis_lt"])
    line_px(diff, gx0, gy0, gx0, gy1 - 1, C["mantis_md"])
    blend_px(emi, gx0, gy0, with_alpha(C["mantis_hi"], 120))
    outline_sprite(diff, ox, oy, 64, 64)


def draw_inworld_elf(diff, emi, ox, oy):
    """64x64 In-world Machine Elf flickering hyper-geometric jester silhouette with orbiting polyhedra."""
    cx, cy = ox + 32, oy + 32

    # Subtle pulsing fractal aura halo behind entity
    for r_ring in (22, 16):
        for a in range(0, 360, 15):
            rad = math.radians(a)
            ax, ay = cx + math.cos(rad) * r_ring, cy + math.sin(rad) * r_ring
            col = C["mag_md"] if (a % 30 == 0) else C["cyan_dk"]
            blend_px(diff, ax, ay, with_alpha(col, 130))
            blend_px(emi, ax, ay, with_alpha(col, 110))

    # Deeper cosmic indigo-violet cloak shoulders & fractured silhouette
    body_l = [(cx, cy - 2), (cx - 12, cy + 16), (cx - 4, cy + 25), (cx, cy + 22)]
    body_r = [(cx, cy - 2), (cx + 12, cy + 16), (cx + 4, cy + 25), (cx, cy + 22)]
    dither_poly(diff, body_l, RAMPS["cloak"], -0.7, -0.5, 0.15, 0.68)
    dither_poly(diff, body_r, RAMPS["slate"], 0.7, -0.5, 0.15, 0.68)
    # Iridescent collar chevrons
    line_px(diff, cx - 10, cy + 12, cx, cy + 4, C["mag_lt"])
    line_px(diff, cx + 10, cy + 12, cx, cy + 4, C["cyan_lt"])

    # Crowned split jester horn-crests + diamond mask (rich dark-to-neon contrast!)
    dither_poly(diff, [(cx, cy - 23), (cx - 10, cy - 12), (cx - 7, cy - 5), (cx, cy + 2)], RAMPS["mag"], -0.7, -0.7, 0.15, 0.78)
    dither_poly(diff, [(cx, cy - 23), (cx + 10, cy - 12), (cx + 7, cy - 5), (cx, cy + 2)], RAMPS["cyan"], 0.7, -0.7, 0.15, 0.78)
    line_px(diff, cx, cy - 22, cx, cy + 21, C["gold_hi"])
    line_px(emi, cx, cy - 21, cx, cy + 12, with_alpha(C["gold_hi"], 170), blend=True)

    # Glitch scanline streaks
    for gy, gx0, gx1, col in [(cy - 8, cx - 13, cx + 13, C["gold_hi"]), (cy + 8, cx - 14, cx + 14, C["cyan_hi"])]:
        line_px(diff, gx0, gy, gx1, gy, col)
        blend_px(emi, gx0 + 2, gy, with_alpha(col, 170))
        blend_px(emi, gx1 - 2, gy, with_alpha(col, 170))

    # Four uncanny luminous diamond eyes
    for ex, ey, col in [(cx - 4, cy - 10, C["white"]), (cx + 4, cy - 10, C["white"]), (cx - 3, cy - 15, C["gold_hi"]), (cx + 3, cy - 15, C["gold_hi"])]:
        px(diff, ex, ey, col)
        px(emi, ex, ey, col)
        blend_px(emi, ex - 1, ey, with_alpha(col, 170))
        blend_px(emi, ex + 1, ey, with_alpha(col, 170))

    # 4 Orbiting 3D polyhedra
    for px_o, py_o, ramp, ecol in [
        (-20, -14, RAMPS["cyan"], C["cyan_hi"]),
        (20, -12, RAMPS["gold"], C["gold_hi"]),
        (-19, 14, RAMPS["mag"], C["mag_hi"]),
        (20, 15, RAMPS["cyan"], C["cyan_hi"]),
    ]:
        draw_octahedron(diff, cx + px_o, cy + py_o, 4, ramp, emi_img=emi, emi_col=ecol)

    outline_sprite(diff, ox, oy, 64, 64)


# =====================================================================
# 8. COSMIC FLOOR MANDALA MEDALLION (Row 11, y=352, 64x64 cell)
# =====================================================================
def draw_floor_mandala(diff, emi, ox, oy):
    """64x64 ornate carved Cosmic Floor Mandala Medallion inlaid into arena center."""
    for y in range(64):
        for x in range(64):
            dx, dy = x - 31.5, y - 31.5
            r = math.hypot(dx, dy)
            if r > 30.5:
                continue
            a = math.atan2(dy, dx)
            ring_band = (
                (28.0 <= r <= 30.5)
                or (22.0 <= r <= 23.5)
                or (13.0 <= r <= 14.5)
                or (4.5 <= r <= 6.0)
            )
            petals_8 = abs(math.cos(a * 4.0)) * 0.5 + 0.5
            petal_edge = abs(r - (14.5 + petals_8 * 7.5)) < 0.85
            spoke = abs(math.sin(a * 4.0)) < 0.06 and 6.0 <= r <= 28.0

            light = clamp(0.32 - dx * 0.008 - dy * 0.008)
            if r > 29.3:
                col_d = C["void"]
            elif ring_band or petal_edge:
                col_d = dither_ramp(RAMPS["gold"], light * 0.9, x, y)
            elif spoke:
                col_d = C["gold_dk"]
            elif r < 4.5:
                col_d = C["cyan_xs"] if r > 2.2 else C["gold_md"]
            else:
                col_d = dither_ramp([C["void"], C["ink"], C["slate_xs"], C["slate_dk"]], light, x, y)
            px(diff, ox + x, oy + y, col_d)

            if petal_edge:
                blend_px(emi, ox + x, oy + y, with_alpha(C["gold_md"], 55))
            elif (22.3 <= r <= 23.2) and (int((a + math.pi) * 12 / math.tau) % 2 == 0):
                blend_px(emi, ox + x, oy + y, with_alpha(C["cyan_md"], 65))
            elif r < 3.0:
                blend_px(emi, ox + x, oy + y, with_alpha(C["cyan_lt"], 95))


def bake_sprites():
    diff = Image.new("RGBA", (512, 512), C["clear"])
    emi = Image.new("RGBA", (512, 512), C["clear"])

    for i in range(4):
        draw_psychonaut(diff, emi, i * 32, 0, "idle", i)
        draw_psychonaut(diff, emi, (4 + i) * 32, 0, "run", i)

    for i, m in enumerate(["dash", "slash1", "slash2", "slash3", "meditate"]):
        draw_psychonaut(diff, emi, i * 32, 32, m, i)

    for f in range(2):
        draw_thought_loop(diff, emi, f * 32, 64, f)
        draw_cortisol_spike(diff, emi, (2 + f) * 32, 64, f)
        draw_static_weaver(diff, emi, (4 + f) * 32, 64, f)
        draw_ego_sentinel(diff, emi, (6 + f) * 32, 64, f)

    for f in range(2):
        draw_boss_default_mode(diff, emi, f * 64, 96, f)

    for v in range(5):
        draw_floor_tile(diff, emi, v * 32, 160, v)
    for bf in range(3):
        draw_brazier(diff, emi, (5 + bf) * 32, 160, bf)

    draw_pillar(diff, emi, 0, 192)
    draw_portal(diff, emi, 32, 192)

    bake_projectiles(diff, emi)

    draw_inworld_mantis(diff, emi, 0, 288)
    draw_inworld_elf(diff, emi, 64, 288)

    draw_floor_mandala(diff, emi, 0, 352)

    diff.save(os.path.join(OUT_DIR, "sprites_diffuse.png"))
    emi.save(os.path.join(OUT_DIR, "sprites_emissive.png"))


# =====================================================================
# 9. HIGH-DETAIL 128x128 BAYER-DITHERED PORTRAITS (512x128 Atlas)
# =====================================================================
def bake_portrait_mantis(img, ox):
    """0 (x=0, 128x128): MANTIS SURGEON behind vertical clinical observation glass."""
    for y in range(128):
        for x in range(128):
            vign = math.hypot((x - 64) / 74.0, (y - 58) / 74.0)
            t = clamp(0.32 - vign * 0.25 + (0.04 if y % 16 == 0 else 0.0))
            col = dither_ramp([C["void"], (7, 16, 17, 255), (12, 28, 28, 255), C["mantis_dk"]], t, x, y)
            if x in (11, 12, 13, 114, 115, 116):
                col = C["slate_dk"] if x in (12, 115) else C["void"]
            px(img, ox + x, y, col)

    robe = [(ox + 16, 127), (ox + 34, 82), (ox + 94, 82), (ox + 112, 127)]
    dither_poly(img, robe, [C["void"], (10, 22, 22, 255), C["mantis_xs"], C["mantis_dk"]], -0.7, -0.3, 0.1, 0.85)
    dither_poly(img, [(ox + 44, 72), (ox + 84, 72), (ox + 80, 96), (ox + 48, 96)], RAMPS["mantis"], -0.8, -0.4, 0.1, 0.48)
    for py_pin in (92, 102):
        px(img, ox + 52, py_pin, C["gold_md"])
        px(img, ox + 76, py_pin, C["gold_dk"])

    for side in (-1, 1):
        cx = ox + 64
        arm_upper = [(cx + side * 34, 127), (cx + side * 22, 92), (cx + side * 28, 92), (cx + side * 42, 127)]
        arm_fore = [(cx + side * 22, 92), (cx + side * 7, 106), (cx + side * 12, 111), (cx + side * 27, 96)]
        tmin, tmax = (0.28, 0.78) if side < 0 else (0.12, 0.46)
        dither_poly(img, arm_upper, RAMPS["mantis"], -0.8, -0.4, tmin, tmax)
        dither_poly(img, arm_fore, RAMPS["mantis"], -0.8, -0.6, tmin, tmax)
        for sp in range(3):
            sx = cx + side * (12 + sp * 4)
            sy = 104 - sp * 3
            px(img, sx, sy, C["mantis_lt"] if side < 0 else C["mantis_md"])

    dither_poly(img, [(ox + 57, 62), (ox + 71, 62), (ox + 73, 86), (ox + 55, 86)], RAMPS["mantis"], -0.8, 0.0, 0.15, 0.58)

    # Sculpted triangular insectoid head with subtle tapered crown
    head = [(ox + 32, 29), (ox + 48, 24), (ox + 80, 24), (ox + 96, 29), (ox + 72, 74), (ox + 56, 74)]
    dither_poly(img, head, RAMPS["mantis"], -0.85, -0.45, 0.14, 0.78)
    line_px(img, ox + 64, 25, ox + 64, 72, C["mantis_dk"])
    line_px(img, ox + 59, 68, ox + 64, 73, C["mantis_lt"])
    line_px(img, ox + 69, 68, ox + 64, 73, C["mantis_dk"])
    line_px(img, ox + 34, 30, ox + 56, 73, C["mantis_lt"])

    for side in (-1, 1):
        cx = ox + 64
        eye = [(cx + side * 37, 27), (cx + side * 9, 36), (cx + side * 14, 52), (cx + side * 35, 44)]
        xs = [p[0] for p in eye]
        ys = [p[1] for p in eye]
        for y in range(min(ys), max(ys) + 1):
            for x in range(min(xs), max(xs) + 1):
                if point_in_poly(x + 0.5, y + 0.5, eye):
                    ex = (x - (cx + side * 24)) / 14.0
                    ey = (y - 38) / 10.0
                    spec = math.exp(-((ex + 0.25) ** 2 + (ey + 0.25) ** 2) * 3.5)
                    hex_grid = 0.08 if ((x + y) % 3 == 0) else 0.0
                    t = clamp(spec * 0.8 + hex_grid + (0.12 if side < 0 else 0.04))
                    px(img, x, y, dither_ramp([C["void"], C["mantis_xs"], C["mantis_dk"], C["mantis_lt"], C["mantis_hi"]], t, x, y))
        line_px(img, cx + side * 35, 29, cx + side * 12, 37, C["mantis_hi"] if side < 0 else C["mantis_lt"])

    for i in range(28):
        t = i / 27.0
        px(img, ox + 58 - i * 1.15, 25 - i * 0.82 + math.sin(t * 2.2) * 2, C["mantis_lt"])
        px(img, ox + 70 + i * 1.15, 25 - i * 0.82 + math.sin(t * 2.2) * 2, C["mantis_md"])

    rx, ry = ox + 87, 39
    for a in range(0, 360, 8):
        rad = math.radians(a)
        px(img, rx + math.cos(rad) * 14, ry + math.sin(rad) * 12, C["gold_md"] if a % 40 else C["gold_hi"])
        if a % 30 < 15:
            px(img, rx + math.cos(rad) * 9, ry + math.sin(rad) * 8, C["gold_lt"])
    line_px(img, rx - 18, ry, rx - 11, ry, C["gold_md"])
    line_px(img, rx + 11, ry, rx + 18, ry, C["gold_md"])
    px(img, rx, ry, C["gold_hi"])

    for gy, gw in [(18, 12), (23, 8), (28, 15), (98, 10), (103, 14)]:
        line_px(img, ox + 17, gy, ox + 17 + gw, gy, C["mantis_lt"] if gy < 30 else C["gold_md"])

    for k in range(118):
        blend_px(img, ox + 18 + k * 0.35, 6 + k, with_alpha(C["mantis_hi"], 26))
        blend_px(img, ox + 22 + k * 0.35, 6 + k, with_alpha(C["mantis_hi"], 16))
        blend_px(img, ox + 74 + k * 0.25, 6 + k, with_alpha(C["cyan_lt"], 18))


def bake_portrait_elf(img, ox):
    """1 (x=128, 128x128): MACHINE ELF hyper-geometric fractal jester entity."""
    for y in range(128):
        for x in range(128):
            dx, dy = x - 64, y - 64
            d = math.hypot(dx, dy)
            a = math.atan2(dy, dx)
            rings = math.sin(d * 0.34) * 0.5 + 0.5
            petals = math.cos(a * 8.0 + d * 0.08) * 0.5 + 0.5
            t = clamp((rings * 0.55 + petals * 0.45) * 0.55)
            col = dither_ramp([C["void"], C["cloak_xs"], C["cloak_dk"], C["mag_xs"], C["slate_dk"]], t, x, y)
            px(img, ox + x, y, col)

    collar_l = [(ox + 16, 127), (ox + 38, 76), (ox + 64, 96), (ox + 64, 127)]
    collar_r = [(ox + 112, 127), (ox + 90, 76), (ox + 64, 96), (ox + 64, 127)]
    dither_poly(img, collar_l, RAMPS["cloak"], -0.8, -0.5, 0.10, 0.65)
    dither_poly(img, collar_r, RAMPS["slate"], 0.8, -0.5, 0.10, 0.65)

    horn_l = [(ox + 56, 36), (ox + 28, 14), (ox + 34, 42), (ox + 48, 52)]
    horn_r = [(ox + 72, 36), (ox + 100, 14), (ox + 94, 42), (ox + 80, 52)]
    dither_poly(img, horn_l, RAMPS["mag"], -0.7, -0.7, 0.15, 0.72)
    dither_poly(img, horn_r, RAMPS["cyan"], 0.7, -0.7, 0.15, 0.72)

    # Split iridescent crystal diamond mask with rich dark-to-bright tonal depth
    dither_poly(img, [(ox + 64, 16), (ox + 32, 52), (ox + 64, 62)], RAMPS["mag"], -0.8, -0.6, 0.28, 0.84)
    dither_poly(img, [(ox + 32, 52), (ox + 44, 86), (ox + 64, 108), (ox + 64, 62)], RAMPS["mag"], -0.8, -0.2, 0.14, 0.65)
    dither_poly(img, [(ox + 64, 16), (ox + 96, 52), (ox + 64, 62)], RAMPS["cyan"], 0.8, -0.6, 0.25, 0.82)
    dither_poly(img, [(ox + 96, 52), (ox + 84, 86), (ox + 64, 108), (ox + 64, 62)], RAMPS["cyan"], 0.8, -0.2, 0.12, 0.62)

    line_px(img, ox + 64, 16, ox + 64, 108, C["gold_hi"])
    line_px(img, ox + 32, 52, ox + 96, 52, C["gold_md"])
    line_px(img, ox + 44, 86, ox + 64, 72, C["gold_lt"])
    line_px(img, ox + 84, 86, ox + 64, 72, C["gold_lt"])

    for gy, shift, col in [(45, 3, C["cyan_hi"]), (67, -3, C["gold_hi"]), (91, 2, C["mag_hi"])]:
        strip = img.crop((ox + 28, gy, ox + 100, gy + 2))
        img.paste(strip, (ox + 28 + shift, gy))
        line_px(img, ox + 30, gy, ox + 98, gy, with_alpha(col, 150), blend=True)

    eyes = [
        (ox + 50, 52, 5, C["white"], C["mag_hi"]),
        (ox + 78, 52, 5, C["white"], C["cyan_hi"]),
        (ox + 55, 38, 3, C["gold_hi"], C["gold_md"]),
        (ox + 73, 38, 3, C["gold_hi"], C["gold_md"]),
    ]
    for ex, ey, r, core, halo in eyes:
        fill_poly(img, [(ex, ey - r), (ex + r, ey), (ex, ey + r), (ex - r, ey)], halo)
        fill_poly(img, [(ex, ey - r + 2), (ex + r - 2, ey), (ex, ey + r - 2), (ex - r + 2, ey)], core)
        px(img, ex, ey, C["white"])

    for px_o, py_o, r, ramp in [
        (20, 26, 7, RAMPS["gold"]),
        (108, 28, 7, RAMPS["cyan"]),
        (16, 68, 5, RAMPS["mag"]),
        (112, 68, 5, RAMPS["gold"]),
        (22, 102, 6, RAMPS["cyan"]),
        (106, 102, 6, RAMPS["mag"]),
    ]:
        draw_octahedron(img, ox + px_o, py_o, r, ramp)


def bake_portrait_log(img, ox):
    """2 (x=256, 128x128): THRESHOLD LOG dark-brass neural telemetry monitor."""
    for y in range(128):
        for x in range(128):
            in_screen = (10 <= x <= 117 and 10 <= y <= 117)
            if not in_screen:
                t = clamp(0.45 - (x + y) * 0.002)
                col = dither_ramp([C["void"], C["gold_xs"], C["slate_dk"], C["gold_dk"]], t, x, y)
                if x in (10, 117) or y in (10, 117):
                    col = C["gold_md"]
            else:
                vign = math.hypot((x - 64) / 68.0, (y - 64) / 68.0)
                col = (14, 15, 22, 255) if y % 2 == 0 else (10, 11, 16, 255)
                if vign > 0.78:
                    col = C["void"]
            px(img, ox + x, y, col)

    for rx, ry in [(5, 5), (122, 5), (5, 122), (122, 122)]:
        fill_ellipse(img, ox + rx, ry, 2, 2, C["gold_md"])
        px(img, ox + rx - 1, ry - 1, C["gold_hi"])

    for gx in range(16, 114, 16):
        line_px(img, ox + gx, 14, ox + gx, 114, (28, 26, 32, 255))
    for gy in range(16, 114, 16):
        line_px(img, ox + 14, gy, ox + 114, gy, (28, 26, 32, 255))

    # Faint brain-hemisphere wireframe with cortical fold arcs
    for a in range(0, 360, 5):
        rad = math.radians(a)
        for side in (-1, 1):
            wob = math.sin(a * 0.12) * 1.8
            bx = ox + 64 + side * 11 + math.cos(rad) * (17 + wob)
            by = 62 + math.sin(rad) * (25 + wob)
            if side * (bx - (ox + 64)) >= 2:
                blend_px(img, bx, by, with_alpha(C["cyan_dk"], 125))
                if a % 30 == 0:
                    line_px(img, ox + 64 + side * 6, 62, bx, by, with_alpha(C["cyan_xs"], 100), blend=True)
    line_px(img, ox + 64, 36, ox + 64, 96, with_alpha(C["cyan_dk"], 130), blend=True)

    prev_c = None
    prev_a = None
    for x in range(14, 114):
        t = (x - 14) / 100.0
        env = math.exp(-((t - 0.5) * 4.2) ** 2)
        wc_y = 68 + int(math.cos(t * 22.0) * (3 + env * 14) + math.sin(t * 9.0) * 3)
        wa_y = 58 + int(math.sin(t * 38.0) * (2 + env * 28) + math.cos(t * 14.0) * 4)
        if prev_c:
            line_px(img, prev_c[0], prev_c[1], ox + x, wc_y, with_alpha(C["cyan_md"], 180), blend=True)
        if prev_a:
            line_px(img, prev_a[0], prev_a[1] + 1, ox + x, wa_y + 1, C["gold_dk"])
            line_px(img, prev_a[0], prev_a[1], ox + x, wa_y, C["gold_hi"])
        prev_c = (ox + x, wc_y)
        prev_a = (ox + x, wa_y)

    line_px(img, ox + 15, 17, ox + 45, 17, C["gold_md"])
    line_px(img, ox + 82, 17, ox + 112, 17, C["cyan_md"])
    for ty in range(28, 100, 8):
        line_px(img, ox + 13, ty, ox + 16, ty, C["gold_dk"])
        line_px(img, ox + 111, ty, ox + 114, ty, C["cyan_dk"])


def bake_portrait_boss(img, ox):
    """3 (x=384, 128x128): THE DEFAULT MODE native 128x128 fractured obsidian-and-gold monolithic mask."""
    cx, cy = ox + 64, 64
    for y in range(128):
        for x in range(128):
            shaft = math.sin(x * 0.07 + y * 0.03) * 0.5 + 0.5
            vign = math.hypot((x - 64) / 76.0, (y - 64) / 76.0)
            t = clamp(shaft * 0.22 + (1.0 - vign) * 0.16)
            px(img, ox + x, y, dither_ramp([C["void"], C["ink"], C["cloak_xs"], C["slate_xs"]], t, x, y))

    # Concentric spinning engraved brass astrolabe arcs
    for rx, ry, thickness, phase in [(56, 51, 2, 0.0), (44, 40, 1, 0.4)]:
        for a_deg in range(0, 360, 2):
            a = math.radians(a_deg) + phase
            for dr in range(thickness):
                x = cx + math.cos(a) * (rx + dr)
                y = cy + math.sin(a) * (ry + dr)
                light = clamp(0.5 - 0.35 * math.cos(a) - 0.35 * math.sin(a))
                col = C["gold_hi"] if (a_deg % 30 == 0) else dither_ramp(RAMPS["gold"], light, x, y)
                px(img, x, y, col)
            if a_deg % 45 == 0:
                nx, ny = cx + math.cos(a) * rx, cy + math.sin(a) * ry
                fill_ellipse(img, nx, ny, 2, 2, C["gold_hi"])
                px(img, nx, ny, C["white"])

    # Floating shattered obsidian rune tablets
    for tx_o, ty_o in [(-45, -33), (45, -33), (-46, 31), (46, 31)]:
        tx, ty = cx + tx_o, cy + ty_o
        tab = [(tx - 8, ty - 12), (tx + 8, ty - 10), (tx + 6, ty + 12), (tx - 6, ty + 10)]
        dither_poly(img, tab, RAMPS["slate"], -0.7, -0.7, 0.14, 0.72)
        line_px(img, tx - 8, ty - 12, tx + 8, ty - 10, C["slate_rim"])
        line_px(img, tx, ty - 6, tx, ty + 6, C["cyan_lt"])
        line_px(img, tx - 4, ty, tx + 4, ty, C["gold_lt"])

    # Monolith shoulder pillars
    for side in (-1, 1):
        sx = cx + side * 36
        sy = cy - 2
        pts = [(sx - side * 5, sy - 23), (sx + side * 12, sy - 15), (sx + side * 15, sy + 22), (sx - side * 9, sy + 25)]
        dither_poly(img, pts, RAMPS["slate"], -0.7, -0.6, 0.16 if side > 0 else 0.30, 0.62 if side > 0 else 0.88)
        line_px(img, sx - side * 5, sy - 23, sx + side * 12, sy - 15, C["gold_md"])
        line_px(img, sx + side * 3, sy - 9, sx + side * 3, sy + 13, C["cyan_hi"])

    # Colossal fractured obsidian-and-gold cathedral mask
    mask = [
        (cx, cy - 52), (cx + 17, cy - 37), (cx + 31, cy - 20), (cx + 28, cy + 25),
        (cx + 13, cy + 46), (cx, cy + 52), (cx - 13, cy + 46), (cx - 28, cy + 25),
        (cx - 31, cy - 20), (cx - 17, cy - 37),
    ]
    dither_poly(img, mask, RAMPS["slate"], -0.75, -0.55, 0.08, 0.68)
    left_plane = [(cx, cy - 50), (cx - 29, cy - 19), (cx - 27, cy + 24), (cx, cy + 49), (cx, cy + 5)]
    dither_poly(img, left_plane, RAMPS["slate"], -0.8, -0.6, 0.22, 0.84)
    # Recessed sunken cheek hollows
    dither_poly(img, [(cx - 24, cy + 2), (cx - 11, cy + 6), (cx - 14, cy + 26), (cx - 23, cy + 20)], RAMPS["slate"], -0.6, -0.6, 0.04, 0.32)
    dither_poly(img, [(cx + 24, cy + 2), (cx + 11, cy + 6), (cx + 14, cy + 26), (cx + 23, cy + 20)], RAMPS["slate"], -0.6, -0.6, 0.02, 0.22)

    # Ornate gold cathedral filigree & crown arches
    line_px(img, cx, cy - 52, cx - 31, cy - 20, C["slate_rim"])
    line_px(img, cx - 31, cy - 20, cx - 28, cy + 25, C["slate_hi"])
    line_px(img, cx, cy - 49, cx, cy - 2, C["gold_lt"])
    line_px(img, cx - 1, cy - 49, cx - 1, cy - 2, C["gold_md"])
    line_px(img, cx - 25, cy - 18, cx + 25, cy - 18, C["gold_lt"])
    line_px(img, cx - 24, cy - 17, cx + 24, cy - 17, C["gold_dk"])
    line_px(img, cx - 20, cy + 12, cx + 20, cy + 12, C["gold_md"])

    # Blazing narrow optic slits in deep brow shadow
    for side in (-1, 1):
        ex0, ey0 = cx + side * 23, cy - 10
        ex1, ey1 = cx + side * 6, cy - 4
        for dy in (-2, -1):
            line_px(img, ex0, ey0 + dy, ex1, ey1 + dy, C["void"])
        line_px(img, ex0, ey0, ex1, ey1, C["gold_hi"])
        line_px(img, ex0, ey0 + 1, ex1, ey1 + 1, C["white"])
        line_px(img, ex0, ey0 + 2, ex1, ey1 + 2, C["gold_md"])

    # Radiant third-eye diamond jewel
    gem = [(cx, cy - 40), (cx + 9, cy - 27), (cx, cy - 15), (cx - 9, cy - 27)]
    dither_poly(img, gem, RAMPS["mag"], -0.7, -0.7, 0.4, 0.99)
    fill_poly(img, [(cx, cy - 35), (cx + 5, cy - 27), (cx, cy - 19), (cx - 5, cy - 27)], C["mag_hi"])
    px(img, cx, cy - 27, C["white"])

    # Fractured glowing crimson-gold energy cracks
    cracks = [
        [(cx, cy + 2), (cx - 5, cy + 16), (cx + 2, cy + 31), (cx - 1, cy + 46)],
        [(cx + 7, cy + 4), (cx + 18, cy + 19), (cx + 23, cy + 30)],
        [(cx - 10, cy - 25), (cx - 20, cy - 29)],
    ]
    for path in cracks:
        for i in range(len(path) - 1):
            line_px(img, path[i][0], path[i][1] + 1, path[i + 1][0], path[i + 1][1] + 1, C["crim_dk"])
            line_px(img, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1], C["crim_hi"])
            px(img, path[i][0], path[i][1], C["gold_hi"])

    for gy in (18, 26, 34):
        line_px(img, cx - 14, cy + gy, cx - 6, cy + gy, C["gold_md"])
        line_px(img, cx + 6, cy + gy, cx + 14, cy + gy, C["gold_dk"])


def bake_portraits():
    """512x128 atlas: four 128x128 Bayer-dithered pixel-art portraits for Entity Dialogue."""
    img = Image.new("RGBA", (512, 128), C["void"])
    bake_portrait_mantis(img, 0)
    bake_portrait_elf(img, 128)
    bake_portrait_log(img, 256)
    bake_portrait_boss(img, 384)
    img.save(os.path.join(OUT_DIR, "portraits.png"))


if __name__ == "__main__":
    bake_sprites()
    bake_portraits()
    print("Baked pixel-art atlases to", OUT_DIR)
