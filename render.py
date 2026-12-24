#!/usr/bin/env python3
"""hamsa-reels: يرسم ريل موشن جرافيك عمودي (1080x1920) من نص عربي.

الاستخدام:
    python3 render.py --lines "سطر ١|سطر ٢|سطر ٣" --out out/reel.mp4
    python3 render.py --json input.json --out out/reel.mp4

مفيش مفاتيح ولا اتصال بأي خدمة. كل حاجة بتتعمل هنا بـ Pillow و ffmpeg.
"""
import argparse, json, math, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont, features

W, H, FPS = 1080, 1920, 30

PALETTES = {
    "هادئ": {"bg1": (15, 42, 36), "bg2": (28, 74, 63), "accent": (232, 201, 138), "text": (250, 246, 236)},
    "ليلي": {"bg1": (12, 18, 40), "bg2": (34, 46, 92), "accent": (146, 196, 255), "text": (244, 246, 255)},
    "دافئ": {"bg1": (58, 28, 24), "bg2": (122, 62, 48), "accent": (255, 214, 153), "text": (255, 247, 238)},
}

FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/noto/NotoNaskhArabic-Bold.ttf",
    "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf",
    "/usr/share/fonts/opentype/noto/NotoSansArabic-Bold.ttf",
    "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def find_font(size):
    env = os.environ.get("REEL_FONT")
    for p in ([env] if env else []) + FONT_CANDIDATES:
        if p and os.path.exists(p):
            return ImageFont.truetype(p, size, layout_engine=ImageFont.Layout.RAQM)
    # آخر حل: دور بـ fc-match على أي خط عربي
    try:
        out = subprocess.run(["fc-match", "-f", "%{file}", ":lang=ar:bold"], capture_output=True, text=True).stdout
        if out and os.path.exists(out):
            return ImageFont.truetype(out, size, layout_engine=ImageFont.Layout.RAQM)
    except Exception:
        pass
    raise SystemExit("مفيش خط عربي متاح. ثبّتي fonts-noto-core أو حددي REEL_FONT.")


def text_w(font, s):
    return font.getlength(s, direction="rtl", language="ar")


def wrap(font, text, max_w):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if text_w(font, t) <= max_w or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def ease_out(t):
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def soft_circle(d, color, alpha):
    s = max(8, d // 4)
    im = Image.new("RGBA", (s * 2, s * 2), (0, 0, 0, 0))
    ImageDraw.Draw(im).ellipse([s // 2, s // 2, s * 3 // 2, s * 3 // 2], fill=color + (alpha,))
    im = im.filter(ImageFilter.GaussianBlur(s // 5))
    return im.resize((d * 2, d * 2), Image.BILINEAR)


def build_background(pal):
    g = Image.linear_gradient("L").resize((W, H))
    top, bot = Image.new("RGB", (W, H), pal["bg1"]), Image.new("RGB", (W, H), pal["bg2"])
    return Image.composite(bot, top, g)


def scene_seconds(text):
    n = len(text.split())
    return max(2.6, min(7.0, 1.6 + n * 0.45))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--lines", help="الأسطر مفصولة بـ |")
    ap.add_argument("--json", help="ملف JSON فيه lines و palette و brand")
    ap.add_argument("--palette", default=None)
    ap.add_argument("--brand", default=None, help="اسم صغير يظهر تحت (اختياري)")
    ap.add_argument("--out", default="out/reel.mp4")
    ap.add_argument("--stills", help="مجلد يحفظ فيه صور ثابتة للمراجعة بدل الفيديو")
    a = ap.parse_args()

    data = {}
    if a.json:
        data = json.load(open(a.json, encoding="utf-8"))
    lines = data.get("lines") or ([s.strip() for s in a.lines.split("|") if s.strip()] if a.lines else [])
    if not lines:
        raise SystemExit("مفيش نص. اكتبي --lines أو --json.")
    if len(lines) > 20:
        raise SystemExit("أقصى حاجة ٢٠ سطر في الريل الواحد.")
    pal = PALETTES.get(a.palette or data.get("palette") or "هادئ")
    if pal is None:
        raise SystemExit("الألوان المتاحة: " + "، ".join(PALETTES))
    brand = a.brand if a.brand is not None else data.get("brand", "")

    if not features.check("raqm"):
        print("تحذير: Pillow من غير raqm، الحروف العربية ممكن تبان مفككة.", file=sys.stderr)

    big, small = find_font(84), find_font(40)
    bg = build_background(pal)
    blobs = [
        (soft_circle(900, pal["accent"], 70), 0.0, 0.00),
        (soft_circle(700, (255, 255, 255), 38), 2.1, 0.35),
        (soft_circle(800, pal["accent"], 50), 4.2, 0.70),
    ]

    scenes, t0 = [], 0.0
    for txt in lines:
        dur = scene_seconds(txt)
        scenes.append((t0, dur, wrap(big, txt, W - 220)))
        t0 += dur
    total = t0 + 0.8
    nframes = int(total * FPS)

    if a.stills:
        os.makedirs(a.stills, exist_ok=True)
        picks = {int((s[0] + min(s[1] * 0.7, 2.0)) * FPS) for s in scenes}
    else:
        os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
        ff = subprocess.Popen(
            ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
             "-i", "-", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
             "-movflags", "+faststart", a.out],
            stdin=subprocess.PIPE)

    line_h = 150
    for f in range(nframes):
        t = f / FPS
        if a.stills and f not in picks:
            continue
        img = bg.copy().convert("RGBA")
        for blob, ph, off in blobs:
            x = int(W * (0.15 + 0.7 * off) + 160 * math.sin(t * 0.35 + ph)) - blob.width // 2
            y = int(H * (0.2 + 0.6 * ((off * 1.7) % 1)) + 220 * math.cos(t * 0.28 + ph)) - blob.height // 2
            img.alpha_composite(blob, (x, y))
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)

        # شريط التقدّم
        d.rounded_rectangle([90, 110, W - 90, 118], 4, fill=pal["text"] + (50,))
        d.rounded_rectangle([W - 90 - int((W - 180) * min(1, t / total)), 110, W - 90, 118], 4, fill=pal["accent"] + (255,))

        for (s0, dur, wl) in scenes:
            if not (s0 <= t < s0 + dur):
                continue
            lt = t - s0
            fade_out = 1.0 if lt < dur - 0.4 else max(0.0, (dur - lt) / 0.4)
            block_h = len(wl) * line_h
            y0 = (H - block_h) // 2
            # خط الزينة فوق النص
            bw = int(260 * ease_out(lt / 0.7))
            ay = y0 - 90
            d.rounded_rectangle([W // 2 - bw // 2, ay, W // 2 + bw // 2, ay + 10], 5, fill=pal["accent"] + (int(255 * fade_out),))
            for i, ln in enumerate(wl):
                p = ease_out((lt - 0.15 - i * 0.22) / 0.55)
                if p <= 0:
                    continue
                alpha = int(255 * p * fade_out)
                x = (W - text_w(big, ln)) / 2
                y = y0 + i * line_h + (1 - p) * 70
                d.text((x + 3, y + 4), ln, font=big, fill=(0, 0, 0, int(70 * p * fade_out)), direction="rtl", language="ar")
                d.text((x, y), ln, font=big, fill=pal["text"] + (alpha,), direction="rtl", language="ar")
            break

        if brand:
            bt = ease_out(t / 1.0)
            d.text(((W - text_w(small, brand)) / 2, H - 170), brand, font=small, fill=pal["accent"] + (int(230 * bt),),
                   direction="rtl", language="ar")

        img.alpha_composite(layer)
        rgb = img.convert("RGB")
        if a.stills:
            rgb.save(os.path.join(a.stills, f"frame_{f:04d}.png"))
        else:
            ff.stdin.write(rgb.tobytes())

    if not a.stills:
        ff.stdin.close()
        if ff.wait() != 0:
            raise SystemExit("ffmpeg فشل.")
        print(f"تم: {a.out} ({total:.1f} ثانية)")


if __name__ == "__main__":
    main()
