#!/usr/bin/env python3
"""Stage 5: Generate phased pre-generated Neural TTS MP3 clips and audio manifest.

Synthesizes question prompts (prompt.ttsText), hints (hint), story passages
(prompt.passage.ttsText / text), and feedback presets (SPEECH_PRESETS in
public/core/audio-engine.js) via edge-tts, transcodes to mono 24 kbps CBR MP3
using ffmpeg, deduplicates clips by content hash, and updates
public/assets/audio/manifest.json incrementally without touching shard JSONs.
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
DATA_DIR = PUBLIC_DIR / "data"
AUDIO_ENGINE_PATH = PUBLIC_DIR / "core" / "audio-engine.js"
AUDIO_DIR = PUBLIC_DIR / "assets" / "audio"
CLIPS_DIR = AUDIO_DIR / "clips"
MANIFEST_PATH = AUDIO_DIR / "manifest.json"

VALID_SUBJECTS = {"math", "science", "english"}
VALID_LANGS = {"id-ID", "en-US"}
VALID_FIELDS = ("prompt", "hint", "passage")
DEFAULT_TTS_RATE = "+0%"
DEFAULT_BITRATE = "24k"
DEFAULT_SAMPLE_RATE = "24000"
DEFAULT_CONCURRENCY = 2
DEFAULT_DELAY_SEC = 0.4

VOICES: dict[str, str] = {
    "id-ID": "id-ID-GadisNeural",
    "en-US": "en-US-AnaNeural",
}


@dataclass(frozen=True)
class ClipSpec:
    rel_path: str
    lang: str
    voice: str
    text: str


def normalize_text(text: str) -> str:
    return " ".join(text.strip().split())


def resolve_voice(lang: str) -> tuple[str, str]:
    normalized = "en-US" if isinstance(lang, str) and lang.lower().startswith("en") else "id-ID"
    return normalized, VOICES[normalized]


def build_clip_spec(text: str, lang: str, bitrate: str, tts_rate: str) -> ClipSpec:
    resolved_lang, voice = resolve_voice(lang)
    cleaned = normalize_text(text)
    key = f"{voice}|{tts_rate}|{bitrate}|mono|{cleaned}"
    digest = hashlib.sha256(key.encode("utf-8")).hexdigest()[:12]
    rel_path = f"clips/{resolved_lang}/{digest}.mp3"
    return ClipSpec(rel_path=rel_path, lang=resolved_lang, voice=voice, text=cleaned)


def _extract_balanced_block(source: str, open_idx: int) -> str:
    depth = 0
    in_str: str | None = None
    escaped = False
    for idx in range(open_idx, len(source)):
        ch = source[idx]
        if in_str:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == in_str:
                in_str = None
            continue
        if ch in ('"', "'"):
            in_str = ch
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return source[open_idx : idx + 1]
    raise ValueError("Unbalanced braces while parsing SPEECH_PRESETS")


def extract_feedback_presets(
    bitrate: str,
    tts_rate: str,
    audio_engine_path: Path = AUDIO_ENGINE_PATH,
) -> dict[str, dict[str, ClipSpec]]:
    """Parse SPEECH_PRESETS directly from public/core/audio-engine.js as single source of truth."""
    source = audio_engine_path.read_text(encoding="utf-8")
    anchor = re.search(r"export\s+const\s+SPEECH_PRESETS\s*=\s*\{", source)
    if not anchor:
        raise ValueError(f"Could not locate SPEECH_PRESETS in {audio_engine_path}")

    block = _extract_balanced_block(source, anchor.end() - 1)
    result: dict[str, dict[str, ClipSpec]] = {}

    for lang_match in re.finditer(r'["\'](id-ID|en-US)["\']\s*:\s*\{', block):
        lang = lang_match.group(1)
        lang_block = _extract_balanced_block(block, lang_match.end() - 1)
        lang_specs: dict[str, ClipSpec] = {}
        for text_match in re.finditer(r'text\s*:\s*"((?:[^"\\]|\\.)*)"', lang_block):
            raw_text = json.loads(f'"{text_match.group(1)}"')
            if isinstance(raw_text, str) and raw_text.strip():
                lang_specs[raw_text] = build_clip_spec(raw_text, lang, bitrate, tts_rate)
        if lang_specs:
            result[lang] = lang_specs

    if not result:
        raise ValueError(f"No SPEECH_PRESETS entries found in {audio_engine_path}")
    return result


def load_all_shards() -> list[tuple[Path, dict[str, Any]]]:
    shard_files = sorted(
        p for p in DATA_DIR.glob("*/*.json") if p.parent.name in VALID_SUBJECTS
    )
    records: list[tuple[Path, dict[str, Any]]] = []
    for shard_file in shard_files:
        data = json.loads(shard_file.read_text(encoding="utf-8"))
        records.append((shard_file, data))
    return records


def filter_shards(
    records: list[tuple[Path, dict[str, Any]]],
    subjects: set[str],
    grade_bands: set[str],
    shards: set[str],
    select_all: bool,
) -> list[tuple[Path, dict[str, Any]]]:
    if select_all:
        return records

    selected: list[tuple[Path, dict[str, Any]]] = []
    for path, data in records:
        subj = data.get("subject", "")
        sid = data.get("shardId", "")
        gb = data.get("gradeBand", "")
        full_id = f"{subj}/{sid}"

        if subjects and subj not in subjects:
            continue
        if grade_bands and gb not in grade_bands:
            continue
        if shards and sid not in shards and full_id not in shards:
            continue
        selected.append((path, data))
    return selected


def extract_question_clips(
    q: dict[str, Any],
    fields: set[str],
    bitrate: str,
    tts_rate: str,
) -> dict[str, ClipSpec]:
    q_lang = q.get("lang", "id-ID")
    prompt = q.get("prompt") or {}
    specs: dict[str, ClipSpec] = {}

    if "prompt" in fields:
        prompt_text = prompt.get("ttsText") or prompt.get("text")
        if isinstance(prompt_text, str) and prompt_text.strip():
            specs["prompt"] = build_clip_spec(prompt_text, q_lang, bitrate, tts_rate)

    if "hint" in fields:
        hint_text = q.get("hint")
        if isinstance(hint_text, str) and hint_text.strip():
            # Hints across all subjects (including English) are written in Indonesian.
            specs["hint"] = build_clip_spec(hint_text, "id-ID", bitrate, tts_rate)

    if "passage" in fields:
        passage = prompt.get("passage")
        if isinstance(passage, dict):
            pg_text = passage.get("ttsText") or passage.get("text")
            if isinstance(pg_text, str) and pg_text.strip():
                specs["passage"] = build_clip_spec(pg_text, q_lang, bitrate, tts_rate)

    return specs


def load_existing_manifest() -> tuple[dict[str, dict[str, str]], dict[str, dict[str, str]]]:
    if not MANIFEST_PATH.is_file():
        return {}, {}
    raw = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))

    cleaned_entries: dict[str, dict[str, str]] = {}
    entries = raw.get("entries")
    if isinstance(entries, dict):
        for qid, mapping in entries.items():
            if isinstance(qid, str) and isinstance(mapping, dict):
                valid_map = {
                    k: v
                    for k, v in mapping.items()
                    if k in VALID_FIELDS and isinstance(v, str) and v.startswith("clips/")
                }
                if valid_map:
                    cleaned_entries[qid] = valid_map

    cleaned_feedback: dict[str, dict[str, str]] = {}
    feedback = raw.get("feedback")
    if isinstance(feedback, dict):
        for lang, mapping in feedback.items():
            if lang in VALID_LANGS and isinstance(mapping, dict):
                valid_map = {
                    k: v
                    for k, v in mapping.items()
                    if isinstance(k, str)
                    and k.strip()
                    and isinstance(v, str)
                    and v.startswith("clips/")
                }
                if valid_map:
                    cleaned_feedback[lang] = valid_map

    return cleaned_entries, cleaned_feedback


def transcode_to_mono_mp3(src_path: Path, dst_path: Path, bitrate: str) -> None:
    cmd = [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-i",
        str(src_path),
        "-vn",
        "-ac",
        "1",
        "-ar",
        DEFAULT_SAMPLE_RATE,
        "-c:a",
        "libmp3lame",
        "-b:a",
        bitrate,
        str(dst_path),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"ffmpeg failed ({proc.returncode}) for {dst_path.name}: {proc.stderr.strip()}"
        )


async def synthesize_clip(
    spec: ClipSpec,
    bitrate: str,
    tts_rate: str,
    sem: asyncio.Semaphore,
    edge_tts_mod: Any,
    delay_sec: float = DEFAULT_DELAY_SEC,
    max_retries: int = 5,
) -> Path:
    out_path = AUDIO_DIR / spec.rel_path
    out_path.parent.mkdir(parents=True, exist_ok=True)

    async with sem:
        last_err: Exception | None = None
        for attempt in range(max_retries):
            tmp_raw: Path | None = None
            tmp_mp3: Path | None = None
            try:
                with tempfile.NamedTemporaryFile(
                    prefix="oa_raw_", suffix=".mp3", dir=out_path.parent, delete=False
                ) as f_raw:
                    tmp_raw = Path(f_raw.name)
                with tempfile.NamedTemporaryFile(
                    prefix="oa_out_", suffix=".mp3", dir=out_path.parent, delete=False
                ) as f_out:
                    tmp_mp3 = Path(f_out.name)

                communicate = edge_tts_mod.Communicate(
                    spec.text,
                    spec.voice,
                    rate=tts_rate,
                )
                await communicate.save(str(tmp_raw))
                if not tmp_raw.exists() or tmp_raw.stat().st_size == 0:
                    raise RuntimeError(f"Empty audio output from edge-tts for {spec.rel_path}")

                await asyncio.to_thread(transcode_to_mono_mp3, tmp_raw, tmp_mp3, bitrate)
                if not tmp_mp3.exists() or tmp_mp3.stat().st_size == 0:
                    raise RuntimeError(f"Empty MP3 after ffmpeg transcode for {spec.rel_path}")

                os.replace(tmp_mp3, out_path)
                tmp_mp3 = None
                if delay_sec > 0:
                    await asyncio.sleep(delay_sec * random.uniform(0.75, 1.35))
                return out_path
            except Exception as exc:
                last_err = exc
                if attempt + 1 < max_retries:
                    backoff = (2.0 * (2**attempt)) * random.uniform(0.85, 1.25)
                    print(
                        f"  [retry {attempt + 1}/{max_retries - 1}] {spec.rel_path} "
                        f"after {backoff:.1f}s ({type(exc).__name__}: {exc})",
                        flush=True,
                    )
                    await asyncio.sleep(backoff)
            finally:
                for tmp in (tmp_raw, tmp_mp3):
                    if tmp is not None and tmp.exists():
                        try:
                            tmp.unlink()
                        except OSError:
                            pass

        raise RuntimeError(f"Failed to synthesize {spec.rel_path} after {max_retries} attempts: {last_err}")


def prune_orphan_clips(referenced_rel_paths: set[str]) -> int:
    if not CLIPS_DIR.exists():
        return 0
    removed = 0
    for mp3_file in sorted(CLIPS_DIR.rglob("*.mp3")):
        rel = mp3_file.relative_to(AUDIO_DIR).as_posix()
        if rel not in referenced_rel_paths:
            mp3_file.unlink()
            removed += 1
    return removed


def write_manifest(
    entries: dict[str, dict[str, str]],
    feedback: dict[str, dict[str, str]],
    bitrate: str,
) -> dict[str, Any]:
    ordered_entries = {
        qid: {k: entries[qid][k] for k in VALID_FIELDS if k in entries[qid]}
        for qid in sorted(entries)
        if entries[qid]
    }
    ordered_feedback = {
        lang: {k: feedback[lang][k] for k in sorted(feedback[lang])}
        for lang in sorted(feedback)
        if feedback[lang]
    }
    unique_clips = {
        rel_path
        for mapping in ordered_entries.values()
        for rel_path in mapping.values()
    } | {
        rel_path
        for mapping in ordered_feedback.values()
        for rel_path in mapping.values()
    }
    feedback_count = sum(len(mapping) for mapping in ordered_feedback.values())
    manifest: dict[str, Any] = {
        "schemaVersion": "1.0",
        "format": "mp3",
        "bitrate": bitrate,
        "channels": 1,
        "voices": dict(sorted(VOICES.items())),
        "clipCount": len(unique_clips),
        "questionCount": len(ordered_entries),
        "feedbackCount": feedback_count,
        "feedback": ordered_feedback,
        "entries": ordered_entries,
    }
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return manifest


async def run_generation(
    missing_specs: list[ClipSpec],
    bitrate: str,
    tts_rate: str,
    concurrency: int,
    delay_sec: float,
) -> None:
    try:
        import edge_tts  # type: ignore[import-not-found]
    except ImportError as exc:
        raise RuntimeError(
            "Missing Python package 'edge-tts'. Install via:\n"
            "  python3 -m venv .venv && .venv/bin/pip install -r scripts/requirements-audio.txt"
        ) from exc

    if shutil.which("ffmpeg") is None:
        raise RuntimeError("ffmpeg binary not found in PATH; required for mono 24kbps MP3 transcoding.")

    sem = asyncio.Semaphore(max(1, concurrency))
    total = len(missing_specs)
    completed = 0

    async def worker(spec: ClipSpec) -> None:
        nonlocal completed
        await synthesize_clip(spec, bitrate, tts_rate, sem, edge_tts, delay_sec=delay_sec)
        completed += 1
        if completed == total or completed % 15 == 0:
            print(f"  [{completed}/{total}] generated {spec.rel_path}", flush=True)

    await asyncio.gather(*(worker(spec) for spec in missing_specs))


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate phased pre-generated TTS MP3 clips and update public/assets/audio/manifest.json."
    )
    parser.add_argument(
        "--shard",
        nargs="+",
        default=[],
        help="Target shardId(s) across all subjects (e.g. tk-jso-final) or <subject>/<shardId>",
    )
    parser.add_argument(
        "--grade-band",
        nargs="+",
        default=[],
        help="Target gradeBand(s) (e.g. tk, sd-1, sd-1-2)",
    )
    parser.add_argument(
        "--subject",
        nargs="+",
        choices=sorted(VALID_SUBJECTS),
        default=[],
        help="Filter by subject(s)",
    )
    parser.add_argument(
        "--feedback",
        action="store_true",
        help="Synthesize SPEECH_PRESETS feedback clips from public/core/audio-engine.js",
    )
    parser.add_argument(
        "--all",
        action="store_true",
        help="Process all shards across all subjects plus SPEECH_PRESETS feedback clips",
    )
    parser.add_argument(
        "--fields",
        nargs="+",
        choices=VALID_FIELDS,
        default=list(VALID_FIELDS),
        help="Question fields to synthesize (default: prompt hint passage)",
    )
    parser.add_argument(
        "--bitrate",
        default=DEFAULT_BITRATE,
        help=f"Target mono MP3 bitrate for ffmpeg (default: {DEFAULT_BITRATE})",
    )
    parser.add_argument(
        "--rate",
        default=DEFAULT_TTS_RATE,
        help=f"Base edge-tts rate (default: {DEFAULT_TTS_RATE})",
    )
    parser.add_argument(
        "--concurrency",
        type=int,
        default=DEFAULT_CONCURRENCY,
        help=f"Maximum concurrent edge-tts synthesis jobs (default: {DEFAULT_CONCURRENCY})",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=DEFAULT_DELAY_SEC,
        help=f"Base per-worker pacing delay in seconds between clips (default: {DEFAULT_DELAY_SEC})",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Re-generate clips even when target MP3 files already exist",
    )
    parser.add_argument(
        "--prune",
        action="store_true",
        help="Delete unreferenced orphan .mp3 files in public/assets/audio/clips/",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Inspect matching shards and clip counts without generating or writing files",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    has_shard_selector = bool(args.all or args.shard or args.grade_band or args.subject)
    include_feedback = bool(args.feedback or args.all)

    if not has_shard_selector and not include_feedback:
        print(
            "ERROR: Specify at least one selector (--shard, --grade-band, --subject, --feedback, or --all).",
            file=sys.stderr,
        )
        return 2

    all_records = load_all_shards()
    all_question_ids = {
        q["id"]
        for _, data in all_records
        for q in data.get("questions", [])
        if isinstance(q.get("id"), str)
    }

    selected: list[tuple[Path, dict[str, Any]]] = []
    if has_shard_selector:
        selected = filter_shards(
            all_records,
            subjects=set(args.subject),
            grade_bands=set(args.grade_band),
            shards=set(args.shard),
            select_all=args.all,
        )
        if not selected:
            print("ERROR: No shards matched the given filter(s).", file=sys.stderr)
            return 1

    fields = set(args.fields)
    unique_specs: dict[str, ClipSpec] = {}
    new_entries: dict[str, dict[str, str]] = {}
    new_feedback: dict[str, dict[str, str]] = {}
    field_totals = {f: 0 for f in VALID_FIELDS}
    feedback_total = 0

    for _, data in selected:
        for q in data.get("questions", []):
            qid = q["id"]
            specs = extract_question_clips(q, fields, args.bitrate, args.rate)
            if not specs:
                continue
            q_entry: dict[str, str] = {}
            for field_name, spec in specs.items():
                field_totals[field_name] += 1
                unique_specs[spec.rel_path] = spec
                q_entry[field_name] = spec.rel_path
            new_entries[qid] = q_entry

    if include_feedback:
        feedback_specs = extract_feedback_presets(args.bitrate, args.rate)
        for lang, text_map in feedback_specs.items():
            lang_out: dict[str, str] = {}
            for text, spec in text_map.items():
                feedback_total += 1
                unique_specs[spec.rel_path] = spec
                lang_out[text] = spec.rel_path
            new_feedback[lang] = lang_out

    to_generate: list[ClipSpec] = []
    skipped_existing = 0
    for rel_path, spec in sorted(unique_specs.items()):
        target = AUDIO_DIR / rel_path
        if not args.force and target.is_file() and target.stat().st_size > 0:
            skipped_existing += 1
        else:
            to_generate.append(spec)

    if selected:
        shard_labels = [f"{d['subject']}/{d['shardId']} ({len(d['questions'])})" for _, d in selected]
        print(f"Selected {len(selected)} shard(s): {', '.join(shard_labels)}")
        print(
            f"Questions: {len(new_entries)} | Field refs: prompt={field_totals['prompt']}, "
            f"hint={field_totals['hint']}, passage={field_totals['passage']}"
        )
    if include_feedback:
        print(f"Feedback presets: {feedback_total} across {len(new_feedback)} locale(s)")
    print(
        f"Unique clips: {len(unique_specs)} (to generate: {len(to_generate)}, "
        f"already cached: {skipped_existing}) @ mono {args.bitrate} MP3 "
        f"[concurrency={args.concurrency}, delay={args.delay}s]",
        flush=True,
    )

    if args.dry_run:
        print("DRY-RUN: No audio files or manifest written.")
        return 0

    if to_generate:
        try:
            asyncio.run(
                run_generation(to_generate, args.bitrate, args.rate, args.concurrency, args.delay)
            )
        except Exception as exc:
            print(f"ERROR: {exc}", file=sys.stderr)
            return 1

    existing_entries, existing_feedback = load_existing_manifest()
    merged_entries = {
        qid: mapping
        for qid, mapping in existing_entries.items()
        if qid in all_question_ids
    }
    for qid, mapping in new_entries.items():
        current = dict(merged_entries.get(qid, {}))
        current.update(mapping)
        merged_entries[qid] = current

    merged_feedback = {lang: dict(mapping) for lang, mapping in existing_feedback.items()}
    for lang, mapping in new_feedback.items():
        merged_feedback[lang] = dict(mapping)

    manifest = write_manifest(merged_entries, merged_feedback, args.bitrate)

    pruned = 0
    if args.prune:
        referenced = {
            rel_path
            for mapping in manifest["entries"].values()
            for rel_path in mapping.values()
        } | {
            rel_path
            for mapping in manifest["feedback"].values()
            for rel_path in mapping.values()
        }
        pruned = prune_orphan_clips(referenced)

    print(
        f"Done! Manifest updated: {manifest['questionCount']} question(s), "
        f"{manifest['feedbackCount']} feedback preset(s), "
        f"{manifest['clipCount']} unique clip(s)"
        + (f", pruned {pruned} orphan clip(s)" if args.prune else "")
        + f" -> {MANIFEST_PATH.relative_to(ROOT)}",
        flush=True,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
