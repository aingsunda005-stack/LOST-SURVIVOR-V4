import React, { useState } from 'react';
import { ArrowLeft, Calendar, CheckCircle2, ClipboardCheck, Coins, Gem, Sparkles } from 'lucide-react';
import { MISSIONS_CATALOG, SAKURA_EVENTS } from '../game/catalog';
import { computeSeasonTierForXp } from '../game/rules';
import { GameScreen, MissionDef, PlayerProfile } from '../game/types';
import { audioSys } from '../services/audioSystem';

export const EventsMissionsPanel: React.FC<{
  profile: PlayerProfile;
  initialTab?: 'events' | 'missions';
  onUpdateProfile: (next: PlayerProfile) => void;
  onNavigate: (screen: GameScreen) => void;
  onClose: () => void;
}> = ({ profile, initialTab = 'events', onUpdateProfile, onNavigate, onClose }) => {
  const [tab, setTab] = useState<'events' | 'missions'>(initialTab);
  const [claimNotice, setClaimNotice] = useState('');

  const getMetricValue = (m: MissionDef): number => {
    switch (m.metric) {
      case 'totalMatches':
        return profile.totalMatches;
      case 'totalWins':
        return profile.totalWins;
      case 'totalEliminations':
        return profile.totalEliminations;
      case 'level':
        return profile.level;
      case 'seasonXp':
        return profile.seasonXp;
      case 'ownedCount':
        return profile.ownedItems.length;
    }
  };

  const handleClaimMission = (mission: MissionDef) => {
    if (profile.claimedAchievements.includes(mission.id)) return;
    if (getMetricValue(mission) < mission.target) return;

    audioSys.playVictory();
    const nextSeasonXp = profile.seasonXp + (mission.rewardSeasonXp || 0);
    const nextProfile: PlayerProfile = {
      ...profile,
      coins: profile.coins + mission.rewardCoins,
      diamonds: profile.diamonds + mission.rewardDiamonds,
      ticketsGold: profile.ticketsGold + (mission.rewardTicketsGold || 0),
      seasonXp: nextSeasonXp,
      seasonTier: computeSeasonTierForXp(nextSeasonXp),
      claimedAchievements: [...profile.claimedAchievements, mission.id],
    };
    onUpdateProfile(nextProfile);
    setClaimNotice(`Klaim berhasil: ${mission.title}`);
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#0e0a1b]/96 flex flex-col p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 text-xs text-slate-200 border border-slate-700 hover:border-amber-400 px-3 py-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Season 1: Sakura Blossom Center
            </h2>
            <p className="text-[11px] text-pink-300">Event Festival & Misi Harian Survivor</p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono-tabular font-bold">
          <span className="text-amber-400 flex items-center gap-1">
            <Coins className="w-4 h-4" /> {profile.coins.toLocaleString()}
          </span>
          <span className="text-sky-400 flex items-center gap-1">
            <Gem className="w-4 h-4" /> {profile.diamonds.toLocaleString()}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-4">
        <button
          type="button"
          onClick={() => setTab('events')}
          className={`px-4 py-2 text-xs font-display font-bold tracking-wider flex items-center gap-2 ${
            tab === 'events'
              ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white'
              : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
          }`}
        >
          <Calendar className="w-4 h-4" /> EVENTS SAKURA
        </button>
        <button
          type="button"
          onClick={() => setTab('missions')}
          className={`px-4 py-2 text-xs font-display font-bold tracking-wider flex items-center gap-2 ${
            tab === 'missions'
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950'
              : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" /> MISSIONS
        </button>
      </div>

      {claimNotice && (
        <div className="mb-3 bg-emerald-950/75 border border-emerald-400/70 px-4 py-2 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {claimNotice}
        </div>
      )}

      {tab === 'events' ? (
        <div className="flex-1 overflow-y-auto ls-scroll grid grid-cols-1 md:grid-cols-2 gap-4 content-start pr-1">
          {SAKURA_EVENTS.map((evt) => (
            <div
              key={evt.id}
              className="bg-slate-900/85 border border-pink-500/35 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span
                    className="px-2 py-0.5 text-[10px] font-extrabold text-slate-950"
                    style={{ backgroundColor: evt.accentColor }}
                  >
                    {evt.badge}
                  </span>
                  <span className="text-[11px] text-slate-400">{evt.period}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-white">{evt.title}</h3>
                <p className="text-xs text-pink-300 font-semibold mt-0.5">{evt.subtitle}</p>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">{evt.description}</p>
              </div>
              {evt.targetScreen && (
                <button
                  type="button"
                  onClick={() => {
                    audioSys.playUiClick(1.1);
                    onNavigate(evt.targetScreen!);
                  }}
                  className="self-start px-4 py-2 bg-gradient-to-r from-pink-500 to-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" /> {evt.ctaLabel}
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto ls-scroll space-y-3 pr-1">
          {MISSIONS_CATALOG.map((mis) => {
            const val = getMetricValue(mis);
            const done = val >= mis.target;
            const claimed = profile.claimedAchievements.includes(mis.id);
            const pct = Math.min(100, Math.round((val / mis.target) * 100));
            return (
              <div
                key={mis.id}
                className="bg-slate-900/85 border border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                        mis.kind === 'daily'
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                          : 'bg-pink-500/20 text-pink-300 border border-pink-400/40'
                      }`}
                    >
                      {mis.kind === 'daily' ? 'Daily' : 'Sakura Event'}
                    </span>
                    <h4 className="font-display font-bold text-sm text-white">{mis.title}</h4>
                  </div>
                  <p className="text-xs text-slate-300">{mis.description}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <div className="w-40 h-1.5 bg-slate-800">
                      <div
                        className="h-full bg-gradient-to-r from-pink-500 to-amber-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono-tabular text-[11px] text-amber-300">
                      {Math.min(val, mis.target)}/{mis.target}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right text-[11px] font-mono-tabular">
                    <p className="text-amber-300">+{mis.rewardCoins} Gold</p>
                    <p className="text-sky-300">+{mis.rewardDiamonds} Dia</p>
                    {mis.rewardSeasonXp && (
                      <p className="text-pink-300">+{mis.rewardSeasonXp} S1 XP</p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!done || claimed}
                    onClick={() => handleClaimMission(mis)}
                    className={`px-4 py-2 text-xs font-bold ${
                      claimed
                        ? 'bg-slate-800 text-slate-500'
                        : done
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {claimed ? 'Claimed' : done ? 'Claim' : 'In Progress'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
