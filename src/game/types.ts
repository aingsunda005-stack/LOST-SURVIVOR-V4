export type GameScreen =
  | 'boot'
  | 'login'
  | 'entering_lobby'
  | 'lobby'
  | 'character'
  | 'shop'
  | 'vault'
  | 'pet'
  | 'weapons'
  | 'events'
  | 'lucky_royale'
  | 'cloud_download'
  | 'season_pass'
  | 'leaderboard'
  | 'friends'
  | 'profile'
  | 'mail'
  | 'settings'
  | 'matchmaking'
  | 'match_loading'
  | 'playing'
  | 'paused'
  | 'gameover';

export type CloudPackCategory =
  | 'CORE PACK'
  | 'BERMUDA MAP PACK'
  | 'HD TEXTURE PACK'
  | 'CHARACTER PACK'
  | 'WEAPON PACK'
  | 'AUDIO PACK'
  | 'SAKURA SEASON PACK';

export type CloudPackStatus =
  | 'not_downloaded'
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'verifying'
  | 'installing'
  | 'installed'
  | 'update_available'
  | 'error';

export type NetworkConnectionType = 'wifi' | 'cellular' | 'offline';

export interface CloudResourcePack {
  id: string;
  name: string;
  description: string;
  category: CloudPackCategory;
  version: string;
  sizeBytes: number;
  sha256: string;
  required: boolean;
  iconKey:
    | 'core'
    | 'maps'
    | 'bermuda'
    | 'texture'
    | 'character'
    | 'weapon'
    | 'audio'
    | 'sakura';
  downloadUrl: string;
  androidTargetPath: string;
  gameFeatureImpact: string;
}

export interface CloudDownloadSettings {
  autoDownloadWifi: boolean;
  wifiOnly: boolean;
  allowCellular: boolean;
  autoDownloadOnLobby: boolean;
  simulatedNetwork: 'auto' | NetworkConnectionType;
  simulatedQuotaBytes: number | null;
}

export interface CloudPackRuntimeState {
  packId: string;
  status: CloudPackStatus;
  downloadedBytes: number;
  totalBytes: number;
  speedBytesPerSec: number;
  etaSeconds: number | null;
  installedVersion: string | null;
  installedAt: string | null;
  installedSha256: string | null;
  errorMessage: string | null;
  lastCorruptTest?: boolean;
}

export interface CloudStorageSnapshot {
  totalCatalogBytes: number;
  installedBytes: number;
  partialBytes: number;
  availableBytes: number;
  quotaBytes: number;
}

export type GameMode = 'Classic' | 'Ranked' | 'Training Ground';
export type TeamSize = 'Solo' | 'Duo' | 'Squad';
export type AuthProviderType = 'guest' | 'google' | 'facebook' | 'vk' | 'x';
export type RankTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond' | 'Heroic' | 'Master';

export type GraphicsPreset = 'Smooth' | 'Standard' | 'Low' | 'Medium' | 'High' | 'Ultra';
export type SkyWeatherPreset = 'Clear Sky' | 'Cloudy Sky' | 'Overcast Sky' | 'Sunset' | 'Night Sky';
export type ShadowQuality = 'Off' | 'Low' | 'Medium' | 'High';
export type TextureQuality = 'Low' | 'Medium' | 'High';
export type EffectsQuality = 'Low' | 'Medium' | 'High' | 'Ultra';
export type FpsLimitOption = 20 | 30 | 40 | 60 | 90;
export type DeviceTier = 'low' | 'mid' | 'high' | 'ultra';
export type LanguageCode = 'id' | 'en';
export type BotDifficulty = 'Easy' | 'Normal' | 'Hard';

export interface DeviceCapabilities {
  platform: 'android' | 'ios' | 'desktop' | 'unknown';
  androidVersion: number | null;
  androidApiLevel: number | null;
  isAndroid10Plus: boolean;
  ramGb: number;
  ramTier: '2GB' | '3GB' | '4GB+';
  cpuCores: number;
  screenWidth: number;
  screenHeight: number;
  aspectRatioLabel: '16:9' | '18:9' | '19:9' | '20:9' | 'Custom';
  isLandscape: boolean;
  devicePixelRatio: number;
  gpuRenderer: string;
  graphicsApi: 'WebGL 2 / OpenGL ES 3.0' | 'WebGL 1 / OpenGL ES 2.0' | 'Software / Fallback';
  isSoftwareRenderer: boolean;
  maxTextureSize: number;
  supportsHighRefresh: boolean;
  supportsMsaa: boolean;
  recommendedTier: DeviceTier;
  recommendedLowEndMode: boolean;
}

export type WeaponCategory =
  | 'Assault Rifle'
  | 'SMG'
  | 'Shotgun'
  | 'Sniper'
  | 'Pistol'
  | 'Melee'
  | 'Throwable';

export type ScopeId = 'none' | 'scope_1x' | 'scope_2x' | 'scope_3x' | 'scope_4x';

export interface ScopeDef {
  id: ScopeId;
  name: string;
  shortLabel: string;
  zoomMultiplier: number;
  sensitivityScale: number;
  reticleStyle: 'iron' | 'red_dot' | '2x' | '3x' | '4x';
  compatibleCategories: WeaponCategory[];
  description: string;
  accentColor: string;
}

export interface WeaponDef {
  id: string;
  name: string;
  category: WeaponCategory;
  damage: number;
  headshotMultiplier: number;
  fireRateMs: number;
  magazineSize: number;
  reloadTimeMs: number;
  range: number;
  spread: number;
  adsZoom: number;
  compatibleScopes: ScopeId[];
  pellets?: number;
  projectileSpeed: number;
  ammoType: '5.56mm' | '9mm' | '12G' | '.308' | 'None' | 'Explosive';
  colorPrimary: number;
  colorAccent: number;
}

export type ItemCategory =
  | 'Character'
  | 'Outfit'
  | 'Weapon Skin'
  | 'Emote'
  | 'Backpack'
  | 'Parachute'
  | 'Vehicle'
  | 'Pet';

export type Rarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';

export interface CatalogItem {
  id: string;
  name: string;
  category: ItemCategory;
  rarity: Rarity;
  priceCoins?: number;
  priceDiamonds?: number;
  description: string;
  primaryColor: string;
  accentColor: string;
  slot?:
    | 'character'
    | 'top'
    | 'pants'
    | 'shoes'
    | 'hat'
    | 'hair'
    | 'face'
    | 'gloves'
    | 'armor'
    | 'accessory'
    | 'weaponSkin'
    | 'emote'
    | 'backpack'
    | 'parachute'
    | 'vehicle'
    | 'pet';
  characterId?: string;
}

export interface CharacterDef {
  id: string;
  gender: 'male' | 'female';
  name: string;
  codename: string;
  role: string;
  passiveName: string;
  passiveDesc: string;
  primaryColor: string;
  accentColor: string;
  visorColor: string;
}

export interface SeasonRewardDef {
  label: string;
  coins?: number;
  diamonds?: number;
  ticketsGold?: number;
  ticketsDiamond?: number;
  itemId?: string;
}

export interface SeasonPassTierDef {
  tier: number;
  xpThreshold: number;
  freeReward: SeasonRewardDef;
  eliteReward: SeasonRewardDef;
}

export type HudPresetId = 'default' | 'two_finger' | 'three_finger' | 'four_finger';

export interface HudButtonLayout {
  xPct: number; // 0..100 from left
  yPct: number; // 0..100 from top
  size: number; // scale 0.7..1.5
  opacity: number; // 0.3..1.0
}

export interface HudLayoutConfig {
  fireRight: HudButtonLayout;
  fireLeft: HudButtonLayout;
  jump: HudButtonLayout;
  crouch: HudButtonLayout;
  prone: HudButtonLayout;
  reload: HudButtonLayout;
  aim: HudButtonLayout;
  interact: HudButtonLayout;
  sprint: HudButtonLayout;
  grenade: HudButtonLayout;
  melee: HudButtonLayout;
  joystickPos: { xPct: number; yPct: number };
  joystickSize: number;
  joystickOpacity: number;
}

export interface PlayerSettings {
  graphicsPreset: GraphicsPreset;
  shadowQuality: ShadowQuality;
  textureQuality: TextureQuality;
  effectsQuality?: EffectsQuality;
  particleDensity?: number; // 0.25..1.25
  renderDistance: number; // 120..360
  antiAliasing: boolean;
  fpsLimit: FpsLimitOption;
  resolutionScale: number; // 0.55..1.0
  autoLowEndMode?: boolean;
  adaptiveFps?: boolean;
  dynamicResolution?: boolean;
  vsyncEnabled?: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  uiVolume: number;
  voiceVolume: number;
  cameraSensitivity: number;
  aimSensitivity: number;
  gyroEnabled: boolean;
  language: LanguageCode;
  showLeftFireButton: boolean;
  autoSprint: boolean;
  privacyHideMatchHistory: boolean;
  botDifficulty?: BotDifficulty;
  skyPreset?: SkyWeatherPreset;
  dynamicSkyCycle?: boolean;
}

export interface EquippedLoadout {
  characterId: string;
  topId: string;
  pantsId: string;
  shoesId: string;
  hatId: string;
  hairId?: string;
  faceId?: string;
  glovesId?: string;
  armorId?: string;
  accessoryId?: string;
  weaponSkinId: string;
  emoteId: string;
  backpackId: string;
  parachuteId: string;
  vehicleId: string;
  petId?: string;
  lobbyWeaponId?: string;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  kind: 'daily' | 'sakura';
  metric: 'totalMatches' | 'totalWins' | 'totalEliminations' | 'level' | 'seasonXp' | 'ownedCount';
  target: number;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardTicketsGold?: number;
  rewardSeasonXp?: number;
}

export interface MatchHistoryEntry {
  id: string;
  mode: GameMode | 'Battle Royale';
  teamSize?: TeamSize;
  placement: number;
  totalPlayers: number;
  eliminations: number;
  damageDealt: number;
  survivalSeconds: number;
  xpEarned: number;
  coinsEarned: number;
  rankDelta: number;
  validatedByServer?: boolean;
  timestamp: string;
}

export type LuckyRoyaleCategoryId =
  | 'luck_royale'
  | 'token_wheel'
  | 'booyah_pass'
  | 'incubator'
  | 'weapon_royale'
  | 'diamond_royale'
  | 'gold_royale';

export interface LuckyHistoryEntry {
  id: string;
  pool: string;
  itemId: string;
  itemName: string;
  rarity: Rarity;
  timestamp: string;
  isGrandPrize?: boolean;
  isDuplicate?: boolean;
  refundCoins?: number;
}

export interface LuckyRoyalePrizeEntry {
  itemId: string;
  weight: number;
  dropRatePct: number;
  isGrandPrize?: boolean;
  isBundlePiece?: boolean;
}

export interface LuckyRoyaleEventDef {
  id: LuckyRoyaleCategoryId;
  menuLabel: string;
  headerTitle: string;
  eventTitle: string;
  eventSubtitle: string;
  badgeText?: string;
  bundleName: string;
  bundleDescription: string;
  durationDays: number;
  currency: 'diamonds' | 'coins';
  ticketField: 'ticketsEvent' | 'ticketsDiamond' | 'ticketsGold';
  ticketLabel: string;
  costSingle: number;
  costTenPlusOne: number;
  pityTarget: number;
  themeAccent: string;
  sidebarStyle: 'gold' | 'slate' | 'amber' | 'violet' | 'cyan' | 'emerald' | 'crimson';
  previewWeaponId: string;
  showcaseEquipped: EquippedLoadout;
  partnerEquipped: EquippedLoadout;
  bundleItemIds: string[];
  pool: LuckyRoyalePrizeEntry[];
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  target: number;
  metric: 'totalMatches' | 'totalWins' | 'totalEliminations' | 'level';
  rewardCoins: number;
  rewardDiamonds: number;
}

export interface PlayerProfile {
  uid: string;
  playerCode: string;
  nickname: string;
  email: string;
  isGuest: boolean;
  authProvider: AuthProviderType;
  level: number;
  xp: number;
  rankTier: RankTier;
  rankPoints: number;
  coins: number;
  diamonds: number;
  ticketsGold: number;
  ticketsDiamond: number;
  ticketsEvent?: number;
  totalMatches: number;
  totalWins: number;
  totalEliminations: number;
  seasonNumber: number;
  seasonXp: number;
  seasonTier: number;
  seasonPassElite: boolean;
  claimedSeasonTiers: string[];
  ownedItems: string[];
  equipped: EquippedLoadout;
  settings: PlayerSettings;
  hudLayout: HudLayoutConfig;
  claimedAchievements: string[];
  luckyHistory: LuckyHistoryEntry[];
  luckyMeters?: Record<string, number>;
  luckyTotalSpins?: Record<string, number>;
  luckyFavorites?: string[];
  matchHistory: MatchHistoryEntry[];
}

export interface LeaderboardEntry {
  uid: string;
  playerCode: string;
  nickname: string;
  level: number;
  rankTier: RankTier;
  rankPoints: number;
  totalWins: number;
  totalEliminations: number;
  characterId: string;
  seasonNumber?: number;
}

export interface PartyMember {
  uid: string;
  nickname: string;
  level: number;
  characterId: string;
  ready: boolean;
  isLeader: boolean;
  isBot?: boolean;
  voiceActive?: boolean;
  pingMs?: number;
}

export interface PartyState {
  partyId: string;
  leaderUid: string;
  mode: GameMode;
  teamSize: TeamSize;
  status: 'open' | 'matchmaking' | 'in_match';
  members: PartyMember[];
}

export interface FriendEntry {
  uid: string;
  playerCode: string;
  nickname: string;
  level: number;
  status: 'online' | 'in_lobby' | 'in_match' | 'offline';
  characterId: string;
  rankTier: string;
}

export interface FriendRequestEntry {
  id: string;
  fromUid: string;
  fromNickname: string;
  toUid: string;
  toNickname: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface PartyInviteEntry {
  id: string;
  partyId: string;
  fromUid: string;
  fromNickname: string;
  toUid: string;
  mode: GameMode;
  teamSize?: TeamSize;
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
  createdAt: string;
}

export interface MailEntry {
  id: string;
  title: string;
  body: string;
  rewardCoins: number;
  rewardDiamonds: number;
  claimed: boolean;
  createdAt: string;
}

export interface SafeZoneState {
  phase: number;
  centerX: number;
  centerZ: number;
  currentRadius: number;
  targetRadius: number;
  nextCenterX: number;
  nextCenterZ: number;
  phaseTimeRemaining: number;
  isShrinking: boolean;
  damagePerSecond: number;
}

export interface FlightPath {
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  altitude: number;
  durationSec: number;
}

export type DropPhase = 'aircraft' | 'skydiving' | 'parachute' | 'grounded';

export interface LootItemWorld {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: 'weapon' | 'ammo' | 'armor' | 'helmet' | 'medkit' | 'bandage' | 'backpack' | 'throwable' | 'crate' | 'scope';
  weaponId?: string;
  scopeId?: ScopeId;
  tier?: 1 | 2 | 3;
  amount?: number;
  ammoType?: string;
  label: string;
}

export interface ActiveWeaponSlot {
  weaponId: string;
  ammoInMag: number;
  reserveAmmo: number;
  scopeId?: ScopeId;
}

export interface CombatantSnapshot {
  id: string;
  uid?: string;
  nickname: string;
  isLocal: boolean;
  isBot: boolean;
  teamId: string;
  characterId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  helmet: number;
  stance: 'stand' | 'crouch' | 'prone' | 'downed' | 'eliminated' | 'driving';
  weaponId: string;
  scopeId?: ScopeId;
  kills: number;
  shooting: boolean;
}

export interface MatchHudSnapshot {
  aliveCount: number;
  totalCount: number;
  kills: number;
  damageDealt: number;
  hp: number;
  maxHp: number;
  ep: number;
  maxEp: number;
  armor: number;
  armorTier: number;
  helmet: number;
  helmetTier: number;
  backpackTier: number;
  medkits: number;
  bandages: number;
  throwables: number;
  stamina: number;
  stance: 'stand' | 'crouch' | 'prone' | 'downed' | 'driving';
  reviveProgress: number;
  weapons: ActiveWeaponSlot[];
  activeSlotIndex: number;
  activeScopeId: ScopeId;
  scopeInventory: ScopeId[];
  adsTransition: number;
  effectiveZoom: number;
  aimSensitivityScale: number;
  isReloading: boolean;
  reloadProgress: number;
  isEquipping: boolean;
  isAiming: boolean;
  isSprinting: boolean;
  dropPhase: DropPhase;
  introCountdownSec: number;
  introSubtitle: string;
  altitudeMeters: number;
  canJumpFromPlane: boolean;
  canDeployParachute: boolean;
  flightPath: FlightPath | null;
  nearbyLoot: LootItemWorld | null;
  nearbyReviveTarget: { id: string; nickname: string } | null;
  nearbyVehicle: boolean;
  inVehicle: boolean;
  safeZone: SafeZoneState;
  outsideZone: boolean;
  nextZoneDistanceMeters: number;
  compassHeadingDeg: number;
  timeOfDayLabel: string;
  pingMs: number;
  killFeed: { id: string; killer: string; victim: string; weapon: string; ts: number }[];
  playerPos: { x: number; z: number; yaw: number };
  currentRegionName: string;
  teammates: {
    id: string;
    index: number;
    nickname: string;
    x: number;
    z: number;
    hp: number;
    maxHp: number;
    stance: string;
    distanceMeters: number;
    voiceActive?: boolean;
  }[];
  gunfirePings: { x: number; z: number; ts: number }[];
  supplyDrops: { id: string; x: number; z: number }[];
  matchElapsedSec: number;
}
