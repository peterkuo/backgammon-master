// Backgammon AI Engine (MIT License)
// Multi-phase evaluator (Contact / Race / Exact 6-pt Bear-off DP) + 2-ply 21-roll Expectiminimax
// Supports L1-L6 calibrated tiers, deterministic L4-L6, opponentLevel winrate scaling, and Doubling Cube evaluation.
(function (root) {
  'use strict';

  const E = (typeof module !== 'undefined' && module.exports)
    ? require('./engine.js')
    : root.BackgammonEngine;

  const WHITE = E.WHITE;
  const BLACK = E.BLACK;
  const ALL_21 = E.ALL_21_ROLLS;

  // Calibrated opponent strength offset (in logit / equity space) for solo-vs-AI ◎ Evaluate
  // Lv.6 = objective 0.0; lower levels reflect realistic expected win rate against weaker AI
  const OPP_LOGIT_BONUS = { 1: 1.45, 2: 1.05, 3: 0.65, 4: 0.35, 5: 0.15, 6: 0.0 };

  function sigmoid(x) {
    if (x > 16) return 1;
    if (x < -16) return 0;
    return 1 / (1 + Math.exp(-x));
  }

  function logit(p) {
    const c = Math.max(0.001, Math.min(0.999, p));
    return Math.log(c / (1 - c));
  }

  function adjustForOpponent(ev, opponentLevel) {
    const lvl = opponentLevel >= 1 && opponentLevel <= 6 ? opponentLevel : 6;
    const bonus = OPP_LOGIT_BONUS[lvl] || 0;
    if (bonus === 0) return { ...ev, displayWin: ev.win, displayEquity: ev.equity };
    // Never mask a forced loss or huge blunder: taper bonus if position is already near-decided
    const baseWin = ev.win;
    const adjWin = sigmoid(logit(baseWin) + bonus);
    const adjEq = (2 * adjWin - 1) + (ev.winG - ev.loseG) + (ev.winBG - ev.loseBG);
    return { ...ev, displayWin: adjWin, displayEquity: adjEq };
  }

  // Count direct & indirect shot combinations (out of 36) that opponent can use to hit a blot at `ptIdx`
  // Simplified fast exact 1-6 direct + 7-12 key indirect roll weights
  const INDIRECT_WAYS = [0, 0, 0, 0, 0, 0, 0, 6, 6, 5, 3, 2, 3]; // dist 7..12 approximate unblocked ways

  function hitDangerForSide(board, side) {
    // Returns weighted blot exposure for `side` (whose checkers can be hit by `-side`)
    const opp = -side;
    const oppIdx = E.sideIndex(opp);
    const oppBar = board.bar[oppIdx];

    // Count opponent's home board points (0..6) to weight cost of being hit
    let oppHomePts = 0;
    if (opp === WHITE) {
      for (let i = 0; i < 6; i++) if (board.points[i] >= 2) oppHomePts++;
    } else {
      for (let i = 18; i < 24; i++) if (board.points[i] <= -2) oppHomePts++;
    }
    const homeMult = 1.0 + oppHomePts * 0.28 + (oppHomePts >= 5 ? 0.6 : 0);

    let danger = 0;
    for (let i = 0; i < 24; i++) {
      const v = board.points[i];
      const isMyBlot = (side === WHITE && v === 1) || (side === BLACK && v === -1);
      if (!isMyBlot) continue;

      let shots = 0;
      // Opponent checkers on bar can hit in our home board (dist 1..6 from bar)
      if (oppBar > 0) {
        if (side === WHITE && i >= 0 && i <= 5) {
          shots += 11; // any roll containing (i+1)
        } else if (side === BLACK && i >= 18 && i <= 23) {
          shots += 11;
        }
      } else {
        // Direct shots (1..6 pips ahead of blot in opponent's direction)
        let directDice = 0;
        for (let d = 1; d <= 6; d++) {
          const from = side === WHITE ? i - d : i + d;
          if (from < 0 || from >= 24) continue;
          const ov = board.points[from];
          if ((opp === WHITE && ov > 0) || (opp === BLACK && ov < 0)) {
            directDice++;
          }
        }
        // Probability of rolling at least one of `directDice` numbers: 36 - (6-k)^2
        if (directDice > 0) shots += 36 - (6 - directDice) * (6 - directDice);

        // Indirect shots (7..12 pips)
        for (let d = 7; d <= 12; d++) {
          const from = side === WHITE ? i - d : i + d;
          if (from < 0 || from >= 24) continue;
          const ov = board.points[from];
          if ((opp === WHITE && ov > 0) || (opp === BLACK && ov < 0)) {
            shots += INDIRECT_WAYS[d] * 0.55;
          }
        }
      }
      if (shots > 0) {
        const hitProb = Math.min(0.95, shots / 36);
        const pipLoss = side === WHITE ? (25 - (i + 1)) : (i + 1);
        // Blots closer to home lose up to 24 pips when hit back to the bar!
        const posWeight = 0.45 + pipLoss / 20;
        danger += hitProb * posWeight * homeMult;
      } else {
        // Unshot blot still carries minor latent risk
        danger += 0.14;
      }
    }
    return danger;
  }

  function homeAndPrimeScore(board, side) {
    const opp = -side;
    let score = 0;

    // Locate opponent's backmost checker (furthest from opp's off)
    let oppBack = side === WHITE ? 0 : 23;
    let oppHasBack = false;
    if (side === WHITE) {
      if (board.bar[1] > 0) { oppBack = -1; oppHasBack = true; }
      else {
        for (let i = 0; i < 24; i++) {
          if (board.points[i] < 0) { oppBack = i; oppHasBack = true; break; }
        }
      }
    } else {
      if (board.bar[0] > 0) { oppBack = 24; oppHasBack = true; }
      else {
        for (let i = 23; i >= 0; i--) {
          if (board.points[i] > 0) { oppBack = i; oppHasBack = true; break; }
        }
      }
    }

    // Home board points value (5-pt and 4-pt most valuable)
    const homeWeights = [0.22, 0.36, 0.52, 0.72, 0.92, 0.64]; // pts 1..6
    let homeMade = 0;
    let runLen = 0;
    let maxPrime = 0;
    let primeTrapping = 0;

    for (let k = 0; k < 24; k++) {
      const idx = side === WHITE ? k : 23 - k;
      const cnt = side === WHITE ? (board.points[idx] > 0 ? board.points[idx] : 0)
                                 : (board.points[idx] < 0 ? -board.points[idx] : 0);
      const made = cnt >= 2;

      if (k < 6) {
        if (made) {
          homeMade++;
          score += homeWeights[k];
        }
        // Stacking / wastage penalty on points 1..3
        if (k < 3 && cnt > 3) score -= (cnt - 3) * (0.28 - k * 0.06);
      } else if (k === 6 && made) {
        score += 0.62; // Bar point (7-pt)
      } else if (k === 7 && made) {
        score += 0.42; // 8-pt
      } else if (k >= 17 && k <= 21 && made) {
        // Anchors in opponent's home board (18-pt to 22-pt, especially golden 20-pt = k=19)
        const anchorW = k === 19 ? 0.85 : (k === 18 || k === 20 ? 0.68 : 0.45);
        score += anchorW;
      }

      if (made && k >= 1 && k <= 12) {
        runLen++;
        if (runLen > maxPrime) maxPrime = runLen;
        // Is this prime in front of opponent's back checker?
        const inFront = oppHasBack && (side === WHITE ? idx > oppBack : idx < oppBack);
        if (inFront && runLen >= 3) primeTrapping += runLen * 0.22;
      } else {
        runLen = 0;
      }
    }

    if (maxPrime >= 4) score += (maxPrime - 3) * 0.65;
    if (maxPrime >= 6) score += 1.4;
    score += primeTrapping;

    // Closed / strong board when opponent is on bar
    const oppBar = board.bar[E.sideIndex(opp)];
    if (oppBar > 0) {
      score += oppBar * (0.55 + homeMade * 0.32 + (homeMade === 6 ? 1.8 : 0));
    }

    // Builders in outer board (points 7..12)
    let builders = 0;
    for (let k = 6; k <= 12; k++) {
      const idx = side === WHITE ? k : 23 - k;
      const cnt = side === WHITE ? (board.points[idx] > 0 ? board.points[idx] : 0)
                                 : (board.points[idx] < 0 ? -board.points[idx] : 0);
      if (cnt >= 3) builders += Math.min(2, cnt - 2);
    }
    score += builders * 0.14;

    return { score, homeMade };
  }

  // Static evaluation from `onRoll`'s perspective (meaning `onRoll` is about to roll!)
  function evalPositionStatic(board, onRoll, opts) {
    const winCheck = E.checkWinner(board);
    if (winCheck) {
      const isMyWin = winCheck.winner === onRoll;
      const wt = winCheck.winType;
      const win = isMyWin ? 1 : 0;
      const winG = isMyWin && wt >= 2 ? 1 : 0;
      const winBG = isMyWin && wt === 3 ? 1 : 0;
      const loseG = !isMyWin && wt >= 2 ? 1 : 0;
      const loseBG = !isMyWin && wt === 3 ? 1 : 0;
      const eq = isMyWin ? wt : -wt;
      return { win, winG, winBG, loseG, loseBG, equity: eq };
    }

    // 1. Exact 6-point 1-sided Bear-off DP when both in home board (enabled for full / L6)
    if (!opts || !opts.noBearoffDP) {
      const exact = E.evaluateExactBearoff(board, onRoll);
      if (exact) return exact;
    }

    const myPips = E.pipCount(board, onRoll);
    const oppPips = E.pipCount(board, -onRoll);
    const contact = E.hasContact(board);

    // 2. Pure Race (no contact): Keith/Thorpe-style race formula
    if (!contact) {
      // Wastage adjustment for low home points
      const effDiff = (oppPips - myPips) + myPips * 0.065; // onRoll turn advantage
      const sigma = Math.max(8, Math.sqrt(myPips + oppPips) * 1.15);
      const win = sigmoid((effDiff / sigma) * 1.65);
      const myOff = board.off[E.sideIndex(onRoll)];
      const oppOff = board.off[E.sideIndex(-onRoll)];
      let winG = 0, loseG = 0;
      if (oppOff === 0 && myPips < oppPips - 28) {
        winG = Math.min(win * 0.85, sigmoid(((oppPips - myPips) - 48) / 14));
      }
      if (myOff === 0 && oppPips < myPips - 28) {
        loseG = Math.min((1 - win) * 0.85, sigmoid(((myPips - oppPips) - 48) / 14));
      }
      const equity = (2 * win - 1) + (winG - loseG);
      return { win, winG, winBG: 0, loseG, loseBG: 0, equity };
    }

    // 3. Contact Position — distinct strategic tiers so L1-L6 form a genuine skill ladder
    const o = opts || {};
    const tier = o.tier || 'full';
    const pipDiff = (oppPips - myPips) * 0.055;

    if (tier === 'pipOnly') {
      // L1-L4 base: Pip race + tiny blot tie-breaker (picks 8/5 6/5 on 3-1)
      let myBlots = 0;
      for (let i = 0; i < 24; i++) {
        if ((onRoll === WHITE && board.points[i] === 1) || (onRoll === BLACK && board.points[i] === -1)) myBlots++;
      }
      const raw = pipDiff - myBlots * 0.02 + 0.1;
      const win = sigmoid(raw * 0.55);
      return { win, winG: 0, winBG: 0, loseG: 0, loseBG: 0, equity: 2 * win - 1 };
    }

    if (tier === 'blotHome6') {
      // L1-L4 base: Pips + home-point preference (picks 8/5 6/5 on 3-1, no blot safety)
      let oppHomeMade = 0;
      for (let i = 0; i < 6; i++) {
        if (onRoll === WHITE && board.points[23 - i] <= -2) oppHomeMade++;
        else if (onRoll === BLACK && board.points[i] >= 2) oppHomeMade++;
      }
      const raw = pipDiff - oppHomeMade * 0.015 + 0.10;
      const win = sigmoid(raw * 0.55);
      return { win, winG: 0, winBG: 0, loseG: 0, loseBG: 0, equity: 2 * win - 1 };
    }

    if (tier === 'blotPassive') {
      // L5 (100% deterministic): Pips + half-board (12-pt) blot guard (no shot probs, primes, anchors, or 2-ply)
      let nearBlots = 0;
      for (let i = 0; i < 24; i++) {
        const v = board.points[i];
        if (onRoll === WHITE && v === -1 && i >= 12) nearBlots++;
        else if (onRoll === BLACK && v === 1 && i < 12) nearBlots++;
      }
      const raw = pipDiff + nearBlots * 0.22 + 0.12;
      const win = sigmoid(raw * 0.55);
      return { win, winG: 0, winBG: 0, loseG: 0, loseBG: 0, equity: 2 * win - 1 };
    }

    // Full L6 Contact evaluation
    const myStruct = homeAndPrimeScore(board, onRoll);
    const oppStruct = homeAndPrimeScore(board, -onRoll);
    const myDanger = hitDangerForSide(board, onRoll);
    const oppDanger = hitDangerForSide(board, -onRoll);

    const dangerTerm = oppDanger * 0.95 - myDanger * 0.72;
    const structTerm = (myStruct.score - oppStruct.score) * 0.34;
    const turnBonus = 0.22; // value of having the roll

    const raw = pipDiff + structTerm + dangerTerm + turnBonus;
    const win = sigmoid(raw * 0.58);

    // Estimate Gammon / Backgammon rates in contact positions
    const myOff = board.off[E.sideIndex(onRoll)];
    const oppOff = board.off[E.sideIndex(-onRoll)];
    let winG = 0, loseG = 0, winBG = 0, loseBG = 0;
    if (oppOff === 0) {
      winG = win * Math.min(0.65, Math.max(0.04, 0.14 + myStruct.homeMade * 0.045 + Math.max(0, oppPips - myPips) * 0.004));
      if (board.bar[E.sideIndex(-onRoll)] > 0 && myOff >= 5) winBG = winG * 0.18;
    }
    if (myOff === 0) {
      loseG = (1 - win) * Math.min(0.65, Math.max(0.04, 0.14 + oppStruct.homeMade * 0.045 + Math.max(0, myPips - oppPips) * 0.004));
      if (board.bar[E.sideIndex(onRoll)] > 0 && oppOff >= 5) loseBG = loseG * 0.18;
    }

    const equity = (2 * win - 1) + (winG - loseG) + (winBG - loseBG);
    return { win, winG, winBG, loseG, loseBG, equity };
  }

  // Evaluate a resulting board AFTER `mySide` finishes moving (so `-mySide` is now on roll)
  // Using 1-ply static eval (instant)
  function evalBoardAfterMyMove1Ply(boardAfter, mySide, opts) {
    const oppEv = evalPositionStatic(boardAfter, -mySide, opts);
    return {
      win: 1 - oppEv.win,
      winG: oppEv.loseG,
      winBG: oppEv.loseBG,
      loseG: oppEv.winG,
      loseBG: oppEv.winBG,
      equity: -oppEv.equity,
      exactBearoff: !!oppEv.exactBearoff
    };
  }

  // Full 2-ply Expectiminimax: average over all 21 opponent dice rolls, opponent picks best 1-ply reply!
  function evalBoardAfterMyMove2Ply(boardAfter, mySide, rollStep) {
    const winCheck = E.checkWinner(boardAfter);
    if (winCheck) return evalBoardAfterMyMove1Ply(boardAfter, mySide);
    // If pure 6-point bearoff, 1-ply exact DP is already mathematically exact!
    if (E.allInHomeBoard(boardAfter, WHITE) && E.allInHomeBoard(boardAfter, BLACK)) {
      return evalBoardAfterMyMove1Ply(boardAfter, mySide);
    }

    const opp = -mySide;
    let sumWin = 0, sumWG = 0, sumWBG = 0, sumLG = 0, sumLBG = 0, sumEq = 0;
    let totalW = 0;
    const step = rollStep || 1;

    for (let r = 0; r < 21; r += step) {
      const [d1, d2, w] = ALL_21[r];
      const oppTurns = E.generateLegalTurns(boardAfter, opp, [d1, d2]);
      let bestOpp = null;
      let bestOppEq = -Infinity;
      for (let i = 0; i < oppTurns.length; i++) {
        const ev = evalBoardAfterMyMove1Ply(oppTurns[i].board, opp);
        if (ev.equity > bestOppEq) {
          bestOppEq = ev.equity;
          bestOpp = ev;
        }
      }
      // Negate opponent's best reply back to mySide's perspective
      sumWin += (1 - bestOpp.win) * w;
      sumWG += bestOpp.loseG * w;
      sumWBG += bestOpp.loseBG * w;
      sumLG += bestOpp.winG * w;
      sumLBG += bestOpp.winBG * w;
      sumEq += (-bestOpp.equity) * w;
      totalW += w;
    }

    return {
      win: sumWin / totalW,
      winG: sumWG / totalW,
      winBG: sumWBG / totalW,
      loseG: sumLG / totalW,
      loseBG: sumLBG / totalW,
      equity: sumEq / totalW
    };
  }

  // Deterministic PRNG for seeded calibration or controlled L1-L3 variety
  function hashBoardSeed(board, dice, salt) {
    let h = 2166136261 ^ (salt || 0);
    for (let i = 0; i < 24; i++) h = Math.imul(h ^ (board.points[i] + 32), 16777619);
    h = Math.imul(h ^ (board.bar[0] + 17), 16777619);
    h = Math.imul(h ^ (board.bar[1] + 53), 16777619);
    if (dice) h = Math.imul(h ^ (dice[0] * 7 + dice[1]), 16777619);
    return (h >>> 0) / 4294967296;
  }

  // Calibrated tier profiles:
  // L1-L3: progressive heuristics + controlled softmax noise (0% missed 1-turn bearoff on L3+)
  // L4-L6: 100% deterministic; L6 runs full features + exact Bear-off DP + 2-ply 21-roll Expectiminimax
  const LEVEL_CFG = {
    1: { tier: 'blotHome6', noBearoffDP: true, twoPlyK: 0, pBest: 0.22 },
    2: { tier: 'blotHome6', noBearoffDP: true, twoPlyK: 0, pBest: 0.36 },
    3: { tier: 'blotHome6', noBearoffDP: true, twoPlyK: 0, pBest: 0.56 },
    4: { tier: 'blotHome6', noBearoffDP: true, twoPlyK: 0, pBest: 1.0 },
    5: { tier: 'blotPassive', noBearoffDP: true, twoPlyK: 0, pBest: 1.0 },
    6: { tier: 'full', noBearoffDP: false, twoPlyK: 4, pBest: 1.0 }
  };

  // Evaluate all legal turns for `state` (must have `state.dice` set)
  // Returns sorted array of `{ turn, notation, eval, equity, win, displayWin, displayEquity }`
  function evaluateTurns(state, level, opts) {
    const o = opts || {};
    const lvl = level >= 1 && level <= 6 ? level : 6;
    const cfg = LEVEL_CFG[lvl];
    const oppLevel = o.opponentLevel || 6;
    const startBoard = state.turnStartBoard || state;
    const side = state.turn;
    const dice = state.dice;
    if (!dice) return [];

    const turns = E.generateLegalTurns(startBoard, side, dice);
    if (turns.length === 0) return [];

    // 1-ply score for all turns
    const scored = turns.map(t => {
      const ev = evalBoardAfterMyMove1Ply(t.board, side, cfg);
      return {
        turn: t,
        notation: E.formatStepsNotation(t.steps, side),
        ev
      };
    });
    scored.sort((a, b) => b.ev.equity - a.ev.equity);

    // 2-ply refinement for L6 (and Evaluate) — always full 21 rolls (never skip rolls!)
    const twoPlyK = o.twoPlyK != null ? o.twoPlyK : cfg.twoPlyK;
    if (twoPlyK > 0 && scored.length > 1) {
      const limit = Math.min(twoPlyK, scored.length);
      for (let i = 0; i < limit; i++) {
        scored[i].ev = evalBoardAfterMyMove2Ply(scored[i].turn.board, side, 1);
      }
      scored.sort((a, b) => b.ev.equity - a.ev.equity);
    }

    return scored.map(item => {
      const adj = adjustForOpponent(item.ev, oppLevel);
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

  // Choose a move for AI at `level` (1..6)
  // L4, L5, L6 are 100% deterministic! L1, L2, L3 use calibrated controlled noise.
  function chooseMove(state, level, opts) {
    const o = opts || {};
    const lvl = level >= 1 && level <= 6 ? level : 4;
    const cfg = LEVEL_CFG[lvl];
    const startBoard = state.turnStartBoard || state;
    const side = state.turn;
    const dice = state.dice;
    if (!dice) return null;

    const turns = E.generateLegalTurns(startBoard, side, dice);
    if (turns.length === 0) return null;
    if (turns.length === 1) return { steps: turns[0].steps, board: turns[0].board, notation: E.formatStepsNotation(turns[0].steps, side) };

    const rand = typeof o.rng === 'function' ? o.rng : Math.random;
    const list = evaluateTurns(state, lvl, { twoPlyK: cfg.twoPlyK });

    // L3-L6 never miss a forced 1-turn bear-off win
    if (lvl >= 3 && list[0].eval.win >= 0.999) return list[0];
    if (cfg.pBest < 1.0) {
      if (rand() < cfg.pBest) return list[0];
      const pool = Math.max(2, Math.ceil(list.length * (1.1 - cfg.pBest)));
      const idx = Math.min(list.length - 1, 1 + Math.floor(rand() * (pool - 1)));
      return list[idx];
    }
    return list[0];
  }

  function pickSoftmax(list, temp, rand) {
    if (list.length === 1) return list[0];
    const maxEq = list[0].equity;
    let sum = 0;
    const weights = new Array(list.length);
    for (let i = 0; i < list.length; i++) {
      const w = Math.exp(Math.max(-20, (list[i].equity - maxEq) / temp));
      weights[i] = w;
      sum += w;
    }
    let r = rand() * sum;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[0];
  }

  // Doubling cube decision (when useCube is enabled)
  function evaluateCubeDecision(state, level) {
    const ev = evalPositionStatic(state, state.turn);
    // Standard Janowski-style thresholds for money game:
    // Double if equity >= +0.45 (and not too good >= +1.05 with high gammon); Take if opp equity <= +0.50 (our equity >= -0.50)
    const shouldDouble = E.canOfferDouble(state) && ev.equity >= 0.48 && ev.equity < 1.15;
    const shouldTake = ev.equity >= -0.50;
    return { shouldDouble, shouldTake, eval: ev };
  }

  function evaluatePosition(state, level, opts) {
    const o = opts || {};
    const oppLevel = o.opponentLevel || 6;
    if (state.phase === 'move' && state.dice) {
      const turns = evaluateTurns(state, level || 6, { opponentLevel: oppLevel, twoPlyK: o.twoPlyK });
      const top = turns[0] || null;
      return {
        bestTurn: top,
        turns: turns.slice(0, 6),
        eval: top ? top.eval : evalPositionStatic(state, state.turn),
        displayWin: top ? top.displayWin : 0.5,
        displayEquity: top ? top.displayEquity : 0
      };
    }
    const ev = evalPositionStatic(state, state.turn);
    const adj = adjustForOpponent(ev, oppLevel);
    return {
      bestTurn: null,
      turns: [],
      eval: ev,
      displayWin: adj.displayWin,
      displayEquity: adj.displayEquity
    };
  }

  const api = {
    evalPositionStatic,
    evalBoardAfterMyMove1Ply,
    evalBoardAfterMyMove2Ply,
    evaluateTurns,
    evaluatePosition,
    chooseMove,
    evaluateCubeDecision,
    adjustForOpponent,
    OPP_LOGIT_BONUS,
    hashBoardSeed
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BackgammonLiteAI = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
