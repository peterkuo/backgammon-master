# backgammon-master 專案知識庫

> 最後壓縮日期：2026-12-25
> 本檔為 `backgammon-master` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；壓縮後建議 ≤ 150 行，不抄錄全域共通規範）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

- 若未來從 `../backgammon` 再次執行 `tools/sync-ui.mjs` 單向同步 UI，須先確認是否保留本專案 `v002` 新增之 R2 升級（OG、防禦性 `localStorage`、錯誤逃生列、R053 分享、Design Tokens），避免被舊版覆寫。

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

> 僅在使用者明確拍板後才可增修或廢止；壓縮時不得自動刪除或改寫。任何 AI 接手前必先完整閱讀此區。

### 專案願景與「為什麼要做」
- 提供秒開、離線完整運作的雙陸棋特級大師 Web App：L1–L5 承繼已校準輕量引擎照顧新手，L6 與「◎ 評估」全火力搭載 GNU Backgammon 1.00 官方神經網路，兼具名局打譜、擺殘局、XGID/GNUBG 匯入與 SHA-256 防作弊線上 P2P 對戰。

### 🏛️ 不可動憲法原則
- 整體依 **GNU GPL-3.0-or-later** 授權；內建 GNU Backgammon 1.00 官方 6 組神經網路權重 `vendor/gnubg-weights.bin`。
- 由 `tools/sync-ui.mjs` 單向同步 `../backgammon` UI 與 L1–L5 `lite-ai.js`；絕不反向覆寫 `../backgammon`。
- 嚴格遵守 `TWO-PLAYER-GAME-SPEC.md`：保留象棋對齊之頂部控制列、彎箭頭獨立分享彈窗＋QR、`↶ 悔棋 │ ↷ 前進 │ ⇅ 換手` 用語、悔棋鐵律、L1–L6 單調校準與 6 道品質驗收。

### 🗣️ 真人關鍵原話摘錄（原汁原味保留，公開專案不含個資）
- `2026-12-25`（R2 授權）：依最新 `webapp-kit` 規範（`d6540e5`）全面升級、打磨 UI/互動、自動封存舊版、自動 `git commit`（有 `origin` 則推送），嚴格遵守 `TWO-PLAYER-GAME-SPEC.md` 不破壞既有介面、AI 引擎與分級校準。

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- `2026-12-25`｜GNUbg 1.00 權重打包體積｜官方 `gnubg.weights` 6 組網路（Contact 250→128→5、Race 214→128→5、Crashed 250→128→5 與 3 組剪枝網路）轉 Float32 二進位僅 `398.4 KB`，gzip+Base64 內嵌於 `offline.html` 後總檔約 `830 KB`（零網路離線可跑）。｜未來若要升級更大型權重，再評估是否分拆快取或額外壓縮。
- `2026-12-25`｜線上 P2P 依賴邊界｜日常單機、評估、打譜與 `offline.html` 皆 **零外部執行期依賴（Zero CDN Drift）**；僅在玩家主動點擊「建立／加入／觀戰線上房間」時才動態載入 PeerJS 信令腳本建立 WebRTC P2P，不影響離線遊玩。
- `2026-12-25`｜`eval.c` 特徵對調細節｜`CalculateContactInputs` 保留 GNUbg 原作者訓練時 `menOffNonCrashed` 之 `anBoard[0]`/`anBoard[1]` 對調細節，不可擅自「修正」，否則評估會嚴重失準；保留後對純 JS L6 勝率 `91.7%`，開局 3-1/4-2/6-1/6-5 與原版 GNUbg 2-ply 完全一致。
- `2026-12-25`｜GitHub 遠端尚未建立｜`backgammon-master` 首次建倉時觸發 GitHub `createRepository` 頻率上限，目前僅本機 `main` 分支提交，待協調者冷卻後補建倉、開 Pages 與同步 `webApps`。

## ⭐ 第三層：核心決策與踩坑解法（按重要度排序）

### 關鍵決策（為何這樣做）
- `2026-12-25`｜R053 分享入口設計｜同時滿足 `TWO-PLAYER-GAME-SPEC` 與 R053：右上角彎箭頭 `#quickShareBtn` 維持開啟 `#ioDialog`（含 QR、XGID、GNUBG、房間連結）；彈窗內新增主按鈕 `#nativeShareBtn`，終局 `#turnControls` 浮現高動機 `#shareResultBtn`，皆優先呼叫 `navigator.share`、不支援則降級複製乾淨網址（含 `execCommand` 備援）＋1.8s 不擠動版面 Toast。
- `2026-12-25`｜防禦性前端與版本持久化｜所有 `localStorage` 讀寫包入 `try/catch`，局面存檔帶 `schemaVersion: 1`（相容舊版無欄位資料）並嚴格檢查 `points/bar/off/turn/phase`；新增 `window.onerror` / `unhandledrejection` 逃生列（重設設定／重新載入）。
- `2026-12-25`｜CI 工作流｜補上 `.github/workflows/verify.yml` 與 `tools/smoke.mjs`，自動執行 `tools/verify.mjs` 與 Playwright 雙視窗（`1280×800` / `390×844`）煙霧檢查（含 GNUbg NN 權重就緒檢查）；既有 `tests/audit-all.mjs` 因 Gate 3 既有關聯差異暫不掛入 CI。
- `2026-12-25`｜封存 `v001` 與編版 `v002`｜從已提交 `v001`（`d93892b`）封存 `history/v001.html` 並升版至 `v002`，重整 `offline.html`。

### 踩坑與解法（防重踩）
- `2026-12-25`｜殘留 `xiangqi` 字串｜舊版 `site.js`、`versions.js`、`tools/history.mjs` 仍留有 `xiangqi` 路徑、更新鉤子、檔名與封存鍵前綴（會造成 Pages 統計與下載檔名錯誤）。已全數更正為 `backgammon-master`，並固化進 `tools/verify.mjs` 靜態檢查防回歸。
- `2026-12-25`｜`offline.html` 禁止出現 `location.reload` 字樣｜`verify.mjs` 驗證離線快照不可含 `location.reload`；錯誤逃生列改用 `window.history.go(0)` 重新載入，同時相容 `file://` 與靜態驗證。
- `2026-12-25`｜`tools/history.mjs` 儲存隔離正則｜`fixedHTML()` 會將 `\blocalStorage.(getItem|setItem|removeItem)(` 替換前綴，若程式碼出現其他裸 `localStorage` 字樣（如 `.clear()`）將拒絕封存；安全包裝函式一律維持使用這三個方法名，並同步更新 P2P 腳本註解過濾正則。
- `2026-12-25`｜Toast 置中與錨定偏移切換｜先觸發置中 Toast 再觸發按鈕旁 Toast 時，`transform: translateX(-50%)` 未重置會導致偏移；已在錨定分支明確清空 `transform` 並用 CSS `@keyframes` 做出 1.8s 淡入淡出。
- `2026-12-25`｜`tests/audit-all.mjs` Gate 3 既有 Lv.5 同分｜`lite-ai.js`（`tier: 'blotPassive'`）在開局 `3-1` 上將 `24/21 24/23`、`24/21 21/20`、`8/5 6/5` 同評 `0.0275`，因排序取首項而回傳 `24/21 24/23`（L4 與 L6 GNUbg NN 均正確回傳 `8/5 6/5`，L6 為 `+0.1758`）；R2 不擅改已校準 AI 權重，已記錄於 `HANDOFF.md` 供後續處理。

## 📥 第四層：近期討論收件區（待壓縮）

- （2026-12-25 已完成 `v002` 規範升級、UI 打磨與 `v001` 封存）
- `2026-12-26`｜`v004` 修復 `v003` 誤移 `#language` 回歸｜`v003` 曾把 `#language` 移入 `#helpDialog`，導致違反 `TWO-PLAYER-GAME-SPEC.md` 頂部列規範；已移回 `.top-controls` 並在手機端限寬支援 `390×844` 零溢出。
- `2026-12-26`｜`v004` CSS 踩坑｜`@media (min-width: 901px)` 若寫在 `.move-log` 基礎規則之前會被 `max-height: 260px` 覆蓋；且 `.board-stage { flex: 1 1 0; min-height: 0; }` 若放在全域會讓手機直向棋盤高度塌陷為 `0`、導致操作列直接蓋過棋盤。務必將兩者都放在基礎規則之後的桌機 `@media (min-width: 901px)` 內，並用實機／無頭截圖複核。
- `2026-12-27`｜`v005` 象棋式滿高左欄棋盤＋全控右欄｜移除 `.board-col`，左欄 `<section class="board-stage">` 只放棋盤 SVG，右欄 `.side-col` 集中所有控制列（含 `#moveLogToggle`、`#playAgainBtn`、`#shareResultBtn`）；桌機 `1280×800` 棋盤達 `935×742`（+41%）、`1440×900` 達 `1056×838`（+34%）、`1920×1080` 達 `1336×1060`；手機用 `.side-col { display: contents; }`＋`order` 維持操作順序。`.topbar` 內 `#levelSelect` 設 `flex-grow: 1.14` 並略縮內距，避免 `1280×800` 下 `Lv.6 特級大師` 被原生箭頭裁切。
