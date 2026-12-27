#!/usr/bin/env python3
"""Playwright feature verification suite for the 3D Reward Hub (/reward/).

Validates Garage & Race UI labels, customizer status placement, centered
sticker button, Balapan shortcut, color grid class toggling, timer pause/resume
states, audio mute sync, in-tab canvas maximize/Escape, 3-2-1 countdown with
one-time desktop Space tip, 2-lap race finish summary, and touch-device controls.

Usage examples:
    python3 tests/verify_reward_enhancements.py
    python3 tests/verify_reward_enhancements.py --skip-finish
    python3 tests/verify_reward_enhancements.py --headed --slow-mo 100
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
    """Parse CLI options for browser visibility, timeouts, and race duration."""
    parser = argparse.ArgumentParser(
        description="Run Playwright feature verification for the 3D Reward Hub."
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
        default=10000,
        help="Default Playwright action/wait timeout in milliseconds (default: 10000).",
    )
    parser.add_argument(
        "--skip-finish",
        action="store_true",
        help="Skip waiting ~50s for the 2-lap race finish dialog and second-race tip check.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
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

            # 1. Check Hub label & seed coins + ticket
            page.goto(f"{base}/", wait_until="networkidle")
            page.wait_for_selector("#rewardHubCard")
            hub_title = page.locator("#rewardHubCard h3").inner_text()
            assert "Garasi Mobil & Studio Cerita" in hub_title, f"Unexpected hub title: {hub_title}"
            assert "3D" not in hub_title, f"Should not contain 3D: {hub_title}"

            page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1') || 'null') || {
                    version: 1,
                    currentPlayerId: 'guest-1',
                    settings: { rewardEnabled: true, mute: false },
                    players: {
                        'guest-1': { id: 'guest-1', name: 'Juara Cilik', avatar: '🌟', coins: 0, ticketSeconds: 0 }
                    }
                };
                const pl = raw.players[raw.currentPlayerId];
                pl.coins = 250;
                pl.ticketSeconds = 120;
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")

            # 2. Open /reward/ and verify labels, customizer status placement, centered snap btn, Balapan alias, + Garage timer pause
            page.goto(f"{base}/reward/", wait_until="networkidle")
            page.wait_for_selector("#rwCanvasHost canvas")
            assert page.locator("#rwMainTabGarage").inner_text().strip() == "🏎️ Balap Mobil"
            assert page.locator("#rwTabGarage").inner_text().strip() == "🔧 Garasi"
            assert page.locator("#rwTabRace").inner_text().strip() == "🏁 Balap Sirkuit"
            assert page.locator("#rwSnapBtn").inner_text().strip() == "📸 Simpan Stiker"
            assert page.locator("#rwGarageRaceBtn").inner_text().strip() == "🏁 Balapan"

            # Verify #rwCustStatus sits between #rwGrStage and #rwCustomizer
            pos_check = page.evaluate("""() => {
                const st = document.getElementById('rwGrStage').getBoundingClientRect();
                const cs = document.getElementById('rwCustStatus').getBoundingClientRect();
                const cu = document.getElementById('rwCustomizer').getBoundingClientRect();
                const snap = document.getElementById('rwSnapBtn').getBoundingClientRect();
                const raceBtn = document.getElementById('rwGarageRaceBtn').getBoundingClientRect();
                return {
                    between: st.bottom <= cs.top + 1 && cs.bottom <= cu.top + 1,
                    snapCenterDiff: Math.abs((snap.left + snap.width / 2) - (st.left + st.width / 2)),
                    raceRightOfSnap: raceBtn.left >= snap.right
                };
            }""")
            assert pos_check["between"], (
                f"#rwCustStatus should sit between #rwGrStage and #rwCustomizer: {pos_check}"
            )
            assert pos_check["snapCenterDiff"] < 20, (
                f"#rwSnapBtn should be centered in stage: {pos_check}"
            )
            assert pos_check["raceRightOfSnap"], (
                f"#rwGarageRaceBtn should sit to the right of #rwSnapBtn: {pos_check}"
            )

            # Verify #rwCustStatus updates visibly on snap & locked item + 8 biomes + weather switch
            page.click("#rwSnapBtn")
            page.wait_for_timeout(150)
            assert "Stiker mobil tersimpan" in page.locator("#rwCustStatus").inner_text()
            assert not page.locator("#rwBiomeTools").is_visible(), (
                "#rwBiomeTools should be hidden outside Lintasan tab"
            )
            page.click("[data-cat='biomes']")
            assert page.locator("#rwBiomeTools").is_visible(), (
                "#rwBiomeTools weather toggle should be visible in Lintasan tab"
            )
            assert page.locator("#rwCustItems .rw-part-btn").count() == 8, (
                "Expected 8 track biomes in Lintasan tab"
            )
            biomes_text = page.locator("#rwCustItems").inner_text()
            for track_name in ("Puncak Salju", "Kota Neon", "Gua Kristal", "3 Lap"):
                assert track_name in biomes_text, f"Missing {track_name} in Lintasan tab"
            # Toggle weather switch off and back on, verifying localStorage persistence
            assert page.locator("#rwWeatherSwitch").is_checked()
            page.click("#rwWeatherSwitch")
            page.wait_for_timeout(100)
            weather_off = page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                return raw.players[raw.currentPlayerId].carConfig.weatherEnabled;
            }""")
            assert weather_off is False, "Expected weatherEnabled=false in localStorage"
            page.click("#rwWeatherSwitch")
            page.wait_for_timeout(100)
            weather_on = page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                return raw.players[raw.currentPlayerId].carConfig.weatherEnabled;
            }""")
            assert weather_on is True, "Expected weatherEnabled=true in localStorage"

            page.locator(".rw-part-btn.locked").last.click()
            page.wait_for_timeout(150)
            assert "Koin belum cukup" in page.locator("#rwCustStatus").inner_text()
            page.click("[data-cat='bodies']")
            assert not page.locator("#rwBiomeTools").is_visible(), (
                "#rwBiomeTools should hide when leaving Lintasan tab"
            )

            # Verify .rw-cust-items.colors class toggle & narrower grid column width
            assert not page.locator("#rwCustItems").evaluate(
                "el => el.classList.contains('colors')"
            ), "Initial bodies tab should not have .colors class"
            assert page.locator("#rwCustItems").get_attribute("data-cat") == "bodies"
            body_item_w = page.locator("#rwCustItems .rw-part-btn").first.bounding_box()["width"]
            page.click("[data-cat='colors']")
            assert page.locator("#rwCustItems").evaluate(
                "el => el.classList.contains('colors')"
            ), "Colors tab should add .colors class"
            assert page.locator("#rwCustItems").get_attribute("data-cat") == "colors"
            color_item_w = page.locator("#rwCustItems .rw-part-btn").first.bounding_box()["width"]
            assert color_item_w < body_item_w, (
                f"Expected narrower color items ({color_item_w}) than body items ({body_item_w})"
            )
            page.click("[data-cat='bodies']")
            assert not page.locator("#rwCustItems").evaluate(
                "el => el.classList.contains('colors')"
            ), "Switching back to bodies should remove .colors class"

            assert "paused" in (page.locator("#rwTimerBadge").get_attribute("class") or ""), (
                "Timer should be paused in Garage"
            )
            assert "⏸️" in page.locator("#rwTimerBadge").inner_text()
            page.wait_for_timeout(2200)
            sec_after_garage = page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                return raw.players[raw.currentPlayerId].ticketSeconds;
            }""")
            assert sec_after_garage == 120, (
                f"Timer should stay paused in Garage, got {sec_after_garage}"
            )

            # 3. Switch to Story Studio -> timer should run
            page.click("#rwMainTabStory")
            page.wait_for_timeout(2300)
            sec_after_story = page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                return raw.players[raw.currentPlayerId].ticketSeconds;
            }""")
            assert sec_after_story < 120, (
                f"Timer should count down in Story Studio, got {sec_after_story}"
            )

            # 4. Switch back to Garage & test Mobil tab + direct Audio Mute toggle (no dropdown popover)
            page.click("#rwMainTabGarage")
            page.wait_for_timeout(200)
            assert page.locator("#rwCustCats [data-cat='bodies']").inner_text().strip() == "Mobil"
            assert page.locator("#rwCustItems .rw-part-btn").count() == 7, (
                "Expected 7 vehicle models in Mobil tab"
            )
            cars_text = page.locator("#rwCustItems").inner_text()
            for car_name in ("Truk Pemadam", "Mobil Polisi", "Ambulans", "Mobil Formula"):
                assert car_name in cars_text, f"Missing {car_name} in Mobil tab"
            assert "paused" in (page.locator("#rwTimerBadge").get_attribute("class") or "")
            assert page.locator("#rwAudioBtn").inner_text().strip() == "🔊"
            page.click("#rwAudioBtn")
            page.wait_for_timeout(150)
            assert page.locator("#oaPopoverSoundSwitch").count() == 0, (
                "Reward page #rwAudioBtn should toggle mute directly without opening speed popover"
            )
            muted = page.evaluate(
                "() => JSON.parse(localStorage.getItem('olympiadArenaV1')).settings.mute"
            )
            assert muted is True, "Mute setting should be true"
            assert page.locator("#rwAudioBtn").inner_text().strip() == "🔇"
            page.click("#rwAudioBtn")
            page.wait_for_timeout(150)
            muted2 = page.evaluate(
                "() => JSON.parse(localStorage.getItem('olympiadArenaV1')).settings.mute"
            )
            assert muted2 is False, "Mute setting should be false after unmute"
            assert page.locator("#rwAudioBtn").inner_text().strip() == "🔊"

            # 5. Test In-Tab Canvas Maximize in Garage (without F11 fullscreen)
            assert not page.locator("#rwSpinBtn").is_visible(), (
                "#rwSpinBtn should be hidden on desktop"
            )
            page.click("#rwStageMaxBtn")
            page.wait_for_timeout(150)
            max_info = page.evaluate("""() => {
                const st = document.getElementById('rwGrStage');
                const r = st.getBoundingClientRect();
                const c = document.querySelector('#rwCanvasHost canvas').getBoundingClientRect();
                return {
                    hasClass: st.classList.contains('is-maximized'),
                    pressed: document.getElementById('rwStageMaxBtn').getAttribute('aria-pressed'),
                    fsEl: Boolean(document.fullscreenElement),
                    w: Math.round(r.width),
                    h: Math.round(r.height),
                    cw: Math.round(c.width),
                    ch: Math.round(c.height)
                };
            }""")
            assert max_info["hasClass"] and max_info["pressed"] == "true", (
                f"Expected maximized stage: {max_info}"
            )
            assert not max_info["fsEl"], "Should NOT enter browser F11 fullscreenElement"
            assert max_info["w"] == 1280 and max_info["h"] == 800, (
                f"Expected full viewport stage: {max_info}"
            )
            assert max_info["cw"] == 1280 and max_info["ch"] == 800, (
                f"Expected resized canvas: {max_info}"
            )
            page.keyboard.press("Escape")
            page.wait_for_timeout(150)
            assert not page.locator("#rwGrStage").evaluate(
                "el => el.classList.contains('is-maximized')"
            ), "Escape should exit maximize"

            # 6. Start Race via #rwGarageRaceBtn alias -> verify 3-2-1 countdown, one-time desktop Space tip, & timer pause
            page.click("#rwGarageRaceBtn")
            page.wait_for_selector("#rwCountdownOverlay:not([hidden])")
            assert not page.locator("#rwCustStatus").is_visible(), (
                "#rwCustStatus should hide during race"
            )
            cd_text = page.locator("#rwCountdownNum").inner_text().strip()
            assert cd_text in ("3", "2", "1"), f"Expected countdown number, got: {cd_text}"
            assert page.locator("#rwCountdownTip").is_visible(), (
                "Desktop spin tip should appear on first race countdown"
            )
            assert "Spasi" in page.locator("#rwCountdownTip").inner_text()
            assert not page.locator("#rwSpinBtn").is_visible(), (
                "#rwSpinBtn should stay hidden on desktop"
            )
            assert "paused" in (page.locator("#rwTimerBadge").get_attribute("class") or ""), (
                "Timer should pause during countdown"
            )

            # Wait for countdown to finish and race to start
            page.wait_for_selector("#rwCountdownOverlay", state="hidden", timeout=8000)
            page.wait_for_timeout(300)
            banner_box = page.locator("#rwRaceBanner").bounding_box()
            stage_box = page.locator(".rw-gr-stage").bounding_box()
            assert banner_box and stage_box, "Banner and stage should have bounding boxes"
            assert banner_box["y"] < stage_box["y"] + stage_box["height"] * 0.35, (
                f"Banner should sit near top, got y={banner_box['y']} vs stage={stage_box}"
            )
            banner_style = page.evaluate("""() => {
                const cs = getComputedStyle(document.getElementById('rwRaceBanner'));
                return { bg: cs.backgroundColor, fs: parseFloat(cs.fontSize) };
            }""")
            assert banner_style["fs"] <= 14.5, (
                f"Banner font size should be compact, got {banner_style['fs']}"
            )
            assert "0.94" in banner_style["bg"] or "0.9" in banner_style["bg"], (
                f"Expected high-opacity dark bg, got {banner_style['bg']}"
            )

            page.wait_for_timeout(1200)
            assert "paused" not in (page.locator("#rwTimerBadge").get_attribute("class") or ""), (
                "Timer should run during active race"
            )
            lap_txt = page.locator("#rwRaceLap").inner_text().strip()
            pos_txt = page.locator("#rwRacePos").inner_text().strip()
            td_txt = page.locator("#rwRaceTakedown").inner_text().strip()
            assert lap_txt == "🏁 1/2", f"Expected icon-only lap pill, got {lap_txt!r}"
            assert pos_txt.startswith("🏆 #") and "Posisi" not in pos_txt, (
                f"Expected icon-only position pill without 'Posisi', got {pos_txt!r}"
            )
            assert td_txt.startswith("💥 ") and "Takedown" not in td_txt, (
                f"Expected icon-only takedown pill without 'Takedown', got {td_txt!r}"
            )
            assert page.locator("#rwProgTrack .rw-prog-dot").count() == 7, (
                "Expected 7 dots (6 AI + 1 player) on track progress strip"
            )
            assert page.locator("#rwProgTrack .rw-prog-dot.player").count() == 1

            # Maximize during race, verify HUD doesn't overlap max button, press Space while max button focused
            page.click("#rwStageMaxBtn")
            page.wait_for_timeout(150)
            overlap = page.evaluate("""() => {
                const mb = document.getElementById('rwStageMaxBtn').getBoundingClientRect();
                const coins = document.getElementById('rwRaceCoins').getBoundingClientRect();
                return !(coins.right <= mb.left || coins.left >= mb.right || coins.bottom <= mb.top || coins.top >= mb.bottom);
            }""")
            assert not overlap, "#rwRaceCoins should not overlap #rwStageMaxBtn"
            page.keyboard.down("ArrowRight")
            page.wait_for_timeout(300)
            page.keyboard.up("ArrowRight")
            page.keyboard.press(" ")
            page.wait_for_timeout(120)
            assert page.locator("#rwNitroWrap").is_visible(), (
                "#rwNitroWrap should appear during boost triggered by Space spin"
            )
            assert page.locator("#rwGrStage").evaluate(
                "el => el.classList.contains('is-maximized')"
            ), "Space during race should not un-maximize focused button"
            page.keyboard.press("Escape")
            page.wait_for_timeout(150)

            if not args.skip_finish:
                # Wait until final lap before maximizing so headless SwiftShader stays fast
                page.wait_for_function(
                    "() => (document.getElementById('rwRaceLap')?.textContent || '').includes('2/2')",
                    timeout=60000,
                )
                page.click("#rwStageMaxBtn")
                page.wait_for_timeout(120)
                assert page.locator("#rwGrStage").evaluate(
                    "el => el.classList.contains('is-maximized')"
                )
                # Wait for 2-lap race to finish and verify Finish Summary dialog + fullscreen persistence
                page.wait_for_selector("#rwFinishDialog[open]", timeout=75000)
                assert page.locator("#rwGrStage").evaluate(
                    "el => el.classList.contains('is-maximized')"
                ), "Fullscreen should remain active when Finish Summary opens"
                finish_stats = page.locator("#rwFinishStats").inner_text()
                assert "Total Koin Balapan Ini" in finish_stats, (
                    f"Unexpected finish stats: {finish_stats}"
                )
                assert "Sisa Waktu Bermain" in finish_stats, (
                    f"Expected remaining playtime in finish stats: {finish_stats}"
                )
                assert page.locator("#rwFinishStoryBtn").count() == 0, (
                    "#rwFinishStoryBtn should be removed from finish dialog"
                )
                assert "paused" in (page.locator("#rwTimerBadge").get_attribute("class") or ""), (
                    "Timer should pause on Finish Summary"
                )

                # Click Balap Lagi -> verify fullscreen stays active and spin tip does NOT show a second time
                page.click("#rwFinishAgainBtn")
                page.wait_for_selector("#rwCountdownOverlay:not([hidden])")
                assert page.locator("#rwGrStage").evaluate(
                    "el => el.classList.contains('is-maximized')"
                ), "Fullscreen should remain active after clicking Balap Lagi"
                assert not page.locator("#rwCountdownTip").is_visible(), (
                    "Desktop spin tip should only appear once before first race"
                )
                page.keyboard.press("Escape")
                page.wait_for_timeout(120)

            page.click("#rwTabGarage")
            page.wait_for_selector("#rwCustomizer:not([hidden])")
            assert "paused" in (page.locator("#rwTimerBadge").get_attribute("class") or "")

            # Unlock & launch 3-lap Kota Neon (rain + 2 tunnels) to verify 3-lap HUD, thousands formatting & zero errors
            page.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                raw.players[raw.currentPlayerId].coins = 1250;
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            page.reload(wait_until="networkidle")
            page.wait_for_selector("#rwCoinsBadge")
            assert page.locator("#rwCoinsBadge").inner_text().strip() == "🪙 1.250", (
                f"Expected formatted coins badge '🪙 1.250', got {page.locator('#rwCoinsBadge').inner_text()!r}"
            )
            page.click("[data-cat='biomes']")
            page.locator("#rwCustItems .rw-part-btn", has_text="Kota Neon").click()
            page.wait_for_timeout(200)
            page.click("#rwGarageRaceBtn")
            page.wait_for_selector("#rwCountdownOverlay:not([hidden])")
            assert page.locator("#rwRaceLap").inner_text().strip() == "🏁 1/3", (
                f"Expected 3-lap HUD on Kota Neon, got {page.locator('#rwRaceLap').inner_text()!r}"
            )
            page.wait_for_selector("#rwCountdownOverlay", state="hidden", timeout=8000)
            page.wait_for_timeout(800)
            page.click("#rwTabGarage")
            page.wait_for_selector("#rwCustomizer:not([hidden])")

            # 7. Exit link stops audio cleanly and navigates back to Hub
            page.click("a[href='../']")
            page.wait_for_selector("#subjectCards .subj-card")

            # 8. Touch / Mobile context check: #rwSpinBtn stays visible, #rwCountdownTip stays hidden
            touch_ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                has_touch=True,
                is_mobile=True,
            )
            tpage = touch_ctx.new_page()
            tpage.set_default_timeout(args.timeout_ms)
            tpage.on(
                "console",
                lambda m: errors.append(f"touch console.error: {m.text}")
                if m.type == "error"
                else None,
            )
            tpage.on("pageerror", lambda e: errors.append(f"touch pageerror: {e}"))
            tpage.goto(f"{base}/", wait_until="networkidle")
            tpage.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1') || 'null') || {
                    version: 1,
                    currentPlayerId: 'guest-1',
                    settings: { rewardEnabled: true, mute: false },
                    players: {
                        'guest-1': { id: 'guest-1', name: 'Juara Cilik', avatar: '🌟', coins: 0, ticketSeconds: 0 }
                    }
                };
                const pl = raw.players[raw.currentPlayerId];
                pl.coins = 250;
                pl.ticketSeconds = 120;
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            tpage.goto(f"{base}/reward/", wait_until="networkidle")
            tpage.wait_for_selector("#rwCanvasHost canvas")
            max_box = tpage.locator("#rwStageMaxBtn").bounding_box()
            assert max_box and max_box["width"] >= 44 and max_box["height"] >= 44, (
                f"Touch target should be >=44px: {max_box}"
            )
            overflow = tpage.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            assert not overflow, "Horizontal overflow detected on mobile /reward/"
            tpage.click("#rwTabRace")
            tpage.wait_for_selector("#rwCountdownOverlay:not([hidden])")
            assert not tpage.locator("#rwCountdownTip").is_visible(), (
                "Desktop Space tip should stay hidden on touch devices"
            )
            assert tpage.locator("#rwSpinBtn").is_visible(), (
                "#rwSpinBtn should remain visible on touch devices"
            )
            tpage.wait_for_selector("#rwCountdownOverlay", state="hidden", timeout=8000)

            # Verify anti-selection CSS, button hit-testing above steer zones, slide & blur reset
            tpage.click("#rwStageMaxBtn")
            tpage.wait_for_timeout(150)
            assert not tpage.evaluate("document.documentElement.scrollWidth > window.innerWidth"), (
                "Horizontal overflow detected on mobile maximized race"
            )
            steer_css = tpage.evaluate("""() => {
                const info = (sel) => {
                    const cs = getComputedStyle(document.querySelector(sel));
                    return { userSelect: cs.userSelect, touchAction: cs.touchAction };
                };
                return {
                    stage: info('#rwGrStage'),
                    max: info('#rwStageMaxBtn'),
                    hud: info('#rwRaceHud'),
                    zones: info('#rwSteerZones'),
                    left: info('#rwLeftBtn'),
                    right: info('#rwRightBtn'),
                    spin: info('#rwSpinBtn'),
                    zone: info('.rw-steer-zone'),
                };
            }""")
            for key, vals in steer_css.items():
                assert vals["touchAction"] == "none", f"{key} must have touch-action: none ({vals})"
                assert vals["userSelect"] == "none", f"{key} must have user-select: none ({vals})"
            assert tpage.evaluate("getComputedStyle(document.body).userSelect") == "none", (
                "body on /reward/ must have user-select: none"
            )
            assert "maximum-scale=1" in tpage.evaluate(
                "document.querySelector('meta[name=\"viewport\"]')?.content || ''"
            ), "/reward/ viewport meta should include maximum-scale=1"
            assert tpage.evaluate(
                "() => { const el = document.querySelector('#rwBookTitle'); return el ? getComputedStyle(el).userSelect : 'text'; }"
            ) == "text", "#rwBookTitle must remain selectable/editable"

            dbl_check = tpage.evaluate("""() => {
                const stage = document.querySelector('#rwGrStage');
                const maxBtn = document.querySelector('#rwStageMaxBtn');
                const zone = document.querySelector('.rw-steer-zone[data-side="l"]');
                const spinBtn = document.querySelector('#rwSpinBtn');
                const leftBtn = document.querySelector('#rwLeftBtn');
                const dblStage = !stage.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
                const dblSpin = !spinBtn.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
                const selMax = !maxBtn.dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }));
                const ctxMax = !maxBtn.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
                const gestStage = !stage.dispatchEvent(new Event('gesturestart', { bubbles: true, cancelable: true }));

                // Same-target double tap on steer zone must be prevented
                zone.dispatchEvent(new Event('touchend', { bubbles: true, cancelable: true }));
                const zoneT2Prevented = !zone.dispatchEvent(new Event('touchend', { bubbles: true, cancelable: true }));

                // Different-target rapid tap (steer -> spin) must NOT be prevented
                leftBtn.dispatchEvent(new Event('touchend', { bubbles: true, cancelable: true }));
                const spinAfterSteerPrevented = !spinBtn.dispatchEvent(new Event('touchend', { bubbles: true, cancelable: true }));

                // Same-target double tap on #rwSpinBtn must be prevented
                const spinT2Prevented = !spinBtn.dispatchEvent(new Event('touchend', { bubbles: true, cancelable: true }));

                return {
                    dblStage, dblSpin, selMax, ctxMax, gestStage,
                    zoneT2Prevented, spinAfterSteerPrevented, spinT2Prevented
                };
            }""")
            assert dbl_check["dblStage"], f"dblclick must be prevented on #rwGrStage: {dbl_check}"
            assert dbl_check["dblSpin"], f"dblclick must be prevented on #rwSpinBtn: {dbl_check}"
            assert dbl_check["selMax"], f"selectstart must be prevented on #rwStageMaxBtn: {dbl_check}"
            assert dbl_check["ctxMax"], f"contextmenu must be prevented on #rwStageMaxBtn: {dbl_check}"
            assert dbl_check["gestStage"], f"gesturestart must be prevented on #rwGrStage: {dbl_check}"
            assert dbl_check["zoneT2Prevented"], f"rapid double touchend on zone must be prevented: {dbl_check}"
            assert not dbl_check["spinAfterSteerPrevented"], (
                f"tap on #rwSpinBtn right after #rwLeftBtn must NOT be prevented: {dbl_check}"
            )
            assert dbl_check["spinT2Prevented"], f"rapid double touchend on #rwSpinBtn must be prevented: {dbl_check}"

            hit_check = tpage.evaluate("""() => {
                const hit = (sel) => {
                    const r = document.querySelector(sel).getBoundingClientRect();
                    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                    return el ? (el.id || el.className) : null;
                };
                const spinBox = document.querySelector('#rwSpinBtn').getBoundingClientRect();
                const hudPadTop = parseFloat(getComputedStyle(document.querySelector('#rwRaceHud')).paddingTop);
                return {
                    max: hit('#rwStageMaxBtn'),
                    spin: hit('#rwSpinBtn'),
                    horn: hit('#rwHornBtn'),
                    leftBtn: hit('#rwLeftBtn'),
                    rightBtn: hit('#rwRightBtn'),
                    spinW: Math.round(spinBox.width),
                    spinH: Math.round(spinBox.height),
                    spinText: document.querySelector('#rwSpinBtn').textContent.trim(),
                    hudPadTop,
                };
            }""")
            assert hit_check["max"] == "rwStageMaxBtn", f"#rwStageMaxBtn overlapped: {hit_check}"
            assert hit_check["spin"] == "rwSpinBtn", f"#rwSpinBtn overlapped: {hit_check}"
            assert hit_check["horn"] == "rwHornBtn", f"#rwHornBtn overlapped: {hit_check}"
            assert hit_check["leftBtn"] == "rwLeftBtn", f"#rwLeftBtn overlapped: {hit_check}"
            assert hit_check["rightBtn"] == "rwRightBtn", f"#rwRightBtn overlapped: {hit_check}"
            assert hit_check["spinText"] == "360" and hit_check["spinW"] <= 66 and hit_check["spinH"] <= 66, (
                f"Expected compact circular 360 icon button: {hit_check}"
            )
            assert hit_check["hudPadTop"] >= 18, (
                f"Expected maximized HUD pushed down >= 18px: {hit_check}"
            )

            zone_state = tpage.evaluate("""() => {
                const r = document.querySelector('#rwRaceHud').getBoundingClientRect();
                const zone = document.querySelector('.rw-steer-zone[data-side="l"]');
                const lx = r.left + r.width * 0.25;
                const rx = r.left + r.width * 0.75;
                const my = r.top + r.height * 0.5;
                const midHit = document.elementFromPoint(lx, my)?.className || '';
                zone.dispatchEvent(new PointerEvent('pointerdown', {
                    bubbles: true, cancelable: true, pointerId: 42, clientX: lx, clientY: my
                }));
                const downL = document.querySelector('#rwLeftBtn').classList.contains('down');
                const downR = document.querySelector('#rwRightBtn').classList.contains('down');
                zone.dispatchEvent(new PointerEvent('pointermove', {
                    bubbles: true, cancelable: true, pointerId: 42, clientX: rx, clientY: my
                }));
                const slideL = document.querySelector('#rwLeftBtn').classList.contains('down');
                const slideR = document.querySelector('#rwRightBtn').classList.contains('down');
                window.dispatchEvent(new Event('blur'));
                const blurL = document.querySelector('#rwLeftBtn').classList.contains('down');
                const blurR = document.querySelector('#rwRightBtn').classList.contains('down');
                return { midHit, downL, downR, slideL, slideR, blurL, blurR };
            }""")
            assert zone_state["midHit"] == "rw-steer-zone", f"Expected steer zone hit: {zone_state}"
            assert zone_state["downL"] and not zone_state["downR"], f"Left zone failed: {zone_state}"
            assert not zone_state["slideL"] and zone_state["slideR"], f"Slide switch failed: {zone_state}"
            assert not zone_state["blurL"] and not zone_state["blurR"], f"Blur reset failed: {zone_state}"

            tpage.click("#rwHornBtn")
            tpage.wait_for_timeout(50)
            assert tpage.locator("#rwHornBtn").is_visible()
            tpage.click("#rwSpinBtn")
            tpage.wait_for_timeout(150)
            assert tpage.locator("#rwSpinBtn").is_disabled(), (
                "#rwSpinBtn should trigger cooldown when tapped in maximized mobile mode"
            )
            tpage.click("#rwStageMaxBtn")
            tpage.wait_for_timeout(150)
            touch_ctx.close()

            # 8. Verify Misi Penyelamat (Firefighter Rescue) tab: unlock gate, direct unlock, 3D mission run, controls, cam & maximize
            rpage = browser.new_page(viewport={"width": 1280, "height": 800})
            rpage.set_default_timeout(args.timeout_ms)
            rpage.on(
                "console",
                lambda m: errors.append(f"rescue console.error: {m.text}") if m.type == "error" else None,
            )
            rpage.on("pageerror", lambda e: errors.append(f"rescue pageerror: {e}"))
            rpage.goto(f"{base}/", wait_until="networkidle")
            rpage.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1') || 'null') || {
                    version: 1,
                    currentPlayerId: 'guest-1',
                    settings: { rewardEnabled: true, mute: true },
                    players: { 'guest-1': { id: 'guest-1', name: 'Juara Cilik', avatar: '🌟' } }
                };
                raw.settings.mute = true;
                const pl = raw.players[raw.currentPlayerId];
                pl.coins = 200;
                pl.ticketSeconds = 180;
                pl.unlockedParts = { bodies: ['racer'], colors: ['#e53935'], wheels: ['standard'], accessories: ['none'], biomes: ['jungle'] };
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            rpage.goto(f"{base}/reward/", wait_until="networkidle")
            rpage.wait_for_selector("#rwMainTabRescue")
            assert rpage.locator("#rwMainTabRescue").inner_text().strip() == "🚨 Misi Penyelamat"
            rpage.click("#rwMainTabRescue")
            rpage.wait_for_selector("#rwRescueGrid .rw-rescue-card")
            assert rpage.locator("#rwRescueGrid .rw-rescue-card").count() == 3, (
                "Expected 3 rescue mission cards (Firefighter, Ambulance, Patwal)"
            )
            assert rpage.locator("#rwRescueGrid [data-action='unlock']").count() == 0, (
                "Unlock button should be hidden when coins < 260"
            )
            assert rpage.locator("#rwRescueGrid [data-action='garage']").is_visible()
            assert "paused" in (rpage.locator("#rwTimerBadge").get_attribute("class") or ""), (
                "Timer should stay paused on Rescue Mission menu"
            )
            # Shortcut back to Garage
            rpage.click("#rwRescueGrid [data-action='garage']")
            rpage.wait_for_timeout(100)
            assert rpage.locator("#rwMainTabGarage").get_attribute("aria-selected") == "true"

            # Give 300 coins, return to Rescue tab, unlock Firetruck directly, and launch mission
            rpage.evaluate("""() => {
                const raw = JSON.parse(localStorage.getItem('olympiadArenaV1'));
                raw.players[raw.currentPlayerId].coins = 300;
                localStorage.setItem('olympiadArenaV1', JSON.stringify(raw));
            }""")
            rpage.goto(f"{base}/reward/", wait_until="networkidle")
            rpage.click("#rwMainTabRescue")
            rpage.wait_for_selector("#rwRescueGrid [data-action='unlock']")
            rpage.click("#rwRescueGrid [data-action='unlock']")
            rpage.wait_for_selector("#rwRescueGrid [data-action='start']")
            assert rpage.locator("#rwCoinsBadge").inner_text().strip() == "🪙 40"

            # Start Firefighter Rescue mission & verify lazy WebGL canvas + TRAFFIC_RUN controls + CAM toggle + Maximize
            rpage.click("#rwRescueGrid [data-action='start']")
            rpage.wait_for_selector("#rwRescueCanvasHost canvas")
            rpage.wait_for_selector("#rwRescueControls:not([hidden])", timeout=5000)
            assert rpage.locator("#rwRescueLeftBtn").is_visible()
            assert rpage.locator("#rwRescueRightBtn").is_visible()
            assert rpage.locator("#rwRescueHonkBtn").is_visible()
            assert rpage.locator("#rwRescueBrakeBtn").is_visible()
            assert "paused" not in (rpage.locator("#rwTimerBadge").get_attribute("class") or ""), (
                "Timer should run actively during Firefighter Rescue mission"
            )
            assert rpage.locator("#rwRescueCamBtn").inner_text().strip() == "📐 Iso"
            rpage.click("#rwRescueCamBtn")
            assert rpage.locator("#rwRescueCamBtn").inner_text().strip() == "🎥 Kejar"
            rpage.click("#rwRescueHonkBtn")
            rpage.click("#rwRescueMaxBtn")
            assert rpage.locator("#rwRescueStage").evaluate("el => el.classList.contains('is-maximized')")
            rpage.keyboard.press("Escape")
            assert not rpage.locator("#rwRescueStage").evaluate("el => el.classList.contains('is-maximized')")
            rpage.click("#rwRescueBackBtn")
            rpage.wait_for_selector("#rwRescueMenu:not([hidden])")
            assert "paused" in (rpage.locator("#rwTimerBadge").get_attribute("class") or ""), (
                "Timer should pause again after returning to Rescue menu"
            )
            rpage.close()

            browser.close()
    finally:
        httpd.shutdown()

    print("REWARD_ENHANCEMENTS_OK")
    print("ERRORS:", json.dumps(errors))
    assert len(errors) == 0, f"Errors: {errors}"


if __name__ == "__main__":
    main()
