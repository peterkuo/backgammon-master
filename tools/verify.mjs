import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { offlineHTML } from './offline.mjs';
import { validateDirectoryNames } from './directory-names.mjs';

const { messages, detectLanguage } = createRequire(import.meta.url)('../locales.js');
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('18 languages, complete labels and primary language fallback', () => {
  assert.equal(Object.keys(messages).length, 18);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages.en)) assert.ok(t[field]?.trim(), lang + ' ' + field);
    for (const [, field] of read('index.html').matchAll(/data-text="([^"]+)"/g)) assert.ok(t[field], field);
  }
  assert.equal(detectLanguage(['pl-PL', 'pt-BR']), 'en');
  assert.equal(detectLanguage(['zh-Hant-CN']), 'zh-TW');
  assert.equal(detectLanguage(['zh-Hans-HK']), 'zh-CN');
  assert.equal(detectLanguage([], 'fr-CA'), 'fr');
});

test('one portable file with same version and full GPL-3.0 license', () => {
  const html = read('offline.html');
  assert.equal(html, offlineHTML(), 'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd().replaceAll('&', '&amp;').replaceAll('<', '&lt;')));
  assert.match(read('version.js').trim(), /^const RELEASE = 'v(?:\d{3}|[1-9]\d{3,})';$/);
  assert.ok(html.includes(read('version.js').trim()));
  const strippedOtherApps = html.replace('href="https://peterkuo.github.io/webApps/"', '').replace(/href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/[^"]*"/g, '');
  assert.doesNotMatch(strippedOtherApps, /(?:href|src)\s*=|goatcounter|google-site-verification/i);
  assert.doesNotMatch(read('style.css'), /@import\b|url\(/i);
  assert.match(read('index.html'), /href="\.\/offline.html" download=/);
});

test('cache and home screen assets are local', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url), url);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const file = read('offline.html');
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
});

test('localized public directory names', () => {
  const names = JSON.parse(read('tools/directory-names.json'));
  assert.deepEqual(Object.keys(names).sort(), Object.keys(messages).sort());
  validateDirectoryNames(names, 'backgammon-master');
});

test('R2 hygiene: OG metadata, design tokens, reduced motion, error escape hatch, zero xiangqi drift', () => {
  const html = read('index.html');
  assert.match(html, /<meta property="og:type" content="website">/);
  assert.match(html, /<meta property="og:title" content="Backgammon Master">/);
  assert.match(html, /<meta property="og:description" content="[^"]+">/);
  assert.match(html, /id="errorFallback"/);
  assert.match(html, /id="nativeShareBtn"/);
  assert.match(html, /id="shareResultBtn"/);
  assert.doesNotMatch(html, /https?:\/\/(?:unpkg|cdn|fonts\.googleapis|fonts\.gstatic)/i);

  const css = read('style.css');
  for (const tok of ['--bg:', '--surface:', '--ink:', '--accent:', '--line:', '--radius:', '--tap-min:']) {
    assert.ok(css.includes(tok), 'Missing CSS token ' + tok);
  }
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);

  const app = read('app.js');
  assert.match(app, /schemaVersion/);
  assert.match(app, /addEventListener\('error'/);
  assert.match(app, /addEventListener\('unhandledrejection'/);
  assert.match(app, /navigator\.share/);
  assert.match(app, /backgammonCanApplyUpdate/);

  for (const f of ['app.js', 'site.js', 'versions.js', 'tools/history.mjs']) {
    assert.doesNotMatch(read(f), /xiangqi/i, 'Unexpected xiangqi reference in ' + f);
  }
});

test('v003–v005 fixes: default Lv.6, study guess mode, black point numbering, topbar #language, xiangqi full-height board-left layout & last-move cues', () => {
  const html = read('index.html');
  assert.match(html, /id="playAgainBtn"/);
  assert.match(html, /id="moveLogToggle"/);
  assert.doesNotMatch(html, /id="evalSpeedSelect"/);
  assert.match(html, /id="boardSvg"\s+viewBox="0 0 706 560"/);
  // v005 xiangqi-style layout: left board-stage holds only the board SVG; all controls live in .side-col
  assert.doesNotMatch(html, /class="board-col"/);
  const boardStage = html.match(/<section class="board-stage"[\s\S]*?<\/section>/)?.[0] || '';
  assert.match(boardStage, /id="boardSvg"/);
  assert.doesNotMatch(boardStage, /id="turnControls"|class="topbar"|class="status-bar"/);
  const sideCol = html.match(/<aside class="side-col">[\s\S]*?<\/aside>/)?.[0] || '';
  const sideOrder = ['class="topbar"', 'class="status-bar"', 'id="pvpConsentBanner"', 'id="turnControls"', 'id="evalPanel"', 'id="moveLogToggle"', 'id="moveLog"', 'id="playBar"', 'id="setupBar"', 'id="studyBar"'];
  let prevIdx = -1;
  for (const token of sideOrder) {
    const idx = sideCol.indexOf(token);
    assert.ok(idx > prevIdx, `Expected ${token} inside .side-col in order`);
    prevIdx = idx;
  }
  // R100/R127/v006: #language is housed inside #helpDialog (not cluttering mobile .topbar)
  const topControls = html.match(/<div class="top-controls">[\s\S]*?<\/div>/)?.[0] || '';
  assert.doesNotMatch(topControls, /id="language"/);
  const helpDialog = html.match(/<dialog id="helpDialog"[\s\S]*?<\/dialog>/)?.[0] || '';
  assert.match(helpDialog, /id="language"/);

  const css = read('style.css');
  assert.match(css, /\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/);
  assert.match(css, /height:\s*100dvh/);
  assert.match(css, /max-width:\s*1920px/);
  assert.match(css, /container-type:\s*size/);
  assert.match(css, /--board-ratio,\s*1\.2607/);
  assert.match(css, /clamp\(304px,\s*24vw,\s*360px\)/);
  assert.match(css, /display:\s*contents/);

  const app = read('app.js');
  assert.match(app, /let aiLevel = 6;/);
  assert.match(app, /handleStudyGuessClick/);
  assert.match(app, /useBlackNumbers\s*=\s*flipped/);
  assert.match(app, /new-game-req/);
  assert.match(app, /importStudyNoMoves/);
  assert.match(app, /getPositionOrCleanShareUrl/);
  assert.match(app, /--board-ratio/);
  assert.match(app, /const svgW = hasCube \? 760 : 706;/);
  assert.match(app, /lastFromSet/);
  assert.match(app, /lastToSet/);
  assert.match(app, /barDirTop/);
  assert.match(app, /offCue\.textContent = 'OFF';/);
});
