# 專案交接 — Backgammon Master (`backgammon-master`)

## 目標與架構
- 雙陸棋特級大師版（`v001`，GNU GPL-3.0-or-later）。
- L1–L5 透過 `tools/sync-ui.mjs` 單向承繼已校準輕量版 `lite-ai.js`（零冷啟動）；L6「特級大師」與「◎ 評估」全火力運行 **GNU Backgammon 1.00 官方 6 組神經網路**（`vendor/gnubg-weights.bin` 398 KB）＋ 2-ply 21 骰 Expectiminimax ＋ 6 格精確 Bear-off DP。
- 單檔離線版 `offline.html` 約 `823 KB`（內嵌 gzip+Base64 官方權重，零網路離線可跑）。

## 本機預覽與驗證結果
- 區網預覽：`http://192.168.1.25:4212/`
- 6 道品質驗收：`tests/audit-all.mjs` 5/5 PASS、`tools/verify.mjs` 6/6 PASS。
- L1–L6 校準（50 局配對同骰）：L2>L1 66%、L3>L2 78%、L4>L3 68%、L5>L4 78%、**L6(GNUbg NN)>L5 84%**（對純 JS L6 勝率 91.7%）；L6 P95 = 26.3ms。
- 雙視窗 E2E（`1280×800` & `390×844`）：0 Error、0px 溢出、QR `<svg>` 180×180 實機渲染、`isMasterReady() === true`。

## Git / 發布狀態與下一步
- **本機 Git（已完成）**：已建立獨立儲存庫、`main` 分支，首次提交 `v001`（`6ae617ddfa2068f890904e80475c2220bcf65ced`，已補齊 `sitemap.xml`、`history/index.json`、`tools/publish.mjs` 並通過 `verify.mjs` 6/6）。
- **本機測試清單（已完成）**：已登記 `backgammon-master`（「雙陸棋特級大師」）並完成 `webapp-kit/tools/catalog.mjs --refresh` 更新 `webapp-kit/webApps.html`。
- **GitHub 遠端／Pages／公開目錄 `webApps`（受限暫停，待冷卻續跑）**：因同時間多專案批次建倉觸發 GitHub `createRepository` 頻率上限（`You have created too many repositories, too quickly`），尚未建倉與推送。待冷卻後執行以下指令即可接續完成建倉、Pages 啟用與 `webApps` 同步（沿用 `v001` 不加號）：
  ```powershell
  cd C:\projects\webApp\backgammon-master
  gh repo create peterkuo/backgammon-master --public --source=. --remote=origin --push --description "Grandmaster Backgammon Web App powered by GNU Backgammon 1.00 Neural Networks (GPL-3.0), 2-ply 21-roll Expectiminimax, XGID/GNUBG import, and SHA-256 fair online dice." --homepage "https://peterkuo.github.io/backgammon-master/"
  gh api -X POST repos/peterkuo/backgammon-master/pages -f build_type=legacy -f "source[branch]=main" -f "source[path]=/"
  cd C:\projects\webApp\webapp-kit; node tools/publish-app.mjs backgammon-master --sync
  ```
