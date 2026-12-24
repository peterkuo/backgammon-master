// Backgammon Core Rules Engine (MIT License)
// Standard 24-point Backgammon: hit blots, mandatory bar entry, doubles (4 moves),
// mandatory max-dice & higher-die rule, home-board bear-off, 1x/2x/3x scoring,
// optional Doubling Cube, XGID & GNUBG Position ID serialization, exact 6-point Bear-off DP.
(function (root) {
  'use strict';

  const WHITE = 1;  // Moves 24 -> 1 -> off (indices 23 -> 0 -> -2)
  const BLACK = -1; // Moves 1 -> 24 -> off (indices 0 -> 23 -> -2)
  const BAR = -1;
  const OFF = -2;

  // All 21 distinct dice rolls: [d1, d2, weight] (sum of weights = 36)
  const ALL_21_ROLLS = [];
  for (let d1 = 1; d1 <= 6; d1++) {
    for (let d2 = d1; d2 <= 6; d2++) {
      ALL_21_ROLLS.push([d1, d2, d1 === d2 ? 1 : 2]);
    }
  }

  function sideIndex(side) {
    return side === WHITE ? 0 : 1;
  }

  function initialPoints() {
    const p = new Array(24).fill(0);
    // White (+1) moves 23 -> 0
    p[23] = 2;  // Point 24
    p[12] = 5;  // Point 13
    p[7] = 3;   // Point 8
    p[5] = 5;   // Point 6
    // Black (-1) moves 0 -> 23
    p[0] = -2;  // Point 1
    p[11] = -5; // Point 12
    p[16] = -3; // Point 17
    p[18] = -5; // Point 19
    return p;
  }

  function createInitialState(opts) {
    const o = opts || {};
    return {
      points: initialPoints(),
      bar: [0, 0], // [whiteBar, blackBar]
      off: [0, 0], // [whiteOff, blackOff]
      turn: o.firstTurn === BLACK ? BLACK : WHITE,
      dice: null,
      remainingDice: [],
      phase: o.skipOpening ? 'roll' : 'opening',
      useCube: !!o.useCube,
      cubeValue: 1,
      cubeOwner: 0, // 0 centered, 1 white, -1 black
      cubeOfferedBy: 0,
      over: false,
      winner: 0,
      winType: 0, // 1=single, 2=gammon, 3=backgammon, 4=drop/resign
      pointsWon: 0,
      turnNo: 1,
      history: [],
      pendingSteps: [],
      turnStartBoard: null,
      fairnessLog: []
    };
  }

  function cloneBoard(s) {
    return {
      points: s.points.slice(),
      bar: [s.bar[0], s.bar[1]],
      off: [s.off[0], s.off[1]]
    };
  }

  function cloneState(s) {
    return {
      points: s.points.slice(),
      bar: [s.bar[0], s.bar[1]],
      off: [s.off[0], s.off[1]],
      turn: s.turn,
      dice: s.dice ? [s.dice[0], s.dice[1]] : null,
      remainingDice: s.remainingDice ? s.remainingDice.slice() : [],
      phase: s.phase,
      useCube: !!s.useCube,
      cubeValue: s.cubeValue,
      cubeOwner: s.cubeOwner,
      cubeOfferedBy: s.cubeOfferedBy,
      over: !!s.over,
      winner: s.winner,
      winType: s.winType,
      pointsWon: s.pointsWon,
      turnNo: s.turnNo,
      history: s.history ? s.history.map(h => ({
        turnNo: h.turnNo,
        side: h.side,
        dice: h.dice ? [h.dice[0], h.dice[1]] : null,
        steps: h.steps ? h.steps.map(st => ({ from: st.from, to: st.to, die: st.die, hit: !!st.hit })) : [],
        notation: h.notation,
        hits: h.hits || 0,
        cubeAction: h.cubeAction || null,
        boardBefore: h.boardBefore ? cloneBoard(h.boardBefore) : null,
        boardAfter: h.boardAfter ? cloneBoard(h.boardAfter) : null,
        cubeBefore: h.cubeBefore ? { ...h.cubeBefore } : null,
        cubeAfter: h.cubeAfter ? { ...h.cubeAfter } : null,
        fairness: h.fairness ? { ...h.fairness } : null
      })) : [],
      pendingSteps: s.pendingSteps ? s.pendingSteps.map(st => ({ from: st.from, to: st.to, die: st.die, hit: !!st.hit })) : [],
      turnStartBoard: s.turnStartBoard ? cloneBoard(s.turnStartBoard) : null,
      fairnessLog: s.fairnessLog ? s.fairnessLog.map(f => ({ ...f })) : []
    };
  }

  function countCheckers(board, side) {
    let total = board.bar[sideIndex(side)] + board.off[sideIndex(side)];
    for (let i = 0; i < 24; i++) {
      const v = board.points[i];
      if (side === WHITE && v > 0) total += v;
      else if (side === BLACK && v < 0) total += -v;
    }
    return total;
  }

  function pipCount(board, side) {
    let pips = board.bar[sideIndex(side)] * 25;
    for (let i = 0; i < 24; i++) {
      const v = board.points[i];
      if (side === WHITE && v > 0) pips += v * (i + 1);
      else if (side === BLACK && v < 0) pips += (-v) * (24 - i);
    }
    return pips;
  }

  function allInHomeBoard(board, side) {
    if (board.bar[sideIndex(side)] > 0) return false;
    if (side === WHITE) {
      for (let i = 6; i < 24; i++) {
        if (board.points[i] > 0) return false;
      }
      return true;
    } else {
      for (let i = 0; i < 18; i++) {
        if (board.points[i] < 0) return false;
      }
      return true;
    }
  }

  function hasHigherHomeChecker(board, side, pointIdx) {
    if (side === WHITE) {
      for (let i = pointIdx + 1; i < 6; i++) {
        if (board.points[i] > 0) return true;
      }
      return false;
    } else {
      for (let i = 18; i < pointIdx; i++) {
        if (board.points[i] < 0) return true;
      }
      return false;
    }
  }

  function canLand(board, side, targetIdx) {
    const v = board.points[targetIdx];
    return side === WHITE ? v >= -1 : v <= 1;
  }

  // Generate single-die legal steps from board for `side` using `die` (1..6)
  function getSingleDieSteps(board, side, die) {
    const sIdx = sideIndex(side);
    const steps = [];
    if (board.bar[sIdx] > 0) {
      const target = side === WHITE ? 24 - die : die - 1;
      if (canLand(board, side, target)) {
        const hit = (side === WHITE && board.points[target] === -1) ||
                    (side === BLACK && board.points[target] === 1);
        steps.push({ from: BAR, to: target, die, hit });
      }
      return steps;
    }

    const canBearOff = allInHomeBoard(board, side);
    if (side === WHITE) {
      for (let i = 23; i >= 0; i--) {
        if (board.points[i] <= 0) continue;
        const target = i - die;
        if (target >= 0) {
          if (canLand(board, WHITE, target)) {
            steps.push({ from: i, to: target, die, hit: board.points[target] === -1 });
          }
        } else if (canBearOff) {
          if (target === -1 || !hasHigherHomeChecker(board, WHITE, i)) {
            steps.push({ from: i, to: OFF, die, hit: false });
          }
        }
      }
    } else {
      for (let i = 0; i < 24; i++) {
        if (board.points[i] >= 0) continue;
        const target = i + die;
        if (target < 24) {
          if (canLand(board, BLACK, target)) {
            steps.push({ from: i, to: target, die, hit: board.points[target] === 1 });
          }
        } else if (canBearOff) {
          if (target === 24 || !hasHigherHomeChecker(board, BLACK, i)) {
            steps.push({ from: i, to: OFF, die, hit: false });
          }
        }
      }
    }
    return steps;
  }

  function applyStepMut(board, side, step) {
    const sIdx = sideIndex(side);
    const oIdx = 1 - sIdx;
    if (step.from === BAR) {
      board.bar[sIdx]--;
    } else {
      board.points[step.from] -= side;
    }
    if (step.to === OFF) {
      board.off[sIdx]++;
    } else {
      if (step.hit) {
        board.points[step.to] = side;
        board.bar[oIdx]++;
      } else {
        board.points[step.to] += side;
      }
    }
  }

  function undoStepMut(board, side, step) {
    const sIdx = sideIndex(side);
    const oIdx = 1 - sIdx;
    if (step.to === OFF) {
      board.off[sIdx]--;
    } else {
      if (step.hit) {
        board.points[step.to] = -side;
        board.bar[oIdx]--;
      } else {
        board.points[step.to] -= side;
      }
    }
    if (step.from === BAR) {
      board.bar[sIdx]++;
    } else {
      board.points[step.from] += side;
    }
  }

  function boardKey(board) {
    return board.points.join(',') + '|' + board.bar[0] + ',' + board.bar[1] + '|' + board.off[0] + ',' + board.off[1];
  }

  // Generate ALL deduplicated legal full-turn moves for (board, side, dice)
  // Enforces: mandatory bar entry, max dice count used, and higher-die rule when only 1 die playable.
  function generateLegalTurns(board, side, dice) {
    const d1 = dice[0], d2 = dice[1];
    const isDouble = d1 === d2;
    const work = cloneBoard(board);
    const rawTurns = [];

    if (isDouble) {
      // Doubles: 4 identical dice. Layer-by-layer BFS deduplicated by boardKey is 100% exact & symmetric!
      let frontier = new Map([[boardKey(work), { board: cloneBoard(work), steps: [] }]]);
      for (let depth = 0; depth < 4; depth++) {
        const nextFrontier = new Map();
        for (const entry of frontier.values()) {
          if (entry.board.off[sideIndex(side)] === 15) continue;
          const steps = getSingleDieSteps(entry.board, side, d1);
          for (let i = 0; i < steps.length; i++) {
            const st = steps[i];
            const nb = cloneBoard(entry.board);
            applyStepMut(nb, side, st);
            const k = boardKey(nb);
            if (!nextFrontier.has(k)) {
              nextFrontier.set(k, { board: nb, steps: entry.steps.concat([{ ...st }]) });
            }
          }
        }
        if (nextFrontier.size === 0) break;
        frontier = nextFrontier;
      }
      for (const entry of frontier.values()) {
        rawTurns.push({ steps: entry.steps, board: entry.board });
      }
    } else {
      // Non-double: try [d1, d2] and [d2, d1]
      const orders = [[d1, d2], [d2, d1]];
      for (const ord of orders) {
        const steps0 = getSingleDieSteps(work, side, ord[0]);
        if (steps0.length === 0) continue;
        for (let i = 0; i < steps0.length; i++) {
          const s0 = steps0[i];
          applyStepMut(work, side, s0);
          if (work.off[sideIndex(side)] === 15) {
            rawTurns.push({ steps: [{ ...s0 }], board: cloneBoard(work) });
          } else {
            const steps1 = getSingleDieSteps(work, side, ord[1]);
            if (steps1.length === 0) {
              rawTurns.push({ steps: [{ ...s0 }], board: cloneBoard(work) });
            } else {
              for (let j = 0; j < steps1.length; j++) {
                const s1 = steps1[j];
                applyStepMut(work, side, s1);
                rawTurns.push({ steps: [{ ...s0 }, { ...s1 }], board: cloneBoard(work) });
                undoStepMut(work, side, s1);
              }
            }
          }
          undoStepMut(work, side, s0);
        }
      }
    }

    if (rawTurns.length === 0) {
      return [{ steps: [], board: cloneBoard(board), key: boardKey(board) }];
    }

    // 1. Mandatory max dice usage
    let maxLen = 0;
    for (let i = 0; i < rawTurns.length; i++) {
      if (rawTurns[i].steps.length > maxLen) maxLen = rawTurns[i].steps.length;
    }
    let filtered = rawTurns.filter(t => t.steps.length === maxLen);

    // 2. Mandatory higher-die rule if non-double and maxLen === 1
    if (!isDouble && maxLen === 1) {
      const hi = Math.max(d1, d2);
      const hiTurns = filtered.filter(t => t.steps[0].die === hi);
      if (hiTurns.length > 0) filtered = hiTurns;
    }

    // 3. Deduplicate by resulting board state (prefer hitting moves / higher-from canonical order)
    const seen = new Map();
    for (let i = 0; i < filtered.length; i++) {
      const t = filtered[i];
      const key = boardKey(t.board);
      if (!seen.has(key)) {
        seen.set(key, { steps: t.steps, board: t.board, key });
      }
    }
    return Array.from(seen.values());
  }

  // Check what legal single steps can be played RIGHT NOW from `state` during interactive play,
  // ensuring the player can still achieve the maximum legal dice count & higher-die rule!
  function getLegalInteractiveSteps(state) {
    if (state.phase !== 'move' || !state.dice || state.over) return [];
    const startBoard = state.turnStartBoard || state;
    const fullTurns = generateLegalTurns(startBoard, state.turn, state.dice);
    if (fullTurns.length === 1 && fullTurns[0].steps.length === 0) return [];
    const maxLen = fullTurns[0].steps.length;
    const played = state.pendingSteps || [];
    if (played.length >= maxLen) return [];

    // Remaining dice pool
    const rem = state.remainingDice.slice();
    const uniqueRem = Array.from(new Set(rem));
    const validNext = [];
    const seenStep = new Set();

    // A candidate next step on current `state` is valid iff there exists a continuation
    // from the resulting board with the remaining dice that reaches a board in `fullTurns`
    // (or reaches total steps === maxLen obeying higher-die rule).
    const validFinalKeys = new Set(fullTurns.map(t => t.key));

    for (const die of uniqueRem) {
      const candidates = getSingleDieSteps(state, state.turn, die);
      for (const st of candidates) {
        const sig = st.from + '>' + st.to + ':' + st.die;
        if (seenStep.has(sig)) continue;
        const nextBoard = cloneBoard(state);
        applyStepMut(nextBoard, state.turn, st);
        const remAfter = rem.slice();
        remAfter.splice(remAfter.indexOf(die), 1);
        if (canReachValidFinal(nextBoard, state.turn, remAfter, validFinalKeys)) {
          seenStep.add(sig);
          validNext.push(st);
        }
      }
    }
    return validNext;
  }

  function canReachValidFinal(board, side, remDice, validFinalKeys) {
    if (validFinalKeys.has(boardKey(board))) return true;
    if (remDice.length === 0) return false;
    const unique = Array.from(new Set(remDice));
    for (const die of unique) {
      const steps = getSingleDieSteps(board, side, die);
      if (steps.length === 0) continue;
      const nextRem = remDice.slice();
      nextRem.splice(nextRem.indexOf(die), 1);
      for (const st of steps) {
        applyStepMut(board, side, st);
        const ok = canReachValidFinal(board, side, nextRem, validFinalKeys);
        undoStepMut(board, side, st);
        if (ok) return true;
      }
    }
    return false;
  }

  function checkWinner(board) {
    if (board.off[0] === 15) return { winner: WHITE, winType: classifyWinType(board, WHITE) };
    if (board.off[1] === 15) return { winner: BLACK, winType: classifyWinType(board, BLACK) };
    return null;
  }

  function classifyWinType(board, winner) {
    const loser = -winner;
    const lIdx = sideIndex(loser);
    if (board.off[lIdx] > 0) return 1; // Single
    // Gammon or Backgammon: loser has 0 off. Check if loser has checker on bar or in winner's home board.
    if (board.bar[lIdx] > 0) return 3; // Backgammon
    if (winner === WHITE) {
      for (let i = 0; i < 6; i++) {
        if (board.points[i] < 0) return 3;
      }
    } else {
      for (let i = 18; i < 24; i++) {
        if (board.points[i] > 0) return 3;
      }
    }
    return 2; // Gammon
  }

  function formatPoint(idx, side) {
    if (idx === BAR) return 'bar';
    if (idx === OFF) return 'off';
    return String(side === WHITE ? idx + 1 : 24 - idx);
  }

  function formatStepsNotation(steps, side) {
    if (!steps || steps.length === 0) return '—';
    // Group identical moves for doubles
    const parts = [];
    let i = 0;
    while (i < steps.length) {
      const st = steps[i];
      const token = formatPoint(st.from, side) + '/' + formatPoint(st.to, side) + (st.hit ? '*' : '');
      let count = 1;
      while (i + count < steps.length) {
        const nxt = steps[i + count];
        const nt = formatPoint(nxt.from, side) + '/' + formatPoint(nxt.to, side) + (nxt.hit ? '*' : '');
        if (nt === token && !st.hit) count++;
        else break;
      }
      parts.push(count > 1 ? token + '(' + count + ')' : token);
      i += count;
    }
    return parts.join(' ');
  }

  // Apply opening roll [wDie, bDie] (must be distinct)
  function applyOpeningRoll(state, wDie, bDie, fairness) {
    if (state.over) return { ok: false, error: 'Game over' };
    if (wDie === bDie) return { ok: false, error: 'Tie roll, reroll required' };
    const next = cloneState(state);
    next.turn = wDie > bDie ? WHITE : BLACK;
    const d1 = Math.max(wDie, bDie);
    const d2 = Math.min(wDie, bDie);
    next.dice = [d1, d2];
    next.remainingDice = [d1, d2];
    next.phase = 'move';
    next.pendingSteps = [];
    next.turnStartBoard = cloneBoard(next);
    if (fairness) next.fairnessLog.push({ ...fairness, turnNo: next.turnNo, side: next.turn, dice: [d1, d2], opening: true });
    return { ok: true, state: next };
  }

  // Roll dice for current turn
  function applyRoll(state, d1, d2, fairness) {
    if (state.over) return { ok: false, error: 'Game over' };
    if (state.phase !== 'roll' && state.phase !== 'opening') return { ok: false, error: 'Not in roll phase' };
    const next = cloneState(state);
    next.dice = [d1, d2];
    next.remainingDice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
    next.phase = 'move';
    next.pendingSteps = [];
    next.turnStartBoard = cloneBoard(next);
    if (fairness) next.fairnessLog.push({ ...fairness, turnNo: next.turnNo, side: next.turn, dice: [d1, d2] });
    const turns = generateLegalTurns(next, next.turn, next.dice);
    const noMoves = turns.length === 1 && turns[0].steps.length === 0;
    return { ok: true, state: next, noMoves };
  }

  // Interactive single step during 'move' phase
  function applyInteractiveStep(state, from, to, die) {
    if (state.phase !== 'move' || state.over) return { ok: false, error: 'Not in move phase' };
    const legal = getLegalInteractiveSteps(state);
    const match = legal.find(st => st.from === from && st.to === to && (die == null || st.die === die));
    if (!match) return { ok: false, error: 'Illegal step' };
    const next = cloneState(state);
    applyStepMut(next, next.turn, match);
    next.pendingSteps.push({ ...match });
    const idx = next.remainingDice.indexOf(match.die);
    if (idx >= 0) next.remainingDice.splice(idx, 1);
    const more = getLegalInteractiveSteps(next);
    const turnComplete = more.length === 0 || next.off[sideIndex(next.turn)] === 15;
    return { ok: true, state: next, step: match, turnComplete };
  }

  function undoPendingStep(state) {
    if (state.phase !== 'move' || !state.pendingSteps || state.pendingSteps.length === 0) {
      return { ok: false };
    }
    const next = cloneState(state);
    const last = next.pendingSteps.pop();
    undoStepMut(next, next.turn, last);
    next.remainingDice.push(last.die);
    return { ok: true, state: next };
  }

  // Commit the current turn (either after interactive steps or via full turn steps from AI/P2P)
  function commitTurn(state, stepsOverride, fairness) {
    if (state.over) return { ok: false, error: 'Game over' };
    const startBoard = state.turnStartBoard || cloneBoard(state);
    const side = state.turn;
    const dice = state.dice;
    if (!dice) return { ok: false, error: 'No dice rolled' };

    const legalTurns = generateLegalTurns(startBoard, side, dice);
    let finalBoard, steps;

    if (stepsOverride) {
      // Validate stepsOverride against legalTurns
      const testBoard = cloneBoard(startBoard);
      for (const st of stepsOverride) {
        applyStepMut(testBoard, side, st);
      }
      const key = boardKey(testBoard);
      const found = legalTurns.find(t => t.key === key);
      if (!found) return { ok: false, error: 'Illegal turn sequence' };
      finalBoard = testBoard;
      steps = stepsOverride.map(st => ({ from: st.from, to: st.to, die: st.die, hit: !!st.hit }));
    } else {
      const key = boardKey(state);
      const found = legalTurns.find(t => t.key === key);
      if (!found) return { ok: false, error: 'Incomplete or illegal turn' };
      finalBoard = cloneBoard(state);
      steps = state.pendingSteps.map(st => ({ ...st }));
    }

    const next = cloneState(state);
    next.points = finalBoard.points;
    next.bar = finalBoard.bar;
    next.off = finalBoard.off;
    const hits = steps.filter(s => s.hit).length;
    const notation = `${dice[0]}${dice[1]}: ${formatStepsNotation(steps, side)}`;
    next.history.push({
      turnNo: next.turnNo,
      side,
      dice: [dice[0], dice[1]],
      steps,
      notation,
      hits,
      boardBefore: cloneBoard(startBoard),
      boardAfter: cloneBoard(finalBoard),
      cubeBefore: { value: next.cubeValue, owner: next.cubeOwner },
      cubeAfter: { value: next.cubeValue, owner: next.cubeOwner },
      fairness: fairness || null
    });

    next.pendingSteps = [];
    next.turnStartBoard = null;
    next.dice = null;
    next.remainingDice = [];

    const win = checkWinner(next);
    if (win) {
      next.over = true;
      next.phase = 'over';
      next.winner = win.winner;
      next.winType = win.winType;
      next.pointsWon = win.winType * next.cubeValue;
    } else {
      next.turn = -side;
      next.turnNo++;
      next.phase = 'roll';
    }
    return { ok: true, state: next, notation, hits };
  }

  // Doubling Cube actions
  function canOfferDouble(state) {
    if (!state.useCube || state.over || state.phase !== 'roll') return false;
    if (state.cubeValue >= 64) return false;
    return state.cubeOwner === 0 || state.cubeOwner === state.turn;
  }

  function offerDouble(state) {
    if (!canOfferDouble(state)) return { ok: false, error: 'Cannot double now' };
    const next = cloneState(state);
    next.phase = 'cube';
    next.cubeOfferedBy = next.turn;
    return { ok: true, state: next };
  }

  function respondDouble(state, accept) {
    if (state.phase !== 'cube' || state.over) return { ok: false, error: 'No cube offered' };
    const next = cloneState(state);
    const offerer = next.cubeOfferedBy;
    const responder = -offerer;
    const prevCube = { value: next.cubeValue, owner: next.cubeOwner };
    if (accept) {
      next.cubeValue *= 2;
      next.cubeOwner = responder;
      next.cubeOfferedBy = 0;
      next.phase = 'roll';
      next.history.push({
        turnNo: next.turnNo,
        side: offerer,
        dice: null,
        steps: [],
        notation: `Double ×${next.cubeValue} (Take)`,
        hits: 0,
        cubeAction: 'take',
        boardBefore: cloneBoard(next),
        boardAfter: cloneBoard(next),
        cubeBefore: prevCube,
        cubeAfter: { value: next.cubeValue, owner: next.cubeOwner }
      });
    } else {
      next.over = true;
      next.phase = 'over';
      next.winner = offerer;
      next.winType = 4; // drop
      next.pointsWon = next.cubeValue;
      next.cubeOfferedBy = 0;
      next.history.push({
        turnNo: next.turnNo,
        side: offerer,
        dice: null,
        steps: [],
        notation: `Double ×${next.cubeValue * 2} (Drop)`,
        hits: 0,
        cubeAction: 'drop',
        boardBefore: cloneBoard(next),
        boardAfter: cloneBoard(next),
        cubeBefore: prevCube,
        cubeAfter: prevCube
      });
    }
    return { ok: true, state: next };
  }

  function resignGame(state, resigningSide) {
    if (state.over) return { ok: false };
    const next = cloneState(state);
    next.over = true;
    next.phase = 'over';
    next.winner = -resigningSide;
    next.winType = 4;
    next.pointsWon = next.cubeValue;
    return { ok: true, state: next };
  }

  // ==================== XGID Serialization ====================
  // XGID=<26-char>:<cubeExp>:<cubeOwner>:<turn>:<dice>:<s1>:<s2>:<craw>:<mlen>:<maxCube>
  function toXGID(state) {
    let chars = '';
    // Index 0: Black bar (lowercase a-o for 1-15)
    chars += state.bar[1] > 0 ? String.fromCharCode(96 + state.bar[1]) : '-';
    // Indices 1..24: Points 1..24 (points[0..23]): White uppercase A-O, Black lowercase a-o
    for (let i = 0; i < 24; i++) {
      const v = state.points[i];
      if (v > 0) chars += String.fromCharCode(64 + v);
      else if (v < 0) chars += String.fromCharCode(96 + (-v));
      else chars += '-';
    }
    // Index 25: White bar (uppercase A-O)
    chars += state.bar[0] > 0 ? String.fromCharCode(64 + state.bar[0]) : '-';

    const cubeExp = Math.round(Math.log2(Math.max(1, state.cubeValue || 1)));
    const cubeOwner = state.cubeOwner || 0;
    const turn = state.turn === WHITE ? 1 : -1;
    const diceStr = state.phase === 'cube' ? 'D' : (state.dice ? `${state.dice[0]}${state.dice[1]}` : '00');
    return `XGID=${chars}:${cubeExp}:${cubeOwner}:${turn}:${diceStr}:0:0:0:0:10`;
  }

  function fromXGID(str) {
    const m = String(str || '').trim().match(/XGID=([A-Oa-o\-]{26}):(\d+):(-?1|0):(-?1):([0-6]{2}|D):(\d+):(\d+):(\d+):(\d+):(\d+)/);
    if (!m) return { ok: false, error: 'Invalid XGID' };
    const pos = m[1];
    const cubeExp = Number(m[2]);
    const cubeOwner = Number(m[3]);
    const turn = Number(m[4]) === -1 ? BLACK : WHITE;
    const diceStr = m[5];

    const points = new Array(24).fill(0);
    const bar = [0, 0];
    let wTotal = 0, bTotal = 0;

    if (pos[0] >= 'a' && pos[0] <= 'o') { bar[1] = pos.charCodeAt(0) - 96; bTotal += bar[1]; }
    if (pos[25] >= 'A' && pos[25] <= 'O') { bar[0] = pos.charCodeAt(25) - 64; wTotal += bar[0]; }
    for (let i = 0; i < 24; i++) {
      const ch = pos[i + 1];
      if (ch >= 'A' && ch <= 'O') { points[i] = ch.charCodeAt(0) - 64; wTotal += points[i]; }
      else if (ch >= 'a' && ch <= 'o') { points[i] = -(ch.charCodeAt(0) - 96); bTotal += -points[i]; }
    }
    if (wTotal > 15 || bTotal > 15) return { ok: false, error: 'Too many checkers in XGID' };
    const off = [15 - wTotal, 15 - bTotal];

    const st = createInitialState({ skipOpening: true, useCube: cubeExp > 0 || cubeOwner !== 0 });
    st.points = points;
    st.bar = bar;
    st.off = off;
    st.turn = turn;
    st.cubeValue = Math.pow(2, Math.min(6, cubeExp));
    st.cubeOwner = cubeOwner;
    if (diceStr === 'D') {
      st.useCube = true;
      st.phase = 'cube';
      st.cubeOfferedBy = turn;
    } else if (diceStr !== '00' && diceStr[0] >= '1' && diceStr[0] <= '6' && diceStr[1] >= '1' && diceStr[1] <= '6') {
      const d1 = Number(diceStr[0]), d2 = Number(diceStr[1]);
      st.dice = [d1, d2];
      st.remainingDice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
      st.phase = 'move';
      st.turnStartBoard = cloneBoard(st);
    } else {
      st.phase = 'roll';
    }
    const win = checkWinner(st);
    if (win) {
      st.over = true; st.phase = 'over'; st.winner = win.winner; st.winType = win.winType; st.pointsWon = win.winType * st.cubeValue;
    }
    return { ok: true, state: st };
  }

  // ==================== GNUBG Position ID Serialization ====================
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  function toGnubgPositionID(state) {
    // Player on roll first (points 1..24 from their view + bar), then opponent
    const bits = [];
    const sides = state.turn === WHITE ? [WHITE, BLACK] : [BLACK, WHITE];
    for (const s of sides) {
      for (let i = 0; i < 24; i++) {
        const idx = s === WHITE ? i : 23 - i;
        const v = state.points[idx];
        const cnt = (s === WHITE && v > 0) ? v : (s === BLACK && v < 0 ? -v : 0);
        for (let k = 0; k < cnt; k++) bits.push(1);
        bits.push(0);
      }
      const bCnt = state.bar[sideIndex(s)];
      for (let k = 0; k < bCnt; k++) bits.push(1);
      bits.push(0);
    }
    while (bits.length < 80) bits.push(0);
    const bytes = new Uint8Array(10);
    for (let i = 0; i < 80; i++) {
      if (bits[i]) bytes[i >> 3] |= (1 << (i & 7));
    }
    // Base64 encode 10 bytes -> 14 chars (no padding)
    let out = '';
    for (let i = 0; i < 10; i += 3) {
      const b0 = bytes[i];
      const b1 = i + 1 < 10 ? bytes[i + 1] : 0;
      const b2 = i + 2 < 10 ? bytes[i + 2] : 0;
      out += B64[b0 >> 2];
      out += B64[((b0 & 3) << 4) | (b1 >> 4)];
      if (i + 1 < 10) out += B64[((b1 & 15) << 2) | (b2 >> 6)];
      if (i + 2 < 10) out += B64[b2 & 63];
    }
    return out;
  }

  function fromGnubgPositionID(idStr, turnOverride) {
    const clean = String(idStr || '').trim().replace(/^Position ID:\s*/i, '').split(/\s+/)[0];
    if (!/^[A-Za-z0-9+/]{14}$/.test(clean)) return { ok: false, error: 'Invalid GNUBG Position ID' };
    const vals = [];
    for (let i = 0; i < 14; i++) vals.push(B64.indexOf(clean[i]));
    const bytes = new Uint8Array(10);
    let bi = 0;
    for (let i = 0; i < 14; i += 4) {
      const v0 = vals[i], v1 = vals[i + 1];
      const v2 = i + 2 < 14 ? vals[i + 2] : 0;
      const v3 = i + 3 < 14 ? vals[i + 3] : 0;
      if (bi < 10) bytes[bi++] = (v0 << 2) | (v1 >> 4);
      if (bi < 10 && i + 2 < 14) bytes[bi++] = ((v1 & 15) << 4) | (v2 >> 2);
      if (bi < 10 && i + 3 < 14) bytes[bi++] = ((v2 & 3) << 6) | v3;
    }
    const turn = turnOverride === BLACK ? BLACK : WHITE;
    const sides = turn === WHITE ? [WHITE, BLACK] : [BLACK, WHITE];
    const points = new Array(24).fill(0);
    const bar = [0, 0];
    let bitPos = 0;
    const getBit = () => {
      if (bitPos >= 80) return 0;
      const b = (bytes[bitPos >> 3] >> (bitPos & 7)) & 1;
      bitPos++;
      return b;
    };
    let totals = [0, 0];
    for (const s of sides) {
      const sIdx = sideIndex(s);
      for (let i = 0; i < 24; i++) {
        let cnt = 0;
        while (getBit() === 1) { cnt++; if (cnt > 15) return { ok: false, error: 'Corrupt Position ID' }; }
        if (cnt > 0) {
          const idx = s === WHITE ? i : 23 - i;
          if (points[idx] !== 0) return { ok: false, error: 'Overlapping checkers in Position ID' };
          points[idx] = s * cnt;
          totals[sIdx] += cnt;
        }
      }
      let bCnt = 0;
      while (getBit() === 1) { bCnt++; if (bCnt > 15) return { ok: false, error: 'Corrupt Bar in Position ID' }; }
      bar[sIdx] = bCnt;
      totals[sIdx] += bCnt;
    }
    if (totals[0] > 15 || totals[1] > 15) return { ok: false, error: 'Too many checkers' };
    const st = createInitialState({ skipOpening: true });
    st.points = points;
    st.bar = bar;
    st.off = [15 - totals[0], 15 - totals[1]];
    st.turn = turn;
    st.phase = 'roll';
    const win = checkWinner(st);
    if (win) { st.over = true; st.phase = 'over'; st.winner = win.winner; st.winType = win.winType; st.pointsWon = win.winType; }
    return { ok: true, state: st };
  }

  // ==================== Text Game Notation Export & Import ====================
  function exportTranscript(state) {
    const lines = [
      `[Game "Backgammon"]`,
      `[XGID "${toXGID(state)}"]`,
      `[GNUBG "${toGnubgPositionID(state)}"]`,
      ''
    ];
    for (let i = 0; i < state.history.length; i++) {
      const h = state.history[i];
      const who = h.side === WHITE ? 'W' : 'B';
      lines.push(`${h.turnNo}. ${who} ${h.notation}`);
    }
    return lines.join('\n');
  }

  function parseMoveText(moveStr, board, side, dice) {
    const clean = moveStr.trim().replace(/,/g, ' ');
    if (!clean || clean === '—' || clean === '-' || /^pass$/i.test(clean) || /^cannot/i.test(clean)) {
      return [];
    }
    const tokens = clean.split(/\s+/);
    const expanded = [];
    for (const tok of tokens) {
      const m = tok.match(/^(bar|\d+)\/(off|\d+)(\*?)(?:\((\d+)\))?$/i);
      if (!m) return null;
      const fromRaw = m[1].toLowerCase();
      const toRaw = m[2].toLowerCase();
      const rep = m[4] ? Number(m[4]) : 1;
      const fromIdx = fromRaw === 'bar' ? BAR : (side === WHITE ? Number(fromRaw) - 1 : 24 - Number(fromRaw));
      const toIdx = toRaw === 'off' ? OFF : (side === WHITE ? Number(toRaw) - 1 : 24 - Number(toRaw));
      for (let r = 0; r < rep; r++) expanded.push({ from: fromIdx, to: toIdx });
    }
    // Match against legal turns by resulting board state or step sequence
    const legal = generateLegalTurns(board, side, dice);
    const rem = dice[0] === dice[1] ? [dice[0], dice[0], dice[0], dice[0]] : [dice[0], dice[1]];
    const work = cloneBoard(board);
    const steps = [];
    for (const seg of expanded) {
      const dist = seg.from === BAR
        ? (side === WHITE ? 24 - seg.to : seg.to + 1)
        : (seg.to === OFF
          ? (side === WHITE ? seg.from + 1 : 24 - seg.from)
          : Math.abs(seg.from - seg.to));
      // Find a matching die (exact or over-bear)
      let dieIdx = rem.indexOf(dist);
      if (dieIdx < 0 && seg.to === OFF) {
        dieIdx = rem.findIndex(d => d >= dist);
      }
      if (dieIdx < 0) {
        // Could be a combined move like 24/13 using 6+5! Try splitting via legal turns.
        return matchCombinedMove(expanded, board, side, dice, legal);
      }
      const die = rem[dieIdx];
      rem.splice(dieIdx, 1);
      const hit = seg.to !== OFF && ((side === WHITE && work.points[seg.to] === -1) || (side === BLACK && work.points[seg.to] === 1));
      const step = { from: seg.from, to: seg.to, die, hit };
      applyStepMut(work, side, step);
      steps.push(step);
    }
    const key = boardKey(work);
    const found = legal.find(t => t.key === key);
    return found ? steps : null;
  }

  function matchCombinedMove(expanded, board, side, dice, legal) {
    // Try matching by checking which legal turn moves the exact net checkers from->to
    for (const t of legal) {
      // Simulate net delta of expanded (ignoring intermediate hits)
      const deltaExp = new Array(26).fill(0); // 0..23 points, 24=bar, 25=off
      for (const s of expanded) {
        const fi = s.from === BAR ? 24 : s.from;
        const ti = s.to === OFF ? 25 : s.to;
        deltaExp[fi]--;
        deltaExp[ti]++;
      }
      const deltaTurn = new Array(26).fill(0);
      for (const s of t.steps) {
        const fi = s.from === BAR ? 24 : s.from;
        const ti = s.to === OFF ? 25 : s.to;
        deltaTurn[fi]--;
        deltaTurn[ti]++;
      }
      let same = true;
      for (let i = 0; i < 26; i++) {
        if (deltaExp[i] !== deltaTurn[i]) { same = false; break; }
      }
      if (same) return t.steps;
    }
    return null;
  }

  function importAny(text) {
    const raw = String(text || '').trim();
    if (!raw) return { ok: false, error: 'Empty input' };

    // 1. Check for move lines (transcript)
    const moveLines = [];
    const lineRe = /^\s*(?:\d+[.)]\s*)?([WB])?\s*([1-6])([1-6]):\s*(.*)$/i;
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(lineRe);
      if (m) moveLines.push({ who: m[1] ? m[1].toUpperCase() : null, d1: Number(m[2]), d2: Number(m[3]), moveStr: m[4].trim() });
    }
    if (moveLines.length > 0) {
      // Check if an initial XGID is present before moves? Usually standard start if moves exist.
      let st = createInitialState({ skipOpening: true, firstTurn: moveLines[0].who === 'B' ? BLACK : WHITE });
      for (let i = 0; i < moveLines.length; i++) {
        const ml = moveLines[i];
        if (ml.who) st.turn = ml.who === 'B' ? BLACK : WHITE;
        const rolled = applyRoll(st, ml.d1, ml.d2);
        if (!rolled.ok) return { ok: false, error: `Line ${i + 1}: ${rolled.error}` };
        st = rolled.state;
        const steps = parseMoveText(ml.moveStr, st, st.turn, st.dice);
        if (!steps) return { ok: false, error: `Line ${i + 1}: Illegal move "${ml.moveStr}"` };
        const committed = commitTurn(st, steps);
        if (!committed.ok) return { ok: false, error: `Line ${i + 1}: ${committed.error}` };
        st = committed.state;
      }
      return { ok: true, state: st, kind: 'transcript' };
    }

    // 2. Check for XGID anywhere in text
    const xgidMatch = raw.match(/XGID=[A-Oa-o\-]{26}:\d+:-?[01]:-?1:(?:[0-6]{2}|D):\d+:\d+:\d+:\d+:\d+/);
    if (xgidMatch) {
      const res = fromXGID(xgidMatch[0]);
      if (res.ok) return { ok: true, state: res.state, kind: 'xgid' };
      return res;
    }

    // 3. Check for GNUBG Position ID (14 base64 chars)
    const gnuMatch = raw.match(/(?:Position ID:\s*)?([A-Za-z0-9+/]{14})(?:\s|$)/);
    if (gnuMatch) {
      const res = fromGnubgPositionID(gnuMatch[1]);
      if (res.ok) return { ok: true, state: res.state, kind: 'gnubg' };
      return res;
    }

    return { ok: false, error: 'Unrecognized format (use XGID, GNUBG Position ID, or move transcript)' };
  }

  // ==================== Exact 6-Point 1-Sided Bear-off DP ====================
  // Computes exact probability distribution of rolls remaining to bear off all checkers
  // for any pure home-board position (c0..c5 on points 1..6). Memoized!
  const bearoffMemo = new Map();

  function encodeBearoffKey(c) {
    // 6 counts each 0..15 -> 24 bits!
    return c[0] | (c[1] << 4) | (c[2] << 8) | (c[3] << 12) | (c[4] << 16) | (c[5] << 20);
  }

  function getBearoffDist(c) {
    const key = encodeBearoffKey(c);
    if (key === 0) return [1]; // 0 rolls remaining with prob 1
    const cached = bearoffMemo.get(key);
    if (cached) return cached;

    // Exact 6-point <=15-checker state space has at most C(21,6) = 54,264 states; never thrash!
    // For speed during real-time search, use exact DP when total checkers <= 8 (at most C(14,6)=3003 states, <5ms!)

    // Generate optimal 1-sided move for each of the 21 rolls (minimizing expected rolls)
    const dist = new Array(22).fill(0);
    for (let r = 0; r < 21; r++) {
      const [d1, d2, w] = ALL_21_ROLLS[r];
      const bestNextDist = bestBearoffRoll(c, d1, d2);
      const pw = w / 36;
      for (let k = 0; k < bestNextDist.length && k + 1 < dist.length; k++) {
        dist[k + 1] += bestNextDist[k] * pw;
      }
    }
    // Trim trailing zeros
    let last = dist.length - 1;
    while (last > 0 && dist[last] < 1e-9) last--;
    const trimmed = dist.slice(0, last + 1);
    bearoffMemo.set(key, trimmed);
    return trimmed;
  }

  function expectedRolls(dist) {
    let e = 0;
    for (let k = 1; k < dist.length; k++) e += k * dist[k];
    return e;
  }

  function applyOneDieBearoff(c, die) {
    // Return list of next 6-element arrays reachable by 1 die in pure 1-sided bearoff
    const out = [];
    let highest = -1;
    for (let i = 5; i >= 0; i--) { if (c[i] > 0) { highest = i; break; } }
    if (highest < 0) return [c];
    for (let i = highest; i >= 0; i--) {
      if (c[i] === 0) continue;
      const target = i - die;
      if (target >= 0) {
        const nc = c.slice();
        nc[i]--;
        nc[target]++;
        out.push(nc);
      } else if (target === -1 || i === highest) {
        const nc = c.slice();
        nc[i]--;
        out.push(nc);
      }
    }
    return out;
  }

  function bestBearoffRoll(c, d1, d2) {
    const seen = new Set();
    let bestDist = null;
    let bestExp = Infinity;

    const evalLeaf = (nc) => {
      const k = encodeBearoffKey(nc);
      if (seen.has(k)) return;
      seen.add(k);
      const d = getBearoffDist(nc);
      const e = expectedRolls(d);
      if (e < bestExp) { bestExp = e; bestDist = d; }
    };

    if (d1 === d2) {
      // 4 identical dice
      let frontier = new Map([[encodeBearoffKey(c), c]]);
      for (let step = 0; step < 4; step++) {
        const nextF = new Map();
        for (const cur of frontier.values()) {
          const nexts = applyOneDieBearoff(cur, d1);
          for (const nc of nexts) nextF.set(encodeBearoffKey(nc), nc);
        }
        frontier = nextF;
      }
      for (const nc of frontier.values()) evalLeaf(nc);
    } else {
      for (const [a, b] of [[d1, d2], [d2, d1]]) {
        const n1 = applyOneDieBearoff(c, a);
        for (const c1 of n1) {
          const n2 = applyOneDieBearoff(c1, b);
          for (const c2 of n2) evalLeaf(c2);
        }
      }
    }
    return bestDist || getBearoffDist(c);
  }

  // Exact 1-sided bearoff win/gammon probability when both players are in their home boards (no contact)
  function evaluateExactBearoff(board, onRoll) {
    if (!allInHomeBoard(board, WHITE) || !allInHomeBoard(board, BLACK)) return null;
    const wC = [board.points[0] > 0 ? board.points[0] : 0, board.points[1] > 0 ? board.points[1] : 0,
                board.points[2] > 0 ? board.points[2] : 0, board.points[3] > 0 ? board.points[3] : 0,
                board.points[4] > 0 ? board.points[4] : 0, board.points[5] > 0 ? board.points[5] : 0];
    const bC = [board.points[23] < 0 ? -board.points[23] : 0, board.points[22] < 0 ? -board.points[22] : 0,
                board.points[21] < 0 ? -board.points[21] : 0, board.points[20] < 0 ? -board.points[20] : 0,
                board.points[19] < 0 ? -board.points[19] : 0, board.points[18] < 0 ? -board.points[18] : 0];

    const myC = onRoll === WHITE ? wC : bC;
    const oppC = onRoll === WHITE ? bC : wC;
    const myTot = myC[0] + myC[1] + myC[2] + myC[3] + myC[4] + myC[5];
    const oppTot = oppC[0] + oppC[1] + oppC[2] + oppC[3] + oppC[4] + oppC[5];
    // Use exact DP for <= 8 checkers each (instant <3ms, max 3003 states); fast race formula above 8
    if (myTot > 8 || oppTot > 8) return null;
    const myDist = getBearoffDist(myC);
    const oppDist = getBearoffDist(oppC);

    // onRoll moves first, so onRoll wins if myRolls <= oppRolls
    let win = 0;
    for (let i = 0; i < myDist.length; i++) {
      let oppSlower = 0;
      for (let j = i; j < oppDist.length; j++) oppSlower += oppDist[j];
      win += myDist[i] * oppSlower;
    }
    // Gammon approximation in pure bearoff (only possible if opponent has 0 off)
    let winG = 0, loseG = 0;
    if (board.off[sideIndex(-onRoll)] === 0) {
      // Opponent hasn't borne off any yet; rough gammon chance if we finish in <= 3 rolls while opp needs >= 7
      const oppRem = oppC.reduce((a, b) => a + b, 0);
      if (oppRem === 15) {
        for (let i = 1; i < myDist.length && i <= 3; i++) {
          let oppSlow = 0;
          for (let j = i + 4; j < oppDist.length; j++) oppSlow += oppDist[j];
          winG += myDist[i] * oppSlow * 0.65;
        }
      }
    }
    if (board.off[sideIndex(onRoll)] === 0) {
      const myRem = myC.reduce((a, b) => a + b, 0);
      if (myRem === 15) {
        for (let j = 1; j < oppDist.length && j <= 3; j++) {
          let mySlow = 0;
          for (let i = j + 4; i < myDist.length; i++) mySlow += myDist[i];
          loseG += oppDist[j] * mySlow * 0.65;
        }
      }
    }
    win = Math.max(0, Math.min(1, win));
    winG = Math.max(0, Math.min(win, winG));
    loseG = Math.max(0, Math.min(1 - win, loseG));
    const equity = (2 * win - 1) + (winG - loseG);
    return { win, winG, winBG: 0, loseG, loseBG: 0, equity, exactBearoff: true };
  }

  function hasContact(board) {
    if (board.bar[0] > 0 || board.bar[1] > 0) return true;
    let wBack = -1, bBack = 24;
    for (let i = 23; i >= 0; i--) { if (board.points[i] > 0) { wBack = i; break; } }
    for (let i = 0; i < 24; i++) { if (board.points[i] < 0) { bBack = i; break; } }
    return wBack > bBack;
  }

  const api = {
    WHITE, BLACK, BAR, OFF, ALL_21_ROLLS,
    sideIndex, initialPoints, createInitialState, cloneBoard, cloneState,
    countCheckers, pipCount, allInHomeBoard, hasContact,
    getSingleDieSteps, applyStepMut, undoStepMut, boardKey,
    generateLegalTurns, getLegalInteractiveSteps,
    checkWinner, classifyWinType, formatPoint, formatStepsNotation,
    applyOpeningRoll, applyRoll, applyInteractiveStep, undoPendingStep, commitTurn,
    canOfferDouble, offerDouble, respondDouble, resignGame,
    toXGID, fromXGID, toGnubgPositionID, fromGnubgPositionID,
    exportTranscript, importAny,
    getBearoffDist, evaluateExactBearoff
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BackgammonEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
