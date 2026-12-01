export type SkyWeatherPreset =
  | 'Clear Sky'
  | 'Cloudy Sky'
  | 'Overcast Sky'
  | 'Sunset'
  | 'Night Sky';

export type CubeFaceId = 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz';

export interface SkyMoodPalette {
  preset: SkyWeatherPreset;
  zenithColor: [number, number, number];
  midSkyColor: [number, number, number];
  horizonColor: [number, number, number];
  nadirColor: [number, number, number];
  seaHorizonColor: [number, number, number];
  sunColor: [number, number, number];
  cloudLitColor: [number, number, number];
  cloudShadowColor: [number, number, number];
  cloudCoverage: number; // 0..1
  cloudSoftness: number;
  crepuscularStrength: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  starIntensity: number;
  defaultSunDir: [number, number, number];
}

export const SKY_PRESET_LIST: SkyWeatherPreset[] = [
  'Clear Sky',
  'Cloudy Sky',
  'Overcast Sky',
  'Sunset',
  'Night Sky',
];

function normalizeVec3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

export function getSkyMoodPalette(preset: SkyWeatherPreset): SkyMoodPalette {
  switch (preset) {
    case 'Cloudy Sky':
      return {
        preset,
        zenithColor: [0.16, 0.44, 0.78],
        midSkyColor: [0.39, 0.64, 0.87],
        horizonColor: [0.85, 0.84, 0.78],
        nadirColor: [0.16, 0.25, 0.36],
        seaHorizonColor: [0.38, 0.51, 0.61],
        sunColor: [1.0, 0.91, 0.72],
        cloudLitColor: [1.0, 0.97, 0.91],
        cloudShadowColor: [0.31, 0.38, 0.49],
        cloudCoverage: 0.62,
        cloudSoftness: 0.24,
        crepuscularStrength: 0.46,
        sunIntensity: 1.78,
        hemiSkyHex: 0xa5cbf0,
        hemiGroundHex: 0x3b3d38,
        hemiIntensity: 0.78,
        starIntensity: 0,
        defaultSunDir: normalizeVec3(0.32, 0.28, 0.9),
      };
    case 'Overcast Sky':
      return {
        preset,
        zenithColor: [0.35, 0.44, 0.55],
        midSkyColor: [0.51, 0.58, 0.66],
        horizonColor: [0.69, 0.73, 0.77],
        nadirColor: [0.22, 0.27, 0.33],
        seaHorizonColor: [0.43, 0.49, 0.55],
        sunColor: [0.92, 0.94, 0.97],
        cloudLitColor: [0.84, 0.87, 0.91],
        cloudShadowColor: [0.38, 0.43, 0.5],
        cloudCoverage: 0.82,
        cloudSoftness: 0.34,
        crepuscularStrength: 0.14,
        sunIntensity: 1.25,
        hemiSkyHex: 0x9aa8b8,
        hemiGroundHex: 0x35393e,
        hemiIntensity: 0.85,
        starIntensity: 0,
        defaultSunDir: normalizeVec3(0.25, 0.52, 0.82),
      };
    case 'Sunset':
      return {
        preset,
        zenithColor: [0.15, 0.24, 0.48],
        midSkyColor: [0.55, 0.44, 0.56],
        horizonColor: [0.97, 0.64, 0.37],
        nadirColor: [0.16, 0.14, 0.24],
        seaHorizonColor: [0.66, 0.44, 0.38],
        sunColor: [1.0, 0.68, 0.34],
        cloudLitColor: [1.0, 0.79, 0.54],
        cloudShadowColor: [0.32, 0.28, 0.42],
        cloudCoverage: 0.52,
        cloudSoftness: 0.25,
        crepuscularStrength: 0.58,
        sunIntensity: 1.5,
        hemiSkyHex: 0xf4a261,
        hemiGroundHex: 0x2b2130,
        hemiIntensity: 0.68,
        starIntensity: 0.14,
        defaultSunDir: normalizeVec3(0.42, 0.14, 0.89),
      };
    case 'Night Sky':
      return {
        preset,
        zenithColor: [0.02, 0.04, 0.11],
        midSkyColor: [0.05, 0.09, 0.2],
        horizonColor: [0.12, 0.19, 0.34],
        nadirColor: [0.03, 0.05, 0.11],
        seaHorizonColor: [0.08, 0.14, 0.25],
        sunColor: [0.78, 0.86, 1.0],
        cloudLitColor: [0.3, 0.38, 0.56],
        cloudShadowColor: [0.07, 0.1, 0.19],
        cloudCoverage: 0.38,
        cloudSoftness: 0.28,
        crepuscularStrength: 0.18,
        sunIntensity: 0.92,
        hemiSkyHex: 0x6488c4,
        hemiGroundHex: 0x111726,
        hemiIntensity: 0.55,
        starIntensity: 1.0,
        defaultSunDir: normalizeVec3(-0.35, 0.44, 0.83),
      };
    case 'Clear Sky':
    default:
      return {
        preset: 'Clear Sky',
        zenithColor: [0.13, 0.43, 0.84],
        midSkyColor: [0.34, 0.65, 0.92],
        horizonColor: [0.76, 0.88, 0.96],
        nadirColor: [0.14, 0.26, 0.42],
        seaHorizonColor: [0.42, 0.62, 0.77],
        sunColor: [1.0, 0.95, 0.82],
        cloudLitColor: [1.0, 0.99, 0.97],
        cloudShadowColor: [0.47, 0.58, 0.72],
        cloudCoverage: 0.42,
        cloudSoftness: 0.22,
        crepuscularStrength: 0.34,
        sunIntensity: 1.92,
        hemiSkyHex: 0x93c5fd,
        hemiGroundHex: 0x3b3830,
        hemiIntensity: 0.76,
        starIntensity: 0,
        defaultSunDir: normalizeVec3(0.36, 0.48, 0.8),
      };
  }
}

/**
 * Maps pixel coordinates (x, y) on a square cubemap face [0..size-1]
 * to an exact 3D unit vector in WebGL / Three.js CubeTexture space
 * (flipY = false). All shared edges across adjacent faces yield
 * bit-identical 3D vectors, guaranteeing 100% seamless transitions.
 */
export function cubeFaceTexelToDir(
  face: CubeFaceId,
  px: number,
  py: number,
  size: number
): [number, number, number] {
  // Sample texel centers across [0..size-1]; edge endpoints align cleanly at +/- (1 - 1/size)
  // Using (px / (size - 1)) * 2 - 1 places edge texels directly on the shared cube edge!
  const denom = Math.max(1, size - 1);
  const u = (px / denom) * 2 - 1;
  const v = (py / denom) * 2 - 1;

  let dx = 0;
  let dy = 0;
  let dz = 0;
  switch (face) {
    case 'px': // +X (Right)
      dx = 1;
      dy = -v;
      dz = -u;
      break;
    case 'nx': // -X (Left)
      dx = -1;
      dy = -v;
      dz = u;
      break;
    case 'py': // +Y (Top)
      dx = u;
      dy = 1;
      dz = v;
      break;
    case 'ny': // -Y (Bottom)
      dx = u;
      dy = -1;
      dz = -v;
      break;
    case 'pz': // +Z (Front)
      dx = u;
      dy = -v;
      dz = 1;
      break;
    case 'nz': // -Z (Back)
      dx = -u;
      dy = -v;
      dz = -1;
      break;
  }
  return normalizeVec3(dx, dy, dz);
}

// Fast deterministic 3D value noise & FBM evaluated on unit sphere direction
function hash3(ix: number, iy: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1e-6));
  return t * t * (3 - 2 * t);
}

function noise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  return lerp(
    lerp(lerp(c000, c100, ux), lerp(c010, c110, ux), uy),
    lerp(lerp(c001, c101, ux), lerp(c011, c111, ux), uy),
    uz
  );
}

function fbm3(x: number, y: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x * freq, y * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = clamp01(t);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/**
 * Evaluates seamless 360° atmospheric sky, sunlit cumulonimbus & cirrus clouds,
 * crepuscular sunbeams, horizon haze, and matching sea/nadir reflection from
 * any 3D unit direction vector.
 */
export function evaluateSkyDirectionColor(
  dx: number,
  dy: number,
  dz: number,
  palette: SkyMoodPalette,
  sunDir: [number, number, number] = palette.defaultSunDir,
  cloudSeedOffset = 0,
  highDetail = true
): [number, number, number] {
  const octaves = highDetail ? 5 : 3;
  const sunDot = clamp01(dx * sunDir[0] + dy * sunDir[1] + dz * sunDir[2]);

  // 1. Base Sky & Horizon Gradient (continuous across dy = 0 so terrain & ocean blend seamlessly)
  let r: number;
  let g: number;
  let b: number;

  if (dy >= 0) {
    const lowMix = smoothstep(0.0, 0.34, dy);
    const highMix = smoothstep(0.24, 0.92, dy);
    const horizonBase = mixRgb(palette.horizonColor, palette.midSkyColor, lowMix);
    const skyBase = mixRgb(horizonBase, palette.zenithColor, highMix);
    r = skyBase[0];
    g = skyBase[1];
    b = skyBase[2];
  } else {
    const belowMix = smoothstep(0.0, 0.38, -dy);
    const deepMix = smoothstep(0.28, 0.95, -dy);
    const seaMix = mixRgb(palette.horizonColor, palette.seaHorizonColor, belowMix);
    const nadirMix = mixRgb(seaMix, palette.nadirColor, deepMix);
    r = nadirMix[0];
    g = nadirMix[1];
    b = nadirMix[2];
  }

  // 2. Solar Mie Scattering Halo & Horizon Glow (focused golden sunbeams without over-exposing cloud undersides)
  const halo = Math.pow(sunDot, 12.0) * 0.2 + Math.pow(sunDot, 72.0) * 0.28;
  const sunCore = smoothstep(0.9986, 0.9998, sunDot) * 0.72;
  const horizonGlow = Math.exp(-Math.abs(dy) * 8.5) * Math.pow(sunDot, 3.0) * 0.24;
  const warmMix = halo + horizonGlow;
  r += palette.sunColor[0] * warmMix + sunCore * palette.sunColor[0];
  g += palette.sunColor[1] * warmMix + sunCore * palette.sunColor[1];
  b += palette.sunColor[2] * warmMix + sunCore * palette.sunColor[2];

  // 3. Night Stars (purely spherical 3D cell hashing so zero edge seams)
  if (palette.starIntensity > 0.01 && dy > 0.02) {
    const sx = dx * 88;
    const sy = dy * 88;
    const sz = dz * 88;
    const cellVal = hash3(Math.floor(sx), Math.floor(sy), Math.floor(sz));
    if (cellVal > 0.992) {
      const starBright = ((cellVal - 0.992) / 0.008) * smoothstep(0.02, 0.25, dy) * palette.starIntensity;
      r += starBright * 0.92;
      g += starBright * 0.95;
      b += starBright * 1.05;
    }
  }

  // 4. Volumetric-Look 3D Cumulonimbus + Altocumulus + High Cirrus Clouds (Seamless Spherical Noise)
  const cloudBand = smoothstep(-0.03, 0.08, dy);
  if (cloudBand > 0.001 && palette.cloudCoverage > 0.02) {
    // Stretch slightly horizontally around the sky dome without introducing UV singularities
    const invHoriz = 1 / (0.38 + Math.abs(dy) * 1.35);
    const cx = dx * invHoriz * 2.2 + cloudSeedOffset;
    const cy = dy * 2.9;
    const cz = dz * invHoriz * 2.2 + cloudSeedOffset * 0.7;

    // Towering cumulonimbus anchor near mid-horizon + scattered cumulus bands
    const macroShape = fbm3(dx * 2.5 + cloudSeedOffset * 0.4, dy * 2.3 + 1.3, dz * 2.5, octaves);
    const billow = fbm3(cx * 1.45 + 4.1, cy * 1.75, cz * 1.45 - 2.7, octaves);
    const crispPuff = fbm3(dx * 7.2 - 3.2, dy * 6.8, dz * 7.2 + 5.4, Math.max(2, octaves - 1));

    // Cumulonimbus towering plume along front-horizon band (inspired by reference)
    const towerFocus = clamp01(dz * 0.65 + dx * 0.25 + 0.32) * smoothstep(0.02, 0.22, dy) * (1 - smoothstep(0.28, 0.68, dy));
    const baseField = macroShape * 0.54 + billow * 0.46 + towerFocus * 0.2 + (crispPuff - 0.5) * 0.24;

    const thresh = 1.0 - palette.cloudCoverage * 0.7;
    const density = smoothstep(thresh - palette.cloudSoftness * 0.9, thresh + palette.cloudSoftness * 0.7, baseField);

    // Light-facing normal offset along sun direction for realistic 3D self-shadowing & dark undersides
    const litSample = fbm3(
      dx * 2.5 + sunDir[0] * 0.16 + cloudSeedOffset * 0.4,
      dy * 2.3 + sunDir[1] * 0.16 + 1.3,
      dz * 2.5 + sunDir[2] * 0.16,
      Math.max(2, octaves - 1)
    );
    const thicknessShade = density * (1 - smoothstep(0.14, 0.42, dy)) * 0.34;
    const lightRelief = clamp01(0.46 + (macroShape - litSample) * 4.2 + sunDot * 0.26 + dy * 0.36 - thicknessShade);
    const edgeMask = smoothstep(0.08, 0.48, density) * (1 - smoothstep(0.55, 0.96, density));
    const silverLining = Math.pow(sunDot, 5.0) * (0.35 + edgeMask * 1.2) * 0.34;

    let cloudCol = mixRgb(palette.cloudShadowColor, palette.cloudLitColor, lightRelief);
    cloudCol = [
      cloudCol[0] + palette.sunColor[0] * silverLining,
      cloudCol[1] + palette.sunColor[1] * silverLining,
      cloudCol[2] + palette.sunColor[2] * silverLining,
    ];

    // High wispy cirrus wisps near zenith
    const cirrusMask = smoothstep(0.22, 0.75, dy);
    const cirrusNoise = fbm3(dx * 4.6 + 9.2, dy * 1.5, dz * 8.0 - 4.1, 3);
    const cirrus = smoothstep(0.56, 0.84, cirrusNoise) * cirrusMask * 0.34;

    // Crepuscular sunbeam shafts breaking outward around clouds toward horizon (smoothly attenuated inside solar disk)
    const beamAngle = Math.atan2(dx - sunDir[0], dy - sunDir[1] + 0.05);
    const beamPattern = 0.5 + 0.5 * Math.sin(beamAngle * 14 + macroShape * 4.0);
    const beamFalloff =
      Math.pow(sunDot, 3.6) *
      (1 - smoothstep(0.14, 0.62, dy)) *
      (1 - smoothstep(0.97, 0.996, sunDot));
    const crepuscular = beamPattern * beamFalloff * palette.crepuscularStrength * 0.25;

    const totalCloudAlpha = clamp01(density * cloudBand * (1 - smoothstep(0.84, 0.99, dy) * 0.28));
    r = lerp(r, cloudCol[0], totalCloudAlpha) + palette.cloudLitColor[0] * cirrus * (1 - totalCloudAlpha * 0.7) + palette.sunColor[0] * crepuscular;
    g = lerp(g, cloudCol[1], totalCloudAlpha) + palette.cloudLitColor[1] * cirrus * (1 - totalCloudAlpha * 0.7) + palette.sunColor[1] * crepuscular;
    b = lerp(b, cloudCol[2], totalCloudAlpha) + palette.cloudLitColor[2] * cirrus * (1 - totalCloudAlpha * 0.7) + palette.sunColor[2] * crepuscular;
  }

  // 5. Soft Sea/Cloud Reflection Below Horizon so Nadir (-Y) never looks like an empty black hole
  if (dy < -0.02) {
    const seaNoise = fbm3(dx * 4.0 + cloudSeedOffset * 0.3, -dy * 2.8, dz * 4.0, 3);
    const seaCloudEcho = smoothstep(0.4, 0.74, seaNoise) * smoothstep(0.02, 0.34, -dy) * 0.28;
    const sunSpec = Math.pow(clamp01(dx * sunDir[0] + dz * sunDir[2]), 12.0) * smoothstep(0.01, 0.24, -dy) * 0.16;
    r += palette.cloudShadowColor[0] * seaCloudEcho + palette.sunColor[0] * sunSpec;
    g += palette.cloudShadowColor[1] * seaCloudEcho + palette.sunColor[1] * sunSpec;
    b += palette.cloudShadowColor[2] * seaCloudEcho + palette.sunColor[2] * sunSpec;
  }

  // 6. Horizon Atmospheric Veil (smoothly fuses sky, clouds, and lower sea reflection)
  const horizonBlend = Math.exp(-Math.abs(dy) * 16.0) * 0.32;
  r = lerp(r, palette.horizonColor[0], horizonBlend);
  g = lerp(g, palette.horizonColor[1], horizonBlend);
  b = lerp(b, palette.horizonColor[2], horizonBlend);

  return [clamp01(r), clamp01(g), clamp01(b)];
}

export interface RenderedCubemapFaces {
  size: number;
  faces: Record<CubeFaceId, Uint8ClampedArray>;
}

/**
 * Generates all 6 square RGBA cubemap faces at exact 1:1 power-of-two size.
 */
export function generateSeamlessCubemapFaces(
  preset: SkyWeatherPreset,
  size: number,
  options?: {
    sunDir?: [number, number, number];
    cloudSeedOffset?: number;
    highDetail?: boolean;
  }
): RenderedCubemapFaces {
  const palette = getSkyMoodPalette(preset);
  const sunDir = options?.sunDir || palette.defaultSunDir;
  const seedOff = options?.cloudSeedOffset ?? 0;
  const highDetail = options?.highDetail ?? size >= 256;
  const faceIds: CubeFaceId[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];
  const faces = {} as Record<CubeFaceId, Uint8ClampedArray>;

  for (const fid of faceIds) {
    const buf = new Uint8ClampedArray(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const [dx, dy, dz] = cubeFaceTexelToDir(fid, x, y, size);
        const [r, g, b] = evaluateSkyDirectionColor(
          dx,
          dy,
          dz,
          palette,
          sunDir,
          seedOff,
          highDetail
        );
        const idx = (y * size + x) * 4;
        buf[idx] = Math.round(r * 255);
        buf[idx + 1] = Math.round(g * 255);
        buf[idx + 2] = Math.round(b * 255);
        buf[idx + 3] = 255;
      }
    }
    faces[fid] = buf;
  }

  return { size, faces };
}

/**
 * Packs 6 square cubemap faces into a standard 4x3 Horizontal Cross layout
 * (width = size * 4, height = size * 3):
 *   Row 0: [empty, Top(+Y), empty, empty]
 *   Row 1: [Left(-X), Front(+Z), Right(+X), Back(-Z)]
 *   Row 2: [empty, Bottom(-Y), empty, empty]
 */
export function buildCubemapCross4x3(
  rendered: RenderedCubemapFaces,
  fillBg: [number, number, number] = [24, 26, 30]
): { width: number; height: number; rgba: Uint8ClampedArray } {
  const s = rendered.size;
  const width = s * 4;
  const height = s * 3;
  const out = new Uint8ClampedArray(width * height * 4);

  for (let i = 0; i < out.length; i += 4) {
    out[i] = fillBg[0];
    out[i + 1] = fillBg[1];
    out[i + 2] = fillBg[2];
    out[i + 3] = 255;
  }

  const placements: [CubeFaceId, number, number][] = [
    ['py', 1, 0], // Top
    ['nx', 0, 1], // Left
    ['pz', 1, 1], // Front (center)
    ['px', 2, 1], // Right
    ['nz', 3, 1], // Back
    ['ny', 1, 2], // Bottom
  ];

  for (const [fid, col, row] of placements) {
    const src = rendered.faces[fid];
    const ox = col * s;
    const oy = row * s;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const sIdx = (y * s + x) * 4;
        const dIdx = ((oy + y) * width + (ox + x)) * 4;
        out[dIdx] = src[sIdx];
        out[dIdx + 1] = src[sIdx + 1];
        out[dIdx + 2] = src[sIdx + 2];
        out[dIdx + 3] = 255;
      }
    }
  }

  return { width, height, rgba: out };
}
