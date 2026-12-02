#!/usr/bin/env python3
"""Stamp deterministic SHELL_VERSION and DATA_VERSION hashes into public/sw.js.

Uses only the Python standard library so it runs in both local workspaces and
GitHub Actions CI before uploading the GitHub Pages artifact.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
DEFAULT_SW_PATH = PUBLIC_DIR / "sw.js"
INDEX_PATH = PUBLIC_DIR / "data" / "index.json"

SHELL_ASSETS_RE = re.compile(r"const\s+SHELL_ASSETS\s*=\s*\[(.*?)\];", re.DOTALL)
STRING_LITERAL_RE = re.compile(r'"([^"]+)"|\'([^\']+)\'')
SHELL_VERSION_RE = re.compile(r'(const\s+SHELL_VERSION\s*=\s*)"[^"]*"(;)')
DATA_VERSION_RE = re.compile(r'(const\s+DATA_VERSION\s*=\s*)"[^"]*"(;)')


def parse_shell_assets(sw_source: str) -> list[str]:
    match = SHELL_ASSETS_RE.search(sw_source)
    if not match:
        raise ValueError("Could not locate SHELL_ASSETS array in sw.js")
    assets = [m.group(1) or m.group(2) for m in STRING_LITERAL_RE.finditer(match.group(1))]
    if not assets:
        raise ValueError("SHELL_ASSETS array in sw.js is empty")
    return assets


def resolve_asset_files(assets: list[str], public_dir: Path) -> list[Path]:
    resolved: dict[str, Path] = {}
    missing: list[str] = []

    for entry in assets:
        rel = entry[2:] if entry.startswith("./") else entry.lstrip("/")
        if rel == "" or rel.endswith("/"):
            rel = f"{rel}index.html"
        target = (public_dir / rel).resolve()
        try:
            rel_posix = target.relative_to(public_dir.resolve()).as_posix()
        except ValueError as exc:
            raise ValueError(f"SHELL_ASSETS entry escapes public/: {entry}") from exc

        if not target.is_file():
            missing.append(f"{entry} -> {rel_posix}")
            continue
        resolved[rel_posix] = target

    if missing:
        raise FileNotFoundError(
            "Missing SHELL_ASSETS file(s) under public/:\n  - " + "\n  - ".join(missing)
        )

    return [resolved[k] for k in sorted(resolved)]


def compute_shell_hash(files: list[Path], public_dir: Path) -> str:
    hasher = hashlib.sha256()
    root_resolved = public_dir.resolve()
    for file_path in files:
        rel_posix = file_path.relative_to(root_resolved).as_posix()
        hasher.update(rel_posix.encode("utf-8"))
        hasher.update(b"\0")
        hasher.update(file_path.read_bytes())
        hasher.update(b"\0")
    return hasher.hexdigest()[:12]


def read_data_hash(index_path: Path) -> str:
    if not index_path.is_file():
        raise FileNotFoundError(f"Catalog index not found: {index_path}")
    data = json.loads(index_path.read_text(encoding="utf-8"))
    content_hash = data.get("contentHash")
    if not isinstance(content_hash, str) or not content_hash.strip():
        raise ValueError(f"Missing or invalid contentHash in {index_path}")
    return content_hash.strip()


def stamp_sw_source(sw_source: str, shell_hash: str, data_hash: str) -> str:
    updated, shell_count = SHELL_VERSION_RE.subn(rf'\g<1>"{shell_hash}"\g<2>', sw_source)
    if shell_count != 1:
        raise ValueError(
            f"Expected exactly 1 SHELL_VERSION declaration in sw.js, found {shell_count}"
        )
    updated, data_count = DATA_VERSION_RE.subn(rf'\g<1>"{data_hash}"\g<2>', updated)
    if data_count != 1:
        raise ValueError(
            f"Expected exactly 1 DATA_VERSION declaration in sw.js, found {data_count}"
        )
    return updated


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Stamp deterministic SHELL_VERSION and DATA_VERSION into public/sw.js."
    )
    parser.add_argument(
        "--sw-path",
        type=Path,
        default=DEFAULT_SW_PATH,
        help="Path to the Service Worker file to read and stamp (default: public/sw.js)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Compute and print hashes without modifying the Service Worker file",
    )
    args = parser.parse_args()

    sw_path = args.sw_path.resolve()
    if not sw_path.is_file():
        print(f"ERROR: Service Worker file not found: {sw_path}", file=sys.stderr)
        return 1

    try:
        sw_source = sw_path.read_text(encoding="utf-8")
        assets = parse_shell_assets(sw_source)
        files = resolve_asset_files(assets, PUBLIC_DIR)
        shell_hash = compute_shell_hash(files, PUBLIC_DIR)
        data_hash = read_data_hash(INDEX_PATH)
        stamped = stamp_sw_source(sw_source, shell_hash, data_hash)
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    if not args.dry_run:
        sw_path.write_text(stamped, encoding="utf-8")

    mode = "DRY-RUN" if args.dry_run else "STAMPED"
    print(
        f"{mode}: {len(files)} shell file(s) -> SHELL_VERSION={shell_hash}, "
        f"DATA_VERSION={data_hash} ({sw_path.relative_to(ROOT) if sw_path.is_relative_to(ROOT) else sw_path})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

