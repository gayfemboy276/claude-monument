// Rasterises assets/claude-mark.svg into a signed-distance texture
// (public/claude-mark-sdf.png, 8-bit grayscale). Runs at prebuild; skips when
// the PNG is newer than its inputs. No dependencies: a tiny SVG path parser,
// brute-force exact distance to the flattened outline, and a minimal PNG writer.
//
// Encoding (shared with src/shaders/starburst.ts via markSdf.json):
//   texel value v in 0..1  ->  d = (v - 0.5) * 2 * range, in viewBox units,
//   positive inside the mark. The texture covers the viewBox plus `pad` units
//   on every side so the outside falloff has room.
//
// Source: the Claude symbol SVG (Wikimedia Commons "Claude_AI_symbol.svg",
// fill matches --terracotta). Swap in the press-kit file at the same path to
// regenerate from it.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const SRC = new URL('../assets/claude-mark.svg', import.meta.url);
const CFG = new URL('../src/shaders/markSdf.json', import.meta.url);
const OUT = new URL('../public/claude-mark-sdf.png', import.meta.url);
const SELF = new URL(import.meta.url);

const newest = Math.max(...[SRC, CFG, SELF].map((u) => statSync(u).mtimeMs));
if (existsSync(OUT) && statSync(OUT).mtimeMs > newest) {
  console.log('build-sdf: up to date');
  process.exit(0);
}

const { size: N, pad, range } = JSON.parse(readFileSync(CFG, 'utf8'));
const svg = readFileSync(SRC, 'utf8');
const d = svg.match(/<path[^>]*\sd="([^"]+)"/)?.[1];
const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1]?.split(/[\s,]+/).map(Number);
if (!d || !viewBox || viewBox.length !== 4) throw new Error('build-sdf: expected one <path d> and a viewBox');
const [vx, vy, vw, vh] = viewBox;
if (vw !== vh) throw new Error('build-sdf: expected a square viewBox');

// --- path -> line segments --------------------------------------------------
const tokens = d.match(/[a-z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi) ?? [];
const segs = [];
let i = 0;
let cmd = '';
let x = 0;
let y = 0;
let sx = 0;
let sy = 0;
const isNum = () => i < tokens.length && !/[a-z]/i.test(tokens[i]);
const num = () => {
  const v = Number(tokens[i++]);
  if (!Number.isFinite(v)) throw new Error(`build-sdf: bad number near token ${i}`);
  return v;
};
const line = (nx, ny) => {
  segs.push(x, y, nx, ny);
  x = nx;
  y = ny;
};
const CUBIC_STEPS = 16;

while (i < tokens.length) {
  if (!isNum()) cmd = tokens[i++];
  switch (cmd) {
    case 'M':
      x = sx = num();
      y = sy = num();
      cmd = 'L'; // further pairs are implicit linetos
      break;
    case 'm':
      x += num();
      y += num();
      sx = x;
      sy = y;
      cmd = 'l';
      break;
    case 'L':
      line(num(), num());
      break;
    case 'l': {
      const dx = num();
      const dy = num();
      line(x + dx, y + dy);
      break;
    }
    case 'H':
      line(num(), y);
      break;
    case 'h':
      line(x + num(), y);
      break;
    case 'V':
      line(x, num());
      break;
    case 'v':
      line(x, y + num());
      break;
    case 'C':
    case 'c': {
      const o = cmd === 'c' ? [x, y] : [0, 0];
      const [x1, y1, x2, y2, x3, y3] = [num() + o[0], num() + o[1], num() + o[0], num() + o[1], num() + o[0], num() + o[1]];
      const [x0, y0] = [x, y];
      for (let s = 1; s <= CUBIC_STEPS; s++) {
        const t = s / CUBIC_STEPS;
        const u = 1 - t;
        line(
          u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
          u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
        );
      }
      break;
    }
    case 'Z':
    case 'z':
      line(sx, sy);
      if (isNum()) throw new Error('build-sdf: numbers after Z');
      break;
    default:
      throw new Error(`build-sdf: unsupported path command "${cmd}"`);
  }
}

// --- exact signed distance per texel -----------------------------------------
// Distance: min over segments of point-to-segment distance. Sign: nonzero
// winding number of a ray cast toward +x (the SVG default fill rule).
const S = new Float64Array(segs);
const count = S.length / 4;
const span = vw + 2 * pad;
const pixels = new Uint8Array(N * N);
for (let py = 0; py < N; py++) {
  const uy = vy - pad + ((py + 0.5) / N) * span; // row 0 = top of the SVG
  for (let px = 0; px < N; px++) {
    const ux = vx - pad + ((px + 0.5) / N) * span;
    let best = Infinity;
    let wind = 0;
    for (let k = 0; k < S.length; k += 4) {
      const ax = S[k];
      const ay = S[k + 1];
      const bx = S[k + 2];
      const by = S[k + 3];
      const ex = bx - ax;
      const ey = by - ay;
      const wx = ux - ax;
      const wy = uy - ay;
      const len2 = ex * ex + ey * ey;
      const t = len2 > 0 ? Math.min(1, Math.max(0, (wx * ex + wy * ey) / len2)) : 0;
      const dx = wx - ex * t;
      const dy = wy - ey * t;
      const dist2 = dx * dx + dy * dy;
      if (dist2 < best) best = dist2;
      const side = ex * wy - ey * wx; // >0: point left of the edge
      if (ay <= uy) {
        if (by > uy && side > 0) wind++;
      } else if (by <= uy && side < 0) wind--;
    }
    const signed = Math.sqrt(best) * (wind !== 0 ? 1 : -1);
    const v = Math.min(1, Math.max(0, 0.5 + signed / (2 * range)));
    pixels[py * N + px] = Math.round(v * 255);
  }
}

// Self-check: the centre of the starburst is solid, the corners are empty.
const at = (fx, fy) => pixels[Math.floor(fy * N) * N + Math.floor(fx * N)];
if (!(at(0.5, 0.5) > 128 && at(0.01, 0.01) < 128 && at(0.99, 0.99) < 128)) {
  throw new Error('build-sdf: self-check failed (centre should be inside, corners outside)');
}

// --- minimal PNG writer (grayscale, 8-bit, filter 0) ----------------------------
const chunk = (type, data) => {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, crc]);
};
const raw = Buffer.alloc((N + 1) * N);
for (let r = 0; r < N; r++) {
  raw[r * (N + 1)] = 0; // filter type: none
  raw.set(pixels.subarray(r * N, (r + 1) * N), r * (N + 1) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(N, 0);
ihdr.writeUInt32BE(N, 4);
ihdr.set([8, 0, 0, 0, 0], 8); // bit depth 8, grayscale, deflate, no filter set, no interlace
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
writeFileSync(OUT, png);
console.log(`build-sdf: ${count} segments -> ${N}x${N}, ${(png.length / 1024).toFixed(0)} KiB`);
