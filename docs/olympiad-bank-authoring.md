# Olympiad Question Bank Authoring Guide

This guide is the procedural and schema reference for adding **PDF-sourced Olympiad question banks** (`category: "olympiad"`). For custom topic shards (`category: "topic"`) and SVG diagrams, see [`docs/custom-topic-authoring.md`](./custom-topic-authoring.md).

> **Efficiency rule:** Do not read `scripts/01_extract_raw.py`–`04_generate_audio.py` or `scripts/stamp_sw.py` when adding question banks unless you are modifying the pipeline scripts or debugging a script failure.

## 1. End-to-End Pipeline

### Stage 1 — Extract Raw Text, Pages, and Embedded Images

```bash
python3 scripts/01_extract_raw.py "raw-pdfs/<paper>.pdf" --dpi 150 --embedded
```

- Optional flags: `--slug <custom-slug>` (single PDF only), `--force` (re-render existing PNGs/embedded images).
- Outputs in `staging/<slug>/`:
  - `text.md` — per-page `pdftotext -layout` output (`<!-- PAGE N -->`).
  - `pages/page-001.png`, ... — rendered page PNGs.
  - `embedded/img-PPP-NNN.png` — discrete raster images extracted via `pdfimages` (when `--embedded` is passed).
  - `extract-meta.json` — page count, DPI, and pixel dimensions.

### Stage 2 — Inspect & Author Drafts in Batches

1. Read `staging/<slug>/text.md` and inspect relevant `pages/` (and `embedded/` if diagrams exist). For PDFs with many embedded images, generate a temporary contact sheet in `staging/<slug>/` rather than opening dozens of images individually.
2. Author `staging/<slug>/parsed.json` (or separate per-subject JSON files if one PDF contains multiple subjects/grade bands) in batches of **10–15 questions**.
3. Author `staging/<slug>/crops.json` for all required diagrams (see Section 3).

### Stage 3 — Crop & Compress Diagrams to WebP

```bash
python3 scripts/02_crop_diagrams.py staging/<slug>
```

- Accepts a `staging/<slug>` directory (reads `crops.json`) or explicit manifest path(s) (e.g., `staging/<slug>/crops-math.json`).
- Exports `.webp` files (`<= 600px` wide) directly into `public/assets/diagrams/<subject>/`.
- Visually spot-check cropped `.webp` outputs (especially `embedded` images for inverted alpha masks, watermarks, or clipped labels) before merging.

### Stage 4 — Merge, Validate Strictly, and Rebuild Index

```bash
python3 scripts/03_validate_bank.py --strict --merge staging/<slug>/parsed.json
```

- `--merge` copies each staging JSON to `public/data/<subject>/<shardId>.json`.
- `--strict` fails on any schema error, missing/oversized diagram, or `answerMeta.verified: false`.
- Rebuilds `public/data/index.json` with updated `contentHash` and shard metadata.

### Stage 5 — Generate Neural TTS Audio & Verify CI Parity

1. Preview clip counts:
   ```bash
   .venv/bin/python scripts/04_generate_audio.py --shard <subject>/<shardId> --dry-run
   ```
2. Generate mono 24 kbps MP3 clips and update `public/assets/audio/manifest.json`:
   ```bash
   .venv/bin/python scripts/04_generate_audio.py --shard <subject>/<shardId>
   ```
   - Use `--prune` only when intentionally removing orphaned clips after deleting/editing questions.
   - Note: `04_generate_audio.py` automatically synthesizes `hint` in `id-ID` even when `question.lang` is `"en-US"`.
3. Run final CI parity checks:
   ```bash
   python3 scripts/03_validate_bank.py --strict --check-index
   python3 scripts/stamp_sw.py --dry-run
   ```
4. Update the **Current Question Bank** table (and totals) in `README.md`, and update `raw-pdfs/pdf-source.md` if shard/question counts or competition list changed.

---

## 2. Shard & Question JSON Schema (`v1.0`)

All rules below are enforced by `scripts/03_validate_bank.py`.

### Top-Level Shard Object

```json
{
  "schemaVersion": "1.0",
  "shardId": "tk-jso-final",
  "subject": "math",
  "gradeBand": "tk",
  "level": 1,
  "title": "TK — Final Provinsi JSO 2025",
  "subtitle": "Jenius Science Olympiad Final Provinsi Level A (TK)",
  "questions": []
}
```

- `schemaVersion`: Must be `"1.0"`.
- `shardId`: Non-empty string matching the target filename stem (`<shardId>.json`). **Immutable once published.**
- `subject`: `"math"`, `"science"`, or `"english"`.
- `category`: Optional for Olympiad shards (defaults to `"olympiad"`).
- `gradeBand`: `"tk"`, `"sd-1"`, or `"sd-1-2"`.
- `level`: Integer `>= 1` (used for deterministic ordering).
- `title`, `subtitle`: Non-empty display strings (`subtitle` optional in index, recommended).

### Common Question Fields

- `id`: Globally unique non-empty string across the entire bank (e.g., `jso-math-001`, `math-cosmii-2026-001`). **Immutable once published** (`localStorage` progress and `public/assets/audio/manifest.json` key off `id`).
- `source`: Required object:
  - `competition`: Non-empty string (required when `category` is `"olympiad"`, e.g., `"JSO"`, `"SEAMO"`, `"WMI"`).
  - `paper`: Non-empty string (e.g., `"Final Provinsi Level A (TK)"`).
  - `year`: Optional integer (recommended).
- `topics`: Non-empty array of topic slug strings (e.g., `["addition", "patterns"]`).
- `difficulty`: Integer `1` (Mudah), `2` (Sedang), or `3` (Menantang).
- `lang`: `"id-ID"` (default) or `"en-US"`.
- `type`: `"mcq"` (default), `"multi-select"`, or `"sequence"`.
- `prompt`:
  - `text`: Non-empty plain text fallback.
  - `ttsText`: Non-empty natural spoken text for TTS. Never leave raw symbols like `□`, `…`, `−`, or `=` unexpanded.
  - `html` *(optional)*: Rich math/formatted HTML using **only** whitelisted tags and classes (see below).
  - `passage` *(optional)*: `{ "title"?: string, "text": string, "ttsText"?: string }` for reading comprehension stories.
  - `media`: `null` or `{ "type": "image", "src": "./assets/diagrams/<subject>/<file>.webp", "alt": string, "wide"?: boolean }`.
- `answerMeta`: `{ "verified": true, "source": "pdf-key" | "model-derived" | "author-verified", "trapNotes"?: { "<optionId>": string } }`.
- `hint`: Non-empty string. **Always write hints in Indonesian**, even for `en-US` questions.
- `explanation`: Non-empty string explaining the solution.

### Allowed `prompt.html` / `option.html` Tags & Classes

Only the `class` attribute is permitted; any other attribute or tag fails validation.

- **Tags:** `div`, `span`, `p`, `br`, `sup`, `sub`, `b`, `strong`, `i`, `em`
- **Classes:** `math-eq`, `math-block`, `math-var`, `math-sqrt`, `math-radicand`, `math-frac`, `math-num`, `math-den`, `math-sym-grid`, `math-align`, `math-lhs`, `math-op`, `math-rhs`, `math-box`

### Question Type Specifics

1. **`mcq` (default):**
   - `options`: Array of **2 to 4** objects `{ "id": "A", "text": "...", "html"?: "...", "media": null | {...} }`. Each option must have non-empty `text` or `media`.
   - `answerId`: Must match one of the option `id` values.
   - Set `"wide": true` on `media` for wide option images so 3-option layouts stack cleanly on mobile.
2. **`multi-select`:**
   - `options`: Array of **2 to 8** option objects.
   - `answerIds`: Non-empty array of option `id` values (must be a proper subset of `options`).
3. **`sequence`:**
   - `sequence`:
     - `tokens`: Non-empty array of target answer tokens in order (e.g., `["f", "a", "t", "h", "e", "r"]`).
     - `bank`: Non-empty array of available tile tokens (must cover all non-locked `tokens`, case-insensitive).
     - `lockedIndices` *(optional)*: Array of 0-based indices pre-filled and locked; at least one slot must remain editable.
     - `joiner` *(optional)*: `""` (default, e.g., spelling) or `" "` (e.g., word ordering).

---

## 3. Diagram Crop Manifest (`crops.json`)

```json
{
  "subject": "math",
  "items": [
    {
      "embedded": "img-001-002.png",
      "embeddedMask": "img-001-003.png",
      "output": "jso-math-q01.webp"
    },
    {
      "page": 4,
      "box": [0.12, 0.25, 0.58, 0.49],
      "output": "jso-math-q04.webp"
    }
  ]
}
```

- `subject`: Required per item unless set at top level (`"math" | "science" | "english"`).
- `output`: Must end with `.webp`; written to `public/assets/diagrams/<subject>/<output>`.
- **Embedded mode:** `"embedded": "<filename>"` (relative to `staging/<slug>/embedded/`), optional `"embeddedMask": "<filename>"` (alpha mask composited onto white), optional `"box"` + `"coordMode"`.
- **Page crop mode:** `"page": <1-indexed int>`, `"box": [x1, y1, x2, y2]`, `"coordMode": "normalized"` (default, `0..1`) or `"pixels"`.
- **Optional tuning per item:**
  - `trimWhitespace` (bool, default `true`)
  - `whiteThreshold` (int, default `246`)
  - `padPx` (int, default `8`)
  - `maxWidth` (int, default `600` — validator rejects `> 600px`)
  - `quality` (int, default `80`)

---

## 4. Content Quality & Anti-Leakage Rules

- **No answer leakage:** Never reveal the target answer in `prompt.ttsText`, `hint`, or `media.alt` (e.g., for picture-identification questions, keep `alt` neutral rather than naming the answer word).
- **Clean visual crops:** Ensure question numbers, watermarks, and neighboring options are excluded from cropped diagrams.
- **ID immutability:** Never rename or reuse published `shardId` or `question.id` values.
