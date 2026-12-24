// Backgammon L1-L6 Monotonic Level Calibration Gate (Paired Duplicate Dice Seeds)
// Verifies:
// 1. Adjacent win rates (L2>L1, L3>L2, L4>L3, L5>L4, L6>L5) in 65%-92%
// 2. L3-L6 forced 1-turn bear-off win miss rate = 0%
// 3. L4-L6 determinism (5 repeated evaluations = 100% identical)
// 4. Latency P95: L1-L5 <= 400ms, L6 <= 1000ms
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const E = require('../engine.js');
const AI = require('../ai.js');

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function genDiceSeq(seed, len) {
  const rng = makeRng(seed);
  const seq = [];
  for (let i = 0; i < len; i++) {
    seq.push([Math.floor(rng() * 6) + 1, Math.floor(rng() * 6) + 1]);
  }
  return seq;
}

function playSingleGame(whiteLvl, blackLvl, diceSeq, moveRng, latencies) {
  let st = E.createInitialState({ skipOpening: true });
  let ply = 0;
  while (!st.over && ply < diceSeq.length) {
    const [d1, d2] = diceSeq[ply++];
    st = E.applyRoll(st, d1, d2).state;
    const lvl = st.turn === E.WHITE ? whiteLvl : blackLvl;
    const t0 = performance.now();
    const mv = AI.chooseMove(st, lvl, { rng: moveRng });
    const dt = performance.now() - t0;
    if (latencies[lvl]) latencies[lvl].push(dt);
    st = E.commitTurn(st, mv ? mv.steps : []).state;
  }
  return st.over ? st.winner : (E.pipCount(st, E.WHITE) < E.pipCount(st, E.BLACK) ? E.WHITE : E.BLACK);
}

// Paired duplicate match: each pair plays the exact same dice sequence with colors swapped,
// dramatically reducing dice-luck variance!
function matchPair(highLvl, lowLvl, pairs, latencies) {
  let highWins = 0;
  let total = 0;
  const moveRng = makeRng(highLvl * 1000 + lowLvl * 17 + 42);
  for (let p = 0; p < pairs; p++) {
    const seq = genDiceSeq(10000 + highLvl * 500 + p, 220);
    // Game A: high=White, low=Black
    const wA = playSingleGame(highLvl, lowLvl, seq, moveRng, latencies);
    if (wA === E.WHITE) highWins++;
    total++;
    // Game B: high=Black, low=White (exact same dice sequence!)
    const wB = playSingleGame(lowLvl, highLvl, seq, moveRng, latencies);
    if (wB === E.BLACK) highWins++;
    total++;
  }
  return { highWins, total, rate: highWins / total };
}

function p95(arr) {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * 0.95))];
}

const PAIRS = Number(process.env.CAL_PAIRS || 25); // 50 paired games per adjacent matchup
const latencies = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };

console.log(`=== Backgammon Level Calibration (${PAIRS * 2} paired games / matchup) ===`);
let allOk = true;
const results = [];

for (let lvl = 2; lvl <= 6; lvl++) {
  const res = matchPair(lvl, lvl - 1, PAIRS, latencies);
  const pct = (res.rate * 100).toFixed(1);
  const pass = res.rate >= 0.65 && res.rate <= 0.92;
  if (!pass) allOk = false;
  results.push({ pair: `L${lvl} vs L${lvl - 1}`, pct, wins: res.highWins, total: res.total, pass });
  console.log(`  L${lvl} vs L${lvl - 1}: ${res.highWins}/${res.total} (${pct}%) ${pass ? 'PASS' : 'OUT-OF-RANGE (65-92%)'}`);
}

// Determinism check for L4-L6 (5 repeats on midgame position)
const detState = E.applyRoll(E.createInitialState({ skipOpening: true }), 4, 3).state;
for (const lvl of [4, 5, 6]) {
  const first = AI.chooseMove(detState, lvl).notation;
  for (let r = 0; r < 4; r++) {
    const again = AI.chooseMove(detState, lvl).notation;
    assert.equal(again, first, `Level ${lvl} non-deterministic!`);
  }
}
console.log('  Determinism L4-L6 (5 repeats): 100% PASS');

// Forced bear-off miss check L3-L6
const winPos = E.fromXGID('XGID=--A--A----------------bb--:0:0:1:65:0:0:0:0:10').state;
for (const lvl of [3, 4, 5, 6]) {
  const mv = AI.chooseMove(winPos, lvl);
  assert.equal(mv.board.off[0], 15, `Level ${lvl} missed forced bear-off win`);
}
console.log('  Forced bear-off L3-L6 miss rate: 0% PASS');

// Latency P95 check
for (let lvl = 1; lvl <= 6; lvl++) {
  const val = p95(latencies[lvl]);
  const limit = lvl <= 5 ? 400 : 1000;
  const pass = val <= limit;
  if (!pass) allOk = false;
  console.log(`  L${lvl} P95 latency: ${val.toFixed(1)}ms (limit ${limit}ms) ${pass ? 'PASS' : 'FAIL'}`);
}

if (!allOk) {
  console.error('CALIBRATION FAILED — tune level parameters!');
  process.exit(1);
}
console.log('ALL CALIBRATION GATES PASSED!');
