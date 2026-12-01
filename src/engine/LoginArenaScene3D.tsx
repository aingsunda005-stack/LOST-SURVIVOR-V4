import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { DEFAULT_SETTINGS } from '../game/catalog';
import {
  computeAutoOptimizedSettings,
  detectDeviceCapabilities,
  isLowQualityPreset,
} from '../game/performance';
import { EquippedLoadout } from '../game/types';
import {
  applyEnvironmentMap,
  createConfiguredRenderer,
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

function makeArenaDeckTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tactical hex/grid lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Warm ember reflection patches
  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 250);
  grad.addColorStop(0, 'rgba(249, 115, 22, 0.16)');
  grad.addColorStop(0.5, 'rgba(30, 64, 175, 0.10)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function makeBokehGlowTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.42, midRgba);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface LoginSquadUnit {
  rig: CharacterRig;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseRotY: number;
  phaseOffset: number;
  poseStyle: 'heroCenter' | 'aimLeft' | 'aimRight' | 'overwatchLeft' | 'overwatchRight';
  muzzleFlash?: THREE.Mesh;
}

export const LoginArenaScene3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const caps = detectDeviceCapabilities();
    const autoSettings = computeAutoOptimizedSettings(DEFAULT_SETTINGS, caps);
    const lowQ = isSoftwareGl || isLowQualityPreset(autoSettings);
    const renderer = createConfiguredRenderer(
      container,
      {
        ...autoSettings,
        fpsLimit: Math.min(autoSettings.fpsLimit, 60) as 20 | 30 | 40 | 60,
      },
      isSoftwareGl
    );

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050914);
    scene.fog = new THREE.FogExp2(0x070d1e, 0.052);

    const envTex = applyEnvironmentMap(renderer, scene);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(39, width / Math.max(1, height), 0.1, 100);
    camera.position.set(0, 1.56, 6.15);
    camera.lookAt(0, 1.24, -0.7);

    // Cinematic Battle Royale lighting: cool cobalt moonlight + warm fire ember key
    const hemi = new THREE.HemisphereLight(0x60a5fa, 0x090d1a, 0.85);
    scene.add(hemi);

    const blueRimLight = new THREE.DirectionalLight(0x38bdf8, 2.2);
    blueRimLight.position.set(-4.5, 6.2, -5.5);
    scene.add(blueRimLight);

    const cyberRightLight = new THREE.DirectionalLight(0x818cf8, 1.45);
    cyberRightLight.position.set(5.2, 4.8, -3.5);
    scene.add(cyberRightLight);

    const heroKeyLight = new THREE.DirectionalLight(0xfff1e0, 1.55);
    heroKeyLight.position.set(2.4, 5.4, 5.2);
    heroKeyLight.castShadow = !lowQ && autoSettings.shadowQuality !== 'Off';
    heroKeyLight.shadow.mapSize.set(lowQ ? 512 : 1024, lowQ ? 512 : 1024);
    heroKeyLight.shadow.camera.near = 1;
    heroKeyLight.shadow.camera.far = 22;
    scene.add(heroKeyLight);

    const emberCenterLight = new THREE.PointLight(0xf97316, 4.6, 11, 1.6);
    emberCenterLight.position.set(-0.4, 2.05, -1.05);
    scene.add(emberCenterLight);

    const muzzleLeftLight = new THREE.PointLight(0xf59e0b, 3.2, 6.5, 1.8);
    muzzleLeftLight.position.set(-2.55, 1.35, 0.65);
    scene.add(muzzleLeftLight);

    const muzzleRightLight = new THREE.PointLight(0xf97316, 3.2, 6.5, 1.8);
    muzzleRightLight.position.set(2.55, 1.35, 0.65);
    scene.add(muzzleRightLight);

    // Futuristic Arena Deck Floor
    const deckTex = makeArenaDeckTexture();
    const deckGeo = new THREE.PlaneGeometry(46, 36);
    const deckMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: 0.42,
      metalness: 0.68,
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.rotation.x = -Math.PI / 2;
    deckMesh.receiveShadow = true;
    scene.add(deckMesh);

    // Subtle glowing radial arena ring
    const ringGeo = new THREE.RingGeometry(2.5, 2.58, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
    });
    const arenaRing = new THREE.Mesh(ringGeo, ringMat);
    arenaRing.rotation.x = -Math.PI / 2;
    arenaRing.position.set(0, 0.02, -0.5);
    scene.add(arenaRing);

    // Distant futuristic citadel monoliths & holographic spires (depth-of-field backdrop)
    const backdropGroup = new THREE.Group();
    scene.add(backdropGroup);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      roughness: 0.72,
      metalness: 0.45,
    });
    const stripBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const stripAmberMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

    const pillarSpecs: [number, number, number, number, number, boolean][] = [
      [-9.5, -10.5, 2.2, 11, 2.2, true],
      [-5.6, -12.8, 1.7, 14, 1.7, false],
      [0.0, -14.5, 3.4, 16, 2.4, true],
      [6.2, -12.4, 1.8, 13.5, 1.8, false],
      [10.2, -10.2, 2.3, 10.5, 2.1, true],
      [-12.5, -7.2, 1.5, 8.5, 1.5, false],
      [12.5, -7.0, 1.5, 8.5, 1.5, false],
    ];

    pillarSpecs.forEach(([px, pz, pw, ph, pd, useAmber], idx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), pillarMat);
      col.position.set(px, ph * 0.5 - 0.5, pz);
      backdropGroup.add(col);

      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, ph * 0.72, 0.08),
        useAmber && idx % 2 === 0 ? stripAmberMat : stripBlueMat
      );
      strip.position.set(px, ph * 0.44, pz + pd * 0.5 + 0.02);
      backdropGroup.add(strip);
    });

    // Soft out-of-focus bokeh glow planes (cinematic DoF depth atmosphere)
    const blueBokehTex = makeBokehGlowTexture(
      'rgba(125, 211, 252, 0.55)',
      'rgba(37, 99, 235, 0.22)'
    );
    const orangeBokehTex = makeBokehGlowTexture(
      'rgba(253, 186, 116, 0.6)',
      'rgba(234, 88, 12, 0.22)'
    );
    const bokehGroup = new THREE.Group();
    scene.add(bokehGroup);

    const bokehSpecs: [number, number, number, number, boolean][] = [
      [-5.2, 2.9, -7.8, 4.6, false],
      [5.4, 2.8, -7.5, 4.8, false],
      [0.0, 3.4, -8.5, 5.5, true],
      [-3.1, 1.4, -5.2, 2.8, true],
      [3.2, 1.3, -5.0, 2.9, true],
    ];
    bokehSpecs.forEach(([bx, by, bz, scale, warm]) => {
      const mat = new THREE.SpriteMaterial({
        map: warm ? orangeBokehTex : blueBokehTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: warm ? 0.55 : 0.48,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(bx, by, bz);
      sp.scale.set(scale, scale, 1);
      bokehGroup.add(sp);
    });

    // 5 Animated 3D Battle Royale Characters (Original LAST SURVIVOR fighters)
    const buildSquadUnit = (spec: {
      equipped: EquippedLoadout;
      weaponId: string;
      weaponSkinId: string;
      x: number;
      y: number;
      z: number;
      rotY: number;
      scale: number;
      poseStyle: LoginSquadUnit['poseStyle'];
      phaseOffset: number;
      withMuzzleFlash?: boolean;
    }): LoginSquadUnit => {
      const rig = createCharacterRig(spec.equipped, true);
      rig.root.position.set(spec.x, spec.y, spec.z);
      rig.root.rotation.y = spec.rotY;
      rig.root.scale.setScalar(spec.scale);

      const weapon = createWeaponMesh(spec.weaponId, spec.weaponSkinId, 'scope_2x');
      weapon.rotation.set(Math.PI / 2, 0, 0);
      rig.weaponMount.add(weapon);

      let muzzleFlash: THREE.Mesh | undefined;
      if (spec.withMuzzleFlash) {
        const flashGeo = new THREE.ConeGeometry(0.12, 0.36, 7);
        const flashMat = new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
        muzzleFlash.rotation.x = Math.PI / 2;
        muzzleFlash.position.set(0, 0.04, 0.92);
        rig.weaponMount.add(muzzleFlash);
      }

      scene.add(rig.root);
      return {
        rig,
        baseX: spec.x,
        baseY: spec.y,
        baseZ: spec.z,
        baseRotY: spec.rotY,
        phaseOffset: spec.phaseOffset,
        poseStyle: spec.poseStyle,
        muzzleFlash,
      };
    };

    const squadUnits: LoginSquadUnit[] = [
      // 1. Center Main Hero behind PILIH AKUN panel holding fiery rifle
      buildSquadUnit({
        equipped: {
          characterId: 'char_kael',
          topId: 'top_incubator_prism',
          pantsId: 'pants_shadow_strike',
          shoesId: 'shoes_shadow_strike',
          hatId: 'hat_shadow_hair',
          weaponSkinId: 'wskin_solar_flare',
          emoteId: 'emote_salute',
          backpackId: 'pack_standard',
          parachuteId: 'chute_vanguard',
          vehicleId: 'veh_sandrunner',
        },
        weaponId: 'vx47',
        weaponSkinId: 'wskin_solar_flare',
        x: 0.0,
        y: 0.04,
        z: -1.55,
        rotY: 0.06,
        scale: 1.08,
        poseStyle: 'heroCenter',
        phaseOffset: 0.2,
      }),
      // 2. Upper-Left Female Sniper
      buildSquadUnit({
        equipped: {
          characterId: 'char_nyx',
          topId: 'top_valkyrie_violet',
          pantsId: 'pants_cobalt_strike',
          shoesId: 'shoes_combat',
          hatId: 'hat_valkyrie_ponytail',
          weaponSkinId: 'wskin_cobalt_dragon',
          emoteId: 'emote_salute',
          backpackId: 'pack_standard',
          parachuteId: 'chute_vanguard',
          vehicleId: 'veh_sandrunner',
        },
        weaponId: 'longbow9',
        weaponSkinId: 'wskin_cobalt_dragon',
        x: -2.55,
        y: 0.28,
        z: -1.25,
        rotY: 0.52,
        scale: 0.98,
        poseStyle: 'overwatchLeft',
        phaseOffset: 1.3,
        withMuzzleFlash: true,
      }),
      // 3. Lower-Left Male SMG Enforcer
      buildSquadUnit({
        equipped: {
          characterId: 'char_raze',
          topId: 'top_shadow_strike',
          pantsId: 'pants_shadow_strike',
          shoesId: 'shoes_titan_greaves',
          hatId: 'hat_shadow_hair',
          weaponSkinId: 'wskin_factory',
          emoteId: 'emote_salute',
          backpackId: 'pack_standard',
          parachuteId: 'chute_vanguard',
          vehicleId: 'veh_sandrunner',
        },
        weaponId: 'kestrel9',
        weaponSkinId: 'wskin_factory',
        x: -1.85,
        y: -0.02,
        z: 0.55,
        rotY: -0.48,
        scale: 1.03,
        poseStyle: 'aimLeft',
        phaseOffset: 2.1,
        withMuzzleFlash: true,
      }),
      // 4. Lower-Right Female Assault Fighter
      buildSquadUnit({
        equipped: {
          characterId: 'char_lyra',
          topId: 'top_crimson_warden',
          pantsId: 'pants_tactical',
          shoesId: 'shoes_combat',
          hatId: 'hat_valkyrie_ponytail',
          weaponSkinId: 'wskin_sakura_blossom',
          emoteId: 'emote_salute',
          backpackId: 'pack_standard',
          parachuteId: 'chute_vanguard',
          vehicleId: 'veh_sandrunner',
        },
        weaponId: 'vx47',
        weaponSkinId: 'wskin_sakura_blossom',
        x: 1.88,
        y: -0.02,
        z: 0.52,
        rotY: 0.45,
        scale: 1.02,
        poseStyle: 'aimRight',
        phaseOffset: 3.05,
        withMuzzleFlash: true,
      }),
      // 5. Upper-Right Male Rifleman
      buildSquadUnit({
        equipped: {
          characterId: 'char_kael',
          topId: 'top_arctic_ops',
          pantsId: 'pants_cobalt_strike',
          shoesId: 'shoes_combat',
          hatId: 'hat_shadow_hair',
          weaponSkinId: 'wskin_factory',
          emoteId: 'emote_salute',
          backpackId: 'pack_standard',
          parachuteId: 'chute_vanguard',
          vehicleId: 'veh_sandrunner',
        },
        weaponId: 'brimstone12',
        weaponSkinId: 'wskin_factory',
        x: 2.52,
        y: 0.25,
        z: -1.18,
        rotY: -0.55,
        scale: 0.99,
        poseStyle: 'overwatchRight',
        phaseOffset: 4.1,
      }),
    ];

    // Instanced Drifting Sakura Petals
    const PETAL_COUNT = lowQ ? 24 : 60;
    const petalGeo = new THREE.PlaneGeometry(0.085, 0.055);
    const petalMat = new THREE.MeshBasicMaterial({
      color: 0xf9a8d4,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, PETAL_COUNT);
    const petalSeeds = Array.from({ length: PETAL_COUNT }, (_, i) => ({
      x: (Math.sin(i * 19.3) * 0.5 + (Math.random() - 0.5) * 0.5) * 8.5,
      y: 0.4 + Math.random() * 4.2,
      z: -3.2 + Math.random() * 6.4,
      speedY: 0.28 + Math.random() * 0.35,
      swayAmp: 0.35 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      spin: 0.8 + Math.random() * 1.4,
      scale: 0.7 + Math.random() * 0.75,
    }));
    scene.add(petalInst);

    // Instanced Rising Fire Embers
    const EMBER_COUNT = lowQ ? 28 : 68;
    const emberGeo = new THREE.OctahedronGeometry(0.028, 0);
    const emberMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const emberInst = new THREE.InstancedMesh(emberGeo, emberMat, EMBER_COUNT);
    const emberSeeds = Array.from({ length: EMBER_COUNT }, () => ({
      x: (Math.random() - 0.5) * 8.4,
      y: Math.random() * 4.2,
      z: -2.6 + Math.random() * 5.6,
      speedY: 0.45 + Math.random() * 0.75,
      driftX: (Math.random() - 0.5) * 0.32,
      phase: Math.random() * Math.PI * 2,
      scale: 0.55 + Math.random() * 1.1,
    }));
    const emberColor = new THREE.Color();
    for (let i = 0; i < EMBER_COUNT; i++) {
      emberColor.setHSL(0.05 + (i % 5) * 0.015, 0.96, 0.58);
      emberInst.setColorAt(i, emberColor);
    }
    if (emberInst.instanceColor) emberInst.instanceColor.needsUpdate = true;
    scene.add(emberInst);

    // Pre-allocated scratch math objects (zero allocations in animation loop)
    const dummy = new THREE.Object3D();
    let disposed = false;

    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);
    window.addEventListener('resize', handleResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const stopLoop = createManagedFrameLoop({
      renderer,
      isSoftwareGl,
      getTargetFps: () => Math.min(autoSettings.fpsLimit || 40, 60),
      onFrame: (dt, elapsed) => {
        // Subtle atmospheric camera drift around center stage
        camera.position.x = Math.sin(elapsed * 0.24) * 0.14;
        camera.position.y = 1.56 + Math.sin(elapsed * 0.36) * 0.04;
        camera.lookAt(0, 1.24, -0.7);

        // Flickering ember & muzzle lights
        emberCenterLight.intensity = 4.2 + Math.sin(elapsed * 6.8) * 0.75 + Math.cos(elapsed * 11.4) * 0.35;
        muzzleLeftLight.intensity = 2.6 + Math.max(0, Math.sin(elapsed * 14.2)) * 2.2;
        muzzleRightLight.intensity = 2.6 + Math.max(0, Math.cos(elapsed * 12.7)) * 2.2;

        // Update 5 Battle Royale character idle & combat aim poses
        for (let i = 0; i < squadUnits.length; i++) {
          const u = squadUnits[i];
          const t = elapsed + u.phaseOffset;
          updateCharacterPose(u.rig, {
            mode: 'lobbyIdle',
            time: t,
            dt,
            aiming: u.poseStyle === 'aimLeft' || u.poseStyle === 'aimRight',
          });

          if (u.poseStyle === 'heroCenter') {
            u.rig.rightArm.rotation.x = -0.95 + Math.sin(t * 1.8) * 0.04;
            u.rig.rightForearm.rotation.x = -0.78;
            u.rig.rightArm.rotation.z = -0.25;
            u.rig.weaponMount.rotation.x = -0.35;
            u.rig.leftArm.rotation.x = -0.28;
            u.rig.head.rotation.y = Math.sin(t * 0.65) * 0.08;
          } else if (u.poseStyle === 'overwatchLeft') {
            u.rig.rightArm.rotation.x = -0.82 + Math.sin(t * 2.1) * 0.03;
            u.rig.rightForearm.rotation.x = -0.68;
            u.rig.leftArm.rotation.x = -0.75;
            u.rig.head.rotation.y = 0.28 + Math.sin(t * 0.8) * 0.07;
          } else if (u.poseStyle === 'overwatchRight') {
            u.rig.rightArm.rotation.x = -0.72 + Math.sin(t * 1.9) * 0.04;
            u.rig.rightArm.rotation.y = -0.22;
            u.rig.rightForearm.rotation.x = -0.95;
            u.rig.head.rotation.y = -0.24 + Math.sin(t * 0.7) * 0.07;
          } else if (u.poseStyle === 'aimLeft' || u.poseStyle === 'aimRight') {
            u.rig.rightArm.rotation.x = -1.18 + Math.sin(t * 3.2) * 0.03;
            u.rig.rightForearm.rotation.x = -0.32;
            u.rig.leftArm.rotation.x = -1.05;
            u.rig.leftForearm.rotation.x = -0.44;
            u.rig.head.rotation.y = u.poseStyle === 'aimLeft' ? -0.18 : 0.18;
          }

          if (u.muzzleFlash) {
            const pulse = Math.max(0, Math.sin(elapsed * 16 + i * 2.1));
            const flashMat = u.muzzleFlash.material as THREE.MeshBasicMaterial;
            flashMat.opacity = 0.2 + pulse * 0.72;
            const sc = 0.65 + pulse * 0.65;
            u.muzzleFlash.scale.set(sc, sc, 0.8 + pulse * 0.8);
          }
        }

        // Animate Sakura petals (wind drift from left-top to right-bottom)
        for (let i = 0; i < PETAL_COUNT; i++) {
          const s = petalSeeds[i];
          const py = ((s.y - elapsed * s.speedY) % 4.6 + 4.6) % 4.6;
          const px =
            ((s.x + elapsed * 0.48 + Math.sin(elapsed * 1.4 + s.phase) * s.swayAmp + 5) % 10) - 5;
          dummy.position.set(px, py, s.z);
          dummy.rotation.set(
            elapsed * s.spin + s.phase,
            elapsed * s.spin * 0.7,
            Math.sin(elapsed * 1.6 + s.phase) * 0.8
          );
          dummy.scale.setScalar(s.scale);
          dummy.updateMatrix();
          petalInst.setMatrixAt(i, dummy.matrix);
        }
        petalInst.instanceMatrix.needsUpdate = true;

        // Animate Rising Fire Embers
        for (let i = 0; i < EMBER_COUNT; i++) {
          const s = emberSeeds[i];
          const ey = (s.y + elapsed * s.speedY) % 4.4;
          const ex = s.x + Math.sin(elapsed * 2.2 + s.phase) * 0.22 + s.driftX * (ey * 0.35);
          dummy.position.set(ex, ey, s.z);
          dummy.rotation.set(elapsed * 2.1 + s.phase, elapsed * 1.7, 0);
          const flicker = s.scale * (0.65 + 0.45 * Math.sin(elapsed * 9 + s.phase));
          dummy.scale.setScalar(flicker);
          dummy.updateMatrix();
          emberInst.setMatrixAt(i, dummy.matrix);
        }
        emberInst.instanceMatrix.needsUpdate = true;

        renderer.render(scene, camera);
      },
    });

    return () => {
      disposed = true;
      stopLoop();
      resizeObs.disconnect();
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      squadUnits.forEach((u) => {
        disposeObject3D(u.rig.root);
      });
      disposeObject3D(deckMesh);
      disposeObject3D(arenaRing);
      disposeObject3D(backdropGroup);
      bokehGroup.children.forEach((c) => {
        const sp = c as THREE.Sprite;
        sp.material.dispose();
      });
      blueBokehTex.dispose();
      orangeBokehTex.dispose();
      deckTex.dispose();
      petalGeo.dispose();
      petalMat.dispose();
      emberGeo.dispose();
      emberMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden bg-[#050914] bg-[radial-gradient(ellipse_at_50%_38%,rgba(249,115,22,0.20)_0%,rgba(37,99,235,0.18)_40%,rgba(5,9,20,1)_85%)]"
    >
      <div
        ref={mountRef}
        className={`w-full h-full transition-opacity duration-500 ${
          contextLost ? 'opacity-20' : 'opacity-100'
        }`}
      />
      {/* Subtle top-bottom vignette framing only (zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(180deg,rgba(4,7,16,0.58)_0%,rgba(4,7,16,0.08)_26%,rgba(4,7,16,0.14)_74%,rgba(4,7,16,0.72)_100%)]" />
    </div>
  );
};
