import { initializeApp } from 'firebase/app';
import {
  FacebookAuthProvider,
  getAuth,
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { DEFAULT_HUD_LAYOUT, DEFAULT_SETTINGS } from '../game/catalog';
import { mergeGuestCacheIntoFreshProfile, mergeHudLayout, normalizeRankTier, sanitizePlayerSettings } from '../game/rules';
import {
  AuthProviderType,
  FriendEntry,
  FriendRequestEntry,
  LeaderboardEntry,
  MailEntry,
  PartyInviteEntry,
  PlayerProfile,
} from '../game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore offline — check firebase-applet-config.json');
      return false;
    }
    return true;
  }
}

const LOCAL_STORAGE_KEY = 'last_survivor_profile_v1';
const SESSION_ACTIVE_KEY = 'last_survivor_session_active_v1';

export function setPersistedSessionFlag(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(SESSION_ACTIVE_KEY, '1');
    } else {
      localStorage.removeItem(SESSION_ACTIVE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function hasPersistedSession(): boolean {
  try {
    return localStorage.getItem(SESSION_ACTIVE_KEY) === '1';
  } catch {
    return false;
  }
}

export async function verifyBackendAuthToken(
  user: User
): Promise<{ ok: boolean; offline?: boolean; error?: string }> {
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/auth/verify-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      networkUnavailable?: boolean;
      error?: string;
    } | null;

    if (res.ok && data?.ok) {
      return { ok: true };
    }
    if (res.status === 503 || data?.networkUnavailable) {
      return { ok: true, offline: true };
    }
    if (res.status === 401 || res.status === 400) {
      await signOutAccount().catch(() => undefined);
      setPersistedSessionFlag(false);
      return {
        ok: false,
        error: data?.error || 'Token sesi tidak valid atau telah kedaluwarsa.',
      };
    }
    return { ok: true, offline: true };
  } catch {
    return { ok: true, offline: true };
  }
}

export function detectAuthProvider(user: User | null): AuthProviderType {
  if (!user || user.isAnonymous) return 'guest';
  const hasFacebook = user.providerData?.some((p) => p.providerId === 'facebook.com');
  if (hasFacebook) return 'facebook';
  return 'google';
}

export function createDefaultProfile(
  uid: string,
  nickname = 'Survivor01',
  email = '',
  isGuest = true,
  authProvider: AuthProviderType = isGuest ? 'guest' : 'google'
): PlayerProfile {
  const code = `LS-${uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase().padEnd(4, '7')}`;
  return {
    uid,
    playerCode: code,
    nickname: nickname.slice(0, 24) || 'Survivor01',
    email,
    isGuest,
    authProvider,
    level: 1,
    xp: 80,
    rankTier: 'Bronze',
    rankPoints: 180,
    coins: 4500,
    diamonds: 350,
    ticketsGold: 5,
    ticketsDiamond: 2,
    ticketsEvent: 2,
    totalMatches: 0,
    totalWins: 0,
    totalEliminations: 0,
    seasonNumber: 1,
    seasonXp: 0,
    seasonTier: 1,
    seasonPassElite: false,
    claimedSeasonTiers: [],
    ownedItems: [
      'char_kael',
      'top_vanguard',
      'pants_tactical',
      'shoes_combat',
      'hat_none',
      'wskin_factory',
      'emote_salute',
      'pack_standard',
      'chute_vanguard',
      'veh_sandrunner',
      'pet_kitsune_drone',
    ],
    equipped: {
      characterId: 'char_kael',
      topId: 'top_vanguard',
      pantsId: 'pants_tactical',
      shoesId: 'shoes_combat',
      hatId: 'hat_none',
      weaponSkinId: 'wskin_factory',
      emoteId: 'emote_salute',
      backpackId: 'pack_standard',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_sandrunner',
      petId: 'pet_kitsune_drone',
      lobbyWeaponId: 'sakura_katana',
    },
    settings: { ...DEFAULT_SETTINGS },
    hudLayout: { ...DEFAULT_HUD_LAYOUT },
    claimedAchievements: [],
    luckyHistory: [],
    luckyMeters: {},
    luckyTotalSpins: {},
    luckyFavorites: [],
    matchHistory: [],
  };
}

export function loadLocalGuestProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      const base = createDefaultProfile(parsed.uid || 'guest_local');
      return {
        ...base,
        ...parsed,
        ownedItems: Array.from(
          new Set([...(parsed.ownedItems || base.ownedItems), 'pet_kitsune_drone'])
        ),
        equipped: { ...base.equipped, ...(parsed.equipped || {}) },
        rankTier: normalizeRankTier(parsed.rankTier, parsed.rankPoints ?? 180),
        authProvider: parsed.authProvider || (parsed.isGuest === false ? 'google' : 'guest'),
        settings: sanitizePlayerSettings(parsed.settings, DEFAULT_SETTINGS),
        hudLayout: mergeHudLayout(parsed.hudLayout, DEFAULT_HUD_LAYOUT),
      };
    }
  } catch {
    // ignore storage errors
  }
  const guestId = `guest_${Math.random().toString(36).slice(2, 9)}`;
  const profile = createDefaultProfile(
    guestId,
    `Ranger${Math.floor(100 + Math.random() * 899)}`,
    '',
    true,
    'guest'
  );
  saveLocalGuestProfile(profile);
  return profile;
}

export function saveLocalGuestProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export async function signInAsGuest(): Promise<{
  user: User | null;
  localFallbackProfile?: PlayerProfile;
  notice?: string;
}> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      user: null,
      localFallbackProfile: loadLocalGuestProfile(),
      notice: 'Mode Guest Offline aktif. Progres tersimpan di perangkat ini.',
    };
  }
  try {
    const cred = await signInAnonymously(auth);
    return { user: cred.user };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/admin-restricted-operation' ||
      code === 'auth/network-request-failed'
    ) {
      return {
        user: null,
        localFallbackProfile: loadLocalGuestProfile(),
        notice:
          code === 'auth/network-request-failed'
            ? 'Koneksi offline; melanjutkan dengan profil Guest lokal tersimpan.'
            : 'Firebase Anonymous Auth belum aktif; menggunakan profil Guest lokal tersimpan.',
      };
    }
    throw err;
  }
}

export async function signInWithGoogleAccount(): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signInWithFacebookAccount(): Promise<User | null> {
  const provider = new FacebookAuthProvider();
  provider.addScope('public_profile');
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export interface AuthProviderStatusInfo {
  configured: boolean;
  mode: string;
  callbackUrl?: string;
}

export async function fetchAuthProvidersStatus(): Promise<
  Record<AuthProviderType, AuthProviderStatusInfo>
> {
  const fallback: Record<AuthProviderType, AuthProviderStatusInfo> = {
    guest: { configured: true, mode: 'anonymous' },
    google: { configured: true, mode: 'firebase' },
    facebook: { configured: true, mode: 'firebase' },
    vk: { configured: false, mode: 'oauth2' },
    x: { configured: false, mode: 'oauth2' },
  };
  try {
    const res = await fetch('/api/auth/providers', { cache: 'no-store' });
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      ok?: boolean;
      providers?: Partial<Record<AuthProviderType, AuthProviderStatusInfo>>;
    };
    if (!data?.providers) return fallback;
    return { ...fallback, ...data.providers };
  } catch {
    return fallback;
  }
}

export async function signInWithCustomOAuthPopup(
  provider: 'vk' | 'x'
): Promise<PlayerProfile> {
  const urlRes = await fetch(`/api/auth/oauth/${provider}/url`, { cache: 'no-store' });
  const urlJson = (await urlRes.json().catch(() => null)) as {
    ok?: boolean;
    url?: string;
    error?: string;
  } | null;
  if (!urlRes.ok || !urlJson?.url) {
    throw new Error(
      urlJson?.error ||
        `Integrasi OAuth ${provider.toUpperCase()} belum tersedia pada server ini.`
    );
  }

  const width = 520;
  const height = 640;
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
  const popup = window.open(
    urlJson.url,
    `ls_oauth_${provider}`,
    `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  );
  if (!popup) {
    throw new Error('Browser memblokir popup login. Izinkan popup untuk melanjutkan.');
  }

  const authProfile = await new Promise<{
    uid: string;
    nickname: string;
    email?: string;
  }>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      window.clearInterval(closedPoll);
      window.clearTimeout(timeoutId);
    };
    const onMessage = (event: MessageEvent) => {
      const originOk =
        event.origin === window.location.origin ||
        event.origin.endsWith('.run.app') ||
        event.origin.startsWith('http://localhost:');
      if (!originOk || event.source !== popup) return;
      const payload = event.data as {
        type?: string;
        provider?: string;
        profile?: { uid?: string; nickname?: string; email?: string };
        error?: string;
      } | null;
      if (!payload || payload.provider !== provider) return;

      if (payload.type === 'OAUTH_AUTH_SUCCESS' && payload.profile?.uid) {
        settled = true;
        cleanup();
        resolve({
          uid: payload.profile.uid,
          nickname: payload.profile.nickname || `${provider.toUpperCase()}Survivor`,
          email: payload.profile.email || '',
        });
      } else if (payload.type === 'OAUTH_AUTH_ERROR') {
        settled = true;
        cleanup();
        reject(new Error(payload.error || `Login ${provider.toUpperCase()} dibatalkan.`));
      }
    };

    window.addEventListener('message', onMessage);
    const closedPoll = window.setInterval(() => {
      if (!settled && popup.closed) {
        settled = true;
        cleanup();
        reject(new Error('Popup login ditutup sebelum selesai. Silakan coba lagi.'));
      }
    }, 300);
    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        try {
          popup.close();
        } catch {
          // ignore
        }
        reject(new Error('Waktu login habis. Silakan coba lagi.'));
      }
    }, 120_000);
  });

  const localCache = loadLocalGuestProfile();
  const fresh = createDefaultProfile(
    authProfile.uid,
    authProfile.nickname,
    authProfile.email || '',
    false,
    provider
  );
  const merged = mergeGuestCacheIntoFreshProfile(fresh, localCache);
  saveLocalGuestProfile(merged);
  return merged;
}

export async function upgradeGuestWithProvider(
  providerType: 'google' | 'facebook'
): Promise<{ user: User | null; linked: boolean }> {
  const provider =
    providerType === 'facebook' ? new FacebookAuthProvider() : new GoogleAuthProvider();
  if (providerType === 'google') {
    (provider as GoogleAuthProvider).setCustomParameters({ prompt: 'select_account' });
  }

  const current = auth.currentUser;
  if (current && current.isAnonymous) {
    try {
      const linkedRes = await linkWithPopup(current, provider);
      return { user: linkedRes.user, linked: true };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/credential-already-in-use' || code === 'auth/provider-already-linked') {
        const res = await signInWithPopup(auth, provider);
        return { user: res.user, linked: false };
      }
      throw err;
    }
  }

  const res = await signInWithPopup(auth, provider);
  return { user: res.user, linked: false };
}

export async function signOutAccount(): Promise<void> {
  if (auth.currentUser) {
    await signOut(auth);
  }
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function loadOrCreateFirestoreProfile(user: User): Promise<PlayerProfile> {
  const pubRef = doc(db, 'users_public', user.uid);
  const privRef = doc(db, 'users_private', user.uid);
  const now = new Date().toISOString();
  const providerType = detectAuthProvider(user);
  const isGuest = user.isAnonymous;

  let pubSnap;
  let privSnap;
  try {
    [pubSnap, privSnap] = await Promise.all([getDoc(pubRef), getDoc(privRef)]);
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('offline') || msg.includes('unavailable') || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      const cached = loadLocalGuestProfile();
      const rawName = user.displayName || cached.nickname || 'Survivor';
      const fallbackProfile: PlayerProfile = {
        ...cached,
        uid: user.uid,
        email: user.email || cached.email || '',
        nickname: rawName.replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 18) || cached.nickname,
        isGuest,
        authProvider: providerType,
      };
      saveLocalGuestProfile(fallbackProfile);
      return fallbackProfile;
    }
    handleFirestoreError(err, OperationType.GET, `users_private/${user.uid}`);
  }

  if (pubSnap.exists() && privSnap.exists()) {
    const pub = pubSnap.data();
    const priv = privSnap.data();
    const resolvedRankTier = normalizeRankTier(pub.rankTier, pub.rankPoints ?? 180);
    const baseDefaults = createDefaultProfile(
      user.uid,
      pub.nickname,
      priv.email || user.email || '',
      isGuest,
      providerType
    );
    const merged: PlayerProfile = {
      ...baseDefaults,
      playerCode: pub.playerCode,
      nickname: pub.nickname,
      email: priv.email || user.email || '',
      isGuest,
      authProvider: providerType,
      level: pub.level,
      xp: pub.xp,
      rankTier: resolvedRankTier,
      rankPoints: pub.rankPoints,
      totalMatches: pub.totalMatches,
      totalWins: pub.totalWins,
      totalEliminations: pub.totalEliminations,
      seasonNumber: priv.seasonNumber ?? pub.seasonNumber ?? 1,
      seasonXp: priv.seasonXp ?? 0,
      seasonTier: priv.seasonTier ?? pub.seasonTier ?? 1,
      seasonPassElite: Boolean(priv.seasonPassElite),
      claimedSeasonTiers: priv.claimedSeasonTiers || [],
      coins: priv.coins,
      diamonds: priv.diamonds,
      ticketsGold: priv.ticketsGold,
      ticketsDiamond: priv.ticketsDiamond,
      ticketsEvent: priv.ticketsEvent ?? 2,
      ownedItems: Array.from(new Set([...(priv.ownedItems || []), 'pet_kitsune_drone'])),
      equipped: { ...baseDefaults.equipped, ...(priv.equipped || {}) },
      settings: sanitizePlayerSettings(priv.settings, DEFAULT_SETTINGS),
      hudLayout: mergeHudLayout(priv.hudLayout, DEFAULT_HUD_LAYOUT),
      claimedAchievements: priv.claimedAchievements || [],
      luckyHistory: priv.luckyHistory || [],
      luckyMeters: priv.luckyMeters || {},
      luckyTotalSpins: priv.luckyTotalSpins || {},
      luckyFavorites: priv.luckyFavorites || [],
      matchHistory: priv.matchHistory || [],
    };
    return merged;
  }

  // If upgrading from local guest cache before Firestore doc existed, carry forward local progress
  const localCache = loadLocalGuestProfile();
  const rawName =
    user.displayName || (localCache.isGuest ? localCache.nickname : 'Survivor');
  const baseName =
    rawName.replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 18) || 'Survivor';
  const baseFresh = createDefaultProfile(
    user.uid,
    baseName,
    user.email || '',
    isGuest,
    providerType
  );
  const fresh = mergeGuestCacheIntoFreshProfile(baseFresh, localCache);

  try {
    await setDoc(pubRef, {
      uid: fresh.uid,
      nickname: fresh.nickname,
      playerCode: fresh.playerCode,
      level: fresh.level,
      xp: fresh.xp,
      rankTier: fresh.rankTier,
      rankPoints: fresh.rankPoints,
      status: 'in_lobby',
      selectedCharacterId: fresh.equipped.characterId,
      totalMatches: fresh.totalMatches,
      totalWins: fresh.totalWins,
      totalEliminations: fresh.totalEliminations,
      seasonNumber: fresh.seasonNumber,
      seasonTier: fresh.seasonTier,
      updatedAt: now,
    });

    await setDoc(privRef, {
      uid: fresh.uid,
      email: fresh.email,
      authProvider: fresh.authProvider,
      coins: fresh.coins,
      diamonds: fresh.diamonds,
      ticketsGold: fresh.ticketsGold,
      ticketsDiamond: fresh.ticketsDiamond,
      ticketsEvent: fresh.ticketsEvent ?? 2,
      ownedItems: fresh.ownedItems.slice(0, 200),
      equipped: fresh.equipped,
      settings: fresh.settings,
      hudLayout: fresh.hudLayout,
      seasonNumber: fresh.seasonNumber,
      seasonXp: fresh.seasonXp,
      seasonTier: fresh.seasonTier,
      seasonPassElite: fresh.seasonPassElite,
      claimedSeasonTiers: fresh.claimedSeasonTiers || [],
      claimedAchievements: fresh.claimedAchievements || [],
      luckyHistory: fresh.luckyHistory || [],
      luckyMeters: fresh.luckyMeters || {},
      luckyTotalSpins: fresh.luckyTotalSpins || {},
      luckyFavorites: fresh.luckyFavorites || [],
      matchHistory: fresh.matchHistory || [],
      updatedAt: now,
    });

    const mailId = `welcome_${user.uid.slice(0, 24)}`;
    await setDoc(doc(db, 'mail', mailId), {
      toUid: user.uid,
      title: 'Welcome to Last Survivor — Season 1',
      body: 'Selamat datang di Pulau Bermuda! Klaim bonus suplai awal kamu untuk Classic & Ranked.',
      rewardCoins: 1000,
      rewardDiamonds: 50,
      claimed: false,
      createdAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users_private/${user.uid}`);
  }

  return fresh;
}

export async function syncProfileToStorage(
  profile: PlayerProfile,
  status: 'in_lobby' | 'in_match' | 'online' = 'in_lobby'
): Promise<void> {
  saveLocalGuestProfile(profile);
  if (!auth.currentUser) {
    return;
  }

  const now = new Date().toISOString();
  const uid = auth.currentUser.uid;
  try {
    await updateDoc(doc(db, 'users_public', uid), {
      nickname: profile.nickname.slice(0, 24),
      level: profile.level,
      xp: profile.xp,
      rankTier: normalizeRankTier(profile.rankTier, profile.rankPoints),
      rankPoints: profile.rankPoints,
      status,
      selectedCharacterId: profile.equipped.characterId,
      totalMatches: profile.totalMatches,
      totalWins: profile.totalWins,
      totalEliminations: profile.totalEliminations,
      seasonNumber: profile.seasonNumber || 1,
      seasonTier: profile.seasonTier || 1,
      updatedAt: now,
    });

    await updateDoc(doc(db, 'users_private', uid), {
      email: profile.email || auth.currentUser.email || '',
      authProvider: detectAuthProvider(auth.currentUser),
      coins: profile.coins,
      diamonds: profile.diamonds,
      ticketsGold: profile.ticketsGold,
      ticketsDiamond: profile.ticketsDiamond,
      ticketsEvent: profile.ticketsEvent ?? 0,
      ownedItems: profile.ownedItems.slice(0, 200),
      equipped: profile.equipped,
      settings: sanitizePlayerSettings(profile.settings, DEFAULT_SETTINGS),
      hudLayout: profile.hudLayout,
      seasonNumber: profile.seasonNumber || 1,
      seasonXp: profile.seasonXp || 0,
      seasonTier: profile.seasonTier || 1,
      seasonPassElite: Boolean(profile.seasonPassElite),
      claimedSeasonTiers: (profile.claimedSeasonTiers || []).slice(0, 100),
      claimedAchievements: profile.claimedAchievements.slice(0, 50),
      luckyHistory: profile.luckyHistory.slice(0, 50),
      luckyMeters: profile.luckyMeters || {},
      luckyTotalSpins: profile.luckyTotalSpins || {},
      luckyFavorites: (profile.luckyFavorites || []).slice(0, 40),
      matchHistory: profile.matchHistory.slice(0, 50),
      updatedAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users_private/${uid}`);
  }
}

export async function fetchRankedLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!auth.currentUser) return [];
  const q = query(
    collection(db, 'users_public'),
    orderBy('rankPoints', 'desc'),
    limit(25)
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rp = Number(data.rankPoints || 0);
      return {
        uid: String(data.uid || d.id),
        playerCode: String(data.playerCode || 'LS-0000'),
        nickname: String(data.nickname || 'Survivor'),
        level: Number(data.level || 1),
        rankTier: normalizeRankTier(data.rankTier, rp),
        rankPoints: rp,
        totalWins: Number(data.totalWins || 0),
        totalEliminations: Number(data.totalEliminations || 0),
        characterId: String(data.selectedCharacterId || 'char_kael'),
        seasonNumber: Number(data.seasonNumber || 1),
      };
    });
  } catch (err) {
    console.warn('Leaderboard query fallback:', err);
    return [];
  }
}

export async function searchPlayersByCodeOrName(searchText: string): Promise<FriendEntry[]> {
  if (!auth.currentUser) return [];
  const q = query(collection(db, 'users_public'), limit(20));
  try {
    const snap = await getDocs(q);
    const term = searchText.trim().toLowerCase();
    return snap.docs
      .map((d) => d.data())
      .filter((d) => d.uid !== auth.currentUser?.uid)
      .filter(
        (d) =>
          !term ||
          String(d.nickname).toLowerCase().includes(term) ||
          String(d.playerCode).toLowerCase().includes(term)
      )
      .map((d) => ({
        uid: d.uid,
        playerCode: d.playerCode,
        nickname: d.nickname,
        level: d.level,
        status: d.status,
        characterId: d.selectedCharacterId,
        rankTier: normalizeRankTier(d.rankTier, d.rankPoints),
      }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users_public');
  }
}

export async function sendFriendRequestDoc(
  fromProfile: PlayerProfile,
  target: FriendEntry
): Promise<void> {
  if (!auth.currentUser) return;
  const reqId = `fr_${fromProfile.uid.slice(0, 12)}_${target.uid.slice(0, 12)}_${Date.now()}`;
  const now = new Date().toISOString();
  try {
    await setDoc(doc(db, 'friend_requests', reqId), {
      fromUid: auth.currentUser.uid,
      fromNickname: fromProfile.nickname.slice(0, 24),
      toUid: target.uid,
      toNickname: target.nickname.slice(0, 24),
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `friend_requests/${reqId}`);
  }
}

export async function respondFriendRequestDoc(
  req: FriendRequestEntry,
  decision: 'accepted' | 'rejected'
): Promise<void> {
  if (!auth.currentUser) return;
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'friend_requests', req.id), {
      status: decision,
      updatedAt: now,
    });
    if (decision === 'accepted') {
      const ids = [req.fromUid, req.toUid].sort();
      const friendshipId = `fs_${ids[0].slice(0, 20)}_${ids[1].slice(0, 20)}`;
      await setDoc(doc(db, 'friendships', friendshipId), {
        userA: ids[0],
        userB: ids[1],
        createdAt: now,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `friend_requests/${req.id}`);
  }
}

export function subscribeIncomingFriendRequests(
  uid: string,
  cb: (items: FriendRequestEntry[]) => void
): () => void {
  const q = query(
    collection(db, 'friend_requests'),
    where('toUid', '==', uid),
    where('status', '==', 'pending')
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FriendRequestEntry, 'id'>),
        }))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'friend_requests')
  );
}

export function subscribePlayerMail(
  uid: string,
  cb: (items: MailEntry[]) => void
): () => void {
  const q = query(collection(db, 'mail'), where('toUid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MailEntry, 'id'>),
        }))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'mail')
  );
}

export async function claimMailRewardDoc(mailId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'mail', mailId), { claimed: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `mail/${mailId}`);
  }
}

export async function sendPartyInviteDoc(
  invite: Omit<PartyInviteEntry, 'id'>
): Promise<void> {
  if (!auth.currentUser) return;
  const inviteId = `pi_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'party_invites', inviteId), invite);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `party_invites/${inviteId}`);
  }
}
