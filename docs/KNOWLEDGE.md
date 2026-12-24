# Backgammon Master 專案知識庫

## 🏛️ 第一層：憲法原則
- 整體依 GNU GPL-3.0-or-later 授權；由 `tools/sync-ui.mjs` 單向同步 `../backgammon` UI 與 L1–L5 `lite-ai.js`，L6 與「◎ 評估」全火力跑 GNU Backgammon 1.00 神經網路。

## ⭐ 第二層：核心重點與實作細節
- **GNUbg 1.00 權重精簡打包**：官方 `gnubg.weights` 6 組網路（Contact 250→128→5、Race 214→128→5、Crashed 250→128→5 與 3 組剪枝網路）轉 Float32 二進位僅 `398.4 KB`，gzip 嵌入 `offline.html` 總檔僅 `823 KB`。
- **忠實還原 `eval.c` 特徵細節**：`CalculateContactInputs` 保留原作者訓練時 `menOffNonCrashed` 之 `anBoard[0]`/`anBoard[1]` 對調細節，實測對純 JS L6 勝率高達 `91.7%`、開局 3-1/4-2/6-1/6-5 與原版 GNUbg 2-ply 結論完全一致。

## 📥 第三層：近期討論收件區
（2026-12-25 首版建置完成，待試玩回饋）
