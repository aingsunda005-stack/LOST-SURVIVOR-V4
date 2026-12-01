import {
  canDeleteInstalledPack,
  checkStorageCapacityForPack,
  CLOUD_PACK_CATALOG,
  DEFAULT_CLOUD_SETTINGS,
  evaluateNetworkDownloadPermission,
  isAllowedDownloadUrl,
  summarizeCloudDownloads,
  validateLspakFormat,
} from '../game/cloudDownload';
import type {
  CloudDownloadSettings,
  CloudPackRuntimeState,
  CloudResourcePack,
  CloudStorageSnapshot,
  NetworkConnectionType,
} from '../game/types';

const DB_NAME = 'ls_cloud_resources_v1';
const DB_VERSION = 1;
const STORE_CHUNKS = 'chunks';
const STORE_INSTALLED = 'installed';

const STORAGE_STATE_KEY = 'ls_cloud_runtime_state_v1';
const STORAGE_SETTINGS_KEY = 'ls_cloud_settings_v1';
const STORAGE_MANIFEST_CACHE_KEY = 'ls_cloud_manifest_cache_v1';

// Default realistic throttled stream rate on localhost so real HTTP Range pause/resume & speed metrics are observable
const DEFAULT_BROWSER_THROTTLE_KBPS = 14400; // ~1.8 MB/s real streamed bytes

interface InstalledPackRecord {
  packId: string;
  version: string;
  sha256: string;
  sizeBytes: number;
  installedAt: string;
  androidTargetPath: string;
  bytes?: ArrayBuffer;
}

export interface CloudSnapshot {
  packs: CloudResourcePack[];
  states: Record<string, CloudPackRuntimeState>;
  settings: CloudDownloadSettings;
  network: NetworkConnectionType;
  storage: CloudStorageSnapshot;
  manifestLoaded: boolean;
  manifestError: string | null;
  cellularPromptPackId: string | null;
  cellularPromptReason: string | null;
}

function openCloudDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_CHUNKS)) {
          db.createObjectStore(STORE_CHUNKS, { keyPath: 'packId' });
        }
        if (!db.objectStoreNames.contains(STORE_INSTALLED)) {
          db.createObjectStore(STORE_INSTALLED, { keyPath: 'packId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openCloudDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(storeName: string, value: unknown): Promise<void> {
  const db = await openCloudDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openCloudDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function computeSha256Hex(buffer: Uint8Array): Promise<string> {
  const copy = new Uint8Array(buffer.byteLength);
  copy.set(buffer);
  const hashBuf = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function detectDeviceNetwork(): NetworkConnectionType {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'offline';
  }
  const nav = navigator as Navigator & {
    connection?: { type?: string; effectiveType?: string };
  };
  const connType = nav?.connection?.type;
  if (connType === 'cellular') return 'cellular';
  if (connType === 'none') return 'offline';
  return 'wifi';
}

function loadSettingsFromStorage(): CloudDownloadSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_CLOUD_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULT_CLOUD_SETTINGS };
}

function loadStatesFromStorage(packs: CloudResourcePack[]): Record<string, CloudPackRuntimeState> {
  let saved: Record<string, CloudPackRuntimeState> = {};
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = {};
  }

  const normalized: Record<string, CloudPackRuntimeState> = {};
  for (const pack of packs) {
    const prev = saved[pack.id];
    if (!prev) {
      normalized[pack.id] = {
        packId: pack.id,
        status: 'not_downloaded',
        downloadedBytes: 0,
        totalBytes: pack.sizeBytes,
        speedBytesPerSec: 0,
        etaSeconds: null,
        installedVersion: null,
        installedAt: null,
        installedSha256: null,
        errorMessage: null,
      };
      continue;
    }
    // If a download was mid-flight before browser reload/close, resume safely from paused state
    let status = prev.status;
    if (status === 'downloading' || status === 'queued' || status === 'verifying' || status === 'installing') {
      status = prev.downloadedBytes > 0 ? 'paused' : prev.installedVersion ? 'installed' : 'not_downloaded';
    }
    if (status === 'installed' && prev.installedVersion && prev.installedVersion !== pack.version) {
      status = 'update_available';
    }
    normalized[pack.id] = {
      ...prev,
      totalBytes: pack.sizeBytes,
      status,
      speedBytesPerSec: 0,
      etaSeconds: null,
    };
  }
  return normalized;
}

class CloudDownloadManager {
  private packs: CloudResourcePack[] = CLOUD_PACK_CATALOG.map((p) => ({
    ...p,
    sha256: p.sha256 || '',
  }));
  private states: Record<string, CloudPackRuntimeState>;
  private settings: CloudDownloadSettings;
  private manifestLoaded = false;
  private manifestError: string | null = null;
  private storageQuotaBytes = 512 * 1024 * 1024;
  private listeners = new Set<(snap: CloudSnapshot) => void>();
  private controllers = new Map<string, AbortController>();
  private memoryChunks = new Map<string, Uint8Array>();
  private pauseRequested = new Set<string>();
  private cancelRequested = new Set<string>();
  private cellularPromptPackId: string | null = null;
  private cellularPromptReason: string | null = null;
  private corruptNextPackId: string | null = null;
  private lobbyAutoTriggered = false;

  constructor() {
    this.settings = loadSettingsFromStorage();
    try {
      const cachedManifest = localStorage.getItem(STORAGE_MANIFEST_CACHE_KEY);
      if (cachedManifest) {
        const parsed = JSON.parse(cachedManifest) as CloudResourcePack[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.packs = parsed;
        }
      }
    } catch {
      // ignore
    }
    this.states = loadStatesFromStorage(this.packs);

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.notify());
      window.addEventListener('offline', () => this.notify());
    }
  }

  subscribe(listener: (snap: CloudSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private persistState(): void {
    try {
      localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(this.states));
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore quota issues on metadata
    }
  }

  private computeStorageSnapshot(): CloudStorageSnapshot {
    let totalCatalogBytes = 0;
    let installedBytes = 0;
    let partialBytes = 0;
    for (const pack of this.packs) {
      totalCatalogBytes += pack.sizeBytes;
      const st = this.states[pack.id];
      if (!st) continue;
      if (st.status === 'installed' || st.status === 'update_available') {
        installedBytes += pack.sizeBytes;
      } else if (st.status === 'paused' || st.status === 'downloading') {
        partialBytes += st.downloadedBytes;
      }
    }
    const quotaBytes =
      this.settings.simulatedQuotaBytes !== null
        ? Math.max(0, this.settings.simulatedQuotaBytes)
        : this.storageQuotaBytes;
    const availableBytes = Math.max(0, quotaBytes - installedBytes - partialBytes);
    return {
      totalCatalogBytes,
      installedBytes,
      partialBytes,
      availableBytes,
      quotaBytes,
    };
  }

  getActiveNetwork(): NetworkConnectionType {
    if (this.settings.simulatedNetwork !== 'auto') {
      return this.settings.simulatedNetwork;
    }
    return detectDeviceNetwork();
  }

  getSnapshot(): CloudSnapshot {
    return {
      packs: this.packs,
      states: { ...this.states },
      settings: { ...this.settings },
      network: this.getActiveNetwork(),
      storage: this.computeStorageSnapshot(),
      manifestLoaded: this.manifestLoaded,
      manifestError: this.manifestError,
      cellularPromptPackId: this.cellularPromptPackId,
      cellularPromptReason: this.cellularPromptReason,
    };
  }

  getLobbySummary() {
    return summarizeCloudDownloads(this.packs, this.states);
  }

  private notify(): void {
    this.persistState();
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  async refreshStorageEstimate(): Promise<void> {
    try {
      if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        if (typeof est.quota === 'number' && est.quota > 0) {
          this.storageQuotaBytes = Math.min(est.quota, 2 * 1024 * 1024 * 1024);
        }
      }
    } catch {
      // ignore
    }
    this.notify();
  }

  async fetchManifest(): Promise<CloudResourcePack[]> {
    this.manifestError = null;
    try {
      const resp = await fetch('/api/cloud/manifest', { cache: 'no-store' });
      if (!resp.ok) throw new Error(`Server mengembalikan HTTP ${resp.status}`);
      const data = (await resp.json()) as { packs?: CloudResourcePack[] };
      if (!Array.isArray(data.packs) || data.packs.length === 0) {
        throw new Error('Manifest resource kosong.');
      }
      this.packs = data.packs;
      this.manifestLoaded = true;
      try {
        localStorage.setItem(STORAGE_MANIFEST_CACHE_KEY, JSON.stringify(data.packs));
      } catch {
        // ignore
      }

      // Sync IDB partial chunk lengths & installed status cleanly against manifest
      for (const pack of this.packs) {
        const prev = this.states[pack.id];
        const installedRec = await idbGet<InstalledPackRecord>(STORE_INSTALLED, pack.id);
        const partialRec = await idbGet<{ packId: string; bytes: ArrayBuffer }>(STORE_CHUNKS, pack.id);
        const partialLen = partialRec?.bytes?.byteLength ?? this.memoryChunks.get(pack.id)?.byteLength ?? 0;

        if (installedRec && installedRec.sha256 === pack.sha256 && installedRec.version === pack.version) {
          this.states[pack.id] = {
            packId: pack.id,
            status: prev?.status === 'downloading' ? prev.status : 'installed',
            downloadedBytes: pack.sizeBytes,
            totalBytes: pack.sizeBytes,
            speedBytesPerSec: 0,
            etaSeconds: null,
            installedVersion: installedRec.version,
            installedAt: installedRec.installedAt,
            installedSha256: installedRec.sha256,
            errorMessage: null,
          };
        } else if (installedRec) {
          this.states[pack.id] = {
            packId: pack.id,
            status: prev?.status === 'downloading' ? prev.status : 'update_available',
            downloadedBytes: partialLen,
            totalBytes: pack.sizeBytes,
            speedBytesPerSec: 0,
            etaSeconds: null,
            installedVersion: installedRec.version,
            installedAt: installedRec.installedAt,
            installedSha256: installedRec.sha256,
            errorMessage: null,
          };
        } else {
          const baseStatus =
            prev?.status === 'downloading'
              ? 'downloading'
              : partialLen > 0
              ? 'paused'
              : prev?.status === 'error'
              ? 'error'
              : 'not_downloaded';
          this.states[pack.id] = {
            packId: pack.id,
            status: baseStatus,
            downloadedBytes: Math.min(pack.sizeBytes, partialLen || prev?.downloadedBytes || 0),
            totalBytes: pack.sizeBytes,
            speedBytesPerSec: 0,
            etaSeconds: null,
            installedVersion: prev?.installedVersion ?? null,
            installedAt: prev?.installedAt ?? null,
            installedSha256: prev?.installedSha256 ?? null,
            errorMessage: prev?.errorMessage ?? null,
          };
        }
      }
      await this.refreshStorageEstimate();
      return this.packs;
    } catch (err) {
      this.manifestError = err instanceof Error ? err.message : 'Gagal memuat daftar paket server.';
      this.notify();
      return this.packs;
    }
  }

  updateSettings(patch: Partial<CloudDownloadSettings>): void {
    this.settings = { ...this.settings, ...patch };
    if (patch.allowCellular === true && patch.wifiOnly === undefined) {
      this.settings.wifiOnly = false;
    }
    this.notify();
  }

  dismissCellularPrompt(): void {
    this.cellularPromptPackId = null;
    this.cellularPromptReason = null;
    this.notify();
  }

  triggerAutoDownloadOnLobby(): void {
    if (this.lobbyAutoTriggered) return;
    this.lobbyAutoTriggered = true;
    void this.fetchManifest().then((packs) => {
      const network = this.getActiveNetwork();
      if (
        network === 'wifi' &&
        this.settings.autoDownloadWifi &&
        this.settings.autoDownloadOnLobby
      ) {
        const core = packs.find((p) => p.required);
        if (core && this.states[core.id]?.status === 'not_downloaded') {
          void this.startOrResumeDownload(core.id);
        }
      }
    });
  }

  armCorruptTestForPack(packId: string): void {
    this.corruptNextPackId = packId;
  }

  async startOrResumeDownload(
    packId: string,
    opts?: { allowCellularOnce?: boolean; throttleKbps?: number }
  ): Promise<void> {
    if (!this.manifestLoaded || !this.packs.find((p) => p.id === packId)?.sha256) {
      await this.fetchManifest();
    }
    const pack = this.packs.find((p) => p.id === packId);
    if (!pack) return;

    if (this.controllers.has(packId)) return;

    const currentState = this.states[packId];
    if (currentState?.status === 'installed' && currentState.installedVersion === pack.version) {
      return;
    }

    if (!isAllowedDownloadUrl(pack.downloadUrl)) {
      this.states[packId] = {
        ...this.states[packId],
        status: 'error',
        errorMessage: 'URL sumber unduhan tidak valid atau bukan HTTPS.',
      };
      this.notify();
      return;
    }

    const network = this.getActiveNetwork();
    const netCheck = evaluateNetworkDownloadPermission(
      network,
      this.settings,
      Boolean(opts?.allowCellularOnce)
    );
    if (!netCheck.allowed) {
      if (netCheck.requiresCellularConfirm) {
        this.cellularPromptPackId = packId;
        this.cellularPromptReason = netCheck.reason || 'Konfirmasi penggunaan data seluler.';
        this.notify();
      } else {
        this.states[packId] = {
          ...this.states[packId],
          status: 'error',
          errorMessage: netCheck.reason || 'Koneksi jaringan tidak tersedia.',
        };
        this.notify();
      }
      return;
    }

    this.cellularPromptPackId = null;
    this.cellularPromptReason = null;

    // Load partial bytes if any exist
    const partialRec = await idbGet<{ packId: string; bytes: ArrayBuffer }>(STORE_CHUNKS, packId);
    let existingBytes = partialRec?.bytes
      ? new Uint8Array(partialRec.bytes)
      : this.memoryChunks.get(packId) || new Uint8Array(0);

    if (existingBytes.byteLength > pack.sizeBytes) {
      existingBytes = new Uint8Array(0);
    }

    const storageCap = checkStorageCapacityForPack(
      pack.sizeBytes,
      existingBytes.byteLength,
      this.computeStorageSnapshot()
    );
    if (!storageCap.ok) {
      this.states[packId] = {
        ...this.states[packId],
        status: 'error',
        errorMessage: storageCap.reason || 'Penyimpanan perangkat penuh.',
      };
      this.notify();
      return;
    }

    this.pauseRequested.delete(packId);
    this.cancelRequested.delete(packId);

    const throttleKbps = opts?.throttleKbps ?? DEFAULT_BROWSER_THROTTLE_KBPS;
    const isCorruptTest = this.corruptNextPackId === packId;
    if (isCorruptTest) this.corruptNextPackId = null;

    let attempts = 0;
    const maxAttempts = 3;

    while (attempts < maxAttempts) {
      attempts += 1;
      const controller = new AbortController();
      this.controllers.set(packId, controller);

      const resumeOffset = existingBytes.byteLength;
      this.states[packId] = {
        ...this.states[packId],
        status: 'downloading',
        downloadedBytes: resumeOffset,
        totalBytes: pack.sizeBytes,
        speedBytesPerSec: 0,
        etaSeconds: null,
        errorMessage: null,
        lastCorruptTest: isCorruptTest,
      };
      this.notify();

      const queryParams = new URLSearchParams();
      if (throttleKbps > 0) queryParams.set('throttleKbps', String(throttleKbps));
      if (isCorruptTest) queryParams.set('corrupt', '1');
      const requestUrl = `${pack.downloadUrl}?${queryParams.toString()}`;

      let accumulatedChunks: Uint8Array[] = [];
      try {
        const headers: Record<string, string> = {};
        if (resumeOffset > 0 && resumeOffset < pack.sizeBytes) {
          headers.Range = `bytes=${resumeOffset}-`;
        }

        const resp = await fetch(requestUrl, {
          headers,
          signal: controller.signal,
          cache: 'no-store',
        });

        if (!resp.ok && resp.status !== 206) {
          throw new Error(`Server merespons status ${resp.status}`);
        }

        if (resumeOffset > 0 && resp.status === 206) {
          accumulatedChunks.push(existingBytes);
        } else if (resumeOffset > 0 && resp.status === 200) {
          // Server sent full file cleanly
          existingBytes = new Uint8Array(0);
        }

        let totalReceived = existingBytes.byteLength;
        const reader = resp.body?.getReader();

        if (!reader) {
          const fullBuf = new Uint8Array(await resp.arrayBuffer());
          accumulatedChunks.push(fullBuf);
          totalReceived += fullBuf.byteLength;
        } else {
          let windowStartMs = performance.now();
          let windowBytes = 0;
          let lastUiFlushMs = performance.now();
          let lastPersistBytes = totalReceived;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value && value.byteLength > 0) {
              accumulatedChunks.push(value);
              totalReceived += value.byteLength;
              windowBytes += value.byteLength;

              const nowMs = performance.now();
              const elapsedMs = nowMs - windowStartMs;
              const speedBps =
                elapsedMs >= 120 ? (windowBytes / elapsedMs) * 1000 : this.states[packId].speedBytesPerSec;

              if (elapsedMs >= 1000) {
                windowStartMs = nowMs;
                windowBytes = 0;
              }

              const remaining = Math.max(0, pack.sizeBytes - totalReceived);
              const etaSec = speedBps > 0 ? remaining / speedBps : null;

              if (nowMs - lastUiFlushMs >= 90 || totalReceived >= pack.sizeBytes) {
                lastUiFlushMs = nowMs;
                this.states[packId] = {
                  ...this.states[packId],
                  status: 'downloading',
                  downloadedBytes: Math.min(pack.sizeBytes, totalReceived),
                  totalBytes: pack.sizeBytes,
                  speedBytesPerSec: speedBps,
                  etaSeconds: etaSec,
                };
                this.notify();
              }

              // Persist partial chunks every ~256 KB so unexpected close keeps exact byte checkpoint
              if (totalReceived - lastPersistBytes >= 256 * 1024) {
                lastPersistBytes = totalReceived;
                const snapshotBytes = concatUint8Arrays(accumulatedChunks);
                accumulatedChunks = [snapshotBytes];
                this.memoryChunks.set(packId, snapshotBytes);
                void idbPut(STORE_CHUNKS, {
                  packId,
                  bytes: snapshotBytes.buffer.slice(
                    snapshotBytes.byteOffset,
                    snapshotBytes.byteOffset + snapshotBytes.byteLength
                  ),
                });
              }
            }
          }
        }

        const merged = concatUint8Arrays(accumulatedChunks);
        existingBytes = merged;
        this.memoryChunks.set(packId, merged);
        await idbPut(STORE_CHUNKS, {
          packId,
          bytes: merged.buffer.slice(merged.byteOffset, merged.byteOffset + merged.byteLength),
        });

        this.controllers.delete(packId);

        // Verify exact size, LSPAK1 container format, and cryptographic SHA-256
        this.states[packId] = {
          ...this.states[packId],
          status: 'verifying',
          downloadedBytes: merged.byteLength,
          speedBytesPerSec: 0,
          etaSeconds: 0,
        };
        this.notify();

        const formatCheck = validateLspakFormat(merged, pack.id, pack.sizeBytes);
        if (!formatCheck.valid) {
          throw new Error(`CORRUPT_FILE:${formatCheck.reason}`);
        }

        const actualSha256 = await computeSha256Hex(merged);
        if (pack.sha256 && actualSha256 !== pack.sha256) {
          throw new Error(
            `CORRUPT_FILE:Checksum SHA-256 tidak cocok (diharapkan ${pack.sha256.slice(0, 12)}..., diterima ${actualSha256.slice(0, 12)}...).`
          );
        }

        // Atomic installation: store verified payload into STORE_INSTALLED before clearing temp chunk
        this.states[packId] = {
          ...this.states[packId],
          status: 'installing',
        };
        this.notify();

        const installedAt = new Date().toISOString();
        await idbPut(STORE_INSTALLED, {
          packId: pack.id,
          version: pack.version,
          sha256: actualSha256,
          sizeBytes: pack.sizeBytes,
          installedAt,
          androidTargetPath: pack.androidTargetPath,
          bytes: new Uint8Array(merged).buffer,
        } satisfies InstalledPackRecord);

        await idbDelete(STORE_CHUNKS, packId);
        this.memoryChunks.delete(packId);

        this.states[packId] = {
          packId: pack.id,
          status: 'installed',
          downloadedBytes: pack.sizeBytes,
          totalBytes: pack.sizeBytes,
          speedBytesPerSec: 0,
          etaSeconds: 0,
          installedVersion: pack.version,
          installedAt,
          installedSha256: actualSha256,
          errorMessage: null,
        };
        this.notify();
        return;
      } catch (err) {
        this.controllers.delete(packId);

        if (this.cancelRequested.has(packId)) {
          this.cancelRequested.delete(packId);
          await this.clearPartialData(packId);
          return;
        }

        const partialNow =
          accumulatedChunks.length > 0 ? concatUint8Arrays(accumulatedChunks) : existingBytes;
        existingBytes = partialNow;
        if (partialNow.byteLength > 0) {
          this.memoryChunks.set(packId, partialNow);
          await idbPut(STORE_CHUNKS, {
            packId,
            bytes: partialNow.buffer.slice(partialNow.byteOffset, partialNow.byteOffset + partialNow.byteLength),
          });
        }

        if (this.pauseRequested.has(packId) || (err instanceof Error && err.name === 'AbortError')) {
          this.pauseRequested.delete(packId);
          this.states[packId] = {
            ...this.states[packId],
            status: 'paused',
            downloadedBytes: partialNow.byteLength,
            speedBytesPerSec: 0,
            etaSeconds: null,
            errorMessage: null,
          };
          this.notify();
          return;
        }

        const msg = err instanceof Error ? err.message : 'Unduhan gagal.';
        if (msg.startsWith('CORRUPT_FILE:')) {
          // Delete corrupt temporary artifact while preserving any previous working installed version
          await idbDelete(STORE_CHUNKS, packId);
          this.memoryChunks.delete(packId);
          this.states[packId] = {
            ...this.states[packId],
            status: 'error',
            downloadedBytes: 0,
            speedBytesPerSec: 0,
            etaSeconds: null,
            errorMessage: msg.replace('CORRUPT_FILE:', ''),
          };
          this.notify();
          return;
        }

        // Transient drop: retry automatically from partial checkpoint before giving up
        if (attempts < maxAttempts) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }

        this.states[packId] = {
          ...this.states[packId],
          status: 'error',
          speedBytesPerSec: 0,
          etaSeconds: null,
          errorMessage: `Koneksi terputus: ${msg}`,
        };
        this.notify();
        return;
      }
    }
  }

  pauseDownload(packId: string): void {
    const controller = this.controllers.get(packId);
    if (controller) {
      this.pauseRequested.add(packId);
      controller.abort();
    } else if (this.states[packId]?.status === 'downloading') {
      this.states[packId] = {
        ...this.states[packId],
        status: 'paused',
        speedBytesPerSec: 0,
      };
      this.notify();
    }
  }

  async cancelDownload(packId: string): Promise<void> {
    const controller = this.controllers.get(packId);
    if (controller) {
      this.cancelRequested.add(packId);
      controller.abort();
      // clearPartialData runs in catch handler, also call synchronously after short yield for safety
    }
    await this.clearPartialData(packId);
  }

  private async clearPartialData(packId: string): Promise<void> {
    await idbDelete(STORE_CHUNKS, packId);
    this.memoryChunks.delete(packId);
    const prev = this.states[packId];
    this.states[packId] = {
      ...prev,
      status: prev?.installedVersion ? 'update_available' : 'not_downloaded',
      downloadedBytes: 0,
      speedBytesPerSec: 0,
      etaSeconds: null,
      errorMessage: null,
    };
    this.notify();
  }

  async deleteInstalledPack(packId: string): Promise<{ ok: boolean; reason?: string }> {
    const pack = this.packs.find((p) => p.id === packId);
    if (!pack) return { ok: false, reason: 'Paket tidak ditemukan.' };
    const guard = canDeleteInstalledPack(pack, this.states[packId]?.status);
    if (!guard.allowed) {
      return { ok: false, reason: guard.reason };
    }
    await idbDelete(STORE_INSTALLED, packId);
    await idbDelete(STORE_CHUNKS, packId);
    this.memoryChunks.delete(packId);
    this.states[packId] = {
      packId: pack.id,
      status: 'not_downloaded',
      downloadedBytes: 0,
      totalBytes: pack.sizeBytes,
      speedBytesPerSec: 0,
      etaSeconds: null,
      installedVersion: null,
      installedAt: null,
      installedSha256: null,
      errorMessage: null,
    };
    this.notify();
    return { ok: true };
  }

  async downloadAllMissing(allowCellularOnce = false): Promise<void> {
    if (!this.manifestLoaded) {
      await this.fetchManifest();
    }
    for (const pack of this.packs) {
      const st = this.states[pack.id];
      if (!st || st.status === 'not_downloaded' || st.status === 'update_available' || st.status === 'paused' || st.status === 'error') {
        await this.startOrResumeDownload(pack.id, { allowCellularOnce });
        if (this.cellularPromptPackId) break;
      }
    }
  }
}

export const cloudDownloadManager = new CloudDownloadManager();
