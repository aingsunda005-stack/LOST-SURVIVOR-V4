import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS } from './catalog.ts';
import {
  AdaptivePerformanceController,
  applyLowEndModeSettings,
  applyPresetToSettings,
  classifyAspectRatio,
  computeAutoOptimizedSettings,
  detectDeviceCapabilities,
  getGraphicsPresetConfig,
  normalizeGraphicsPreset,
  parseAndroidVersionFromUserAgent,
  sanitizePlayerSettings,
} from './performance.ts';
import type { ColliderBox } from '../engine/collision.ts';
import {
  getWalkableFloorHeight,
  raycastCollidersAndGround,
  resolveCircleColliderPush,
} from '../engine/collision.ts';
import {
  getWalkableFloorHeightSpatial,
  raycastCollidersAndGroundSpatial,
  resolveCircleColliderPushSpatial,
  SpatialHashGrid2D,
} from '../engine/spatialGrid.ts';

test('DEFAULT_SETTINGS stays within Firestore 30-key settings rule cap', () => {
  const keys = Object.keys(DEFAULT_SETTINGS);
  assert.ok(keys.length <= 30, `Expected <= 30 settings keys, got ${keys.length}`);
  assert.ok([20, 30, 40, 60, 90].includes(DEFAULT_SETTINGS.fpsLimit));
});

test('parseAndroidVersionFromUserAgent recognizes Android 10 (API 29) through Android 15 (API 35)', () => {
  assert.deepEqual(
    parseAndroidVersionFromUserAgent('Mozilla/5.0 (Linux; Android 10; SM-A107F) AppleWebKit/537.36'),
    { isAndroid: true, version: 10, apiLevel: 29 }
  );
  assert.deepEqual(
    parseAndroidVersionFromUserAgent('Mozilla/5.0 (Linux; Android 11; Pixel 4) AppleWebKit/537.36'),
    { isAndroid: true, version: 11, apiLevel: 30 }
  );
  assert.deepEqual(
    parseAndroidVersionFromUserAgent('Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36'),
    { isAndroid: true, version: 14, apiLevel: 34 }
  );
  assert.deepEqual(
    parseAndroidVersionFromUserAgent('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36'),
    { isAndroid: true, version: 15, apiLevel: 35 }
  );
  assert.equal(parseAndroidVersionFromUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)').isAndroid, false);
});

test('classifyAspectRatio identifies 16:9, 18:9, 19:9, and 20:9 mobile landscape screens', () => {
  assert.equal(classifyAspectRatio(1280, 720), '16:9');
  assert.equal(classifyAspectRatio(1920, 1080), '16:9');
  assert.equal(classifyAspectRatio(2160, 1080), '18:9');
  assert.equal(classifyAspectRatio(2280, 1080), '19:9');
  assert.equal(classifyAspectRatio(2400, 1080), '20:9');
  assert.equal(classifyAspectRatio(860, 390), '20:9');
  assert.equal(classifyAspectRatio(844, 390), '19:9');
});

test('Android 10 2GB RAM low-end device auto-calibrates to Auto Low-End Mode at 30 FPS', () => {
  const caps = detectDeviceCapabilities({
    userAgent: 'Mozilla/5.0 (Linux; Android 10; Redmi 9A) AppleWebKit/537.36',
    deviceMemory: 2,
    hardwareConcurrency: 4,
    screenWidth: 1600,
    screenHeight: 720,
    gpuRenderer: 'PowerVR Rogue GE8320',
    webglVersion: 2,
    maxTextureSize: 4096,
  });

  assert.equal(caps.platform, 'android');
  assert.equal(caps.androidVersion, 10);
  assert.equal(caps.androidApiLevel, 29);
  assert.equal(caps.isAndroid10Plus, true);
  assert.equal(caps.ramTier, '2GB');
  assert.equal(caps.aspectRatioLabel, '20:9');
  assert.equal(caps.recommendedTier, 'low');
  assert.equal(caps.recommendedLowEndMode, true);
  assert.equal(caps.supportsHighRefresh, false);

  const optimized = computeAutoOptimizedSettings(DEFAULT_SETTINGS, caps);
  assert.equal(optimized.graphicsPreset, 'Low');
  assert.equal(optimized.fpsLimit, 30);
  assert.equal(optimized.shadowQuality, 'Off');
  assert.equal(optimized.textureQuality, 'Low');
  assert.equal(optimized.effectsQuality, 'Low');
  assert.equal(optimized.antiAliasing, false);
  assert.equal(optimized.autoLowEndMode, true);
  assert.equal(optimized.dynamicSkyCycle, false);
});

test('3GB mid-tier and 8GB 90Hz flagship Android devices calibrate appropriately without over-forcing low-end GPU', () => {
  const midCaps = detectDeviceCapabilities({
    userAgent: 'Mozilla/5.0 (Linux; Android 12; Galaxy A32)',
    deviceMemory: 3,
    hardwareConcurrency: 8,
    screenWidth: 2400,
    screenHeight: 1080,
    gpuRenderer: 'Mali-G52 MC2',
    webglVersion: 2,
    maxTextureSize: 4096,
  });
  // Mali-G52 is detected as low-end GPU so it safely chooses low-end optimizations
  assert.equal(midCaps.recommendedTier, 'low');

  const midBalancedCaps = detectDeviceCapabilities({
    userAgent: 'Mozilla/5.0 (Linux; Android 12; Moto G)',
    deviceMemory: 3,
    hardwareConcurrency: 6,
    screenWidth: 2160,
    screenHeight: 1080,
    gpuRenderer: 'Adreno (TM) 619',
    webglVersion: 2,
    maxTextureSize: 4096,
  });
  assert.equal(midBalancedCaps.ramTier, '3GB');
  assert.equal(midBalancedCaps.recommendedTier, 'mid');
  const midOpt = computeAutoOptimizedSettings(DEFAULT_SETTINGS, midBalancedCaps);
  assert.equal(midOpt.graphicsPreset, 'Medium');
  assert.equal(midOpt.fpsLimit, 40);

  const ultraCaps = detectDeviceCapabilities({
    userAgent: 'Mozilla/5.0 (Linux; Android 14; ROG Phone)',
    deviceMemory: 8,
    hardwareConcurrency: 8,
    screenWidth: 2400,
    screenHeight: 1080,
    gpuRenderer: 'Adreno (TM) 740',
    webglVersion: 2,
    maxTextureSize: 8192,
    supportsHighRefresh: true,
  });
  assert.equal(ultraCaps.recommendedTier, 'ultra');
  const ultraOpt = computeAutoOptimizedSettings(DEFAULT_SETTINGS, ultraCaps);
  assert.equal(ultraOpt.graphicsPreset, 'Ultra');
  assert.equal(ultraOpt.fpsLimit, 90);
  assert.equal(ultraOpt.antiAliasing, true);
});

test('getGraphicsPresetConfig never forces MSAA or 90 FPS on unsupported devices', () => {
  const lowEndCaps = {
    supportsMsaa: false,
    supportsHighRefresh: false,
    maxTextureSize: 1024,
    isSoftwareRenderer: false,
  };
  const ultraFallback = getGraphicsPresetConfig('Ultra', lowEndCaps);
  assert.equal(ultraFallback.antiAliasing, false);
  assert.equal(ultraFallback.fpsLimit, 60);
  assert.equal(ultraFallback.textureResolution, 256);

  assert.equal(normalizeGraphicsPreset('Smooth'), 'Low');
  assert.equal(normalizeGraphicsPreset('Standard'), 'Medium');

  const lowApplied = applyPresetToSettings(DEFAULT_SETTINGS, 'Low');
  assert.equal(lowApplied.shadowQuality, 'Off');
  assert.equal(lowApplied.antiAliasing, false);
  assert.equal(lowApplied.textureQuality, 'Low');

  const forcedLowEnd = applyLowEndModeSettings(DEFAULT_SETTINGS, { ramGb: 2 });
  assert.equal(forcedLowEnd.autoLowEndMode, true);
  assert.equal(forcedLowEnd.fpsLimit, 30);
});

test('sanitizePlayerSettings preserves valid 20/30/40/60/90 FPS limits and clamps ranges', () => {
  const s20 = sanitizePlayerSettings({ fpsLimit: 20, renderDistance: 999, resolutionScale: 0.1 }, DEFAULT_SETTINGS);
  assert.equal(s20.fpsLimit, 20);
  assert.equal(s20.renderDistance, 360);
  assert.equal(s20.resolutionScale, 0.55);

  const badFps = sanitizePlayerSettings({ fpsLimit: 144 as unknown as 60 }, DEFAULT_SETTINGS);
  assert.equal(badFps.fpsLimit, DEFAULT_SETTINGS.fpsLimit);
});

test('AdaptivePerformanceController enforces FPS pacing and dynamically scales down & recovers', () => {
  const ctrl = new AdaptivePerformanceController({
    ...DEFAULT_SETTINGS,
    fpsLimit: 30,
    resolutionScale: 0.9,
    adaptiveFps: true,
    dynamicResolution: true,
    vsyncEnabled: false,
  });

  // 30 FPS => ~33.3ms frame interval
  assert.equal(ctrl.shouldRenderFrame(1000), true);
  assert.equal(ctrl.shouldRenderFrame(1016), false);
  assert.equal(ctrl.shouldRenderFrame(1034), true);

  // Feed sustained low FPS (10 FPS -> 100ms per frame across 600ms windows)
  for (let w = 0; w < 3; w++) {
    for (let i = 0; i < 6; i++) {
      ctrl.recordFrame(100);
    }
  }
  const degraded = ctrl.getSnapshot();
  assert.ok(degraded.currentResolutionScale < 0.9, 'Dynamic resolution should drop under sustained lag');
  assert.equal(degraded.disableShadowsAdaptive, true);
  assert.ok(degraded.effectScale < 1.0);

  // Feed sustained smooth 30+ FPS recovery windows
  for (let w = 0; w < 7; w++) {
    for (let i = 0; i < 20; i++) {
      ctrl.recordFrame(28);
    }
  }
  const recovered = ctrl.getSnapshot();
  assert.equal(recovered.disableShadowsAdaptive, false);
  assert.ok(recovered.currentResolutionScale > degraded.currentResolutionScale);
});

test('SpatialHashGrid2D matches brute-force collision push, walkable floor height, and raycasts', () => {
  const colliders: ColliderBox[] = [
    { minX: -5, maxX: 5, minZ: 10, maxZ: 14, minY: 0, maxY: 4, tag: 'wall' },
    { minX: 12, maxX: 20, minZ: -4, maxZ: 4, minY: 2, maxY: 2.5, walkable: true, tag: 'bridge' },
    { minX: -40, maxX: -32, minZ: -40, maxZ: -32, minY: 0, maxY: 6, tag: 'tower' },
  ];
  const grid = new SpatialHashGrid2D(colliders, 12);
  const flatGround = () => 0;

  const brutePush = resolveCircleColliderPush(0, 1, 9.8, 0.5, 1.8, colliders, 166);
  const spatialPush = resolveCircleColliderPushSpatial(0, 1, 9.8, 0.5, 1.8, grid, 166);
  assert.deepEqual(spatialPush, brutePush);

  const bruteFloor = getWalkableFloorHeight(16, 0, 2.5, colliders, flatGround);
  const spatialFloor = getWalkableFloorHeightSpatial(16, 0, 2.5, grid, flatGround);
  assert.equal(spatialFloor, 2.5);
  assert.equal(spatialFloor, bruteFloor);

  const bruteRay = raycastCollidersAndGround({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, 50, colliders, flatGround);
  const spatialRay = raycastCollidersAndGroundSpatial({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, 50, grid, flatGround);
  assert.equal(spatialRay.hit, bruteRay.hit);
  assert.equal(spatialRay.type, bruteRay.type);
  assert.ok(Math.abs(spatialRay.distance - bruteRay.distance) < 1e-6);
});
