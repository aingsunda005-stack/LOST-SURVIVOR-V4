import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { createCloudDownloadRouter } from '../../server/cloudRoutes.ts';
import {
  canDeleteInstalledPack,
  checkStorageCapacityForPack,
  CLOUD_PACK_CATALOG,
  DEFAULT_CLOUD_SETTINGS,
  evaluateNetworkDownloadPermission,
  formatBytes,
  formatEta,
  formatSpeed,
  generateLspakByteSlice,
  isAllowedDownloadUrl,
  parseHttpRangeHeader,
  summarizeCloudDownloads,
  validateLspakFormat,
} from './cloudDownload.ts';
import type { CloudPackRuntimeState, CloudResourcePack } from './types.ts';

function createTestServer() {
  const app = express();
  app.use('/api/cloud', createCloudDownloadRouter());
  return new Promise<{ server: http.Server; baseUrl: string }>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('Cloud catalog contains all 8 packs across all 7 required categories', () => {
  assert.equal(CLOUD_PACK_CATALOG.length, 8);
  const categories = new Set(CLOUD_PACK_CATALOG.map((p) => p.category));
  for (const reqCat of [
    'CORE PACK',
    'BERMUDA MAP PACK',
    'HD TEXTURE PACK',
    'CHARACTER PACK',
    'WEAPON PACK',
    'AUDIO PACK',
    'SAKURA SEASON PACK',
  ] as const) {
    assert.ok(categories.has(reqCat), `Missing category ${reqCat}`);
  }
  const core = CLOUD_PACK_CATALOG.find((p) => p.id === 'core_expansion');
  assert.ok(core?.required, 'Core expansion pack must be required');
});

test('URL validation rejects insecure http:// external URLs and allows https:// and local API paths', () => {
  assert.equal(isAllowedDownloadUrl('/api/cloud/packs/core_expansion'), true);
  assert.equal(isAllowedDownloadUrl('https://cdn.example.com/packs/core.lspak'), true);
  assert.equal(isAllowedDownloadUrl('http://cdn.example.com/packs/core.lspak'), false);
  assert.equal(isAllowedDownloadUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedDownloadUrl('https://127.0.0.1/internal'), false);
});

test('Storage capacity check blocks download when free space is insufficient', () => {
  const tightStorage = {
    totalCatalogBytes: 35_000_000,
    installedBytes: 30_000_000,
    partialBytes: 0,
    availableBytes: 1_000_000, // 1 MB left
    quotaBytes: 31_000_000,
  };
  const denied = checkStorageCapacityForPack(8 * 1024 * 1024, 0, tightStorage);
  assert.equal(denied.ok, false);
  assert.ok(denied.reason?.includes('tidak cukup'));

  const allowed = checkStorageCapacityForPack(8 * 1024 * 1024, 7_700_000, tightStorage);
  assert.equal(allowed.ok, true);
});

test('Wi-Fi and cellular policies enforce Wi-Fi-only and cellular confirmation', () => {
  const wifiOk = evaluateNetworkDownloadPermission('wifi', DEFAULT_CLOUD_SETTINGS, false);
  assert.equal(wifiOk.allowed, true);

  const offlineDenied = evaluateNetworkDownloadPermission('offline', DEFAULT_CLOUD_SETTINGS, true);
  assert.equal(offlineDenied.allowed, false);
  assert.equal(offlineDenied.requiresCellularConfirm, false);

  const cellNeedsConfirm = evaluateNetworkDownloadPermission('cellular', DEFAULT_CLOUD_SETTINGS, false);
  assert.equal(cellNeedsConfirm.allowed, false);
  assert.equal(cellNeedsConfirm.requiresCellularConfirm, true);

  const cellAllowed = evaluateNetworkDownloadPermission(
    'cellular',
    { ...DEFAULT_CLOUD_SETTINGS, wifiOnly: false, allowCellular: true },
    true
  );
  assert.equal(cellAllowed.allowed, true);
});

test('Delete protection prevents removing CORE PACK while allowing optional packs', () => {
  const core = CLOUD_PACK_CATALOG.find((p) => p.id === 'core_expansion')!;
  const audio = CLOUD_PACK_CATALOG.find((p) => p.id === 'audio_music')!;

  assert.equal(canDeleteInstalledPack(core, 'installed').allowed, false);
  assert.equal(canDeleteInstalledPack(audio, 'downloading').allowed, false);
  assert.equal(canDeleteInstalledPack(audio, 'installed').allowed, true);
});

test('Formatters output accurate Indonesian bytes, speed, ETA, and summary metrics', () => {
  assert.equal(formatBytes(1024 * 1024 * 2), '2.00 MB');
  assert.equal(formatSpeed(3.5 * 1024 * 1024), '3.5 MB/s');
  assert.equal(formatEta(420), '07 menit');
  assert.equal(formatEta(15), '15 detik');

  const packs: CloudResourcePack[] = CLOUD_PACK_CATALOG.map((p) => ({ ...p, sha256: 'a'.repeat(64) }));
  const states: Record<string, CloudPackRuntimeState> = {};
  for (const p of packs) {
    states[p.id] = {
      packId: p.id,
      status: p.id === 'audio_music' ? 'installed' : p.id === 'core_expansion' ? 'downloading' : 'not_downloaded',
      downloadedBytes: p.id === 'audio_music' ? p.sizeBytes : p.id === 'core_expansion' ? p.sizeBytes / 2 : 0,
      totalBytes: p.sizeBytes,
      speedBytesPerSec: 1_500_000,
      etaSeconds: 5,
      installedVersion: p.id === 'audio_music' ? p.version : null,
      installedAt: null,
      installedSha256: null,
      errorMessage: null,
    };
  }
  const summary = summarizeCloudDownloads(packs, states);
  assert.equal(summary.installedCount, 1);
  assert.equal(summary.updatesAvailableCount, 7);
  assert.equal(summary.activeDownloadingCount, 1);
  assert.equal(summary.activePack?.id, 'core_expansion');
});

test('Express Cloud API supports full download, HTTP Range pause/resume, SHA-256 verification, and corrupt detection', async () => {
  const { server, baseUrl } = await createTestServer();
  try {
    // 1. Fetch manifest
    const manRes = await fetch(`${baseUrl}/api/cloud/manifest`);
    assert.equal(manRes.status, 200);
    const manJson = (await manRes.json()) as { packs: CloudResourcePack[] };
    assert.equal(manJson.packs.length, 8);

    const smallPack = manJson.packs.find((p) => p.id === 'audio_music')!;
    const largePack = manJson.packs.find((p) => p.id === 'core_expansion')!;
    assert.match(smallPack.sha256, /^[a-f0-9]{64}$/);
    assert.match(largePack.sha256, /^[a-f0-9]{64}$/);

    // 2. HEAD metadata check
    const headRes = await fetch(`${baseUrl}${smallPack.downloadUrl}`, { method: 'HEAD' });
    assert.equal(headRes.status, 200);
    assert.equal(headRes.headers.get('accept-ranges'), 'bytes');
    assert.equal(Number(headRes.headers.get('content-length')), smallPack.sizeBytes);
    assert.equal(headRes.headers.get('x-resource-sha256'), smallPack.sha256);

    // 3. Full small pack download & SHA-256 verification
    const fullRes = await fetch(`${baseUrl}${smallPack.downloadUrl}`);
    assert.equal(fullRes.status, 200);
    const fullBuf = new Uint8Array(await fullRes.arrayBuffer());
    assert.equal(validateLspakFormat(fullBuf, smallPack.id, smallPack.sizeBytes).valid, true);
    const actualSha = crypto.createHash('sha256').update(fullBuf).digest('hex');
    assert.equal(actualSha, smallPack.sha256);

    // 4. Pause & Resume simulation on large pack using HTTP Range 206 Partial Content
    const splitPoint = 3_111_777;
    const part1Res = await fetch(`${baseUrl}${largePack.downloadUrl}`, {
      headers: { Range: `bytes=0-${splitPoint - 1}` },
    });
    assert.equal(part1Res.status, 206);
    assert.equal(
      part1Res.headers.get('content-range'),
      `bytes 0-${splitPoint - 1}/${largePack.sizeBytes}`
    );
    const part1Buf = new Uint8Array(await part1Res.arrayBuffer());
    assert.equal(part1Buf.byteLength, splitPoint);

    const part2Res = await fetch(`${baseUrl}${largePack.downloadUrl}`, {
      headers: { Range: `bytes=${splitPoint}-` },
    });
    assert.equal(part2Res.status, 206);
    assert.equal(
      part2Res.headers.get('content-range'),
      `bytes ${splitPoint}-${largePack.sizeBytes - 1}/${largePack.sizeBytes}`
    );
    const part2Buf = new Uint8Array(await part2Res.arrayBuffer());

    const reassembled = new Uint8Array(largePack.sizeBytes);
    reassembled.set(part1Buf, 0);
    reassembled.set(part2Buf, splitPoint);
    assert.equal(validateLspakFormat(reassembled, largePack.id, largePack.sizeBytes).valid, true);
    const reassembledSha = crypto.createHash('sha256').update(reassembled).digest('hex');
    assert.equal(reassembledSha, largePack.sha256);

    // 5. Out-of-bounds range returns 416
    const badRangeRes = await fetch(`${baseUrl}${smallPack.downloadUrl}`, {
      headers: { Range: `bytes=${smallPack.sizeBytes + 500}-` },
    });
    assert.equal(badRangeRes.status, 416);

    // 6. Corrupt payload check fails SHA-256
    const corruptRes = await fetch(`${baseUrl}${smallPack.downloadUrl}?corrupt=1`);
    assert.equal(corruptRes.status, 200);
    const corruptBuf = new Uint8Array(await corruptRes.arrayBuffer());
    const corruptSha = crypto.createHash('sha256').update(corruptBuf).digest('hex');
    assert.notEqual(corruptSha, smallPack.sha256);

    // 7. Range parser unit edge check + direct slice equivalence
    assert.deepEqual(parseHttpRangeHeader('bytes=100-199', 1000), {
      start: 100,
      end: 199,
      isPartial: true,
    });
    const directSlice = generateLspakByteSlice(
      smallPack.id,
      smallPack.version,
      smallPack.sizeBytes,
      0,
      99
    );
    assert.deepEqual(directSlice, fullBuf.slice(0, 100));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
