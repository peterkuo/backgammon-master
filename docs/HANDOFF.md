# 專案交接 — Backgammon Master (`backgammon-master`)

## 目標與架構
- 雙陸棋特級大師版（**`v002`**，GNU GPL-3.0-or-later），`v001` 已封存至 [`history/v001.html`](../history/v001.html)。
- L1–L5 透過 `tools/sync-ui.mjs` 單向承繼已校準輕量版 `lite-ai.js`（零冷啟動）；L6「特級大師」與「◎ 評估」全火力運行 **GNU Backgammon 1.00 官方 6 組神經網路**（`vendor/gnubg-weights.bin` 398 KB）＋ 2-ply 21 骰 Expectiminimax ＋ 6 格精確 Bear-off DP。
- 單檔離線版 `offline.html` 內嵌 gzip+Base64 官方權重，零網路離線可跑。

## 本輪（`v002`）R2 規範升級與 UI 打磨
- **四層知識庫**：[`docs/KNOWLEDGE.md`](KNOWLEDGE.md) 對齊最新 `webapp-kit` 四層結構（≤ 150 行）。
- **防禦性前端與零 CDN 飄移**：
  - `app.js` 所有 `localStorage` 讀寫包入 `try/catch` 並帶 `schemaVersion: 1`（相容舊版無欄位資料、嚴格校驗盤面陣列／欄位，損毀 JSON 安全降級不白屏）。
  - 加入全域 `window.onerror` / `unhandledrejection` 逃生列（`#errorFallback`，支援「重設設定」與 `history.go(0)` 重新載入，符合 `offline.html` 靜態規範）。
  - 日常單機、評估、打譜與 `offline.html` 零外部 CDN 依賴（僅主動點擊線上房間時才載入 PeerJS）。
- **系列一致性、R053 分享與 UI 打磨**：
  - 補齊 Open Graph（`og:type`、`og:title`、`og:description`、`og:url`）並更新 `description` 為 Backgammon Master。
  - 對齊共用 CSS Design Tokens（`--bg`、`--surface`、`--ink`、`--accent`、`--line`、`--radius`、`--tap-min: 44px`）、`:focus-visible`、主要互動觸控目標 ≥ 44×44px、WCAG AA 對比度提升（`--muted: #5f5a51`、棋盤格號 `#f8f3e8`）與 `@media (prefers-reduced-motion: reduce)`。
  - **R053 分享與微互動**：保留右上角彎箭頭 `#quickShareBtn` 開啟 `#ioDialog`（QR Code、XGID、GNUBG、房間連結，對齊 `TWO-PLAYER-GAME-SPEC.md`）；彈窗內新增主按鈕 `#nativeShareBtn`、終局 `#turnControls` 浮現 `#shareResultBtn`，皆優先呼叫 `navigator.share`、不支援則降級複製乾淨網址（含 `execCommand` 備援）＋1.8s 不擠動版面 Toast（修復置中／錨定切換偏移）；補齊 18 語系翻譯。
  - 新增 `?` 開啟說明、`Esc`／背景點擊關閉彈窗、空棋譜提示、輪到我方 `.status-bar.is-your-turn` 左緣強調線，並將動態文字全面改用 `textContent` 防 XSS；修正桌機 `1280×800` 首屏高度計算（`.board-wrap` 自適應 `100vh - 215px`），確保整張棋盤與「擲骰子」主按鍵完全落於首屏內。
- **修復舊版殘留 Bug**：
  - 更正 `site.js`（更新鉤子 `backgammonCanApplyUpdate` 與 GoatCounter 路徑 `/backgammon-master/`）、`versions.js` 下載檔名、`tools/history.mjs` 下載檔名／封存鍵前綴／P2P 註解過濾正則中的 `xiangqi` 殘留。
- **CI 與煙霧測試**：新增 `.github/workflows/verify.yml` 與 `tools/smoke.mjs`（重構 `tools/preview.mjs` 匯出 `isAllowedPreviewFile` 並加上主執行判斷），自動跑 `tools/verify.mjs` 與 Playwright 雙視窗檢查（含 GNUbg NN 就緒驗證）。

## 驗證結果
- `node --test tools/verify.mjs`：**7/7 PASS**（含新增 R2 規範與零 `xiangqi` 殘留靜態檢查）。
- 無頭 Edge CDP 實測：`1280×800` & `390×844` 0 Error、0px 溢出、主互動目標 ≥ 44px、`#rollBtn` 首屏可見、GNUbg NN 就緒、WCAG AA 對比通過（`ink/bg 12.68`、`muted/surface-2 5.60`、`btn 7.98`）、`?`/`Esc`、R053 分享與 1.8s Toast 不擠動版面、QR `<svg>` 180×180、`localStorage` 重整還原、損毀 JSON 降級、錯誤逃生列與重設、`offline.html`（`862 KB`，`file://` `v002`）與 `history/v001.html`（`845 KB`，`file://` `v001`）皆 PASS。
- `node --test tests/audit-all.mjs`：**4/5 PASS**（Gate 1 2,000 局差分、Gate 2 不變量對稱、Gate 4 12/12 突變體全殺、Gate 5 SHA-256 防作弊皆 PASS；既有未更動之 `lite-ai.js` Gate 3 在開局 `3-1` 上 Lv.5 三手同分 `0.0275`，依序回傳 `24/21 24/23` 而非 `8/5 6/5`，Lv.4 與 Lv.6 GNUbg NN 均正確回傳 `8/5 6/5`（Lv.6 `+0.1758`）。為維持既有校準不擅改 `lite-ai.js`，CI 暫不掛 `audit-all.mjs`，待後續 AI 專題處理）。

## Git / 發布狀態與下一步
- **本機 Git**：已封存 `v001`（來源 commit `d93892b45158d0282ec6b6e588dab45e2e404529`）並完成 `v002` 本機提交（`main` 分支）。
- **公開目錄 `webApps`**：依協調分工未修改，待協調者統一批次同步。
- **GitHub 遠端／Pages（`remote_pending`）**：尚無 `origin` 遠端（先前批次建倉觸發 `createRepository` 頻率上限）。待冷卻後執行以下指令即可補建倉、啟用 Pages 與推送 `v002`（無須加號）：
  ```powershell
  cd C:\projects\webApp\backgammon-master
  gh repo create peterkuo/backgammon-master --public --source=. --remote=origin --push --description "Grandmaster Backgammon Web App powered by GNU Backgammon 1.00 Neural Networks (GPL-3.0), 2-ply 21-roll Expectiminimax, XGID/GNUBG import, and SHA-256 fair online dice." --homepage "https://peterkuo.github.io/backgammon-master/"
  gh api -X POST repos/peterkuo/backgammon-master/pages -f build_type=legacy -f "source[branch]=main" -f "source[path]=/"
  cd C:\projects\webApp\webapp-kit; node tools/publish-app.mjs backgammon-master --sync
  ```
- **注意事項**：日後若從 `../backgammon` 再跑 `tools/sync-ui.mjs`，須留意保留 `v002` 新增之 R2 升級項目。

## 補推與公開上架紀錄（2026-12-26）
- **GitHub 儲存庫**：[peterkuo/backgammon-master](https://github.com/peterkuo/backgammon-master)（public，`main`）
- **正式網址 / Pages**：[https://peterkuo.github.io/backgammon-master/](https://peterkuo.github.io/backgammon-master/)（`main` / `/` 已啟用）
- **交付版本**：`v002`（程式提交 `3d1ebcd6092f5b9e4294be1fc157a59b4b99e0c0`，純交接紀錄不升版）
- **公開目錄佇列**：已投遞進 `webapp-kit` `directory-queue`，待全批補推完成後合批同步至 `webApps`。

## `v003` 評審意見修繕（2026-12-26）
依 [`docs/REVIEW.md`](REVIEW.md)（原評分 79）完成關鍵 Bug 與 Top 3 高槓桿升級：
1. **修復三大功能破口並直上 Lv.6 特級大師**：
   - 實作題庫 `#studyGuessBtn` 猜棋互動流程（`initStudyGuessState`、`handleStudyGuessClick`、`boardsMatch` 比對正解盤面、單步撤回與答對自動推進）。
   - 修正 `renderBoard()` 執黑（`flipped === true`）時格號標反 Bug，黑方內盤穩定標為 `1–6`。
   - 補齊 P2P `online` 模式按「新一局／再來一局」的 `new-game-req` / `new-game-res` 同意制同步（斷線或觀戰則安全離房切回單人）；匯入無歷史步數之 XGID 至題庫時改於 `#importStatus` 顯示明確提示。
   - 預設開局 `aiLevel` 調升為 **Lv.6（GNUbg 1.00 NN）**；`#evalPanel` 標示引擎來源（`GNUbg NN` / `Lite`）並於權重就緒時自動重算；`#statusMeta` 新增 Pip 領先差。
2. **主頁瘦身與手機首屏最佳化**：
   - 將 `#language` 移入 `#helpDialog` 偏好設定區，手機 `390px` 頂部列維持單行不換行。
   - 移除 `#playBar` 冗餘的 `#evalSpeedSelect`（固定使用 P95 僅 26ms 的 Deep 2-ply 評估）。
   - 手機端（`≤ 900px`）將 `#moveLog` 收合為可展開的單行最新一手摘要鈕 `#moveLogToggle`，把高頻操作列拉回拇指熱區。
3. **對齊分享語意與終局流**：
   - `#nativeShareBtn` 在非預設開局盤面或線上房間時帶入 `?xgid=` / `?room=` 連結，文案更新為「分享目前盤面（含連結）」。
   - 終局 `#turnControls` 在 `#shareResultBtn` 旁新增 `#playAgainBtn`（「再來一局」），分享文字動態帶出勝負、AI 等級與 WinType。
4. **驗證結果**：
   - `node tools/offline.mjs` 重建 `offline.html`（`v003`）PASS。
   - `node --test tools/verify.mjs`：**8/8 PASS**（含新增 `v003` 回歸斷言）。
   - `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs backgammon-master`：**0 error(s), 0 warn(s)**。
   - `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs backgammon-master`：**5/5 gates PASS**。

## `v004` 滿版棋盤、方向／OFF 提示、上一步高亮與頂部列語言選單回歸修復（2026-12-26）
依使用者截圖回饋與姊妹版 `backgammon` `v004` 方向同步完成（保留 `v003` `useBlackNumbers`、猜棋模式與預設 Lv.6）：
1. **滿版放大與單屏佈局（`style.css`、`index.html`、`app.js`）**：
   - 桌機（`@media (min-width: 901px)`，置於基礎規則之後避免被覆蓋）採 `height: 100dvh; overflow: hidden;`、`.layout` 放寬至 `max-width: 1800px` 與 `grid-template-columns: minmax(0, 1fr) clamp(296px, 23vw, 356px)`。
   - `.board-stage` 僅於桌機設 `flex: 1 1 0; min-height: 0;`（避免手機直向高度塌陷導致操作列蓋過棋盤）；`.board-wrap` 採 `container-type: size; flex: 1 1 0; min-height: 0;`，`#boardSvg` 以 `width: min(100cqw, calc(100cqh * var(--board-ratio, 1.2607)))` / `height: min(100cqh, calc(100cqw / var(--board-ratio, 1.2607)))` 滿版等比放大，並將木框樣式移至 `#boardSvg` 本體。
   - 無加倍骰時動態收窄左側空槽為 `viewBox="0 0 706 560"`（`--board-ratio: 1.2607`），啟用加倍骰時自動展開為 `760×560`（`--board-ratio: 1.3571`）。
   - 右欄 `.move-log` 設 `flex: 1 1 0; min-height: 120px; max-height: none;`，操作列貼底對齊。
   - 手機（`≤ 900px`）收斂左右 padding 至 `6px` 撐滿棋盤寬度（`390px` 下棋盤寬 `378px`），維持 `0px` 水平溢出與首屏完整操作列。
2. **行進方向箭頭、OFF 標示與上一步移動高亮（`app.js`）**：
   - 中央 Bar 上下端加入 `←` / `→` 方向箭頭（`opacity: 0.78`），右側收子槽空時淡顯 `OFF`。
   - 針對最近一手（或目前檢視之歷史手，排除 `setup`/`study` 避免跨模式污染）於棋盤標記起點（虛線淡金框 `#d9a441`＋空心圓點）與終點（淡金高亮＋實心圓點），收子至 `OFF` 亦淡金框標示。
3. **修復頂部列缺少語言選單（`index.html`、`style.css`、`tools/verify.mjs`）**：
   - 查明 `v003` 曾將 `#language` 移入 `#helpDialog` 偏好設定區，與 `TWO-PLAYER-GAME-SPEC.md` 頂部列規範不符。已將 `#language` 移回 `.top-controls`（`[難度選單 | 語言選單 | 分享 | ?]`）並移除 `#helpDialog` 重複節點；手機端 `.topbar`/`.top-controls` 允許換行並限寬，實測 `390×844` 維持 `44px` 觸控高度、單列對齊且 `0px` 溢出。
4. **驗證結果**：
   - `node tools/offline.mjs` 重建 `offline.html`（`v004`）PASS。
   - `node --test tools/verify.mjs`：**8/8 PASS**（已更新 `#language` 回歸斷言並補齊 `v004` 靜態檢查）。
   - `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs backgammon-master`：**0 error(s), 0 warn(s)**。
   - `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs backgammon-master`：**5/5 gates PASS**。
   - 無頭 Edge CDP 實測與截圖檢視（`0` 筆 `console.error`/`pageerror`）：
     - `1280×800`：`svg 787×624`、`moveLogH 624`、`rollBottom === playBarBottom === 790`、`0px` 溢出、`#language` 可見且 Hit-Test 通過。
     - `1440×900`：`svg 913×724`、`moveLogH 724`、`rollBottom === playBarBottom === 890`、`0px` 溢出。
     - `390×844`（含 `de`、`ar` RTL）：`svg 378×301`、`rollBottom 523`、`playBarBottom 733`（`de`/`ar` 為 `711`）、無重疊、`0px` 溢出。
     - 動態 `viewBox`：加倍骰開 `0 0 760 560`（`1.3571`）／關 `0 0 706 560`（`1.2607`）；上一步高亮實測 `31: 24/21 24/23`（虛線起點 1＋實線終點 2）。
5. **既有限制觀察／待確認**：
   - `mobile-ar-390x844` 觀察到既有 `locales.js` 阿拉伯文 `statusOpening` 等部分文案回退英文（非本次 `v004` 範圍，未更動）。
   - 姊妹版 `backgammon`（`v004`）先前 diff 中亦將 `.board-stage { flex: 1 1 0; }` 置於全域且 `@media (min-width: 901px)` 置於 `.move-log` 基礎規則之前，建議提醒該對話複核手機重疊與桌機 `.move-log` 高度問題（本次未跨專案修改）。
   - 已提交並推送 `v004` 至 GitHub `main`（Pages：[https://peterkuo.github.io/backgammon-master/](https://peterkuo.github.io/backgammon-master/)）並投遞公開目錄同步佇列。

## `v006` Wave 2 棋類 `v2`＋`R163` 原地對齊（2026-12-27，未跑舊 `sync-ui.mjs`）
- **保留大師版全部強項**：未更動 `ai.js`、`lite-ai.js`、`vendor/gnubg-nn.js`、`engine.js`、`config.js`，完整保留預設 **Lv.6（GNUbg 1.00 NN）**、`useBlackNumbers`、`#playAgainBtn`、`#moveLogToggle` 與 `GPL-3.0-or-later` 內嵌離線版。
- **對齊項目**：`#language` 收進 `#helpDialog` 頂端（同步更新 `tools/verify.mjs` 舊斷言）並將手機 `.topbar` 鎖單行 ≤52px、`#playBar` 6 欄緊湊單排 `48px` 高；新增 `R163` 護眼背景與功能區同步配色（6 組預設色票＋自訂 `<input type="color">`、深色模式棋盤微降亮度 `0.93`）；新增 `#evalBar` 細長勝率條（0px 擠移）、終局 `#reviewStrip` 覆盤找 3 大失誤＋迷你 SVG 曲線＋`backgammon-master.mistakes` 錯題本分頁、猜招 v2（暫停評估、±3% 好手同認、`?study=...&challenge=1` 不破梗分享）；進行中 `#newGameBtn` 與 `#pvpResignBtn` 3 秒二次確認（R099）；18 語系補齊。

## `v005` 象棋式滿高左欄棋盤＋全控右欄重構（2026-12-27）
依使用者與姊妹版 `backgammon` `v005` 同步通知完成（未觸動 `backgammon`、未覆寫 `v002`–`v004` 既有功能與 `LICENSE`）：
1. **架構重構（`index.html`、`style.css`）**：
   - 移除 `.board-col` 包裝：左欄 `<section class="board-stage">` **100% 只放棋盤 SVG**（`#boardWrap > #boardSvg`）。
   - 右欄 `<aside class="side-col">` 依序集中所有元件：`.topbar` → `.status-bar` → `#pvpConsentBanner` → `#turnControls`（保留 `#playAgainBtn` 與 `#shareResultBtn`）→ `#evalPanel`（維持無 `#evalSpeedSelect`）→ `#moveLogToggle`（保留手機折疊鈕）→ `#moveLog` → `#playBar` → `#setupBar` → `#studyBar`。
   - 桌機（`@media (min-width: 901px)`，置於基礎規則之後）：`100dvh` 單屏滿高、`.layout` 放寬至 `max-width: 1920px` 與 `grid-template-columns: minmax(0, 1fr) clamp(304px, 24vw, 360px)`、左欄 `container-type: size` 等比滿版放大；`.topbar` 改直排雙列並讓 `#levelSelect`（`flex-grow: 1.14`）與 `#language`（`flex: 1 1 0`）於 `1280×800` 完整顯示不裁切。
   - 手機（`@media (max-width: 900px)`）：採 `.layout { display: flex; flex-direction: column; }` ＋ `.side-col { display: contents; }` 搭配 `order` 維持「頂部列 → 狀態列 → 橫幅 → 滿寬棋盤 → 拇指區擲骰 → 評估 → 棋譜收合鈕 → 棋譜 → 操作列 → 殘局／打譜列」。
2. **排查 `#language` 選單與全域 `[hidden]`**：
   - `#language` 已於 `v004`（`bb2d55a`）移回 `.top-controls` 且無任何程式邏輯隱藏（實測 19 選項＝`auto`＋18 語系、未被遮擋、未重複出現在 `#helpDialog`）；先前截圖遺失應來自 `v003` 舊版或瀏覽器／Pages 快取。
   - 全域 `[hidden] { display: none !important; }` 已存在於 `style.css` 第 46 行，實測全數 `[hidden]` 元素 `display === 'none'`。
3. **驗證與回歸（`tools/verify.mjs` 升至 8/8）**：
   - `node tools/offline.mjs` 重建 `offline.html`（`v005`）PASS。
   - `node --test tools/verify.mjs`：**8/8 PASS**（新增 `.board-col` 移除、左欄純棋盤、右欄順序、`[hidden] { display: none !important; }`、`max-width: 1920px`、`clamp(304px, 24vw, 360px)` 與 `display: contents` 靜態斷言）。
   - `stability-lint backgammon-master`：**0 error(s), 0 warn(s)**。
   - `stability-smoke backgammon-master`：**5/5 gates PASS**。
   - 無頭 Edge CDP 實測＋截圖視覺複核（`0` 筆 `console.error`/`pageerror`/HTTP≥400、`hiddenFail: []`、`hitFails: []`、`tapSmall: []`、`nnReady: true`）：
     - `1280×800`（含 `zh-TW`、`de`、`ar` RTL、評估面板、題庫模式）：棋盤 **`935×742`**（較 `v004` `787×624` 面積 **+41%**），`Lv.6 特級大師` 與 `繁體中文` 皆完整不裁切，`playBarBottom: 790`，`overflowX: 0`。
     - `1440×900`：棋盤 **`1056×838`**（較 `v004` `913×724` 面積 **+34%**），`playBarBottom: 890`，`overflowX: 0`。
     - `1920×1080`：棋盤 **`1336×1060`**（滿高），`playBarBottom: 1070`，`overflowX: 0`。
     - `390×844`（`zh-TW`、`de`、`ar` RTL）：棋盤 `378×301`，`rollRect` 位於 `479–523`（`de`/`ar` `457–501`），`playBarBottom: 731`（`de`/`ar` `709`），`overflowX: 0`。
   - **交付狀態**：已提交並推送 `v005` 至 GitHub `main`（Pages：[https://peterkuo.github.io/backgammon-master/](https://peterkuo.github.io/backgammon-master/)）並投遞公開目錄同步佇列；既有 `ar` 部分文案回退英文維持現狀未更動。

## v007 回歸檢查

切桌時撤銷單人 AI，防止舊局干預新局。R252 檢查局面與控制權，保留正常單人回合。
