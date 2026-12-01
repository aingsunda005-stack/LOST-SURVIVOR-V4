import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

export type BareboneGender = 'male' | 'female';

export const BAREBONE_BONE_NAMES = [
  'ROOT',
  'Hips',
  'Spine',
  'Spine_01',
  'Spine_02',
  'Neck',
  'Head',
  'Left_Shoulder',
  'Left_UpperArm',
  'Left_Forearm',
  'Left_Hand',
  'Left_Fingers',
  'Right_Shoulder',
  'Right_UpperArm',
  'Right_Forearm',
  'Right_Hand',
  'Right_Fingers',
  'Left_Thigh',
  'Left_Knee',
  'Left_Calf',
  'Left_Ankle',
  'Left_Foot',
  'Left_Toes',
  'Right_Thigh',
  'Right_Knee',
  'Right_Calf',
  'Right_Ankle',
  'Right_Foot',
  'Right_Toes',
] as const;

export type BareboneBoneName = (typeof BAREBONE_BONE_NAMES)[number];

export const BAREBONE_ANIMATION_STATES = [
  'tpose',
  'idle',
  'walking',
  'running',
  'sprinting',
  'jumping',
  'landing',
  'crouching',
  'prone',
  'aiming',
  'shooting',
  'reloading',
  'weapon_holding',
  'death',
] as const;

export type BareboneAnimationState = (typeof BAREBONE_ANIMATION_STATES)[number];

export interface BareboneAnimationMeta {
  id: BareboneAnimationState;
  label: string;
  durationSec: number;
  loop: boolean;
}

export const BAREBONE_ANIMATION_META: BareboneAnimationMeta[] = [
  { id: 'tpose', label: 'T-Pose Reference', durationSec: 1.0, loop: false },
  { id: 'idle', label: 'Idle', durationSec: 2.8, loop: true },
  { id: 'walking', label: 'Walking', durationSec: 1.05, loop: true },
  { id: 'running', label: 'Running', durationSec: 0.72, loop: true },
  { id: 'sprinting', label: 'Sprinting', durationSec: 0.56, loop: true },
  { id: 'jumping', label: 'Jumping', durationSec: 0.9, loop: false },
  { id: 'landing', label: 'Landing', durationSec: 0.65, loop: false },
  { id: 'crouching', label: 'Crouching', durationSec: 1.6, loop: true },
  { id: 'prone', label: 'Prone', durationSec: 1.8, loop: true },
  { id: 'aiming', label: 'Aiming', durationSec: 1.6, loop: true },
  { id: 'shooting', label: 'Shooting', durationSec: 0.48, loop: true },
  { id: 'reloading', label: 'Reloading', durationSec: 1.8, loop: false },
  { id: 'weapon_holding', label: 'Weapon Holding', durationSec: 2.4, loop: true },
  { id: 'death', label: 'Death', durationSec: 1.2, loop: false },
];

export const BAREBONE_BONE_HIERARCHY: Record<BareboneBoneName, BareboneBoneName | null> = {
  ROOT: null,
  Hips: 'ROOT',
  Spine: 'Hips',
  Spine_01: 'Spine',
  Spine_02: 'Spine_01',
  Neck: 'Spine_02',
  Head: 'Neck',
  Left_Shoulder: 'Spine_02',
  Left_UpperArm: 'Left_Shoulder',
  Left_Forearm: 'Left_UpperArm',
  Left_Hand: 'Left_Forearm',
  Left_Fingers: 'Left_Hand',
  Right_Shoulder: 'Spine_02',
  Right_UpperArm: 'Right_Shoulder',
  Right_Forearm: 'Right_UpperArm',
  Right_Hand: 'Right_Forearm',
  Right_Fingers: 'Right_Hand',
  Left_Thigh: 'Hips',
  Left_Knee: 'Left_Thigh',
  Left_Calf: 'Left_Knee',
  Left_Ankle: 'Left_Calf',
  Left_Foot: 'Left_Ankle',
  Left_Toes: 'Left_Foot',
  Right_Thigh: 'Hips',
  Right_Knee: 'Right_Thigh',
  Right_Calf: 'Right_Knee',
  Right_Ankle: 'Right_Calf',
  Right_Foot: 'Right_Ankle',
  Right_Toes: 'Right_Foot',
};

const BONE_INDEX_MAP: Record<BareboneBoneName, number> = BAREBONE_BONE_NAMES.reduce(
  (acc, name, idx) => {
    acc[name] = idx;
    return acc;
  },
  {} as Record<BareboneBoneName, number>
);

export type BareboneRegionTag = 'central' | 'left_arm' | 'right_arm' | 'left_leg' | 'right_leg';

export interface BareboneMeshProportions {
  gender: BareboneGender;
  height: number;
  hipY: number;
  hipHalfWidth: number;
  pelvisWidth: number;
  pelvisDepth: number;
  waistWidth: number;
  waistDepth: number;
  chestWidth: number;
  chestDepth: number;
  bustProjection: number;
  shoulderHalfWidth: number;
  clavicleY: number;
  neckY: number;
  headY: number;
  headWidth: number;
  headDepth: number;
  jawWidth: number;
  upperArmLen: number;
  forearmLen: number;
  armDropAngleRad: number;
  handScale: number;
  thighRadiusX: number;
  thighRadiusZ: number;
  calfRadiusX: number;
  calfRadiusZ: number;
  kneeY: number;
  calfY: number;
  ankleY: number;
  footLength: number;
  footWidth: number;
}

export function getBareboneProportions(gender: BareboneGender): BareboneMeshProportions {
  if (gender === 'female') {
    return {
      gender: 'female',
      height: 1.69,
      hipY: 0.9,
      hipHalfWidth: 0.098,
      pelvisWidth: 0.168,
      pelvisDepth: 0.118,
      waistWidth: 0.114,
      waistDepth: 0.086,
      chestWidth: 0.156,
      chestDepth: 0.114,
      bustProjection: 0.044,
      shoulderHalfWidth: 0.172,
      clavicleY: 1.375,
      neckY: 1.435,
      headY: 1.515,
      headWidth: 0.078,
      headDepth: 0.095,
      jawWidth: 0.056,
      upperArmLen: 0.258,
      forearmLen: 0.232,
      armDropAngleRad: 0.64,
      handScale: 0.91,
      thighRadiusX: 0.078,
      thighRadiusZ: 0.082,
      calfRadiusX: 0.049,
      calfRadiusZ: 0.054,
      kneeY: 0.47,
      calfY: 0.31,
      ankleY: 0.095,
      footLength: 0.225,
      footWidth: 0.086,
    };
  }
  return {
    gender: 'male',
    height: 1.76,
    hipY: 0.92,
    hipHalfWidth: 0.095,
    pelvisWidth: 0.158,
    pelvisDepth: 0.112,
    waistWidth: 0.142,
    waistDepth: 0.104,
    chestWidth: 0.194,
    chestDepth: 0.132,
    bustProjection: 0.018,
    shoulderHalfWidth: 0.214,
    clavicleY: 1.425,
    neckY: 1.49,
    headY: 1.575,
    headWidth: 0.084,
    headDepth: 0.101,
    jawWidth: 0.068,
    upperArmLen: 0.278,
    forearmLen: 0.248,
    armDropAngleRad: 0.66,
    handScale: 1.0,
    thighRadiusX: 0.082,
    thighRadiusZ: 0.086,
    calfRadiusX: 0.054,
    calfRadiusZ: 0.059,
    kneeY: 0.49,
    calfY: 0.32,
    ankleY: 0.098,
    footLength: 0.246,
    footWidth: 0.094,
  };
}

export function getBareboneJointWorldPositions(
  gender: BareboneGender
): Record<BareboneBoneName, [number, number, number]> {
  const p = getBareboneProportions(gender);
  const sinA = Math.sin(p.armDropAngleRad);
  const cosA = Math.cos(p.armDropAngleRad);

  const shY = p.clavicleY - 0.025;
  const shX = p.shoulderHalfWidth;
  const clavX = shX * 0.36;
  const clavY = p.clavicleY - 0.005;

  // Arms slope down and outward in natural anatomical T/A-pose (+X = Left, -X = Right)
  const dirX = cosA;
  const dirY = -sinA;

  const lElbowX = shX + dirX * p.upperArmLen;
  const lElbowY = shY + dirY * p.upperArmLen;
  const lWristX = lElbowX + dirX * p.forearmLen;
  const lWristY = lElbowY + dirY * p.forearmLen;
  const lFingerX = lWristX + dirX * (0.082 * p.handScale);
  const lFingerY = lWristY + dirY * (0.082 * p.handScale);

  const lHipX = p.hipHalfWidth;
  const lHipY = p.hipY - 0.035;

  return {
    ROOT: [0, 0, 0],
    Hips: [0, p.hipY, 0],
    Spine: [0, p.hipY + 0.125, -0.006],
    Spine_01: [0, p.hipY + 0.265, -0.004],
    Spine_02: [0, p.clavicleY - 0.06, 0],
    Neck: [0, p.neckY, -0.004],
    Head: [0, p.headY, 0.005],

    Left_Shoulder: [clavX, clavY, 0.005],
    Left_UpperArm: [shX, shY, -0.006],
    Left_Forearm: [lElbowX, lElbowY, -0.01],
    Left_Hand: [lWristX, lWristY, 0.0],
    Left_Fingers: [lFingerX, lFingerY, 0.004],

    Right_Shoulder: [-clavX, clavY, 0.005],
    Right_UpperArm: [-shX, shY, -0.006],
    Right_Forearm: [-lElbowX, lElbowY, -0.01],
    Right_Hand: [-lWristX, lWristY, 0.0],
    Right_Fingers: [-lFingerX, lFingerY, 0.004],

    Left_Thigh: [lHipX, lHipY, 0],
    Left_Knee: [lHipX * 0.96, p.kneeY, 0.008],
    Left_Calf: [lHipX * 0.95, p.calfY, -0.008],
    Left_Ankle: [lHipX * 0.94, p.ankleY, -0.018],
    Left_Foot: [lHipX * 0.94, 0.036, 0.055],
    Left_Toes: [lHipX * 0.94, 0.02, p.footLength * 0.56],

    Right_Thigh: [-lHipX, lHipY, 0],
    Right_Knee: [-lHipX * 0.96, p.kneeY, 0.008],
    Right_Calf: [-lHipX * 0.95, p.calfY, -0.008],
    Right_Ankle: [-lHipX * 0.94, p.ankleY, -0.018],
    Right_Foot: [-lHipX * 0.94, 0.036, 0.055],
    Right_Toes: [-lHipX * 0.94, 0.02, p.footLength * 0.56],
  };
}

export interface BareboneMeshData {
  gender: BareboneGender;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  skinIndices: Uint16Array;
  skinWeights: Float32Array;
  indices: Uint32Array;
  vertexRegions: BareboneRegionTag[];
  jointPositions: Record<BareboneBoneName, [number, number, number]>;
  vertexCount: number;
  triangleCount: number;
}

export interface BareboneMeshAudit {
  vertexCount: number;
  triangleCount: number;
  openBoundaryEdges: number;
  nonManifoldEdges: number;
  directedEdgeMismatches: number;
  connectedComponents: number;
  degenerateTriangles: number;
  signedVolume: number;
  minY: number;
  maxY: number;
  maxSymmetryError: number;
  maxSkinWeightDeviation: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function distToSeg(px: number, py: number, pz: number, a: Vec3, b: Vec3): { t: number; d: number } {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const lenSq = abx * abx + aby * aby + abz * abz;
  if (lenSq < 1e-10) {
    return { t: 0, d: Math.hypot(px - a.x, py - a.y, pz - a.z) };
  }
  const apx = px - a.x;
  const apy = py - a.y;
  const apz = pz - a.z;
  const t = clamp01((apx * abx + apy * aby + apz * abz) / lenSq);
  const cx = a.x + abx * t;
  const cy = a.y + aby * t;
  const cz = a.z + abz * t;
  return { t, d: Math.hypot(px - cx, py - cy, pz - cz) };
}

class ManifoldMeshBuilder {
  coords: number[] = [];
  uvs: number[] = [];
  regions: BareboneRegionTag[] = [];
  tris: number[] = [];
  pinnedArmWeights: Map<number, number> = new Map(); // vertex -> extra limb weight hint

  addVertex(x: number, y: number, z: number, u: number, v: number, region: BareboneRegionTag): number {
    const idx = this.coords.length / 3;
    this.coords.push(x, y, z);
    this.uvs.push(u, v);
    this.regions.push(region);
    return idx;
  }

  getPos(idx: number): Vec3 {
    const o = idx * 3;
    return { x: this.coords[o], y: this.coords[o + 1], z: this.coords[o + 2] };
  }

  setPos(idx: number, x: number, y: number, z: number) {
    const o = idx * 3;
    this.coords[o] = x;
    this.coords[o + 1] = y;
    this.coords[o + 2] = z;
  }

  addTri(a: number, b: number, c: number) {
    if (a === b || b === c || c === a) return;
    this.tris.push(a, b, c);
  }

  addQuad(a: number, b: number, c: number, d: number) {
    // CCW quad a -> b -> c -> d split evenly along shorter diagonal for cleaner deformation
    const pa = this.getPos(a);
    const pb = this.getPos(b);
    const pc = this.getPos(c);
    const pd = this.getPos(d);
    const dAC = (pa.x - pc.x) ** 2 + (pa.y - pc.y) ** 2 + (pa.z - pc.z) ** 2;
    const dBD = (pb.x - pd.x) ** 2 + (pb.y - pd.y) ** 2 + (pb.z - pd.z) ** 2;
    if (dAC <= dBD) {
      this.addTri(a, b, c);
      this.addTri(a, c, d);
    } else {
      this.addTri(a, b, d);
      this.addTri(b, c, d);
    }
  }

  loftRings(lower: number[], upper: number[]) {
    const n = lower.length;
    if (upper.length !== n) {
      throw new Error(`Ring length mismatch: ${n} vs ${upper.length}`);
    }
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      this.addQuad(lower[i], lower[next], upper[next], upper[i]);
    }
  }

  capLoop(loop: number[], centerIdx: number, invert = false) {
    const n = loop.length;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      if (invert) {
        this.addTri(loop[next], loop[i], centerIdx);
      } else {
        this.addTri(loop[i], loop[next], centerIdx);
      }
    }
  }
}

function makeTorsoRing(
  b: ManifoldMeshBuilder,
  y: number,
  rx: number,
  rzFront: number,
  rzBack: number,
  zOffset: number,
  vCoord: number,
  sculptFn?: (idx16: number, p: Vec3) => Vec3
): number[] {
  const ring: number[] = [];
  for (let i = 0; i < 16; i++) {
    const theta = (i / 16) * Math.PI * 2;
    const sx = Math.sin(theta);
    const cz = Math.cos(theta);
    const x = sx * rx;
    const rz = cz >= 0 ? rzFront : rzBack;
    // Slight anatomical rounding toward boxy-ribcage cross-section
    const sqX = Math.sign(sx) * Math.pow(Math.abs(sx), 0.92);
    const sqZ = Math.sign(cz) * Math.pow(Math.abs(cz), 0.9);
    let pos: Vec3 = {
      x: sqX * rx,
      y,
      z: zOffset + sqZ * rz,
    };
    if (sculptFn) {
      pos = sculptFn(i, pos);
    }
    // Mirror safety: keep center line strictly x = 0
    if (i === 0 || i === 8) pos.x = 0;
    ring.push(b.addVertex(pos.x, pos.y, pos.z, i / 16, vCoord, 'central'));
  }
  return ring;
}

function buildDigitTube(
  b: ManifoldMeshBuilder,
  baseLoop: number[],
  origin: Vec3,
  dir: Vec3,
  upAxis: Vec3,
  sideAxis: Vec3,
  length: number,
  rx: number,
  rz: number,
  vBase: number,
  region: BareboneRegionTag,
  recordTri: (a: number, c1: number, c2: number) => void
) {
  const n = baseLoop.length;
  const basePts = baseLoop.map((vi) => b.getPos(vi));
  let bcx = 0;
  let bcy = 0;
  let bcz = 0;
  for (const bp of basePts) {
    bcx += bp.x;
    bcy += bp.y;
    bcz += bp.z;
  }
  bcx /= n;
  bcy /= n;
  bcz /= n;

  const makeSlice = (frac: number, rScale: number): number[] => {
    const cx = origin.x + dir.x * (length * frac);
    const cy = origin.y + dir.y * (length * frac);
    const cz = origin.z + dir.z * (length * frac);
    const ring: number[] = [];
    for (let i = 0; i < n; i++) {
      const bp = basePts[i];
      const dx = bp.x - bcx;
      const dy = bp.y - bcy;
      const dz = bp.z - bcz;
      const projSide = dx * sideAxis.x + dy * sideAxis.y + dz * sideAxis.z;
      const projUp = dx * upAxis.x + dy * upAxis.y + dz * upAxis.z;
      const ang = Math.atan2(projUp, projSide);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = cx + (sideAxis.x * ca * rx + upAxis.x * sa * rz) * rScale;
      const py = cy + (sideAxis.y * ca * rx + upAxis.y * sa * rz) * rScale;
      const pz = cz + (sideAxis.z * ca * rx + upAxis.z * sa * rz) * rScale;
      ring.push(b.addVertex(px, py, pz, i / n, vBase + frac * 0.08, region));
    }
    return ring;
  };

  const loft = (low: number[], high: number[]) => {
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      recordTri(low[i], low[next], high[next]);
      recordTri(low[i], high[next], high[i]);
    }
  };

  const r1 = makeSlice(0.36, 0.94);
  const r2 = makeSlice(0.68, 0.84);
  const r3 = makeSlice(0.93, 0.64);
  const tipCap = b.addVertex(
    origin.x + dir.x * length,
    origin.y + dir.y * length,
    origin.z + dir.z * length,
    0.5,
    vBase + 0.1,
    region
  );

  loft(r1, baseLoop);
  loft(r2, r1);
  loft(r3, r2);
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    recordTri(r3[next], r3[i], tipCap);
  }
}

function mirrorSubmeshAcrossX(
  b: ManifoldMeshBuilder,
  leftSocket: number[],
  rightSocket: number[],
  leftTris: [number, number, number][],
  rightRegion: BareboneRegionTag
) {
  const vertexMap = new Map<number, number>();
  for (let i = 0; i < leftSocket.length; i++) {
    vertexMap.set(leftSocket[i], rightSocket[i]);
  }
  const mapVertex = (vIdx: number): number => {
    const existing = vertexMap.get(vIdx);
    if (existing !== undefined) return existing;
    const pos = b.getPos(vIdx);
    const u = b.uvs[vIdx * 2];
    const v = b.uvs[vIdx * 2 + 1];
    const mirrored = b.addVertex(-pos.x, pos.y, pos.z, u, v, rightRegion);
    vertexMap.set(vIdx, mirrored);
    return mirrored;
  };

  for (const [ta, tb, tc] of leftTris) {
    const ma = mapVertex(ta);
    const mb = mapVertex(tb);
    const mc = mapVertex(tc);
    // Invert winding across X reflection so outward normals stay positive
    b.addTri(ma, mc, mb);
  }
}

export function buildBareboneBaseMeshData(gender: BareboneGender): BareboneMeshData {
  const p = getBareboneProportions(gender);
  const joints = getBareboneJointWorldPositions(gender);
  const b = new ManifoldMeshBuilder();
  const isFemale = gender === 'female';

  // =========================================================================
  // 1. CENTRAL BODY COLUMN (16-GON RINGS): PELVIS -> TORSO -> NECK -> HEAD
  // =========================================================================
  const pelvisBotY = p.hipY - 0.085;
  const rPelvisBot = makeTorsoRing(
    b,
    pelvisBotY,
    p.pelvisWidth * 0.94,
    p.pelvisDepth * 0.88,
    p.pelvisDepth * 1.04,
    -0.008,
    0.42,
    (i, pos) => {
      if (i === 6 || i === 10) pos.z -= isFemale ? 0.016 : 0.01;
      if (i === 0) pos.z -= 0.012;
      if (i === 8) pos.z += 0.008;
      return pos;
    }
  );

  const rHip = makeTorsoRing(
    b,
    p.hipY,
    p.pelvisWidth * 1.02,
    p.pelvisDepth * 0.94,
    p.pelvisDepth * 1.08,
    -0.004,
    0.47,
    (i, pos) => {
      if (i >= 6 && i <= 10) pos.z -= isFemale ? 0.022 : 0.014;
      return pos;
    }
  );

  const rPelvisTop = makeTorsoRing(
    b,
    p.hipY + 0.085,
    p.pelvisWidth * 0.92,
    p.pelvisDepth * 0.88,
    p.pelvisDepth * 0.92,
    0.0,
    0.52
  );

  const rWaist = makeTorsoRing(
    b,
    p.hipY + 0.19,
    p.waistWidth,
    p.waistDepth * 0.94,
    p.waistDepth * 0.96,
    0.002,
    0.58,
    (i, pos) => {
      if (i === 8) pos.z += 0.012;
      if (i === 0) pos.z += 0.006;
      return pos;
    }
  );

  const rRibsLow = makeTorsoRing(
    b,
    p.hipY + 0.275,
    (p.waistWidth + p.chestWidth) * 0.46,
    p.waistDepth * 1.04,
    p.chestDepth * 0.9,
    0.005,
    0.63,
    (i, pos) => {
      if (i === 8) pos.z += 0.008;
      return pos;
    }
  );

  const rRibsMid = makeTorsoRing(
    b,
    p.hipY + 0.345,
    (p.waistWidth * 0.32 + p.chestWidth * 0.68),
    p.chestDepth * 0.98,
    p.chestDepth * 0.95,
    0.006,
    0.66,
    (i, pos) => {
      if (i === 8) pos.z += 0.008;
      return pos;
    }
  );

  // Chest / Armpit-to-Shoulder span: 4 rings (vArmpit -> vChestMid -> vChestUpper -> vClavicle)
  const armpitY = p.clavicleY - 0.135;
  const chestMidY = p.clavicleY - 0.088;
  const chestUpperY = p.clavicleY - 0.04;
  const clavicleY = p.clavicleY + 0.005;

  const rArmpit = makeTorsoRing(
    b,
    armpitY,
    p.chestWidth * 0.88,
    p.chestDepth * 1.02 + p.bustProjection * 0.55,
    p.chestDepth * 0.98,
    0.006,
    0.69,
    (i, pos) => {
      if (i === 1 || i === 15) pos.z += p.bustProjection * 0.72;
      if (i === 2 || i === 14) pos.z += p.bustProjection * 0.48;
      if (i === 0) pos.z += isFemale ? 0.004 : 0.014;
      if (i === 8) pos.z += 0.006;
      return pos;
    }
  );

  const rChestMid = makeTorsoRing(
    b,
    chestMidY,
    p.chestWidth * 0.96,
    p.chestDepth * 1.02 + p.bustProjection * 0.78,
    p.chestDepth * 1.0,
    0.004,
    0.73,
    (i, pos) => {
      if (i === 1 || i === 15) pos.z += p.bustProjection * 1.05;
      if (i === 2 || i === 14) pos.z += p.bustProjection * 0.65;
      if (i === 0) pos.z += isFemale ? 0.002 : 0.016;
      if (i === 7 || i === 9) pos.z -= 0.012;
      if (i === 8) pos.z += 0.008;
      return pos;
    }
  );

  const rChestUpper = makeTorsoRing(
    b,
    chestUpperY,
    p.shoulderHalfWidth * 0.92,
    p.chestDepth * 0.9,
    p.chestDepth * 0.92,
    0.002,
    0.77,
    (i, pos) => {
      if (i === 1 || i === 15) pos.z += p.bustProjection * 0.45;
      if (i === 7 || i === 9) pos.z -= 0.01;
      if (i === 8) pos.z += 0.006;
      return pos;
    }
  );

  const rClavicle = makeTorsoRing(
    b,
    clavicleY,
    p.shoulderHalfWidth * 0.72,
    p.chestDepth * 0.68,
    p.chestDepth * 0.74,
    0.0,
    0.81,
    (i, pos) => {
      if (i === 1 || i === 15) pos.z += 0.012;
      if (i === 4 || i === 12) pos.y -= 0.014;
      if (i >= 6 && i <= 10) pos.y += 0.01;
      return pos;
    }
  );

  b.loftRings(rPelvisBot, rHip);
  b.loftRings(rHip, rPelvisTop);
  b.loftRings(rPelvisTop, rWaist);
  b.loftRings(rWaist, rRibsLow);
  b.loftRings(rRibsLow, rRibsMid);
  b.loftRings(rRibsMid, rArmpit);

  const torsoShoulderRings = [rArmpit, rChestMid, rChestUpper, rClavicle];
  for (let r = 0; r < torsoShoulderRings.length - 1; r++) {
    const low = torsoShoulderRings[r];
    const high = torsoShoulderRings[r + 1];
    for (let i = 0; i < 16; i++) {
      if (i === 3 || i === 4) continue;
      if (i === 11 || i === 12) continue;
      const next = (i + 1) % 16;
      b.addQuad(low[i], low[next], high[next], high[i]);
    }
  }

  // Neck + Anatomical Head & Face (16-gon rings)
  const neckRx = isFemale ? 0.048 : 0.056;
  const neckRz = isFemale ? 0.051 : 0.058;
  const rNeckBase = makeTorsoRing(b, p.neckY, neckRx * 1.15, neckRz * 1.05, neckRz * 1.15, -0.005, 0.84);
  const rNeckMid = makeTorsoRing(b, p.neckY + 0.045, neckRx, neckRz, neckRz * 1.04, -0.002, 0.865);
  const rNeckTop = makeTorsoRing(b, p.headY - 0.012, neckRx * 1.04, neckRz * 1.06, neckRz * 1.08, 0.002, 0.885);

  const rJaw = makeTorsoRing(
    b,
    p.headY + 0.018,
    p.jawWidth * 1.02,
    p.headDepth * 0.96,
    p.headDepth * 0.72,
    0.012,
    0.905,
    (i, pos) => {
      if (i === 0) pos.z += 0.012;
      if (i === 1 || i === 15) {
        pos.z += isFemale ? 0.002 : 0.008;
        pos.x *= isFemale ? 0.82 : 1.02;
      }
      if (i === 2 || i === 14) {
        pos.y += 0.012;
        pos.x *= isFemale ? 0.9 : 1.04;
      }
      if (i >= 3 && i <= 13) pos.y += 0.018;
      return pos;
    }
  );

  const rMouth = makeTorsoRing(
    b,
    p.headY + 0.052,
    p.headWidth * 0.88,
    p.headDepth * 0.98,
    p.headDepth * 0.92,
    0.008,
    0.925,
    (i, pos) => {
      if (i === 0) pos.z += 0.01;
      if (i === 1 || i === 15) pos.z += 0.004;
      if (i === 4 || i === 12) {
        pos.x += (i === 4 ? 1 : -1) * 0.014;
        pos.z -= 0.012;
      }
      return pos;
    }
  );

  const rNoseCheek = makeTorsoRing(
    b,
    p.headY + 0.084,
    p.headWidth * 0.94,
    p.headDepth * 0.96,
    p.headDepth * 1.0,
    0.006,
    0.945,
    (i, pos) => {
      if (i === 0) pos.z += 0.026;
      if (i === 1 || i === 15) pos.z += 0.004;
      if (i === 2 || i === 14) pos.z += 0.008;
      if (i === 4 || i === 12) {
        pos.x += (i === 4 ? 1 : -1) * 0.019;
        pos.z -= 0.016;
      }
      return pos;
    }
  );

  const rEyeSocket = makeTorsoRing(
    b,
    p.headY + 0.114,
    p.headWidth * 0.98,
    p.headDepth * 0.96,
    p.headDepth * 1.04,
    0.004,
    0.962,
    (i, pos) => {
      if (i === 0) pos.z += 0.012;
      if (i === 1 || i === 15) pos.z -= 0.014;
      if (i === 2 || i === 14) pos.z += 0.004;
      if (i === 4 || i === 12) {
        pos.x += (i === 4 ? 1 : -1) * 0.015;
        pos.z -= 0.014;
      }
      return pos;
    }
  );

  const rBrow = makeTorsoRing(
    b,
    p.headY + 0.142,
    p.headWidth,
    p.headDepth * 1.0,
    p.headDepth * 1.06,
    0.002,
    0.976,
    (i, pos) => {
      if (i === 0 || i === 1 || i === 15) {
        pos.z += isFemale ? 0.005 : 0.012;
      }
      return pos;
    }
  );

  const rForehead = makeTorsoRing(
    b,
    p.headY + 0.178,
    p.headWidth * 0.94,
    p.headDepth * 0.94,
    p.headDepth * 1.02,
    -0.004,
    0.988
  );

  const rCrown = makeTorsoRing(
    b,
    p.height - 0.022,
    p.headWidth * 0.62,
    p.headDepth * 0.66,
    p.headDepth * 0.72,
    -0.008,
    0.996
  );

  const crownApex = b.addVertex(0, p.height, -0.01, 0.5, 1.0, 'central');

  b.loftRings(rClavicle, rNeckBase);
  b.loftRings(rNeckBase, rNeckMid);
  b.loftRings(rNeckMid, rNeckTop);
  b.loftRings(rNeckTop, rJaw);
  b.loftRings(rJaw, rMouth);
  b.loftRings(rMouth, rNoseCheek);
  b.loftRings(rNoseCheek, rEyeSocket);
  b.loftRings(rEyeSocket, rBrow);
  b.loftRings(rBrow, rForehead);
  b.loftRings(rForehead, rCrown);
  b.capLoop(rCrown, crownApex, false);

  // =========================================================================
  // 2. LEFT ARM + HAND + 5 FINGERS -> EXACT X-MIRROR TO RIGHT ARM
  // =========================================================================
  const leftShoulderSocket = [
    rArmpit[5],
    rArmpit[4],
    rArmpit[3],
    rChestMid[3],
    rChestUpper[3],
    rClavicle[3],
    rClavicle[4],
    rClavicle[5],
    rChestUpper[5],
    rChestMid[5],
  ];
  const rightShoulderSocket = [
    rArmpit[11],
    rArmpit[12],
    rArmpit[13],
    rChestMid[13],
    rChestUpper[13],
    rClavicle[13],
    rClavicle[12],
    rClavicle[11],
    rChestUpper[11],
    rChestMid[11],
  ];

  const leftArmTris: [number, number, number][] = [];
  const recLeftArm = (ta: number, tb: number, tc: number) => {
    if (ta === tb || tb === tc || tc === ta) return;
    b.addTri(ta, tb, tc);
    leftArmTris.push([ta, tb, tc]);
  };
  const loftLeftArm = (low: number[], high: number[]) => {
    const n = low.length;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      recLeftArm(low[i], low[next], high[next]);
      recLeftArm(low[i], high[next], high[i]);
    }
  };

  {
    const shPos = joints.Left_UpperArm;
    const elPos = joints.Left_Forearm;
    const wrPos = joints.Left_Hand;
    const armAxis = new THREE.Vector3(wrPos[0] - shPos[0], wrPos[1] - shPos[1], wrPos[2] - shPos[2]).normalize();
    const frontVec = new THREE.Vector3(0, 0, 1);
    const upVec = new THREE.Vector3().crossVectors(frontVec, armAxis).normalize();
    if (upVec.y < 0) upVec.negate();
    const realFront = new THREE.Vector3().crossVectors(armAxis, upVec).normalize();
    if (realFront.z < 0) realFront.negate();

    const socketAngles = leftShoulderSocket.map((vi) => {
      const vp = b.getPos(vi);
      const dx = vp.x - shPos[0];
      const dy = vp.y - shPos[1];
      const dz = vp.z - shPos[2];
      return Math.atan2(dx * upVec.x + dy * upVec.y + dz * upVec.z, dx * realFront.x + dy * realFront.y + dz * realFront.z);
    });

    const uniformAngles: number[] = [];
    for (let i = 0; i < 10; i++) {
      uniformAngles.push(-Math.PI * 0.75 + (i / 10) * Math.PI * 2);
    }
    const blendAngles = (alpha: number) =>
      socketAngles.map((sa, idx) => {
        let diff = uniformAngles[idx] - sa;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        return sa + diff * alpha;
      });

    const makeArmRing = (
      cx: number,
      cy: number,
      cz: number,
      rFront: number,
      rUp: number,
      vCoord: number,
      customAngles?: number[]
    ): number[] => {
      const angs = customAngles || uniformAngles;
      const ring: number[] = [];
      for (let i = 0; i < 10; i++) {
        const a = angs[i];
        const cf = Math.cos(a) * rFront;
        const cu = Math.sin(a) * rUp;
        ring.push(
          b.addVertex(
            cx + realFront.x * cf + upVec.x * cu,
            cy + realFront.y * cf + upVec.y * cu,
            cz + realFront.z * cf + upVec.z * cu,
            i / 10,
            vCoord,
            'left_arm'
          )
        );
      }
      return ring;
    };

    const lerpPt = (a: readonly [number, number, number], c: readonly [number, number, number], t: number) =>
      [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t] as const;

    const armScale = isFemale ? 0.88 : 1.0;
    const pDelt = lerpPt(shPos, elPos, 0.14);
    const pBicepUp = lerpPt(shPos, elPos, 0.42);
    const pBicepLow = lerpPt(shPos, elPos, 0.74);
    const pElbow = elPos;
    const pForeUp = lerpPt(elPos, wrPos, 0.25);
    const pForeMid = lerpPt(elPos, wrPos, 0.54);
    const pForeLow = lerpPt(elPos, wrPos, 0.8);
    const pWrist = wrPos;

    const rDelt = makeArmRing(pDelt[0], pDelt[1], pDelt[2], 0.056 * armScale, 0.064 * armScale, 0.09, blendAngles(0.55));
    const rBicepUp = makeArmRing(pBicepUp[0], pBicepUp[1], pBicepUp[2], 0.048 * armScale, 0.051 * armScale, 0.19);
    const rBicepLow = makeArmRing(pBicepLow[0], pBicepLow[1], pBicepLow[2], 0.045 * armScale, 0.047 * armScale, 0.29);
    const rElbow = makeArmRing(pElbow[0], pElbow[1], pElbow[2], 0.042 * armScale, 0.043 * armScale, 0.38);
    const rForeUp = makeArmRing(pForeUp[0], pForeUp[1], pForeUp[2], 0.046 * armScale, 0.047 * armScale, 0.48);
    const rForeMid = makeArmRing(pForeMid[0], pForeMid[1], pForeMid[2], 0.04 * armScale, 0.041 * armScale, 0.58);
    const rForeLow = makeArmRing(pForeLow[0], pForeLow[1], pForeLow[2], 0.032 * armScale, 0.033 * armScale, 0.68);
    const rWrist = makeArmRing(pWrist[0], pWrist[1], pWrist[2], 0.029 * armScale, 0.026 * armScale, 0.76);

    loftLeftArm(rDelt, leftShoulderSocket);
    loftLeftArm(rBicepUp, rDelt);
    loftLeftArm(rBicepLow, rBicepUp);
    loftLeftArm(rElbow, rBicepLow);
    loftLeftArm(rForeUp, rElbow);
    loftLeftArm(rForeMid, rForeUp);
    loftLeftArm(rForeLow, rForeMid);
    loftLeftArm(rWrist, rForeLow);

    const hs = p.handScale;
    const makePalmRing = (distAlong: number, halfWidth: number, halfThick: number, vCoord: number) => {
      const cx = pWrist[0] + armAxis.x * distAlong;
      const cy = pWrist[1] + armAxis.y * distAlong;
      const cz = pWrist[2] + armAxis.z * distAlong;
      const ring: number[] = [];
      for (let i = 0; i < 10; i++) {
        const a = uniformAngles[i];
        const cf = Math.cos(a);
        const cu = Math.sin(a);
        const flatU = Math.sign(cu) * Math.pow(Math.abs(cu), 0.72);
        ring.push(
          b.addVertex(
            cx + realFront.x * (cf * halfWidth) + upVec.x * (flatU * halfThick),
            cy + realFront.y * (cf * halfWidth) + upVec.y * (flatU * halfThick),
            cz + realFront.z * (cf * halfWidth) + upVec.z * (flatU * halfThick),
            i / 10,
            vCoord,
            'left_arm'
          )
        );
      }
      return ring;
    };

    const rPalmBase = makePalmRing(0.036 * hs, 0.038 * hs, 0.017 * hs, 0.81);
    loftLeftArm(rPalmBase, rWrist);

    // Find radial vertex in rPalmBase
    const palmPts = rPalmBase.map((vi) => b.getPos(vi));
    const palmC = palmPts.reduce((a, q) => ({ x: a.x + q.x / 10, y: a.y + q.y / 10, z: a.z + q.z / 10 }), {
      x: 0,
      y: 0,
      z: 0,
    });
    let bestRadial = 0;
    let maxDotF = -Infinity;
    for (let i = 0; i < 10; i++) {
      const dotF =
        (palmPts[i].x - palmC.x) * realFront.x +
        (palmPts[i].y - palmC.y) * realFront.y +
        (palmPts[i].z - palmC.z) * realFront.z;
      if (dotF > maxDotF) {
        maxDotF = dotF;
        bestRadial = i;
      }
    }
    const ordPalm: number[] = [];
    for (let k = 0; k < 10; k++) ordPalm.push(rPalmBase[(bestRadial + k) % 10]);

    const pThumbA = b.getPos(ordPalm[1]);
    const pThumbB = b.getPos(ordPalm[9]);
    const wThumb = b.addVertex(
      (pThumbA.x + pThumbB.x) * 0.5 + armAxis.x * 0.008 * hs,
      (pThumbA.y + pThumbB.y) * 0.5 + armAxis.y * 0.008 * hs,
      (pThumbA.z + pThumbB.z) * 0.5 + armAxis.z * 0.008 * hs,
      0.1,
      0.83,
      'left_arm'
    );
    const thumbLoop = [ordPalm[0], ordPalm[1], wThumb, ordPalm[9]];
    const upperPalmBaseLoop = [
      wThumb,
      ordPalm[1],
      ordPalm[2],
      ordPalm[3],
      ordPalm[4],
      ordPalm[5],
      ordPalm[6],
      ordPalm[7],
      ordPalm[8],
      ordPalm[9],
    ];

    const thumbDir = new THREE.Vector3()
      .addScaledVector(armAxis, 0.72)
      .addScaledVector(realFront, 0.66)
      .addScaledVector(upVec, -0.22)
      .normalize();
    const thumbOrigin = {
      x: (b.getPos(ordPalm[0]).x + b.getPos(wThumb).x) * 0.5,
      y: (b.getPos(ordPalm[0]).y + b.getPos(wThumb).y) * 0.5,
      z: (b.getPos(ordPalm[0]).z + b.getPos(wThumb).z) * 0.5,
    };
    const thumbSide = new THREE.Vector3().crossVectors(upVec, thumbDir).normalize();
    const thumbUp = new THREE.Vector3().crossVectors(thumbDir, thumbSide).normalize();
    buildDigitTube(
      b,
      thumbLoop,
      thumbOrigin,
      thumbDir,
      thumbUp,
      thumbSide,
      0.056 * hs,
      0.011 * hs,
      0.01 * hs,
      0.85,
      'left_arm',
      recLeftArm
    );

    const rKnuckles = makePalmRing(0.084 * hs, 0.036 * hs, 0.014 * hs, 0.87);
    const ordKnuckles: number[] = [];
    for (let k = 0; k < 10; k++) ordKnuckles.push(rKnuckles[(bestRadial + k) % 10]);
    loftLeftArm(ordKnuckles, upperPalmBaseLoop);

    const makeWebVtx = (ia: number, ib: number, uHint: number) => {
      const pa = b.getPos(ia);
      const pb = b.getPos(ib);
      return b.addVertex(
        (pa.x + pb.x) * 0.5 + armAxis.x * 0.004 * hs,
        (pa.y + pb.y) * 0.5 + armAxis.y * 0.004 * hs,
        (pa.z + pb.z) * 0.5 + armAxis.z * 0.004 * hs,
        uHint,
        0.89,
        'left_arm'
      );
    };

    const w12 = makeWebVtx(ordKnuckles[2], ordKnuckles[8], 0.3);
    const w23 = makeWebVtx(ordKnuckles[3], ordKnuckles[7], 0.5);
    const w34 = makeWebVtx(ordKnuckles[4], ordKnuckles[6], 0.7);

    const fingerLoops = [
      { loop: [ordKnuckles[0], ordKnuckles[1], ordKnuckles[2], w12, ordKnuckles[8], ordKnuckles[9]], len: 0.072 * hs, rad: 0.0092 * hs, splayF: 0.14 },
      { loop: [w12, ordKnuckles[2], ordKnuckles[3], w23, ordKnuckles[7], ordKnuckles[8]], len: 0.08 * hs, rad: 0.0094 * hs, splayF: 0.03 },
      { loop: [w23, ordKnuckles[3], ordKnuckles[4], w34, ordKnuckles[6], ordKnuckles[7]], len: 0.074 * hs, rad: 0.0088 * hs, splayF: -0.07 },
      { loop: [w34, ordKnuckles[4], ordKnuckles[5], ordKnuckles[6]], len: 0.058 * hs, rad: 0.0076 * hs, splayF: -0.18 },
    ];

    fingerLoops.forEach((fSpec, idx) => {
      const pts = fSpec.loop.map((vi) => b.getPos(vi));
      const fOrig = pts.reduce(
        (a, q) => ({ x: a.x + q.x / pts.length, y: a.y + q.y / pts.length, z: a.z + q.z / pts.length }),
        { x: 0, y: 0, z: 0 }
      );
      const fDir = new THREE.Vector3()
        .addScaledVector(armAxis, 0.96)
        .addScaledVector(realFront, fSpec.splayF)
        .addScaledVector(upVec, -0.08)
        .normalize();
      const fSide = new THREE.Vector3().crossVectors(upVec, fDir).normalize();
      const fUp = new THREE.Vector3().crossVectors(fDir, fSide).normalize();
      buildDigitTube(
        b,
        fSpec.loop,
        fOrig,
        fDir,
        fUp,
        fSide,
        fSpec.len,
        fSpec.rad,
        fSpec.rad * 0.88,
        0.9 + idx * 0.02,
        'left_arm',
        recLeftArm
      );
    });
  }

  mirrorSubmeshAcrossX(b, leftShoulderSocket, rightShoulderSocket, leftArmTris, 'right_arm');

  // =========================================================================
  // 3. PELVIS SADDLE SPLIT -> LEFT LEG + 5 TOES -> EXACT X-MIRROR TO RIGHT LEG
  // =========================================================================
  const perineumSaddle = b.addVertex(0, pelvisBotY - 0.028, -0.004, 0.5, 0.39, 'central');
  const leftLegSocket = [
    rPelvisBot[0],
    rPelvisBot[1],
    rPelvisBot[2],
    rPelvisBot[3],
    rPelvisBot[4],
    rPelvisBot[5],
    rPelvisBot[6],
    rPelvisBot[7],
    rPelvisBot[8],
    perineumSaddle,
  ];
  const rightLegSocket = [
    rPelvisBot[0],
    rPelvisBot[15],
    rPelvisBot[14],
    rPelvisBot[13],
    rPelvisBot[12],
    rPelvisBot[11],
    rPelvisBot[10],
    rPelvisBot[9],
    rPelvisBot[8],
    perineumSaddle,
  ];

  const leftLegTris: [number, number, number][] = [];
  const recLeftLeg = (ta: number, tb: number, tc: number) => {
    if (ta === tb || tb === tc || tc === ta) return;
    b.addTri(ta, tb, tc);
    leftLegTris.push([ta, tb, tc]);
  };
  const loftLeftLeg = (low: number[], high: number[]) => {
    const n = low.length;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      recLeftLeg(low[i], low[next], high[next]);
      recLeftLeg(low[i], high[next], high[i]);
    }
  };

  {
    const hipX = p.hipHalfWidth;
    const uniformLegAngles: number[] = [];
    for (let i = 0; i < 10; i++) {
      uniformLegAngles.push((i / 10) * Math.PI * 2);
    }

    const makeLegRing = (
      cx: number,
      y: number,
      cz: number,
      rx: number,
      rz: number,
      vCoord: number,
      sculpt?: (ang: number, px: number, pz: number) => [number, number]
    ): number[] => {
      const ring: number[] = [];
      for (let i = 0; i < 10; i++) {
        const a = uniformLegAngles[i];
        let px = cx + Math.sin(a) * rx;
        let pz = cz + Math.cos(a) * rz;
        if (sculpt) [px, pz] = sculpt(a, px, pz);
        ring.push(b.addVertex(px, y, pz, i / 10, vCoord, 'left_leg'));
      }
      return ring;
    };

    const rThighUp = makeLegRing(hipX * 1.04, p.hipY - 0.145, 0.0, p.thighRadiusX, p.thighRadiusZ, 0.35);
    const rThighMid = makeLegRing(hipX * 1.01, p.hipY - 0.235, 0.005, p.thighRadiusX * 0.91, p.thighRadiusZ * 0.92, 0.31);
    const rThighLow = makeLegRing(hipX * 0.98, p.hipY - 0.33, 0.008, p.thighRadiusX * 0.78, p.thighRadiusZ * 0.8, 0.27);
    const rKnee = makeLegRing(
      hipX * 0.96,
      p.kneeY,
      0.008,
      p.calfRadiusX * 1.06,
      p.calfRadiusZ * 1.04,
      0.23,
      (ang, px, pz) => (Math.cos(ang) > 0.7 ? [px, pz + 0.008] : [px, pz])
    );
    const rCalfUp = makeLegRing(
      hipX * 0.95,
      p.calfY + 0.06,
      -0.008,
      p.calfRadiusX * 1.05,
      p.calfRadiusZ * 1.11,
      0.18,
      (ang, px, pz) => (Math.cos(ang) < -0.35 ? [px, pz - 0.015] : [px, pz])
    );
    const rCalfMid = makeLegRing(
      hipX * 0.945,
      p.calfY - 0.03,
      -0.012,
      p.calfRadiusX * 0.92,
      p.calfRadiusZ * 0.96,
      0.14
    );
    const rCalfLow = makeLegRing(
      hipX * 0.94,
      (p.calfY + p.ankleY) * 0.5 - 0.015,
      -0.016,
      p.calfRadiusX * 0.74,
      p.calfRadiusZ * 0.78,
      0.1
    );
    const rAnkle = makeLegRing(
      hipX * 0.94,
      p.ankleY,
      -0.018,
      p.calfRadiusX * 0.67,
      p.calfRadiusZ * 0.71,
      0.07
    );

    loftLeftLeg(rThighUp, leftLegSocket);
    loftLeftLeg(rThighMid, rThighUp);
    loftLeftLeg(rThighLow, rThighMid);
    loftLeftLeg(rKnee, rThighLow);
    loftLeftLeg(rCalfUp, rKnee);
    loftLeftLeg(rCalfMid, rCalfUp);
    loftLeftLeg(rCalfLow, rCalfMid);
    loftLeftLeg(rAnkle, rCalfLow);

    const footCx = hipX * 0.94;
    const makeFootCrossSection = (
      zCenter: number,
      soleY: number,
      topY: number,
      halfW: number,
      vCoord: number
    ): number[] => {
      const ring: number[] = [];
      for (let i = 0; i < 10; i++) {
        const a = uniformLegAngles[i];
        const sx = Math.sin(a);
        const cz = Math.cos(a);
        const px = footCx + sx * halfW;
        const tUp = (cz + 1) * 0.5;
        const archShape = tUp < 0.35 ? 0 : Math.pow((tUp - 0.35) / 0.65, 0.78);
        const py = soleY + archShape * (topY - soleY);
        const pz = zCenter + (cz > 0 ? 0.012 * cz : -0.018 * (1 + cz));
        ring.push(b.addVertex(px, py, pz, i / 10, vCoord, 'left_leg'));
      }
      return ring;
    };

    const rHeelInstep = makeFootCrossSection(0.015, 0.0, 0.072, p.footWidth * 0.46, 0.048);
    const rMidfoot = makeFootCrossSection(0.078, 0.0, 0.052, p.footWidth * 0.48, 0.032);
    const rForefoot = makeFootCrossSection(p.footLength * 0.58, 0.0, 0.036, p.footWidth * 0.52, 0.018);

    loftLeftLeg(rHeelInstep, rAnkle);
    loftLeftLeg(rMidfoot, rHeelInstep);
    loftLeftLeg(rForefoot, rMidfoot);

    const fPts = rForefoot.map((vi) => b.getPos(vi));
    let bestMedialIdx = 0;
    let bestMedialScore = Infinity;
    for (let i = 0; i < 10; i++) {
      const distFromMidline = Math.abs(fPts[i].x);
      if (distFromMidline < bestMedialScore) {
        bestMedialScore = distFromMidline;
        bestMedialIdx = i;
      }
    }
    const ordFoot: number[] = [];
    for (let k = 0; k < 10; k++) ordFoot.push(rForefoot[(bestMedialIdx + k) % 10]);

    const makeToeWeb = (ia: number, ib: number, uHint: number) => {
      const pa = b.getPos(ia);
      const pb = b.getPos(ib);
      return b.addVertex(
        (pa.x + pb.x) * 0.5,
        Math.max(0.0, (pa.y + pb.y) * 0.5),
        (pa.z + pb.z) * 0.5 + 0.004,
        uHint,
        0.01,
        'left_leg'
      );
    };

    const tw01 = makeToeWeb(ordFoot[1], ordFoot[9], 0.2);
    const tw12 = makeToeWeb(ordFoot[2], ordFoot[8], 0.4);
    const tw23 = makeToeWeb(ordFoot[3], ordFoot[7], 0.6);
    const tw34 = makeToeWeb(ordFoot[4], ordFoot[6], 0.8);

    const toeSpecs = [
      { loop: [ordFoot[0], ordFoot[1], tw01, ordFoot[9]], len: 0.044, rx: 0.0115, ry: 0.0105, splayX: -0.02 },
      { loop: [tw01, ordFoot[1], ordFoot[2], tw12, ordFoot[8], ordFoot[9]], len: 0.042, rx: 0.0086, ry: 0.0085, splayX: 0.01 },
      { loop: [tw12, ordFoot[2], ordFoot[3], tw23, ordFoot[7], ordFoot[8]], len: 0.038, rx: 0.008, ry: 0.008, splayX: 0.04 },
      { loop: [tw23, ordFoot[3], ordFoot[4], tw34, ordFoot[6], ordFoot[7]], len: 0.033, rx: 0.0074, ry: 0.0075, splayX: 0.08 },
      { loop: [tw34, ordFoot[4], ordFoot[5], ordFoot[6]], len: 0.027, rx: 0.0068, ry: 0.0068, splayX: 0.13 },
    ];

    toeSpecs.forEach((tSpec, idx) => {
      const pts = tSpec.loop.map((vi) => b.getPos(vi));
      const orig = pts.reduce(
        (a, q) => ({ x: a.x + q.x / pts.length, y: a.y + q.y / pts.length, z: a.z + q.z / pts.length }),
        { x: 0, y: 0, z: 0 }
      );
      const toeDir = new THREE.Vector3(tSpec.splayX, -0.08, 1.0).normalize();
      const toeSide = new THREE.Vector3(1, 0, 0);
      const toeUp = new THREE.Vector3().crossVectors(toeDir, toeSide).normalize();
      if (toeUp.y < 0) toeUp.negate();
      const adjSide = new THREE.Vector3().crossVectors(toeUp, toeDir).normalize();
      buildDigitTube(
        b,
        tSpec.loop,
        { x: orig.x, y: Math.max(tSpec.ry, orig.y), z: orig.z },
        toeDir,
        toeUp,
        adjSide,
        tSpec.len,
        tSpec.rx,
        tSpec.ry,
        0.004 + idx * 0.001,
        'left_leg',
        recLeftLeg
      );
    });
  }

  mirrorSubmeshAcrossX(b, leftLegSocket, rightLegSocket, leftLegTris, 'right_leg');

  // =========================================================================
  // 4. COMPACT VERTICES (REMOVE ORPHANED SOCKET INTERIOR) & GROUND SOLE Y = 0
  // =========================================================================
  const usedFlags = new Uint8Array(b.coords.length / 3);
  for (let t = 0; t < b.tris.length; t++) {
    usedFlags[b.tris[t]] = 1;
  }
  const remap = new Int32Array(b.coords.length / 3).fill(-1);
  const compactCoords: number[] = [];
  const compactUvs: number[] = [];
  const compactRegions: BareboneRegionTag[] = [];
  let vCount = 0;
  for (let i = 0; i < usedFlags.length; i++) {
    if (!usedFlags[i]) continue;
    remap[i] = vCount++;
    const y = b.coords[i * 3 + 1];
    compactCoords.push(b.coords[i * 3], y < 0.002 ? 0 : y, b.coords[i * 3 + 2]);
    compactUvs.push(b.uvs[i * 2], b.uvs[i * 2 + 1]);
    compactRegions.push(b.regions[i]);
  }
  const compactTris = new Uint32Array(b.tris.length);
  for (let t = 0; t < b.tris.length; t++) {
    compactTris[t] = remap[b.tris[t]];
  }

  // =========================================================================
  // 5. COMPUTE SMOOTH NORMALS & HERMITE SMOOTHSTEP SKIN WEIGHTS
  // =========================================================================
  const positions = new Float32Array(compactCoords);
  const uvs = new Float32Array(compactUvs);
  const indices = compactTris;
  const normals = new Float32Array(positions.length);

  // Area-weighted vertex normals
  for (let t = 0; t < indices.length; t += 3) {
    const ia = indices[t];
    const ib = indices[t + 1];
    const ic = indices[t + 2];
    const ax = positions[ia * 3];
    const ay = positions[ia * 3 + 1];
    const az = positions[ia * 3 + 2];
    const e1x = positions[ib * 3] - ax;
    const e1y = positions[ib * 3 + 1] - ay;
    const e1z = positions[ib * 3 + 2] - az;
    const e2x = positions[ic * 3] - ax;
    const e2y = positions[ic * 3 + 1] - ay;
    const e2z = positions[ic * 3 + 2] - az;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    normals[ia * 3] += nx;
    normals[ia * 3 + 1] += ny;
    normals[ia * 3 + 2] += nz;
    normals[ib * 3] += nx;
    normals[ib * 3 + 1] += ny;
    normals[ib * 3 + 2] += nz;
    normals[ic * 3] += nx;
    normals[ic * 3 + 1] += ny;
    normals[ic * 3 + 2] += nz;
  }
  for (let i = 0; i < vCount; i++) {
    const o = i * 3;
    const len = Math.hypot(normals[o], normals[o + 1], normals[o + 2]) || 1;
    normals[o] /= len;
    normals[o + 1] /= len;
    normals[o + 2] /= len;
  }

  // Smooth Skin Weight Painting across all 29 named bones
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);

  const jVec = (name: BareboneBoneName): Vec3 => {
    const pt = joints[name];
    return { x: pt[0], y: pt[1], z: pt[2] };
  };

  const jHips = jVec('Hips');
  const jSpine = jVec('Spine');
  const jSpine1 = jVec('Spine_01');
  const jSpine2 = jVec('Spine_02');
  const jNeck = jVec('Neck');
  const jHead = jVec('Head');

  const assignWeights = (vIdx: number, pairs: [BareboneBoneName, number][]) => {
    const filtered = pairs
      .filter(([, w]) => w > 1e-5)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    if (filtered.length === 0) {
      filtered.push(['Hips', 1.0]);
    }
    let sum = 0;
    for (const [, w] of filtered) sum += w;
    const inv = sum > 0 ? 1 / sum : 1;
    const base = vIdx * 4;
    for (let k = 0; k < 4; k++) {
      if (k < filtered.length) {
        skinIndices[base + k] = BONE_INDEX_MAP[filtered[k][0]];
        skinWeights[base + k] = filtered[k][1] * inv;
      } else {
        skinIndices[base + k] = 0;
        skinWeights[base + k] = 0;
      }
    }
  };

  for (let i = 0; i < vCount; i++) {
    const px = positions[i * 3];
    const py = positions[i * 3 + 1];
    const pz = positions[i * 3 + 2];
    const reg = compactRegions[i];

    if (reg === 'central') {
      // Check if vertex sits on lateral shoulder socket perimeter -> blend smoothly into Shoulder/UpperArm!
      const sideSign = px >= 0 ? 1 : -1;
      const absX = Math.abs(px);
      const isShoulderBand = py >= armpitY - 0.02 && py <= clavicleY + 0.02 && absX > p.chestWidth * 0.65;
      const shBone: BareboneBoneName = sideSign > 0 ? 'Left_Shoulder' : 'Right_Shoulder';
      const uaBone: BareboneBoneName = sideSign > 0 ? 'Left_UpperArm' : 'Right_UpperArm';

      if (py < jSpine.y - 0.02) {
        const wSpine = smoothstep(jHips.y - 0.03, jSpine.y + 0.03, py);
        // Subtle hip crease blend near bottom pelvis
        const hipProxL = px > 0.02 ? smoothstep(p.hipY - 0.03, p.hipY - 0.1, py) * 0.28 : 0;
        const hipProxR = px < -0.02 ? smoothstep(p.hipY - 0.03, p.hipY - 0.1, py) * 0.28 : 0;
        assignWeights(i, [
          ['Hips', Math.max(0.05, 1 - wSpine - hipProxL - hipProxR)],
          ['Spine', wSpine],
          ['Left_Thigh', hipProxL],
          ['Right_Thigh', hipProxR],
        ]);
      } else if (py < jSpine1.y) {
        const t = smoothstep(jSpine.y - 0.05, jSpine1.y + 0.04, py);
        assignWeights(i, [
          ['Spine', 1 - t],
          ['Spine_01', t],
        ]);
      } else if (py < jSpine2.y) {
        const t = smoothstep(jSpine1.y - 0.05, jSpine2.y + 0.04, py);
        const armBlend = isShoulderBand ? smoothstep(p.chestWidth * 0.65, p.shoulderHalfWidth * 0.92, absX) * 0.42 : 0;
        assignWeights(i, [
          ['Spine_01', (1 - t) * (1 - armBlend)],
          ['Spine_02', t * (1 - armBlend)],
          [shBone, armBlend * 0.58],
          [uaBone, armBlend * 0.42],
        ]);
      } else if (py < jNeck.y - 0.02) {
        const tNeck = smoothstep(jSpine2.y + 0.03, jNeck.y + 0.01, py);
        const armBlend = isShoulderBand
          ? smoothstep(p.chestWidth * 0.56, p.shoulderHalfWidth * 0.88, absX) * 0.52 * (1 - tNeck)
          : 0;
        assignWeights(i, [
          ['Spine_02', Math.max(0.05, (1 - tNeck) * (1 - armBlend))],
          ['Neck', tNeck],
          [shBone, armBlend * 0.6],
          [uaBone, armBlend * 0.4],
        ]);
      } else if (py < jHead.y + 0.015) {
        const tHead = smoothstep(jNeck.y - 0.02, jHead.y + 0.02, py);
        assignWeights(i, [
          ['Neck', 1 - tHead],
          ['Head', tHead],
        ]);
      } else {
        assignWeights(i, [['Head', 1.0]]);
      }
    } else if (reg === 'left_arm' || reg === 'right_arm') {
      const isLeft = reg === 'left_arm';
      const bS2: BareboneBoneName = 'Spine_02';
      const bSh: BareboneBoneName = isLeft ? 'Left_Shoulder' : 'Right_Shoulder';
      const bUA: BareboneBoneName = isLeft ? 'Left_UpperArm' : 'Right_UpperArm';
      const bFA: BareboneBoneName = isLeft ? 'Left_Forearm' : 'Right_Forearm';
      const bHa: BareboneBoneName = isLeft ? 'Left_Hand' : 'Right_Hand';
      const bFi: BareboneBoneName = isLeft ? 'Left_Fingers' : 'Right_Fingers';

      const jS = jVec(bSh);
      const jU = jVec(bUA);
      const jF = jVec(bFA);
      const jH = jVec(bHa);
      const jG = jVec(bFi);

      const dSU = distToSeg(px, py, pz, jS, jU);
      const dUF = distToSeg(px, py, pz, jU, jF);
      const dFH = distToSeg(px, py, pz, jF, jH);
      const dHG = distToSeg(px, py, pz, jH, jG);

      // Project along the primary arm axis from Shoulder to Finger Tips for monotone chain weighting
      const totalArmDist = Math.hypot(jG.x - jS.x, jG.y - jS.y, jG.z - jS.z) || 1;
      const axisX = (jG.x - jS.x) / totalArmDist;
      const axisY = (jG.y - jS.y) / totalArmDist;
      const axisZ = (jG.z - jS.z) / totalArmDist;
      const sProj = (px - jS.x) * axisX + (py - jS.y) * axisY + (pz - jS.z) * axisZ;

      const sU = (jU.x - jS.x) * axisX + (jU.y - jS.y) * axisY + (jU.z - jS.z) * axisZ;
      const sF = (jF.x - jS.x) * axisX + (jF.y - jS.y) * axisY + (jF.z - jS.z) * axisZ;
      const sH = (jH.x - jS.x) * axisX + (jH.y - jS.y) * axisY + (jH.z - jS.z) * axisZ;
      const sG = totalArmDist;

      if (sProj < sU - 0.02) {
        const tUA = smoothstep(sU - 0.08, sU + 0.02, sProj);
        const tS2 = smoothstep(sU - 0.03, sU - 0.12, sProj) * 0.32;
        assignWeights(i, [
          [bS2, tS2],
          [bSh, Math.max(0.05, 1 - tUA - tS2)],
          [bUA, tUA],
        ]);
      } else if (sProj < sF - 0.045) {
        const tUA = smoothstep(sU - 0.05, sU + 0.05, sProj);
        assignWeights(i, [
          [bSh, 1 - tUA],
          [bUA, tUA],
        ]);
      } else if (sProj < sF + 0.045) {
        const tFA = smoothstep(sF - 0.045, sF + 0.045, sProj);
        assignWeights(i, [
          [bUA, 1 - tFA],
          [bFA, tFA],
        ]);
      } else if (sProj < sH - 0.03) {
        const tFA = smoothstep(sF - 0.04, sF + 0.04, sProj);
        assignWeights(i, [
          [bUA, 1 - tFA],
          [bFA, tFA],
        ]);
      } else if (sProj < sH + 0.04) {
        const tHand = smoothstep(sH - 0.035, sH + 0.035, sProj);
        assignWeights(i, [
          [bFA, 1 - tHand],
          [bHa, tHand],
        ]);
      } else {
        // Distinguish thumb vs upper palm/knuckles/fingers smoothly
        const tFing = smoothstep(sH + 0.035, (sH + sG) * 0.58, sProj);
        const minHandSeg = Math.min(dFH.d, dHG.d);
        const blendFactor = minHandSeg < 0.03 ? tFing : smoothstep(sH + 0.04, sG, sProj);
        void dSU;
        void dUF;
        assignWeights(i, [
          [bHa, 1 - blendFactor],
          [bFi, blendFactor],
        ]);
      }
    } else {
      // Leg region: Hips <-> Thigh <-> Knee <-> Calf <-> Ankle <-> Foot <-> Toes
      const isLeft = reg === 'left_leg';
      const bTh: BareboneBoneName = isLeft ? 'Left_Thigh' : 'Right_Thigh';
      const bKn: BareboneBoneName = isLeft ? 'Left_Knee' : 'Right_Knee';
      const bCa: BareboneBoneName = isLeft ? 'Left_Calf' : 'Right_Calf';
      const bAn: BareboneBoneName = isLeft ? 'Left_Ankle' : 'Right_Ankle';
      const bFo: BareboneBoneName = isLeft ? 'Left_Foot' : 'Right_Foot';
      const bTo: BareboneBoneName = isLeft ? 'Left_Toes' : 'Right_Toes';

      const yHip = joints[bTh][1];
      const yKnee = joints[bKn][1];
      const yCalf = joints[bCa][1];
      const yAnkle = joints[bAn][1];
      const zToes = joints[bTo][2];

      if (py > yKnee + 0.065) {
        // Hip crease blends Hips <-> Thigh smoothly
        const tThigh = smoothstep(yHip + 0.02, yHip - 0.08, py);
        assignWeights(i, [
          ['Hips', 1 - tThigh],
          [bTh, tThigh],
        ]);
      } else if (py > yKnee - 0.065) {
        // Knee condyle transitional blend: Thigh -> Knee -> Calf
        if (py >= yKnee) {
          const tKn = smoothstep(yKnee + 0.065, yKnee, py);
          assignWeights(i, [
            [bTh, 1 - tKn],
            [bKn, tKn],
          ]);
        } else {
          const tCa = smoothstep(yKnee, yKnee - 0.065, py);
          assignWeights(i, [
            [bKn, 1 - tCa],
            [bCa, tCa],
          ]);
        }
      } else if (py > yAnkle + 0.05) {
        const tAnk = smoothstep(yCalf - 0.02, yAnkle + 0.02, py);
        assignWeights(i, [
          [bCa, 1 - tAnk],
          [bAn, tAnk],
        ]);
      } else {
        // Ankle -> Foot -> Toes along Z forward
        if (pz < 0.025) {
          const tFoot = smoothstep(-0.025, 0.03, pz);
          assignWeights(i, [
            [bAn, 1 - tFoot],
            [bFo, tFoot],
          ]);
        } else if (pz < zToes - 0.015) {
          const tToes = smoothstep(zToes - 0.045, zToes + 0.01, pz);
          assignWeights(i, [
            [bFo, 1 - tToes],
            [bTo, tToes],
          ]);
        } else {
          const tTip = smoothstep(zToes - 0.02, zToes + 0.015, pz);
          assignWeights(i, [
            [bFo, 1 - tTip],
            [bTo, tTip],
          ]);
        }
      }
    }
  }

  return {
    gender,
    positions,
    normals,
    uvs,
    skinIndices,
    skinWeights,
    indices,
    vertexRegions: compactRegions,
    jointPositions: joints,
    vertexCount: vCount,
    triangleCount: indices.length / 3,
  };
}

export function auditBareboneMeshIntegrity(mesh: BareboneMeshData): BareboneMeshAudit {
  const { positions, indices, skinWeights, vertexCount, triangleCount } = mesh;
  const edgeCounts = new Map<string, number>();
  const directedEdges = new Set<string>();
  const adj: number[][] = Array.from({ length: vertexCount }, () => []);

  let degenerateTriangles = 0;
  let signedVolume = 0;

  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t];
    const c1 = indices[t + 1];
    const c2 = indices[t + 2];

    const ax = positions[a * 3];
    const ay = positions[a * 3 + 1];
    const az = positions[a * 3 + 2];
    const bx = positions[c1 * 3];
    const by = positions[c1 * 3 + 1];
    const bz = positions[c1 * 3 + 2];
    const cx = positions[c2 * 3];
    const cy = positions[c2 * 3 + 1];
    const cz = positions[c2 * 3 + 2];

    const e1x = bx - ax;
    const e1y = by - ay;
    const e1z = bz - az;
    const e2x = cx - ax;
    const e2y = cy - ay;
    const e2z = cz - az;
    const crx = e1y * e2z - e1z * e2y;
    const cry = e1z * e2x - e1x * e2z;
    const crz = e1x * e2y - e1y * e2x;
    const area2 = Math.hypot(crx, cry, crz);
    if (area2 < 1e-10) degenerateTriangles += 1;

    signedVolume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;

    const pairs: [number, number][] = [
      [a, c1],
      [c1, c2],
      [c2, a],
    ];
    for (const [u, v] of pairs) {
      const key = u < v ? `${u}_${v}` : `${v}_${u}`;
      edgeCounts.set(key, (edgeCounts.get(key) || 0) + 1);
      directedEdges.add(`${u}->${v}`);
      adj[u].push(v);
      adj[v].push(u);
    }
  }

  let openBoundaryEdges = 0;
  let nonManifoldEdges = 0;
  for (const cnt of edgeCounts.values()) {
    if (cnt === 1) openBoundaryEdges += 1;
    else if (cnt !== 2) nonManifoldEdges += 1;
  }

  let directedEdgeMismatches = 0;
  for (const d of directedEdges) {
    const [u, v] = d.split('->');
    if (!directedEdges.has(`${v}->${u}`)) directedEdgeMismatches += 1;
  }

  // BFS connected components
  const visited = new Uint8Array(vertexCount);
  let connectedComponents = 0;
  const queue: number[] = [];
  for (let i = 0; i < vertexCount; i++) {
    if (visited[i] || adj[i].length === 0) continue;
    connectedComponents += 1;
    visited[i] = 1;
    queue.push(i);
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      for (const nxt of adj[cur]) {
        if (!visited[nxt]) {
          visited[nxt] = 1;
          queue.push(nxt);
        }
      }
    }
    queue.length = 0;
  }

  // Check Y bounds & X-symmetry & skin weights
  let minY = Infinity;
  let maxY = -Infinity;
  const bucket = new Map<string, number[]>();
  const qKey = (x: number, y: number, z: number) =>
    `${Math.round(x * 2000)}_${Math.round(y * 2000)}_${Math.round(z * 2000)}`;

  for (let i = 0; i < vertexCount; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    const k = qKey(x, y, z);
    const list = bucket.get(k);
    if (list) list.push(i);
    else bucket.set(k, [i]);
  }

  let maxSymmetryError = 0;
  for (let i = 0; i < vertexCount; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    if (Math.abs(x) < 1e-4) continue;
    // Search immediate neighborhood around (-x, y, z)
    let bestD = Infinity;
    const gx = Math.round(-x * 2000);
    const gy = Math.round(y * 2000);
    const gz = Math.round(z * 2000);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const cand = bucket.get(`${gx + dx}_${gy + dy}_${gz + dz}`);
          if (!cand) continue;
          for (const ci of cand) {
            const d = Math.hypot(
              positions[ci * 3] + x,
              positions[ci * 3 + 1] - y,
              positions[ci * 3 + 2] - z
            );
            if (d < bestD) bestD = d;
          }
        }
      }
    }
    if (bestD > maxSymmetryError) maxSymmetryError = bestD;
  }

  let maxSkinWeightDeviation = 0;
  for (let i = 0; i < vertexCount; i++) {
    const o = i * 4;
    const sum = skinWeights[o] + skinWeights[o + 1] + skinWeights[o + 2] + skinWeights[o + 3];
    const dev = Math.abs(sum - 1.0);
    if (dev > maxSkinWeightDeviation) maxSkinWeightDeviation = dev;
  }

  return {
    vertexCount,
    triangleCount,
    openBoundaryEdges,
    nonManifoldEdges,
    directedEdgeMismatches,
    connectedComponents,
    degenerateTriangles,
    signedVolume,
    minY,
    maxY,
    maxSymmetryError,
    maxSkinWeightDeviation,
  };
}

// ============================================================================
// WEIGHT PAINT HEATMAP + THREE.JS SKINNED MESH + TECHNICAL OVERLAY
// ============================================================================
export function computeWeightPaintColors(
  mesh: BareboneMeshData,
  selectedBone: BareboneBoneName | 'ALL'
): Float32Array {
  const colors = new Float32Array(mesh.vertexCount * 3);
  const { skinIndices, skinWeights, vertexCount } = mesh;

  const sampleHeat = (w: number): [number, number, number] => {
    const t = clamp01(w);
    if (t <= 0.001) return [0.1, 0.14, 0.24]; // Dark cool slate
    if (t < 0.25) {
      const k = t / 0.25;
      return [0.06 * (1 - k), 0.25 + 0.55 * k, 0.55 + 0.45 * k]; // Blue -> Cyan
    }
    if (t < 0.5) {
      const k = (t - 0.25) / 0.25;
      return [0.08 * (1 - k) + 0.15 * k, 0.8 + 0.12 * k, 1.0 - 0.68 * k]; // Cyan -> Green
    }
    if (t < 0.75) {
      const k = (t - 0.5) / 0.25;
      return [0.15 + 0.8 * k, 0.92 - 0.08 * k, 0.32 * (1 - k)]; // Green -> Yellow
    }
    const k = (t - 0.75) / 0.25;
    return [0.95, 0.84 * (1 - k) + 0.14 * k, 0.06]; // Yellow -> Red
  };

  if (selectedBone === 'ALL') {
    for (let i = 0; i < vertexCount; i++) {
      // Highlight transition zones (multi-bone influence) vs core rigid influence
      const o = i * 4;
      const maxW = Math.max(skinWeights[o], skinWeights[o + 1], skinWeights[o + 2], skinWeights[o + 3]);
      // Soft gradient showing joint blend smoothness: 1.0 = solid green/amber, blended joints = cyan/orange
      const dominantIdx = skinIndices[o];
      const bName = BAREBONE_BONE_NAMES[dominantIdx] || 'Hips';
      let hueShift = 0.0;
      if (bName.startsWith('Left_')) hueShift = 0.15;
      else if (bName.startsWith('Right_')) hueShift = -0.12;
      const [r, g, bCol] = sampleHeat(maxW * 0.88 + 0.08);
      colors[i * 3] = clamp01(r + (hueShift < 0 ? 0.15 : 0));
      colors[i * 3 + 1] = clamp01(g + (hueShift > 0 ? 0.08 : 0));
      colors[i * 3 + 2] = clamp01(bCol + (hueShift > 0 ? 0.16 : 0));
    }
    return colors;
  }

  const targetIdx = BONE_INDEX_MAP[selectedBone];
  for (let i = 0; i < vertexCount; i++) {
    const o = i * 4;
    let w = 0;
    for (let k = 0; k < 4; k++) {
      if (skinIndices[o + k] === targetIdx) w += skinWeights[o + k];
    }
    const [r, g, bCol] = sampleHeat(w);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = bCol;
  }
  return colors;
}

export interface BareboneSkinnedRig {
  gender: BareboneGender;
  meshData: BareboneMeshData;
  root: THREE.Group;
  skinnedMesh: THREE.SkinnedMesh;
  skeleton: THREE.Skeleton;
  bones: Record<BareboneBoneName, THREE.Bone>;
  baseBonePositions: Record<BareboneBoneName, THREE.Vector3>;
  baseMaterial: THREE.MeshStandardMaterial;
  technicalOverlay: THREE.Group;
  skeletonBonesGroup: THREE.Group;
  jointPointsGroup: THREE.Group;
  wireframeOverlay: THREE.LineSegments;
  jointSpheres: Map<BareboneBoneName, THREE.Mesh>;
  setTechnicalOptions: (opts: {
    showSkeleton?: boolean;
    showJointPoints?: boolean;
    showBoneConnections?: boolean;
    showTopology?: boolean;
    showWeightPaint?: boolean;
    weightBone?: BareboneBoneName | 'ALL';
    selectedJoint?: BareboneBoneName | null;
  }) => void;
}

const cachedMeshData: Partial<Record<BareboneGender, BareboneMeshData>> = {};

export function getCachedBareboneMeshData(gender: BareboneGender): BareboneMeshData {
  if (!cachedMeshData[gender]) {
    cachedMeshData[gender] = buildBareboneBaseMeshData(gender);
  }
  return cachedMeshData[gender]!;
}

export function createBareboneSkinnedRig(
  gender: BareboneGender,
  options?: {
    materialColor?: number;
    roughness?: number;
    metalness?: number;
    enableTechnicalOverlay?: boolean;
  }
): BareboneSkinnedRig {
  const meshData = getCachedBareboneMeshData(gender);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(meshData.positions.slice(), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(meshData.normals.slice(), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(meshData.uvs.slice(), 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(meshData.skinIndices.slice(), 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(meshData.skinWeights.slice(), 4));
  const colorAttr = new THREE.Float32BufferAttribute(new Float32Array(meshData.vertexCount * 3).fill(1), 3);
  geo.setAttribute('color', colorAttr);
  geo.setIndex(new THREE.BufferAttribute(meshData.indices.slice(), 1));

  // Neutral Gray Matte Material (default Barebone appearance)
  const baseMaterial = new THREE.MeshStandardMaterial({
    color: options?.materialColor ?? 0x9fa6b0,
    roughness: options?.roughness ?? 0.78,
    metalness: options?.metalness ?? 0.04,
    vertexColors: false,
  });

  // Build 29-Bone Hierarchy with exact local offsets
  const worldPositions = meshData.jointPositions;
  const bones = {} as Record<BareboneBoneName, THREE.Bone>;
  const baseBonePositions = {} as Record<BareboneBoneName, THREE.Vector3>;
  const boneArray: THREE.Bone[] = [];

  for (const name of BAREBONE_BONE_NAMES) {
    const bone = new THREE.Bone();
    bone.name = name;
    bones[name] = bone;
    boneArray.push(bone);
  }

  for (const name of BAREBONE_BONE_NAMES) {
    const parentName = BAREBONE_BONE_HIERARCHY[name];
    const wp = worldPositions[name];
    if (!parentName) {
      bones[name].position.set(wp[0], wp[1], wp[2]);
    } else {
      const pp = worldPositions[parentName];
      bones[name].position.set(wp[0] - pp[0], wp[1] - pp[1], wp[2] - pp[2]);
      bones[parentName].add(bones[name]);
    }
    baseBonePositions[name] = bones[name].position.clone();
  }

  const root = new THREE.Group();
  root.name = `Barebone_${gender}_Root`;

  const skinnedMesh = new THREE.SkinnedMesh(geo, baseMaterial);
  skinnedMesh.name = `Barebone_${gender}_Mesh`;
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.frustumCulled = false;
  skinnedMesh.add(bones.ROOT);

  const skeleton = new THREE.Skeleton(boneArray);
  bones.ROOT.updateMatrixWorld(true);
  skinnedMesh.bind(skeleton);
  root.add(skinnedMesh);

  // =========================================================================
  // TECHNICAL PREVIEW OVERLAY (STRICTLY HIDDEN BY DEFAULT — STUDIO ONLY)
  // =========================================================================
  const technicalOverlay = new THREE.Group();
  technicalOverlay.name = 'TechnicalPreviewOverlay';
  technicalOverlay.visible = Boolean(options?.enableTechnicalOverlay);
  root.add(technicalOverlay);

  const skeletonBonesGroup = new THREE.Group();
  skeletonBonesGroup.name = 'TechnicalSkeletonBones';
  const jointPointsGroup = new THREE.Group();
  jointPointsGroup.name = 'TechnicalJointPoints';

  // Wireframe mesh topology overlay (follows vertex pose via clean Edges/Wireframe)
  const wireGeo = new THREE.WireframeGeometry(geo);
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.28,
    depthTest: true,
  });
  const wireframeOverlay = new THREE.LineSegments(wireGeo, wireMat);
  wireframeOverlay.visible = false;
  technicalOverlay.add(wireframeOverlay);

  // Attach Joint Points & Colored Bone Connectors directly onto the live THREE.Bones
  // so they follow EVERY animation frame seamlessly!
  const jointSpheres = new Map<BareboneBoneName, THREE.Mesh>();
  const getBoneColorHex = (name: BareboneBoneName): number => {
    if (name.startsWith('Left_')) {
      return name.includes('Hand') || name.includes('Finger') || name.includes('Toes') || name.includes('Ankle')
        ? 0xfb7185
        : 0x34d399; // Green/Coral-Pink Left side matching reference!
    }
    if (name.startsWith('Right_')) {
      return 0x38bdf8; // Cyan/Blue Right side matching reference!
    }
    if (name === 'Hips') return 0xa78bfa;
    return 0x22d3ee; // Central Spine/Neck/Head Cyan
  };

  if (options?.enableTechnicalOverlay) {
    for (const name of BAREBONE_BONE_NAMES) {
      const colHex = getBoneColorHex(name);
      const radius =
        name === 'ROOT'
          ? 0.022
          : name.includes('Fingers') || name.includes('Toes')
          ? 0.011
          : name === 'Hips' || name === 'Head'
          ? 0.021
          : 0.016;
      const jointGeo = new THREE.SphereGeometry(radius, 10, 8);
      const jointMat = new THREE.MeshBasicMaterial({
        color: colHex,
        depthTest: false,
        transparent: true,
        opacity: 0.95,
      });
      const jMesh = new THREE.Mesh(jointGeo, jointMat);
      jMesh.renderOrder = 25;
      jMesh.userData.isTechnicalJoint = true;
      bones[name].add(jMesh);
      jointSpheres.set(name, jMesh);

      const parentName = BAREBONE_BONE_HIERARCHY[name];
      if (parentName && parentName !== 'ROOT') {
        const offset = bones[name].position;
        const len = offset.length();
        if (len > 0.005) {
          const boneGeo = new THREE.ConeGeometry(0.016, len, 4);
          boneGeo.translate(0, len * 0.5, 0);
          const boneMat = new THREE.MeshBasicMaterial({
            color: colHex,
            wireframe: true,
            transparent: true,
            opacity: 0.82,
            depthTest: false,
          });
          const boneViz = new THREE.Mesh(boneGeo, boneMat);
          boneViz.renderOrder = 20;
          boneViz.userData.isTechnicalBone = true;
          const dir = offset.clone().normalize();
          boneViz.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          bones[parentName].add(boneViz);
        }
      }
    }
  }

  let currentWeightBone: BareboneBoneName | 'ALL' | null = null;
  let currentShowWeight = false;

  const setTechnicalOptions: BareboneSkinnedRig['setTechnicalOptions'] = (opts) => {
    const showOverlay = Boolean(
      opts.showSkeleton || opts.showJointPoints || opts.showBoneConnections || opts.showTopology || opts.showWeightPaint
    );
    technicalOverlay.visible = showOverlay;

    if (opts.showTopology !== undefined) {
      wireframeOverlay.visible = opts.showTopology;
    }

    const showJoints = opts.showJointPoints ?? opts.showSkeleton ?? true;
    const showConns = opts.showBoneConnections ?? opts.showSkeleton ?? true;

    for (const [bName, jMesh] of jointSpheres.entries()) {
      jMesh.visible = showJoints;
      const mat = jMesh.material as THREE.MeshBasicMaterial;
      const isSelected = opts.selectedJoint === bName;
      jMesh.scale.setScalar(isSelected ? 1.85 : 1.0);
      mat.color.setHex(isSelected ? 0xfbbf24 : getBoneColorHex(bName));
    }

    for (const bName of BAREBONE_BONE_NAMES) {
      for (const ch of bones[bName].children) {
        if (ch.userData.isTechnicalBone) {
          ch.visible = showConns;
        }
      }
    }

    if (opts.showWeightPaint !== undefined || opts.weightBone !== undefined) {
      const nextShowWeight = opts.showWeightPaint ?? currentShowWeight;
      const nextWeightBone = opts.weightBone ?? currentWeightBone ?? 'ALL';
      if (nextShowWeight !== currentShowWeight || nextWeightBone !== currentWeightBone) {
        currentShowWeight = nextShowWeight;
        currentWeightBone = nextWeightBone;
        if (nextShowWeight) {
          const heatColors = computeWeightPaintColors(meshData, nextWeightBone);
          const attr = geo.getAttribute('color') as THREE.BufferAttribute;
          (attr.array as Float32Array).set(heatColors);
          attr.needsUpdate = true;
          baseMaterial.vertexColors = true;
          baseMaterial.color.setHex(0xffffff);
          baseMaterial.roughness = 0.85;
          baseMaterial.needsUpdate = true;
        } else {
          baseMaterial.vertexColors = false;
          baseMaterial.color.setHex(options?.materialColor ?? 0x9fa6b0);
          baseMaterial.roughness = options?.roughness ?? 0.78;
          baseMaterial.needsUpdate = true;
        }
      }
    }
  };

  return {
    gender,
    meshData,
    root,
    skinnedMesh,
    skeleton,
    bones,
    baseBonePositions,
    baseMaterial,
    technicalOverlay,
    skeletonBonesGroup,
    jointPointsGroup,
    wireframeOverlay,
    jointSpheres,
    setTechnicalOptions,
  };
}

// ============================================================================
// UNIFIED BONE POSE SOLVER & KEYFRAME CLIP GENERATOR (ALL 13 ANIMATIONS + T-POSE)
// ============================================================================
interface PoseTarget {
  hipsPosY: number;
  hipsPosZ: number;
  hipsRot: [number, number, number];
  spineRot: [number, number, number];
  spine01Rot: [number, number, number];
  spine02Rot: [number, number, number];
  neckRot: [number, number, number];
  headRot: [number, number, number];
  lShoulderRot: [number, number, number];
  lUpperArmRot: [number, number, number];
  lForearmRot: [number, number, number];
  lHandRot: [number, number, number];
  lFingersRot: [number, number, number];
  rShoulderRot: [number, number, number];
  rUpperArmRot: [number, number, number];
  rForearmRot: [number, number, number];
  rHandRot: [number, number, number];
  rFingersRot: [number, number, number];
  lThighRot: [number, number, number];
  lKneeRot: [number, number, number];
  lCalfRot: [number, number, number];
  lAnkleRot: [number, number, number];
  lFootRot: [number, number, number];
  lToesRot: [number, number, number];
  rThighRot: [number, number, number];
  rKneeRot: [number, number, number];
  rCalfRot: [number, number, number];
  rAnkleRot: [number, number, number];
  rFootRot: [number, number, number];
  rToesRot: [number, number, number];
}

export function evaluateBarebonePoseAtTime(
  state: BareboneAnimationState,
  gender: BareboneGender,
  time: number,
  options?: {
    aiming?: boolean;
    reloadProgress?: number;
    equipProgress?: number;
    distancePhase?: number;
    hasWeapon?: boolean;
  }
): PoseTarget {
  const p = getBareboneProportions(gender);
  const baseHipsY = p.hipY;

  const target: PoseTarget = {
    hipsPosY: baseHipsY,
    hipsPosZ: 0,
    hipsRot: [0, 0, 0],
    spineRot: [0, 0, 0],
    spine01Rot: [0, 0, 0],
    spine02Rot: [0, 0, 0],
    neckRot: [0, 0, 0],
    headRot: [0, 0, 0],
    lShoulderRot: [0, 0, 0],
    lUpperArmRot: [0, 0, 0],
    lForearmRot: [0, 0, 0],
    lHandRot: [0, 0, 0],
    lFingersRot: [0, 0, 0],
    rShoulderRot: [0, 0, 0],
    rUpperArmRot: [0, 0, 0],
    rForearmRot: [0, 0, 0],
    rHandRot: [0, 0, 0],
    rFingersRot: [0, 0, 0],
    lThighRot: [0, 0, 0],
    lKneeRot: [0, 0, 0],
    lCalfRot: [0, 0, 0],
    lAnkleRot: [0, 0, 0],
    lFootRot: [0, 0, 0],
    lToesRot: [0, 0, 0],
    rThighRot: [0, 0, 0],
    rKneeRot: [0, 0, 0],
    rCalfRot: [0, 0, 0],
    rAnkleRot: [0, 0, 0],
    rFootRot: [0, 0, 0],
    rToesRot: [0, 0, 0],
  };

  if (state === 'tpose') {
    return target;
  }

  // Natural relaxed arms-down baseline relative to ~38 deg T-pose:
  // Note: Right arm is on -X so positive Z rotates arm DOWN toward torso,
  // Left arm is on +X so negative Z rotates arm DOWN toward torso!
  const relaxArmZ = 0.52;
  const setRelaxedArms = (rxL = -0.06, fxL = -0.18, rxR = -0.06, fxR = -0.18) => {
    target.lUpperArmRot = [rxL, 0, -relaxArmZ];
    target.lForearmRot = [fxL, 0.08, 0];
    target.lFingersRot = [-0.22, 0, 0];
    target.rUpperArmRot = [rxR, 0, relaxArmZ];
    target.rForearmRot = [fxR, -0.08, 0];
    target.rFingersRot = [-0.22, 0, 0];
  };

  const t = time;
  const phase = options?.distancePhase ?? t * 6.5;

  switch (state) {
    case 'idle': {
      const breath = Math.sin(t * 2.2);
      target.hipsPosY = baseHipsY - 0.008 + breath * 0.006;
      target.hipsRot = [0, 0.04, 0];
      target.spineRot = [0.02 + breath * 0.015, -0.02, 0];
      target.spine02Rot = [0.02 + breath * 0.02, 0, 0];
      target.headRot = [breath * 0.018, Math.sin(t * 0.9) * 0.1, 0];
      if (options?.hasWeapon) {
        target.lUpperArmRot = [-0.26, 0.14, -0.44];
        target.lForearmRot = [-0.52, 0.15, 0];
        target.rUpperArmRot = [-0.36 + breath * 0.02, -0.12, 0.44];
        target.rForearmRot = [-0.72, -0.1, 0];
        target.rFingersRot = [-0.65, 0, 0];
      } else {
        setRelaxedArms(-0.04 + breath * 0.02, -0.16, -0.04 - breath * 0.02, -0.16);
      }
      target.lThighRot = [-0.03, 0, -0.02];
      target.lKneeRot = [0.06, 0, 0];
      target.lAnkleRot = [-0.03, 0, 0];
      target.rThighRot = [0.03, 0, 0.02];
      target.rKneeRot = [0.04, 0, 0];
      target.rAnkleRot = [-0.06, 0, 0];
      break;
    }

    case 'walking':
    case 'running':
    case 'sprinting': {
      const isSprint = state === 'sprinting';
      const isRun = state === 'running' || isSprint;
      const spdFreq = isSprint ? 11.2 : isRun ? 8.8 : 5.9;
      const pPhase = options?.distancePhase ?? t * spdFreq;
      const s = Math.sin(pPhase);
      const c = Math.cos(pPhase);

      const thighAmp = isSprint ? 0.92 : isRun ? 0.76 : 0.44;
      const kneeAmp = isSprint ? 1.18 : isRun ? 0.95 : 0.56;
      const lean = isSprint ? 0.24 : isRun ? 0.15 : 0.05;

      // Grounded vertical bounce without sinking below floor
      target.hipsPosY = baseHipsY - (isRun ? 0.045 : 0.015) + Math.abs(c) * (isSprint ? 0.052 : isRun ? 0.04 : 0.018);
      target.hipsRot = [lean * 0.22, s * (isRun ? 0.12 : 0.06), c * 0.03];
      target.spineRot = [lean * 0.45, -s * (isRun ? 0.12 : 0.05), 0];
      target.spine01Rot = [lean * 0.3, -s * 0.08, 0];
      target.spine02Rot = [lean * 0.25, -s * 0.06, 0];
      target.headRot = [-lean * 0.65, 0, 0];

      // Note: Thigh +X rotates leg BACKWARD, -X rotates leg FORWARD!
      // Knee +X flexes shin BACKWARD!
      target.lThighRot = [-s * thighAmp, 0, 0];
      target.rThighRot = [s * thighAmp, 0, 0];
      target.lKneeRot = [Math.max(0.06, -c * kneeAmp + (isRun ? 0.28 : 0.16)), 0, 0];
      target.rKneeRot = [Math.max(0.06, c * kneeAmp + (isRun ? 0.28 : 0.16)), 0, 0];
      target.lAnkleRot = [s * 0.22 - 0.08, 0, 0];
      target.rAnkleRot = [-s * 0.22 - 0.08, 0, 0];
      target.lToesRot = [Math.max(0, s * 0.35), 0, 0];
      target.rToesRot = [Math.max(0, -s * 0.35), 0, 0];

      if (options?.hasWeapon && !isSprint) {
        target.lUpperArmRot = [-0.52 + s * 0.12, 0.25, -0.46];
        target.lForearmRot = [-0.82, 0.15, 0];
        target.rUpperArmRot = [-0.56 - s * 0.1, -0.15, 0.45];
        target.rForearmRot = [-0.88, -0.1, 0];
        target.rFingersRot = [-0.75, 0, 0];
      } else {
        const armSwing = isSprint ? 0.85 : isRun ? 0.68 : 0.42;
        const elbowBend = isSprint ? -1.25 : isRun ? -0.95 : -0.35;
        target.lUpperArmRot = [s * armSwing - 0.08, 0, -relaxArmZ];
        target.lForearmRot = [elbowBend - Math.max(0, -s) * 0.25, 0.1, 0];
        target.rUpperArmRot = [-s * armSwing - 0.08, 0, relaxArmZ];
        target.rForearmRot = [elbowBend - Math.max(0, s) * 0.25, -0.1, 0];
        target.lFingersRot = [-0.35, 0, 0];
        target.rFingersRot = [-0.35, 0, 0];
      }
      break;
    }

    case 'jumping': {
      const k = clamp01(t / 0.9);
      const tuck = Math.sin(Math.min(1, k * 1.2) * Math.PI);
      target.hipsPosY = baseHipsY + tuck * 0.34;
      target.spineRot = [0.08, 0, 0];
      target.spine02Rot = [0.06, 0, 0];
      target.lThighRot = [-0.58 * tuck - 0.15, 0, -0.05];
      target.lKneeRot = [1.05 * tuck + 0.2, 0, 0];
      target.lAnkleRot = [0.25, 0, 0];
      target.rThighRot = [0.22 * tuck - 0.1, 0, 0.05];
      target.rKneeRot = [0.55 * tuck + 0.15, 0, 0];
      target.rAnkleRot = [0.22, 0, 0];
      target.lUpperArmRot = [-0.45, 0, -0.22];
      target.lForearmRot = [-0.55, 0.1, 0];
      target.rUpperArmRot = [-0.55, 0, 0.22];
      target.rForearmRot = [-0.62, -0.1, 0];
      break;
    }

    case 'landing': {
      const k = clamp01(t / 0.65);
      const impact = Math.sin(k * Math.PI);
      target.hipsPosY = baseHipsY - impact * 0.28;
      target.spineRot = [0.26 * impact, 0, 0];
      target.spine01Rot = [0.16 * impact, 0, 0];
      target.headRot = [-0.22 * impact, 0, 0];
      target.lThighRot = [-0.72 * impact, 0, -0.06];
      target.lKneeRot = [1.35 * impact, 0, 0];
      target.lAnkleRot = [-0.55 * impact, 0, 0];
      target.rThighRot = [-0.68 * impact, 0, 0.06];
      target.rKneeRot = [1.28 * impact, 0, 0];
      target.rAnkleRot = [-0.52 * impact, 0, 0];
      target.lUpperArmRot = [0.18 * impact, 0, -0.28];
      target.lForearmRot = [-0.55, 0, 0];
      target.rUpperArmRot = [0.18 * impact, 0, 0.28];
      target.rForearmRot = [-0.55, 0, 0];
      break;
    }

    case 'crouching': {
      const move = options?.distancePhase ? Math.sin(phase) * 0.18 : 0;
      target.hipsPosY = baseHipsY - 0.36;
      target.spineRot = [0.18, 0, 0];
      target.spine01Rot = [0.12, 0, 0];
      target.spine02Rot = [0.08, 0, 0];
      target.headRot = [-0.26, 0, 0];

      // Deep bend keeping feet grounded
      target.lThighRot = [-1.05 + move, 0, -0.08];
      target.lKneeRot = [1.72, 0, 0];
      target.lAnkleRot = [-0.66, 0, 0];
      target.rThighRot = [-0.72 - move, 0, 0.08];
      target.rKneeRot = [1.38, 0, 0];
      target.rAnkleRot = [-0.64, 0, 0];
      target.rToesRot = [0.35, 0, 0];

      target.lUpperArmRot = [-0.62, 0.28, -0.4];
      target.lForearmRot = [-0.85, 0.15, 0];
      target.rUpperArmRot = [-0.72, -0.18, 0.4];
      target.rForearmRot = [-0.92, -0.12, 0];
      break;
    }

    case 'prone': {
      const crawl = options?.distancePhase ? Math.sin(phase * 0.55) : Math.sin(t * 1.4) * 0.15;
      target.hipsPosY = 0.14;
      target.hipsRot = [Math.PI * 0.47, 0, 0];
      target.spineRot = [-0.14, crawl * 0.08, 0];
      target.spine02Rot = [-0.18, 0, 0];
      target.neckRot = [-0.36, 0, 0];
      target.headRot = [-0.52, 0, 0];
      target.lThighRot = [0.08 + crawl * 0.12, 0, -0.06];
      target.lKneeRot = [0.22, 0, 0];
      target.lAnkleRot = [0.55, 0, 0];
      target.rThighRot = [0.08 - crawl * 0.12, 0, 0.06];
      target.rKneeRot = [0.22, 0, 0];
      target.rAnkleRot = [0.55, 0, 0];
      target.lUpperArmRot = [-1.18 - crawl * 0.18, 0.25, -0.35];
      target.lForearmRot = [-0.88, 0.15, 0];
      target.rUpperArmRot = [-1.18 + crawl * 0.18, -0.25, 0.35];
      target.rForearmRot = [-0.88, -0.15, 0];
      break;
    }

    case 'aiming':
    case 'weapon_holding': {
      const isAim = state === 'aiming';
      const sway = Math.sin(t * 2.0) * 0.018;
      target.hipsPosY = baseHipsY - (isAim ? 0.035 : 0.015);
      target.hipsRot = [0.02, -0.18, 0];
      target.spineRot = [0.06, 0.1, 0];
      target.spine02Rot = [0.05 + sway, 0.12, 0];
      target.headRot = [-0.06, -0.05, 0];

      target.lThighRot = [-0.14, 0, -0.05];
      target.lKneeRot = [0.24, 0, 0];
      target.lAnkleRot = [-0.1, 0, 0];
      target.rThighRot = [0.08, 0, 0.05];
      target.rKneeRot = [0.16, 0, 0];
      target.rAnkleRot = [-0.22, 0, 0];

      // Two-handed rifle/carbine hold across chest
      target.rShoulderRot = [0, 0.12, 0];
      target.rUpperArmRot = [isAim ? -0.92 : -0.58, -0.24, 0.42];
      target.rForearmRot = [isAim ? -1.02 : -0.82, -0.18, 0];
      target.rFingersRot = [-0.85, 0, 0];

      target.lShoulderRot = [0, -0.18, 0];
      target.lUpperArmRot = [isAim ? -0.86 : -0.52, 0.42, -0.38];
      target.lForearmRot = [isAim ? -0.98 : -0.78, 0.25, 0];
      target.lFingersRot = [-0.85, 0, 0];
      break;
    }

    case 'shooting': {
      const recoilCycle = Math.pow(Math.max(0, Math.sin(t * 13.0)), 2);
      target.hipsPosY = baseHipsY - 0.038;
      target.hipsRot = [0.03, -0.2, 0];
      target.spineRot = [0.06 - recoilCycle * 0.05, 0.1, 0];
      target.spine02Rot = [0.04 - recoilCycle * 0.08, 0.12, 0];
      target.headRot = [-0.05 - recoilCycle * 0.04, -0.04, 0];

      target.lThighRot = [-0.16, 0, -0.05];
      target.lKneeRot = [0.28, 0, 0];
      target.lAnkleRot = [-0.12, 0, 0];
      target.rThighRot = [0.1, 0, 0.05];
      target.rKneeRot = [0.18, 0, 0];
      target.rAnkleRot = [-0.26, 0, 0];

      target.rUpperArmRot = [-0.94 - recoilCycle * 0.14, -0.22, 0.42];
      target.rForearmRot = [-1.02 + recoilCycle * 0.08, -0.18, 0];
      target.rFingersRot = [-0.95, 0, 0];
      target.lUpperArmRot = [-0.88 - recoilCycle * 0.12, 0.42, -0.38];
      target.lForearmRot = [-0.98 + recoilCycle * 0.08, 0.24, 0];
      target.lFingersRot = [-0.9, 0, 0];
      break;
    }

    case 'reloading': {
      const rp = options?.reloadProgress ?? ((t % 1.8) / 1.8);
      const tilt = Math.sin(Math.min(1, rp / 0.85) * Math.PI);
      target.hipsPosY = baseHipsY - 0.025;
      target.hipsRot = [0.02, -0.14, 0];
      target.spineRot = [0.06, 0.1, 0];
      target.spine02Rot = [0.08, 0.08 + tilt * 0.08, 0];
      target.headRot = [0.12 * tilt, -0.08, 0];

      target.rUpperArmRot = [-0.68, -0.22, 0.36];
      target.rForearmRot = [-0.92, -0.15, 0];
      target.rHandRot = [0, 0, tilt * 0.42];
      target.rFingersRot = [-0.8, 0, 0];

      if (rp < 0.7) {
        const reach = Math.sin((rp / 0.7) * Math.PI);
        target.lUpperArmRot = [-0.36 - reach * 0.42, 0.32, -0.4];
        target.lForearmRot = [-0.72 - reach * 0.56, 0.18, 0];
      } else {
        const rack = Math.sin(((rp - 0.7) / 0.3) * Math.PI);
        target.lUpperArmRot = [-0.82, 0.44, -0.36];
        target.lForearmRot = [-1.14 - rack * 0.28, 0.2, 0];
      }
      target.lFingersRot = [-0.75, 0, 0];
      break;
    }

    case 'death': {
      const k = smoothstep(0, 1, clamp01(t / 1.05));
      target.hipsPosY = THREE.MathUtils.lerp(baseHipsY, 0.14, k);
      target.hipsPosZ = -k * 0.25;
      target.hipsRot = [-k * 1.48, 0, k * 0.14]; // Fall backward onto ground
      target.spineRot = [-k * 0.12, 0, 0];
      target.spine02Rot = [-k * 0.08, 0, 0];
      target.headRot = [k * 0.22, k * 0.28, 0];
      target.lThighRot = [-k * 0.12, 0, -k * 0.16];
      target.lKneeRot = [k * 0.35, 0, 0];
      target.rThighRot = [-k * 0.05, 0, k * 0.14];
      target.rKneeRot = [k * 0.22, 0, 0];
      target.lUpperArmRot = [-k * 0.15, 0, -0.25 - k * 0.22];
      target.lForearmRot = [-0.25 - k * 0.2, 0, 0];
      target.rUpperArmRot = [-k * 0.1, 0, 0.22 + k * 0.24];
      target.rForearmRot = [-0.22 - k * 0.18, 0, 0];
      break;
    }
  }

  // Overlay aiming / reload / equip when composed in real-time combat
  if (options?.aiming && state !== 'prone' && state !== 'death') {
    target.rUpperArmRot = [-0.94, -0.22, 0.42];
    target.rForearmRot = [-1.02, -0.18, 0];
    target.lUpperArmRot = [-0.86, 0.42, -0.38];
    target.lForearmRot = [-0.98, 0.25, 0];
  }
  if ((options?.equipProgress ?? 1) < 1) {
    const draw = Math.sin((options?.equipProgress ?? 1) * Math.PI);
    target.rUpperArmRot[0] += draw * 0.45;
    target.rForearmRot[0] += draw * 0.35;
  }
  if ((options?.reloadProgress ?? 0) > 0 && (options?.reloadProgress ?? 0) < 1 && state !== 'reloading') {
    const rp = options!.reloadProgress!;
    const reach = Math.sin(Math.min(1, rp / 0.72) * Math.PI);
    target.lUpperArmRot = [-0.36 - reach * 0.42, 0.32, -0.4];
    target.lForearmRot = [-0.72 - reach * 0.56, 0.18, 0];
  }

  return target;
}

function dampBoneRot(
  bone: THREE.Bone,
  rot: [number, number, number],
  lambda: number,
  dt: number
) {
  bone.rotation.x = THREE.MathUtils.damp(bone.rotation.x, rot[0], lambda, dt);
  bone.rotation.y = THREE.MathUtils.damp(bone.rotation.y, rot[1], lambda, dt);
  bone.rotation.z = THREE.MathUtils.damp(bone.rotation.z, rot[2], lambda, dt);
}

export function updateBareboneSkeletonPose(
  rig: BareboneSkinnedRig,
  params: {
    state: BareboneAnimationState;
    time: number;
    dt?: number;
    distancePhase?: number;
    aiming?: boolean;
    equipProgress?: number;
    reloadProgress?: number;
    hasWeapon?: boolean;
    immediate?: boolean;
  }
) {
  const dt = Math.min(params.dt ?? 0.016, 0.05);
  const lambda = params.immediate ? 1000 : 16;
  const pose = evaluateBarebonePoseAtTime(params.state, rig.gender, params.time, {
    aiming: params.aiming,
    reloadProgress: params.reloadProgress,
    equipProgress: params.equipProgress,
    distancePhase: params.distancePhase,
    hasWeapon: params.hasWeapon,
  });

  const { bones, baseBonePositions } = rig;
  if (params.immediate) {
    bones.Hips.position.y = pose.hipsPosY;
    bones.Hips.position.z = baseBonePositions.Hips.z + pose.hipsPosZ;
  } else {
    bones.Hips.position.y = THREE.MathUtils.damp(bones.Hips.position.y, pose.hipsPosY, lambda, dt);
    bones.Hips.position.z = THREE.MathUtils.damp(
      bones.Hips.position.z,
      baseBonePositions.Hips.z + pose.hipsPosZ,
      lambda,
      dt
    );
  }

  dampBoneRot(bones.Hips, pose.hipsRot, lambda, dt);
  dampBoneRot(bones.Spine, pose.spineRot, lambda, dt);
  dampBoneRot(bones.Spine_01, pose.spine01Rot, lambda, dt);
  dampBoneRot(bones.Spine_02, pose.spine02Rot, lambda, dt);
  dampBoneRot(bones.Neck, pose.neckRot, lambda, dt);
  dampBoneRot(bones.Head, pose.headRot, lambda, dt);

  dampBoneRot(bones.Left_Shoulder, pose.lShoulderRot, lambda, dt);
  dampBoneRot(bones.Left_UpperArm, pose.lUpperArmRot, lambda, dt);
  dampBoneRot(bones.Left_Forearm, pose.lForearmRot, lambda, dt);
  dampBoneRot(bones.Left_Hand, pose.lHandRot, lambda, dt);
  dampBoneRot(bones.Left_Fingers, pose.lFingersRot, lambda, dt);

  dampBoneRot(bones.Right_Shoulder, pose.rShoulderRot, lambda, dt);
  dampBoneRot(bones.Right_UpperArm, pose.rUpperArmRot, lambda, dt);
  dampBoneRot(bones.Right_Forearm, pose.rForearmRot, lambda, dt);
  dampBoneRot(bones.Right_Hand, pose.rHandRot, lambda, dt);
  dampBoneRot(bones.Right_Fingers, pose.rFingersRot, lambda, dt);

  dampBoneRot(bones.Left_Thigh, pose.lThighRot, lambda, dt);
  dampBoneRot(bones.Left_Knee, pose.lKneeRot, lambda, dt);
  dampBoneRot(bones.Left_Calf, pose.lCalfRot, lambda, dt);
  dampBoneRot(bones.Left_Ankle, pose.lAnkleRot, lambda, dt);
  dampBoneRot(bones.Left_Foot, pose.lFootRot, lambda, dt);
  dampBoneRot(bones.Left_Toes, pose.lToesRot, lambda, dt);

  dampBoneRot(bones.Right_Thigh, pose.rThighRot, lambda, dt);
  dampBoneRot(bones.Right_Knee, pose.rKneeRot, lambda, dt);
  dampBoneRot(bones.Right_Calf, pose.rCalfRot, lambda, dt);
  dampBoneRot(bones.Right_Ankle, pose.rAnkleRot, lambda, dt);
  dampBoneRot(bones.Right_Foot, pose.rFootRot, lambda, dt);
  dampBoneRot(bones.Right_Toes, pose.rToesRot, lambda, dt);
}

// ============================================================================
// REAL THREE.ANIMATIONCLIP BUILDER + BINARY GLB EXPORTER
// ============================================================================
const ROTATED_BONE_KEYS: [BareboneBoneName, keyof PoseTarget][] = [
  ['Hips', 'hipsRot'],
  ['Spine', 'spineRot'],
  ['Spine_01', 'spine01Rot'],
  ['Spine_02', 'spine02Rot'],
  ['Neck', 'neckRot'],
  ['Head', 'headRot'],
  ['Left_Shoulder', 'lShoulderRot'],
  ['Left_UpperArm', 'lUpperArmRot'],
  ['Left_Forearm', 'lForearmRot'],
  ['Left_Hand', 'lHandRot'],
  ['Left_Fingers', 'lFingersRot'],
  ['Right_Shoulder', 'rShoulderRot'],
  ['Right_UpperArm', 'rUpperArmRot'],
  ['Right_Forearm', 'rForearmRot'],
  ['Right_Hand', 'rHandRot'],
  ['Right_Fingers', 'rFingersRot'],
  ['Left_Thigh', 'lThighRot'],
  ['Left_Knee', 'lKneeRot'],
  ['Left_Calf', 'lCalfRot'],
  ['Left_Ankle', 'lAnkleRot'],
  ['Left_Foot', 'lFootRot'],
  ['Left_Toes', 'lToesRot'],
  ['Right_Thigh', 'rThighRot'],
  ['Right_Knee', 'rKneeRot'],
  ['Right_Calf', 'rCalfRot'],
  ['Right_Ankle', 'rAnkleRot'],
  ['Right_Foot', 'rFootRot'],
  ['Right_Toes', 'rToesRot'],
];

export function createBareboneAnimationClips(gender: BareboneGender): THREE.AnimationClip[] {
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();

  return BAREBONE_ANIMATION_META.map((meta) => {
    const sampleCount = meta.id === 'tpose' ? 2 : 16;
    const times: number[] = [];
    const hipsPosValues: number[] = [];
    const boneQuatValues: Record<string, number[]> = {};
    for (const [bName] of ROTATED_BONE_KEYS) {
      boneQuatValues[bName] = [];
    }

    for (let s = 0; s < sampleCount; s++) {
      const frac = s / (sampleCount - 1);
      const t = frac * meta.durationSec;
      times.push(t);
      const pose = evaluateBarebonePoseAtTime(meta.id, gender, t, {
        hasWeapon: meta.id === 'aiming' || meta.id === 'shooting' || meta.id === 'reloading' || meta.id === 'weapon_holding',
        reloadProgress: meta.id === 'reloading' ? frac : 0,
      });

      hipsPosValues.push(0, pose.hipsPosY, pose.hipsPosZ);
      for (const [bName, field] of ROTATED_BONE_KEYS) {
        const rot = pose[field] as [number, number, number];
        euler.set(rot[0], rot[1], rot[2], 'XYZ');
        quat.setFromEuler(euler);
        boneQuatValues[bName].push(quat.x, quat.y, quat.z, quat.w);
      }
    }

    const tracks: THREE.KeyframeTrack[] = [
      new THREE.VectorKeyframeTrack('Hips.position', times, hipsPosValues),
    ];
    for (const [bName] of ROTATED_BONE_KEYS) {
      tracks.push(new THREE.QuaternionKeyframeTrack(`${bName}.quaternion`, times, boneQuatValues[bName]));
    }
    return new THREE.AnimationClip(meta.id, meta.durationSec, tracks);
  });
}

export async function exportBareboneToGLBBuffer(gender: BareboneGender): Promise<ArrayBuffer> {
  const rig = createBareboneSkinnedRig(gender, { enableTechnicalOverlay: false });
  updateBareboneSkeletonPose(rig, { state: 'tpose', time: 0, immediate: true });
  rig.root.updateMatrixWorld(true);
  const clips = createBareboneAnimationClips(gender);

  const exporter = new GLTFExporter();
  const result = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      rig.root,
      (res) => {
        if (res instanceof ArrayBuffer) {
          resolve(res);
        } else {
          const jsonStr = JSON.stringify(res);
          const bytes = new TextEncoder().encode(jsonStr);
          resolve(bytes.buffer);
        }
      },
      (err) => reject(err),
      { binary: true, animations: clips, onlyVisible: true }
    );
  });

  rig.skinnedMesh.geometry.dispose();
  rig.baseMaterial.dispose();
  rig.wireframeOverlay.geometry.dispose();
  (rig.wireframeOverlay.material as THREE.Material).dispose();
  return result;
}

export async function downloadBareboneGLB(gender: BareboneGender): Promise<void> {
  const buffer = await exportBareboneToGLBBuffer(gender);
  const blob = new Blob([buffer], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `last_survivor_${gender}_barebone.glb`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
