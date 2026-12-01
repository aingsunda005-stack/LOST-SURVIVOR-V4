import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Crown,
  Gem,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { SEASON_PASS_TIERS } from '../game/catalog';
import { claimSeasonPassReward, resetSeasonRank, unlockEliteSeasonPass } from '../game/rules';
import { LeaderboardEntry, PlayerProfile, RankTier, SeasonPassTierDef } from '../game/types';
import { audioSys } from '../services/audioSystem';
import { fetchRankedLeaderboard } from '../services/firebaseClient';
import { multiplayer } from '../services/multiplayerClient';

/* ---------------- SEASON 1 SAKURA PASS PANEL ---------------- */
export const SeasonPassPanel: React.FC<{
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
  onClose: () => void;
}> = ({ profile, onUpdateProfile, onClose }) => {
  const [notice, setNotice] = useState('');

  const handleUnlockElite = () => {
    const res = unlockEliteSeasonPass(profile, 300);
    if (!res.ok || !res.updated) {
      setNotice(res.error || 'Gagal membuka Elite Pass.');
      return;
    }
    audioSys.playVictory();
    onUpdateProfile(res.updated);
    setNotice('Season 1: Sakura Elite Pass aktif!');
  };

  const handleClaim = (tierDef: SeasonPassTierDef, track: 'free' | 'elite') => {
    const res = claimSeasonPassReward(profile, tierDef, track);
    if (!res.ok || !res.updated) {
      setNotice(res.error || 'Belum memenuhi syarat klaim.');
      return;
    }
    audioSys.playVictory();
    onUpdateProfile(res.updated);
    setNotice(`Tier ${tierDef.tier} (${track.toUpperCase()}) diklaim!`);
  };

  const nextTier = SEASON_PASS_TIERS.find((t) => t.tier === profile.seasonTier + 1);
  const prevThreshold =
    SEASON_PASS_TIERS.find((t) => t.tier === profile.seasonTier)?.xpThreshold || 0;
  const nextThreshold = nextTier?.xpThreshold || 2250;
  const pct = nextTier
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(((profile.seasonXp - prevThreshold) / Math.max(1, nextThreshold - prevThreshold)) * 100)
        )
      )
    : 100;

  return (
    <div
      data-testid="season-pass-panel"
      className="fixed inset-0 z-30 bg-[#090e17]/95 flex flex-col p-5 md:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 text-xs text-slate-200 border border-slate-700 px-3 py-1.5 hover:border-amber-400"
          >
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
          <div>
            <p className="text-[11px] font-semibold tracking-widest text-pink-400">
              SEASON 1 · SAKURA PROTOCOL
            </p>
            <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-pink-400" /> Season Pass
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-slate-900 border border-slate-700 px-3.5 py-2 text-xs">
            <span className="text-slate-400 mr-2">Tier</span>
            <span className="font-mono-tabular font-bold text-amber-400">
              {profile.seasonTier} / {SEASON_PASS_TIERS.length}
            </span>
            <span className="text-slate-600 mx-2">·</span>
            <span className="font-mono-tabular text-sky-300">{profile.seasonXp} SXP</span>
          </div>
          {!profile.seasonPassElite ? (
            <button
              type="button"
              onClick={handleUnlockElite}
              className="px-4 py-2 bg-pink-500 hover:bg-pink-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              <Crown className="w-4 h-4" /> Unlock Elite (300 <Gem className="w-3.5 h-3.5" />)
            </button>
          ) : (
            <span className="px-3.5 py-2 bg-pink-500/20 border border-pink-400 text-pink-300 text-xs font-bold flex items-center gap-1.5">
              <Crown className="w-4 h-4" /> ELITE ACTIVE
            </span>
          )}
        </div>
      </div>

      <div className="w-full h-2 bg-slate-900 border border-slate-800 mb-3">
        <div className="h-full bg-pink-500 transition-[width]" style={{ width: `${pct}%` }} />
      </div>

      {notice && (
        <div className="mb-3 bg-emerald-950/90 border border-emerald-500/70 px-4 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      <div className="flex-1 overflow-y-auto ls-scroll grid grid-cols-1 md:grid-cols-2 gap-3 pr-1">
        {SEASON_PASS_TIERS.map((td) => {
          const unlocked = profile.seasonTier >= td.tier;
          const freeKey = `s${profile.seasonNumber || 1}_t${td.tier}_free`;
          const eliteKey = `s${profile.seasonNumber || 1}_t${td.tier}_elite`;
          const freeClaimed = profile.claimedSeasonTiers.includes(freeKey);
          const eliteClaimed = profile.claimedSeasonTiers.includes(eliteKey);

          return (
            <div
              key={td.tier}
              className={`border p-4 text-xs flex flex-col gap-3 ${
                unlocked ? 'border-amber-400/70 bg-slate-900/90' : 'border-slate-800 bg-slate-950/70 opacity-85'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm text-white">
                  Tier {td.tier}
                </span>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {td.xpThreshold} Season XP
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-slate-950 border border-slate-800 p-2.5 flex flex-col justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase block">Free Track</span>
                    <span className="text-white font-semibold">{td.freeReward.label}</span>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked || freeClaimed}
                    onClick={() => handleClaim(td, 'free')}
                    className={`w-full py-1.5 font-semibold text-[11px] flex items-center justify-center gap-1 ${
                      freeClaimed
                        ? 'bg-slate-800 text-emerald-400'
                        : unlocked
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-slate-900 text-slate-500'
                    }`}
                  >
                    {freeClaimed ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Claimed
                      </>
                    ) : unlocked ? (
                      'Claim'
                    ) : (
                      <>
                        <Lock className="w-3 h-3" /> Locked
                      </>
                    )}
                  </button>
                </div>

                <div className="bg-slate-950 border border-pink-500/40 p-2.5 flex flex-col justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-pink-400 uppercase block">Elite Track</span>
                    <span className="text-white font-semibold">{td.eliteReward.label}</span>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked || !profile.seasonPassElite || eliteClaimed}
                    onClick={() => handleClaim(td, 'elite')}
                    className={`w-full py-1.5 font-semibold text-[11px] flex items-center justify-center gap-1 ${
                      eliteClaimed
                        ? 'bg-slate-800 text-emerald-400'
                        : unlocked && profile.seasonPassElite
                        ? 'bg-pink-500 hover:bg-pink-400 text-slate-950'
                        : 'bg-slate-900 text-slate-500'
                    }`}
                  >
                    {eliteClaimed ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Claimed
                      </>
                    ) : unlocked && profile.seasonPassElite ? (
                      'Claim Elite'
                    ) : (
                      <>
                        <Lock className="w-3 h-3" /> Elite
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ---------------- RANKED LEADERBOARD & SEASON RESET PANEL ---------------- */
const RANK_TIERS: { tier: RankTier; minPoints: number; color: string }[] = [
  { tier: 'Bronze', minPoints: 0, color: 'text-amber-700' },
  { tier: 'Silver', minPoints: 500, color: 'text-slate-300' },
  { tier: 'Gold', minPoints: 1000, color: 'text-amber-400' },
  { tier: 'Platinum', minPoints: 1500, color: 'text-cyan-300' },
  { tier: 'Diamond', minPoints: 2000, color: 'text-sky-400' },
  { tier: 'Heroic', minPoints: 2600, color: 'text-red-400' },
  { tier: 'Master', minPoints: 3200, color: 'text-pink-400' },
];

export const LeaderboardPanel: React.FC<{
  profile: PlayerProfile;
  onSeasonReset: (updated: PlayerProfile) => void;
  onClose: () => void;
}> = ({ profile, onSeasonReset, onClose }) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);

  const loadEntries = async () => {
    setLoading(true);
    const [srvList, fsList] = await Promise.all([
      multiplayer.fetchServerLeaderboard(),
      fetchRankedLeaderboard(),
    ]);
    const merged = new Map<string, LeaderboardEntry>();
    fsList.forEach((e) => merged.set(e.uid, e));
    srvList.forEach((e) => merged.set(e.uid, e));
    if (!merged.has(profile.uid)) {
      merged.set(profile.uid, {
        uid: profile.uid,
        playerCode: profile.playerCode,
        nickname: profile.nickname,
        level: profile.level,
        rankTier: profile.rankTier,
        rankPoints: profile.rankPoints,
        totalWins: profile.totalWins,
        totalEliminations: profile.totalEliminations,
        characterId: profile.equipped.characterId,
        seasonNumber: profile.seasonNumber,
      });
    }
    const sorted = Array.from(merged.values()).sort((a, b) => b.rankPoints - a.rankPoints);
    setEntries(sorted);
    setLoading(false);
  };

  useEffect(() => {
    loadEntries();
  }, [profile.rankPoints]);

  return (
    <div
      data-testid="leaderboard-panel"
      className="fixed inset-0 z-30 bg-[#090e17]/95 flex flex-col p-5 md:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 text-xs text-slate-200 border border-slate-700 px-3 py-1.5 hover:border-amber-400"
          >
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
          <div>
            <p className="text-[11px] font-semibold tracking-widest text-amber-400">
              BERMUDA RANKED · SEASON {profile.seasonNumber || 1}
            </p>
            <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" /> Ranked & Leaderboard
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadEntries}
            className="px-3 py-2 bg-slate-900 border border-slate-700 hover:border-sky-400 text-xs text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="px-3.5 py-2 bg-red-950/90 border border-red-500/70 hover:bg-red-900 text-red-200 text-xs font-semibold"
          >
            Season Reset
          </button>
        </div>
      </div>

      {/* Rank Tiers Strip */}
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 mb-4 text-xs">
        {RANK_TIERS.map((rt) => {
          const active = profile.rankTier === rt.tier;
          return (
            <div
              key={rt.tier}
              className={`border p-2.5 text-center ${
                active ? 'border-amber-400 bg-amber-500/15' : 'border-slate-800 bg-slate-900/70'
              }`}
            >
              <Shield className={`w-4 h-4 mx-auto mb-1 ${rt.color}`} />
              <p className={`font-display font-bold ${rt.color}`}>{rt.tier}</p>
              <p className="font-mono-tabular text-[10px] text-slate-400">{rt.minPoints}+ RP</p>
            </div>
          );
        })}
      </div>

      {/* Leaderboard Table */}
      <div className="flex-1 overflow-y-auto ls-scroll bg-slate-900/80 border border-slate-700 p-4">
        <div className="flex items-center justify-between text-xs text-slate-400 pb-2 border-b border-slate-800 mb-2">
          <span>Top Ranked Survivors (Live Server & Firestore)</span>
          <span>Your Rank: <strong className="text-amber-400">{profile.rankTier} ({profile.rankPoints} RP)</strong></span>
        </div>

        {loading ? (
          <p className="text-xs text-slate-400 py-8 text-center">Memuat leaderboard...</p>
        ) : (
          <div className="space-y-1.5 text-xs">
            {entries.map((entry, idx) => {
              const isSelf = entry.uid === profile.uid;
              return (
                <div
                  key={entry.uid}
                  className={`flex items-center justify-between px-3.5 py-2.5 border ${
                    isSelf
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950/75'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-tabular font-bold w-6 text-amber-400">
                      #{idx + 1}
                    </span>
                    <div className="truncate">
                      <span className="text-white font-semibold">{entry.nickname}</span>
                      <span className="text-slate-400 ml-2 font-mono-tabular text-[11px]">
                        {entry.playerCode} · Lv.{entry.level}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 font-mono-tabular">
                    <span className="text-slate-300 hidden sm:inline">
                      {entry.totalWins} Wins · {entry.totalEliminations} Kills
                    </span>
                    <span className="text-sky-300 font-semibold">{entry.rankTier}</span>
                    <span className="text-amber-400 font-bold w-16 text-right">
                      {entry.rankPoints} RP
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {confirmReset && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#0e1522] border border-amber-400 p-5 max-w-sm w-full space-y-3 text-xs">
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" /> Season Rank Reset
            </h3>
            <p className="text-slate-300 leading-relaxed">
              Reset season akan melakukan soft-reset Rank Points sesuai tier Season 1 dan memulai ulang progress Season XP kamu. Lanjutkan?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-4 py-2 bg-slate-800 text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = resetSeasonRank(profile);
                  onSeasonReset(next);
                  setConfirmReset(false);
                }}
                className="px-4 py-2 bg-amber-500 text-slate-950 font-bold"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
