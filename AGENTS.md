# Backgammon Master（雙陸棋特級大師版，GPL-3.0-or-later）

- 路徑：`C:\projects\webApp\backgammon-master`
- 授權：GNU GPL-3.0-or-later（內建 GNU Backgammon 1.00 官方 6 組神經網路權重 `vendor/gnubg-weights.bin`）
- 單向同步：由 `node tools/sync-ui.mjs` 單向從 `../backgammon` 同步 UI、引擎、題庫、P2P 與已校準的 L1–L5（`lite-ai.js`）；絕不反向覆寫 `../backgammon`。

## 常用指令
```powershell
node tools/sync-ui.mjs
node tools/preview.mjs 4212 --lan 192.168.1.25
node tools/offline.mjs
node --test tools/verify.mjs
node --test tests/audit-all.mjs
node tools/calibrate-levels.mjs
```
