#!/usr/bin/env python3
"""產生 PWA 圖示（public/icons/*.png）。需要 Pillow。"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

BG = (47, 111, 94, 255)
BG_DARK = (38, 90, 76, 255)
WHITE = (255, 255, 255, 255)
GOLD = (244, 200, 112, 255)


def draw_icon(size: int, *, rounded: bool = True, with_circle: bool = True) -> Image.Image:
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    if rounded:
        radius = int(s * 0.225)
        d.rounded_rectangle([0, 0, s - 1, s - 1], radius=radius, fill=BG)
    else:
        d.rectangle([0, 0, s, s], fill=BG)

    if with_circle:
        pad = int(s * 0.13)
        d.ellipse([pad, pad, s - pad, s - pad], fill=BG_DARK)

    # 打勾
    w = int(s * 0.085)
    pts = [(s * 0.30, s * 0.52), (s * 0.44, s * 0.66), (s * 0.71, s * 0.36)]
    d.line(pts, fill=WHITE, width=w, joint="curve")
    r = w // 2
    for x, y in (pts[0], pts[2]):
        d.ellipse([x - r, y - r, x + r, y + r], fill=WHITE)

    # 右上小金點
    gx, gy, gr = s * 0.735, s * 0.245, s * 0.045
    d.ellipse([gx - gr, gy - gr, gx + gr, gy + gr], fill=GOLD)

    return img.resize((size, size), Image.LANCZOS)


def save(img: Image.Image, name: str):
    path = OUT / name
    if img.mode != "RGB":
        img.save(path, "PNG", optimize=True)
    else:
        img.save(path, "PNG", optimize=True)
    print("wrote", path.relative_to(ROOT), path.stat().st_size)


def main():
    save(draw_icon(192), "icon-192.png")
    save(draw_icon(512), "icon-512.png")
    save(draw_icon(512, rounded=False, with_circle=True), "icon-maskable-512.png")
    save(draw_icon(180, rounded=False), "apple-touch-icon.png")


if __name__ == "__main__":
    main()
