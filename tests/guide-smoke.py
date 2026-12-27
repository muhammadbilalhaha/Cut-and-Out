from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os
base = os.environ.get('CUTOUT_TEST_URL', 'http://localhost:3000')
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (320, 390, 1365):
        page = browser.new_page(viewport={'width':width,'height':844})
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base)
        page.get_by_role('link', name='How to Play', exact=True).click()
        expect(page.get_by_role('heading', name='How to play', exact=True)).to_be_visible()
        assert page.locator('.guide-quick li').count()==3
        assert page.locator('.guide-advanced .guide-steps li').count()==8
        page.get_by_role('button', name='اردو').click()
        expect(page.locator('.guide-content')).to_have_attribute('dir', 'rtl')
        expect(page.get_by_role('heading', name='کھیلنے کا طریقہ')).to_be_visible()
        assert page.locator('.guide-quick li').count()==3
        assert page.locator('.guide-advanced .guide-steps li').count()==8
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        page.get_by_role('button',name='Switch to dark mode').click()
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        if width==390: page.screenshot(path='tests/artifacts/guide-urdu-dark-mobile.png',full_page=True)
        page.get_by_role('button',name='English').click()
        expect(page.locator('.guide-content')).to_have_attribute('dir','ltr')
        if width==1365:
            page.get_by_role('button',name='Switch to light mode').click()
            page.screenshot(path='tests/artifacts/guide-english-desktop.png',full_page=True)
        assert not errors, errors
        page.close()
    browser.close()
print('Guide passed on 320px, 390px and desktop, both languages and themes.')
