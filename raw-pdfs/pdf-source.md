# Raw PDF Sources

This directory (`raw-pdfs/`) is intentionally excluded from Git tracking so large exam PDFs are not committed to the repository.

## Google Drive Archive

Download the source PDFs used to build the question bank from the shared Google Drive folder:

- **Google Drive:** https://drive.google.com/drive/folders/1XmY7YkXVO2RS4qi09Ilew5KwxlBkt5X6?usp=sharing

## Scope

The PDFs in the archive cover **all Olympiad question bank shards** (`37` shards / `1,664` questions across **Math**, **Science**, and **English**):

- **Competitions included:** `CEO`, `COREXIS`, `COSMII`, `IOB`, `JISMO`, `JSO`, `KMSI`, `KOALA`, `OSI`, `SEAMO`, `WMI`, `YCM`
- **Grade bands:** TK (Kindergarten) and SD Kelas 1–2 (Grades 1–2)
- **Excluded:** Custom topic-based practice shards (`public/data/*/topic-*.json`, `20` shards / `483` questions) are authored separately and do not originate from these PDFs.

## Local Usage

1. Download the PDFs from the Google Drive link above into `raw-pdfs/`.
2. Follow the extraction and validation pipeline documented in [`README.md`](../README.md) (`scripts/01_extract_raw.py` through `scripts/04_generate_audio.py`).
