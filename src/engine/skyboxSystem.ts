import * as THREE from 'three';
import type { GraphicsPreset, PlayerSettings } from '../game/types';
import {
  generateSeamlessCubemapFaces,
  getSkyMoodPalette,
  SKY_PRESET_LIST,
} from './skyboxCubemap';
import type { CubeFaceId, SkyMoodPalette, SkyWeatherPreset } from './skyboxCubemap';

import { isLowQualityPreset } from '../game/performance';

export { SKY_PRESET_LIST };
export type { SkyWeatherPreset };

export function getSkyboxResolutionForQuality(
  preset: GraphicsPreset | undefined,
  isSoftwareGl: boolean,
  autoLowEndMode = false
): number {
  if (isSoftwareGl || autoLowEndMode || preset === 'Smooth' || preset === 'Low') return 128;
  if (preset === 'High' || preset === 'Ultra') return 512;
  return 256; // Standard / Medium
}

interface CachedSkyboxEntry {
  key: string;
  preset: SkyWeatherPreset;
  size: number;
  cubeTexture: THREE.CubeTexture;
  envRenderTarget: THREE.WebGLRenderTarget | null;
}

const CUBE_FACE_ORDER: CubeFaceId[] = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];

function buildCubeTextureFromPreset(preset: SkyWeatherPreset, size: number): THREE.CubeTexture {
  const rendered = generateSeamlessCubemapFaces(preset, size, {
    highDetail: size >= 256,
  });

  const canvases = CUBE_FACE_ORDER.map((fid) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = new ImageData(new Uint8ClampedArray(rendered.faces[fid]), size, size);
    ctx.putImageData(img, 0, 0);
    return canvas;
  });

  const cubeTex = new THREE.CubeTexture(canvases);
  cubeTex.colorSpace = THREE.SRGBColorSpace;
  cubeTex.flipY = false;
  cubeTex.generateMipmaps = true;
  cubeTex.minFilter = THREE.LinearMipmapLinearFilter;
  cubeTex.magFilter = THREE.LinearFilter;
  cubeTex.needsUpdate = true;
  return cubeTex;
}

function createRadialGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 252, 238, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 236, 185, 0.72)');
  grad.addColorStop(0.5, 'rgba(255, 210, 140, 0.2)');
  grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDriftingCloudVeilTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);

  // Seamless periodic cloud puffs along horizontal X, feathered to zero near bottom horizon (y -> 128)
  let seed = 90211;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 42; i++) {
    const cx = rand() * 256;
    const cy = 18 + rand() * 72;
    const rx = 20 + rand() * 34;
    const ry = 8 + rand() * 14;
    const alpha = (0.08 + rand() * 0.14) * Math.min(1, (118 - cy) / 48);
    for (const wrapX of [cx - 256, cx, cx + 256]) {
      const grad = ctx.createRadialGradient(wrapX, cy, 2, wrapX, cy, rx);
      grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.save();
      ctx.translate(wrapX, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Feather top pole and bottom horizon smoothly so zero seams on dome edges
  const fadeMask = ctx.createLinearGradient(0, 0, 0, 128);
  fadeMask.addColorStop(0, 'rgba(255,255,255,0)');
  fadeMask.addColorStop(0.18, 'rgba(255,255,255,1)');
  fadeMask.addColorStop(0.76, 'rgba(255,255,255,1)');
  fadeMask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fadeMask;
  ctx.fillRect(0, 0, 256, 128);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export interface DynamicSkyboxController {
  update: (params: {
    matchElapsed: number;
    dt: number;
    cameraPos: THREE.Vector3;
    playerPos: THREE.Vector3;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    fog: THREE.Fog;
    oceanOuterMat?: THREE.MeshStandardMaterial;
    settings: PlayerSettings;
  }) => { timeLabel: string; activeMood: SkyWeatherPreset };
  dispose: () => void;
}

export function createDynamicSkyboxController(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  initialSettings: PlayerSettings
): DynamicSkyboxController {
  const cache = new Map<string, CachedSkyboxEntry>();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();

  const glowTex = createRadialGlowTexture();
  const sunDiscGeo = new THREE.PlaneGeometry(78, 78);
  const sunDiscMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xfff3d4,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  const sunDiscMesh = new THREE.Mesh(sunDiscGeo, sunDiscMat);
  sunDiscMesh.renderOrder = -2;
  sunDiscMesh.frustumCulled = false;
  scene.add(sunDiscMesh);

  const veilTex = createDriftingCloudVeilTexture();
  const veilGeo = new THREE.SphereGeometry(420, 20, 8, 0, Math.PI * 2, 0.04, Math.PI * 0.45);
  const veilMat = new THREE.MeshBasicMaterial({
    map: veilTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.24,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const veilMesh = new THREE.Mesh(veilGeo, veilMat);
  veilMesh.renderOrder = -1;
  veilMesh.frustumCulled = false;
  scene.add(veilMesh);

  let activeKey = '';

  const getOrBuildEntry = (preset: SkyWeatherPreset, size: number, skipPmrem: boolean): CachedSkyboxEntry => {
    const key = `${preset}:${size}:${skipPmrem ? 0 : 1}`;
    const existing = cache.get(key);
    if (existing) return existing;

    const cubeTexture = buildCubeTextureFromPreset(preset, size);
    const envRenderTarget = isSoftwareGl || skipPmrem ? null : pmrem.fromCubemap(cubeTexture);
    const entry: CachedSkyboxEntry = {
      key,
      preset,
      size,
      cubeTexture,
      envRenderTarget,
    };
    cache.set(key, entry);
    return entry;
  };

  const applySkyboxEntry = (preset: SkyWeatherPreset, size: number, skipPmrem: boolean) => {
    const key = `${preset}:${size}:${skipPmrem ? 0 : 1}`;
    if (key === activeKey) return;
    const entry = getOrBuildEntry(preset, size, skipPmrem);
    scene.background = entry.cubeTexture;
    if (entry.envRenderTarget) {
      scene.environment = entry.envRenderTarget.texture;
    }
    activeKey = key;
  };

  // Pre-warm initial preset immediately so frame 0 already renders full 360° skybox
  const initialPreset: SkyWeatherPreset = initialSettings.skyPreset || 'Cloudy Sky';
  const initialLow = isLowQualityPreset(initialSettings);
  const initialSize = getSkyboxResolutionForQuality(
    initialSettings.graphicsPreset,
    isSoftwareGl,
    initialSettings.autoLowEndMode
  );
  applySkyboxEntry(initialPreset, initialSize, initialLow);

  // Pre-allocated scratch vectors/colors to avoid per-frame GC in render loop
  const scratchSunColor = new THREE.Color();
  const scratchNextSunColor = new THREE.Color();
  const scratchHorizon = new THREE.Color();
  const scratchNextHorizon = new THREE.Color();
  const scratchHemiSky = new THREE.Color();
  const scratchNextHemiSky = new THREE.Color();
  const scratchHemiGround = new THREE.Color();
  const scratchNextHemiGround = new THREE.Color();
  const scratchSeaHorizon = new THREE.Color();
  const scratchNextSeaHorizon = new THREE.Color();
  const scratchSunDir = new THREE.Vector3();

  const paletteColor = (out: THREE.Color, rgb: [number, number, number]) =>
    out.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);

  const cycleOrderFor = (basePreset: SkyWeatherPreset): SkyWeatherPreset[] => {
    if (basePreset === 'Overcast Sky') {
      return ['Overcast Sky', 'Cloudy Sky', 'Sunset', 'Night Sky'];
    }
    if (basePreset === 'Sunset') {
      return ['Sunset', 'Night Sky', 'Clear Sky', 'Cloudy Sky'];
    }
    if (basePreset === 'Night Sky') {
      return ['Night Sky', 'Clear Sky', 'Cloudy Sky', 'Sunset'];
    }
    if (basePreset === 'Clear Sky') {
      return ['Clear Sky', 'Cloudy Sky', 'Sunset', 'Night Sky'];
    }
    return ['Cloudy Sky', 'Clear Sky', 'Sunset', 'Night Sky'];
  };

  const labelForPreset = (preset: SkyWeatherPreset): string => {
    switch (preset) {
      case 'Clear Sky':
        return 'Cerah';
      case 'Cloudy Sky':
        return 'Berawan';
      case 'Overcast Sky':
        return 'Mendung';
      case 'Sunset':
        return 'Senja';
      case 'Night Sky':
        return 'Malam';
    }
  };

  return {
    update: ({
      matchElapsed,
      dt,
      cameraPos,
      playerPos,
      sunLight,
      hemiLight,
      fog,
      oceanOuterMat,
      settings,
    }) => {
      const basePreset: SkyWeatherPreset = settings.skyPreset || 'Cloudy Sky';
      const lowMode = isLowQualityPreset(settings);
      const targetSize = getSkyboxResolutionForQuality(
        settings.graphicsPreset,
        isSoftwareGl,
        settings.autoLowEndMode
      );
      const dynamicOn = !lowMode && (settings.dynamicSkyCycle ?? true);

      let activeMood: SkyWeatherPreset = basePreset;
      let nextMood: SkyWeatherPreset = basePreset;
      let blendT = 0;

      if (dynamicOn) {
        const order = cycleOrderFor(basePreset);
        const phasePos = ((matchElapsed * 0.011) % 1) * order.length;
        const idx = Math.floor(phasePos) % order.length;
        const frac = phasePos - Math.floor(phasePos);
        activeMood = order[idx];
        nextMood = order[(idx + 1) % order.length];
        // Smooth transition near end of each phase window
        blendT = frac > 0.65 ? (frac - 0.65) / 0.35 : 0;
      }

      // Swap active cubemap when dominant sky mood or Android quality size changes
      applySkyboxEntry(activeMood, targetSize, lowMode);

      const curPal: SkyMoodPalette = getSkyMoodPalette(activeMood);
      const nxtPal: SkyMoodPalette = getSkyMoodPalette(nextMood);

      // Smoothly drifting cloud veil + gentle sky rotation (disabled on Low/Low-End to save fillrate)
      veilMesh.visible = !lowMode;
      if (veilMesh.visible) {
        veilMesh.position.copy(cameraPos);
        veilTex.offset.x = (veilTex.offset.x + dt * 0.0045) % 1;
      }
      scene.backgroundRotation.y = (scene.backgroundRotation.y + dt * 0.0022) % (Math.PI * 2);

      // Sun/Moon orbital arc
      const arcAngle = dynamicOn
        ? ((matchElapsed * 0.011) % 1) * Math.PI * 2
        : 0;
      const sx = curPal.defaultSunDir[0] * Math.cos(arcAngle * 0.45) - curPal.defaultSunDir[2] * Math.sin(arcAngle * 0.25);
      const sy = THREE.MathUtils.clamp(
        curPal.defaultSunDir[1] + (dynamicOn ? Math.sin(arcAngle) * 0.14 : 0),
        0.1,
        0.85
      );
      const sz = curPal.defaultSunDir[2] * Math.cos(arcAngle * 0.45) + curPal.defaultSunDir[0] * Math.sin(arcAngle * 0.25);
      scratchSunDir.set(sx, sy, sz).normalize();

      sunLight.position.set(
        playerPos.x + scratchSunDir.x * 95,
        Math.max(18, scratchSunDir.y * 105),
        playerPos.z + scratchSunDir.z * 95
      );
      sunLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);

      // Blend directional sun color & intensity smoothly
      paletteColor(scratchSunColor, curPal.sunColor);
      paletteColor(scratchNextSunColor, nxtPal.sunColor);
      scratchSunColor.lerp(scratchNextSunColor, blendT);
      sunLight.color.copy(scratchSunColor);
      sunLight.intensity = THREE.MathUtils.lerp(curPal.sunIntensity, nxtPal.sunIntensity, blendT);

      // Blend hemisphere sky & ground fill
      scratchHemiSky.setHex(curPal.hemiSkyHex);
      scratchNextHemiSky.setHex(nxtPal.hemiSkyHex);
      scratchHemiSky.lerp(scratchNextHemiSky, blendT);
      scratchHemiGround.setHex(curPal.hemiGroundHex);
      scratchNextHemiGround.setHex(nxtPal.hemiGroundHex);
      scratchHemiGround.lerp(scratchNextHemiGround, blendT);
      hemiLight.color.copy(scratchHemiSky);
      hemiLight.groundColor.copy(scratchHemiGround);
      hemiLight.intensity = THREE.MathUtils.lerp(curPal.hemiIntensity, nxtPal.hemiIntensity, blendT);

      // Blend horizon fog so distant Bermuda peaks & ocean fade cleanly into the skybox horizon
      paletteColor(scratchHorizon, curPal.horizonColor);
      paletteColor(scratchNextHorizon, nxtPal.horizonColor);
      scratchHorizon.lerp(scratchNextHorizon, blendT);
      fog.color.copy(scratchHorizon);

      // Match distant ocean outer ring to sea horizon tone so sea & sky merge cleanly
      if (oceanOuterMat) {
        paletteColor(scratchSeaHorizon, curPal.seaHorizonColor);
        paletteColor(scratchNextSeaHorizon, nxtPal.seaHorizonColor);
        scratchSeaHorizon.lerp(scratchNextSeaHorizon, blendT);
        oceanOuterMat.color.copy(scratchSeaHorizon);
      }

      // Position distant glowing sun/moon disc along sky vector
      sunDiscMesh.position
        .copy(cameraPos)
        .addScaledVector(scratchSunDir, 440);
      sunDiscMesh.lookAt(cameraPos);
      sunDiscMat.color.copy(scratchSunColor);
      sunDiscMat.opacity = activeMood === 'Overcast Sky' ? 0.25 : activeMood === 'Night Sky' ? 0.45 : 0.72;

      veilMat.opacity = activeMood === 'Overcast Sky' ? 0.34 : activeMood === 'Night Sky' ? 0.14 : 0.24;
      veilMat.color.copy(scratchHemiSky).lerp(scratchSunColor, 0.35);

      return {
        timeLabel: labelForPreset(activeMood),
        activeMood,
      };
    },
    dispose: () => {
      cache.forEach((entry) => {
        entry.cubeTexture.dispose();
        entry.envRenderTarget?.dispose();
      });
      cache.clear();
      pmrem.dispose();
      glowTex.dispose();
      sunDiscGeo.dispose();
      sunDiscMat.dispose();
      veilTex.dispose();
      veilGeo.dispose();
      veilMat.dispose();
    },
  };
}
