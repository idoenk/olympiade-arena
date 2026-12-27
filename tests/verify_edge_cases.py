#!/usr/bin/env python3
"""Playwright regression test for edge cases and persistence in Olympiad Arena.

Covers Parent PIN forgot/recovery (3-second hold + multiplication challenge),
non-qualifying vs. qualifying quiz sessions for Time Ticket awards, and
Story Studio IndexedDB persistence across full page reloads.

Usage examples:
    python3 tests/verify_edge_cases.py
    python3 tests/verify_edge_cases.py --headed --slow-mo 150
    python3 tests/verify_edge_cases.py --shard sd-1 --timeout-ms 12000
"""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import re
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT_DIR = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT_DIR / "public"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    """HTTP request handler that suppresses per-request console logs."""

    def log_message(self, format: str, *args: object) -> None:
        pass


def start_server() -> tuple[http.server.ThreadingHTTPServer, int]:
    """Start an ephemeral local HTTP server serving the public/ directory."""
    handler = functools.partial(QuietHandler, directory=str(PUBLIC_DIR))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    httpd.daemon_threads = True
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def parse_args() -> argparse.Namespace:
    """Parse CLI options for browser visibility, timeouts, and math shard."""
    parser = argparse.ArgumentParser(
        description="Run Playwright edge-case and persistence regression tests."
    )
    parser.add_argument(
        "--headed",
        action="store_true",
        help="Launch Chromium with a visible window instead of headless mode.",
    )
    parser.add_argument(
        "--slow-mo",
        type=int,
        default=0,
        help="Delay Playwright actions by N milliseconds for visual debugging (default: 0).",
    )
    parser.add_argument(
        "--timeout-ms",
        type=int,
        default=8000,
        help="Default Playwright action/wait timeout in milliseconds (default: 8000).",
    )
    parser.add_argument(
        "--shard",
        default="tk",
        help="Math shard ID used for ticket qualification tests (default: tk).",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    t0 = time.time()

    def log(msg: str) -> None:
        print(f"[{time.time() - t0:.2f}s] {msg}", flush=True)

    httpd, port = start_server()
    base = f"http://127.0.0.1:{port}"
    errors: list[str] = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=not args.headed, slow_mo=args.slow_mo)
            page = browser.new_page(viewport={"width": 1280, "height": 800})
            page.set_default_timeout(args.timeout_ms)
            page.on(
                "console",
                lambda m: errors.append(f"console.error: {m.text}") if m.type == "error" else None,
            )
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

            # 1. Setup PIN 1234, then test Forgot PIN 3s hold + multiplication recovery
            log("1. Testing Forgot PIN recovery...")
            page.goto(f"{base}/", wait_until="networkidle")
            page.wait_for_selector("#subjectCards .subj-card")
            page.click("#settingsBtn")
            page.wait_for_selector("#settingsDialog[open]")
            page.click("#manageParentPinBtn")
            page.wait_for_selector("#parentGateDialog[open]")
            page.fill("#pgNewPinInput", "1234")
            page.fill("#pgConfirmPinInput", "1234")
            page.click("#pgSetupForm button[type='submit']")
            page.wait_for_selector("#parentGateDialog", state="hidden")

            page.click("#manageParentPinBtn")
            page.wait_for_selector("#parentGateDialog[open]")
            page.wait_for_timeout(250)
            hold_btn = page.locator("#pgHoldResetBtn")
            box = hold_btn.bounding_box()
            page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            page.mouse.down()
            page.wait_for_selector("#pgRecoverForm:not([hidden])", timeout=12000)
            page.mouse.up()
            q_text = page.locator("#pgMathLabel").inner_text()
            match = re.search(r"(\d+)\s*×\s*(\d+)", q_text)
            assert match, f"Unexpected math challenge: {q_text}"
            ans = int(match.group(1)) * int(match.group(2))
            page.fill("#pgMathInput", str(ans))
            page.click("#pgRecoverForm button[type='submit']")
            page.wait_for_selector("#pgSetupForm:not([hidden])")
            page.fill("#pgNewPinInput", "5678")
            page.fill("#pgConfirmPinInput", "5678")
            page.click("#pgSetupForm button[type='submit']")
            page.wait_for_selector("#parentGateDialog", state="hidden")
            page.click(".settings-close-btn")
            log("1. PIN recovery OK")

            # 2. Test non-qualifying session (3 questions < min 5)
            log("2. Testing non-qualifying session...")
            page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                raw.settings.questionsPerSession = 3;
                raw.settings.minQuestionsForTicket = 5;
                raw.settings.minAccuracyForTicket = 50;
                raw.settings.gameMode = 'exam';
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            page.goto(f"{base}/games/math-rocket/?shard={args.shard}", wait_until="networkidle")
            for i in range(3):
                page.wait_for_selector("#optsBox button")
                page.wait_for_timeout(120)
                if page.locator("#optsBox .oa-opt").count() > 0:
                    page.locator("#optsBox .oa-opt").first.click()
                    if page.locator("#optsBox .oa-multi-check").count() > 0:
                        page.click("#optsBox .oa-multi-check")
                elif page.locator("#optsBox .oa-seq-tile").count() > 0:
                    while (
                        page.locator("#optsBox .oa-seq-slot.empty").count() > 0
                        and page.locator("#optsBox .oa-seq-tile:not(:disabled)").count() > 0
                    ):
                        page.locator("#optsBox .oa-seq-tile:not(:disabled)").first.click()
                    page.click("#optsBox .oa-seq-check")
                if i < 2:
                    page.click(".oa-exam-next-btn")
            page.click(".oa-exam-finish-btn")
            page.wait_for_selector("#confirmDialog[open]")
            page.click("#confirmOkBtn")
            page.wait_for_selector("#resultDialog[open]")
            reward_txt = page.locator("#resRewardBox").inner_text()
            assert "minimal 5 soal" in reward_txt, f"Expected min questions notice, got: {reward_txt}"
            assert page.locator("#resRewardBtn").is_hidden(), (
                "Reward button should stay hidden when ticketSeconds == 0"
            )
            log("2. Non-qualifying OK")

            # 3. Test qualifying session (5 questions, 100% accuracy via shard answer lookup)
            log("3. Testing qualifying session...")
            shard_data = page.evaluate(
                """async (shardId) => {
                    const res = await fetch(`../../data/math/${shardId}.json`);
                    return await res.json();
                }""",
                args.shard,
            )
            q_map = {q["prompt"]["text"]: q for q in shard_data["questions"]}
            page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                raw.settings.questionsPerSession = 5;
                raw.settings.ticketMinutesPerSession = 4;
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            page.goto(f"{base}/games/math-rocket/?shard={args.shard}", wait_until="networkidle")
            for i in range(5):
                page.wait_for_selector("#optsBox button")
                page.wait_for_timeout(120)
                q_prompt = page.locator("#qtxt").inner_text()
                q_obj = q_map.get(q_prompt, {})
                if q_obj.get("type") == "sequence":
                    tokens = q_obj.get("sequence", {}).get("tokens", [])
                    for tok in tokens:
                        if page.locator("#optsBox .oa-seq-slot.empty").count() == 0:
                            break
                        tile = page.locator("#optsBox .oa-seq-tile:not(:disabled)", has_text=tok).first
                        if tile.count() > 0:
                            tile.click()
                    page.click("#optsBox .oa-seq-check")
                elif q_obj.get("type") == "multi-select":
                    for aid in q_obj.get("answerIds", []):
                        page.locator(f"#optsBox .oa-opt[data-opt-id='{aid}']").click()
                    page.click("#optsBox .oa-multi-check")
                else:
                    correct_id = q_obj.get("answerId")
                    if correct_id:
                        page.locator(f"#optsBox .oa-opt[data-opt-id='{correct_id}']").click()
                    else:
                        page.locator("#optsBox .oa-opt").first.click()
                if i < 4:
                    page.click(".oa-exam-next-btn")
            page.click(".oa-exam-finish-btn")
            page.wait_for_selector("#confirmDialog[open]")
            page.click("#confirmOkBtn")
            page.wait_for_selector("#resultDialog[open]")
            reward_txt2 = page.locator("#resRewardBox").inner_text()
            assert "+4 menit Tiket Ruang Hadiah" in reward_txt2, (
                f"Expected +4 menit ticket, got: {reward_txt2}"
            )
            assert page.locator("#resRewardBtn").is_visible(), (
                "Reward button should be visible after qualifying session"
            )
            log("3. Qualifying OK")

            # Helper for normalized prompt lookup (handles plain text and rich HTML equations)
            def norm_prompt(txt):
                return re.sub(r"\s+", " ", (txt or "").strip())

            q_map_norm = {}
            for q in shard_data["questions"]:
                q_map_norm[norm_prompt(q["prompt"].get("text"))] = q
                if q["prompt"].get("html"):
                    q_map_norm[norm_prompt(re.sub(r"<[^>]+>", " ", q["prompt"]["html"]))] = q

            def click_answer(q_obj, wrong=False):
                if q_obj.get("type") == "sequence":
                    tokens = q_obj.get("sequence", {}).get("tokens", [])
                    pick_tokens = list(reversed(tokens)) if wrong else tokens
                    for tok in pick_tokens:
                        if page.locator("#optsBox .oa-seq-slot.empty").count() == 0:
                            break
                        tile = page.locator("#optsBox .oa-seq-tile:not(:disabled)", has_text=tok).first
                        if tile.count() > 0:
                            tile.click()
                    if page.locator("#optsBox .oa-seq-check").is_visible():
                        page.click("#optsBox .oa-seq-check")
                elif q_obj.get("type") == "multi-select":
                    answer_ids = set(q_obj.get("answerIds", []))
                    if wrong:
                        wrong_opt = next((o["id"] for o in q_obj.get("options", []) if o["id"] not in answer_ids), None)
                        if wrong_opt:
                            page.locator(f"#optsBox .oa-opt[data-opt-id='{wrong_opt}']").click()
                        else:
                            page.locator("#optsBox .oa-opt").first.click()
                    else:
                        for aid in q_obj.get("answerIds", []):
                            page.locator(f"#optsBox .oa-opt[data-opt-id='{aid}']").click()
                    if page.locator("#optsBox .oa-multi-check").is_visible():
                        page.click("#optsBox .oa-multi-check")
                else:
                    correct_id = q_obj.get("answerId")
                    if wrong:
                        wrong_opt = next((o["id"] for o in q_obj.get("options", []) if o["id"] != correct_id), None)
                        if wrong_opt:
                            page.locator(f"#optsBox .oa-opt[data-opt-id='{wrong_opt}']").click()
                        else:
                            page.locator("#optsBox .oa-opt").first.click()
                    elif correct_id:
                        page.locator(f"#optsBox .oa-opt[data-opt-id='{correct_id}']").click()
                    else:
                        page.locator("#optsBox .oa-opt").first.click()

            # 3b. Instant Mode: losing the last heart on the final question still awards ticket
            log("3b. Testing Instant Mode last-question heart depletion...")
            page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                raw.settings.gameMode = 'instant';
                raw.settings.maxHearts = 1;
                raw.settings.questionsPerSession = 5;
                raw.settings.ticketMinutesPerSession = 3;
                raw.players[raw.currentPlayerId].ticketSeconds = 0;
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            page.goto(f"{base}/games/math-rocket/?shard={args.shard}", wait_until="networkidle")
            for i in range(5):
                page.wait_for_selector("#optsBox button:not(:disabled)")
                q_obj = q_map_norm.get(norm_prompt(page.locator("#qtxt").inner_text()), {})
                click_answer(q_obj, wrong=(i == 4))
                if i < 4:
                    page.wait_for_timeout(1600)
            page.wait_for_selector(".oa-next-btn:visible")
            assert "Lihat Hasil" in page.locator(".oa-next-btn").inner_text()
            page.click(".oa-next-btn")
            page.wait_for_selector("#resultDialog[open]")
            reward_txt3 = page.locator("#resRewardBox").inner_text()
            assert "+3 menit Tiket Ruang Hadiah" in reward_txt3, (
                f"Expected ticket even after losing last heart on final question, got: {reward_txt3}"
            )
            assert page.locator("#resRewardBtn").is_visible(), (
                "Reward button should be visible after completing final question"
            )
            log("3b. Instant Mode last-question heart depletion OK")

            # 3c. Daily quota exhausted shows clear saved-for-tomorrow notice
            log("3c. Testing daily quota exhausted feedback...")
            page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                const p = raw.players[raw.currentPlayerId];
                const d = new Date();
                const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                raw.settings.gameMode = 'exam';
                raw.settings.questionsPerSession = 5;
                raw.settings.dailyQuotaMinutes = 15;
                raw.settings.ticketMinutesPerSession = 3;
                p.dailyUsage = { date: today, usedSeconds: 15 * 60 };
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            page.goto(f"{base}/games/math-rocket/?shard={args.shard}", wait_until="networkidle")
            for i in range(5):
                page.wait_for_selector("#optsBox button")
                page.wait_for_timeout(100)
                q_obj = q_map_norm.get(norm_prompt(page.locator("#qtxt").inner_text()), {})
                click_answer(q_obj, wrong=False)
                if i < 4:
                    page.click(".oa-exam-next-btn")
            page.click(".oa-exam-finish-btn")
            page.wait_for_selector("#confirmDialog[open]")
            page.click("#confirmOkBtn")
            page.wait_for_selector("#resultDialog[open]")
            reward_txt4 = page.locator("#resRewardBox").inner_text()
            assert "Tiket disimpan untuk besok" in reward_txt4, (
                f"Expected daily quota exhausted ticket notice, got: {reward_txt4}"
            )
            assert page.locator("#resRewardBtn").is_hidden(), (
                "Reward button should stay hidden when daily quota is exhausted"
            )
            # Reset daily usage & verify Hub reloads fresh ticket on click
            page.goto(f"{base}/", wait_until="networkidle")
            page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                const p = raw.players[raw.currentPlayerId];
                p.dailyUsage.usedSeconds = 0;
                p.ticketSeconds = 180;
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            page.click("#rewardOpenBtn")
            page.wait_for_selector("#rwMainTabStory")
            assert not page.locator("#rwLockDialog").evaluate("el => el.open"), (
                "Hub #rewardOpenBtn should reload fresh ticket state and open Reward Hub unlocked"
            )
            log("3c. Daily quota feedback & Hub reload sync OK")

            # 4. Test Story Studio IndexedDB persistence across reload
            log("4. Testing Story Studio IndexedDB persistence...")
            page.goto(f"{base}/reward/", wait_until="networkidle")
            page.wait_for_selector("#rwMainTabStory")
            page.click("#rwMainTabStory")
            page.fill("#rwBookTitle", "Petualangan Mobil Merah")
            page.fill("#rwCaptionInput", "Mobilku melaju cepat!")
            page.click("#rwAddPageBtn")
            page.wait_for_timeout(600)
            page.reload(wait_until="load")
            page.wait_for_selector("#rwMainTabStory")
            page.click("#rwMainTabStory")
            page.wait_for_timeout(300)
            assert page.locator("#rwBookTitle").input_value() == "Petualangan Mobil Merah"
            assert page.locator(".rw-page-pill").count() == 2
            log("4. Story Studio IndexedDB OK")

            browser.close()
    finally:
        httpd.shutdown()

    log("ALL_EDGE_CASES_PASSED")
    print("ERRORS:", json.dumps(errors))
    assert len(errors) == 0, f"Errors: {errors}"


if __name__ == "__main__":
    main()
