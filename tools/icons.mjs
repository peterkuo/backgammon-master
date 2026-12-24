// Backgammon emblem icon (original artwork: pine-green frame, triangular point + ivory & ebony checkers).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const nx = x / n;
      const ny = y / n;
      // Calm pine green border, warm cream inner board
      let color = 0x38574a;
      if (nx > 0.11 && nx < 0.89 && ny > 0.11 && ny < 0.89) {
        color = 0xf4f1e8;
        // Two classic triangular points from top & bottom
        const tx = Math.abs(nx - 0.35);
        if (ny < 0.56 && tx < (0.56 - ny) * 0.34) color = 0xb8523d;
        const bx = Math.abs(nx - 0.65);
        if (ny > 0.44 && bx < (ny - 0.44) * 0.34) color = 0x38574a;
      }
      // Ivory checker (bottom-left) & Ebony checker (top-right)
      const d1 = Math.hypot(nx - 0.35, ny - 0.68);
      const d2 = Math.hypot(nx - 0.65, ny - 0.32);
      if (d1 < 0.145) color = d1 > 0.12 ? 0xc2ab87 : 0xfbf6ea;
      if (d2 < 0.145) color = d2 > 0.12 ? 0x5c4f42 : 0x2c2a26;
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
