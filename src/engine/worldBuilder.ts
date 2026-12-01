import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BERMUDA_BRIDGES,
  BERMUDA_BUILDINGS,
  BERMUDA_LOOT_DEFS,
  BERMUDA_REGIONS,
  BERMUDA_ROADS,
  OCEAN_WATER_LEVEL,
  buildBridgeColliders,
  buildEnterableBuildingColliders,
  distPointToSegment2D,
  getBermudaRegionAt,
  getBuildingFurnitureSpecs,
  getBuildingGroundY,
  getRiverChannelAtZ,
  getRiverInfoAt,
  groundHeightAt,
  waterHeightAt,
} from '../game/bermudaMap';
import type { BermudaBuildingSpec, CardinalSide } from '../game/bermudaMap';
import type { LootItemWorld } from '../game/types';
import { validateSpawnPosition } from './collision';
import type { ColliderBox } from './collision';
import { SpatialHashGrid2D } from './spatialGrid';
import {
  createBermudaTerrainMaterial,
  createOceanWaterMaterial,
  createRiverWaterMaterial,
  makeBrickWallTexture,
  makeCobbleRoadTexture,
  makeCorrugatedMetalTexture,
  makeMetalPanelTexture,
  makePlasterWallTexture,
  makeRoadAsphaltTexture,
  makeRockTexture,
  makeRoofTileTexture,
  makeRunwayTexture,
  makeSandTexture,
  makeSurfaceBumpTexture,
  makeWoodPlankTexture,
} from './threeHelpers';

export type { ColliderBox } from './collision';
export {
  BERMUDA_BRIDGES,
  BERMUDA_BUILDINGS,
  BERMUDA_LOOT_DEFS,
  BERMUDA_REGIONS,
  BERMUDA_ROADS,
  OCEAN_WATER_LEVEL,
  getBermudaRegionAt,
  groundHeightAt,
  waterHeightAt,
};

export interface WorldLandmark {
  name: string;
  x: number;
  z: number;
  biome: string;
}

export const BERMUDA_LANDMARKS: WorldLandmark[] = BERMUDA_REGIONS.map((r) => ({
  name: r.name,
  x: r.x,
  z: r.z,
  biome: r.biome,
}));

export const WORLD_LANDMARKS = BERMUDA_LANDMARKS;

export interface WorldBuildQuality {
  textureSize?: 128 | 256;
  terrainSegs?: number;
  enableShadows?: boolean;
  lowEndMode?: boolean;
  renderDistance?: number;
}

export interface CullableGroupEntry {
  obj: THREE.Object3D;
  x: number;
  z: number;
  maxDist: number;
}

export interface BuiltWorld {
  colliders: ColliderBox[];
  spatialGrid: SpatialHashGrid2D<ColliderBox>;
  cullGroups: CullableGroupEntry[];
  lootItems: LootItemWorld[];
  lootMeshes: Map<string, THREE.Group>;
  buggyGroup: THREE.Group;
  buggyPos: THREE.Vector3;
  buggyYaw: number;
  safeZoneRing: THREE.Mesh;
  safeZoneWall: THREE.Mesh;
  texturesToDispose: THREE.Texture[];
  materialsToDispose: THREE.Material[];
  oceanUniforms: { uTime: { value: number } };
  riverUniforms: { uTime: { value: number } };
  oceanOuterMat: THREE.MeshStandardMaterial;
  boats: { group: THREE.Group; baseY: number; phase: number }[];
}

function buildTerrainChunkGeometry(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  segs: number
): THREE.BufferGeometry {
  const w = maxX - minX;
  const d = maxZ - minZ;
  const geo = new THREE.PlaneGeometry(w, d, segs, segs);
  geo.rotateX(-Math.PI / 2);
  geo.translate((minX + maxX) * 0.5, 0, (minZ + maxZ) * 0.5);

  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const tmpColor = new THREE.Color();
  const eps = 0.65;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    // Analytic terrain normal ensures seamless edges across all 4 terrain chunks
    const hL = groundHeightAt(x - eps, z);
    const hR = groundHeightAt(x + eps, z);
    const hD = groundHeightAt(x, z - eps);
    const hU = groundHeightAt(x, z + eps);
    const nx = hL - hR;
    const ny = 2 * eps;
    const nz = hD - hU;
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i, nx / len, ny / len, nz / len);

    const riv = getRiverInfoAt(x, z);
    if (y < OCEAN_WATER_LEVEL + 0.55 || (riv.inBounds && riv.bankFactor > 0.35)) {
      tmpColor.setHex(0xe8d8aa); // Beach & river bank sand/pebble
    } else if (y > 8.5) {
      tmpColor.setHex(0xb3bec9); // Highland stone & alpine ridge
    } else if (Math.hypot(x + 92, z + 70) < 35) {
      tmpColor.setHex(0x96a1ab); // Hangar airfield apron
    } else if (Math.hypot(x + 76, z - 12) < 30) {
      tmpColor.setHex(0xaab4c0); // Bimasakti urban ground
    } else {
      tmpColor.setHex(0xffffff);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeBoundingSphere();
  return geo;
}

function buildRiverRibbonGeometry(): THREE.BufferGeometry {
  const zStart = -154;
  const zEnd = 114;
  const step = 2.5;
  const rows = Math.floor((zEnd - zStart) / step) + 1;
  const cols = 5; // across river width: left bank -> mid -> right bank
  const positions = new Float32Array(rows * cols * 3);
  const normals = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const bankEdge = new Float32Array(rows * cols);
  const worldZAttr = new Float32Array(rows * cols);
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const z = zStart + r * step;
    const ch = getRiverChannelAtZ(z);
    const vCoord = r / (rows - 1);
    for (let c = 0; c < cols; c++) {
      const uFrac = c / (cols - 1); // 0..1
      const lateral = (uFrac * 2 - 1) * (ch.halfWidth + 1.0);
      const x = ch.centerX + lateral;
      const idx = r * cols + c;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = ch.waterY + 0.015;
      positions[idx * 3 + 2] = z;
      normals[idx * 3] = 0;
      normals[idx * 3 + 1] = 1;
      normals[idx * 3 + 2] = 0;
      uvs[idx * 2] = uFrac;
      uvs[idx * 2 + 1] = vCoord * 12;
      bankEdge[idx] = Math.abs(uFrac * 2 - 1);
      worldZAttr[idx] = z;
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aBankEdge', new THREE.BufferAttribute(bankEdge, 1));
  geo.setAttribute('aWorldZ', new THREE.BufferAttribute(worldZAttr, 1));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

function buildRoadRibbonGeometry(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  width: number,
  stepMeters = 2.6
): THREE.BufferGeometry {
  const dx = bx - ax;
  const dz = bz - az;
  const totalLen = Math.hypot(dx, dz);
  const segs = Math.max(4, Math.ceil(totalLen / stepMeters));
  const halfW = width * 0.5;
  const nx = -(dz / (totalLen || 1));
  const nz = dx / (totalLen || 1);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const cx = ax + dx * t;
    const cz = az + dz * t;
    const lx = cx + nx * halfW;
    const lz = cz + nz * halfW;
    const rx = cx - nx * halfW;
    const rz = cz - nz * halfW;
    const ly = groundHeightAt(lx, lz) + 0.08;
    const ry = groundHeightAt(rx, rz) + 0.08;

    positions.push(lx, ly, lz, rx, ry, rz);
    const vDist = (t * totalLen) / 7.5;
    uvs.push(0, vDist, 1, vDist);
    if (i < segs) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildGablePrismGeometry(w: number, d: number, h: number): THREE.BufferGeometry {
  // Triangular cross-section extruded along Z or X depending on longer dimension
  const alongZ = d >= w;
  const span = alongZ ? w : d;
  const length = alongZ ? d : w;
  const shape = new THREE.Shape();
  shape.moveTo(-span * 0.5 - 0.35, 0);
  shape.lineTo(span * 0.5 + 0.35, 0);
  shape.lineTo(0, h);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: length + 0.7,
    bevelEnabled: false,
    steps: 1,
  });
  extrude.translate(0, 0, -(length + 0.7) * 0.5);
  if (!alongZ) {
    extrude.rotateY(Math.PI / 2);
  }
  extrude.computeVertexNormals();
  return extrude;
}

export function buildBattleIslandWorld(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  seed = 101,
  quality: WorldBuildQuality = {}
): BuiltWorld {
  const texSize = quality.textureSize ?? 256;
  const terrainSegs = Math.max(24, Math.min(64, quality.terrainSegs ?? 48));
  const enableShadows = quality.enableShadows ?? true;
  const lowEndMode = Boolean(quality.lowEndMode);

  const texturesToDispose: THREE.Texture[] = [];
  const materialsToDispose: THREE.Material[] = [];
  const cullGroups: CullableGroupEntry[] = [];
  const colliders: ColliderBox[] = [];
  const texLoader = new THREE.TextureLoader();
  const maxAniso = lowEndMode ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());

  // 1. Compact Android-Friendly PBR Textures (128px on Low-End / 256px Standard+)
  const grassTex = texLoader.load('/src/assets/images/tex_terrain_grass_1796138126637.jpg');
  grassTex.colorSpace = THREE.SRGBColorSpace;
  grassTex.wrapS = THREE.RepeatWrapping;
  grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(22, 22);
  grassTex.anisotropy = maxAniso;
  texturesToDispose.push(grassTex);

  const concreteTex = texLoader.load('/src/assets/images/tex_concrete_asphalt_1796138127665.jpg');
  concreteTex.colorSpace = THREE.SRGBColorSpace;
  concreteTex.wrapS = THREE.RepeatWrapping;
  concreteTex.wrapT = THREE.RepeatWrapping;
  concreteTex.repeat.set(3, 3);
  concreteTex.anisotropy = maxAniso;
  texturesToDispose.push(concreteTex);

  const sandTex = makeSandTexture(texSize);
  sandTex.anisotropy = maxAniso;
  texturesToDispose.push(sandTex);

  const rockTex = makeRockTexture(texSize);
  rockTex.anisotropy = maxAniso;
  texturesToDispose.push(rockTex);

  const roofTileTex = makeRoofTileTexture(texSize);
  roofTileTex.repeat.set(2, 2);
  roofTileTex.anisotropy = maxAniso;
  texturesToDispose.push(roofTileTex);

  const bumpTex = makeSurfaceBumpTexture();
  bumpTex.repeat.set(16, 16);
  texturesToDispose.push(bumpTex);

  const archBumpTex = makeSurfaceBumpTexture();
  archBumpTex.repeat.set(3, 3);
  texturesToDispose.push(archBumpTex);

  const roadTex = makeRoadAsphaltTexture(texSize);
  roadTex.anisotropy = maxAniso;
  texturesToDispose.push(roadTex);

  const cobbleTex = makeCobbleRoadTexture(texSize);
  cobbleTex.repeat.set(2, 2);
  cobbleTex.anisotropy = maxAniso;
  texturesToDispose.push(cobbleTex);

  const runwayTex = makeRunwayTexture(texSize);
  runwayTex.repeat.set(1, 5);
  runwayTex.anisotropy = maxAniso;
  texturesToDispose.push(runwayTex);

  const woodTex = makeWoodPlankTexture(texSize);
  woodTex.repeat.set(2, 2);
  texturesToDispose.push(woodTex);

  const metalTex = makeCorrugatedMetalTexture(texSize);
  metalTex.repeat.set(3, 2);
  texturesToDispose.push(metalTex);

  const plasterTex = makePlasterWallTexture(texSize);
  plasterTex.repeat.set(2, 2);
  texturesToDispose.push(plasterTex);

  const brickTex = makeBrickWallTexture(texSize);
  brickTex.repeat.set(2, 2);
  texturesToDispose.push(brickTex);

  const panelTex = makeMetalPanelTexture(texSize);
  panelTex.repeat.set(2, 2);
  texturesToDispose.push(panelTex);

  // 2. Terrain Chunking (4 Seamless Chunks scaled to Device Tier)
  const terrainMat = createBermudaTerrainMaterial(grassTex, sandTex, rockTex, bumpTex);
  materialsToDispose.push(terrainMat);
  const chunkBounds: [number, number, number, number][] = [
    [-220, 0, -220, 0],
    [0, 220, -220, 0],
    [-220, 0, 0, 220],
    [0, 220, 0, 220],
  ];
  for (const [x0, x1, z0, z1] of chunkBounds) {
    const chunkGeo = buildTerrainChunkGeometry(x0, x1, z0, z1, terrainSegs);
    const chunkMesh = new THREE.Mesh(chunkGeo, terrainMat);
    chunkMesh.receiveShadow = enableShadows;
    scene.add(chunkMesh);
  }

  // 3. Animated PBR Ocean (Shoreline Surf Foam + Shallow Lagoon Depth) + Outer Horizon Skirt
  const { material: oceanMat, uniforms: oceanUniforms } = createOceanWaterMaterial();
  materialsToDispose.push(oceanMat);
  const oceanSegs = lowEndMode ? 36 : 64;
  const oceanInnerGeo = new THREE.PlaneGeometry(460, 460, oceanSegs, oceanSegs);
  oceanInnerGeo.rotateX(-Math.PI / 2);
  const oPos = oceanInnerGeo.attributes.position;
  const oDepth = new Float32Array(oPos.count);
  for (let i = 0; i < oPos.count; i++) {
    const ox = oPos.getX(i);
    const oz = oPos.getZ(i);
    const gy = groundHeightAt(ox, oz);
    oDepth[i] = OCEAN_WATER_LEVEL - gy;
  }
  oceanInnerGeo.setAttribute('aDepth', new THREE.BufferAttribute(oDepth, 1));
  const oceanInner = new THREE.Mesh(oceanInnerGeo, oceanMat);
  oceanInner.position.y = OCEAN_WATER_LEVEL;
  scene.add(oceanInner);

  const oceanOuterGeo = new THREE.RingGeometry(225, 920, lowEndMode ? 28 : 48, 1);
  oceanOuterGeo.rotateX(-Math.PI / 2);
  const oceanOuterMat = new THREE.MeshStandardMaterial({
    color: 0x3b637f,
    roughness: 0.2,
    metalness: 0.45,
  });
  materialsToDispose.push(oceanOuterMat);
  const oceanOuter = new THREE.Mesh(oceanOuterGeo, oceanOuterMat);
  oceanOuter.position.y = OCEAN_WATER_LEVEL - 0.04;
  scene.add(oceanOuter);

  // 4. Meandering Flowing River Ribbon
  const { material: riverMat, uniforms: riverUniforms } = createRiverWaterMaterial();
  materialsToDispose.push(riverMat);
  const riverGeo = buildRiverRibbonGeometry();
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  scene.add(riverMesh);

  // Shared PBR Architecture Materials + Tint Cache
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    bumpMap: lowEndMode ? null : archBumpTex,
    bumpScale: 0.08,
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.08,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: plasterTex,
    bumpMap: lowEndMode ? null : archBumpTex,
    bumpScale: 0.06,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.04,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    map: brickTex,
    bumpMap: lowEndMode ? null : archBumpTex,
    bumpScale: 0.12,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.05,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    bumpMap: lowEndMode ? null : archBumpTex,
    bumpScale: 0.08,
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0.05,
  });
  const metalPanelMat = new THREE.MeshStandardMaterial({
    map: panelTex,
    bumpMap: lowEndMode ? null : archBumpTex,
    bumpScale: 0.06,
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.62,
  });
  const metalRoofMat = new THREE.MeshStandardMaterial({
    map: metalTex,
    color: 0xffffff,
    roughness: 0.44,
    metalness: 0.65,
  });
  const tileRoofMat = new THREE.MeshStandardMaterial({
    map: roofTileTex,
    bumpMap: archBumpTex,
    bumpScale: 0.1,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.08,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.85,
    transparent: true,
    opacity: 0.76,
  });
  const trimAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.36, metalness: 0.55 });
  const darkSlateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.25 });
  const stonePlinthMat = new THREE.MeshStandardMaterial({ map: rockTex, color: 0x94a3b8, roughness: 0.88, metalness: 0.06 });
  const interiorCrateMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xd9a773, roughness: 0.75, metalness: 0.08 });
  const containerRedMat = new THREE.MeshStandardMaterial({ map: metalTex, color: 0xb91c1c, roughness: 0.48, metalness: 0.52 });
  const containerBlueMat = new THREE.MeshStandardMaterial({ map: metalTex, color: 0x1d4ed8, roughness: 0.48, metalness: 0.52 });

  const matCache = new Map<string, THREE.MeshStandardMaterial>();
  const getWallMaterial = (style: BermudaBuildingSpec['wallStyle'], tintHex?: number): THREE.MeshStandardMaterial => {
    const base =
      style === 'brick'
        ? brickMat
        : style === 'wood'
        ? woodMat
        : style === 'metal'
        ? metalPanelMat
        : style === 'plaster'
        ? plasterMat
        : style === 'glass'
        ? metalPanelMat
        : concreteMat;
    if (!tintHex) return base;
    const key = `${style}_${tintHex}`;
    let cached = matCache.get(key);
    if (!cached) {
      cached = base.clone();
      cached.color.setHex(tintHex);
      matCache.set(key, cached);
    }
    return cached;
  };

  const getRoofMaterial = (style: BermudaBuildingSpec['roofStyle'], tintHex?: number): THREE.MeshStandardMaterial => {
    const base = style === 'gable' || style === 'hip' ? tileRoofMat : metalRoofMat;
    if (!tintHex) return base;
    const key = `roof_${style}_${tintHex}`;
    let cached = matCache.get(key);
    if (!cached) {
      cached = base.clone();
      cached.color.setHex(tintHex);
      matCache.set(key, cached);
    }
    return cached;
  };

  // 5. Batched Terrain-Conforming Road Ribbons & Urban Sidewalk Curbs (Clipped cleanly around Plazas & Bridges)
  const roadAsphaltMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadCobbleMat = new THREE.MeshStandardMaterial({
    map: cobbleTex,
    bumpMap: archBumpTex,
    bumpScale: 0.12,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const asphaltGeos: THREE.BufferGeometry[] = [];
  const cobbleGeos: THREE.BufferGeometry[] = [];
  const curbGeos: THREE.BufferGeometry[] = [];
  const lampPositions: { x: number; y: number; z: number }[] = [];

  for (const road of BERMUDA_ROADS) {
    const dx = road.bx - road.ax;
    const dz = road.bz - road.az;
    const totalLen = Math.hypot(dx, dz) || 1;
    const fromReg = BERMUDA_REGIONS.find((r) => r.id === road.from);
    const toReg = BERMUDA_REGIONS.find((r) => r.id === road.to);
    const startTrim = (fromReg?.plazaClearRadius ?? 6) / totalLen;
    const endTrim = 1 - (toReg?.plazaClearRadius ?? 6) / totalLen;

    // Check if this road spans a river bridge; if so split into two dry-bank approaches stopping cleanly at bridge ends
    const bridge = BERMUDA_BRIDGES.find((b) => b.roadId === road.id);
    const subSpans: [number, number][] = [];
    if (bridge) {
      const bridgeT =
        ((bridge.x - road.ax) * dx + (bridge.z - road.az) * dz) / (totalLen * totalLen);
      const halfSpanT = (bridge.length * 0.5 + 1.4) / totalLen;
      if (bridgeT - halfSpanT > startTrim + 0.02) {
        subSpans.push([startTrim, bridgeT - halfSpanT]);
      }
      if (endTrim > bridgeT + halfSpanT + 0.02) {
        subSpans.push([bridgeT + halfSpanT, endTrim]);
      }
    } else if (endTrim > startTrim + 0.02) {
      subSpans.push([startTrim, endTrim]);
    }

    for (const [t0, t1] of subSpans) {
      const sx = road.ax + dx * t0;
      const sz = road.az + dz * t0;
      const ex = road.ax + dx * t1;
      const ez = road.az + dz * t1;
      const ribbon = buildRoadRibbonGeometry(sx, sz, ex, ez, road.width);
      if (road.style === 'cobble') cobbleGeos.push(ribbon);
      else asphaltGeos.push(ribbon);

      // Raised sidewalk/curb shoulders on paved & cobble roads
      const spanLen = Math.hypot(ex - sx, ez - sz);
      if (road.style === 'asphalt' || road.style === 'cobble') {
        const nx = -(dz / totalLen);
        const nz = dx / totalLen;
        for (const side of [-1, 1]) {
          const off = (road.width * 0.5 + 0.65) * side;
          curbGeos.push(
            buildRoadRibbonGeometry(sx + nx * off, sz + nz * off, ex + nx * off, ez + nz * off, 1.15, 4.0)
          );
        }
      }

      // Streetlamp positions spaced evenly along road edges
      const lampsCount = Math.floor(spanLen / 28);
      const nx = -(dz / totalLen);
      const nz = dx / totalLen;
      for (let l = 1; l <= lampsCount; l++) {
        const lt = l / (lampsCount + 1);
        const side = l % 2 === 0 ? 1 : -1;
        const lx = sx + (ex - sx) * lt + nx * (road.width * 0.5 + 1.2) * side;
        const lz = sz + (ez - sz) * lt + nz * (road.width * 0.5 + 1.2) * side;
        const ly = groundHeightAt(lx, lz);
        if (ly >= OCEAN_WATER_LEVEL + 0.6 && waterHeightAt(lx, lz) === null) {
          lampPositions.push({ x: lx, y: ly, z: lz });
        }
      }
    }
  }

  if (asphaltGeos.length > 0) {
    const mergedAsphalt = mergeGeometries(asphaltGeos, false);
    if (mergedAsphalt) {
      const m = new THREE.Mesh(mergedAsphalt, roadAsphaltMat);
      m.receiveShadow = enableShadows;
      scene.add(m);
    }
  }
  if (cobbleGeos.length > 0) {
    const mergedCobble = mergeGeometries(cobbleGeos, false);
    if (mergedCobble) {
      const m = new THREE.Mesh(mergedCobble, roadCobbleMat);
      m.receiveShadow = enableShadows;
      scene.add(m);
    }
  }
  if (curbGeos.length > 0) {
    const mergedCurb = mergeGeometries(curbGeos, false);
    if (mergedCurb) {
      const m = new THREE.Mesh(mergedCurb, concreteMat);
      m.receiveShadow = enableShadows;
      scene.add(m);
    }
  }

  // Regional Circular Paving Plazas (connects Clock Tower, Kota Tua, Katulistiwa, Bimasakti seamlessly to spokes)
  for (const reg of BERMUDA_REGIONS) {
    if (reg.id === 'peak' || reg.id === 'hangar' || reg.id === 'sentosa') continue;
    const py = groundHeightAt(reg.x, reg.z);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(reg.plazaClearRadius + 1.2, reg.plazaClearRadius + 1.5, 0.16, 24),
      reg.id === 'kota_tua' || reg.id === 'clock_tower' ? roadCobbleMat : concreteMat
    );
    pad.position.set(reg.x, py + 0.04, reg.z);
    pad.receiveShadow = enableShadows;
    scene.add(pad);
  }

  // 6. 3D River Bridges (Piers anchored in riverbed, approach ramps, decks, guardrails, collision)
  for (const br of BERMUDA_BRIDGES) {
    const group = new THREE.Group();
    group.position.set(br.x, br.deckY, br.z);
    group.rotation.y = br.yaw;

    const deckMat = br.style === 'stone' ? roadCobbleMat : concreteMat;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(br.width, 0.32, br.length), deckMat);
    deck.position.y = -0.02;
    deck.castShadow = enableShadows;
    deck.receiveShadow = enableShadows;
    group.add(deck);

    // Angled abutment ramps connecting smoothly to both dry bank elevations
    const sinY = Math.sin(br.yaw);
    const cosY = Math.cos(br.yaw);
    const halfL = br.length * 0.5;
    for (const endSign of [-1, 1]) {
      const rampLen = 4.8;
      const bankX = br.x + sinY * (halfL + rampLen) * endSign;
      const bankZ = br.z + cosY * (halfL + rampLen) * endSign;
      const bankY = groundHeightAt(bankX, bankZ);
      const drop = br.deckY - bankY;
      const slope = Math.atan2(drop, rampLen);
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(br.width, 0.34, Math.hypot(rampLen, drop) + 0.4),
        deckMat
      );
      ramp.position.set(0, -drop * 0.5 - 0.02, (halfL + rampLen * 0.5) * endSign);
      ramp.rotation.x = endSign > 0 ? slope : -slope;
      ramp.receiveShadow = enableShadows;
      group.add(ramp);
    }

    // 4 Concrete Support Piers anchored deep into riverbed (-4.5m below deck)
    for (const pz of [-halfL * 0.65, 0, halfL * 0.65]) {
      for (const px of [-br.width * 0.38, br.width * 0.38]) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 5.2, 8), stonePlinthMat);
        pier.position.set(px, -2.6, pz);
        pier.castShadow = enableShadows;
        group.add(pier);
      }
    }

    // Bridge Side Guardrails & Posts + Bridge Lamps
    for (const side of [-1, 1]) {
      const rx = (br.width * 0.5 - 0.16) * side;
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, br.length), trimAmberMat);
      topRail.position.set(rx, 0.96, 0);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, br.length), stonePlinthMat);
      curb.position.set(rx, 0.24, 0);
      group.add(topRail, curb);

      for (let z = -halfL + 0.6; z <= halfL - 0.5; z += 3.2) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.96, 0.2), darkSlateMat);
        post.position.set(rx, 0.52, z);
        group.add(post);
      }
      // Corner bridge lights
      for (const lz of [-halfL * 0.72, halfL * 0.72]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.4, 6), darkSlateMat);
        pole.position.set(rx, 1.8, lz);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 8, 6),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
        );
        bulb.position.set(rx, 3.55, lz);
        group.add(pole, bulb);
      }
    }

    scene.add(group);
    colliders.push(...buildBridgeColliders(br));
  }

  // 7. Reworked Enterable Houses & Regional Buildings (Foundations, Porch Steps, Gables, Windows, Connected Stairs, Yards, Fitted Furniture)
  const buildEnterableBuildingMesh = (spec: BermudaBuildingSpec, baseGy: number) => {
    const group = new THREE.Group();
    group.position.set(spec.x, baseGy, spec.z);

    const wallMat = getWallMaterial(spec.wallStyle, spec.wallTintHex);
    const roofMat = getRoofMaterial(spec.roofStyle, spec.roofTintHex);
    const wallT = 0.42;
    const hw = spec.w * 0.5;
    const hd = spec.d * 0.5;
    const doorWidth = spec.openBay ? Math.min(spec.w, spec.d) * 0.58 : 2.6;
    const doorHeight = spec.openBay ? Math.min(spec.h1 - 0.35, 3.6) : 2.45;
    const floor1Top = 0.24;
    const floor2Base = spec.h1;
    const floor2Top = spec.h1 + 0.24;
    const totalH = spec.floors === 2 ? spec.h1 + (spec.h2 || 3.2) + 0.24 : spec.h1;

    // Deep Masonry Foundation + Stepped Stone Skirting Plinth
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.16, 2.84, spec.d + 0.16), stonePlinthMat);
    foundation.position.y = -2.6 + 1.42;
    foundation.receiveShadow = enableShadows;
    const plinthTrim = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.32, 0.22, spec.d + 0.32), darkSlateMat);
    plinthTrim.position.y = 0.14;
    plinthTrim.receiveShadow = enableShadows;
    group.add(foundation, plinthTrim);

    // Ground Floor Interior Finish
    const interiorFloor = new THREE.Mesh(new THREE.BoxGeometry(spec.w - 0.24, 0.06, spec.d - 0.24), woodMat);
    interiorFloor.position.y = floor1Top + 0.02;
    interiorFloor.receiveShadow = enableShadows;
    group.add(interiorFloor);

    // Front Porch Step & Doorway Threshold
    const porchW = Math.min(doorWidth + 0.8, 3.4);
    const porchD = 1.25;
    const porchMesh = new THREE.Mesh(
      new THREE.BoxGeometry(
        spec.doorSide === 'N' || spec.doorSide === 'S' ? porchW : porchD,
        0.24,
        spec.doorSide === 'N' || spec.doorSide === 'S' ? porchD : porchW
      ),
      concreteMat
    );
    if (spec.doorSide === 'S') porchMesh.position.set(0, 0.06, hd + porchD * 0.5);
    else if (spec.doorSide === 'N') porchMesh.position.set(0, 0.06, -(hd + porchD * 0.5));
    else if (spec.doorSide === 'E') porchMesh.position.set(hw + porchD * 0.5, 0.06, 0);
    else porchMesh.position.set(-(hw + porchD * 0.5), 0.06, 0);
    porchMesh.receiveShadow = enableShadows;
    group.add(porchMesh);

    // Android LOD for fine facade trim, window mullions, balusters & fitted interior furniture
    const lod = new THREE.LOD();
    const detailHigh = new THREE.Group();
    const detailLow = new THREE.Group();
    lod.addLevel(detailHigh, 0);
    lod.addLevel(detailLow, lowEndMode ? 48 : 88);
    group.add(lod);
    cullGroups.push({ obj: detailHigh, x: spec.x, z: spec.z, maxDist: lowEndMode ? 65 : 115 });
    cullGroups.push({ obj: group, x: spec.x, z: spec.z, maxDist: 280 });

    const addWallMesh = (side: CardinalSide, minY: number, maxY: number, hasDoor: boolean) => {
      const h = maxY - minY;
      const cy = minY + h * 0.5;
      if (side === 'N' || side === 'S') {
        const cz = side === 'N' ? -hd + wallT * 0.5 : hd - wallT * 0.5;
        if (!hasDoor) {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(spec.w, h, wallT), wallMat);
          wall.position.set(0, cy, cz);
          wall.castShadow = enableShadows;
          wall.receiveShadow = enableShadows;
          group.add(wall);

          // Framed Architectural Window with Header, Sill & Center Mullion
          const winW = Math.min(spec.w * 0.44, 3.2);
          const winH = Math.min(1.25, h * 0.42);
          const winY = minY + h * 0.56;
          const win = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, wallT + 0.06), glassMat);
          win.position.set(0, winY, cz);
          const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.3, 0.14, wallT + 0.24), darkSlateMat);
          sill.position.set(0, winY - winH * 0.5 - 0.06, cz);
          const header = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.28, 0.14, wallT + 0.18), darkSlateMat);
          header.position.set(0, winY + winH * 0.5 + 0.06, cz);
          const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, winH, wallT + 0.12), darkSlateMat);
          mullion.position.set(0, winY, cz);
          detailHigh.add(win, sill, header, mullion);
        } else {
          const segW = (spec.w - doorWidth) * 0.5;
          if (segW > 0.2) {
            const left = new THREE.Mesh(new THREE.BoxGeometry(segW, h, wallT), wallMat);
            left.position.set(-hw + segW * 0.5, cy, cz);
            left.castShadow = enableShadows;
            left.receiveShadow = enableShadows;
            const right = new THREE.Mesh(new THREE.BoxGeometry(segW, h, wallT), wallMat);
            right.position.set(hw - segW * 0.5, cy, cz);
            right.castShadow = enableShadows;
            right.receiveShadow = enableShadows;
            group.add(left, right);
          }
          if (doorHeight < maxY - 0.15) {
            const lintelH = maxY - doorHeight;
            const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, lintelH, wallT), wallMat);
            lintel.position.set(0, doorHeight + lintelH * 0.5, cz);
            lintel.castShadow = enableShadows;
            group.add(lintel);
          }
          if (!spec.openBay) {
            const frameTop = new THREE.Mesh(new THREE.BoxGeometry(doorWidth + 0.24, 0.16, wallT + 0.18), trimAmberMat);
            frameTop.position.set(0, doorHeight, cz);
            const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.14, doorHeight, wallT + 0.14), darkSlateMat);
            jambL.position.set(-doorWidth * 0.5, doorHeight * 0.5, cz);
            const jambR = jambL.clone();
            jambR.position.set(doorWidth * 0.5, doorHeight * 0.5, cz);
            const openLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.1, doorHeight - 0.2, 1.0), woodMat);
            openLeaf.position.set(-doorWidth * 0.5 + 0.1, (doorHeight - 0.2) * 0.5 + 0.1, cz + (side === 'N' ? 0.55 : -0.55));
            detailHigh.add(frameTop, jambL, jambR, openLeaf);
          }
        }
      } else {
        const cx = side === 'W' ? -hw + wallT * 0.5 : hw - wallT * 0.5;
        if (!hasDoor) {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, spec.d), wallMat);
          wall.position.set(cx, cy, 0);
          wall.castShadow = enableShadows;
          wall.receiveShadow = enableShadows;
          group.add(wall);

          const winD = Math.min(spec.d * 0.44, 3.2);
          const winH = Math.min(1.25, h * 0.42);
          const winY = minY + h * 0.56;
          const win = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.06, winH, winD), glassMat);
          win.position.set(cx, winY, 0);
          const sill = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.24, 0.14, winD + 0.3), darkSlateMat);
          sill.position.set(cx, winY - winH * 0.5 - 0.06, 0);
          const header = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.18, 0.14, winD + 0.28), darkSlateMat);
          header.position.set(cx, winY + winH * 0.5 + 0.06, 0);
          const mullion = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.12, winH, 0.1), darkSlateMat);
          mullion.position.set(cx, winY, 0);
          detailHigh.add(win, sill, header, mullion);
        } else {
          const segD = (spec.d - doorWidth) * 0.5;
          if (segD > 0.2) {
            const north = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, segD), wallMat);
            north.position.set(cx, cy, -hd + segD * 0.5);
            north.castShadow = enableShadows;
            north.receiveShadow = enableShadows;
            const south = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, segD), wallMat);
            south.position.set(cx, cy, hd - segD * 0.5);
            south.castShadow = enableShadows;
            south.receiveShadow = enableShadows;
            group.add(north, south);
          }
          if (doorHeight < maxY - 0.15) {
            const lintelH = maxY - doorHeight;
            const lintel = new THREE.Mesh(new THREE.BoxGeometry(wallT, lintelH, doorWidth), wallMat);
            lintel.position.set(cx, doorHeight + lintelH * 0.5, 0);
            lintel.castShadow = enableShadows;
            group.add(lintel);
          }
          if (!spec.openBay) {
            const frameTop = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.18, 0.16, doorWidth + 0.24), trimAmberMat);
            frameTop.position.set(cx, doorHeight, 0);
            const jambN = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.14, doorHeight, 0.14), darkSlateMat);
            jambN.position.set(cx, doorHeight * 0.5, -doorWidth * 0.5);
            const jambS = jambN.clone();
            jambS.position.set(cx, doorHeight * 0.5, doorWidth * 0.5);
            const openLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.0, doorHeight - 0.2, 0.1), woodMat);
            openLeaf.position.set(cx + (side === 'W' ? 0.55 : -0.55), (doorHeight - 0.2) * 0.5 + 0.1, -doorWidth * 0.5 + 0.1);
            detailHigh.add(frameTop, jambN, jambS, openLeaf);
          }
        }
      }
    };

    // Ground floor perimeter walls
    (['N', 'S', 'E', 'W'] as CardinalSide[]).forEach((side) => {
      addWallMesh(side, 0, floor2Base, side === spec.doorSide);
    });

    // Collision-checked Interior Furniture anchored cleanly inside walls
    for (const furn of getBuildingFurnitureSpecs(spec)) {
      const fx = furn.x - spec.x;
      const fz = furn.z - spec.z;
      const mat =
        furn.kind === 'console'
          ? metalPanelMat
          : furn.kind === 'crate'
          ? interiorCrateMat
          : woodMat;
      const box = new THREE.Mesh(new THREE.BoxGeometry(furn.w, furn.h, furn.d), mat);
      box.position.set(fx, floor1Top + furn.h * 0.5, fz);
      box.castShadow = enableShadows;
      box.receiveShadow = enableShadows;
      detailHigh.add(box);
      if (furn.kind === 'console') {
        const screen = new THREE.Mesh(new THREE.BoxGeometry(furn.w * 0.72, 0.45, 0.12), glassMat);
        screen.position.set(fx, floor1Top + furn.h + 0.24, fz);
        detailHigh.add(screen);
      }
    }

    // 2nd Floor + Balcony + Connected Walkable Stepped Stairs with Side Stringers
    if (spec.floors === 2) {
      const f2Slab = new THREE.Mesh(new THREE.BoxGeometry(spec.w, 0.24, spec.d), concreteMat);
      f2Slab.position.y = floor2Base + 0.12;
      f2Slab.castShadow = enableShadows;
      f2Slab.receiveShadow = enableShadows;
      group.add(f2Slab);

      const balconySide = spec.balconySide || spec.doorSide;
      (['N', 'S', 'E', 'W'] as CardinalSide[]).forEach((side) => {
        addWallMesh(side, floor2Top, totalH, side === balconySide);
      });

      const bDepth = 2.4;
      if (balconySide === 'N' || balconySide === 'S') {
        const sign = balconySide === 'S' ? 1 : -1;
        const bz = sign * (hd + bDepth * 0.5);
        const bSlab = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.96, 0.24, bDepth), concreteMat);
        bSlab.position.set(0, floor2Base + 0.12, bz);
        bSlab.castShadow = enableShadows;
        bSlab.receiveShadow = enableShadows;
        const railZ = sign * (hd + bDepth - 0.14);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.96, 0.1, 0.14), trimAmberMat);
        topRail.position.set(0, floor2Top + 0.9, railZ);
        group.add(bSlab, topRail);

        for (let px = -hw * 0.85; px <= hw * 0.85; px += 1.4) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), darkSlateMat);
          post.position.set(px, floor2Top + 0.45, railZ);
          detailHigh.add(post);
        }
      } else {
        const sign = balconySide === 'E' ? 1 : -1;
        const bx = sign * (hw + bDepth * 0.5);
        const bSlab = new THREE.Mesh(new THREE.BoxGeometry(bDepth, 0.24, spec.d * 0.96), concreteMat);
        bSlab.position.set(bx, floor2Base + 0.12, 0);
        bSlab.castShadow = enableShadows;
        bSlab.receiveShadow = enableShadows;
        const railX = sign * (hw + bDepth - 0.14);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, spec.d * 0.96), trimAmberMat);
        topRail.position.set(railX, floor2Top + 0.9, 0);
        group.add(bSlab, topRail);

        for (let pz = -hd * 0.85; pz <= hd * 0.85; pz += 1.4) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), darkSlateMat);
          post.position.set(railX, floor2Top + 0.45, pz);
          detailHigh.add(post);
        }
      }

      if (spec.hasStairs) {
        const steps = 8;
        const risePerStep = (floor2Top - floor1Top) / steps;
        const stepW = 1.65;
        const stepRun = 0.68;
        if (balconySide === 'N' || balconySide === 'S') {
          const sign = balconySide === 'S' ? 1 : -1;
          const startX = hw * 0.92 - steps * stepRun;
          const stairZ = sign * (hd + bDepth * 0.5);
          for (let s = 0; s < steps; s++) {
            const stepH = floor1Top + (s + 1) * risePerStep;
            const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(stepRun + 0.08, stepH, stepW), concreteMat);
            stepMesh.position.set(startX + (s + 0.5) * stepRun, stepH * 0.5, stairZ);
            stepMesh.castShadow = enableShadows;
            stepMesh.receiveShadow = enableShadows;
            group.add(stepMesh);
          }
          // Angled stair handrail
          const railLen = Math.hypot(steps * stepRun, floor2Top - floor1Top);
          const railPitch = Math.atan2(floor2Top - floor1Top, steps * stepRun);
          const handrail = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.09, 0.1), trimAmberMat);
          handrail.position.set(startX + steps * stepRun * 0.5, (floor1Top + floor2Top) * 0.5 + 0.78, stairZ + sign * (stepW * 0.45));
          handrail.rotation.z = railPitch;
          detailHigh.add(handrail);
        } else {
          const sign = balconySide === 'E' ? 1 : -1;
          const startZ = hd * 0.92 - steps * stepRun;
          const stairX = sign * (hw + bDepth * 0.5);
          for (let s = 0; s < steps; s++) {
            const stepH = floor1Top + (s + 1) * risePerStep;
            const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(stepW, stepH, stepRun + 0.08), concreteMat);
            stepMesh.position.set(stairX, stepH * 0.5, startZ + (s + 0.5) * stepRun);
            stepMesh.castShadow = enableShadows;
            stepMesh.receiveShadow = enableShadows;
            group.add(stepMesh);
          }
          const railLen = Math.hypot(steps * stepRun, floor2Top - floor1Top);
          const railPitch = Math.atan2(floor2Top - floor1Top, steps * stepRun);
          const handrail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, railLen), trimAmberMat);
          handrail.position.set(stairX + sign * (stepW * 0.45), (floor1Top + floor2Top) * 0.5 + 0.78, startZ + steps * stepRun * 0.5);
          handrail.rotation.x = -railPitch;
          detailHigh.add(handrail);
        }
      }
    }

    // Solid Roof Ring & Region-Specific Architectural Roofs (zero floating overhangs)
    const ceilingSlab = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.44, 0.28, spec.d + 0.44), concreteMat);
    ceilingSlab.position.y = totalH + 0.14;
    ceilingSlab.castShadow = enableShadows;
    ceilingSlab.receiveShadow = enableShadows;
    group.add(ceilingSlab);

    if (spec.roofStyle === 'gable') {
      const gableGeo = buildGablePrismGeometry(spec.w, spec.d, 2.35);
      const gableMesh = new THREE.Mesh(gableGeo, roofMat);
      gableMesh.position.y = totalH + 0.24;
      gableMesh.castShadow = enableShadows;
      gableMesh.receiveShadow = enableShadows;
      group.add(gableMesh);

      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.8, 0.75), brickMat);
      chimney.position.set(-hw * 0.45, totalH + 1.4, -hd * 0.35);
      detailHigh.add(chimney);
    } else if (spec.roofStyle === 'hip') {
      const roofH = 2.55;
      const roofCone = new THREE.Mesh(new THREE.ConeGeometry(Math.max(spec.w, spec.d) * 0.74, roofH, 4), roofMat);
      roofCone.rotation.y = Math.PI / 4;
      roofCone.scale.set((spec.w + 0.5) / Math.max(spec.w, spec.d), 1, (spec.d + 0.5) / Math.max(spec.w, spec.d));
      roofCone.position.y = totalH + 0.24 + roofH * 0.5;
      roofCone.castShadow = enableShadows;
      roofCone.receiveShadow = enableShadows;
      group.add(roofCone);
    } else if (spec.roofStyle === 'hangar') {
      const arch = new THREE.Mesh(
        new THREE.CylinderGeometry(hd, hd, spec.w, 16, 1, false, 0, Math.PI),
        roofMat
      );
      arch.rotation.z = Math.PI / 2;
      arch.position.y = totalH + 0.22;
      arch.castShadow = enableShadows;
      group.add(arch);
    } else if (spec.roofStyle === 'dome') {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(spec.w, spec.d) * 0.46, Math.min(spec.w, spec.d) * 0.48, 0.8, 18), darkSlateMat);
      collar.position.y = totalH + 0.6;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(Math.min(spec.w, spec.d) * 0.44, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        roofMat
      );
      dome.position.y = totalH + 0.95;
      dome.castShadow = enableShadows;
      const scopeBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 5.2, 12), glassMat);
      scopeBarrel.position.set(1.8, totalH + 3.6, -1.2);
      scopeBarrel.rotation.z = -0.65;
      scopeBarrel.rotation.y = 0.4;
      group.add(collar, dome, scopeBarrel);
    } else if (spec.roofStyle === 'clocktower') {
      const belfry = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.68, 5.8, spec.d * 0.68), wallMat);
      belfry.position.y = totalH + 3.1;
      belfry.castShadow = enableShadows;
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(spec.w * 0.78, 0.36, spec.d * 0.78), darkSlateMat);
      cornice.position.y = totalH + 6.0;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(spec.w * 0.44, 4.4, 4), trimAmberMat);
      spire.rotation.y = Math.PI / 4;
      spire.position.y = totalH + 6.18 + 2.2;
      group.add(belfry, cornice, spire);

      const dialGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.16, 16);
      const dialFaceMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.45 });
      const dialOffsets: [number, number, number, number][] = [
        [0, 0, spec.d * 0.34 + 0.1, Math.PI / 2],
        [0, 0, -(spec.d * 0.34 + 0.1), Math.PI / 2],
        [spec.w * 0.34 + 0.1, Math.PI / 2, 0, Math.PI / 2],
        [-(spec.w * 0.34 + 0.1), Math.PI / 2, 0, Math.PI / 2],
      ];
      dialOffsets.forEach(([ox, ry, oz, rx]) => {
        const dial = new THREE.Mesh(dialGeo, dialFaceMat);
        dial.position.set(ox, totalH + 4.1, oz);
        dial.rotation.x = rx;
        dial.rotation.z = ry;
        group.add(dial);
      });
    } else {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.45, 0.42, spec.d + 0.45), trimAmberMat);
      parapet.position.y = totalH + 0.42;
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 1.4), darkSlateMat);
      hvac.position.set(hw * 0.35, totalH + 0.68, -hd * 0.3);
      group.add(parapet);
      detailHigh.add(hvac);
    }

    // Fenced Residential Yard (Halaman Rumah) + Front Walkway + Shrub Planters (LOD0)
    if (spec.hasYard) {
      const yardPad = 2.8;
      const yMinX = -hw - yardPad;
      const yMaxX = hw + yardPad;
      const yMinZ = -hd - yardPad;
      const yMaxZ = hd + yardPad;
      const gateGap = 3.2;
      const fenceMat = spec.region === 'kota_tua' || spec.region === 'clock_tower' ? stonePlinthMat : woodMat;

      const emitFenceBar = (fx: number, fz: number, fw: number, fd: number) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.88, fd), fenceMat);
        rail.position.set(fx, 0.44, fz);
        rail.castShadow = enableShadows;
        rail.receiveShadow = enableShadows;
        detailHigh.add(rail);
        colliders.push({
          minX: spec.x + fx - fw * 0.5,
          maxX: spec.x + fx + fw * 0.5,
          minZ: spec.z + fz - fd * 0.5,
          maxZ: spec.z + fz + fd * 0.5,
          minY: baseGy - 0.5,
          maxY: baseGy + 0.92,
          walkable: false,
          tag: `${spec.id}_yard_fence`,
        });
      };

      // North / South yard fence segments (leave wide gate open on doorSide)
      for (const side of ['N', 'S'] as const) {
        const fz = side === 'N' ? yMinZ : yMaxZ;
        if (spec.doorSide === side) {
          const segW = (yMaxX - yMinX - gateGap) * 0.5;
          emitFenceBar(yMinX + segW * 0.5, fz, segW, 0.22);
          emitFenceBar(yMaxX - segW * 0.5, fz, segW, 0.22);
        } else {
          emitFenceBar(0, fz, yMaxX - yMinX, 0.22);
        }
      }
      // East / West yard fence segments
      for (const side of ['W', 'E'] as const) {
        const fx = side === 'W' ? yMinX : yMaxX;
        if (spec.doorSide === side) {
          const segD = (yMaxZ - yMinZ - gateGap) * 0.5;
          emitFenceBar(fx, yMinZ + segD * 0.5, 0.22, segD);
          emitFenceBar(fx, yMaxZ - segD * 0.5, 0.22, segD);
        } else {
          emitFenceBar(fx, 0, 0.22, yMaxZ - yMinZ);
        }
      }
    }

    scene.add(group);
    colliders.push(...buildEnterableBuildingColliders(spec, baseGy));
  };

  for (const spec of BERMUDA_BUILDINGS) {
    const gy = getBuildingGroundY(spec);
    buildEnterableBuildingMesh(spec, gy);
  }

  // 8. Unique Regional Landmarks, Harbor Pier & Docked Boats
  const boats: BuiltWorld['boats'] = [];

  // A. PEAK: Highland Watchpost Tower + Beacon + Valley Mist Ribbons
  {
    const px = 2;
    const pz = -86;
    const pgy = groundHeightAt(px, pz);
    const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.7, 5.8, 8), stonePlinthMat);
    towerBase.position.set(px, pgy + 2.3, pz);
    towerBase.castShadow = enableShadows;
    const obsDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.6, 0.4, 8), woodMat);
    obsDeck.position.set(px, pgy + 5.3, pz);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 4.2, 8), trimAmberMat);
    mast.position.set(px, pgy + 7.4, pz);
    scene.add(towerBase, obsDeck, mast);
    colliders.push({
      minX: px - 2.4,
      maxX: px + 2.4,
      minZ: pz - 2.4,
      maxZ: pz + 2.4,
      minY: pgy - 1,
      maxY: pgy + 5.4,
      walkable: false,
      tag: 'peak_monument',
    });

    // Soft Mountain Valley Mist Layers around Peak northern ridges
    const mistMat = new THREE.MeshBasicMaterial({
      color: 0xe2eef8,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mistSpots: [number, number, number, number][] = [
      [-10, 9.5, -124, 34],
      [22, 8.8, -118, 28],
      [-30, 8.2, -110, 26],
      [112, 7.6, 8, 24],
    ];
    mistSpots.forEach(([mx, my, mz, mr]) => {
      const mDisc = new THREE.Mesh(new THREE.CircleGeometry(mr, 18), mistMat);
      mDisc.rotation.x = -Math.PI / 2;
      mDisc.position.set(mx, my, mz);
      scene.add(mDisc);
    });
  }

  // B. KATULISTIWA: Tugu Katulistiwa Arch + Market Stalls
  {
    const tx = 86;
    const tz = -62;
    const tgy = groundHeightAt(tx, tz);
    const archGroup = new THREE.Group();
    archGroup.position.set(tx, tgy, tz);
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 5.8, 1.0), concreteMat);
    pillarL.position.set(-3.2, 2.5, 0);
    const pillarR = pillarL.clone();
    pillarR.position.set(3.2, 2.5, 0);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.85, 1.2), trimAmberMat);
    beam.position.set(0, 5.6, 0);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10), glassMat);
    globe.position.set(0, 7.2, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 8, 24), trimAmberMat);
    ring.position.set(0, 7.2, 0);
    ring.rotation.x = Math.PI / 3;
    archGroup.add(pillarL, pillarR, beam, globe, ring);
    scene.add(archGroup);
    colliders.push(
      { minX: tx - 3.8, maxX: tx - 2.6, minZ: tz - 0.6, maxZ: tz + 0.6, minY: tgy - 0.5, maxY: tgy + 5.5, tag: 'katu_arch_l' },
      { minX: tx + 2.6, maxX: tx + 3.8, minZ: tz - 0.6, maxZ: tz + 0.6, minY: tgy - 0.5, maxY: tgy + 5.5, tag: 'katu_arch_r' }
    );

    const stallCoords: [number, number, number][] = [
      [79, -56, 0xdc2626],
      [93, -56, 0x059669],
      [79, -68, 0x2563eb],
      [93, -68, 0xd97706],
    ];
    stallCoords.forEach(([sx, sz, awningCol], idx) => {
      const sgy = groundHeightAt(sx, sz);
      const table = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 1.5), woodMat);
      table.position.set(sx, sgy + 0.45, sz);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 0.16, 2.2),
        new THREE.MeshStandardMaterial({ color: awningCol, roughness: 0.7 })
      );
      canopy.position.set(sx, sgy + 2.5, sz);
      scene.add(table, canopy);
      colliders.push({
        minX: sx - 1.6,
        maxX: sx + 1.6,
        minZ: sz - 0.8,
        maxZ: sz + 0.8,
        minY: sgy - 0.4,
        maxY: sgy + 0.95,
        walkable: true,
        tag: `katu_stall_${idx}`,
      });
    });
  }

  // C. BIMASAKTI: Sky Tower + Marked Parking Lot
  {
    const sx = -76;
    const sz = 12;
    const sgy = groundHeightAt(sx, sz);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.2, 9.2), stonePlinthMat);
    plinth.position.set(sx, sgy + 0.1, sz);
    const skyBase = new THREE.Mesh(new THREE.BoxGeometry(8.5, 16.5, 8.5), glassMat);
    skyBase.position.set(sx, sgy + 8.25, sz);
    skyBase.castShadow = enableShadows;
    const core = new THREE.Mesh(new THREE.BoxGeometry(7.2, 16.2, 7.2), metalPanelMat);
    core.position.set(sx, sgy + 8.1, sz);
    const helipad = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 0.25, 16), darkSlateMat);
    helipad.position.set(sx, sgy + 16.6, sz);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 5.2, 8), trimAmberMat);
    antenna.position.set(sx, sgy + 19.2, sz);
    scene.add(plinth, skyBase, core, helipad, antenna);
    colliders.push({
      minX: sx - 4.4,
      maxX: sx + 4.4,
      minZ: sz - 4.4,
      maxZ: sz + 4.4,
      minY: sgy - 1,
      maxY: sgy + 16.7,
      walkable: false,
      tag: 'bimasakti_skytower',
    });

    const pLotY = groundHeightAt(-82, 28);
    const pLot = new THREE.Mesh(new THREE.BoxGeometry(14, 0.55, 9), darkSlateMat);
    pLot.position.set(-82, pLotY - 0.16, 28);
    pLot.receiveShadow = enableShadows;
    scene.add(pLot);
    for (let px = -87; px <= -77; px += 5) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.35), trimAmberMat);
      curb.position.set(px, pLotY + 0.16, 24.5);
      scene.add(curb);
    }
  }

  // D. KOTA TUA: Alun-Alun Heritage Square Fountain
  {
    const fx = -18;
    const fz = 76;
    const fgy = groundHeightAt(fx, fz);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.95, 16), concreteMat);
    basin.position.set(fx, fgy + 0.45, fz);
    const waterDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.0, 3.0, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15, metalness: 0.5 })
    );
    waterDisc.position.set(fx, fgy + 0.92, fz);
    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, 3.8, 4), brickMat);
    obelisk.rotation.y = Math.PI / 4;
    obelisk.position.set(fx, fgy + 2.4, fz);
    scene.add(basin, waterDisc, obelisk);
    colliders.push({
      minX: fx - 3.6,
      maxX: fx + 3.6,
      minZ: fz - 3.6,
      maxZ: fz + 3.6,
      minY: fgy - 0.5,
      maxY: fgy + 1.0,
      walkable: true,
      tag: 'kotatua_fountain',
    });
  }

  // E. HANGAR: Aircraft Runway + Static Plane + Cargo Containers
  {
    const rgy = groundHeightAt(-92, -70);
    const runwayMat = new THREE.MeshStandardMaterial({
      map: runwayTex,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const runway = new THREE.Mesh(new THREE.BoxGeometry(16, 0.16, 62), runwayMat);
    runway.position.set(-92, rgy + 0.1, -70);
    runway.receiveShadow = enableShadows;
    scene.add(runway);

    const planeX = -94;
    const planeZ = -82;
    const pgy = groundHeightAt(planeX, planeZ);
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.1, 11.5, 12), metalPanelMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.set(planeX, pgy + 1.9, planeZ);
    fuselage.castShadow = enableShadows;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.24, 2.4), metalPanelMat);
    wings.position.set(planeX, pgy + 2.0, planeZ - 0.5);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.6, 1.8), trimAmberMat);
    tail.position.set(planeX, pgy + 3.1, planeZ + 5.0);
    const wheelF = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 10), darkSlateMat);
    wheelF.rotation.z = Math.PI / 2;
    wheelF.position.set(planeX, pgy + 0.45, planeZ - 4.0);
    const wheelL = wheelF.clone();
    wheelL.position.set(planeX - 1.4, pgy + 0.45, planeZ + 0.8);
    const wheelR = wheelF.clone();
    wheelR.position.set(planeX + 1.4, pgy + 0.45, planeZ + 0.8);
    scene.add(fuselage, wings, tail, wheelF, wheelL, wheelR);
    colliders.push({
      minX: planeX - 1.6,
      maxX: planeX + 1.6,
      minZ: planeZ - 5.8,
      maxZ: planeZ + 5.8,
      minY: pgy - 0.5,
      maxY: pgy + 3.2,
      walkable: false,
      tag: 'hangar_static_plane',
    });

    const addContainer = (cx: number, cz: number, red: boolean) => {
      const cy = groundHeightAt(cx, cz);
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 2.7, 2.5),
        red ? containerRedMat : containerBlueMat
      );
      mesh.position.set(cx, cy + 1.35, cz);
      mesh.castShadow = enableShadows;
      mesh.receiveShadow = enableShadows;
      scene.add(mesh);
      colliders.push({
        minX: cx - 2.9,
        maxX: cx + 2.9,
        minZ: cz - 1.35,
        maxZ: cz + 1.35,
        minY: cy - 0.5,
        maxY: cy + 2.7,
        walkable: true,
        tag: 'hangar_container',
      });
    };
    addContainer(-80, -72, true);
    addContainer(-80, -67, false);
  }

  // F. OBSERVATORY: Deep-Space Radar Dish
  {
    const rx = 104;
    const rz = 24;
    const rgy = groundHeightAt(rx, rz);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 3.6, 10), stonePlinthMat);
    pedestal.position.set(rx, rgy + 1.3, rz);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.4, 16, 1, true), metalPanelMat);
    dish.position.set(rx, rgy + 3.4, rz);
    dish.rotation.x = 0.65;
    dish.rotation.z = -0.35;
    scene.add(pedestal, dish);
    colliders.push({
      minX: rx - 1.5,
      maxX: rx + 1.5,
      minZ: rz - 1.5,
      maxZ: rz + 1.5,
      minY: rgy - 0.5,
      maxY: rgy + 3.2,
      walkable: false,
      tag: 'obs_radar',
    });
  }

  // G. SENTOSA: Coastal Lighthouse + Walkable Wooden Pier + Docked Harbor Boats + Beach Umbrellas
  {
    const lx = 98;
    const lz = 102;
    const lgy = groundHeightAt(lx, lz);
    const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 1.8, 12), stonePlinthMat);
    lhBase.position.set(lx, lgy + 0.1, lz);
    const lhBody = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.1, 11.0, 12), plasterMat);
    lhBody.position.set(lx, lgy + 5.5, lz);
    lhBody.castShadow = enableShadows;
    const lhBand = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.85, 2.5, 12), containerRedMat);
    lhBand.position.set(lx, lgy + 5.5, lz);
    const lhLantern = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 1.6, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
    );
    lhLantern.position.set(lx, lgy + 11.7, lz);
    scene.add(lhBase, lhBody, lhBand, lhLantern);
    colliders.push({
      minX: lx - 2.2,
      maxX: lx + 2.2,
      minZ: lz - 2.2,
      maxZ: lz + 2.2,
      minY: lgy - 1,
      maxY: lgy + 12.0,
      walkable: false,
      tag: 'sentosa_lighthouse',
    });

    // Walkable Wooden Pier / Dermaga anchored seamlessly onto coastal shore at z = 100
    const pierX = 78;
    const pierStartZ = 100;
    const pierEndZ = 130;
    const pierLen = pierEndZ - pierStartZ;
    const pierY = 0.85;
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, pierLen), woodMat);
    pierDeck.position.set(pierX, pierY, (pierStartZ + pierEndZ) * 0.5);
    pierDeck.receiveShadow = enableShadows;
    pierDeck.castShadow = enableShadows;
    scene.add(pierDeck);

    // Pier approach ramp from sandy beach up to pierY
    const shoreY = groundHeightAt(pierX, pierStartZ - 3.0);
    const pierRamp = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 3.6), woodMat);
    pierRamp.position.set(pierX, (shoreY + pierY) * 0.5, pierStartZ - 1.5);
    pierRamp.rotation.x = Math.atan2(pierY - shoreY, 3.2);
    scene.add(pierRamp);

    for (let pz = pierStartZ + 2; pz <= pierEndZ - 1; pz += 4.5) {
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.4, 8), woodMat);
      pL.position.set(pierX - 2.3, pierY - 1.4, pz);
      const pR = pL.clone();
      pR.position.set(pierX + 2.3, pierY - 1.4, pz);
      scene.add(pL, pR);
    }
    const gazeboRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.8, 4), trimAmberMat);
    gazeboRoof.rotation.y = Math.PI / 4;
    gazeboRoof.position.set(pierX, pierY + 3.4, pierEndZ - 2.5);
    scene.add(gazeboRoof);

    colliders.push({
      minX: pierX - 2.6,
      maxX: pierX + 2.6,
      minZ: pierStartZ - 3.0,
      maxZ: pierEndZ,
      minY: -2.0,
      maxY: pierY + 0.16,
      walkable: true,
      tag: 'sentosa_pier_deck',
    });

    // Two Multi-Part Anchored Harbor Boats beside Sentosa Pier
    const buildBoat = (bx: number, bz: number, yaw: number, hullMat: THREE.Material, phase: number) => {
      const bGroup = new THREE.Group();
      const baseY = OCEAN_WATER_LEVEL + 0.08;
      bGroup.position.set(bx, baseY, bz);
      bGroup.rotation.y = yaw;

      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 6.8), hullMat);
      hull.position.y = 0.25;
      hull.castShadow = enableShadows;
      const bow = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.2, 4), hullMat);
      bow.rotation.x = -Math.PI / 2;
      bow.rotation.z = Math.PI / 4;
      bow.position.set(0, 0.25, -4.4);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 6.2), woodMat);
      deck.position.y = 0.72;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.35, 2.2), plasterMat);
      cabin.position.set(0, 1.42, 0.4);
      const cabinWin = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.55, 1.4), glassMat);
      cabinWin.position.set(0, 1.65, 0.2);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), darkSlateMat);
      mast.position.set(0, 2.6, -1.2);
      bGroup.add(hull, bow, deck, cabin, cabinWin, mast);
      scene.add(bGroup);
      boats.push({ group: bGroup, baseY, phase });
    };
    buildBoat(71.5, 121, 0.12, containerBlueMat, 0.0);
    buildBoat(84.5, 124, -0.18, containerRedMat, 1.9);

    // Coastal Beach Umbrellas grounded cleanly on Sentosa sand
    const umbrellaSpots: [number, number, number][] = [
      [68, 108, 0xe11d48],
      [88, 107, 0x0284c7],
      [56, 106, 0xf59e0b],
    ];
    umbrellaSpots.forEach(([ux, uz, col]) => {
      const ugy = groundHeightAt(ux, uz);
      if (ugy < OCEAN_WATER_LEVEL + 0.15) return;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6), woodMat);
      pole.position.set(ux, ugy + 1.25, uz);
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.8, 0.75, 8),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.68 })
      );
      canopy.position.set(ux, ugy + 2.55, uz);
      scene.add(pole, canopy);
    });
  }

  // 9. Instanced Streetlamps Grounded on Roadside Shoulders
  if (lampPositions.length > 0 && !lowEndMode) {
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 4.4, 6);
    poleGeo.translate(0, 2.2, 0);
    const headGeo = new THREE.SphereGeometry(0.24, 8, 6);
    headGeo.translate(0, 4.45, 0);
    const poleInst = new THREE.InstancedMesh(poleGeo, darkSlateMat, lampPositions.length);
    const headInst = new THREE.InstancedMesh(
      headGeo,
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.85 }),
      lampPositions.length
    );
    const dummy = new THREE.Object3D();
    lampPositions.forEach((lp, idx) => {
      dummy.position.set(lp.x, lp.y, lp.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);
      headInst.setMatrixAt(idx, dummy.matrix);
      colliders.push({
        minX: lp.x - 0.25,
        maxX: lp.x + 0.25,
        minZ: lp.z - 0.25,
        maxZ: lp.z + 0.25,
        minY: lp.y - 0.5,
        maxY: lp.y + 4.4,
        tag: 'streetlamp',
      });
    });
    poleInst.computeBoundingSphere();
    headInst.computeBoundingSphere();
    scene.add(poleInst, headInst);
  }

  // 10. Instanced Composite Foliage (Pine, Palm, Shrubs) + River/Mountain Rock Clusters (Zero Floating/Overlapping)
  const pinePositions: [number, number][] = [];
  const palmPositions: [number, number][] = [];
  const rockPositions: { x: number; z: number; s: number; ry: number }[] = [];

  let rng = seed;
  const rand = () => {
    rng = (rng * 1664525 + 1013904223) % 4294967296;
    return rng / 4294967296;
  };

  const isPropSpotClear = (px: number, pz: number, minPad = 3.6): boolean => {
    const gy = groundHeightAt(px, pz);
    if (gy < OCEAN_WATER_LEVEL + 0.75) return false;
    if (waterHeightAt(px, pz) !== null) return false;
    const riv = getRiverInfoAt(px, pz);
    if (riv.inBounds && riv.distFromCenter < riv.halfWidth + 2.4) return false;

    for (const r of BERMUDA_ROADS) {
      if (distPointToSegment2D(px, pz, r.ax, r.az, r.bx, r.bz) < r.width * 0.72 + minPad) {
        return false;
      }
    }
    if (px > -104 && px < -80 && pz > -104 && pz < -36) return false;
    for (const b of BERMUDA_BUILDINGS) {
      const yardPad = b.hasYard ? 3.4 : 0.8;
      if (
        Math.abs(px - b.x) < b.w * 0.5 + minPad + yardPad &&
        Math.abs(pz - b.z) < b.d * 0.5 + minPad + yardPad
      ) {
        return false;
      }
    }
    for (const reg of BERMUDA_REGIONS) {
      if (Math.hypot(px - reg.x, pz - reg.z) < reg.plazaClearRadius + 4.5) return false;
    }
    return true;
  };

  const maxTrees = lowEndMode ? 75 : 155;
  for (let i = 0; i < 360 && pinePositions.length + palmPositions.length < maxTrees; i++) {
    const tx = -146 + rand() * 292;
    const tz = -138 + rand() * 252;
    if (!isPropSpotClear(tx, tz, 2.7)) continue;
    if (tz > 48 || (tx > 54 && tz < -25)) {
      palmPositions.push([tx, tz]);
    } else {
      pinePositions.push([tx, tz]);
    }
  }

  const maxRocks = lowEndMode ? 24 : 44;
  for (let i = 0; i < 160 && rockPositions.length < maxRocks; i++) {
    const rx = -144 + rand() * 288;
    const rz = -136 + rand() * 246;
    if (!isPropSpotClear(rx, rz, 3.8)) continue;
    rockPositions.push({
      x: rx,
      z: rz,
      s: 0.78 + rand() * 1.1,
      ry: rand() * Math.PI * 2,
    });
  }

  // Also add Riverbank Stones right along the meandering river edges (clear of bridges!)
  for (let z = -145; z <= 105; z += 11) {
    const ch = getRiverChannelAtZ(z);
    const side = z % 22 === 0 ? 1 : -1;
    const rx = ch.centerX + side * (ch.halfWidth + 0.7);
    const nearBridge = BERMUDA_BRIDGES.some((b) => Math.hypot(rx - b.x, z - b.z) < b.length * 0.65);
    if (!nearBridge && groundHeightAt(rx, z) > OCEAN_WATER_LEVEL + 0.1) {
      rockPositions.push({ x: rx, z, s: 0.72 + rand() * 0.55, ry: rand() * Math.PI * 2 });
    }
  }

  const dummy = new THREE.Object3D();
  const cTint = new THREE.Color();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9, metalness: 0.05 });

  if (pinePositions.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.4, 2.8, 7);
    trunkGeo.translate(0, 1.3, 0);
    const lowerCrownGeo = new THREE.ConeGeometry(1.9, 3.4, 8);
    lowerCrownGeo.translate(0, 3.5, 0);
    const upperCrownGeo = new THREE.ConeGeometry(1.3, 2.8, 8);
    upperCrownGeo.translate(0, 5.4, 0);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.05 });

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, pinePositions.length);
    const lowInst = new THREE.InstancedMesh(lowerCrownGeo, crownMat, pinePositions.length);
    const upInst = new THREE.InstancedMesh(upperCrownGeo, crownMat, pinePositions.length);
    trunkInst.castShadow = enableShadows;
    lowInst.castShadow = enableShadows;
    upInst.castShadow = enableShadows;

    pinePositions.forEach(([tx, tz], idx) => {
      const gy = groundHeightAt(tx, tz) - 0.12; // Embedded slightly so zero trunk edges float on mountain slopes
      const s = 0.85 + rand() * 0.42;
      dummy.position.set(tx, gy, tz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      lowInst.setMatrixAt(idx, dummy.matrix);
      upInst.setMatrixAt(idx, dummy.matrix);
      cTint.setHSL(0.32 + (rand() - 0.5) * 0.05, 0.46, 0.24 + rand() * 0.09);
      lowInst.setColorAt(idx, cTint);
      upInst.setColorAt(idx, cTint);
      colliders.push({
        minX: tx - 0.45,
        maxX: tx + 0.45,
        minZ: tz - 0.45,
        maxZ: tz + 0.45,
        minY: gy - 0.5,
        maxY: gy + 3.6,
        tag: 'pine_tree',
      });
    });
    trunkInst.computeBoundingSphere();
    lowInst.computeBoundingSphere();
    upInst.computeBoundingSphere();
    scene.add(trunkInst, lowInst, upInst);
  }

  if (palmPositions.length > 0) {
    const palmTrunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 4.4, 7);
    palmTrunkGeo.translate(0, 2.1, 0);
    const palmFrondGeo = new THREE.ConeGeometry(2.4, 1.45, 7);
    palmFrondGeo.translate(0, 4.65, 0);
    const palmCrownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.05 });

    const pTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, trunkMat, palmPositions.length);
    const pCrownInst = new THREE.InstancedMesh(palmFrondGeo, palmCrownMat, palmPositions.length);
    pTrunkInst.castShadow = enableShadows;
    pCrownInst.castShadow = enableShadows;

    palmPositions.forEach(([tx, tz], idx) => {
      const gy = groundHeightAt(tx, tz) - 0.12;
      const s = 0.88 + rand() * 0.36;
      dummy.position.set(tx, gy, tz);
      dummy.rotation.set((rand() - 0.5) * 0.1, rand() * Math.PI * 2, (rand() - 0.5) * 0.1);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      pTrunkInst.setMatrixAt(idx, dummy.matrix);
      pCrownInst.setMatrixAt(idx, dummy.matrix);
      cTint.setHSL(0.27 + (rand() - 0.5) * 0.04, 0.56, 0.32 + rand() * 0.08);
      pCrownInst.setColorAt(idx, cTint);
      colliders.push({
        minX: tx - 0.42,
        maxX: tx + 0.42,
        minZ: tz - 0.42,
        maxZ: tz + 0.42,
        minY: gy - 0.5,
        maxY: gy + 4.2,
        tag: 'palm_tree',
      });
    });
    pTrunkInst.computeBoundingSphere();
    pCrownInst.computeBoundingSphere();
    scene.add(pTrunkInst, pCrownInst);
  }

  if (rockPositions.length > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(1.3, 0);
    rockGeo.translate(0, 0.65, 0); // Bottom-aligned pivot so rocks never float!
    const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, color: 0x94a3b8, roughness: 0.88, metalness: 0.08 });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockPositions.length);
    rockInst.castShadow = enableShadows;
    rockInst.receiveShadow = enableShadows;
    rockPositions.forEach((rp, idx) => {
      const gy = groundHeightAt(rp.x, rp.z) - 0.18;
      dummy.position.set(rp.x, gy, rp.z);
      dummy.rotation.set(0, rp.ry, 0);
      dummy.scale.set(rp.s * 1.15, rp.s * 0.75, rp.s);
      dummy.updateMatrix();
      rockInst.setMatrixAt(idx, dummy.matrix);
      colliders.push({
        minX: rp.x - rp.s * 1.0,
        maxX: rp.x + rp.s * 1.0,
        minZ: rp.z - rp.s * 1.0,
        maxZ: rp.z + rp.s * 1.0,
        minY: gy - 0.5,
        maxY: gy + rp.s * 1.4,
        walkable: false,
        tag: 'rock',
      });
    });
    rockInst.computeBoundingSphere();
    scene.add(rockInst);
  }

  // 11. Loot Spawns Across All 8 Bermuda Regions
  const lootItems: LootItemWorld[] = [];
  const lootMeshes = new Map<string, THREE.Group>();

  BERMUDA_LOOT_DEFS.forEach((ld, idx) => {
    const id = `loot_${idx}`;
    const allowOverWater = ld.z > 103 && Math.abs(ld.x - 78) < 2.6;
    const validPos = allowOverWater
      ? { x: ld.x, y: 1.01, z: ld.z }
      : validateSpawnPosition(ld.x, ld.z, 0.72, colliders, groundHeightAt, 0.2);

    let floorY = validPos.y;
    for (const c of colliders) {
      if (
        c.walkable &&
        validPos.x >= c.minX &&
        validPos.x <= c.maxX &&
        validPos.z >= c.minZ &&
        validPos.z <= c.maxZ &&
        c.maxY <= floorY + 0.5 &&
        c.maxY > floorY
      ) {
        floorY = c.maxY;
      }
    }

    const item: LootItemWorld = { ...ld, x: validPos.x, z: validPos.z, id, y: floorY };
    lootItems.push(item);

    const g = new THREE.Group();
    g.position.set(validPos.x, floorY + 0.35, validPos.z);

    const colorHex =
      ld.kind === 'weapon'
        ? 0xf59e0b
        : ld.kind === 'scope'
        ? 0x22d3ee
        : ld.kind === 'armor' || ld.kind === 'helmet'
        ? 0x38bdf8
        : ld.kind === 'medkit'
        ? 0x10b981
        : ld.kind === 'crate'
        ? 0xef4444
        : 0xa855f7;

    let base: THREE.Mesh;
    if (ld.kind === 'scope') {
      base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.19, 0.38, 12),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.75 })
      );
      base.rotation.x = Math.PI / 2;
      const lensCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.4, 12),
        new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: ld.scopeId === 'scope_1x' ? 0xef4444 : 0x06b6d4,
          emissiveIntensity: 0.8,
        })
      );
      lensCap.rotation.x = Math.PI / 2;
      g.add(lensCap);
    } else {
      base = new THREE.Mesh(
        ld.kind === 'crate' ? new THREE.BoxGeometry(1.2, 0.85, 0.9) : new THREE.BoxGeometry(0.58, 0.28, 0.42),
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.45 })
      );
    }

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(ld.kind === 'crate' ? 0.9 : 0.42, 0.03, 6, 20),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = -0.25;
    g.add(base, glowRing);
    scene.add(g);
    lootMeshes.set(id, g);
  });

  // Safe Zone Visual Energy Ring & Wall
  const safeZoneRing = new THREE.Mesh(
    new THREE.RingGeometry(0.992, 1.0, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  safeZoneRing.rotation.x = -Math.PI / 2;
  safeZoneRing.position.y = 0.35;
  scene.add(safeZoneRing);

  const safeZoneWall = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 45, 48, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  safeZoneWall.position.y = 22;
  scene.add(safeZoneWall);

  const buggyGroup = new THREE.Group();
  const buggyPos = new THREE.Vector3(16, groundHeightAt(16, 18), 18);
  buggyGroup.position.copy(buggyPos);
  scene.add(buggyGroup);

  const spatialGrid = new SpatialHashGrid2D(colliders, 14);
  materialsToDispose.push(
    concreteMat,
    plasterMat,
    brickMat,
    woodMat,
    metalPanelMat,
    metalRoofMat,
    tileRoofMat,
    glassMat,
    trimAmberMat,
    darkSlateMat,
    stonePlinthMat,
    interiorCrateMat,
    containerRedMat,
    containerBlueMat,
    roadAsphaltMat,
    roadCobbleMat,
    trunkMat
  );
  matCache.forEach((m) => materialsToDispose.push(m));

  return {
    colliders,
    spatialGrid,
    cullGroups,
    lootItems,
    lootMeshes,
    buggyGroup,
    buggyPos,
    buggyYaw: 0.4,
    safeZoneRing,
    safeZoneWall,
    texturesToDispose,
    materialsToDispose,
    oceanUniforms,
    riverUniforms,
    oceanOuterMat,
    boats,
  };
}
