// Backgammon P2P Networking & FIPS 180-4 SHA-256 Commit-Reveal Fair Dice (MIT License)
// Zero-server WebRTC P2P via PeerJS Cloud, 4-char room code, up to 8 read-only spectators,
// cryptographic Commit-Reveal dice protocol preventing loaded dice, opponent-consent undo & AI assist.
(function (root) {
  'use strict';

  // ==================== Pure JS FIPS 180-4 SHA-256 ====================
  // Works synchronously in any context (including file:// offline and HTTP LAN where crypto.subtle is unavailable)
  const K256 = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function utf8Bytes(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return new Uint8Array(out);
  }

  function sha256Hex(message) {
    const msg = typeof message === 'string' ? utf8Bytes(message) : message;
    const bitLen = msg.length * 8;
    const padLen = ((msg.length + 9 + 63) & ~63);
    const buf = new Uint8Array(padLen);
    buf.set(msg);
    buf[msg.length] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
    dv.setUint32(padLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let off = 0; off < padLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ ((~e) & g);
        const t1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const hs = [h0, h1, h2, h3, h4, h5, h6, h7];
    return hs.map(v => v.toString(16).padStart(8, '0')).join('');
  }

  function randomHex(byteCount) {
    const arr = new Uint8Array(byteCount || 16);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    let hex = '';
    for (let i = 0; i < arr.length; i++) hex += arr[i].toString(16).padStart(2, '0');
    return hex;
  }

  // ==================== Commit-Reveal Fair Dice Protocol ====================
  // Canonical commitment string:
  // `bg-roll-v1|${roomCode}|${matchId}|${rollSeq}|${role}|${secret}|${nonce}`
  function makeCommitPayload(roomCode, matchId, rollSeq, role, secret, nonce) {
    return `bg-roll-v1|${roomCode}|${matchId}|${rollSeq}|${role}|${secret}|${nonce}`;
  }

  function createLocalCommit(roomCode, matchId, rollSeq, role) {
    const secret = randomHex(16); // 128-bit roll entropy
    const nonce = randomHex(16);  // 128-bit blinding nonce
    const commit = sha256Hex(makeCommitPayload(roomCode, matchId, rollSeq, role, secret, nonce));
    return { roomCode, matchId, rollSeq, role, secret, nonce, commit };
  }

  function verifyCommit(roomCode, matchId, rollSeq, role, secret, nonce, expectedCommit) {
    if (typeof secret !== 'string' || typeof nonce !== 'string' || typeof expectedCommit !== 'string') return false;
    if (!/^[0-9a-f]{32}$/i.test(secret) || !/^[0-9a-f]{32}$/i.test(nonce) || !/^[0-9a-f]{64}$/i.test(expectedCommit)) {
      return false;
    }
    const actual = sha256Hex(makeCommitPayload(roomCode, matchId, rollSeq, role, secret, nonce));
    return actual === expectedCommit.toLowerCase();
  }

  // Unbiased derivation of two dice (1..6, 1..6) using rejection sampling over SHA-256 stream
  // Both host and guest compute identical dice from (hostSecret, guestSecret, hostNonce, guestNonce, rollSeq)
  function deriveFairDice(roomCode, matchId, rollSeq, hostSecret, hostNonce, guestSecret, guestNonce) {
    const dice = [];
    let counter = 0;
    while (dice.length < 2) {
      const hash = sha256Hex(`bg-dice-v1|${roomCode}|${matchId}|${rollSeq}|${hostSecret}|${hostNonce}|${guestSecret}|${guestNonce}|${counter++}`);
      for (let i = 0; i < 64 && dice.length < 2; i += 2) {
        const byteVal = parseInt(hash.slice(i, i + 2), 16);
        if (byteVal < 252) { // 252 = 42 * 6 -> 100% uniform, zero modulo bias!
          dice.push((byteVal % 6) + 1);
        }
      }
    }
    const combinedHash = sha256Hex(`bg-dice-v1|${roomCode}|${matchId}|${rollSeq}|${hostSecret}|${hostNonce}|${guestSecret}|${guestNonce}|0`);
    return { dice, combinedHash };
  }

  // Stateful FairDiceRound controller (pure logic, testable without WebRTC!)
  class FairDiceRound {
    constructor(roomCode, matchId, rollSeq, myRole) {
      this.roomCode = roomCode;
      this.matchId = matchId;
      this.rollSeq = rollSeq;
      this.myRole = myRole; // 'host' | 'guest'
      this.oppRole = myRole === 'host' ? 'guest' : 'host';
      this.local = createLocalCommit(roomCode, matchId, rollSeq, myRole);
      this.oppCommit = null;
      this.oppSecret = null;
      this.oppNonce = null;
      this.revealedLocal = false;
      this.result = null;
      this.tampered = false;
      this.error = null;
    }

    getCommitMessage() {
      return {
        type: 'dice-commit',
        matchId: this.matchId,
        rollSeq: this.rollSeq,
        role: this.myRole,
        commit: this.local.commit
      };
    }

    onOpponentCommit(msg) {
      if (!msg || msg.matchId !== this.matchId || msg.rollSeq !== this.rollSeq || msg.role !== this.oppRole) {
        return { ok: false, reason: 'mismatch' };
      }
      if (typeof msg.commit !== 'string' || !/^[0-9a-f]{64}$/i.test(msg.commit)) {
        return { ok: false, reason: 'invalid-commit' };
      }
      if (this.oppCommit && this.oppCommit !== msg.commit.toLowerCase()) {
        this.tampered = true;
        this.error = 'Opponent attempted to change commit';
        return { ok: false, reason: 'commit-changed' };
      }
      this.oppCommit = msg.commit.toLowerCase();
      return { ok: true, canReveal: true };
    }

    getRevealMessage() {
      if (!this.oppCommit) return null; // NEVER reveal before receiving opponent's commit!
      this.revealedLocal = true;
      return {
        type: 'dice-reveal',
        matchId: this.matchId,
        rollSeq: this.rollSeq,
        role: this.myRole,
        secret: this.local.secret,
        nonce: this.local.nonce
      };
    }

    onOpponentReveal(msg) {
      if (!this.oppCommit) return { ok: false, reason: 'reveal-before-commit' };
      if (!msg || msg.matchId !== this.matchId || msg.rollSeq !== this.rollSeq || msg.role !== this.oppRole) {
        return { ok: false, reason: 'mismatch' };
      }
      if (!verifyCommit(this.roomCode, this.matchId, this.rollSeq, this.oppRole, msg.secret, msg.nonce, this.oppCommit)) {
        this.tampered = true;
        this.error = 'SHA-256 Commit-Reveal verification failed!';
        return { ok: false, reason: 'tampered' };
      }
      this.oppSecret = msg.secret;
      this.oppNonce = msg.nonce;

      const hostS = this.myRole === 'host' ? this.local.secret : this.oppSecret;
      const hostN = this.myRole === 'host' ? this.local.nonce : this.oppNonce;
      const guestS = this.myRole === 'guest' ? this.local.secret : this.oppSecret;
      const guestN = this.myRole === 'guest' ? this.local.nonce : this.oppNonce;
      const hostC = this.myRole === 'host' ? this.local.commit : this.oppCommit;
      const guestC = this.myRole === 'guest' ? this.local.commit : this.oppCommit;

      const derived = deriveFairDice(this.roomCode, this.matchId, this.rollSeq, hostS, hostN, guestS, guestN);
      this.result = {
        rollSeq: this.rollSeq,
        matchId: this.matchId,
        roomCode: this.roomCode,
        dice: derived.dice,
        combinedHash: derived.combinedHash,
        hostCommit: hostC,
        guestCommit: guestC,
        hostSecret: hostS,
        hostNonce: hostN,
        guestSecret: guestS,
        guestNonce: guestN,
        verified: true
      };
      return { ok: true, result: this.result };
    }
  }

  // Verify a recorded fairness log entry independently (for audit UI / end-of-game check)
  function verifyFairnessRecord(rec) {
    if (!rec) return false;
    const okH = verifyCommit(rec.roomCode, rec.matchId, rec.rollSeq, 'host', rec.hostSecret, rec.hostNonce, rec.hostCommit);
    const okG = verifyCommit(rec.roomCode, rec.matchId, rec.rollSeq, 'guest', rec.guestSecret, rec.guestNonce, rec.guestCommit);
    if (!okH || !okG) return false;
    const derived = deriveFairDice(rec.roomCode, rec.matchId, rec.rollSeq, rec.hostSecret, rec.hostNonce, rec.guestSecret, rec.guestNonce);
    return derived.dice[0] === rec.dice[0] && derived.dice[1] === rec.dice[1] && derived.combinedHash === rec.combinedHash;
  }

  // ==================== PeerJS P2P Room Manager ====================
  const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const PEER_PREFIX = 'taione-bg-v1-';
  const MAX_SPECTATORS = 8;

  function generateRoomCode() {
    let code = '';
    const bytes = new Uint8Array(4);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (let i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 256);
    for (let i = 0; i < 4; i++) code += ROOM_CHARS[bytes[i] % ROOM_CHARS.length];
    return code;
  }

  function loadPeerJsScript() {
    return new Promise((resolve, reject) => {
      if (typeof root.Peer !== 'undefined') return resolve(root.Peer);
      const s = document.createElement('script');
      s.setAttribute('src', 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js');
      s.onload = () => root.Peer ? resolve(root.Peer) : reject(new Error('PeerJS load failed'));
      s.onerror = () => reject(new Error('PeerJS network error'));
      document.head.appendChild(s);
    });
  }

  class BackgammonP2P {
    constructor(handlers) {
      this.handlers = handlers || {};
      this.peer = null;
      this.conn = null; // opponent DataConnection
      this.spectators = new Map(); // peerId -> DataConnection (host only)
      this.role = null; // 'host' | 'guest' | 'spectator'
      this.roomCode = '';
      this.matchId = '';
      this.rollSeq = 0;
      this.activeRound = null;
      this.seenMsgIds = new Set();
      this.heartbeatTimer = null;
      this.lastPong = 0;
      this.connected = false;
      this.closed = false;
    }

    emit(name, payload) {
      if (this.handlers && typeof this.handlers[name] === 'function') {
        this.handlers[name](payload);
      }
    }

    async hostRoom(customCode) {
      this.destroy();
      this.closed = false;
      this.role = 'host';
      this.roomCode = (customCode || generateRoomCode()).toUpperCase();
      this.matchId = randomHex(8);
      this.rollSeq = 0;
      this.seenMsgIds.clear();

      const PeerCtor = await loadPeerJsScript();
      return new Promise((resolve, reject) => {
        const peer = new PeerCtor(PEER_PREFIX + this.roomCode, { debug: 0 });
        this.peer = peer;
        peer.on('open', () => {
          this.emit('room-open', { roomCode: this.roomCode, matchId: this.matchId, role: 'host' });
          resolve({ roomCode: this.roomCode, matchId: this.matchId });
        });
        peer.on('connection', (conn) => this._handleIncomingConn(conn));
        peer.on('error', (err) => {
          this.emit('error', { code: err.type || 'peer-error', message: err.message });
          reject(err);
        });
        peer.on('disconnected', () => {
          if (!this.closed) this.emit('self-offline', {});
        });
      });
    }

    async joinRoom(roomCode, asSpectator) {
      this.destroy();
      this.closed = false;
      this.role = asSpectator ? 'spectator' : 'guest';
      this.roomCode = String(roomCode || '').trim().toUpperCase();
      this.seenMsgIds.clear();

      const PeerCtor = await loadPeerJsScript();
      return new Promise((resolve, reject) => {
        const peer = new PeerCtor(undefined, { debug: 0 });
        this.peer = peer;
        peer.on('open', () => {
          const conn = peer.connect(PEER_PREFIX + this.roomCode, {
            reliable: true,
            metadata: { role: this.role }
          });
          this.conn = conn;
          conn.on('open', () => {
            this.connected = true;
            this.lastPong = Date.now();
            this._startHeartbeat();
            this.sendToPeer({ type: 'hello', role: this.role });
            this.emit('connected', { roomCode: this.roomCode, role: this.role });
            resolve({ roomCode: this.roomCode, role: this.role });
          });
          conn.on('data', (data) => this._onData(data, conn));
          conn.on('close', () => this._onDisconnect());
          conn.on('error', (err) => this.emit('error', { code: 'conn-error', message: String(err) }));
        });
        peer.on('error', (err) => {
          this.emit('error', { code: err.type || 'peer-error', message: err.message });
          reject(err);
        });
      });
    }

    _handleIncomingConn(conn) {
      const reqRole = conn.metadata && conn.metadata.role === 'spectator' ? 'spectator' : 'guest';
      if (reqRole === 'guest' && !this.conn) {
        this.conn = conn;
        conn.on('open', () => {
          this.connected = true;
          this.lastPong = Date.now();
          this._startHeartbeat();
          this.sendToPeer({ type: 'welcome', matchId: this.matchId, roomCode: this.roomCode });
          this.emit('connected', { roomCode: this.roomCode, role: 'host' });
        });
        conn.on('data', (data) => this._onData(data, conn));
        conn.on('close', () => this._onDisconnect());
      } else {
        // Spectator slot (up to 8)
        if (this.spectators.size >= MAX_SPECTATORS) {
          conn.on('open', () => {
            conn.send({ type: 'room-full' });
            setTimeout(() => conn.close(), 150);
          });
          return;
        }
        conn.on('open', () => {
          this.spectators.set(conn.peer, conn);
          this.emit('spectators', { count: this.spectators.size });
          this.emit('spectator-joined', { peerId: conn.peer, conn });
        });
        conn.on('close', () => {
          this.spectators.delete(conn.peer);
          this.emit('spectators', { count: this.spectators.size });
        });
      }
    }

    _startHeartbeat() {
      if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = setInterval(() => {
        if (!this.connected || this.closed) return;
        this.sendToPeer({ type: 'ping', ts: Date.now() });
        if (Date.now() - this.lastPong > 15000) {
          const selfOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
          this.emit(selfOffline ? 'self-offline' : 'opponent-timeout', {});
        }
      }, 4000);
    }

    _onDisconnect() {
      if (this.closed) return;
      this.connected = false;
      if (this.heartbeatTimer) { clearInterval(this.heartbeatTimer); this.heartbeatTimer = null; }
      const selfOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      this.emit(selfOffline ? 'self-offline' : 'opponent-disconnected', {});
    }

    sendToPeer(msg) {
      if (!this.conn || !this.conn.open) return false;
      const packet = { ...msg, msgId: msg.msgId || randomHex(6), matchId: msg.matchId || this.matchId };
      try {
        this.conn.send(packet);
        return true;
      } catch {
        return false;
      }
    }

    // Broadcast ONLY public state to spectators — NEVER send unrevealed secrets/nonces!
    broadcastSpectators(publicSnapshot) {
      if (this.role !== 'host') return;
      const safePacket = { type: 'spectator-sync', snapshot: publicSnapshot, matchId: this.matchId };
      for (const conn of this.spectators.values()) {
        if (conn.open) {
          try { conn.send(safePacket); } catch { /* ignore */ }
        }
      }
    }

    // Start a Commit-Reveal fair dice round
    startFairRoll(seqOverride) {
      if (this.role !== 'host' && this.role !== 'guest') return null;
      this.rollSeq = seqOverride != null ? seqOverride : (this.rollSeq + 1);
      const round = new FairDiceRound(this.roomCode, this.matchId, this.rollSeq, this.role);
      this.activeRound = round;
      this.sendToPeer(round.getCommitMessage());
      return round;
    }

    _onData(data, conn) {
      if (!data || typeof data !== 'object' || typeof data.type !== 'string') return;
      // Ignore spectator messages on host
      if (this.role === 'host' && conn !== this.conn) return;
      if (data.type === 'ping') { this.sendToPeer({ type: 'pong', ts: data.ts }); return; }
      if (data.type === 'pong') { this.lastPong = Date.now(); return; }
      this.lastPong = Date.now();

      // Deduplicate by msgId
      if (data.msgId) {
        if (this.seenMsgIds.has(data.msgId)) return;
        this.seenMsgIds.add(data.msgId);
        if (this.seenMsgIds.size > 500) {
          const first = this.seenMsgIds.values().next().value;
          this.seenMsgIds.delete(first);
        }
      }

      if (data.type === 'welcome' && this.role === 'guest') {
        this.matchId = data.matchId;
        this.emit('welcome', data);
        return;
      }
      if (data.type === 'spectator-sync' && this.role === 'spectator') {
        this.emit('spectator-sync', data.snapshot);
        return;
      }

      // Guard against old-match replay
      if (this.matchId && data.matchId && data.matchId !== this.matchId) return;

      if (data.type === 'dice-commit') {
        if (!this.activeRound || this.activeRound.rollSeq !== data.rollSeq) {
          // Opponent initiated rollSeq; join the same round!
          this.rollSeq = data.rollSeq;
          this.activeRound = new FairDiceRound(this.roomCode, this.matchId, this.rollSeq, this.role);
          this.sendToPeer(this.activeRound.getCommitMessage());
        }
        const res = this.activeRound.onOpponentCommit(data);
        if (!res.ok) {
          this.emit('fairness-tamper', { reason: res.reason, round: this.activeRound });
          return;
        }
        if (res.canReveal && !this.activeRound.revealedLocal) {
          this.sendToPeer(this.activeRound.getRevealMessage());
        }
        return;
      }

      if (data.type === 'dice-reveal') {
        if (!this.activeRound || this.activeRound.rollSeq !== data.rollSeq) return;
        const res = this.activeRound.onOpponentReveal(data);
        if (!res.ok) {
          this.emit('fairness-tamper', { reason: res.reason, round: this.activeRound });
          return;
        }
        if (!this.activeRound.revealedLocal) {
          this.sendToPeer(this.activeRound.getRevealMessage());
        }
        this.emit('fair-dice', res.result);
        return;
      }

      // Forward gameplay / consent packets (move, cube, undo-req, undo-res, assist-req, assist-res, resign, new-game)
      this.emit('message', data);
    }

    destroy() {
      this.closed = true;
      this.connected = false;
      if (this.heartbeatTimer) { clearInterval(this.heartbeatTimer); this.heartbeatTimer = null; }
      if (this.conn) { try { this.conn.close(); } catch {} this.conn = null; }
      for (const c of this.spectators.values()) { try { c.close(); } catch {} }
      this.spectators.clear();
      if (this.peer) { try { this.peer.destroy(); } catch {} this.peer = null; }
      this.activeRound = null;
    }
  }

  const api = {
    sha256Hex,
    randomHex,
    makeCommitPayload,
    createLocalCommit,
    verifyCommit,
    deriveFairDice,
    FairDiceRound,
    verifyFairnessRecord,
    generateRoomCode,
    BackgammonP2P,
    MAX_SPECTATORS
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BackgammonP2P = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
