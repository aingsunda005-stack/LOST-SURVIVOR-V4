import { raycastCollidersAndGround, validateSpawnPosition } from '../engine/collision.ts';
import type { ColliderBox, Vec3Like } from '../engine/collision.ts';
import type { BotDifficulty, SafeZoneState } from './types.ts';

export interface BotDifficultyConfig {
  difficulty: BotDifficulty;
  damage: number; // Base shot damage (Easy 8, Normal 12, Hard 17)
  accuracy: number; // Base hit probability (Easy 0.25, Normal 0.40, Hard 0.60)
  reactionTimeSec: number; // Delay after first spotting player before aiming/engaging
  attackWindupSec: number; // Pre-attack pause before firing a burst
  fireIntervalSec: number; // Cooldown between shots/bursts
  detectionRange: number; // Max visual detection distance (meters)
  fovCos: number; // Facing cone threshold (cos of half-angle)
  chaseMemorySec: number; // Max seconds bot checks last known spot without LOS
  coverHpThreshold: number; // Seek cover when HP <= threshold after taking damage
  moveSpeed: number; // Patrol / combat move speed (m/s)
}

export const BOT_DIFFICULTY_CONFIG: Record<BotDifficulty, BotDifficultyConfig> = {
  Easy: {
    difficulty: 'Easy',
    damage: 8,
    accuracy: 0.25,
    reactionTimeSec: 0.9,
    attackWindupSec: 0.55,
    fireIntervalSec: 1.65,
    detectionRange: 42,
    fovCos: 0.2,
    chaseMemorySec: 3.2,
    coverHpThreshold: 65,
    moveSpeed: 3.6,
  },
  Normal: {
    difficulty: 'Normal',
    damage: 12,
    accuracy: 0.4,
    reactionTimeSec: 0.58,
    attackWindupSec: 0.4,
    fireIntervalSec: 1.28,
    detectionRange: 52,
    fovCos: 0.0,
    chaseMemorySec: 4.8,
    coverHpThreshold: 55,
    moveSpeed: 4.2,
  },
  Hard: {
    difficulty: 'Hard',
    damage: 17,
    accuracy: 0.6,
    reactionTimeSec: 0.35,
    attackWindupSec: 0.26,
    fireIntervalSec: 0.95,
    detectionRange: 62,
    fovCos: -0.25,
    chaseMemorySec: 6.2,
    coverHpThreshold: 45,
    moveSpeed: 4.8,
  },
};

export function getBotDifficultyConfig(
  difficulty?: BotDifficulty,
  overrides?: Partial<BotDifficultyConfig>
): BotDifficultyConfig {
  const key: BotDifficulty =
    difficulty === 'Easy' || difficulty === 'Hard' || difficulty === 'Normal'
      ? difficulty
      : 'Normal';
  const base = BOT_DIFFICULTY_CONFIG[key];
  return overrides ? { ...base, ...overrides } : base;
}

export type BotAiState =
  | 'patrol'
  | 'relocate'
  | 'reacting'
  | 'attack'
  | 'take_cover'
  | 'zone_rotate';

export interface BotAiBrain {
  aiState: BotAiState;
  patrolTarget: { x: number; z: number };
  patrolWaitTimer: number;
  relocateTimer: number;
  reactionTimer: number;
  attackPauseTimer: number;
  fireCooldown: number;
  alerted: boolean;
  lastKnownTarget: { x: number; z: number } | null;
  memoryTimer: number;
  coverTarget: { x: number; z: number } | null;
  coverTimer: number;
  recentDamageTaken: number;
  strafeDir: number;
  strafeTimer: number;
}

export interface DetectionResult {
  canSee: boolean;
  distance: number;
  blockedByWall: boolean;
  outOfRange: boolean;
  outsideFov: boolean;
}

/**
 * Evaluates whether a bot can detect a target using distance, stance stealth, FOV cone,
 * and strict 3D raycast Line-Of-Sight (walls, buildings, terrain hills block detection).
 */
export function evaluateBotDetection(params: {
  botPos: Vec3Like;
  botYaw: number;
  targetPos: Vec3Like;
  targetStance: 'stand' | 'crouch' | 'prone' | 'downed' | 'driving';
  config: BotDifficultyConfig;
  colliders: ColliderBox[];
  groundHeightFn: (x: number, z: number) => number;
  alreadyAlerted?: boolean;
}): DetectionResult {
  const dx = params.targetPos.x - params.botPos.x;
  const dz = params.targetPos.z - params.botPos.z;
  const dist = Math.hypot(dx, dz);

  // Crouching or prone players are harder to spot at long range
  const stanceFactor =
    params.targetStance === 'prone' ? 0.62 : params.targetStance === 'crouch' ? 0.8 : 1.0;
  const effectiveRange = params.config.detectionRange * stanceFactor;

  if (dist > effectiveRange) {
    return {
      canSee: false,
      distance: dist,
      blockedByWall: false,
      outOfRange: true,
      outsideFov: false,
    };
  }

  // FOV check when unalerted & not right next to bot
  if (!params.alreadyAlerted && dist > 10) {
    const fwdX = -Math.sin(params.botYaw);
    const fwdZ = -Math.cos(params.botYaw);
    const nx = dx / (dist || 1);
    const nz = dz / (dist || 1);
    const dot = fwdX * nx + fwdZ * nz;
    if (dot < params.config.fovCos) {
      return {
        canSee: false,
        distance: dist,
        blockedByWall: false,
        outOfRange: false,
        outsideFov: true,
      };
    }
  }

  // Strict Line-Of-Sight raycast from bot eye to target chest/head
  const eyeOrigin = { x: params.botPos.x, y: params.botPos.y + 1.45, z: params.botPos.z };
  const targetAimY =
    params.targetStance === 'prone'
      ? params.targetPos.y + 0.45
      : params.targetStance === 'crouch'
      ? params.targetPos.y + 1.0
      : params.targetPos.y + 1.3;
  const rayDir = {
    x: dx,
    y: targetAimY - eyeOrigin.y,
    z: dz,
  };
  const ray = raycastCollidersAndGround(
    eyeOrigin,
    rayDir,
    dist,
    params.colliders,
    params.groundHeightFn,
    true
  );

  if (ray.hit && ray.distance < dist - 0.95) {
    return {
      canSee: false,
      distance: dist,
      blockedByWall: true,
      outOfRange: false,
      outsideFov: false,
    };
  }

  return {
    canSee: true,
    distance: dist,
    blockedByWall: false,
    outOfRange: false,
    outsideFov: false,
  };
}

/**
 * Computes balanced bot hit probability anchored to config.accuracy (25% / 40% / 60%).
 */
export function computeBotHitChance(
  difficulty: BotDifficulty,
  distance: number,
  targetStance: 'stand' | 'crouch' | 'prone' | 'downed' | 'driving',
  configOverride?: Partial<BotDifficultyConfig>
): number {
  const cfg = getBotDifficultyConfig(difficulty, configOverride);
  // At ~15m hit chance equals cfg.accuracy; falls off gently at longer distances
  const rangeFactor =
    distance <= 15
      ? 1.0
      : Math.max(0.45, 1 - (distance - 15) / (cfg.detectionRange * 1.15));
  const stancePenalty =
    targetStance === 'prone' ? 0.72 : targetStance === 'crouch' ? 0.85 : 1.0;
  return Math.max(0.05, Math.min(0.85, cfg.accuracy * rangeFactor * stancePenalty));
}

/**
 * Computes balanced bot shot damage anchored to config.damage (8 / 12 / 17).
 */
export function computeBotShotDamage(params: {
  difficulty: BotDifficulty;
  distance: number;
  targetArmor: number;
  configOverride?: Partial<BotDifficultyConfig>;
}): { hpDamage: number; armorDamage: number } {
  const cfg = getBotDifficultyConfig(params.difficulty, params.configOverride);
  const falloff =
    params.distance <= 24
      ? 1.0
      : Math.max(0.65, 1 - (params.distance - 24) / 90);
  const rawDamage = cfg.damage * falloff;

  if (params.targetArmor > 0) {
    const absorbed = Math.min(params.targetArmor, rawDamage * 0.38);
    return {
      hpDamage: Math.max(1, Math.round(rawDamage - absorbed)),
      armorDamage: Math.round(absorbed),
    };
  }

  return {
    hpDamage: Math.max(1, Math.round(rawDamage)),
    armorDamage: 0,
  };
}

/**
 * Finds a tactical cover point near an existing collider on the side away from the attacker.
 */
export function findBotCoverPosition(params: {
  botPos: { x: number; z: number };
  threatPos: { x: number; z: number };
  colliders: ColliderBox[];
  groundHeightFn: (x: number, z: number) => number;
}): { x: number; z: number } | null {
  const awayX = params.botPos.x - params.threatPos.x;
  const awayZ = params.botPos.z - params.threatPos.z;
  const awayLen = Math.hypot(awayX, awayZ) || 1;
  const dirAwayX = awayX / awayLen;
  const dirAwayZ = awayZ / awayLen;

  let bestSpot: { x: number; z: number } | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < params.colliders.length; i++) {
    const c = params.colliders[i];
    if (c.maxY < 1.3) continue; // Low curbs don't give standing cover
    const cx = (c.minX + c.maxX) * 0.5;
    const cz = (c.minZ + c.maxZ) * 0.5;
    const distBotToBox = Math.hypot(cx - params.botPos.x, cz - params.botPos.z);
    if (distBotToBox > 26 || distBotToBox < 2) continue;

    // Candidate position tucked behind the collider relative to threat
    const tdx = cx - params.threatPos.x;
    const tdz = cz - params.threatPos.z;
    const tlen = Math.hypot(tdx, tdz) || 1;
    const halfW = (c.maxX - c.minX) * 0.5 + 1.15;
    const halfD = (c.maxZ - c.minZ) * 0.5 + 1.15;
    const candX = cx + (tdx / tlen) * halfW;
    const candZ = cz + (tdz / tlen) * halfD;

    const valid = validateSpawnPosition(
      candX,
      candZ,
      0.65,
      params.colliders,
      params.groundHeightFn,
      0.2
    );
    const travel = Math.hypot(valid.x - params.botPos.x, valid.z - params.botPos.z);
    if (travel < bestScore) {
      bestScore = travel;
      bestSpot = { x: valid.x, z: valid.z };
    }
  }

  if (bestSpot) return bestSpot;

  // Fallback: lateral + retreat step away from threat
  const fallbackX = params.botPos.x + dirAwayX * 12;
  const fallbackZ = params.botPos.z + dirAwayZ * 12;
  const validFallback = validateSpawnPosition(
    fallbackX,
    fallbackZ,
    0.65,
    params.colliders,
    params.groundHeightFn,
    0.2
  );
  return { x: validFallback.x, z: validFallback.z };
}

export function pickNextPatrolPoint(
  waypoints: ReadonlyArray<{ x: number; z: number }>,
  currentPos: { x: number; z: number },
  rngValue: number
): { x: number; z: number } {
  if (waypoints.length === 0) return { x: 0, z: 0 };
  const idx = Math.floor(Math.max(0, Math.min(0.999999, rngValue)) * waypoints.length);
  const candidate = waypoints[idx];
  if (Math.hypot(candidate.x - currentPos.x, candidate.z - currentPos.z) < 8 && waypoints.length > 1) {
    return waypoints[(idx + 1) % waypoints.length];
  }
  return { x: candidate.x, z: candidate.z };
}

export interface BotStepOutcome {
  moveDirX: number;
  moveDirZ: number;
  moveSpeed: number;
  desiredYaw: number | null;
  shouldFire: boolean;
}

/**
 * Pure tactical AI state step:
 * - Patrols & relocates across waypoints when no target is visible
 * - Waits for reactionTimeSec upon first sighting before aiming/attacking
 * - Pauses attackWindupSec before firing each burst
 * - Seeks cover when damaged or low HP
 * - Never knows player location through walls once memoryTimer expires
 */
export function stepBotAiBrain(params: {
  brain: BotAiBrain;
  botPos: Vec3Like;
  botYaw: number;
  botHp: number;
  policy: 'flanker' | 'marksman' | 'zonerunner';
  targetPos: Vec3Like;
  targetStance: 'stand' | 'crouch' | 'prone' | 'downed' | 'driving';
  safeZone: SafeZoneState | null;
  outsideZone: boolean;
  config: BotDifficultyConfig;
  colliders: ColliderBox[];
  groundHeightFn: (x: number, z: number) => number;
  waypoints: ReadonlyArray<{ x: number; z: number }>;
  dt: number;
  rng?: () => number;
}): BotStepOutcome {
  const { brain, botPos, config, dt } = params;
  const rng = params.rng || Math.random;

  brain.strafeTimer -= dt;
  if (brain.strafeTimer <= 0) {
    brain.strafeDir *= -1;
    brain.strafeTimer = 1.4 + rng() * 1.8;
  }

  brain.fireCooldown = Math.max(0, brain.fireCooldown - dt);

  // 1. Safe Zone rotation priority
  if (params.outsideZone && params.safeZone) {
    brain.aiState = 'zone_rotate';
    const zdx = params.safeZone.centerX - botPos.x;
    const zdz = params.safeZone.centerZ - botPos.z;
    const zd = Math.hypot(zdx, zdz) || 1;
    return {
      moveDirX: zdx / zd,
      moveDirZ: zdz / zd,
      moveSpeed: config.moveSpeed * 1.32,
      desiredYaw: Math.atan2(-zdx, -zdz),
      shouldFire: false,
    };
  }

  // 2. Evaluate sight & distance
  const detection = evaluateBotDetection({
    botPos,
    botYaw: params.botYaw,
    targetPos: params.targetPos,
    targetStance: params.targetStance,
    config,
    colliders: params.colliders,
    groundHeightFn: params.groundHeightFn,
    alreadyAlerted: brain.alerted,
  });

  if (detection.canSee) {
    brain.lastKnownTarget = { x: params.targetPos.x, z: params.targetPos.z };
    brain.memoryTimer = config.chaseMemorySec;

    if (!brain.alerted) {
      // Transition into reaction window before aiming/shooting
      brain.alerted = true;
      brain.aiState = 'reacting';
      brain.reactionTimer = config.reactionTimeSec;
      brain.attackPauseTimer = config.attackWindupSec;
    }
  } else {
    brain.memoryTimer = Math.max(0, brain.memoryTimer - dt);
    if (brain.memoryTimer <= 0) {
      brain.alerted = false;
      brain.lastKnownTarget = null;
    }
  }

  // 3. Cover-seeking when hurt or under threshold
  if (
    brain.recentDamageTaken > 0 &&
    (params.botHp <= config.coverHpThreshold || brain.recentDamageTaken >= 22) &&
    brain.aiState !== 'take_cover'
  ) {
    brain.recentDamageTaken = 0;
    const cover = findBotCoverPosition({
      botPos: { x: botPos.x, z: botPos.z },
      threatPos: { x: params.targetPos.x, z: params.targetPos.z },
      colliders: params.colliders,
      groundHeightFn: params.groundHeightFn,
    });
    if (cover) {
      brain.coverTarget = cover;
      brain.coverTimer = 2.6 + rng() * 1.4;
      brain.aiState = 'take_cover';
    }
  } else {
    brain.recentDamageTaken = Math.max(0, brain.recentDamageTaken - dt * 10);
  }

  if (brain.aiState === 'take_cover' && brain.coverTarget) {
    brain.coverTimer -= dt;
    const cdx = brain.coverTarget.x - botPos.x;
    const cdz = brain.coverTarget.z - botPos.z;
    const cd = Math.hypot(cdx, cdz);
    if (cd < 1.3 || brain.coverTimer <= 0) {
      brain.coverTarget = null;
      brain.aiState = detection.canSee ? 'attack' : 'patrol';
      brain.attackPauseTimer = config.attackWindupSec;
    } else {
      return {
        moveDirX: cdx / cd,
        moveDirZ: cdz / cd,
        moveSpeed: config.moveSpeed * 1.18,
        desiredYaw: Math.atan2(-cdx, -cdz),
        shouldFire: false,
      };
    }
  }

  // 4. Reaction delay before firing
  if (brain.aiState === 'reacting') {
    brain.reactionTimer -= dt;
    const tdx = (brain.lastKnownTarget?.x ?? params.targetPos.x) - botPos.x;
    const tdz = (brain.lastKnownTarget?.z ?? params.targetPos.z) - botPos.z;
    if (brain.reactionTimer <= 0) {
      brain.aiState = detection.canSee ? 'attack' : 'relocate';
    }
    return {
      moveDirX: 0,
      moveDirZ: 0,
      moveSpeed: 0,
      desiredYaw: Math.atan2(-tdx, -tdz),
      shouldFire: false,
    };
  }

  // 5. Combat engagement when target is visible
  if (detection.canSee) {
    brain.aiState = 'attack';
    const dx = params.targetPos.x - botPos.x;
    const dz = params.targetPos.z - botPos.z;
    const dist = Math.max(0.1, detection.distance);

    let moveDirX = 0;
    let moveDirZ = 0;
    if (params.policy === 'marksman') {
      if (dist > 34) {
        moveDirX = dx / dist;
        moveDirZ = dz / dist;
      } else if (dist < 18) {
        moveDirX = -dx / dist;
        moveDirZ = -dz / dist;
      } else {
        moveDirX = (-dz / dist) * brain.strafeDir;
        moveDirZ = (dx / dist) * brain.strafeDir;
      }
    } else {
      if (dist > 16) {
        moveDirX = dx / dist + (-dz / dist) * 0.5 * brain.strafeDir;
        moveDirZ = dz / dist + (dx / dist) * 0.5 * brain.strafeDir;
      } else {
        moveDirX = (-dz / dist) * brain.strafeDir;
        moveDirZ = (dx / dist) * brain.strafeDir;
      }
    }

    // Attack pause/windup before each shot
    let shouldFire = false;
    if (brain.fireCooldown <= 0) {
      if (brain.attackPauseTimer > 0) {
        brain.attackPauseTimer -= dt;
        // Brief aim pause while preparing shot
        moveDirX *= 0.35;
        moveDirZ *= 0.35;
      } else {
        shouldFire = true;
        brain.fireCooldown = config.fireIntervalSec * (0.85 + rng() * 0.35);
        brain.attackPauseTimer = config.attackWindupSec;
      }
    }

    return {
      moveDirX,
      moveDirZ,
      moveSpeed: config.moveSpeed * 0.92,
      desiredYaw: Math.atan2(-dx, -dz),
      shouldFire,
    };
  }

  // 6. Brief investigation of last known location (NOT omniscient wall chase)
  if (brain.lastKnownTarget && brain.memoryTimer > 0) {
    brain.aiState = 'relocate';
    const ldx = brain.lastKnownTarget.x - botPos.x;
    const ldz = brain.lastKnownTarget.z - botPos.z;
    const ld = Math.hypot(ldx, ldz);
    if (ld < 2.2) {
      brain.lastKnownTarget = null;
      brain.memoryTimer = 0;
      brain.alerted = false;
      brain.aiState = 'patrol';
    } else {
      return {
        moveDirX: ldx / ld,
        moveDirZ: ldz / ld,
        moveSpeed: config.moveSpeed,
        desiredYaw: Math.atan2(-ldx, -ldz),
        shouldFire: false,
      };
    }
  }

  // 7. Patrol & relocate across Bermuda's 8 regions
  brain.aiState = 'patrol';
  brain.relocateTimer -= dt;
  const pdx = brain.patrolTarget.x - botPos.x;
  const pdz = brain.patrolTarget.z - botPos.z;
  const pd = Math.hypot(pdx, pdz);

  if (pd < 2.5 || brain.relocateTimer <= 0) {
    if (brain.patrolWaitTimer > 0) {
      brain.patrolWaitTimer -= dt;
      return {
        moveDirX: 0,
        moveDirZ: 0,
        moveSpeed: 0,
        desiredYaw: null,
        shouldFire: false,
      };
    }
    brain.patrolTarget = pickNextPatrolPoint(params.waypoints, { x: botPos.x, z: botPos.z }, rng());
    brain.patrolWaitTimer = 1.2 + rng() * 1.8;
    brain.relocateTimer = 14 + rng() * 10;
    return {
      moveDirX: 0,
      moveDirZ: 0,
      moveSpeed: 0,
      desiredYaw: null,
      shouldFire: false,
    };
  }

  return {
    moveDirX: pdx / pd,
    moveDirZ: pdz / pd,
    moveSpeed: config.moveSpeed * 0.78,
    desiredYaw: Math.atan2(-pdx, -pdz),
    shouldFire: false,
  };
}
