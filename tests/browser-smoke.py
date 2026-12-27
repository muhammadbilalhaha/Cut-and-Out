from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import json, os
base=os.environ.get('CUTOUT_TEST_URL','http://localhost:3000')
output=Path(__file__).parent/'artifacts';output.mkdir(exist_ok=True)
with sync_playwright() as p:
 launch_options={'headless':True}
 if os.environ.get('CHROMIUM_PATH'): launch_options['executable_path']=os.environ['CHROMIUM_PATH']
 browser=p.chromium.launch(**launch_options)
 errors=[]
 a=browser.new_context(viewport={'width':1365,'height':900},color_scheme='light')
 b=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,color_scheme='light')
 pa=a.new_page();pb=b.new_page()
 for page in (pa,pb): page.on('pageerror',lambda err: errors.append(str(err)))
 pa.goto(base);expect(pa.get_by_text('One secret.')).to_be_visible()
 pa.screenshot(path=str(output/'home-desktop.png'),full_page=True)
 pb.goto(base);pb.screenshot(path=str(output/'home-mobile.png'),full_page=True)
 pa.get_by_label('Your display name').fill('Bilal')
 pa.get_by_role('button',name='Create room →').click()
 expect(pa.locator('.room-code')).to_be_visible(timeout=12000)
 code=pa.locator('.room-code').inner_text().strip()
 pb.goto(f'{base}/room/{code}');pb.get_by_label('Your display name').fill('Ali')
 pb.get_by_role('button',name='Join room →').click()
 expect(pb.locator('.room-code')).to_have_text(code,timeout=10000)
 expect(pa.locator('.your-identity')).to_have_text('You: Bilal')
 expect(pb.locator('.your-identity')).to_have_text('You: Ali')
 expect(pa.get_by_text('Ali',exact=True)).to_be_visible(timeout=12000)
 expect(pa.get_by_label('Invite URL',exact=True)).to_have_value(f'{base}/room/{code}')
 pa.get_by_role('button',name='Leave',exact=True).click()
 expect(pa.get_by_role('dialog')).to_be_visible()
 pa.get_by_role('button',name='Cancel',exact=True).click()
 expect(pa.get_by_role('dialog')).to_have_count(0)
 pa.get_by_role('button',name='Start round 1 →').click()
 expect(pa.get_by_role('heading',name='Pick your secret symbol')).to_be_visible(timeout=12000)
 expect(pb.get_by_role('heading',name='Pick your secret symbol')).to_be_visible(timeout=12000)
 for page in (pa,pb):
  expect(page.locator('.game-stage')).to_be_visible()
  expect(page.locator('.invite-panel')).to_have_count(0)
  expect(page.locator('.site-header')).to_be_hidden()
  expect(page.locator('.game-topbar').get_by_role('button',name='Leave')).to_have_count(0)
  expect(page.locator('.game-actionbar').get_by_role('button',name='Leave')).to_be_visible()
  expect(page.locator('.turn-seat')).to_have_count(2)
  assert page.locator('.turn-seat .seat-index').all_text_contents()==['01','02']
  assert page.locator('.board-grid').bounding_box()['y']<page.viewport_size['height']

 pa.get_by_role('button',name='1',exact=True).click();pb.get_by_role('button',name='2',exact=True).click()
 expect(pa.locator('.secret-box strong')).to_have_text('1',timeout=12000)
 expect(pb.locator('.secret-box strong')).to_have_text('2',timeout=12000)
 pa.get_by_role('button',name='Hide',exact=True).click()
 expect(pa.locator('.secret-box strong')).to_have_text('••')
 expect(pa.locator('.board-heading h2')).not_to_have_text('Waiting for 1 player(s) to choose',timeout=12000)
 # Late join is only a spectator.
 c=browser.new_context(viewport={'width':700,'height':800},color_scheme='light');pc=c.new_page()
 pc.goto(f'{base}/room/{code}');pc.get_by_label('Your display name').fill('Rizwan')
 pc.get_by_role('button',name='Join room →').click()
 expect(pc.get_by_text('Spectating. You can join the next round.')).to_be_visible(timeout=12000)
 assert pc.locator('.tile:not([disabled])').count()==0
 # Dark mode toggle and compact game screenshot.
 pb.get_by_role('button',name='Switch to dark mode').click()
 expect(pb.locator('html')).to_have_attribute('data-theme','dark')
 assert pb.locator('.tile:not(.cut)').first.evaluate('(el)=>getComputedStyle(el).backgroundColor')=='rgb(34, 50, 71)'
 pb.screenshot(path=str(output/'game-mobile-dark.png'),full_page=True)
 pa.screenshot(path=str(output/'game-desktop.png'),full_page=True)
 # Exactly one active player can select a safe cut.
 current=pa if pa.locator('.board-heading h2').inner_text().startswith('Your turn') else pb
 other=pb if current==pa else pa
 expected_name='Bilal' if current==pa else 'Ali'
 for page in (pa,pb,pc):
  expect(page.locator('.turn-now strong')).to_have_text(expected_name,timeout=10000)
  expect(page.locator('.player-row.current')).to_have_count(1)
  expect(page.locator('.player-row.current')).to_have_attribute('data-player',expected_name)
  expect(page.locator('.turn-seat.next')).to_have_count(0)
 expect(current.get_by_role('button',name='3',exact=True)).to_be_enabled(timeout=10000)
 current.get_by_role('button',name='3',exact=True).click()
 expect(other.get_by_role('heading',name='Your turn — make a safe cut')).to_be_visible(timeout=12000)
 expect(other.get_by_role('button',name='3 crossed out')).to_be_disabled()
 for page in (pa,pb,pc):
  expect(page.locator('.tile.last-cut')).to_have_text('3',timeout=10000)
  expect(page.locator('.board-last-cut')).to_contain_text('3')
  assert page.locator('.tile.last-cut').evaluate("el=>Math.abs(parseFloat(getComputedStyle(el,'::after').top)-el.clientHeight/2)<1")
 widths=[pa.locator('.timer').bounding_box()['width'] for _ in range(2)]
 assert widths[0]==widths[1]
 expected_name='Ali' if current==pa else 'Bilal'
 for page in (pa,pb,pc):
  expect(page.locator('.turn-now strong')).to_have_text(expected_name,timeout=10000)
  expect(page.locator('.player-row.current')).to_have_attribute('data-player',expected_name)
  expect(page.locator('.turn-seat.next')).to_have_count(0)
 # Next player hits current player's secret, loses; one wins.
 other.get_by_role('button',name='1' if current==pa else '2',exact=True).click()
 name='Bilal' if current==pa else 'Ali'
 for page in (pa,pb,pc):
  expect(page.get_by_role('heading',name=f'{name} wins!')).to_be_visible(timeout=15000)
  assert page.locator('.trophy').evaluate("el=>{const a=el.getBoundingClientRect(),b=el.querySelector('svg').getBoundingClientRect();return Math.abs(a.x+a.width/2-b.x-b.width/2)<1&&Math.abs(a.y+a.height/2-b.y-b.height/2)<1}")
 expect(pa.get_by_role('heading',name='Round reveal')).to_be_visible()
 assert pa.locator('.reveal-row').count()==2
 assert pb.locator('.reveal-row').count()==2
 expect(pa.get_by_role('heading',name='Round Story')).to_be_visible()
 expect(pa.get_by_text('Safe Cut Champion',exact=True)).to_be_visible()
 expect(pa.get_by_role('button',name='Quick rematch →')).to_be_visible()
 pa.screenshot(path=str(output/'victory-desktop.png'),full_page=True)
 # Same room starts next round with new mode and spectator can play.
 pa.get_by_label('Symbol type').select_option('letters')
 pa.get_by_role('button',name='Start round 2 →').click()
 expect(pc.get_by_role('heading',name='Pick your secret symbol')).to_be_visible(timeout=12000)
 expect(pa.get_by_role('heading',name='Pick your secret symbol')).to_be_visible(timeout=12000)
 # Refresh retains private session.
 pb.reload();expect(pb.locator('.game-stage')).to_be_visible(timeout=12000)
 expect(pb.locator('.your-identity')).to_have_text('You: Ali')
 # About credit and story.
 about=a.new_page();about.goto(base+'/about')
 expect(about.get_by_text('Muhammad Bilal',exact=True)).to_be_visible()
 expect(about.get_by_text('Born in the winter sunshine',exact=False)).to_be_visible()
 about.screenshot(path=str(output/'about.png'),full_page=True)
 for page in (pa,pb,pc):
  assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), f'Horizontal overflow {page.url}'
 assert not errors, errors
 print(json.dumps({'room':code,'tested':'desktop and mobile contexts, create/join, private picks, spectator, safe cut, hit/winner, scoreboard, next round, reconnect, theme, About, no overflow/page errors','screenshots':[p.name for p in output.glob('*.png')]},indent=2))
 browser.close()
