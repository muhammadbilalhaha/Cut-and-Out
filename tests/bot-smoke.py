"""Browser smoke: navigate via home, play rounds, and assert no online API calls."""
from playwright.sync_api import sync_playwright, expect
import os

base=os.environ.get('CUTOUT_TEST_URL','http://localhost:3017')
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
    for width in (320,390,1365):
        pg=browser.new_page(viewport={'width':width,'height':844})
        errors=[]
        api_requests=[]
        pg.on('pageerror',lambda err:errors.append(str(err)))
        pg.on('request',lambda req:api_requests.append(req.url) if '/api/room' in req.url or 'upstash' in req.url else None)
        pg.goto(base)
        pg.get_by_role('link',name='Bot Mode: Practice alone').click()
        expect(pg.get_by_role('heading',name='Bot Mode')).to_be_visible()
        pg.get_by_label('Your display name').fill('Muhammad Bilal')
        pg.get_by_label('Number of bots').select_option('2')
        pg.get_by_label('Board order').select_option('ordered')
        pg.get_by_label('Board size').fill('6')
        pg.get_by_label('Turn timer (seconds)').fill('10')
        pg.get_by_label('Secret pick timer (seconds)').fill('10')
        pg.get_by_role('button',name='Start round 1 →').click()
        expect(pg.get_by_role('heading',name='Pick your secret symbol')).to_be_visible()
        expect(pg.locator('.turn-seat')).to_have_count(3)
        expect(pg.locator('.bot-local-status')).to_contain_text('Bots picking')
        assert pg.locator('.tile').all_text_contents()==list('123456')
        pg.get_by_role('button',name='1',exact=True).click()
        expect(pg.locator('.game-stage')).to_have_attribute('class','bot-mode game-stage')
        # Keep cutting legal tiles until the engine completes the round.
        for _ in range(120):
            if pg.get_by_role('button',name='Quick rematch →').count(): break
            if pg.get_by_role('heading',name='Your turn — make a safe cut').count():
                pg.locator('.tile:not([disabled])').first.click()
            elif pg.get_by_role('heading',name='Pick your secret symbol').count():
                pg.locator('.tile:not([disabled])').first.click()
            else:
                pg.wait_for_timeout(500)
        expect(pg.get_by_role('button',name='Quick rematch →')).to_be_visible(timeout=15000)
        expect(pg.get_by_role('heading',name='Round reveal')).to_be_visible()
        pg.get_by_role('button',name='Quick rematch →').click()
        expect(pg.get_by_role('heading',name='Pick your secret symbol')).to_be_visible()
        assert pg.locator('.tile').all_text_contents()==list('123456')
        pg.get_by_role('button',name='Reset round').click()
        expect(pg.get_by_role('dialog')).to_be_visible()
        pg.get_by_role('dialog').get_by_role('button',name='Reset round').click()
        expect(pg.get_by_role('heading',name='Pick your secret symbol')).to_be_visible()
        pg.get_by_role('button',name='End match').click()
        expect(pg.get_by_role('dialog')).to_be_visible()
        pg.get_by_role('dialog').get_by_role('button',name='End match').click()
        expect(pg.get_by_role('heading',name='Bot Mode')).to_be_visible()
        pg.get_by_role('button',name='Survival',exact=True).click()
        expect(pg.get_by_role('heading',name='Survival Mode')).to_be_visible()
        pg.get_by_role('button',name='Start survival →').click()
        expect(pg.get_by_role('heading',name='Pick your secret symbol')).to_be_visible()
        expect(pg.locator('.turn-seat')).to_have_count(2)
        expect(pg.locator('.bot-progress')).to_contain_text('Level')
        expect(pg.locator('.tile')).to_have_count(20)
        assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        pg.get_by_role('button',name='End match').click()
        pg.get_by_role('dialog').get_by_role('button',name='End match').click()
        expect(pg.get_by_role('heading',name='Survival Mode')).to_be_visible()
        pg.goto(base)
        pg.get_by_role('link',name='Survival Mode: Solo challenge').click()
        expect(pg.get_by_role('heading',name='Survival Mode')).to_be_visible()
        assert not api_requests,api_requests
        assert not errors,errors
        assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        pg.close()
    browser.close()
print('Multi-bot home entry, local match, ordered board, reveal, rematch, reset, survival and exit verified at mobile and desktop sizes; zero Redis/room API requests.')
