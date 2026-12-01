import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { isLowQualityPreset } from '../game/performance';
import { CatalogItem, EquippedLoadout, PlayerSettings } from '../game/types';
import {
  applyEnvironmentMap,
  createManagedFrameLoop,
  detectSoftwareWebGL,
} from './threeHelpers';
import {
  CharacterRig,
  createCharacterRig,
  createWeaponMesh,
  disposeObject3D,
  updateCharacterPose,
} from './threeModels';

interface LuckyShowcase3DProps {
  bannerSlotRef: React.RefObject<HTMLDivElement | null>;
  showcaseSlotRef: React.RefObject<HTMLDivElement | null>;
  showcaseEquipped: EquippedLoadout;
  partnerEquipped: EquippedLoadout;
  previewWeaponId: string;
  themeAccent: string;
  settings: PlayerSettings;
  previewItem: CatalogItem | null;
  celebrationPulse: number;
  previewPulse: number;
  spinning: boolean;
  yawDeltaRef: React.MutableRefObject<number>;
}

function mergePreviewIntoLoadout(base: EquippedLoadout, item: CatalogItem | null): EquippedLoadout {
  if (!item || !item.slot) return base;
  const next: EquippedLoadout = { ...base };
  if (item.slot === 'character' && item.characterId) next.characterId = item.characterId;
  else if (item.slot === 'top') next.topId = item.id;
  else if (item.slot === 'pants') next.pantsId = item.id;
  else if (item.slot === 'shoes') next.shoesId = item.id;
  else if (item.slot === 'hat') next.hatId = item.id;
  else if (item.slot === 'weaponSkin') next.weaponSkinId = item.id;
  else if (item.slot === 'backpack') next.backpackId = item.id;
  return next;
}

function buildParticleField(count: number, colorHex: string, spreadX: number, spreadY: number, spreadZ: number) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spreadX;
    positions[i * 3 + 1] = Math.random() * spreadY;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spreadZ;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: new THREE.Color(colorHex),
    size: 0.065,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Points(geo, mat);
}

export const LuckyShowcase3D: React.FC<LuckyShowcase3DProps> = ({
  bannerSlotRef,
  showcaseSlotRef,
  showcaseEquipped,
  partnerEquipped,
  previewWeaponId,
  themeAccent,
  settings,
  previewItem,
  celebrationPulse,
  previewPulse,
  spinning,
  yawDeltaRef,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const showcaseEqRef = useRef(showcaseEquipped);
  const partnerEqRef = useRef(partnerEquipped);
  const weaponIdRef = useRef(previewWeaponId);
  const accentRef = useRef(themeAccent);
  const previewItemRef = useRef(previewItem);
  const spinningRef = useRef(spinning);
  const settingsRef = useRef(settings);
  const celebrateEndRef = useRef(0);
  const previewEndRef = useRef(0);
  const rebuildRef = useRef(true);

  showcaseEqRef.current = showcaseEquipped;
  partnerEqRef.current = partnerEquipped;
  weaponIdRef.current = previewWeaponId;
  accentRef.current = themeAccent;
  previewItemRef.current = previewItem;
  spinningRef.current = spinning;
  settingsRef.current = settings;

  useEffect(() => {
    rebuildRef.current = true;
  }, [
    showcaseEquipped.characterId,
    showcaseEquipped.topId,
    showcaseEquipped.pantsId,
    showcaseEquipped.shoesId,
    showcaseEquipped.hatId,
    showcaseEquipped.backpackId,
    showcaseEquipped.weaponSkinId,
    partnerEquipped.characterId,
    partnerEquipped.topId,
    partnerEquipped.hatId,
    previewWeaponId,
    themeAccent,
    previewItem?.id,
  ]);

  useEffect(() => {
    if (celebrationPulse > 0) {
      celebrateEndRef.current = performance.now() + 2400;
    }
  }, [celebrationPulse]);

  useEffect(() => {
    if (previewPulse > 0) {
      previewEndRef.current = performance.now() + 1450;
    }
  }, [previewPulse]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const lowQuality = isLowQualityPreset(settings);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !lowQuality && settings.antiAliasing,
      alpha: true,
      powerPreference: lowQuality ? 'low-power' : 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    const targetPr = isSoftwareGl
      ? 1
      : Math.max(0.55, Math.min(window.devicePixelRatio || 1, lowQuality ? 1.25 : 2) * (settings.resolutionScale || 0.85));
    renderer.setPixelRatio(targetPr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setScissorTest(true);
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const particleCount = lowQuality ? 14 : 42;

    // ---------------- SCENE A: CENTER EVENT BANNER (DUAL 3D CHARACTERS) ----------------
    const bannerScene = new THREE.Scene();
    const bannerEnv = applyEnvironmentMap(renderer, bannerScene);
    const bannerCamera = new THREE.PerspectiveCamera(36, 1.2, 0.1, 60);
    bannerCamera.position.set(0, 1.42, 4.05);
    bannerCamera.lookAt(0, 1.06, 0);

    bannerScene.add(new THREE.HemisphereLight(0xc084fc, 0x140a24, 0.95));
    const bKey = new THREE.DirectionalLight(0xfff1e6, 2.2);
    bKey.position.set(2.5, 4.5, 4);
    bannerScene.add(bKey);
    const bRim = new THREE.DirectionalLight(0xa855f7, 2.0);
    bRim.position.set(-3, 3, -4);
    bannerScene.add(bRim);
    const bCyan = new THREE.DirectionalLight(0x38bdf8, 1.1);
    bCyan.position.set(3.5, 2, -2);
    bannerScene.add(bCyan);

    const bannerFloorRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.035, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.72 })
    );
    bannerFloorRing.rotation.x = Math.PI / 2;
    bannerFloorRing.position.y = 0.04;
    bannerScene.add(bannerFloorRing);

    const bannerBackdropHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.045, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.42 })
    );
    bannerBackdropHalo.position.set(0, 1.45, -1.2);
    bannerScene.add(bannerBackdropHalo);

    const bannerParticles = buildParticleField(particleCount, '#c084fc', 3.6, 2.8, 2.2);
    bannerScene.add(bannerParticles);

    const bannerActorRoot = new THREE.Group();
    bannerScene.add(bannerActorRoot);

    // ---------------- SCENE B: RIGHT 3D CHARACTER SHOWCASE ----------------
    const stageScene = new THREE.Scene();
    const stageEnv = applyEnvironmentMap(renderer, stageScene);
    const stageCamera = new THREE.PerspectiveCamera(35, 0.9, 0.1, 60);
    stageCamera.position.set(0, 1.28, 3.8);
    stageCamera.lookAt(0, 0.96, 0);

    stageScene.add(new THREE.HemisphereLight(0xd8b4fe, 0x0f071f, 0.95));
    const sKey = new THREE.DirectionalLight(0xffe8d6, 2.35);
    sKey.position.set(3.2, 5.0, 4.2);
    stageScene.add(sKey);
    const sRim = new THREE.DirectionalLight(0xa855f7, 2.1);
    sRim.position.set(-3.5, 3.2, -3.5);
    stageScene.add(sRim);
    const sFill = new THREE.DirectionalLight(0x38bdf8, 1.25);
    sFill.position.set(3.5, 2.0, -3.0);
    stageScene.add(sFill);

    // Stepped Circular Purple Stage Pedestal
    const plinthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.22, 1.38, 0.14, 40),
      new THREE.MeshStandardMaterial({ color: 0x160e2a, roughness: 0.32, metalness: 0.82 })
    );
    plinthBase.position.y = -0.07;
    const plinthTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.15, 0.06, 40),
      new THREE.MeshStandardMaterial({ color: 0x221442, roughness: 0.25, metalness: 0.88 })
    );
    plinthTop.position.y = 0.03;

    const stageNeonRingMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.9,
    });
    const stageNeonRing = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.025, 10, 48), stageNeonRingMat);
    stageNeonRing.rotation.x = Math.PI / 2;
    stageNeonRing.position.y = 0.06;

    const stageOuterArcMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
    });
    const stageOuterArc = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.015, 8, 48), stageOuterArcMat);
    stageOuterArc.rotation.x = Math.PI / 2;
    stageOuterArc.position.y = 0.01;

    stageScene.add(plinthBase, plinthTop, stageNeonRing, stageOuterArc);

    const stageParticles = buildParticleField(particleCount, '#a855f7', 2.8, 2.5, 2.2);
    stageScene.add(stageParticles);

    const showcaseActorRoot = new THREE.Group();
    stageScene.add(showcaseActorRoot);

    let bannerMainRig: CharacterRig | null = null;
    let bannerPartnerRig: CharacterRig | null = null;
    let showcaseHeroRig: CharacterRig | null = null;

    const rebuildActors = () => {
      while (bannerActorRoot.children.length > 0) {
        const c = bannerActorRoot.children[0];
        bannerActorRoot.remove(c);
        disposeObject3D(c);
      }
      while (showcaseActorRoot.children.length > 0) {
        const c = showcaseActorRoot.children[0];
        showcaseActorRoot.remove(c);
        disposeObject3D(c);
      }

      const accentColor = new THREE.Color(accentRef.current || '#a855f7');
      stageNeonRingMat.color.copy(accentColor);
      stageNeonRingMat.emissive.copy(accentColor);
      (bannerFloorRing.material as THREE.MeshBasicMaterial).color.copy(accentColor);
      (bannerBackdropHalo.material as THREE.MeshBasicMaterial).color.copy(accentColor);

      // Banner Dual Characters (Hero + Partner)
      bannerMainRig = createCharacterRig(showcaseEqRef.current, false);
      bannerMainRig.root.position.set(-0.46, 0.03, 0.25);
      bannerMainRig.root.rotation.y = 0.28;
      bannerMainRig.weaponMount.add(
        createWeaponMesh(weaponIdRef.current, showcaseEqRef.current.weaponSkinId, 'scope_1x')
      );
      bannerActorRoot.add(bannerMainRig.root);

      bannerPartnerRig = createCharacterRig(partnerEqRef.current, false);
      bannerPartnerRig.root.position.set(0.56, 0.03, -0.22);
      bannerPartnerRig.root.rotation.y = -0.34;
      bannerPartnerRig.weaponMount.add(
        createWeaponMesh('kestrel9', partnerEqRef.current.weaponSkinId, 'none')
      );
      bannerActorRoot.add(bannerPartnerRig.root);

      // Right Showcase Hero Character (merges previewItem if clicked)
      const effectiveLoadout = mergePreviewIntoLoadout(showcaseEqRef.current, previewItemRef.current);
      showcaseHeroRig = createCharacterRig(effectiveLoadout, false);
      showcaseHeroRig.root.position.set(0, 0.06, 0);
      showcaseHeroRig.weaponMount.add(
        createWeaponMesh(weaponIdRef.current, effectiveLoadout.weaponSkinId, 'scope_2x')
      );
      showcaseActorRoot.add(showcaseHeroRig.root);

      rebuildRef.current = false;
    };

    rebuildActors();

    if (!isSoftwareGl) {
      renderer.compile(bannerScene, bannerCamera);
      renderer.compile(stageScene, stageCamera);
    }

    let currentYaw = -0.18;
    const onResize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    const stopLoop = createManagedFrameLoop({
      renderer,
      isSoftwareGl,
      getTargetFps: () => settingsRef.current.fpsLimit || 60,
      onFrame: (dt, elapsed, nowMs) => {
        if (rebuildRef.current) {
          rebuildActors();
        }

        const isCelebrating = nowMs < celebrateEndRef.current;
        const isPreviewing = nowMs < previewEndRef.current;

        // Smooth yaw rotation from pointer drag + gentle spin turn while spinning
        if (spinningRef.current) {
          yawDeltaRef.current += dt * 4.2;
        }
        currentYaw = THREE.MathUtils.damp(currentYaw, yawDeltaRef.current, 10, dt);

        if (bannerMainRig) {
          updateCharacterPose(bannerMainRig, {
            mode: isCelebrating ? 'victory' : 'select',
            time: elapsed,
            dt,
          });
        }
        if (bannerPartnerRig) {
          updateCharacterPose(bannerPartnerRig, {
            mode: isCelebrating ? 'emote' : 'lobbyIdle',
            time: elapsed + 1.4,
            dt,
          });
        }
        if (showcaseHeroRig) {
          showcaseHeroRig.root.rotation.y = currentYaw;
          updateCharacterPose(showcaseHeroRig, {
            mode: isCelebrating ? 'victory' : isPreviewing ? 'select' : 'lobbyIdle',
            time: elapsed,
            dt,
          });
        }

        // Subtle energy animations
        bannerBackdropHalo.rotation.z = elapsed * 0.35;
        stageOuterArc.rotation.z = -elapsed * 0.45;
        stageNeonRingMat.emissiveIntensity = isCelebrating ? 2.4 + Math.sin(elapsed * 12) * 0.6 : 1.4;
        bannerParticles.rotation.y = elapsed * 0.12;
        stageParticles.rotation.y = -elapsed * 0.16;

        const viewW = window.innerWidth;
        const viewH = window.innerHeight;
        renderer.setScissorTest(false);
        renderer.clear();
        renderer.setScissorTest(true);

        // 1. Render Center Banner Dual Characters
        const bEl = bannerSlotRef.current;
        if (bEl) {
          const rect = bEl.getBoundingClientRect();
          if (rect.width > 16 && rect.height > 16) {
            const x = Math.max(0, Math.floor(rect.left));
            const y = Math.max(0, Math.floor(viewH - rect.bottom));
            const w = Math.max(1, Math.floor(Math.min(rect.width, viewW - x)));
            const h = Math.max(1, Math.floor(Math.min(rect.height, viewH - y)));
            bannerCamera.aspect = w / h;
            bannerCamera.updateProjectionMatrix();
            renderer.setViewport(x, y, w, h);
            renderer.setScissor(x, y, w, h);
            renderer.render(bannerScene, bannerCamera);
          }
        }

        // 2. Render Right Interactive Hero Showcase
        const sEl = showcaseSlotRef.current;
        if (sEl) {
          const rect = sEl.getBoundingClientRect();
          if (rect.width > 16 && rect.height > 16) {
            const x = Math.max(0, Math.floor(rect.left));
            const y = Math.max(0, Math.floor(viewH - rect.bottom));
            const w = Math.max(1, Math.floor(Math.min(rect.width, viewW - x)));
            const h = Math.max(1, Math.floor(Math.min(rect.height, viewH - y)));
            stageCamera.aspect = w / h;
            stageCamera.updateProjectionMatrix();
            renderer.setViewport(x, y, w, h);
            renderer.setScissor(x, y, w, h);
            renderer.render(stageScene, stageCamera);
          }
        }
      },
    });

    return () => {
      stopLoop();
      window.removeEventListener('resize', onResize);
      disposeObject3D(bannerScene);
      disposeObject3D(stageScene);
      bannerParticles.geometry.dispose();
      (bannerParticles.material as THREE.Material).dispose();
      stageParticles.geometry.dispose();
      (stageParticles.material as THREE.Material).dispose();
      bannerEnv.dispose();
      stageEnv.dispose();
      renderer.dispose();
    };
  }, [settings.antiAliasing, settings.autoLowEndMode, settings.graphicsPreset, settings.resolutionScale]);

  return (
    <div
      ref={mountRef}
      data-testid="lucky-royale-3d-stage"
      className="fixed inset-0 z-[2] pointer-events-none"
    />
  );
};
