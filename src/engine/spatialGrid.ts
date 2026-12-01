import type { ColliderBox, Vec3Like } from './collision.ts';
import {
  getWalkableFloorHeight,
  raycastCollidersAndGround,
  resolveCameraObstruction,
  resolveCircleColliderPush,
  resolveWaterCollision,
} from './collision.ts';

/**
 * Zero-GC Spatial Hash Grid for static colliders and world entities.
 * Eliminates O(N) brute-force scanning across 150+ Bermuda colliders on every actor/ray tick.
 */
export class SpatialHashGrid2D<T extends { minX: number; maxX: number; minZ: number; maxZ: number }> {
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly buckets = new Map<number, number[]>();
  private readonly items: T[] = [];
  private readonly stamps: Int32Array;
  private queryStamp = 0;

  constructor(items: T[], cellSize = 14) {
    this.cellSize = Math.max(2, cellSize);
    this.invCellSize = 1 / this.cellSize;
    this.items = items;
    this.stamps = new Int32Array(items.length);

    for (let idx = 0; idx < items.length; idx++) {
      const box = items[idx];
      const cx0 = Math.floor(box.minX * this.invCellSize);
      const cx1 = Math.floor(box.maxX * this.invCellSize);
      const cz0 = Math.floor(box.minZ * this.invCellSize);
      const cz1 = Math.floor(box.maxZ * this.invCellSize);
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const key = this.hashCell(cx, cz);
          let arr = this.buckets.get(key);
          if (!arr) {
            arr = [];
            this.buckets.set(key, arr);
          }
          arr.push(idx);
        }
      }
    }
  }

  private hashCell(cx: number, cz: number): number {
    // Pack signed integer cell coords [-2048..2047] safely into a 31-bit key
    return ((cx + 2048) << 12) | ((cz + 2048) & 0xfff);
  }

  public queryAABB(minX: number, maxX: number, minZ: number, maxZ: number, out: T[] = []): T[] {
    out.length = 0;
    const stamp = ++this.queryStamp;
    const cx0 = Math.floor(minX * this.invCellSize);
    const cx1 = Math.floor(maxX * this.invCellSize);
    const cz0 = Math.floor(minZ * this.invCellSize);
    const cz1 = Math.floor(maxZ * this.invCellSize);

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const bucket = this.buckets.get(this.hashCell(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const itemIdx = bucket[i];
          if (this.stamps[itemIdx] !== stamp) {
            this.stamps[itemIdx] = stamp;
            out.push(this.items[itemIdx]);
          }
        }
      }
    }
    return out;
  }

  public queryCircle(x: number, z: number, radius: number, out: T[] = []): T[] {
    return this.queryAABB(x - radius, x + radius, z - radius, z + radius, out);
  }

  public queryRaySegment(
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    maxDist: number,
    out: T[] = []
  ): T[] {
    const ex = ox + dx * maxDist;
    const ez = oz + dz * maxDist;
    const minX = Math.min(ox, ex) - 0.5;
    const maxX = Math.max(ox, ex) + 0.5;
    const minZ = Math.min(oz, ez) - 0.5;
    const maxZ = Math.max(oz, ez) + 0.5;
    return this.queryAABB(minX, maxX, minZ, maxZ, out);
  }

  public size(): number {
    return this.items.length;
  }
}

const _scratchColliders: ColliderBox[] = [];

export function resolveCircleColliderPushSpatial(
  x: number,
  y: number,
  z: number,
  radius: number,
  actorHeight: number,
  grid: SpatialHashGrid2D<ColliderBox>,
  islandLimit = 166
) {
  const near = grid.queryCircle(x, z, radius + 2.5, _scratchColliders);
  return resolveCircleColliderPush(x, y, z, radius, actorHeight, near, islandLimit);
}

export function getWalkableFloorHeightSpatial(
  x: number,
  z: number,
  currentY: number,
  grid: SpatialHashGrid2D<ColliderBox>,
  groundHeightFn: (x: number, z: number) => number
): number {
  const near = grid.queryCircle(x, z, 1.0, _scratchColliders);
  return getWalkableFloorHeight(x, z, currentY, near, groundHeightFn);
}

export function resolveWaterCollisionSpatial(
  prevX: number,
  prevZ: number,
  nextX: number,
  nextY: number,
  nextZ: number,
  maxWadeDepth: number,
  grid: SpatialHashGrid2D<ColliderBox>,
  groundHeightFn: (x: number, z: number) => number,
  waterHeightFn: (x: number, z: number) => number | null
) {
  const minX = Math.min(prevX, nextX) - 1.0;
  const maxX = Math.max(prevX, nextX) + 1.0;
  const minZ = Math.min(prevZ, nextZ) - 1.0;
  const maxZ = Math.max(prevZ, nextZ) + 1.0;
  const near = grid.queryAABB(minX, maxX, minZ, maxZ, _scratchColliders);
  return resolveWaterCollision(
    prevX,
    prevZ,
    nextX,
    nextY,
    nextZ,
    maxWadeDepth,
    near,
    groundHeightFn,
    waterHeightFn
  );
}

export function raycastCollidersAndGroundSpatial(
  origin: Vec3Like,
  dir: Vec3Like,
  maxDist: number,
  grid: SpatialHashGrid2D<ColliderBox>,
  groundHeightFn: (x: number, z: number) => number,
  ignoreInsideOrigin = true
) {
  const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const near = grid.queryRaySegment(
    origin.x,
    origin.z,
    dir.x / len,
    dir.z / len,
    maxDist,
    _scratchColliders
  );
  return raycastCollidersAndGround(origin, dir, maxDist, near, groundHeightFn, ignoreInsideOrigin);
}

export function resolveCameraObstructionSpatial(
  pivot: Vec3Like,
  desiredCam: Vec3Like,
  grid: SpatialHashGrid2D<ColliderBox>,
  groundHeightFn: (x: number, z: number) => number,
  minClearance = 0.42
): Vec3Like {
  const dx = desiredCam.x - pivot.x;
  const dz = desiredCam.z - pivot.z;
  const minX = Math.min(pivot.x, desiredCam.x) - 1.5;
  const maxX = Math.max(pivot.x, desiredCam.x) + 1.5;
  const minZ = Math.min(pivot.z, desiredCam.z) - 1.5;
  const maxZ = Math.max(pivot.z, desiredCam.z) + 1.5;
  const near =
    Math.hypot(dx, dz) < 0.01
      ? grid.queryCircle(pivot.x, pivot.z, 2.0, _scratchColliders)
      : grid.queryAABB(minX, maxX, minZ, maxZ, _scratchColliders);
  return resolveCameraObstruction(pivot, desiredCam, near, groundHeightFn, minClearance);
}
