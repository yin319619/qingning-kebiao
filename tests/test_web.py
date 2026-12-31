#!/usr/bin/env python3
"""青柠课表 v3.0 网页 / App 桥接回归测试（需要 playwright + chromium）。"""
import asyncio, os, json, shutil
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
FILE = (ROOT / 'web' / 'index.html').as_uri()
CHROMIUM = os.environ.get('CHROMIUM') or shutil.which('chromium') or shutil.which('chromium-browser') or shutil.which('google-chrome')
BRIDGE = r"""
window.__calls = [];
window.QingNingSync = {
  _a: {user:'2026001', pass:'demo-pass', term:'20260', remember:true, lastAuto:'0'},
  getAccount(){ return JSON.stringify(this._a); },
  saveAccount(u,p,t,r){ this._a={user:u,pass:p||this._a.pass,term:t,remember:r,lastAuto:this._a.lastAuto}; },
  markAutoChecked(){ this._a.lastAuto=String(Date.now()); },
  sync(u,p,t){ window.__calls.push('sync'); return JSON.stringify({ok:true, xm:'示例同学', xxmc:'示例大学', term:t, startDate:'2026-08-31',
    courses:[{name:'示例课程A',teacher:'李老师',room:'A101',day:1,start:1,end:2,weeks:[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]},
             {name:'示例课程B',teacher:'王老师',room:'B202',day:3,start:3,end:4,weeks:[1,2,3,4,5,6,7,8]}],
    diagnostics:{elapsedMs:12345,httpRequests:5,retries:1,okWeeks:20,maxWeek:20,courseCount:2}}); },
  syncAsync(id,u,p,t){ window.__calls.push('syncAsync:'+id); setTimeout(function(){
      window.__qnSyncDone(id, JSON.stringify({ok:true, term:t, startDate:'2026-08-31',
        courses:[{name:'示例课程A',teacher:'李老师',room:'A101',day:1,start:1,end:2,weeks:[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]}],
        diagnostics:{elapsedMs:5000,httpRequests:3,retries:0}})); }, 60); },
  exams(u,p){ return JSON.stringify({ok:true, xxmc:'示例大学', count:0, exams:[]}); },
  grades(u,p,t){ return JSON.stringify({ok:true, xm:'示例同学', xxmc:'示例大学', count:2, grades:[
    {term:'20260', termName:'2026-2027学年第一学期', kcdm:'DEMO01', items:[{k:'kcmc',v:'示例课程A'},{k:'xf',v:'3.0'},{k:'cj',v:'92'},{k:'jd',v:'4.2'},{k:'jsxm',v:'李老师'}]},
    {term:'20260', termName:'2026-2027学年第一学期', kcdm:'DEMO02', items:[]}
  ]}); },
  calendar(u,p){ return JSON.stringify({ok:true, terms:[{dm:'20260',mc:'2026-2027学年第一学期',current:true},{dm:'20252',mc:'2025-2026学年第二学期',current:false}],
    currentTerm:'20260', currentTermName:'2026-2027学年第一学期', currentWeek:1, maxWeek:20, startDate:'2026-08-31', xxmc:'示例大学', xm:'示例同学'}); },
  checkUpdate(){ window.__calls.push('checkUpdate'); return JSON.stringify({ok:true, current:'3.0', latest:'3.1', tag:'v3.1', hasUpdate:true, url:'https://github.com/example/repo/releases/tag/v3.1', apkUrl:'https://github.com/example/repo/releases/download/v3.1/app.apk', assetName:'app.apk', assetSize:12345678, notes:'- 新增测试功能\n- 修复已知问题', publishedAt:'2026-12-31T00:00:00Z', msg:''}); },
  downloadUpdate(url,name){ window.__calls.push('downloadUpdate'); return 'ok'; },
  saveTextFile(name,content,mime){ window.__savedFile={name:name,content:content,mime:mime}; return 'ok'; },
  openUrl(url){ window.__calls.push('openUrl:'+url); },
  openBatterySettings(){ window.__calls.push('openBatterySettings'); },
  openAppSettings(){ window.__calls.push('openAppSettings'); },
  saveSchedule(s){ window.__sched=s; },
  updateWidgets(){ window.__widgets=(window.__widgets||0)+1; },
  getReminderState(){ return JSON.stringify({notif:false, exact:false, sdk:35}); },
  requestNotificationPermission(){ window.__calls.push('requestNotif'); },
  requestExactPermission(){ window.__calls.push('requestExact'); },
  setReminders(s){ window.__rem=s; },
  shareImage(url,name){ window.__img={len:url.length, name:name}; return 'ok'; }
};
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROMIUM) if CHROMIUM else await p.chromium.launch()
        # ------------- 1. browser, no bridge, no data
        ctx = await b.new_context(viewport={'width':420,'height':900}, accept_downloads=True)
        pg = await ctx.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(FILE); await pg.wait_for_timeout(250)
        cc = await pg.evaluate("JSON.parse(localStorage.getItem('qingning_kebiao_v2') || 'null')")
        print('A localStorage after first load:', cc)
        assert await pg.locator('#empty').is_visible(), 'empty state should show'
        assert await pg.locator('#emptyDemo').is_visible(), 'demo button should show'
        assert await pg.evaluate("document.querySelectorAll('.course').length") == 0
        # load demo
        await pg.click('#emptyDemo'); await pg.wait_for_timeout(200)
        courses = await pg.evaluate("JSON.parse(localStorage.getItem('qingning_kebiao_v2')).courses")
        print('A demo courses:', len(courses), 'all demo:', all(c.get('demo') for c in courses))
        assert len(courses) == 8 and all(c.get('demo') for c in courses)
        # settings open
        await pg.click('#btnSettings'); await pg.wait_for_timeout(150)
        for bid in ['btnSearchCourses','btnFreeSlots','btnConflicts','btnExportIcs','btnShareImg','btnPrivacy','btnDemo','btnRollback','btnCheckAppUpdate','btnOpenRepo']:
            assert await pg.locator('#'+bid).count() == 1, 'missing '+bid
        assert await pg.locator('#btnExams').count() == 0, 'no bridge should hide exams'
        # search
        await pg.click('#btnSearchCourses'); await pg.wait_for_timeout(100)
        await pg.fill('#searchInput', '示例'); await pg.wait_for_timeout(100)
        n = await pg.locator('.search-item').count(); print('A search hits:', n); assert n == 8
        await pg.fill('#searchInput', '不存在的课程'); await pg.wait_for_timeout(100)
        assert '没有找到' in await pg.inner_text('#searchResults')
        await pg.click('#sheetClose'); await pg.wait_for_timeout(350)
        # free slots via week picker
        await pg.click('#weekPill'); await pg.wait_for_timeout(100)
        await pg.fill('#wkJumpInput','5'); await pg.click('#wkJumpBtn'); await pg.wait_for_timeout(150)
        wk = await pg.evaluate("JSON.parse(localStorage.getItem('qingning_kebiao_v2')).week"); print('A jumped week:', wk); assert wk == 5
        await pg.click('#weekPill'); await pg.wait_for_timeout(100)
        await pg.click('#btnWkFree'); await pg.wait_for_timeout(120)
        fr = await pg.locator('.free-row').count(); print('A free rows:', fr); assert fr == 7
        await pg.click('#sheetClose'); await pg.wait_for_timeout(350)
        # conflicts
        await pg.click('#btnSettings'); await pg.wait_for_timeout(120)
        await pg.click('#btnConflicts'); await pg.wait_for_timeout(100)
        print('A conflicts:', (await pg.inner_text('.sheet')).split('\n')[1][:40])
        await pg.click('#sheetClose'); await pg.wait_for_timeout(350)
        # ICS download
        await pg.click('#btnSettings'); await pg.wait_for_timeout(120)
        async with pg.expect_download() as dl_info:
            await pg.click('#btnExportIcs')
        dl = await dl_info.value
        path = await dl.path(); data = open(path, encoding='utf-8').read()
        print('A ics:', dl.suggested_filename, len(data), data.count('BEGIN:VEVENT'))
        assert data.count('BEGIN:VEVENT') > 0
        await pg.wait_for_timeout(100)
        await pg.click('#sheetClose'); await pg.wait_for_timeout(350)
        # share theme picker -> pick lime -> image canvas -> download anchor
        await pg.click('#btnSettings'); await pg.wait_for_timeout(120)
        await pg.click('#btnShareImg'); await pg.wait_for_timeout(100)
        assert await pg.locator('[data-share-theme]').count() == 3
        async with pg.expect_download() as dl2_info:
            await pg.click('[data-share-theme="lime"]')
        dl2 = await dl2_info.value
        print('A share img:', dl2.suggested_filename)
        await pg.wait_for_timeout(150)
        # privacy
        await pg.click('#btnSettings'); await pg.wait_for_timeout(120)
        await pg.click('#btnPrivacy'); await pg.wait_for_timeout(100)
        pr = await pg.inner_text('.privacy-box'); assert '数据只保存在本机' in pr
        await pg.click('#sheetClose'); await pg.wait_for_timeout(350)
        # week picker + footer
        await pg.click('#weekPill'); await pg.wait_for_timeout(100); await pg.click('#sheetClose')
        print('A errors:', errs); assert not errs

        # ------------- 2. bridge page
        ctx2 = await b.new_context(viewport={'width':420,'height':900})
        pg2 = await ctx2.new_page()
        errs2=[]; pg2.on('pageerror', lambda e: errs2.append(str(e)))
        pg2.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg2.add_init_script(BRIDGE)
        await pg2.goto(FILE); await pg2.wait_for_timeout(1700)
        print('B calls after load:', await pg2.evaluate("window.__calls"))
        assert await pg2.locator('#appUpdateBanner').is_visible(), 'app update banner should show'
        print('B app update text:', await pg2.inner_text('#appUpdateBannerText'))
        # auto sync result banner: 1 course vs empty -> 新增1
        print('B sync banner hidden:', await pg2.evaluate("document.getElementById('updateBanner').hidden"), await pg2.inner_text('#updateBannerText'))
        assert await pg2.locator('#appUpdateBanner').is_visible()
        # click app update banner -> sheet -> download
        await pg2.click('#appUpdateBanner'); await pg2.wait_for_timeout(120)
        st = await pg2.inner_text('.sheet'); assert 'v3.1' in st and '新增测试功能' in st
        await pg2.click('#btnDownloadUpdate'); await pg2.wait_for_timeout(100)
        assert 'downloadUpdate' in await pg2.evaluate("window.__calls")
        # click sync update banner -> import sheet preview -> apply update
        await pg2.click('#updateBanner'); await pg2.wait_for_timeout(300)
        prev = await pg2.inner_text('#importPreview'); print('B preview:', prev[:80].replace('\n',' | '))
        assert '示例课程A' in prev
        if await pg2.locator('#btnApplyUpdate').count():
            await pg2.click('#btnApplyUpdate'); await pg2.wait_for_timeout(150)
        elif await pg2.locator('#btnFirstImport').count():
            await pg2.click('#btnFirstImport'); await pg2.wait_for_timeout(150)
        cs = await pg2.evaluate("JSON.parse(localStorage.getItem('qingning_kebiao_v2')).courses")
        print('B courses after update:', [c['name'] for c in cs]); assert [c['name'] for c in cs] == ['示例课程A']
        # settings: new tools exist
        await pg2.click('#btnSettings'); await pg2.wait_for_timeout(120)
        for bid in ['btnExams','btnGrades','btnCalendar','btnSyncDiag','btnBgGuide']:
            assert await pg2.locator('#'+bid).count() == 1, 'missing bridge button '+bid
        # rollback button exists after applyUpdate
        assert await pg2.locator('#btnRollback').count() == 1
        # sync diagnostics
        await pg2.click('#btnSyncDiag'); await pg2.wait_for_timeout(100)
        dg = await pg2.inner_text('.sheet'); print('B diag:', dg[:120].replace('\n',' | ')); assert '自动检查' in dg
        await pg2.click('#sheetClose'); await pg2.wait_for_timeout(80)
        # calendar
        await pg2.click('#btnSettings'); await pg2.wait_for_timeout(100); await pg2.click('#btnCalendar'); await pg2.wait_for_timeout(350)
        cal = await pg2.inner_text('.sheet'); print('B cal:', cal[:100].replace('\n',' | ')); assert '2026-08-31' in cal and '第 20 周' in cal
        await pg2.locator('[data-cal-week="3"]').click(); await pg2.wait_for_timeout(150)
        assert await pg2.evaluate("JSON.parse(localStorage.getItem('qingning_kebiao_v2')).week") == 3
        # grades
        await pg2.click('#btnSettings'); await pg2.wait_for_timeout(100); await pg2.click('#btnGrades'); await pg2.wait_for_timeout(350)
        gr = await pg2.inner_text('.sheet'); print('B grades:', gr[:120].replace('\n',' | '))
        assert '示例课程A' in gr and '92' in gr and '学分' in gr
        await pg2.click('#sheetClose'); await pg2.wait_for_timeout(80)
        # background guide
        await pg2.click('#btnSettings'); await pg2.wait_for_timeout(100); await pg2.click('#btnBgGuide'); await pg2.wait_for_timeout(100)
        gd = await pg2.inner_text('.sheet'); assert '电池' in gd and '通知权限' in gd
        await pg2.click('#btnOpenBattery'); await pg2.wait_for_timeout(80)
        await pg2.click('#btnOpenAppSet'); await pg2.wait_for_timeout(80)
        assert 'openBatterySettings' in await pg2.evaluate("window.__calls") and 'openAppSettings' in await pg2.evaluate("window.__calls")
        await pg2.click('#sheetClose'); await pg2.wait_for_timeout(80)
        # reminders state
        await pg2.click('#btnSettings'); await pg2.wait_for_timeout(100)
        await pg2.check('#setReminder'); await pg2.wait_for_timeout(120)
        assert 'requestNotif' in await pg2.evaluate("window.__calls")
        has_rem = await pg2.evaluate("typeof window.__rem === 'string'")
        rem = json.loads(await pg2.evaluate("window.__rem || '[]'"))
        print('B reminders scheduled:', has_rem, 'count(<=this week):', len(rem))
        assert has_rem
        # ICS via bridge
        await pg2.click('#btnExportIcs'); await pg2.wait_for_timeout(100)
        sf = await pg2.evaluate("window.__savedFile"); print('B saved ics:', sf['name'], len(sf['content']), sf['mime']); assert sf['name'].endswith('.ics')
        # demo + rollback
        await pg2.click('#btnDemo'); await pg2.wait_for_timeout(150)
        assert await pg2.evaluate("JSON.parse(localStorage.getItem('qingning_kebiao_v2')).courses.length") == 8
        await pg2.click('#btnSettings'); await pg2.wait_for_timeout(100)
        await pg2.click('#btnRollback'); await pg2.wait_for_timeout(150)
        assert await pg2.evaluate("JSON.parse(localStorage.getItem('qingning_kebiao_v2')).courses.length") == 1
        # privacy web
        await pg2.click('#btnSettings'); await pg2.wait_for_timeout(100); await pg2.click('#btnPrivacy'); await pg2.wait_for_timeout(80)
        await pg2.click('#btnOpenPrivacyWeb'); await pg2.wait_for_timeout(80)
        assert any(x.startswith('openUrl:') and 'PRIVACY' in x for x in await pg2.evaluate("window.__calls"))
        print('B errors:', errs2); assert not errs2
        await b.close()
        print('ALL OK')

asyncio.run(main())
