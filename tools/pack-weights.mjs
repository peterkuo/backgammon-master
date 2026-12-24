// Converts GNU Backgammon 1.00 ASCII gnubg.weights into compact binary Float32 (vendor/gnubg-weights.bin)
// GNU Backgammon weights are licensed under GNU GPL-3.0-or-later.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const raw = readFileSync('vendor/gnubg.weights.raw', 'utf8');
const tokens = raw.split(/\s+/).filter(Boolean);
if (tokens[0] !== 'GNU' || tokens[1] !== 'Backgammon') {
  throw Error('Unexpected gnubg.weights header');
}
let pos = 3; // skip "GNU Backgammon 1.00"
const nets = [];

while (pos < tokens.length) {
  const cInput = Number(tokens[pos++]);
  const cHidden = Number(tokens[pos++]);
  const cOutput = Number(tokens[pos++]);
  pos++; // nTrained
  const rBetaHidden = Number(tokens[pos++]);
  const rBetaOutput = Number(tokens[pos++]);

  const nHW = cInput * cHidden;
  const nOW = cHidden * cOutput;
  const hw = new Float32Array(nHW);
  const ow = new Float32Array(nOW);
  const ht = new Float32Array(cHidden);
  const ot = new Float32Array(cOutput);

  for (let i = 0; i < nHW; i++) hw[i] = Number(tokens[pos++]);
  for (let i = 0; i < nOW; i++) ow[i] = Number(tokens[pos++]);
  for (let i = 0; i < cHidden; i++) ht[i] = Number(tokens[pos++]);
  for (let i = 0; i < cOutput; i++) ot[i] = Number(tokens[pos++]);

  nets.push({ cInput, cHidden, cOutput, rBetaHidden, rBetaOutput, hw, ow, ht, ot });
}

// Binary format:
// [uint32 magic 'GNUB'] [uint32 numNets]
// For each net: [uint32 cInput, cHidden, cOutput] [float32 rBetaHidden, rBetaOutput] [float32 hw, ow, ht, ot]
let totalBytes = 8;
for (const n of nets) {
  totalBytes += 20 + (n.hw.length + n.ow.length + n.ht.length + n.ot.length) * 4;
}
const buf = new ArrayBuffer(totalBytes);
const dv = new DataView(buf);
let off = 0;
dv.setUint32(off, 0x474e5542, true); off += 4;
dv.setUint32(off, nets.length, true); off += 4;

for (const n of nets) {
  dv.setUint32(off, n.cInput, true); off += 4;
  dv.setUint32(off, n.cHidden, true); off += 4;
  dv.setUint32(off, n.cOutput, true); off += 4;
  dv.setFloat32(off, n.rBetaHidden, true); off += 4;
  dv.setFloat32(off, n.rBetaOutput, true); off += 4;
  for (const arr of [n.hw, n.ow, n.ht, n.ot]) {
    new Uint8Array(buf, off, arr.byteLength).set(new Uint8Array(arr.buffer));
    off += arr.byteLength;
  }
}

const bin = Buffer.from(buf);
writeFileSync('vendor/gnubg-weights.bin', bin);
const gz = gzipSync(bin, { level: 9 });
console.log(`Packed ${nets.length} GNUbg nets: raw=${(bin.length / 1024).toFixed(1)} KB, gzip=${(gz.length / 1024).toFixed(1)} KB`);
for (const n of nets) {
  console.log(`  net ${n.cInput} -> ${n.cHidden} -> ${n.cOutput} (beta=${n.rBetaHidden}/${n.rBetaOutput})`);
}
