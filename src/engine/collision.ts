export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY: number;
  walkable?: boolean;
  tag?: string;
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export function getWalkableFloorHeight(
  x: number,
  z: number,
  currentY: number,
  colliders: ColliderBox[],
  groundHeightFn: (x: number, z: number) => number
): number {
  let floorY = groundHeightFn(x, z);
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.walkable) continue;
    if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
      // Allow stepping up smoothly onto bridge deck or standing on walkable roof
      if (currentY + 0.85 >= c.maxY && c.maxY > floorY) {
        floorY = c.maxY;
      }
    }
  }
  return floorY;
}

/**
 * Multi-pass iterative circle-vs-AABB sliding solver.
 * Respects vertical clearance (walking over bridges/roofs if y >= maxY - 0.35, or under arches if y + bodyHeight <= minY).
 */
export function resolveCircleColliderPush(
  x: number,
  y: number,
  z: number,
  radius: number,
  bodyHeight: number,
  colliders: ColliderBox[],
  maxBounds = 166
): { x: number; z: number; collided: boolean } {
  let rx = x;
  let rz = z;
  let collided = false;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const boxMinY = c.minY ?? -50;
      // Ignore collider if entity is clearly above its top (walking on roof/bridge) or below its underside
      if (y >= c.maxY - 0.38) continue;
      if (y + bodyHeight <= boxMinY + 0.05) continue;

      const cx = Math.max(c.minX, Math.min(rx, c.maxX));
      const cz = Math.max(c.minZ, Math.min(rz, c.maxZ));
      const dx = rx - cx;
      const dz = rz - cz;
      const d2 = dx * dx + dz * dz;

      if (d2 < radius * radius) {
        collided = true;
        if (d2 > 1e-8) {
          const dist = Math.sqrt(d2);
          const push = radius - dist + 0.002;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          // Center is deep inside AABB: push out along nearest edge
          const penLeft = Math.abs(rx - c.minX);
          const penRight = Math.abs(c.maxX - rx);
          const penTop = Math.abs(rz - c.minZ);
          const penBottom = Math.abs(c.maxZ - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = c.minX - radius - 0.002;
          else if (minPen === penRight) rx = c.maxX + radius + 0.002;
          else if (minPen === penTop) rz = c.minZ - radius - 0.002;
          else rz = c.maxZ + radius + 0.002;
        }
      }
    }
  }

  // Clamp within Bermuda coastal boundary
  const distFromCenter = Math.hypot(rx, rz);
  if (distFromCenter > maxBounds) {
    const scale = maxBounds / distFromCenter;
    rx *= scale;
    rz *= scale;
    collided = true;
  }

  return { x: rx, z: rz, collided };
}

export function isOnWalkableStructure(
  x: number,
  y: number,
  z: number,
  colliders: ColliderBox[]
): boolean {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.walkable) continue;
    if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
      if (y >= c.maxY - 0.65) return true;
    }
  }
  return false;
}

/**
 * Resolves deep water collision while allowing shallow shoreline/riverbank wading
 * and free movement over bridges, piers, and walkable roofs.
 */
export function resolveWaterCollision(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextY: number,
  nextZ: number,
  maxWadeDepth: number,
  colliders: ColliderBox[],
  groundHeightFn: (x: number, z: number) => number,
  waterHeightFn: (x: number, z: number) => number | null
): { x: number; z: number; inWater: boolean; waterDepth: number; blockedByDeepWater: boolean } {
  if (isOnWalkableStructure(nextX, nextY, nextZ, colliders)) {
    return { x: nextX, z: nextZ, inWater: false, waterDepth: 0, blockedByDeepWater: false };
  }
  const waterY = waterHeightFn(nextX, nextZ);
  if (waterY === null) {
    return { x: nextX, z: nextZ, inWater: false, waterDepth: 0, blockedByDeepWater: false };
  }
  const gy = groundHeightFn(nextX, nextZ);
  const depth = Math.max(0, waterY - gy);
  if (depth <= maxWadeDepth) {
    return { x: nextX, z: nextZ, inWater: depth > 0.08, waterDepth: depth, blockedByDeepWater: false };
  }

  // Deep water: try sliding along X or Z from previous position, otherwise hold previous dry/shallow position
  const tryXWater = waterHeightFn(nextX, prevZ);
  const tryXDepth = tryXWater === null ? 0 : Math.max(0, tryXWater - groundHeightFn(nextX, prevZ));
  if (tryXDepth <= maxWadeDepth || isOnWalkableStructure(nextX, nextY, prevZ, colliders)) {
    return { x: nextX, z: prevZ, inWater: tryXDepth > 0.08, waterDepth: tryXDepth, blockedByDeepWater: true };
  }

  const tryZWater = waterHeightFn(prevX, nextZ);
  const tryZDepth = tryZWater === null ? 0 : Math.max(0, tryZWater - groundHeightFn(prevX, nextZ));
  if (tryZDepth <= maxWadeDepth || isOnWalkableStructure(prevX, nextY, nextZ, colliders)) {
    return { x: prevX, z: nextZ, inWater: tryZDepth > 0.08, waterDepth: tryZDepth, blockedByDeepWater: true };
  }

  const prevWater = waterHeightFn(prevX, prevZ);
  const prevDepth = prevWater === null ? 0 : Math.max(0, prevWater - groundHeightFn(prevX, prevZ));
  return { x: prevX, z: prevZ, inWater: prevDepth > 0.08, waterDepth: prevDepth, blockedByDeepWater: true };
}

/**
 * 3D Slab Ray-vs-AABB intersection returning entry distance t in [0, maxDist] or null.
 */
export function intersectRayAABB(
  origin: Vec3Like,
  dir: Vec3Like,
  maxDist: number,
  box: ColliderBox,
  fallbackMinY = -20
): number | null {
  const minY = box.minY ?? fallbackMinY;
  const maxY = box.maxY;

  let tmin = 0;
  let tmax = maxDist;

  // X slab
  if (Math.abs(dir.x) < 1e-8) {
    if (origin.x < box.minX || origin.x > box.maxX) return null;
  } else {
    const inv = 1 / dir.x;
    let t1 = (box.minX - origin.x) * inv;
    let t2 = (box.maxX - origin.x) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  // Y slab
  if (Math.abs(dir.y) < 1e-8) {
    if (origin.y < minY || origin.y > maxY) return null;
  } else {
    const inv = 1 / dir.y;
    let t1 = (minY - origin.y) * inv;
    let t2 = (maxY - origin.y) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  // Z slab
  if (Math.abs(dir.z) < 1e-8) {
    if (origin.z < box.minZ || origin.z > box.maxZ) return null;
  } else {
    const inv = 1 / dir.z;
    let t1 = (box.minZ - origin.z) * inv;
    let t2 = (box.maxZ - origin.z) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (tmin >= 0 && tmin <= maxDist) {
    return tmin;
  }
  return null;
}

/**
 * Raycasts against all Bermuda colliders AND terrain elevation so bullets/LOS cannot pass through walls or hills.
 */
export function raycastCollidersAndGround(
  origin: Vec3Like,
  dir: Vec3Like,
  maxDist: number,
  colliders: ColliderBox[],
  groundHeightFn: (x: number, z: number) => number,
  ignoreInsideOrigin = true
): { hit: boolean; distance: number; hitPoint: Vec3Like; type: 'none' | 'collider' | 'terrain' } {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const nd = { x: dir.x / len, y: dir.y / len, z: dir.z / len };

  let bestDist = maxDist;
  let hitType: 'none' | 'collider' | 'terrain' = 'none';

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (ignoreInsideOrigin) {
      const minY = c.minY ?? -20;
      if (
        origin.x >= c.minX &&
        origin.x <= c.maxX &&
        origin.z >= c.minZ &&
        origin.z <= c.maxZ &&
        origin.y >= minY &&
        origin.y <= c.maxY
      ) {
        continue;
      }
    }
    const t = intersectRayAABB(origin, nd, bestDist, c);
    if (t !== null && t < bestDist) {
      bestDist = t;
      hitType = 'collider';
    }
  }

  // Terrain march along shortened ray
  const stepSize = Math.max(1.2, bestDist / 28);
  for (let d = 1.0; d < bestDist; d += stepSize) {
    const px = origin.x + nd.x * d;
    const py = origin.y + nd.y * d;
    const pz = origin.z + nd.z * d;
    const gy = groundHeightFn(px, pz);
    if (py <= gy + 0.05) {
      bestDist = d;
      hitType = 'terrain';
      break;
    }
  }

  return {
    hit: hitType !== 'none',
    distance: bestDist,
    hitPoint: {
      x: origin.x + nd.x * bestDist,
      y: origin.y + nd.y * bestDist,
      z: origin.z + nd.z * bestDist,
    },
    type: hitType,
  };
}

/**
 * Prevents third-person camera from entering any building wall/roof or sinking underground.
 */
export function resolveCameraObstruction(
  pivot: Vec3Like,
  desiredCam: Vec3Like,
  colliders: ColliderBox[],
  groundHeightFn: (x: number, z: number) => number,
  minClearance = 0.42
): Vec3Like {
  const dx = desiredCam.x - pivot.x;
  const dy = desiredCam.y - pivot.y;
  const dz = desiredCam.z - pivot.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.05) return { ...desiredCam };

  const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
  const ray = raycastCollidersAndGround(pivot, dir, dist, colliders, groundHeightFn, true);

  let finalDist = dist;
  if (ray.hit) {
    finalDist = Math.max(0.65, ray.distance - minClearance);
  }

  const rx = pivot.x + dir.x * finalDist;
  const rz = pivot.z + dir.z * finalDist;
  const floorCam = getWalkableFloorHeight(rx, rz, pivot.y, colliders, groundHeightFn) + 0.45;
  const ry = Math.max(floorCam, pivot.y + dir.y * finalDist);

  return { x: rx, y: ry, z: rz };
}

/**
 * Checks whether (x, z) with given radius overlaps any non-walkable obstacle or sits below water level.
 */
export function isPositionClear(
  x: number,
  z: number,
  radius: number,
  colliders: ColliderBox[],
  groundHeightFn: (x: number, z: number) => number,
  minGroundY = 0.2
): boolean {
  if (Math.hypot(x, z) > 162) return false;
  const gy = groundHeightFn(x, z);
  if (gy < minGroundY) return false;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.walkable && gy + 0.4 >= c.maxY) continue;
    if (gy >= c.maxY - 0.2) continue;
    if (c.minY !== undefined && gy + 1.5 <= c.minY) continue;
    const cx = Math.max(c.minX, Math.min(x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < radius * radius) {
      return false;
    }
  }
  return true;
}

/**
 * Finds the nearest collider-free, above-water coordinates for loot, bots, vehicles, and player spawns.
 */
export function validateSpawnPosition(
  x: number,
  z: number,
  radius: number,
  colliders: ColliderBox[],
  groundHeightFn: (x: number, z: number) => number,
  minGroundY = 0.2
): { x: number; y: number; z: number } {
  if (isPositionClear(x, z, radius, colliders, groundHeightFn, minGroundY)) {
    return { x, y: groundHeightFn(x, z), z };
  }

  for (let ring = 1; ring <= 14; ring++) {
    const r = ring * 1.45;
    const steps = 8 + ring * 2;
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const tx = x + Math.cos(a) * r;
      const tz = z + Math.sin(a) * r;
      if (isPositionClear(tx, tz, radius, colliders, groundHeightFn, minGroundY)) {
        return { x: tx, y: groundHeightFn(tx, tz), z: tz };
      }
    }
  }

  const safeFallback = resolveCircleColliderPush(x, groundHeightFn(x, z), z, radius, 1.8, colliders, 150);
  return { x: safeFallback.x, y: groundHeightFn(safeFallback.x, safeFallback.z), z: safeFallback.z };
}

export function validateSafeDismountPosition(
  vehicleX: number,
  vehicleZ: number,
  vehicleYaw: number,
  colliders: ColliderBox[],
  groundHeightFn: (x: number, z: number) => number
): { x: number; y: number; z: number } {
  const rightX = Math.cos(vehicleYaw);
  const rightZ = -Math.sin(vehicleYaw);
  const fwdX = -Math.sin(vehicleYaw);
  const fwdZ = -Math.cos(vehicleYaw);
  const candidates: [number, number][] = [
    [vehicleX + rightX * 2.3, vehicleZ + rightZ * 2.3],
    [vehicleX - rightX * 2.3, vehicleZ - rightZ * 2.3],
    [vehicleX - fwdX * 3.0, vehicleZ - fwdZ * 3.0],
    [vehicleX + fwdX * 3.0, vehicleZ + fwdZ * 3.0],
  ];
  for (const [cx, cz] of candidates) {
    if (isPositionClear(cx, cz, 0.65, colliders, groundHeightFn, -0.1)) {
      return { x: cx, y: groundHeightFn(cx, cz), z: cz };
    }
  }
  return validateSpawnPosition(vehicleX, vehicleZ, 0.7, colliders, groundHeightFn, -0.1);
}

/**
 * Anatomical Barebone Hitbox test: evaluates head cranium sphere, upper torso AABB, and lower legs AABB.
 */
export function testBareboneHitbox(
  rayOrigin: Vec3Like,
  rayDir: Vec3Like,
  maxDist: number,
  target: { x: number; y: number; z: number; stance: 'stand' | 'crouch' | 'prone' | 'downed' | 'eliminated' }
): { hit: boolean; distance: number; isHeadshot: boolean } {
  if (target.stance === 'eliminated') {
    return { hit: false, distance: maxDist, isHeadshot: false };
  }
  const len = Math.hypot(rayDir.x, rayDir.y, rayDir.z) || 1;
  const dx = rayDir.x / len;
  const dy = rayDir.y / len;
  const dz = rayDir.z / len;

  const isCrouch = target.stance === 'crouch';
  const isProne = target.stance === 'prone' || target.stance === 'downed';

  // 1. Cranium sphere check
  const headCenterY = isProne ? target.y + 0.34 : isCrouch ? target.y + 1.24 : target.y + 1.66;
  const headRadius = 0.25;
  const ocX = rayOrigin.x - target.x;
  const ocY = rayOrigin.y - headCenterY;
  const ocZ = rayOrigin.z - target.z;
  const b = ocX * dx + ocY * dy + ocZ * dz;
  const c = ocX * ocX + ocY * ocY + ocZ * ocZ - headRadius * headRadius;
  const disc = b * b - c;
  let headHitDist: number | null = null;
  if (disc >= 0) {
    const t = -b - Math.sqrt(disc);
    if (t >= 0.2 && t <= maxDist) {
      headHitDist = t;
    }
  }

  // 2. Skeletal Torso & Limbs AABB check
  const bodyBox: ColliderBox = isProne
    ? {
        minX: target.x - 0.55,
        maxX: target.x + 0.55,
        minZ: target.z - 0.55,
        maxZ: target.z + 0.55,
        minY: target.y + 0.04,
        maxY: target.y + 0.58,
      }
    : {
        minX: target.x - 0.38,
        maxX: target.x + 0.38,
        minZ: target.z - 0.38,
        maxZ: target.z + 0.38,
        minY: target.y + 0.02,
        maxY: isCrouch ? target.y + 1.15 : target.y + 1.54,
      };

  const bodyHitDist = intersectRayAABB(rayOrigin, { x: dx, y: dy, z: dz }, maxDist, bodyBox);

  if (headHitDist !== null && (bodyHitDist === null || headHitDist <= bodyHitDist + 0.15)) {
    return { hit: true, distance: headHitDist, isHeadshot: true };
  }
  if (bodyHitDist !== null && bodyHitDist >= 0.2) {
    return { hit: true, distance: bodyHitDist, isHeadshot: false };
  }
  return { hit: false, distance: maxDist, isHeadshot: false };
}
