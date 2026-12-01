import type {
  CloudDownloadSettings,
  CloudPackRuntimeState,
  CloudResourcePack,
  CloudStorageSnapshot,
  NetworkConnectionType,
} from './types.ts';

export const LSPAK_MAGIC = 'LSPAK1';
export const LSPAK_HEADER_SIZE = 80;

export const DEFAULT_CLOUD_SETTINGS: CloudDownloadSettings = {
  autoDownloadWifi: true,
  wifiOnly: true,
  allowCellular: false,
  autoDownloadOnLobby: true,
  simulatedNetwork: 'auto',
  simulatedQuotaBytes: null,
};

export interface CloudPackCatalogEntry extends Omit<CloudResourcePack, 'sha256'> {
  sha256?: string;
}

export const CLOUD_PACK_CATALOG: CloudPackCatalogEntry[] = [
  {
    id: 'core_expansion',
    name: 'Paket Ekspansi Utama',
    description: 'Asset inti gameplay, shader pertempuran, sistem UI lanjutan, dan data sinkronisasi match.',
    category: 'CORE PACK',
    version: '1.4.2',
    sizeBytes: 8 * 1024 * 1024, // 8.00 MB real verifiable LSPAK1 stream
    required: true,
    iconKey: 'core',
    downloadUrl: '/api/cloud/packs/core_expansion',
    androidTargetPath: 'user://resources/core/core_expansion.lspak',
    gameFeatureImpact: 'Wajib untuk Classic, Ranked, dan seluruh mode Battle Royale.',
  },
  {
    id: 'maps_modes',
    name: 'Peta dan Mode Baru',
    description: 'Rotasi zona taktis, konfigurasi mode Ranked, Training Ground, dan skema pesawat drop.',
    category: 'BERMUDA MAP PACK',
    version: '1.4.0',
    sizeBytes: 4 * 1024 * 1024, // 4.00 MB
    required: false,
    iconKey: 'maps',
    downloadUrl: '/api/cloud/packs/maps_modes',
    androidTargetPath: 'user://resources/maps/maps_modes.lspak',
    gameFeatureImpact: 'Membuka rotasi mode acara & arena taktis tambahan.',
  },
  {
    id: 'bermuda_resources',
    name: 'Bermuda Map Resources',
    description: 'Mesh bangunan, relief gunung, sungai, dermaga Sentosa, Peak, Clock Tower, dan Hangar.',
    category: 'BERMUDA MAP PACK',
    version: '2.1.0',
    sizeBytes: 5 * 1024 * 1024, // 5.00 MB
    required: false,
    iconKey: 'bermuda',
    downloadUrl: '/api/cloud/packs/bermuda_resources',
    androidTargetPath: 'user://resources/maps/bermuda_resources.lspak',
    gameFeatureImpact: 'Memperkaya detail 8 wilayah Bermuda di mode Classic & Ranked.',
  },
  {
    id: 'hd_textures',
    name: 'HD Texture Pack',
    description: 'Material PBR resolusi tinggi untuk medan, kendaraan, dinding benteng, dan refleksi permukaan.',
    category: 'HD TEXTURE PACK',
    version: '1.3.1',
    sizeBytes: 6 * 1024 * 1024, // 6.00 MB
    required: false,
    iconKey: 'texture',
    downloadUrl: '/api/cloud/packs/hd_textures',
    androidTargetPath: 'user://resources/textures/hd_textures.lspak',
    gameFeatureImpact: 'Mengaktifkan preset grafis High/Ultra dengan tekstur HD.',
  },
  {
    id: 'character_skins',
    name: 'Character and Skin Pack',
    description: 'Model 3D Kael, Mira, Shadow Strike, serta setelan kostum dan helm taktis di Lobby & Arena.',
    category: 'CHARACTER PACK',
    version: '1.5.0',
    sizeBytes: 3 * 1024 * 1024, // 3.00 MB
    required: false,
    iconKey: 'character',
    downloadUrl: '/api/cloud/packs/character_skins',
    androidTargetPath: 'user://resources/characters/character_skins.lspak',
    gameFeatureImpact: 'Menampilkan seluruh skin karakter di Lobby, Vault, dan Lucky Royale.',
  },
  {
    id: 'weapon_anim',
    name: 'Weapon and Animation Pack',
    description: 'Model senjata AR/SMG/Sniper, animasi reload, recoil, attachment scope, dan muzzle flash.',
    category: 'WEAPON PACK',
    version: '1.4.5',
    sizeBytes: 2560 * 1024, // 2.50 MB
    required: false,
    iconKey: 'weapon',
    downloadUrl: '/api/cloud/packs/weapon_anim',
    androidTargetPath: 'user://resources/weapons/weapon_anim.lspak',
    gameFeatureImpact: 'Menampilkan animasi senjata penuh & efek skin Weapon Royale.',
  },
  {
    id: 'audio_music',
    name: 'Audio and Music Pack',
    description: 'Efek tembakan spasial, langkah kaki, kendaraan, musik lobi, dan voice callout.',
    category: 'AUDIO PACK',
    version: '1.2.4',
    sizeBytes: 2 * 1024 * 1024, // 2.00 MB
    required: false,
    iconKey: 'audio',
    downloadUrl: '/api/cloud/packs/audio_music',
    androidTargetPath: 'user://resources/audio/audio_music.lspak',
    gameFeatureImpact: 'Suara senjata resolusi penuh dan musik tema Season 1.',
  },
  {
    id: 'sakura_season1',
    name: 'Sakura Season 1 Pack',
    description: 'Bundle khusus Season 1: kelopak sakura, Parasut Sakura, dan kosmetik Booyah Pass.',
    category: 'SAKURA SEASON PACK',
    version: '1.0.9',
    sizeBytes: 3584 * 1024, // 3.50 MB
    required: false,
    iconKey: 'sakura',
    downloadUrl: '/api/cloud/packs/sakura_season1',
    androidTargetPath: 'user://resources/events/sakura_season1.lspak',
    gameFeatureImpact: 'Mengaktifkan visual event Sakura Season 1 & Booyah Pass.',
  },
];

export function hashSeedFromString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Generates an exact byte slice `[start, endInclusive]` of a deterministic LSPAK1
 * container binary for a given pack ID and version. Because every block is derived
 * purely from `(packSeed, blockIndex)`, any arbitrary Range request matches the full file
 * byte-for-byte without needing to keep multi-megabyte buffers resident.
 */
export function generateLspakByteSlice(
  packId: string,
  version: string,
  totalBytes: number,
  start: number,
  endInclusive: number
): Uint8Array {
  const safeStart = Math.max(0, start);
  const safeEnd = Math.min(totalBytes - 1, endInclusive);
  const length = Math.max(0, safeEnd - safeStart + 1);
  const out = new Uint8Array(length);
  if (length === 0) return out;

  const seed = hashSeedFromString(`${packId}@${version}`);
  let header: Uint8Array | null = null;
  if (safeStart < LSPAK_HEADER_SIZE) {
    header = new Uint8Array(LSPAK_HEADER_SIZE);
    for (let i = 0; i < LSPAK_MAGIC.length; i += 1) {
      header[i] = LSPAK_MAGIC.charCodeAt(i);
    }
    header[6] = 1;
    header[7] = 0;
    const view = new DataView(header.buffer);
    view.setUint32(8, seed, true);
    view.setUint32(12, totalBytes >>> 0, true);
    const meta = `${packId}:${version}`;
    for (let i = 0; i < meta.length && 16 + i < LSPAK_HEADER_SIZE; i += 1) {
      header[16 + i] = meta.charCodeAt(i);
    }
  }

  for (let offset = 0; offset < length; offset += 1) {
    const absPos = safeStart + offset;
    if (absPos < LSPAK_HEADER_SIZE && header) {
      out[offset] = header[absPos];
    } else {
      const wordIdx = absPos >>> 2;
      let x = (seed ^ Math.imul(wordIdx + 1, 0x9e3779b1)) >>> 0;
      x ^= x >>> 16;
      x = Math.imul(x, 0x85ebca6b) >>> 0;
      x ^= x >>> 13;
      x = Math.imul(x, 0xc2b2ae35) >>> 0;
      x ^= x >>> 16;
      const shift = (absPos & 3) * 8;
      out[offset] = (x >>> shift) & 0xff;
    }
  }

  return out;
}

export function validateLspakFormat(
  bytes: Uint8Array,
  expectedPackId: string,
  expectedTotalBytes: number
): { valid: boolean; reason?: string } {
  if (bytes.byteLength !== expectedTotalBytes) {
    return {
      valid: false,
      reason: `Ukuran file tidak sesuai (${bytes.byteLength} / ${expectedTotalBytes} bytes).`,
    };
  }
  if (bytes.byteLength < LSPAK_HEADER_SIZE) {
    return { valid: false, reason: 'Header paket terlalu pendek atau terpotong.' };
  }
  for (let i = 0; i < LSPAK_MAGIC.length; i += 1) {
    if (bytes[i] !== LSPAK_MAGIC.charCodeAt(i)) {
      return { valid: false, reason: 'Format kontainer LSPAK1 tidak valid atau rusak.' };
    }
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, LSPAK_HEADER_SIZE);
  const declaredLen = view.getUint32(12, true);
  if (declaredLen !== expectedTotalBytes) {
    return { valid: false, reason: 'Metadata panjang payload LSPAK1 tidak cocok.' };
  }
  let metaSlice = '';
  for (let i = 16; i < LSPAK_HEADER_SIZE; i += 1) {
    if (bytes[i] === 0) break;
    metaSlice += String.fromCharCode(bytes[i]);
  }
  if (!metaSlice.startsWith(`${expectedPackId}:`)) {
    return { valid: false, reason: 'Identitas paket di header tidak cocok.' };
  }
  return { valid: true };
}

export function parseHttpRangeHeader(
  rangeHeader: string | undefined,
  totalBytes: number
): { start: number; end: number; isPartial: boolean } | { error: 416 } {
  if (!rangeHeader) {
    return { start: 0, end: totalBytes - 1, isPartial: false };
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) {
    return { error: 416 };
  }
  const [, startStr, endStr] = match;
  if (!startStr && !endStr) {
    return { error: 416 };
  }
  if (!startStr && endStr) {
    const suffixLen = Number.parseInt(endStr, 10);
    if (!Number.isFinite(suffixLen) || suffixLen <= 0) return { error: 416 };
    const start = Math.max(0, totalBytes - suffixLen);
    return { start, end: totalBytes - 1, isPartial: true };
  }
  const start = Number.parseInt(startStr, 10);
  const end = endStr ? Math.min(totalBytes - 1, Number.parseInt(endStr, 10)) : totalBytes - 1;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= totalBytes || end < start) {
    return { error: 416 };
  }
  return { start, end, isPartial: true };
}

export function isAllowedDownloadUrl(rawUrl: string): boolean {
  if (rawUrl.startsWith('/api/cloud/packs/')) return true;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function formatBytes(bytes: number): string {
  const safe = Math.max(0, bytes);
  if (safe >= 1024 * 1024 * 1024) {
    return `${(safe / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (safe >= 1024) {
    return `${(safe / 1024).toFixed(1)} KB`;
  }
  return `${Math.round(safe)} B`;
}

export function formatSpeed(bytesPerSec: number): string {
  const safe = Math.max(0, bytesPerSec);
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(1)} MB/s`;
  }
  if (safe >= 1024) {
    return `${Math.round(safe / 1024)} KB/s`;
  }
  return `${Math.round(safe)} B/s`;
}

export function formatEta(etaSeconds: number | null): string {
  if (etaSeconds === null || !Number.isFinite(etaSeconds) || etaSeconds < 0) {
    return 'Menghitung...';
  }
  if (etaSeconds < 60) {
    const secs = Math.max(1, Math.ceil(etaSeconds));
    return `${String(secs).padStart(2, '0')} detik`;
  }
  const mins = Math.max(1, Math.ceil(etaSeconds / 60));
  return `${String(mins).padStart(2, '0')} menit`;
}

export function getPackProgressPercent(downloadedBytes: number, totalBytes: number): number {
  if (totalBytes <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((downloadedBytes / totalBytes) * 100)));
}

export function evaluateNetworkDownloadPermission(
  network: NetworkConnectionType,
  settings: CloudDownloadSettings,
  userExplicitCellularBypass = false
): {
  allowed: boolean;
  requiresCellularConfirm: boolean;
  reason?: string;
} {
  if (network === 'offline') {
    return {
      allowed: false,
      requiresCellularConfirm: false,
      reason: 'Tidak ada koneksi internet. Hubungkan Wi-Fi atau data seluler untuk mengunduh.',
    };
  }
  if (network === 'wifi') {
    return { allowed: true, requiresCellularConfirm: false };
  }
  // Cellular network
  if (settings.wifiOnly && !settings.allowCellular) {
    return {
      allowed: false,
      requiresCellularConfirm: true,
      reason: 'Mode Wi-Fi Only aktif. Izinkan data seluler untuk mengunduh paket.',
    };
  }
  if (!userExplicitCellularBypass) {
    return {
      allowed: false,
      requiresCellularConfirm: true,
      reason: 'Mengunduh melalui data seluler dapat menggunakan kuota paket internet Anda.',
    };
  }
  return { allowed: true, requiresCellularConfirm: false };
}

export function checkStorageCapacityForPack(
  packSizeBytes: number,
  alreadyDownloadedBytes: number,
  storage: CloudStorageSnapshot
): { ok: boolean; neededBytes: number; reason?: string } {
  const remainingBytes = Math.max(0, packSizeBytes - alreadyDownloadedBytes);
  // Require a tiny 256 KB safety headroom alongside remaining payload bytes
  const safetyHeadroom = 256 * 1024;
  if (storage.availableBytes < remainingBytes + safetyHeadroom) {
    return {
      ok: false,
      neededBytes: remainingBytes + safetyHeadroom,
      reason: `Penyimpanan tidak cukup. Dibutuhkan ${formatBytes(remainingBytes + safetyHeadroom)}, tersedia ${formatBytes(storage.availableBytes)}.`,
    };
  }
  return { ok: true, neededBytes: remainingBytes };
}

export function canDeleteInstalledPack(
  pack: Pick<CloudResourcePack, 'id' | 'required' | 'name'>,
  runtimeStatus?: CloudPackRuntimeState['status']
): { allowed: boolean; reason?: string } {
  if (pack.required) {
    return {
      allowed: false,
      reason: `${pack.name} adalah paket CORE wajib agar game tetap stabil.`,
    };
  }
  if (runtimeStatus === 'downloading' || runtimeStatus === 'installing' || runtimeStatus === 'verifying') {
    return {
      allowed: false,
      reason: 'Tidak dapat menghapus paket yang sedang diunduh atau dipasang.',
    };
  }
  return { allowed: true };
}

export function summarizeCloudDownloads(
  packs: CloudResourcePack[],
  states: Record<string, CloudPackRuntimeState>
): {
  totalCount: number;
  installedCount: number;
  updatesAvailableCount: number;
  activeDownloadingCount: number;
  activePack: CloudResourcePack | null;
  activeState: CloudPackRuntimeState | null;
  overallProgressPct: number;
} {
  let installedCount = 0;
  let updatesAvailableCount = 0;
  let activeDownloadingCount = 0;
  let activePack: CloudResourcePack | null = null;
  let activeState: CloudPackRuntimeState | null = null;
  let totalBytesAll = 0;
  let downloadedBytesAll = 0;

  for (const pack of packs) {
    const st = states[pack.id];
    totalBytesAll += pack.sizeBytes;
    if (!st) {
      updatesAvailableCount += 1;
      continue;
    }
    if (st.status === 'installed') {
      installedCount += 1;
      downloadedBytesAll += pack.sizeBytes;
      if (st.installedVersion && st.installedVersion !== pack.version) {
        updatesAvailableCount += 1;
      }
    } else {
      updatesAvailableCount += 1;
      downloadedBytesAll += Math.min(pack.sizeBytes, st.downloadedBytes);
    }

    if (st.status === 'downloading' || st.status === 'verifying' || st.status === 'installing') {
      activeDownloadingCount += 1;
      if (!activePack) {
        activePack = pack;
        activeState = st;
      }
    }
  }

  return {
    totalCount: packs.length,
    installedCount,
    updatesAvailableCount,
    activeDownloadingCount,
    activePack,
    activeState,
    overallProgressPct: getPackProgressPercent(downloadedBytesAll, totalBytesAll),
  };
}
