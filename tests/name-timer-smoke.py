from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os
base=os.environ.get('CUTOUT_TEST_URL','http://localhost:3000')
names=['Muhammad Bilal','Muhammad Abdullah','Muhammad Ibrahim Khan']
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
    for width in (320,390,1365):
        pg=browser.new_page(viewport={'width':width,'height':844})
        pg.goto(base)
        pg.get_by_label('Your display name').fill(names[0])
        pg.get_by_role('button',name='Create room →').click()
        expect(pg.locator('.room-code')).to_be_visible()
        code=pg.locator('.room-code').inner_text().strip()
        guests=[pg.request.post(base+'/api/room',data={'kind':'join','name':name,'code':code}).json() for name in names[1:]]
        expect(pg.locator('.player-list .player-row')).to_have_count(len(names),timeout=12000)
        for name, initials in zip(names,['MB','MA','MK']):
            seat=pg.locator('.player-row').filter(has=pg.locator('strong',has_text=name))
            expect(seat.locator('.avatar')).to_have_text(initials)
        pg.get_by_role('button',name='Start round 1 →').click()
        expect(pg.locator('.game-stage')).to_be_visible()
        for name in names:
            strong=pg.locator('.turn-seat').filter(has=pg.locator('strong',has_text=name)).locator('strong')
            expect(strong).to_contain_text(name)
            assert strong.evaluate('el=> el.scrollWidth <= el.clientWidth+1 && el.scrollHeight <= el.clientHeight+1 && getComputedStyle(el).textOverflow !== "ellipsis"'), name
        assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        pg.get_by_role('button',name='1',exact=True).click()
        for i,g in enumerate(guests):
            endpoint=base+'/api/room/'+code
            hdr={'Authorization':'Bearer '+g['token']}
            v=pg.request.get(endpoint,headers=hdr).json()
            r=pg.request.post(endpoint,headers=hdr,data={'kind':'pick','round':v['round'],'phaseId':v['phaseId'],'value':str(i+2)})
            assert r.ok,r.text()
            last=r.json()
        assert last['phase']=='turn' and last['pendingCount']==0
        assert last['deadline']-last['serverNow']==last['settings']['seconds']*1000
        expect(pg.locator('.game-stage')).to_have_attribute('data-phase','turn',timeout=3000)
        pg.screenshot(path=str(Path(__file__).parent/'artifacts'/f'names-{width}.png'),full_page=True)
        pg.close()
    browser.close()
print('Full names and final-pick timer transition verified at 320, 390 and 1365 pixels.')
