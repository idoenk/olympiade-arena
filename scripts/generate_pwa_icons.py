#!/usr/bin/env python3
"""Generate crisp offline PWA icons for Olympiad Arena using Pillow."""

from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "icons"


def draw_star(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    r_outer: float,
    r_inner: float,
    fill: tuple[int, int, int, int],
    outline: tuple[int, int, int, int] | None = None,
    width: int = 0,
) -> None:
    pts: list[tuple[float, float]] = []
    for i in range(10):
        angle = math.radians(-90 + i * 36)
        r = r_outer if i % 2 == 0 else r_inner
        pts.append((cx + r * math.cos(angle), cy + r * math.sin(angle)))
    draw.polygon(pts, fill=fill, outline=outline)
    if outline and width > 1:
        draw.line(pts + [pts[0]], fill=outline, width=width, joint="curve")


def render_icon(size: int, maskable: bool = False, opaque: bool = False) -> Image.Image:
    """Render an antialiased 2x supersampled icon and downscale with LANCZOS."""
    scale = 2
    s = size * scale
    bg = (20, 16, 58, 255)
    img = Image.new("RGBA", (s, s), bg if (maskable or opaque) else (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Rounded cosmic card background (full-bleed for maskable/iOS apple-touch-icon)
    if not maskable and not opaque:
        pad = int(s * 0.04)
        radius = int(s * 0.22)
        draw.rounded_rectangle([pad, pad, s - pad, s - pad], radius=radius, fill=bg)

    # Subtle radial glow circles
    cx, cy = s / 2, s / 2
    glow_r = s * (0.34 if maskable else 0.40)
    draw.ellipse(
        [cx - glow_r, cy - glow_r, cx + glow_r, cy + glow_r],
        fill=(44, 30, 118, 255),
    )
    inner_r = glow_r * 0.78
    draw.ellipse(
        [cx - inner_r, cy - inner_r, cx + inner_r, cy + inner_r],
        fill=(62, 42, 152, 255),
    )

    # Accent orbit ring
    orbit_w = max(4, int(s * 0.018))
    orbit_r = glow_r * 0.92
    draw.arc(
        [cx - orbit_r, cy - orbit_r, cx + orbit_r, cy + orbit_r],
        start=205,
        end=340,
        fill=(56, 242, 255, 220),
        width=orbit_w,
    )
    draw.arc(
        [cx - orbit_r, cy - orbit_r, cx + orbit_r, cy + orbit_r],
        start=25,
        end=160,
        fill=(255, 111, 168, 220),
        width=orbit_w,
    )

    # Three small orbital planet dots (Math Gold, Science Cyan, English Mint)
    dot_r = s * 0.032
    dots = [
        (cx - orbit_r * 0.72, cy - orbit_r * 0.68, (56, 242, 255, 255)),
        (cx + orbit_r * 0.76, cy - orbit_r * 0.60, (124, 255, 107, 255)),
        (cx + orbit_r * 0.64, cy + orbit_r * 0.74, (255, 111, 168, 255)),
    ]
    for dx, dy, col in dots:
        draw.ellipse([dx - dot_r, dy - dot_r, dx + dot_r, dy + dot_r], fill=col)

    # Central Olympiad Gold Star Badge
    badge_scale = 0.27 if maskable else 0.32
    draw_star(
        draw,
        cx,
        cy + s * 0.01,
        r_outer=s * badge_scale,
        r_inner=s * badge_scale * 0.46,
        fill=(255, 216, 77, 255),
        outline=(199, 149, 10, 255),
        width=max(4, int(s * 0.015)),
    )
    # Inner highlight star
    draw_star(
        draw,
        cx,
        cy + s * 0.01,
        r_outer=s * badge_scale * 0.56,
        r_inner=s * badge_scale * 0.26,
        fill=(255, 243, 176, 255),
    )

    out = img.resize((size, size), Image.Resampling.LANCZOS)
    if opaque:
        out = out.convert("RGB")
    return out


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    specs = [
        ("icon-192.png", 192, False, False),
        ("icon-512.png", 512, False, False),
        ("icon-maskable-512.png", 512, True, True),
        ("apple-touch-icon-180.png", 180, False, True),
    ]
    for filename, size, maskable, opaque in specs:
        dest = OUT_DIR / filename
        render_icon(size, maskable=maskable, opaque=opaque).save(dest, "PNG", optimize=True)
        print(f"Generated {dest.relative_to(ROOT)} ({size}x{size})")


if __name__ == "__main__":
    main()
