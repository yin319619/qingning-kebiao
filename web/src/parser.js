/*
 * 课表解析器（青柠课表共用）
 * 支持：
 *   1. 爬虫输出的 JSON（timetable.json）
 *   2. 教务系统课表网页 HTML 源码（青果 KINGOSOFT / 常见表格排布）
 * 挂载到全局：window.ScheduleParser
 */
(function (root) {
  var MAX_WEEK = 24;
  var DAY_MAP = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '日': 7, '天': 7, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7 };

  var WEEK_TOKEN_RE = /\d{1,2}(?:\s*[-—–~～至到]\s*\d{1,2})?(?:\s*[,，、]\s*\d{1,2}(?:\s*[-—–~～至到]\s*\d{1,2})?)*\s*周(?:\s*[（(]?\s*[单双]\s*周?\s*[)）]?)?/g;

  function clean(s) {
    return String(s == null ? '' : s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function toInt(v) {
    if (typeof v === 'number' && isFinite(v)) return Math.trunc(v);
    var m = String(v == null ? '' : v).match(/\d+/);
    return m ? parseInt(m[0], 10) : NaN;
  }

  function parseDay(v) {
    if (typeof v === 'number' && v >= 1 && v <= 7) return v;
    var s = clean(v);
    if (!s) return NaN;
    var m = s.match(/(?:星期|周|礼拜)\s*([一二三四五六日天1-7])/);
    if (m) return DAY_MAP[m[1]];
    if (/^[1-7]$/.test(s)) return parseInt(s, 10);
    m = s.toLowerCase().match(/^(mon|tue|wed|thu|fri|sat|sun)/);
    if (m) return { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 }[m[1]];
    var n = toInt(s);
    if (n >= 1 && n <= 7) return n;
    return NaN;
  }

  function parseWeeks(v) {
    if (v == null || v === '') return [];
    if (Array.isArray(v)) {
      var seen = {};
      return v.map(toInt).filter(function (n) { return n >= 1 && n <= MAX_WEEK; })
        .filter(function (n) { if (seen[n]) return false; seen[n] = 1; return true; })
        .sort(function (a, b) { return a - b; });
    }
    var s = String(v).replace(/\s+/g, '').replace(/，/g, ',').replace(/、/g, ',').replace(/；/g, ';').replace(/～/g, '-').replace(/—|–|~|至|到/g, '-');
    var out = {}, re = /(\d+)(?:-(\d+))?周?([（(]?[单双]周?[)）]?)?/g, m;
    while ((m = re.exec(s))) {
      var a = parseInt(m[1], 10), b = m[2] ? parseInt(m[2], 10) : a;
      if (!(a >= 1)) continue;
      if (b > MAX_WEEK) b = MAX_WEEK;
      var flag = m[3] || '';
      for (var i = a; i <= b; i++) {
        if (flag.indexOf('单') >= 0 && i % 2 === 0) continue;
        if (flag.indexOf('双') >= 0 && i % 2 !== 0) continue;
        out[i] = 1;
      }
    }
    return Object.keys(out).map(Number).sort(function (a, b) { return a - b; });
  }

  function parseSection(s) {
    var t = String(s == null ? '' : s).replace(/\s+/g, '');
    var m = t.match(/(\d{1,2})\s*[-—–~～至到]\s*(\d{1,2})\s*节/);
    if (m) return [parseInt(m[1], 10), parseInt(m[2], 10)];
    m = t.match(/第?\s*(\d{1,2})\s*节/);
    if (m) return [parseInt(m[1], 10), parseInt(m[1], 10)];
    m = t.match(/(?:^|[^\d])(\d{2})(\d{2})(?:[^\d]|$)/);
    if (m) {
      var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
      if (a >= 1 && b >= a && b <= 16) return [a, b];
    }
    return null;
  }

  function weekTokenToWeeks(tok) {
    return parseWeeks(tok);
  }

  /* ------------------------------------------------------------------ */
  /*  HTML 解析                                                          */
  /* ------------------------------------------------------------------ */

  function extractText(el) {
    var out = '';
    var BLOCKS = { DIV: 1, P: 1, LI: 1, TR: 1, TD: 1, TH: 1, TABLE: 1, SECTION: 1, UL: 1, OL: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, BR: 1 };
    (function walk(node) {
      if (node.nodeType === 3) { out += node.nodeValue; return; }
      if (node.nodeType !== 1) return;
      var tag = node.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE') return;
      if (tag === 'BR') { out += '\n'; return; }
      var isBlock = !!BLOCKS[tag];
      if (isBlock) out += '\n';
      for (var i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i]);
      if (isBlock) out += '\n';
    })(el);
    return out.replace(/[ \t\u00a0\u3000]+/g, ' ').replace(/\n[ ]+/g, '\n').replace(/\n{2,}/g, '\n').trim();
  }

  function tableToMatrix(table) {
    var rows = Array.prototype.slice.call(table.rows || []);
    var mat = [];
    rows.forEach(function (tr, r) {
      if (!mat[r]) mat[r] = [];
      var c = 0;
      var cells = Array.prototype.slice.call(tr.cells || []);
      cells.forEach(function (td) {
        while (mat[r][c]) c++;
        var cs = Math.max(1, td.colSpan || 1), rs = Math.max(1, td.rowSpan || 1);
        // 防止 rowspan 越界撑爆矩阵
        for (var i = 0; i < rs && r + i < rows.length; i++) {
          if (!mat[r + i]) mat[r + i] = [];
          for (var j = 0; j < cs; j++) {
            mat[r + i][c + j] = { td: td, origin: (i === 0 && j === 0) };
          }
        }
        c += cs;
      });
    });
    return mat;
  }

  function isRoomLike(s) {
    if (!s) return false;
    if (/[\dA-Za-z]/.test(s)) return true;
    return /(楼|室|馆|场|机房|实验|教室|中心|实训)/.test(s);
  }

  function guessRoomTeacher(tokens, out) {
    tokens.forEach(function (tk) {
      tk = clean(tk);
      if (/^[\s,，、;；:：|\/()（）\[\]【】·]+$/.test(tk)) return;
      tk = tk.replace(/^[\s,，、;；:：|\/]+|[\s,，、;；:：|\/]+$/g, '');
      if (!tk) return;
      if (/^(周|星期|节次|备注|教师|老师|教室|地点|课程)$/.test(tk)) return;
      if (!out.room && isRoomLike(tk)) { out.room = tk; return; }
      if (!out.teacher && tk.length <= 10) { out.teacher = tk; return; }
      if (!out.room) out.room = tk;
    });
  }

  function parseCellText(text, day, rowPeriod) {
    var lines = String(text || '').split(/\n+/).map(function (l) { return clean(l); }).filter(Boolean);
    if (!lines.length) return [];
    // 去掉占位文字
    lines = lines.filter(function (l) { return !/^(无|暂无|空|—|-|－)$/.test(l); });
    if (!lines.length) return [];

    // 展开为 token 序列：text / week
    var toks = [];
    lines.forEach(function (line) {
      WEEK_TOKEN_RE.lastIndex = 0;
      var last = 0, m, any = false;
      while ((m = WEEK_TOKEN_RE.exec(line))) {
        any = true;
        var pre = line.slice(last, m.index).trim();
        if (pre) toks.push({ t: 'text', v: pre });
        toks.push({ t: 'week', v: m[0] });
        last = m.index + m[0].length;
      }
      if (any) {
        var post = line.slice(last).trim();
        if (post) toks.push({ t: 'text', v: post });
      } else {
        toks.push({ t: 'text', v: line });
      }
    });

    // 合并被逗号/顿号隔开的周次，如 “1-8周,10-16周(双周)” 视为同一门课的周次
    var mergedToks = [];
    for (var mi = 0; mi < toks.length; mi++) {
      var mt = toks[mi];
      if (mt.t === 'week') {
        var joined = mt.v;
        while (mi + 2 < toks.length && toks[mi + 1].t === 'text' && /^[,，、;；\s]+$/.test(toks[mi + 1].v) && toks[mi + 2].t === 'week') {
          joined += toks[mi + 1].v + toks[mi + 2].v;
          mi += 2;
        }
        mergedToks.push({ t: 'week', v: joined });
      } else {
        mergedToks.push(mt);
      }
    }
    toks = mergedToks;

    var weekIdx = [];
    toks.forEach(function (tk, i) { if (tk.t === 'week') weekIdx.push(i); });
    if (!weekIdx.length) return [];

    // 课程名：取该 week token 之前最近一个“有实际文字”的 text token
    var results = [];
    for (var k = 0; k < weekIdx.length; k++) {
      var wi = weekIdx[k];
      var prevBoundary = k === 0 ? -1 : weekIdx[k - 1];
      var name = '', namePos = -1;
      for (var j = wi - 1; j > prevBoundary; j--) {
        if (toks[j].t !== 'text') continue;
        var rawCand = toks[j].v;
        if (/^[\s,，、;；:：|\/()（）\[\]【】·]+$/.test(rawCand)) continue;
        var cand = rawCand.replace(/^[\s,，、;；:：|\/]+|[\s,，、;；:：|\/]+$/g, '');
        cand = cand.replace(WEEK_TOKEN_RE, ' ').replace(/\d{1,2}\s*[-—–~～至到]\s*\d{1,2}\s*节/g, '').replace(/第?\s*\d{1,2}\s*节/g, '').replace(/\s+/g, ' ').trim();
        if (cand) { name = cand; namePos = j; break; }
      }
      var nextWi = k + 1 < weekIdx.length ? weekIdx[k + 1] : toks.length;
      var tail = [];
      for (var q = wi + 1; q < nextWi; q++) if (toks[q].t === 'text') tail.push(toks[q].v);
      // 下一个 week 前的最后一个 text 是下一门课的名字，不属于本节信息
      if (k + 1 < weekIdx.length && tail.length) tail.pop();

      if (!name) {
        // 有些课表把课程名写在周次后面，兜底取 tail 里第一条像名字的文字
        for (var ti = 0; ti < tail.length; ti++) {
          var cand2 = clean(tail[ti]).replace(/\d{1,2}\s*[-—–~～至到]\s*\d{1,2}\s*节/g, '').replace(/第?\s*\d{1,2}\s*节/g, '').replace(/\s+/g, ' ').trim();
          if (cand2 && !isRoomLike(cand2)) { name = cand2; tail.splice(ti, 1); break; }
        }
        if (!name) continue;
      }

      var info = tail.join(' ').replace(WEEK_TOKEN_RE, ' ').replace(/\d{1,2}\s*[-—–~～至到]\s*\d{1,2}\s*节/g, ' ').replace(/第?\s*\d{1,2}\s*节/g, ' ');
      var out = { name: name, teacher: '', room: '', day: day, start: 0, end: 0, weeks: weekTokenToWeeks(toks[wi].v) };
      var pieces = info.split(/[\s,，、;；/|]+/).filter(Boolean);
      guessRoomTeacher(pieces, out);

      var sec = parseSection(text);
      if (sec) { out.start = sec[0]; out.end = sec[1]; }
      else if (rowPeriod) { out.start = rowPeriod[0]; out.end = rowPeriod[1]; }
      if (!out.start) { out.start = 1; out.end = Math.max(1, out.start); }
      if (out.end < out.start) out.end = out.start;
      if (!out.weeks.length) continue;
      results.push(out);
    }
    return results;
  }

  function parseHtml(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var tables = Array.prototype.slice.call(doc.querySelectorAll('table'));
    var best = null, bestScore = 0;
    tables.forEach(function (t) {
      var txt = t.textContent || '';
      var score = (txt.match(/星期[一二三四五六日天1-7]/g) || []).length;
      if (score > bestScore) { bestScore = score; best = t; }
    });
    if (!best || bestScore < 3) return [];

    var mat = tableToMatrix(best);
    var headerRow = -1, colDay = {};
    for (var r = 0; r < mat.length; r++) {
      var row = mat[r] || [], days = {}, cnt = 0;
      var seen = [];
      for (var c = 0; c < row.length; c++) {
        var cell = row[c];
        if (!cell || !cell.origin || seen.indexOf(cell.td) >= 0) continue;
        seen.push(cell.td);
        var ct = clean(cell.td.textContent || '');
        if (ct.length > 40) continue;
        var m = ct.match(/(?:星期|周|礼拜)\s*([一二三四五六日天1-7])/);
        if (m) { days[c] = DAY_MAP[m[1]]; cnt++; }
      }
      if (cnt >= 3) { headerRow = r; colDay = days; break; }
    }
    if (headerRow < 0) return [];

    var courses = [];
    var lastPeriod = null;
    for (var rr = headerRow + 1; rr < mat.length; rr++) {
      var mrow = mat[rr] || [];
      // 本行节次
      var rowPeriod = null;
      var scanned = [];
      for (var cc = 0; cc < mrow.length; cc++) {
        var cl = mrow[cc];
        if (!cl || !cl.origin || scanned.indexOf(cl.td) >= 0) continue;
        scanned.push(cl.td);
        if (colDay[cc] != null) continue; // 只看非星期列
        var s = parseSection(clean(cl.td.textContent || ''));
        if (s) { rowPeriod = s; break; }
      }
      if (!rowPeriod) {
        // 一些表把“1-2节”写在任意列，整行再扫一次
        for (var c2 = 0; c2 < mrow.length; c2++) {
          var cl2 = mrow[c2];
          if (!cl2 || !cl2.origin) continue;
          var s2 = parseSection(clean(cl2.td.textContent || ''));
          if (s2) { rowPeriod = s2; break; }
        }
      }
      if (rowPeriod) lastPeriod = rowPeriod;
      var effPeriod = rowPeriod || lastPeriod;

      for (var c3 = 0; c3 < mrow.length; c3++) {
        var cell3 = mrow[c3];
        if (!cell3 || !cell3.origin) continue;
        var day = colDay[c3];
        if (!day) continue;
        var txt = extractText(cell3.td);
        if (!txt) continue;
        WEEK_TOKEN_RE.lastIndex = 0;
        if (!WEEK_TOKEN_RE.test(txt)) continue;
        var list = parseCellText(txt, day, effPeriod);
        var rs = cell3.td.rowSpan || 1;
        list.forEach(function (item) {
          if (rs > 1) item.end = Math.max(item.end, item.start + rs - 1);
          courses.push(item);
        });
      }
    }

    // 去重
    var seenKey = {}, uniq = [];
    courses.forEach(function (c) {
      var key = [c.name, c.day, c.start, c.end, c.weeks.join('.'), c.room, c.teacher].join('|');
      if (seenKey[key]) return;
      seenKey[key] = 1;
      uniq.push(c);
    });
    return uniq;
  }

  /* ------------------------------------------------------------------ */
  /*  JSON 解析                                                          */
  /* ------------------------------------------------------------------ */

  function pick(obj, keys) {
    for (var i = 0; i < keys.length; i++) {
      if (obj[keys[i]] != null && obj[keys[i]] !== '') return obj[keys[i]];
    }
    return undefined;
  }

  function normalizeJson(data) {
    var list = null;
    if (Array.isArray(data)) list = data;
    else if (data && typeof data === 'object') {
      list = pick(data, ['courses', 'courseList', 'list', 'data', 'timetable', 'items']);
    }
    if (!Array.isArray(list)) return [];
    var out = [];
    list.forEach(function (o) {
      if (!o || typeof o !== 'object') return;
      var name = clean(pick(o, ['name', 'courseName', 'course', 'title', '课程名', '课程名称', 'coursename', 'course_name']));
      if (!name) return;
      var teacher = clean(pick(o, ['teacher', 'teacherName', 'teacher_name', '教师', '老师', '任课教师']) || '');
      var room = clean(pick(o, ['room', 'classroom', 'roomName', 'location', 'place', '教室', '上课地点', '地点']) || '');
      var dayRaw = pick(o, ['day', 'weekday', 'dayOfWeek', 'day_of_week', '星期']);
      var startRaw = pick(o, ['start', 'startSection', 'sectionStart', 'start_section', 'beginSection', '开始节', '起始节', '节次']);
      var endRaw = pick(o, ['end', 'endSection', 'sectionEnd', 'end_section', '结束节']);
      var weeksRaw = pick(o, ['weeks', 'weekList', 'week_list', 'week', '周次']);
      var times = pick(o, ['times', 'sections', 'schedule', 'slots']);

      function pushOne(day, start, end, weeks, roomV, teacherV) {
        var d = parseDay(day), s = toInt(start), e = toInt(end);
        if (!(d >= 1 && d <= 7) || !(s >= 1) || !(e >= s)) return;
        var w = parseWeeks(weeks);
        if (!w.length) return;
        out.push({
          name: name, teacher: teacherV || teacher, room: roomV || room,
          day: d, start: s, end: e, weeks: w,
          manual: !!o.manual, pinned: !!o.pinned
        });
      }

      if (Array.isArray(times) && times.length) {
        times.forEach(function (t) {
          if (!t || typeof t !== 'object') return;
          pushOne(pick(t, ['day', 'weekday', 'dayOfWeek', '星期']) != null ? pick(t, ['day', 'weekday', 'dayOfWeek', '星期']) : dayRaw,
            pick(t, ['start', 'startSection', '开始节']) != null ? pick(t, ['start', 'startSection', '开始节']) : startRaw,
            pick(t, ['end', 'endSection', '结束节']) != null ? pick(t, ['end', 'endSection', '结束节']) : endRaw,
            pick(t, ['weeks', 'week', '周次']) != null ? pick(t, ['weeks', 'week', '周次']) : weeksRaw,
            pick(t, ['room', 'classroom', '教室']) != null ? pick(t, ['room', 'classroom', '教室']) : room,
            pick(t, ['teacher', '教师']) != null ? pick(t, ['teacher', '教师']) : teacher);
        });
      } else {
        if (startRaw == null && pick(o, ['period', 'section']) != null) startRaw = pick(o, ['period', 'section']);
        if (startRaw != null && endRaw == null) endRaw = startRaw;
        pushOne(dayRaw, startRaw, endRaw, weeksRaw, room, teacher);
      }
    });
    // 去重
    var seen = {}, res = [];
    out.forEach(function (c) {
      var key = [c.name, c.day, c.start, c.end, c.weeks.join('.')].join('|');
      if (seen[key]) return; seen[key] = 1; res.push(c);
    });
    return res;
  }

  function parseText(text) {
    var t = String(text || '').trim();
    if (!t) return [];
    if (t[0] === '{' || t[0] === '[') {
      var data = JSON.parse(t); // 抛错交给调用方提示
      return normalizeJson(data);
    }
    return parseHtml(t);
  }

  var api = {
    MAX_WEEK: MAX_WEEK,
    parseDay: parseDay,
    parseWeeks: parseWeeks,
    parseSection: parseSection,
    parseHtml: parseHtml,
    normalizeJson: normalizeJson,
    parseText: parseText
  };

  root.ScheduleParser = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
