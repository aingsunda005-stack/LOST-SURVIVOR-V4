import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  buildCubemapCross4x3,
  generateSeamlessCubemapFaces,
} from '../src/engine/skyboxCubemap.ts';
import type { CubeFaceId } from '../src/engine/skyboxCubemap.ts';

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, Buffer.from(data)]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

function encodeRgbaPng(width: number, height: number, rgba: Uint8ClampedArray): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter None
    const srcOff = y * stride;
    raw.set(rgba.subarray(srcOff, srcOff + stride), rowStart + 1);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve(process.cwd(), 'public/assets/skybox');
fs.mkdirSync(outDir, { recursive: true });

const FACE_SIZE = 512;
const rendered = generateSeamlessCubemapFaces('Cloudy Sky', FACE_SIZE, { highDetail: true });

const faceFileMap: [CubeFaceId, string][] = [
  ['pz', 'Skybox_Front.png'],
  ['nz', 'Skybox_Back.png'],
  ['nx', 'Skybox_Left.png'],
  ['px', 'Skybox_Right.png'],
  ['py', 'Skybox_Top.png'],
  ['ny', 'Skybox_Bottom.png'],
];

for (const [fid, fileName] of faceFileMap) {
  const png = encodeRgbaPng(FACE_SIZE, FACE_SIZE, rendered.faces[fid]);
  const outPath = path.join(outDir, fileName);
  fs.writeFileSync(outPath, png);
  console.log(`Wrote ${fileName} (${FACE_SIZE}x${FACE_SIZE}, ${png.length} bytes)`);
}

const cross = buildCubemapCross4x3(rendered);
const crossPng = encodeRgbaPng(cross.width, cross.height, cross.rgba);
const crossPath = path.join(outDir, 'Skybox_Cross_4x3.png');
fs.writeFileSync(crossPath, crossPng);
console.log(`Wrote Skybox_Cross_4x3.png (${cross.width}x${cross.height}, ${crossPng.length} bytes)`);
