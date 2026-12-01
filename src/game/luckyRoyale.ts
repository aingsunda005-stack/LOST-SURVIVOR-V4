import { CATALOG_ITEMS } from './catalog.ts';
import type {
  CatalogItem,
  EquippedLoadout,
  LuckyHistoryEntry,
  LuckyRoyaleCategoryId,
  LuckyRoyaleEventDef,
  PlayerProfile,
} from './types.ts';

export const LUCKY_ROYALE_EVENTS: LuckyRoyaleEventDef[] = [
  {
    id: 'luck_royale',
    menuLabel: 'LUCK ROYALE',
    headerTitle: 'LUCK ROYALE',
    eventTitle: 'SHADOW STRIKE',
    eventSubtitle: 'MILIKI SEKARANG!',
    badgeText: 'NEW',
    bundleName: 'Shadow Strike Bundle',
    bundleDescription: 'Buka untuk mendapatkan semua item di bundle Shadow Strike!',
    durationDays: 12,
    currency: 'diamonds',
    ticketField: 'ticketsEvent',
    ticketLabel: 'Tiket Event',
    costSingle: 25,
    costTenPlusOne: 250,
    pityTarget: 100,
    themeAccent: '#a855f7',
    sidebarStyle: 'gold',
    previewWeaponId: 'vx47',
    showcaseEquipped: {
      characterId: 'char_nyx',
      topId: 'top_shadow_strike',
      pantsId: 'pants_shadow_strike',
      shoesId: 'shoes_shadow_strike',
      hatId: 'hat_shadow_hair',
      weaponSkinId: 'wskin_shadow_dragon',
      emoteId: 'emote_shadow_surge',
      backpackId: 'pack_shadow_aura',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_sandrunner',
    },
    partnerEquipped: {
      characterId: 'char_lyra',
      topId: 'top_valkyrie_violet',
      pantsId: 'pants_shadow_strike',
      shoesId: 'shoes_shadow_strike',
      hatId: 'hat_valkyrie_ponytail',
      weaponSkinId: 'wskin_shadow_dragon',
      emoteId: 'emote_victory_flex',
      backpackId: 'pack_shadow_aura',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_sandrunner',
    },
    bundleItemIds: [
      'top_shadow_strike',
      'pants_shadow_strike',
      'shoes_shadow_strike',
      'hat_shadow_hair',
      'pack_shadow_aura',
    ],
    pool: [
      { itemId: 'top_shadow_strike', weight: 8, dropRatePct: 8, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'hat_shadow_hair', weight: 9, dropRatePct: 9, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'pack_shadow_aura', weight: 10, dropRatePct: 10, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'pants_shadow_strike', weight: 18, dropRatePct: 18, isBundlePiece: true },
      { itemId: 'shoes_shadow_strike', weight: 21, dropRatePct: 21, isBundlePiece: true },
      { itemId: 'top_valkyrie_violet', weight: 16, dropRatePct: 16 },
      { itemId: 'emote_shadow_surge', weight: 18, dropRatePct: 18 },
    ],
  },
  {
    id: 'token_wheel',
    menuLabel: 'TOKEN WHEEL',
    headerTitle: 'TOKEN WHEEL',
    eventTitle: 'HYPER CUBE',
    eventSubtitle: 'PUTAR & TUKAR!',
    badgeText: 'HOT',
    bundleName: 'Hyper Cube Void Bundle',
    bundleDescription: 'Kumpulkan perlengkapan teknologi sian-perak dari Token Wheel!',
    durationDays: 9,
    currency: 'diamonds',
    ticketField: 'ticketsEvent',
    ticketLabel: 'Tiket Token',
    costSingle: 20,
    costTenPlusOne: 200,
    pityTarget: 80,
    themeAccent: '#38bdf8',
    sidebarStyle: 'slate',
    previewWeaponId: 'kestrel9',
    showcaseEquipped: {
      characterId: 'char_nyx',
      topId: 'top_arctic_ops',
      pantsId: 'pants_cobalt_strike',
      shoesId: 'shoes_shadow_strike',
      hatId: 'hat_shadow_hair',
      weaponSkinId: 'wskin_token_void',
      emoteId: 'emote_victory_flex',
      backpackId: 'pack_token_cube',
      parachuteId: 'chute_apex_wing',
      vehicleId: 'veh_phantom_gt',
    },
    partnerEquipped: {
      characterId: 'char_kael',
      topId: 'top_vanguard',
      pantsId: 'pants_cobalt_strike',
      shoesId: 'shoes_combat',
      hatId: 'hat_none',
      weaponSkinId: 'wskin_token_void',
      emoteId: 'emote_salute',
      backpackId: 'pack_token_cube',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_phantom_gt',
    },
    bundleItemIds: [
      'pack_token_cube',
      'wskin_token_void',
      'top_arctic_ops',
      'pants_cobalt_strike',
      'veh_phantom_gt',
    ],
    pool: [
      { itemId: 'pack_token_cube', weight: 10, dropRatePct: 10, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'wskin_token_void', weight: 12, dropRatePct: 12, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'top_arctic_ops', weight: 18, dropRatePct: 18, isBundlePiece: true },
      { itemId: 'pants_cobalt_strike', weight: 24, dropRatePct: 24, isBundlePiece: true },
      { itemId: 'veh_phantom_gt', weight: 18, dropRatePct: 18, isBundlePiece: true },
      { itemId: 'chute_apex_wing', weight: 18, dropRatePct: 18 },
    ],
  },
  {
    id: 'booyah_pass',
    menuLabel: 'BOOYAH PASS',
    headerTitle: 'BOOYAH PASS',
    eventTitle: 'SAKURA STRIKE',
    eventSubtitle: 'SEASON 1 EXCLUSIVE',
    badgeText: 'S1',
    bundleName: 'Sakura Striker Bundle',
    bundleDescription: 'Dapatkan setelan Sakura Striker & aksesoris Season 1 secara langsung!',
    durationDays: 18,
    currency: 'diamonds',
    ticketField: 'ticketsDiamond',
    ticketLabel: 'Tiket Pass',
    costSingle: 30,
    costTenPlusOne: 300,
    pityTarget: 70,
    themeAccent: '#fb7185',
    sidebarStyle: 'crimson',
    previewWeaponId: 'vx47',
    showcaseEquipped: {
      characterId: 'char_lyra',
      topId: 'top_booyah_sakura',
      pantsId: 'pants_shadow_strike',
      shoesId: 'shoes_titan_greaves',
      hatId: 'hat_beret_gold',
      weaponSkinId: 'wskin_solar_flare',
      emoteId: 'emote_victory_flex',
      backpackId: 'pack_valkyrie',
      parachuteId: 'chute_apex_wing',
      vehicleId: 'veh_sandrunner',
    },
    partnerEquipped: {
      characterId: 'char_kael',
      topId: 'top_crimson_warden',
      pantsId: 'pants_tactical',
      shoesId: 'shoes_titan_greaves',
      hatId: 'hat_beret_gold',
      weaponSkinId: 'wskin_solar_flare',
      emoteId: 'emote_salute',
      backpackId: 'pack_valkyrie',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_sandrunner',
    },
    bundleItemIds: [
      'top_booyah_sakura',
      'hat_beret_gold',
      'shoes_titan_greaves',
      'pack_valkyrie',
      'emote_victory_flex',
    ],
    pool: [
      { itemId: 'top_booyah_sakura', weight: 12, dropRatePct: 12, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'pack_valkyrie', weight: 14, dropRatePct: 14, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'hat_beret_gold', weight: 20, dropRatePct: 20, isBundlePiece: true },
      { itemId: 'shoes_titan_greaves', weight: 24, dropRatePct: 24, isBundlePiece: true },
      { itemId: 'emote_victory_flex', weight: 18, dropRatePct: 18, isBundlePiece: true },
      { itemId: 'chute_apex_wing', weight: 12, dropRatePct: 12 },
    ],
  },
  {
    id: 'incubator',
    menuLabel: 'INCUBATOR',
    headerTitle: 'INCUBATOR',
    eventTitle: 'SOLAR PRISM',
    eventSubtitle: 'KOLEKSI MYTHIC!',
    badgeText: 'VIP',
    bundleName: 'Prism Overlord Bundle',
    bundleDescription: 'Buka untuk mengoleksi mantel emas & visor surya legendaris!',
    durationDays: 14,
    currency: 'diamonds',
    ticketField: 'ticketsDiamond',
    ticketLabel: 'Tiket Incubator',
    costSingle: 35,
    costTenPlusOne: 350,
    pityTarget: 80,
    themeAccent: '#f59e0b',
    sidebarStyle: 'amber',
    previewWeaponId: 'longbow9',
    showcaseEquipped: {
      characterId: 'char_raze',
      topId: 'top_incubator_prism',
      pantsId: 'pants_shadow_strike',
      shoesId: 'shoes_titan_greaves',
      hatId: 'hat_incubator_crown',
      weaponSkinId: 'wskin_solar_flare',
      emoteId: 'emote_shadow_surge',
      backpackId: 'pack_valkyrie',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_sandrunner',
    },
    partnerEquipped: {
      characterId: 'char_nyx',
      topId: 'top_crimson_warden',
      pantsId: 'pants_cobalt_strike',
      shoesId: 'shoes_shadow_strike',
      hatId: 'hat_shadow_hair',
      weaponSkinId: 'wskin_glacier',
      emoteId: 'emote_salute',
      backpackId: 'pack_shadow_aura',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_sandrunner',
    },
    bundleItemIds: [
      'top_incubator_prism',
      'hat_incubator_crown',
      'wskin_solar_flare',
      'pack_valkyrie',
      'shoes_titan_greaves',
    ],
    pool: [
      { itemId: 'top_incubator_prism', weight: 9, dropRatePct: 9, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'hat_incubator_crown', weight: 11, dropRatePct: 11, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'wskin_solar_flare', weight: 18, dropRatePct: 18, isBundlePiece: true },
      { itemId: 'pack_valkyrie', weight: 20, dropRatePct: 20, isBundlePiece: true },
      { itemId: 'shoes_titan_greaves', weight: 24, dropRatePct: 24, isBundlePiece: true },
      { itemId: 'char_raze', weight: 18, dropRatePct: 18 },
    ],
  },
  {
    id: 'weapon_royale',
    menuLabel: 'WEAPON ROYALE',
    headerTitle: 'WEAPON ROYALE',
    eventTitle: 'DRAGON FANG',
    eventSubtitle: 'SKIN SENJATA VIP!',
    badgeText: 'NEW',
    bundleName: 'Shadow Dragon Arsenal',
    bundleDescription: 'Koleksi finishing senjata Shadow Dragon Fang, Glacier & Solar Flare!',
    durationDays: 10,
    currency: 'diamonds',
    ticketField: 'ticketsDiamond',
    ticketLabel: 'Tiket Senjata',
    costSingle: 25,
    costTenPlusOne: 250,
    pityTarget: 60,
    themeAccent: '#c084fc',
    sidebarStyle: 'violet',
    previewWeaponId: 'longbow9',
    showcaseEquipped: {
      characterId: 'char_nyx',
      topId: 'top_shadow_strike',
      pantsId: 'pants_cobalt_strike',
      shoesId: 'shoes_shadow_strike',
      hatId: 'hat_none',
      weaponSkinId: 'wskin_shadow_dragon',
      emoteId: 'emote_victory_flex',
      backpackId: 'pack_shadow_aura',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_sandrunner',
    },
    partnerEquipped: {
      characterId: 'char_kael',
      topId: 'top_arctic_ops',
      pantsId: 'pants_tactical',
      shoesId: 'shoes_combat',
      hatId: 'hat_none',
      weaponSkinId: 'wskin_glacier',
      emoteId: 'emote_salute',
      backpackId: 'pack_standard',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_sandrunner',
    },
    bundleItemIds: [
      'wskin_shadow_dragon',
      'wskin_glacier',
      'wskin_solar_flare',
      'wskin_token_void',
      'char_nyx',
    ],
    pool: [
      { itemId: 'wskin_shadow_dragon', weight: 10, dropRatePct: 10, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'wskin_glacier', weight: 14, dropRatePct: 14, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'wskin_solar_flare', weight: 20, dropRatePct: 20, isBundlePiece: true },
      { itemId: 'wskin_token_void', weight: 22, dropRatePct: 22, isBundlePiece: true },
      { itemId: 'char_nyx', weight: 16, dropRatePct: 16, isBundlePiece: true },
      { itemId: 'emote_victory_flex', weight: 18, dropRatePct: 18 },
    ],
  },
  {
    id: 'diamond_royale',
    menuLabel: 'DIAMOND ROYALE',
    headerTitle: 'DIAMOND ROYALE',
    eventTitle: 'CRIMSON WARDEN',
    eventSubtitle: 'HADIAH EKSKLUSIF!',
    bundleName: 'Crimson Warden Bundle',
    bundleDescription: 'Armor Crimson Warden, Baret Komandan & Operator Lyra Sentinel!',
    durationDays: 16,
    currency: 'diamonds',
    ticketField: 'ticketsDiamond',
    ticketLabel: 'Tiket Diamond',
    costSingle: 40,
    costTenPlusOne: 400,
    pityTarget: 90,
    themeAccent: '#0ea5e9',
    sidebarStyle: 'cyan',
    previewWeaponId: 'vx47',
    showcaseEquipped: {
      characterId: 'char_lyra',
      topId: 'top_crimson_warden',
      pantsId: 'pants_cobalt_strike',
      shoesId: 'shoes_titan_greaves',
      hatId: 'hat_beret_gold',
      weaponSkinId: 'wskin_glacier',
      emoteId: 'emote_victory_flex',
      backpackId: 'pack_valkyrie',
      parachuteId: 'chute_apex_wing',
      vehicleId: 'veh_phantom_gt',
    },
    partnerEquipped: {
      characterId: 'char_raze',
      topId: 'top_vanguard',
      pantsId: 'pants_tactical',
      shoesId: 'shoes_combat',
      hatId: 'hat_beret_gold',
      weaponSkinId: 'wskin_solar_flare',
      emoteId: 'emote_salute',
      backpackId: 'pack_valkyrie',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_phantom_gt',
    },
    bundleItemIds: [
      'top_crimson_warden',
      'hat_beret_gold',
      'char_lyra',
      'pack_valkyrie',
      'veh_phantom_gt',
    ],
    pool: [
      { itemId: 'top_crimson_warden', weight: 12, dropRatePct: 12, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'char_lyra', weight: 10, dropRatePct: 10, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'hat_beret_gold', weight: 20, dropRatePct: 20, isBundlePiece: true },
      { itemId: 'pack_valkyrie', weight: 18, dropRatePct: 18, isBundlePiece: true },
      { itemId: 'veh_phantom_gt', weight: 20, dropRatePct: 20, isBundlePiece: true },
      { itemId: 'wskin_glacier', weight: 20, dropRatePct: 20 },
    ],
  },
  {
    id: 'gold_royale',
    menuLabel: 'GOLD ROYALE',
    headerTitle: 'GOLD ROYALE',
    eventTitle: 'ARCTIC OPS',
    eventSubtitle: 'SPIN PAKAI GOLD!',
    bundleName: 'Arctic Ops Bundle',
    bundleDescription: 'Gunakan Gold Coins atau Tiket Gold untuk meraih perlengkapan tempur!',
    durationDays: 21,
    currency: 'coins',
    ticketField: 'ticketsGold',
    ticketLabel: 'Tiket Gold',
    costSingle: 300,
    costTenPlusOne: 3000,
    pityTarget: 50,
    themeAccent: '#10b981',
    sidebarStyle: 'emerald',
    previewWeaponId: 'brimstone12',
    showcaseEquipped: {
      characterId: 'char_kael',
      topId: 'top_arctic_ops',
      pantsId: 'pants_cobalt_strike',
      shoesId: 'shoes_titan_greaves',
      hatId: 'hat_none',
      weaponSkinId: 'wskin_factory',
      emoteId: 'emote_salute',
      backpackId: 'pack_standard',
      parachuteId: 'chute_apex_wing',
      vehicleId: 'veh_sandrunner',
    },
    partnerEquipped: {
      characterId: 'char_nyx',
      topId: 'top_barebone_raw',
      pantsId: 'pants_tactical',
      shoesId: 'shoes_combat',
      hatId: 'hat_none',
      weaponSkinId: 'wskin_factory',
      emoteId: 'emote_salute',
      backpackId: 'pack_standard',
      parachuteId: 'chute_vanguard',
      vehicleId: 'veh_sandrunner',
    },
    bundleItemIds: [
      'top_arctic_ops',
      'pants_cobalt_strike',
      'shoes_titan_greaves',
      'chute_apex_wing',
      'top_barebone_raw',
    ],
    pool: [
      { itemId: 'top_arctic_ops', weight: 14, dropRatePct: 14, isGrandPrize: true, isBundlePiece: true },
      { itemId: 'pants_cobalt_strike', weight: 22, dropRatePct: 22, isBundlePiece: true },
      { itemId: 'shoes_titan_greaves', weight: 22, dropRatePct: 22, isBundlePiece: true },
      { itemId: 'chute_apex_wing', weight: 18, dropRatePct: 18, isBundlePiece: true },
      { itemId: 'top_barebone_raw', weight: 14, dropRatePct: 14, isBundlePiece: true },
      { itemId: 'emote_victory_flex', weight: 10, dropRatePct: 10 },
    ],
  },
];

export function getLuckyEventById(id: LuckyRoyaleCategoryId): LuckyRoyaleEventDef {
  return LUCKY_ROYALE_EVENTS.find((ev) => ev.id === id) || LUCKY_ROYALE_EVENTS[0];
}

export function getLuckySpinQuote(
  profile: PlayerProfile,
  eventId: LuckyRoyaleCategoryId,
  count: 1 | 11
): {
  canAfford: boolean;
  ticketsAvailable: number;
  ticketsToUse: number;
  currencyCost: number;
  currencyType: 'diamonds' | 'coins';
  error?: string;
} {
  const ev = getLuckyEventById(eventId);
  const ticketsAvailable =
    ev.ticketField === 'ticketsEvent'
      ? profile.ticketsEvent ?? 0
      : ev.ticketField === 'ticketsDiamond'
      ? profile.ticketsDiamond
      : profile.ticketsGold;

  // 10+1 SPIN gives 11 rolls for the price of 10
  const billedRolls = count === 11 ? 10 : 1;
  const ticketsToUse = Math.min(ticketsAvailable, billedRolls);
  const remainingBilled = billedRolls - ticketsToUse;
  const currencyCost = remainingBilled * ev.costSingle;

  const balance = ev.currency === 'diamonds' ? profile.diamonds : profile.coins;
  if (balance < currencyCost) {
    return {
      canAfford: false,
      ticketsAvailable,
      ticketsToUse,
      currencyCost,
      currencyType: ev.currency,
      error:
        ev.currency === 'diamonds'
          ? `Diamond tidak cukup (butuh ${currencyCost} Diamond).`
          : `Gold Coins tidak cukup (butuh ${currencyCost.toLocaleString()} Gold).`,
    };
  }

  return {
    canAfford: true,
    ticketsAvailable,
    ticketsToUse,
    currencyCost,
    currencyType: ev.currency,
  };
}

export interface LuckySpinResultItem {
  item: CatalogItem;
  isGrandPrize: boolean;
  isNew: boolean;
  refundCoins: number;
  triggeredPity: boolean;
}

export function resolveLuckyRoyaleSpin(
  profile: PlayerProfile,
  eventId: LuckyRoyaleCategoryId,
  count: 1 | 11,
  rng: () => number = Math.random
): {
  ok: boolean;
  error?: string;
  updated?: PlayerProfile;
  results: LuckySpinResultItem[];
  newMeterValue: number;
  totalSpinsInEvent: number;
  totalRefundCoins: number;
} {
  const ev = getLuckyEventById(eventId);
  const quote = getLuckySpinQuote(profile, eventId, count);
  if (!quote.canAfford) {
    return {
      ok: false,
      error: quote.error,
      results: [],
      newMeterValue: profile.luckyMeters?.[eventId] ?? 0,
      totalSpinsInEvent: profile.luckyTotalSpins?.[eventId] ?? 0,
      totalRefundCoins: 0,
    };
  }

  const ownedSet = new Set(profile.ownedItems);
  let meter = profile.luckyMeters?.[eventId] ?? 0;
  let totalSpinsInEvent = profile.luckyTotalSpins?.[eventId] ?? 0;
  let totalRefundCoins = 0;

  const results: LuckySpinResultItem[] = [];
  const historyEntries: LuckyHistoryEntry[] = [];
  const totalWeight = ev.pool.reduce((s, e) => s + e.weight, 0);

  for (let i = 0; i < count; i++) {
    meter += 1;
    totalSpinsInEvent += 1;

    let selectedEntry = ev.pool[0];
    let triggeredPity = false;

    if (meter >= ev.pityTarget) {
      triggeredPity = true;
      const grandPool = ev.pool.filter((e) => e.isGrandPrize);
      const unownedGrand = grandPool.find((e) => !ownedSet.has(e.itemId));
      selectedEntry = unownedGrand || grandPool[0] || ev.pool[0];
    } else {
      const r = Math.max(0, Math.min(0.999999, rng())) * totalWeight;
      let cursor = r;
      for (const entry of ev.pool) {
        cursor -= entry.weight;
        if (cursor <= 0) {
          selectedEntry = entry;
          break;
        }
      }
    }

    const item = CATALOG_ITEMS.find((c) => c.id === selectedEntry.itemId) || CATALOG_ITEMS[0];
    const isGrandPrize = Boolean(selectedEntry.isGrandPrize);
    const isAlreadyOwned = ownedSet.has(item.id);
    let refundCoins = 0;

    if (isAlreadyOwned) {
      refundCoins =
        item.rarity === 'Legendary'
          ? 500
          : item.rarity === 'Epic'
          ? 300
          : item.rarity === 'Rare'
          ? 180
          : 100;
      totalRefundCoins += refundCoins;
    } else {
      ownedSet.add(item.id);
    }

    // Lucky Meter only resets when a Grand Prize is won (or guaranteed pity triggers)
    if (isGrandPrize || triggeredPity) {
      meter = 0;
    }

    results.push({
      item,
      isGrandPrize,
      isNew: !isAlreadyOwned,
      refundCoins,
      triggeredPity,
    });

    historyEntries.push({
      id: `lh_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      pool: ev.headerTitle,
      itemId: item.id,
      itemName: item.name,
      rarity: item.rarity,
      timestamp: new Date().toISOString(),
      isGrandPrize,
      isDuplicate: isAlreadyOwned,
      refundCoins,
    });
  }

  let nextTicketsEvent = profile.ticketsEvent ?? 0;
  let nextTicketsDiamond = profile.ticketsDiamond;
  let nextTicketsGold = profile.ticketsGold;

  if (ev.ticketField === 'ticketsEvent') nextTicketsEvent -= quote.ticketsToUse;
  else if (ev.ticketField === 'ticketsDiamond') nextTicketsDiamond -= quote.ticketsToUse;
  else nextTicketsGold -= quote.ticketsToUse;

  const nextDiamonds =
    ev.currency === 'diamonds' ? profile.diamonds - quote.currencyCost : profile.diamonds;
  const nextCoins =
    (ev.currency === 'coins' ? profile.coins - quote.currencyCost : profile.coins) + totalRefundCoins;

  const updated: PlayerProfile = {
    ...profile,
    coins: Math.max(0, nextCoins),
    diamonds: Math.max(0, nextDiamonds),
    ticketsGold: Math.max(0, nextTicketsGold),
    ticketsDiamond: Math.max(0, nextTicketsDiamond),
    ticketsEvent: Math.max(0, nextTicketsEvent),
    ownedItems: Array.from(ownedSet),
    luckyMeters: {
      ...(profile.luckyMeters || {}),
      [eventId]: meter,
    },
    luckyTotalSpins: {
      ...(profile.luckyTotalSpins || {}),
      [eventId]: totalSpinsInEvent,
    },
    luckyHistory: [...historyEntries.reverse(), ...profile.luckyHistory].slice(0, 50),
  };

  return {
    ok: true,
    updated,
    results,
    newMeterValue: meter,
    totalSpinsInEvent,
    totalRefundCoins,
  };
}

export function equipCatalogItemsBatch(
  profile: PlayerProfile,
  items: CatalogItem[]
): PlayerProfile {
  const eq: EquippedLoadout = { ...profile.equipped };
  for (const item of items) {
    if (!profile.ownedItems.includes(item.id)) continue;
    if (item.slot === 'character' && item.characterId) eq.characterId = item.characterId;
    else if (item.slot === 'top') eq.topId = item.id;
    else if (item.slot === 'pants') eq.pantsId = item.id;
    else if (item.slot === 'shoes') eq.shoesId = item.id;
    else if (item.slot === 'hat') eq.hatId = item.id;
    else if (item.slot === 'weaponSkin') eq.weaponSkinId = item.id;
    else if (item.slot === 'emote') eq.emoteId = item.id;
    else if (item.slot === 'backpack') eq.backpackId = item.id;
    else if (item.slot === 'parachute') eq.parachuteId = item.id;
    else if (item.slot === 'vehicle') eq.vehicleId = item.id;
  }
  return {
    ...profile,
    equipped: eq,
  };
}

export function toggleLuckyFavorite(profile: PlayerProfile, itemId: string): PlayerProfile {
  const favs = new Set(profile.luckyFavorites || []);
  if (favs.has(itemId)) {
    favs.delete(itemId);
  } else {
    favs.add(itemId);
  }
  return {
    ...profile,
    luckyFavorites: Array.from(favs).slice(0, 40),
  };
}

export function formatEventCountdown(remainingMs: number): string {
  const safeMs = Math.max(0, remainingMs);
  const totalSec = Math.floor(safeMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) {
    return `${days}hari ${String(hours).padStart(2, '0')}j`;
  }
  const secs = totalSec % 60;
  return `${String(hours).padStart(2, '0')}j ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}d`;
}
