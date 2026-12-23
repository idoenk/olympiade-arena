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

## Browser E2E & Regression Verification

- **UI, quiz engine, settings, Reward Hub, or Service Worker changes (`public/index.html`, `public/core/`, `public/games/`, `public/reward/`, `public/sw.js`):** Read [`docs/e2e-verification-tests.md`](./docs/e2e-verification-tests.md) for each script's use case, CLI parameters, usage examples, and when to run them.
- Run the Playwright suites sequentially (never concurrently, to avoid headless WebGL/CPU contention):

```bash
python3 tests/verify_e2e.py
python3 tests/verify_edge_cases.py
python3 tests/verify_reward_enhancements.py
```

## Local-Only Directories

`raw-pdfs/`, `bank-soal/`, `staging/`, `.venv/`, and `.agents/` are gitignored local directories—never commit them or move project files outside the repository.
