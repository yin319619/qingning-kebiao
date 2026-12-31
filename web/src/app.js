(function(){
  'use strict';
  var P = window.ScheduleParser;
  var LS_KEY = 'qingning_kebiao_v2';
  var WEEK_NAMES = ['周一','周二','周三','周四','周五','周六','周日'];
  var PALETTE = [
    { bg:'#DDF5EA', ink:'#17735A', bar:'#4FC79B' },
    { bg:'#DCEFFB', ink:'#1F6191', bar:'#58AEE6' },
    { bg:'#FFEBD9', ink:'#9A5220', bar:'#F2A25E' },
    { bg:'#ECE6FB', ink:'#5B3FA8', bar:'#9B85E8' },
    { bg:'#FFF5C9', ink:'#80660A', bar:'#E3C34B' },
    { bg:'#FFE3EA', ink:'#A23A5A', bar:'#F189A6' },
    { bg:'#D9F6F3', ink:'#1B716E', bar:'#57C9C3' },
    { bg:'#E9F1D8', ink:'#4E6917', bar:'#9CC158' }
  ];
  /* 2026-2027 学年第一学期：老生 2026-08-31（周一）开课，共 20 教学周 */
  var DEFAULT_START = '2026-08-31';
  /* 默认作息（仅显示每节开始时间，可在设置里按学校作息修改） */
  var DEFAULT_TIMES = ['08:00','08:55','10:00','10:55','14:00','14:55','16:10','17:05','19:00','19:55','20:45','21:35'];

  /* App 与发布配置：换学校 / 仓库时只改这里；原生端对应 SchoolConfig.java */
  var APP_CONFIG = {
    name: '青柠课表', schoolName: '烟台南山学院', schoolCode: '12332', version: '3.0.1',
    repo: 'yin319619/qingning-kebiao',
    releasePage: 'https://github.com/yin319619/qingning-kebiao/releases/latest',
    repoPage: 'https://github.com/yin319619/qingning-kebiao',
    privacyPage: 'https://github.com/yin319619/qingning-kebiao/blob/main/docs/PRIVACY.md'
  };
  /* 首次启动不内置任何真实课表；示例课表为虚构数据，仅在用户主动点击“试用示例课表”时载入 */
  var DEMO_COURSES = [
    {"name":"高等数学（示例）","teacher":"李老师","room":"教A101","day":1,"start":1,"end":2,"weeks":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]},
    {"name":"大学英语（示例）","teacher":"王老师","room":"教B203","day":1,"start":3,"end":4,"weeks":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]},
    {"name":"程序设计基础（示例）","teacher":"陈老师","room":"实验楼302","day":2,"start":1,"end":2,"weeks":[1,2,3,4,5,6,7,8,9,10,11,12]},
    {"name":"线性代数（示例）","teacher":"赵老师","room":"教A205","day":3,"start":3,"end":4,"weeks":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]},
    {"name":"中国近现代史纲要（示例）","teacher":"刘老师","room":"教C108","day":3,"start":5,"end":6,"weeks":[1,2,3,4,5,6,7,8,9,10,11,12,13,14]},
    {"name":"大学体育（示例）","teacher":"孙老师","room":"体育场","day":4,"start":3,"end":4,"weeks":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]},
    {"name":"数据结构（示例）","teacher":"周老师","room":"实验楼305","day":5,"start":1,"end":2,"weeks":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]},
    {"name":"创新创业基础（示例）","teacher":"吴老师","room":"教B101","day":5,"start":5,"end":6,"weeks":[3,4,5,6,7,8,9,10,11,12]}
  ];
  var ROLLBACK_KEY = 'qingning_rollback_v1';
  var LAST_SYNC_KEY = 'qingning_last_sync_v1';
  var APP_UPDATE_KEY = 'qingning_app_update_v1';
  var state = { courses: [], week: 1, semesterStart: DEFAULT_START, periodTimes: DEFAULT_TIMES.slice(), theme: 'auto', autoCheck: true, reminderEnabled: false, reminderLead: 15 };
  var latestAppUpdate = null;
  var appUpdateIgnoredTag = '';
  var lastSyncInfo = null;
  var shareTheme = 'light';
  var syncStartAt = 0;
  var autoResult = null;
  var editingId = null;
  var pendingImport = null;
  var toastTimer = null;

  /* ---------------- 工具 ---------------- */
  function $(id){ return document.getElementById(id); }
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(ch){
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch];
    });
  }
  function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function clampWeek(w){ w = parseInt(w, 10) || 1; return Math.max(1, Math.min(P.MAX_WEEK, w)); }
  function todayCol(){ var d = new Date().getDay(); return d === 0 ? 7 : d; }
  function toast(msg){
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 2300);
  }
  function colorOf(name){
    var h = 0;
    for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return PALETTE[h % PALETTE.length];
  }
  function weeksLabel(weeks){
    if (!weeks || !weeks.length) return '未设置周次';
    var s = weeks.slice().sort(function(a,b){ return a - b; });
    if (s.length >= 3) {
      var odd = s.every(function(n){ return n % 2 === 1; });
      var even = s.every(function(n){ return n % 2 === 0; });
      if (odd && s[s.length - 1] - s[0] === (s.length - 1) * 2) return s[0] + '-' + s[s.length - 1] + '周(单周)';
      if (even && s[s.length - 1] - s[0] === (s.length - 1) * 2) return s[0] + '-' + s[s.length - 1] + '周(双周)';
    }
    var parts = [], a = s[0], b = s[0];
    for (var i = 1; i <= s.length; i++) {
      if (i < s.length && s[i] === b + 1) { b = s[i]; }
      else { parts.push(a === b ? String(a) : a + '-' + b); a = b = s[i]; }
    }
    return parts.join(',') + '周';
  }
  function rangeWeeks(a, b){ var arr = []; for (var i = a; i <= b; i++) arr.push(i); return arr; }
  function sectionLabel(c){ return '第' + c.start + (c.end > c.start ? '-' + c.end : '') + '节'; }
  function courseKey(c){ return [c.name, c.day, c.start, c.end].join('|'); }
  function courseKeyFull(c){ return courseKey(c) + '|' + (c.weeks || []).join('.'); }
  function dayKey(d){ return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function isTimeStr(v){ return /^([01]?\d|2[0-3]):[0-5]\d$/.test(v); }
  function padTime(v){ var m = /^(\d{1,2}):(\d{2})$/.exec(v); return m ? (('0' + m[1]).slice(-2) + ':' + m[2]) : ''; }

  /* ---------------- 当前周计算 ---------------- */
  function calcCurrentWeek(){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(state.semesterStart || '');
    if (!m) return null;
    var start = new Date(+m[1], +m[2] - 1, +m[3]);
    if (isNaN(start.getTime())) return null;
    var now = new Date(); now.setHours(0, 0, 0, 0);
    var diff = Math.floor((now.getTime() - start.getTime()) / 86400000);
    if (diff < 0) return 1;
    return Math.max(1, Math.min(P.MAX_WEEK, Math.floor(diff / 7) + 1));
  }

  /* ---------------- 存储 ---------------- */
  function normalizeStored(c){
    return {
      id: c.id || uid(), name: String(c.name), teacher: c.teacher || '', room: c.room || '',
      day: +c.day, start: +c.start, end: +c.end,
      weeks: (c.weeks || []).map(Number).filter(function(n){ return n >= 1 && n <= P.MAX_WEEK; })
        .filter(function(n, i, a){ return a.indexOf(n) === i; }).sort(function(a,b){ return a - b; }),
      manual: !!c.manual, pinned: !!c.pinned, demo: !!c.demo
    };
  }
  function validCourse(c){
    return c && typeof c.name === 'string' && c.name &&
      c.day >= 1 && c.day <= 7 && c.start >= 1 && c.end >= c.start &&
      Array.isArray(c.weeks) && c.weeks.length > 0;
  }
  function load(){
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw && Array.isArray(window.__QN_PREFILL__) && window.__QN_PREFILL__.length) {
        state.courses = window.__QN_PREFILL__.filter(validCourse).map(normalizeStored);
        return;
      }
      if (raw) {
        var d = JSON.parse(raw) || {};
        if (Array.isArray(d.courses)) state.courses = d.courses.filter(validCourse).map(normalizeStored);
        state.week = clampWeek(d.week || 1);
        if (typeof d.semesterStart === 'string') state.semesterStart = d.semesterStart;
        if (Array.isArray(d.periodTimes) && d.periodTimes.length === 12) {
          state.periodTimes = d.periodTimes.map(function(t){ return t && isTimeStr(String(t)) ? padTime(String(t)) : ''; });
        }
        if (d.theme === 'light' || d.theme === 'dark' || d.theme === 'auto') state.theme = d.theme;
        if (typeof d.autoCheck === 'boolean') state.autoCheck = d.autoCheck;
        if (typeof d.reminderEnabled === 'boolean') state.reminderEnabled = d.reminderEnabled;
        if (d.reminderLead) state.reminderLead = +d.reminderLead || 15;
      }
    } catch (e) {}
  }
  function save(){
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
    pushNativeState();
  }

  /* ---------------- 同步前快照 / 回滚 ---------------- */
  function snapshotBeforeChange(reason){
    try {
      localStorage.setItem(ROLLBACK_KEY, JSON.stringify({
        at: Date.now(), reason: reason || '', courses: state.courses,
        semesterStart: state.semesterStart, periodTimes: state.periodTimes
      }));
    } catch (e) {}
  }
  function getRollbackInfo(){
    try {
      var raw = localStorage.getItem(ROLLBACK_KEY);
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || !Array.isArray(d.courses)) return null;
      return d;
    } catch (e) { return null; }
  }
  function rollbackLastChange(){
    var d = getRollbackInfo();
    if (!d) { toast('没有可恢复的快照'); return; }
    if (!confirm('恢复为「' + (d.reason || '上次操作前') + '」的课表（' + d.courses.length + ' 条）？当前课表会被覆盖。')) return;
    state.courses = d.courses.map(normalizeStored);
    if (d.semesterStart) state.semesterStart = d.semesterStart;
    if (Array.isArray(d.periodTimes) && d.periodTimes.length === 12) state.periodTimes = d.periodTimes;
    try { localStorage.removeItem(ROLLBACK_KEY); } catch (e) {}
    var nw = calcCurrentWeek(); if (nw) state.week = nw;
    save(); closeSheet(); render(); toast('已恢复到操作前的课表');
  }

  /* ---------------- 账号 / 同步诊断 ---------------- */
  function getAccount(){
    var acc = {};
    try { acc = JSON.parse((window.QingNingSync && window.QingNingSync.getAccount && window.QingNingSync.getAccount()) || '{}') || {}; } catch (e) { acc = {}; }
    return acc;
  }
  function loadLastSync(){
    try { lastSyncInfo = JSON.parse(localStorage.getItem(LAST_SYNC_KEY) || 'null'); } catch (e) { lastSyncInfo = null; }
    return lastSyncInfo;
  }
  function recordSync(res, mode){
    var diag = (res && res.diagnostics) || {};
    var info = {
      at: Date.now(), ok: !!(res && res.ok), mode: mode || 'manual',
      msg: (res && res.msg) || '',
      count: res && res.courses ? res.courses.length : 0,
      term: res && res.term ? res.term : '',
      elapsedMs: diag.elapsedMs || (syncStartAt ? Date.now() - syncStartAt : 0),
      retries: diag.retries != null ? diag.retries : null,
      httpRequests: diag.httpRequests != null ? diag.httpRequests : null,
      okWeeks: diag.okWeeks != null ? diag.okWeeks : null,
      maxWeek: diag.maxWeek != null ? diag.maxWeek : null
    };
    lastSyncInfo = info;
    try { localStorage.setItem(LAST_SYNC_KEY, JSON.stringify(info)); } catch (e) {}
  }
  function fmtTime(ts){
    if (!ts) return '未知';
    var d = new Date(ts);
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  /* ---------------- App 原生能力桥接 ---------------- */
  function hasBridge(){ return !!(window.QingNingSync && window.QingNingSync.sync); }
  function isDark(){ return document.documentElement.dataset.theme === 'dark'; }
  function applyTheme(){
    var t = state.theme;
    if (t !== 'light' && t !== 'dark') {
      var dark = false;
      try { dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) {}
      t = dark ? 'dark' : 'light';
    }
    document.documentElement.dataset.theme = t;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0E1915' : '#F2FAF5');
  }
  function pushNativeState(){
    if (!hasBridge() || !window.QingNingSync.saveSchedule) return;
    try {
      window.QingNingSync.saveSchedule(JSON.stringify({
        semesterStart: state.semesterStart, periodTimes: state.periodTimes, courses: state.courses
      }));
    } catch (e) {}
    pushReminders();
  }
  function pushReminders(){
    if (!hasBridge() || !window.QingNingSync.setReminders) return;
    try {
      if (!state.reminderEnabled) { window.QingNingSync.setReminders('[]'); return; }
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(state.semesterStart || '');
      var list = [];
      if (m) {
        var start = new Date(+m[1], +m[2] - 1, +m[3]);
        var now = new Date();
        var lead = (+state.reminderLead || 15) * 60000;
        for (var d = 0; d < 8; d++) {
          var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
          var diffDays = Math.round((day.getTime() - start.getTime()) / 86400000);
          var wk = Math.floor(diffDays / 7) + 1;
          if (diffDays < 0 || wk < 1 || wk > P.MAX_WEEK) continue;
          var wd = day.getDay(); if (wd === 0) wd = 7;
          state.courses.forEach(function(c){
            if (c.day !== wd || c.weeks.indexOf(wk) < 0) return;
            var ts = state.periodTimes[c.start - 1];
            if (!isTimeStr(ts || '')) return;
            var hm = padTime(ts).split(':');
            var at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), +hm[0], +hm[1], 0, 0).getTime() - lead;
            if (at <= now.getTime() + 5000) return;
            var ymd = day.getFullYear() + ('0' + (day.getMonth() + 1)).slice(-2) + ('0' + day.getDate()).slice(-2);
            list.push({
              id: c.id + '-' + ymd,
              at: at,
              title: ts + ' ' + sectionLabel(c) + '《' + c.name + '》',
              body: (c.room ? c.room : '') + (c.teacher ? ' · ' + c.teacher : '') + ' · ' + state.reminderLead + ' 分钟后开始'
            });
          });
        }
      }
      window.QingNingSync.setReminders(JSON.stringify(list));
    } catch (e) {}
  }
  function maybeAutoCheck(){
    if (!hasBridge() || !state.autoCheck || !window.QingNingSync.syncAsync) return;
    var acc;
    try { acc = JSON.parse(window.QingNingSync.getAccount() || '{}') || {}; } catch (e) { return; }
    if (!acc.user || !acc.pass) return;
    var last = +acc.lastAuto || 0;
    if (Date.now() - last < 12 * 3600 * 1000) return;
    try { window.QingNingSync.markAutoChecked && window.QingNingSync.markAutoChecked(); } catch (e) {}
    window.QingNingSync.syncAsync('auto', acc.user, acc.pass, acc.term || guessTerm());
  }
  /* ---------------- App 新版本检查（GitHub Releases） ---------------- */
  function openUrl(url){
    if (!url) return;
    if (hasBridge() && window.QingNingSync.openUrl) { window.QingNingSync.openUrl(url); return; }
    try { window.open(url, '_blank'); } catch (e) { location.href = url; }
  }
  function showAppUpdateBanner(info){
    if (!info || !info.hasUpdate) return;
    if (appUpdateIgnoredTag && appUpdateIgnoredTag === info.tag) return;
    latestAppUpdate = info;
    $('appUpdateBannerText').textContent = '发现新版本 ' + (info.tag || ('v' + info.latest)) + '，点这里查看更新内容';
    $('appUpdateBanner').hidden = false;
  }
  function openAppUpdateSheet(info){
    info = info || latestAppUpdate;
    if (!info || !info.ok) { toast((info && info.msg) || '检查更新失败'); return; }
    latestAppUpdate = info;
    var notes = esc(info.notes || '暂无更新说明').replace(/\n/g, '<br>');
    var canDownload = !!info.apkUrl;
    var html = '<div class="sheet-title"><span>发现新版本 ' + esc(info.tag || ('v' + info.latest)) + '</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc">当前版本 v' + esc(info.current || APP_CONFIG.version) + (info.publishedAt ? ' · 发布于 ' + esc(String(info.publishedAt).slice(0, 10)) : '') + '</p>' +
      '<div class="update-notes">' + notes + '</div>' +
      (info.assetSize ? '<p class="field-hint">安装包 ' + esc(info.assetName || 'APK') + ' · ' + Math.round(info.assetSize / 1024) + ' KB · Android 7.0+</p>' : '') +
      (canDownload ? '<button class="btn btn-primary btn-block" id="btnDownloadUpdate" style="margin-top:12px">下载并安装 APK</button>' :
        '<button class="btn btn-primary btn-block" id="btnOpenRelease" style="margin-top:12px">打开 GitHub Releases 下载</button>') +
      '<button class="btn btn-ghost btn-block" id="btnOpenRelease2" style="margin-top:8px">在浏览器查看 Release 页面</button>' +
      '<button class="btn btn-ghost btn-block" id="btnIgnoreUpdate" style="margin-top:8px">暂时忽略这个版本</button>' +
      '<p class="preview-note">下载完成后点击系统通知里的 APK 安装；覆盖安装即可保留课表。</p>';
    openSheet(html);
    $('sheetClose').onclick = closeSheet;
    var dl = $('btnDownloadUpdate');
    if (dl) dl.onclick = function(){
      var r = '下载失败';
      try {
        if (hasBridge() && window.QingNingSync.downloadUpdate) r = window.QingNingSync.downloadUpdate(info.apkUrl, info.assetName || 'QingNing-Kebiao-update.apk');
        else { openUrl(info.apkUrl); r = 'ok'; }
      } catch (e) { r = '下载失败：' + (e && e.message ? e.message : e); }
      toast(r === 'ok' ? '已开始下载，完成后点系统通知安装' : r);
      if (r === 'ok') closeSheet();
    };
    if ($('btnOpenRelease')) $('btnOpenRelease').onclick = function(){ openUrl(info.apkUrl || info.url); };
    $('btnOpenRelease2').onclick = function(){ openUrl(info.url || APP_CONFIG.releasePage); };
    $('btnIgnoreUpdate').onclick = function(){
      appUpdateIgnoredTag = info.tag || '';
      try { localStorage.setItem('qingning_ignored_update', appUpdateIgnoredTag); } catch (e) {}
      $('appUpdateBanner').hidden = true;
      closeSheet(); toast('已忽略 ' + (info.tag || '该版本'));
    };
  }
  function checkAppUpdate(manual){
    if (!hasBridge() || !window.QingNingSync.checkUpdate) {
      if (manual) openUrl(APP_CONFIG.releasePage);
      return;
    }
    var res;
    try { res = JSON.parse(window.QingNingSync.checkUpdate()); }
    catch (e) { res = { ok: false, msg: '检查更新失败：' + (e && e.message ? e.message : e) }; }
    try { localStorage.setItem(APP_UPDATE_KEY, JSON.stringify({ at: Date.now(), latest: res && res.latest, tag: res && res.tag })); } catch (e) {}
    if (!manual) {
      if (res && res.ok && res.hasUpdate) showAppUpdateBanner(res);
      return;
    }
    if (!res || !res.ok) { toast((res && res.msg) || '检查更新失败，请稍后重试'); return; }
    if (!res.hasUpdate) { toast('已是最新版本 v' + (res.current || APP_CONFIG.version)); return; }
    openAppUpdateSheet(res);
  }
  function maybeCheckAppUpdate(){
    if (!hasBridge() || !window.QingNingSync.checkUpdate) return;
    try { appUpdateIgnoredTag = localStorage.getItem('qingning_ignored_update') || ''; } catch (e) {}
    var last = 0;
    try { var c = JSON.parse(localStorage.getItem(APP_UPDATE_KEY) || '{}'); last = +c.at || 0; } catch (e) {}
    if (Date.now() - last < 24 * 3600 * 1000) return;
    setTimeout(function(){ checkAppUpdate(false); }, 1200);
  }

  window.__qnJumpTo = function(week, day){
    var w = parseInt(week, 10);
    if (!(w >= 1)) return;
    state.week = clampWeek(w);
    save(); render();
    var dn = day >= 1 && day <= 7 ? ' · ' + WEEK_NAMES[day - 1] : '';
    toast('已跳到第 ' + state.week + ' 周' + dn);
  };

  window.__qnSyncDone = function(id, jsonStr){
    if (id !== 'auto') return;
    var res;
    try { res = JSON.parse(jsonStr); } catch (e) { return; }
    recordSync(res, 'auto');
    if (!res || !res.ok || !res.courses || !res.courses.length) return;
    var metaChanged = false;
    if (res.startDate && /^\d{4}-\d{2}-\d{2}$/.test(res.startDate) && res.startDate !== state.semesterStart) {
      state.semesterStart = res.startDate; metaChanged = true;
    }
    if (res.courses.length !== state.courses.length) metaChanged = true;
    var diff = buildDiff(res.courses);
    var changes = diff.added.length + diff.updated.length + diff.removed.length;
    if (changes > 0) {
      autoResult = res;
      var parts = [];
      if (diff.added.length) parts.push('新增 ' + diff.added.length);
      if (diff.updated.length) parts.push('变更 ' + diff.updated.length);
      if (diff.removed.length) parts.push('移除 ' + diff.removed.length);
      $('updateBannerText').textContent = '课表有更新（' + parts.join(' · ') + '），点这里查看';
      $('updateBanner').hidden = false;
    }
    if (metaChanged) {
      var nw = calcCurrentWeek(); if (nw) state.week = nw;
      save(); render();
    }
  };
  window.__qnPermChanged = function(){
    if ($('remindState')) updateRemindStateUi();
    pushReminders();
  };
  window.__qnOnResume = function(){
    if ($('remindState')) updateRemindStateUi();
    pushReminders();
  };

  /* ---------------- 渲染 ---------------- */
  function render(){
    var cw = calcCurrentWeek();
    $('weekNum').textContent = state.week;
    var empty = state.courses.length === 0;
    $('empty').hidden = !empty;
    $('weekbar').style.display = empty ? 'none' : '';
    $('timetable').hidden = empty;
    $('footnote').hidden = empty;
    if (empty) return;
    var current = state.courses.filter(function(c){ return c.weeks.indexOf(state.week) >= 0; });
    var sub = '';
    if (cw == null) {
      sub = '第 ' + state.week + ' 周 ' + current.length + ' 门课 · 共 ' + state.courses.length + ' 门';
    } else if (state.week === cw) {
      sub = '本周 ' + current.length + ' 门课 · 共 ' + state.courses.length + ' 门';
    } else {
      sub = '第 ' + state.week + ' 周 ' + current.length + ' 门课<button class="back-today" id="btnBackToday">回到本周 · 第' + cw + '周</button>';
    }
    $('weekSub').innerHTML = sub;
    var bt = $('btnBackToday');
    if (bt) bt.onclick = function(){ state.week = cw; save(); render(); };
    renderGrid(current);
  }

  function computeLayout(list){
    var out = {};
    var byDay = {};
    list.forEach(function(c){ (byDay[c.day] = byDay[c.day] || []).push(c); });
    Object.keys(byDay).forEach(function(day){
      var arr = byDay[day].slice().sort(function(a,b){ return a.start - b.start || a.end - b.end; });
      var cluster = [], laneEnds = [], clusterEnd = 0;
      function flush(){
        if (!cluster.length) return;
        var lanes = 0;
        cluster.forEach(function(x){ if (x._lane + 1 > lanes) lanes = x._lane + 1; });
        cluster.forEach(function(x){ out[x.id] = { lane: x._lane, lanes: lanes }; });
        cluster = []; laneEnds = []; clusterEnd = 0;
      }
      arr.forEach(function(c){
        if (cluster.length && c.start > clusterEnd) flush();
        var lane = 0;
        while (laneEnds[lane] != null && laneEnds[lane] >= c.start) lane++;
        laneEnds[lane] = c.end;
        c._lane = lane;
        cluster.push(c);
        if (c.end > clusterEnd) clusterEnd = c.end;
      });
      flush();
    });
    return out;
  }

  function courseHtml(c, lay){
    var pal = colorOf(c.name);
    var span = c.end - c.start + 1;
    var overlap = lay && lay.lanes > 1;
    var cls = 'course' + (span <= 1 ? ' one' : '') + (span >= 3 ? ' tall' : '') + (overlap ? ' overlap' : '');
    var style = 'grid-row:' + (c.start + 1) + '/span ' + span + ';grid-column:' + (c.day + 1) +
      ';--c-bg:' + pal.bg + ';--c-ink:' + pal.ink + ';--c-bar:' + pal.bar;
    if (overlap) style += ';--lane:' + lay.lane + ';--lanes:' + lay.lanes;
    return '<button class="' + cls + '" data-id="' + esc(c.id) + '" style="' + style + '" aria-label="' + esc(c.name) + '">' +
      '<span class="c-name">' + esc(c.name) + '</span>' +
      (c.room ? '<span class="c-room">' + esc(c.room) + '</span>' : '') +
      (c.teacher ? '<span class="c-teacher">' + esc(c.teacher) + '</span>' : '') +
      '</button>';
  }

  function renderGrid(list){
    var tt = $('timetable');
    var td = todayCol();
    var layout = computeLayout(list);
    var html = '<div class="corner"></div>';
    for (var d = 1; d <= 7; d++) {
      html += '<div class="day-head' + (d === td ? ' today' : '') + '">' + WEEK_NAMES[d - 1] + '</div>';
    }
    for (var p = 1; p <= 12; p++) {
      var t = state.periodTimes[p - 1] || '';
      html += '<div class="time-cell" style="grid-row:' + (p + 1) + '"><span class="t-num">' + p + '</span>' +
        (t ? '<span class="t-time">' + esc(t) + '</span>' : '') + '</div>';
      for (var d2 = 1; d2 <= 7; d2++) {
        html += '<div class="slot' + (d2 === td ? ' today' : '') + '" data-day="' + d2 + '" data-period="' + p +
          '" style="grid-row:' + (p + 1) + ';grid-column:' + (d2 + 1) + '"></div>';
      }
    }
    list.slice().sort(function(a,b){ return a.start - b.start; }).forEach(function(c){
      html += courseHtml(c, layout[c.id]);
    });
    tt.innerHTML = html;
  }

  /* ---------------- 弹层 ---------------- */
  var overlay = $('overlay'), sheet = $('sheet'), sheetBody = $('sheetBody');
  function openSheet(html){
    sheetBody.innerHTML = html;
    overlay.classList.add('open');
    sheet.classList.add('open');
    sheet.scrollTop = 0;
  }
  function closeSheet(){
    overlay.classList.remove('open');
    sheet.classList.remove('open');
    editingId = null;
    pendingImport = null;
  }
  overlay.addEventListener('click', closeSheet);

  /* ---------------- 课程详情 ---------------- */
  function openDetail(id){
    var c = state.courses.find(function(x){ return x.id === id; });
    if (!c) return;
    var pal = colorOf(c.name);
    var updateRow = '';
    if (c.manual) {
      updateRow = '<div class="detail-row"><span class="detail-k">更新</span><span class="detail-v detail-note">手动添加，更新课表时不会被覆盖</span></div>';
    } else if (c.pinned) {
      updateRow = '<div class="detail-row"><span class="detail-k">更新</span><span class="detail-v detail-note">已手动修改，更新时保留<button class="detail-unpin" id="btnUnpin">恢复自动更新</button></span></div>';
    }
    openSheet(
      '<div class="detail-head">' +
        '<div class="detail-dot" style="background:' + pal.bar + '">' + esc(c.name.slice(0, 1)) + '</div>' +
        '<div style="flex:1;min-width:0">' +
          '<h3 class="detail-name">' + esc(c.name) + '</h3>' +
          (c.teacher ? '<p class="detail-sub">' + esc(c.teacher) + '</p>' : '') +
        '</div>' +
        '<button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button>' +
      '</div>' +
      '<div class="detail-list">' +
        '<div class="detail-row"><span class="detail-k">时间</span><span class="detail-v">' + WEEK_NAMES[c.day - 1] + ' ' + sectionLabel(c) + '</span></div>' +
        '<div class="detail-row"><span class="detail-k">地点</span><span class="detail-v">' + (c.room ? esc(c.room) : '未填写') + '</span></div>' +
        '<div class="detail-row"><span class="detail-k">周次</span><span class="detail-v">' + esc(weeksLabel(c.weeks)) + '</span></div>' +
        updateRow +
      '</div>' +
      '<div class="detail-actions">' +
        '<button class="btn btn-soft" id="btnEditCourse">编辑</button>' +
        '<button class="btn btn-ghost" id="btnCopyCourse">复制</button>' +
        '<button class="btn btn-danger" id="btnDeleteCourse">删除</button>' +
      '</div>'
    );
    $('sheetClose').onclick = closeSheet;
    $('btnEditCourse').onclick = function(){ openForm(c.id); };
    $('btnCopyCourse').onclick = function(){ openForm(null, { copyFrom: c }); };
    $('btnDeleteCourse').onclick = function(){
      if (!confirm('确定删除「' + c.name + '」吗？')) return;
      state.courses = state.courses.filter(function(x){ return x.id !== c.id; });
      save(); closeSheet(); render(); toast('已删除');
    };
    var unpin = $('btnUnpin');
    if (unpin) unpin.onclick = function(){
      c.pinned = false; save(); render();
      toast('已恢复：下次更新课表时跟随新数据');
      closeSheet();
    };
  }

  /* ---------------- 添加 / 编辑 / 复制课程 ---------------- */
  function openForm(id, preset){
    var existing = id ? state.courses.find(function(x){ return x.id === id; }) : null;
    var copyFrom = (!existing && preset && preset.copyFrom) ? preset.copyFrom : null;
    var src = existing || copyFrom;
    editingId = existing ? existing.id : null;
    var day = src ? src.day : (preset && preset.day ? preset.day : 1);
    var start = src ? src.start : (preset && preset.period ? preset.period : 1);
    var end = src ? src.end : start;
    var weeks = src ? src.weeks.slice() : rangeWeeks(1, 16);
    var title = existing ? '编辑课程' : (copyFrom ? '复制课程' : '添加课程');

    var dayChips = '';
    for (var i = 1; i <= 7; i++) {
      dayChips += '<button type="button" class="chip' + (i === day ? ' on' : '') + '" data-day="' + i + '">' + WEEK_NAMES[i - 1] + '</button>';
    }
    var startOpts = '', endOpts = '';
    for (var s = 1; s <= 12; s++) {
      startOpts += '<option value="' + s + '"' + (s === start ? ' selected' : '') + '>第 ' + s + ' 节</option>';
      endOpts += '<option value="' + s + '"' + (s === end ? ' selected' : '') + '>第 ' + s + ' 节</option>';
    }
    var wkChips = '';
    for (var w = 1; w <= P.MAX_WEEK; w++) {
      wkChips += '<button type="button" class="chip' + (weeks.indexOf(w) >= 0 ? ' on' : '') + '" data-w="' + w + '">' + w + '</button>';
    }

    openSheet(
      '<div class="sheet-title"><span>' + title + '</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc">' + (existing ? '改好后点保存即可生效' : (copyFrom ? '内容已复制，改一下时间和地点再保存' : '填好课程信息，点保存就会出现在课表里')) + '</p>' +
      '<div class="field"><label>课程名称</label><input id="fName" placeholder="例如：高等数学" value="' + esc(src ? src.name : '') + '" maxlength="30" autocomplete="off"></div>' +
      '<div class="row2">' +
        '<div class="field"><label>任课老师 <span class="opt">选填</span></label><input id="fTeacher" placeholder="例如：王老师" value="' + esc(src ? src.teacher : '') + '" maxlength="20" autocomplete="off"></div>' +
        '<div class="field"><label>上课教室 <span class="opt">选填</span></label><input id="fRoom" placeholder="例如：教A101" value="' + esc(src ? src.room : '') + '" maxlength="20" autocomplete="off"></div>' +
      '</div>' +
      '<div class="field"><label>星期</label><div class="day-chips" id="fDay">' + dayChips + '</div></div>' +
      '<div class="field"><label>节次</label><div class="row2"><select id="fStart" aria-label="开始节次">' + startOpts + '</select><select id="fEnd" aria-label="结束节次">' + endOpts + '</select></div></div>' +
      '<div class="field"><label>上课周次</label>' +
        '<div class="wk-tools">' +
          '<button type="button" class="mini-btn" data-quick="1-16">1-16周</button>' +
          '<button type="button" class="mini-btn" data-quick="1-8">1-8周</button>' +
          '<button type="button" class="mini-btn" data-quick="odd">单周</button>' +
          '<button type="button" class="mini-btn" data-quick="even">双周</button>' +
          '<button type="button" class="mini-btn" data-quick="all">全选</button>' +
          '<button type="button" class="mini-btn" data-quick="clear">清空</button>' +
        '</div>' +
        '<div class="wk-chips" id="fWeeks">' + wkChips + '</div>' +
      '</div>' +
      '<button class="btn btn-primary btn-block" id="btnSaveCourse" style="margin-top:6px">保存课程</button>'
    );

    $('sheetClose').onclick = closeSheet;

    $('fDay').addEventListener('click', function(e){
      var b = e.target.closest('.chip'); if (!b) return;
      Array.prototype.forEach.call($('fDay').children, function(x){ x.classList.remove('on'); });
      b.classList.add('on');
    });
    $('fEnd').addEventListener('change', function(){
      if (+$('fEnd').value < +$('fStart').value) $('fEnd').value = $('fStart').value;
    });
    $('fStart').addEventListener('change', function(){
      if (+$('fEnd').value < +$('fStart').value) $('fEnd').value = $('fStart').value;
    });
    $('fWeeks').addEventListener('click', function(e){
      var b = e.target.closest('.chip'); if (!b) return;
      b.classList.toggle('on');
    });
    sheetBody.querySelectorAll('.mini-btn').forEach(function(btn){
      btn.onclick = function(){
        var q = btn.dataset.quick;
        Array.prototype.forEach.call($('fWeeks').children, function(ch){
          var n = +ch.dataset.w, on = false;
          if (q === '1-16') on = n <= 16;
          else if (q === '1-8') on = n <= 8;
          else if (q === 'odd') on = n % 2 === 1;
          else if (q === 'even') on = n % 2 === 0;
          else if (q === 'all') on = true;
          else if (q === 'clear') on = false;
          ch.classList.toggle('on', on);
        });
      };
    });

    $('btnSaveCourse').onclick = function(){
      var name = $('fName').value.trim();
      if (!name) { toast('请填写课程名称'); $('fName').focus(); return; }
      var dayEl = document.querySelector('#fDay .chip.on');
      var dayV = dayEl ? +dayEl.dataset.day : 1;
      var startV = +$('fStart').value, endV = +$('fEnd').value;
      if (endV < startV) endV = startV;
      var weeksV = [];
      Array.prototype.forEach.call($('fWeeks').children, function(ch){ if (ch.classList.contains('on')) weeksV.push(+ch.dataset.w); });
      if (!weeksV.length) { toast('请至少选择一个上课周次'); return; }
      var data = {
        name: name,
        teacher: $('fTeacher').value.trim(),
        room: $('fRoom').value.trim(),
        day: dayV, start: startV, end: endV,
        weeks: weeksV.sort(function(a,b){ return a - b; })
      };
      var hits = [];
      state.courses.forEach(function(o){
        if (editingId && o.id === editingId) return;
        if (o.day !== data.day) return;
        if (o.start > data.end || data.start > o.end) return;
        var common = (o.weeks || []).filter(function(w){ return data.weeks.indexOf(w) >= 0; });
        if (common.length) hits.push({ name: o.name, sec: sectionLabel(o), weeks: common });
      });
      if (hits.length) {
        var msg = '这门课和下面 ' + hits.length + ' 门课在时间上有重叠：\n\n' + hits.map(function(h){
          return '· 《' + h.name + '》第 ' + h.sec + ' 节（' + weeksLabel(h.weeks) + '）';
        }).join('\n') + '\n\n仍然保存吗？';
        if (!confirm(msg)) return;
      }
      if (editingId) {
        var ex = state.courses.find(function(x){ return x.id === editingId; });
        snapshotBeforeChange('编辑《' + name + '》');
        if (ex) {
          Object.assign(ex, data);
          if (!ex.manual) ex.pinned = true;
        }
        save(); closeSheet(); render(); toast('已保存');
      } else {
        snapshotBeforeChange('添加《' + name + '》');
        data.id = uid();
        data.manual = true;
        data.pinned = false;
        data.demo = false;
        state.courses.push(data);
        save(); closeSheet(); render(); toast('已添加');
      }
    };
  }

  /* ---------------- 周次选择 ---------------- */
  function openWeekPicker(){
    var cw = calcCurrentWeek();
    var html = '<div class="sheet-title"><span>选择周次</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc">点选要查看的教学周，或直接输入周次跳转</p>' +
      '<div class="wk-jump"><input type="number" id="wkJumpInput" min="1" max="' + P.MAX_WEEK + '" inputmode="numeric" placeholder="跳到第几周（1-' + P.MAX_WEEK + '）"><button class="mini-btn" id="wkJumpBtn">跳转</button></div>' +
      '<div class="week-grid">';
    for (var i = 1; i <= P.MAX_WEEK; i++) {
      var n = state.courses.filter(function(c){ return c.weeks.indexOf(i) >= 0; }).length;
      var dot = (i === cw ? '本周 · ' : '') + (n ? n + '门课' : '无课');
      html += '<button class="week-cell' + (i === state.week ? ' on' : '') + (i === cw ? ' this' : '') + '" data-w="' + i + '">第' + i + '周<span class="dot">' + dot + '</span></button>';
    }
    html += '</div>';
    if (cw && state.week !== cw) {
      html += '<button class="btn btn-soft btn-block wk-sheet-foot" id="btnWkCurrent">回到当前周 · 第' + cw + '周</button>';
    }
    html += '<button class="btn btn-ghost btn-block wk-sheet-foot" id="btnWkFree" style="margin-top:8px">查看第 ' + state.week + ' 周空档</button>';
    openSheet(html);
    $('sheetClose').onclick = closeSheet;
    sheetBody.querySelectorAll('.week-cell').forEach(function(b){
      b.onclick = function(){
        state.week = +b.dataset.w;
        save(); closeSheet(); render();
      };
    });
    var bc = $('btnWkCurrent');
    if (bc) bc.onclick = function(){ state.week = cw; save(); closeSheet(); render(); };
    $('wkJumpBtn').onclick = function(){
      var v = parseInt($('wkJumpInput').value, 10);
      if (!(v >= 1 && v <= P.MAX_WEEK)) { toast('请输入 1-' + P.MAX_WEEK + ' 之间的周次'); return; }
      state.week = v; save(); closeSheet(); render(); toast('已跳到第 ' + v + ' 周');
    };
    $('btnWkFree').onclick = function(){ openFreeSlots(state.week); };
  }

  /* 更新提醒权限状态（设置页与系统授权回调共用） */
  function updateRemindStateUi(){
    var box = $('remindState');
    if (!box || !hasBridge() || !window.QingNingSync.getReminderState) return;
    var st = {};
    try { st = JSON.parse(window.QingNingSync.getReminderState() || '{}'); } catch (e) {}
    var html = '';
    html += st.notif ? '<span class="ok-dot">●</span> 通知权限已开启' : '<span class="warn-dot">●</span> 通知权限未开启<button class="mini-btn" id="btnGrantNotif">去开启</button>';
    html += '<br>';
    html += st.exact ? '<span class="ok-dot">●</span> 定时提醒权限已开启' : '<span class="warn-dot">●</span> 定时提醒权限未开启（可能晚几分钟）<button class="mini-btn" id="btnGrantExact">去开启</button>';
    box.innerHTML = html;
    if ($('btnGrantNotif')) $('btnGrantNotif').onclick = function(){ window.QingNingSync.requestNotificationPermission && window.QingNingSync.requestNotificationPermission(); };
    if ($('btnGrantExact')) $('btnGrantExact').onclick = function(){ window.QingNingSync.requestExactPermission && window.QingNingSync.requestExactPermission(); };
  }

  /* ---------------- 设置 ---------------- */
  function openSettings(){
    var timesHtml = '';
    for (var i = 0; i < 12; i++) {
      timesHtml += '<div class="pt-cell"><label>第' + (i + 1) + '节</label>' +
        '<input type="text" inputmode="numeric" maxlength="5" data-pt="' + i + '" value="' + esc(state.periodTimes[i] || '') + '" placeholder="08:00" autocomplete="off" aria-label="第' + (i + 1) + '节开始时间"></div>';
    }
    var cw = calcCurrentWeek();
    var rb = getRollbackInfo();
    var lastSync = loadLastSync();
    var appVersion = APP_CONFIG.version;
    try { if (hasBridge() && window.QingNingSync.checkUpdate) { /* 版本号展示由原生检查结果补全 */ } } catch (e) {}
    openSheet(
      '<div class="sheet-title"><span>设置</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc">' + (cw ? '按开学日期计算，现在是第 ' + cw + ' 周' : '保存后生效') + '</p>' +
      '<div class="field"><label>开学第一周周一</label><input type="date" id="setStart" value="' + esc(state.semesterStart || '') + '">' +
        '<p class="field-hint">用来自动定位当前教学周。2026-2027 学年第一学期为 2026-08-31 开课；同步新课表或查询校历后可自动校准。</p></div>' +
      '<div class="field"><label>每节课开始时间 <span class="opt">默认作息，可按学校作息改</span></label><div class="pt-grid">' + timesHtml + '</div></div>' +
      '<button class="btn btn-primary btn-block" id="btnSaveSettings">保存设置</button>' +
      '<div class="set-sep"></div>' +
      '<div class="set-h">课表工具</div>' +
      '<div class="tool-grid">' +
        '<button class="tool-btn" id="btnSearchCourses"><b>🔍 搜索课程</b><span>按名称 / 老师 / 教室</span></button>' +
        '<button class="tool-btn" id="btnFreeSlots"><b>🕳 本周空档</b><span>看看哪些节次没课</span></button>' +
        '<button class="tool-btn" id="btnConflicts"><b>⚠️ 冲突检查</b><span>同周次同节次重叠</span></button>' +
        '<button class="tool-btn" id="btnExportIcs"><b>📅 导出 .ics</b><span>导入系统日历</span></button>' +
        '<button class="tool-btn" id="btnShareImg"><b>🖼 课表长图</b><span>3 种主题可选</span></button>' +
        (hasBridge() ? '<button class="tool-btn" id="btnExams"><b>📝 考试安排</b><span>排考时间地点座位</span></button>' : '') +
        (hasBridge() ? '<button class="tool-btn" id="btnGrades"><b>💯 成绩查询</b><span>按学期查看成绩</span></button>' : '') +
        (hasBridge() ? '<button class="tool-btn" id="btnCalendar"><b>🗓 校历周次</b><span>开学日与各周日期</span></button>' : '') +
        (hasBridge() ? '<button class="tool-btn" id="btnSyncDiag"><b>🩺 同步诊断</b><span>最近一次同步详情</span></button>' : '') +
      '</div>' +
      '<div class="set-sep"></div>' +
      '<div class="settings-data">' +
        '<button class="btn btn-ghost" id="btnExport">导出备份</button>' +
        '<button class="btn btn-ghost" id="btnRestoreBackup">恢复备份</button>' +
        '<button class="btn btn-ghost" id="btnResetTimes">默认作息</button>' +
      '</div>' +
      (rb ? '<button class="btn btn-soft btn-block" id="btnRollback" style="margin-top:8px">↩ 恢复「' + esc(rb.reason || '上次操作') + '」前的课表（' + rb.courses.length + ' 条 · ' + esc(fmtTime(rb.at)) + '）</button>' : '') +
      '<button class="btn btn-ghost btn-block" id="btnDemo" style="margin-top:8px">载入示例课表（虚构数据，' + DEMO_COURSES.length + ' 门）</button>' +
      (state.courses.length ? '<button class="btn btn-danger btn-block" id="btnClearAll" style="margin-top:8px">清空全部课程（' + state.courses.length + ' 门）</button>' : '') +
      '<div class="set-sep"></div>' +
      '<div class="set-group"><div class="set-h">外观</div>' +
        '<div class="theme-chips">' +
          '<button class="chip' + (state.theme === 'auto' ? ' on' : '') + '" data-theme-set="auto">跟随系统</button>' +
          '<button class="chip' + (state.theme === 'light' ? ' on' : '') + '" data-theme-set="light">浅色</button>' +
          '<button class="chip' + (state.theme === 'dark' ? ' on' : '') + '" data-theme-set="dark">深色</button>' +
        '</div></div>' +
      '<div class="set-group"><div class="set-h">课表更新</div>' +
        '<label class="set-row"><span>打开时自动检查课表更新<em>每 12 小时最多一次，有变化会在顶部提示，不自动改动课表</em></span>' +
        '<input type="checkbox" id="setAutoCheck"' + (state.autoCheck ? ' checked' : '') + '></label>' +
        (lastSync ? '<div class="sync-mini">上次同步：' + (lastSync.ok ? '<span class="ok-dot">成功</span>' : '<span class="warn-dot">失败</span>') + ' · ' + esc(fmtTime(lastSync.at)) + (lastSync.count ? ' · ' + lastSync.count + ' 条' : '') + (lastSync.elapsedMs ? ' · ' + Math.round(lastSync.elapsedMs / 100) / 10 + ' 秒' : '') + '</div>' : '') +
        '</div>' +
      '<div class="set-group"><div class="set-h">App 版本与更新</div>' +
        '<div class="about-row"><span>当前版本 <b>v' + esc(appVersion) + '</b></span><button class="mini-btn" id="btnCheckAppUpdate">检查新版本</button></div>' +
        '<div class="about-links">' +
          '<button class="mini-btn" id="btnOpenRepo">GitHub 仓库</button>' +
          '<button class="mini-btn" id="btnPrivacy">隐私与数据说明</button>' +
        '</div></div>' +
      '<div class="set-group"><div class="set-h">上课提醒</div>' +
        '<label class="set-row"><span>课前通知<em>在课程开始前发一条通知提醒（需要通知权限）</em></span>' +
        '<input type="checkbox" id="setReminder"' + (state.reminderEnabled ? ' checked' : '') + '></label>' +
        '<div class="field"><label>提前时间</label><select id="setLead">' +
          [5, 10, 15, 20, 30, 60].map(function(n){ return '<option value="' + n + '"' + ((+state.reminderLead) === n ? ' selected' : '') + '>提前 ' + n + ' 分钟</option>'; }).join('') +
        '</select></div>' +
        '<div class="remind-state" id="remindState"></div>' +
        (hasBridge() ? '<button class="btn btn-ghost btn-block" id="btnBgGuide" style="margin-top:8px">提醒收不到？查看国产手机自启动 / 省电设置</button>' : '') +
        '</div>' +
      '<p class="field-hint" style="text-align:center;margin-top:4px">' + esc(APP_CONFIG.name) + ' 是第三方开源工具，与学校官方无关 · MIT License</p>'
    );
    $('sheetClose').onclick = closeSheet;

    $('btnSaveSettings').onclick = function(){
      var d = $('setStart').value.trim();
      if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) { toast('日期格式不对'); return; }
      var inputs = sheetBody.querySelectorAll('[data-pt]');
      var times = [], bad = false;
      Array.prototype.forEach.call(inputs, function(inp){
        var v = inp.value.trim();
        if (!v) { times.push(''); return; }
        if (!isTimeStr(v)) { bad = true; return; }
        times.push(padTime(v));
      });
      if (bad) { toast('时间填 08:00 这种格式'); return; }
      state.semesterStart = d;
      state.periodTimes = times;
      var nw = calcCurrentWeek(); if (nw) state.week = nw;
      save(); closeSheet(); render(); toast('设置已保存');
    };

    $('btnResetTimes').onclick = function(){
      Array.prototype.forEach.call(sheetBody.querySelectorAll('[data-pt]'), function(inp){
        inp.value = DEFAULT_TIMES[+inp.dataset.pt] || '';
      });
      toast('已填入默认作息，点“保存设置”后生效');
    };

    $('btnExport').onclick = function(){
      var data = { school: APP_CONFIG.schoolName, type: 'qingning-backup', version: 3, exportedAt: new Date().toISOString(), courses: state.courses };
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var now = new Date();
      var ds = now.getFullYear() + ('0' + (now.getMonth() + 1)).slice(-2) + ('0' + now.getDate()).slice(-2);
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '青柠课表备份-' + ds + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function(){ URL.revokeObjectURL(a.href); }, 3000);
      toast('已导出备份文件');
    };

    $('btnRestoreBackup').onclick = function(){
      var inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = function(){
        var f = inp.files && inp.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function(){
          try {
            var list = P.parseText(String(rd.result || ''));
            if (!list || !list.length) throw new Error('文件里没有识别到课程');
            if (!confirm('用备份恢复课表？将替换现有 ' + state.courses.length + ' 门课（备份中有 ' + list.length + ' 条排课）')) return;
            snapshotBeforeChange('恢复备份');
            state.courses = list.map(freshCourse);
            save(); closeSheet(); render(); toast('已从备份恢复 ' + list.length + ' 条');
          } catch (err) {
            toast('恢复失败：' + (err && err.message ? err.message : err));
          }
        };
        rd.readAsText(f, 'utf-8');
      };
      inp.click();
    };

    if ($('btnRollback')) $('btnRollback').onclick = rollbackLastChange;
    $('btnDemo').onclick = loadDemoCourses;

    var clearBtn = $('btnClearAll');
    if (clearBtn) clearBtn.onclick = function(){
      if (!confirm('确定清空全部 ' + state.courses.length + ' 门课程吗？清空后可以用设置里的「恢复上一次操作前课表」找回。')) return;
      snapshotBeforeChange('清空全部课程');
      state.courses = [];
      save(); closeSheet(); render(); toast('已清空全部课程');
    };

    Array.prototype.forEach.call(sheetBody.querySelectorAll('[data-theme-set]'), function(btn){
      btn.onclick = function(){
        state.theme = btn.getAttribute('data-theme-set');
        applyTheme(); save();
        Array.prototype.forEach.call(sheetBody.querySelectorAll('[data-theme-set]'), function(b){
          b.classList.toggle('on', b === btn);
        });
      };
    });

    $('setAutoCheck').onchange = function(){
      state.autoCheck = this.checked; save();
      if (this.checked) { toast('已开启自动检查课表更新'); maybeAutoCheck(); }
      else toast('已关闭自动检查课表更新');
    };

    $('setLead').onchange = function(){
      state.reminderLead = +this.value || 15; save();
      toast('已改为提前 ' + state.reminderLead + ' 分钟提醒');
    };

    $('setReminder').onchange = function(){
      state.reminderEnabled = this.checked; save();
      if (this.checked) {
        try {
          var st = JSON.parse(window.QingNingSync.getReminderState ? window.QingNingSync.getReminderState() : '{}');
          if (st && st.notif === false) window.QingNingSync.requestNotificationPermission && window.QingNingSync.requestNotificationPermission();
          if (st && st.exact === false) window.QingNingSync.requestExactPermission && window.QingNingSync.requestExactPermission();
        } catch (e) {}
        toast('已开启课前提醒');
      } else {
        toast('已关闭课前提醒');
      }
      updateRemindStateUi(); pushReminders();
    };

    if (hasBridge()) updateRemindStateUi();

    $('btnSearchCourses').onclick = openSearch;
    $('btnFreeSlots').onclick = function(){ openFreeSlots(state.week); };
    $('btnConflicts').onclick = openConflicts;
    $('btnExportIcs').onclick = exportIcs;
    $('btnShareImg').onclick = openShareThemePicker;
    if ($('btnExams')) $('btnExams').onclick = openExams;
    if ($('btnGrades')) $('btnGrades').onclick = openGrades;
    if ($('btnCalendar')) $('btnCalendar').onclick = openCalendar;
    if ($('btnSyncDiag')) $('btnSyncDiag').onclick = openSyncDiagnostics;
    $('btnCheckAppUpdate').onclick = function(){ checkAppUpdate(true); };
    $('btnOpenRepo').onclick = function(){ openUrl(APP_CONFIG.repoPage); };
    $('btnPrivacy').onclick = openPrivacySheet;
    if ($('btnBgGuide')) $('btnBgGuide').onclick = openBackgroundGuide;
  }

  /* ---------------- 示例课表 / 搜索 / 空档 / 冲突 / ICS / 主题长图 ---------------- */
  function loadDemoCourses(){
    if (state.courses.length && !confirm('载入示例课表会替换当前 ' + state.courses.length + ' 门课（可恢复上一次操作前的课表），继续吗？')) return;
    snapshotBeforeChange('载入示例课表');
    state.courses = DEMO_COURSES.map(function(c, i){
      var o = freshCourse(c); o.demo = true; return o;
    });
    var nw = calcCurrentWeek(); if (nw) state.week = nw;
    save(); closeSheet(); render(); toast('已载入 ' + state.courses.length + ' 门虚构示例课，同步真实课表后会替换');
  }

  function openSearch(){
    openSheet(
      '<div class="sheet-title"><span>搜索课程</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<div class="field"><input id="searchInput" placeholder="输入课程名、老师或教室" autocomplete="off"></div>' +
      '<div id="searchResults"></div>'
    );
    $('sheetClose').onclick = closeSheet;
    function run(){
      var q = ($('searchInput').value || '').trim().toLowerCase();
      var box = $('searchResults');
      if (!q) { box.innerHTML = '<p class="sheet-desc">共 ' + state.courses.length + ' 门课，输入关键词开始搜索。</p>'; return; }
      var hits = state.courses.filter(function(c){
        return String(c.name + ' ' + (c.teacher || '') + ' ' + (c.room || '')).toLowerCase().indexOf(q) >= 0;
      });
      if (!hits.length) { box.innerHTML = '<div class="exam-empty">没有找到匹配的课程</div>'; return; }
      hits.sort(function(a,b){ return a.day - b.day || a.start - b.start; });
      var html = '<p class="sheet-desc">找到 ' + hits.length + ' 条排课</p><div class="search-list">';
      hits.forEach(function(c){
        html += '<button class="search-item" data-id="' + esc(c.id) + '">' +
          '<span class="si-name">' + esc(c.name) + '</span>' +
          '<span class="si-meta">' + WEEK_NAMES[c.day - 1] + ' ' + sectionLabel(c) + ' · ' + esc(weeksLabel(c.weeks)) + (c.room ? ' · ' + esc(c.room) : '') + (c.teacher ? ' · ' + esc(c.teacher) : '') + '</span></button>';
      });
      html += '</div>';
      box.innerHTML = html;
      Array.prototype.forEach.call(box.querySelectorAll('.search-item'), function(b){
        b.onclick = function(){ openDetail(b.dataset.id); };
      });
    }
    $('searchInput').addEventListener('input', run);
    setTimeout(function(){ var el = $('searchInput'); if (el) el.focus(); }, 120);
    run();
  }

  function findFreeSlots(week){
    var busy = {};
    state.courses.forEach(function(c){
      if (c.weeks.indexOf(week) < 0) return;
      for (var p = c.start; p <= c.end; p++) busy[c.day + '|' + p] = 1;
    });
    var out = [];
    for (var d = 1; d <= 7; d++) {
      var ranges = [], start = 0;
      for (var p = 1; p <= 12; p++) {
        var free = !busy[d + '|' + p];
        if (free && !start) start = p;
        if (start && (!free || p === 12)) {
          var end = free && p === 12 ? 12 : p - 1;
          ranges.push([start, end]);
          start = 0;
        }
      }
      out.push({ day: d, ranges: ranges });
    }
    return out;
  }

  function openFreeSlots(week){
    var data = findFreeSlots(week);
    var totalBusy = 0;
    state.courses.forEach(function(c){ if (c.weeks.indexOf(week) >= 0) totalBusy += (c.end - c.start + 1); });
    var html = '<div class="sheet-title"><span>第 ' + week + ' 周空档</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc">每天第 1-12 节中没课的时段 · 本周共 ' + (84 - totalBusy) + ' 个空闲节次 · 点某天可回课表添加课程</p>';
    data.forEach(function(x){
      var txt = '全天没课';
      if (x.ranges.length) {
        txt = x.ranges.map(function(r){ return '第' + r[0] + (r[1] > r[0] ? '-' + r[1] : '') + '节'; }).join('、');
      } else txt = '全满';
      html += '<button class="free-row" data-day="' + x.day + '"><b>' + WEEK_NAMES[x.day - 1] + '</b><span>' + txt + '</span></button>';
    });
    openSheet(html);
    $('sheetClose').onclick = closeSheet;
    Array.prototype.forEach.call(sheetBody.querySelectorAll('.free-row'), function(b){
      b.onclick = function(){ closeSheet(); var d = +b.dataset.day; openForm(null, { day: d, period: 1 }); };
    });
  }

  function computeConflicts(){
    var pairs = [];
    for (var i = 0; i < state.courses.length; i++) {
      for (var j = i + 1; j < state.courses.length; j++) {
        var a = state.courses[i], b = state.courses[j];
        if (a.day !== b.day) continue;
        if (a.start > b.end || b.start > a.end) continue;
        var common = (a.weeks || []).filter(function(w){ return (b.weeks || []).indexOf(w) >= 0; });
        if (common.length) pairs.push({ a: a, b: b, weeks: common });
      }
    }
    return pairs;
  }

  function openConflicts(){
    var pairs = computeConflicts();
    var html = '<div class="sheet-title"><span>课表冲突检查</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>';
    if (!pairs.length) {
      html += '<div class="up-to-date">✅ 没有发现同周次、同节次的课程重叠</div>';
    } else {
      html += '<p class="sheet-desc">发现 ' + pairs.length + ' 处重叠（同一天、节次有交集、周次有交集）：</p>';
      pairs.forEach(function(p){
        html += '<div class="conflict-item">' +
          '<div><b>' + esc(p.a.name) + '</b> <span>' + WEEK_NAMES[p.a.day - 1] + ' ' + sectionLabel(p.a) + (p.a.room ? ' · ' + esc(p.a.room) : '') + '</span></div>' +
          '<div class="conflict-vs">↕ 与《' + esc(p.b.name) + '》' + sectionLabel(p.b) + (p.b.room ? ' · ' + esc(p.b.room) : '') + ' 重叠</div>' +
          '<div class="conflict-wk">重叠周次：' + esc(weeksLabel(p.weeks)) + '</div></div>';
      });
      html += '<p class="field-hint">单双周不同或周次不重叠的课程不算冲突；如果是调课/临时补课，可以在对应课程详情里编辑周次。</p>';
    }
    openSheet(html);
    $('sheetClose').onclick = closeSheet;
  }

  function exportIcs(){
    if (!state.courses.length) { toast('还没有课程，先导入或添加课程'); return; }
    function pad2(n){ return ('0' + n).slice(-2); }
    function toUtc(y, m, d, hh, mm){
      var dt = new Date(Date.UTC(y, m - 1, d, hh - 8, mm || 0, 0));
      return dt.getUTCFullYear() + pad2(dt.getUTCMonth() + 1) + pad2(dt.getUTCDate()) + 'T' + pad2(dt.getUTCHours()) + pad2(dt.getUTCMinutes()) + '00Z';
    }
    function icsEsc(s){ return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(state.semesterStart || '');
    if (!m) { toast('请先在设置里填写开学第一周周一'); return; }
    var base = new Date(+m[1], +m[2] - 1, +m[3]);
    function endTime(c){
      var t = state.periodTimes[c.end] || '';
      if (isTimeStr(t)) {
        var hm = padTime(t).split(':');
        return { h: +hm[0], m: +hm[1] };
      }
      var st = state.periodTimes[c.start - 1] || '08:00';
      if (!isTimeStr(st)) st = '08:00';
      var hs = padTime(st).split(':');
      var total = +hs[0] * 60 + +hs[1] + 45 * (c.end - c.start + 1);
      return { h: Math.floor(total / 60) % 24, m: total % 60 };
    }
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//QingNing Kebiao//CN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsEsc(APP_CONFIG.name + ' 课表'), 'X-WR-TIMEZONE:Asia/Shanghai'];
    var stamp = toUtc(new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate(), new Date().getHours(), new Date().getMinutes());
    var count = 0;
    state.courses.forEach(function(c){
      var startT = state.periodTimes[c.start - 1] || '08:00';
      if (!isTimeStr(startT)) startT = '08:00';
      var hm = padTime(startT).split(':');
      var et = endTime(c);
      (c.weeks || []).forEach(function(w){
        var d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + (w - 1) * 7 + (c.day - 1));
        var y = d.getFullYear(), mo = d.getMonth() + 1, da = d.getDate();
        lines.push('BEGIN:VEVENT');
        lines.push('UID:' + c.id + '-' + w + '@qingning-kebiao');
        lines.push('DTSTAMP:' + stamp);
        lines.push('DTSTART:' + toUtc(y, mo, da, +hm[0], +hm[1]));
        lines.push('DTEND:' + toUtc(y, mo, da, et.h, et.m));
        lines.push('SUMMARY:' + icsEsc(c.name));
        lines.push('LOCATION:' + icsEsc(c.room || ''));
        lines.push('DESCRIPTION:' + icsEsc((c.teacher ? '教师：' + c.teacher + '；' : '') + '第' + w + '周 ' + sectionLabel(c)));
        lines.push('END:VEVENT');
        count++;
      });
    });
    lines.push('END:VCALENDAR');
    var content = lines.join('\r\n') + '\r\n';
    var name = APP_CONFIG.name + '课表.ics';
    if (hasBridge() && window.QingNingSync.saveTextFile) {
      var r = window.QingNingSync.saveTextFile(name, content, 'text/calendar');
      toast(r === 'ok' ? '已导出到「下载/青柠课表」目录，可用系统日历打开导入' : r);
    } else {
      var blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(a.href); }, 3000);
      toast('已导出 ' + count + ' 条日程到 .ics 文件');
    }
  }

  function openShareThemePicker(){
    openSheet(
      '<div class="sheet-title"><span>选择课表长图风格</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc">生成当前第 ' + state.week + ' 周的课表长图，可保存相册并分享</p>' +
      '<div class="theme-pick-grid">' +
        '<button class="theme-card light" data-share-theme="light"><span class="tc-prev"><i></i><i></i><i></i></span><b>清新浅色</b><em>白底亮色，适合白天</em></button>' +
        '<button class="theme-card dark" data-share-theme="dark"><span class="tc-prev"><i></i><i></i><i></i></span><b>夜间深色</b><em>深绿底，省电护眼</em></button>' +
        '<button class="theme-card lime" data-share-theme="lime"><span class="tc-prev"><i></i><i></i><i></i></span><b>青柠渐变</b><em>品牌绿，清新有活力</em></button>' +
      '</div>'
    );
    $('sheetClose').onclick = closeSheet;
    Array.prototype.forEach.call(sheetBody.querySelectorAll('[data-share-theme]'), function(b){
      b.onclick = function(){ shareTheme = b.getAttribute('data-share-theme'); closeSheet(); shareTimetableImage(); };
    });
  }

  function openPrivacySheet(){
    openSheet(
      '<div class="sheet-title"><span>隐私与数据说明</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<div class="privacy-box">' +
        '<p><b>1. 数据只保存在本机</b><br>课表、作息、提醒设置保存在手机本地；没有开发者服务器，也不会上传到任何第三方统计或广告平台。</p>' +
        '<p><b>2. 账号与密码</b><br>只有你在「在线同步」里主动填写账号并勾选「记住」时，才会保存学号和用 Android Keystore（AES-GCM）加密后的密码在本机；不勾选则不保存密码，只保留学号和学期。</p>' +
        '<p><b>3. 联网用途</b><br>在线同步、考试、成绩、校历只会直接连接喜鹊儿/青果云官方接口；检查 App 新版本会连接 GitHub Releases API。除此之外不发起网络请求。</p>' +
        '<p><b>4. 公开仓库与示例数据</b><br>本仓库不包含任何真实学生学号、姓名或真实课表；首次启动为空课表，示例课表为虚构数据。</p>' +
        '<p><b>5. 免责声明</b><br>青柠课表是第三方开源工具，与烟台南山学院及喜鹊儿官方无关。课表数据仅供个人学习生活参考，请以学校教务系统为准。</p>' +
      '</div>' +
      '<button class="btn btn-ghost btn-block" id="btnOpenPrivacyWeb" style="margin-top:10px">在浏览器查看完整文档</button>'
    );
    $('sheetClose').onclick = closeSheet;
    $('btnOpenPrivacyWeb').onclick = function(){ openUrl(APP_CONFIG.privacyPage); };
  }

  function openBackgroundGuide(){
    var phone = '';
    try { phone = (navigator.userAgent || ''); } catch (e) {}
    var brand = '通用安卓手机';
    if (/MIUI|HyperOS|Xiaomi/i.test(phone)) brand = '小米 / Redmi（MIUI / HyperOS）';
    else if (/HUAWEI|HarmonyOS|HONOR|MagicOS/i.test(phone)) brand = '华为 / 荣耀';
    else if (/OPPO|ColorOS|OnePlus|Realme/i.test(phone)) brand = 'OPPO / 一加 / 真我';
    else if (/vivo|OriginOS|iQOO/i.test(phone)) brand = 'vivo / iQOO';
    var tips = {
      '小米 / Redmi（MIUI / HyperOS）': '设置 → 应用设置 → 应用管理 → 青柠课表 → 省电策略选「无限制」→ 自启动打开；最近任务里下拉卡片锁定。',
      '华为 / 荣耀': '设置 → 应用和服务 → 应用启动管理 → 青柠课表关闭「自动管理」，勾选允许自启动、关联启动、后台活动；电池优化设为「不允许」。',
      'OPPO / 一加 / 真我': '设置 → 电池 → 应用耗电管理 → 青柠课表 → 允许完全后台行为 + 允许自启动；最近任务锁定。',
      'vivo / iQOO': '设置 → 电池 → 后台耗电管理 → 青柠课表 → 允许后台高耗电；i管家 → 应用管理 → 自启动管理打开；最近任务锁定。',
      '通用安卓手机': '设置 → 应用 → 青柠课表 → 电池 → 不受限制；允许自启动/后台活动；在最近任务中锁定应用。'
    };
    openSheet(
      '<div class="sheet-title"><span>提醒收不到？</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc">识别到当前设备：<b>' + esc(brand) + '</b>。国产系统默认会限制后台，请按下面步骤放开青柠课表：</p>' +
      '<div class="guide-box"><b>1. 电池 / 省电</b><p>' + esc(tips[brand] || tips['通用安卓手机']) + '</p></div>' +
      '<div class="guide-box"><b>2. 通知权限</b><p>设置 → 通知 → 青柠课表 → 允许通知，并打开「锁屏通知」「悬浮通知」。</p></div>' +
      '<div class="guide-box"><b>3. 定时提醒</b><p>设置 → 应用 → 特殊应用权限 → 闹钟和提醒 → 允许青柠课表（Android 12+）。</p></div>' +
      '<button class="btn btn-soft btn-block" id="btnOpenBattery" style="margin-top:8px">打开系统电池优化设置</button>' +
      '<button class="btn btn-ghost btn-block" id="btnOpenAppSet" style="margin-top:8px">打开本应用系统设置</button>'
    );
    $('sheetClose').onclick = closeSheet;
    $('btnOpenBattery').onclick = function(){ if (window.QingNingSync.openBatterySettings) window.QingNingSync.openBatterySettings(); else toast('请在系统设置中允许后台运行'); };
    $('btnOpenAppSet').onclick = function(){ if (window.QingNingSync.openAppSettings) window.QingNingSync.openAppSettings(); else toast('请打开系统设置'); };
  }

  function openSyncDiagnostics(){
    var d = loadLastSync();
    var html = '<div class="sheet-title"><span>同步诊断</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>';
    if (!d) {
      html += '<div class="exam-empty">还没有同步记录<br><span style="font-size:11px">在「导入」里在线同步一次后，这里会显示耗时、重试次数和接口状态</span></div>';
    } else {
      var acc = getAccount();
      html += '<div class="diag-box">' +
        '<div class="diag-row"><span>结果</span><b class="' + (d.ok ? 'ok-dot' : 'warn-dot') + '">' + (d.ok ? '成功' : '失败') + '</b></div>' +
        '<div class="diag-row"><span>时间</span><b>' + esc(fmtTime(d.at)) + '</b></div>' +
        '<div class="diag-row"><span>方式</span><b>' + (d.mode === 'auto' ? '自动检查' : '手动同步') + '</b></div>' +
        (d.term ? '<div class="diag-row"><span>学期代码</span><b>' + esc(d.term) + '</b></div>' : '') +
        (d.count ? '<div class="diag-row"><span>课程数</span><b>' + d.count + ' 条</b></div>' : '') +
        (d.elapsedMs ? '<div class="diag-row"><span>总耗时</span><b>' + (Math.round(d.elapsedMs / 100) / 10) + ' 秒</b></div>' : '') +
        (d.httpRequests != null ? '<div class="diag-row"><span>HTTP 请求</span><b>' + d.httpRequests + ' 次</b></div>' : '') +
        (d.retries != null ? '<div class="diag-row"><span>失败重试</span><b>' + d.retries + ' 次</b></div>' : '') +
        (d.okWeeks != null ? '<div class="diag-row"><span>成功周数</span><b>' + d.okWeeks + ' 周</b></div>' : '') +
        (d.maxWeek != null ? '<div class="diag-row"><span>最大教学周</span><b>' + d.maxWeek + ' 周</b></div>' : '') +
        (d.msg ? '<div class="diag-row"><span>错误信息</span><b class="warn-dot">' + esc(d.msg) + '</b></div>' : '') +
        '</div>';
      if (acc.user) html += '<p class="field-hint">当前账号：' + esc(acc.user.substring(0, 3)) + '****' + esc(acc.user.slice(-2)) + ' · 密码已加密/未保存 · 不记录任何请求明文</p>';
    }
    html += '<p class="field-hint">同步失败通常是学校接口临时维护或网络波动。本页只记录元数据（耗时、重试、条数），不会记录密码或接口明文。</p>';
    openSheet(html);
    $('sheetClose').onclick = closeSheet;
  }

  /* ---------------- 导入 / 更新 ---------------- */
  function guessTerm(){
    var d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1;
    if (m >= 8) return '' + y + '0';
    if (m >= 2) return '' + (y - 1) + '1';
    return '' + (y - 1) + '0';
  }

  function openImport(){
    var hasBridge = !!(window.QingNingSync && window.QingNingSync.sync);
    var topHtml;
    if (hasBridge) {
      topHtml =
        '<div class="sync-box">' +
          '<div class="sync-title">在线同步新课表 <span class="sync-badge">App 专用</span></div>' +
          '<p class="sync-desc">用喜鹊儿账号直接拉取整学期课表，不用电脑。同步后先列出和现在课表的差异，确认后才会写入。</p>' +
          '<div class="field"><label>学号</label><input type="text" id="syncUser" inputmode="numeric" autocomplete="off" placeholder="2024xxxxxxxx" spellcheck="false"></div>' +
          '<div class="field"><label>密码 <span class="opt">喜鹊儿登录密码</span></label><input type="password" id="syncPass" autocomplete="off" placeholder="密码"></div>' +
          '<div class="field"><label>学期代码 <span class="opt">20260 = 2026-2027 学年第 1 学期</span></label><input type="text" id="syncTerm" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="20260" spellcheck="false"></div>' +
          '<label class="sync-remember"><input type="checkbox" id="syncRemember" checked> 记住学号密码（Android Keystore 加密后只保存在这台手机上，可随时取消）</label>' +
          '<button class="btn btn-primary btn-block" id="btnSyncNow">立即同步</button>' +
          '<div class="sync-status" id="syncStatus"></div>' +
        '</div>' +
        '<div class="or-line"><span>或手动导入</span></div>';
    } else {
      topHtml =
        '<div class="tip-box"><b>📱 在手机上直接同步</b>：这个「在线同步」只有装到手机上的青柠课表 App 里才有，网页版请用下面的文件 / 粘贴方式导入。' +
        '<span class="tip-sub">App 里打开右上角「导入」→ 填学号密码 → 立即同步，不用电脑。</span></div>';
    }
    openSheet(
      '<div class="sheet-title"><span>导入 / 更新课表</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc">支持在线同步（App 内）、爬虫生成的 <b>timetable.json</b>，以及教务课表网页的 HTML 文件或源码。</p>' +
      topHtml +
      '<label class="file-btn" for="fileInput">选择 JSON / 网页文件</label>' +
      '<div class="or-line"><span>或粘贴内容</span></div>' +
      '<textarea id="importText" placeholder="在这里粘贴 timetable.json 的内容，或课表网页的 HTML 源码…"></textarea>' +
      '<button class="btn btn-primary btn-block" id="btnParseImport">解析并预览</button>' +
      '<div id="importPreview"></div>'
    );
    $('sheetClose').onclick = closeSheet;
    $('btnParseImport').onclick = function(){ doParse($('importText').value); };

    if (hasBridge) {
      var acc = {};
      try { acc = JSON.parse(window.QingNingSync.getAccount() || '{}') || {}; } catch (e) { acc = {}; }
      $('syncUser').value = acc.user || '';
      $('syncPass').value = acc.pass || '';
      $('syncTerm').value = acc.term || guessTerm();
      $('syncRemember').checked = acc.remember !== false;
      $('btnSyncNow').onclick = function(){
        var user = $('syncUser').value.trim();
        var pass = $('syncPass').value;
        var term = $('syncTerm').value.trim();
        var rem = $('syncRemember').checked;
        if (!user) { toast('先填学号'); return; }
        if (!pass) { toast('先填喜鹊儿密码'); return; }
        if (!/^\d{5}$/.test(term)) { toast('学期代码是 5 位数字，如 20260'); return; }
        var btn = $('btnSyncNow'), st = $('syncStatus');
        btn.disabled = true; btn.textContent = '同步中…（约 20-40 秒）';
        st.className = 'sync-status show work';
        st.textContent = '正在登录喜鹊儿并拉取整学期课表；网络波动会自动重试，请不要关闭页面…';
        syncStartAt = Date.now();
        try { window.QingNingSync.saveAccount(user, rem ? pass : '', term, rem); } catch (e) {}
        setTimeout(function(){
          var res;
          try {
            res = JSON.parse(window.QingNingSync.sync(user, pass, term));
          } catch (e) {
            res = { ok: false, msg: '同步失败：' + (e && e.message ? e.message : e) };
          }
          btn.disabled = false; btn.textContent = '立即同步';
          recordSync(res, 'manual');
          if (!res || !res.ok) {
            st.className = 'sync-status show err';
            st.textContent = ((res && res.msg) ? res.msg : '同步失败，请检查网络后重试') + '（已记录到 设置 → 同步诊断）';
            return;
          }
          if (!res.courses || !res.courses.length) {
            st.className = 'sync-status show err';
            st.textContent = '没有取到课程，请确认账号下有课表，或检查学期代码是否填对';
            return;
          }
          if (res.startDate && /^\d{4}-\d{2}-\d{2}$/.test(res.startDate)) {
            state.semesterStart = res.startDate;
            var nw = calcCurrentWeek(); if (nw) state.week = nw;
            try { window.QingNingSync.saveAccount(user, rem ? pass : '', term, rem); } catch (e) {}
            save(); render();
          }
          var dg = res.diagnostics || {};
          var diagText = dg.elapsedMs ? '耗时 ' + (Math.round(dg.elapsedMs / 100) / 10) + ' 秒' + (dg.retries ? ' · 重试 ' + dg.retries + ' 次' : '') : '';
          st.className = 'sync-status show ok';
          st.textContent = '已取到 ' + res.courses.length + ' 条排课' + (res.xm ? '（' + res.xm + ' · ' + (res.xxmc || '') + '）' : '') +
            (diagText ? '，' + diagText : '') + '。核对下方变化后点“应用更新”。';
          var payload = JSON.stringify({ courses: res.courses, term: res.term, source: 'xiqueer' });
          try { $('importText').value = payload; } catch (e) {}
          try { if ($('syncTerm')) $('syncTerm').value = term; } catch (e) {}
          doParse(payload);
        }, 80);
      };
    }
  }

  function openImportWithAuto(){
    openImport();
    if (autoResult) {
      var payload = JSON.stringify({ courses: autoResult.courses, term: autoResult.term, source: 'xiqueer' });
      try { $('importText').value = payload; } catch (e) {}
      try { $('syncStatus').className = 'sync-status show ok'; $('syncStatus').textContent = '自动检查发现课表有更新，已填好数据，核对下方变化后点“应用更新”。'; } catch (e) {}
      doParse(payload);
      autoResult = null;
      $('updateBanner').hidden = true;
    }
  }

  function openExams(){
    if (!hasBridge() || !window.QingNingSync.exams) { toast('考试查询在手机 App 内可用'); return; }
    var acc = {};
    try { acc = JSON.parse(window.QingNingSync.getAccount() || '{}') || {}; } catch (e) {}
    if (!acc.user || !acc.pass) { toast('请先在「导入」里填学号密码并同步一次'); return; }
    openSheet(
      '<div class="sheet-title"><span>考试安排</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc" id="examLoading">正在查询考试安排，请稍等…</p>'
    );
    $('sheetClose').onclick = closeSheet;
    setTimeout(function(){
      var res;
      try { res = JSON.parse(window.QingNingSync.exams(acc.user, acc.pass)); } catch (e) { res = { ok: false, msg: '查询失败：' + (e && e.message ? e.message : e) }; }
      renderExams(res);
    }, 80);
  }

  function renderExams(res){
    var html = '<div class="sheet-title"><span>考试安排</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>';
    if (!res || !res.ok) {
      html += '<div class="preview err">' + esc((res && res.msg) || '查询失败，请检查网络后重试') + '</div>';
    } else if (!res.exams || !res.exams.length) {
      html += '<div class="exam-empty">目前没有已发布的考试安排<br><span style="font-size:11px">学校排考后这里会自动显示，可以过几天再看看</span></div>';
    } else {
      var arr = res.exams.slice().sort(function(a, b){
        if (a.term !== b.term) return a.term < b.term ? 1 : -1;
        return String(a.time || '').localeCompare(String(b.time || ''));
      });
      html += '<p class="sheet-desc">共 ' + arr.length + ' 场 · 来自喜鹊儿教务（' + esc(res.xxmc || '') + '）</p>';
      arr.forEach(function(e){
        html += '<div class="exam-item">' +
          '<div class="exam-top"><span class="exam-name">' + esc(e.name) + '</span><span class="exam-tag">' + esc(e.round || '考试') + '</span></div>' +
          '<div class="exam-line">🕒 <b>' + esc(e.time || '时间待定') + '</b></div>' +
          '<div class="exam-line">📍 ' + esc(e.place || '地点待定') + (e.seat ? ' · 座位 <b>' + esc(e.seat) + '</b>' : '') + '</div>' +
          '<div class="exam-line" style="color:var(--muted);font-size:11.5px">' + esc(e.termName || '') + (e.type ? ' · ' + esc(e.type) : '') + (e.credit ? ' · ' + esc(e.credit) + ' 学分' : '') + '</div>' +
        '</div>';
      });
    }
    openSheet(html);
    $('sheetClose').onclick = closeSheet;
  }

  /* ---------------- 成绩查询 ---------------- */
  var GRADE_LABELS = {
    kcmc: '课程', kcdm: '课程代码', kch: '课序号', xf: '学分', cj: '成绩', zcj: '总评', zf: '总分',
    cjps: '平时成绩', cjqm: '期末成绩', cjks: '考试成绩', jd: '绩点', bkcj: '补考成绩', cxbj: '重修标记',
    ksxz: '考试性质', kkbm: '开课学院', kkxy: '开课学院', xnxq: '学期', xm: '姓名', xh: '学号',
    pscj: '平时成绩', qmcj: '期末成绩', sycj: '实验成绩', zpcj: '总评成绩', cjlj: '成绩等级', bz: '备注',
    skbjdm: '教学班', gh: '工号', jsxm: '教师', js: '教师', kcmc_en: '英文课程名', kcxz: '课程性质', kclb: '课程类别'
  };
  function gradeLabel(k){
    if (GRADE_LABELS[k]) return GRADE_LABELS[k];
    var lower = String(k || '').toLowerCase();
    if (/kcmc|course/.test(lower)) return '课程';
    if (/cj|score|grade/.test(lower) && !/ps|qm|sy|zc/.test(lower)) return '成绩';
    if (/xf|credit/.test(lower)) return '学分';
    if (/jd|gpa|point/.test(lower)) return '绩点';
    if (/xm|name/.test(lower)) return '名称';
    return k;
  }
  function openGrades(){
    if (!hasBridge() || !window.QingNingSync.grades) { toast('成绩查询在手机 App 内可用'); return; }
    var acc = getAccount();
    if (!acc.user || !acc.pass) { toast('请先在「导入」里填学号密码并同步一次'); return; }
    openSheet(
      '<div class="sheet-title"><span>成绩查询</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc" id="gradeLoading">正在查询各学期成绩，课程较多时需要约 10-30 秒，请稍等…</p>'
    );
    $('sheetClose').onclick = closeSheet;
    setTimeout(function(){
      var res;
      try { res = JSON.parse(window.QingNingSync.grades(acc.user, acc.pass, '')); } catch (e) { res = { ok: false, msg: '查询失败：' + (e && e.message ? e.message : e) }; }
      renderGrades(res);
    }, 80);
  }
  function renderGrades(res){
    var html = '<div class="sheet-title"><span>成绩查询</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>';
    if (!res || !res.ok) {
      html += '<div class="preview err">' + esc((res && res.msg) || '查询成绩失败，请检查网络后重试') + '</div>';
    } else if (!res.grades || !res.grades.length) {
      html += '<div class="exam-empty">还没有查到成绩记录<br><span style="font-size:11px">新生或学校尚未公布成绩时属正常；如果教务系统已经出了成绩，请稍后再试。</span></div>';
    } else {
      html += '<p class="sheet-desc">共 ' + res.grades.length + ' 条教学班成绩 · 来自喜鹊儿教务' + (res.xm ? '（' + esc(res.xm) + '）' : '') + '</p>';
      var lastTerm = '';
      res.grades.forEach(function(g){
        var termLabel = g.termName || g.term || '';
        if (termLabel && termLabel !== lastTerm) {
          html += '<div class="grade-term">' + esc(termLabel) + '</div>';
          lastTerm = termLabel;
        }
        var items = Array.isArray(g.items) ? g.items : [];
        var courseName = '';
        items.forEach(function(it){ if (!courseName && /kcmc|course/i.test(it.k)) courseName = it.v; });
        html += '<div class="grade-card">';
        html += '<div class="grade-head"><b>' + esc(courseName || '教学班 ' + (g.kcdm || '')) + '</b>' + (courseName && g.kcdm ? '<span>' + esc(g.kcdm) + '</span>' : '') + '</div>';
        if (!items.length) {
          html += '<div class="grade-empty">该教学班暂无成绩明细</div>';
        } else {
          html += '<div class="grade-rows">';
          items.forEach(function(it){
            if (/kcmc|course/i.test(it.k) && it.v === courseName) return;
            html += '<div class="grade-row"><span>' + esc(gradeLabel(it.k)) + '</span><b>' + esc(it.v) + '</b></div>';
          });
          html += '</div>';
        }
        html += '</div>';
      });
      html += '<p class="field-hint">成绩字段由各校教务配置决定，这里按接口原始字段做宽松展示，具体以学校教务系统为准。</p>';
    }
    openSheet(html);
    $('sheetClose').onclick = closeSheet;
  }

  /* ---------------- 校历与周次 ---------------- */
  function parseYmd(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function fmtMd(d){ return (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
  function openCalendar(){
    if (!hasBridge() || !window.QingNingSync.calendar) { toast('校历查询在手机 App 内可用'); return; }
    var acc = getAccount();
    if (!acc.user || !acc.pass) { toast('请先在「导入」里填学号密码并同步一次'); return; }
    openSheet(
      '<div class="sheet-title"><span>校历与周次</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>' +
      '<p class="sheet-desc" id="calLoading">正在查询学期校历与当前周，请稍等…</p>'
    );
    $('sheetClose').onclick = closeSheet;
    setTimeout(function(){
      var res;
      try { res = JSON.parse(window.QingNingSync.calendar(acc.user, acc.pass)); } catch (e) { res = { ok: false, msg: '查询校历失败：' + (e && e.message ? e.message : e) }; }
      renderCalendar(res);
    }, 80);
  }
  function renderCalendar(res){
    var html = '<div class="sheet-title"><span>校历与周次</span><button class="sheet-close" id="sheetClose" aria-label="关闭">✕</button></div>';
    if (!res || !res.ok) {
      html += '<div class="preview err">' + esc((res && res.msg) || '查询校历失败，请检查网络后重试') + '</div>';
    } else {
      var termLabel = res.currentTermName || res.currentTerm || '';
      if (termLabel) html += '<p class="sheet-desc">当前学期：<b>' + esc(termLabel) + '</b>' + (res.currentWeek ? ' · 现在是第 ' + res.currentWeek + ' 周' : '') + (res.maxWeek ? ' · 共 ' + res.maxWeek + ' 周' : '') + '</p>';
      if (Array.isArray(res.terms) && res.terms.length > 1) {
        html += '<div class="cal-terms">' + res.terms.map(function(t){
          return '<span class="cal-term' + (t.current ? ' on' : '') + '">' + esc(t.mc || t.dm) + '</span>';
        }).join('') + '</div>';
      }
      var base = parseYmd(res.startDate);
      if (!base) {
        html += '<div class="exam-empty">接口没有返回开学日期<br><span style="font-size:11px">可以在设置里手动填写「开学第一周周一」</span></div>';
        if (termLabel) html += '<p class="field-hint">已识别当前学期：' + esc(termLabel) + '，可用于在「导入」里填写学期代码。</p>';
      } else {
        if (!state.semesterStart || state.semesterStart !== res.startDate) {
          state.semesterStart = res.startDate;
          var nw = calcCurrentWeek(); if (nw) state.week = nw;
          save(); render();
        }
        var maxW = res.maxWeek || 20;
        html += '<p class="sheet-desc">开学第一周周一：<b>' + esc(res.startDate) + '</b>（已按校历自动校准）· 点任意一周跳到该周课表</p>';
        html += '<div class="cal-list">';
        for (var w = 1; w <= maxW; w++) {
          var s = new Date(base.getFullYear(), base.getMonth(), base.getDate() + (w - 1) * 7);
          var e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6);
          var isCur = w === res.currentWeek, isView = w === state.week;
          var n = state.courses.filter(function(c){ return c.weeks.indexOf(w) >= 0; }).length;
          html += '<div class="cal-row' + (isCur ? ' cur' : '') + (isView ? ' viewing' : '') + '">' +
            '<div class="cal-week"><b>第 ' + w + ' 周</b>' + (isCur ? '<span class="cal-tag">本周</span>' : '') + '</div>' +
            '<div class="cal-date">' + fmtMd(s) + ' - ' + fmtMd(e) + ' · ' + n + ' 门课</div>' +
            '<button class="mini-btn" data-cal-week="' + w + '">查看</button></div>';
        }
        html += '</div>';
      }
    }
    openSheet(html);
    $('sheetClose').onclick = closeSheet;
    Array.prototype.forEach.call(sheetBody.querySelectorAll('[data-cal-week]'), function(b){
      b.onclick = function(){ state.week = clampWeek(+b.dataset.calWeek); save(); closeSheet(); render(); toast('已跳到第 ' + state.week + ' 周'); };
    });
  }

  function shareTimetableImage(){
    var week = state.week;
    var list = state.courses.filter(function(c){ return c.weeks.indexOf(week) >= 0; });
    if (!list.length) { toast('这一周没有课，换一周再试'); return; }
    var theme = shareTheme || 'light';
    var col = theme === 'dark' ? { bg:'#0F1A16', card:'#16241F', line:'#243A31', ink:'#E8F3EE', ink2:'#B5CCC2', muted:'#7E9A8F', head:'#1B3028', accent:'#2FB98C' }
            : theme === 'lime' ? { bg:'#E3F8EE', card:'#FFFFFF', line:'#CFEADC', ink:'#114A38', ink2:'#2E6B58', muted:'#6B9888', head:'#D3F4E4', accent:'#12855F' }
            : { bg:'#F2FAF5', card:'#FFFFFF', line:'#E4F0E9', ink:'#173A30', ink2:'#3E5C52', muted:'#87A49A', head:'#FBFEFC', accent:'#2FB98C' };
    var W = 1080, padX = 28, leftW = 66, headH = 150, dayH = 74, rowH = 112, rows = 12;
    var gridW = W - padX * 2, colW = (gridW - leftW) / 7;
    var gridTop = headH - 20;
    var H = gridTop + dayH + rows * rowH + 46;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    function rr(x, y, w, h, r){
      g.beginPath(); g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    }
    g.fillStyle = col.bg; g.fillRect(0, 0, W, H);
    if (theme === 'lime') {
      var grd = g.createLinearGradient(0, 0, W, H);
      grd.addColorStop(0, 'rgba(84,210,160,.20)'); grd.addColorStop(0.5, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(120,210,255,.16)');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
    }
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = col.ink; g.font = '800 50px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText('青柠课表', padX, 62);
    g.fillStyle = col.muted; g.font = '400 26px "PingFang SC","Microsoft YaHei",sans-serif';
    var cwNow = calcCurrentWeek();
    g.fillText(APP_CONFIG.schoolName + ' · 第 ' + week + ' 周' + (week === cwNow ? '（本周）' : '') + ' · ' + list.length + ' 门课', padX, 114);
    var now = new Date();
    g.textAlign = 'right';
    g.fillText(now.getFullYear() + '.' + (now.getMonth() + 1) + '.' + now.getDate(), W - padX, 114);
    rr(padX, gridTop, gridW, dayH + rows * rowH, 34); g.fillStyle = col.card; g.fill();
    g.save(); rr(padX, gridTop, gridW, dayH, 30); g.clip(); g.fillStyle = col.head; g.fillRect(padX, gridTop, gridW, dayH); g.restore();
    g.textAlign = 'center';
    for (var d = 1; d <= 7; d++) {
      g.fillStyle = d === todayCol() ? col.accent : col.ink2;
      g.font = (d === todayCol() ? '800' : '600') + ' 23px "PingFang SC","Microsoft YaHei",sans-serif';
      g.fillText(WEEK_NAMES[d - 1], padX + leftW + (d - 0.5) * colW, gridTop + dayH / 2 + 2);
    }
    for (var p = 1; p <= rows; p++) {
      var y0 = gridTop + dayH + (p - 1) * rowH;
      g.strokeStyle = col.line; g.lineWidth = 2;
      g.beginPath(); g.moveTo(padX + 2, y0); g.lineTo(padX + gridW - 2, y0); g.stroke();
      for (var dd = 0; dd <= 7; dd++) {
        var xx = padX + leftW + dd * colW;
        g.beginPath(); g.moveTo(xx, y0); g.lineTo(xx, y0 + rowH); g.stroke();
      }
      g.fillStyle = col.muted; g.font = '700 21px sans-serif';
      g.fillText(String(p), padX + leftW / 2, y0 + 32);
      var tm = state.periodTimes[p - 1];
      if (tm) { g.font = '600 15px sans-serif'; g.fillText(tm, padX + leftW / 2, y0 + 60); }
    }
    var layout = computeLayout(list);
    list.forEach(function(c){
      var pal = colorOf(c.name);
      var lay = layout[c.id] || { lane: 0, lanes: 1 };
      var laneW = colW / lay.lanes;
      var x = padX + leftW + (c.day - 1) * colW + lay.lane * laneW + 5;
      var w = laneW - 10;
      var y = gridTop + dayH + (c.start - 1) * rowH + 6;
      var h = (c.end - c.start + 1) * rowH - 12;
      rr(x, y, w, h, 16); g.fillStyle = pal.bg; g.fill();
      g.fillStyle = pal.bar; rr(x, y + 16, 8, Math.max(10, h - 32), 4); g.fill();
      g.textAlign = 'left'; g.fillStyle = pal.ink;
      var fs = w < 95 ? 19 : (w < 128 ? 22 : 26);
      g.font = '700 ' + fs + 'px "PingFang SC","Microsoft YaHei",sans-serif';
      var maxW = w - 24, lines = [], cur = '';
      for (var i = 0; i < c.name.length; i++) {
        var t = cur + c.name[i];
        if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = c.name[i]; } else cur = t;
      }
      if (cur) lines.push(cur);
      var lineH = fs + 6;
      var maxLines = Math.max(1, Math.floor((h - (c.room ? 36 : 16)) / lineH));
      lines = lines.slice(0, maxLines);
      var ty = y + 18 + fs / 2;
      lines.forEach(function(ln, idx){ g.fillText(ln, x + 16, ty + idx * lineH); });
      if (c.room) {
        g.font = '600 ' + Math.max(15, fs - 7) + 'px "PingFang SC","Microsoft YaHei",sans-serif';
        g.globalAlpha = 0.78; g.fillText(c.room, x + 16, y + h - 20, maxW); g.globalAlpha = 1;
      }
    });
    g.textAlign = 'center'; g.fillStyle = col.muted; g.font = '400 21px "PingFang SC","Microsoft YaHei",sans-serif';
    g.fillText('青柠课表 · 数据来自喜鹊儿教务', W / 2, H - 26);
    var url = cv.toDataURL('image/png');
    var name = '青柠课表-第' + week + '周';
    if (hasBridge() && window.QingNingSync.shareImage) {
      var r = window.QingNingSync.shareImage(url, name);
      toast(r === 'ok' ? '课表图片已保存到相册' : (r || '生成图片失败'));
    } else {
      var a = document.createElement('a');
      a.href = url; a.download = name + '.png';
      document.body.appendChild(a); a.click(); a.remove();
      toast('已导出课表图片');
    }
  }

  $('fileInput').addEventListener('change', function(e){
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function(){
      var text = String(reader.result || '');
      var ta = $('importText');
      if (ta) ta.value = text.length > 200000 ? text.slice(0, 200000) : text;
      doParse(text);
    };
    reader.readAsText(f, 'utf-8');
    e.target.value = '';
  });

  function buildDiff(list){
    var autoOld = state.courses.filter(function(c){ return !c.manual && !c.pinned; });
    var kept = state.courses.filter(function(c){ return c.manual || c.pinned; });
    var oldMap = {};
    autoOld.forEach(function(c){ var k = courseKey(c); (oldMap[k] = oldMap[k] || []).push(c); });
    var keptKeys = {};
    kept.forEach(function(c){ keptKeys[courseKey(c)] = 1; });
    var matched = {}, added = [], updated = [], unchanged = [];
    list.forEach(function(n){
      var k = courseKey(n);
      if (keptKeys[k]) { unchanged.push(n); return; }
      var arr = oldMap[k];
      if (arr && arr.length) {
        var e = arr.shift();
        matched[e.id] = 1;
        var ch = [];
        if ((e.room || '') !== (n.room || '')) ch.push({ label: '教室', from: e.room || '未填', to: n.room || '未填' });
        if ((e.teacher || '') !== (n.teacher || '')) ch.push({ label: '教师', from: e.teacher || '未填', to: n.teacher || '未填' });
        if (e.weeks.join(',') !== n.weeks.join(',')) ch.push({ label: '周次', from: weeksLabel(e.weeks), to: weeksLabel(n.weeks) });
        if (ch.length) updated.push({ old: e, item: n, changes: ch });
        else unchanged.push(n);
      } else {
        added.push(n);
      }
    });
    var removed = autoOld.filter(function(e){ return !matched[e.id]; });
    return { added: added, updated: updated, unchanged: unchanged, removed: removed, hasKept: kept.length };
  }

  function doParse(text){
    var box = $('importPreview');
    if (!box) return;
    if (!text || !text.trim()) { toast('先选择文件或粘贴内容'); return; }
    var courses;
    try {
      courses = P.parseText(text);
    } catch (err) {
      pendingImport = null;
      box.innerHTML = '<div class="preview err">解析失败：' + esc(err && err.message ? err.message : err) + '</div>';
      return;
    }
    if (!courses || !courses.length) {
      pendingImport = null;
      box.innerHTML = '<div class="preview err">没识别到课程。请确认内容是课表网页的完整 HTML 源码，或是爬虫生成的 timetable.json。</div>';
      return;
    }
    pendingImport = courses;

    /* 首次导入（手里还没有课表）：简单预览 */
    if (!state.courses.length) {
      var list = courses.slice(0, 60).map(function(c){
        return '<div class="preview-item"><span class="pi-name">' + esc(c.name) + '</span><span class="pi-meta">' +
          WEEK_NAMES[c.day - 1] + ' ' + sectionLabel(c) + ' · ' + esc(weeksLabel(c.weeks)) + '</span></div>';
      }).join('');
      if (courses.length > 60) list += '<div class="preview-item" style="justify-content:center;color:var(--muted)">… 还有 ' + (courses.length - 60) + ' 条</div>';
      box.innerHTML =
        '<div class="preview">' +
          '<div class="preview-head">✅ 识别到 ' + courses.length + ' 条上课安排</div>' +
          '<div class="preview-list">' + list + '</div>' +
          '<div class="import-actions"><button class="btn btn-primary" id="btnFirstImport">导入全部 ' + courses.length + ' 条</button></div>' +
          '<p class="preview-note">导入后课程只保存在这台设备的浏览器里。</p>' +
        '</div>';
      $('btnFirstImport').onclick = function(){ applyReplace(); };
      return;
    }

    /* 已有课表：显示差异 */
    var diff = buildDiff(courses);
    var totalChanges = diff.added.length + diff.updated.length + diff.removed.length;
    var stats =
      '<div class="diff-stats">' +
        (diff.added.length ? '<span class="stat add">新增 ' + diff.added.length + '</span>' : '') +
        (diff.updated.length ? '<span class="stat upd">变更 ' + diff.updated.length + '</span>' : '') +
        (diff.removed.length ? '<span class="stat del">移除 ' + diff.removed.length + '</span>' : '') +
        '<span class="stat same">未变 ' + diff.unchanged.length + '</span>' +
      '</div>';

    var items = '';
    diff.updated.forEach(function(u){
      items += '<div class="diff-item"><div class="diff-title"><span>' + esc(u.item.name) + '</span><span class="diff-tag tag-upd">变更</span></div>' +
        u.changes.map(function(ch){
          return '<div class="diff-change">' + ch.label + '：<span class="diff-from">' + esc(ch.from) + '</span> → <b>' + esc(ch.to) + '</b></div>';
        }).join('') + '</div>';
    });
    diff.added.forEach(function(n){
      items += '<div class="diff-item"><div class="diff-title"><span>' + esc(n.name) + '</span><span class="diff-tag tag-add">新增</span></div>' +
        '<div class="diff-change">' + WEEK_NAMES[n.day - 1] + ' ' + sectionLabel(n) + ' · ' + esc(weeksLabel(n.weeks)) + (n.room ? ' · ' + esc(n.room) : '') + '</div></div>';
    });
    diff.removed.forEach(function(e){
      items += '<div class="diff-item"><div class="diff-title"><span>' + esc(e.name) + '</span><span class="diff-tag tag-del">移除</span></div>' +
        '<div class="diff-change">' + WEEK_NAMES[e.day - 1] + ' ' + sectionLabel(e) + ' · 新课表中已没有</div></div>';
    });

    var html = '<div class="preview"><div class="preview-head">对比完成：新课表共 ' + courses.length + ' 条</div>' + stats;
    if (totalChanges) {
      var parts = [];
      if (diff.added.length) parts.push('新增' + diff.added.length);
      if (diff.updated.length) parts.push('变更' + diff.updated.length);
      if (diff.removed.length) parts.push('移除' + diff.removed.length);
      html += '<div class="diff-list">' + items + '</div>' +
        '<div class="import-actions"><button class="btn btn-primary" id="btnApplyUpdate">应用更新（' + parts.join(' ') + '）</button></div>';
    } else {
      html += '<div class="up-to-date">✅ 已是最新，没有变化</div>';
    }
    html += '<div class="import-sub-actions">' +
        '<button class="btn btn-soft" id="btnMergeImport">追加导入</button>' +
        '<button class="btn btn-danger" id="btnReplaceImport">完全替换</button>' +
      '</div>' +
      '<p class="preview-note">应用更新：按新课表同步，保留手动添加' + (diff.hasKept ? '和手动修改' : '') + '的 ' + (diff.hasKept ? '<b>' + diff.hasKept + '</b> 门' : '') + '课；追加不改旧课；完全替换清空后重导。</p>' +
      '</div>';
    box.innerHTML = html;

    if ($('btnApplyUpdate')) $('btnApplyUpdate').onclick = applyUpdate;
    $('btnMergeImport').onclick = applyMerge;
    $('btnReplaceImport').onclick = function(){
      if (!confirm('确定清空现有 ' + state.courses.length + ' 门课，用新课表完全替换吗？')) return;
      applyReplace();
    };
  }

  function freshCourse(n){
    return {
      id: uid(), name: n.name, teacher: n.teacher || '', room: n.room || '',
      day: +n.day, start: +n.start, end: +n.end, weeks: n.weeks.slice(),
      manual: !!n.manual, pinned: !!n.pinned, demo: !!n.demo
    };
  }

  function finishImport(msg){
    save(); closeSheet(); render(); toast(msg);
  }

  function applyReplace(){
    if (!pendingImport || !pendingImport.length) return;
    snapshotBeforeChange('替换导入课表');
    state.courses = pendingImport.map(freshCourse);
    finishImport('已导入 ' + state.courses.length + ' 条');
  }

  function applyMerge(){
    if (!pendingImport || !pendingImport.length) return;
    snapshotBeforeChange('追加导入课程');
    var have = {};
    state.courses.forEach(function(c){ have[courseKeyFull(c)] = 1; });
    var added = 0, skipped = 0;
    pendingImport.forEach(function(n){
      var k = courseKeyFull(n);
      if (have[k]) { skipped++; return; }
      state.courses.push(freshCourse(n)); have[k] = 1; added++;
    });
    finishImport('已追加 ' + added + ' 条' + (skipped ? '，跳过重复 ' + skipped + ' 条' : ''));
  }

  /* 应用更新：按新课表同步自动课程，保留 manual / pinned 的课程 */
  function applyUpdate(){
    if (!pendingImport || !pendingImport.length) return;
    snapshotBeforeChange('更新课表');
    var kept = state.courses.filter(function(c){ return c.manual || c.pinned; });
    var autoOld = state.courses.filter(function(c){ return !c.manual && !c.pinned; });
    var oldMap = {};
    autoOld.forEach(function(c){ var k = courseKey(c); (oldMap[k] = oldMap[k] || []).push(c); });
    var keptKeys = {};
    kept.forEach(function(c){ keptKeys[courseKey(c)] = 1; });
    var next = [];
    pendingImport.forEach(function(n){
      var k = courseKey(n);
      if (keptKeys[k]) return; // 手动课程优先，避免重复
      var arr = oldMap[k];
      if (arr && arr.length) {
        var e = arr.shift();
        next.push({
          id: e.id, name: n.name, teacher: n.teacher || '', room: n.room || '',
          day: +n.day, start: +n.start, end: +n.end, weeks: n.weeks.slice(),
          manual: false, pinned: false, demo: false
        });
      } else {
        next.push(freshCourse(n));
      }
    });
    state.courses = kept.concat(next);
    finishImport('课表已更新');
  }

  /* ---------------- 事件绑定 ---------------- */
  $('timetable').addEventListener('click', function(e){
    var course = e.target.closest('.course');
    if (course) { openDetail(course.dataset.id); return; }
    var slot = e.target.closest('.slot');
    if (slot) { openForm(null, { day: +slot.dataset.day, period: +slot.dataset.period }); }
  });
  $('btnAdd').onclick = function(){ openForm(null); };
  $('fabAdd').onclick = function(){ openForm(null); };
  $('btnImport').onclick = openImport;
  $('btnSettings').onclick = openSettings;
  $('updateBanner').onclick = openImportWithAuto;
  $('emptyImport').onclick = openImport;
  $('emptyAdd').onclick = function(){ openForm(null); };
  if ($('emptyDemo')) $('emptyDemo').onclick = loadDemoCourses;
  if ($('btnSearch')) $('btnSearch').onclick = openSearch;
  if ($('appUpdateBanner')) $('appUpdateBanner').onclick = function(){ if (latestAppUpdate) openAppUpdateSheet(latestAppUpdate); };
  $('weekPill').onclick = openWeekPicker;
  $('weekPrev').onclick = function(){
    if (state.week <= 1) { toast('已经是第 1 周啦'); return; }
    state.week = clampWeek(state.week - 1); save(); render();
  };
  $('weekNext').onclick = function(){
    if (state.week >= P.MAX_WEEK) { toast('已经是第 ' + P.MAX_WEEK + ' 周啦'); return; }
    state.week = clampWeek(state.week + 1); save(); render();
  };

  /* 跨天回到前台时自动刷新当前周 */
  var lastDayKey = dayKey(new Date());
  document.addEventListener('visibilitychange', function(){
    if (document.visibilityState !== 'visible') return;
    var k = dayKey(new Date());
    if (k !== lastDayKey) {
      lastDayKey = k;
      var cw = calcCurrentWeek();
      if (cw && cw !== state.week) { state.week = cw; save(); }
      render();
    }
  });

  try {
    var mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
    if (mq) {
      if (mq.addEventListener) mq.addEventListener('change', function(){ if (state.theme === 'auto') { applyTheme(); render(); } });
      else if (mq.addListener) mq.addListener(function(){ if (state.theme === 'auto') { applyTheme(); render(); } });
    }
  } catch (e) {}
  applyTheme();
  load();
  applyTheme();
  var initWeek = calcCurrentWeek();
  if (initWeek) state.week = initWeek;
  render();
  pushNativeState();
  maybeAutoCheck();
  maybeCheckAppUpdate();
})();
