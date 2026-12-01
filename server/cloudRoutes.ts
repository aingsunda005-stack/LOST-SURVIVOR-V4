import express from 'express';
import crypto from 'node:crypto';
import {
  CLOUD_PACK_CATALOG,
  generateLspakByteSlice,
  parseHttpRangeHeader,
} from '../src/game/cloudDownload.ts';
import type { CloudResourcePack } from '../src/game/types.ts';

const SHA256_CACHE = new Map<string, string>();
const PACK_MAP = new Map(CLOUD_PACK_CATALOG.map((p) => [p.id, p]));

export function computePackSha256(packId: string, version: string, sizeBytes: number): string {
  const cacheKey = `${packId}@${version}:${sizeBytes}`;
  const existing = SHA256_CACHE.get(cacheKey);
  if (existing) return existing;

  const hasher = crypto.createHash('sha256');
  const chunkSize = 256 * 1024;
  for (let offset = 0; offset < sizeBytes; offset += chunkSize) {
    const end = Math.min(sizeBytes - 1, offset + chunkSize - 1);
    hasher.update(generateLspakByteSlice(packId, version, sizeBytes, offset, end));
  }
  const digest = hasher.digest('hex');
  SHA256_CACHE.set(cacheKey, digest);
  return digest;
}

export function getResolvedCloudManifest(): CloudResourcePack[] {
  return CLOUD_PACK_CATALOG.map((entry) => ({
    ...entry,
    sha256: computePackSha256(entry.id, entry.version, entry.sizeBytes),
  }));
}

export function createCloudDownloadRouter(): express.Router {
  const router = express.Router();

  router.get('/manifest', (_req, res) => {
    const packs = getResolvedCloudManifest();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      schemaVersion: '1.0.0',
      game: 'Last Survivor',
      generatedAt: new Date().toISOString(),
      packs,
    });
  });

  router.head('/packs/:packId', (req, res) => {
    const packId = String(req.params.packId || '');
    const pack = PACK_MAP.get(packId);
    if (!pack) {
      return res.status(404).end();
    }
    const sha256 = computePackSha256(pack.id, pack.version, pack.sizeBytes);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', String(pack.sizeBytes));
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('X-Resource-Sha256', sha256);
    res.setHeader('X-Resource-Version', pack.version);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).end();
  });

  router.get('/packs/:packId', async (req, res) => {
    const packId = String(req.params.packId || '');
    const pack = PACK_MAP.get(packId);
    if (!pack) {
      return res.status(404).json({ ok: false, error: 'Resource pack not found' });
    }

    const totalBytes = pack.sizeBytes;
    const sha256 = computePackSha256(pack.id, pack.version, totalBytes);
    const parsedRange = parseHttpRangeHeader(req.headers.range, totalBytes);
    if ('error' in parsedRange) {
      res.setHeader('Content-Range', `bytes */${totalBytes}`);
      return res.status(416).json({ ok: false, error: 'Range Not Satisfiable' });
    }

    const { start, end, isPartial } = parsedRange;
    const chunkTotalBytes = end - start + 1;

    const corruptMode = req.query.corrupt === '1';
    const rawThrottle = Number(req.query.throttleKbps);
    // Optional safe throttle rate (128 KB/s to 200 MB/s equivalent kbps) so live progress & pause/resume are observable
    const throttleBytesPerSec =
      Number.isFinite(rawThrottle) && rawThrottle > 0
        ? Math.max(64 * 1024, Math.min(50 * 1024 * 1024, (rawThrottle * 1024) / 8))
        : 0;

    res.status(isPartial ? 206 : 200);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Length', String(chunkTotalBytes));
    res.setHeader('X-Resource-Sha256', sha256);
    res.setHeader('X-Resource-Version', pack.version);
    res.setHeader('Cache-Control', 'no-store');
    if (isPartial) {
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalBytes}`);
    }

    let aborted = false;
    req.on('close', () => {
      aborted = true;
    });

    const streamChunkSize = throttleBytesPerSec > 0 ? 64 * 1024 : 256 * 1024;
    let cursor = start;

    while (cursor <= end && !aborted) {
      const sliceEnd = Math.min(end, cursor + streamChunkSize - 1);
      const buf = generateLspakByteSlice(pack.id, pack.version, totalBytes, cursor, sliceEnd);
      if (corruptMode && sliceEnd >= totalBytes - 64 && buf.length > 0) {
        // Flip trailing bytes cleanly to trigger genuine client SHA-256 verification failure
        buf[buf.length - 1] ^= 0xff;
      }

      const canContinue = res.write(buf);
      cursor = sliceEnd + 1;

      if (!canContinue && !aborted) {
        await new Promise<void>((resolve) => {
          const onDone = () => {
            res.off('drain', onDone);
            req.off('close', onDone);
            resolve();
          };
          res.once('drain', onDone);
          req.once('close', onDone);
        });
      }

      if (throttleBytesPerSec > 0 && cursor <= end && !aborted) {
        const delayMs = Math.max(8, Math.round((buf.length / throttleBytesPerSec) * 1000));
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }

    if (!aborted) {
      res.end();
    }
    return undefined;
  });

  return router;
}
