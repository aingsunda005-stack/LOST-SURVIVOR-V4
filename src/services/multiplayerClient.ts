import {
  CombatantSnapshot,
  FlightPath,
  GameMode,
  LeaderboardEntry,
  PartyInviteEntry,
  PartyState,
  PlayerProfile,
  TeamSize,
} from '../game/types';

export interface OnlinePlayerPresence {
  uid: string;
  nickname: string;
  level: number;
  characterId: string;
  status: 'online' | 'in_lobby' | 'in_match';
  pingMs: number;
}

export interface PartyChatMessage {
  id: string;
  senderUid: string;
  senderNickname: string;
  text: string;
  ts: number;
}

export interface WorldChatMessage {
  id: string;
  senderUid: string;
  senderNickname: string;
  rankTier?: string;
  text: string;
  ts: number;
}

export interface MatchAssignedPayload {
  matchId: string;
  mode: GameMode;
  teamSize: TeamSize;
  queueKey: string;
  seed: number;
  flightPath: FlightPath;
  partyId: string;
  combatants: CombatantSnapshot[];
}

export interface ValidatedMatchRewards {
  ok: boolean;
  validated: boolean;
  xpEarned: number;
  coinsEarned: number;
  rankDelta: number;
  seasonXpEarned: number;
}

export interface MultiplayerCallbacks {
  onConnectionChange?: (connected: boolean, pingMs: number) => void;
  onPartyState?: (party: PartyState) => void;
  onPresenceUpdate?: (players: OnlinePlayerPresence[]) => void;
  onPartyInvited?: (invite: PartyInviteEntry) => void;
  onPartyKicked?: (reason: string) => void;
  onPartyChat?: (msg: PartyChatMessage) => void;
  onWorldChatHistory?: (msgs: WorldChatMessage[]) => void;
  onWorldChat?: (msg: WorldChatMessage) => void;
  onMatchAssigned?: (payload: MatchAssignedPayload) => void;
  onRemoteCombatant?: (state: CombatantSnapshot) => void;
  onLootTaken?: (lootId: string, byUid: string) => void;
  onError?: (msg: string) => void;
}

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private lastPingSent = 0;
  private currentPingMs = 24;
  private profile: PlayerProfile | null = null;
  private callbacks: MultiplayerCallbacks = {};
  private disposed = false;

  public connect(profile: PlayerProfile, callbacks: MultiplayerCallbacks) {
    this.profile = profile;
    this.callbacks = callbacks;
    this.disposed = false;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send('auth:hello', {
        uid: profile.uid,
        playerCode: profile.playerCode,
        nickname: profile.nickname,
        level: profile.level,
        characterId: profile.equipped.characterId,
        rankPoints: profile.rankPoints,
        totalWins: profile.totalWins,
        totalEliminations: profile.totalEliminations,
        seasonNumber: profile.seasonNumber,
      });
      return;
    }
    this.openSocket();
  }

  public updateCallbacks(callbacks: MultiplayerCallbacks) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  public updateProfile(profile: PlayerProfile) {
    this.profile = profile;
    this.send('profile:sync', {
      nickname: profile.nickname,
      level: profile.level,
      characterId: profile.equipped.characterId,
      rankPoints: profile.rankPoints,
      totalWins: profile.totalWins,
      totalEliminations: profile.totalEliminations,
    });
  }

  private openSocket() {
    if (this.disposed || typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.callbacks.onConnectionChange?.(true, this.currentPingMs);
        if (this.profile) {
          this.send('auth:hello', {
            uid: this.profile.uid,
            playerCode: this.profile.playerCode,
            nickname: this.profile.nickname,
            level: this.profile.level,
            characterId: this.profile.equipped.characterId,
            rankPoints: this.profile.rankPoints,
            totalWins: this.profile.totalWins,
            totalEliminations: this.profile.totalEliminations,
            seasonNumber: this.profile.seasonNumber,
          });
        }
        this.startHeartbeat();
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          this.handleMessage(msg.type, msg.payload);
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        this.callbacks.onConnectionChange?.(false, this.currentPingMs);
        this.stopHeartbeat();
        if (!this.disposed) {
          this.reconnectTimer = window.setTimeout(() => this.openSocket(), 2000);
        }
      };

      ws.onerror = () => {
        this.callbacks.onConnectionChange?.(false, this.currentPingMs);
      };
    } catch {
      this.callbacks.onConnectionChange?.(false, this.currentPingMs);
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.pingTimer = window.setInterval(() => {
      this.lastPingSent = performance.now();
      this.send('ping', { ts: Date.now(), lastRtt: this.currentPingMs });
    }, 3000);
  }

  private stopHeartbeat() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private handleMessage(type: string, payload: any) {
    switch (type) {
      case 'auth:welcome':
        if (payload?.party) this.callbacks.onPartyState?.(payload.party);
        if (Array.isArray(payload?.worldChatHistory)) {
          this.callbacks.onWorldChatHistory?.(payload.worldChatHistory);
        }
        break;
      case 'pong':
        if (this.lastPingSent > 0) {
          this.currentPingMs = Math.max(8, Math.round(performance.now() - this.lastPingSent));
        }
        this.callbacks.onConnectionChange?.(true, this.currentPingMs);
        break;
      case 'party:state':
        this.callbacks.onPartyState?.(payload);
        break;
      case 'presence:update':
        this.callbacks.onPresenceUpdate?.(payload || []);
        break;
      case 'party:invited':
        this.callbacks.onPartyInvited?.(payload);
        break;
      case 'party:kicked':
        this.callbacks.onPartyKicked?.(payload?.reason || 'Removed from party');
        break;
      case 'party:chat_msg':
        this.callbacks.onPartyChat?.(payload);
        break;
      case 'world:chat_msg':
        this.callbacks.onWorldChat?.(payload);
        break;
      case 'match:assigned':
        this.callbacks.onMatchAssigned?.(payload);
        break;
      case 'match:remote_state':
        this.callbacks.onRemoteCombatant?.(payload);
        break;
      case 'match:loot_taken':
        this.callbacks.onLootTaken?.(payload.lootId, payload.byUid);
        break;
      case 'error':
        this.callbacks.onError?.(payload?.message || 'Server error');
        break;
    }
  }

  public send(type: string, payload: Record<string, unknown> = {}) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload }));
    }
  }

  public createParty() {
    this.send('party:create');
  }

  public joinParty(partyId: string) {
    this.send('party:join', { partyId });
  }

  public inviteToParty(toUid: string) {
    this.send('party:invite', { toUid });
  }

  public setReady(ready: boolean) {
    this.send('party:ready', { ready });
  }

  public setVoiceActive(active: boolean) {
    this.send('party:voice', { active });
  }

  public setPartyMode(mode?: GameMode, teamSize?: TeamSize) {
    this.send('party:mode', {
      ...(mode ? { mode } : {}),
      ...(teamSize ? { teamSize } : {}),
    });
  }

  public kickMember(targetUid: string) {
    this.send('party:kick', { targetUid });
  }

  public sendPartyChat(text: string) {
    this.send('party:chat', { text });
  }

  public sendWorldChat(text: string) {
    this.send('world:chat', { text });
  }

  public startMatchmaking(mode: GameMode, teamSize: TeamSize) {
    this.send('match:find', { mode, teamSize });
  }

  public cancelMatchmaking() {
    this.send('match:cancel');
  }

  public sendCombatState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    hp: number;
    armor: number;
    stance: string;
    weaponId: string;
    scopeId?: string;
    kills: number;
    shooting: boolean;
  }) {
    this.send('match:state', state);
  }

  public sendLootPickup(lootId: string) {
    this.send('match:loot_pickup', { lootId });
  }

  public leaveMatch() {
    this.send('match:leave');
  }

  public async validateMatchResult(params: {
    matchId: string;
    profile: PlayerProfile;
    mode: GameMode;
    teamSize: TeamSize;
    placement: number;
    totalPlayers: number;
    eliminations: number;
    damageDealt: number;
    survivalSeconds: number;
  }): Promise<ValidatedMatchRewards | null> {
    try {
      const resp = await fetch('/api/match/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchId: params.matchId,
          uid: params.profile.uid,
          playerCode: params.profile.playerCode,
          nickname: params.profile.nickname,
          level: params.profile.level,
          characterId: params.profile.equipped.characterId,
          seasonNumber: params.profile.seasonNumber,
          currentRankPoints: params.profile.rankPoints,
          mode: params.mode,
          teamSize: params.teamSize,
          placement: params.placement,
          totalPlayers: params.totalPlayers,
          eliminations: params.eliminations,
          damageDealt: params.damageDealt,
          survivalSeconds: params.survivalSeconds,
        }),
      });
      if (!resp.ok) return null;
      return (await resp.json()) as ValidatedMatchRewards;
    } catch {
      return null;
    }
  }

  public async fetchServerLeaderboard(): Promise<LeaderboardEntry[]> {
    try {
      const resp = await fetch('/api/leaderboard');
      if (!resp.ok) return [];
      const data = await resp.json();
      return (data.entries || []) as LeaderboardEntry[];
    } catch {
      return [];
    }
  }

  public getPingMs(): number {
    return this.currentPingMs;
  }

  public disconnect() {
    this.disposed = true;
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}

export const multiplayer = new MultiplayerClient();
