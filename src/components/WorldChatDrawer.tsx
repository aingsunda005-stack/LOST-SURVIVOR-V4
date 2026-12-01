import React, { useState } from 'react';
import { MessageSquare, Send, Users, X } from 'lucide-react';
import type { PartyChatMessage, WorldChatMessage } from '../services/multiplayerClient';

export const WorldChatDrawer: React.FC<{
  worldMessages: WorldChatMessage[];
  partyMessages: PartyChatMessage[];
  onSendWorld: (text: string) => void;
  onSendParty: (text: string) => void;
  onClose: () => void;
}> = ({ worldMessages, partyMessages, onSendWorld, onSendParty, onClose }) => {
  const [tab, setTab] = useState<'world' | 'party'>('world');
  const [input, setInput] = useState('');

  const quickPresets = [
    'Cari squad Bermuda Ranked!',
    'Ayo mabar Classic Sakura!',
    'Siap terjun ke Clock Tower',
    'GGWP semua!',
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    if (tab === 'world') {
      onSendWorld(trimmed);
    } else {
      onSendParty(trimmed);
    }
    setInput('');
  };

  return (
    <div className="fixed bottom-4 left-4 z-30 w-[calc(100vw-2rem)] max-w-md h-80 bg-[#110c21]/96 border border-pink-500/50 shadow-2xl flex flex-col">
      <div className="flex items-center justify-between px-3 py-2 border-b border-pink-500/30">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('world')}
            className={`px-3 py-1 text-xs font-bold flex items-center gap-1.5 ${
              tab === 'world'
                ? 'bg-pink-500 text-white'
                : 'bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> World Chat
          </button>
          <button
            type="button"
            onClick={() => setTab('party')}
            className={`px-3 py-1 text-xs font-bold flex items-center gap-1.5 ${
              tab === 'party'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Party Chat
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup Chat"
          className="text-slate-400 hover:text-white p-1"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto ls-scroll p-3 space-y-2 text-xs">
        {tab === 'world' ? (
          worldMessages.length === 0 ? (
            <p className="text-slate-400">Belum ada obrolan dunia. Mulai menyapa survivor lain!</p>
          ) : (
            worldMessages.map((m) => (
              <div key={m.id} className="leading-snug">
                <span className="text-[10px] text-pink-300 mr-1.5">[{m.rankTier || 'Survivor'}]</span>
                <span className="font-bold text-amber-300">{m.senderNickname}: </span>
                <span className="text-slate-100">{m.text}</span>
              </div>
            ))
          )
        ) : partyMessages.length === 0 ? (
          <p className="text-slate-400">Belum ada pesan party...</p>
        ) : (
          partyMessages.map((m) => (
            <div key={m.id} className="leading-snug">
              <span className="font-bold text-sky-300">{m.senderNickname}: </span>
              <span className="text-slate-100">{m.text}</span>
            </div>
          ))
        )}
      </div>

      <div className="px-3 pb-2 flex gap-1.5 overflow-x-auto">
        {quickPresets.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              if (tab === 'world') onSendWorld(preset);
              else onSendParty(preset);
            }}
            className="px-2 py-1 bg-slate-900 border border-slate-700 hover:border-pink-400 text-[10px] text-slate-200 whitespace-nowrap"
          >
            {preset}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="p-2.5 border-t border-slate-800 flex gap-2">
        <input
          type="text"
          maxLength={140}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={tab === 'world' ? 'Kirim pesan World Chat...' : 'Kirim pesan Party...'}
          className="flex-1 bg-slate-950 border border-slate-700 focus:border-pink-400 px-3 py-1.5 text-xs text-white outline-none"
        />
        <button
          type="submit"
          aria-label="Kirim Pesan"
          className="px-3.5 py-1.5 bg-gradient-to-r from-pink-500 to-amber-500 text-slate-950 font-bold text-xs flex items-center gap-1"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
