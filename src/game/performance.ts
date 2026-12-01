import type {
  DeviceCapabilities,
  DeviceTier,
  EffectsQuality,
  FpsLimitOption,
  GraphicsPreset,
  PlayerSettings,
  ShadowQuality,
  TextureQuality,
} from './types.ts';

export type CanonicalGraphicsPreset = 'Low' | 'Medium' | 'High' | 'Ultra';

export interface GraphicsPresetProfile {
  preset: CanonicalGraphicsPreset;
  shadowQuality: ShadowQuality;
  textureQuality: TextureQuality;
  effectsQuality: EffectsQuality;
  particleDensity: number;
  renderDistance: number;
  antiAliasing: boolean;
  resolutionScale: number;
  fpsLimit: FpsLimitOption;
  dynamicLighting: boolean;
  textureResolution: 128 | 256 | 512;
  terrainSegments: number;
  maxParticlePool: number;
}

const ANDROID_API_MAP: Record<number, number> = {
  10: 29,
  11: 30,
  12: 31,
  13: 33,
  14: 34,
  15: 35,
  16: 36,
};

export function parseAndroidVersionFromUserAgent(ua: string): {
  isAndroid: boolean;
  version: number | null;
  apiLevel: number | null;
} {
  if (!ua || !/Android/i.test(ua)) {
    return { isAndroid: false, version: null, apiLevel: null };
  }
  const match = ua.match(/Android\s+(\d+)(?:\.(\d+))?/i);
  if (!match) {
    return { isAndroid: true, version: 10, apiLevel: 29 };
  }
  const major = Number(match[1]);
  if (!Number.isFinite(major) || major <= 0) {
    return { isAndroid: true, version: 10, apiLevel: 29 };
  }
  const apiLevel = ANDROID_API_MAP[major] ?? (major >= 10 ? 29 + (major - 10) : 28);
  return { isAndroid: true, version: major, apiLevel };
}

export function classifyAspectRatio(
  width: number,
  height: number
): '16:9' | '18:9' | '19:9' | '20:9' | 'Custom' {
  const w = Math.max(width, height, 1);
  const h = Math.max(Math.min(width, height), 1);
  const ratio = w / h;
  const targets: { label: '16:9' | '18:9' | '19:9' | '20:9'; value: number }[] = [
    { label: '16:9', value: 16 / 9 },
    { label: '18:9', value: 18 / 9 },
    { label: '19:9', value: 19 / 9 },
    { label: '20:9', value: 20 / 9 },
  ];
  let best: '16:9' | '18:9' | '19:9' | '20:9' | 'Custom' = 'Custom';
  let bestDiff = 0.085;
  for (const t of targets) {
    const diff = Math.abs(ratio - t.value);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = t.label;
    }
  }
  return best;
}

export function normalizeGraphicsPreset(preset?: GraphicsPreset): CanonicalGraphicsPreset {
  if (preset === 'Smooth' || preset === 'Low') return 'Low';
  if (preset === 'Standard' || preset === 'Medium') return 'Medium';
  if (preset === 'High') return 'High';
  if (preset === 'Ultra') return 'Ultra';
  return 'Medium';
}

export function isLowQualityPreset(settings: Pick<PlayerSettings, 'graphicsPreset' | 'autoLowEndMode'>): boolean {
  return Boolean(
    settings.autoLowEndMode ||
      settings.graphicsPreset === 'Smooth' ||
      settings.graphicsPreset === 'Low'
  );
}

export function isLowEndGpuRenderer(gpuRenderer: string): boolean {
  if (!gpuRenderer) return false;
  return /Mali-G31|Mali-G52|Mali-T|Adreno\s*\(TM\)\s*(3|4|50|610)|PowerVR|Vivante|SwiftShader|llvmpipe|softpipe/i.test(
    gpuRenderer
  );
}

export function isHighEndGpuRenderer(gpuRenderer: string): boolean {
  if (!gpuRenderer) return false;
  return /Adreno\s*\(TM\)\s*(7[3-9]0|6[5-9]0|8\d\d)|Mali-G7[6-9]|Mali-G71|Immortalis|Apple|RTX|GTX|RX\s*\d|Radeon|GeForce/i.test(
    gpuRenderer
  );
}

export interface DeviceCapabilityProbeInput {
  userAgent?: string;
  platform?: string;
  deviceMemory?: number;
  hardwareConcurrency?: number;
  screenWidth?: number;
  screenHeight?: number;
  devicePixelRatio?: number;
  gpuRenderer?: string;
  webglVersion?: 0 | 1 | 2;
  maxTextureSize?: number;
  supportsHighRefresh?: boolean;
}

export function detectDeviceCapabilities(probe?: DeviceCapabilityProbeInput): DeviceCapabilities {
  const nav = typeof navigator !== 'undefined' ? (navigator as unknown as {
    userAgent?: string;
    platform?: string;
    deviceMemory?: number;
    hardwareConcurrency?: number;
  }) : undefined;
  const win = typeof window !== 'undefined' ? window : undefined;

  const ua = probe?.userAgent ?? nav?.userAgent ?? '';
  const androidInfo = parseAndroidVersionFromUserAgent(ua);
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const platform: DeviceCapabilities['platform'] = androidInfo.isAndroid
    ? 'android'
    : isIos
    ? 'ios'
    : ua || win
    ? 'desktop'
    : 'unknown';

  const screenWidth = probe?.screenWidth ?? win?.innerWidth ?? win?.screen?.width ?? 1280;
  const screenHeight = probe?.screenHeight ?? win?.innerHeight ?? win?.screen?.height ?? 720;
  const isLandscape = screenWidth >= screenHeight;
  const aspectRatioLabel = classifyAspectRatio(screenWidth, screenHeight);
  const devicePixelRatio = probe?.devicePixelRatio ?? win?.devicePixelRatio ?? 1;
  const cpuCores = Math.max(1, probe?.hardwareConcurrency ?? nav?.hardwareConcurrency ?? 4);

  let gpuRenderer = probe?.gpuRenderer ?? '';
  let webglVersion: 0 | 1 | 2 = probe?.webglVersion ?? 0;
  let maxTextureSize = probe?.maxTextureSize ?? 2048;

  if (probe?.gpuRenderer === undefined && typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      const gl2 = canvas.getContext('webgl2');
      const gl = gl2 || canvas.getContext('webgl');
      if (gl) {
        webglVersion = gl2 ? 2 : 1;
        maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 2048;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        gpuRenderer = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    } catch {
      gpuRenderer = 'Fallback WebGL';
    }
  }

  const isSoftwareRenderer = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuRenderer);

  // Estimate RAM when navigator.deviceMemory is hidden (common in Safari/Firefox/Android WebView)
  let ramGb = probe?.deviceMemory ?? nav?.deviceMemory ?? 0;
  if (!ramGb || !Number.isFinite(ramGb)) {
    if (platform === 'android') {
      if (cpuCores <= 4 || isLowEndGpuRenderer(gpuRenderer)) ramGb = 2;
      else if (cpuCores <= 6) ramGb = 3;
      else ramGb = 4;
    } else {
      ramGb = cpuCores <= 2 ? 2 : cpuCores <= 4 ? 4 : 8;
    }
  }

  const ramTier: DeviceCapabilities['ramTier'] =
    ramGb <= 2 ? '2GB' : ramGb <= 3.5 ? '3GB' : '4GB+';

  const graphicsApi: DeviceCapabilities['graphicsApi'] = isSoftwareRenderer || webglVersion === 0
    ? 'Software / Fallback'
    : webglVersion === 2
    ? 'WebGL 2 / OpenGL ES 3.0'
    : 'WebGL 1 / OpenGL ES 2.0';

  const supportsMsaa = !isSoftwareRenderer && webglVersion >= 2 && ramGb >= 3;
  const supportsHighRefresh =
    probe?.supportsHighRefresh ??
    (!isSoftwareRenderer &&
      ramGb >= 4 &&
      cpuCores >= 6 &&
      (platform !== 'android' || (androidInfo.version ?? 10) >= 11));

  let recommendedTier: DeviceTier = 'mid';
  if (
    isSoftwareRenderer ||
    ramGb <= 2 ||
    cpuCores <= 4 && platform === 'android' ||
    isLowEndGpuRenderer(gpuRenderer) ||
    webglVersion === 1 ||
    maxTextureSize < 2048
  ) {
    recommendedTier = 'low';
  } else if (ramGb <= 3.5 || (platform === 'android' && !isHighEndGpuRenderer(gpuRenderer) && cpuCores <= 6)) {
    recommendedTier = 'mid';
  } else if (isHighEndGpuRenderer(gpuRenderer) && ramGb >= 6 && cpuCores >= 8 && supportsHighRefresh) {
    recommendedTier = 'ultra';
  } else {
    recommendedTier = 'high';
  }

  return {
    platform,
    androidVersion: androidInfo.version,
    androidApiLevel: androidInfo.apiLevel,
    isAndroid10Plus: !androidInfo.isAndroid || (androidInfo.version ?? 10) >= 10,
    ramGb,
    ramTier,
    cpuCores,
    screenWidth,
    screenHeight,
    aspectRatioLabel,
    isLandscape,
    devicePixelRatio,
    gpuRenderer: gpuRenderer || 'Standard GPU',
    graphicsApi,
    isSoftwareRenderer,
    maxTextureSize,
    supportsHighRefresh,
    supportsMsaa,
    recommendedTier,
    recommendedLowEndMode: recommendedTier === 'low' || ramGb <= 2,
  };
}

export function getGraphicsPresetConfig(
  presetInput: GraphicsPreset | undefined,
  caps?: Pick<DeviceCapabilities, 'supportsMsaa' | 'supportsHighRefresh' | 'maxTextureSize' | 'isSoftwareRenderer'>
): GraphicsPresetProfile {
  const preset = normalizeGraphicsPreset(presetInput);
  const allowMsaa = caps ? caps.supportsMsaa && !caps.isSoftwareRenderer : true;
  const allow90Fps = caps ? caps.supportsHighRefresh : true;
  const maxTex = caps?.maxTextureSize ?? 4096;

  if (preset === 'Low') {
    return {
      preset: 'Low',
      shadowQuality: 'Off',
      textureQuality: 'Low',
      effectsQuality: 'Low',
      particleDensity: 0.3,
      renderDistance: 140,
      antiAliasing: false,
      resolutionScale: 0.65,
      fpsLimit: 30,
      dynamicLighting: false,
      textureResolution: 128,
      terrainSegments: 28,
      maxParticlePool: 28,
    };
  }

  if (preset === 'Medium') {
    return {
      preset: 'Medium',
      shadowQuality: 'Low',
      textureQuality: 'Medium',
      effectsQuality: 'Medium',
      particleDensity: 0.65,
      renderDistance: 210,
      antiAliasing: false,
      resolutionScale: 0.8,
      fpsLimit: 40,
      dynamicLighting: false,
      textureResolution: 256,
      terrainSegments: 42,
      maxParticlePool: 56,
    };
  }

  if (preset === 'High') {
    return {
      preset: 'High',
      shadowQuality: 'High',
      textureQuality: 'High',
      effectsQuality: 'High',
      particleDensity: 1.0,
      renderDistance: 280,
      antiAliasing: allowMsaa,
      resolutionScale: 1.0,
      fpsLimit: 60,
      dynamicLighting: true,
      textureResolution: maxTex >= 2048 ? 512 : 256,
      terrainSegments: 54,
      maxParticlePool: 90,
    };
  }

  return {
    preset: 'Ultra',
    shadowQuality: 'High',
    textureQuality: 'High',
    effectsQuality: 'Ultra',
    particleDensity: 1.25,
    renderDistance: 340,
    antiAliasing: allowMsaa,
    resolutionScale: 1.0,
    fpsLimit: allow90Fps ? 90 : 60,
    dynamicLighting: true,
    textureResolution: maxTex >= 2048 ? 512 : 256,
    terrainSegments: 64,
    maxParticlePool: 120,
  };
}

export function applyPresetToSettings(
  current: PlayerSettings,
  preset: GraphicsPreset,
  caps?: DeviceCapabilities
): PlayerSettings {
  const cfg = getGraphicsPresetConfig(preset, caps);
  return {
    ...current,
    graphicsPreset: cfg.preset,
    shadowQuality: cfg.shadowQuality,
    textureQuality: cfg.textureQuality,
    effectsQuality: cfg.effectsQuality,
    particleDensity: cfg.particleDensity,
    renderDistance: cfg.renderDistance,
    antiAliasing: cfg.antiAliasing,
    resolutionScale: cfg.resolutionScale,
    fpsLimit: cfg.fpsLimit,
    autoLowEndMode: cfg.preset === 'Low' && current.autoLowEndMode ? true : false,
  };
}

export function applyLowEndModeSettings(
  current: PlayerSettings,
  caps?: Pick<DeviceCapabilities, 'ramGb'>
): PlayerSettings {
  const targetFps: FpsLimitOption = caps && caps.ramGb <= 2 ? 30 : Math.min(current.fpsLimit || 30, 30) as FpsLimitOption;
  return {
    ...current,
    graphicsPreset: 'Low',
    shadowQuality: 'Off',
    textureQuality: 'Low',
    effectsQuality: 'Low',
    particleDensity: 0.25,
    antiAliasing: false,
    renderDistance: Math.min(current.renderDistance || 140, 140),
    resolutionScale: Math.min(current.resolutionScale || 0.7, 0.7),
    fpsLimit: targetFps === 20 ? 20 : 30,
    autoLowEndMode: true,
    adaptiveFps: true,
    dynamicResolution: true,
    dynamicSkyCycle: false,
  };
}

export function computeAutoOptimizedSettings(
  current: PlayerSettings,
  caps: DeviceCapabilities
): PlayerSettings {
  if (caps.recommendedLowEndMode || caps.recommendedTier === 'low') {
    return applyLowEndModeSettings(current, caps);
  }
  if (caps.recommendedTier === 'mid') {
    const cfg = getGraphicsPresetConfig('Medium', caps);
    return {
      ...current,
      graphicsPreset: 'Medium',
      shadowQuality: cfg.shadowQuality,
      textureQuality: cfg.textureQuality,
      effectsQuality: cfg.effectsQuality,
      particleDensity: cfg.particleDensity,
      renderDistance: cfg.renderDistance,
      antiAliasing: false,
      resolutionScale: 0.8,
      fpsLimit: 40,
      autoLowEndMode: false,
      adaptiveFps: true,
      dynamicResolution: true,
    };
  }
  if (caps.recommendedTier === 'ultra') {
    const cfg = getGraphicsPresetConfig('Ultra', caps);
    return {
      ...current,
      graphicsPreset: 'Ultra',
      shadowQuality: cfg.shadowQuality,
      textureQuality: cfg.textureQuality,
      effectsQuality: cfg.effectsQuality,
      particleDensity: cfg.particleDensity,
      renderDistance: cfg.renderDistance,
      antiAliasing: cfg.antiAliasing,
      resolutionScale: 1.0,
      fpsLimit: cfg.fpsLimit,
      autoLowEndMode: false,
      adaptiveFps: true,
      dynamicResolution: true,
    };
  }
  const cfg = getGraphicsPresetConfig('High', caps);
  return {
    ...current,
    graphicsPreset: 'High',
    shadowQuality: cfg.shadowQuality,
    textureQuality: cfg.textureQuality,
    effectsQuality: cfg.effectsQuality,
    particleDensity: cfg.particleDensity,
    renderDistance: cfg.renderDistance,
    antiAliasing: cfg.antiAliasing,
    resolutionScale: 1.0,
    fpsLimit: 60,
    autoLowEndMode: false,
    adaptiveFps: true,
    dynamicResolution: true,
  };
}

export function sanitizePlayerSettings(
  raw: Partial<PlayerSettings> | null | undefined,
  defaults: PlayerSettings
): PlayerSettings {
  const merged = { ...defaults, ...(raw || {}) };
  const validFps: FpsLimitOption[] = [20, 30, 40, 60, 90];
  const fpsLimit: FpsLimitOption = validFps.includes(merged.fpsLimit as FpsLimitOption)
    ? (merged.fpsLimit as FpsLimitOption)
    : defaults.fpsLimit;
  const renderDistance = Math.max(120, Math.min(360, Number(merged.renderDistance) || defaults.renderDistance));
  const resolutionScale = Math.max(0.55, Math.min(1.0, Number(merged.resolutionScale) || defaults.resolutionScale));
  const particleDensity = Math.max(
    0.25,
    Math.min(1.25, Number(merged.particleDensity ?? defaults.particleDensity ?? 0.75))
  );
  return {
    ...merged,
    fpsLimit,
    renderDistance,
    resolutionScale,
    particleDensity,
    effectsQuality: merged.effectsQuality ?? defaults.effectsQuality ?? 'Medium',
    autoLowEndMode: Boolean(merged.autoLowEndMode ?? defaults.autoLowEndMode ?? false),
    adaptiveFps: Boolean(merged.adaptiveFps ?? defaults.adaptiveFps ?? true),
    dynamicResolution: Boolean(merged.dynamicResolution ?? defaults.dynamicResolution ?? true),
    vsyncEnabled: Boolean(merged.vsyncEnabled ?? defaults.vsyncEnabled ?? true),
  };
}

export interface AdaptivePerformanceSnapshot {
  currentFps: number;
  targetFps: FpsLimitOption;
  currentResolutionScale: number;
  effectScale: number;
  disableShadowsAdaptive: boolean;
  adaptiveDegraded: boolean;
}

export class AdaptivePerformanceController {
  private targetFps: FpsLimitOption;
  private baseResolutionScale: number;
  private currentResolutionScale: number;
  private adaptiveFpsEnabled: boolean;
  private dynamicResolutionEnabled: boolean;
  private vsyncEnabled: boolean;
  private lowEndMode: boolean;

  private lastFrameAcceptedMs = 0;
  private frameAccumulatorMs = 0;
  private windowMs = 0;
  private windowFrames = 0;
  private currentFps = 60;
  private effectScale = 1.0;
  private disableShadowsAdaptive = false;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;

  constructor(settings: PlayerSettings) {
    this.targetFps = settings.fpsLimit || 60;
    this.baseResolutionScale = Math.max(0.55, Math.min(1.0, settings.resolutionScale || 0.85));
    this.currentResolutionScale = this.baseResolutionScale;
    this.adaptiveFpsEnabled = settings.adaptiveFps ?? true;
    this.dynamicResolutionEnabled = settings.dynamicResolution ?? true;
    this.vsyncEnabled = settings.vsyncEnabled ?? true;
    this.lowEndMode = Boolean(settings.autoLowEndMode || settings.graphicsPreset === 'Low' || settings.graphicsPreset === 'Smooth');
    this.effectScale = this.lowEndMode ? 0.35 : 1.0;
  }

  public updateSettings(settings: PlayerSettings): void {
    this.targetFps = settings.fpsLimit || 60;
    this.baseResolutionScale = Math.max(0.55, Math.min(1.0, settings.resolutionScale || 0.85));
    this.adaptiveFpsEnabled = settings.adaptiveFps ?? true;
    this.dynamicResolutionEnabled = settings.dynamicResolution ?? true;
    this.vsyncEnabled = settings.vsyncEnabled ?? true;
    this.lowEndMode = Boolean(settings.autoLowEndMode || settings.graphicsPreset === 'Low' || settings.graphicsPreset === 'Smooth');
    if (!this.dynamicResolutionEnabled) {
      this.currentResolutionScale = this.baseResolutionScale;
    } else {
      this.currentResolutionScale = Math.min(this.currentResolutionScale, this.baseResolutionScale);
    }
    if (!this.adaptiveFpsEnabled) {
      this.effectScale = this.lowEndMode ? 0.35 : 1.0;
      this.disableShadowsAdaptive = false;
    }
  }

  /**
   * Frame-pacing FPS limiter: returns true when enough time has elapsed for targetFps.
   */
  public shouldRenderFrame(nowMs: number): boolean {
    if (this.lastFrameAcceptedMs === 0) {
      this.lastFrameAcceptedMs = nowMs;
      return true;
    }
    // At 60 FPS with V-Sync enabled on standard 60Hz displays, let RAF drive natively unless lagging
    if (this.targetFps === 60 && this.vsyncEnabled) {
      this.lastFrameAcceptedMs = nowMs;
      return true;
    }
    const targetInterval = 1000 / this.targetFps;
    const elapsed = nowMs - this.lastFrameAcceptedMs;
    // Allow slight 1.5ms tolerance so 30/40/90Hz RAF ticks don't accidentally drop frames
    if (elapsed + 1.5 >= targetInterval) {
      this.lastFrameAcceptedMs = nowMs;
      return true;
    }
    return false;
  }

  /**
   * Records an actual rendered frame duration and adjusts dynamic resolution + adaptive effects if needed.
   * Returns true if renderer resolution/shadow settings changed and should be re-applied.
   */
  public recordFrame(deltaMs: number): boolean {
    const clampedMs = Math.max(1, Math.min(250, deltaMs));
    this.windowMs += clampedMs;
    this.windowFrames += 1;
    this.frameAccumulatorMs += clampedMs;

    if (this.windowMs < 500) {
      return false;
    }

    this.currentFps = Math.round((this.windowFrames * 1000) / Math.max(1, this.windowMs));
    this.windowMs = 0;
    this.windowFrames = 0;

    let changed = false;
    const minAcceptableFps = Math.max(16, this.targetFps * 0.82);
    const recoverThresholdFps = Math.max(18, this.targetFps * 0.95);

    if (this.currentFps < minAcceptableFps) {
      this.lowFpsStreak += 1;
      this.highFpsStreak = 0;

      if (this.dynamicResolutionEnabled && this.currentResolutionScale > 0.55) {
        this.currentResolutionScale = Number(Math.max(0.55, this.currentResolutionScale - 0.05).toFixed(2));
        changed = true;
      }
      if (this.adaptiveFpsEnabled && this.lowFpsStreak >= 2) {
        const nextEffect = Math.max(0.3, Number((this.effectScale - 0.2).toFixed(2)));
        if (nextEffect !== this.effectScale) {
          this.effectScale = nextEffect;
          changed = true;
        }
        if (!this.disableShadowsAdaptive) {
          this.disableShadowsAdaptive = true;
          changed = true;
        }
      }
    } else if (this.currentFps >= recoverThresholdFps) {
      this.highFpsStreak += 1;
      this.lowFpsStreak = 0;
      if (this.highFpsStreak >= 4) {
        if (this.dynamicResolutionEnabled && this.currentResolutionScale < this.baseResolutionScale) {
          this.currentResolutionScale = Number(
            Math.min(this.baseResolutionScale, this.currentResolutionScale + 0.05).toFixed(2)
          );
          changed = true;
        }
        const targetMaxEffect = this.lowEndMode ? 0.45 : 1.0;
        if (this.adaptiveFpsEnabled && this.effectScale < targetMaxEffect) {
          this.effectScale = Number(Math.min(targetMaxEffect, this.effectScale + 0.15).toFixed(2));
          changed = true;
        }
        if (this.disableShadowsAdaptive && this.highFpsStreak >= 6) {
          this.disableShadowsAdaptive = false;
          changed = true;
        }
      }
    }

    return changed;
  }

  public getEffectiveResolutionScale(): number {
    return this.currentResolutionScale;
  }

  public getEffectiveParticleScale(baseDensity = 1.0): number {
    return Math.max(0.2, Math.min(1.25, baseDensity * this.effectScale));
  }

  public shouldDisableShadows(): boolean {
    return this.disableShadowsAdaptive;
  }

  public getSnapshot(): AdaptivePerformanceSnapshot {
    return {
      currentFps: this.currentFps,
      targetFps: this.targetFps,
      currentResolutionScale: this.currentResolutionScale,
      effectScale: this.effectScale,
      disableShadowsAdaptive: this.disableShadowsAdaptive,
      adaptiveDegraded: this.disableShadowsAdaptive || this.currentResolutionScale < this.baseResolutionScale,
    };
  }
}
