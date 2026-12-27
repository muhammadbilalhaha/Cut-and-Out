"""Responsive lobby and gameplay regression; run against a local memory-store server.

CHROMIUM_PATH=/path/to/chromium CUTOUT_TEST_URL=http://localhost:3000 python tests/mobile-layout-smoke.py
"""
from pathlib import Path
import os
import re
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("CUTOUT_TEST_URL", "http://localhost:3000")
out = Path(__file__).parent / "artifacts"
out.mkdir(exist_ok=True)


def no_page_overflow(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")


def touch_target(locator):
    box = locator.bounding_box()
    assert box and box["height"] >= 43, box


def check_timer(page):
    timer = page.locator(".board-heading .timer")
    expect(timer).to_be_visible()
    heading, timer_box = page.locator(".board-heading").bounding_box(), timer.bounding_box()
    label, digits = timer.locator("span").bounding_box(), timer.locator("strong").bounding_box()
    # Full-width timer row instead of the previous squeezed fixed-width column.
    assert abs(heading["width"] - timer_box["width"]) < 2
    assert timer_box["height"] >= 48
    assert label["x"] + label["width"] < digits["x"]
    assert abs((label["y"] + label["height"]/2) - (digits["y"] + digits["height"]/2)) < 2
    assert timer.evaluate("el => el.scrollWidth <= el.clientWidth + 1")
    assert timer.locator("strong").evaluate("el => el.scrollWidth <= el.clientWidth + 1")


with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=True,
        **({"executable_path": os.environ["CHROMIUM_PATH"]} if os.environ.get("CHROMIUM_PATH") else {}),
    )
    for width in (320, 360, 390, 430):
        page = browser.new_page(
            viewport={"width": width, "height": 844}, is_mobile=True, has_touch=True, color_scheme="dark"
        )
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base)
        no_page_overflow(page)
        for title in ("Online Multiplayer", "Bot Mode", "Survival Mode", "Match History"):
            expect(page.get_by_role("link", name=title + ":", exact=False)).to_be_visible()
        assert page.locator(".mode-card").count() == 4

        page.get_by_label("Your display name").fill("Muhammad Longname Bilal")
        page.get_by_role("button", name="Create room →").click()
        expect(page.locator(".room-code")).to_be_visible(timeout=15000)
        code = page.locator(".room-code").inner_text().strip()
        no_page_overflow(page)
        expect(page.locator(".invite-address")).to_contain_text("/room/" + code)
        copy = page.get_by_role("button", name="Copy invite link")
        actions = page.locator(".room-top .room-actions")
        copy_box, actions_box = copy.bounding_box(), actions.bounding_box()
        assert abs(copy_box["width"] - actions_box["width"]) < 2
        # Single row copy button, not a word-wrapped 3-line column.
        assert 43 <= copy_box["height"] <= 64
        for button in actions.locator(".button").all():
            touch_target(button)
        roster, row = page.locator(".player-list"), page.locator(".player-row")
        assert abs(roster.bounding_box()["width"] - row.bounding_box()["width"]) < 2
        expect(row).to_contain_text("Muhammad Longname Bilal")
        if width == 360:
            page.screenshot(path=str(out / "mobile-lobby-360.png"), full_page=True)

        guest = page.request.post(base + "/api/room", data={"kind": "join", "code": code, "name": "Muhammad Abdullah Khan"})
        assert guest.ok, guest.text()
        expect(page.locator(".player-list .player-row")).to_have_count(2, timeout=12000)
        no_page_overflow(page)
        page.get_by_label("Turn timer (seconds)").fill("200")
        page.get_by_label("Secret pick timer (seconds)").fill("90")
        page.get_by_role("button", name="Start round 1 →").click()
        expect(page.locator(".game-stage")).to_be_visible(timeout=15000)
        no_page_overflow(page)
        touch_target(page.locator(".game-actionbar").get_by_role("button", name="Leave"))
        touch_target(page.locator(".turn-order-nav button").first)
        touch_target(page.locator(".tile").first)
        check_timer(page)
        assert page.locator(".board-grid").bounding_box()["y"] < 500
        # Use a three-digit countdown, ensuring a longer timer value fits as well.
        page.get_by_role("button", name="1", exact=True).click()
        endpoint = base + "/api/room/" + code
        headers = {"Authorization": "Bearer " + guest.json()["token"]}
        guest_view = page.request.get(endpoint, headers=headers).json()
        guest_pick = page.request.post(endpoint, headers=headers, data={
            "kind": "pick", "round": guest_view["round"], "phaseId": guest_view["phaseId"], "value": "2"
        })
        assert guest_pick.ok, guest_pick.text()
        expect(page.locator('.game-stage[data-phase="turn"]')).to_be_visible(timeout=12000)
        expect(page.locator(".timer strong")).to_have_text(re.compile(r"^[12]\d\ds$"), timeout=12000)
        check_timer(page)
        no_page_overflow(page)
        if width == 360:
            page.screenshot(path=str(out / "mobile-arena-360.png"), full_page=True)
        page.get_by_role("button", name="Close room", exact=True).click()
        expect(page.get_by_role("dialog")).to_be_visible()
        page.get_by_role("dialog").get_by_role("button", name="Close room", exact=True).click()
        expect(page.locator(".home")).to_be_visible(timeout=15000)
        assert not errors, errors
        page.close()
    browser.close()
print("Responsive homepage, full-width invite and roster, arena/touch controls, and no horizontal page overflow passed at 320/360/390/430px.")
