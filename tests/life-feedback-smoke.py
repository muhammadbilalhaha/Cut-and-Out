"""UI smoke: use a local memory-store server and CPU headless browser.
CHROMIUM_PATH=/path/to/chromium CUTOUT_TEST_URL=http://localhost:3000 python tests/life-feedback-smoke.py
"""
import os
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("CUTOUT_TEST_URL", "http://localhost:3000")

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True,
        **({"executable_path": os.environ["CHROMIUM_PATH"]} if os.environ.get("CHROMIUM_PATH") else {}))
    for reduced in ("no-preference", "reduce"):
        page = browser.new_page(viewport={"width":360,"height":844}, is_mobile=True, has_touch=True, reduced_motion=reduced)
        page.add_init_script("""window.lifeVibrations = [];
          Object.defineProperty(navigator,'vibrate',{value: ms => {window.lifeVibrations.push(ms); return true;}});""")
        page.goto(base)
        page.get_by_label("Your display name").fill("Bilal")
        page.get_by_role("button",name="Create room →").click()
        expect(page.locator(".room-code")).to_be_visible(timeout=15000)
        code = page.locator(".room-code").inner_text().strip()
        endpoint=base+"/api/room/"+code
        # Obtain the host token from the app's own session record (without
        # creating any extra player or mutating app internals).
        host_token = page.evaluate("code => sessionStorage.getItem('cutout-session:'+code)",code)
        assert host_token
        tokens=[host_token]
        for name in ("Muhammad Abdullah","Ali"):
            joined=page.request.post(base+"/api/room",data={"kind":"join","code":code,"name":name})
            assert joined.ok, joined.text()
            tokens.append(joined.json()["token"])
        expect(page.locator(".player-list .player-row")).to_have_count(3,timeout=12000)
        page.get_by_label("Lives per player").select_option("2")
        page.get_by_label("Board size").fill("30")
        page.get_by_role("button",name="Start round 1 →").click()
        expect(page.locator(".game-stage")).to_be_visible(timeout=15000)
        def view(token):
            response=page.request.get(endpoint,headers={"Authorization":"Bearer "+token})
            assert response.ok,response.text()
            return response.json()
        def action(token,kind,value):
            state=view(token)
            response=page.request.post(endpoint,headers={"Authorization":"Bearer "+token},data={
                "kind":kind,"round":state["round"],"phaseId":state["phaseId"],"value":value
            })
            assert response.ok,response.text()
        def repick():
            states=[view(t) for t in tokens]
            used={state["self"].get("secret") for state in states if state["self"].get("secret")}
            values=[x["value"] for x in states[0]["board"] if not x["cut"] and x["value"] not in used]
            for i,state in enumerate(states):
                if state["self"]["needsPick"]:
                    action(tokens[i],"pick",values.pop(0))
        def advance_until(index):
            for _ in range(10):
                states=[view(t) for t in tokens]
                state=states[0]
                if state["phase"] in ("picking","repicking"):
                    repick()
                    continue
                if state["turnId"]==states[index]["self"]["id"]: return
                used={s["self"].get("secret") for s in states}
                safe=next(x["value"] for x in state["board"] if not x["cut"] and x["value"] not in used)
                current=next(i for i,s in enumerate(states) if s["self"]["id"]==state["turnId"])
                action(tokens[current],"cut",safe)
            raise AssertionError("target player never obtained turn")
        repick()
        advance_until(0)
        action(tokens[0],"cut",view(tokens[0])["self"]["secret"])
        expect(page.get_by_text("You lost a life",exact=True)).to_be_visible(timeout=12000)
        expect(page.locator(".board-life .life-indicator")).to_have_attribute("aria-label","1 of 2 lives remaining")
        advance_until(0)
        action(tokens[0],"cut",view(tokens[0])["self"]["secret"])
        out=page.locator(".hit-feedback--self-out")
        expect(out).to_be_visible(timeout=12000)
        expect(out).to_contain_text("YOU ARE OUT")
        assert out.evaluate("el=>getComputedStyle(el).position")=="sticky"
        count=page.evaluate("window.lifeVibrations.length")
        page.wait_for_timeout(2000)
        assert page.evaluate("window.lifeVibrations.length")==count
        assert count==(0 if reduced=="reduce" else 2)
        # One more player's elimination ends the game. Self OUT stays on the
        # result screen and everyone sees the final player name.
        for _ in range(2):
            advance_until(1)
            action(tokens[1],"cut",view(tokens[1])["self"]["secret"])
        expect(page.locator(".victory")).to_be_visible(timeout=12000)
        expect(page.locator(".result-hit-feedback .hit-feedback--self-out")).to_contain_text("YOU ARE OUT")
        expect(page.locator(".result-hit-feedback .hit-feedback--elimination")).to_contain_text("Muhammad Abdullah is OUT")
        page.close()
    browser.close()
print("Two lives, sticky self OUT, final knockout, deduplicated vibration and reduced-motion smoke passed.")
