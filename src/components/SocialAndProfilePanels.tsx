import React, { useState } from 'react';
import { ArrowLeft, Check, Coins, Gem, Search, Send, Trophy, UserPlus, Users, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/catalog';
import { xpRequiredForLevel } from '../game/rules';
import {
  FriendEntry,
  FriendRequestEntry,
  MailEntry,
  PartyState,
  PlayerProfile,
} from '../game/types';
import { OnlinePlayerPresence, PartyChatMessage } from '../services/multiplayerClient';

/* ---------------- FRIENDS & PARTY PANEL ---------------- */
export const FriendsPanel: React.FC<{
  profile: PlayerProfile;
  party: PartyState;
  onlinePlayers: OnlinePlayerPresence[];
  friendRequests: FriendRequestEntry[];
  friendsList: FriendEntry[];
  partyChat: PartyChatMessage[];
  onSearchPlayers: (q: string) => Promise<FriendEntry[]>;
  onSendFriendRequest: (target: FriendEntry) => Promise<void>;
  onRespondFriendRequest: (req: FriendRequestEntry, decision: 'accepted' | 'rejected') => Promise<void>;
  onInviteToParty: (uid: string) => void;
  onJoinPartyCode: (partyId: string) => void;
  onCreateParty: () => void;
  onKickMember: (uid: string) => void;
  onSendPartyChat: (text: string) => void;
  onClose: () => void;
}> = ({
  profile,
  party,
  onlinePlayers,
  friendRequests,
  friendsList,
  partyChat,
  onSearchPlayers,
  onSendFriendRequest,
  onRespondFriendRequest,
  onInviteToParty,
  onJoinPartyCode,
  onCreateParty,
  onKickMember,
  onSendPartyChat,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FriendEntry[]>([]);
  const [joinCode, setJoinCode] = useState('');
  const [chatText, setChatText] = useState('');
  const [statusNotice, setStatusNotice] = useState('');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onSearchPlayers(searchQuery);
    setSearchResults(res);
  };

  const mergedOnline = onlinePlayers.filter((p) => p.uid !== profile.uid);

  return (
    <div className="fixed inset-0 z-30 bg-[#090e17]/95 flex flex-col p-5 md:p-7">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <button type="button" onClick={onClose} className="flex items-center gap-1.5 text-xs text-slate-200 border border-slate-700 px-3 py-1.5 hover:border-amber-400">
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-400" /> Friends & Squad Party
          </h2>
        </div>
        <span className="text-xs text-slate-400 font-mono-tabular">Your ID: {profile.playerCode}</span>
      </div>

      {statusNotice && <p className="text-xs text-emerald-400 mb-3">{statusNotice}</p>}

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-5 min-h-0">
        {/* Column 1: Friends + Online Players + Search */}
        <div className="md:col-span-2 flex flex-col gap-4 min-h-0">
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nickname atau Player ID (e.g. LS-...)"
              className="flex-1 bg-slate-900 border border-slate-700 px-3.5 py-2 text-xs text-white focus:border-amber-400 outline-none"
            />
            <button type="submit" className="px-4 py-2 bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" /> Search
            </button>
          </form>

          <div className="flex-1 overflow-y-auto ls-scroll space-y-4 pr-1">
            {friendRequests.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-amber-400 mb-2">Incoming Friend Requests ({friendRequests.length})</h3>
                <div className="space-y-1.5">
                  {friendRequests.map((req) => (
                    <div key={req.id} className="flex items-center justify-between bg-slate-900 border border-amber-500/40 px-3.5 py-2 text-xs">
                      <span className="text-white font-semibold">{req.fromNickname}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onRespondFriendRequest(req, 'accepted')}
                          className="px-2.5 py-1 bg-emerald-600 text-white font-semibold flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondFriendRequest(req, 'rejected')}
                          className="px-2.5 py-1 bg-slate-700 text-slate-200 font-semibold flex items-center gap-1"
                        >
                          <X className="w-3 h-3" /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {searchResults.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-sky-400 mb-2">Search Results</h3>
                <div className="space-y-1.5">
                  {searchResults.map((p) => (
                    <div key={p.uid} className="flex items-center justify-between bg-slate-900 border border-slate-700 px-3.5 py-2 text-xs">
                      <div>
                        <span className="text-white font-semibold">{p.nickname}</span>
                        <span className="text-slate-400 ml-2 font-mono-tabular">{p.playerCode} · Lv.{p.level}</span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await onSendFriendRequest(p);
                          setStatusNotice(`Friend request dikirim ke ${p.nickname}`);
                        }}
                        className="px-3 py-1 bg-sky-600 hover:bg-sky-500 text-white font-semibold flex items-center gap-1"
                      >
                        <UserPlus className="w-3.5 h-3.5" /> Add Friend
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h3 className="text-xs font-bold text-slate-300 mb-2">Live Online Server Players ({mergedOnline.length})</h3>
              {mergedOnline.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-900/60 border border-slate-800 p-3">
                  Belum ada pemain lain yang terhubung ke server WebSocket saat ini. Buka tab browser kedua atau bagikan Party ID {party.partyId} untuk bermain bersama.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {mergedOnline.map((p) => (
                    <div key={p.uid} className="flex items-center justify-between bg-slate-900 border border-slate-700 px-3.5 py-2 text-xs">
                      <div>
                        <span className="text-white font-semibold">{p.nickname}</span>
                        <span className="text-emerald-400 ml-2">· {p.status === 'in_match' ? 'In Match' : 'In Lobby'}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onInviteToParty(p.uid);
                          setStatusNotice(`Undangan party dikirim ke ${p.nickname}`);
                        }}
                        className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
                      >
                        Invite to Party
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-bold text-slate-300 mb-2">Friends List ({friendsList.length})</h3>
              {friendsList.length === 0 ? (
                <p className="text-xs text-slate-500">Gunakan pencarian di atas untuk menambahkan teman akun terdaftar.</p>
              ) : (
                <div className="space-y-1.5">
                  {friendsList.map((f) => (
                    <div key={f.uid} className="flex items-center justify-between bg-slate-900 border border-slate-700 px-3.5 py-2 text-xs">
                      <div>
                        <span className="text-white font-semibold">{f.nickname}</span>
                        <span className="text-slate-400 ml-2">{f.rankTier} · {f.status}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onInviteToParty(f.uid)}
                        className="px-3 py-1 bg-amber-500 text-slate-950 font-bold"
                      >
                        Invite
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Column 2: Party Room, Join by Code, Party Chat */}
        <div className="bg-slate-900/90 border border-slate-700 p-4 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-bold text-sm text-white">Party {party.partyId}</h3>
            <button type="button" onClick={onCreateParty} className="text-[11px] text-sky-400 hover:underline">
              New Party
            </button>
          </div>

          <div className="flex gap-1.5 mb-3">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Party Code (PTY-...)"
              className="flex-1 bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (joinCode.trim()) onJoinPartyCode(joinCode.trim());
              }}
              className="px-3 py-1.5 bg-sky-600 text-white text-xs font-semibold"
            >
              Join
            </button>
          </div>

          <div className="space-y-1.5 mb-4">
            {party.members.map((m) => (
              <div key={m.uid} className="flex items-center justify-between bg-slate-950 px-3 py-2 text-xs border border-slate-800">
                <span className="text-white font-medium">{m.nickname} {m.isLeader ? '(Leader)' : ''}</span>
                <div className="flex items-center gap-2">
                  <span className={m.ready ? 'text-emerald-400' : 'text-amber-400'}>
                    {m.ready ? 'Ready' : 'Waiting'}
                  </span>
                  {party.leaderUid === profile.uid && m.uid !== profile.uid && (
                    <button type="button" onClick={() => onKickMember(m.uid)} className="text-red-400">Kick</button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <h4 className="text-xs font-semibold text-slate-300 mb-1.5">Party Chat</h4>
          <div className="flex-1 overflow-y-auto ls-scroll bg-slate-950 border border-slate-800 p-2.5 space-y-1 text-xs mb-2">
            {partyChat.length === 0 ? (
              <p className="text-slate-500">Kirim pesan ke anggota party...</p>
            ) : (
              partyChat.map((msg) => (
                <div key={msg.id}>
                  <span className="text-amber-400 font-semibold">{msg.senderNickname}: </span>
                  <span className="text-slate-200">{msg.text}</span>
                </div>
              ))
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatText.trim()) return;
              onSendPartyChat(chatText);
              setChatText('');
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Ketik pesan..."
              className="flex-1 bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
            <button type="submit" aria-label="Send Party Message" className="px-3 py-1.5 bg-amber-500 text-slate-950">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

/* ---------------- PROFILE & PROGRESSION PANEL ---------------- */
export const ProfilePanel: React.FC<{
  profile: PlayerProfile;
  highlightSection?: 'overview' | 'achievements';
  onUpdateNickname: (nick: string) => void;
  onClaimAchievement: (achId: string) => void;
  onClose: () => void;
}> = ({ profile, highlightSection = 'overview', onUpdateNickname, onClaimAchievement, onClose }) => {
  const [nickInput, setNickInput] = useState(profile.nickname);
  const xpReq = xpRequiredForLevel(profile.level);

  return (
    <div className="fixed inset-0 z-30 bg-[#090e17]/95 flex flex-col p-5 md:p-7">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <button type="button" onClick={onClose} className="flex items-center gap-1.5 text-xs text-slate-200 border border-slate-700 px-3 py-1.5 hover:border-amber-400">
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
          <h2 className="font-display text-2xl font-bold text-white">Survivor Profile & Progression</h2>
        </div>
        <span className="font-mono-tabular text-xs text-amber-400">Player ID: {profile.playerCode}</span>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-5 min-h-0">
        {/* Stats + Nickname */}
        <div className="bg-slate-900/85 border border-slate-700 p-5 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (nickInput.trim().length >= 2) onUpdateNickname(nickInput.trim());
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              maxLength={24}
              value={nickInput}
              onChange={(e) => setNickInput(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
            />
            <button type="submit" className="px-3.5 py-2 bg-amber-500 text-slate-950 text-xs font-bold">
              Save
            </button>
          </form>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-white font-semibold">Level {profile.level} ({profile.rankTier})</span>
              <span className="font-mono-tabular text-amber-400">{profile.xp}/{xpReq} XP</span>
            </div>
            <div className="w-full h-2 bg-slate-800">
              <div className="h-full bg-amber-500" style={{ width: `${Math.min(100, (profile.xp / xpReq) * 100)}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="bg-slate-950 border border-slate-800 p-3">
              <span className="text-slate-400 block">Total Matches</span>
              <span className="font-mono-tabular text-lg font-bold text-white">{profile.totalMatches}</span>
            </div>
            <div className="bg-slate-950 border border-slate-800 p-3">
              <span className="text-slate-400 block">Total Wins</span>
              <span className="font-mono-tabular text-lg font-bold text-emerald-400">{profile.totalWins}</span>
            </div>
            <div className="bg-slate-950 border border-slate-800 p-3">
              <span className="text-slate-400 block">Eliminations</span>
              <span className="font-mono-tabular text-lg font-bold text-amber-400">{profile.totalEliminations}</span>
            </div>
            <div className="bg-slate-950 border border-slate-800 p-3">
              <span className="text-slate-400 block">Rank Points</span>
              <span className="font-mono-tabular text-lg font-bold text-sky-400">{profile.rankPoints}</span>
            </div>
          </div>
        </div>

        {/* Achievements */}
        <div
          className={`bg-slate-900/85 border p-5 flex flex-col min-h-0 ${
            highlightSection === 'achievements'
              ? 'border-amber-400 shadow-[0_0_24px_rgba(245,158,11,0.2)]'
              : 'border-slate-700'
          }`}
        >
          <h3 className="font-display font-bold text-base text-white mb-3 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" /> Achievements
          </h3>
          <div className="flex-1 overflow-y-auto ls-scroll space-y-2.5">
            {ACHIEVEMENTS.map((ach) => {
              const current = profile[ach.metric];
              const done = current >= ach.target;
              const claimed = profile.claimedAchievements.includes(ach.id);
              return (
                <div key={ach.id} className="bg-slate-950 border border-slate-800 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-white">
                    <span>{ach.title}</span>
                    <span className="font-mono-tabular text-amber-400">{Math.min(current, ach.target)}/{ach.target}</span>
                  </div>
                  <p className="text-slate-400 mt-1">{ach.description}</p>
                  <div className="flex items-center justify-between mt-2.5">
                    <span className="text-[11px] text-sky-300">+{ach.rewardCoins} Coins · +{ach.rewardDiamonds} Dia</span>
                    <button
                      type="button"
                      disabled={!done || claimed}
                      onClick={() => onClaimAchievement(ach.id)}
                      className={`px-3 py-1 font-semibold ${
                        claimed
                          ? 'bg-slate-800 text-slate-500'
                          : done
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {claimed ? 'Claimed' : done ? 'Claim' : 'Locked'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Match History */}
        <div className="bg-slate-900/85 border border-slate-700 p-5 flex flex-col min-h-0">
          <h3 className="font-display font-bold text-base text-white mb-3">Match History</h3>
          <div className="flex-1 overflow-y-auto ls-scroll space-y-2 text-xs">
            {profile.matchHistory.length === 0 ? (
              <p className="text-slate-400">Belum ada riwayat pertandingan.</p>
            ) : (
              profile.matchHistory.map((m) => (
                <div key={m.id} className="bg-slate-950 border border-slate-800 p-3">
                  <div className="flex justify-between font-semibold">
                    <span className={m.placement === 1 ? 'text-amber-400' : 'text-white'}>
                      #{m.placement}/{m.totalPlayers} · {m.mode} {m.teamSize ? `(${m.teamSize})` : ''}
                    </span>
                    <span className="font-mono-tabular text-emerald-400">+{m.xpEarned} XP</span>
                  </div>
                  <p className="text-slate-400 mt-1">
                    Kills: {m.eliminations} · Damage: {m.damageDealt} · {m.survivalSeconds}s
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- MAIL PANEL ---------------- */
export const MailPanel: React.FC<{
  mails: MailEntry[];
  onClaimMail: (mail: MailEntry) => void;
  onClose: () => void;
}> = ({ mails, onClaimMail, onClose }) => {
  return (
    <div className="fixed inset-y-0 right-0 z-30 w-full max-w-md bg-[#0d131f]/95 border-l border-slate-700 flex flex-col p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-display text-xl font-bold text-white">Tactical Mail</h2>
        <button type="button" onClick={onClose} className="flex items-center gap-1.5 text-xs text-slate-300 border border-slate-700 px-3 py-1.5">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
      </div>
      <div className="flex-1 overflow-y-auto ls-scroll space-y-3">
        {mails.length === 0 ? (
          <p className="text-xs text-slate-400">Kotak surat kosong.</p>
        ) : (
          mails.map((mail) => (
            <div key={mail.id} className="bg-slate-900 border border-slate-700 p-4 text-xs space-y-2">
              <h3 className="font-display font-bold text-sm text-white">{mail.title}</h3>
              <p className="text-slate-300">{mail.body}</p>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <div className="flex items-center gap-3 font-mono-tabular">
                  {mail.rewardCoins > 0 && <span className="text-amber-400 flex items-center gap-1"><Coins className="w-3.5 h-3.5" /> {mail.rewardCoins}</span>}
                  {mail.rewardDiamonds > 0 && <span className="text-sky-400 flex items-center gap-1"><Gem className="w-3.5 h-3.5" /> {mail.rewardDiamonds}</span>}
                </div>
                <button
                  type="button"
                  disabled={mail.claimed}
                  onClick={() => onClaimMail(mail)}
                  className={`px-3.5 py-1.5 font-semibold ${mail.claimed ? 'bg-slate-800 text-slate-500' : 'bg-amber-500 text-slate-950'}`}
                >
                  {mail.claimed ? 'Claimed' : 'Claim'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
