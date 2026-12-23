# Browser E2E & Regression Verification Guide

This guide documents the Playwright browser verification suites under `tests/`—their use cases, CLI parameters, usage examples, and when to run each script.

> **Execution rule:** Run Playwright suites **sequentially** (not in parallel) so headless Chromium WebGL/compositing processes do not contend for CPU and cause false timeouts.

## Prerequisites

- Python 3 with `playwright` and Chromium installed (`python3 -c "import playwright"`).
  - Note: `.venv/` is reserved for offline TTS audio generation (`scripts/requirements-audio.txt`); run browser tests with the Python interpreter that has `playwright` installed (typically `python3`).
- Each script starts its own ephemeral `127.0.0.1` HTTP server serving `public/` and shuts it down automatically on exit, so no separate dev server is required.
- All scripts resolve `public/` relative to the repository root and can be invoked from any working directory.

---

## 1. `tests/verify_e2e.py` — Full-App End-to-End Smoke Test

### Use Case
Validates the primary user journey across the entire PWA in a single pass (~20–25s):
- **Hub & Catalog:** Confirms `#statQuestions` is removed, `#statStars` and `#statScore` remain visible, `#footMeta` matches `totalQuestions` from `public/data/index.json`, and `#rewardHubCard` is visible.
- **Settings & Parent PIN Gate:** Sets up a Parent PIN, verifies wrong-PIN rejection and right-PIN acceptance, configures Time Ticket thresholds, and switches to Exam Mode.
- **Quiz Games & Scratchpad:** Loads `math-rocket`, `science-lab`, and `english-quest`, verifies legacy `#stage` removal, draws on both Scratchpad modes (overlay and whiteboard), completes a 5-question Exam Mode session, and checks `#resRewardBox`.
- **Reward Hub & Lock Flow:** Unlocks a car color, saves a car sticker, triggers 360° spin via `Space` on desktop, draws and adds stickers/speech bubbles in Story Studio, opens the Storybook Reader, triggers ticket expiration lock (`#rwLockDialog`), and unlocks bonus time via Parent PIN.
- **Offline & Mobile Safety:** Asserts zero console/page errors, zero external network requests, and zero horizontal overflow at `390x844`.

### Parameters

| Flag | Type | Default | Description |
| --- | --- | --- | --- |
| `--headed` | bool flag | `False` | Launch Chromium with a visible window for visual inspection. |
| `--slow-mo` | int (ms) | `0` | Delay each Playwright action by `N` ms when debugging visually. |
| `--timeout-ms` | int (ms) | `30000` | Default Playwright action and selector wait timeout. |
| `--shard` | string | `"tk"` | Shard ID tested across `math`, `science`, and `english` (must exist in all three subjects). |

### Usage Examples

```bash
python3 tests/verify_e2e.py
python3 tests/verify_e2e.py --headed --slow-mo 150
python3 tests/verify_e2e.py --shard sd-1 --timeout-ms 15000
```

### When to Run
- After changes to `public/index.html`, `public/core/settings-dialog.js`, `public/core/quiz-engine.js`, `public/core/scratchpad.js`, `public/core/result-dialog.js`, `public/games/*`, or `public/sw.js`.
- Before merging cross-cutting UI or navigation changes.

---

## 2. `tests/verify_edge_cases.py` — Edge Cases & Persistence Regression Test

### Use Case
Targets boundary conditions and browser storage persistence (~10s):
- **Forgot PIN Recovery:** Tests the 3-second hold on `#pgHoldResetBtn`, solves the generated multiplication challenge, and resets the Parent PIN.
- **Non-Qualifying Ticket Session:** Completes a 3-question session when `minQuestionsForTicket = 5` and verifies no Time Ticket is awarded and `#resRewardBtn` stays hidden.
- **Qualifying Ticket Session:** Looks up exact answers from `public/data/math/<shard>.json` (supporting `mcq`, `multi-select`, and `sequence` types), achieves 100% accuracy across 5 questions, and verifies the `+4 menit` Time Ticket award.
- **Story Studio IndexedDB Persistence:** Edits book title, caption, and page count, reloads the page, and confirms state persists in IndexedDB.

### Parameters

| Flag | Type | Default | Description |
| --- | --- | --- | --- |
| `--headed` | bool flag | `False` | Launch Chromium with a visible window. |
| `--slow-mo` | int (ms) | `0` | Delay each Playwright action by `N` ms. |
| `--timeout-ms` | int (ms) | `8000` | Default Playwright action and selector wait timeout. |
| `--shard` | string | `"tk"` | Math shard ID under `public/data/math/<shard>.json` used for ticket qualification checks. |

### Usage Examples

```bash
python3 tests/verify_edge_cases.py
python3 tests/verify_edge_cases.py --shard sd-1-2 --timeout-ms 12000
python3 tests/verify_edge_cases.py --headed --slow-mo 100
```

### When to Run
- After modifying `public/core/parent-gate.js`, `public/core/progress-store.js`, `public/core/story-store.js`, `public/core/result-dialog.js`, or `public/core/quiz-engine.js` scoring/ticket logic.

---

## 3. `tests/verify_reward_enhancements.py` — 3D Reward Hub Feature Suite

### Use Case
Deep verification of `/reward/` UI, 3D Garage/Race mechanics, and desktop vs. touch adaptation (~70s full run, ~20s with `--skip-finish`):
- **Garage UI & Layout:** Verifies tab labels (`🏎️ Balap Mobil`, `🔧 Garasi`, `🏁 Balap Sirkuit`, `📸 Simpan Stiker`, `🏁 Balapan`), `#rwCustStatus` placement between `#rwGrStage` and `#rwCustomizer`, centered `#rwSnapBtn`, `#rwGarageRaceBtn` shortcut, and `.rw-cust-items.colors` grid width toggling.
- **Timer & Audio Sync:** Confirms the playtime timer pauses (`⏸️`) in Garage, Countdown, and Finish Summary, counts down in Story Studio and active racing, and syncs mute state between `#rwAudioBtn` and `localStorage`.
- **In-Tab Canvas Maximize:** Verifies `#rwStageMaxBtn` expands `#rwGrStage` to fill the viewport without entering browser `F11` fullscreen (`document.fullscreenElement`), avoids overlapping `#rwRaceCoins`, keeps `Space` bound to 360° spin even when `#rwStageMaxBtn` is focused, and exits on `Escape`.
- **Countdown, Race Finish & Touch Context:** Verifies the `3-2-1` countdown, one-time desktop `Space` tip (`#rwCountdownTip` shown on race 1 and hidden on race 2), top-aligned incident banner, 2-lap Finish Summary dialog, and a separate touch context (`390x844`, `has_touch=True`) where `#rwSpinBtn` stays visible (`>= 44px` touch targets) and `#rwCountdownTip` stays hidden.

### Parameters

| Flag | Type | Default | Description |
| --- | --- | --- | --- |
| `--headed` | bool flag | `False` | Launch Chromium with a visible window. |
| `--slow-mo` | int (ms) | `0` | Delay each Playwright action by `N` ms. |
| `--timeout-ms` | int (ms) | `10000` | Default Playwright action and selector wait timeout. |
| `--skip-finish` | bool flag | `False` | Skip waiting ~50s for the 2-lap race finish dialog and second-race tip check during rapid UI iteration. |

### Usage Examples

```bash
python3 tests/verify_reward_enhancements.py
python3 tests/verify_reward_enhancements.py --skip-finish
python3 tests/verify_reward_enhancements.py --headed --slow-mo 100 --skip-finish
```

### When to Run
- After any change to `public/reward/index.html`, `public/reward/reward.js`, `public/reward/garage-race.js`, `public/reward/story-studio.js`, or `public/core/audio-menu.js`.
- Use `--skip-finish` while iterating on Garage/HUD layout, then run the full suite (without `--skip-finish`) before finishing.

---

## Quick Decision Matrix

| Changed Area | Recommended Commands (Sequential) |
| --- | --- |
| Question bank / diagrams / audio (`public/data/`, `public/assets/`) | `python3 scripts/03_validate_bank.py --strict --check-index` and `python3 scripts/stamp_sw.py --dry-run` |
| Hub, Quiz Engine, Settings, Scratchpad, or SW (`public/index.html`, `public/core/`, `public/games/`, `public/sw.js`) | `python3 tests/verify_e2e.py && python3 tests/verify_edge_cases.py` |
| Reward Hub (`public/reward/`) | `python3 tests/verify_reward_enhancements.py && python3 tests/verify_e2e.py` |
| Full pre-release / cross-cutting UI changes | `python3 tests/verify_e2e.py && python3 tests/verify_edge_cases.py && python3 tests/verify_reward_enhancements.py` |
