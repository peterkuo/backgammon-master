// Backgammon Master AI Wrapper (GNU GPL-3.0-or-later)
// L1-L5: inherits calibrated instant BackgammonLiteAI (synced from ../backgammon/ai.js)
// L6 (Grandmaster) & ◎ Evaluate: runs GNU Backgammon 1.00 Neural Networks (Contact/Race/Crashed + Pruning)
// with 2-ply 21-roll Expectiminimax & Exact 6-point Bear-off DP.
(function (root) {
  'use strict';

  const E = (typeof module !== 'undefined' && module.exports)
    ? require('./engine.js')
    : root.BackgammonEngine;

  const Lite = (typeof module !== 'undefined' && module.exports)
    ? require('./lite-ai.js')
    : root.BackgammonLiteAI;

  const NN = (typeof module !== 'undefined' && module.exports)
    ? require('./vendor/gnubg-nn.js')
    : root.GnuBGNN;

  const ALL_21 = E.ALL_21_ROLLS;

  // Trigger background load of GNUbg weights in browser; sync load in Node
  if (typeof module !== 'undefined' && module.exports) {
    NN.loadSyncNode();
  } else if (NN && typeof NN.ensureLoaded === 'function') {
    NN.ensureLoaded().catch(() => {});
  }

  function evalAfterMyMove1PlyNN(boardAfter, mySide, usePruning) {
    const oppEv = NN.evaluateBoard(boardAfter, -mySide, usePruning);
    if (!oppEv) return Lite.evalBoardAfterMyMove1Ply(boardAfter, mySide);
    return {
      win: 1 - oppEv.win,
      winG: oppEv.loseG,
      winBG: oppEv.loseBG,
      loseG: oppEv.winG,
      loseBG: oppEv.winBG,
      equity: -oppEv.equity,
      exactBearoff: !!oppEv.exactBearoff,
      nnClass: oppEv.nnClass
    };
  }

  // 2-ply Expectiminimax using GNU Backgammon 1.00 Neural Networks (pruning net + full net)
  function evalAfterMyMove2PlyNN(boardAfter, mySide) {
    const winCheck = E.checkWinner(boardAfter);
    if (winCheck) return evalAfterMyMove1PlyNN(boardAfter, mySide, false);
    if (E.allInHomeBoard(boardAfter, E.WHITE) && E.allInHomeBoard(boardAfter, E.BLACK)) {
      return evalAfterMyMove1PlyNN(boardAfter, mySide, false);
    }

    const opp = -mySide;
    let sumWin = 0, sumWG = 0, sumWBG = 0, sumLG = 0, sumLBG = 0, sumEq = 0;

    for (let r = 0; r < 21; r++) {
      const [d1, d2, w] = ALL_21[r];
      const oppTurns = E.generateLegalTurns(boardAfter, opp, [d1, d2]);
      let bestOpp = null;
      let bestEq = -Infinity;

      if (oppTurns.length <= 4) {
        for (let i = 0; i < oppTurns.length; i++) {
          const ev = evalAfterMyMove1PlyNN(oppTurns[i].board, opp, false);
          if (ev.equity > bestEq) { bestEq = ev.equity; bestOpp = ev; }
        }
      } else {
        // GNUbg Move Filter: score all replies with fast 16-hidden pruning net, then exact-eval top 3 with 128-hidden full net
        const pruned = new Array(oppTurns.length);
        for (let i = 0; i < oppTurns.length; i++) {
          pruned[i] = { idx: i, eq: evalAfterMyMove1PlyNN(oppTurns[i].board, opp, true).equity };
        }
        pruned.sort((a, b) => b.eq - a.eq);
        const topN = Math.min(3, pruned.length);
        for (let i = 0; i < topN; i++) {
          const ev = evalAfterMyMove1PlyNN(oppTurns[pruned[i].idx].board, opp, false);
          if (ev.equity > bestEq) { bestEq = ev.equity; bestOpp = ev; }
        }
      }

      sumWin += (1 - bestOpp.win) * w;
      sumWG += bestOpp.loseG * w;
      sumWBG += bestOpp.loseBG * w;
      sumLG += bestOpp.winG * w;
      sumLBG += bestOpp.winBG * w;
      sumEq += (-bestOpp.equity) * w;
    }

    return {
      win: sumWin / 36,
      winG: sumWG / 36,
      winBG: sumWBG / 36,
      loseG: sumLG / 36,
      loseBG: sumLBG / 36,
      equity: sumEq / 36
    };
  }

  function evaluateTurns(state, level, opts) {
    const o = opts || {};
    const lvl = level >= 1 && level <= 6 ? level : 6;
    if (lvl < 6 || !NN.isReady()) {
      return Lite.evaluateTurns(state, lvl, o);
    }

    const oppLevel = o.opponentLevel || 6;
    const startBoard = state.turnStartBoard || state;
    const side = state.turn;
    const dice = state.dice;
    if (!dice) return [];

    const turns = E.generateLegalTurns(startBoard, side, dice);
    if (turns.length === 0) return [];

    // 1-ply full GNUbg neural net evaluation on all legal turns
    const scored = turns.map(t => ({
      turn: t,
      notation: E.formatStepsNotation(t.steps, side),
      ev: evalAfterMyMove1PlyNN(t.board, side, false)
    }));
    scored.sort((a, b) => b.ev.equity - a.ev.equity);

    // 2-ply Expectiminimax over all 21 rolls on Top-K candidates
    const twoPlyK = o.twoPlyK != null ? o.twoPlyK : 5;
    if (twoPlyK > 0 && scored.length > 1) {
      const limit = Math.min(twoPlyK, scored.length);
      for (let i = 0; i < limit; i++) {
        scored[i].ev = evalAfterMyMove2PlyNN(scored[i].turn.board, side);
      }
      scored.sort((a, b) => b.ev.equity - a.ev.equity);
    }

    return scored.map(item => {
      const adj = Lite.adjustForOpponent(item.ev, oppLevel);
      return {
        turn: item.turn,
        steps: item.turn.steps,
        board: item.turn.board,
        notation: item.notation,
        eval: item.ev,
        win: item.ev.win,
        equity: item.ev.equity,
        displayWin: adj.displayWin,
        displayEquity: adj.displayEquity
      };
    });
  }

  function chooseMove(state, level, opts) {
    const lvl = level >= 1 && level <= 6 ? level : 6;
    if (lvl < 6 || !NN.isReady()) {
      return Lite.chooseMove(state, lvl, opts);
    }
    const list = evaluateTurns(state, 6, { twoPlyK: 5 });
    return list[0] || null;
  }

  function evaluatePosition(state, level, opts) {
    const o = opts || {};
    const oppLevel = o.opponentLevel || 6;
    if (!NN.isReady()) {
      const liteRes = Lite.evaluatePosition(state, level || 6, o);
      return { ...liteRes, engine: 'lite' };
    }
    if (state.phase === 'move' && state.dice) {
      const turns = evaluateTurns(state, 6, { opponentLevel: oppLevel, twoPlyK: o.twoPlyK != null ? o.twoPlyK : 4 });
      const top = turns[0] || null;
      return {
        bestTurn: top,
        turns: turns.slice(0, 6),
        eval: top ? top.eval : NN.evaluateBoard(state, state.turn, false),
        displayWin: top ? top.displayWin : 0.5,
        displayEquity: top ? top.displayEquity : 0,
        engine: 'gnubg'
      };
    }
    const ev = NN.evaluateBoard(state, state.turn, false);
    const adj = Lite.adjustForOpponent(ev, oppLevel);
    return { bestTurn: null, turns: [], eval: ev, displayWin: adj.displayWin, displayEquity: adj.displayEquity, engine: 'gnubg' };
  }

  function evaluateCubeDecision(state, level) {
    if (level < 6 || !NN.isReady()) return Lite.evaluateCubeDecision(state, level);
    const ev = NN.evaluateBoard(state, state.turn, false);
    return {
      shouldDouble: E.canOfferDouble(state) && ev.equity >= 0.48 && ev.equity < 1.15,
      shouldTake: ev.equity >= -0.50,
      eval: ev
    };
  }

  const api = {
    evaluateTurns,
    evaluatePosition,
    chooseMove,
    evaluateCubeDecision,
    adjustForOpponent: Lite.adjustForOpponent,
    ensureReady: () => NN.ensureLoaded(),
    isMasterReady: () => NN.isReady()
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BackgammonAI = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
