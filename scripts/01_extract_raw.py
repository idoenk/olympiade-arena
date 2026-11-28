#!/usr/bin/env python3
"""Stage 1: Extract raw text and rendered PNG pages from local Olympiad PDFs.

Uses poppler-utils (pdfinfo, pdftotext, pdftoppm) and Pillow so it works
100% offline without requiring third-party pip packages.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
STAGING_DIR = ROOT / "staging"
DEFAULT_PDF_DIR = ROOT / "raw-pdfs"


def slugify(name: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", name.strip().lower()).strip("-")
    return slug or "untitled-pdf"


def run_cmd(cmd: list[str]) -> subprocess.CompletedProcess[str]:
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(
            f"Command failed ({result.returncode}): {' '.join(cmd)}\n{result.stderr.strip()}"
        )
    return result


def get_page_count(pdf_path: Path) -> int:
    proc = run_cmd(["pdfinfo", str(pdf_path)])
    for line in proc.stdout.splitlines():
        if line.startswith("Pages:"):
            return int(line.split(":", 1)[1].strip())
    raise RuntimeError(f"Could not determine page count for {pdf_path}")


def extract_pdf(
    pdf_path: Path,
    dpi: int = 180,
    slug: str | None = None,
    force: bool = False,
    extract_embedded: bool = False,
) -> Path:
    pdf_path = pdf_path.resolve()
    if not pdf_path.exists():
        raise FileNotFoundError(f"PDF not found: {pdf_path}")

    out_slug = slug or slugify(pdf_path.stem)
    out_dir = STAGING_DIR / out_slug
    pages_dir = out_dir / "pages"
    pages_dir.mkdir(parents=True, exist_ok=True)

    total_pages = get_page_count(pdf_path)
    print(f"[{out_slug}] {pdf_path.name}: {total_pages} pages @ {dpi} DPI")

    # 1. Extract per-page text with layout preserved into text.md
    text_chunks: list[str] = [
        f"# Raw Extracted Text: {pdf_path.name}",
        f"- Pages: {total_pages}",
        f"- DPI: {dpi}",
        "",
    ]
    for page_num in range(1, total_pages + 1):
        proc = subprocess.run(
            ["pdftotext", "-layout", "-f", str(page_num), "-l", str(page_num), str(pdf_path), "-"],
            capture_output=True,
            text=True,
        )
        page_text = proc.stdout.rstrip()
        text_chunks.append(f"<!-- PAGE {page_num} -->")
        text_chunks.append(f"## Page {page_num}")
        text_chunks.append("")
        text_chunks.append(page_text if page_text else "_(No selectable text on this page)_")
        text_chunks.append("")

    text_md_path = out_dir / "text.md"
    text_md_path.write_text("\n".join(text_chunks), encoding="utf-8")

    # 2. Render PNG pages via pdftoppm
    existing_pages = sorted(pages_dir.glob("page-*.png"))
    if force or len(existing_pages) != total_pages:
        for old in existing_pages:
            old.unlink()
        prefix = pages_dir / "raw"
        run_cmd(["pdftoppm", "-png", "-r", str(dpi), str(pdf_path), str(prefix)])
        rendered = sorted(pages_dir.glob("raw-*.png"))
        if len(rendered) != total_pages:
            raise RuntimeError(
                f"Expected {total_pages} rendered pages, found {len(rendered)} in {pages_dir}"
            )
        for idx, img_file in enumerate(rendered, start=1):
            img_file.rename(pages_dir / f"page-{idx:03d}.png")

    # 3. Optionally extract embedded raster images via pdfimages
    if extract_embedded:
        emb_dir = out_dir / "embedded"
        emb_dir.mkdir(parents=True, exist_ok=True)
        if force or not any(emb_dir.glob("img-*.png")):
            for old in emb_dir.glob("img-*.png"):
                old.unlink()
            subprocess.run(
                ["pdfimages", "-png", "-p", str(pdf_path), str(emb_dir / "img")],
                capture_output=True,
                text=True,
            )

    # 4. Record page dimensions for reproducible cropping
    page_meta = []
    for page_num in range(1, total_pages + 1):
        img_path = pages_dir / f"page-{page_num:03d}.png"
        with Image.open(img_path) as im:
            w, h = im.size
        page_meta.append({"page": page_num, "file": f"pages/{img_path.name}", "width": w, "height": h})

    meta = {
        "slug": out_slug,
        "sourceFile": pdf_path.name,
        "pageCount": total_pages,
        "dpi": dpi,
        "pages": page_meta,
    }
    meta_path = out_dir / "extract-meta.json"
    meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"  -> Wrote {text_md_path.relative_to(ROOT)} & {total_pages} PNGs")
    return out_dir


def main() -> int:
    parser = argparse.ArgumentParser(description="Extract text and PNG pages from Olympiad PDFs.")
    parser.add_argument(
        "targets",
        nargs="*",
        help="PDF file(s) or directory containing PDFs (default: raw-pdfs/)",
    )
    parser.add_argument("--dpi", type=int, default=180, help="PNG render DPI (default: 180)")
    parser.add_argument("--slug", type=str, default=None, help="Custom staging slug (single PDF only)")
    parser.add_argument("--force", action="store_true", help="Re-render PNG pages even if already present")
    parser.add_argument(
        "--embedded",
        action="store_true",
        help="Also extract discrete embedded raster images into staging/<slug>/embedded/",
    )
    args = parser.parse_args()

    raw_targets = [Path(t) for t in args.targets] if args.targets else [DEFAULT_PDF_DIR]
    pdfs: list[Path] = []
    for target in raw_targets:
        if target.is_dir():
            pdfs.extend(sorted(target.glob("*.pdf")))
        elif target.is_file():
            pdfs.append(target)
        else:
            print(f"Error: target not found: {target}", file=sys.stderr)
            return 1

    if not pdfs:
        print("No PDF files found.", file=sys.stderr)
        return 1
    if args.slug and len(pdfs) > 1:
        print("Error: --slug can only be used with a single PDF target.", file=sys.stderr)
        return 1

    for pdf in pdfs:
        extract_pdf(pdf, dpi=args.dpi, slug=args.slug, force=args.force, extract_embedded=args.embedded)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
