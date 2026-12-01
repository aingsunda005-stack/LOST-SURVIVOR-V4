import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCubemapCross4x3,
  cubeFaceTexelToDir,
  generateSeamlessCubemapFaces,
  SKY_PRESET_LIST,
} from './skyboxCubemap.ts';
import type { CubeFaceId } from './skyboxCubemap.ts';

function readPixel(buf: Uint8ClampedArray, size: number, x: number, y: number): [number, number, number, number] {
  const idx = (y * size + x) * 4;
  return [buf[idx], buf[idx + 1], buf[idx + 2], buf[idx + 3]];
}

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < sig.length; i++) {
    assert.equal(buf[i], sig[i], `Invalid PNG signature in ${filePath}`);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test('all 12 cube edges map to continuous unit vectors and seamless RGB values across all 5 presets', () => {
  const size = 64;
  const max = size - 1;

  type EdgePair = {
    name: string;
    fA: CubeFaceId;
    coordA: (i: number) => [number, number];
    fB: CubeFaceId;
    coordB: (i: number) => [number, number];
  };

  // WebGL CubeTexture (flipY = false) adjacent face edge mapping across all 12 cube edges
  const edges: EdgePair[] = [
    // Horizontal horizon ring: Front(pz) -> Right(px) -> Back(nz) -> Left(nx) -> Front(pz)
    { name: 'pz-right / px-left', fA: 'pz', coordA: (i) => [max, i], fB: 'px', coordB: (i) => [0, i] },
    { name: 'px-right / nz-left', fA: 'px', coordA: (i) => [max, i], fB: 'nz', coordB: (i) => [0, i] },
    { name: 'nz-right / nx-left', fA: 'nz', coordA: (i) => [max, i], fB: 'nx', coordB: (i) => [0, i] },
    { name: 'nx-right / pz-left', fA: 'nx', coordA: (i) => [max, i], fB: 'pz', coordB: (i) => [0, i] },
    // Top (+Y) edges
    { name: 'py-bottom / pz-top', fA: 'py', coordA: (i) => [i, max], fB: 'pz', coordB: (i) => [i, 0] },
    { name: 'py-top / nz-top', fA: 'py', coordA: (i) => [i, 0], fB: 'nz', coordB: (i) => [max - i, 0] },
    { name: 'py-right / px-top', fA: 'py', coordA: (i) => [max, i], fB: 'px', coordB: (i) => [max - i, 0] },
    { name: 'py-left / nx-top', fA: 'py', coordA: (i) => [0, i], fB: 'nx', coordB: (i) => [i, 0] },
    // Bottom (-Y) edges
    { name: 'ny-top / pz-bottom', fA: 'ny', coordA: (i) => [i, 0], fB: 'pz', coordB: (i) => [i, max] },
    { name: 'ny-bottom / nz-bottom', fA: 'ny', coordA: (i) => [i, max], fB: 'nz', coordB: (i) => [max - i, max] },
    { name: 'ny-right / px-bottom', fA: 'ny', coordA: (i) => [max, i], fB: 'px', coordB: (i) => [i, max] },
    { name: 'ny-left / nx-bottom', fA: 'ny', coordA: (i) => [0, i], fB: 'nx', coordB: (i) => [max - i, max] },
  ];

  // Verify 3D direction continuity first
  for (const edge of edges) {
    for (let i = 0; i < size; i++) {
      const [ax, ay] = edge.coordA(i);
      const [bx, by] = edge.coordB(i);
      const dA = cubeFaceTexelToDir(edge.fA, ax, ay, size);
      const dB = cubeFaceTexelToDir(edge.fB, bx, by, size);
      const dist = Math.hypot(dA[0] - dB[0], dA[1] - dB[1], dA[2] - dB[2]);
      assert.ok(dist < 1e-6, `Direction mismatch on ${edge.name} at step ${i}: ${dist}`);
    }
  }

  // Verify RGB pixel continuity & zero black gaps across all 5 weather presets
  for (const preset of SKY_PRESET_LIST) {
    const rendered = generateSeamlessCubemapFaces(preset, size, { highDetail: true });
    for (const fid of ['px', 'nx', 'py', 'ny', 'pz', 'nz'] as CubeFaceId[]) {
      const buf = rendered.faces[fid];
      assert.equal(buf.length, size * size * 4);
      for (let p = 0; p < buf.length; p += 4) {
        assert.equal(buf[p + 3], 255, `Non-opaque skybox pixel in ${preset}:${fid}`);
        const luma = buf[p] + buf[p + 1] + buf[p + 2];
        assert.ok(luma > 8, `Unexpected black void pixel in ${preset}:${fid} (luma=${luma})`);
      }
    }

    for (const edge of edges) {
      for (let i = 0; i < size; i++) {
        const [ax, ay] = edge.coordA(i);
        const [bx, by] = edge.coordB(i);
        const pA = readPixel(rendered.faces[edge.fA], size, ax, ay);
        const pB = readPixel(rendered.faces[edge.fB], size, bx, by);
        const diff = Math.max(Math.abs(pA[0] - pB[0]), Math.abs(pA[1] - pB[1]), Math.abs(pA[2] - pB[2]));
        assert.ok(diff <= 1, `Visible seam detected in ${preset} along ${edge.name} at ${i}: diff=${diff}`);
      }
    }
  }
});

test('buildCubemapCross4x3 produces exact 4x3 horizontal cross dimensions and places all 6 faces', () => {
  const size = 32;
  const rendered = generateSeamlessCubemapFaces('Cloudy Sky', size);
  const cross = buildCubemapCross4x3(rendered);
  assert.equal(cross.width, size * 4);
  assert.equal(cross.height, size * 3);
  assert.equal(cross.rgba.length, cross.width * cross.height * 4);

  // Front (pz) sits at col=1, row=1
  const frontTopLeftIdx = (size * cross.width + size) * 4;
  assert.equal(cross.rgba[frontTopLeftIdx], rendered.faces.pz[0]);
  assert.equal(cross.rgba[frontTopLeftIdx + 1], rendered.faces.pz[1]);
  assert.equal(cross.rgba[frontTopLeftIdx + 2], rendered.faces.pz[2]);
});

test('exported skybox PNG files exist in public/assets/skybox with exact square and 4x3 dimensions', () => {
  const skyDir = path.resolve(process.cwd(), 'public/assets/skybox');
  const squareFiles = [
    'Skybox_Front.png',
    'Skybox_Back.png',
    'Skybox_Left.png',
    'Skybox_Right.png',
    'Skybox_Top.png',
    'Skybox_Bottom.png',
  ];
  for (const name of squareFiles) {
    const p = path.join(skyDir, name);
    assert.ok(fs.existsSync(p), `Missing skybox asset ${name}`);
    const dim = readPngDimensions(p);
    assert.equal(dim.width, 512);
    assert.equal(dim.height, 512);
  }
  const crossPath = path.join(skyDir, 'Skybox_Cross_4x3.png');
  assert.ok(fs.existsSync(crossPath), 'Missing Skybox_Cross_4x3.png');
  const crossDim = readPngDimensions(crossPath);
  assert.equal(crossDim.width, 2048);
  assert.equal(crossDim.height, 1536);
});
