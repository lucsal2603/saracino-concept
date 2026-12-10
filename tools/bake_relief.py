"""Scolpisce il muro in gesso del sito (bassorilievi: nuvole, Milano, metro M5, San Siro, Dubai)
e salva una normal map: R,G = normale, B = altezza.  Uso: python3 tools/bake_relief.py"""
import numpy as np, math, random, sys
from PIL import Image, ImageDraw
from scipy import ndimage as nd

W, HH, S = 1024, 4096, 2          # texture finale 1024x4096, lavoro a 2x per bordi morbidi
H = np.zeros((HH * S, W * S), np.float32)
rng = random.Random(11)

def canvas():
    im = Image.new('L', (W * S, HH * S), 0); return im, ImageDraw.Draw(im)
def P(pts): return [(x * S, y * S) for x, y in pts]

def layer(draw_fn, base, depth, R):
    """forme piene con bordo arrotondato (profilo a quarto di cerchio largo R px)"""
    im, d = canvas(); draw_fn(d)
    a = np.asarray(im); m = a > 127
    if not m.any(): return
    ys, xs = np.where(m); y0, y1, x0, x1 = max(ys.min() - 4, 0), ys.max() + 5, max(xs.min() - 4, 0), xs.max() + 5
    mm = m[y0:y1, x0:x1]
    dist = nd.distance_transform_edt(mm)
    t = np.clip(dist / (R * S), 0, 1)
    h = base + depth * np.sqrt(1 - (1 - t) ** 2)
    sub = H[y0:y1, x0:x1]
    sub[mm] = np.maximum(sub[mm], h[mm])

def groove(draw_fn, depth, blur=1.2, add=False):
    im, d = canvas(); draw_fn(d)
    a = np.asarray(im).astype(np.float32) / 255
    ys, xs = np.where(a > 0.01)
    if not len(ys): return
    y0, y1, x0, x1 = max(ys.min() - 12, 0), ys.max() + 13, max(xs.min() - 12, 0), xs.max() + 13
    g = nd.gaussian_filter(a[y0:y1, x0:x1], blur * S)
    if add: H[y0:y1, x0:x1] += depth * g
    else: H[y0:y1, x0:x1] -= depth * g

def caps(circles, k=0.42, base=0.0, smooth=0):
    """volumi morbidi: unione di calotte sferiche; con smooth>0 si fondono senza pieghe (norma p)"""
    if not circles: return
    xs0 = int(max(min(c[0] - c[2] for c in circles) * S, 0)); xs1 = int(min(max(c[0] + c[2] for c in circles) * S + 1, W * S))
    ys0 = int(max(min(c[1] - c[2] for c in circles) * S, 0)); ys1 = int(min(max(c[1] + c[2] for c in circles) * S + 1, HH * S))
    if xs1 <= xs0 or ys1 <= ys0: return
    yy, xx = np.mgrid[ys0:ys1, xs0:xs1].astype(np.float32)
    acc = np.zeros(yy.shape, np.float32)
    for cx, cy, r in circles:
        cx, cy, r = cx * S, cy * S, r * S
        h = np.sqrt(np.maximum(r * r - (xx - cx) ** 2 - (yy - cy) ** 2, 0)) / S
        if smooth: acc += h ** smooth
        else: np.maximum(acc, h, out=acc)
    if smooth: acc = acc ** (1.0 / smooth)
    h = np.where(acc > 0, base + k * acc, 0).astype(np.float32)
    sub = H[ys0:ys1, xs0:xs1]; np.maximum(sub, h, out=sub)

def cloud(cx, cy, w, h, n=None, k=0.42, base=0.0, seed=None):
    r = random.Random(seed if seed is not None else rng.random())
    n = n or max(6, int(w / 22))
    cs = []
    for i in range(n):
        t = i / (n - 1) if n > 1 else .5
        x = cx - w / 2 + t * w + r.uniform(-w * .04, w * .04)
        env = math.sin(math.pi * (0.08 + 0.84 * t))
        rad = h * (0.35 + 0.65 * env) * r.uniform(0.75, 1.05)
        y = cy + h * 0.35 - rad * 0.85
        cs.append((x, y, rad))
    for i in range(n // 2):  # sbuffi in cima
        x = cx + r.uniform(-w * .32, w * .32); rad = h * r.uniform(.35, .6)
        cs.append((x, cy - h * r.uniform(.05, .35), rad))
    caps(cs, k, base, smooth=3)
    # base piatta che taglia la nuvola sotto (come nei bassorilievi barocchi)
    groove(lambda d: d.line(P([(cx - w * .52, cy + h * .38), (cx + w * .52, cy + h * .38)]), fill=255, width=int(3 * S)), 1.2, 1.5)

def bird(cx, cy, s, ang=0.0, flap=0.0, base=6):
    """rondine in volo: corpo, ali, coda biforcuta, piume incise"""
    ca, sa = math.cos(ang), math.sin(ang)
    T = lambda x, y: (cx + (x * ca - y * sa) * s, cy + (x * sa + y * ca) * s)
    up = 0.35 + flap
    wingL = [T(-0.1, -0.05), T(-0.55, -0.35 - up * .4), T(-1.05, -0.55 - up * .6), T(-1.25, -0.5 - up * .55), T(-0.8, -0.18), T(-0.25, 0.08)]
    wingR = [T(0.1, -0.05), T(0.45, -0.42 - up * .35), T(0.85, -0.72 - up * .55), T(1.05, -0.7 - up * .5), T(0.62, -0.25), T(0.2, 0.08)]
    body = [T(-0.62, 0.02), T(-0.3, -0.12), T(0.3, -0.1), T(0.55, 0.0), T(0.3, 0.14), T(-0.3, 0.14)]
    tail = [T(-0.55, 0.0), T(-1.05, 0.2), T(-0.95, 0.1), T(-1.1, 0.35), T(-0.6, 0.12)]
    layer(lambda d: [d.polygon(P(wingL), fill=255), d.polygon(P(wingR), fill=255)], base, 4 * s / 40, 6 * s / 40)
    layer(lambda d: d.polygon(P(tail), fill=255), base + 1, 3 * s / 40, 4 * s / 40)
    caps([(*T(0.0, 0.02), 0.24 * s), (*T(0.32, -0.0), 0.16 * s), (*T(-0.3, 0.03), 0.18 * s)], 0.5, base + 2)
    def feathers(d):
        for i in range(5):
            t = 0.25 + i * 0.17
            d.line(P([T(-0.15 - t * .2, -0.05), T(-0.25 - t * .95, -0.38 - up * .55 * t)]), fill=255, width=int(1.2 * S))
            d.line(P([T(0.15 + t * .15, -0.05), T(0.2 + t * .8, -0.45 - up * .5 * t)]), fill=255, width=int(1.2 * S))
    groove(feathers, 1.6 * s / 40, 0.6)

def rays(cx, cy, n, r0, r1, spread, depth=2.0, base=0.5, ang0=math.pi / 2):
    for i in range(n):
        a = ang0 - spread / 2 + spread * i / (n - 1)
        w = 0.035 if i % 2 else 0.02
        pts = [(cx + math.cos(a - w * .3) * r0, cy + math.sin(a - w * .3) * r0), (cx + math.cos(a - w) * r1, cy + math.sin(a - w) * r1),
               (cx + math.cos(a + w) * r1, cy + math.sin(a + w) * r1), (cx + math.cos(a + w * .3) * r0, cy + math.sin(a + w * .3) * r0)]
        layer(lambda d, pts=pts: d.polygon(P(pts), fill=255), base, depth, 3)

# ---------------- A. cielo: nuvole e raggi (heaven) ----------------
rays(512, -120, 15, 160, 760, 1.5, 1.4, 0.3)
cloud(190, 330, 380, 150, seed=1, k=0.5)
cloud(860, 200, 330, 130, seed=2, k=0.5)
cloud(780, 600, 420, 140, seed=3, k=0.45)
cloud(330, 700, 260, 90, seed=4, k=0.42)
cloud(560, 90, 220, 70, seed=5, k=0.4)
for (x, y, s, a, f) in [(420, 300, 78, -0.25, 0.1), (520, 400, 58, -0.15, -0.2), (610, 330, 44, -0.3, 0.2), (470, 520, 37, -0.1, 0.0), (90, 560, 51, 0.1, -0.1), (950, 420, 41, -0.4, 0.15)]:
    bird(x, y, s, a, f)

# ---------------- B. Milano: Duomo, Pirellone, torre Unicredit ----------------
def duomo(cx, by, w, h):
    x0, x1, top = cx - w / 2, cx + w / 2, by - h
    gable = [(x0, by), (x0, top + h * .42), (cx - w * .18, top + h * .2), (cx, top + h * .1), (cx + w * .18, top + h * .2), (x1, top + h * .42), (x1, by)]
    layer(lambda d: d.polygon(P(gable), fill=255), 4, 5, 6)
    # sei contrafforti con le guglie
    for i in range(6):
        bx = x0 + w * (0.02 + i * 0.192)
        btop = top + h * (0.30 if i in (2, 3) else 0.38)
        layer(lambda d, bx=bx, btop=btop: d.rectangle(P([(bx, btop), (bx + w * .045, by)]), fill=255), 8, 4, 3)
        sp = [(bx - 2, btop), (bx + w * .0225, btop - h * .28), (bx + w * .045 + 2, btop)]
        layer(lambda d, sp=sp: d.polygon(P(sp), fill=255), 9, 3, 2)
        caps([(bx + w * .0225, btop - h * .29, 5)], 0.8, 10)  # statuina in cima
    # guglie minori lungo il tetto
    for j in range(14):
        sx = x0 + w * (0.07 + j * 0.065); sy = top + h * (0.44 + 0.03 * math.sin(j))
        if abs(sx - cx) < w * .12: continue
        layer(lambda d, sx=sx, sy=sy: d.polygon(P([(sx - 3, sy + 8), (sx, sy - h * .14), (sx + 3, sy + 8)]), fill=255), 6, 2.5, 1.5)
    # guglia maggiore con la Madonnina
    layer(lambda d: d.polygon(P([(cx - 10, top + h * .12), (cx, top - h * .22), (cx + 10, top + h * .12)]), fill=255), 9, 3, 2)
    caps([(cx, top - h * .235, 7)], 0.9, 11)
    def windows(d):
        for i in range(5):
            wx = x0 + w * (0.09 + i * 0.192); wy0 = top + h * .55; wy1 = by - h * .08
            if i == 2: continue
            d.rectangle(P([(wx, wy0 + 14), (wx + w * .07, wy1)]), fill=255)
            d.pieslice(P([(wx, wy0), (wx + w * .07, wy0 + 28)]), 180, 360, fill=255)
        dx = cx - w * .07; d.rectangle(P([(dx, by - h * .26), (dx + w * .14, by)]), fill=255)
        d.pieslice(P([(dx, by - h * .32), (dx + w * .14, by - h * .2)]), 180, 360, fill=255)
        d.ellipse(P([(cx - 26, top + h * .33), (cx + 26, top + h * .33 + 52)]), outline=255, width=int(3 * S))
    groove(windows, 3.5, 1.0)

def tower_pirelli(x, by, w, h):
    pts = [(x, by), (x + w * .08, by - h), (x + w * .92, by - h), (x + w, by)]
    layer(lambda d: d.polygon(P(pts), fill=255), 3, 4, 5)
    groove(lambda d: [d.line(P([(x + w * t, by - h + 6), (x + w * t, by)]), fill=255, width=int(1.4 * S)) for t in (0.33, 0.5, 0.67)], 2.0, 0.6)
    groove(lambda d: [d.line(P([(x + 6, by - h + k * 14), (x + w - 6, by - h + k * 14)]), fill=255, width=int(1 * S)) for k in range(1, int(h / 14))], 0.8, 0.5)

def tower_unicredit(x, by, w, h):
    pts = [(x, by)] + [(x + w * (0.5 * t * t), by - h * t) for t in np.linspace(0, 1, 12)] + [(x + w * .62, by - h * .98), (x + w, by - h * .55), (x + w, by)]
    layer(lambda d: d.polygon(P(pts), fill=255), 3, 4, 5)
    layer(lambda d: d.polygon(P([(x + w * .55, by - h * .96), (x + w * .6, by - h * 1.38), (x + w * .66, by - h * .96)]), fill=255), 4, 2.5, 1.5)
    groove(lambda d: [d.line(P([(x + 4, by - h * (k / 18)), (x + w - 4, by - h * (k / 18))]), fill=255, width=int(1 * S)) for k in range(1, 17)], 0.8, 0.5)

layer(lambda d: d.rectangle(P([(0, 1470), (W, 1530)]), fill=255), 1, 1.5, 8)  # piazza
duomo(512, 1470, 420, 470)
tower_pirelli(810, 1470, 110, 560)
tower_unicredit(95, 1470, 120, 430)
for (x, y, s, a, f) in [(300, 880, 44, 0.2, 0.1), (690, 860, 37, -0.2, -0.1), (250, 980, 31, 0.1, 0.2), (930, 820, 34, -0.3, 0.0)]:
    bird(x, y, s, a, f)
cloud(170, 820, 260, 80, seed=7, k=0.4); cloud(930, 1000, 200, 70, seed=8, k=0.4)

# ---------------- C. il treno della M5 nel tunnel ----------------
for k in range(6):  # anelli del tunnel
    r = 520 - k * 30
    groove(lambda d, r=r: d.arc(P([(512 - r, 1900 - r), (512 + r, 1900 + r)]), 180, 360, fill=255, width=int(2 * S)), 1.2, 1.0, add=True)
def train(x0, y0, L, h):
    body = [(x0, y0 + h), (x0, y0 + 10), (x0 + 10, y0), (x0 + L - h * .9, y0), (x0 + L - h * .25, y0 + h * .2), (x0 + L, y0 + h * .55), (x0 + L, y0 + h)]
    layer(lambda d: d.polygon(P(body), fill=255), 6, 8, 10)
    layer(lambda d: d.rectangle(P([(x0 + 6, y0 + h * .62), (x0 + L - 8, y0 + h * .72)]), fill=255), 14, 2.5, 2)   # fascia lilla
    def openings(d):
        n = int((L - h) / 150)
        for i in range(n):
            wx = x0 + 30 + i * 150
            d.rounded_rectangle(P([(wx, y0 + h * .14), (wx + 96, y0 + h * .5)]), radius=8 * S, fill=255)
            dx = wx + 108; d.rectangle(P([(dx, y0 + h * .1), (dx + 3, y0 + h * .96)]), fill=255)
        d.polygon(P([(x0 + L - h * .85, y0 + h * .1), (x0 + L - h * .3, y0 + h * .25), (x0 + L - h * .12, y0 + h * .5), (x0 + L - h * .85, y0 + h * .5)]), fill=255)
    groove(openings, 6, 1.0)
    for i in range(int(L / 260)):  # carrelli
        bx = x0 + 70 + i * 260
        caps([(bx, y0 + h + 14, 22), (bx + 60, y0 + h + 14, 22)], 0.5, 3)
    groove(lambda d: [d.line(P([(x0 - 40 - k * 30, y0 + h * (0.2 + 0.12 * k)), (x0 - 360 - k * 90, y0 + h * (0.2 + 0.12 * k))]), fill=255, width=int(3 * S)) for k in range(6)], 2.0, 1.0, add=True)
layer(lambda d: d.rectangle(P([(0, 2080), (W, 2100)]), fill=255), 2, 2, 4)  # binario
train(300, 1830, 760, 210)
cloud(150, 2230, 300, 70, seed=9, k=0.35)

# ---------------- D. San Siro ----------------
def stadium(by):
    layer(lambda d: d.rectangle(P([(40, by - 360), (W - 40, by - 320)]), fill=255), 8, 4, 4)   # travi di copertura
    layer(lambda d: d.polygon(P([(60, by), (100, by - 300), (W - 100, by - 300), (W - 60, by)]), fill=255), 2, 3, 12)  # gradinate
    groove(lambda d: [d.line(P([(80 + k * 4, by - 30 * k), (W - 80 - k * 4, by - 30 * k)]), fill=255, width=int(1.5 * S)) for k in range(1, 10)], 1.5, 0.6)
    for tx in (70, 330, 600, 860):
        layer(lambda d, tx=tx: d.rectangle(P([(tx, by - 330), (tx + 95, by)]), fill=255), 6, 8, 14)
        groove(lambda d, tx=tx: [d.line(P([(tx, by - 330 + k * 46), (tx + 95, by - 330 + k * 46 + 30)]), fill=255, width=int(3 * S)) for k in range(8)], 4, 0.9)
ball = (512, 2350, 70)
stadium(2830)
caps([ball], 0.6, 6)
groove(lambda d: [d.polygon(P([(ball[0] + math.cos(a) * 24, ball[1] + math.sin(a) * 24) for a in np.linspace(0, 2 * math.pi, 6)[:-1] + .3]), outline=255, width=int(2 * S))], 3, 0.6)
for i in range(16):
    a = rng.uniform(0, 2 * math.pi); r = rng.uniform(110, 260); x, y = 512 + math.cos(a) * r * 1.6, 2330 + math.sin(a) * r * 0.55
    s = rng.uniform(6, 12)
    layer(lambda d, x=x, y=y, s=s: d.polygon(P([(x + math.cos(k * math.pi / 5 - math.pi / 2) * (s if k % 2 == 0 else s * .45), y + math.sin(k * math.pi / 5 - math.pi / 2) * (s if k % 2 == 0 else s * .45)) for k in range(10)]), fill=255), 3, 2, 2)

# ---------------- E. Dubai: Burj Khalifa, Museum of the Future, palme, dune ----------------
layer(lambda d: d.ellipse(P([(212, 2940), (812, 3540)]), fill=255), 0.5, 3, 30)   # sole basso, rilievo appena accennato
rays(512, 3240, 21, 320, 520, math.pi * 1.1, 1.0, 0.3, ang0=-math.pi / 2)
def burj(cx, by, h):
    steps = [(1.0, 0.0), (0.82, 0.18), (0.66, 0.33), (0.52, 0.46), (0.4, 0.58), (0.3, 0.68), (0.21, 0.77), (0.14, 0.85), (0.08, 0.91)]
    for k, (wf, y0) in enumerate(steps):
        w = 120 * wf; y1 = by - h * y0; y2 = by - h * (steps[k + 1][1] if k + 1 < len(steps) else 0.97)
        off = (-1) ** k * w * 0.12
        layer(lambda d, w=w, y1=y1, y2=y2, off=off: d.rectangle(P([(cx - w / 2 + off, y2), (cx + w / 2 + off, y1)]), fill=255), 8 + k * 0.8, 6, 5)
    layer(lambda d: d.polygon(P([(cx - 4, by - h * .96), (cx, by - h * 1.12), (cx + 4, by - h * .96)]), fill=255), 10, 2, 1)
    groove(lambda d: [d.line(P([(cx + dx, by - h * .9), (cx + dx, by)]), fill=255, width=int(1.2 * S)) for dx in (-26, 0, 26)], 1.5, 0.5)
burj(512, 3620, 640)
def museum(cx, cy, rx, ry):
    layer(lambda d: d.ellipse(P([(cx - rx, cy - ry), (cx + rx, cy + ry)]), fill=255), 4, 10, 26)
    groove(lambda d: d.ellipse(P([(cx - rx * .55, cy - ry * .42), (cx + rx * .55, cy + ry * .42)]), fill=255), 16, 3)
    r2 = random.Random(5)
    def calli(d):  # tratti curvi che ricordano la calligrafia della facciata
        for i in range(30):
            a = r2.uniform(0, 2 * math.pi); rr = r2.uniform(.62, .92)
            x, y = cx + math.cos(a) * rx * rr, cy + math.sin(a) * ry * rr
            pts = [(x + math.cos(a + t) * 14 * t, y + math.sin(a * 2 + t * 3) * 8) for t in np.linspace(0, 1.4, 6)]
            d.line(P(pts), fill=255, width=int(2 * S))
    groove(calli, 2.5, 0.6)
museum(200, 3420, 140, 100)
def palm(x, by, h, lean):
    trunk = [(x - 9, by), (x + lean - 4, by - h), (x + lean + 4, by - h), (x + 9, by)]
    layer(lambda d: d.polygon(P(trunk), fill=255), 4, 4, 5)
    groove(lambda d: [d.line(P([(x + lean * k / 12 - 9, by - h * k / 12), (x + lean * k / 12 + 9, by - h * k / 12 - 4)]), fill=255, width=int(1.2 * S)) for k in range(1, 12)], 1.2, 0.4)
    tx, ty = x + lean, by - h
    for a in np.linspace(-math.pi * 0.95, -0.05, 7):
        pts = []
        for t in np.linspace(0, 1, 9):
            r = 110 * t; px, py = tx + math.cos(a) * r, ty + math.sin(a) * r + 70 * t * t
            pts.append((px, py))
        layer(lambda d, pts=pts: d.line(P(pts), fill=255, width=int(14 * S)), 6, 4, 5)
        groove(lambda d, pts=pts: d.line(P(pts), fill=255, width=int(1.5 * S)), 2, 0.4)
palm(820, 3640, 300, 40); palm(930, 3660, 230, -30); palm(90, 3680, 200, 25)
for k, (y, amp) in enumerate([(3600, 26), (3660, 34), (3730, 28)]):
    pts = [(x, y + amp * math.sin(x / 140 + k * 1.7) + 12 * math.sin(x / 47 + k)) for x in range(0, W + 20, 16)] + [(W, HH), (0, HH)]
    layer(lambda d, pts=pts: d.polygon(P(pts), fill=255), 2 + k * 2.5, 4, 18)

# ---------------- F. di nuovo il cielo ----------------
cloud(260, 3880, 420, 120, seed=12, k=0.45, base=8)
cloud(780, 3950, 460, 140, seed=13, k=0.45, base=8)
cloud(520, 4080, 520, 120, seed=14, k=0.4, base=8)
for (x, y, s, a, f) in [(430, 3800, 51, -0.5, 0.2), (560, 3760, 37, -0.6, -0.1), (650, 3830, 31, -0.4, 0.1)]:
    bird(x, y, s, a, f)

# ---------------- normal map ----------------
Hs = H.reshape(HH, S, W, S).mean(axis=(1, 3))
Hs = nd.gaussian_filter(Hs, 0.7)
gy, gx = np.gradient(Hs)
k = 1.0
nx, ny, nz = -gx * k, gy * k, np.ones_like(Hs)     # y della texture verso il basso: inverto per avere y in su
n = np.sqrt(nx * nx + ny * ny + nz * nz)
nx, ny = nx / n, ny / n
hmax = max(Hs.max(), 1e-3)
out = np.stack([(nx * .5 + .5) * 255, (ny * .5 + .5) * 255, np.clip(Hs / hmax, 0, 1) * 255], -1).round().astype(np.uint8)
Image.fromarray(out, 'RGB').save(sys.argv[1] if len(sys.argv) > 1 else 'media/relief.png', optimize=True)
# anteprima illuminata
L = np.array([-0.45, 0.55, 0.7]); L /= np.linalg.norm(L)
nz2 = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1))
sh = np.clip(0.62 + 0.55 * (nx * L[0] + ny * L[1] + nz2 * L[2] - L[2]), 0, 1)
ao = np.clip(1 - 0.012 * (nd.gaussian_filter(Hs, 8) - Hs), 0.6, 1)
prev = (np.stack([sh * ao * 233, sh * ao * 231, sh * ao * 227], -1)).clip(0, 255).astype(np.uint8)
Image.fromarray(prev).resize((512, 2048), Image.LANCZOS).save('/tmp/claude-0/s/898180460979/scratchpad/relief-prev.png')
print('hmax', hmax)
