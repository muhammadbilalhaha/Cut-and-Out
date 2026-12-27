from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import os
base=os.environ.get('CUTOUT_TEST_URL','http://localhost:3000')
out=Path(__file__).parent/'artifacts'
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (320,390,1365):
        page=browser.new_page(viewport={'width':width,'height':844})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base)
        page.get_by_label('Your display name').fill('Bilal')
        page.get_by_label('Player limit').fill('20')
        page.get_by_role('button',name='Create room →').click()
        expect(page.locator('.room-code')).to_be_visible()
        code=page.locator('.room-code').inner_text().strip()
        guests=[]
        for i in range(19):
            r=page.request.post(base+'/api/room',data={'kind':'join','name':f'Player {i+2:02}','code':code})
            assert r.ok,r.text()
            guests.append(r.json())
        expect(page.locator('.player-list .player-row')).to_have_count(20,timeout=12000)
        page.get_by_role('button',name='Start round 1 →').click()
        expect(page.locator('.game-stage')).to_be_visible()
        expect(page.locator('.turn-seat')).to_have_count(20)
        assert page.locator('.seat-index').all_text_contents()==[f'{i:02}' for i in range(1,21)]
        expect(page.locator('.invite-panel')).to_have_count(0)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        assert page.locator('.board-grid').bounding_box()['y']<500
        # Host picks via UI, guests via their authenticated APIs.
        page.get_by_role('button',name='1',exact=True).click()
        for i,g in enumerate(guests):
            endpoint=base+'/api/room/'+code
            hdr={'Authorization':'Bearer '+g['token']}
            v=page.request.get(endpoint,headers=hdr).json()
            r=page.request.post(endpoint,headers=hdr,data={'kind':'pick','round':v['round'],'phaseId':v['phaseId'],'value':str(i+2)})
            assert r.ok,r.text()
        expect(page.locator('.turn-seat.current')).to_have_count(1,timeout=12000)
        expect(page.locator('.turn-seat.next')).to_have_count(0)
        assert page.locator('.turn-seat.current').get_attribute('data-player')==page.locator('.turn-now strong').inner_text()
        assert page.locator('.turn-seat.current small').inner_text()=='CURRENT TURN'
        if width<1000:
            assert page.locator('.turn-order-strip').evaluate('el=>el.scrollWidth>el.clientWidth')
        if width==390:
            page.screenshot(path=str(out/'arena-20-mobile.png'),full_page=True)
        if width==1365:
            page.screenshot(path=str(out/'arena-20-desktop.png'),full_page=True)
        page.get_by_role('button',name='Close room',exact=True).click()
        expect(page.get_by_role('dialog')).to_be_visible()
        page.get_by_role('dialog').get_by_role('button',name='Close room',exact=True).click()
        expect(page.get_by_text('One secret.')).to_be_visible(timeout=10000)
        assert not errors,errors
        page.close()
    browser.close()
print('20 players: 320px, 390px and desktop arena, exact turn order, current visibility, no page overflow, controls and close modal passed.')
