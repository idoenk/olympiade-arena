# Custom Topic Question Authoring Guide

This guide documents how to expand existing topic shards (e.g., from 20 to 30+ questions) and how to add new custom topics (e.g., Multiplication, Word Problems, Logic) without breaking player progress, CI validation, or offline PWA caching.

## 1. Shard JSON Contract

Create one JSON file per topic shard under `public/data/<subject>/topic-<slug>.json` (e.g., `public/data/math/topic-tambah-kurang-tk.json`).

```json
{
  "schemaVersion": "1.0",
  "shardId": "topic-tambah-kurang-tk",
  "subject": "math",
  "category": "topic",
  "categoryLabel": "Topik",
  "gradeBand": "tk",
  "level": 1,
  "title": "Tambah & Kurang (TK)",
  "subtitle": "Berhitung visual, dadu, papan 10-kotak (ten-frame), dan kotak misteri",
  "questions": [ ... ]
}
```

### Required Rules
- **`schemaVersion`**: Always `"1.0"`.
- **`category`**: Set to `"topic"` (existing Olympiad packs default to `"olympiad"`).
- **`shardId`**: Must match the filename stem (`topic-<slug>`).
- **`gradeBand`**: `"tk"`, `"sd-1"`, or `"sd-1-2"`.
- **`source`**: Set `"type": "custom"` and a descriptive `"paper"` string. Do **not** add a dummy `"competition"` value; topic shards omit `competition` so the Hub's `Olimpiade:` competition filter stays clean.
- **`answerMeta`**: Include `{"verified": true, "source": "author-verified"}` so `--strict` validation passes.
- **`difficulty`**: Integer `1` (Mudah), `2` (Sedang), or `3` (Menantang).
- **`prompt.ttsText`**: Always write full, natural spoken words (never leave raw math glyphs like `□`, `−`, or `=` inside `ttsText`).
- **`media.wide`**: Set `"wide": true` on wide option images such as 2×5 Ten-Frame boards so 3-option questions stack into 1 readable column on mobile viewports (`<= 520px`).

## 2. ID Immutability Rule

Never rename or reuse existing `shardId` or `question.id` values once published:
- `localStorage` keys (`bestByShard`, `starsByShard`, `mastery`) are indexed by `<subject>/<shardId>` and `question.id`.
- `public/assets/audio/manifest.json` maps pre-generated MP3 clips by `question.id`.
- When adding new questions to an existing topic shard, append monotonically (e.g., `math-topic-tk-addsub-021`, `022`, ...).

## 3. Scaling & Splitting Guidelines

- Keep each topic shard between **15 and 30 questions** (aligned with `questionsPerSession = 10` so a child completes 2–3 fresh sessions per pack).
- When a topic grows beyond **35–40 questions**, split it into a new shard by grade band or part (e.g., `topic-tambah-kurang-sd1.json` or `topic-tambah-kurang-tk-2.json`) rather than overloading a single shard.

## 4. SVG Diagram Conventions

- **Reusable assets**: Store shared vectors (such as Ten-Frame boards `tf-val-01.svg`..`10.svg` or dot cards) in `public/assets/diagrams/<subject>/shared/`.
- **Topic-specific assets**: Store question-specific vectors in `public/assets/diagrams/<subject>/topic-<slug>/`.
- **Ten-Frame layout**: Always use a **2 rows × 5 columns** grid filled top-row left-to-right (cells 1–5) first, then bottom-row left-to-right (cells 6–10).
- **Security & validation requirements**:
  - Root element must be `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 W H">` with positive finite width and height.
  - Strictly static vector markup: `<script>`, `<foreignObject>`, `<iframe>`, `<object>`, `<embed>`, inline `on*` handlers, and external `href`/`url(...)` references are rejected by `scripts/03_validate_bank.py`.

## 5. Validation & Deferred Audio Pipeline

1. **Validate schema, SVG safety, and rebuild `public/data/index.json`:**
   ```bash
   python3 scripts/03_validate_bank.py --strict
   ```
2. **Generate pre-generated MP3 audio incrementally (when ready, requires `.venv` + `edge-tts` + `ffmpeg`):**
   ```bash
   python3 scripts/04_generate_audio.py --shard math/topic-tambah-kurang-tk
   ```
   *(Until MP3 clips are generated, the app automatically uses the browser Web Speech API fallback via `prompt.ttsText` and `hint`.)*
3. **Final CI parity check:**
   ```bash
   python3 scripts/03_validate_bank.py --strict --check-index
   python3 scripts/stamp_sw.py --dry-run
   ```
