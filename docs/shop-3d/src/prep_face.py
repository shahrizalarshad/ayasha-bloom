# Builds a de-rolled, masked, colour-extended face texture from a photo. Output: <name>-face.png + <name>-face.json
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
U = '/root/.claude/uploads/9ec7e8aa-150a-5d5b-969f-9c9a0fd8bac4/'
OUT = '/tmp/claude-0/-home-user/9ec7e8aa-150a-5d5b-969f-9c9a0fd8bac4/scratchpad/shop/assets/people/'
CFG = {
  'shah': dict(src='36be45ac-image.jpg', eyeR=(152, 165.3), eyeL=(221, 166.8), ipd=.064, gain=1.0, sat=1.1, bd=.3, delight=.1, hair=True, hairBrowCut=[((162,148),(173,150)),((203,149),(222,145.5),(240,150))], brows=[((135,151),(155,146.5),(173,150)),((203,149),(222,145.5),(245,150.5))],
    poly=[(117,173),(121,161),(131,155.5),(145,152),(158,148),(165,136),(170,119),(178,105),(190,99),(205,98),(222,102),(236,111),(246,126),(252,146),(254,165),(255,190),(252,215),(245,238),(232,258),(215,274),(198,281),(180,281),(160,274),(144,258),(131,238),(122,215),(118,193)]),
  'aisyah': dict(src='2ab720c1-image.jpg', eyeR=(213, 327), eyeL=(279, 335), ipd=.061, gain=1.13, sat=1.04, bd=.3, delight=.6, smooth=.45, smoothR=6, mouth=((207,390),(240,396),(271,397)), matte=[(297,352,17),(289,373,13),(277,399,12)], brows=[((195,312),(210,305.5),(226,310)),((262,315),(282,312),(298,321))],
    poly=[(187,312),(193,305),(203,297),(217,285),(232,275),(250,270),(268,272),(281,282),(291,296),(299,313),(304,330),(306,355),(304,380),(296,402),(283,420),(266,432),(248,438),(230,438),(214,430),(202,416),(190,396),(180,372),(175,350),(176,330),(182,312)]),
}
DELIGHT = .15
EDGE = .85
RES = 4000.0; X0, X1, Y0, Y1 = -.105, .105, -.150, .110
W, H = int(round((X1 - X0) * RES)), int(round((Y1 - Y0) * RES))
def gauss(a, sigma):
    # separable gaussian blur on a float array (H,W) or (H,W,C) via FFT
    a = np.asarray(a, dtype=np.float64); sq = a.ndim == 2
    if sq: a = a[..., None]
    pad = int(3 * sigma) + 1
    ap = np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode='edge')
    fy = np.fft.fftfreq(ap.shape[0])[:, None]; fx = np.fft.fftfreq(ap.shape[1])[None, :]
    k = np.exp(-2 * (math.pi ** 2) * (sigma ** 2) * (fx ** 2 + fy ** 2))
    out = np.empty_like(ap)
    for c in range(ap.shape[2]): out[..., c] = np.real(np.fft.ifft2(np.fft.fft2(ap[..., c]) * k))
    out = out[pad:-pad, pad:-pad]
    return out[..., 0] if sq else out
def build(name):
    c = CFG[name]; im = Image.open(U + c['src']).convert('RGB')
    pR, pL = np.array(c['eyeR'], float), np.array(c['eyeL'], float)
    d = pL - pR; L = np.hypot(*d); e = d / L; n = np.array([e[1], -e[0]]); mpp = c['ipd'] / L; cen = (pR + pL) / 2
    k = 1 / (mpp * RES)
    data = (e[0] * k, -n[0] * k, cen[0] + X0 / mpp * e[0] + Y1 / mpp * n[0],
            e[1] * k, -n[1] * k, cen[1] + X0 / mpp * e[1] + Y1 / mpp * n[1])
    face = im.transform((W, H), Image.AFFINE, data, resample=Image.BICUBIC)
    if c.get('hair'):
        P0 = np.asarray(face.filter(ImageFilter.UnsharpMask(radius=4, percent=70, threshold=2))).astype(np.float64) / 255; l0 = P0 @ np.array([.3, .59, .11])
        yy_, xx_ = np.mgrid[0:H, 0:W]; xm = X0 + xx_ / RES; ym = Y1 - yy_ / RES
        toC0 = lambda p: ((((np.array(p, float) - cen) @ e) * mpp - X0) * RES, (Y1 - ((np.array(p, float) - cen) @ n) * mpp) * RES)
        px0 = mpp * RES; ex = np.zeros((H, W))
        for ep in (c['eyeR'], c['eyeL']): cx_, cy_ = toC0(ep); ex = np.maximum(ex, np.exp(-(((xx_ - cx_) / (10 * px0)) ** 2 + ((yy_ - cy_) / (5.5 * px0)) ** 2)))
        for seg in c.get('hairBrowCut', []):
            for a_, b_ in zip(seg[:-1], seg[1:]):
                ax, ay = toC0(a_); bx, by = toC0(b_); dx, dy = bx - ax, by - ay; t = np.clip(((xx_ - ax) * dx + (yy_ - ay) * dy) / (dx * dx + dy * dy), 0, 1)
                ex = np.maximum(ex, np.exp(-(((xx_ - ax - t * dx) ** 2 + (yy_ - ay - t * dy) ** 2) / (4.5 * px0) ** 2)))
        zone = (ex < .35) & ~((ym < -.012) & (np.abs(xm) < .05)) & (ym > -.03)
        al = np.clip((.50 - l0) / .10, 0, 1) * zone; al = np.maximum(gauss(al, 2.0), np.clip((gauss(al, 7.0) - .55) / .2, 0, 1) * zone * (l0 < .7)); hm = (P0 * (al > .8)[..., None]).sum((0, 1)) / max(1, (al > .8).sum())
        rgb = P0 * al[..., None] + hm * (1 - al[..., None]); rgb = np.clip(rgb * 1.25 + .012, 0, 1)
        Image.fromarray(np.dstack([(rgb * 255 + .5).astype(np.uint8), (np.clip(al, 0, 1) * 255).astype(np.uint8)]), 'RGBA').save(OUT + name + '-hair.png')
    face = face.filter(ImageFilter.UnsharpMask(radius=3, percent=60, threshold=2))
    A = np.asarray(face).astype(np.float64) / 255
    toC = lambda p: ((((np.array(p, float) - cen) @ e) * mpp - X0) * RES, (Y1 - ((np.array(p, float) - cen) @ n) * mpp) * RES)
    pts = [toC(p) for p in c['poly']]
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon(pts, fill=255)
    hard = np.asarray(m).astype(np.float64) / 255
    feather = 9.0
    # erode a little then feather, so the soft edge stays inside the polygon
    soft = np.clip((gauss(hard, feather) - .5) * 2, 0, 1); soft = gauss(soft, feather * .6)
    # partial de-lighting: divide out the low-frequency illumination of the photo
    lum0 = A @ np.array([.3, .59, .11]); B = gauss(lum0 * soft, 80) / np.maximum(gauss(soft, 80), 1e-4); Lm = (lum0 * soft).sum() / soft.sum()
    gain = np.clip((Lm / np.maximum(B, 1e-3)) ** c.get('delight', DELIGHT), .75, 1.35); A = np.clip(A * gain[..., None], 0, 1)
    # near the outline, pull the hue back to the skin tone (pink cast from the tudung, hair shadow) but keep the shading
    lumA = A @ np.array([.3, .59, .11]); sel0 = soft > .9; lo0, hi0 = np.percentile(lumA[sel0], [30, 78]); sk0 = sel0 & (lumA >= lo0) & (lumA <= hi0); mean0 = A[sk0].mean(0); Lm0 = mean0 @ np.array([.3, .59, .11])
    yy0, xx0 = np.mgrid[0:H, 0:W]
    def blob(pts_, sig):
        mk = np.zeros((H, W))
        for a_, b_ in zip(pts_[:-1], pts_[1:]):
            ax, ay = toC(a_); bx, by = toC(b_); dx, dy = bx - ax, by - ay; t = np.clip(((xx0 - ax) * dx + (yy0 - ay) * dy) / (dx * dx + dy * dy), 0, 1)
            mk = np.maximum(mk, np.exp(-(((xx0 - ax - t * dx) ** 2 + (yy0 - ay - t * dy) ** 2) / (sig * sig))))
        return mk
    px = mpp * RES; brow = np.zeros((H, W))
    for seg in c.get('brows', []): brow = np.maximum(brow, blob(seg, 3.2 * px))
    eyes = np.maximum(blob((c['eyeR'], c['eyeR']), 15 * px) if False else np.exp(-(((xx0 - toC(c['eyeR'])[0]) ** 2 + (yy0 - toC(c['eyeR'])[1]) ** 2) / (15 * px) ** 2)), np.exp(-(((xx0 - toC(c['eyeL'])[0]) ** 2 + (yy0 - toC(c['eyeL'])[1]) ** 2) / (15 * px) ** 2)))
    feat = np.clip(brow + eyes + (blob(c['mouth'], 9 * px) if c.get('mouth') else 0), 0, 1)
    # tame specular hot spots (nose tip, cheeks) and smooth the skin a little, away from eyes and brows
    hp = lumA / np.maximum(gauss(lumA, 12 * px), 1e-3); f = np.where(hp > 1.07, (1.07 + (hp - 1.07) * .3) / hp, 1); f = 1 - (1 - f) * (1 - feat); A = A * f[..., None]
    for (mx, my, mr) in c.get('matte', []):
        cx_, cy_ = toC((mx, my)); wgt = np.exp(-(((xx0 - cx_) ** 2 + (yy0 - cy_) ** 2) / (mr * px) ** 2)); l_ = A @ np.array([.3, .59, .11]); tgt = Lm0 * 1.06
        k_ = np.where(l_ > tgt, (tgt + (l_ - tgt) * .3) / np.maximum(l_, 1e-3), 1); k_ = 1 - (1 - k_) * wgt; pk = A.max(2, keepdims=True); A = A * k_[..., None]; A = A + (mean0 * (l_ * k_ / Lm0)[..., None] - A) * (wgt * 0)[..., None]
    sm = gauss(A, c.get('smoothR', 5)); A = A + (sm - A) * (c.get('smooth', .38) * (1 - feat))[..., None]
    # define the brows
    lumA = A @ np.array([.3, .59, .11]); dark = np.clip((Lm0 - lumA) / Lm0 * 3.0, 0, 1); A = A * (1 - c.get('bd', 0) * brow * (.45 + .55 * dark))[..., None]
    inner = gauss(hard, 34); edgeW = np.clip((1 - inner) * 2.3, 0, 1) * EDGE * (1 - np.clip(brow * 1.6, 0, 1))
    tint = mean0[None, None, :] * np.clip(lumA / Lm0, .82, 1.12)[..., None]
    A = A * (1 - edgeW[..., None]) + tint * edgeW[..., None]
    # colour extension: normalised blurs at growing radii
    ext = np.zeros_like(A); cov = np.zeros((H, W))
    for s in (10, 22, 45):
        num = gauss(A * soft[..., None], s); den = gauss(soft, s)
        w = np.clip(den / .12, 0, 1) * (1 - cov)
        ext += (num / np.maximum(den, 1e-6)[..., None]) * w[..., None]; cov += w
    lum = A @ np.array([.3, .59, .11]); sel = soft > .9; lo, hi = np.percentile(lum[sel], [42, 90]); sk = sel & (lum >= lo) & (lum <= hi)
    mean = A[sk].mean(0)
    ext += mean * (1 - cov)[..., None]
    ext = mean + np.clip(ext - mean, -.045, .05)
    # far field converges to the mean skin colour
    yy, xx = np.mgrid[0:H, 0:W]; cx = np.mean([p[0] for p in pts]); cy = np.mean([p[1] for p in pts]); rx = (max(p[0] for p in pts) - min(p[0] for p in pts)) / 2; ry = (max(p[1] for p in pts) - min(p[1] for p in pts)) / 2
    rr = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2); far = np.clip((rr - .98) / .22, 0, 1); far = far * far * (3 - 2 * far)
    ext = ext * (1 - far[..., None]) + mean * far[..., None]
    out = A * soft[..., None] + ext * (1 - soft[..., None])
    g = c.get('gain', 1.0); out = out * g; out = np.where(out > .86, .86 + (out - .86) * .45, out); mean = mean * g
    # a touch more colour so the skin does not go grey under the scene's tone mapping
    L = (out @ np.array([.3, .59, .11]))[..., None]; out = L + (out - L) * c.get('sat', 1.0); mL = mean @ np.array([.3, .59, .11]); mean = mL + (mean - mL) * c.get('sat', 1.0)
    Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + name + '-face.png')
    Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + name + '-raw.png')
    Image.fromarray((soft * 255).astype(np.uint8)).save(OUT + name + '-mask.png')
    hexc = '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in mean)
    json.dump(dict(x0=X0, x1=X1, y0=Y0, y1=Y1, res=RES, w=W, h=H, ipd=c['ipd'], mpp=mpp, skin=hexc, roll=math.degrees(math.atan2(d[1], d[0]))), open(OUT + name + '-face.json', 'w'))
    print(name, W, H, 'mpp', round(mpp * 1000, 3), 'mm/px', hexc)
import os; os.makedirs(OUT, exist_ok=True)
for nme in (sys.argv[1:] or CFG.keys()): build(nme)
