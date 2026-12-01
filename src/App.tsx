import React, { useEffect, useRef, useState } from 'react';
import { ArenaControlBridge, BattleArena3D } from './engine/BattleArena3D';
import { LobbyScene3D, LobbySlotProjection } from './engine/LobbyScene3D';
import {
  BootLoadingScreen,
  BootStartupStage,
  LobbyTransitionScreen,
  MatchLoadingScreen,
  ORIGINAL_LOGO_SRC,
} from './components/LoadingScreens';
import { LobbyHud } from './components/LobbyHud';
import { LoginScreen } from './components/LoginScreen';
import { LeaderboardPanel, SeasonPassPanel } from './components/SeasonPassAndLeaderboardPanels';
import { HudEditorModal, MatchmakingModal, MatchResultModal, PauseModal, SettingsPanel } from './components/SettingsAndModals';
import { CharacterPanel, ShopPanel, VaultPanel } from './components/ShopVaultPanels';
import { LuckyRoyalePanel } from './components/LuckyRoyalePanel';
import { CloudDownloadPanel } from './components/CloudDownloadPanel';
import { FriendsPanel, MailPanel, ProfilePanel } from './components/SocialAndProfilePanels';
import { PetPanel, WeaponsArmoryPanel } from './components/PetAndWeaponsPanels';
import { EventsMissionsPanel } from './components/EventsMissionsPanel';
import { WorldChatDrawer } from './components/WorldChatDrawer';
import { TouchHudOverlay } from './components/TouchHudOverlay';
import { ACHIEVEMENTS, LOADING_TIPS, MISSIONS_CATALOG } from './game/catalog';
import { computeAutoOptimizedSettings, detectDeviceCapabilities } from './game/performance';
import { applyMatchProgression, getTeamSizeMaxMembers, normalizeGameMode } from './game/rules';
import {
  CatalogItem,
  CombatantSnapshot,
  FlightPath,
  FriendEntry,
  FriendRequestEntry,
  GameMode,
  GameScreen,
  HudLayoutConfig,
  MailEntry,
  MatchHudSnapshot,
  PartyInviteEntry,
  PartyState,
  PlayerProfile,
  PlayerSettings,
  TeamSize,
} from './game/types';
import { audioSys } from './services/audioSystem';
import {
  auth,
  claimMailRewardDoc,
  hasPersistedSession,
  loadLocalGuestProfile,
  loadOrCreateFirestoreProfile,
  respondFriendRequestDoc,
  searchPlayersByCodeOrName,
  sendFriendRequestDoc,
  setPersistedSessionFlag,
  signInAsGuest,
  signInWithCustomOAuthPopup,
  signInWithFacebookAccount,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeAuth,
  subscribeIncomingFriendRequests,
  subscribePlayerMail,
  syncProfileToStorage,
  testFirestoreConnection,
  upgradeGuestWithProvider,
  verifyBackendAuthToken,
} from './services/firebaseClient';
import {
  multiplayer,
  OnlinePlayerPresence,
  PartyChatMessage,
  WorldChatMessage,
} from './services/multiplayerClient';
import { cloudDownloadManager } from './services/cloudDownloadManager';

function buildLocalFlightPath(seed: number): FlightPath {
  const angle = ((seed % 360) * Math.PI) / 180;
  const dist = 215;
  return {
    startX: Math.round(Math.cos(angle) * dist),
    startZ: Math.round(Math.sin(angle) * dist),
    endX: Math.round(-Math.cos(angle) * dist),
    endZ: Math.round(-Math.sin(angle) * dist),
    altitude: 96,
    durationSec: 22,
  };
}

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Popup login ditutup sebelum selesai. Silakan coba lagi.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Browser memblokir popup login. Izinkan popup untuk melanjutkan.';
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
    return 'Provider login ini belum diaktifkan di Firebase Console Authentication.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'Email sudah terdaftar dengan metode login lain. Gunakan provider asli kamu.';
  }
  if (err instanceof Error) return err.message;
  return 'Gagal menghubungkan ke layanan autentikasi.';
}

export default function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [screen, setScreen] = useState<GameScreen>(autostart ? 'lobby' : 'boot');
  const [bootStage, setBootStage] = useState<BootStartupStage>('black');
  const [bootProgress, setBootProgress] = useState(0);
  const [bootStatus, setBootStatus] = useState('Memulai LAST SURVIVOR...');
  const [bootOfflineNotice, setBootOfflineNotice] = useState('');
  const [bootRunId, setBootRunId] = useState(0);
  const [lobbyTransitionText, setLobbyTransitionText] = useState(
    'Mempersiapkan Main Lobby Season 1: Sakura Blossom...'
  );

  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const loginInProgressRef = useRef(false);

  const [matchLoadProgress, setMatchLoadProgress] = useState(0);
  const [matchLoadStage, setMatchLoadStage] = useState<'Connecting to Server' | 'Loading Map' | 'Preparing Players'>('Connecting to Server');
  const [matchTip, setMatchTip] = useState(LOADING_TIPS[0]);

  const [profile, setProfile] = useState<PlayerProfile>(() => {
    const initial = loadLocalGuestProfile();
    if (typeof window !== 'undefined') {
      try {
        if (!localStorage.getItem('last_survivor_perf_calibrated_v1')) {
          const caps = detectDeviceCapabilities();
          const calibratedSettings = computeAutoOptimizedSettings(initial.settings, caps);
          localStorage.setItem('last_survivor_perf_calibrated_v1', '1');
          const updated = { ...initial, settings: calibratedSettings };
          syncProfileToStorage(updated, 'in_lobby').catch(() => undefined);
          return updated;
        }
      } catch {
        // ignore storage errors in restricted environments
      }
    }
    return initial;
  });
  const [mode, setMode] = useState<GameMode>('Classic');
  const [teamSize, setTeamSize] = useState<TeamSize>('Squad');
  const [matchSeed, setMatchSeed] = useState(101);
  const [activeMatchId, setActiveMatchId] = useState('local_match');
  const [flightPath, setFlightPath] = useState<FlightPath | null>(() => buildLocalFlightPath(101));
  const [matchmakingSec, setMatchmakingSec] = useState(0);

  const [connected, setConnected] = useState(false);
  const [pingMs, setPingMs] = useState(24);
  const [party, setParty] = useState<PartyState>(() => ({
    partyId: 'PTY-SOLO',
    leaderUid: profile.uid,
    mode: 'Classic',
    teamSize: 'Squad',
    status: 'open',
    members: [
      {
        uid: profile.uid,
        nickname: profile.nickname,
        level: profile.level,
        characterId: profile.equipped.characterId,
        ready: true,
        isLeader: true,
      },
    ],
  }));

  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerPresence[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestEntry[]>([]);
  const [friendsList, setFriendsList] = useState<FriendEntry[]>([]);
  const [mails, setMails] = useState<MailEntry[]>([
    {
      id: 'local_welcome',
      title: 'Welcome to Last Survivor — Season 1',
      body: 'Selamat datang di Bermuda! Klaim suplai awal gratis untuk Classic, Ranked, dan Season Pass Sakura.',
      rewardCoins: 500,
      rewardDiamonds: 30,
      claimed: false,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [partyChat, setPartyChat] = useState<PartyChatMessage[]>([]);
  const [worldChat, setWorldChat] = useState<WorldChatMessage[]>([
    {
      id: 'local_sakura_1',
      senderUid: 'system_sakura',
      senderNickname: 'Sakura HQ',
      rankTier: 'Master',
      text: 'Season 1: Sakura Blossom aktif! Bentuk squad dan terjun ke Pulau Bermuda.',
      ts: Date.now(),
    },
  ]);
  const [worldChatOpen, setWorldChatOpen] = useState(false);
  const [eventsTab, setEventsTab] = useState<'events' | 'missions'>('events');
  const [profileFocus, setProfileFocus] = useState<'overview' | 'achievements'>('overview');
  const [currencyModal, setCurrencyModal] = useState<'coins' | 'diamonds' | null>(null);
  const [slotProjections, setSlotProjections] = useState<LobbySlotProjection[]>([]);
  const [incomingInvite, setIncomingInvite] = useState<PartyInviteEntry | null>(null);
  const [charPulse, setCharPulse] = useState(0);
  const [emotePulse, setEmotePulse] = useState(0);
  const [resetCamPulse, setResetCamPulse] = useState(0);
  const [muted, setMuted] = useState(false);
  const [matchVoiceActive, setMatchVoiceActive] = useState(false);
  const [hudEditorOpen, setHudEditorOpen] = useState(false);

  const [hudSnapshot, setHudSnapshot] = useState<MatchHudSnapshot | null>(null);
  const [matchResult, setMatchResult] = useState<{
    won: boolean;
    placement: number;
    totalPlayers: number;
    eliminations: number;
    damageDealt: number;
    survivalSeconds: number;
    xpEarned: number;
    coinsEarned: number;
    rankDelta: number;
  } | null>(null);

  const controlBridgeRef = useRef<ArenaControlBridge>({
    moveX: 0,
    moveY: 0,
    aimDeltaX: 0,
    aimDeltaY: 0,
    firing: false,
    aiming: false,
    sprintHeld: false,
    jumpRequested: false,
    jumpFromPlaneRequested: false,
    deployParachuteRequested: false,
    crouchRequested: false,
    proneRequested: false,
    reloadRequested: false,
    interactRequested: false,
    switchSlotRequested: null,
    attachScopeRequested: null,
    detachScopeRequested: false,
    useMedkitRequested: false,
    useBandageRequested: false,
    throwGrenadeRequested: false,
    quickMeleeRequested: false,
    mapMarker: null,
  });
  const remoteCombatantsRef = useRef<Map<string, CombatantSnapshot>>(new Map());
  const takenLootIdsRef = useRef<Set<string>>(new Set());
  const matchAssignedRef = useRef(false);

  // Mirror screen state to body dataset
  useEffect(() => {
    const mapped =
      screen === 'playing'
        ? 'playing'
        : screen === 'paused'
        ? 'paused'
        : screen === 'gameover'
        ? 'gameover'
        : screen === 'boot' || screen === 'match_loading' || screen === 'entering_lobby'
        ? 'loading'
        : 'title';
    document.body.dataset.state = mapped;
  }, [screen]);

  const enterMainLobbyWithProfile = async (
    loadedProfile: PlayerProfile,
    statusText = 'Memeriksa resource & menyiapkan Main Lobby...'
  ) => {
    setProfile(loadedProfile);
    audioSys.updateSettings(loadedProfile.settings);
    setPersistedSessionFlag(true);
    setLobbyTransitionText(statusText);
    setScreen('entering_lobby');
    await Promise.all([
      cloudDownloadManager.fetchManifest().catch(() => null),
      new Promise((r) => setTimeout(r, 680)),
    ]);
    setScreen('lobby');
  };

  // Real 5-Stage APK Startup Sequence (Black Screen -> Original Logo -> Real Loading -> Auth / Session)
  useEffect(() => {
    if (autostart) return;
    let cancelled = false;

    const preloadAsset = (src: string) =>
      new Promise<void>((resolve) => {
        if (typeof Image === 'undefined') {
          resolve();
          return;
        }
        const img = new Image();
        const done = () => resolve();
        img.onload = done;
        img.onerror = done;
        img.src = src;
        window.setTimeout(done, 450);
      });

    const runBoot = async () => {
      setBootOfflineNotice('');
      // Pre-warm original logo immediately while Stage 1 black fade runs
      const logoReady = preloadAsset(ORIGINAL_LOGO_SRC);

      if (bootRunId === 0) {
        // STAGE 1: Initial Black Screen (#050505, 1.1s fade-in)
        setBootStage('black');
        setBootProgress(0);
        await Promise.all([logoReady, new Promise((r) => setTimeout(r, 1100))]);
        if (cancelled) return;

        // STAGE 2: Original LS Game Logo Animation (fade-in -> glow -> hold -> fade-out)
        setBootStage('logo');
        await new Promise((r) => setTimeout(r, 2800));
        if (cancelled) return;
      }

      // STAGE 3: Real Non-Blocking Loading Progress
      setBootStage('loading');
      setBootProgress(12);
      setBootStatus('Memulai LAST SURVIVOR...');
      await new Promise((r) => setTimeout(r, 90));
      if (cancelled) return;

      setBootProgress(30);
      setBootStatus('Memuat konfigurasi...');
      audioSys.updateSettings(profile.settings);
      await new Promise((r) => setTimeout(r, 110));
      if (cancelled) return;

      setBootProgress(50);
      setBootStatus('Memeriksa resource...');
      await Promise.race([
        cloudDownloadManager.fetchManifest().catch(() => null),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
      if (cancelled) return;

      setBootProgress(70);
      setBootStatus('Memuat data karakter...');
      await preloadAsset('/src/assets/images/bg_match_map_1796138126903.jpg');
      if (cancelled) return;

      setBootProgress(86);
      setBootStatus('Memeriksa koneksi...');
      const healthOk = await fetch('/api/health', { cache: 'no-store' })
        .then((r) => r.ok)
        .catch(() => false);
      if (cancelled) return;

      const isBrowserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (!healthOk && isBrowserOffline) {
        setBootStatus('Koneksi internet tidak tersedia');
        setBootOfflineNotice(
          'Perangkat sedang offline dan server belum dapat dijangkau. Coba hubungkan internet lagi atau lanjutkan ke mode Guest (Offline).'
        );
        return;
      }

      await Promise.race([
        testFirestoreConnection().catch(() => false),
        new Promise((r) => setTimeout(r, 900)),
      ]);
      if (cancelled) return;

      setBootProgress(96);
      setBootStatus('Menyiapkan sistem akun...');
      await auth.authStateReady();
      if (cancelled) return;

      setBootProgress(100);

      if (auth.currentUser) {
        const tokenCheck = await verifyBackendAuthToken(auth.currentUser);
        if (cancelled) return;
        if (!tokenCheck.ok) {
          setAuthError(tokenCheck.error || 'Sesi akun kedaluwarsa. Silakan masuk kembali.');
          setScreen('login');
          return;
        }
        const loaded = await loadOrCreateFirestoreProfile(auth.currentUser);
        if (cancelled) return;
        await enterMainLobbyWithProfile(loaded, 'Memulihkan sesi akun & memasuki Main Lobby...');
        return;
      }

      if (hasPersistedSession()) {
        const savedGuest = loadLocalGuestProfile();
        await enterMainLobbyWithProfile(
          savedGuest,
          'Memulihkan sesi tersimpan & memasuki Main Lobby...'
        );
        return;
      }

      setBootStatus('Siap memilih metode akun');
      await new Promise((r) => setTimeout(r, 180));
      if (!cancelled) {
        setScreen('login');
      }
    };

    void runBoot();
    return () => {
      cancelled = true;
    };
  }, [autostart, bootRunId]);

  // Firebase Auth & Real-time Subscriptions
  useEffect(() => {
    let unsubReq: (() => void) | null = null;
    let unsubMail: (() => void) | null = null;

    const unsubAuth = subscribeAuth(async (user) => {
      unsubReq?.();
      unsubMail?.();
      if (user) {
        try {
          const loaded = await loadOrCreateFirestoreProfile(user);
          setProfile(loaded);
          audioSys.updateSettings(loaded.settings);
          unsubReq = subscribeIncomingFriendRequests(user.uid, setFriendRequests);
          unsubMail = subscribePlayerMail(user.uid, setMails);
          if (!loginInProgressRef.current) {
            setScreen((prev) => (prev === 'login' ? 'lobby' : prev));
          }
        } catch (err) {
          console.error('Auth profile load error:', err);
        }
      }
    });

    return () => {
      unsubAuth();
      unsubReq?.();
      unsubMail?.();
    };
  }, []);

  // WebSocket Multiplayer Connection
  useEffect(() => {
    multiplayer.connect(profile, {
      onConnectionChange: (isConn, pMs) => {
        setConnected(isConn);
        setPingMs(pMs);
      },
      onPartyState: (nextParty) => {
        setParty(nextParty);
        setMode(normalizeGameMode(nextParty.mode));
        if (nextParty.teamSize) {
          setTeamSize(nextParty.teamSize);
        }
      },
      onPresenceUpdate: (list) => {
        setOnlinePlayers(list);
      },
      onPartyInvited: (inv) => {
        setIncomingInvite(inv);
      },
      onPartyChat: (msg) => {
        setPartyChat((prev) => [...prev.slice(-30), msg]);
      },
      onWorldChatHistory: (msgs) => {
        if (msgs.length > 0) setWorldChat(msgs.slice(-30));
      },
      onWorldChat: (msg) => {
        setWorldChat((prev) => [...prev.slice(-30), msg]);
      },
      onMatchAssigned: (payload) => {
        matchAssignedRef.current = true;
        remoteCombatantsRef.current.clear();
        takenLootIdsRef.current.clear();
        payload.combatants.forEach((c) => {
          const cid = c.uid ?? c.id;
          if (cid && cid !== profile.uid) {
            remoteCombatantsRef.current.set(cid, { ...c, id: cid });
          }
        });
        setActiveMatchId(payload.matchId);
        setMode(normalizeGameMode(payload.mode));
        setTeamSize(payload.teamSize);
        setMatchSeed(payload.seed);
        setFlightPath(payload.flightPath || buildLocalFlightPath(payload.seed));
        beginMatchLoadingSequence();
      },
      onRemoteCombatant: (snap) => {
        const cid = snap.uid ?? snap.id;
        if (cid) {
          remoteCombatantsRef.current.set(cid, { ...snap, id: cid });
        }
      },
      onLootTaken: (lootId) => {
        takenLootIdsRef.current.add(lootId);
      },
    });
    return () => multiplayer.disconnect();
  }, [profile.uid]);

  // Keep server synced when profile changes
  useEffect(() => {
    multiplayer.updateProfile(profile);
    audioSys.updateSettings(profile.settings);
  }, [profile]);

  // Lobby & Match Music + Cloud Manifest Sync
  useEffect(() => {
    if (screen === 'playing') {
      audioSys.startMusic('match');
    } else if (screen === 'lobby') {
      audioSys.startMusic('lobby');
      void cloudDownloadManager.fetchManifest();
      cloudDownloadManager.triggerAutoDownloadOnLobby();
    } else if (screen === 'paused' || screen === 'gameover' || screen === 'login') {
      audioSys.stopMusic();
    }
  }, [screen]);

  // Escape / P key pause toggle inside match
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (screen === 'playing' && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) {
        document.exitPointerLock?.();
        setScreen('paused');
      } else if (screen === 'paused' && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) {
        setScreen('playing');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  // Matchmaking separate queue timer
  useEffect(() => {
    if (screen !== 'matchmaking') return;
    matchAssignedRef.current = false;
    setMatchmakingSec(0);
    const interval = window.setInterval(() => {
      setMatchmakingSec((s) => s + 1);
    }, 1000);

    const assignTimer = window.setTimeout(() => {
      if (connected) {
        multiplayer.startMatchmaking(mode, teamSize);
      } else {
        const seed = Math.floor(Math.random() * 100000);
        remoteCombatantsRef.current.clear();
        takenLootIdsRef.current.clear();
        setActiveMatchId(`local_${Date.now()}`);
        setMatchSeed(seed);
        setFlightPath(buildLocalFlightPath(seed));
        beginMatchLoadingSequence();
      }
    }, 950);

    // Safety fallback if WS drops mid-queue
    const fallbackTimer = window.setTimeout(() => {
      if (!matchAssignedRef.current) {
        const seed = Math.floor(Math.random() * 100000);
        remoteCombatantsRef.current.clear();
        takenLootIdsRef.current.clear();
        setActiveMatchId(`local_${Date.now()}`);
        setMatchSeed(seed);
        setFlightPath(buildLocalFlightPath(seed));
        beginMatchLoadingSequence();
      }
    }, 3500);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(assignTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [screen, mode, teamSize, connected]);

  const beginMatchLoadingSequence = () => {
    setMatchTip(LOADING_TIPS[Math.floor(Math.random() * LOADING_TIPS.length)]);
    setScreen('match_loading');
    setMatchLoadStage('Connecting to Server');
    setMatchLoadProgress(18);

    window.setTimeout(() => {
      setMatchLoadStage('Loading Map');
      setMatchLoadProgress(56);
    }, 420);

    window.setTimeout(() => {
      setMatchLoadStage('Preparing Players');
      setMatchLoadProgress(88);
    }, 900);

    window.setTimeout(() => {
      setMatchLoadProgress(100);
      setMatchResult(null);
      setScreen('playing');
    }, 1280);
  };

  const commitProfile = (next: PlayerProfile, status: 'in_lobby' | 'in_match' = 'in_lobby') => {
    setProfile(next);
    syncProfileToStorage(next, status).catch(console.error);
  };

  const handleLoginGuest = async () => {
    setAuthError('');
    audioSys.unlock();
    loginInProgressRef.current = true;
    try {
      const res = await signInAsGuest();
      if (res.user) {
        const tokenCheck = await verifyBackendAuthToken(res.user);
        if (!tokenCheck.ok) {
          setAuthError(tokenCheck.error || 'Validasi sesi Guest gagal.');
          return;
        }
        const loaded = await loadOrCreateFirestoreProfile(res.user);
        await enterMainLobbyWithProfile(loaded, 'Membuat akun Guest & memeriksa resource...');
      } else if (res.localFallbackProfile) {
        if (res.notice) setAuthNotice(res.notice);
        await enterMainLobbyWithProfile(
          res.localFallbackProfile,
          'Menyiapkan profil Guest lokal & memeriksa resource...'
        );
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      loginInProgressRef.current = false;
    }
  };

  const handleLoginGoogle = async () => {
    setAuthError('');
    audioSys.unlock();
    loginInProgressRef.current = true;
    try {
      const user = await signInWithGoogleAccount();
      if (user) {
        const tokenCheck = await verifyBackendAuthToken(user);
        if (!tokenCheck.ok) {
          setAuthError(tokenCheck.error || 'Token Google tidak valid.');
          return;
        }
        const loaded = await loadOrCreateFirestoreProfile(user);
        setAuthNotice(`Login Google berhasil: ${loaded.nickname}`);
        await enterMainLobbyWithProfile(loaded, 'Memverifikasi akun Google & memuat Main Lobby...');
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      loginInProgressRef.current = false;
    }
  };

  const handleLoginFacebook = async () => {
    setAuthError('');
    audioSys.unlock();
    loginInProgressRef.current = true;
    try {
      const user = await signInWithFacebookAccount();
      if (user) {
        const tokenCheck = await verifyBackendAuthToken(user);
        if (!tokenCheck.ok) {
          setAuthError(tokenCheck.error || 'Token Facebook tidak valid.');
          return;
        }
        const loaded = await loadOrCreateFirestoreProfile(user);
        setAuthNotice(`Login Facebook berhasil: ${loaded.nickname}`);
        await enterMainLobbyWithProfile(loaded, 'Memverifikasi akun Facebook & memuat Main Lobby...');
      }
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      loginInProgressRef.current = false;
    }
  };

  const handleLoginVk = async () => {
    setAuthError('');
    audioSys.unlock();
    loginInProgressRef.current = true;
    try {
      const loaded = await signInWithCustomOAuthPopup('vk');
      setAuthNotice(`Login VK berhasil: ${loaded.nickname}`);
      await enterMainLobbyWithProfile(loaded, 'Memverifikasi akun VK & memuat Main Lobby...');
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      loginInProgressRef.current = false;
    }
  };

  const handleLoginX = async () => {
    setAuthError('');
    audioSys.unlock();
    loginInProgressRef.current = true;
    try {
      const loaded = await signInWithCustomOAuthPopup('x');
      setAuthNotice(`Login X berhasil: ${loaded.nickname}`);
      await enterMainLobbyWithProfile(loaded, 'Memverifikasi akun X & memuat Main Lobby...');
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      loginInProgressRef.current = false;
    }
  };

  const handleUpgradeProvider = async (provider: 'google' | 'facebook') => {
    setAuthError('');
    try {
      const res = await upgradeGuestWithProvider(provider);
      if (res.user) {
        const tokenCheck = await verifyBackendAuthToken(res.user);
        if (!tokenCheck.ok) {
          setAuthNotice(tokenCheck.error || 'Verifikasi token provider gagal.');
          return;
        }
        const loaded = await loadOrCreateFirestoreProfile(res.user);
        setProfile(loaded);
        setPersistedSessionFlag(true);
        setAuthNotice(
          res.linked
            ? `Akun Guest berhasil di-upgrade ke ${provider === 'google' ? 'Google' : 'Facebook'}!`
            : `Berhasil masuk dengan akun ${provider === 'google' ? 'Google' : 'Facebook'}.`
        );
      }
    } catch (err) {
      setAuthNotice(formatAuthError(err));
    }
  };

  const handleLogout = async () => {
    setPersistedSessionFlag(false);
    try {
      await signOutAccount();
    } catch (err) {
      console.error('Sign out error:', err);
    }
    multiplayer.disconnect();
    const guest = loadLocalGuestProfile();
    setProfile(guest);
    setAuthNotice('');
    setAuthError('');
    setScreen('login');
  };

  const handleEquipCatalogItem = (item: CatalogItem) => {
    const eq = { ...profile.equipped };
    if (item.slot === 'character' && item.characterId) eq.characterId = item.characterId;
    if (item.slot === 'top') eq.topId = item.id;
    if (item.slot === 'pants') eq.pantsId = item.id;
    if (item.slot === 'shoes') eq.shoesId = item.id;
    if (item.slot === 'hat') eq.hatId = item.id;
    if (item.slot === 'weaponSkin') eq.weaponSkinId = item.id;
    if (item.slot === 'emote') eq.emoteId = item.id;
    if (item.slot === 'backpack') eq.backpackId = item.id;
    if (item.slot === 'parachute') eq.parachuteId = item.id;
    if (item.slot === 'vehicle') eq.vehicleId = item.id;
    if (item.slot === 'pet') eq.petId = item.id;
    setCharPulse((p) => p + 1);
    commitProfile({ ...profile, equipped: eq });
  };

  const triggerEmotePreview = () => {
    audioSys.unlock();
    audioSys.playUiClick(1.22);
    setEmotePulse((p) => p + 1);
  };

  const handleValidateAndStartMatch = () => {
    audioSys.unlock();
    const effectiveTeamSize: TeamSize = mode === 'Training Ground' ? 'Solo' : teamSize;
    const maxCap = mode === 'Training Ground' ? 4 : getTeamSizeMaxMembers(effectiveTeamSize);

    if (party.members.length > 1 && party.leaderUid !== profile.uid) {
      setAuthNotice('Hanya pemimpin party yang bisa menekan tombol MULAI.');
      return;
    }
    if (party.members.length > maxCap) {
      setAuthNotice(`Party berisi ${party.members.length} pemain; batas ${effectiveTeamSize} adalah ${maxCap}.`);
      return;
    }
    const unready = party.members.find((m) => !m.isLeader && !m.ready);
    if (unready) {
      setAuthNotice(`Menunggu ${unready.nickname} menekan tombol SIAP sebelum masuk matchmaking.`);
      return;
    }

    audioSys.playUiClick(1.25);
    setWorldChatOpen(false);
    setScreen('matchmaking');
  };

  const handleMatchEnd = async (res: {
    won: boolean;
    placement: number;
    totalPlayers: number;
    eliminations: number;
    damageDealt: number;
    survivalSeconds: number;
  }) => {
    document.exitPointerLock?.();
    const effectiveTeamSize: TeamSize = mode === 'Training Ground' ? 'Solo' : teamSize;
    const validated = await multiplayer.validateMatchResult({
      matchId: activeMatchId,
      profile,
      mode,
      teamSize: effectiveTeamSize,
      ...res,
    });

    const prog = applyMatchProgression(
      profile,
      { ...res, mode, teamSize: effectiveTeamSize },
      validated || undefined
    );
    const entry = {
      id: `m_${Date.now()}`,
      mode,
      teamSize: effectiveTeamSize,
      ...res,
      xpEarned: prog.xpEarned,
      coinsEarned: prog.coinsEarned,
      rankDelta: prog.rankDelta,
      validatedByServer: Boolean(validated?.validated),
      timestamp: new Date().toISOString(),
    };
    const nextProfile: PlayerProfile = {
      ...prog.updated,
      matchHistory: [entry, ...prog.updated.matchHistory].slice(0, 30),
    };
    commitProfile(nextProfile, 'in_lobby');
    multiplayer.leaveMatch();
    setMatchResult({
      ...res,
      xpEarned: prog.xpEarned,
      coinsEarned: prog.coinsEarned,
      rankDelta: prog.rankDelta,
    });
    setScreen('gameover');
  };

  const isInLobbyFamily =
    screen === 'lobby' ||
    screen === 'character' ||
    screen === 'shop' ||
    screen === 'vault' ||
    screen === 'pet' ||
    screen === 'weapons' ||
    screen === 'events' ||
    screen === 'lucky_royale' ||
    screen === 'cloud_download' ||
    screen === 'season_pass' ||
    screen === 'leaderboard' ||
    screen === 'friends' ||
    screen === 'profile' ||
    screen === 'mail' ||
    screen === 'settings' ||
    screen === 'matchmaking';

  const isInBattleFamily = screen === 'playing' || screen === 'paused' || screen === 'gameover';

  const claimableMissionsCount = MISSIONS_CATALOG.filter((m) => {
    if (profile.claimedAchievements.includes(m.id)) return false;
    const val =
      m.metric === 'ownedCount' ? profile.ownedItems.length : profile[m.metric];
    return val >= m.target;
  }).length;

  const claimableAchievementsCount = ACHIEVEMENTS.filter(
    (a) => !profile.claimedAchievements.includes(a.id) && profile[a.metric] >= a.target
  ).length;

  return (
    <div className="relative w-full h-full bg-[#050505] overflow-hidden">
      {/* 1. Boot Startup & Real Loading Screen (Stages 1-3) */}
      {screen === 'boot' && (
        <BootLoadingScreen
          stage={bootStage}
          progress={bootProgress}
          statusLabel={bootStatus}
          offlineNotice={bootOfflineNotice}
          onRetryConnection={() => setBootRunId((id) => id + 1)}
          onContinueOfflineGuest={() => {
            void handleLoginGuest();
          }}
        />
      )}

      {/* 1b. Landscape Account Selection Screen (Stage 4) */}
      {screen === 'login' && (
        <LoginScreen
          onLoginGuest={handleLoginGuest}
          onLoginGoogle={handleLoginGoogle}
          onLoginFacebook={handleLoginFacebook}
          onLoginVk={handleLoginVk}
          onLoginX={handleLoginX}
          authError={authError}
          initialLanguage={profile.settings.language}
          onLanguageChange={(language) => {
            setProfile((prev) => ({
              ...prev,
              settings: { ...prev.settings, language },
            }));
          }}
          offlineNotice={
            typeof navigator !== 'undefined' && navigator.onLine === false
              ? 'Mode offline terdeteksi. Gunakan Guest untuk bermain offline.'
              : ''
          }
        />
      )}

      {/* 1c. Entering Main Lobby Transition (Stage 5) */}
      {screen === 'entering_lobby' && (
        <LobbyTransitionScreen profile={profile} statusText={lobbyTransitionText} />
      )}

      {/* 2. Match Loading Screen B */}
      {screen === 'match_loading' && (
        <MatchLoadingScreen
          progress={matchLoadProgress}
          stageLabel={matchLoadStage}
          tip={matchTip}
          mode={mode}
          teamSize={mode === 'Training Ground' ? 'Solo' : teamSize}
        />
      )}

      {/* 3. Persistent 3D Sakura Lobby Stage */}
      {isInLobbyFamily && screen !== 'lucky_royale' && screen !== 'cloud_download' && (
        <LobbyScene3D
          equipped={profile.equipped}
          partyMembers={party.members}
          localUid={profile.uid}
          settings={profile.settings}
          previewWeaponId={profile.equipped.lobbyWeaponId || 'sakura_katana'}
          triggerActionPulse={charPulse}
          emotePulse={emotePulse}
          resetCameraPulse={resetCamPulse}
          onCharacterTap={() => audioSys.playUiClick(1.1)}
          onSlotProjections={setSlotProjections}
        />
      )}

      {/* Auth / Upgrade Notice Toast */}
      {authNotice && isInLobbyFamily && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 bg-[#150d26] border border-pink-400 px-4 py-2 text-xs text-pink-100 flex items-center gap-3 shadow-lg">
          <span>{authNotice}</span>
          <button
            type="button"
            onClick={() => setAuthNotice('')}
            className="text-slate-400 hover:text-white font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* 4. Main Lobby HUD */}
      {screen === 'lobby' && (
        <LobbyHud
          profile={profile}
          party={party}
          mode={mode}
          teamSize={teamSize}
          pingMs={pingMs}
          connected={connected}
          unreadMailCount={mails.filter((m) => !m.claimed).length}
          pendingInvitesCount={friendRequests.length}
          claimableMissionsCount={claimableMissionsCount}
          claimableAchievementsCount={claimableAchievementsCount}
          incomingPartyInvite={incomingInvite}
          slotProjections={slotProjections}
          latestWorldMessage={worldChat[worldChat.length - 1] || null}
          onNavigate={(s) => {
            audioSys.unlock();
            audioSys.playUiClick();
            setWorldChatOpen(false);
            if (s === 'profile') setProfileFocus('overview');
            setScreen(s);
          }}
          onOpenEventsTab={(tab) => {
            audioSys.unlock();
            audioSys.playUiClick();
            setWorldChatOpen(false);
            setEventsTab(tab);
            setScreen('events');
          }}
          onOpenAchievements={() => {
            audioSys.unlock();
            audioSys.playUiClick();
            setWorldChatOpen(false);
            setProfileFocus('achievements');
            setScreen('profile');
          }}
          onOpenWorldChat={() => {
            audioSys.unlock();
            audioSys.playUiClick();
            setWorldChatOpen((o) => !o);
          }}
          onOpenCurrencyInfo={(curr) => {
            audioSys.unlock();
            audioSys.playUiClick();
            setCurrencyModal(curr);
          }}
          onTriggerEmote={triggerEmotePreview}
          onResetCamera={() => {
            audioSys.playUiClick();
            setResetCamPulse((p) => p + 1);
          }}
          onChangeMode={(m) => {
            audioSys.playUiClick();
            setMode(m);
            setParty((prev) => ({ ...prev, mode: m }));
            multiplayer.setPartyMode(m, undefined);
          }}
          onChangeTeamSize={(ts) => {
            audioSys.playUiClick();
            const cap = getTeamSizeMaxMembers(ts);
            if (party.members.length > cap) {
              setAuthNotice(`Party memiliki ${party.members.length} pemain; maksimum ${ts} adalah ${cap}.`);
              return;
            }
            setTeamSize(ts);
            setParty((prev) => ({ ...prev, teamSize: ts }));
            multiplayer.setPartyMode(undefined, ts);
          }}
          onChangeBotDifficulty={(botDifficulty) => {
            audioSys.playUiClick(1.05);
            commitProfile({
              ...profile,
              settings: { ...profile.settings, botDifficulty },
            });
          }}
          onStartMatch={handleValidateAndStartMatch}
          onToggleReady={() => {
            const me = party.members.find((m) => m.uid === profile.uid);
            multiplayer.setReady(!(me?.ready ?? false));
          }}
          onToggleVoice={() => {
            const me = party.members.find((m) => m.uid === profile.uid);
            multiplayer.setVoiceActive(!(me?.voiceActive ?? false));
          }}
          onKickMember={(uid) => multiplayer.kickMember(uid)}
          onAcceptPartyInvite={(inv) => {
            multiplayer.joinParty(inv.partyId);
            setIncomingInvite(null);
          }}
          onRejectPartyInvite={() => setIncomingInvite(null)}
          onLinkGoogle={() => handleUpgradeProvider('google')}
          onLinkFacebook={() => handleUpgradeProvider('facebook')}
        />
      )}

      {/* World Chat Slide-Over Drawer */}
      {screen === 'lobby' && worldChatOpen && (
        <WorldChatDrawer
          worldMessages={worldChat}
          partyMessages={partyChat}
          onSendWorld={(text) => {
            if (connected) {
              multiplayer.sendWorldChat(text);
            } else {
              setWorldChat((prev) => [
                ...prev.slice(-30),
                {
                  id: `local_w_${Date.now()}`,
                  senderUid: profile.uid,
                  senderNickname: profile.nickname,
                  rankTier: profile.rankTier,
                  text,
                  ts: Date.now(),
                },
              ]);
            }
          }}
          onSendParty={(text) => multiplayer.sendPartyChat(text)}
          onClose={() => setWorldChatOpen(false)}
        />
      )}

      {/* Currency Supply Info Modal (opened by + button next to Gold/Diamond) */}
      {screen === 'lobby' && currencyModal && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#130d24] border border-pink-500/60 max-w-sm w-full p-5 space-y-4">
            <h3 className="font-display text-lg font-bold text-white">
              {currencyModal === 'coins' ? 'Tambah Gold Coins' : 'Tambah Diamonds'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {currencyModal === 'coins'
                ? 'Dapatkan Gold Coins secara langsung dengan menyelesaikan Misi Harian Sakura, bermain Classic/Ranked di Bermuda, atau klaim Mail & Achievements.'
                : 'Dapatkan Diamonds gratis dari hadiah Season 1 Pass, klaim Misi Sakura, Achievements, atau kotak suplai Mail.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setCurrencyModal(null);
                  setEventsTab('missions');
                  setScreen('events');
                }}
                className="flex-1 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Buka Missions
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrencyModal(null);
                  setScreen('season_pass');
                }}
                className="flex-1 py-2 bg-pink-500 hover:bg-pink-400 text-white text-xs font-bold"
              >
                Season Pass
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCurrencyModal(null)}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-semibold"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* 5. Lobby Sub-Screens */}
      {screen === 'season_pass' && (
        <SeasonPassPanel
          profile={profile}
          onUpdateProfile={(updated) => commitProfile(updated)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'leaderboard' && (
        <LeaderboardPanel
          profile={profile}
          onSeasonReset={(updated) => {
            commitProfile(updated);
            setAuthNotice(`Season Reset selesai! Rank baru: ${updated.rankTier} (${updated.rankPoints} RP)`);
          }}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'character' && (
        <CharacterPanel
          profile={profile}
          onEquipCharacter={(charId) => {
            setCharPulse((p) => p + 1);
            commitProfile({
              ...profile,
              equipped: { ...profile.equipped, characterId: charId },
            });
          }}
          onUnlockItem={(item, curr) => {
            const cost = curr === 'coins' ? item.priceCoins ?? 0 : item.priceDiamonds ?? 0;
            if (curr === 'coins' && profile.coins < cost) return;
            if (curr === 'diamonds' && profile.diamonds < cost) return;
            setCharPulse((p) => p + 1);
            commitProfile({
              ...profile,
              coins: curr === 'coins' ? profile.coins - cost : profile.coins,
              diamonds: curr === 'diamonds' ? profile.diamonds - cost : profile.diamonds,
              ownedItems: [...profile.ownedItems, item.id],
              equipped: { ...profile.equipped, characterId: item.characterId || item.id },
            });
          }}
          onTriggerEmote={triggerEmotePreview}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'shop' && (
        <ShopPanel
          profile={profile}
          onPurchase={(updated) => commitProfile(updated)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'vault' && (
        <VaultPanel
          profile={profile}
          onEquipItem={handleEquipCatalogItem}
          onTriggerEmote={triggerEmotePreview}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'pet' && (
        <PetPanel
          profile={profile}
          onUpdateProfile={(updated) => commitProfile(updated)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'weapons' && (
        <WeaponsArmoryPanel
          profile={profile}
          onUpdateProfile={(updated) => commitProfile(updated)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'events' && (
        <EventsMissionsPanel
          profile={profile}
          initialTab={eventsTab}
          onUpdateProfile={(updated) => commitProfile(updated)}
          onNavigate={(target) => setScreen(target)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'lucky_royale' && (
        <LuckyRoyalePanel
          profile={profile}
          onUpdateProfile={(updated) => {
            setCharPulse((p) => p + 1);
            commitProfile(updated);
          }}
          onNavigate={(s) => setScreen(s)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'cloud_download' && (
        <CloudDownloadPanel onClose={() => setScreen('lobby')} />
      )}

      {screen === 'friends' && (
        <FriendsPanel
          profile={profile}
          party={party}
          onlinePlayers={onlinePlayers}
          friendRequests={friendRequests}
          friendsList={friendsList}
          partyChat={partyChat}
          onSearchPlayers={searchPlayersByCodeOrName}
          onSendFriendRequest={async (target) => {
            await sendFriendRequestDoc(profile, target);
          }}
          onRespondFriendRequest={async (req, decision) => {
            await respondFriendRequestDoc(req, decision);
            if (decision === 'accepted') {
              setFriendsList((prev) => [
                ...prev,
                {
                  uid: req.fromUid,
                  playerCode: 'FRIEND',
                  nickname: req.fromNickname,
                  level: 1,
                  status: 'online',
                  characterId: 'char_kael',
                  rankTier: 'Bronze',
                },
              ]);
            }
          }}
          onInviteToParty={(uid) => multiplayer.inviteToParty(uid)}
          onJoinPartyCode={(pid) => multiplayer.joinParty(pid)}
          onCreateParty={() => multiplayer.createParty()}
          onKickMember={(uid) => multiplayer.kickMember(uid)}
          onSendPartyChat={(txt) => multiplayer.sendPartyChat(txt)}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'profile' && (
        <ProfilePanel
          profile={profile}
          highlightSection={profileFocus}
          onUpdateNickname={(nick) => commitProfile({ ...profile, nickname: nick })}
          onClaimAchievement={(achId) => {
            const def = ACHIEVEMENTS.find((a) => a.id === achId);
            if (!def || profile.claimedAchievements.includes(achId)) return;
            audioSys.playVictory();
            commitProfile({
              ...profile,
              coins: profile.coins + def.rewardCoins,
              diamonds: profile.diamonds + def.rewardDiamonds,
              claimedAchievements: [...profile.claimedAchievements, achId],
            });
          }}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'mail' && (
        <MailPanel
          mails={mails}
          onClaimMail={async (mail) => {
            if (mail.claimed) return;
            audioSys.playVictory();
            if (!profile.isGuest && mail.id !== 'local_welcome') {
              await claimMailRewardDoc(mail.id);
            } else {
              setMails((prev) => prev.map((m) => (m.id === mail.id ? { ...m, claimed: true } : m)));
            }
            commitProfile({
              ...profile,
              coins: profile.coins + mail.rewardCoins,
              diamonds: profile.diamonds + mail.rewardDiamonds,
            });
          }}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'settings' && (
        <SettingsPanel
          profile={profile}
          onUpdateSettings={(nextSettings: PlayerSettings) => {
            try {
              localStorage.setItem('last_survivor_perf_calibrated_v1', '1');
            } catch {
              // ignore storage errors
            }
            commitProfile({ ...profile, settings: nextSettings });
          }}
          onUpdateHudLayout={(nextLayout: HudLayoutConfig) => {
            commitProfile({ ...profile, hudLayout: nextLayout });
          }}
          onLinkGoogle={() => handleUpgradeProvider('google')}
          onLinkFacebook={() => handleUpgradeProvider('facebook')}
          onLogout={handleLogout}
          onClose={() => setScreen('lobby')}
        />
      )}

      {screen === 'matchmaking' && (
        <MatchmakingModal
          mode={mode}
          teamSize={teamSize}
          elapsedSec={matchmakingSec}
          onCancel={() => {
            multiplayer.cancelMatchmaking();
            setScreen('lobby');
          }}
        />
      )}

      {/* 6. Active 3D Battle Royale Simulation & Touch HUD */}
      {isInBattleFamily && (
        <>
          <BattleArena3D
            profile={profile}
            mode={mode}
            teamSize={mode === 'Training Ground' ? 'Solo' : teamSize}
            matchSeed={matchSeed}
            flightPath={flightPath}
            partyMembers={party.members}
            paused={screen !== 'playing' || hudEditorOpen}
            controlBridgeRef={controlBridgeRef}
            remoteCombatantsRef={remoteCombatantsRef}
            takenLootIdsRef={takenLootIdsRef}
            onHudUpdate={setHudSnapshot}
            onMatchEnd={handleMatchEnd}
          />
          {screen === 'playing' && !hudEditorOpen && (
            <TouchHudOverlay
              hud={hudSnapshot}
              mode={mode}
              nickname={profile.nickname}
              hudLayout={profile.hudLayout}
              settings={profile.settings}
              controlBridgeRef={controlBridgeRef}
              muted={muted}
              voiceActive={matchVoiceActive}
              teamChatMessages={partyChat}
              onToggleMute={() => {
                const next = !muted;
                setMuted(next);
                audioSys.setMuted(next);
              }}
              onToggleVoice={() => {
                const next = !matchVoiceActive;
                setMatchVoiceActive(next);
                multiplayer.setVoiceActive(next);
              }}
              onSendTeamChat={(text) => {
                if (connected) {
                  multiplayer.sendPartyChat(text);
                } else {
                  setPartyChat((prev) => [
                    ...prev.slice(-25),
                    {
                      id: `local_p_${Date.now()}`,
                      senderUid: profile.uid,
                      senderNickname: profile.nickname,
                      text,
                      ts: Date.now(),
                    },
                  ]);
                }
              }}
              onPause={() => {
                document.exitPointerLock?.();
                setScreen('paused');
              }}
              onOpenHudEditor={() => {
                document.exitPointerLock?.();
                setHudEditorOpen(true);
              }}
            />
          )}
          {hudEditorOpen && (
            <HudEditorModal
              initialLayout={profile.hudLayout}
              onSave={(nextLayout) => commitProfile({ ...profile, hudLayout: nextLayout })}
              onClose={() => setHudEditorOpen(false)}
            />
          )}
        </>
      )}

      {screen === 'paused' && !hudEditorOpen && (
        <PauseModal
          settings={profile.settings}
          onUpdateSettings={(nextSettings) => commitProfile({ ...profile, settings: nextSettings })}
          onResume={() => setScreen('playing')}
          onCustomizeHud={() => setHudEditorOpen(true)}
          onLeave={() => {
            setHudEditorOpen(false);
            multiplayer.leaveMatch();
            setScreen('lobby');
          }}
        />
      )}

      {screen === 'gameover' && matchResult && (
        <MatchResultModal
          result={matchResult}
          onReturnLobby={() => setScreen('lobby')}
          onPlayAgain={() => setScreen('matchmaking')}
        />
      )}
    </div>
  );
}
