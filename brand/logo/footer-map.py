"""Field Desk footer map: a dense city seen from above. Highways and avenues are drawn by hand (smooth curves);
the streets grow from them like a real city: each street walks, bends a little (or keeps the grid of its district),
branches at the corners and stops when it reaches another street, the water or a park. Writes city.json, preview.html and the
master field-desk-footer.svg; copy the paths into FieldDeskFooter (apps/web/src/components/field-desk-footer.tsx)."""

import json
import math
import random
import sys

W, H = 1600, 220
SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 3
rng = random.Random(SEED)


def catmull(points, step=2.0):
    pts = [points[0]] + points + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        n = max(2, int(math.dist(p1, p2) / step))
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(
                0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                       + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)
                for j in range(2)))
    out.append(points[-1])
    return out


def fmt(poly):
    return 'M' + ' '.join(f'{x:.1f} {y:.1f}' for x, y in poly)


def simplify(poly, tol=0.3):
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


def offset(poly, d):
    out = []
    for i, p in enumerate(poly):
        a, b = poly[max(0, i - 1)], poly[min(len(poly) - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1
        dd = d(p) if callable(d) else d
        out.append((p[0] - dy / L * dd, p[1] + dx / L * dd))
    return out


def blob(cx, cy, rx, ry, wobble, n=48, seed=0):
    r = random.Random(seed)
    phases = [r.uniform(0, 6.28) for _ in range(4)]
    pts = []
    for k in range(n):
        t = 2 * math.pi * k / n
        f = 1 + wobble * (0.5 * math.sin(2 * t + phases[0]) + 0.3 * math.sin(3 * t + phases[1])
                          + 0.2 * math.sin(5 * t + phases[2]))
        pts.append((cx + rx * f * math.cos(t), cy + ry * f * math.sin(t)))
    return pts


def inside(poly, p):
    x, y = p
    c = False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


# --- water -----------------------------------------------------------------------------------------------
river = catmull([(-40, 150), (60, 168), (170, 172), (270, 150), (360, 104), (430, 58), (500, 24), (600, -10),
                 (700, -60)], 2.0)


def river_half(p):
    return 19 + 4 * math.sin(p[0] / 53.0)


bank_a = offset(river, river_half)
bank_b = offset(river, lambda p: -river_half(p))
river_poly = bank_a + bank_b[::-1]
lake = blob(1420, 200, 120, 62, 0.35, 64, seed=11)
lake2 = blob(1555, 70, 38, 26, 0.3, 40, seed=5)
waters = [river_poly, lake, lake2]

# --- parks -----------------------------------------------------------------------------------------------
parks = [blob(760, 40, 34, 20, 0.25, 32, 1), blob(1180, 168, 40, 26, 0.3, 32, 2), blob(120, 40, 26, 16, 0.2, 32, 3),
         blob(940, 205, 30, 16, 0.25, 32, 4), blob(590, 150, 22, 14, 0.2, 32, 6)]
prng = random.Random(42)
for _ in range(60):
    c = (prng.uniform(0, W), prng.uniform(10, H))
    if not any(inside(w, c) for w in waters):
        parks.append(blob(c[0], c[1], prng.uniform(4, 9), prng.uniform(3, 6), 0.15, 16, prng.randrange(999)))
parks.append(blob(1080, 60, 35, 23, 0.08, 40, 7))

# --- road hierarchy (drawn by hand) ----------------------------------------------------------------------
highways = [
    catmull([(-20, 92), (140, 84), (300, 96), (430, 110), (560, 96), (720, 86), (880, 98), (1040, 112), (1200, 96),
             (1320, 84), (1620, 92)]),
    catmull([(960, 240), (990, 170), (1000, 110), (985, 50), (1010, -20)]),
    catmull([(1250, 240), (1270, 170), (1300, 120), (1360, 70), (1460, 30), (1620, 18)]),
]
avenues = [
    offset(river[20:300], lambda p: river_half(p) + 8),
    catmull([(200, 240), (250, 170), (330, 120), (420, 40), (470, -20)]),
    catmull([(-20, 30), (90, 22), (200, 36), (300, 30), (370, 40)]),
    catmull([(520, 240), (560, 160), (600, 96), (650, 40), (700, -20)]),
    catmull([(640, 240), (700, 190), (800, 150), (920, 140), (1060, 150), (1180, 140)]),
    catmull([(760, -20), (800, 60), (840, 120), (860, 240)]),
    catmull([(1010, 40), (1120, 30), (1240, 44), (1330, 40), (1420, -20)]),
    catmull([(1100, 240), (1120, 180), (1160, 130), (1210, 96), (1260, 40), (1290, -20)]),
    catmull([(1480, 140), (1510, 100), (1560, 60), (1620, 48)]),
    catmull([(-20, 200), (40, 190), (120, 210), (160, 240)]),
]
rail = catmull([(-20, 120), (120, 112), (260, 126), (330, 140), (420, 176), (500, 240)])


# --- spatial hash of everything drawn so far -------------------------------------------------------------
CELL = 4.0
grid = {}


def key(p):
    return int(p[0] // CELL), int(p[1] // CELL)


def add(poly, sid):
    for a, b in zip(poly, poly[1:]):
        n = max(1, int(math.dist(a, b) / 2))
        for k in range(n + 1):
            p = (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)
            grid.setdefault(key(p), []).append((p, sid))


def near(p, r, sid=None, skip_recent=None):
    """Closest drawn point within r that does not belong to street sid (or its last points)."""
    best = None
    cx, cy = key(p)
    k = int(r // CELL) + 1
    for i in range(cx - k, cx + k + 1):
        for j in range(cy - k, cy + k + 1):
            for q, s in grid.get((i, j), ()):
                if s == sid:
                    continue
                d = math.dist(p, q)
                if d < r and (best is None or d < best[0]):
                    best = (d, q)
    return best


for i, poly in enumerate(highways + avenues):
    add(poly, f'major{i}')


def blocked(p):
    if not (-6 < p[0] < W + 6 and -6 < p[1] < H + 6):
        return True
    return any(inside(w, p) for w in waters) or any(inside(pk, p) for pk in parks)


# Inflated water for the margin: a point is too close to the water if any of the probes is in it.
def near_water(p, m=3.0):
    return any(blocked_w((p[0] + dx, p[1] + dy)) for dx, dy in ((m, 0), (-m, 0), (0, m), (0, -m)))


def blocked_w(p):
    return any(inside(w, p) for w in waters)


# --- districts: grid angle, how much a street wanders, block length --------------------------------------
DISTRICTS = [
    # centre, grid angle (deg) or None for organic, wander, block, spacing
    ((80, 60), -8, 0.02, 15, 11),
    ((240, 210), 30, 0.03, 14, 10),
    ((300, 40), None, 0.08, 14, 9),
    ((520, 170), -20, 0.03, 16, 11),
    ((660, 60), None, 0.07, 15, 9),
    ((820, 200), 12, 0.02, 13, 10),
    ((900, 40), None, 0.09, 13, 8),
    ((1120, 110), -35, 0.03, 14, 10),
    ((1240, 30), None, 0.08, 14, 9),
    ((1420, 90), 18, 0.03, 13, 10),
    ((1560, 170), None, 0.08, 14, 9),
]


def district(p):
    return min(DISTRICTS, key=lambda d: (d[0][0] - p[0]) ** 2 + ((d[0][1] - p[1]) * 1.6) ** 2)


def wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


streets = []
secondary = []
queue = []


def seed_along(poly, every, both=True):
    acc = 0.0
    for i in range(1, len(poly) - 1):
        acc += math.dist(poly[i - 1], poly[i])
        if acc < every:
            continue
        acc = rng.uniform(-every * 0.3, every * 0.2)
        a, b = poly[i - 1], poly[i + 1]
        h = math.atan2(b[1] - a[1], b[0] - a[0])
        for side in ((1, -1) if both else (rng.choice((1, -1)),)):
            queue.append((poly[i], h + side * math.pi / 2))


for poly in highways:
    seed_along(poly, 26)
for poly in avenues:
    seed_along(poly, 20)

STEP = 2.0
sid_counter = 0
MAX_STREETS = 4200
while queue and len(streets) < MAX_STREETS:
    idx = rng.randrange(min(len(queue), 30))  # roughly breadth-first, a little shuffled
    start, heading = queue.pop(idx)
    dist_ = district(start)
    _, ang, wander, block, spacing = dist_
    if ang is not None:
        # snap the heading to the district grid
        g = math.radians(ang)
        heading = g + round((heading - g) / (math.pi / 2)) * (math.pi / 2) + rng.gauss(0, 0.04)
    first = (start[0] + math.cos(heading) * spacing * 0.9, start[1] + math.sin(heading) * spacing * 0.9)
    if blocked(first) or near_water(first) or near(first, spacing * 0.75):
        continue
    sid_counter += 1
    sid = f's{sid_counter}'
    pts = [start]
    p = start
    travelled = 0.0
    next_branch = block * rng.uniform(0.8, 1.3)
    max_len = rng.uniform(40, 220)
    joined = False
    while travelled < max_len:
        d = district(p)
        _, ang, wander, block, spacing = d
        if ang is not None:
            g = math.radians(ang)
            target = g + round((heading - g) / (math.pi / 2)) * (math.pi / 2)
            heading += 0.15 * wrap(target - heading) + rng.gauss(0, wander)
        else:
            heading += rng.gauss(0, wander)
        q = (p[0] + math.cos(heading) * STEP, p[1] + math.sin(heading) * STEP)
        if blocked(q) or near_water(q, 2.5):
            break
        hit = near(q, 2.6, sid) if travelled > 3 else None
        if hit:
            pts.append(hit[1])
            joined = True
            break
        pts.append(q)
        p = q
        travelled += STEP
        if travelled >= next_branch:
            next_branch += block * rng.uniform(0.8, 1.3)
            for side in (1, -1):
                if rng.random() < 0.55:
                    queue.append((p, heading + side * math.pi / 2 + rng.gauss(0, wander)))
    if len(pts) > 2 and (joined or travelled > 8):
        (secondary if travelled > 60 else streets).append(pts)
        add(pts, sid)

# --- route: comes in from the left on the highway, turns down the N-S highway to the delivery -------------
h0, h1 = highways[0], highways[1]
i0 = min(range(len(h0)), key=lambda i: min(math.dist(h0[i], q) for q in h1))
j1 = min(range(len(h1)), key=lambda j: math.dist(h1[j], h0[i0]))
route = h0[: i0 + 1] + [q for q in h1[: j1 + 1][::-1] if q[1] < 176]
lengths = [0.0]
for a, b in zip(route, route[1:]):
    lengths.append(lengths[-1] + math.dist(a, b))


def along(frac):
    t = frac * lengths[-1]
    return next(route[i] for i in range(len(route)) if lengths[i] >= t)


stops = [tuple(round(c, 1) for c in along(f)) for f in (0.28, 0.5, 0.72)]
delivery = tuple(round(c, 1) for c in route[-1])

city = {
    'viewBox': f'0 0 {W} {H}',
    'water': ''.join(fmt(simplify(w)) + 'Z' for w in waters),
    'parks': ''.join(fmt(simplify(p)) + 'Z' for p in parks),
    'rail': fmt(simplify(rail)),
    'streets': ''.join(fmt(simplify(s)) for s in streets),
    'secondary': ''.join(fmt(simplify(s)) for s in secondary),
    'avenues': ''.join(fmt(simplify(a, 0.15)) for a in avenues),
    'highways': ''.join(fmt(simplify(h, 0.15)) for h in highways),
    'route': fmt(simplify(route, 0.15)),
    'stops': stops,
    'delivery': delivery,
}
json.dump(city, open('city.json', 'w'))

CHECK = ((-4.6, 0.3), (-1.4, 3.5), (4.8, -3.1))


def svg(ink, accent, bg):
    x, y = delivery
    big = fmt([(x + 1.9 * a, y + 1.9 * b) for a, b in CHECK])
    small = ''.join(fmt([(a + u, b + v) for u, v in CHECK]) for a, b in stops)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" style="background:{bg};width:100%;display:block" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path fill="{ink}" fill-opacity="0.12" d="{city['parks']}"/>
<path fill="{ink}" fill-opacity="0.45" d="{city['water']}"/>
<path stroke="{ink}" stroke-width="1" d="{city['streets']}"/>
<path stroke="{ink}" stroke-width="1.6" d="{city['secondary']}"/>
<path stroke="{ink}" stroke-opacity="0.6" stroke-width="0.9" d="{city['rail']}"/>
<path stroke="{ink}" stroke-width="2.6" d="{city['avenues']}"/>
<path stroke="{ink}" stroke-width="4.4" d="{city['highways']}"/>
<path stroke="{accent}" stroke-width="4.4" d="{city['route']}"/>
<g fill="#fff">{''.join(f'<circle cx="{a}" cy="{b}" r="10"/>' for a, b in stops)}<circle cx="{x}" cy="{y}" r="23"/></g>
<g fill="{accent}">{''.join(f'<circle cx="{a}" cy="{b}" r="10"/>' for a, b in stops)}<circle cx="{x}" cy="{y}" r="19"/></g>
<path stroke="#fff" stroke-width="2.8" d="{small}"/><path stroke="#fff" stroke-width="4.6" d="{big}"/>
</svg>'''


fade = '-webkit-mask-image:linear-gradient(to bottom,transparent,black 45%)'
with open('preview.html', 'w') as f:
    f.write(f'''<!doctype html><html><body style="margin:0;padding:16px;background:#888">
<div style="{fade}">{svg('#14213D', '#E07A2E', '#F4EFE6')}</div><br>
<div style="{fade}">{svg('#E8E4DA', '#F0A04B', '#14213D')}</div><br>
<div style="width:1600px">{svg('#14213D', '#E07A2E', '#FFFFFF')}</div></body></html>''')
# Master for brand/logo/: the ink and the route colour, transparent background.
with open('field-desk-footer.svg', 'w') as f:
    f.write(svg('#14213D', '#A66800', 'transparent').replace(' style="background:transparent;width:100%;display:block"', ' role="img"', 1).replace('stroke-linejoin="round">', 'stroke-linejoin="round"><title>Field Desk</title>', 1))
print('streets', len(streets), 'secondary', len(secondary), 'bytes', sum(len(str(v)) for v in city.values()))
