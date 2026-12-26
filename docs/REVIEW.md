# 產品評審團審查意見：`backgammon-master`

> 修繕進度：已於 v003 完成 Top 3 與關鍵 Bug 修繕
> 審閱日期：2026-12-26｜審閱模式：多觀點產品評審團（唯讀審閱，未修改任何程式碼）
> 綜合評分：**79 / 100**（🟡 75-89 堪用待打磨）｜美學 82 · 介面合理性 74 · 極簡 72 · 傳播 75 · 護城河 91
> 一句總評：底層把 GNUbg 1.00 六組神經網路與 SHA-256 公平骰做到極致，但被預設 Lv.4 自藏招牌、猜棋假按鈕、執黑格號標反與主頁雜訊拖了後腿。

---

## 1. 一句總評與五維短評

> **一句總評**：底層是把 GNU Backgammon 1.00 六組神經網路與 SHA-256 公平骰硬生生塞進 860 KB 離線檔的「引擎怪物」，表面卻敗在預設 Lv.4 自藏武功、題庫「猜棋模式」是個按了沒反應的假開關、執黑時格號還會全部標反。

| 評審維度 | 分數 | 一句話短評 |
|---|---:|---|
| 🎨 美學與質感 | **82** | 亞麻木質低彩度與三套無印風棋盤配色非常耐看，但手機版頂部控制列換行略顯擁擠，棋子與骰子也偏扁平缺少落子質感。 |
| 🖐️ 介面與操作流 | **74** | 44px 熱區與首屏高度抓得不錯，但存在「猜棋按鈕無效」、「執黑格號反轉」、「P2P 開新局不同步」等實質 Bug，且每手強制三段點擊略顯拖沓。 |
| ✂️ 80/20 極簡克制 | **72** | 全頁塞了 8 個 `<dialog>` 與 85 顆按鈕，主畫面還常駐 `#language` 與毫無存在必要的 `#evalSpeedSelect`（P95 才 26ms 卻多一個 Fast/Deep 下拉）。 |
| 🚀 病毒傳播與分享 | **75** | 具備終局分享、離線 SVG QR 與 XGID 連結，但 `#ioDialog` 的綠色主按鈕 `#nativeShareBtn` 會洗掉盤面參數，跟下方的「複製盤面連結」自相矛盾。 |
| 💎 差異化護城河 | **91** | 398 KB GNUbg 1.00 官方 NN ＋ 2-ply Expectiminimax ＋ 精確 6 格 Bear-off DP ＋ FIPS 180-4 公平骰全部單機離線可用，技術護城河極深。 |

---

## 2. 七問直擊

### 1. 賣點是什麼？
- **核心定位**：把桌機級專業雙陸棋分析軟體（GNU Backgammon）與防作弊線上對戰，壓縮成**免安裝、零上傳、秒開即玩且可單檔離線**的 Web App。
- **最受益族群**：想從休閒玩家進階的雙陸棋愛好者（靠 Lv.1–5 平滑階梯練手感，再用 Lv.6 與 `◎ 評估` 抓出失誤），以及習慣用 XGID / GNUBG Position ID 討論殘局的社群玩家。
- **當前最大盲點**：`app.js` 第 39 行把預設難度寫死為 `let aiLevel = 4`（跑純 JS 啟發式 `lite-ai.js`），而且 `#newGameDialog` 預設把 Doubling Cube 關掉（`#optCubeOff`）。使用者打開號稱「特級大師」的 App 玩完整局，竟沒碰到半點神經網路或倍立方體，等於**自己把最大賣點鎖在門外**。

### 2. 功能有達到宣稱嗎？（功能核實）
經逐條核實 `README.md`、`docs/HANDOFF.md` 與 `app.js` / `engine.js` / `ai.js` / `pvp.js`，核心規則與密碼學實作扎實，但挖出 **4 個實質半成品或邏輯漏洞**：
1. **假控件／半成品 —「猜棋模式」`#studyGuessBtn` 完全無法猜棋**：
   - `index.html` 在題庫列放了 `#studyGuessBtn`（Guess move），按下只會切換 `aria-pressed`。
   - 實際看 `app.js` 第 459 行：`legalStepsCache` 在 `mode === 'study'` 時永遠回傳 `[]`；第 629–631 行 `onPointClick` 甚至直接寫著註解 `// Allow clicking point in guess mode` 然後下一行就 `return;`！點棋盤毫無反應，屬於明顯未接完線的假按鈕。
2. **座標顯示 Bug — 執黑（`flipped = true`）時盤面格號標反**：
   - `app.js` 第 496 行寫著 `const labelNum = cur.turn === E.BLACK && !flipped ? (24 - i) : (i + 1);`。
   - 當玩家在 `#newGameDialog` 選擇執黑（`optSideBlack` 會將 `flipped = true` 把黑方內盤轉到右下角），輪到黑方行棋時，`!flipped` 為 `false`，導致右下角黑方 1–6 點被標成 `24–19`，徹底與標準雙陸棋記譜顛倒。
3. **P2P 狀態不同步漏洞 — 連線中按「新局」會各玩各的**：
   - `pvp.js` 註解預告支援 `new-game` 封包，但 `app.js` 的 `#newGameBtn`（第 1585–1597 行）並未通知 P2P 對手，`handleP2PMessage` 也未處理 `new-game`。連線狀態下按「↺ 新局 → 開始新局」只會重置本地盤面且仍留在 `mode = 'online'`，甚至用 AI 模式的 `humanSide` 去翻轉棋盤，直接造成雙方斷鏈錯亂。
4. **已知題庫失準與靜默降級風險**：
   - `HANDOFF.md` 已誠實記錄 `lite-ai.js` 在開局 `3-1` 的 Lv.5 會與三手同分錯選 `24/21 24/23`（L6 正常選 `8/5 6/5`）。
   - 若使用者剛開頁、398 KB 權重檔 `vendor/gnubg-weights.bin` 尚未載入完成就點 `◎ 評估`，`ai.js` 會靜默退回 `Lite.evaluatePosition`，畫面上完全沒有標示這份數據究竟是 GNUbg NN 算的還是輕量啟發式算的；更微妙的是在 Lv.1–5 對戰時，`◎ 評估` 顯示的是經過 `adjustForOpponent` 灌水後的「對該等級 AI 勝率」，而不是客觀 GNUbg 勝率，容易誤導習慣看標準 Equity 的棋友。
   - 另 `#importToStudyBtn`（匯入至題庫重播）若遇上單純 `XGID`（無棋步歷史 `history.length === 0`），會靜默跳進普通對戰模式而不給任何提示。

### 3. 操作方式、任務流程與介面配置合理且最佳化了嗎？
- **優點**：`board-wrap` 用 `calc((100vh - 215px) * 760 / 560)` 確保桌機 `1280×800` 整張棋盤與 `#rollBtn` 一次收進首屏；所有主要按鈕守住 `--tap-min: 44px`；`.status-bar.is-your-turn` 左緣綠線提示清晰。
- **明顯卡點與冗餘步驟**：
  1. **每回合 3～5 次點擊太繁瑣**：不支援棋子拖曳（Drag & Drop），也未提供鍵盤快捷鍵（僅有 `?` 開說明；少了 `Space` 擲骰／確認、`Z` 悔棋、`1/2` 選子）；雖然 `onPointClick` 藏了一個「連點兩下同一格自動走唯一目標」的密技，卻零引導且雙目標時失效。每走完兩顆棋子還要再移動游標／手指去按 `#confirmTurnBtn`（確認走步），節奏偏慢。
  2. **手機端上下動線被 `#moveLog` 切斷**：在 `@media (max-width: 900px)` 單欄排版下，順序是「棋盤 → `#turnControls`（擲骰/確認）→ `#evalPanel` → `#moveLog`（佔 90–150px）→ `#playBar`」。一旦打開 `◎ 評估`，下方的 `↶ 悔棋 / ↺ 新局 / ☰ 模式` 直接被頂出 `844px` 首屏外，且高頻的「悔棋」被不常用的棋譜清單隔開。
  3. **終局 CTA 斷鏈**：贏棋或輸棋時，`#turnControls` 只浮現 `#shareResultBtn`（分享），想立刻「再來一局」卻得視線移開去找 `#playBar` 的 `↺ 新局` → 再點一次彈窗的「開始新局」。

### 4. KISS 了嗎？最簡了嗎？
**距離 80/20 克制還差兩刀**：
- **頂部列太滿**：`#language` 下拉選單這種低頻偏好設定常駐在 `.top-controls`，導致手機 `390px` 寬度時頂部強制折成兩列；其實語言切換跟音效、棋盤主題一樣，收進「？」（`#helpDialog`）的 Preferences 區最合理。
- **不該出現的工程參數**：主控制列 `#playBar` 的 `#evalSpeedSelect`（`Fast` / `Deep`）只是控制 `twoPlyK` 為 `2` 或 `6`。既然實測 L6 Deep P95 延遲只有 **26.3 ms**，把「快／深」放到主畫面純粹製造選擇焦慮。
- **雙重入口與文案混淆**：`#quickShareBtn`（右上角彎箭頭）與 `☰ 模式` 裡的 `#notationBtn`（Save / Load notation）開啟的是同一個 `#ioDialog`；而打開 `#ioDialog` 後，最顯眼的藍色主按鈕寫「分享連結」（`#nativeShareBtn`），卻只分享乾淨首頁網址，下方小按鈕才寫「複製盤面連結」（`#copyShareUrlBtn`），工程師視角的「乾淨 URL vs 帶參 URL」讓一般玩家完全摸不著頭緒。

### 5. 有更好的做法嗎？
1. **盤面互動雙軌制＋自動收尾**：保留點擊走子同時加上 SVG Pointer 拖曳與「只剩唯一合法走法時短暫延遲自動提交（或單鍵 `Space` 確認）」選項；點左側倍立方塊直接觸發 `#doubleBtn`、點中央骰子可交換兩顆骰子的優先順序，能直接省掉大量點擊移動。
2. **「實戰引擎標章」＋純淨分析視圖**：在 `#statusMeta` 顯示 Pip 領先差（如 `W:142 B:156 (-14)`），並在 `#evalPanel` 明確區分「客觀 GNUbg Equity」與「Lv.4 對手調整後勝率」（或預設提供「標準客觀勝率」切換）。
3. **手機端把「棋譜紀錄」折疊或移至側欄／彈窗**：手機直式時讓 `board-wrap` → `turn-controls` → `playBar` 緊密相連，全部落入單手拇指熱區；`#moveLog` 改為可展開的單行摘要條（顯示最新一手，點開再看完整紀錄），首屏乾淨度立刻翻倍。

---

## 3. 六大評審犀利點評

- 🎨 **美學與視覺總監**：Muji 暖白紙感（`#f4f1e8`）配 Walnut/Sage/Linen 三色盤面堪稱家族資優生，零 emoji 與等寬數字極度舒服；但電腦版以外、一到手機 390px 頂部 `.top-controls` 就硬生生斷成兩排，把 `#language` 塞進設定頁才能還給頂部一條俐落天際線。
- 🖐️ **互動／流程與介面合理性審查員**：`#studyGuessBtn` 根本沒實作卻亮著燈給人按、執黑翻轉棋盤時格號 1–24 全標反、P2P 連線中開新局不會同步對手——這三個不是風格問題，是實打實會讓進階玩家皺眉的功能缺口。
- ✂️ **80/20 減法極簡師**：85 顆按鈕、8 個 `<dialog>`！把 `#language`、`#evalSpeedSelect`（Fast/Deep）全砍出主介面，終局直接把「再來一局」擺在 `#shareResultBtn` 旁邊，整個主頁會瞬間輕盈三成。
- 🚀 **病毒傳播與分享顧問**：你們做了離線 SVG QR Code 跟 `?xgid=` 深連結卻沒在 `#nativeShareBtn` 用上！有人擺好絕妙殘局點彎箭頭按最大顆的「分享連結」，結果傳出去是一個空首頁，這把分享動機浪費得太徹底。
- 😈 **魔鬼代言人**：號稱 `Backgammon Master` 搭載 GNUbg 1.00 神經網路，結果打開預設對戰的是 `lite-ai.js` Lv.4，連倍立方體都預設關閉；外行玩家玩三局都不知道自己根本沒用到神經網路，內行玩家打開看到點數標反加不能拖曳，三分鐘就回去開 GNUbg 桌面版了。
- 🎯 **領域／目標族群專家**：雙陸棋老手看重三件事：**Pip 差值、客觀 Equity、快速走子（含拖曳與自動強制手）**。底層的 Contact/Race/Crashed 網路與精確 6 格 Bear-off DP 做得極準，只要補上客觀 Equity 標示與終局變體開關，絕對有資格成為手機上最強的開源雙陸棋工具。

> **⚡ 評審團觀點衝突處**：
> **✂️ 減法極簡師** 主張砍掉首屏 `#moveLog` 與 `#evalSpeedSelect` 以保手機拇指熱區；但 **🎯 領域專家** 提醒雙陸棋復盤極度依賴逐手點選 `#moveLog` 看失誤點，建議妥協方案為「**桌機保留側欄雙列，手機縮成可點開的單行最新一手摘要列**」，兼顧專業復盤與手機首屏整潔。

---

## 4. 🏆 Top 3 最該改的高槓桿升級建議

1. **修正三大現存功能破口，並讓「特級大師」名副其實**
   - **位置與改動**：
     1. 實作 `app.js` `#studyGuessBtn`（在 `studyGuessMode` 啟用 `legalStepsCache`，讓使用者點選棋子組出步法並比對 `studyItem.moves[studyStepIdx]` 的正解與註解，或暫時隱藏該按鈕避免假控件）。
     2. 修正 `app.js` 第 496 行格號邏輯，當 `flipped === true` 且為黑方視角時正確標註 `1–24`；在 `#newGameBtn` 處理 `mode === 'online'` 送出 `new-game` 同意／重置或自動離開房間。
     3. 將預設 `aiLevel` 調至 **Lv.6（或至少在頂部清楚標示 `Lv.6 GNUbg NN` 為主打推薦）**，並在 `#evalPanel` 標註當前為 `GNUbg 1.00 NN` 還是輕量備援。
   - **爽度**：消滅致命破綻，讓初次打開 App 的玩家第一手就體驗到真正的神經網路威力。

2. **主頁瘦身 2 刀：移走 `#language` 與 `#evalSpeedSelect`，手機摺疊 `#moveLog`**
   - **位置與改動**：
     1. 把頂部列 `.top-controls` 的 `#language` 移入 `#helpDialog` 的 `.prefs-box`（與音效、棋盤主題同組），讓手機 `390px` 頂部列維持單行不換行。
     2. 移除 `#playBar` 裡的 `#evalSpeedSelect`（預設直接跑 P95 僅 26ms 的 Deep 2-ply），讓 `◎ 評估` 成為乾淨的單鍵切換；手機寬度 `≤ 900px` 時將 `#moveLog` 改為緊湊單行展開條，把 `↶ 悔棋 │ ↷ 前進 │ ⇅ 換手` 拉回拇指熱區。
   - **爽度**：主畫面認知負擔大減，手機單手操作不必再捲動找悔棋。

3. **對齊分享語意與終局流：讓 `#nativeShareBtn` 真正分享盤面／戰績**
   - **位置與改動**：
     1. 在 `#ioDialog` 裡明確區分文案與行為：若盤面非開局預設，主按鈕 `#nativeShareBtn` 直接帶入 `buildShareUrl()`（含 `?xgid=` 或 `?room=`），文案改為具體動詞「分享目前盤面（含連結）」；並在終局 `#turnControls` 的 `#shareResultBtn` 旁新增 `#playAgainBtn`（「再來一局」），且分享文字帶出動態結果（例如：`我在 Backgammon Master 擊敗 Lv.6 特級大師（Gammon 2×）！`）。
   - **爽度**：分享出去的連結點開就能直接看同一局殘局或開戰，傳播完成度與爽感倍增。

---

## 5. 💎 最值得保留、千萬別改壞的原亮點

- **純前端零依賴的 GNUbg 1.00 神經網路管線與 Exact Bear-off DP**：398 KB 浮點二進位權重加上完整 6 組網路（Contact / Race / Crashed + 3 Pruning）與 `CalculateContactInputs` 原版特徵對齊，並封裝進單檔 `offline.html` 零網路離線運行，這在 Web 端是極罕見的工藝級實作。
- **純 JS FIPS 180-4 SHA-256 Commit-Reveal 防作弊公平骰（`pvp.js`）**：用 Rejection Sampling（`< 252`）消除模數偏差，連 `file://` 環境都能同步執行密碼學承諾驗證，搭配 `#fairnessBtn` 稽核紀錄對話框與觀戰端零洩密隔離，架構極其嚴謹。
- **高標準的防禦性工程與視覺無印氣質**：帶 `schemaVersion: 1` 的 `try/catch` 存檔校驗、`#errorFallback` 逃生列、WCAG AA 對比度檢驗、18 語系支援與三個耐看的低彩度木質／鼠尾草主題，千萬別被過度花俏的特效破壞。

---

## 6. 📋 給開發窗口的討論起手式（精準改版指令）

> **給 `backgammon-master` 開發窗口的 Next Sprint（v003）優化提案：**
> 本案核心引擎（GNUbg 1.00 NN + Exact Bear-off DP + SHA-256 公平骰）與 Muji 視覺打底都屬精品水準，建議本輪聚焦**修復實測 Bug 與執行主頁 80/20 減法**，不重寫底層演算：
> 1. **修 Bug（P0）**：補完 `app.js` `#studyGuessBtn` 猜棋驗證流程（或暫時隱藏該鈕）；修正 `renderBoard()` 當 `flipped === true` 時的黑方格號標記；補齊 P2P `online` 模式下按 `#newGameBtn` 的同步／防錯與匯入單純 XGID 至題庫的防呆提示。
> 2. **凸顯招牌（P1）**：討論是否將預設 `aiLevel` 調升為 Lv.6（或在 `#levelSelect` 清楚標記「推薦・GNUbg NN」），並在 `#evalPanel` 加上 Pip 差值與客觀／調整後勝率說明。
> 3. **主頁瘦身與 R053 對齊（P1）**：將 `#language` 收進 `#helpDialog` 偏好設定、移除 `#playBar` 的 `#evalSpeedSelect`（預設 Deep 僅 26ms）、手機版收合 `#moveLog` 讓操作列回拇指熱區；修正 `#nativeShareBtn` 帶上 `?xgid=` 盤面參數，終局 `#turnControls` 並列「分享戰績」與「再來一局」。
> 請窗口與產品負責人確認上述 3 項優先序後，先在 `docs/HANDOFF.md` 拍板規格再動工。
