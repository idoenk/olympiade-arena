# Olympiad Arena

An offline-first, zero-CDN **Single Hub Progressive Web App (PWA)** for early-childhood and primary Olympiad practice across **Math**, **Science**, and **English**, paired with a repeatable local Python pipeline for extracting sharded JSON question banks and compressed WebP diagrams from raw exam PDFs.

- **Live Deployment (GitHub Pages):** `https://idoenk.github.io/olympiade-arena/`
- **Target Devices:** iPad / iPhone (Safari Add to Home Screen), Android tablets/phones, and desktop browsers.

## Features

- **Single Hub PWA Launcher (`public/index.html`):** Unified home screen with child profile switcher, local device leaderboard, grade-band & competition filters, and an Add-to-Home-Screen installation guide.
- **100% Offline & Zero External CDNs:** All CSS, ES modules, SVG visuals, PWA icons, and WebP diagrams are self-hosted and cached by `public/sw.js` using strict relative paths for GitHub Pages subpath compatibility.
- **Three Themed Game Engines:**
  - **Roket Matematika (`public/games/math-rocket/`):** Cosmic rocket battle with Boss HP bar and beam FX.
  - **Lab Sains (`public/games/science-lab/`):** Junior science lab adventure against Dr. Kacau.
  - **English Island Quest (`public/games/english-quest/`):** Storybook island stepping-stone trail with bilingual audio controls (`en-US` question narration + `id-ID` hints).
- **Kid-Friendly Audio & Accessibility:** Web Audio API synthesized sound effects, hybrid narration supporting pre-generated Neural TTS MP3 clips (`public/assets/audio/manifest.json`) with automatic Web Speech API fallback (`id-ID` and `en-US`), voice speed presets (`0.85x`, `1.0x`, `1.2x`), Practice Mode (unlimited hearts), and high-contrast focus states.
- **Sharded Question Bank Architecture:** Questions are split by subject and grade band under `public/data/<subject>/<shard>.json` and indexed automatically via `public/data/index.json` so loading stays fast on tablets even as the bank grows to hundreds of questions.

## Current Question Bank

| Subject | Shard | Grade Band | Source | Questions | Diagrams |
| --- | --- | --- | --- | ---: | ---: |
| Math | `public/data/math/tk.json` | TK A & TK B | CEO | 30 | 21 WebP |
| Math | `public/data/math/tk-ceo-final.json` | TK (Final) | CEO | 43 | 20 WebP |
| Math | `public/data/math/tk-corexis.json` | TK (Penyisihan 2026) | COREXIS | 20 | 15 WebP |
| Math | `public/data/math/tk-cosmii.json` | TK (Penyisihan 2026) | COSMII | 25 | 5 WebP |
| Math | `public/data/math/tk-iob.json` | TK (Rising Star, Challenge, Prelim 2–3 & Final) | IOB | 100 | 149 WebP |
| Math | `public/data/math/tk-jso-final.json` | TK (Final Provinsi) | JSO | 25 | 0 WebP |
| Math | `public/data/math/tk-kmsi-final.json` | TK (Grand Final) | KMSI | 40 | 19 WebP |
| Math | `public/data/math/tk-osi-final.json` | TK (Grand Final 2025) | OSI | 30 | 2 WebP |
| Math | `public/data/math/tk-osi-provinsi.json` | TK (Tingkat Provinsi) | OSI | 100 | 11 WebP |
| Math | `public/data/math/tk-seamo.json` | TK (Paper K 2023–2025) | SEAMO | 44 | 63 WebP |
| Math | `public/data/math/tk-wmi-final.json` | TK (Final 2024–2025) | WMI | 37 | 101 WebP |
| Math | `public/data/math/tk-wmi-prelim.json` | TK (Prelim 2024–2025) | WMI | 50 | 177 WebP |
| Math | `public/data/math/tk-ycm.json` | TK (Penyisihan) | YCM | 30 | 20 WebP |
| Math | `public/data/math/sd-1.json` | SD Kelas 1 | CEO | 28 | 5 WebP |
| Math | `public/data/math/sd-1-jismo.json` | SD Kelas 1 (Spring 2026) | JISMO | 25 | 25 WebP |
| Math | `public/data/math/sd-1-wmi-prelim.json` | SD Kelas 1 (Prelim 2025) | WMI | 15 | 18 WebP |
| Math | `public/data/math/sd-1-2-koala.json` | SD Kelas 1–2 (Prelim & Mock Test) | KOALA | 50 | 18 WebP |
| Math | `public/data/math/sd-1-2-osi.json` | SD Kelas 1–2 (Final Provinsi) | OSI | 34 | 11 WebP |
| Math | `public/data/math/sd-1-2-seamo.json` | SD Kelas 1–2 (Paper A 2023–2025) | SEAMO | 75 | 83 WebP |
| Math | `public/data/math/sd-1-2-ycm.json` | SD Kelas 1–2 (Penyisihan) | YCM | 70 | 42 WebP |
| Science | `public/data/science/tk.json` | TK | YCM | 30 | 31 WebP |
| Science | `public/data/science/tk-ceo.json` | TK A/B & Final | CEO | 86 | 110 WebP |
| Science | `public/data/science/tk-corexis.json` | TK (Penyisihan 2026) | COREXIS | 26 | 14 WebP |
| Science | `public/data/science/tk-jso-final.json` | TK (Final Provinsi) | JSO | 19 | 33 WebP |
| Science | `public/data/science/tk-kmsi-final.json` | TK (Grand Final) | KMSI | 30 | 31 WebP |
| Science | `public/data/science/sd-1.json` | SD Kelas 1 | CEO | 36 | 6 WebP |
| Science | `public/data/science/sd-1-2-koala.json` | SD Kelas 1–2 (Prelim & Mock Test) | KOALA | 50 | 34 WebP |
| English | `public/data/english/tk.json` | TK | YCM | 30 | 63 WebP |
| English | `public/data/english/tk-ceo.json` | TK A/B & Final | CEO | 89 | 98 WebP |
| English | `public/data/english/tk-corexis.json` | TK (Penyisihan 2026) | COREXIS | 30 | 27 WebP |
| English | `public/data/english/tk-cosmii.json` | TK (Penyisihan 2026) | COSMII | 25 | 11 WebP |
| English | `public/data/english/tk-jso-final.json` | TK (Final Provinsi) | JSO | 25 | 18 WebP |
| English | `public/data/english/tk-kmsi-final.json` | TK (Grand Final) | KMSI | 30 | 46 WebP |
| English | `public/data/english/tk-osi-kota.json` | TK (Tingkat Kota) | OSI | 100 | 12 WebP |
| English | `public/data/english/tk-osi-provinsi.json` | TK (Tingkat Provinsi) | OSI | 100 | 56 WebP |
| English | `public/data/english/sd-1.json` | SD Kelas 1 | CEO | 37 | 10 WebP |
| English | `public/data/english/sd-1-2-koala.json` | SD Kelas 1–2 (Prelim & Trial) | KOALA | 50 | 18 WebP |
| **Total** | **37 shards** | — | — | **1664** | **1423 WebP** |

## Project Structure

```text
olympiade-area/
├── .gitignore                 # Excludes raw-pdfs/, bank-soal/, staging/, .agents/
├── .github/workflows/
│   └── deploy.yml             # Validates bank & deploys public/ to GitHub Pages
├── raw-pdfs/                  # [LOCAL ONLY, gitignored] Pilot source PDFs
├── staging/                   # [LOCAL ONLY, gitignored] Raw text, page PNGs, crops & drafts
├── scripts/                   # Local extraction, cropping, audio, icon & validation pipeline
│   ├── 01_extract_raw.py      # Extract text & render PNG pages (+ optional --embedded images)
│   ├── 02_crop_diagrams.py    # Crop/trim diagrams and export <= 600px .webp assets
│   ├── 03_validate_bank.py    # Schema/asset/audio validator, staging merger & index.json generator
│   ├── 04_generate_audio.py   # Phased Neural TTS MP3 generator (edge-tts + ffmpeg) & audio manifest
│   ├── requirements-audio.txt # Local-only Python deps for 04_generate_audio.py (edge-tts)
│   ├── stamp_sw.py            # Stamps deterministic SHELL_VERSION & DATA_VERSION into public/sw.js
│   └── generate_pwa_icons.py  # Generates offline PNG icons for PWA & iOS Home Screen
└── public/                    # Static PWA root deployed to GitHub Pages
    ├── index.html             # Single Hub Launcher
    ├── manifest.webmanifest   # Standalone PWA manifest & subject shortcuts
    ├── sw.js                  # Offline Service Worker
    ├── core/                  # Shared ES modules (audio, data-loader, progress, quiz, styles)
    ├── games/                 # Subject game wrappers (math-rocket, science-lab, english-quest)
    ├── data/                  # Auto-indexed sharded JSON question bank
    └── assets/                # PWA icons, WebP diagrams & pre-generated MP3 audio + manifest
```

## Local Preview

Serve `public/` locally with Python's built-in HTTP server:

```bash
python3 -m http.server 8080 -d public
```

Open `http://localhost:8080/` in your browser.

## Expanding the Question Bank

### Prerequisites
- Python 3.12+
- `poppler-utils` (`pdfinfo`, `pdftotext`, `pdftoppm`, `pdfimages`)
- `Pillow` with WebP support (required only for local `01_extract_raw.py`, `02_crop_diagrams.py`, and `generate_pwa_icons.py`; `03_validate_bank.py` uses only the Python standard library)

### 4-Step Pipeline for New PDFs

1. **Extract raw text, page PNGs, and embedded raster images:**
   ```bash
   python3 scripts/01_extract_raw.py "raw-pdfs/<paper>.pdf" --dpi 150 --embedded
   ```
   Outputs land in `staging/<slug>/text.md`, `staging/<slug>/pages/`, and `staging/<slug>/embedded/`.

2. **Author structured JSON & crop manifest in small batches (10–15 questions):**
   - Write `staging/<slug>/parsed.json` following schema v1.0 (`schemaVersion`, `shardId`, `subject`, `gradeBand`, `level`, `title`, `questions[]` with `prompt.ttsText`, optional `media`, 2–4 `options`, `answerId`, `answerMeta`, `hint`, and `explanation`).
   - Write `staging/<slug>/crops.json` using either normalized page boxes (`"page"`, `"box": [x1, y1, x2, y2]`) or direct embedded references (`"embedded"`, optional `"embeddedMask"`).

3. **Crop and compress diagrams to WebP (`<= 600px` wide):**
   ```bash
   python3 scripts/02_crop_diagrams.py staging/<slug>
   ```

4. **Validate strictly, merge into `public/data/`, and rebuild `public/data/index.json`:**
   ```bash
   python3 scripts/03_validate_bank.py --strict --merge staging/<slug>/parsed.json
   ```
   The Hub launcher, grade/competition filters, and subject games automatically discover new shards from `public/data/index.json`.

## Pre-Generated TTS Audio Pipeline

`scripts/04_generate_audio.py` generates phased, content-addressed **mono 24 kbps MP3** speech clips for question prompts (`prompt.ttsText`), hints (`hint`), story passages (`prompt.passage.ttsText` / `text`), and `SPEECH_PRESETS` feedback lines (`public/core/audio-engine.js`), and maps them in `public/assets/audio/manifest.json` without modifying shard JSON files. Questions or feedback lines without an entry in `manifest.json` (or uncached while offline) automatically fall back to the browser Web Speech API.

### Audio Generation Requirements
- **System binary:** `ffmpeg` with `libmp3lame` support (for mono 24 kHz / 24 kbps CBR MP3 transcoding).
- **Python package:** `edge-tts>=7.0.0` defined in `scripts/requirements-audio.txt` (local-only; CI validation in `03_validate_bank.py` remains 100% Python stdlib).
- **Network access:** Required only while running `04_generate_audio.py` to synthesize voices via Microsoft Edge Neural TTS (`id-ID-GadisNeural` for Indonesian prompts and all hints; `en-US-AnaNeural` for English prompts/passages).

Install the Python dependency into a gitignored local virtualenv:

```bash
python3 -m venv .venv
.venv/bin/pip install -r scripts/requirements-audio.txt
```

> On Debian/Ubuntu systems without `python3-venv` (`ensurepip`), create the environment without pip and install via system `pip3`:
> ```bash
> python3 -m venv --without-pip .venv
> pip3 --python .venv/bin/python install -r scripts/requirements-audio.txt
> ```

### Generating Audio in Batches

```bash
# Preview matching shards and deduplicated clip counts without generating files
.venv/bin/python scripts/04_generate_audio.py --shard tk-jso-final --dry-run

# Generate for a shard across all subjects (merges incrementally, updates manifest.json)
.venv/bin/python scripts/04_generate_audio.py --shard tk-jso-final

# Generate SPEECH_PRESETS feedback clips (id-ID & en-US) & delete orphan clips
.venv/bin/python scripts/04_generate_audio.py --feedback --prune

# Target a single subject/shard or an entire grade band (rate-limit-safe defaults: concurrency=2, delay=0.4s)
.venv/bin/python scripts/04_generate_audio.py --shard english/sd-1-2-koala
.venv/bin/python scripts/04_generate_audio.py --grade-band sd-1 --concurrency 2 --delay 0.4

# Optional flags: --subject, --all, --fields prompt hint passage, --concurrency, --delay, --force, --prune

# Use --dry-run to check number of clips before generate
# Use --force when text not changed but want to regenerate any way. eg., configuring voice/bitrate
# Use --prune to delete orphan clips
# Use --concurrency to control the number of concurrent requests
# Use --delay to control the delay between requests
# Use --fields to control the fields to generate audio for
# Use --all to generate audio for all fields
# Use --subject to generate audio for a specific subject
# Use --shard to generate audio for a specific shard
```

After generating or pruning clips, verify manifest and clip integrity using system Python:

```bash
python3 scripts/03_validate_bank.py --strict --check-index
```

## Deployment (GitHub Pages via GitHub Actions)

This repository deploys `public/` directly using **GitHub Actions Pages** (`.github/workflows/deploy.yml`) rather than maintaining a separate `gh-pages` branch.

### One-Time Repository Setup
1. Push the `main` branch to GitHub (`git push -u origin main`).
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.

On every push to `main` (or manual `workflow_dispatch`), GitHub Actions will:
1. Run `python3 scripts/03_validate_bank.py --strict --check-index`.
2. Upload `./public` as a Pages artifact.
3. Deploy live to `https://idoenk.github.io/olympiade-arena/`.

## License

The application source code and extraction scripts are licensed under the [MIT License](./LICENSE). Question bank content and adapted diagrams remain the property of their respective competition publishers and are included solely for personal educational practice.

