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
- 尚未初始化 Git、未提交、未推送、未寫入 `webApps`。
- 待使用者試玩確認並指示「發布」後再行處理。
