# Workspace Agent Guidelines

## Question Bank Authoring (Read Docs, Not Pipeline Scripts)

- **Do not read `scripts/01_extract_raw.py`–`04_generate_audio.py` or `scripts/stamp_sw.py`** when adding or updating question banks unless you are modifying the pipeline scripts or debugging a script failure.
- **Adding PDF / Olympiad question banks (`category: "olympiad"`):** Read [`docs/olympiad-bank-authoring.md`](./docs/olympiad-bank-authoring.md) first and follow its 5-stage workflow and schema contract.
- **Adding or expanding custom topic shards (`category: "topic"`):** Read [`docs/custom-topic-authoring.md`](./docs/custom-topic-authoring.md) first.

## Mandatory Verification Before Finishing Bank Changes

Run both commands after any change to `public/data/`, `public/assets/diagrams/`, or `public/assets/audio/`:

```bash
python3 scripts/03_validate_bank.py --strict --check-index
python3 scripts/stamp_sw.py --dry-run
```

## Local-Only Directories

`raw-pdfs/`, `bank-soal/`, `staging/`, `.venv/`, and `.agents/` are gitignored local directories—never commit them or move project files outside the repository.
