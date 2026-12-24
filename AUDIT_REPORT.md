# Backgammon Master (`backgammon-master` v001, GPL-3.0) 品質驗收報告

| 驗收項目 | 狀態 | 數據摘要 |
|---|---|---|
| Gate 1: 獨立 Reference Model 差分測試 | PASS | 2,000 局（>10,000 查核手）0 差異 |
| Gate 2: 不變量與對稱性 | PASS | 15 子守恆、Undo/Redo、XGID & GNUBG ID 雙向轉換、黑白鏡射 100% 對稱 |
| Gate 3: AI 戰術與題庫回歸 | PASS | GNUbg 1.00 NN 開局 3-1/4-2/6-1/6-5 100% 命中定式、14 題全合法、L3–L6 必勝收子 0% 漏殺 |
| Gate 4: 隔離環境定向突變測試 | PASS | 12/12 P0/P1 突變體 **100% KILLED** |
| Gate 5: P2P 故障注入與 SHA-256 防作弊 | PASS | FIPS 180-4 向量通過、Commit-Reveal 對抗全擋、觀戰零洩密 |
| Gate 6: `verify.mjs` + 雙視窗實機 E2E | PASS | 18 語系全過、`offline.html` 823 KB；Edge `1280×800` & `390×844` 0 Error、0px 溢出、QR `<svg>` 180×180、`isMasterReady() === true` |
| L1–L6 分級校準 (`calibrate-levels.mjs`) | PASS | 50 局配對同骰：L2>L1 66%、L3>L2 78%、L4>L3 68%、L5>L4 78%、**L6(GNUbg NN)>L5 84%**（對純 JS L6 91.7%）；L6 P95 = 26.3ms |
