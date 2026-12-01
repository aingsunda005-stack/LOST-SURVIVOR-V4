import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  Clock,
  Coins,
  Crown,
  Flame,
  Gem,
  Heart,
  HelpCircle,
  History,
  Layers,
  RotateCw,
  Shield,
  Sparkles,
  Star,
  Sword,
  Ticket,
  Trophy,
  X,
} from 'lucide-react';
import { CATALOG_ITEMS } from '../game/catalog';
import {
  LUCKY_ROYALE_EVENTS,
  LuckySpinResultItem,
  equipCatalogItemsBatch,
  formatEventCountdown,
  getLuckyEventById,
  getLuckySpinQuote,
  resolveLuckyRoyaleSpin,
  toggleLuckyFavorite,
} from '../game/luckyRoyale';
import {
  CatalogItem,
  GameScreen,
  LuckyRoyaleCategoryId,
  PlayerProfile,
  Rarity,
} from '../game/types';
import { LuckyShowcase3D } from '../engine/LuckyShowcase3D';
import { audioSys } from '../services/audioSystem';

interface LuckyRoyalePanelProps {
  profile: PlayerProfile;
  onUpdateProfile: (updated: PlayerProfile) => void;
  onNavigate?: (screen: GameScreen) => void;
  onClose: () => void;
}

const RARITY_STYLES: Record<Rarity, { border: string; badge: string; bg: string }> = {
  Common: {
    border: 'border-slate-500/70',
    badge: 'text-slate-300',
    bg: 'from-slate-800/80 to-slate-900/95',
  },
  Rare: {
    border: 'border-sky-400/80',
    badge: 'text-sky-300',
    bg: 'from-sky-900/70 to-slate-950/95',
  },
  Epic: {
    border: 'border-purple-400/90',
    badge: 'text-purple-300',
    bg: 'from-purple-900/75 to-[#160b2b]/95',
  },
  Legendary: {
    border: 'border-amber-400',
    badge: 'text-amber-300',
    bg: 'from-amber-700/45 via-purple-900/70 to-[#140a24]/95',
  },
};

function renderGearIcon(item: CatalogItem) {
  const p = item.primaryColor || '#1e293b';
  const a = item.accentColor || '#a855f7';

  if (item.slot === 'top') {
    return (
      <svg viewBox="0 0 48 48" className="w-9 h-9 drop-shadow">
        <path
          d="M14 9 L19 7 L24 11 L29 7 L34 9 L41 16 L37 24 L34 21 L34 40 L14 40 L14 21 L11 24 L7 16 Z"
          fill={p}
          stroke={a}
          strokeWidth="2.2"
        />
        <path d="M20 11 L24 39 L28 11" fill="none" stroke={a} strokeWidth="2" />
      </svg>
    );
  }
  if (item.slot === 'pants') {
    return (
      <svg viewBox="0 0 48 48" className="w-9 h-9 drop-shadow">
        <path
          d="M14 8 L34 8 L36 40 L26 40 L24 22 L22 40 L12 40 Z"
          fill={p}
          stroke={a}
          strokeWidth="2.2"
        />
        <rect x="14" y="8" width="20" height="4" fill={a} />
      </svg>
    );
  }
  if (item.slot === 'shoes') {
    return (
      <svg viewBox="0 0 48 48" className="w-9 h-9 drop-shadow">
        <path
          d="M11 14 L22 14 L25 26 L39 29 L40 36 L9 36 Z"
          fill={p}
          stroke={a}
          strokeWidth="2.2"
        />
        <rect x="9" y="33" width="31" height="4" rx="1.5" fill={a} />
      </svg>
    );
  }
  if (item.slot === 'hat') {
    return (
      <svg viewBox="0 0 48 48" className="w-9 h-9 drop-shadow">
        <path
          d="M11 27 C11 15 17 10 24 10 C31 10 37 15 37 27 L40 31 L8 31 Z"
          fill={p}
          stroke={a}
          strokeWidth="2.2"
        />
        <path d="M16 14 L22 7 L26 14 L32 9 L31 18" fill={p} stroke={a} strokeWidth="1.8" />
      </svg>
    );
  }
  if (item.slot === 'weaponSkin') {
    return (
      <svg viewBox="0 0 48 48" className="w-9 h-9 drop-shadow">
        <path
          d="M6 21 L35 17 L43 19 L43 22 L34 23 L30 28 L24 28 L21 35 L16 35 L18 26 L10 28 L7 34 L4 33 Z"
          fill={p}
          stroke={a}
          strokeWidth="2"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="w-9 h-9 drop-shadow">
      <rect x="13" y="12" width="22" height="26" rx="4" fill={p} stroke={a} strokeWidth="2.2" />
      <path d="M18 12 L18 8 L30 8 L30 12" fill="none" stroke={a} strokeWidth="2.2" />
      <circle cx="24" cy="25" r="5" fill={a} />
    </svg>
  );
}

const CATEGORY_IDLE_BG: Record<LuckyRoyaleCategoryId, string> = {
  luck_royale: 'from-[#2a174d]/95 via-[#1c0f38]/95 to-[#120824]/95 border-purple-400/45',
  token_wheel: 'from-[#1f2433]/95 via-[#171b26]/95 to-[#0f121a]/95 border-slate-400/40',
  booyah_pass: 'from-[#231942]/95 via-[#181330]/95 to-[#100b21]/95 border-indigo-400/45',
  incubator: 'from-[#422006]/95 via-[#2e1605]/95 to-[#1a0c03]/95 border-amber-500/45',
  weapon_royale: 'from-[#3b0764]/95 via-[#280647]/95 to-[#17042b]/95 border-fuchsia-400/45',
  diamond_royale: 'from-[#082f49]/95 via-[#0b233b]/95 to-[#071526]/95 border-sky-400/45',
  gold_royale: 'from-[#3f2c06]/95 via-[#2b1e05]/95 to-[#171003]/95 border-yellow-500/45',
};

function renderSidebarIcon(id: LuckyRoyaleCategoryId, active: boolean) {
  const cls = `w-4 h-4 sm:w-5 sm:h-5 ${active ? 'text-slate-950' : 'text-white'}`;
  switch (id) {
    case 'luck_royale':
      return <Sparkles className={cls} />;
    case 'token_wheel':
      return <RotateCw className={cls} />;
    case 'booyah_pass':
      return <Crown className={cls} />;
    case 'incubator':
      return <Flame className={cls} />;
    case 'weapon_royale':
      return <Sword className={cls} />;
    case 'diamond_royale':
      return <Gem className={cls} />;
    case 'gold_royale':
      return <Coins className={cls} />;
  }
}

export const LuckyRoyalePanel: React.FC<LuckyRoyalePanelProps> = ({
  profile,
  onUpdateProfile,
  onNavigate,
  onClose,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<LuckyRoyaleCategoryId>('luck_royale');
  const [previewItem, setPreviewItem] = useState<CatalogItem | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [spinCountAnim, setSpinCountAnim] = useState<1 | 11>(1);
  const [wonResults, setWonResults] = useState<LuckySpinResultItem[] | null>(null);
  const [showPrizeModal, setShowPrizeModal] = useState<'prizes' | 'history' | null>(null);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showWalletInfo, setShowWalletInfo] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [celebrationPulse, setCelebrationPulse] = useState(0);
  const [previewPulse, setPreviewPulse] = useState(0);
  const [tickNow, setTickNow] = useState(() => Date.now());
  const [isCompactHeight, setIsCompactHeight] = useState(
    () => typeof window !== 'undefined' && window.innerHeight <= 520
  );

  const bannerSlotRef = useRef<HTMLDivElement | null>(null);
  const showcaseSlotRef = useRef<HTMLDivElement | null>(null);
  const yawDeltaRef = useRef(-0.18);
  const dragStateRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 });
  const spinTimerRef = useRef<number | null>(null);
  const tickIntervalRef = useRef<number | null>(null);

  const activeEvent = useMemo(() => getLuckyEventById(selectedCategory), [selectedCategory]);
  const eventEndBaseRef = useRef<number>(Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setTickNow(Date.now()), 1000);
    const onWinResize = () => setIsCompactHeight(window.innerHeight <= 520);
    window.addEventListener('resize', onWinResize);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('resize', onWinResize);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
      if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
    };
  }, []);

  const remainingMs =
    eventEndBaseRef.current +
    (activeEvent.durationDays * 86400 + 23 * 3600 + 42 * 60) * 1000 -
    tickNow;

  const bundleItems = useMemo(
    () =>
      activeEvent.bundleItemIds
        .map((id) => CATALOG_ITEMS.find((c) => c.id === id))
        .filter((c): c is CatalogItem => Boolean(c)),
    [activeEvent]
  );

  const luckyValue = profile.luckyMeters?.[activeEvent.id] ?? 0;
  const totalSpinsInEvent = profile.luckyTotalSpins?.[activeEvent.id] ?? 0;

  const singleQuote = getLuckySpinQuote(profile, activeEvent.id, 1);
  const multiQuote = getLuckySpinQuote(profile, activeEvent.id, 11);

  const activeTickets =
    activeEvent.ticketField === 'ticketsEvent'
      ? profile.ticketsEvent ?? 0
      : activeEvent.ticketField === 'ticketsDiamond'
      ? profile.ticketsDiamond
      : profile.ticketsGold;

  const isLowFx =
    profile.settings.autoLowEndMode ||
    profile.settings.graphicsPreset === 'Smooth' ||
    profile.settings.graphicsPreset === 'Low';

  const selectCategory = (id: LuckyRoyaleCategoryId) => {
    if (spinning) return;
    audioSys.playUiClick(1.08);
    setSelectedCategory(id);
    setPreviewItem(null);
    setToastMsg('');
    yawDeltaRef.current = -0.18;
  };

  const handleSelectPreviewItem = (item: CatalogItem) => {
    audioSys.playUiClick(1.15);
    setPreviewItem(item);
    setPreviewPulse((p) => p + 1);
  };

  const handleSpin = (count: 1 | 11) => {
    if (spinning) return;
    setToastMsg('');
    audioSys.unlock();

    // Compute and persist immediately so connection drops mid-animation never lose currency/items
    const spinOutcome = resolveLuckyRoyaleSpin(profile, activeEvent.id, count);
    if (!spinOutcome.ok || !spinOutcome.updated) {
      setToastMsg(spinOutcome.error || 'Saldo tidak mencukupi.');
      audioSys.playUiClick(0.7);
      return;
    }

    onUpdateProfile(spinOutcome.updated);
    setSpinCountAnim(count);
    setSpinning(true);

    let tickStep = 0;
    audioSys.playSpinTick(0);
    if (tickIntervalRef.current) window.clearInterval(tickIntervalRef.current);
    tickIntervalRef.current = window.setInterval(() => {
      tickStep += 1;
      audioSys.playSpinTick(tickStep);
    }, 115);

    if (spinTimerRef.current) window.clearTimeout(spinTimerRef.current);
    spinTimerRef.current = window.setTimeout(() => {
      if (tickIntervalRef.current) {
        window.clearInterval(tickIntervalRef.current);
        tickIntervalRef.current = null;
      }
      setSpinning(false);
      setWonResults(spinOutcome.results);
      setCelebrationPulse((p) => p + 1);
      const hasGrand = spinOutcome.results.some((r) => r.isGrandPrize);
      audioSys.playLuckyJackpot(hasGrand);
      const bestWon =
        spinOutcome.results.find((r) => r.isGrandPrize)?.item || spinOutcome.results[0]?.item || null;
      if (bestWon) setPreviewItem(bestWon);
    }, 950);
  };

  const handleEquipWonItems = () => {
    if (!wonResults) return;
    const items = wonResults.map((r) => r.item);
    const updated = equipCatalogItemsBatch(profile, items);
    onUpdateProfile(updated);
    audioSys.playUiClick(1.25);
    setToastMsg('Hadiah berhasil dipasang ke karakter!');
    setWonResults(null);
  };

  const handleEquipOwnedBundle = () => {
    const ownedBundlePieces = bundleItems.filter((it) => profile.ownedItems.includes(it.id));
    if (ownedBundlePieces.length === 0) return;
    const updated = equipCatalogItemsBatch(profile, ownedBundlePieces);
    onUpdateProfile(updated);
    setCelebrationPulse((p) => p + 1);
    audioSys.playUiClick(1.25);
    setToastMsg(`${ownedBundlePieces.length} item ${activeEvent.bundleName} dipasang!`);
  };

  const activeFavTargetId = previewItem?.id || activeEvent.bundleItemIds[0];
  const isFavorited = (profile.luckyFavorites || []).includes(activeFavTargetId);

  const ownedBundleCount = bundleItems.filter((it) => profile.ownedItems.includes(it.id)).length;

  return (
    <div
      data-testid="lucky-royale-screen"
      className="fixed inset-0 z-30 bg-[#0b0518] text-white flex flex-col overflow-hidden select-none"
    >
      {/* Layer 0: Deep Purple Nebula Backdrop */}
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 38% 48%, rgba(126, 34, 206, 0.34) 0%, rgba(45, 16, 84, 0.42) 34%, rgba(11, 5, 24, 0.98) 76%)',
        }}
      />

      {/* Layer 1: Unified Dual-Viewport Three.js WebGL Stage (Center Dual Characters + Right Showcase) */}
      <LuckyShowcase3D
        bannerSlotRef={bannerSlotRef}
        showcaseSlotRef={showcaseSlotRef}
        showcaseEquipped={activeEvent.showcaseEquipped}
        partnerEquipped={activeEvent.partnerEquipped}
        previewWeaponId={activeEvent.previewWeaponId}
        themeAccent={activeEvent.themeAccent}
        settings={profile.settings}
        previewItem={previewItem}
        celebrationPulse={celebrationPulse}
        previewPulse={previewPulse}
        spinning={spinning}
        yawDeltaRef={yawDeltaRef}
      />

      {/* Layer 2: Interactive 16:9 Android Landscape UI Overlay */}
      <div className="relative z-10 flex flex-col h-full w-full pointer-events-none">
        {/* 1. TOP HEADER BAR */}
        <header
          className={`${
            isCompactHeight ? 'h-10 px-2.5' : 'h-12 sm:h-14 px-2.5 sm:px-5'
          } bg-[#0e0720]/94 border-b border-purple-500/35 flex items-center justify-between gap-2 shrink-0 pointer-events-auto`}
        >
          {/* Player Identity */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div
              className={`${
                isCompactHeight ? 'w-7 h-7' : 'w-9 h-9 sm:w-10 sm:h-10'
              } bg-gradient-to-br from-purple-700 to-slate-900 border-2 border-amber-400/90 flex items-center justify-center shrink-0`}
            >
              <Shield className={`${isCompactHeight ? 'w-4 h-4' : 'w-5 h-5'} text-amber-300`} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  data-testid="lucky-player-name"
                  className="font-display font-bold text-xs sm:text-sm text-white truncate max-w-[110px] sm:max-w-[160px]"
                >
                  {profile.nickname}
                </span>
                <span className="text-[10px] sm:text-[11px] font-mono-tabular font-bold text-amber-400 shrink-0">
                  LV.{profile.level}
                </span>
              </div>
              <div className="text-[10px] text-purple-300/80 hidden sm:block font-mono-tabular">
                {profile.rankTier} · ID {profile.playerCode}
              </div>
            </div>
          </div>

          {/* Center Wallet + Pass + Notifications */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <div className="flex items-center gap-1.5 bg-[#160c2e] border border-purple-500/40 px-2 sm:px-3 py-1 text-xs font-mono-tabular">
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0" />
              <span data-testid="lucky-coins" className="font-bold text-amber-300">
                {profile.coins.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center gap-1.5 bg-[#160c2e] border border-sky-400/45 px-2 sm:px-3 py-1 text-xs font-mono-tabular">
              <Gem className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400 shrink-0" />
              <span data-testid="lucky-diamonds" className="font-bold text-sky-300">
                {profile.diamonds.toLocaleString()}
              </span>
              <button
                type="button"
                aria-label="Info Diamond & Gold"
                onClick={() => {
                  audioSys.playUiClick();
                  setShowWalletInfo((v) => !v);
                  setShowNotifications(false);
                }}
                className="ml-0.5 w-4 h-4 bg-sky-500/25 hover:bg-sky-500/45 text-sky-200 font-bold flex items-center justify-center text-[11px]"
              >
                +
              </button>
            </div>

            <button
              type="button"
              aria-label="Buka Season Pass"
              onClick={() => {
                audioSys.playUiClick();
                if (onNavigate) onNavigate('season_pass');
                else selectCategory('booyah_pass');
              }}
              className="hidden md:flex items-center gap-1.5 bg-[#1b0f36] border border-pink-500/45 hover:border-pink-400 px-2.5 py-1 text-[11px] font-semibold text-pink-200"
            >
              <Crown className="w-3.5 h-3.5 text-pink-400" />
              <span>Pass S{profile.seasonNumber || 1}</span>
            </button>

            <button
              type="button"
              aria-label="Notifikasi Lucky Royale"
              onClick={() => {
                audioSys.playUiClick();
                setShowNotifications((v) => !v);
                setShowWalletInfo(false);
              }}
              className="relative w-8 h-8 sm:w-9 sm:h-9 bg-[#160c2e] border border-purple-500/40 hover:border-amber-400 flex items-center justify-center text-purple-100"
            >
              <Bell className="w-4 h-4" />
              {activeTickets > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-400 text-slate-950 text-[10px] font-bold flex items-center justify-center">
                  {activeTickets}
                </span>
              )}
            </button>
          </div>

          {/* Right Header: Tickets, Help & Close */}
          <div className="flex items-center gap-1.5 sm:gap-3">
            <div
              data-testid="lucky-tickets"
              title={`${activeEvent.ticketLabel}: ${activeTickets}`}
              className="flex items-center gap-1.5 bg-[#1b0e36] border border-purple-400/55 px-2 sm:px-3 py-1 text-xs font-mono-tabular"
            >
              <Ticket className="w-4 h-4 text-purple-300 shrink-0" />
              <span className="font-bold text-white">{activeTickets}</span>
              <span className="hidden lg:inline text-[10px] text-purple-300">
                ({activeEvent.ticketLabel})
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                audioSys.playUiClick();
                setShowHelpModal(true);
              }}
              className="flex items-center gap-1 bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/65 px-2 sm:px-2.5 py-1 text-[11px] font-display font-bold text-amber-300 whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">LUCK ROYALE</span>
            </button>

            <button
              type="button"
              aria-label="Tutup Lucky Royale"
              onClick={() => {
                audioSys.playUiClick(0.9);
                onClose();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 bg-[#1a0d30] border border-purple-400/60 hover:border-amber-400 flex items-center justify-center text-white"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </header>

        {/* Notifications / Wallet Info Popover */}
        {showNotifications && (
          <div className="absolute top-14 right-4 sm:right-28 z-40 w-72 bg-[#140a2a] border border-purple-400/70 p-3.5 shadow-2xl pointer-events-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="font-display font-bold text-xs text-amber-300">INFO & TIKET EVENT</span>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => setShowNotifications(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5 text-[11px] text-slate-200">
              <div className="flex justify-between bg-purple-950/60 px-2.5 py-1.5 border border-purple-700/40">
                <span>Tiket Event Shadow</span>
                <span className="font-mono-tabular font-bold text-purple-300">{profile.ticketsEvent ?? 0}</span>
              </div>
              <div className="flex justify-between bg-purple-950/60 px-2.5 py-1.5 border border-purple-700/40">
                <span>Tiket Diamond Royale</span>
                <span className="font-mono-tabular font-bold text-sky-300">{profile.ticketsDiamond}</span>
              </div>
              <div className="flex justify-between bg-purple-950/60 px-2.5 py-1.5 border border-purple-700/40">
                <span>Tiket Gold Royale</span>
                <span className="font-mono-tabular font-bold text-amber-300">{profile.ticketsGold}</span>
              </div>
              <p className="text-[10px] text-purple-200/80 pt-1">
                Event aktif <span className="text-amber-300 font-semibold">{activeEvent.eventTitle}</span> berakhir dalam{' '}
                {formatEventCountdown(remainingMs)}.
              </p>
            </div>
          </div>
        )}

        {showWalletInfo && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 w-80 bg-[#140a2a] border border-sky-400/70 p-3.5 shadow-2xl pointer-events-auto">
            <div className="flex items-center justify-between mb-1.5">
              <span className="font-display font-bold text-xs text-sky-300">SUMBER GOLD & DIAMOND</span>
              <button
                type="button"
                aria-label="Tutup info saldo"
                onClick={() => setShowWalletInfo(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-slate-200 leading-relaxed">
              Kumpulkan Gold Coins & Diamonds secara gratis lewat pertandingan Classic/Ranked, pencapaian Profile, Mail hadiah, dan klaim Booyah Season 1 Pass.
            </p>
          </div>
        )}

        {/* Toast Banner */}
        {toastMsg && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-40 bg-[#1c0f38] border border-amber-400 px-4 py-1.5 text-xs font-semibold text-amber-200 flex items-center gap-2 pointer-events-auto shadow-lg">
            <span>{toastMsg}</span>
            <button type="button" onClick={() => setToastMsg('')} className="text-slate-300 hover:text-white">
              ✕
            </button>
          </div>
        )}

        {/* 2. MAIN LANDSCAPE BODY (Left Sidebar | Center Banner + Spins | Right 3D Showcase + Rewards) */}
        <div
          className={`flex-1 min-h-0 flex ${
            isCompactHeight ? 'gap-2 px-2 py-1.5' : 'gap-2.5 sm:gap-3.5 px-2.5 sm:px-4 py-2 sm:py-3'
          }`}
        >
          {/* LEFT VERTICAL SIDEBAR MENU */}
          <aside
            className={`${
              isCompactHeight ? 'w-40' : 'w-44 sm:w-48 md:w-52 lg:w-56'
            } shrink-0 flex flex-col min-h-0 pointer-events-auto`}
          >
            <nav
              aria-label="Kategori Lucky Royale"
              className={`flex-1 overflow-y-auto ls-scroll ${
                isCompactHeight ? 'space-y-1' : 'space-y-1.5'
              } pr-1`}
            >
              {LUCKY_ROYALE_EVENTS.map((ev) => {
                const isSelected = ev.id === selectedCategory;
                const meterPct = Math.min(
                  100,
                  Math.round(((profile.luckyMeters?.[ev.id] ?? 0) / ev.pityTarget) * 100)
                );
                return (
                  <button
                    key={ev.id}
                    type="button"
                    data-testid={`lucky-cat-${ev.id}`}
                    onClick={() => selectCategory(ev.id)}
                    className={`relative w-full text-left ${
                      isCompactHeight ? 'px-2 py-1.5 gap-1.5' : 'px-2.5 py-2 sm:py-2.5 gap-2.5'
                    } border transition-all duration-200 flex items-center overflow-hidden ${
                      isSelected
                        ? 'border-amber-200 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 shadow-[0_0_20px_rgba(251,191,36,0.5)] translate-x-0.5'
                        : `bg-gradient-to-r ${CATEGORY_IDLE_BG[ev.id]} text-slate-100 hover:border-purple-300/80`
                    }`}
                  >
                    <div
                      className={`${
                        isCompactHeight ? 'w-7 h-7' : 'w-8 h-8 sm:w-9 sm:h-9'
                      } shrink-0 flex items-center justify-center border ${
                        isSelected
                          ? 'bg-slate-950/15 border-slate-950/30'
                          : 'bg-black/35 border-white/15'
                      }`}
                    >
                      {renderSidebarIcon(ev.id, isSelected)}
                    </div>
                    <div className={`min-w-0 flex-1 ${isCompactHeight ? 'pr-4 pt-0.5' : 'pr-3'}`}>
                      <div
                        className={`font-display font-bold ${
                          isCompactHeight ? 'text-[9.5px]' : 'text-[11px] sm:text-xs'
                        } leading-[1.1] tracking-wide break-words`}
                      >
                        {ev.menuLabel}
                      </div>
                      <div
                        className={`text-[9px] font-mono-tabular ${
                          isSelected ? 'text-slate-900 font-semibold' : 'text-purple-200/80'
                        }`}
                      >
                        Lucky {meterPct}%
                      </div>
                    </div>
                    {ev.badgeText && (
                      <span
                        className={`absolute top-0 right-0 px-1.5 py-[1px] text-[8px] font-display font-extrabold tracking-wider ${
                          isSelected
                            ? 'bg-slate-950 text-amber-300'
                            : 'bg-fuchsia-600 text-white'
                        }`}
                      >
                        {ev.badgeText}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            {!isCompactHeight && (
              <div className="pt-1 text-center text-purple-300/70 hidden sm:flex justify-center">
                <ChevronDown className="w-4 h-4" />
              </div>
            )}
          </aside>

          {/* CENTER EVENT BANNER + BOTTOM SPIN CONTROLS */}
          <section className="flex-1 min-w-0 max-w-[46%] flex flex-col min-h-0">
            {/* Banner Header Row */}
            <div
              className={`flex items-center justify-between gap-2 ${
                isCompactHeight ? 'mb-1' : 'mb-1.5'
              } shrink-0 pointer-events-auto`}
            >
              <h1
                data-testid="lucky-header-title"
                className={`font-display font-extrabold ${
                  isCompactHeight ? 'text-sm' : 'text-lg sm:text-xl lg:text-2xl'
                } tracking-wider text-amber-300 drop-shadow-[0_2px_10px_rgba(251,191,36,0.45)] whitespace-nowrap`}
              >
                {activeEvent.headerTitle}
              </h1>
              <button
                type="button"
                onClick={() => {
                  audioSys.playUiClick();
                  setShowPrizeModal('prizes');
                }}
                className={`bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-display font-bold ${
                  isCompactHeight ? 'text-[10px] px-2.5 py-0.5' : 'text-[10px] sm:text-xs px-3 sm:px-4 py-1 sm:py-1.5'
                } flex items-center gap-1 shadow-lg whitespace-nowrap shrink-0`}
              >
                <span>LIHAT HADIAH</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Center Event Banner Frame (Transparent Center Window Exposes Dual 3D Characters!) */}
            <div className="relative flex-1 min-h-0 border-2 border-purple-500/80 bg-[#14082b]/55 overflow-hidden shadow-[0_0_36px_rgba(147,51,234,0.38)] pointer-events-auto">
              {/* Electric Purple Aura Glow + Lightning SVG Backdrop */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `radial-gradient(circle at 50% 44%, ${activeEvent.themeAccent}44 0%, rgba(109,40,217,0.22) 45%, rgba(12,6,26,0.88) 88%)`,
                }}
              />
              {!isLowFx && (
                <svg
                  viewBox="0 0 400 260"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none opacity-80"
                >
                  <defs>
                    <linearGradient id="boltGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#f0abfc" />
                      <stop offset="50%" stopColor={activeEvent.themeAccent} />
                      <stop offset="100%" stopColor="#38bdf8" />
                    </linearGradient>
                  </defs>
                  {/* Stylized Dragon / Cyber Wing Energy Silhouette */}
                  <path
                    d="M35 160 L82 95 L70 72 L120 98 L145 55 L155 110 M365 155 L318 92 L332 68 L280 96 L255 58 L248 112"
                    fill="none"
                    stroke="url(#boltGrad)"
                    strokeWidth="2.8"
                    strokeOpacity="0.6"
                  />
                  <polyline
                    points="14,32 76,82 50,114 112,168"
                    fill="none"
                    stroke="url(#boltGrad)"
                    strokeWidth="3"
                    strokeOpacity="0.78"
                  />
                  <polyline
                    points="386,28 320,76 348,108 288,158"
                    fill="none"
                    stroke="url(#boltGrad)"
                    strokeWidth="3"
                    strokeOpacity="0.78"
                  />
                  <circle cx="200" cy="122" r="118" fill="none" stroke="#c084fc" strokeOpacity="0.34" strokeWidth="1.8" />
                </svg>
              )}

              {/* Live 3D Dual Character Viewport Target */}
              <div ref={bannerSlotRef} className="absolute inset-0 pointer-events-none" />

              {/* Top-Right Live Event Countdown */}
              <div
                className={`absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10 flex items-center gap-1 bg-[#0d061b]/90 border border-purple-400/55 ${
                  isCompactHeight ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[10px] sm:text-xs'
                } font-mono-tabular text-white`}
              >
                <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-purple-300" />
                <span data-testid="lucky-countdown">{formatEventCountdown(remainingMs)}</span>
              </div>

              {/* Spin Active Shimmer Overlay */}
              {spinning && (
                <div className="absolute inset-0 z-20 bg-purple-950/60 flex flex-col items-center justify-center gap-2 border-2 border-cyan-400">
                  <div className="w-14 h-14 border-4 border-amber-400 border-t-cyan-400 rounded-full animate-spin" />
                  <span className="font-display font-extrabold text-sm sm:text-base tracking-widest text-amber-300">
                    SPINNING {spinCountAnim === 11 ? '10+1' : '1X'}...
                  </span>
                </div>
              )}

              {/* Bottom Gradient Scrim for Sharp Event Title Readability */}
              <div
                className={`absolute inset-x-0 bottom-0 ${
                  isCompactHeight ? 'h-20' : 'h-28 sm:h-32'
                } pointer-events-none`}
                style={{
                  background:
                    'linear-gradient(to top, rgba(11, 5, 24, 0.96) 0%, rgba(11, 5, 24, 0.7) 58%, transparent 100%)',
                }}
              />

              {/* Bottom-Left Event Title & CTA Tag (Cleared from Lucky Meter Box) */}
              <div
                className={`absolute left-2.5 sm:left-3 ${
                  isCompactHeight ? 'bottom-1.5 pr-24' : 'bottom-2.5 pr-28 sm:pr-32'
                } z-10`}
              >
                <span className="inline-block bg-purple-700/95 border border-purple-300/60 px-2 py-0.5 text-[8px] sm:text-[10px] font-display font-bold tracking-widest text-purple-100 -skew-x-12 mb-0.5">
                  SPIN SEKARANG!
                </span>
                <div
                  data-testid="lucky-event-title"
                  className={`font-display font-black ${
                    isCompactHeight ? 'text-base' : 'text-xl sm:text-2xl lg:text-3xl'
                  } leading-none tracking-tight text-white drop-shadow-[0_3px_14px_rgba(168,85,247,0.95)]`}
                >
                  {activeEvent.eventTitle}
                </div>
                <div
                  className={`inline-block ${
                    isCompactHeight ? 'mt-0.5 text-[8px] px-2 py-0' : 'mt-1.5 text-[10px] sm:text-xs px-2.5 py-0.5'
                  } bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-display font-extrabold -skew-x-12`}
                >
                  {activeEvent.eventSubtitle}
                </div>
              </div>

              {/* Bottom-Right Gold Lucky Meter Corner Block */}
              <div
                data-testid="lucky-meter-card"
                className={`absolute right-0 bottom-0 z-10 bg-gradient-to-br from-amber-400 via-yellow-400 to-amber-500 text-slate-950 ${
                  isCompactHeight ? 'px-2.5 py-1' : 'px-3 py-1.5 sm:px-4 sm:py-2'
                } border-t-2 border-l-2 border-yellow-200 shadow-xl`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-display font-black text-[9px] sm:text-xs tracking-wider">
                    LUCKY
                  </span>
                  <div className="flex items-center gap-0.5">
                    <Star className="w-2.5 h-2.5 fill-slate-950 text-slate-950" />
                    <Star className="w-2.5 h-2.5 fill-slate-950 text-slate-950" />
                    <Star className="w-2.5 h-2.5 fill-slate-950 text-slate-950" />
                  </div>
                </div>
                <div className="flex items-baseline gap-1">
                  <span
                    data-testid="lucky-meter-value"
                    className={`font-display font-black ${
                      isCompactHeight ? 'text-lg' : 'text-2xl sm:text-3xl'
                    } leading-none font-mono-tabular`}
                  >
                    {luckyValue}
                  </span>
                  <span className="text-[9px] sm:text-[10px] font-bold opacity-80 font-mono-tabular">
                    /{activeEvent.pityTarget}
                  </span>
                </div>
              </div>
            </div>

            {/* BOTTOM ANGLED SPIN BUTTONS */}
            <div
              className={`${
                isCompactHeight ? 'pt-1.5 gap-2.5' : 'pt-2 gap-3 sm:gap-4'
              } flex items-center justify-center shrink-0 pointer-events-auto`}
            >
              <button
                type="button"
                data-testid="lucky-spin-1"
                disabled={spinning}
                onClick={() => handleSpin(1)}
                className={`flex-1 max-w-[185px] -skew-x-12 bg-gradient-to-b from-cyan-400 to-sky-600 hover:from-cyan-300 hover:to-sky-500 text-slate-950 border border-cyan-200 ${
                  isCompactHeight ? 'py-1 px-2.5' : 'py-1.5 sm:py-2 px-3'
                } flex flex-col items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.45)] disabled:opacity-55 transition-transform active:scale-95`}
              >
                <span className="skew-x-12 font-display font-extrabold text-xs sm:text-sm tracking-wider">
                  1 SPIN
                </span>
                <span className="skew-x-12 flex items-center gap-1 text-[10px] sm:text-[11px] font-mono-tabular font-bold text-slate-950">
                  {singleQuote.ticketsToUse > 0 ? (
                    <>
                      <Ticket className="w-3.5 h-3.5" /> 1 Tiket
                    </>
                  ) : activeEvent.currency === 'diamonds' ? (
                    <>
                      <Gem className="w-3.5 h-3.5" /> {singleQuote.currencyCost}
                    </>
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5" /> {singleQuote.currencyCost}
                    </>
                  )}
                </span>
              </button>

              <button
                type="button"
                data-testid="lucky-spin-10"
                disabled={spinning}
                onClick={() => handleSpin(11)}
                className={`relative flex-1 max-w-[195px] -skew-x-12 bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-600 hover:from-yellow-200 hover:to-amber-500 text-slate-950 border border-yellow-100 ${
                  isCompactHeight ? 'py-1 px-2.5' : 'py-1.5 sm:py-2 px-3'
                } flex flex-col items-center justify-center shadow-[0_0_22px_rgba(251,191,36,0.5)] disabled:opacity-55 transition-transform active:scale-95`}
              >
                <span className="skew-x-12 font-display font-extrabold text-xs sm:text-sm tracking-wider">
                  10+1 SPIN
                </span>
                <span className="skew-x-12 flex items-center gap-1 text-[10px] sm:text-[11px] font-mono-tabular font-bold text-slate-950">
                  {multiQuote.currencyCost === 0 ? (
                    <>
                      <Ticket className="w-3.5 h-3.5" /> {multiQuote.ticketsToUse} Tiket
                    </>
                  ) : activeEvent.currency === 'diamonds' ? (
                    <>
                      <Gem className="w-3.5 h-3.5" /> {multiQuote.currencyCost}
                    </>
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5" /> {multiQuote.currencyCost.toLocaleString()}
                    </>
                  )}
                </span>
              </button>
            </div>
          </section>

          {/* RIGHT 3D CHARACTER SHOWCASE + REWARD PREVIEW COLUMN */}
          <section className="flex-1 min-w-0 flex gap-2 min-h-0">
            {/* Interactive 3D Character Stage Window */}
            <div
              ref={showcaseSlotRef}
              data-testid="lucky-3d-showcase-drag"
              onPointerDown={(e) => {
                dragStateRef.current = { active: true, lastX: e.clientX };
              }}
              onPointerMove={(e) => {
                if (!dragStateRef.current.active) return;
                const dx = e.clientX - dragStateRef.current.lastX;
                yawDeltaRef.current += dx * 0.013;
                dragStateRef.current.lastX = e.clientX;
              }}
              onPointerUp={() => {
                dragStateRef.current.active = false;
              }}
              onPointerLeave={() => {
                dragStateRef.current.active = false;
              }}
              className="relative flex-1 min-w-0 h-full pointer-events-auto cursor-grab active:cursor-grabbing"
            >
              {/* Drag Hint Top */}
              <div className="absolute top-1 left-2 text-[9px] sm:text-[10px] text-purple-200/80 bg-[#120826]/80 border border-purple-500/35 px-2 py-0.5 pointer-events-none">
                Geser untuk putar 3D
              </div>

              {/* Bundle Info Card (Bottom-Left of Stage, matching Reference) */}
              <div
                className={`absolute left-1 bottom-1 ${
                  isCompactHeight ? 'max-w-[165px] p-1.5' : 'max-w-[235px] p-2.5'
                } bg-[#110824]/92 border border-purple-400/55 shadow-xl pointer-events-auto`}
              >
                <div className="flex items-center gap-1.5 mb-0.5">
                  <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-300 shrink-0" />
                  <span
                    data-testid="lucky-bundle-name"
                    className={`font-display font-bold ${
                      isCompactHeight ? 'text-[10px]' : 'text-xs'
                    } text-white truncate`}
                  >
                    {previewItem ? previewItem.name : activeEvent.bundleName}
                  </span>
                </div>
                <p
                  className={`${
                    isCompactHeight ? 'text-[9px] line-clamp-1' : 'text-[10px] sm:text-[11px] line-clamp-2'
                  } text-purple-100/85 leading-snug`}
                >
                  {previewItem ? previewItem.description : activeEvent.bundleDescription}
                </p>
                {ownedBundleCount > 0 && (
                  <button
                    type="button"
                    onClick={handleEquipOwnedBundle}
                    className="mt-1 w-full py-1 bg-purple-600 hover:bg-purple-500 text-white text-[9px] sm:text-[10px] font-display font-bold tracking-wide"
                  >
                    Pasang Dimiliki ({ownedBundleCount}/{bundleItems.length})
                  </button>
                )}
              </div>
            </div>

            {/* Far-Right HADIAH TAMBAHAN / REWARD PREVIEW Stack */}
            <div
              className={`${
                isCompactHeight ? 'w-20' : 'w-24 sm:w-28 md:w-32'
              } shrink-0 flex flex-col min-h-0 pointer-events-auto`}
            >
              <div className="text-right mb-1 shrink-0">
                <div
                  className={`font-display font-bold ${
                    isCompactHeight ? 'text-[9px]' : 'text-[10px] sm:text-xs'
                  } text-white tracking-wide`}
                >
                  HADIAH TAMBAHAN
                </div>
                <div
                  data-testid="lucky-total-spins"
                  className={`${
                    isCompactHeight ? 'text-[9px]' : 'text-[10px] sm:text-[11px]'
                  } font-mono-tabular text-amber-300 font-bold`}
                >
                  Total Spin: {totalSpinsInEvent}
                </div>
              </div>

              <div
                className={`flex-1 overflow-y-auto ls-scroll ${
                  isCompactHeight ? 'space-y-1' : 'space-y-1.5'
                } pr-0.5 flex flex-col items-end`}
              >
                {bundleItems.map((item) => {
                  const isOwned = profile.ownedItems.includes(item.id);
                  const isPreviewed = previewItem?.id === item.id;
                  const style = RARITY_STYLES[item.rarity];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`lucky-reward-${item.id}`}
                      onClick={() => handleSelectPreviewItem(item)}
                      title={`${item.name} (${item.rarity})`}
                      className={`relative ${
                        isCompactHeight ? 'w-11 h-11' : 'w-16 h-16 sm:w-20 sm:h-20'
                      } bg-gradient-to-b ${style.bg} border-2 ${
                        isPreviewed ? 'border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.55)]' : style.border
                      } flex flex-col items-center justify-center transition-transform hover:scale-[1.03] shrink-0`}
                    >
                      <div className={isCompactHeight ? 'scale-75' : ''}>{renderGearIcon(item)}</div>
                      <span className="absolute bottom-0.5 right-1 text-[8px] sm:text-[9px] font-mono-tabular font-bold text-white">
                        x1
                      </span>
                      {isOwned && (
                        <span
                          title="Sudah Dimiliki"
                          className="absolute top-0.5 left-0.5 w-3.5 h-3.5 sm:w-4 sm:h-4 bg-emerald-500 text-slate-950 flex items-center justify-center"
                        >
                          <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Wishlist Heart + View All Rewards CTA */}
              <div className="pt-2 flex flex-col items-end gap-1.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Favoritkan Hadiah"
                    onClick={() => {
                      audioSys.playUiClick(1.1);
                      onUpdateProfile(toggleLuckyFavorite(profile, activeFavTargetId));
                    }}
                    className={`w-8 h-8 border flex items-center justify-center transition-colors ${
                      isFavorited
                        ? 'bg-pink-500/25 border-pink-400 text-pink-300'
                        : 'bg-[#170c30] border-purple-400/50 text-purple-200 hover:border-pink-400'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isFavorited ? 'fill-pink-400 text-pink-400' : ''}`} />
                  </button>
                  <button
                    type="button"
                    aria-label="Riwayat Spin"
                    onClick={() => {
                      audioSys.playUiClick();
                      setShowPrizeModal('history');
                    }}
                    className="w-8 h-8 bg-[#170c30] border border-purple-400/50 hover:border-amber-400 text-purple-200 flex items-center justify-center"
                  >
                    <History className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    audioSys.playUiClick();
                    setShowPrizeModal('prizes');
                  }}
                  className="w-full py-1 px-2 bg-[#1a0d36] hover:bg-purple-900/70 border border-purple-400/60 text-[10px] font-display font-bold text-purple-100 flex items-center justify-center gap-1"
                >
                  <Layers className="w-3 h-3 text-amber-300" />
                  <span>SEMUA</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* PRIZE POOL, DROP RATES & SPIN HISTORY MODAL */}
      {showPrizeModal && (
        <div
          data-testid="lucky-prize-modal"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="bg-[#120826] border-2 border-purple-400/80 w-full max-w-2xl max-h-[85vh] flex flex-col p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-purple-500/35 pb-3 mb-3">
              <div>
                <h2 className="font-display font-bold text-lg text-amber-300">
                  {activeEvent.headerTitle} · {activeEvent.eventTitle}
                </h2>
                <p className="text-[11px] text-purple-200/80">
                  Jaminan Hadiah Utama pada Lucky Meter {activeEvent.pityTarget}/{activeEvent.pityTarget}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup modal hadiah"
                onClick={() => setShowPrizeModal(null)}
                className="w-8 h-8 bg-purple-950 border border-purple-500/50 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2 mb-3">
              <button
                type="button"
                onClick={() => setShowPrizeModal('prizes')}
                className={`px-4 py-1.5 text-xs font-display font-bold ${
                  showPrizeModal === 'prizes'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-purple-950/70 border border-purple-500/40 text-purple-200'
                }`}
              >
                Daftar Hadiah & Drop Rate
              </button>
              <button
                type="button"
                onClick={() => setShowPrizeModal('history')}
                className={`px-4 py-1.5 text-xs font-display font-bold ${
                  showPrizeModal === 'history'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-purple-950/70 border border-purple-500/40 text-purple-200'
                }`}
              >
                Riwayat Spin ({profile.luckyHistory.length})
              </button>
            </div>

            {showPrizeModal === 'prizes' ? (
              <div className="flex-1 overflow-y-auto ls-scroll grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1">
                {activeEvent.pool.map((entry) => {
                  const item = CATALOG_ITEMS.find((c) => c.id === entry.itemId);
                  if (!item) return null;
                  const owned = profile.ownedItems.includes(item.id);
                  const st = RARITY_STYLES[item.rarity];
                  return (
                    <div
                      key={item.id}
                      className={`border ${st.border} bg-gradient-to-r ${st.bg} p-3 flex items-center gap-3`}
                    >
                      <div className="w-12 h-12 bg-black/40 border border-white/10 flex items-center justify-center shrink-0">
                        {renderGearIcon(item)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] font-bold ${st.badge}`}>{item.rarity}</span>
                          {entry.isGrandPrize && (
                            <span className="bg-amber-400 text-slate-950 px-1 text-[9px] font-bold">
                              UTAMA
                            </span>
                          )}
                          {owned && (
                            <span className="bg-emerald-500 text-slate-950 px-1 text-[9px] font-bold">
                              DIMILIKI
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-white truncate">{item.name}</div>
                        <div className="text-[10px] font-mono-tabular text-cyan-300">
                          Drop Rate: {entry.dropRatePct}%
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto ls-scroll space-y-1.5 pr-1">
                {profile.luckyHistory.length === 0 ? (
                  <p className="text-xs text-purple-200/75 py-6 text-center">
                    Belum ada riwayat spin. Mulai putar 1 SPIN atau 10+1 SPIN sekarang!
                  </p>
                ) : (
                  profile.luckyHistory.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-center justify-between bg-purple-950/50 border border-purple-500/30 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">{h.itemName}</span>
                        <span className="ml-2 text-[10px] text-amber-300">{h.rarity}</span>
                        {h.isDuplicate && (
                          <span className="ml-2 text-[10px] text-sky-300">
                            (Duplikat +{h.refundCoins || 200} Gold)
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-purple-300 font-mono-tabular">{h.pool}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* HELP & LUCKY METER RULES MODAL */}
      {showHelpModal && (
        <div
          data-testid="lucky-help-modal"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="bg-[#120826] border-2 border-amber-400 w-full max-w-lg p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-purple-500/35 pb-2.5 mb-3">
              <h2 className="font-display font-bold text-base text-amber-300 flex items-center gap-2">
                <Trophy className="w-4 h-4" /> Panduan Lucky Royale & Drop Rate
              </h2>
              <button
                type="button"
                aria-label="Tutup panduan"
                onClick={() => setShowHelpModal(false)}
                className="text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2 text-xs text-slate-200 leading-relaxed mb-4">
              <li>
                <strong className="text-cyan-300">1. Prioritas Tiket:</strong> Jika kamu memiliki Tiket
                Event, Tiket Diamond, atau Tiket Gold yang sesuai, sistem otomatis memotong tiket sebelum
                menggunakan Diamond/Gold Coins.
              </li>
              <li>
                <strong className="text-amber-300">2. Bonus 10+1 SPIN:</strong> Membeli 10x spin sekaligus
                memberikan <strong>11 hadiah langsung</strong> (hemat 1x spin).
              </li>
              <li>
                <strong className="text-purple-300">3. Sistem Lucky Meter:</strong> Setiap spin menambah
                +1 poin Lucky Meter. Saat mencapai <strong>{activeEvent.pityTarget}</strong>, kamu dijamin
                mendapat <strong>Hadiah Utama</strong> dan meter reset ke 0 setelah hadiah utama diraih.
              </li>
              <li>
                <strong className="text-emerald-300">4. Konversi Duplikat:</strong> Item yang sudah
                dimiliki otomatis diubah menjadi Gold Coins tambahan (100–500 Gold) dan tersimpan di Vault.
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="w-full py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-xs"
            >
              MENGERTI
            </button>
          </div>
        </div>
      )}

      {/* REWARD REVEAL MODAL */}
      {wonResults && (
        <div
          data-testid="lucky-reveal-modal"
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <div className="bg-[#140929] border-2 border-amber-400 max-w-xl w-full p-5 shadow-[0_0_40px_rgba(168,85,247,0.55)]">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="font-display font-extrabold text-xl text-amber-300 flex items-center gap-2">
                  <Sparkles className="w-5 h-5" /> SELAMAT! HADIAH DITERIMA
                </h2>
                <p className="text-[11px] text-purple-200/80">
                  Lucky Meter: {luckyValue}/{activeEvent.pityTarget} · Total Spin: {totalSpinsInEvent}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup popup hadiah"
                onClick={() => setWonResults(null)}
                className="text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto ls-scroll mb-4 pr-1">
              {wonResults.map((res, idx) => {
                const st = RARITY_STYLES[res.item.rarity];
                return (
                  <div
                    key={`${res.item.id}_${idx}`}
                    className={`border ${st.border} bg-gradient-to-b ${st.bg} p-2.5 flex flex-col items-center text-center`}
                  >
                    {renderGearIcon(res.item)}
                    <div className="text-[11px] font-bold text-white mt-1 line-clamp-1">
                      {res.item.name}
                    </div>
                    <div className={`text-[9px] font-bold ${st.badge}`}>{res.item.rarity}</div>
                    {res.isGrandPrize && (
                      <span className="mt-1 bg-amber-400 text-slate-950 px-1.5 py-0.5 text-[8px] font-bold">
                        HADIAH UTAMA
                      </span>
                    )}
                    {!res.isNew && (
                      <span className="mt-1 text-[9px] text-sky-300 font-mono-tabular">
                        Duplikat +{res.refundCoins} Gold
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                data-testid="lucky-equip-won"
                onClick={handleEquipWonItems}
                className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-display font-bold text-xs"
              >
                PASANG SEKARANG
              </button>
              <button
                type="button"
                data-testid="lucky-claim-continue"
                onClick={() => setWonResults(null)}
                className="flex-1 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-xs"
              >
                KLAIM & LANJUT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
