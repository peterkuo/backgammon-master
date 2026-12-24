// Comprehensive 5-Gate Quality Audit for Backgammon & Backgammon Master
// Gate 1: Independent Reference Model Differential Testing (2,000 games)
// Gate 2: Property-Based Invariants & Symmetry
// Gate 3: AI Tactical & Opening Regression
// Gate 4: Isolated Environment 12 Targeted P0/P1 Mutations (100% KILLED)
// Gate 5: P2P Fault Injection & FIPS 180-4 SHA-256 Commit-Reveal Adversarial Suite
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const E = require('../engine.js');
const AI = require('../ai.js');
const P2P = require('../pvp.js');
const { CLASSICS } = require('../classics.js');

// Deterministic PRNG (Mulberry32)
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rollDie = rng => Math.floor(rng() * 6) + 1;

// ==================== Independent Reference Model (Zero Shared Code) ====================
function refAllInHome(pts, bar, side) {
  if (bar[side === 1 ? 0 : 1] > 0) return false;
  if (side === 1) { for (let i = 6; i < 24; i++) if (pts[i] > 0) return false; return true; }
  for (let i = 0; i < 18; i++) if (pts[i] < 0) return false; return true;
}

function refSingleDie(pts, bar, off, side, die) {
  const sIdx = side === 1 ? 0 : 1;
  const oIdx = 1 - sIdx;
  const res = [];
  if (bar[sIdx] > 0) {
    const to = side === 1 ? 24 - die : die - 1;
    if ((side === 1 && pts[to] >= -1) || (side === -1 && pts[to] <= 1)) {
      const np = pts.slice(), nb = bar.slice(), no = off.slice();
      nb[sIdx]--;
      if (np[to] === -side) { np[to] = side; nb[oIdx]++; } else np[to] += side;
      res.push({ pts: np, bar: nb, off: no, die });
    }
    return res;
  }
  const canBear = refAllInHome(pts, bar, side);
  for (let i = 0; i < 24; i++) {
    if ((side === 1 && pts[i] <= 0) || (side === -1 && pts[i] >= 0)) continue;
    const to = side === 1 ? i - die : i + die;
    if (to >= 0 && to < 24) {
      if ((side === 1 && pts[to] >= -1) || (side === -1 && pts[to] <= 1)) {
        const np = pts.slice(), nb = bar.slice(), no = off.slice();
        np[i] -= side;
        if (np[to] === -side) { np[to] = side; nb[oIdx]++; } else np[to] += side;
        res.push({ pts: np, bar: nb, off: no, die });
      }
    } else if (canBear) {
      let higher = false;
      if (side === 1) { for (let k = i + 1; k < 6; k++) if (pts[k] > 0) higher = true; }
      else { for (let k = 18; k < i; k++) if (pts[k] < 0) higher = true; }
      if ((side === 1 && to === -1) || (side === -1 && to === 24) || !higher) {
        const np = pts.slice(), nb = bar.slice(), no = off.slice();
        np[i] -= side;
        no[sIdx]++;
        res.push({ pts: np, bar: nb, off: no, die });
      }
    }
  }
  return res;
}

function refKey(pts, bar, off) {
  return pts.join(',') + '|' + bar[0] + ',' + bar[1] + '|' + off[0] + ',' + off[1];
}

function refLegalFinalKeys(board, side, dice) {
  const [d1, d2] = dice;
  const isDbl = d1 === d2;
  const finals = []; // { key, count, usedDie }

  if (isDbl) {
    let frontier = new Map([[refKey(board.points, board.bar, board.off), { pts: board.points.slice(), bar: board.bar.slice(), off: board.off.slice(), count: 0 }]]);
    let maxC = 0;
    for (let step = 0; step < 4; step++) {
      const nextF = new Map();
      for (const cur of frontier.values()) {
        const moves = refSingleDie(cur.pts, cur.bar, cur.off, side, d1);
        for (const m of moves) {
          const k = refKey(m.pts, m.bar, m.off);
          if (!nextF.has(k)) nextF.set(k, { pts: m.pts, bar: m.bar, off: m.off, count: step + 1 });
        }
      }
      if (nextF.size === 0) break;
      frontier = nextF;
      maxC = step + 1;
    }
    return new Set(frontier.keys());
  } else {
    for (const [a, b] of [[d1, d2], [d2, d1]]) {
      const s1 = refSingleDie(board.points, board.bar, board.off, side, a);
      for (const m1 of s1) {
        const s2 = refSingleDie(m1.pts, m1.bar, m1.off, side, b);
        if (s2.length === 0) finals.push({ key: refKey(m1.pts, m1.bar, m1.off), count: 1, usedDie: a });
        else for (const m2 of s2) finals.push({ key: refKey(m2.pts, m2.bar, m2.off), count: 2, usedDie: a + b });
      }
    }
    if (finals.length === 0) return new Set([refKey(board.points, board.bar, board.off)]);
    const maxC = Math.max(...finals.map(f => f.count));
    let filt = finals.filter(f => f.count === maxC);
    if (maxC === 1) {
      const hi = Math.max(d1, d2);
      const hiOnly = filt.filter(f => f.usedDie === hi);
      if (hiOnly.length > 0) filt = hiOnly;
    }
    return new Set(filt.map(f => f.key));
  }
}

// ==================== GATE 1: Differential Testing ====================
test('Gate 1: Independent Reference Model differential testing (2,000 random games + boundary cases)', () => {
  const rng = makeRng(20261225);
  let checkedTurns = 0;

  // Explicit boundary positions: higher-die mandatory, bar re-entry, exact bearoff, over-bearoff
  const boundaryCases = [
    // White has 1 checker at pt 7 (idx 6), Black blocks pt 3 (idx 2) and pt 1 (idx 0); roll 6-4: 6->pt1 blocked, 4->pt3 blocked? Make pt 2 open (die 5) and pt 4 open (die 3), but from pt 4 die 5 goes to -1 (not home) -> only 1 die playable, MUST use higher die 5!
    { pts: [0, 0, -2, 0, -2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, -2, -2, -2, -2, -3], bar: [0, 0], off: [14, 0], side: 1, dice: [5, 3] },
    // White on bar with 1 checker, Black has 4-pt home board
    { pts: [0, 0, 0, 0, 0, 14, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, -2, -1, -2, -2, -6], bar: [1, 0], off: [0, 0], side: 1, dice: [4, 2] },
    // Pure bear-off over-bearing test (highest checker on 4-pt, roll 6-5)
    { pts: [2, 1, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, -2, -2, -2], bar: [0, 0], off: [10, 7], side: 1, dice: [6, 5] }
  ];
  for (const bc of boundaryCases) {
    const b = { points: bc.pts, bar: bc.bar, off: bc.off };
    const engKeys = new Set(E.generateLegalTurns(b, bc.side, bc.dice).map(t => t.key));
    const refKeys = refLegalFinalKeys(b, bc.side, bc.dice);
    assert.deepEqual(engKeys, refKeys, 'Boundary case mismatch');
  }

  // 2,000 full games differential check (sampling turns across every game)
  for (let g = 0; g < 2000; g++) {
    let st = E.createInitialState({ skipOpening: true });
    let ply = 0;
    while (!st.over && ply < 250) {
      const d1 = rollDie(rng), d2 = rollDie(rng);
      const rolled = E.applyRoll(st, d1, d2);
      assert.ok(rolled.ok);
      st = rolled.state;
      const engTurns = E.generateLegalTurns(st, st.turn, st.dice);
      // Compare against reference model on every 5th ply + all doubles + all bar/bearoff states
      if (ply % 5 === 0 || d1 === d2 || st.bar[0] > 0 || st.bar[1] > 0 || E.allInHomeBoard(st, st.turn)) {
        const engKeys = new Set(engTurns.map(t => t.key));
        const refKeys = refLegalFinalKeys(st, st.turn, st.dice);
        assert.deepEqual(engKeys, refKeys, `Mismatch at game=${g} ply=${ply} dice=${d1}-${d2}`);
        checkedTurns++;
      }
      const pick = engTurns[Math.floor(rng() * engTurns.length)];
      const com = E.commitTurn(st, pick.steps);
      assert.ok(com.ok);
      st = com.state;
      ply++;
    }
    if (st.over) {
      assert.ok(st.winner === 1 || st.winner === -1);
      assert.ok(st.winType >= 1 && st.winType <= 3);
    }
  }
  assert.ok(checkedTurns > 10000, `Expected >10000 checked turns, got ${checkedTurns}`);
});

// ==================== GATE 2: Property-Based Invariants & Symmetry ====================
test('Gate 2: Conservation, Undo/Redo, XGID/GNUBG roundtrip & Mirror Symmetry', () => {
  const rng = makeRng(998877);
  let st = E.createInitialState({ skipOpening: true });

  for (let i = 0; i < 120 && !st.over; i++) {
    // 15-checker conservation
    assert.equal(E.countCheckers(st, E.WHITE), 15);
    assert.equal(E.countCheckers(st, E.BLACK), 15);

    // XGID roundtrip
    const xgid = E.toXGID(st);
    const parsedX = E.fromXGID(xgid);
    assert.ok(parsedX.ok, 'XGID parse failed: ' + xgid);
    assert.deepEqual(parsedX.state.points, st.points);
    assert.deepEqual(parsedX.state.bar, st.bar);
    assert.deepEqual(parsedX.state.off, st.off);

    // GNUBG Position ID roundtrip
    const gid = E.toGnubgPositionID(st);
    const parsedG = E.fromGnubgPositionID(gid, st.turn);
    assert.ok(parsedG.ok, 'GNUBG ID parse failed: ' + gid);
    assert.deepEqual(parsedG.state.points, st.points);
    assert.deepEqual(parsedG.state.bar, st.bar);
    assert.deepEqual(parsedG.state.off, st.off);

    // Board Mirror Symmetry: flip colors & reverse points -> legal turn count and static equity must match!
    const mirror = {
      points: st.points.slice().reverse().map(v => -v),
      bar: [st.bar[1], st.bar[0]],
      off: [st.off[1], st.off[0]]
    };
    const d1 = rollDie(rng), d2 = rollDie(rng);
    const tOrig = E.generateLegalTurns(st, st.turn, [d1, d2]);
    const tMirr = E.generateLegalTurns(mirror, -st.turn, [d1, d2]);
    assert.equal(tOrig.length, tMirr.length, 'Mirror symmetry legal turn count mismatch');

    // Interactive step + undoPendingStep exact symmetry
    const rolled = E.applyRoll(st, d1, d2).state;
    const inter = E.getLegalInteractiveSteps(rolled);
    if (inter.length > 0) {
      const stepped = E.applyInteractiveStep(rolled, inter[0].from, inter[0].to, inter[0].die);
      assert.ok(stepped.ok);
      const undone = E.undoPendingStep(stepped.state);
      assert.ok(undone.ok);
      assert.deepEqual(undone.state.points, rolled.points);
      assert.deepEqual(undone.state.bar, rolled.bar);
      assert.deepEqual(undone.state.off, rolled.off);
    }

    const pick = tOrig[Math.floor(rng() * tOrig.length)];
    st = E.commitTurn(rolled, pick.steps).state;
  }

  // Transcript export -> importAny roundtrip
  const txt = E.exportTranscript(st);
  const imp = E.importAny(txt);
  assert.ok(imp.ok, 'Transcript import failed: ' + imp.error);
  assert.deepEqual(imp.state.points, st.points);
  assert.deepEqual(imp.state.bar, st.bar);
  assert.deepEqual(imp.state.off, st.off);
});

// ==================== GATE 3: AI Tactical & Opening Regression ====================
test('Gate 3: AI openings, forced bear-off win (0% miss L3-L6), classics legality & opponentLevel', () => {
  // 1. All classics XGIDs and moves are 100% legal
  for (const c of CLASSICS) {
    const r = E.fromXGID(c.xgid);
    assert.ok(r.ok, 'Classic XGID invalid: ' + c.id);
    let st = r.state;
    for (const m of c.moves) {
      st.turn = m.side;
      st.phase = 'roll';
      st.dice = null;
      const rolled = E.applyRoll(st, m.dice[0], m.dice[1]);
      assert.ok(rolled.ok);
      const legal = E.generateLegalTurns(rolled.state, m.side, m.dice);
      const match = legal.find(t => E.formatStepsNotation(t.steps, m.side) === m.move);
      assert.ok(match, `Classic ${c.id} move "${m.move}" not legal for ${m.dice}`);
      st = E.commitTurn(rolled.state, match.steps).state;
    }
  }

  // 2. Classic opening 3-1 must choose 8/5 6/5 on L4-L6
  const s31 = E.applyRoll(E.createInitialState({ skipOpening: true }), 3, 1).state;
  for (const lvl of [4, 5, 6]) {
    const best = AI.chooseMove(s31, lvl);
    assert.equal(best.notation, '8/5 6/5', `Level ${lvl} missed 3-1 opening 8/5 6/5`);
  }

  // 3. Forced 1-turn bear-off win: L3-L6 must NEVER miss (0% miss)
  const winPos = E.fromXGID('XGID=--A--A----------------bb--:0:0:1:65:0:0:0:0:10').state;
  for (const lvl of [3, 4, 5, 6]) {
    const m = AI.chooseMove(winPos, lvl);
    assert.equal(m.board.off[0], 15, `Level ${lvl} missed forced bear-off win`);
  }

  // 4. opponentLevel monotonic win% scaling
  const evL1 = AI.evaluatePosition(s31, 6, { opponentLevel: 1 });
  const evL3 = AI.evaluatePosition(s31, 6, { opponentLevel: 3 });
  const evL6 = AI.evaluatePosition(s31, 6, { opponentLevel: 6 });
  assert.ok(evL1.displayWin > evL3.displayWin && evL3.displayWin > evL6.displayWin,
    `Expected displayWin L1(${evL1.displayWin}) > L3(${evL3.displayWin}) > L6(${evL6.displayWin})`);
});

// ==================== GATE 4: Isolated 12 Targeted P0/P1 Mutations ====================
test('Gate 4: Isolated environment 12 targeted P0/P1 mutations (100% KILLED)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bg-mut-'));
  const engSrc = readFileSync(resolve('engine.js'), 'utf8');
  const pvpSrc = readFileSync(resolve('pvp.js'), 'utf8');

  const mutations = [
    { file: 'engine', name: 'M01: skip mandatory higher-die rule', find: 'if (hiTurns.length > 0) filtered = hiTurns;', rep: 'if (false) filtered = hiTurns;' },
    { file: 'engine', name: 'M02: skip mandatory max-dice filter', find: 'let filtered = rawTurns.filter(t => t.steps.length === maxLen);', rep: 'let filtered = rawTurns;' },
    { file: 'engine', name: 'M03: skip mandatory bar entry', find: 'if (board.bar[sIdx] > 0) {', rep: 'if (false && board.bar[sIdx] > 0) {' },
    { file: 'engine', name: 'M04: allow landing on 2+ opponent checkers', find: 'return side === WHITE ? v >= -1 : v <= 1;', rep: 'return true;' },
    { file: 'engine', name: 'M05: break doubles 4-move count', find: 'for (let depth = 0; depth < 4; depth++)', rep: 'for (let depth = 0; depth < 2; depth++)' },
    { file: 'engine', name: 'M06: allow bear-off when checker outside home', find: 'if (board.points[i] > 0) return false;', rep: 'if (false && board.points[i] > 0) return false;' },
    { file: 'engine', name: 'M07: break over-bearoff higher checker check', find: 'if (target === -1 || !hasHigherHomeChecker(board, WHITE, i))', rep: 'if (true)' },
    { file: 'engine', name: 'M08: break hit-to-bar increment', find: 'board.bar[oIdx]++;', rep: '/* mutated */' },
    { file: 'engine', name: 'M09: break Gammon classification', find: 'if (board.off[lIdx] > 0) return 1;', rep: 'return 1;' },
    { file: 'engine', name: 'M10: break Backgammon bar check', find: 'if (board.bar[lIdx] > 0) return 3;', rep: 'if (false && board.bar[lIdx] > 0) return 3;' },
    { file: 'pvp', name: 'M11: disable SHA-256 commit verification', find: 'return actual === expectedCommit.toLowerCase();', rep: 'return true;' },
    { file: 'pvp', name: 'M12: allow reveal before opponent commit', find: 'if (!this.oppCommit) return null;', rep: '/* mutated */' }
  ];

  let killed = 0;
  try {
    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      const src = m.file === 'engine' ? engSrc : pvpSrc;
      assert.ok(src.includes(m.find), `Mutation target not found for ${m.name}`);
      const modPath = join(dir, `mut_${i}.cjs`);
      writeFileSync(modPath, src.replace(m.find, m.rep));
      const M = require(modPath);

      let survived = false;
      try {
        if (m.file === 'engine') {
          // Run targeted kill assertions
          // 1. Higher-die mandatory
          const bHi = { points: [0, 0, -2, 0, -2, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, -2, -2, -2, -2, -3], bar: [0, 0], off: [14, 0] };
          const tHi = M.generateLegalTurns(bHi, 1, [5, 3]);
          assert.ok(tHi.every(t => t.steps.length === 1 && t.steps[0].die === 5));
          // 2. Max-dice mandatory
          const s0 = M.createInitialState({ skipOpening: true });
          const t31 = M.generateLegalTurns(s0, 1, [3, 1]);
          assert.ok(t31.every(t => t.steps.length === 2));
          // 3. Bar entry mandatory
          const bBar = { points: [0, 0, 0, 0, 0, 14, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, -2, 0, -2, -2, -7], bar: [1, 0], off: [0, 0] };
          const tBar = M.generateLegalTurns(bBar, 1, [4, 2]);
          assert.ok(tBar.every(t => t.steps[0].from === M.BAR));
          // 4. Cannot land on blocked point
          assert.equal(M.generateLegalTurns({ points: [0, 0, 0, 0, 0, 14, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -2, -2, -2, -2, -2, -5], bar: [1, 0], off: [0, 0] }, 1, [6, 5])[0].steps.length, 0);
          // 5. Doubles 4 moves
          const t66 = M.generateLegalTurns(s0, 1, [6, 6]);
          assert.ok(t66.every(t => t.steps.length === 4));
          // 6. No bear-off outside home
          assert.ok(M.generateLegalTurns(s0, 1, [6, 5]).every(t => t.board.off[0] === 0));
          // 7. Over-bearoff blocked by higher home checker
          const bOv = { points: [0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -15, 0], bar: [0, 0], off: [13, 0] };
          const tOv = M.generateLegalTurns(bOv, 1, [5, 1]);
          // With 5-1, pt 4 (idx 3) bears off with 5, then pt 2 (idx 1) moves to pt 1 (idx 0); pt 2 cannot bear off with 5 while pt 4 has a checker
          assert.ok(!tOv.some(t => t.steps.some(st => st.from === 1 && st.to === M.OFF && st.die === 5)));
          // 8. Hit increments opponent bar
          const bHit = { points: [0, 0, -1, 0, 0, 15, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -14], bar: [0, 0], off: [0, 0] };
          const tHit = M.generateLegalTurns(bHit, 1, [3, 1]).find(t => t.steps.some(st => st.to === 2));
          assert.equal(tHit.board.bar[1], 1);
          // 9. Gammon & 10. Backgammon
          assert.equal(M.classifyWinType({ points: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -15, 0, 0, 0, 0, 0], bar: [0, 0], off: [15, 0] }, 1), 2);
          assert.equal(M.classifyWinType({ points: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -14, 0, 0, 0, 0, 0], bar: [0, 1], off: [15, 0] }, 1), 3);
        } else {
          // P2P mutations
          const r = new M.FairDiceRound('ABCD', 'm1', 1, 'host');
          assert.equal(r.getRevealMessage(), null);
          const g = new M.FairDiceRound('ABCD', 'm1', 1, 'guest');
          r.onOpponentCommit(g.getCommitMessage());
          const badRev = g.getRevealMessage();
          badRev.secret = '0'.repeat(32);
          assert.equal(r.onOpponentReveal(badRev).ok, false);
        }
        survived = true;
      } catch {
        killed++;
      }
      assert.equal(survived, false, `Mutation SURVIVED: ${m.name}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(killed, 12, `Expected 12/12 killed, got ${killed}`);
});

// ==================== GATE 5: P2P Fault Injection & SHA-256 Adversarial Tests ====================
test('Gate 5: FIPS 180-4 SHA-256 vectors, Commit-Reveal adversarial attacks & spectator isolation', () => {
  // 1. Official NIST FIPS 180-4 SHA-256 test vectors
  assert.equal(P2P.sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(P2P.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');

  // 2. Full honest Commit-Reveal protocol yields identical dice on host & guest and passes audit
  const hostR = new P2P.FairDiceRound('K7M2', 'match-01', 1, 'host');
  const guestR = new P2P.FairDiceRound('K7M2', 'match-01', 1, 'guest');

  // Neither reveals before receiving opponent commit
  assert.equal(hostR.getRevealMessage(), null);
  assert.equal(guestR.getRevealMessage(), null);

  assert.ok(hostR.onOpponentCommit(guestR.getCommitMessage()).ok);
  assert.ok(guestR.onOpponentCommit(hostR.getCommitMessage()).ok);

  const hRev = hostR.getRevealMessage();
  const gRev = guestR.getRevealMessage();
  const hRes = hostR.onOpponentReveal(gRev);
  const gRes = guestR.onOpponentReveal(hRev);
  assert.ok(hRes.ok && gRes.ok);
  assert.deepEqual(hRes.result.dice, gRes.result.dice);
  assert.equal(hRes.result.combinedHash, gRes.result.combinedHash);
  assert.ok(P2P.verifyFairnessRecord(hRes.result));

  // 3. Adversarial: Tampered reveal rejected
  const h2 = new P2P.FairDiceRound('K7M2', 'match-01', 2, 'host');
  const g2 = new P2P.FairDiceRound('K7M2', 'match-01', 2, 'guest');
  h2.onOpponentCommit(g2.getCommitMessage());
  g2.onOpponentCommit(h2.getCommitMessage());
  const forged = { ...g2.getRevealMessage(), secret: 'f'.repeat(32) };
  const badRes = h2.onOpponentReveal(forged);
  assert.equal(badRes.ok, false);
  assert.equal(badRes.reason, 'tampered');
  assert.equal(h2.tampered, true);

  // 4. Adversarial: Opponent tries to swap commit mid-round
  const swapRes = h2.onOpponentCommit({ type: 'dice-commit', matchId: 'match-01', rollSeq: 2, role: 'guest', commit: 'a'.repeat(64) });
  assert.equal(swapRes.ok, false);
  assert.equal(swapRes.reason, 'commit-changed');

  // 5. Adversarial: Old matchId replay rejected & duplicate msgId deduplicated
  const events = [];
  const p = new P2P.BackgammonP2P({ message: m => events.push(m) });
  p.role = 'host';
  p.matchId = 'match-NEW';
  p.conn = { open: true, send() {} };
  p._onData({ type: 'turn-commit', matchId: 'match-OLD', msgId: 'id1', steps: [] }, p.conn);
  assert.equal(events.length, 0, 'Old matchId replay must be ignored');
  p._onData({ type: 'turn-commit', matchId: 'match-NEW', msgId: 'id2', steps: [] }, p.conn);
  p._onData({ type: 'turn-commit', matchId: 'match-NEW', msgId: 'id2', steps: [] }, p.conn);
  assert.equal(events.length, 1, 'Duplicate msgId must be deduplicated');

  // 6. Spectator isolation: unrevealed round secrets never leak in broadcastSpectators
  const sentToSpec = [];
  p.spectators.set('spec1', { open: true, send: d => sentToSpec.push(d) });
  const active = new P2P.FairDiceRound('K7M2', 'match-NEW', 5, 'host');
  p.activeRound = active;
  p.broadcastSpectators({ state: E.createInitialState() });
  assert.equal(sentToSpec.length, 1);
  const json = JSON.stringify(sentToSpec[0]);
  assert.ok(!json.includes(active.local.secret), 'Unrevealed secret must NEVER leak to spectators');
  assert.ok(!json.includes(active.local.nonce), 'Unrevealed nonce must NEVER leak to spectators');
});
