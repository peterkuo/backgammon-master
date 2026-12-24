// One-way UI & Lite-AI sync: copies shared MIT files from ../backgammon into backgammon-master (GPL-3.0-or-later).
// Never copies back to ../backgammon and never overwrites ai.js, config.js, LICENSE, vendor/, or sw.js.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, '../backgammon');

const SHARED_FILES = [
  'engine.js', 'classics.js', 'style.css', 'qr.js', 'pvp.js',
  'site.js', 'download.js', 'versions.js',
  '.gitignore', '.gitattributes', '.nojekyll'
];

for (const f of SHARED_FILES) {
  copyFileSync(resolve(src, f), resolve(root, f));
}

for (const f of ['history.mjs', 'prepare-preview.mjs', 'directory-names.mjs', 'blocked-versions.json', 'icons.mjs']) {
  copyFileSync(resolve(src, 'tools', f), resolve(root, 'tools', f));
}

// 1. Sync ../backgammon/ai.js -> lite-ai.js (renaming global to BackgammonLiteAI for L1-L5)
const liteAi = readFileSync(resolve(src, 'ai.js'), 'utf8')
  .replace('root.BackgammonAI = api;', 'root.BackgammonLiteAI = api;');
writeFileSync(resolve(root, 'lite-ai.js'), liteAi);

// 2. Patch locales.js with Backgammon Master branding & GPL-3.0 GNUbg notice
let locales = readFileSync(resolve(src, 'locales.js'), 'utf8');
locales = locales
  .replace("title: 'Backgammon',\n    appTitle: 'Backgammon',", "title: 'Backgammon Master',\n    appTitle: 'Backgammon Master',")
  .replace("title: '雙陸棋',\n    appTitle: '雙陸棋',", "title: '雙陸棋特級大師',\n    appTitle: '雙陸棋特級大師',")
  .replace("lv6: 'Lv.6 宗師',", "lv6: 'Lv.6 特級大師',")
  .replace("title: '双陆棋',\n    appTitle: '双陆棋',", "title: '双陆棋特级大师',\n    appTitle: '双陆棋特级大师',")
  .replace("lv6: 'Lv.6 宗师',", "lv6: 'Lv.6 特级大师',")
  .replace("soloAiDesc: '6 級校準 AI，內建 2-ply 21 骰期望值搜尋與精確 Bear-off 收子計算',",
    "soloAiDesc: 'Lv.1–5 承繼校準輕量引擎，Lv.6 特級大師與 ◎ 評估搭載 GNU Backgammon 1.00 官方神經網路（GPL-3.0）',")
  .replace("soloAiDesc: 'Play against 6 calibrated AI levels with 2-ply Expectiminimax & exact Bear-off',",
    "soloAiDesc: 'Calibrated Lv.1–5 instant engine + Lv.6 Grandmaster & Evaluate powered by GNU Backgammon 1.00 Neural Nets (GPL-3.0)',");
writeFileSync(resolve(root, 'locales.js'), locales);

// 3. Patch app.js to isolate storage keys for backgammon-master
let appJs = readFileSync(resolve(src, 'app.js'), 'utf8');
appJs = appJs
  .replace("const LANG_KEY = 'backgammon.language';", "const LANG_KEY = 'backgammon-master.language';")
  .replace("const SOUND_KEY = 'backgammon.sound';", "const SOUND_KEY = 'backgammon-master.sound';")
  .replace("const THEME_KEY = 'backgammon.theme';", "const THEME_KEY = 'backgammon-master.theme';");
writeFileSync(resolve(root, 'app.js'), appJs);

// 4. Patch index.html to load lite-ai.js + vendor/gnubg-nn.js before ai.js, and GPL-3.0 license link
let html = readFileSync(resolve(src, 'index.html'), 'utf8');
html = html
  .replaceAll('https://peterkuo.github.io/backgammon/', 'https://peterkuo.github.io/backgammon-master/')
  .replace('<title>Backgammon</title>', '<title>Backgammon Master</title>')
  .replace('download="backgammon.html"', 'download="backgammon-master.html"')
  .replace('© 2026 TaiOne · MIT License', '© 2026 TaiOne · GNU GPL-3.0-or-later (GNU Backgammon NN)')
  .replace('<script defer src="./ai.js"></script>',
    '<script defer src="./lite-ai.js"></script>\n  <script defer src="./vendor/gnubg-nn.js"></script>\n  <script defer src="./ai.js"></script>');
writeFileSync(resolve(root, 'index.html'), html);

console.log('Synced UI & Lite-AI from ../backgammon -> backgammon-master');
