// GNU Backgammon 1.00 Neural Network Evaluator (GNU GPL-3.0-or-later)
// Implements GNUbg's exact 6-network architecture (Contact 250-128-5, Race 214-128-5,
// Crashed 250-128-5, and 3 Pruning Nets) + standard feature extraction from GNUbg eval.c.
(function (root) {
  'use strict';

  const E = (typeof module !== 'undefined' && module.exports)
    ? require('../engine.js')
    : root.BackgammonEngine;

  const WHITE = E.WHITE;
  const BLACK = E.BLACK;

  // Base input lookup tables from GNUbg lib/inputs.c
  const INPVEC = [
    [0, 0, 0, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0],
    [0, 0, 1, 0.5], [0, 0, 1, 1.0], [0, 0, 1, 1.5], [0, 0, 1, 2.0],
    [0, 0, 1, 2.5], [0, 0, 1, 3.0], [0, 0, 1, 3.5], [0, 0, 1, 4.0],
    [0, 0, 1, 4.5], [0, 0, 1, 5.0], [0, 0, 1, 5.5], [0, 0, 1, 6.0]
  ];
  const INPVECB = [
    [0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0],
    [1, 1, 1, 0.5], [1, 1, 1, 1.0], [1, 1, 1, 1.5], [1, 1, 1, 2.0],
    [1, 1, 1, 2.5], [1, 1, 1, 3.0], [1, 1, 1, 3.5], [1, 1, 1, 4.0],
    [1, 1, 1, 4.5], [1, 1, 1, 5.0], [1, 1, 1, 5.5], [1, 1, 1, 6.0]
  ];

  // Precompute GNUbg escape tables (anEscapes[0..4095], anEscapes1[0..4095])
  const anEscapes = new Int32Array(4096);
  const anEscapes1 = new Int32Array(4096);
  (function initEscapes() {
    for (let mask = 0; mask < 4096; mask++) {
      let c0 = 0, c1 = 0;
      for (let d1 = 1; d1 <= 6; d1++) {
        for (let d2 = 1; d2 <= 6; d2++) {
          // Can a checker at 0 escape past 1..12 (bit k = point k+1 blocked)?
          const b1 = (mask >> (d1 - 1)) & 1;
          const b2 = (mask >> (d2 - 1)) & 1;
          const b12 = (d1 + d2 <= 12) ? ((mask >> (d1 + d2 - 1)) & 1) : 0;
          if (!b1 || !b2 || (d1 + d2 <= 12 && !b12)) c0++;
          // Escapes1: single die or sum reaches beyond 6
          if ((!b1 && d1 >= 6) || (!b2 && d2 >= 6) || ((!b1 || !b2) && d1 + d2 >= 6 && !b12)) c1++;
        }
      }
      anEscapes[mask] = c0;
      anEscapes1[mask] = c1;
    }
  })();

  function escapes(board, n) {
    let mask = 0;
    for (let i = 0; i < 12; i++) {
      const idx = n - 1 - i;
      if (idx >= 0 && board[idx] > 1) mask |= (1 << i);
    }
    return anEscapes[mask];
  }

  function escapes1(board, n) {
    let mask = 0;
    for (let i = 0; i < 12; i++) {
      const idx = n - 1 - i;
      if (idx >= 0 && board[idx] > 1) mask |= (1 << i);
    }
    return anEscapes1[mask];
  }

  // Convert our BackgammonEngine board into GNUbg TanBoard:
  // anBoard[1] = player on roll (0..23 = their points 1..24, 24 = bar)
  // anBoard[0] = opponent (0..23 = opp's points 1..24, 24 = opp's bar)
  function toTanBoard(board, onRoll) {
    const b0 = new Uint8Array(25); // opponent
    const b1 = new Uint8Array(25); // onRoll
    if (onRoll === WHITE) {
      for (let i = 0; i < 24; i++) {
        const v = board.points[i];
        if (v > 0) b1[i] = v;
        else if (v < 0) b0[23 - i] = -v;
      }
      b1[24] = board.bar[0];
      b0[24] = board.bar[1];
    } else {
      for (let i = 0; i < 24; i++) {
        const v = board.points[i];
        if (v < 0) b1[23 - i] = -v;
        else if (v > 0) b0[i] = v;
      }
      b1[24] = board.bar[1];
      b0[24] = board.bar[0];
    }
    return [b0, b1];
  }

  function classifyPosition(anBoard) {
    let nOppBack = 24;
    while (nOppBack >= 0 && !anBoard[0][nOppBack]) nOppBack--;
    let nBack = 24;
    while (nBack >= 0 && !anBoard[1][nBack]) nBack--;
    if (nBack < 0 || nOppBack < 0) return 'over';
    if (nBack + nOppBack > 22) {
      for (let side = 0; side < 2; side++) {
        const b = anBoard[side];
        let tot = 0;
        for (let i = 0; i < 25; i++) tot += b[i];
        if (tot <= 6) return 'crashed';
        if (b[0] > 1) {
          if (tot <= 6 + b[0]) return 'crashed';
          if (b[1] > 1 && (1 + tot - (b[0] + b[1])) <= 6) return 'crashed';
        } else {
          if (tot <= 6 + (b[1] - 1)) return 'crashed';
        }
      }
      return 'contact';
    }
    return 'race';
  }

  function baseInputs(anBoard, arInput) {
    for (let j = 0; j < 2; j++) {
      const off = j * 100;
      const b = anBoard[j];
      for (let i = 0; i < 24; i++) {
        const v = INPVEC[b[i]];
        const k = off + i * 4;
        arInput[k] = v[0]; arInput[k + 1] = v[1]; arInput[k + 2] = v[2]; arInput[k + 3] = v[3];
      }
      const vb = INPVECB[b[24]];
      arInput[off + 96] = vb[0]; arInput[off + 97] = vb[1]; arInput[off + 98] = vb[2]; arInput[off + 99] = vb[3];
    }
  }

  function menOffAll(b, out, offset) {
    let menOff = 15;
    for (let i = 0; i < 25; i++) menOff -= b[i];
    if (menOff > 10) { out[offset] = 1; out[offset + 1] = 1; out[offset + 2] = (menOff - 10) / 5; }
    else if (menOff > 5) { out[offset] = 1; out[offset + 1] = (menOff - 5) / 5; out[offset + 2] = 0; }
    else { out[offset] = menOff / 5; out[offset + 1] = 0; out[offset + 2] = 0; }
  }

  function menOffNonCrashed(b, out, offset) {
    let menOff = 15;
    for (let i = 0; i < 25; i++) menOff -= b[i];
    if (menOff > 5) { out[offset] = 1; out[offset + 1] = 1; out[offset + 2] = (menOff - 6) / 3; }
    else if (menOff > 2) { out[offset] = 1; out[offset + 1] = (menOff - 3) / 3; out[offset + 2] = 0; }
    else { out[offset] = menOff / 3; out[offset + 1] = 0; out[offset + 2] = 0; }
  }

  // GNUbg MORE_INPUTS (25 features per side, indices 0..24)
  // 0:OFF1 1:OFF2 2:OFF3 3:BREAK_CONTACT 4:BACK_CHEQUER 5:BACK_ANCHOR 6:FORWARD_ANCHOR
  // 7:PIPLOSS 8:P1 9:P2 10:BACKESCAPES 11:ACONTAIN 12:ACONTAIN2 13:CONTAIN 14:CONTAIN2
  // 15:MOBILITY 16:MOMENT2 17:ENTER 18:ENTER2 19:TIMING 20:BACKBONE 21:BACKG 22:BACKG1 23:FREEPIP 24:BACKRESCAPES
  function calculateHalfInputs(b, bOpp, out, off) {
    let nOppBack = 24;
    while (nOppBack >= 0 && !bOpp[nOppBack]) nOppBack--;
    nOppBack = 23 - nOppBack;

    let n = 0;
    for (let i = nOppBack + 1; i < 25; i++) if (b[i]) n += (i + 1 - nOppBack) * b[i];
    out[off + 3] = n / 167.0;

    let p = 0;
    for (let i = 0; i < nOppBack; i++) if (b[i]) p += (i + 1) * b[i];
    out[off + 23] = p / 100.0;

    // Timing
    let t = 24 * b[24], no = b[24];
    let i = 23;
    for (; i >= 12 && i > nOppBack; --i) {
      if (b[i] && b[i] !== 2) { const m = b[i] > 2 ? b[i] - 2 : 1; no += m; t += i * m; }
    }
    for (; i >= 6; --i) { if (b[i]) { no += b[i]; t += i * b[i]; } }
    for (i = 5; i >= 0; --i) {
      if (b[i] > 2) { t += i * (b[i] - 2); no += (b[i] - 2); }
      else if (b[i] < 2) { const m = 2 - b[i]; if (no >= m) { t -= i * m; no -= m; } }
    }
    out[off + 19] = Math.max(0, t) / 100.0;

    // Back chequer, back anchor, forward anchor
    let nBack = 24;
    while (nBack >= 0 && !b[nBack]) nBack--;
    out[off + 4] = nBack / 24.0;
    let backAnc = nBack === 24 ? 23 : nBack;
    while (backAnc >= 0 && b[backAnc] < 2) backAnc--;
    out[off + 5] = Math.max(0, backAnc) / 24.0;

    let fwd = 0;
    for (let j = 18; j <= backAnc; j++) { if (b[j] >= 2) { fwd = 24 - j; break; } }
    if (fwd === 0) {
      for (let j = 17; j >= 12; j--) { if (b[j] >= 2) { fwd = 24 - j; break; } }
    }
    out[off + 6] = fwd === 0 ? 2.0 : fwd / 6.0;

    // Direct & key shot piploss / P1 / P2 approximation
    let np = 0, n1 = 0, n2 = 0;
    for (let d1 = 1; d1 <= 6; d1++) {
      for (let d2 = d1; d2 <= 6; d2++) {
        const w = d1 === d2 ? 1 : 2;
        let hits = 0, maxPip = 0;
        const dirs = d1 === d2 ? [d1] : [d1, d2];
        if (b[24] > 0) {
          for (const d of dirs) {
            if (bOpp[d - 1] === 1) { hits++; if (25 - d > maxPip) maxPip = 25 - d; }
          }
        } else {
          for (let pt = 23; pt >= 1; pt--) {
            if (!b[pt]) continue;
            for (const d of dirs) {
              const target = pt - d;
              if (target >= 0 && bOpp[23 - target] === 1) {
                hits++;
                if (target + 1 > maxPip) maxPip = target + 1;
              }
            }
          }
        }
        if (hits > 0) {
          n1 += w;
          if (hits > 1) n2 += w;
          np += maxPip * w;
        }
      }
    }
    out[off + 7] = np / (12.0 * 36.0);
    out[off + 8] = n1 / 36.0;
    out[off + 9] = n2 / 36.0;

    // Escapes & Containment
    const oppBackPos = Math.max(0, Math.min(23, 23 - nOppBack));
    out[off + 10] = escapes(b, oppBackPos) / 36.0;
    out[off + 24] = escapes1(b, oppBackPos) / 36.0;

    let minEsc = 36;
    let idx = 15;
    for (; idx < 24 - nOppBack && idx < 24; idx++) {
      const e = escapes(b, idx);
      if (e < minEsc) minEsc = e;
    }
    const acon = (36 - minEsc) / 36.0;
    out[off + 11] = acon;
    out[off + 12] = acon * acon;

    if (nOppBack < 0) { idx = 15; minEsc = 36; }
    for (; idx < 24; idx++) {
      const e = escapes(b, idx);
      if (e < minEsc) minEsc = e;
    }
    const con = (36 - minEsc) / 36.0;
    out[off + 13] = con;
    out[off + 14] = con * con;

    // Mobility
    let mob = 0;
    for (let k = 6; k < 25; k++) if (b[k]) mob += (k - 5) * b[k] * escapes(bOpp, k);
    out[off + 15] = mob / 3600.0;

    // Moment2
    let cnt = 0, sum = 0;
    for (let k = 0; k < 25; k++) { cnt += b[k]; sum += k * b[k]; }
    const mean = cnt ? Math.floor((sum + cnt - 1) / cnt) : 0;
    let mCnt = 0, mSum = 0;
    for (let k = mean + 1; k < 25; k++) {
      if (b[k]) { mCnt += b[k]; mSum += b[k] * (k - mean) * (k - mean); }
    }
    out[off + 16] = (mCnt ? Math.floor((mSum + mCnt - 1) / mCnt) : 0) / 400.0;

    // Enter & Enter2
    if (b[24] > 0) {
      let loss = 0;
      const two = b[24] > 1;
      for (let a = 0; a < 6; a++) {
        if (bOpp[a] > 1) {
          loss += 4 * (a + 1);
          for (let c = a + 1; c < 6; c++) {
            if (bOpp[c] > 1) loss += 2 * (a + c + 2);
            else if (two) loss += 2 * (a + 1);
          }
        } else if (two) {
          for (let c = a + 1; c < 6; c++) if (bOpp[c] > 1) loss += 2 * (c + 1);
        }
      }
      out[off + 17] = loss / (36.0 * (49.0 / 6.0));
    } else {
      out[off + 17] = 0;
    }
    let closed = 0;
    for (let a = 0; a < 6; a++) if (bOpp[a] > 1) closed++;
    out[off + 18] = (36 - (closed - 6) * (closed - 6)) / 36.0;

    // Backbone
    let pa = -1, bw = 0, btot = 0;
    for (let npIdx = 23; npIdx > 0; npIdx--) {
      if (b[npIdx] >= 2) {
        if (pa === -1) { pa = npIdx; continue; }
        const d = pa - npIdx;
        const c = d <= 6 ? 11 : (d <= 11 ? 13 - d : 0);
        bw += c * b[pa];
        btot += b[pa];
      }
    }
    out[off + 20] = btot ? (1 - bw / (btot * 11.0)) : 0;

    // Backgame
    let nAc = 0;
    for (let a = 18; a < 24; a++) if (b[a] > 1) nAc++;
    out[off + 21] = 0;
    out[off + 22] = 0;
    if (nAc >= 1) {
      let tot = 0;
      for (let a = 18; a < 25; a++) tot += b[a];
      if (nAc > 1) out[off + 21] = (tot - 3) / 4.0;
      else out[off + 22] = tot / 8.0;
    }
  }

  function calculateRaceInputs(anBoard, arInput) {
    arInput.fill(0);
    for (let side = 0; side < 2; side++) {
      const b = anBoard[side];
      const off = side * 107;
      let menOff = 15;
      for (let i = 0; i < 23; i++) {
        const nc = b[i];
        menOff -= nc;
        const k = off + i * 4;
        arInput[k] = nc === 1 ? 1 : 0;
        arInput[k + 1] = nc === 2 ? 1 : 0;
        arInput[k + 2] = nc >= 3 ? 1 : 0;
        arInput[k + 3] = nc > 3 ? (nc - 3) / 2 : 0;
      }
      if (menOff >= 1 && menOff <= 14) arInput[off + 92 + (menOff - 1)] = 1;
      let nCross = 0;
      for (let k = 1; k < 4; k++) {
        for (let i = 6 * k; i < 6 * k + 6; i++) if (b[i]) nCross += b[i] * k;
      }
      arInput[off + 106] = nCross / 10.0;
    }
  }

  function calculateContactInputs(anBoard, arInput) {
    baseInputs(anBoard, arInput);
    // Note: preserves Gary Wong's original training swap in GNUbg eval.c!
    menOffNonCrashed(anBoard[0], arInput, 200);
    calculateHalfInputs(anBoard[1], anBoard[0], arInput, 200);
    menOffNonCrashed(anBoard[1], arInput, 225);
    calculateHalfInputs(anBoard[0], anBoard[1], arInput, 225);
  }

  function calculateCrashedInputs(anBoard, arInput) {
    baseInputs(anBoard, arInput);
    menOffAll(anBoard[1], arInput, 200);
    calculateHalfInputs(anBoard[1], anBoard[0], arInput, 200);
    menOffAll(anBoard[0], arInput, 225);
    calculateHalfInputs(anBoard[0], anBoard[1], arInput, 225);
  }

  // Neural net forward pass (matches GNUbg lib/neuralnet.c Evaluate)
  const hiddenBuf = new Float32Array(128);
  const inputBuf = new Float32Array(250);

  function evalNet(net, inputs) {
    const cIn = net.cInput;
    const cHid = net.cHidden;
    const cOut = net.cOutput;
    const hw = net.hw;
    const ow = net.ow;
    const ht = net.ht;
    const ot = net.ot;

    for (let j = 0; j < cHid; j++) hiddenBuf[j] = ht[j];
    for (let i = 0; i < cIn; i++) {
      const v = inputs[i];
      if (v === 0) continue;
      const base = i * cHid;
      if (v === 1) {
        for (let j = 0; j < cHid; j++) hiddenBuf[j] += hw[base + j];
      } else {
        for (let j = 0; j < cHid; j++) hiddenBuf[j] += hw[base + j] * v;
      }
    }
    const bh = -net.rBetaHidden;
    for (let j = 0; j < cHid; j++) {
      hiddenBuf[j] = 1.0 / (1.0 + Math.exp(bh * hiddenBuf[j]));
    }
    const out = new Float32Array(cOut);
    const bo = -net.rBetaOutput;
    for (let i = 0; i < cOut; i++) {
      let sum = ot[i];
      const base = i * cHid;
      for (let j = 0; j < cHid; j++) sum += hiddenBuf[j] * ow[base + j];
      out[i] = 1.0 / (1.0 + Math.exp(bo * sum));
    }
    return out;
  }

  // Binary loader for vendor/gnubg-weights.bin
  let nets = null; // [nnContact, nnRace, nnCrashed, nnpContact, nnpCrashed, nnpRace]
  let loadPromise = null;

  function parseWeightsBuffer(arrayBuffer) {
    const dv = new DataView(arrayBuffer);
    const magic = dv.getUint32(0, true);
    if (magic !== 0x474e5542) throw Error('Invalid GNUbg weights magic');
    const count = dv.getUint32(4, true);
    let off = 8;
    const parsed = [];
    for (let n = 0; n < count; n++) {
      const cInput = dv.getUint32(off, true); off += 4;
      const cHidden = dv.getUint32(off, true); off += 4;
      const cOutput = dv.getUint32(off, true); off += 4;
      const rBetaHidden = dv.getFloat32(off, true); off += 4;
      const rBetaOutput = dv.getFloat32(off, true); off += 4;
      const nHW = cInput * cHidden;
      const nOW = cHidden * cOutput;
      const hw = new Float32Array(arrayBuffer.slice(off, off + nHW * 4)); off += nHW * 4;
      const ow = new Float32Array(arrayBuffer.slice(off, off + nOW * 4)); off += nOW * 4;
      const ht = new Float32Array(arrayBuffer.slice(off, off + cHidden * 4)); off += cHidden * 4;
      const ot = new Float32Array(arrayBuffer.slice(off, off + cOutput * 4)); off += cOutput * 4;
      parsed.push({ cInput, cHidden, cOutput, rBetaHidden, rBetaOutput, hw, ow, ht, ot });
    }
    nets = parsed;
    return nets;
  }

  async function gunzipBytes(bytes) {
    const ds = new DecompressionStream('gzip');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const res = new Response(ds.readable);
    return await res.arrayBuffer();
  }

  async function ensureLoaded() {
    if (nets) return true;
    if (loadPromise) return loadPromise;
    loadPromise = (async () => {
      // 1. Offline embedded base64 gzipped weights (for offline.html)
      if (typeof window !== 'undefined' && window.__BG_MASTER_WEIGHTS_GZ_B64__) {
        const binStr = atob(window.__BG_MASTER_WEIGHTS_GZ_B64__);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        const ab = await gunzipBytes(bytes);
        parseWeightsBuffer(ab);
        return true;
      }
      // 2. Node.js synchronous fallback (for calibrate-levels.mjs & tests)
      if (typeof module !== 'undefined' && module.exports) {
        const fs = require('node:fs');
        const path = require('node:path');
        const buf = fs.readFileSync(path.join(__dirname, 'gnubg-weights.bin'));
        parseWeightsBuffer(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
        return true;
      }
      // 3. Browser fetch from ./vendor/gnubg-weights.bin
      if (typeof fetch === 'function') {
        const res = await fetch('./vendor/gnubg-weights.bin');
        if (!res.ok) throw Error('Failed to load gnubg-weights.bin');
        const ab = await res.arrayBuffer();
        parseWeightsBuffer(ab);
        return true;
      }
      return false;
    })();
    return loadPromise;
  }

  function loadSyncNode() {
    if (nets) return true;
    if (typeof module !== 'undefined' && module.exports) {
      const fs = require('node:fs');
      const path = require('node:path');
      const buf = fs.readFileSync(path.join(__dirname, 'gnubg-weights.bin'));
      parseWeightsBuffer(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
      return true;
    }
    return false;
  }

  function isReady() {
    return !!nets;
  }

  // Evaluate position using GNU Backgammon 1.00 Neural Network (0-ply / full net or pruning net)
  function evaluateBoard(board, onRoll, usePruning) {
    const winCheck = E.checkWinner(board);
    if (winCheck) {
      const isMyWin = winCheck.winner === onRoll;
      const wt = winCheck.winType;
      return {
        win: isMyWin ? 1 : 0,
        winG: isMyWin && wt >= 2 ? 1 : 0,
        winBG: isMyWin && wt === 3 ? 1 : 0,
        loseG: !isMyWin && wt >= 2 ? 1 : 0,
        loseBG: !isMyWin && wt === 3 ? 1 : 0,
        equity: isMyWin ? wt : -wt
      };
    }

    // Exact 6-point Bear-off DP when both players are in home board
    const exact = E.evaluateExactBearoff(board, onRoll);
    if (exact) return exact;

    if (!nets) return null;

    const anBoard = toTanBoard(board, onRoll);
    const cls = classifyPosition(anBoard);
    let out;

    if (usePruning) {
      baseInputs(anBoard, inputBuf);
      const pNet = cls === 'race' ? nets[5] : (cls === 'crashed' ? nets[4] : nets[3]);
      out = evalNet(pNet, inputBuf);
    } else if (cls === 'race') {
      calculateRaceInputs(anBoard, inputBuf);
      out = evalNet(nets[1], inputBuf);
    } else if (cls === 'crashed') {
      calculateCrashedInputs(anBoard, inputBuf);
      out = evalNet(nets[2], inputBuf);
    } else {
      calculateContactInputs(anBoard, inputBuf);
      out = evalNet(nets[0], inputBuf);
    }

    const win = out[0];
    const winG = Math.min(win, out[1]);
    const winBG = Math.min(winG, out[2]);
    const loseG = Math.min(1 - win, out[3]);
    const loseBG = Math.min(loseG, out[4]);
    const equity = (2 * win - 1) + (winG - loseG) + (winBG - loseBG);
    return { win, winG, winBG, loseG, loseBG, equity, nnClass: cls };
  }

  const api = {
    ensureLoaded,
    loadSyncNode,
    isReady,
    parseWeightsBuffer,
    evaluateBoard
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GnuBGNN = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
