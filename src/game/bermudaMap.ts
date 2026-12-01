import type { ColliderBox } from '../engine/collision.ts';
import type { LootItemWorld } from './types.ts';

export type BermudaRegionId =
  | 'peak'
  | 'katulistiwa'
  | 'bimasakti'
  | 'kota_tua'
  | 'clock_tower'
  | 'hangar'
  | 'observatory'
  | 'sentosa';

export interface BermudaRegion {
  id: BermudaRegionId;
  name: string;
  shortName: string;
  x: number;
  z: number;
  radius: number;
  biome: string;
  landmarkName: string;
  accentHex: string;
  plazaClearRadius: number;
}

export const OCEAN_WATER_LEVEL = -0.35;

export const BERMUDA_REGIONS: BermudaRegion[] = [
  {
    id: 'peak',
    name: 'Peak',
    shortName: 'Peak',
    x: 0,
    z: -96,
    radius: 40,
    biome: 'Highland Mountain Town',
    landmarkName: 'Highland Watchpost & Manor',
    accentHex: '#cbd5e1',
    plazaClearRadius: 7.5,
  },
  {
    id: 'katulistiwa',
    name: 'Katulistiwa',
    shortName: 'Katulistiwa',
    x: 86,
    z: -62,
    radius: 38,
    biome: 'Tropical Market Village',
    landmarkName: 'Tugu Katulistiwa Arch',
    accentHex: '#10b981',
    plazaClearRadius: 9.5,
  },
  {
    id: 'bimasakti',
    name: 'Bimasakti',
    shortName: 'Bimasakti',
    x: -76,
    z: 12,
    radius: 38,
    biome: 'Modern City & Plaza',
    landmarkName: 'Bimasakti Sky Tower',
    accentHex: '#38bdf8',
    plazaClearRadius: 9.5,
  },
  {
    id: 'kota_tua',
    name: 'Kota Tua',
    shortName: 'Kota Tua',
    x: -18,
    z: 76,
    radius: 36,
    biome: 'Historic Cobble District',
    landmarkName: 'Alun-Alun Heritage Fountain',
    accentHex: '#d97706',
    plazaClearRadius: 11.0,
  },
  {
    id: 'clock_tower',
    name: 'Clock Tower',
    shortName: 'Clock Tower',
    x: 4,
    z: -12,
    radius: 34,
    biome: 'Central Citadel Plaza',
    landmarkName: 'Grand Clock Tower',
    accentHex: '#f59e0b',
    plazaClearRadius: 11.5,
  },
  {
    id: 'hangar',
    name: 'Hangar',
    shortName: 'Hangar',
    x: -94,
    z: -70,
    radius: 42,
    biome: 'Airfield & Runways',
    landmarkName: 'Runway & Control Tower',
    accentHex: '#94a3b8',
    plazaClearRadius: 9.5,
  },
  {
    id: 'observatory',
    name: 'Observatory',
    shortName: 'Observatory',
    x: 96,
    z: 12,
    radius: 36,
    biome: 'Cliff Research Facility',
    landmarkName: 'Telescope Dome & Radar',
    accentHex: '#818cf8',
    plazaClearRadius: 8.5,
  },
  {
    id: 'sentosa',
    name: 'Sentosa',
    shortName: 'Sentosa',
    x: 78,
    z: 92,
    radius: 40,
    biome: 'Coastal Resort & Pier',
    landmarkName: 'Lighthouse & Ocean Pier',
    accentHex: '#22d3ee',
    plazaClearRadius: 8.5,
  },
];

export type RoadStyle = 'asphalt' | 'cobble' | 'uphill' | 'boardwalk';

export interface BermudaRoadSegment {
  id: string;
  from: BermudaRegionId;
  to: BermudaRegionId;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  width: number;
  style: RoadStyle;
}

export const BERMUDA_ROADS: BermudaRoadSegment[] = [
  { id: 'road_ct_peak', from: 'clock_tower', to: 'peak', ax: 4, az: -12, bx: 0, bz: -96, width: 7.4, style: 'uphill' },
  { id: 'road_ct_bima', from: 'clock_tower', to: 'bimasakti', ax: 4, az: -12, bx: -76, bz: 12, width: 8.2, style: 'asphalt' },
  { id: 'road_ct_kota', from: 'clock_tower', to: 'kota_tua', ax: 4, az: -12, bx: -18, bz: 76, width: 7.4, style: 'cobble' },
  { id: 'road_ct_obs', from: 'clock_tower', to: 'observatory', ax: 4, az: -12, bx: 96, bz: 12, width: 7.2, style: 'uphill' },
  { id: 'road_ct_katu', from: 'clock_tower', to: 'katulistiwa', ax: 4, az: -12, bx: 86, bz: -62, width: 7.2, style: 'asphalt' },
  { id: 'road_peak_hangar', from: 'peak', to: 'hangar', ax: 0, az: -96, bx: -94, bz: -70, width: 7.2, style: 'uphill' },
  { id: 'road_peak_katu', from: 'peak', to: 'katulistiwa', ax: 0, az: -96, bx: 86, bz: -62, width: 7.0, style: 'asphalt' },
  { id: 'road_hangar_bima', from: 'hangar', to: 'bimasakti', ax: -94, az: -70, bx: -76, bz: 12, width: 8.2, style: 'asphalt' },
  { id: 'road_bima_kota', from: 'bimasakti', to: 'kota_tua', ax: -76, az: 12, bx: -18, bz: 76, width: 7.8, style: 'asphalt' },
  { id: 'road_kota_sentosa', from: 'kota_tua', to: 'sentosa', ax: -18, az: 76, bx: 78, bz: 92, width: 7.4, style: 'cobble' },
  { id: 'road_obs_katu', from: 'observatory', to: 'katulistiwa', ax: 96, az: 12, bx: 86, bz: -62, width: 7.0, style: 'uphill' },
  { id: 'road_obs_sentosa', from: 'observatory', to: 'sentosa', ax: 96, az: 12, bx: 78, bz: 92, width: 7.2, style: 'asphalt' },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function distPointToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

/**
 * Natural organic island shoreline radius with bays, headlands, and a southern cove for Sentosa.
 */
export function getIslandCoastRadiusAt(x: number, z: number): number {
  const angle = Math.atan2(z, x);
  const coveDip = Math.exp(-Math.pow((x - 50) / 36, 2)) * (z > 0 ? 28 : 0);
  const headland =
    174 +
    9.5 * Math.sin(angle * 2 + 0.55) +
    6.5 * Math.cos(angle * 3 - 0.7) +
    4.0 * Math.sin(angle * 5 + 1.2);
  return headland - coveDip;
}

/**
 * Natural meandering river winding from northern mountain valley (z = -158)
 * between Peak/Clock Tower/Kota Tua and Katulistiwa/Observatory/Sentosa to southern ocean cove.
 */
export function getRiverChannelAtZ(z: number): {
  centerX: number;
  halfWidth: number;
  waterY: number;
  bedDepth: number;
} {
  const centerX =
    43 + Math.sin(z * 0.027) * 10.5 + Math.cos(z * 0.015 + 0.4) * 4.5;
  const deltaFlare = smoothstep(78, 114, z) * 2.8;
  const halfWidth = 5.4 + Math.sin(z * 0.048) * 1.1 + deltaFlare;
  // River flows continuously downhill from +0.75m in the north valley to sea level (-0.35m) at the south bay
  const flowT = smoothstep(-152, 114, z);
  const waterY = 0.75 * (1 - flowT) + OCEAN_WATER_LEVEL * flowT;
  const bedDepth = 1.45 + smoothstep(70, 120, z) * 0.55;
  return { centerX, halfWidth, waterY, bedDepth };
}

export function getRiverInfoAt(x: number, z: number): {
  inBounds: boolean;
  distFromCenter: number;
  halfWidth: number;
  channelFactor: number;
  bankFactor: number;
  waterY: number;
  bedY: number;
} {
  if (z < -158 || z > 152) {
    return {
      inBounds: false,
      distFromCenter: 999,
      halfWidth: 5.5,
      channelFactor: 0,
      bankFactor: 0,
      waterY: OCEAN_WATER_LEVEL,
      bedY: OCEAN_WATER_LEVEL - 1.5,
    };
  }
  const ch = getRiverChannelAtZ(z);
  const dist = Math.abs(x - ch.centerX);
  const channelFactor = 1 - smoothstep(ch.halfWidth * 0.38, ch.halfWidth, dist);
  const bankFactor = 1 - smoothstep(ch.halfWidth, ch.halfWidth + 7.5, dist);
  return {
    inBounds: true,
    distFromCenter: dist,
    halfWidth: ch.halfWidth,
    channelFactor,
    bankFactor,
    waterY: ch.waterY,
    bedY: ch.waterY - ch.bedDepth,
  };
}

export function getBermudaRegionAt(x: number, z: number): BermudaRegion {
  let best = BERMUDA_REGIONS[0];
  let bestScore = Infinity;
  for (let i = 0; i < BERMUDA_REGIONS.length; i++) {
    const r = BERMUDA_REGIONS[i];
    const d = Math.hypot(x - r.x, z - r.z) / r.radius;
    if (d < bestScore) {
      bestScore = d;
      best = r;
    }
  }
  return best;
}

export type CardinalSide = 'N' | 'S' | 'E' | 'W';
export type BuildingWallStyle = 'plaster' | 'brick' | 'concrete' | 'wood' | 'metal' | 'glass';
export type BuildingRoofStyle = 'flat' | 'gable' | 'hip' | 'dome' | 'hangar' | 'clocktower';

export interface BermudaBuildingSpec {
  id: string;
  region: BermudaRegionId;
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h1: number;
  floors: 1 | 2;
  h2?: number;
  doorSide: CardinalSide;
  hasStairs?: boolean;
  balconySide?: CardinalSide;
  wallStyle: BuildingWallStyle;
  roofStyle: BuildingRoofStyle;
  wallTintHex?: number;
  roofTintHex?: number;
  openBay?: boolean;
  hasYard?: boolean;
}

export const BERMUDA_BUILDINGS: BermudaBuildingSpec[] = [
  // 1. PEAK (Highland mountain town, stepped ridge, manor, alpine lodge)
  {
    id: 'peak_manor',
    region: 'peak',
    name: 'Peak Highland Manor',
    x: -14,
    z: -108,
    w: 12,
    d: 10,
    h1: 3.6,
    floors: 2,
    h2: 3.2,
    doorSide: 'S',
    hasStairs: true,
    balconySide: 'S',
    wallStyle: 'plaster',
    roofStyle: 'hip',
    wallTintHex: 0xe2e8f0,
    roofTintHex: 0x991b1b,
    hasYard: true,
  },
  {
    id: 'peak_chalet',
    region: 'peak',
    name: 'Alpine Lodge',
    x: 16,
    z: -104,
    w: 9,
    d: 8,
    h1: 3.4,
    floors: 1,
    doorSide: 'W',
    wallStyle: 'wood',
    roofStyle: 'gable',
    roofTintHex: 0x475569,
    hasYard: true,
  },

  // 2. KATULISTIWA (Tropical market settlement, corner toko, residential houses, narrow alleys)
  {
    id: 'katu_toko',
    region: 'katulistiwa',
    name: 'Toko Katulistiwa',
    x: 70,
    z: -80,
    w: 10,
    d: 8,
    h1: 3.5,
    floors: 2,
    h2: 3.1,
    doorSide: 'S',
    hasStairs: true,
    balconySide: 'S',
    wallStyle: 'plaster',
    roofStyle: 'gable',
    wallTintHex: 0xfef3c7,
    roofTintHex: 0xb45309,
    hasYard: true,
  },
  {
    id: 'katu_house_east',
    region: 'katulistiwa',
    name: 'Tropical House East',
    x: 104,
    z: -66,
    w: 8.5,
    d: 7.5,
    h1: 3.3,
    floors: 1,
    doorSide: 'W',
    wallStyle: 'wood',
    roofStyle: 'hip',
    roofTintHex: 0x065f46,
    hasYard: true,
  },
  {
    id: 'katu_house_south',
    region: 'katulistiwa',
    name: 'Alleyway Residence',
    x: 104,
    z: -46,
    w: 8,
    d: 7,
    h1: 3.2,
    floors: 1,
    doorSide: 'N',
    wallStyle: 'plaster',
    roofStyle: 'gable',
    wallTintHex: 0xd1fae5,
    roofTintHex: 0x92400e,
    hasYard: true,
  },

  // 3. BIMASAKTI (Modern city: apartments, glass tech office, boulevard & parking)
  {
    id: 'bima_apartment',
    region: 'bimasakti',
    name: 'Bimasakti Apartments',
    x: -96,
    z: -2,
    w: 12,
    d: 10,
    h1: 3.6,
    floors: 2,
    h2: 3.4,
    doorSide: 'E',
    hasStairs: true,
    balconySide: 'E',
    wallStyle: 'concrete',
    roofStyle: 'flat',
    wallTintHex: 0xdbeafe,
    hasYard: true,
  },
  {
    id: 'bima_office',
    region: 'bimasakti',
    name: 'Bimasakti Tech Office',
    x: -58,
    z: -12,
    w: 11,
    d: 9,
    h1: 3.6,
    floors: 2,
    h2: 3.4,
    doorSide: 'S',
    hasStairs: true,
    balconySide: 'S',
    wallStyle: 'glass',
    roofStyle: 'flat',
    wallTintHex: 0x93c5fd,
    hasYard: false,
  },

  // 4. KOTA TUA (Historic district, heritage manor, classic south house, stone alley archive)
  {
    id: 'kotatua_heritage',
    region: 'kota_tua',
    name: 'Gedung Sejarah Kota Tua',
    x: -36,
    z: 74,
    w: 12,
    d: 9,
    h1: 3.8,
    floors: 2,
    h2: 3.3,
    doorSide: 'E',
    hasStairs: true,
    balconySide: 'E',
    wallStyle: 'brick',
    roofStyle: 'hip',
    wallTintHex: 0xfed7aa,
    roofTintHex: 0x7c2d12,
    hasYard: true,
  },
  {
    id: 'kotatua_classic_s',
    region: 'kota_tua',
    name: 'Rumah Klasik Selatan',
    x: -10,
    z: 94,
    w: 9,
    d: 7.5,
    h1: 3.4,
    floors: 1,
    doorSide: 'N',
    wallStyle: 'plaster',
    roofStyle: 'gable',
    wallTintHex: 0xfef08a,
    roofTintHex: 0x9a3412,
    hasYard: true,
  },
  {
    id: 'kotatua_archive',
    region: 'kota_tua',
    name: 'Alley Stone House',
    x: -36,
    z: 92,
    w: 8.5,
    d: 7.5,
    h1: 3.4,
    floors: 1,
    doorSide: 'E',
    wallStyle: 'brick',
    roofStyle: 'gable',
    roofTintHex: 0x78350f,
    hasYard: true,
  },

  // 5. CLOCK TOWER (Grand clock tower + plaza flanking halls clear of all 5 spoke roads)
  {
    id: 'ct_grand_tower',
    region: 'clock_tower',
    name: 'Grand Clock Tower',
    x: 4,
    z: -12,
    w: 9,
    d: 9,
    h1: 3.8,
    floors: 2,
    h2: 3.4,
    doorSide: 'S',
    hasStairs: true,
    balconySide: 'S',
    wallStyle: 'brick',
    roofStyle: 'clocktower',
    wallTintHex: 0xe7e5e4,
    hasYard: false,
  },
  {
    id: 'ct_west_hall',
    region: 'clock_tower',
    name: 'Clock Plaza West Hall',
    x: -16,
    z: -24,
    w: 9,
    d: 8,
    h1: 3.5,
    floors: 2,
    h2: 3.2,
    doorSide: 'E',
    hasStairs: true,
    balconySide: 'E',
    wallStyle: 'plaster',
    roofStyle: 'hip',
    wallTintHex: 0xf1f5f9,
    roofTintHex: 0x334155,
    hasYard: true,
  },
  {
    id: 'ct_east_house',
    region: 'clock_tower',
    name: 'Clock Plaza East Quarters',
    x: 18,
    z: 6,
    w: 8.5,
    d: 7.5,
    h1: 3.4,
    floors: 1,
    doorSide: 'W',
    wallStyle: 'plaster',
    roofStyle: 'gable',
    wallTintHex: 0xe2e8f0,
    roofTintHex: 0x475569,
    hasYard: true,
  },

  // 6. HANGAR (Airfield: 2 open-bay hangars, cargo warehouse, glass ATC tower)
  {
    id: 'hangar_bay_a',
    region: 'hangar',
    name: 'Main Aircraft Hangar A',
    x: -114,
    z: -84,
    w: 14,
    d: 16,
    h1: 5.2,
    floors: 1,
    doorSide: 'E',
    openBay: true,
    wallStyle: 'metal',
    roofStyle: 'hangar',
    wallTintHex: 0xcbd5e1,
    hasYard: false,
  },
  {
    id: 'hangar_bay_b',
    region: 'hangar',
    name: 'Maintenance Hangar B',
    x: -114,
    z: -56,
    w: 13,
    d: 14,
    h1: 4.8,
    floors: 1,
    doorSide: 'E',
    openBay: true,
    wallStyle: 'metal',
    roofStyle: 'hangar',
    wallTintHex: 0x94a3b8,
    hasYard: false,
  },
  {
    id: 'hangar_cargo_wh',
    region: 'hangar',
    name: 'Airfield Cargo Warehouse',
    x: -72,
    z: -90,
    w: 12,
    d: 9,
    h1: 3.8,
    floors: 2,
    h2: 3.2,
    doorSide: 'S',
    hasStairs: true,
    balconySide: 'S',
    wallStyle: 'concrete',
    roofStyle: 'flat',
    wallTintHex: 0xe2e8f0,
    hasYard: false,
  },
  {
    id: 'hangar_atc',
    region: 'hangar',
    name: 'Air Traffic Control Building',
    x: -72,
    z: -52,
    w: 8,
    d: 8,
    h1: 3.8,
    floors: 2,
    h2: 3.6,
    doorSide: 'W',
    hasStairs: true,
    balconySide: 'W',
    wallStyle: 'glass',
    roofStyle: 'flat',
    wallTintHex: 0xbae6fd,
    hasYard: false,
  },

  // 7. OBSERVATORY (Research dome, telescope, science lab wing)
  {
    id: 'obs_dome_hall',
    region: 'observatory',
    name: 'Main Observatory Dome',
    x: 104,
    z: 6,
    w: 12,
    d: 12,
    h1: 4.2,
    floors: 1,
    doorSide: 'W',
    wallStyle: 'metal',
    roofStyle: 'dome',
    wallTintHex: 0xe0e7ff,
    hasYard: false,
  },
  {
    id: 'obs_lab_wing',
    region: 'observatory',
    name: 'Astrophysics Laboratory',
    x: 76,
    z: 26,
    w: 11,
    d: 8.5,
    h1: 3.5,
    floors: 2,
    h2: 3.2,
    doorSide: 'N',
    hasStairs: true,
    balconySide: 'E',
    wallStyle: 'concrete',
    roofStyle: 'flat',
    wallTintHex: 0xc7d2fe,
    hasYard: false,
  },

  // 8. SENTOSA (Coastal resort hotel, villa, seaside restaurant cleanly above beach tide & clear of river bank)
  {
    id: 'sentosa_hotel',
    region: 'sentosa',
    name: 'Sentosa Grand Resort Hotel',
    x: 72,
    z: 74,
    w: 13,
    d: 9,
    h1: 3.6,
    floors: 2,
    h2: 3.4,
    doorSide: 'S',
    hasStairs: true,
    balconySide: 'S',
    wallStyle: 'plaster',
    roofStyle: 'hip',
    wallTintHex: 0xfef3c7,
    roofTintHex: 0x0e7490,
    hasYard: true,
  },
  {
    id: 'sentosa_villa',
    region: 'sentosa',
    name: 'Oceanfront Villa',
    x: 96,
    z: 84,
    w: 8.5,
    d: 7.5,
    h1: 3.3,
    floors: 1,
    doorSide: 'W',
    wallStyle: 'plaster',
    roofStyle: 'hip',
    wallTintHex: 0xfefce8,
    roofTintHex: 0x0284c7,
    hasYard: true,
  },
  {
    id: 'sentosa_resto',
    region: 'sentosa',
    name: 'Seaside Restaurant',
    x: 84,
    z: 96,
    w: 8.5,
    d: 6.5,
    h1: 3.3,
    floors: 1,
    doorSide: 'N',
    openBay: true,
    wallStyle: 'wood',
    roofStyle: 'gable',
    roofTintHex: 0x0369a1,
    hasYard: false,
  },
];

export interface BermudaBridgeSpec {
  id: string;
  roadId: string;
  x: number;
  z: number;
  yaw: number;
  length: number;
  width: number;
  deckY: number;
  style: 'concrete' | 'stone' | 'timber';
}

function computeRoadRiverBridge(road: BermudaRoadSegment, style: BermudaBridgeSpec['style']): BermudaBridgeSpec {
  // Parametric intersection of segment A->B with getRiverChannelAtZ
  let bestT = 0.5;
  let bestDiff = Infinity;
  for (let i = 10; i <= 90; i++) {
    const t = i / 100;
    const px = road.ax + (road.bx - road.ax) * t;
    const pz = road.az + (road.bz - road.az) * t;
    const ch = getRiverChannelAtZ(pz);
    const diff = Math.abs(px - ch.centerX);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestT = t;
    }
  }
  const cx = road.ax + (road.bx - road.ax) * bestT;
  const cz = road.az + (road.bz - road.az) * bestT;
  const yaw = Math.atan2(road.bx - road.ax, road.bz - road.az);
  const ch = getRiverChannelAtZ(cz);
  // Account for diagonal road crossing angle so bridge spans full river channel + banks
  const xSpanFactor = Math.max(0.55, Math.abs(Math.sin(yaw)));
  const length = Math.max(20, (ch.halfWidth * 2 + 8.5) / xSpanFactor);
  const deckY = Number((ch.waterY + 1.95).toFixed(2));
  return {
    id: `bridge_${road.id}`,
    roadId: road.id,
    x: Number(cx.toFixed(2)),
    z: Number(cz.toFixed(2)),
    yaw,
    length: Number(length.toFixed(2)),
    width: Number((road.width + 0.6).toFixed(2)),
    deckY,
    style,
  };
}

export const BERMUDA_BRIDGES: BermudaBridgeSpec[] = [
  computeRoadRiverBridge(BERMUDA_ROADS.find((r) => r.id === 'road_peak_katu')!, 'stone'),
  computeRoadRiverBridge(BERMUDA_ROADS.find((r) => r.id === 'road_ct_katu')!, 'concrete'),
  computeRoadRiverBridge(BERMUDA_ROADS.find((r) => r.id === 'road_ct_obs')!, 'concrete'),
  computeRoadRiverBridge(BERMUDA_ROADS.find((r) => r.id === 'road_kota_sentosa')!, 'stone'),
];

/**
 * Pure ground-elevation heightfield before river carving and bridge pads,
 * used both to keep banks balanced and sculpt smooth terrain.
 */
function baseLandHeightAt(x: number, z: number): number {
  const distFromCenter = Math.hypot(x, z);
  const coastR = getIslandCoastRadiusAt(x, z);

  // Sentosa southern sandy beach gradient dipping smoothly into ocean below z > 103
  const sentosaShoreFactor =
    x > 26 && x < 130 ? smoothstep(103, 123, z) : 0;

  // Natural Peak Mountain Massif (terraced town plateau at y~12.2 + organic multi-peak north ridges)
  const peakTownDist = Math.hypot(x - 0, z + 96);
  const peakMassif = (1 - smoothstep(16, 48, peakTownDist)) * 11.2;
  const ridgeNorth = (1 - smoothstep(6, 32, Math.hypot(x + 12, z + 128))) * 11.4;
  const ridgeEast = (1 - smoothstep(5, 26, Math.hypot(x - 24, z + 120))) * 8.0;
  const ridgeWest = (1 - smoothstep(6, 28, Math.hypot(x + 34, z + 112))) * 6.2;

  // Natural Observatory Eastern Cliff Bluff + back coastal crag
  const obsDist = Math.hypot(x - 96, z - 12);
  const obsPlateau = (1 - smoothstep(15, 40, obsDist)) * 7.6;
  const obsCrag = (1 - smoothstep(5, 22, Math.hypot(x - 124, z - 6))) * 5.4;

  // Katulistiwa rolling tropical rise + NE foothills
  const katuDist = Math.hypot(x - 86, z + 62);
  const katuRise = (1 - smoothstep(16, 38, katuDist)) * 2.1;
  const neHill = (1 - smoothstep(6, 28, Math.hypot(x - 120, z + 96))) * 6.2;

  // Gentle organic island undulation
  const rolling =
    Math.sin(x * 0.032 + 0.4) * Math.cos(z * 0.034 - 0.2) * 0.62 +
    Math.sin((x + z) * 0.022) * 0.32;

  let inlandY =
    2.05 +
    rolling +
    peakMassif +
    ridgeNorth +
    ridgeEast +
    ridgeWest +
    obsPlateau +
    obsCrag +
    katuRise +
    neHill;

  if (sentosaShoreFactor > 0) {
    inlandY = inlandY * (1 - sentosaShoreFactor) + -2.15 * sentosaShoreFactor;
  }

  // Smooth coastal beach & underwater seabed falloff
  if (distFromCenter > coastR - 14) {
    const seaT = smoothstep(coastR - 14, coastR + 26, distFromCenter);
    const deepBed = -3.4;
    const coastY = inlandY * (1 - seaT) + deepBed * seaT;
    return sentosaShoreFactor > 0 ? Math.min(inlandY, coastY) : coastY;
  }

  return inlandY;
}

function getTargetBuildingPadY(spec: BermudaBuildingSpec): number {
  return Number(baseLandHeightAt(spec.x, spec.z).toFixed(3));
}

const BUILDING_PAD_CACHE = new Map<string, number>();
for (const b of BERMUDA_BUILDINGS) {
  BUILDING_PAD_CACHE.set(b.id, getTargetBuildingPadY(b));
}

export function getBuildingGroundY(spec: BermudaBuildingSpec): number {
  return BUILDING_PAD_CACHE.get(spec.id) ?? baseLandHeightAt(spec.x, spec.z);
}

/**
 * Analytic continuous island heightfield:
 * - Natural mountain ridges & foothills
 * - Smoothly leveled regional plazas, runway, and building + yard + porch pads (zero floating foundations)
 * - Meandering river channel carved cleanly to riverBedY
 * - Gentle sandy beach & coastal seabed falloff
 */
export function groundHeightAt(x: number, z: number): number {
  let y = baseLandHeightAt(x, z);

  // 1. Smoothly flatten regional landmark plazas first
  for (let i = 0; i < BERMUDA_REGIONS.length; i++) {
    const reg = BERMUDA_REGIONS[i];
    const d = Math.hypot(x - reg.x, z - reg.z);
    if (d < reg.plazaClearRadius + 3.5) {
      const regPad = baseLandHeightAt(reg.x, reg.z);
      const blend = 1 - smoothstep(reg.plazaClearRadius - 1.5, reg.plazaClearRadius + 3.5, d);
      y = y * (1 - blend) + regPad * blend;
    }
  }

  // 2. Smoothly flatten Hangar runway apron (-92, -70) so aircraft & runway sit flat
  const rwx = Math.max(0, Math.abs(x + 92) - 10);
  const rwz = Math.max(0, Math.abs(z + 70) - 33);
  const rwDist = Math.hypot(rwx, rwz);
  if (rwDist < 5.5) {
    const rwBlend = 1 - smoothstep(0, 5.5, rwDist);
    y = y * (1 - rwBlend) + 2.2 * rwBlend;
  }

  // 3. Smoothly flatten building + balcony + stair + yard footprint to exact pad height
  for (let i = 0; i < BERMUDA_BUILDINGS.length; i++) {
    const b = BERMUDA_BUILDINGS[i];
    const padHalfW = b.w * 0.5 + 3.2;
    const padHalfD = b.d * 0.5 + 3.2;
    const dx = Math.max(0, Math.abs(x - b.x) - padHalfW);
    const dz = Math.max(0, Math.abs(z - b.z) - padHalfD);
    const edgeDist = Math.hypot(dx, dz);
    if (edgeDist < 3.6) {
      const padY = getBuildingGroundY(b);
      const blend = 1 - smoothstep(0, 3.6, edgeDist);
      y = y * (1 - blend) + padY * blend;
    }
  }

  // 4. Carve meandering river channel smoothly into terrain
  const distFromCenter = Math.hypot(x, z);
  const coastR = getIslandCoastRadiusAt(x, z);
  if (distFromCenter < coastR + 12) {
    const riv = getRiverInfoAt(x, z);
    if (riv.inBounds && riv.bankFactor > 0) {
      const bankShoulderY = Math.min(y, riv.waterY + 0.72);
      y = y * (1 - riv.bankFactor * 0.85) + bankShoulderY * (riv.bankFactor * 0.85);
      if (riv.channelFactor > 0) {
        y = y * (1 - riv.channelFactor) + riv.bedY * riv.channelFactor;
      }
    }
  }

  return y;
}

/**
 * Returns water surface height at (x, z) if covered by ocean or river, else null.
 */
export function waterHeightAt(x: number, z: number): number | null {
  const gy = groundHeightAt(x, z);
  const distFromCenter = Math.hypot(x, z);
  const coastR = getIslandCoastRadiusAt(x, z);
  if (distFromCenter >= coastR - 6 && gy < OCEAN_WATER_LEVEL + 0.02) {
    return OCEAN_WATER_LEVEL;
  }
  const riv = getRiverInfoAt(x, z);
  if (riv.inBounds && riv.distFromCenter < riv.halfWidth + 0.6 && gy < riv.waterY + 0.02) {
    return Math.max(OCEAN_WATER_LEVEL, riv.waterY);
  }
  if (gy < OCEAN_WATER_LEVEL - 0.02) {
    return OCEAN_WATER_LEVEL;
  }
  return null;
}

export interface FurnitureSpec {
  id: string;
  kind: 'table' | 'crate' | 'shelf' | 'console' | 'bed' | 'counter';
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  yaw: number;
}

/**
 * Generates collision-safe interior furniture positioned neatly against walls
 * and strictly clear of doorways and building wall AABBs.
 */
export function getBuildingFurnitureSpecs(spec: BermudaBuildingSpec): FurnitureSpec[] {
  const items: FurnitureSpec[] = [];
  const wallMargin = 0.82;
  const hw = spec.w * 0.5 - wallMargin;
  const hd = spec.d * 0.5 - wallMargin;

  // Place primary prop away from doorway side
  const tableX = spec.doorSide === 'W' ? hw * 0.45 : -hw * 0.45;
  const tableZ = spec.doorSide === 'N' ? hd * 0.45 : -hd * 0.45;
  items.push({
    id: `${spec.id}_table`,
    kind: spec.region === 'katulistiwa' ? 'counter' : 'table',
    x: spec.x + tableX,
    z: spec.z + tableZ,
    w: 1.7,
    d: 0.95,
    h: 0.78,
    yaw: 0,
  });

  // Wall shelf / supply crate anchored safely in opposite rear corner
  const crateX = spec.doorSide === 'E' ? -hw * 0.6 : hw * 0.6;
  const crateZ = spec.doorSide === 'S' ? -hd * 0.55 : hd * 0.55;
  items.push({
    id: `${spec.id}_crate`,
    kind: spec.region === 'sentosa' || spec.region === 'peak' ? 'bed' : 'crate',
    x: spec.x + crateX,
    z: spec.z + crateZ,
    w: 1.15,
    d: 1.15,
    h: 0.85,
    yaw: 0,
  });

  if (spec.region === 'observatory' || spec.region === 'bimasakti' || spec.region === 'hangar') {
    const consoleZ = spec.doorSide === 'N' ? hd * 0.62 : -hd * 0.62;
    items.push({
      id: `${spec.id}_console`,
      kind: 'console',
      x: spec.x,
      z: spec.z + consoleZ,
      w: 2.2,
      d: 0.85,
      h: 1.1,
      yaw: 0,
    });
  }

  return items;
}

/**
 * Generates exact AABB colliders for an enterable building:
 * - Solid masonry foundation anchored to baseGy - 2.6 (zero floating on any terrain)
 * - Ground floor walls with wide open doorway + lintel above doorway + front porch steps
 * - Walkable second floor slab + connected exterior stairs + balcony + protective railings
 * - Roof slab collider
 */
export function buildEnterableBuildingColliders(
  spec: BermudaBuildingSpec,
  baseGy: number
): ColliderBox[] {
  const cols: ColliderBox[] = [];
  const wallT = 0.42;
  const doorWidth = spec.openBay ? Math.min(spec.w, spec.d) * 0.58 : 2.6;
  const doorHeight = spec.openBay ? Math.min(spec.h1 - 0.35, 3.6) : 2.45;
  const floor1Top = baseGy + 0.24;
  const floor2Base = baseGy + spec.h1;
  const floor2Top = floor2Base + 0.24;
  const totalH = spec.floors === 2 ? spec.h1 + (spec.h2 || 3.2) + 0.24 : spec.h1;
  const roofTop = baseGy + totalH;

  // 1. Ground slab foundation (always grounded below deepest nearby terrain, walkable interior floor)
  cols.push({
    minX: spec.x - spec.w * 0.5,
    maxX: spec.x + spec.w * 0.5,
    minZ: spec.z - spec.d * 0.5,
    maxZ: spec.z + spec.d * 0.5,
    minY: baseGy - 2.6,
    maxY: floor1Top,
    walkable: true,
    tag: `${spec.id}_foundation`,
  });

  // Walkable front entry porch step
  const porchW = Math.min(doorWidth + 0.8, 3.4);
  const porchDepth = 1.25;
  if (spec.doorSide === 'S' || spec.doorSide === 'N') {
    const sign = spec.doorSide === 'S' ? 1 : -1;
    const pz0 = sign > 0 ? spec.z + spec.d * 0.5 : spec.z - spec.d * 0.5 - porchDepth;
    cols.push({
      minX: spec.x - porchW * 0.5,
      maxX: spec.x + porchW * 0.5,
      minZ: pz0,
      maxZ: pz0 + porchDepth,
      minY: baseGy - 1.2,
      maxY: baseGy + 0.14,
      walkable: true,
      tag: `${spec.id}_porch`,
    });
  } else {
    const sign = spec.doorSide === 'E' ? 1 : -1;
    const px0 = sign > 0 ? spec.x + spec.w * 0.5 : spec.x - spec.w * 0.5 - porchDepth;
    cols.push({
      minX: px0,
      maxX: px0 + porchDepth,
      minZ: spec.z - porchW * 0.5,
      maxZ: spec.z + porchW * 0.5,
      minY: baseGy - 1.2,
      maxY: baseGy + 0.14,
      walkable: true,
      tag: `${spec.id}_porch`,
    });
  }

  // Wall segment helper
  const addWallSegment = (
    side: CardinalSide,
    minY: number,
    maxY: number,
    hasDoor: boolean
  ) => {
    const hw = spec.w * 0.5;
    const hd = spec.d * 0.5;
    if (side === 'N' || side === 'S') {
      const cz = side === 'N' ? spec.z - hd + wallT * 0.5 : spec.z + hd - wallT * 0.5;
      if (!hasDoor) {
        cols.push({
          minX: spec.x - hw,
          maxX: spec.x + hw,
          minZ: cz - wallT * 0.5,
          maxZ: cz + wallT * 0.5,
          minY,
          maxY,
          walkable: false,
          tag: `${spec.id}_wall_${side}`,
        });
      } else {
        const segW = (spec.w - doorWidth) * 0.5;
        if (segW > 0.2) {
          cols.push(
            {
              minX: spec.x - hw,
              maxX: spec.x - hw + segW,
              minZ: cz - wallT * 0.5,
              maxZ: cz + wallT * 0.5,
              minY,
              maxY,
              walkable: false,
              tag: `${spec.id}_wall_${side}_L`,
            },
            {
              minX: spec.x + hw - segW,
              maxX: spec.x + hw,
              minZ: cz - wallT * 0.5,
              maxZ: cz + wallT * 0.5,
              minY,
              maxY,
              walkable: false,
              tag: `${spec.id}_wall_${side}_R`,
            }
          );
        }
        if (baseGy + doorHeight < maxY - 0.15) {
          cols.push({
            minX: spec.x - doorWidth * 0.5,
            maxX: spec.x + doorWidth * 0.5,
            minZ: cz - wallT * 0.5,
            maxZ: cz + wallT * 0.5,
            minY: baseGy + doorHeight,
            maxY,
            walkable: false,
            tag: `${spec.id}_lintel_${side}`,
          });
        }
      }
    } else {
      const cx = side === 'W' ? spec.x - hw + wallT * 0.5 : spec.x + hw - wallT * 0.5;
      if (!hasDoor) {
        cols.push({
          minX: cx - wallT * 0.5,
          maxX: cx + wallT * 0.5,
          minZ: spec.z - hd,
          maxZ: spec.z + hd,
          minY,
          maxY,
          walkable: false,
          tag: `${spec.id}_wall_${side}`,
        });
      } else {
        const segD = (spec.d - doorWidth) * 0.5;
        if (segD > 0.2) {
          cols.push(
            {
              minX: cx - wallT * 0.5,
              maxX: cx + wallT * 0.5,
              minZ: spec.z - hd,
              maxZ: spec.z - hd + segD,
              minY,
              maxY,
              walkable: false,
              tag: `${spec.id}_wall_${side}_N`,
            },
            {
              minX: cx - wallT * 0.5,
              maxX: cx + wallT * 0.5,
              minZ: spec.z + hd - segD,
              maxZ: spec.z + hd,
              minY,
              maxY,
              walkable: false,
              tag: `${spec.id}_wall_${side}_S`,
            }
          );
        }
        if (baseGy + doorHeight < maxY - 0.15) {
          cols.push({
            minX: cx - wallT * 0.5,
            maxX: cx + wallT * 0.5,
            minZ: spec.z - doorWidth * 0.5,
            maxZ: spec.z + doorWidth * 0.5,
            minY: baseGy + doorHeight,
            maxY,
            walkable: false,
            tag: `${spec.id}_lintel_${side}`,
          });
        }
      }
    }
  };

  (['N', 'S', 'E', 'W'] as CardinalSide[]).forEach((side) => {
    addWallSegment(side, baseGy, floor2Base, side === spec.doorSide);
  });

  if (spec.floors === 2) {
    cols.push({
      minX: spec.x - spec.w * 0.5,
      maxX: spec.x + spec.w * 0.5,
      minZ: spec.z - spec.d * 0.5,
      maxZ: spec.z + spec.d * 0.5,
      minY: floor2Base,
      maxY: floor2Top,
      walkable: true,
      tag: `${spec.id}_floor2`,
    });

    const balconySide = spec.balconySide || spec.doorSide;
    (['N', 'S', 'E', 'W'] as CardinalSide[]).forEach((side) => {
      if (side === balconySide) {
        const hw = spec.w * 0.5;
        const hd = spec.d * 0.5;
        if (side === 'N' || side === 'S') {
          const cz = side === 'N' ? spec.z - hd + wallT * 0.5 : spec.z + hd - wallT * 0.5;
          const doorW = 2.4;
          const segW = (spec.w - doorW) * 0.5;
          cols.push(
            { minX: spec.x - hw, maxX: spec.x - hw + segW, minZ: cz - wallT * 0.5, maxZ: cz + wallT * 0.5, minY: floor2Top, maxY: roofTop, walkable: false, tag: `${spec.id}_f2_${side}_L` },
            { minX: spec.x + hw - segW, maxX: spec.x + hw, minZ: cz - wallT * 0.5, maxZ: cz + wallT * 0.5, minY: floor2Top, maxY: roofTop, walkable: false, tag: `${spec.id}_f2_${side}_R` }
          );
        } else {
          const cx = side === 'W' ? spec.x - hw + wallT * 0.5 : spec.x + hw - wallT * 0.5;
          const doorD = 2.4;
          const segD = (spec.d - doorD) * 0.5;
          cols.push(
            { minX: cx - wallT * 0.5, maxX: cx + wallT * 0.5, minZ: spec.z - hd, maxZ: spec.z - hd + segD, minY: floor2Top, maxY: roofTop, walkable: false, tag: `${spec.id}_f2_${side}_N` },
            { minX: cx - wallT * 0.5, maxX: cx + wallT * 0.5, minZ: spec.z + hd - segD, maxZ: spec.z + hd, minY: floor2Top, maxY: roofTop, walkable: false, tag: `${spec.id}_f2_${side}_S` }
          );
        }
      } else {
        addWallSegment(side, floor2Top, roofTop, false);
      }
    });

    const bDepth = 2.4;
    if (balconySide === 'N' || balconySide === 'S') {
      const sign = balconySide === 'S' ? 1 : -1;
      const bMinZ = sign > 0 ? spec.z + spec.d * 0.5 : spec.z - spec.d * 0.5 - bDepth;
      const bMaxZ = sign > 0 ? spec.z + spec.d * 0.5 + bDepth : spec.z - spec.d * 0.5;
      cols.push({
        minX: spec.x - spec.w * 0.48,
        maxX: spec.x + spec.w * 0.48,
        minZ: bMinZ,
        maxZ: bMaxZ,
        minY: floor2Base,
        maxY: floor2Top,
        walkable: true,
        tag: `${spec.id}_balcony`,
      });
      const railZ = sign > 0 ? bMaxZ - 0.14 : bMinZ + 0.14;
      cols.push({
        minX: spec.x - spec.w * 0.48,
        maxX: spec.x + spec.w * 0.48,
        minZ: railZ - 0.14,
        maxZ: railZ + 0.14,
        minY: floor2Top,
        maxY: floor2Top + 0.95,
        walkable: false,
        tag: `${spec.id}_balcony_rail`,
      });
    } else {
      const sign = balconySide === 'E' ? 1 : -1;
      const bMinX = sign > 0 ? spec.x + spec.w * 0.5 : spec.x - spec.w * 0.5 - bDepth;
      const bMaxX = sign > 0 ? spec.x + spec.w * 0.5 + bDepth : spec.x - spec.w * 0.5;
      cols.push({
        minX: bMinX,
        maxX: bMaxX,
        minZ: spec.z - spec.d * 0.48,
        maxZ: spec.z + spec.d * 0.48,
        minY: floor2Base,
        maxY: floor2Top,
        walkable: true,
        tag: `${spec.id}_balcony`,
      });
      const railX = sign > 0 ? bMaxX - 0.14 : bMinX + 0.14;
      cols.push({
        minX: railX - 0.14,
        maxX: railX + 0.14,
        minZ: spec.z - spec.d * 0.48,
        maxZ: spec.z + spec.d * 0.48,
        minY: floor2Top,
        maxY: floor2Top + 0.95,
        walkable: false,
        tag: `${spec.id}_balcony_rail`,
      });
    }

    // Connected exterior stairs positioned cleanly along the outer balcony edge so they terminate flush onto the balcony
    if (spec.hasStairs) {
      const steps = 8;
      const risePerStep = (floor2Top - floor1Top) / steps;
      const stepW = 1.65;
      const stepRun = 0.68;
      if (balconySide === 'N' || balconySide === 'S') {
        const sign = balconySide === 'S' ? 1 : -1;
        const startX = spec.x + spec.w * 0.46 - steps * stepRun;
        const stairZ = sign > 0 ? spec.z + spec.d * 0.5 + bDepth * 0.5 : spec.z - spec.d * 0.5 - bDepth * 0.5;
        for (let s = 0; s < steps; s++) {
          cols.push({
            minX: startX + s * stepRun,
            maxX: startX + (s + 1) * stepRun + 0.08,
            minZ: stairZ - stepW * 0.5,
            maxZ: stairZ + stepW * 0.5,
            minY: baseGy - 0.4,
            maxY: floor1Top + (s + 1) * risePerStep,
            walkable: true,
            tag: `${spec.id}_stair_${s}`,
          });
        }
      } else {
        const sign = balconySide === 'E' ? 1 : -1;
        const startZ = spec.z + spec.d * 0.46 - steps * stepRun;
        const stairX = sign > 0 ? spec.x + spec.w * 0.5 + bDepth * 0.5 : spec.x - spec.w * 0.5 - bDepth * 0.5;
        for (let s = 0; s < steps; s++) {
          cols.push({
            minX: stairX - stepW * 0.5,
            maxX: stairX + stepW * 0.5,
            minZ: startZ + s * stepRun,
            maxZ: startZ + (s + 1) * stepRun + 0.08,
            minY: baseGy - 0.4,
            maxY: floor1Top + (s + 1) * risePerStep,
            walkable: true,
            tag: `${spec.id}_stair_${s}`,
          });
        }
      }
    }
  }

  // Roof slab collider
  cols.push({
    minX: spec.x - spec.w * 0.5 - 0.2,
    maxX: spec.x + spec.w * 0.5 + 0.2,
    minZ: spec.z - spec.d * 0.5 - 0.2,
    maxZ: spec.z + spec.d * 0.5 + 0.2,
    minY: roofTop - 0.25,
    maxY: roofTop + 0.35,
    walkable: spec.roofStyle === 'flat',
    tag: `${spec.id}_roof`,
  });

  // Interior furniture colliders (kept clear of doorway & walls)
  for (const furn of getBuildingFurnitureSpecs(spec)) {
    cols.push({
      minX: furn.x - furn.w * 0.5,
      maxX: furn.x + furn.w * 0.5,
      minZ: furn.z - furn.d * 0.5,
      maxZ: furn.z + furn.d * 0.5,
      minY: floor1Top,
      maxY: floor1Top + furn.h,
      walkable: furn.kind === 'crate' || furn.kind === 'table',
      tag: furn.id,
    });
  }

  return cols;
}

/**
 * Generates oriented AABB approximations / walkable ramp & deck colliders for a river bridge
 * plus deep piers anchored into the riverbed and guardrails along both sides.
 */
export function buildBridgeColliders(bridge: BermudaBridgeSpec): ColliderBox[] {
  const cols: ColliderBox[] = [];
  const halfL = bridge.length * 0.5;
  const halfW = bridge.width * 0.5;
  const sinY = Math.sin(bridge.yaw);
  const cosY = Math.cos(bridge.yaw);

  // Sample walkable deck in overlapping step-strips along bridge axis so rotated bridges have exact collision
  const strips = 6;
  const stripLen = bridge.length / strips;
  const subHalf = Math.max(halfW * 0.68, stripLen * 0.62);
  for (let i = 0; i < strips; i++) {
    const along = -halfL + (i + 0.5) * stripLen;
    const sx = bridge.x + sinY * along;
    const sz = bridge.z + cosY * along;
    cols.push({
      minX: sx - subHalf,
      maxX: sx + subHalf,
      minZ: sz - subHalf,
      maxZ: sz + subHalf,
      minY: bridge.deckY - 0.5,
      maxY: bridge.deckY + 0.14,
      walkable: true,
      tag: `${bridge.id}_deck_${i}`,
    });

    // Side guardrails along bridge edges
    const perpX = cosY;
    const perpZ = -sinY;
    const railOffset = halfW - 0.18;
    for (const side of [-1, 1]) {
      const rx = sx + perpX * railOffset * side;
      const rz = sz + perpZ * railOffset * side;
      cols.push({
        minX: rx - 0.45,
        maxX: rx + 0.45,
        minZ: rz - 0.45,
        maxZ: rz + 0.45,
        minY: bridge.deckY + 0.14,
        maxY: bridge.deckY + 1.05,
        walkable: false,
        tag: `${bridge.id}_rail_${i}_${side}`,
      });
    }
  }

  // Approach ramps at both ends connecting bank terrain smoothly up to bridge.deckY
  const rampSteps = 4;
  const rampLen = 4.5;
  for (const endSign of [-1, 1]) {
    const bankEdgeX = bridge.x + sinY * (halfL + rampLen) * endSign;
    const bankEdgeZ = bridge.z + cosY * (halfL + rampLen) * endSign;
    const bankY = groundHeightAt(bankEdgeX, bankEdgeZ);
    for (let s = 0; s < rampSteps; s++) {
      const t = (s + 0.5) / rampSteps;
      const along = (halfL + rampLen * (1 - t)) * endSign;
      const rx = bridge.x + sinY * along;
      const rz = bridge.z + cosY * along;
      const ry = bankY * (1 - t) + (bridge.deckY + 0.12) * t;
      const boxHalf = Math.max(halfW * 0.65, 1.3);
      cols.push({
        minX: rx - boxHalf,
        maxX: rx + boxHalf,
        minZ: rz - boxHalf,
        maxZ: rz + boxHalf,
        minY: ry - 1.5,
        maxY: ry,
        walkable: true,
        tag: `${bridge.id}_ramp_${endSign}_${s}`,
      });
    }
  }

  return cols;
}

export const BERMUDA_BOT_PATROL_WAYPOINTS: { x: number; z: number; region: BermudaRegionId }[] = [
  { x: 4, z: -26, region: 'clock_tower' },
  { x: -10, z: 2, region: 'clock_tower' },
  { x: 0, z: -86, region: 'peak' },
  { x: -12, z: -90, region: 'peak' },
  { x: 84, z: -60, region: 'katulistiwa' },
  { x: 74, z: -54, region: 'katulistiwa' },
  { x: -72, z: 8, region: 'bimasakti' },
  { x: -82, z: 22, region: 'bimasakti' },
  { x: -14, z: 74, region: 'kota_tua' },
  { x: -24, z: 68, region: 'kota_tua' },
  { x: -92, z: -68, region: 'hangar' },
  { x: -96, z: -80, region: 'hangar' },
  { x: 88, z: 10, region: 'observatory' },
  { x: 96, z: 22, region: 'observatory' },
  { x: 76, z: 94, region: 'sentosa' },
  { x: 84, z: 100, region: 'sentosa' },
];

export const BERMUDA_LOOT_DEFS: Omit<LootItemWorld, 'id' | 'y'>[] = [
  // Central Clock Tower & nearby drop plaza
  { x: 4, z: -12, kind: 'weapon', weaponId: 'vx47', label: 'VX-47 Striker (Clock Tower)' },
  { x: 4, z: -23, kind: 'scope', scopeId: 'scope_2x', label: '2x Tactical Prism (Clock Tower)' },
  { x: -16, z: -24, kind: 'armor', tier: 2, label: 'Tactical Armor Lv.2 (Plaza)' },
  { x: 18, z: 6, kind: 'medkit', amount: 1, label: 'Field Medkit (East Quarters)' },
  { x: 4, z: 6, kind: 'weapon', weaponId: 'kestrel9', label: 'Kestrel-9 Vector (Courtyard)' },
  { x: -4, z: 2, kind: 'scope', scopeId: 'scope_1x', label: '1x Red Dot Sight' },

  // Peak
  { x: -14, z: -108, kind: 'weapon', weaponId: 'longbow9', label: 'Longbow X9 (Peak Manor)' },
  { x: -6, z: -90, kind: 'scope', scopeId: 'scope_4x', label: '4x Precision ACOG (Peak)' },
  { x: 16, z: -104, kind: 'helmet', tier: 3, label: 'Combat Helmet Lv.3 (Alpine Lodge)' },
  { x: 2, z: -84, kind: 'backpack', tier: 3, label: 'Backpack Lv.3 (Peak Ridge)' },

  // Katulistiwa
  { x: 86, z: -62, kind: 'weapon', weaponId: 'vx47', label: 'VX-47 Striker (Pasar Katulistiwa)' },
  { x: 70, z: -80, kind: 'armor', tier: 2, label: 'Tactical Armor Lv.2 (Toko)' },
  { x: 104, z: -66, kind: 'medkit', amount: 2, label: 'Field Medkit x2 (Katulistiwa)' },
  { x: 80, z: -54, kind: 'ammo', amount: 60, ammoType: '5.56mm', label: '5.56mm Ammo (60)' },

  // Bimasakti
  { x: -96, z: -2, kind: 'weapon', weaponId: 'kestrel9', label: 'Kestrel-9 Vector (Apartments)' },
  { x: -58, z: -12, kind: 'scope', scopeId: 'scope_3x', label: '3x BDC Recon Scope (Tech Office)' },
  { x: -76, z: 12, kind: 'crate', tier: 3, label: 'Bimasakti Supply Crate' },
  { x: -82, z: 28, kind: 'backpack', tier: 2, label: 'Backpack Lv.2 (Parking Lot)' },

  // Kota Tua
  { x: -36, z: 74, kind: 'weapon', weaponId: 'brimstone12', label: 'Brimstone S12 (Gedung Sejarah)' },
  { x: -18, z: 76, kind: 'armor', tier: 2, label: 'Tactical Armor Lv.2 (Alun-Alun)' },
  { x: -10, z: 94, kind: 'scope', scopeId: 'scope_2x', label: '2x Tactical Prism (Kota Tua)' },
  { x: -36, z: 92, kind: 'throwable', amount: 2, label: 'Pulse Frag x2 (Gang Batu)' },

  // Hangar
  { x: -114, z: -84, kind: 'crate', tier: 3, label: 'Hangar Bay Supply Crate' },
  { x: -114, z: -56, kind: 'weapon', weaponId: 'vx47', label: 'VX-47 Striker (Hangar B)' },
  { x: -72, z: -90, kind: 'helmet', tier: 2, label: 'Combat Helmet Lv.2 (Cargo)' },
  { x: -92, z: -70, kind: 'ammo', amount: 60, ammoType: '9mm', label: '9mm Ammo (60)' },
  { x: -72, z: -52, kind: 'scope', scopeId: 'scope_3x', label: '3x BDC Recon Scope (ATC)' },

  // Observatory
  { x: 104, z: 6, kind: 'weapon', weaponId: 'longbow9', label: 'Longbow X9 (Observatory Dome)' },
  { x: 96, z: 10, kind: 'scope', scopeId: 'scope_4x', label: '4x Precision ACOG (Observatory)' },
  { x: 76, z: 26, kind: 'armor', tier: 3, label: 'Titan Armor Lv.3 (Research Lab)' },
  { x: 88, z: 6, kind: 'medkit', amount: 2, label: 'Field Medkit x2 (Observatory)' },

  // Sentosa
  { x: 72, z: 74, kind: 'weapon', weaponId: 'vx47', label: 'VX-47 Striker (Sentosa Hotel)' },
  { x: 96, z: 84, kind: 'helmet', tier: 3, label: 'Combat Helmet Lv.3 (Villa)' },
  { x: 78, z: 120, kind: 'crate', tier: 3, label: 'Pier Supply Crate (Sentosa)' },
  { x: 84, z: 96, kind: 'scope', scopeId: 'scope_1x', label: '1x Red Dot Sight (Seaside Resto)' },
  { x: 78, z: 102, kind: 'backpack', tier: 2, label: 'Backpack Lv.2 (Sentosa Beach)' },
];

export interface BermudaAuditReport {
  passed: boolean;
  issues: string[];
  checkedBuildings: number;
  checkedBridges: number;
  checkedRoads: number;
  checkedWaypoints: number;
}

/**
 * Automated Quality Control Audit:
 * Inspects buildings, foundations, interiors/furniture, stairs, roads, river, bridges, coastline, and waypoints
 * to catch floating structures, water-covered roads/houses, overlapping footprints, or terrain gaps.
 */
export function auditBermudaEnvironment(): BermudaAuditReport {
  const issues: string[] = [];

  // 1. Building ground alignment, water safety, furniture clearance, stair continuity, and non-overlap
  for (let i = 0; i < BERMUDA_BUILDINGS.length; i++) {
    const b = BERMUDA_BUILDINGS[i];
    const padGy = getBuildingGroundY(b);
    const corners: [number, number][] = [
      [b.x - b.w * 0.5, b.z - b.d * 0.5],
      [b.x + b.w * 0.5, b.z - b.d * 0.5],
      [b.x - b.w * 0.5, b.z + b.d * 0.5],
      [b.x + b.w * 0.5, b.z + b.d * 0.5],
    ];
    for (const [cx, cz] of corners) {
      const cy = groundHeightAt(cx, cz);
      if (Math.abs(cy - padGy) > 0.35) {
        issues.push(`Building ${b.id} corner (${cx}, ${cz}) uneven ground diff=${Math.abs(cy - padGy).toFixed(2)}`);
      }
      if (waterHeightAt(cx, cz) !== null) {
        issues.push(`Building ${b.id} corner (${cx}, ${cz}) overlaps water!`);
      }
    }
    if (waterHeightAt(b.x, b.z) !== null) {
      issues.push(`Building ${b.id} sits in water!`);
    }

    // Check building-to-building overlap (including balcony extrusion)
    const padA = b.floors === 2 ? 2.6 : 0.4;
    for (let j = i + 1; j < BERMUDA_BUILDINGS.length; j++) {
      const o = BERMUDA_BUILDINGS[j];
      const padB = o.floors === 2 ? 2.6 : 0.4;
      const minGapX = b.w * 0.5 + o.w * 0.5 + Math.max(padA, padB) * 0.5;
      const minGapZ = b.d * 0.5 + o.d * 0.5 + Math.max(padA, padB) * 0.5;
      if (Math.abs(b.x - o.x) < minGapX && Math.abs(b.z - o.z) < minGapZ) {
        issues.push(`Buildings ${b.id} and ${o.id} overlap or sit too close`);
      }
    }

    // Check furniture stays strictly inside interior walls
    const furns = getBuildingFurnitureSpecs(b);
    for (const f of furns) {
      if (
        Math.abs(f.x - b.x) + f.w * 0.5 > b.w * 0.5 - 0.45 ||
        Math.abs(f.z - b.z) + f.d * 0.5 > b.d * 0.5 - 0.45
      ) {
        issues.push(`Furniture ${f.id} penetrates exterior wall of ${b.id}`);
      }
    }

    // Check stair step continuity & floor2 connection
    const cols = buildEnterableBuildingColliders(b, padGy);
    const foundation = cols.find((c) => c.tag === `${b.id}_foundation`);
    if (!foundation || (foundation.minY ?? 0) > padGy - 1.5) {
      issues.push(`Building ${b.id} lacks deep foundation`);
    }
    if (b.floors === 2 && b.hasStairs) {
      const stairs = cols.filter((c) => c.tag?.includes('_stair_'));
      if (stairs.length !== 8) {
        issues.push(`Building ${b.id} missing complete staircase steps`);
      } else {
        let prevMax = padGy + 0.24;
        for (const st of stairs) {
          if (st.maxY - prevMax > 0.58) {
            issues.push(`Building ${b.id} stair step rise too steep (${(st.maxY - prevMax).toFixed(2)}m)`);
          }
          prevMax = st.maxY;
        }
      }
    }
  }

  // 2. Check river bridges clear river water and link valid bank terrain
  for (const br of BERMUDA_BRIDGES) {
    const ch = getRiverChannelAtZ(br.z);
    if (br.deckY < ch.waterY + 1.0) {
      issues.push(`Bridge ${br.id} deck (${br.deckY}) too low over river (${ch.waterY})`);
    }
    const sinY = Math.sin(br.yaw);
    const cosY = Math.cos(br.yaw);
    const halfL = br.length * 0.5 + 3.0;
    const endA = groundHeightAt(br.x - sinY * halfL, br.z - cosY * halfL);
    const endB = groundHeightAt(br.x + sinY * halfL, br.z + cosY * halfL);
    if (endA < ch.waterY + 0.1 || endB < ch.waterY + 0.1) {
      issues.push(`Bridge ${br.id} end does not reach dry bank`);
    }
  }

  // 3. Check trimmed road ribbons do not run inside building interiors or get submerged in river without a bridge
  for (const rd of BERMUDA_ROADS) {
    const fromReg = BERMUDA_REGIONS.find((r) => r.id === rd.from);
    const toReg = BERMUDA_REGIONS.find((r) => r.id === rd.to);
    const steps = 40;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = rd.ax + (rd.bx - rd.ax) * t;
      const pz = rd.az + (rd.bz - rd.az) * t;
      // Road ribbons visibly trim inside circular regional plazas (where ct_grand_tower sits)
      if (fromReg && Math.hypot(px - fromReg.x, pz - fromReg.z) < fromReg.plazaClearRadius) continue;
      if (toReg && Math.hypot(px - toReg.x, pz - toReg.z) < toReg.plazaClearRadius) continue;

      const wY = waterHeightAt(px, pz);
      if (wY !== null) {
        const coveredByBridge = BERMUDA_BRIDGES.some(
          (br) => Math.hypot(px - br.x, pz - br.z) <= br.length * 0.5 + 3.5
        );
        if (!coveredByBridge) {
          issues.push(`Road ${rd.id} at (${px.toFixed(1)}, ${pz.toFixed(1)}) enters water without a bridge`);
        }
      }
      for (const b of BERMUDA_BUILDINGS) {
        if (Math.abs(px - b.x) < b.w * 0.5 && Math.abs(pz - b.z) < b.d * 0.5) {
          issues.push(`Road ${rd.id} passes through building ${b.id}`);
        }
      }
    }
  }

  // 4. Check patrol waypoints are on dry walkable ground
  for (const wp of BERMUDA_BOT_PATROL_WAYPOINTS) {
    if (waterHeightAt(wp.x, wp.z) !== null) {
      issues.push(`Patrol waypoint (${wp.x}, ${wp.z}) in ${wp.region} sits in water`);
    }
  }

  return {
    passed: issues.length === 0,
    issues,
    checkedBuildings: BERMUDA_BUILDINGS.length,
    checkedBridges: BERMUDA_BRIDGES.length,
    checkedRoads: BERMUDA_ROADS.length,
    checkedWaypoints: BERMUDA_BOT_PATROL_WAYPOINTS.length,
  };
}
