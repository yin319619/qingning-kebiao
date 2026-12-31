#!/usr/bin/env node
// 构建产物检查：不依赖浏览器，验证网页版已拆分构建且不含真实课表/敏感内容
import { readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [join(root, 'web', 'build.mjs')], { stdio: 'pipe' });
const html = readFileSync(join(root, 'web', 'index.html'), 'utf8');
const required = [
  'id="appUpdateBanner"', 'id="btnSearch"', 'id="emptyDemo"', 'id="btnFreeSlots"',
  'id="btnConflicts"', 'id="btnExportIcs"', 'id="btnPrivacy"', 'DEMO_COURSES',
  'function openGrades', 'function openCalendar', 'function openSettings',
  'function exportIcs', 'function openSearch', 'function checkAppUpdate', 'function computeConflicts'
];
const missing = required.filter(s => !html.includes(s));
if (missing.length) {
  console.error('web/index.html 缺少：' + missing.join(', '));
  process.exit(1);
}
// 旧版内置真实课表的特征字段/课程名，绝不能出现在公开仓库的网页里
const forbidden = ['尹舜尧', '数字IP设计', '张雪松', '自信楼321'];
const leaked = forbidden.filter(s => html.includes(s));
if (leaked.length) {
  console.error('web/index.html 可能仍包含真实课表数据：' + leaked.join(', '));
  process.exit(1);
}
if (!html.includes('firstLoad') && !html.includes("state.courses = []")) {
  console.warn('警告：未找到空课表初始化标记');
}
const size = statSync(join(root, 'web', 'index.html')).size;
if (size < 100000) { console.error('web/index.html 体积异常: ' + size); process.exit(1); }
console.log(`OK web/index.html (${size} B), required markers present, no real timetable data`);
