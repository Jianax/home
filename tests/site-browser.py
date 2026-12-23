"""Read-only portal flows. Never signs into public sites or sends email."""
import argparse, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

NAMES={'clinical':'临床工具集','workbench':'BE Workbench','review':'BE 报告审核','learning':'临研知视',
       'matrix':'matrix','ezctd':'EZCTD','linxu':'临序','writing':'申报资料撰写 Skill'}
PLANNED={'matrix','ezctd','linxu','writing'}
EXTERNAL={'clinical':'https://cth.jclaw.top/home','workbench':'https://be-workbench.jclaw.top/','learning':'https://cv.jclaw.top/'}

def check(args):
    folder=args.artifacts.resolve()
    assert not folder.is_relative_to(Path(__file__).resolve().parents[1])
    folder.mkdir(exist_ok=True,parents=True)
    base=args.url.rstrip('/')
    errors=[]; checks=[]; views={}; tv_beacons=[]; unexpected=[]
    def note(name):
        checks.append(name); print('OK',name,flush=True)
    with sync_playwright() as run:
        browser=run.chromium.launch(headless=True)
        print('Browser:',browser.version)
        ctx=browser.new_context(viewport={'width':1280,'height':720},color_scheme='light')
        def page_at(path='/'):
            tab=ctx.new_page()
            tab.set_default_timeout(6000)
            tab.on('pageerror',lambda e:errors.append(str(e)))
            tab.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and not ('404' in msg.text and '/api/config' in msg.location.get('url','')) else None)
            def observe(req):
                if req.url.startswith((base+'/', 'data:', 'blob:')): return
                # The existing TV has its own policy. A beacon in the portal still fails.
                if (base=='https://www.jclaw.top' and tab.url==base+'/tv/' and
                    req.resource_type=='script' and req.url.startswith('https://static.cloudflareinsights.com/beacon.min.js/')):
                    tv_beacons.append('/tv/')
                    return
                unexpected.append(req.url.split('?')[0])
            tab.on('request',observe)
            tab.goto(base+path,wait_until='domcontentloaded',timeout=30000)
            return tab
        tab=page_at()
        def shot(name):
            tab.screenshot(path=folder/(name+'.png'))
        def title(name):expect(tab.locator('main h1')).to_have_text(name)
        def role(name):return tab.get_by_role('button',name=name,exact=True)
        def home_name(id):
            title(NAMES[id])
            expect(tab.locator('.choices [aria-pressed=true]')).to_have_attribute('data-slide',id)
            assert not tab.locator('body.inside').count()
        def dark(v='dark'):expect(tab.locator('html')).to_have_attribute('data-theme',v)
        home_name('clinical')
        dark()
        assert tab.locator('.logo').count()==1
        expect(tab.locator('nav .tv')).to_have_text('')
        def tv_icon(page):
            link=page.get_by_role('link',name='JCLAW TV',exact=True)
            expect(link).to_be_visible()
            expect(link).to_have_attribute('href','/tv/')
            assert link.evaluate("""e=>e.childNodes.length===1 && e.firstElementChild?.tagName==='svg'
               && !e.title && !e.textContent.trim() && getComputedStyle(e).columnGap==='0px'
               && e.getBoundingClientRect().width<=44 && e.firstElementChild.getBoundingClientRect().width>=16""")
        tv_icon(tab)
        expect(tab.locator('nav .apply')).to_have_text('申请')
        expect(tab.locator('#more')).to_have_attribute('data-loaded','clinical')
        tab.locator('.logotype').evaluate('img=>img.decode()')
        assert tab.locator('.logotype').evaluate('img=>img.complete && img.naturalWidth>0')
        assert tab.locator('.endorsement').inner_text()=='powered by pharmaxi'
        assert '临床研究产品目录' not in tab.locator('body').inner_text()
        assert tab.locator('.choices button').count()==8
        assert tab.locator('video').count()==0
        note('First visit is dark with system light. Approved brand and eight products')
        for w,h in [(1280,720),(1440,900)]:
            tab.set_viewport_size({'width':w,'height':h});tab.wait_for_timeout(240)
            shot(f'home-{w}')
            bounds=tab.evaluate('''() => ({height:document.querySelector('.launch').getBoundingClientRect().bottom,width:document.documentElement.scrollWidth,inner:innerHeight,
                visible: Array.from(document.querySelectorAll('.choices button')).filter(b=>b.getBoundingClientRect().right<=innerWidth).length})''')
            views[str(w)]=bounds;assert bounds['height']<=h+1 and bounds['width']<=w+1,bounds
        note('Product chooser fits both viewports, with further content directly beneath it')
        tab.evaluate('window.scrollTo(0, 360)')
        tab.wait_for_timeout(370)
        assert tab.evaluate("scrollY>100&&getComputedStyle(document.getElementById('mast')).backgroundColor!=='rgba(0, 0, 0, 0)'"),'Sticky header is transparent above moving text'
        shot('partial-scroll')
        tab.evaluate('window.scrollTo(0, 0)')
        tab.wait_for_timeout(350)
        note('Header retains contrast between the product and the first detail section')
        role('切换浅色模式').click();dark('light');shot('light')
        tab.reload();home_name('clinical');dark('light');tab.emulate_media(color_scheme='dark');dark('light')
        role('切换深色模式').click();dark()
        note('Explicit appearance persists through refresh and system changes')
        title('临床工具集')
        fixed=tab.locator('main h1').bounding_box()
        tab.mouse.move(28,220);tab.wait_for_timeout(420);shot('pointer-left')
        tab.mouse.move(1410,530,steps=16);tab.wait_for_timeout(420);shot('pointer-right')
        assert tab.locator('main h1').bounding_box()==fixed
        role('暂停背景动效').click()
        # A screenshot clipped to a full-screen canvas includes controls' hover rings.
        # Read the painted background itself to separate it from foreground changes.
        def canvas_frame():return tab.locator('#light').evaluate("e=>e.toDataURL()")
        tab.wait_for_timeout(450);frozen=canvas_frame()
        tab.mouse.move(42,255,steps=5);tab.wait_for_timeout(270)
        assert frozen==canvas_frame()
        role('开启背景动效').click()
        tab.wait_for_timeout(300)
        assert frozen!=canvas_frame()
        note('Pointer movement and motion toggle preserve foreground; disabled canvas is stable')
        tab.keyboard.press('ArrowRight');home_name('workbench')
        box=tab.locator('.exhibit').bounding_box()
        tab.mouse.move(box['x']+box['width']*.43,box['y']+35)
        tab.mouse.down();tab.mouse.move(box['x']+box['width']*.22,box['y']+35,steps=8);tab.mouse.up()
        home_name('review')
        role('上一项').click();home_name('workbench')
        note('Keyboard, previous/next and drag switch products without leaving the portal')
        for k,name in NAMES.items():
            tab.locator('.choices button[data-slide="'+k+'"]').click()
            home_name(k);tab.wait_for_timeout(420)
            assert tab.evaluate('document.querySelector(".launch").getBoundingClientRect().bottom <= innerHeight+1 && scrollY < 1'),k
            expect(tab.locator('#more')).to_have_attribute('data-loaded',k)
            if k in PLANNED:
                assert '待上线' in tab.locator('.description').inner_text()
                assert not tab.locator('#stage a[target], #stage [data-do^="apply"], #stage [data-do^="download"]').count()
            elif k in EXTERNAL:
                expect(tab.locator('#stage a[target]')).to_have_attribute('href',EXTERNAL[k])
            if k!='clinical':assert not tab.locator('video').count()
            shot('product-'+k)
            tab.locator('#stage a[href="#intro/'+k+'"]').click()
            title(name)
            expect(tab.locator('#mast .head-return')).to_be_visible()
            assert tab.locator('#more').bounding_box()['y']<130
            if k in PLANNED:
                assert not tab.locator('main a[target],main [data-do^="apply"],main [data-do^="download"]').count()
                assert '规划范围' in tab.locator('main').inner_text()
            if k=='clinical':
                expect(tab.locator('#answer')).to_contain_text('1,280')
                tab.locator('#counts').focus()
                tab.keyboard.press('ArrowRight');expect(tab.locator('#point')).to_have_text('21')
                assert '1,344' in tab.locator('#answer').inner_text()
                expect(tab.locator('#change')).to_contain_text('多 64 支')
            if k=='workbench':
                tab.locator('[data-time="3"]').click()
                expect(tab.locator('.kinetics .task-output')).to_contain_text('54 ng/mL')
                expect(tab.locator('.kinetics .task-output')).to_contain_text('59 ng/mL')
            if k=='learning':
                tab.locator('#startLesson').click()
                expect(tab.locator('#lessonBox')).to_contain_text('实际时间')
                tab.locator('#startLesson').click()
                expect(tab.locator('#lessonBox')).to_contain_text('本页回看')
            if k=='review':
                assert '虚构示例' in tab.locator('main').inner_text()
                shot('review-first')
                for idx in (1,2,0):
                    tab.locator(f'[data-part="{idx}"]').click()
                    expect(tab.locator(f'[data-part="{idx}"]')).to_have_attribute('aria-current','true')
                    tab.wait_for_timeout(650);shot('review-step-'+str(idx))
                tab.locator('#walk [data-do^=apply]').click()
                expect(tab.locator('#dialogTitle')).to_contain_text('BE 报告审核')
                assert not tab.locator('#draft').is_visible()
                tab.locator('#purpose').fill('我想对照正文与表格。')
                tab.locator('#scenario').select_option('team')
                expect(tab.locator('#team')).to_be_visible()
                tab.locator('#team').fill('测试小组')
                tab.locator('#scenario').select_option('single')
                expect(tab.locator('#team')).not_to_be_visible()
                role('预览申请邮件').click()
                assert 'BE 报告审核' in tab.locator('#draft').input_value()
                assert '测试小组' not in tab.locator('#draft').input_value()
                assert not any(NAMES[x] in tab.locator('dialog').inner_text() for x in PLANNED)
                assert tab.locator('#compose').get_attribute('href').startswith('mailto:hello@jclaw.top?')
                tab.locator('#draft').fill('测试草稿，不发送')
                assert '%E6%B5%8B' in tab.locator('#compose').get_attribute('href')
                tab.locator('#dialogTheme').click();dark('light')
                expect(tab.locator('#draft')).to_have_value('测试草稿，不发送')
                tab.locator('#dialogTheme').click();dark()
                shot('application')
                tab.keyboard.press('Escape');expect(tab.locator('dialog')).not_to_be_visible()
            tab.locator('#mast .head-return').click();home_name(k)
        note('All introductions, four read-only plans, material calculator, review rewind and unsent draft')
        tab.locator('.choices [data-slide=review]').click()
        expect(tab.locator('#more')).to_have_attribute('data-loaded','review')
        original=tab.locator('#more').element_handle()
        tab.mouse.move(580,310);tab.mouse.wheel(0,960)
        expect(tab.locator('#mast .head-return')).to_be_visible()
        assert original.evaluate('el=>el.isConnected')
        tab.locator('#mast .head-return').click()
        tab.locator('#stage a[href="#intro/review"]').click()
        assert original.evaluate("el=>el===document.querySelector('#more')")
        tab.locator('#mast .head-return').click()
        note('Native scrolling and explicit navigation reach one review instance')
        tab.keyboard.press('Control+k')
        tab.locator('#query').fill('临序')
        expect(tab.locator('#results a')).to_have_count(1)
        tab.keyboard.press('ArrowDown');tab.keyboard.press('Enter');title('临序')
        tab.locator('#mast .head-return').click();home_name('linxu')
        role('全部产品').click()
        tab.locator('#term').fill('审核')
        tab.get_by_label('工作环节').select_option('报告交付')
        tab.get_by_label('类型',exact=True).select_option('Skill')
        expect(tab.locator('.entry')).to_have_count(1)
        tab.locator('.entry').click();title('BE 报告审核')
        tab.locator('#mast .head-return').click()
        expect(tab.locator('#term')).to_have_value('审核')
        expect(tab.locator('.entry')).to_be_focused()
        tab.locator('#term').fill('无结果的搜索')
        tab.locator('#reset').click();expect(tab.locator('.entry')).to_have_count(8)
        shot('directory')
        note('Ctrl+K, filtered deep link, focus and scroll restoration, empty state')
        role('返回首页').click()
        tab.get_by_role('link',name='JCLAW TV').click()
        expect(tab).to_have_url(base+'/tv/')
        expect(tab.locator('body')).to_have_attribute('data-channel','cth')
        tab.keyboard.press('ArrowRight')
        expect(tab.locator('body')).to_have_attribute('data-channel','learn')
        tab.wait_for_timeout(630);shot('tv')
        tab.locator('.portal-back').click();home_name('clinical');dark()
        note('Independent TV changes channel and returns without a loop')
        for pt in ['/modules/review','/catalog']:
            tab.goto(base+pt);title('BE 报告审核' if 'review' in pt else '全部产品');tab.reload()
            title('BE 报告审核' if 'review' in pt else '全部产品')
        note('Clean URLs for catalog and review survive reload')
        tab.emulate_media(reduced_motion='reduce')
        tab.goto(base+'/modules/review');title('BE 报告审核')
        expect(tab.locator('#walk')).to_have_attribute('data-mode','static')
        assert tab.locator('#walk .steps small').count()==3
        shot('review-static')
        tab.emulate_media(color_scheme='light')
        tab.goto(base+'/');home_name('clinical')
        tab.set_viewport_size({'width':390,'height':844})
        tab.wait_for_timeout(350)
        tv_icon(tab)
        assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        shot('mobile-smoke')
        for blocked in (False,True):
            alt=browser.new_context(viewport={'width':1280,'height':720},color_scheme='light')
            alt.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})" if blocked else "localStorage.setItem('jclaw.theme','unknown')")
            p=alt.new_page();p.goto(base+'/')
            expect(p.locator('main h1')).to_have_text('临床工具集')
            expect(p.locator('html')).to_have_attribute('data-theme','dark')
            p.locator('#theme').click();expect(p.locator('html')).to_have_attribute('data-theme','light')
            alt.close()
        note('Reduced motion, invalid theme, blocked localStorage and in-page override')
        retry_context=browser.new_context(viewport={'width':1280,'height':720},color_scheme='light')
        isolated=retry_context.new_page()
        isolated.set_default_timeout(7000)
        isolated.on('pageerror',lambda e:errors.append(str(e)))
        path='**/modules/workbench/detail.js*'
        isolated.route(path,lambda route:route.abort('failed'))
        isolated.goto(base+'/')
        isolated.locator('.choices button[data-slide=workbench]').click()
        expect(isolated.locator('#more')).to_have_attribute('data-loaded','unavailable')
        expect(isolated.locator('#stage a[target]')).to_have_attribute('href',EXTERNAL['workbench'])
        isolated.unroute(path)
        isolated.locator('#more button[data-do=reloadModule]').click()
        expect(isolated.locator('#more')).to_have_attribute('data-loaded','workbench')
        isolated.locator('.choices button[data-slide=clinical]').click()
        expect(isolated.locator('#more')).to_have_attribute('data-loaded','clinical')
        retry_context.close()
        note('Failed module is isolated, external action remains usable and retry restores the detail')
        mail_context=browser.new_context(viewport={'width':390,'height':844})
        mail_context.add_init_script("Object.defineProperty(navigator,'clipboard',{get(){throw new Error('denied')}})")
        small=mail_context.new_page()
        small.on('pageerror',lambda e:errors.append(str(e)))
        small.goto(base+'/modules/review')
        expect(small.locator('#more')).to_have_attribute('data-loaded','review')
        small.locator('nav .apply').click()
        small.locator('#purpose').fill('核实引用。')
        small.get_by_role('button',name='预览申请邮件',exact=True).click()
        small.locator('#draft').fill('自填用途，请勿覆盖。')
        small.get_by_role('button',name='复制邮件',exact=True).click()
        expect(small.locator('#manual')).to_be_visible()
        assert 'hello@jclaw.top' in small.locator('#manual').input_value()
        assert '自填用途' in small.locator('#manual').input_value()
        expect(small.locator('#draft')).to_have_value('自填用途，请勿覆盖。')
        assert small.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        small.screenshot(path=folder/'copy-fallback.png')
        mail_context.close()
        note('Blocked clipboard keeps the recipient, subject and manual draft available on a narrow screen')
        assert not errors,errors
        assert not unexpected,unexpected
        browser.close()
    (folder/'summary.json').write_text(json.dumps(dict(checks=checks,root=base,views=views,errors=errors,unexpected=unexpected,tv_beacons=tv_beacons),indent=2,ensure_ascii=False),encoding='utf8')
    print(len(checks),'groups passed.')
if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--url',required=True);cli.add_argument('--local-film',action='store_true')
    cli.add_argument('--artifacts',type=Path,required=True)
    check(cli.parse_args())
