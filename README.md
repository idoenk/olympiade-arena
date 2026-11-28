# Olympiad Arena

An offline-first, zero-CDN **Single Hub Progressive Web App (PWA)** for early-childhood and primary Olympiad practice across **Math**, **Science**, and **English**, paired with a repeatable local Python pipeline for extracting sharded JSON question banks and compressed WebP diagrams from raw exam PDFs.

- **Live Deployment (GitHub Pages):** `https://idoenk.github.io/olympiade-arena/`
- **Target Devices:** iPad / iPhone (Safari Add to Home Screen), Android tablets/phones, and desktop browsers.

## Features

- **Single Hub PWA Launcher (`public/index.html`):** Unified home screen with child profile switcher, local device leaderboard, grade-band & competition filters, and an Add-to-Home-Screen installation guide.
- **100% Offline & Zero External CDNs:** All CSS, ES modules, SVG visuals, PWA icons, and WebP diagrams are self-hosted and cached by `public/sw.js` using strict relative paths for GitHub Pages subpath compatibility.
- **Three Themed Game Engines:**
  - **Misi Roket Matematika (`public/games/math-rocket/`):** Cosmic rocket battle with Boss HP bar and beam FX.
  - **Misi Lab Sains (`public/games/science-lab/`):** Junior science lab adventure against Dr. Kacau.
  - **English Island Quest (`public/games/english-quest/`):** Storybook island stepping-stone trail with bilingual audio controls (`en-US` question narration + `id-ID` hints).
- **Kid-Friendly Audio & Accessibility:** Web Audio API synthesized sound effects (no audio assets required), Web Speech API narration (`id-ID` and `en-US`) with voice speed presets (`0.85x`, `1.0x`, `1.2x`), Practice Mode (unlimited hearts), and high-contrast focus states.
- **Sharded Question Bank Architecture:** Questions are split by subject and grade band under `public/data/<subject>/<shard>.json` and indexed automatically via `public/data/index.json` so loading stays fast on tablets even as the bank grows to hundreds of questions.

## Current Pilot Question Bank

| Subject | Shard | Grade Band | Source | Questions | Diagrams |
| --- | --- | --- | --- | ---: | ---: |
| Math | `public/data/math/tk.json` | TK A & TK B | CEO | 30 | 21 WebP |
| Math | `public/data/math/sd-1.json` | SD Kelas 1 | CEO | 28 | 5 WebP |
| Science | `public/data/science/tk.json` | TK | YCM | 30 | 31 WebP |
| English | `public/data/english/tk.json` | TK | YCM | 30 | 63 WebP |
| **Total** | **4 shards** | — | — | **118** | **120 WebP** |

## Project Structure

```text
olympiade-area/
├── .gitignore                 # Excludes raw-pdfs/, bank-soal-pdfs/, staging/, .agents/
├── .github/workflows/
│   └── deploy.yml             # Validates bank & deploys public/ to GitHub Pages
├── raw-pdfs/                  # [LOCAL ONLY, gitignored] Pilot source PDFs
├── bank-soal-pdfs/            # [LOCAL ONLY, gitignored] Full Olympiad PDF corpus
├── staging/                   # [LOCAL ONLY, gitignored] Raw text, page PNGs, crops & drafts
├── scripts/                   # Local extraction, cropping, icon & validation pipeline
│   ├── 01_extract_raw.py      # Extract text & render PNG pages (+ optional --embedded images)
│   ├── 02_crop_diagrams.py    # Crop/trim diagrams and export <= 600px .webp assets
│   ├── 03_validate_bank.py    # Schema/asset validator, staging merger & index.json generator
│   └── generate_pwa_icons.py  # Generates offline PNG icons for PWA & iOS Home Screen
└── public/                    # Static PWA root deployed to GitHub Pages
    ├── index.html             # Single Hub Launcher
    ├── manifest.webmanifest   # Standalone PWA manifest & subject shortcuts
    ├── sw.js                  # Offline Service Worker
    ├── core/                  # Shared ES modules (audio, data-loader, progress, quiz, styles)
    ├── games/                 # Subject game wrappers (math-rocket, science-lab, english-quest)
    ├── data/                  # Auto-indexed sharded JSON question bank
    └── assets/                # PWA icons & compressed WebP question diagrams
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
   python3 scripts/01_extract_raw.py "bank-soal-pdfs/<paper>.pdf" --dpi 150 --embedded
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

