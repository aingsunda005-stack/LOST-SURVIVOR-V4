import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  Calendar,
  Check,
  ClipboardCheck,
  CloudDownload,
  Coins,
  Crosshair,
  Crown,
  Flame,
  Gem,
  Mail,
  MessageSquare,
  Mic,
  MicOff,
  Package,
  PawPrint,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  ShoppingBag,
  Smile,
  Sparkles,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { LobbySlotProjection } from '../engine/LobbyScene3D';
import { getPackProgressPercent, summarizeCloudDownloads } from '../game/cloudDownload';
import { getTeamSizeMaxMembers } from '../game/rules';
import { cloudDownloadManager } from '../services/cloudDownloadManager';
import type { WorldChatMessage } from '../services/multiplayerClient';
import {
  BotDifficulty,
  GameMode,
  GameScreen,
  PartyInviteEntry,
  PartyState,
  PlayerProfile,
  TeamSize,
} from '../game/types';

interface LobbyHudProps {
  profile: PlayerProfile;
  party: PartyState;
  mode: GameMode;
  teamSize: TeamSize;
  pingMs: number;
  connected: boolean;
  unreadMailCount: number;
  pendingInvitesCount: number;
  claimableMissionsCount: number;
  claimableAchievementsCount: number;
  incomingPartyInvite: PartyInviteEntry | null;
  slotProjections: LobbySlotProjection[];
  latestWorldMessage: WorldChatMessage | null;
  onNavigate: (screen: GameScreen) => void;
  onOpenEventsTab: (tab: 'events' | 'missions') => void;
  onOpenAchievements: () => void;
  onOpenWorldChat: () => void;
  onOpenCurrencyInfo: (currency: 'coins' | 'diamonds') => void;
  onTriggerEmote: () => void;
  onResetCamera: () => void;
  onChangeMode: (mode: GameMode) => void;
  onChangeTeamSize: (teamSize: TeamSize) => void;
  onChangeBotDifficulty: (difficulty: BotDifficulty) => void;
  onStartMatch: () => void;
  onToggleReady: () => void;
  onToggleVoice: () => void;
  onKickMember: (uid: string) => void;
  onAcceptPartyInvite: (inv: PartyInviteEntry) => void;
  onRejectPartyInvite: (inv: PartyInviteEntry) => void;
  onLinkGoogle: () => void;
  onLinkFacebook: () => void;
}

export const LobbyHud: React.FC<LobbyHudProps> = ({
  profile,
  party,
  mode,
  teamSize,
  pingMs,
  connected,
  unreadMailCount,
  pendingInvitesCount,
  claimableMissionsCount,
  claimableAchievementsCount,
  incomingPartyInvite,
  slotProjections,
  latestWorldMessage,
  onNavigate,
  onOpenEventsTab,
  onOpenAchievements,
  onOpenWorldChat,
  onOpenCurrencyInfo,
  onTriggerEmote,
  onResetCamera,
  onChangeMode,
  onChangeTeamSize,
  onChangeBotDifficulty,
  onStartMatch,
  onToggleReady,
  onToggleVoice,
  onKickMember,
  onAcceptPartyInvite,
  onRejectPartyInvite,
  onLinkGoogle,
  onLinkFacebook,
}) => {
  const localMember = party.members.find((m) => m.uid === profile.uid);
  const isLeader = party.leaderUid === profile.uid;
  const xpReq = 400 + (profile.level - 1) * 250;
  const xpPct = Math.min(100, Math.round((profile.xp / xpReq) * 100));
  const maxPartyCap = mode === 'Training Ground' ? 4 : getTeamSizeMaxMembers(teamSize);

  const [cloudSnap, setCloudSnap] = useState(() => cloudDownloadManager.getSnapshot());
  useEffect(() => cloudDownloadManager.subscribe(setCloudSnap), []);
  const cloudSummary = summarizeCloudDownloads(cloudSnap.packs, cloudSnap.states);
  const activeCloudPct = cloudSummary.activeState
    ? getPackProgressPercent(
        cloudSummary.activeState.downloadedBytes,
        cloudSummary.activeState.totalBytes
      )
    : 0;

  const totalTickets =
    (profile.ticketsGold || 0) + (profile.ticketsDiamond || 0) + (profile.ticketsEvent || 0);

  const leftNavItems: {
    id: GameScreen;
    label: string;
    icon: React.ReactNode;
    accent: string;
    badge?: string;
  }[] = [
    {
      id: 'shop',
      label: 'STORE',
      icon: <ShoppingBag className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-amber-400" />,
      accent: 'hover:border-amber-400/90 border-amber-500/40',
      badge: 'NEW',
    },
    {
      id: 'lucky_royale',
      label: 'LUCK ROYALE',
      icon: <Sparkles className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-pink-400" />,
      accent: 'hover:border-pink-400/90 border-pink-500/45',
      badge: totalTickets > 0 ? String(totalTickets) : undefined,
    },
    {
      id: 'character',
      label: 'CHARACTER',
      icon: <UserCheck className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-fuchsia-300" />,
      accent: 'hover:border-fuchsia-400/90 border-fuchsia-500/40',
    },
    {
      id: 'vault',
      label: 'VAULT',
      icon: <Package className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-sky-400" />,
      accent: 'hover:border-sky-400/90 border-sky-500/35',
    },
    {
      id: 'pet',
      label: 'PET',
      icon: <PawPrint className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-rose-300" />,
      accent: 'hover:border-rose-400/90 border-rose-500/35',
    },
    {
      id: 'weapons',
      label: 'WEAPONS',
      icon: <Crosshair className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-amber-300" />,
      accent: 'hover:border-amber-400/90 border-amber-500/40',
    },
  ];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between ls-safe-hud sm:p-4 overflow-hidden">
      {/* 3D Projected Empty Teammate '+' Invite Buttons Behind Main Character */}
      {slotProjections.map((slot, idx) => {
        const hasMemberAtSlot = party.members.length > idx + 1;
        if (hasMemberAtSlot || !slot.visible || teamSize === 'Solo') return null;
        return (
          <button
            key={`slot_invite_${idx}`}
            type="button"
            onClick={() => onNavigate('friends')}
            title="Undang Teman ke Slot Party"
            aria-label={`Invite Friend Slot ${idx + 1}`}
            style={{ left: `${slot.xPct}%`, top: `${slot.yPct}%` }}
            className="hidden sm:flex fixed -translate-x-1/2 -translate-y-1/2 w-9 h-9 bg-[#150d26]/90 border border-pink-400/60 hover:border-amber-400 text-pink-200 hover:text-amber-300 items-center justify-center shadow-[0_0_16px_rgba(244,114,182,0.28)] active:scale-95 transition-all pointer-events-auto"
          >
            <Plus className="w-4 h-4" />
          </button>
        );
      })}

      {/* TOP HEADER (Left Profile | Center Currencies & Cloud Download | Right Brand & Actions) */}
      <header className="flex items-start justify-between gap-2 w-full">
        {/* Top-Left: Avatar, Nickname, Level, Rank Emblem + Guest Account Linking */}
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-2.5 bg-[#120d22]/92 border border-pink-500/45 hover:border-amber-400 px-2.5 py-1.5 text-left transition-colors shadow-[0_6px_20px_rgba(0,0,0,0.45)]"
          >
            <div className="relative w-9 h-9 sm:w-10 sm:h-10 bg-gradient-to-br from-rose-700 via-fuchsia-800 to-indigo-900 border border-pink-300/70 flex items-center justify-center shrink-0">
              <Flame className="w-4.5 h-4.5 text-pink-200" />
              <span className="absolute -bottom-1 -right-1 bg-amber-500 text-slate-950 font-mono-tabular font-extrabold text-[10px] px-1 leading-tight">
                {profile.level}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display font-bold text-xs sm:text-sm text-white truncate max-w-[110px] sm:max-w-[150px]">
                  {profile.nickname}
                </span>
                <span className="inline-flex items-center gap-1 bg-fuchsia-950/90 border border-pink-400/50 px-1.5 py-0.5 text-[10px] font-bold text-pink-200 shrink-0">
                  <Crown className="w-2.5 h-2.5 text-amber-400" />
                  {profile.rankTier}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-300 mt-1">
                <span className="font-mono-tabular text-pink-200/80">Lv.{profile.level}</span>
                <div className="w-16 sm:w-24 h-1.5 bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-pink-500 to-amber-400"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-slate-400 hidden sm:inline">
                  {profile.playerCode}
                </span>
              </div>
            </div>
          </button>

          {profile.isGuest && (
            <div className="hidden xl:flex items-center gap-1.5">
              <button
                type="button"
                onClick={onLinkGoogle}
                className="bg-[#120d22]/92 border border-sky-500/60 hover:border-sky-400 text-sky-200 text-[11px] font-semibold px-2.5 py-1.5 whitespace-nowrap transition-colors"
              >
                Link Google
              </button>
              <button
                type="button"
                onClick={onLinkFacebook}
                className="bg-[#120d22]/92 border border-blue-500/60 hover:border-blue-400 text-blue-200 text-[11px] font-semibold px-2.5 py-1.5 whitespace-nowrap transition-colors"
              >
                Link Facebook
              </button>
            </div>
          )}
        </div>

        {/* Top-Center: Gold + Diamonds + Add Currency + Cloud Download */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          <div className="flex items-center gap-1.5 bg-[#120d22]/92 border border-pink-500/35 px-2.5 py-1.5 text-xs">
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-mono-tabular font-bold text-amber-300" data-testid="lobby-coins">
              {profile.coins.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={() => onOpenCurrencyInfo('coins')}
              aria-label="Tambah Gold"
              className="w-4.5 h-4.5 bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-400/60 flex items-center justify-center transition-colors ml-0.5"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-[#120d22]/92 border border-pink-500/35 px-2.5 py-1.5 text-xs">
            <Gem className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="font-mono-tabular font-bold text-sky-300" data-testid="lobby-diamonds">
              {profile.diamonds.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={() => onOpenCurrencyInfo('diamonds')}
              aria-label="Tambah Diamond"
              className="w-4.5 h-4.5 bg-sky-500/20 hover:bg-sky-400 text-sky-300 hover:text-slate-950 border border-sky-400/60 flex items-center justify-center transition-colors ml-0.5"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            data-testid="lobby-cloud-download-btn"
            onClick={() => onNavigate('cloud_download')}
            aria-label="Cloud Download Center"
            className={`relative h-8 sm:h-9 px-2.5 bg-[#150f26]/92 border flex items-center gap-1.5 text-amber-200 hover:border-amber-300 transition-colors ${
              cloudSummary.activeDownloadingCount > 0 || cloudSummary.updatesAvailableCount > 0
                ? 'border-amber-400 shadow-[0_0_14px_rgba(245,158,11,0.4)]'
                : 'border-pink-500/40'
            }`}
          >
            <CloudDownload className="w-4 h-4 text-amber-400 shrink-0" />
            {cloudSummary.activeDownloadingCount > 0 ? (
              <span className="text-[11px] font-mono-tabular font-bold text-amber-300">
                {activeCloudPct}%
              </span>
            ) : (
              <span className="hidden md:inline text-[11px] font-semibold text-pink-100">
                Cloud
              </span>
            )}
            {cloudSummary.updatesAvailableCount > 0 && (
              <span
                data-testid="lobby-cloud-badge"
                className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-[10px] font-extrabold flex items-center justify-center"
              >
                {cloudSummary.updatesAvailableCount}
              </span>
            )}
            {cloudSummary.activeDownloadingCount > 0 && (
              <span
                className="absolute bottom-0 left-0 h-0.5 bg-amber-400"
                style={{ width: `${activeCloudPct}%` }}
              />
            )}
          </button>
        </div>

        {/* Top-Right: Original LAST SURVIVOR Mark + Event Bell, Friends, Mail, Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
          <div className="hidden lg:flex flex-col items-end pr-2 border-r border-pink-500/30">
            <span className="font-display font-bold text-sm tracking-widest text-white leading-none">
              LAST <span className="text-pink-400">SURVIVOR</span>
            </span>
            <span className="text-[9px] font-semibold tracking-wider text-amber-300 uppercase mt-0.5">
              S1 · Sakura Blossom · {connected ? `${pingMs}ms` : 'Offline'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenEventsTab('events')}
            aria-label="Event Notification"
            className="relative w-8 h-8 sm:w-9 sm:h-9 bg-[#120d22]/92 border border-pink-500/40 hover:border-pink-400 flex items-center justify-center text-pink-200 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {claimableMissionsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-pink-500 text-white text-[10px] font-bold flex items-center justify-center">
                {claimableMissionsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('friends')}
            aria-label="Friends"
            className="relative w-8 h-8 sm:w-9 sm:h-9 bg-[#120d22]/92 border border-pink-500/40 hover:border-amber-400 flex items-center justify-center text-slate-200 transition-colors"
          >
            <Users className="w-4 h-4" />
            {pendingInvitesCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-amber-500 text-slate-950 text-[10px] font-bold flex items-center justify-center">
                {pendingInvitesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('mail')}
            aria-label="Open Mail"
            className="relative w-8 h-8 sm:w-9 sm:h-9 bg-[#120d22]/92 border border-pink-500/40 hover:border-amber-400 flex items-center justify-center text-slate-200 transition-colors"
          >
            <Mail className="w-4 h-4" />
            {unreadMailCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadMailCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Open Settings"
            className="w-8 h-8 sm:w-9 sm:h-9 bg-[#120d22]/92 border border-pink-500/40 hover:border-amber-400 flex items-center justify-center text-slate-200 transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Incoming Party Invite Toast */}
      {incomingPartyInvite && (
        <div className="self-center bg-[#150d26] border border-amber-400 px-4 py-2.5 flex items-center gap-4 pointer-events-auto shadow-2xl">
          <div className="text-xs">
            <p className="font-bold text-white">{incomingPartyInvite.fromNickname} mengundang ke Party</p>
            <p className="text-pink-200/80">
              Mode: {incomingPartyInvite.mode} ({incomingPartyInvite.teamSize || 'Squad'})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAcceptPartyInvite(incomingPartyInvite)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 text-xs font-semibold flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" /> Accept
            </button>
            <button
              type="button"
              onClick={() => onRejectPartyInvite(incomingPartyInvite)}
              className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-3 py-1.5 text-xs font-semibold flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Reject
            </button>
          </div>
        </div>
      )}

      {/* MIDDLE ROW: Left 6-Item Sidebar | Center Space | Right Friendlist & Vertical Rail */}
      <div className="flex items-center justify-between gap-2 my-auto py-1">
        {/* LEFT SIDEBAR: STORE, LUCK ROYALE, CHARACTER, VAULT, PET, WEAPONS */}
        <nav aria-label="Main Lobby Menu" className="flex flex-col gap-1.5 pointer-events-auto w-36 sm:w-44 shrink-0">
          {leftNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`group relative flex items-center justify-between bg-[#120d22]/90 border ${item.accent} px-3 py-2 sm:py-2.5 min-h-[38px] sm:min-h-[42px] text-left active:scale-95 transition-all shadow-[0_4px_14px_rgba(0,0,0,0.45)]`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="shrink-0">{item.icon}</span>
                <span className="font-display font-bold text-[11px] sm:text-xs tracking-wider text-slate-100 group-hover:text-white truncate">
                  {item.label}
                </span>
              </span>
              {item.badge && (
                <span className="bg-gradient-to-r from-pink-500 to-amber-500 text-slate-950 font-extrabold text-[9px] px-1.5 py-0.5 leading-none shrink-0">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* RIGHT SIDEBAR: FRIEND LIST Crest + MISSIONS, EVENTS, RANK, ACHIEVEMENTS, SEASON REWARDS */}
        <aside className="flex flex-col items-end gap-2 pointer-events-auto shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('friends')}
            className="flex flex-col items-center justify-center bg-[#180f29]/92 border border-amber-400/70 hover:border-pink-400 px-3 py-1.5 active:scale-95 transition-all shadow-[0_0_16px_rgba(244,114,182,0.22)]"
          >
            <Users className="w-5 h-5 text-amber-300" />
            <span className="font-display font-bold text-[9px] tracking-wider text-amber-200 mt-0.5">
              FRIEND LIST
            </span>
          </button>

          <div className="flex flex-col gap-1.5 bg-[#120d22]/88 border border-pink-500/35 p-1.5">
            <button
              type="button"
              onClick={() => onOpenEventsTab('missions')}
              title="Missions"
              aria-label="Missions"
              className="relative w-9 h-9 sm:w-10 sm:h-10 bg-slate-900/90 hover:bg-pink-950/70 border border-slate-700 hover:border-pink-400 flex items-center justify-center text-pink-300 active:scale-95 transition-all"
            >
              <ClipboardCheck className="w-4.5 h-4.5" />
              {claimableMissionsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-amber-400 text-slate-950 text-[9px] font-extrabold flex items-center justify-center">
                  {claimableMissionsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenEventsTab('events')}
              title="Events"
              aria-label="Events"
              className="relative w-9 h-9 sm:w-10 sm:h-10 bg-slate-900/90 hover:bg-pink-950/70 border border-slate-700 hover:border-pink-400 flex items-center justify-center text-rose-300 active:scale-95 transition-all"
            >
              <Calendar className="w-4.5 h-4.5" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-pink-500 border border-slate-950" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('leaderboard')}
              title="Rank Leaderboard"
              aria-label="Rank Leaderboard"
              className="w-9 h-9 sm:w-10 sm:h-10 bg-slate-900/90 hover:bg-amber-950/70 border border-slate-700 hover:border-amber-400 flex items-center justify-center text-amber-300 active:scale-95 transition-all"
            >
              <Trophy className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              onClick={onOpenAchievements}
              title="Achievements"
              aria-label="Achievements"
              className="relative w-9 h-9 sm:w-10 sm:h-10 bg-slate-900/90 hover:bg-purple-950/70 border border-slate-700 hover:border-purple-400 flex items-center justify-center text-purple-300 active:scale-95 transition-all"
            >
              <Award className="w-4.5 h-4.5" />
              {claimableAchievementsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-emerald-400 text-slate-950 text-[9px] font-extrabold flex items-center justify-center">
                  {claimableAchievementsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('season_pass')}
              title="Season Rewards"
              aria-label="Season Rewards"
              className="relative w-9 h-9 sm:w-10 sm:h-10 bg-slate-900/90 hover:bg-pink-950/70 border border-pink-500/50 hover:border-pink-300 flex items-center justify-center text-pink-300 active:scale-95 transition-all"
            >
              <Crown className="w-4.5 h-4.5" />
              <span className="absolute -bottom-1 -right-1 bg-pink-500 text-white text-[8px] font-bold px-1 leading-tight">
                T{profile.seasonTier}
              </span>
            </button>
          </div>
        </aside>
      </div>

      {/* BOTTOM ROW: Bottom-Left World Chat & Social | Bottom-Center Emote/View | Bottom-Right Play */}
      <footer className="flex items-end justify-between gap-2 w-full">
        {/* BOTTOM LEFT: World Chat + Chat + Social + Invite Friends + Party Status */}
        <div className="flex flex-col gap-1.5 pointer-events-auto max-w-[290px] sm:max-w-[360px]">
          {party.members.length > 1 && (
            <div className="bg-[#120d22]/92 border border-pink-500/35 px-2.5 py-1.5 space-y-1">
              {party.members.map((m) => (
                <div key={m.uid} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate flex items-center gap-1 text-slate-100">
                    {m.isLeader && <Shield className="w-3 h-3 text-amber-400 shrink-0" />}
                    <span className="truncate font-semibold">{m.nickname}</span>
                    <span className="text-slate-400">Lv.{m.level}</span>
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={m.ready ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                      {m.ready ? 'Ready' : 'Wait'}
                    </span>
                    {isLeader && m.uid !== profile.uid && (
                      <button
                        type="button"
                        onClick={() => onKickMember(m.uid)}
                        className="text-red-400 hover:text-red-300 text-[10px]"
                      >
                        Kick
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* World Chat Ticker */}
          <button
            type="button"
            onClick={onOpenWorldChat}
            className="flex items-center gap-2 bg-[#120d22]/92 border border-pink-500/40 hover:border-pink-400 px-3 py-1.5 text-left transition-colors"
          >
            <MessageSquare className="w-4 h-4 text-pink-400 shrink-0" />
            <span className="text-[11px] text-slate-200 truncate">
              {latestWorldMessage ? (
                <>
                  <span className="font-bold text-amber-300">{latestWorldMessage.senderNickname}: </span>
                  <span>{latestWorldMessage.text}</span>
                </>
              ) : (
                'World Chat · Ketuk untuk mengirim pesan...'
              )}
            </span>
          </button>

          {/* Bottom-Left Quick Social Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenWorldChat}
              className="px-2.5 py-1.5 bg-[#120d22]/92 border border-slate-700 hover:border-pink-400 text-[11px] font-semibold text-slate-100 flex items-center gap-1.5"
            >
              <MessageSquare className="w-3.5 h-3.5 text-pink-400" />
              Chat
            </button>
            <button
              type="button"
              onClick={() => onNavigate('friends')}
              className="px-2.5 py-1.5 bg-[#120d22]/92 border border-slate-700 hover:border-amber-400 text-[11px] font-semibold text-slate-100 flex items-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5 text-sky-400" />
              Social
            </button>
            <button
              type="button"
              onClick={() => onNavigate('friends')}
              className="px-2.5 py-1.5 bg-[#120d22]/92 border border-slate-700 hover:border-amber-400 text-[11px] font-semibold text-amber-200 flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-400" />
              Invite
            </button>
            <div className="flex items-center gap-1.5 bg-[#120d22]/92 border border-pink-500/35 px-2 py-1 text-[11px] text-pink-100">
              <span className="font-mono-tabular font-semibold">
                Party {party.members.length}/{maxPartyCap}
              </span>
              <button
                type="button"
                onClick={onToggleVoice}
                aria-label="Toggle Voice Chat"
                className={`p-0.5 ${localMember?.voiceActive ? 'text-emerald-400' : 'text-slate-400 hover:text-white'}`}
              >
                {localMember?.voiceActive ? (
                  <Mic className="w-3.5 h-3.5" />
                ) : (
                  <MicOff className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* BOTTOM CENTER: Interactive Emote Preview & Camera Reset */}
        <div className="hidden md:flex items-center gap-2 pointer-events-auto mb-0.5">
          <button
            type="button"
            onClick={onTriggerEmote}
            className="bg-[#120d22]/90 border border-pink-500/40 hover:border-pink-400 px-3 py-1.5 text-[11px] font-semibold text-pink-200 flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <Smile className="w-3.5 h-3.5 text-pink-400" />
            Emote
          </button>
          <button
            type="button"
            onClick={onResetCamera}
            title="Reset Kamera Karakter"
            className="bg-[#120d22]/90 border border-slate-700 hover:border-amber-400 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white flex items-center gap-1 active:scale-95 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Putar / Reset
          </button>
        </div>

        {/* BOTTOM RIGHT: Mode Selector + Team Size + Bot AI + Large Yellow-Orange MULAI */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto shrink-0">
          {/* Mode Selector */}
          <div className="flex items-center gap-1 bg-[#120d22]/92 border border-pink-500/40 p-1">
            {(
              [
                { id: 'Classic', label: 'BATTLE ROYALE CLASSIC' },
                { id: 'Ranked', label: 'BATTLE ROYALE RANKED' },
                { id: 'Training Ground', label: 'TRAINING' },
              ] as { id: GameMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={!isLeader}
                onClick={() => onChangeMode(m.id)}
                className={`px-2.5 py-1 text-[10px] sm:text-[11px] font-display font-bold tracking-wide transition-colors whitespace-nowrap ${
                  mode === m.id
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950'
                    : 'text-slate-300 hover:text-white disabled:opacity-60'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* SOLO / DUO / SQUAD + Bot Difficulty */}
          {mode !== 'Training Ground' && (
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <div className="flex items-center gap-1 bg-[#120d22]/92 border border-pink-500/35 p-1">
                {(['Solo', 'Duo', 'Squad'] as TeamSize[]).map((ts) => (
                  <button
                    key={ts}
                    type="button"
                    disabled={!isLeader}
                    onClick={() => onChangeTeamSize(ts)}
                    className={`px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase transition-colors ${
                      teamSize === ts
                        ? 'bg-pink-500 text-white'
                        : 'text-slate-300 hover:text-white disabled:opacity-60'
                    }`}
                  >
                    {ts}
                  </button>
                ))}
                <span className="px-1.5 text-[10px] text-amber-300 font-semibold">Bermuda</span>
              </div>

              <div className="flex items-center gap-1 bg-[#120d22]/92 border border-slate-700/80 p-1">
                <span className="px-1 text-[10px] text-slate-400">AI:</span>
                {(['Easy', 'Normal', 'Hard'] as BotDifficulty[]).map((diff) => {
                  const active = (profile.settings.botDifficulty || 'Normal') === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      data-testid={`lobby-bot-${diff.toLowerCase()}`}
                      onClick={() => onChangeBotDifficulty(diff)}
                      className={`px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                        active
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {diff}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Bar: Supply Pass Crate + Ready + Large Yellow-Orange MULAI */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('season_pass')}
              title="Season 1 Sakura Supply Pass"
              aria-label="Season 1 Sakura Supply Pass"
              className="w-11 h-11 sm:w-12 sm:h-12 bg-[#160f28]/95 border border-amber-400/75 hover:border-pink-400 flex flex-col items-center justify-center text-amber-300 active:scale-95 transition-all"
            >
              <Crown className="w-4.5 h-4.5" />
              <span className="text-[8px] font-bold tracking-wider">S1 PASS</span>
            </button>

            {!isLeader && (
              <button
                type="button"
                onClick={onToggleReady}
                className={`px-4 h-11 sm:h-12 font-display font-bold text-xs sm:text-sm tracking-wide ${
                  localMember?.ready
                    ? 'bg-slate-700 text-slate-200'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {localMember?.ready ? 'BATAL SIAP' : 'SIAP'}
              </button>
            )}

            <button
              type="button"
              data-start="true"
              onClick={onStartMatch}
              className="h-11 sm:h-12 px-8 sm:px-12 bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-display font-extrabold text-base sm:text-xl tracking-widest shadow-[0_6px_24px_rgba(245,158,11,0.45)] border border-amber-200/70 active:scale-95 transition-all whitespace-nowrap"
            >
              MULAI
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
