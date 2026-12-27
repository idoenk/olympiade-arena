#!/usr/bin/env python3
"""End-to-end Playwright smoke test for Olympiad Arena.

Verifies the core user journey across the Hub, Settings & Parent PIN gate,
all three quiz games (including the dual-mode Scratchpad and Exam Mode ticket
awards), the offline 3D Reward Hub (Garage, Circuit Race, Story Studio, and
time-lock unlock), zero external network requests, and mobile viewport layout.

Usage examples:
    python3 tests/verify_e2e.py
    python3 tests/verify_e2e.py --headed --slow-mo 150
    python3 tests/verify_e2e.py --shard sd-1 --timeout-ms 15000
"""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import threading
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
    """Parse CLI options for browser visibility, timeouts, and target shard."""
    parser = argparse.ArgumentParser(
        description="Run end-to-end Playwright smoke verification for Olympiad Arena."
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
        default=30000,
        help="Default Playwright action/wait timeout in milliseconds (default: 30000).",
    )
    parser.add_argument(
        "--shard",
        default="tk",
        help="Shard ID present across math, science, and english to test (default: tk).",
    )
    return parser.parse_args()


def answer_current_question(page) -> None:
    """Submit an answer for the active MCQ, multi-select, or sequence question."""
    page.wait_for_selector("#optsBox button")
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


def main() -> None:
    args = parse_args()
    index_data = json.loads((PUBLIC_DIR / "data" / "index.json").read_text(encoding="utf-8"))
    expected_total_questions = index_data["totalQuestions"]

    httpd, port = start_server()
    base = f"http://127.0.0.1:{port}"
    errors: list[str] = []
    external_reqs: list[str] = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=not args.headed, slow_mo=args.slow_mo)
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()
            page.set_default_timeout(args.timeout_ms)

            def on_console(msg) -> None:
                if msg.type == "error":
                    errors.append(f"console.error: {msg.text}")

            def on_pageerror(err) -> None:
                errors.append(f"pageerror: {err}")

            def on_request(req) -> None:
                if (
                    not req.url.startswith(base)
                    and not req.url.startswith("data:")
                    and not req.url.startswith("blob:")
                ):
                    external_reqs.append(req.url)

            page.on("console", on_console)
            page.on("pageerror", on_pageerror)
            page.on("request", on_request)

            # 1. Hub checks
            page.goto(f"{base}/", wait_until="networkidle")
            assert page.locator("#statQuestions").count() == 0, "#statQuestions should be removed"
            assert page.locator("#statStars").is_visible(), "#statStars should remain visible"
            assert page.locator("#statScore").is_visible(), "#statScore should remain visible"
            foot_text = page.locator("#footMeta").inner_text()
            expected_q_formatted = f"{expected_total_questions:,}".replace(",", ".")
            assert f"{expected_q_formatted} soal" in foot_text, (
                f"Expected {expected_q_formatted} soal in footer, got: {foot_text}"
            )
            assert page.locator("#rewardHubCard").is_visible(), "Reward Hub card should be visible"

            # Verify thousands formatting on Hub stats & coins
            page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1') || '{"version":1,"currentPlayerId":"guest-1","settings":{},"players":{"guest-1":{"id":"guest-1","name":"Juara Cilik","avatar":"🌟"}}}');
                const p = raw.players[raw.currentPlayerId];
                p.bestByShard = { 'math/tk': 1250 };
                p.coins = 2450;
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            page.reload(wait_until="networkidle")
            assert page.locator("#statScore").inner_text().strip() == "1.250", (
                f"Expected formatted #statScore '1.250', got {page.locator('#statScore').inner_text()!r}"
            )
            assert "2.450 Koin" in page.locator("#rewardCoinsChip").inner_text(), (
                f"Expected formatted coins '2.450 Koin', got {page.locator('#rewardCoinsChip').inner_text()!r}"
            )
            page.evaluate("localStorage.clear()")
            page.reload(wait_until="networkidle")

            # 2. Settings & Parent PIN setup + verification
            page.click("#settingsBtn")
            assert page.locator("#setShowStage").count() == 0, "setShowStage should be removed"
            page.fill("#setTicketMinutes", "4")
            page.fill("#setMinQuestionsTicket", "5")
            page.click(".settings-save")

            # Parent Gate Setup PIN
            page.wait_for_selector("#parentGateDialog[open]")
            page.fill("#pgNewPinInput", "1234")
            page.fill("#pgConfirmPinInput", "1234")
            page.click("#pgSetupForm button[type='submit']")
            page.wait_for_timeout(250)
            assert not page.locator("#settingsDialog").evaluate("el => el.open"), (
                "Settings should close after PIN setup"
            )

            # Re-open Settings, change accuracy, verify wrong PIN then right PIN
            page.click("#settingsBtn")
            page.fill("#setMinAccuracyTicket", "40")
            page.click(".settings-save")
            page.wait_for_selector("#parentGateDialog[open]")
            page.fill("#pgPinInput", "9999")
            page.click("#pgVerifyForm button[type='submit']")
            page.wait_for_selector("#pgVerifyErr:not([hidden])")
            page.fill("#pgPinInput", "1234")
            page.click("#pgVerifyForm button[type='submit']")
            page.wait_for_timeout(250)

            # Set Exam Mode + 5 questions per session for fast E2E test
            page.click("#settingsBtn")
            page.click("[data-gamemode-pill='exam']")
            page.fill("#setQuestionsPerSession", "5")
            page.click(".settings-save")
            page.wait_for_timeout(150)

            # 3. Math Rocket clean screen + Scratchpad + Exam Mode ticket award
            page.goto(f"{base}/games/math-rocket/?shard={args.shard}", wait_until="networkidle")
            assert page.locator("#stage").count() == 0, "Legacy #stage should be removed in math-rocket"
            assert page.locator("#scratchBtn").is_visible(), "Scratchpad button should be visible"

            # Test Scratchpad overlay & whiteboard
            page.click("#scratchBtn")
            page.wait_for_selector(".oa-scratch-overlay-canvas:not([hidden])")
            box = page.locator(".oa-scratch-overlay-canvas").bounding_box()
            page.mouse.move(box["x"] + 40, box["y"] + 40)
            page.mouse.down()
            page.mouse.move(box["x"] + 120, box["y"] + 90)
            page.mouse.up()
            page.click("[data-mode='whiteboard']")
            page.wait_for_selector(".oa-scratch-board-wrap:not([hidden])")
            wbox = page.locator(".oa-scratch-board-canvas").bounding_box()
            page.mouse.move(wbox["x"] + 30, wbox["y"] + 30)
            page.mouse.down()
            page.mouse.move(wbox["x"] + 100, wbox["y"] + 70)
            page.mouse.up()
            page.click("[data-close]")

            # Answer 5 questions in Exam Mode
            for i in range(5):
                answer_current_question(page)
                if i < 4:
                    page.click(".oa-exam-next-btn")
            page.click(".oa-exam-finish-btn")
            page.wait_for_selector("#confirmDialog[open]")
            page.click("#confirmOkBtn")
            page.wait_for_selector("#resultDialog[open]")
            assert page.locator("#resRewardBox").is_visible(), (
                "Reward summary should appear in result dialog"
            )

            # Ensure player has coins & ticket for Reward Hub test
            page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                const p = raw.players[raw.currentPlayerId];
                p.coins = Math.max(p.coins || 0, 150);
                p.ticketSeconds = Math.max(p.ticketSeconds || 0, 180);
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")

            # 4. Science Lab & English Quest clean screen checks
            page.goto(f"{base}/games/science-lab/?shard={args.shard}", wait_until="networkidle")
            assert page.locator("#stage").count() == 0, "Legacy #stage should be removed in science-lab"
            assert page.locator("#scratchBtn").is_visible()

            page.goto(f"{base}/games/english-quest/?shard={args.shard}", wait_until="networkidle")
            assert page.locator("#scratchBtn").is_visible()

            # 5. Reward Hub: 3D Garage, Snapshot, 3D Race 360 Spin, Story Studio, Lock & PIN Unlock
            page.goto(f"{base}/reward/", wait_until="networkidle")
            page.wait_for_selector("#rwCanvasHost canvas")
            assert not page.locator("#rwLockDialog").evaluate("el => el.open"), (
                "Reward Hub should be unlocked"
            )

            # Unlock a color in Garage
            page.click("[data-cat='colors']")
            page.locator(".rw-part-btn.locked").first.click()
            page.wait_for_timeout(200)
            page.click("#rwSnapBtn")
            page.wait_for_timeout(250)

            # Switch to 3D Race & trigger 360 Spin Takedown via Space on desktop
            page.click("#rwTabRace")
            page.wait_for_selector("#rwRaceHud:not([hidden])")
            assert not page.locator("#rwSpinBtn").is_visible(), (
                "#rwSpinBtn should be hidden on desktop"
            )
            page.wait_for_selector("#rwCountdownOverlay", state="hidden", timeout=8000)
            page.keyboard.press(" ")
            page.wait_for_timeout(300)

            # Switch to Story Studio, draw, add car sticker & bubble, add page, open reader
            page.click("#rwMainTabStory")
            page.wait_for_selector("#rwDrawCanvas")
            dbox = page.locator("#rwDrawCanvas").bounding_box()
            page.mouse.move(dbox["x"] + 50, dbox["y"] + 50)
            page.mouse.down()
            page.mouse.move(dbox["x"] + 180, dbox["y"] + 120)
            page.mouse.up()
            page.click("button:has-text('Mobilku')")
            page.click("button:has-text('Balon Kata')")
            sticker = page.locator(".rw-sticker-item.selected")
            sbox_before = sticker.bounding_box()
            assert sbox_before is not None, "Selected sticker should have a bounding box"
            sx = sbox_before["x"] + sbox_before["width"] / 2
            sy = sbox_before["y"] + sbox_before["height"] / 2
            page.mouse.move(sx, sy)
            page.mouse.down()
            page.mouse.move(sx + 90, sy - 50, steps=5)
            page.mouse.up()
            sbox_after = sticker.bounding_box()
            assert sbox_after is not None, "Dragged sticker should remain visible"
            assert sbox_after["x"] - sbox_before["x"] > 40, (
                f"Sticker should move right on drag: before={sbox_before}, after={sbox_after}"
            )
            assert sbox_before["y"] - sbox_after["y"] > 20, (
                f"Sticker should move up on drag: before={sbox_before}, after={sbox_after}"
            )
            assert page.locator("#rwStickerEdit").is_visible(), (
                "Sticker edit bar should remain visible after drag"
            )
            page.locator(".rw-starter-chip").first.click()
            page.click("#rwAddPageBtn")
            page.wait_for_timeout(200)
            assert page.locator(".rw-page-pill").count() == 2, "Should have 2 story pages"
            page.click("#rwReadBookBtn")
            page.wait_for_selector("#rwReader[open]")
            page.click("#rwReaderClose")

            # Test Lock Screen & Parent PIN Bonus Unlock
            page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                const p = raw.players[raw.currentPlayerId];
                p.ticketSeconds = 0;
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            page.wait_for_selector("#rwLockDialog[open]", timeout=3000)
            page.click("#rwParentUnlockBtn")
            page.wait_for_selector("#parentGateDialog[open]")
            page.fill("#pgPinInput", "1234")
            page.click("#pgVerifyForm button[type='submit']")
            page.wait_for_timeout(300)
            assert not page.locator("#rwLockDialog").evaluate("el => el.open"), (
                "Lock dialog should close after PIN bonus"
            )

            # 6. Mobile viewport overflow check
            page.set_viewport_size({"width": 390, "height": 844})
            for path in ["/", f"/games/math-rocket/?shard={args.shard}", "/reward/"]:
                page.goto(f"{base}{path}", wait_until="networkidle")
                overflow = page.evaluate(
                    "document.documentElement.scrollWidth > window.innerWidth"
                )
                assert not overflow, f"Horizontal overflow detected on mobile at {path}"

            browser.close()
    finally:
        httpd.shutdown()

    print("E2E_OK")
    print("ERRORS:", json.dumps(errors))
    print("EXTERNAL_REQS:", json.dumps(external_reqs))
    assert len(errors) == 0, f"Console/Page errors: {errors}"
    assert len(external_reqs) == 0, f"External requests detected: {external_reqs}"


if __name__ == "__main__":
    main()
