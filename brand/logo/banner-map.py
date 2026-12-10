"""Field Desk banner: a city seen from above — a meandering river, curved avenues and irregular
street grids per district, the route walking the avenues. Writes banner.json (paths for the
component) and preview.html (light and dark)."""

import json
import math
import random

W, H = 600, 140
random.seed(7)


def catmull(points, step=3.0):
    """Smooth polyline through control points (Catmull-Rom), sampled every ~step px."""
    pts = [points[0]] + points + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        seg = math.dist(p1, p2)
        n = max(2, int(seg / step))
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(
                0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                       + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)
                for j in range(2)))
    out.append(points[-1])
    return out


def nearest(poly, p):
    """(distance, signed side) of p to a polyline."""
    best = (1e9, 0.0)
    for a, b in zip(poly, poly[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        L2 = dx * dx + dy * dy or 1e-9
        t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2))
        q = (a[0] + t * dx, a[1] + t * dy)
        d = math.dist(p, q)
        if d < best[0]:
            best = (d, dx * (p[1] - a[1]) - dy * (p[0] - a[0]))
    return best


def fmt(poly):
    return 'M' + ' '.join(f'{x:.1f} {y:.1f}' for x, y in poly)


def simplify(poly, tol=0.35):
    """Drop points that sit on the line between neighbours (keeps the path short)."""
    if len(poly) < 3:
        return poly
    out = [poly[0]]
    for i in range(1, len(poly) - 1):
        a, b, c = out[-1], poly[i], poly[i + 1]
        dx, dy = c[0] - a[0], c[1] - a[1]
        L = math.hypot(dx, dy) or 1e-9
        if abs(dx * (b[1] - a[1]) - dy * (b[0] - a[0])) / L > tol:
            out.append(b)
    out.append(poly[-1])
    return out


# --- river: enters on the left, meanders and leaves through the bottom -------------------------------
river = catmull([(-20, 26), (30, 16), (78, 34), (104, 68), (118, 100), (150, 124), (196, 132), (232, 160)], 2.0)


def river_half(p):
    return 13.0 + 3.5 * math.sin(p[0] / 37.0)


bank_l, bank_r = [], []
for i, p in enumerate(river):
    a, b = river[max(0, i - 1)], river[min(len(river) - 1, i + 1)]
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1
    nx, ny = -dy / L, dx / L
    h = river_half(p)
    bank_l.append((p[0] + nx * h, p[1] + ny * h))
    bank_r.append((p[0] - nx * h, p[1] - ny * h))
water = fmt(simplify(bank_l) + simplify(bank_r)[::-1]) + 'Z'

# --- avenues ------------------------------------------------------------------------------------------
# Orla: follows the south bank of the river.
orla = []
for i, p in enumerate(river):
    a, b = river[max(0, i - 1)], river[min(len(river) - 1, i + 1)]
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1
    h = river_half(p) + 9
    orla.append((p[0] - dy / L * -h, p[1] + dx / L * h))
orla = [q for q in orla if -5 < q[0] < 205]

# North-south avenue that crosses the river on a bridge and bends east (the route comes in by it).
ave_ns = catmull([(262, 150), (255, 110), (238, 72), (226, 40), (232, -12)], 2.0)
# East-west avenue, gently waving, crossing the whole city (the route leaves by it).
ave_ew = catmull([(40, 104), (118, 80), (200, 74), (300, 82), (390, 70), (480, 58), (560, 64), (620, 56)], 2.0)
# Diagonal: from the bridge to the upper right.
ave_dg = catmull([(96, 150), (150, 92), (230, 46), (330, 22), (420, 6), (470, -10)], 2.0)
# A ring road in the east.
ave_ring = catmull([(470, 150), (452, 112), (456, 76), (486, 38), (530, 14), (590, -6)], 2.0)
avenues = [orla, ave_ns, ave_ew, ave_dg, ave_ring]


# --- districts: each with its own grid angle and block size ------------------------------------------
def district(p):
    d_r, s_r = nearest(river, p)
    if d_r < river_half(p) + 4:
        return None
    if s_r > 0:  # north of the river
        return 0
    _, s_dg = nearest(ave_dg, p)
    _, s_ring = nearest(ave_ring, p)
    if s_ring < 0:
        return 3
    return 1 if s_dg > 0 else 2


DISTRICTS = [
    # kind, angle (deg) or centre, block along, block across, offset, drop rates
    ('grid', -16, 34, 22, (3, 5), (0.06, 0.3)),
    ('polar', (300, 245), 22, 20, (0, 6), (0.05, 0.28)),
    ('grid', -8, 34, 24, (7, 2), (0.06, 0.3)),
    ('grid', 24, 32, 24, (5, 9), (0.06, 0.3)),
]


def warp(p):
    x, y = p
    return (x + 12.0 * math.sin(y / 70.0 + 1.3) + 5.0 * math.sin(x / 97.0),
            y + 9.0 * math.sin(x / 110.0 + 0.4) + 2.5 * math.cos(y / 37.0 + x / 140.0))


streets = []
for d, (kind, ang, bu, bv, (ou, ov), drops) in enumerate(DISTRICTS):
    if kind == 'grid':
        a = math.radians(ang)
        ca, sa = math.cos(a), math.sin(a)

        def to_xy(u, v, ca=ca, sa=sa):
            return warp((u * ca - v * sa, u * sa + v * ca))
    else:
        cx, cy = ang

        def to_xy(u, v, cx=cx, cy=cy):
            r = abs(v) + 1e-6
            return (cx + r * math.cos(u / 60.0 - math.pi / 2), cy + r * math.sin(u / 60.0 - math.pi / 2))

    R = 700
    for family in (0, 1):
        step_line, step_cut = (bv, bu) if family == 0 else (bu, bv)
        off_line, off_cut = (ov, ou) if family == 0 else (ou, ov)
        k_min, k_max = int(-R / step_line), int(R / step_line)
        if kind == 'polar' and family == 0:
            k_min = 1
        for k in range(k_min, k_max):
            line_rng = random.Random(hash((d, family, k)) & 0xFFFF)
            c = k * step_line + off_line + line_rng.uniform(-2.5, 2.5)
            # walk the line in block-sized pieces; some pieces are dropped (irregular blocks).
            t, t_end = (-R, R) if not (kind == 'polar' and family == 0) else (-math.pi * 60, math.pi * 60)
            if kind == 'polar' and family == 1:
                if abs(c) > math.pi * 60:
                    continue
                t = 0
            while t < t_end:
                t0, t1 = t, t + step_cut
                t = t1
                if line_rng.random() < drops[family]:
                    continue
                piece = []
                for s in range(int((t1 - t0) / 2.0) + 1):
                    tt = t0 + s * 2.0
                    xy = to_xy(tt, c) if family == 0 else to_xy(c, tt)
                    if not (-8 < xy[0] < W + 8 and -8 < xy[1] < H + 8) or district(xy) != d:
                        if len(piece) > 1:
                            streets.append(piece)
                        piece = []
                        continue
                    piece.append(xy)
                if len(piece) > 1:
                    streets.append(piece)

# merge consecutive pieces that touch, so each street is one subpath
merged = []
for s in streets:
    if merged and math.dist(merged[-1][-1], s[0]) < 0.01:
        merged[-1].extend(s[1:])
    else:
        merged.append(s)
streets = [s for s in merged if math.dist(s[0], s[-1]) > 14]


# --- route: comes in from the bottom by the N-S avenue, turns onto the E-W avenue, leaves right ------
def cut_at(poly, other):
    """Index of the point of poly closest to the polyline other."""
    return min(range(len(poly)), key=lambda i: nearest(other, poly[i])[0])


i_ns = cut_at(ave_ns, ave_ew)
i_ew = cut_at(ave_ew, ave_ns)
route = ave_ns[: i_ns + 1] + ave_ew[i_ew:]
route = [p for p in route if p[0] < W + 10]


def along(poly, frac):
    lengths = [0.0]
    for a, b in zip(poly, poly[1:]):
        lengths.append(lengths[-1] + math.dist(a, b))
    target = frac * lengths[-1]
    for i in range(1, len(poly)):
        if lengths[i] >= target:
            return poly[i]
    return poly[-1]


# Stops on a white background (the route does not run through them). The first two are done (filled, a white
# check), the third is open (a ring) and the last is the delivery still open (a ring with the check, not filled).
stop_points = [tuple(round(c, 1) for c in along(route, f)) for f in (0.12, 0.3, 0.47, 0.63)]
STOP_R, STOP_W = 10, 2.8
CHECK = ((-4.6, 0.3), (-1.4, 3.5), (4.8, -3.1))


def check(c):
    return fmt([(c[0] + x, c[1] + y) for x, y in CHECK])


banner = {
    'viewBox': f'0 0 {W} {H}',
    'water': water,
    'avenues': ''.join(fmt(simplify(a, 0.15)) for a in avenues),
    'streets': ''.join(fmt(simplify(s)) for s in streets),
    'route': fmt(simplify(route, 0.15)),
    'stopPoints': stop_points,
}
with open('banner.json', 'w') as f:
    json.dump(banner, f)


def accent_layer(accent):
    done, last = stop_points[:2], stop_points[3]
    white = ''.join(f'<circle cx="{x}" cy="{y}" r="{STOP_R}"/>' for x, y in stop_points)
    rings = ''.join(f'<circle cx="{x}" cy="{y}" r="{STOP_R - STOP_W / 2}"/>' for x, y in stop_points[2:])
    return f'''<path fill="none" stroke="{accent}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" d="{banner['route']}"/>
<g fill="#FFFFFF">{white}</g>
<g fill="{accent}">{''.join(f'<circle cx="{x}" cy="{y}" r="{STOP_R}"/>' for x, y in done)}</g>
<g fill="none" stroke-width="{STOP_W}" stroke-linecap="round" stroke-linejoin="round">
<g stroke="#FFFFFF">{''.join(f'<path d="{check(p)}"/>' for p in done)}</g>
<g stroke="{accent}">{rings}<path d="{check(last)}"/></g>
</g>'''


def svg(ink, accent, bg):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{banner['viewBox']}" style="background:{bg};width:100%;display:block">
<path fill="{ink}" fill-opacity="0.2" d="{banner['water']}"/>
<path fill="none" stroke="{ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" stroke-opacity="0.5" d="{banner['streets']}"/>
<path fill="none" stroke="{ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="{banner['avenues']}"/>
{accent_layer(accent)}
</svg>'''


with open('preview.html', 'w') as f:
    f.write(f'''<!doctype html><html><body style="margin:0;padding:16px;background:#888;font:12px sans-serif">
<div style="width:100%">{svg('#14213D', '#E07A2E', '#F4EFE6')}</div><br>
<div style="width:100%">{svg('#E8E4DA', '#F0A04B', '#14213D')}</div><br>
<div style="display:flex;gap:16px">
<div style="width:240px;padding:8px;background:#F4EFE6;-webkit-mask-image:linear-gradient(to right,black 75%,transparent)">{svg('#14213D', '#E07A2E', '#F4EFE6')}</div>
<div style="width:240px;padding:8px;background:#14213D;-webkit-mask-image:linear-gradient(to right,black 75%,transparent)">{svg('#E8E4DA', '#F0A04B', '#14213D')}</div>
</div></body></html>''')
print('streets', len(streets), 'bytes', sum(len(v) for v in banner.values()))

# Master for brand/logo/ (one ink colour + the route colour; water and streets are the ink with opacity).
with open('field-desk-banner.svg', 'w') as f:
    f.write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{banner['viewBox']}" role="img"><title>Field Desk</title>
<path fill="#14213D" fill-opacity="0.2" d="{banner['water']}"/>
<path fill="none" stroke="#14213D" stroke-opacity="0.5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="{banner['streets']}"/>
<path fill="none" stroke="#14213D" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="{banner['avenues']}"/>
{accent_layer('#A66800')}
</svg>
''')
