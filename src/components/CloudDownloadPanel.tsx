import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CloudDownload,
  Cpu,
  Crosshair,
  Disc,
  Flame,
  HardDrive,
  Lock,
  Map as MapIcon,
  MapPin,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import arenaBg from '../assets/images/bg_loading_arena_1796138126903.jpg';
import {
  canDeleteInstalledPack,
  formatBytes,
  formatEta,
  formatSpeed,
  getPackProgressPercent,
} from '../game/cloudDownload';
import type { CloudResourcePack, NetworkConnectionType } from '../game/types';
import { cloudDownloadManager, CloudSnapshot } from '../services/cloudDownloadManager';

// Local helper type matching CloudResourcePack['iconKey']
type PackIcon = CloudResourcePack['iconKey'];

interface CloudDownloadPanelProps {
  onClose: () => void;
}

type CloudTab = 'packs' | 'storage' | 'network';

function renderPackIcon(iconKey: PackIcon) {
  const cls = 'w-4 h-4 sm:w-5 sm:h-5 text-amber-400';
  switch (iconKey) {
    case 'core':
      return <Cpu className={cls} />;
    case 'maps':
      return <MapPin className={cls} />;
    case 'bermuda':
      return <MapIcon className={cls} />;
    case 'texture':
      return <Disc className={cls} />;
    case 'character':
      return <UserCheck className={cls} />;
    case 'weapon':
      return <Crosshair className={cls} />;
    case 'audio':
      return <Volume2 className={cls} />;
    case 'sakura':
      return <Sparkles className={cls} />;
    default:
      return <CloudDownload className={cls} />;
  }
}

export const CloudDownloadPanel: React.FC<CloudDownloadPanelProps> = ({ onClose }) => {
  const [snap, setSnap] = useState<CloudSnapshot>(() => cloudDownloadManager.getSnapshot());
  const [activeTab, setActiveTab] = useState<CloudTab>('packs');
  const [selectedPackId, setSelectedPackId] = useState<string>('core_expansion');
  const [cancelConfirmPackId, setCancelConfirmPackId] = useState<string | null>(null);
  const [storageFeedback, setStorageFeedback] = useState<string | null>(null);

  useEffect(() => {
    const unsub = cloudDownloadManager.subscribe(setSnap);
    void cloudDownloadManager.fetchManifest();
    return unsub;
  }, []);

  // Automatically track any currently active download if user hasn't locked onto another downloading item
  const focusedPack = useMemo(() => {
    const activeDownloading = snap.packs.find((p) => {
      const st = snap.states[p.id];
      return st && (st.status === 'downloading' || st.status === 'verifying' || st.status === 'installing');
    });
    if (activeDownloading) return activeDownloading;
    return snap.packs.find((p) => p.id === selectedPackId) || snap.packs[0];
  }, [snap.packs, snap.states, selectedPackId]);

  const focusedState = focusedPack ? snap.states[focusedPack.id] : undefined;
  const focusedPct = focusedState
    ? getPackProgressPercent(focusedState.downloadedBytes, focusedState.totalBytes)
    : 0;

  const installedCount = useMemo(
    () => snap.packs.filter((p) => snap.states[p.id]?.status === 'installed').length,
    [snap.packs, snap.states]
  );

  const networkLabel =
    snap.network === 'wifi'
      ? 'Wi-Fi Terhubung'
      : snap.network === 'cellular'
      ? 'Data Seluler'
      : 'Offline';

  const handlePrimaryAction = (pack: CloudResourcePack) => {
    setSelectedPackId(pack.id);
    const st = snap.states[pack.id];
    if (!st || st.status === 'not_downloaded' || st.status === 'update_available' || st.status === 'error') {
      void cloudDownloadManager.startOrResumeDownload(pack.id);
      return;
    }
    if (st.status === 'downloading') {
      cloudDownloadManager.pauseDownload(pack.id);
      return;
    }
    if (st.status === 'paused') {
      void cloudDownloadManager.startOrResumeDownload(pack.id);
    }
  };

  const handleDeletePack = async (packId: string) => {
    const res = await cloudDownloadManager.deleteInstalledPack(packId);
    if (!res.ok && res.reason) {
      setStorageFeedback(res.reason);
    } else {
      setStorageFeedback('Paket berhasil dihapus dari penyimpanan.');
    }
  };

  const statusHeadline = (() => {
    if (!focusedState) return 'Siap mengunduh data tambahan.';
    switch (focusedState.status) {
      case 'downloading':
        return `Mengunduh file... Kecepatan: ${formatSpeed(focusedState.speedBytesPerSec)}`;
      case 'verifying':
        return 'Memverifikasi integritas SHA-256 & format LSPAK1...';
      case 'installing':
        return 'Memasang resource paket ke penyimpanan game...';
      case 'paused':
        return `Unduhan dijeda · Siap dilanjutkan via HTTP Range`;
      case 'installed':
        return `Terpasang v${focusedState.installedVersion || focusedPack?.version} · SHA-256 Terverifikasi`;
      case 'update_available':
        return `Update tersedia untuk ${focusedPack?.name}`;
      case 'error':
        return focusedState.errorMessage || 'Unduhan gagal. Periksa koneksi dan coba lagi.';
      default:
        return `${focusedPack?.name} · ${formatBytes(focusedPack?.sizeBytes || 0)}`;
    }
  })();

  const cancelTargetPack = snap.packs.find((p) => p.id === cancelConfirmPackId) || null;
  const cellularPromptPack = snap.packs.find((p) => p.id === snap.cellularPromptPackId) || null;

  return (
    <div
      data-testid="cloud-download-panel"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#06080d] select-none"
    >
      {/* Battle Royale Backdrop Illustration + Embers */}
      <img
        src={arenaBg}
        alt="Last Survivor Battle Royale Backdrop"
        className="absolute inset-0 w-full h-full object-cover opacity-72 scale-105 filter blur-[1.5px]"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(245, 158, 11, 0.18) 0%, rgba(10, 12, 18, 0.62) 55%, rgba(5, 7, 11, 0.88) 100%)',
        }}
      />

      {/* Ambient Fire Sparks */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-85" aria-hidden="true">
        <span className="absolute left-[12%] bottom-[16%] w-1.5 h-1.5 bg-amber-400 rounded-full blur-[0.5px] animate-pulse" />
        <span className="absolute left-[24%] top-[28%] w-1 h-1 bg-orange-400 rounded-full animate-ping" />
        <span className="absolute right-[18%] bottom-[22%] w-1.5 h-1.5 bg-amber-300 rounded-full animate-pulse" />
        <span className="absolute right-[27%] top-[22%] w-1 h-1 bg-orange-500 rounded-full animate-ping" />
        <div
          className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-[560px] h-28 rounded-full opacity-40"
          style={{ background: 'radial-gradient(circle, rgba(249,115,22,0.58) 0%, transparent 72%)' }}
        />
      </div>

      {/* Top Game Title Header (LAST SURVIVOR) */}
      <div className="relative z-10 mb-1 sm:mb-2 [@media(max-height:520px)]:mb-0.5 flex items-center gap-2 tracking-[0.2em]">
        <span className="font-display font-black text-xl sm:text-3xl [@media(max-height:520px)]:text-base text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.9)]">
          LAST
        </span>
        <Flame className="w-5 h-5 sm:w-6 sm:h-6 [@media(max-height:520px)]:w-4 [@media(max-height:520px)]:h-4 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
        <span className="font-display font-black text-xl sm:text-3xl [@media(max-height:520px)]:text-base text-amber-400 drop-shadow-[0_3px_10px_rgba(0,0,0,0.9)]">
          SURVIVOR
        </span>
      </div>

      {/* Main Futuristic Sci-Fi Neon Yellow-Orange Chamfered Container */}
      <div className="relative z-10 w-[95vw] max-w-[760px] max-h-[88vh] [@media(max-height:520px)]:max-h-[90vh] flex flex-col">
        {/* Outer Neon Glow Frame */}
        <div
          className="relative flex flex-col bg-[#0b0e15]/94 border-2 border-amber-400/95 shadow-[0_0_36px_rgba(245,158,11,0.34)] overflow-hidden"
          style={{
            clipPath:
              'polygon(16px 0, calc(100% - 16px) 0, 100% 16px, 100% calc(100% - 16px), calc(100% - 16px) 100%, 16px 100%, 0 calc(100% - 16px), 0 16px)',
          }}
        >
          {/* Metallic Top Header Strip */}
          <div className="relative flex items-center justify-between bg-gradient-to-r from-[#141820] via-[#e2e8f0] to-[#141820] border-b-2 border-amber-400 px-3 sm:px-5 py-1.5 sm:py-2 [@media(max-height:520px)]:py-1">
            <div className="flex items-center gap-2 text-[10px] sm:text-xs font-semibold text-amber-300 bg-[#111622]/90 border border-amber-500/40 px-2 py-0.5">
              {snap.network === 'offline' ? (
                <WifiOff className="w-3.5 h-3.5 text-red-400" />
              ) : (
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span className="hidden sm:inline">{networkLabel}</span>
            </div>

            <h1 className="font-display font-extrabold text-sm sm:text-xl [@media(max-height:520px)]:text-sm tracking-wider text-slate-950 uppercase">
              UNDUH DATA TAMBAHAN
            </h1>

            <button
              type="button"
              data-testid="cloud-close-btn"
              onClick={onClose}
              aria-label="Tutup Unduh Data Tambahan"
              className="w-7 h-7 sm:w-8 sm:h-8 [@media(max-height:520px)]:w-6 [@media(max-height:520px)]:h-6 bg-[#141923] hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-400/70 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5 [@media(max-height:520px)]:w-3.5 [@media(max-height:520px)]:h-3.5" />
            </button>
          </div>

          {/* Sub-Tab Bar & Quick Batch Download */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-1.5 [@media(max-height:520px)]:py-1 bg-[#10141d] border-b border-amber-500/25">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="cloud-tab-packs"
                onClick={() => setActiveTab('packs')}
                className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold tracking-wide border transition-colors ${
                  activeTab === 'packs'
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-[#171d2a] text-slate-300 border-slate-700 hover:border-amber-400'
                }`}
              >
                Paket ({installedCount}/{snap.packs.length})
              </button>
              <button
                type="button"
                data-testid="cloud-tab-storage"
                onClick={() => {
                  setStorageFeedback(null);
                  setActiveTab('storage');
                }}
                className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold tracking-wide border transition-colors flex items-center gap-1 ${
                  activeTab === 'storage'
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-[#171d2a] text-slate-300 border-slate-700 hover:border-amber-400'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" /> Penyimpanan
              </button>
              <button
                type="button"
                data-testid="cloud-tab-network"
                onClick={() => setActiveTab('network')}
                className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold tracking-wide border transition-colors flex items-center gap-1 ${
                  activeTab === 'network'
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-[#171d2a] text-slate-300 border-slate-700 hover:border-amber-400'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" /> Wi-Fi & Jaringan
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="hidden md:inline text-slate-400 font-mono-tabular">
                Tersedia: {formatBytes(snap.storage.availableBytes)}
              </span>
              <button
                type="button"
                data-testid="cloud-download-all-btn"
                onClick={() => void cloudDownloadManager.downloadAllMissing()}
                className="px-2.5 py-1 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold tracking-wide text-[11px] whitespace-nowrap"
              >
                UNDUH SEMUA
              </button>
            </div>
          </div>

          {/* Body Content Based on Active Tab */}
          {activeTab === 'packs' && (
            <div className="flex flex-col px-3 sm:px-5 py-2 sm:py-3 [@media(max-height:520px)]:py-1.5 gap-2 [@media(max-height:520px)]:gap-1">
              {/* Scrollable 8 Resource Packs List */}
              <div
                data-testid="cloud-pack-list"
                className="max-h-[260px] [@media(max-height:520px)]:max-h-[96px] overflow-y-auto pr-1 divide-y divide-amber-500/15 border border-amber-500/20 bg-[#090c12]/70"
              >
                {snap.packs.map((pack) => {
                  const st = snap.states[pack.id];
                  const pct = st ? getPackProgressPercent(st.downloadedBytes, st.totalBytes) : 0;
                  const isSelected = focusedPack?.id === pack.id;
                  const statusLabel = (() => {
                    if (!st) return 'Siap Diunduh';
                    switch (st.status) {
                      case 'installed':
                        return 'Terpasang';
                      case 'downloading':
                        return `Mengunduh ${pct}%`;
                      case 'verifying':
                        return 'Verifikasi SHA-256';
                      case 'installing':
                        return 'Memasang...';
                      case 'paused':
                        return `Dijeda ${pct}%`;
                      case 'update_available':
                        return 'Update Tersedia';
                      case 'error':
                        return 'Gagal';
                      default:
                        return 'Belum Diunduh';
                    }
                  })();

                  return (
                    <div
                      key={pack.id}
                      data-testid={`cloud-pack-row-${pack.id}`}
                      onClick={() => setSelectedPackId(pack.id)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 sm:py-2 cursor-pointer transition-colors ${
                        isSelected ? 'bg-amber-500/12' : 'hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 border border-amber-400/80 bg-[#151923] flex items-center justify-center shadow-[0_0_8px_rgba(251,191,36,0.2)]">
                          {renderPackIcon(pack.iconKey)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-xs sm:text-sm text-white truncate">
                              {pack.name}
                            </span>
                            <span className="text-[9px] sm:text-[10px] px-1.5 py-0.5 bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold">
                              {pack.category}
                            </span>
                            {pack.required && (
                              <span className="text-[9px] px-1 py-0.5 bg-orange-500/20 text-orange-300 font-bold">
                                WAJIB
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-slate-400 truncate">
                            <span className="font-mono-tabular text-slate-300">
                              {formatBytes(pack.sizeBytes)}
                            </span>
                            <span>·</span>
                            <span>v{pack.version}</span>
                            <span className="hidden sm:inline">·</span>
                            <span className="hidden sm:inline truncate">{pack.gameFeatureImpact}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          data-testid={`cloud-pack-status-${pack.id}`}
                          className={`text-[10px] sm:text-xs font-bold whitespace-nowrap ${
                            st?.status === 'installed'
                              ? 'text-emerald-400'
                              : st?.status === 'error'
                              ? 'text-red-400'
                              : st?.status === 'downloading'
                              ? 'text-amber-300'
                              : st?.status === 'paused'
                              ? 'text-sky-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {statusLabel}
                        </span>

                        {st?.status === 'installed' ? (
                          <span className="w-7 h-7 flex items-center justify-center bg-emerald-500/15 border border-emerald-500/50 text-emerald-400">
                            <CheckCircle2 className="w-4 h-4" />
                          </span>
                        ) : (
                          <button
                            type="button"
                            data-testid={`cloud-pack-action-${pack.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePrimaryAction(pack);
                            }}
                            className={`px-2.5 py-1 text-[10px] sm:text-xs font-extrabold border whitespace-nowrap transition-colors ${
                              st?.status === 'downloading'
                                ? 'bg-slate-200 hover:bg-white text-slate-950 border-white'
                                : st?.status === 'error'
                                ? 'bg-red-500 hover:bg-red-400 text-white border-red-300'
                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300'
                            }`}
                          >
                            {st?.status === 'downloading'
                              ? 'JEDA'
                              : st?.status === 'paused'
                              ? 'LANJUTKAN'
                              : st?.status === 'error'
                              ? 'COBA LAGI'
                              : 'UNDUH'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Active Download Telemetry & Reference JEDA / BATAL Control Block */}
              {focusedPack && focusedState && (
                <div className="flex flex-col items-center pt-1 pb-1 [@media(max-height:520px)]:pt-0.5 [@media(max-height:520px)]:pb-0">
                  <p
                    data-testid="cloud-active-headline"
                    className={`text-xs sm:text-sm [@media(max-height:520px)]:text-[11px] font-medium text-center mb-1.5 [@media(max-height:520px)]:mb-1 ${
                      focusedState.status === 'error'
                        ? 'text-red-400'
                        : focusedState.status === 'installed'
                        ? 'text-emerald-400'
                        : 'text-slate-200'
                    }`}
                  >
                    {statusHeadline}
                  </p>

                  {/* Smooth Orange-Yellow Neon Progress Bar */}
                  <div className="w-full max-w-[540px] h-2.5 sm:h-3 [@media(max-height:520px)]:h-2 bg-[#12151c] border border-amber-500/50 p-[1px] overflow-hidden">
                    <div
                      data-testid="cloud-progress-fill"
                      className="h-full transition-[width] duration-150 ease-out"
                      style={{
                        width: `${focusedState.status === 'installed' ? 100 : focusedPct}%`,
                        background:
                          focusedState.status === 'error'
                            ? 'linear-gradient(90deg, #ef4444, #f97316)'
                            : focusedState.status === 'installed'
                            ? 'linear-gradient(90deg, #10b981, #34d399)'
                            : 'linear-gradient(90deg, #f59e0b, #fbbf24)',
                        boxShadow: '0 0 12px rgba(251, 191, 36, 0.6)',
                      }}
                    />
                  </div>

                  {/* XX% (downloaded / total) & Sisa waktu */}
                  <div className="mt-1.5 [@media(max-height:520px)]:mt-1 flex flex-col items-center text-center">
                    <span
                      data-testid="cloud-progress-bytes"
                      className="text-xs sm:text-sm [@media(max-height:520px)]:text-[11px] font-bold font-mono-tabular text-amber-400"
                    >
                      {focusedState.status === 'installed' ? 100 : focusedPct}% (
                      {formatBytes(
                        focusedState.status === 'installed'
                          ? focusedPack.sizeBytes
                          : focusedState.downloadedBytes
                      )}{' '}
                      / {formatBytes(focusedPack.sizeBytes)})
                    </span>
                    {focusedState.status === 'downloading' && (
                      <span className="text-[11px] sm:text-xs [@media(max-height:520px)]:text-[10px] text-slate-300">
                        Sisa waktu:{' '}
                        <strong className="text-amber-400 font-semibold">
                          {formatEta(focusedState.etaSeconds)}
                        </strong>
                      </span>
                    )}
                  </div>

                  {/* Bottom Pair Buttons matching Reference Layout (JEDA / LANJUTKAN / UNDUH / COBA LAGI + BATAL) */}
                  <div className="mt-2 sm:mt-2.5 [@media(max-height:520px)]:mt-1 flex items-center justify-center gap-3 w-full max-w-[420px]">
                    {focusedState.status === 'downloading' ? (
                      <button
                        type="button"
                        data-testid="cloud-primary-btn"
                        onClick={() => cloudDownloadManager.pauseDownload(focusedPack.id)}
                        className="flex-1 py-1.5 sm:py-2 bg-slate-100 hover:bg-white text-slate-950 font-display font-extrabold text-xs sm:text-sm tracking-wider shadow-md flex items-center justify-center gap-1.5"
                      >
                        <Pause className="w-3.5 h-3.5" /> JEDA
                      </button>
                    ) : focusedState.status === 'paused' ? (
                      <button
                        type="button"
                        data-testid="cloud-primary-btn"
                        onClick={() => void cloudDownloadManager.startOrResumeDownload(focusedPack.id)}
                        className="flex-1 py-1.5 sm:py-2 bg-slate-100 hover:bg-white text-slate-950 font-display font-extrabold text-xs sm:text-sm tracking-wider shadow-md flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" /> LANJUTKAN
                      </button>
                    ) : focusedState.status === 'error' ? (
                      <button
                        type="button"
                        data-testid="cloud-primary-btn"
                        onClick={() => void cloudDownloadManager.startOrResumeDownload(focusedPack.id)}
                        className="flex-1 py-1.5 sm:py-2 bg-slate-100 hover:bg-white text-slate-950 font-display font-extrabold text-xs sm:text-sm tracking-wider shadow-md flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> COBA LAGI
                      </button>
                    ) : focusedState.status === 'installed' ? (
                      <button
                        type="button"
                        data-testid="cloud-primary-btn"
                        disabled
                        className="flex-1 py-1.5 sm:py-2 bg-emerald-600/30 border border-emerald-500/60 text-emerald-300 font-display font-extrabold text-xs sm:text-sm tracking-wider flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-4 h-4" /> TERPASANG
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="cloud-primary-btn"
                        onClick={() => void cloudDownloadManager.startOrResumeDownload(focusedPack.id)}
                        className="flex-1 py-1.5 sm:py-2 bg-slate-100 hover:bg-white text-slate-950 font-display font-extrabold text-xs sm:text-sm tracking-wider shadow-md flex items-center justify-center gap-1.5"
                      >
                        <CloudDownload className="w-4 h-4" /> UNDUH
                      </button>
                    )}

                    {/* Cancel / Delete Secondary Action */}
                    {focusedState.status === 'downloading' ||
                    focusedState.status === 'paused' ||
                    focusedState.status === 'error' ? (
                      <button
                        type="button"
                        data-testid="cloud-cancel-btn"
                        onClick={() => setCancelConfirmPackId(focusedPack.id)}
                        className="flex-1 py-1.5 sm:py-2 bg-gradient-to-b from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-slate-950 font-display font-extrabold text-xs sm:text-sm tracking-wider shadow-md"
                      >
                        BATAL
                      </button>
                    ) : focusedState.status === 'installed' ? (
                      <button
                        type="button"
                        data-testid="cloud-cancel-btn"
                        disabled={!canDeleteInstalledPack(focusedPack, focusedState.status).allowed}
                        onClick={() => void handleDeletePack(focusedPack.id)}
                        className="flex-1 py-1.5 sm:py-2 bg-gradient-to-b from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 disabled:opacity-45 text-slate-950 font-display font-extrabold text-xs sm:text-sm tracking-wider shadow-md"
                      >
                        {focusedPack.required ? 'PAKET INTI' : 'HAPUS'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="cloud-cancel-btn"
                        onClick={onClose}
                        className="flex-1 py-1.5 sm:py-2 bg-gradient-to-b from-orange-500 to-orange-600 hover:from-orange-400 hover:to-orange-500 text-slate-950 font-display font-extrabold text-xs sm:text-sm tracking-wider shadow-md"
                      >
                        TUTUP
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'storage' && (
            <div data-testid="cloud-storage-view" className="px-4 py-3 space-y-2.5 max-h-[340px] [@media(max-height:520px)]:max-h-[210px] overflow-y-auto">
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-[#121722] border border-amber-500/30 p-2.5">
                  <p className="text-[10px] text-slate-400">Total Ukuran Semua Paket</p>
                  <p className="text-sm font-bold font-mono-tabular text-white">
                    {formatBytes(snap.storage.totalCatalogBytes)}
                  </p>
                </div>
                <div className="bg-[#121722] border border-amber-500/30 p-2.5">
                  <p className="text-[10px] text-slate-400">Digunakan oleh Game</p>
                  <p className="text-sm font-bold font-mono-tabular text-amber-400">
                    {formatBytes(snap.storage.installedBytes + snap.storage.partialBytes)}
                  </p>
                </div>
                <div className="bg-[#121722] border border-amber-500/30 p-2.5">
                  <p className="text-[10px] text-slate-400">Ruang Tersedia</p>
                  <p className="text-sm font-bold font-mono-tabular text-emerald-400">
                    {formatBytes(snap.storage.availableBytes)}
                  </p>
                </div>
              </div>

              {storageFeedback && (
                <div className="text-xs bg-amber-500/15 border border-amber-400/50 text-amber-200 px-3 py-1.5">
                  {storageFeedback}
                </div>
              )}

              <div className="divide-y divide-slate-800 border border-slate-800 bg-[#090c12]">
                {snap.packs.map((pack) => {
                  const st = snap.states[pack.id];
                  const isInstalled = st?.status === 'installed';
                  const hasPartial = (st?.downloadedBytes || 0) > 0 && !isInstalled;
                  const delCheck = canDeleteInstalledPack(pack, st?.status);

                  return (
                    <div key={pack.id} className="flex items-center justify-between px-3 py-2 text-xs">
                      <div>
                        <p className="font-semibold text-white flex items-center gap-1.5">
                          {pack.name}
                          {pack.required && <Lock className="w-3 h-3 text-amber-400" />}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono-tabular">
                          {pack.androidTargetPath} · {formatBytes(pack.sizeBytes)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {isInstalled ? (
                          <button
                            type="button"
                            data-testid={`cloud-storage-delete-${pack.id}`}
                            disabled={!delCheck.allowed}
                            onClick={() => void handleDeletePack(pack.id)}
                            className="px-2.5 py-1 bg-red-500/20 hover:bg-red-500/35 disabled:opacity-40 border border-red-500/50 text-red-300 font-bold flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" /> {pack.required ? 'Core' : 'Hapus'}
                          </button>
                        ) : hasPartial ? (
                          <button
                            type="button"
                            onClick={() => void cloudDownloadManager.cancelDownload(pack.id)}
                            className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/50 text-amber-300 font-bold"
                          >
                            Bersihkan Parsial
                          </button>
                        ) : (
                          <span className="text-slate-500">Belum terpasang</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'network' && (
            <div data-testid="cloud-network-view" className="px-4 py-3 space-y-2.5 max-h-[340px] [@media(max-height:520px)]:max-h-[210px] overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex items-center justify-between bg-[#121722] border border-slate-700 p-2.5 cursor-pointer">
                  <span className="text-slate-200 font-medium">Unduh otomatis menggunakan Wi-Fi</span>
                  <input
                    type="checkbox"
                    checked={snap.settings.autoDownloadWifi}
                    onChange={(e) =>
                      cloudDownloadManager.updateSettings({ autoDownloadWifi: e.target.checked })
                    }
                    className="accent-amber-400 w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between bg-[#121722] border border-slate-700 p-2.5 cursor-pointer">
                  <span className="text-slate-200 font-medium">Download hanya saat Wi-Fi</span>
                  <input
                    type="checkbox"
                    data-testid="cloud-toggle-wifi-only"
                    checked={snap.settings.wifiOnly}
                    onChange={(e) =>
                      cloudDownloadManager.updateSettings({
                        wifiOnly: e.target.checked,
                        allowCellular: e.target.checked ? false : snap.settings.allowCellular,
                      })
                    }
                    className="accent-amber-400 w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between bg-[#121722] border border-slate-700 p-2.5 cursor-pointer">
                  <span className="text-slate-200 font-medium">Izinkan download melalui data seluler</span>
                  <input
                    type="checkbox"
                    data-testid="cloud-toggle-allow-cellular"
                    checked={snap.settings.allowCellular}
                    onChange={(e) =>
                      cloudDownloadManager.updateSettings({
                        allowCellular: e.target.checked,
                        wifiOnly: e.target.checked ? false : snap.settings.wifiOnly,
                      })
                    }
                    className="accent-amber-400 w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between bg-[#121722] border border-slate-700 p-2.5 cursor-pointer">
                  <span className="text-slate-200 font-medium">Download otomatis saat membuka lobby</span>
                  <input
                    type="checkbox"
                    checked={snap.settings.autoDownloadOnLobby}
                    onChange={(e) =>
                      cloudDownloadManager.updateSettings({ autoDownloadOnLobby: e.target.checked })
                    }
                    className="accent-amber-400 w-4 h-4"
                  />
                </label>
              </div>

              <div className="bg-[#121722] border border-amber-500/30 p-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-white">Profil Koneksi Perangkat</p>
                  <p className="text-[11px] text-slate-400">Status aktif: {networkLabel}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['auto', 'wifi', 'cellular', 'offline'] as Array<'auto' | NetworkConnectionType>).map(
                    (modeOpt) => (
                      <button
                        key={modeOpt}
                        type="button"
                        data-testid={`cloud-net-mode-${modeOpt}`}
                        onClick={() =>
                          cloudDownloadManager.updateSettings({ simulatedNetwork: modeOpt })
                        }
                        className={`px-2.5 py-1 font-bold uppercase text-[10px] border ${
                          snap.settings.simulatedNetwork === modeOpt
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-[#0b0e14] text-slate-300 border-slate-700 hover:border-amber-400'
                        }`}
                      >
                        {modeOpt === 'auto'
                          ? 'Otomatis'
                          : modeOpt === 'wifi'
                          ? 'Wi-Fi'
                          : modeOpt === 'cellular'
                          ? 'Seluler'
                          : 'Offline'}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Reference Checkbox Row: [✓] Unduh otomatis menggunakan Wi-Fi */}
        <label className="mt-1.5 sm:mt-2 self-center flex items-center gap-2 cursor-pointer text-xs sm:text-sm font-medium text-white drop-shadow">
          <button
            type="button"
            role="checkbox"
            data-testid="cloud-bottom-wifi-checkbox"
            aria-checked={snap.settings.autoDownloadWifi}
            onClick={() =>
              cloudDownloadManager.updateSettings({
                autoDownloadWifi: !snap.settings.autoDownloadWifi,
              })
            }
            className={`w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center border transition-colors ${
              snap.settings.autoDownloadWifi
                ? 'bg-amber-400 border-amber-300 text-slate-950'
                : 'bg-[#10141d] border-amber-400/70 text-transparent'
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" />
          </button>
          <span>Unduh otomatis menggunakan Wi-Fi</span>
        </label>
      </div>

      {/* Cancel Download Confirmation Modal */}
      {cancelTargetPack && (
        <div
          data-testid="cloud-cancel-modal"
          className="fixed inset-0 z-60 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="bg-[#0e121a] border-2 border-amber-400 max-w-sm w-full p-4 space-y-3 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-400 font-display font-bold text-base">
              <AlertTriangle className="w-5 h-5" />
              <span>Batalkan Unduhan?</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-200">
              Data sementara untuk <strong>{cancelTargetPack.name}</strong> akan dihapus dan unduhan
              harus dimulai ulang dari awal.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCancelConfirmPackId(null)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                KEMBALI
              </button>
              <button
                type="button"
                data-testid="cloud-confirm-cancel-btn"
                onClick={() => {
                  const pid = cancelTargetPack.id;
                  setCancelConfirmPackId(null);
                  void cloudDownloadManager.cancelDownload(pid);
                }}
                className="px-4 py-1.5 bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-extrabold"
              >
                YA, BATALKAN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cellular Network Warning Modal */}
      {cellularPromptPack && (
        <div
          data-testid="cloud-cellular-modal"
          className="fixed inset-0 z-60 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="bg-[#0e121a] border-2 border-amber-400 max-w-sm w-full p-4 space-y-3 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-400 font-display font-bold text-base">
              <ShieldAlert className="w-5 h-5" />
              <span>Peringatan Data Seluler</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-200">
              {snap.cellularPromptReason ||
                `Anda sedang menggunakan jaringan seluler. Mengunduh ${cellularPromptPack.name} (${formatBytes(cellularPromptPack.sizeBytes)}) akan memakai kuota internet Anda.`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                data-testid="cloud-cellular-wait-btn"
                onClick={() => cloudDownloadManager.dismissCellularPrompt()}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
              >
                TUNGGU WI-FI
              </button>
              <button
                type="button"
                data-testid="cloud-cellular-proceed-btn"
                onClick={() => {
                  const pid = cellularPromptPack.id;
                  cloudDownloadManager.updateSettings({ allowCellular: true, wifiOnly: false });
                  void cloudDownloadManager.startOrResumeDownload(pid, { allowCellularOnce: true });
                }}
                className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
              >
                UNDUH PAKAI SELULER
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
