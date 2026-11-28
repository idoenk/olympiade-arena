#!/usr/bin/env python3
"""Stage 3: Crop question diagrams from staged PNG pages and export WebP assets.

Reads a crops.json manifest inside staging/<slug>/crops.json, crops each
specified region (supporting normalized 0..1 or pixel coordinates), optionally
auto-trims near-white borders with clean padding, resizes to <= max_width, and
saves WebP images into public/assets/diagrams/<subject>/.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
DIAGRAMS_ROOT = ROOT / "public" / "assets" / "diagrams"


def trim_near_white(img: Image.Image, threshold: int = 246, pad: int = 8) -> Image.Image:
    """Trim uniform near-white borders while preserving a clean padding margin."""
    rgb = img.convert("RGB")
    bg = Image.new("RGB", rgb.size, (255, 255, 255))
    diff = ImageChops.difference(rgb, bg).convert("L")
    # Pixels differing from white by more than (255 - threshold) are kept
    cutoff = max(1, 255 - threshold)
    mask = diff.point(lambda px: 255 if px > cutoff else 0)
    bbox = mask.getbbox()
    if not bbox:
        return rgb
    x1, y1, x2, y2 = bbox
    w, h = rgb.size
    cropped = rgb.crop((max(0, x1 - pad), max(0, y1 - pad), min(w, x2 + pad), min(h, y2 + pad)))
    return cropped


def crop_manifest(manifest_path: Path, max_width: int = 600, quality: int = 80) -> int:
    if manifest_path.is_dir():
        manifest_path = manifest_path / "crops.json"
    manifest_path = manifest_path.resolve()
    if not manifest_path.exists():
        raise FileNotFoundError(f"Crop manifest not found: {manifest_path}")

    staging_dir = manifest_path.parent
    pages_dir = staging_dir / "pages"
    data = json.loads(manifest_path.read_text(encoding="utf-8"))

    default_subject = data.get("subject")
    items = data.get("items", [])
    if not items:
        print(f"No crop items found in {manifest_path}")
        return 0

    page_cache: dict[int, Image.Image] = {}
    exported = 0

    try:
        for idx, item in enumerate(items, start=1):
            subject = item.get("subject", default_subject)
            if not subject:
                raise ValueError(f"Item #{idx} missing 'subject'")
            output_name = item["output"]
            if not output_name.endswith(".webp"):
                raise ValueError(f"Output must end with .webp: {output_name}")

            if "embedded" in item:
                emb_path = staging_dir / "embedded" / item["embedded"]
                if not emb_path.exists():
                    raise FileNotFoundError(f"Embedded image not found: {emb_path}")
                with Image.open(emb_path) as raw_im:
                    if "embeddedMask" in item:
                        mask_path = staging_dir / "embedded" / item["embeddedMask"]
                        if not mask_path.exists():
                            raise FileNotFoundError(f"Embedded mask not found: {mask_path}")
                        rgb_im = raw_im.convert("RGB")
                        with Image.open(mask_path) as mask_im:
                            alpha = mask_im.convert("L")
                            if alpha.size != rgb_im.size:
                                alpha = alpha.resize(rgb_im.size, Image.Resampling.LANCZOS)
                            rgba = rgb_im.copy()
                            rgba.putalpha(alpha)
                    else:
                        rgba = raw_im.convert("RGBA")
                    bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
                    cropped = Image.alpha_composite(bg, rgba).convert("RGB")
                if "box" in item:
                    img_w, img_h = cropped.size
                    box = item["box"]
                    coord_mode = item.get("coordMode", "normalized")
                    if coord_mode == "normalized":
                        x1, y1, x2, y2 = (
                            int(round(box[0] * img_w)),
                            int(round(box[1] * img_h)),
                            int(round(box[2] * img_w)),
                            int(round(box[3] * img_h)),
                        )
                    else:
                        x1, y1, x2, y2 = (int(round(v)) for v in box)
                    cropped = cropped.crop(
                        (max(0, x1), max(0, y1), min(img_w, max(x1 + 1, x2)), min(img_h, max(y1 + 1, y2)))
                    )
            else:
                page_num = int(item["page"])
                if page_num not in page_cache:
                    page_file = pages_dir / f"page-{page_num:03d}.png"
                    if not page_file.exists():
                        raise FileNotFoundError(f"Rendered page not found: {page_file}")
                    page_cache[page_num] = Image.open(page_file).convert("RGB")

                src_img = page_cache[page_num]
                img_w, img_h = src_img.size
                box = item["box"]
                if len(box) != 4:
                    raise ValueError(f"Item #{idx} box must have 4 numbers [x1, y1, x2, y2]")

                coord_mode = item.get("coordMode", "normalized")
                if coord_mode == "normalized":
                    x1 = int(round(box[0] * img_w))
                    y1 = int(round(box[1] * img_h))
                    x2 = int(round(box[2] * img_w))
                    y2 = int(round(box[3] * img_h))
                elif coord_mode == "pixels":
                    x1, y1, x2, y2 = (int(round(v)) for v in box)
                else:
                    raise ValueError(f"Unsupported coordMode '{coord_mode}' in item #{idx}")

                x1 = max(0, min(img_w - 1, x1))
                y1 = max(0, min(img_h - 1, y1))
                x2 = max(x1 + 1, min(img_w, x2))
                y2 = max(y1 + 1, min(img_h, y2))
                cropped = src_img.crop((x1, y1, x2, y2))

            if item.get("trimWhitespace", True):
                cropped = trim_near_white(
                    cropped,
                    threshold=int(item.get("whiteThreshold", 246)),
                    pad=int(item.get("padPx", 8)),
                )

            item_max_w = int(item.get("maxWidth", max_width))
            if cropped.width > item_max_w:
                ratio = item_max_w / cropped.width
                new_h = max(1, int(round(cropped.height * ratio)))
                cropped = cropped.resize((item_max_w, new_h), Image.Resampling.LANCZOS)

            out_dir = DIAGRAMS_ROOT / subject
            out_dir.mkdir(parents=True, exist_ok=True)
            out_path = out_dir / output_name
            cropped.save(out_path, "WEBP", quality=int(item.get("quality", quality)), method=6)
            exported += 1
            print(
                f"  [{exported:03d}] {out_path.relative_to(ROOT)} "
                f"({cropped.width}x{cropped.height}, {out_path.stat().st_size // 1024 or 1} KB)"
            )
    finally:
        for im in page_cache.values():
            im.close()

    print(f"Exported {exported} WebP diagram(s) from {manifest_path.relative_to(ROOT)}")
    return exported


def main() -> int:
    parser = argparse.ArgumentParser(description="Crop diagrams from staging PNGs to WebP assets.")
    parser.add_argument("manifests", nargs="+", help="Path(s) to staging/<slug> dir or crops.json")
    parser.add_argument("--max-width", type=int, default=600, help="Max output width in px (default: 600)")
    parser.add_argument("--quality", type=int, default=80, help="WebP quality 1-100 (default: 80)")
    args = parser.parse_args()

    for m in args.manifests:
        crop_manifest(Path(m), max_width=args.max_width, quality=args.quality)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
