#!/usr/bin/env python3
"""Stage 4: Validate sharded Olympiad JSON question banks and build data/index.json.

Uses only the Python standard library (with pure-Python WebP header dimension
checking) so it runs cleanly in both local workspaces and GitHub Actions CI
without requiring third-party pip packages.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import shutil
import struct
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
DATA_DIR = PUBLIC_DIR / "data"
AUDIO_DIR = PUBLIC_DIR / "assets" / "audio"
AUDIO_MANIFEST_PATH = AUDIO_DIR / "manifest.json"
VALID_SUBJECTS = {"math", "science", "english"}
VALID_CATEGORIES = {"olympiad", "topic"}
DEFAULT_CATEGORY_LABELS = {
    "olympiad": "Olimpiade",
    "topic": "Topik",
}
CATEGORY_SORT_ORDER = {"olympiad": 0, "topic": 1}
VALID_LANGS = {"id-ID", "en-US"}
VALID_TYPES = {"mcq", "sequence", "multi-select"}
VALID_JOINERS = {"", " "}
VALID_AUDIO_FIELDS = {"prompt", "hint", "passage"}
MAX_DIAGRAM_WIDTH = 600
ALLOWED_RICH_TAGS = {"div", "span", "p", "br", "sup", "sub", "b", "strong", "i", "em"}
VOID_RICH_TAGS = {"br"}
ALLOWED_RICH_CLASSES = {
    "math-eq",
    "math-block",
    "math-var",
    "math-sqrt",
    "math-radicand",
    "math-frac",
    "math-num",
    "math-den",
    "math-sym-grid",
    "math-align",
    "math-lhs",
    "math-op",
    "math-rhs",
    "math-box",
}


class _RichHtmlValidator(HTMLParser):
    def __init__(self, ctx: str, errors: list[str]) -> None:
        super().__init__(convert_charrefs=True)
        self.ctx = ctx
        self.errors = errors
        self.stack: list[str] = []

    def _check_attrs(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        for attr_name, attr_val in attrs:
            if attr_name != "class":
                self.errors.append(f"{self.ctx}: disallowed attribute '{attr_name}' on <{tag}>")
                continue
            tokens = (attr_val or "").split()
            for tok in tokens:
                if tok not in ALLOWED_RICH_CLASSES:
                    self.errors.append(f"{self.ctx}: disallowed class '{tok}' on <{tag}>")

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t not in ALLOWED_RICH_TAGS:
            self.errors.append(f"{self.ctx}: disallowed HTML tag <{tag}>")
            return
        self._check_attrs(t, attrs)
        if t not in VOID_RICH_TAGS:
            self.stack.append(t)

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t not in ALLOWED_RICH_TAGS:
            self.errors.append(f"{self.ctx}: disallowed HTML tag <{tag}/>")
            return
        self._check_attrs(t, attrs)

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t not in ALLOWED_RICH_TAGS:
            return
        if t in VOID_RICH_TAGS:
            self.errors.append(f"{self.ctx}: unexpected closing tag </{tag}> for void element")
            return
        if not self.stack or self.stack[-1] != t:
            expected = f"</{self.stack[-1]}>" if self.stack else "none"
            self.errors.append(f"{self.ctx}: mismatched closing tag </{tag}> (expected {expected})")
            return
        self.stack.pop()


def validate_rich_html(html_val: Any, ctx: str, errors: list[str]) -> None:
    if html_val is None:
        return
    if not isinstance(html_val, str) or not html_val.strip():
        errors.append(f"{ctx}: html must be a non-empty string when present")
        return
    parser = _RichHtmlValidator(ctx, errors)
    parser.feed(html_val)
    parser.close()
    if parser.stack:
        errors.append(f"{ctx}: unclosed HTML tag(s): {', '.join(f'<{t}>' for t in parser.stack)}")


def read_webp_dimensions(path: Path) -> tuple[int, int]:
    """Read (width, height) from VP8, VP8L, or VP8X WebP file headers."""
    data = path.read_bytes()
    if len(data) < 30 or data[0:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ValueError(f"Invalid WebP header: {path}")

    chunk_type = data[12:16]
    if chunk_type == b"VP8X":
        width = 1 + int.from_bytes(data[24:27], "little")
        height = 1 + int.from_bytes(data[27:30], "little")
        return width, height
    if chunk_type == b"VP8 ":
        # Keyframe header starts at byte 20; frame tag 3 bytes + 3-byte start code 9d 01 2a
        if data[23:26] != b"\x9d\x01\x2a":
            raise ValueError(f"Unsupported VP8 frame header in {path}")
        w_raw, h_raw = struct.unpack("<HH", data[26:30])
        return w_raw & 0x3FFF, h_raw & 0x3FFF
    if chunk_type == b"VP8L":
        if data[20] != 0x2F:
            raise ValueError(f"Unsupported VP8L signature in {path}")
        bits = int.from_bytes(data[21:25], "little")
        width = (bits & 0x3FFF) + 1
        height = ((bits >> 14) & 0x3FFF) + 1
        return width, height
    raise ValueError(f"Unknown WebP chunk type {chunk_type!r} in {path}")


def _xml_local_name(tag: str) -> str:
    if "}" in tag:
        return tag.split("}", 1)[1].lower()
    return tag.lower()


DISALLOWED_SVG_TAGS = {"script", "foreignobject", "iframe", "object", "embed"}
UNSAFE_STYLE_URL_RE = re.compile(r"url\s*\(\s*['\"]?\s*(?:https?:|javascript:)", re.IGNORECASE)


def validate_svg(path: Path, ctx: str, errors: list[str]) -> tuple[int, int] | None:
    """Validate that an SVG asset is well-formed, bounded by viewBox, and script-free."""
    try:
        text = path.read_text(encoding="utf-8")
        root = ET.fromstring(text)
    except (OSError, UnicodeDecodeError, ET.ParseError) as exc:
        errors.append(f"{ctx}: invalid SVG {path.name} ({exc})")
        return None

    if _xml_local_name(root.tag) != "svg":
        errors.append(f"{ctx}: SVG root element must be <svg> in {path.name}")
        return None

    view_box = root.attrib.get("viewBox")
    if not isinstance(view_box, str) or not view_box.strip():
        errors.append(f"{ctx}: SVG {path.name} must define a numeric 'viewBox'")
        return None

    parts = view_box.replace(",", " ").split()
    if len(parts) != 4:
        errors.append(f"{ctx}: SVG {path.name} viewBox must have 4 numbers (got {view_box!r})")
        return None
    try:
        nums = [float(p) for p in parts]
    except ValueError:
        errors.append(f"{ctx}: SVG {path.name} viewBox has non-numeric values ({view_box!r})")
        return None

    if any(not math.isfinite(v) for v in nums) or nums[2] <= 0 or nums[3] <= 0:
        errors.append(f"{ctx}: SVG {path.name} viewBox width and height must be positive finite numbers")
        return None

    start_errs = len(errors)
    for elem in root.iter():
        local_tag = _xml_local_name(elem.tag)
        if local_tag in DISALLOWED_SVG_TAGS:
            errors.append(f"{ctx}: SVG {path.name} contains disallowed tag <{local_tag}>")
        for attr_name, attr_val in elem.attrib.items():
            attr_local = _xml_local_name(attr_name)
            if attr_local.startswith("on"):
                errors.append(f"{ctx}: SVG {path.name} contains disallowed event attribute '{attr_local}'")
            elif attr_local == "style" and UNSAFE_STYLE_URL_RE.search(attr_val or ""):
                errors.append(f"{ctx}: SVG {path.name} contains unsafe URL in style attribute")
            elif attr_local.endswith("href"):
                val = (attr_val or "").strip()
                if val and not val.startswith("#"):
                    errors.append(f"{ctx}: SVG {path.name} contains disallowed external/script href {val!r}")

    if len(errors) > start_errs:
        return None
    return int(round(nums[2])), int(round(nums[3]))


def validate_media(
    media: Any,
    ctx: str,
    errors: list[str],
    checked_assets: dict[str, tuple[int, int]],
) -> None:
    if media is None:
        return
    if not isinstance(media, dict):
        errors.append(f"{ctx}: media must be an object or null")
        return
    if media.get("type") != "image":
        errors.append(f"{ctx}: media.type must be 'image'")
    if "wide" in media and not isinstance(media.get("wide"), bool):
        errors.append(f"{ctx}: media.wide must be a boolean when present")
    src = media.get("src")
    if not isinstance(src, str) or not src.startswith("./assets/diagrams/"):
        errors.append(f"{ctx}: media.src must start with './assets/diagrams/' (got {src!r})")
        return
    is_webp = src.endswith(".webp")
    is_svg = src.endswith(".svg")
    if not (is_webp or is_svg):
        errors.append(f"{ctx}: media.src must be a .webp or .svg file (got {src!r})")
    alt = media.get("alt")
    if not isinstance(alt, str) or not alt.strip():
        errors.append(f"{ctx}: media.alt must be a non-empty string")

    asset_path = (PUBLIC_DIR / src[2:]).resolve()
    try:
        asset_path.relative_to(PUBLIC_DIR.resolve())
    except ValueError:
        errors.append(f"{ctx}: media.src escapes public/: {src}")
        return

    if not asset_path.exists():
        errors.append(f"{ctx}: missing diagram asset {src}")
        return

    if src not in checked_assets:
        if is_svg:
            dims = validate_svg(asset_path, ctx, errors)
            if dims is not None:
                checked_assets[src] = dims
        elif is_webp:
            try:
                w, h = read_webp_dimensions(asset_path)
                checked_assets[src] = (w, h)
                if w > MAX_DIAGRAM_WIDTH:
                    errors.append(f"{ctx}: diagram {src} width {w}px exceeds max {MAX_DIAGRAM_WIDTH}px")
            except ValueError as exc:
                errors.append(f"{ctx}: {exc}")


def validate_shard_data(
    shard: Any,
    file_label: str,
    seen_ids: set[str],
    checked_assets: dict[str, tuple[int, int]],
    errors: list[str],
    warnings: list[str],
) -> None:
    if not isinstance(shard, dict):
        errors.append(f"{file_label}: top-level JSON must be an object")
        return

    if shard.get("schemaVersion") != "1.0":
        errors.append(f"{file_label}: schemaVersion must be '1.0'")
    subject = shard.get("subject")
    if subject not in VALID_SUBJECTS:
        errors.append(f"{file_label}: invalid subject {subject!r} (expected one of {sorted(VALID_SUBJECTS)})")
    category = shard.get("category", "olympiad")
    if category not in VALID_CATEGORIES:
        errors.append(
            f"{file_label}: invalid category {category!r} (expected one of {sorted(VALID_CATEGORIES)})"
        )
    if "categoryLabel" in shard and shard.get("categoryLabel") is not None:
        cat_label = shard.get("categoryLabel")
        if not isinstance(cat_label, str) or not cat_label.strip():
            errors.append(f"{file_label}: 'categoryLabel' must be a non-empty string when present")
    for req_key in ("shardId", "gradeBand", "title"):
        val = shard.get(req_key)
        if not isinstance(val, str) or not val.strip():
            errors.append(f"{file_label}: missing non-empty '{req_key}'")
    if not isinstance(shard.get("level"), int) or shard["level"] < 1:
        errors.append(f"{file_label}: 'level' must be an integer >= 1")

    questions = shard.get("questions")
    if not isinstance(questions, list) or not questions:
        errors.append(f"{file_label}: 'questions' must be a non-empty array")
        return

    for idx, q in enumerate(questions):
        qctx = f"{file_label}#q[{idx}]"
        if not isinstance(q, dict):
            errors.append(f"{qctx}: question must be an object")
            continue

        qid = q.get("id")
        if not isinstance(qid, str) or not qid.strip():
            errors.append(f"{qctx}: missing non-empty 'id'")
        elif qid in seen_ids:
            errors.append(f"{qctx}: duplicate question id '{qid}'")
        else:
            seen_ids.add(qid)
            qctx = f"{file_label}({qid})"

        src_meta = q.get("source")
        if not isinstance(src_meta, dict) or not isinstance(src_meta.get("paper"), str) or not src_meta.get("paper", "").strip():
            errors.append(f"{qctx}: source must include non-empty 'paper'")
        elif category == "olympiad" and (
            not isinstance(src_meta.get("competition"), str) or not src_meta.get("competition", "").strip()
        ):
            errors.append(f"{qctx}: olympiad source must include non-empty 'competition'")

        if not isinstance(q.get("topics"), list) or not q["topics"]:
            errors.append(f"{qctx}: topics must be a non-empty list")

        diff = q.get("difficulty")
        if not isinstance(diff, int) or diff not in (1, 2, 3):
            errors.append(f"{qctx}: difficulty must be integer 1, 2, or 3")

        lang = q.get("lang", "id-ID")
        if lang not in VALID_LANGS:
            errors.append(f"{qctx}: unsupported lang {lang!r}")

        prompt = q.get("prompt")
        if not isinstance(prompt, dict):
            errors.append(f"{qctx}: prompt must be an object")
        else:
            ptext = prompt.get("text", "")
            ptts = prompt.get("ttsText", "")
            if not isinstance(ptext, str) or not ptext.strip():
                errors.append(f"{qctx}: prompt.text must be a non-empty string")
            if not isinstance(ptts, str) or not ptts.strip():
                errors.append(f"{qctx}: prompt.ttsText must be a non-empty string")
            if "html" in prompt:
                validate_rich_html(prompt.get("html"), f"{qctx}.prompt.html", errors)
            passage = prompt.get("passage")
            if passage is not None:
                if not isinstance(passage, dict):
                    errors.append(f"{qctx}.prompt.passage: must be an object or null")
                else:
                    pg_text = passage.get("text")
                    if not isinstance(pg_text, str) or not pg_text.strip():
                        errors.append(f"{qctx}.prompt.passage.text: must be a non-empty string")
                    for opt_str in ("title", "ttsText"):
                        if opt_str in passage and passage[opt_str] is not None:
                            if not isinstance(passage[opt_str], str) or not passage[opt_str].strip():
                                errors.append(f"{qctx}.prompt.passage.{opt_str}: must be a non-empty string")
            validate_media(prompt.get("media"), f"{qctx}.prompt", errors, checked_assets)

        qtype = q.get("type", "mcq")
        if qtype not in VALID_TYPES:
            errors.append(f"{qctx}: unsupported question type {qtype!r} (expected one of {sorted(VALID_TYPES)})")

        if qtype in ("mcq", "multi-select"):
            max_opts = 8 if qtype == "multi-select" else 4
            options = q.get("options")
            opt_ids: set[str] = set()
            if not isinstance(options, list) or not (2 <= len(options) <= max_opts):
                errors.append(f"{qctx}: options must be a list of 2 to {max_opts} items")
            else:
                for oidx, opt in enumerate(options):
                    octx = f"{qctx}.options[{oidx}]"
                    if not isinstance(opt, dict):
                        errors.append(f"{octx}: option must be an object")
                        continue
                    oid = opt.get("id")
                    if not isinstance(oid, str) or not oid.strip():
                        errors.append(f"{octx}: missing option id")
                    elif oid in opt_ids:
                        errors.append(f"{octx}: duplicate option id '{oid}'")
                    else:
                        opt_ids.add(oid)
                    otext = opt.get("text")
                    omedia = opt.get("media")
                    has_text = isinstance(otext, str) and bool(otext.strip())
                    if not has_text and omedia is None:
                        errors.append(f"{octx}: option must have non-empty text or media")
                    if "html" in opt:
                        validate_rich_html(opt.get("html"), f"{octx}.html", errors)
                    validate_media(omedia, octx, errors, checked_assets)

            if qtype == "mcq":
                ans_id = q.get("answerId")
                if ans_id not in opt_ids:
                    errors.append(f"{qctx}: answerId {ans_id!r} not found in option ids {sorted(opt_ids)}")
            else:
                ans_ids = q.get("answerIds")
                if not isinstance(ans_ids, list) or not ans_ids:
                    errors.append(f"{qctx}: multi-select question must define a non-empty 'answerIds' list")
                else:
                    seen_ans: set[str] = set()
                    for aid in ans_ids:
                        if not isinstance(aid, str) or aid not in opt_ids:
                            errors.append(f"{qctx}: answerIds entry {aid!r} not found in option ids {sorted(opt_ids)}")
                        elif aid in seen_ans:
                            errors.append(f"{qctx}: duplicate answerIds entry {aid!r}")
                        else:
                            seen_ans.add(aid)
                    if isinstance(options, list) and len(seen_ans) >= len(options):
                        errors.append(f"{qctx}: answerIds must be a proper subset of options")
        elif qtype == "sequence":
            seq = q.get("sequence")
            if not isinstance(seq, dict):
                errors.append(f"{qctx}: sequence question must define a 'sequence' object")
            else:
                tokens = seq.get("tokens")
                bank = seq.get("bank")
                locked = seq.get("lockedIndices", [])
                joiner = seq.get("joiner", "")

                valid_tokens = (
                    isinstance(tokens, list)
                    and bool(tokens)
                    and all(isinstance(t, str) and bool(t.strip()) for t in tokens)
                )
                if not valid_tokens:
                    errors.append(f"{qctx}.sequence.tokens: must be a non-empty list of non-empty strings")

                valid_bank = (
                    isinstance(bank, list)
                    and bool(bank)
                    and all(isinstance(t, str) and bool(t.strip()) for t in bank)
                )
                if not valid_bank:
                    errors.append(f"{qctx}.sequence.bank: must be a non-empty list of non-empty strings")

                if joiner not in VALID_JOINERS:
                    errors.append(f"{qctx}.sequence.joiner: must be '' or ' ' (got {joiner!r})")

                locked_set: set[int] = set()
                if not isinstance(locked, list):
                    errors.append(f"{qctx}.sequence.lockedIndices: must be a list of integers")
                elif valid_tokens:
                    for li in locked:
                        if isinstance(li, bool) or not isinstance(li, int) or not (0 <= li < len(tokens)):
                            errors.append(f"{qctx}.sequence.lockedIndices: invalid index {li!r} for {len(tokens)} tokens")
                        elif li in locked_set:
                            errors.append(f"{qctx}.sequence.lockedIndices: duplicate index {li}")
                        else:
                            locked_set.add(li)
                    if len(locked_set) >= len(tokens):
                        errors.append(f"{qctx}.sequence.lockedIndices: at least one slot must remain editable")

                if valid_tokens and valid_bank and len(locked_set) < len(tokens):
                    required = Counter(
                        tokens[i].strip().upper()
                        for i in range(len(tokens))
                        if i not in locked_set
                    )
                    available = Counter(t.strip().upper() for t in bank)
                    missing = required - available
                    if missing:
                        errors.append(
                            f"{qctx}.sequence.bank: missing required token(s) {dict(missing)}"
                        )

        ans_meta = q.get("answerMeta")
        if not isinstance(ans_meta, dict) or not isinstance(ans_meta.get("verified"), bool):
            errors.append(f"{qctx}: answerMeta must be an object with boolean 'verified'")
        elif not ans_meta["verified"]:
            warnings.append(f"{qctx}: answerMeta.verified is false (needs manual audit)")

        for text_field in ("hint", "explanation"):
            val = q.get(text_field)
            if not isinstance(val, str) or not val.strip():
                errors.append(f"{qctx}: '{text_field}' must be a non-empty string")


def validate_audio_manifest(
    seen_ids: set[str],
    errors: list[str],
) -> tuple[int, int, int]:
    if not AUDIO_MANIFEST_PATH.exists():
        return 0, 0, 0

    label = str(AUDIO_MANIFEST_PATH.relative_to(ROOT))
    try:
        manifest = json.loads(AUDIO_MANIFEST_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        errors.append(f"{label}: invalid JSON ({exc})")
        return 0, 0, 0

    if not isinstance(manifest, dict):
        errors.append(f"{label}: top-level JSON must be an object")
        return 0, 0, 0

    if manifest.get("schemaVersion") != "1.0":
        errors.append(f"{label}: schemaVersion must be '1.0'")

    entries = manifest.get("entries")
    if not isinstance(entries, dict):
        errors.append(f"{label}: 'entries' must be an object")
        return 0, 0, 0

    audio_root_resolved = AUDIO_DIR.resolve()
    checked_clips: set[str] = set()

    def validate_clip_ref(ctx: str, rel_path: Any) -> None:
        if (
            not isinstance(rel_path, str)
            or not rel_path.startswith("clips/")
            or not rel_path.endswith(".mp3")
        ):
            errors.append(f"{ctx}: clip path must match 'clips/*.mp3' (got {rel_path!r})")
            return

        clip_path = (AUDIO_DIR / rel_path).resolve()
        try:
            clip_path.relative_to(audio_root_resolved)
        except ValueError:
            errors.append(f"{ctx}: clip path escapes audio dir: {rel_path}")
            return

        if not clip_path.is_file():
            errors.append(f"{ctx}: missing audio clip {rel_path}")
            return
        if clip_path.stat().st_size == 0:
            errors.append(f"{ctx}: empty audio clip {rel_path}")
            return
        checked_clips.add(rel_path)

    for qid, mapping in entries.items():
        if qid not in seen_ids:
            errors.append(f"{label}: unknown question id '{qid}' not present in bank")
            continue
        if not isinstance(mapping, dict) or not mapping:
            errors.append(f"{label}({qid}): entry must be a non-empty object")
            continue

        for field_name, rel_path in mapping.items():
            if field_name not in VALID_AUDIO_FIELDS:
                errors.append(
                    f"{label}({qid}): unsupported audio field '{field_name}' "
                    f"(expected one of {sorted(VALID_AUDIO_FIELDS)})"
                )
                continue
            validate_clip_ref(f"{label}({qid}).{field_name}", rel_path)

    feedback_count = 0
    if "feedback" in manifest and manifest["feedback"] is not None:
        feedback = manifest["feedback"]
        if not isinstance(feedback, dict):
            errors.append(f"{label}: 'feedback' must be an object")
        else:
            for lang, mapping in feedback.items():
                if lang not in VALID_LANGS:
                    errors.append(f"{label}.feedback: unsupported lang {lang!r}")
                    continue
                if not isinstance(mapping, dict) or not mapping:
                    errors.append(f"{label}.feedback[{lang}]: must be a non-empty object")
                    continue
                for text_key, rel_path in mapping.items():
                    if not isinstance(text_key, str) or not text_key.strip():
                        errors.append(f"{label}.feedback[{lang}]: preset text key must be non-empty")
                        continue
                    feedback_count += 1
                    validate_clip_ref(f"{label}.feedback[{lang}][{text_key!r}]", rel_path)

    if "questionCount" in manifest and manifest["questionCount"] != len(entries):
        errors.append(
            f"{label}: questionCount ({manifest['questionCount']}) does not match entries ({len(entries)})"
        )
    if "feedbackCount" in manifest and manifest["feedbackCount"] != feedback_count:
        errors.append(
            f"{label}: feedbackCount ({manifest['feedbackCount']}) does not match feedback entries ({feedback_count})"
        )
    if "clipCount" in manifest and manifest["clipCount"] != len(checked_clips):
        errors.append(
            f"{label}: clipCount ({manifest['clipCount']}) does not match unique clips ({len(checked_clips)})"
        )

    return len(entries), feedback_count, len(checked_clips)


def merge_staging_files(merge_paths: list[Path]) -> None:
    for src in merge_paths:
        src = src.resolve()
        if not src.exists():
            raise FileNotFoundError(f"Staging file not found: {src}")
        shard = json.loads(src.read_text(encoding="utf-8"))
        subject = shard.get("subject")
        shard_id = shard.get("shardId")
        if subject not in VALID_SUBJECTS or not isinstance(shard_id, str) or not shard_id.strip():
            raise ValueError(f"Cannot merge {src}: invalid subject ({subject!r}) or shardId ({shard_id!r})")
        dest_dir = DATA_DIR / subject
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest = dest_dir / f"{shard_id}.json"
        shutil.copyfile(src, dest)
        print(f"Merged {src.relative_to(ROOT)} -> {dest.relative_to(ROOT)}")


def build_index(shard_records: list[tuple[Path, dict[str, Any]]]) -> dict[str, Any]:
    hasher = hashlib.sha256()
    subjects_summary: dict[str, dict[str, Any]] = {
        s: {
            "questionCount": 0,
            "shardCount": 0,
            "olympiadShardCount": 0,
            "topicShardCount": 0,
            "gradeBands": [],
            "competitions": [],
        }
        for s in sorted(VALID_SUBJECTS)
    }
    shards_list: list[dict[str, Any]] = []
    total_questions = 0

    # Deterministic sort by subject, category, level, shardId
    ordered = sorted(
        shard_records,
        key=lambda item: (
            item[1]["subject"],
            CATEGORY_SORT_ORDER.get(item[1].get("category", "olympiad"), 0),
            item[1]["level"],
            item[1]["shardId"],
        ),
    )

    for path, data in ordered:
        rel_path = f"./data/{path.relative_to(DATA_DIR).as_posix()}"
        hasher.update(rel_path.encode("utf-8"))
        hasher.update(path.read_bytes())

        questions = data["questions"]
        q_count = len(questions)
        total_questions += q_count

        category = data.get("category", "olympiad")
        category_label = data.get("categoryLabel") or DEFAULT_CATEGORY_LABELS.get(category, "Olimpiade")
        if category == "topic":
            competitions: list[str] = []
        else:
            competitions = sorted({q["source"]["competition"] for q in questions})

        topics = sorted({t for q in questions for t in q["topics"]})
        difficulties = sorted({q["difficulty"] for q in questions})

        subj = data["subject"]
        s_sum = subjects_summary[subj]
        s_sum["questionCount"] += q_count
        s_sum["shardCount"] += 1
        if category == "topic":
            s_sum["topicShardCount"] += 1
        else:
            s_sum["olympiadShardCount"] += 1
        if data["gradeBand"] not in s_sum["gradeBands"]:
            s_sum["gradeBands"].append(data["gradeBand"])
        for comp in competitions:
            if comp not in s_sum["competitions"]:
                s_sum["competitions"].append(comp)

        shards_list.append(
            {
                "id": f"{subj}/{data['shardId']}",
                "shardId": data["shardId"],
                "subject": subj,
                "category": category,
                "categoryLabel": category_label,
                "gradeBand": data["gradeBand"],
                "level": data["level"],
                "title": data["title"],
                "subtitle": data.get("subtitle", ""),
                "path": rel_path,
                "questionCount": q_count,
                "competitions": competitions,
                "topics": topics,
                "difficulties": difficulties,
            }
        )

    for s_sum in subjects_summary.values():
        s_sum["competitions"].sort()

    return {
        "schemaVersion": "1.0",
        "contentHash": hasher.hexdigest()[:12],
        "totalQuestions": total_questions,
        "totalShards": len(shards_list),
        "subjects": subjects_summary,
        "shards": shards_list,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate Olympiad JSON shards and generate index.json.")
    parser.add_argument(
        "--merge",
        nargs="*",
        default=[],
        help="Staging parsed JSON file(s) to copy into public/data/<subject>/<shardId>.json before validation",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Treat warnings (such as unverified answers) as validation failures",
    )
    parser.add_argument(
        "--check-index",
        action="store_true",
        help="Do not rewrite public/data/index.json; fail if it is missing or out of date",
    )
    args = parser.parse_args()

    if args.merge:
        merge_staging_files([Path(p) for p in args.merge])

    shard_files = sorted(
        p for p in DATA_DIR.glob("*/*.json") if p.parent.name in VALID_SUBJECTS
    )
    if not shard_files:
        print("Error: No question shards found under public/data/<subject>/*.json", file=sys.stderr)
        return 1

    errors: list[str] = []
    warnings: list[str] = []
    seen_ids: set[str] = set()
    checked_assets: dict[str, tuple[int, int]] = {}
    records: list[tuple[Path, dict[str, Any]]] = []

    for shard_file in shard_files:
        label = str(shard_file.relative_to(ROOT))
        try:
            data = json.loads(shard_file.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"{label}: invalid JSON ({exc})")
            continue
        validate_shard_data(data, label, seen_ids, checked_assets, errors, warnings)
        records.append((shard_file, data))

    audio_q_count, audio_fb_count, audio_clip_count = validate_audio_manifest(seen_ids, errors)

    for w in warnings:
        print(f"WARNING: {w}")
    for e in errors:
        print(f"ERROR: {e}", file=sys.stderr)

    if errors or (args.strict and warnings):
        print(
            f"Validation FAILED ({len(errors)} error(s), {len(warnings)} warning(s)).",
            file=sys.stderr,
        )
        return 1

    index_obj = build_index(records)
    index_text = json.dumps(index_obj, indent=2, ensure_ascii=False) + "\n"
    index_path = DATA_DIR / "index.json"

    if args.check_index:
        if not index_path.exists() or index_path.read_text(encoding="utf-8") != index_text:
            print(
                "ERROR: public/data/index.json is missing or out of date. Run scripts/03_validate_bank.py.",
                file=sys.stderr,
            )
            return 1
    else:
        index_path.write_text(index_text, encoding="utf-8")

    audio_summary = ""
    if audio_q_count > 0 or audio_fb_count > 0:
        fb_part = f", {audio_fb_count} feedback preset(s)" if audio_fb_count > 0 else ""
        audio_summary = (
            f", {audio_q_count} audio-enabled question(s){fb_part} ({audio_clip_count} unique clip(s))"
        )
    print(
        f"Validation PASSED: {index_obj['totalQuestions']} questions across "
        f"{index_obj['totalShards']} shard(s), {len(checked_assets)} unique diagram(s)"
        f"{audio_summary}, hash={index_obj['contentHash']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
