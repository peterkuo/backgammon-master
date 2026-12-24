// Backgammon Classic Openings, Famous Games & Tactical Study Library (MIT License)
(function (root) {
  'use strict';

  const CLASSICS = [
    // === Standard Opening Replies (All key opening rolls) ===
    {
      id: 'open-31',
      category: 'opening',
      title: { en: 'Opening 3-1: The Golden 5-Point', 'zh-TW': '開局 3-1：搶佔黃金 5 點', 'zh-CN': '开局 3-1：抢占黄金 5 点' },
      desc: { en: 'The strongest non-double opening roll — immediately secure your 5-point.', 'zh-TW': '最強非雙骰開局，直接封鎖己方內盤 5 點。', 'zh-CN': '最强非双骰开局，直接封锁己方内盘 5 点。' },
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:31:0:0:0:0:10',
      moves: [
        { side: 1, dice: [3, 1], move: '8/5 6/5', note: { en: '8/5 6/5 makes the coveted 5-point — the cornerstone of a prime.', 'zh-TW': '8/5 6/5 直接做成最關鍵的 5 點，築牆與進攻雙贏。', 'zh-CN': '8/5 6/5 直接做成最关键的 5 点，筑墙与进攻双赢。' } },
        { side: -1, dice: [6, 5], move: '24/18 18/13', note: { en: 'Opponent escapes a back checker all the way to the midpoint (Lover’s Leap).', 'zh-TW': '對手擲出 6-5 飛躍脫逃，將後排單子一路逃至中點。', 'zh-CN': '对手掷出 6-5 飞跃脱逃，将后排单子一路逃至中点。' } },
        { side: 1, dice: [6, 1], move: '13/7 8/7', note: { en: 'Make the bar point (7-pt) to build a 3-point block.', 'zh-TW': '再做 7 點（中欄點），形成連貫封鎖線。', 'zh-CN': '再做 7 点（中栏点），形成连贯封锁线。' } }
      ]
    },
    {
      id: 'open-42',
      category: 'opening',
      title: { en: 'Opening 4-2: Securing the 4-Point', 'zh-TW': '開局 4-2：穩固內盤 4 點', 'zh-CN': '开局 4-2：稳固内盘 4 点' },
      desc: { en: 'Make your 4-point cleanly without leaving any blot.', 'zh-TW': '零破綻做成內盤 4 點，奠定主場火力。', 'zh-CN': '零破绽做成内盘 4 点，奠定主场火力。' },
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:42:0:0:0:0:10',
      moves: [
        { side: 1, dice: [4, 2], move: '8/4 6/4', note: { en: '8/4 6/4 secures a strong inner-board point immediately.', 'zh-TW': '8/4 6/4 穩健拿下內盤 4 點。', 'zh-CN': '8/4 6/4 稳健拿下内盘 4 点。' } },
        { side: -1, dice: [5, 3], move: '8/3 6/3', note: { en: 'Black answers by making the 3-point.', 'zh-TW': '黑方回應做成 3 點，雙方互築內盤。', 'zh-CN': '黑方回应做成 3 点，双方互筑内盘。' } }
      ]
    },
    {
      id: 'open-61',
      category: 'opening',
      title: { en: 'Opening 6-1: The Bar Point', 'zh-TW': '開局 6-1：築起中欄 7 點', 'zh-CN': '开局 6-1：筑起中栏 7 点' },
      desc: { en: '13/7 8/7 locks down the bar point and starts a prime.', 'zh-TW': '13/7 8/7 拿下 7 點中欄，壓制對手後子脫逃。', 'zh-CN': '13/7 8/7 拿下 7 点中栏，压制对手后子脱逃。' },
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:61:0:0:0:0:10',
      moves: [
        { side: 1, dice: [6, 1], move: '13/7 8/7', note: { en: 'Locking the bar point restricts opponent 6s right away.', 'zh-TW': '封住 7 點立刻壓縮對手擲出 6 的脫逃路線。', 'zh-CN': '封住 7 点立刻压缩对手掷出 6 的脱逃路线。' } },
        { side: -1, dice: [6, 4], move: '24/20 20/14', note: { en: 'Running one back checker via 20-pt past White’s new bar point!', 'zh-TW': '因白方已封住 7 點（黑方 18 點），黑方改走 24/20 20/14 繞過高牆脫逃！', 'zh-CN': '因白方已封住 7 点（黑方 18 点），黑方改走 24/20 20/14 绕过高墙脱逃！' } }
      ]
    },
    {
      id: 'open-65',
      category: 'opening',
      title: { en: 'Opening 6-5: Lover’s Leap', 'zh-TW': '開局 6-5：飛躍脫逃', 'zh-CN': '开局 6-5：飞跃脱逃' },
      desc: { en: 'Escape a back checker safely to your midpoint in one turn.', 'zh-TW': '一手將後排棋子安全跳至 13 點安全島。', 'zh-CN': '一手将后排棋子安全跳至 13 点安全岛。' },
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:65:0:0:0:0:10',
      moves: [
        { side: 1, dice: [6, 5], move: '24/18 18/13', note: { en: '24/13 saves 11 pips and eliminates half your back-game risk.', 'zh-TW': '24/13 直接省下脫逃壓力並維持零單子。', 'zh-CN': '24/13 直接省下脱逃压力并维持零单子。' } },
        { side: -1, dice: [3, 1], move: '8/5 6/5', note: { en: 'Black replies with the 5-point.', 'zh-TW': '黑方搶下 5 點抗衡。', 'zh-CN': '黑方抢下 5 点抗衡。' } }
      ]
    },
    {
      id: 'open-53',
      category: 'opening',
      title: { en: 'Opening 5-3: The 3-Point', 'zh-TW': '開局 5-3：內盤 3 點', 'zh-CN': '开局 5-3：内盘 3 点' },
      desc: { en: '8/3 6/3 builds home-board strength cleanly.', 'zh-TW': '8/3 6/3 乾淨做成內盤 3 點。', 'zh-CN': '8/3 6/3 干净做成内盘 3 点。' },
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:53:0:0:0:0:10',
      moves: [
        { side: 1, dice: [5, 3], move: '8/3 6/3', note: { en: 'Solidly makes the 3-point without leaving any shot.', 'zh-TW': '穩紮穩打先做 3 點，不留任何可打單子。', 'zh-CN': '稳扎稳打先做 3 点，不留任何可打单子。' } }
      ]
    },
    {
      id: 'open-64',
      category: 'opening',
      title: { en: 'Opening 6-4: Split or Make the 2-Point', 'zh-TW': '開局 6-4：拆後排與積極爭點', 'zh-CN': '开局 6-4：拆后排与积极争点' },
      desc: { en: 'Modern neural-net preference: 24/18 13/9 or 8/2 6/2.', 'zh-TW': '現代引擎主流：24/18 13/9 搶位或 8/2 6/2 穩守。', 'zh-CN': '现代引擎主流：24/18 13/9 抢位或 8/2 6/2 稳守。' },
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:64:0:0:0:0:10',
      moves: [
        { side: 1, dice: [6, 4], move: '24/18 13/9', note: { en: 'Splitting to the bar-point while bringing a builder to the 9-point.', 'zh-TW': '後子拆到 18 點爭奪對手欄點，同時拉一顆建築子到 9 點。', 'zh-CN': '后子拆到 18 点争夺对手栏点，同时拉一颗建筑子到 9 点。' } }
      ]
    },
    {
      id: 'open-43',
      category: 'opening',
      title: { en: 'Opening 4-3: Double Builders', 'zh-TW': '開局 4-3：雙建築子佈局', 'zh-CN': '开局 4-3：双建筑子布局' },
      desc: { en: '13/9 13/10 (or 24/20 13/10) creates flexible builders for the 5- and 4-points.', 'zh-TW': '拉下雙建築子或拆後排，為下回合搶佔 5 點與 4 點做準備。', 'zh-CN': '拉下双建筑子或拆后排，为下回合抢占 5 点与 4 点做准备。' },
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:43:0:0:0:0:10',
      moves: [
        { side: 1, dice: [4, 3], move: '24/20 13/10', note: { en: 'Splits for the golden 20-point anchor while adding an outer builder.', 'zh-TW': '佔據 20 點爭奪高級錨點，同時佈置 10 點建築子。', 'zh-CN': '占据 20 点争夺高级锚点，同时布置 10 点建筑子。' } }
      ]
    },
    {
      id: 'open-52',
      category: 'opening',
      title: { en: 'Opening 5-2: Split and Build', 'zh-TW': '開局 5-2：拆後排兼拉子', 'zh-CN': '开局 5-2：拆后排兼拉子' },
      desc: { en: '24/22 13/8 balances anchor potential and middle-board firepower.', 'zh-TW': '24/22 13/8 兼顧前推錨點與中盤火力。', 'zh-CN': '24/22 13/8 兼顾前推锚点与中盘火力。' },
      xgid: 'XGID=-b----E-C---eE---c-e----B-:0:0:1:52:0:0:0:0:10',
      moves: [
        { side: 1, dice: [5, 2], move: '13/8 24/22', note: { en: 'Avoids leaving a direct shot on the 11-point while preparing to anchor.', 'zh-TW': '安全強化 8 點，同時微調後子尋求 22 點錨點。', 'zh-CN': '安全强化 8 点，同时微调后子寻求 22 点锚点。' } }
      ]
    },
    // === Tactical & Strategic Puzzles ===
    {
      id: 'tactic-prime',
      category: 'tactic',
      title: { en: 'Building the 6-Point Prime', 'zh-TW': '戰術題：封死六連牆（Prime）', 'zh-CN': '战术题：封死六连墙（Prime）' },
      desc: { en: 'Lock in a full 6-point prime to completely trap the opponent’s back checkers.', 'zh-TW': '把握關鍵點數完成六連牆，讓對手後排棋子動彈不得。', 'zh-CN': '把握关键点数完成六连墙，让对手后排棋子动弹不得。' },
      xgid: 'XGID=-b--BBB-BB-Ce----c-e----B-:0:0:1:42:0:0:0:0:10',
      moves: [
        { side: 1, dice: [4, 2], move: '11/7 9/7', note: { en: 'Completing the 7-point closes a 5-point wall right in front of Black’s back checkers!', 'zh-TW': '11/7 9/7 補齊 7 點，築起緊貼對手的連環高牆！', 'zh-CN': '11/7 9/7 补齐 7 点，筑起紧贴对手的连环高墙！' } }
      ]
    },
    {
      id: 'tactic-blitz',
      category: 'tactic',
      title: { en: 'Blitz Attack: Hit and Cover', 'zh-TW': '戰術題：閃擊戰（吃子封點）', 'zh-CN': '战术题：闪击战（吃子封点）' },
      desc: { en: 'Punish opponent’s loose blots in your home board with a tempo-crushing hit.', 'zh-TW': '對手內盤露單子，果斷吃子進 Bar 並封鎖主場。', 'zh-CN': '对手内盘露单子，果断吃子进 Bar 并封锁主场。' },
      xgid: 'XGID=-b-aBBE-C---dC---c-e------:0:0:1:53:0:0:0:0:10',
      moves: [
        { side: 1, dice: [5, 3], move: '8/3* 6/3', note: { en: 'Hitting on the 3-point and covering immediately puts Black on the bar against a 4-point board.', 'zh-TW': '8/3* 6/3 吃子兼封死 3 點，將黑子送進 Bar 面對四點主場！', 'zh-CN': '8/3* 6/3 吃子兼封死 3 点，将黑子送进 Bar 面对四点主场！' } }
      ]
    },
    {
      id: 'tactic-bar-entry',
      category: 'tactic',
      title: { en: 'Escaping from the Bar & Anchor', 'zh-TW': '戰術題：從 Bar 進場反擊', 'zh-CN': '战术题：从 Bar 进场反击' },
      desc: { en: 'Mandatory bar entry first, then fight back for key territory.', 'zh-TW': '必須優先從 Bar 進場，再趁勢反擊或搶佔要點。', 'zh-CN': '必须优先从 Bar 进场，再趁势反击或抢占要点。' },
      xgid: 'XGID=---B-C-C--D-c----c-b-b-a-A:0:0:1:52:0:0:0:0:10',
      moves: [
        { side: 1, dice: [5, 2], move: 'bar/20 20/18', note: { en: 'Enter cleanly on 20 and step out to 18 (or hit if exposed).', 'zh-TW': '優先由 Bar 進入 20 點再前推進攻或穩守。', 'zh-CN': '优先由 Bar 进入 20 点再前推进攻或稳守。' } }
      ]
    },
    // === Endgame & Bear-off Classics ===
    {
      id: 'endgame-safe-bearoff',
      category: 'endgame',
      title: { en: 'Bear-off Under Contact: Safety First', 'zh-TW': '殘局題：帶接觸安全收子', 'zh-CN': '残局题：带接触安全收子' },
      desc: { en: 'When an opponent sits on your 1-point anchor, avoid leaving a shot at all costs.', 'zh-TW': '對手仍潛伏在己方內盤 1 點時，安全無破綻遠比貪收一子重要。', 'zh-CN': '对手仍潜伏在己方内盘 1 点时，安全无破绽远比贪收一子重要。' },
      xgid: 'XGID=-b-BBBC-----------------b-:0:0:1:65:0:0:0:0:10',
      moves: [
        { side: 1, dice: [6, 5], move: '6/off 5/off', note: { en: 'Bearing off cleanly from 6 and 5 leaves even numbers with zero shots.', 'zh-TW': '6/off 5/off 乾淨收兩子且盤面完全不留單子破綻。', 'zh-CN': '6/off 5/off 干净收两子且盘面完全不留单子破绽。' } }
      ]
    },
    {
      id: 'endgame-race-finish',
      category: 'endgame',
      title: { en: 'Pure Bear-off Race: Maximizing Crossover', 'zh-TW': '殘局題：純競速精確收子', 'zh-CN': '残局题：纯竞速精确收子' },
      desc: { en: 'In a tight pure bear-off race, clear high points smoothly to minimize wasted pips.', 'zh-TW': '勢均力敵的純收子競速，優先清空高點並避免浪費點數。', 'zh-CN': '势均力敌的纯收子竞速，优先清空高点并避免浪费点数。' },
      xgid: 'XGID=--BBBC--------------ccbb--:0:0:1:43:0:0:0:0:10',
      moves: [
        { side: 1, dice: [4, 3], move: '4/off 3/off', note: { en: 'Exact Bear-off DP confirms taking 2 checkers off immediately gives the highest win rate.', 'zh-TW': '精確 Bear-off 動態規劃確認直接收兩子勝率最高。', 'zh-CN': '精确 Bear-off 动态规划确认直接收两子胜率最高。' } }
      ]
    },
    {
      id: 'endgame-gammon-save',
      category: 'endgame',
      title: { en: 'Saving the Gammon', 'zh-TW': '殘局題：搶救雙勝（Gammon）', 'zh-CN': '残局题：抢救双胜（Gammon）' },
      desc: { en: 'Get your last checker home and bear off one checker to cut the loss from 2x to 1x.', 'zh-TW': '即使必敗，只要搶先收掉一子就能避免雙倍失分！', 'zh-CN': '即使必败，只要抢先收掉一子就能避免双倍失分！' },
      xgid: 'XGID=-BCCCBB-------------bb----:0:0:1:66:0:0:0:0:10',
      moves: [
        { side: 1, dice: [6, 6], move: '6/off(2) 5/off(2)', note: { en: 'Double 6 bears off 4 checkers at once, instantly saving the gammon!', 'zh-TW': '雙 6 一口氣收 4 子，瞬間化解 Gammon 危機！', 'zh-CN': '双 6 一口气收 4 子，瞬间化解 Gammon 危机！' } }
      ]
    }
  ];

  if (typeof module !== 'undefined' && module.exports) module.exports = { CLASSICS };
  else root.BackgammonClassics = { CLASSICS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
