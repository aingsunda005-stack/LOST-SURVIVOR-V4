import React from 'react';
import { Coins, Gem, RefreshCw, UserRound, WifiOff } from 'lucide-react';
import { PlayerProfile } from '../game/types';

export const ORIGINAL_LOGO_SRC = '/assets/aistudio/1796148806427_fb60b81c.jpg';

export type BootStartupStage = 'black' | 'logo' | 'loading';

interface BootLoadingProps {
  stage: BootStartupStage;
  progress: number;
  statusLabel: string;
  offlineNotice?: string;
  onRetryConnection?: () => void;
  onContinueOfflineGuest?: () => void;
}

export const BootLoadingScreen: React.FC<BootLoadingProps> = ({
  stage,
  progress,
  statusLabel,
  offlineNotice,
  onRetryConnection,
  onContinueOfflineGuest,
}) => {
  const clamped = Math.min(100, Math.max(0, Math.round(progress)));

  return (
    <div
      data-testid="boot-loading-screen"
      className="fixed inset-0 z-50 bg-[#050505] text-slate-100 select-none overflow-hidden"
    >
      {/* STAGE 1 – INITIAL BLACK SCREEN */}
      {stage === 'black' && (
        <div
          data-testid="startup-black-screen"
          className="absolute inset-0 bg-[#050505] animate-ls-black-fade"
        />
      )}

      {/* STAGE 2 – ORIGINAL GAME LOGO ANIMATION */}
      {stage === 'logo' && (
        <div
          data-testid="startup-logo-screen"
          className="absolute inset-0 flex items-center justify-center bg-[#050505]"
        >
          {/* Subtle ambient radial backlight behind unaltered logo */}
          <div
            aria-hidden="true"
            className="animate-ls-aura pointer-events-none absolute w-80 h-80 sm:w-[26rem] sm:h-[26rem] rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.22)_0%,rgba(168,85,247,0.14)_45%,rgba(5,5,5,0)_74%)] blur-2xl"
          />
          <img
            src={ORIGINAL_LOGO_SRC}
            alt="LAST SURVIVOR"
            draggable={false}
            className="animate-ls-logo relative z-10 w-44 h-44 sm:w-56 sm:h-56 md:w-64 md:h-64 object-contain"
          />
        </div>
      )}

      {/* STAGE 3 – REAL LOADING PROGRESS */}
      {stage === 'loading' && (
        <div
          data-testid="startup-loading-stage"
          className="absolute inset-0 flex flex-col justify-between bg-gradient-to-b from-[#0b0714] via-[#050505] to-[#050505] px-6 py-5 sm:px-12 sm:py-8"
        >
          {/* Top Small Original Logo */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <img
                src={ORIGINAL_LOGO_SRC}
                alt="LAST SURVIVOR"
                draggable={false}
                className="w-12 h-12 sm:w-14 sm:h-14 object-contain shrink-0"
              />
              <div>
                <p className="text-[10px] sm:text-xs font-semibold tracking-[0.26em] text-amber-400">
                  SEASON 1 · SAKURA BLOSSOM
                </p>
                <h1 className="font-display text-lg sm:text-2xl font-bold tracking-wider text-white">
                  LAST SURVIVOR
                </h1>
              </div>
            </div>
            <span className="hidden sm:inline-block text-[11px] tracking-[0.2em] text-slate-500 uppercase">
              Build 1.0 · Battle Royale
            </span>
          </div>

          {/* Center Optional Offline Notice */}
          <div className="flex-1 flex items-center justify-center my-3">
            {offlineNotice && (
              <div
                data-testid="boot-offline-notice"
                className="max-w-lg w-full bg-[#0e0b16]/95 border border-amber-500/45 px-5 py-4 shadow-2xl space-y-3"
              >
                <div className="flex items-start gap-3">
                  <WifiOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-white">Koneksi Internet Tidak Tersedia</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{offlineNotice}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {onContinueOfflineGuest && (
                    <button
                      type="button"
                      data-testid="boot-offline-guest-btn"
                      onClick={onContinueOfflineGuest}
                      className="flex-1 min-w-[180px] py-2.5 px-4 bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 active:scale-[0.98] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition"
                    >
                      <UserRound className="w-4 h-4" />
                      Lanjutkan sebagai Guest (Offline)
                    </button>
                  )}
                  {onRetryConnection && (
                    <button
                      type="button"
                      data-testid="boot-retry-btn"
                      onClick={onRetryConnection}
                      className="py-2.5 px-4 bg-slate-900 hover:bg-slate-800 active:scale-[0.98] border border-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Coba Lagi
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Horizontal Progress Bar */}
          <div className="max-w-4xl w-full mx-auto space-y-2 pb-1">
            <div className="flex items-end justify-between gap-4">
              <p data-testid="boot-status-label" className="text-xs sm:text-sm font-medium text-slate-200">
                {statusLabel}
              </p>
              <span
                data-testid="boot-progress-pct"
                className="font-mono-tabular text-base sm:text-xl font-bold bg-gradient-to-r from-amber-400 to-purple-400 bg-clip-text text-transparent"
              >
                {clamped}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#12101a] border border-purple-500/30 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-purple-500 transition-[width] duration-200 ease-out"
                style={{ width: `${clamped}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface LobbyTransitionProps {
  profile: PlayerProfile;
  statusText: string;
}

export const LobbyTransitionScreen: React.FC<LobbyTransitionProps> = ({
  profile,
  statusText,
}) => {
  return (
    <div
      data-testid="lobby-transition-screen"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050505] bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.14)_0%,rgba(5,5,5,1)_68%)] text-slate-100 px-6"
    >
      <div className="max-w-md w-full bg-[#0b0913]/95 border border-purple-500/35 px-6 py-6 shadow-2xl space-y-5">
        <div className="flex items-center gap-4">
          <img
            src={ORIGINAL_LOGO_SRC}
            alt="LAST SURVIVOR"
            draggable={false}
            className="w-14 h-14 object-contain shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-amber-400 uppercase">
              Memasuki Main Lobby
            </p>
            <h2 className="font-display text-xl font-bold text-white truncate">
              {profile.nickname}
            </h2>
            <p className="text-xs text-slate-400">
              Level {profile.level} · {profile.rankTier} · {profile.playerCode}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 bg-[#050505]/80 border border-slate-800/90 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-amber-300 font-semibold font-mono-tabular">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{profile.coins.toLocaleString()} Gold</span>
          </div>
          <div className="flex items-center gap-2 text-sky-300 font-semibold font-mono-tabular">
            <Gem className="w-4 h-4 text-sky-400 shrink-0" />
            <span>{profile.diamonds.toLocaleString()} Diamond</span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs text-slate-300 text-center">{statusText}</p>
          <div className="w-full h-1.5 bg-slate-900 overflow-hidden">
            <div className="h-full w-4/5 bg-gradient-to-r from-amber-500 via-pink-500 to-purple-500 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
};

interface MatchLoadingProps {
  progress: number;
  stageLabel: 'Connecting to Server' | 'Loading Map' | 'Preparing Players';
  tip: string;
  mode: string;
  teamSize?: string;
}

export const MatchLoadingScreen: React.FC<MatchLoadingProps> = ({
  progress,
  stageLabel,
  tip,
  mode,
  teamSize = 'Squad',
}) => {
  return (
    <div
      data-testid="match-loading-screen"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#090d14] text-slate-100"
    >
      <img
        src="/src/assets/images/bg_match_map_1796138126903.jpg"
        alt="Bermuda Battleground Map"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-80"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#070b12]/95 via-[#070b12]/35 to-[#070b12]/80" />

      <div className="relative z-10 flex items-center justify-between p-6 md:p-10">
        <div>
          <p className="text-xs font-semibold tracking-widest text-amber-400">
            {mode.toUpperCase()} {mode !== 'Training Ground' ? `· ${teamSize.toUpperCase()}` : ''}
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-white mt-0.5">
            BERMUDA DEPLOYMENT
          </h2>
        </div>
        <div className="text-right text-xs text-slate-300 space-y-0.5">
          <p className="font-semibold text-white">Map: Bermuda (Season 1)</p>
          <p>Clock Tower · Peak · Hangar · Factory · Mill · Shipyard · Cape Town</p>
        </div>
      </div>

      <div className="relative z-10 px-6 md:px-10 pb-8 space-y-4">
        <div className="bg-[#0b111c]/90 border border-slate-700/80 px-5 py-3.5 max-w-2xl">
          <p className="text-xs font-semibold text-amber-400 mb-1">Tactical Tip</p>
          <p className="text-sm text-slate-200">{tip}</p>
        </div>

        <div className="max-w-3xl">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-sky-300">{stageLabel}</span>
            <span className="font-mono-tabular font-bold text-amber-400">{Math.round(progress)}%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-900 border border-slate-700 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-[width] duration-150"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
