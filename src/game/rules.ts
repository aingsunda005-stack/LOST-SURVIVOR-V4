import { CATALOG_ITEMS, DEFAULT_SETTINGS, LUCKY_POOLS, SCOPES, SEASON_PASS_TIERS, WEAPONS } from './catalog.ts';
import { sanitizePlayerSettings } from './performance.ts';
import type {
  ActiveWeaponSlot,
  CatalogItem,
  GameMode,
  HudLayoutConfig,
  PlayerProfile,
  RankTier,
  SafeZoneState,
  ScopeId,
  SeasonPassTierDef,
  TeamSize,
} from './types.ts';

export { sanitizePlayerSettings };

export function xpRequiredForLevel(level: number): number {
  return 400 + (level - 1) * 250;
}

export function normalizeGameMode(mode?: string): GameMode {
  if (mode === 'Ranked') return 'Ranked';
  if (mode === 'Training Ground') return 'Training Ground';
  return 'Classic';
}

export function normalizeRankTier(tier?: string, points = 0): RankTier {
  if (tier === 'Grandmaster' || tier === 'Master') return 'Master';
  if (tier === 'Heroic') return 'Heroic';
  if (tier === 'Diamond') return 'Diamond';
  if (tier === 'Platinum') return 'Platinum';
  if (tier === 'Gold') return 'Gold';
  if (tier === 'Silver') return 'Silver';
  if (tier === 'Bronze') return 'Bronze';
  return getRankTierForPoints(points);
}

export function getTeamSizeMaxMembers(teamSize: TeamSize): number {
  if (teamSize === 'Solo') return 1;
  if (teamSize === 'Duo') return 2;
  return 4;
}

export function getMatchmakingQueueKey(mode: GameMode, teamSize: TeamSize): string {
  if (mode === 'Training Ground') return 'Training Ground:Solo';
  return `${mode}:${teamSize}`;
}

export function getRankTierForPoints(points: number): RankTier {
  if (points >= 3200) return 'Master';
  if (points >= 2600) return 'Heroic';
  if (points >= 2000) return 'Diamond';
  if (points >= 1500) return 'Platinum';
  if (points >= 1000) return 'Gold';
  if (points >= 500) return 'Silver';
  return 'Bronze';
}

export function computeSeasonTierForXp(seasonXp: number): number {
  let tier = 1;
  for (const def of SEASON_PASS_TIERS) {
    if (seasonXp >= def.xpThreshold) {
      tier = def.tier;
    }
  }
  return tier;
}

export function computeAuthoritativeMatchRewards(result: {
  mode: string;
  teamSize?: TeamSize;
  placement: number;
  totalPlayers: number;
  eliminations: number;
  damageDealt: number;
  survivalSeconds: number;
}): {
  xpEarned: number;
  coinsEarned: number;
  rankDelta: number;
  seasonXpEarned: number;
} {
  const normalizedMode = normalizeGameMode(result.mode);
  const clampedKills = Math.max(0, Math.min(40, Math.round(result.eliminations)));
  const clampedSurvival = Math.max(0, Math.min(2400, Math.round(result.survivalSeconds)));
  const totalPlayers = Math.max(2, Math.min(50, Math.round(result.totalPlayers)));
  const placement = Math.max(1, Math.min(totalPlayers, Math.round(result.placement)));
  const won = placement === 1;

  const placementBonus = Math.max(0, (totalPlayers - placement + 1) * 18);
  const xpEarned = Math.round(60 + placementBonus + clampedKills * 45 + clampedSurvival * 0.6);
  const coinsEarned = Math.round(80 + (won ? 400 : placementBonus * 1.4) + clampedKills * 60);

  let rankDelta = 0;
  if (normalizedMode === 'Ranked') {
    rankDelta = Math.round((won ? 65 : Math.max(-28, 32 - placement * 4)) + clampedKills * 10);
  } else if (normalizedMode === 'Classic') {
    rankDelta = Math.round((won ? 28 : Math.max(-10, 14 - placement * 2)) + clampedKills * 4);
  }

  const seasonXpEarned =
    normalizedMode === 'Training Ground'
      ? Math.min(120, Math.round(35 + clampedKills * 8))
      : Math.round(90 + (won ? 180 : placementBonus * 0.5) + clampedKills * 30);

  return { xpEarned, coinsEarned, rankDelta, seasonXpEarned };
}

export function applyMatchProgression(
  profile: PlayerProfile,
  result: {
    mode: string;
    teamSize?: TeamSize;
    placement: number;
    totalPlayers: number;
    eliminations: number;
    damageDealt: number;
    survivalSeconds: number;
  },
  precomputedRewards?: {
    xpEarned: number;
    coinsEarned: number;
    rankDelta: number;
    seasonXpEarned?: number;
  }
): {
  updated: PlayerProfile;
  xpEarned: number;
  coinsEarned: number;
  rankDelta: number;
  seasonXpEarned: number;
} {
  const rewards = precomputedRewards
    ? {
        xpEarned: precomputedRewards.xpEarned,
        coinsEarned: precomputedRewards.coinsEarned,
        rankDelta: precomputedRewards.rankDelta,
        seasonXpEarned: precomputedRewards.seasonXpEarned ?? 100,
      }
    : computeAuthoritativeMatchRewards(result);

  const normalizedMode = normalizeGameMode(result.mode);
  const won = result.placement === 1;

  let newLevel = profile.level;
  let newXp = profile.xp + rewards.xpEarned;
  while (newXp >= xpRequiredForLevel(newLevel)) {
    newXp -= xpRequiredForLevel(newLevel);
    newLevel += 1;
  }

  const newRankPoints = Math.max(0, profile.rankPoints + rewards.rankDelta);
  const nextSeasonXp = Math.max(0, (profile.seasonXp || 0) + rewards.seasonXpEarned);
  const nextSeasonTier = computeSeasonTierForXp(nextSeasonXp);

  const updated: PlayerProfile = {
    ...profile,
    level: newLevel,
    xp: newXp,
    rankPoints: newRankPoints,
    rankTier: getRankTierForPoints(newRankPoints),
    coins: profile.coins + rewards.coinsEarned,
    seasonXp: nextSeasonXp,
    seasonTier: nextSeasonTier,
    totalMatches: profile.totalMatches + (normalizedMode === 'Training Ground' ? 0 : 1),
    totalWins: profile.totalWins + (won && normalizedMode !== 'Training Ground' ? 1 : 0),
    totalEliminations: profile.totalEliminations + result.eliminations,
  };

  return {
    updated,
    xpEarned: rewards.xpEarned,
    coinsEarned: rewards.coinsEarned,
    rankDelta: rewards.rankDelta,
    seasonXpEarned: rewards.seasonXpEarned,
  };
}

export function unlockEliteSeasonPass(
  profile: PlayerProfile,
  diamondCost = 300
): { ok: boolean; error?: string; updated?: PlayerProfile } {
  if (profile.seasonPassElite) {
    return { ok: false, error: 'Elite Season 1 Pass already unlocked' };
  }
  if (profile.diamonds < diamondCost) {
    return { ok: false, error: `Requires ${diamondCost} Diamonds` };
  }
  return {
    ok: true,
    updated: {
      ...profile,
      diamonds: profile.diamonds - diamondCost,
      seasonPassElite: true,
    },
  };
}

export function claimSeasonPassReward(
  profile: PlayerProfile,
  tierDef: SeasonPassTierDef,
  track: 'free' | 'elite'
): { ok: boolean; error?: string; updated?: PlayerProfile } {
  if (profile.seasonTier < tierDef.tier) {
    return { ok: false, error: 'Tier not reached yet' };
  }
  if (track === 'elite' && !profile.seasonPassElite) {
    return { ok: false, error: 'Requires Elite Season Pass' };
  }
  const claimKey = `s${profile.seasonNumber || 1}_t${tierDef.tier}_${track}`;
  if (profile.claimedSeasonTiers.includes(claimKey)) {
    return { ok: false, error: 'Reward already claimed' };
  }

  const reward = track === 'free' ? tierDef.freeReward : tierDef.eliteReward;
  const ownedSet = new Set(profile.ownedItems);
  let bonusCoins = reward.coins || 0;
  if (reward.itemId) {
    if (ownedSet.has(reward.itemId)) {
      bonusCoins += 400;
    } else {
      ownedSet.add(reward.itemId);
    }
  }

  return {
    ok: true,
    updated: {
      ...profile,
      coins: profile.coins + bonusCoins,
      diamonds: profile.diamonds + (reward.diamonds || 0),
      ticketsGold: profile.ticketsGold + (reward.ticketsGold || 0),
      ticketsDiamond: profile.ticketsDiamond + (reward.ticketsDiamond || 0),
      ownedItems: Array.from(ownedSet),
      claimedSeasonTiers: [...profile.claimedSeasonTiers, claimKey],
    },
  };
}

export function resetSeasonRank(profile: PlayerProfile): PlayerProfile {
  let resetPoints = 100;
  if (profile.rankPoints >= 3200) resetPoints = 1750;
  else if (profile.rankPoints >= 2600) resetPoints = 1550;
  else if (profile.rankPoints >= 2000) resetPoints = 1200;
  else if (profile.rankPoints >= 1500) resetPoints = 1000;
  else if (profile.rankPoints >= 1000) resetPoints = 650;
  else if (profile.rankPoints >= 500) resetPoints = 300;

  return {
    ...profile,
    rankPoints: resetPoints,
    rankTier: getRankTierForPoints(resetPoints),
    seasonXp: 0,
    seasonTier: 1,
    claimedSeasonTiers: [],
  };
}

export function computeWeaponDamage(params: {
  weaponId: string;
  distance: number;
  isHeadshot: boolean;
  targetArmor: number;
  targetHelmet: number;
}): { hpDamage: number; armorDamage: number; helmetDamage: number } {
  const weapon = WEAPONS[params.weaponId] || WEAPONS.vx47;
  const falloff =
    params.distance <= weapon.range * 0.5
      ? 1
      : Math.max(0.45, 1 - (params.distance - weapon.range * 0.5) / (weapon.range * 0.9));

  const base = weapon.damage * falloff * (params.isHeadshot ? weapon.headshotMultiplier : 1);

  if (params.isHeadshot && params.targetHelmet > 0) {
    const absorbed = Math.min(params.targetHelmet, base * 0.42);
    return {
      hpDamage: Math.max(1, Math.round(base - absorbed)),
      armorDamage: 0,
      helmetDamage: Math.round(absorbed),
    };
  }

  if (!params.isHeadshot && params.targetArmor > 0) {
    const absorbed = Math.min(params.targetArmor, base * 0.45);
    return {
      hpDamage: Math.max(1, Math.round(base - absorbed)),
      armorDamage: Math.round(absorbed),
      helmetDamage: 0,
    };
  }

  return {
    hpDamage: Math.max(1, Math.round(base)),
    armorDamage: 0,
    helmetDamage: 0,
  };
}

export function getBackpackCapacity(backpackTier: number): {
  maxMedkits: number;
  maxBandages: number;
  maxThrowables: number;
  maxAmmoMultiplier: number;
} {
  if (backpackTier >= 3) {
    return { maxMedkits: 6, maxBandages: 15, maxThrowables: 6, maxAmmoMultiplier: 2.0 };
  }
  if (backpackTier === 2) {
    return { maxMedkits: 4, maxBandages: 10, maxThrowables: 4, maxAmmoMultiplier: 1.5 };
  }
  return { maxMedkits: 2, maxBandages: 6, maxThrowables: 2, maxAmmoMultiplier: 1.0 };
}

export const SAFE_ZONE_PHASES = [
  { waitSec: 22, shrinkSec: 20, radius: 190, dps: 2 },
  { waitSec: 18, shrinkSec: 18, radius: 130, dps: 5 },
  { waitSec: 15, shrinkSec: 16, radius: 78, dps: 10 },
  { waitSec: 12, shrinkSec: 14, radius: 36, dps: 16 },
  { waitSec: 10, shrinkSec: 12, radius: 12, dps: 24 },
];

export function stepSafeZone(
  zone: SafeZoneState,
  dt: number,
  nextTargetOffset?: { dx: number; dz: number }
): SafeZoneState {
  const phaseCfg = SAFE_ZONE_PHASES[Math.min(zone.phase - 1, SAFE_ZONE_PHASES.length - 1)];
  const next = { ...zone };
  next.phaseTimeRemaining = Math.max(0, next.phaseTimeRemaining - dt);

  if (!next.isShrinking) {
    if (next.phaseTimeRemaining <= 0 && next.phase <= SAFE_ZONE_PHASES.length) {
      next.isShrinking = true;
      next.phaseTimeRemaining = phaseCfg.shrinkSec;
    }
    return next;
  }

  const shrinkRate = (next.currentRadius - next.targetRadius) / Math.max(0.5, next.phaseTimeRemaining + dt);
  next.currentRadius = Math.max(next.targetRadius, next.currentRadius - shrinkRate * dt);
  next.centerX += (next.nextCenterX - next.centerX) * Math.min(1, dt * 0.25);
  next.centerZ += (next.nextCenterZ - next.centerZ) * Math.min(1, dt * 0.25);

  if (next.phaseTimeRemaining <= 0) {
    const nextPhaseIndex = Math.min(next.phase, SAFE_ZONE_PHASES.length - 1);
    const nextCfg = SAFE_ZONE_PHASES[nextPhaseIndex];
    next.currentRadius = next.targetRadius;
    next.centerX = next.nextCenterX;
    next.centerZ = next.nextCenterZ;
    if (next.phase < SAFE_ZONE_PHASES.length) {
      next.phase += 1;
      next.isShrinking = false;
      next.targetRadius = nextCfg.radius;
      next.phaseTimeRemaining = nextCfg.waitSec;
      next.damagePerSecond = nextCfg.dps;
      const offsetX = nextTargetOffset ? nextTargetOffset.dx : 0;
      const offsetZ = nextTargetOffset ? nextTargetOffset.dz : 0;
      next.nextCenterX = Math.max(-75, Math.min(75, next.centerX + offsetX));
      next.nextCenterZ = Math.max(-75, Math.min(75, next.centerZ + offsetZ));
    } else {
      next.isShrinking = false;
      next.phaseTimeRemaining = 999;
    }
  }

  return next;
}

export function isOutsideSafeZone(x: number, z: number, zone: SafeZoneState): boolean {
  const dx = x - zone.centerX;
  const dz = z - zone.centerZ;
  return dx * dx + dz * dz > zone.currentRadius * zone.currentRadius;
}

export function rollLuckyRoyale(
  pool: 'Gold Royale' | 'Diamond Royale',
  rngValue: number
): CatalogItem {
  const entries = LUCKY_POOLS[pool];
  const totalWeight = entries.reduce((sum, e) => sum + e.weight, 0);
  let cursor = Math.max(0, Math.min(0.999999, rngValue)) * totalWeight;
  let selectedId = entries[0].itemId;
  for (const entry of entries) {
    cursor -= entry.weight;
    if (cursor <= 0) {
      selectedId = entry.itemId;
      break;
    }
  }
  return CATALOG_ITEMS.find((i) => i.id === selectedId) || CATALOG_ITEMS[0];
}

export function purchaseCatalogItem(
  profile: PlayerProfile,
  item: CatalogItem,
  currency: 'coins' | 'diamonds'
): { ok: boolean; error?: string; updated?: PlayerProfile } {
  if (profile.ownedItems.includes(item.id)) {
    return { ok: false, error: 'Item already owned' };
  }
  const cost = currency === 'coins' ? item.priceCoins : item.priceDiamonds;
  if (cost === undefined || cost < 0) {
    return { ok: false, error: 'Currency not supported for this item' };
  }
  if (currency === 'coins' && profile.coins < cost) {
    return { ok: false, error: 'Not enough Gold Coins' };
  }
  if (currency === 'diamonds' && profile.diamonds < cost) {
    return { ok: false, error: 'Not enough Diamonds' };
  }
  const updated: PlayerProfile = {
    ...profile,
    coins: currency === 'coins' ? profile.coins - cost : profile.coins,
    diamonds: currency === 'diamonds' ? profile.diamonds - cost : profile.diamonds,
    ownedItems: [...profile.ownedItems, item.id],
  };
  return { ok: true, updated };
}

export function isScopeCompatible(weaponId: string, scopeId: ScopeId): boolean {
  if (scopeId === 'none') return true;
  const w = WEAPONS[weaponId];
  if (!w) return false;
  return w.compatibleScopes.includes(scopeId);
}

export function getEffectiveAdsZoom(weaponId: string, scopeId?: ScopeId): number {
  const w = WEAPONS[weaponId] || WEAPONS.vx47;
  if (w.category === 'Melee' || w.category === 'Throwable') {
    return 1.0;
  }
  const activeId: ScopeId = scopeId && isScopeCompatible(weaponId, scopeId) ? scopeId : 'none';
  if (activeId === 'none') {
    return Math.max(1.2, w.adsZoom);
  }
  const s = SCOPES[activeId];
  if (w.category === 'Sniper') {
    return Number(Math.max(w.adsZoom, s.zoomMultiplier * 1.15).toFixed(2));
  }
  return s.zoomMultiplier;
}

export function getScopeSensitivityMultiplier(scopeId: ScopeId | undefined, isAiming: boolean): number {
  if (!isAiming) return 1.0;
  const def = SCOPES[scopeId || 'none'] || SCOPES.none;
  return def.sensitivityScale;
}

export function attachScopeToWeaponSlot(
  weapons: ActiveWeaponSlot[],
  slotIndex: number,
  scopeInventory: ScopeId[],
  targetScopeId: ScopeId
): { ok: boolean; error?: string; weapons: ActiveWeaponSlot[]; scopeInventory: ScopeId[] } {
  const slot = weapons[slotIndex];
  if (!slot) {
    return { ok: false, error: 'Invalid weapon slot', weapons, scopeInventory };
  }
  if (targetScopeId === 'none') {
    return detachScopeFromWeaponSlot(weapons, slotIndex, scopeInventory);
  }
  if (!isScopeCompatible(slot.weaponId, targetScopeId)) {
    return {
      ok: false,
      error: `${SCOPES[targetScopeId]?.name || targetScopeId} tidak kompatibel dengan ${WEAPONS[slot.weaponId]?.name || slot.weaponId}`,
      weapons,
      scopeInventory,
    };
  }
  const invIdx = scopeInventory.indexOf(targetScopeId);
  if (invIdx === -1) {
    return { ok: false, error: 'Scope tidak ada di tas', weapons, scopeInventory };
  }

  const nextInventory = [...scopeInventory];
  nextInventory.splice(invIdx, 1);

  const prevScope = slot.scopeId || 'none';
  if (prevScope !== 'none') {
    nextInventory.push(prevScope);
  }

  const nextWeapons = weapons.map((w, i) =>
    i === slotIndex ? { ...w, scopeId: targetScopeId } : w
  );
  return { ok: true, weapons: nextWeapons, scopeInventory: nextInventory };
}

export function detachScopeFromWeaponSlot(
  weapons: ActiveWeaponSlot[],
  slotIndex: number,
  scopeInventory: ScopeId[]
): { ok: boolean; error?: string; weapons: ActiveWeaponSlot[]; scopeInventory: ScopeId[] } {
  const slot = weapons[slotIndex];
  if (!slot) {
    return { ok: false, error: 'Invalid weapon slot', weapons, scopeInventory };
  }
  const prevScope = slot.scopeId || 'none';
  if (prevScope === 'none') {
    return { ok: false, error: 'Tidak ada scope terpasang', weapons, scopeInventory };
  }
  const nextWeapons = weapons.map((w, i) =>
    i === slotIndex ? { ...w, scopeId: 'none' as ScopeId } : w
  );
  return {
    ok: true,
    weapons: nextWeapons,
    scopeInventory: [...scopeInventory, prevScope],
  };
}

export function pickBestCompatibleScope(weaponId: string, scopeInventory: ScopeId[]): ScopeId | null {
  const order: ScopeId[] = ['scope_4x', 'scope_3x', 'scope_2x', 'scope_1x'];
  for (const s of order) {
    if (scopeInventory.includes(s) && isScopeCompatible(weaponId, s)) {
      return s;
    }
  }
  return null;
}

export function mergeHudLayout(
  partial: Partial<HudLayoutConfig> | undefined | null,
  fallback: HudLayoutConfig
): HudLayoutConfig {
  const src = partial || {};
  return {
    fireRight: { ...fallback.fireRight, ...(src.fireRight || {}) },
    fireLeft: { ...fallback.fireLeft, ...(src.fireLeft || {}) },
    jump: { ...fallback.jump, ...(src.jump || {}) },
    crouch: { ...fallback.crouch, ...(src.crouch || {}) },
    prone: { ...fallback.prone, ...(src.prone || {}) },
    reload: { ...fallback.reload, ...(src.reload || {}) },
    aim: { ...fallback.aim, ...(src.aim || {}) },
    interact: { ...fallback.interact, ...(src.interact || {}) },
    sprint: { ...fallback.sprint, ...(src.sprint || {}) },
    grenade: { ...fallback.grenade, ...(src.grenade || {}) },
    melee: { ...fallback.melee, ...(src.melee || {}) },
    joystickPos: { ...fallback.joystickPos, ...(src.joystickPos || {}) },
    joystickSize: typeof src.joystickSize === 'number' ? src.joystickSize : fallback.joystickSize,
    joystickOpacity:
      typeof src.joystickOpacity === 'number' ? src.joystickOpacity : fallback.joystickOpacity,
  };
}

export function stepEnergyPointsConversion(params: {
  ep: number;
  hp: number;
  maxHp: number;
  dt: number;
  outsideZone: boolean;
}): { ep: number; hp: number } {
  const { ep, hp, maxHp, dt, outsideZone } = params;
  if (ep <= 0 || hp <= 0 || hp >= maxHp || dt <= 0 || outsideZone) {
    return { ep, hp };
  }
  const rate = 3.2; // EP -> HP per second
  const missingHp = maxHp - hp;
  const converted = Math.min(ep, missingHp, rate * dt);
  return {
    ep: Math.max(0, ep - converted),
    hp: Math.min(maxHp, hp + converted),
  };
}

export function computeZoneDistanceAndHeading(params: {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  zone: SafeZoneState;
}): {
  distanceToSafeEdgeMeters: number;
  distanceToNextZoneMeters: number;
  compassHeadingDeg: number;
} {
  const distFromCenter = Math.hypot(params.playerX - params.zone.centerX, params.playerZ - params.zone.centerZ);
  const distanceToSafeEdgeMeters = Math.max(0, Math.round(distFromCenter - params.zone.currentRadius));
  const distToNextCenter = Math.hypot(
    params.playerX - params.zone.nextCenterX,
    params.playerZ - params.zone.nextCenterZ
  );
  const distanceToNextZoneMeters = Math.max(0, Math.round(distToNextCenter - params.zone.targetRadius));

  // yaw = 0 faces -Z (North on Bermuda map), +PI/2 faces -X (West), -PI/2 faces +X (East)
  const rawDeg = (-params.playerYaw * 180) / Math.PI;
  const compassHeadingDeg = ((rawDeg % 360) + 360) % 360;

  return {
    distanceToSafeEdgeMeters,
    distanceToNextZoneMeters,
    compassHeadingDeg,
  };
}

export function applyConsumableHeal(params: {
  kind: 'medkit' | 'bandage';
  hp: number;
  maxHp: number;
  ep: number;
  maxEp: number;
  count: number;
}): { applied: boolean; hp: number; ep: number; count: number } {
  if (params.count <= 0) {
    return { applied: false, hp: params.hp, ep: params.ep, count: params.count };
  }
  if (params.hp >= params.maxHp && params.ep >= params.maxEp) {
    return { applied: false, hp: params.hp, ep: params.ep, count: params.count };
  }
  const hpGain = params.kind === 'medkit' ? 60 : 20;
  const epGain = params.kind === 'medkit' ? 25 : 15;
  return {
    applied: true,
    hp: Math.min(params.maxHp, params.hp + hpGain),
    ep: Math.min(params.maxEp, params.ep + epGain),
    count: params.count - 1,
  };
}

export function mergeGuestCacheIntoFreshProfile(
  fresh: PlayerProfile,
  localCache: Partial<PlayerProfile> | null | undefined
): PlayerProfile {
  if (!localCache || !localCache.isGuest) {
    return fresh;
  }
  const hasProgress =
    (localCache.totalMatches ?? 0) > 0 ||
    (localCache.ownedItems?.length ?? 0) > fresh.ownedItems.length ||
    (localCache.coins ?? fresh.coins) !== fresh.coins ||
    (localCache.diamonds ?? fresh.diamonds) !== fresh.diamonds ||
    (localCache.level ?? 1) > 1 ||
    (localCache.seasonXp ?? 0) > 0 ||
    (localCache.matchHistory?.length ?? 0) > 0;

  if (!hasProgress && !localCache.nickname) {
    return fresh;
  }

  const nextRankPoints = Math.max(fresh.rankPoints, localCache.rankPoints ?? fresh.rankPoints);
  return {
    ...fresh,
    nickname:
      fresh.nickname && fresh.nickname !== 'Survivor'
        ? fresh.nickname
        : localCache.nickname || fresh.nickname,
    level: Math.max(fresh.level, localCache.level ?? 1),
    xp: Math.max(fresh.xp, localCache.xp ?? fresh.xp),
    rankPoints: nextRankPoints,
    rankTier: normalizeRankTier(localCache.rankTier, nextRankPoints),
    coins: Math.max(fresh.coins, localCache.coins ?? fresh.coins),
    diamonds: Math.max(fresh.diamonds, localCache.diamonds ?? fresh.diamonds),
    ticketsGold: Math.max(fresh.ticketsGold, localCache.ticketsGold ?? fresh.ticketsGold),
    ticketsDiamond: Math.max(fresh.ticketsDiamond, localCache.ticketsDiamond ?? fresh.ticketsDiamond),
    ticketsEvent: Math.max(fresh.ticketsEvent ?? 0, localCache.ticketsEvent ?? fresh.ticketsEvent ?? 0),
    totalMatches: Math.max(fresh.totalMatches, localCache.totalMatches ?? 0),
    totalWins: Math.max(fresh.totalWins, localCache.totalWins ?? 0),
    totalEliminations: Math.max(fresh.totalEliminations, localCache.totalEliminations ?? 0),
    seasonNumber: localCache.seasonNumber ?? fresh.seasonNumber,
    seasonXp: Math.max(fresh.seasonXp, localCache.seasonXp ?? 0),
    seasonTier: Math.max(fresh.seasonTier, localCache.seasonTier ?? 1),
    seasonPassElite: Boolean(localCache.seasonPassElite || fresh.seasonPassElite),
    claimedSeasonTiers: Array.from(
      new Set([...fresh.claimedSeasonTiers, ...(localCache.claimedSeasonTiers || [])])
    ),
    ownedItems: Array.from(new Set([...fresh.ownedItems, ...(localCache.ownedItems || [])])),
    equipped: {
      ...fresh.equipped,
      ...(localCache.equipped || {}),
    },
    settings: sanitizePlayerSettings(localCache.settings, fresh.settings || DEFAULT_SETTINGS),
    hudLayout: mergeHudLayout(localCache.hudLayout, fresh.hudLayout),
    claimedAchievements: Array.from(
      new Set([...fresh.claimedAchievements, ...(localCache.claimedAchievements || [])])
    ),
    luckyHistory: localCache.luckyHistory?.length ? localCache.luckyHistory : fresh.luckyHistory,
    luckyMeters: localCache.luckyMeters || fresh.luckyMeters,
    luckyTotalSpins: localCache.luckyTotalSpins || fresh.luckyTotalSpins,
    luckyFavorites: localCache.luckyFavorites || fresh.luckyFavorites,
    matchHistory: localCache.matchHistory?.length ? localCache.matchHistory : fresh.matchHistory,
  };
}

