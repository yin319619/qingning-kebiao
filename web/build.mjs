#!/usr/bin/env node
// 把 web/src 下的模板与源码合并成可直接部署 / 打包进 APK 的单文件 index.html
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const shell = readFileSync(join(src, 'shell.html'), 'utf8');
const css = readFileSync(join(src, 'styles.css'), 'utf8').trimEnd();
const parser = readFileSync(join(src, 'parser.js'), 'utf8').trimEnd();
const app = readFileSync(join(src, 'app.js'), 'utf8').trimEnd();
const out = shell
  .replace('/*__CSS__*/', () => css)
  .replace('/*__PARSER__*/', () => parser)
  .replace('/*__APP__*/', () => app);
writeFileSync(join(root, 'index.html'), out);
console.log('OK -> web/index.html (' + Buffer.byteLength(out) + ' bytes)');
