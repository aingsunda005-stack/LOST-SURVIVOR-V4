import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { isLowQualityPreset } from '../game/performance';
import { EquippedLoadout, PartyMember, PlayerSettings } from '../game/types';
import {
  applyEnvironmentMap,
  createConfiguredRenderer,
  createManagedFrameLoop,
  detectSoftwareWebGL,
  getEffectiveTextureSize,
  makeRockTexture,
  makeSakuraBannerTexture,
  makeSakuraCourtyardTexture,
  makeWoodPlankTexture,
} from './threeHelpers';
import {
  CharacterRig,
  createCharacterRig,
  createPetMesh,
  createWeaponMesh,
  disposeObject3D,
  updateCharacterPose,
  updatePetAnimation,
} from './threeModels';

export interface LobbySlotProjection {
  xPct: number;
  yPct: number;
  visible: boolean;
}

interface LobbyScene3DProps {
  equipped: EquippedLoadout;
  partyMembers: PartyMember[];
  localUid: string;
  settings: PlayerSettings;
  previewWeaponId?: string;
  triggerActionPulse?: number;
  emotePulse?: number;
  resetCameraPulse?: number;
  onCharacterTap?: () => void;
  onSlotProjections?: (slots: LobbySlotProjection[]) => void;
}

export const LobbyScene3D: React.FC<LobbyScene3DProps> = ({
  equipped,
  partyMembers,
  localUid,
  settings,
  previewWeaponId = 'sakura_katana',
  triggerActionPulse = 0,
  emotePulse = 0,
  resetCameraPulse = 0,
  onCharacterTap,
  onSlotProjections,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const equippedRef = useRef(equipped);
  const partyRef = useRef(partyMembers);
  const localUidRef = useRef(localUid);
  const previewWeaponRef = useRef(previewWeaponId);
  const pulseEndRef = useRef(0);
  const emoteEndRef = useRef(0);
  const resetCamRef = useRef(0);
  const tapCbRef = useRef(onCharacterTap);
  const slotProjCbRef = useRef(onSlotProjections);
  const rebuildFlagRef = useRef(true);
  const settingsRef = useRef(settings);

  equippedRef.current = equipped;
  partyRef.current = partyMembers;
  localUidRef.current = localUid;
  previewWeaponRef.current = previewWeaponId;
  tapCbRef.current = onCharacterTap;
  slotProjCbRef.current = onSlotProjections;
  settingsRef.current = settings;

  useEffect(() => {
    rebuildFlagRef.current = true;
  }, [
    equipped.characterId,
    equipped.topId,
    equipped.pantsId,
    equipped.shoesId,
    equipped.hatId,
    equipped.backpackId,
    equipped.weaponSkinId,
    equipped.petId,
    previewWeaponId,
    partyMembers.length,
    partyMembers.map((m) => `${m.uid}:${m.characterId}`).join(','),
  ]);

  useEffect(() => {
    if (triggerActionPulse > 0) {
      pulseEndRef.current = performance.now() + 1650;
    }
  }, [triggerActionPulse]);

  useEffect(() => {
    if (emotePulse > 0) {
      emoteEndRef.current = performance.now() + 2400;
    }
  }, [emotePulse]);

  useEffect(() => {
    if (resetCameraPulse > 0) {
      resetCamRef.current = resetCameraPulse;
    }
  }, [resetCameraPulse]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const lowQ = isLowQualityPreset(settings);
    const texSize = getEffectiveTextureSize(settings, isSoftwareGl);
    const renderer = createConfiguredRenderer(container, settings, isSoftwareGl);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x130d24);
    scene.fog = new THREE.FogExp2(0x1b1233, 0.022);

    const envTex = applyEnvironmentMap(renderer, scene, lowQ || isSoftwareGl);

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      140
    );
    camera.position.set(0, 1.92, 5.45);
    camera.lookAt(0, 1.08, -0.4);

    // Night Sakura Lighting: Cool Moon Key + Pink Sakura Fill + Warm Lantern Glow
    const hemi = new THREE.HemisphereLight(0xfbcfe8, 0x161028, 0.92);
    scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0xe0e7ff, 1.85);
    moonKey.position.set(4.5, 8.5, 5.5);
    moonKey.castShadow = !isSoftwareGl && !lowQ && settings.shadowQuality !== 'Off';
    const shadowRes = settings.shadowQuality === 'High' ? 1024 : 512;
    moonKey.shadow.mapSize.set(shadowRes, shadowRes);
    moonKey.shadow.camera.near = 1;
    moonKey.shadow.camera.far = 26;
    const sd = 6.5;
    moonKey.shadow.camera.left = -sd;
    moonKey.shadow.camera.right = sd;
    moonKey.shadow.camera.top = sd;
    moonKey.shadow.camera.bottom = -sd;
    moonKey.shadow.bias = -0.0005;
    scene.add(moonKey);

    const sakuraRim = new THREE.DirectionalLight(0xf472b6, 1.45);
    sakuraRim.position.set(-5.2, 3.8, -4.5);
    scene.add(sakuraRim);

    const purpleFill = new THREE.PointLight(0xa855f7, 2.6, 14);
    purpleFill.position.set(0, 2.8, 2.2);
    scene.add(purpleFill);

    const lanternWarmLight = new THREE.PointLight(0xfb7185, 2.4, 14);
    lanternWarmLight.position.set(-2.5, 3.2, -3.5);
    scene.add(lanternWarmLight);

    const envGroup = new THREE.Group();
    scene.add(envGroup);

    // 1. Starfield & Large Full Moon + Mountain Silhouettes
    const starCount = isSoftwareGl || lowQ ? 90 : 220;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 90;
      starPositions[i * 3 + 1] = 6 + Math.random() * 28;
      starPositions[i * 3 + 2] = -22 - Math.random() * 34;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfef2f8, size: 0.14, transparent: true, opacity: 0.72 })
    );
    envGroup.add(stars);

    const moonMesh = new THREE.Mesh(
      new THREE.CircleGeometry(3.6, 36),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7, fog: false })
    );
    moonMesh.position.set(4.3, 8.8, -32);
    envGroup.add(moonMesh);

    const moonHalo = new THREE.Mesh(
      new THREE.CircleGeometry(5.6, 36),
      new THREE.MeshBasicMaterial({
        color: 0xfbcfe8,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        fog: false,
      })
    );
    moonHalo.position.set(4.3, 8.8, -32.2);
    envGroup.add(moonHalo);

    const ridgeMatFar = new THREE.MeshBasicMaterial({ color: 0x1e1638 });
    const ridgeMatNear = new THREE.MeshBasicMaterial({ color: 0x17102c });
    [
      [-18, 3.5, -31, 14, 9, ridgeMatFar],
      [-5, 4.8, -33, 17, 11, ridgeMatFar],
      [12, 4.2, -31, 16, 10, ridgeMatFar],
      [25, 3.2, -30, 13, 8.5, ridgeMatFar],
      [-14, 2.2, -23, 11, 6.2, ridgeMatNear],
      [15, 2.4, -22, 12, 6.5, ridgeMatNear],
    ].forEach(([mx, my, mz, mw, mh, mat]) => {
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(mw as number, mh as number, 5),
        mat as THREE.Material
      );
      m.position.set(mx as number, my as number, mz as number);
      m.rotation.y = 0.4;
      envGroup.add(m);
    });

    // 2. Reflective Moonlit Lake with Animated Shader Ripples
    const lakeUniforms = { uTime: { value: 0 } };
    const lakeMat = new THREE.MeshStandardMaterial({
      color: 0x161b33,
      roughness: 0.14,
      metalness: 0.72,
    });
    lakeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = lakeUniforms.uTime;
      shader.vertexShader =
        `
        varying vec2 vLakeUv;
        ` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vLakeUv = uv;
          `
        );
      shader.fragmentShader =
        `
        uniform float uTime;
        varying vec2 vLakeUv;
        ` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>
          vec2 lakeUv = vLakeUv;
          float r1 = sin(lakeUv.x * 48.0 + uTime * 1.4) * cos(lakeUv.y * 38.0 - uTime * 1.1);
          float moonColumn = exp(-pow((lakeUv.x - 0.58) * 7.2, 2.0));
          float sakuraGlow = exp(-pow((lakeUv.x - 0.34) * 4.5, 2.0)) * 0.4;
          vec3 shimmer = vec3(0.95, 0.88, 0.78) * moonColumn * (0.28 + 0.24 * r1);
          vec3 pinkTint = vec3(0.95, 0.42, 0.72) * (sakuraGlow + 0.08 * max(0.0, r1));
          diffuseColor.rgb += shimmer + pinkTint;
          `
        );
    };
    const lakePlane = new THREE.Mesh(new THREE.PlaneGeometry(72, 32), lakeMat);
    lakePlane.rotation.x = -Math.PI / 2;
    lakePlane.position.set(0, -0.16, -15.5);
    lakePlane.receiveShadow = true;
    envGroup.add(lakePlane);

    // 3. Foreground Stone/Sand Temple Courtyard + Stepping Stones
    const courtyardTex = makeSakuraCourtyardTexture();
    courtyardTex.repeat.set(4, 3);
    courtyardTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const courtyardMat = new THREE.MeshStandardMaterial({
      map: courtyardTex,
      roughness: 0.88,
      metalness: 0.05,
    });
    const courtyard = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 0.32, 36), courtyardMat);
    courtyard.scale.set(1.25, 1, 0.78);
    courtyard.position.set(0, -0.14, 2.8);
    courtyard.receiveShadow = moonKey.castShadow;
    envGroup.add(courtyard);

    const rockTex = makeRockTexture(texSize);
    const rockMat = new THREE.MeshStandardMaterial({
      map: rockTex,
      color: 0x475569,
      roughness: 0.85,
      metalness: 0.08,
    });
    const steppingStones: [number, number, number][] = [
      [0, 0.02, 1.35],
      [-0.85, 0.02, 1.95],
      [1.05, 0.02, 1.75],
      [-1.75, 0.02, 0.75],
      [1.85, 0.02, -0.25],
      [2.55, 0.02, -1.3],
    ];
    steppingStones.forEach(([sx, sy, sz], i) => {
      const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.055, 7), rockMat);
      stone.scale.set(1.15, 1, 0.82);
      stone.position.set(sx, sy, sz);
      stone.rotation.y = i * 0.7;
      stone.receiveShadow = true;
      envGroup.add(stone);
    });

    // Shoreline boulders
    [
      [-3.8, -0.05, -2.5, 0.75],
      [-2.1, -0.06, -3.1, 0.55],
      [-0.5, -0.06, -3.25, 0.62],
      [1.2, -0.06, -3.15, 0.58],
      [4.5, -0.05, -2.3, 0.82],
    ].forEach(([rx, ry, rz, s], idx) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
      rock.scale.set(1.4, 0.65, 1.1);
      rock.position.set(rx, ry, rz);
      rock.rotation.y = idx * 1.1;
      envGroup.add(rock);
    });

    // Subtle glowing pad under Main Character & 2 behind Friend Slots
    const mainHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.78, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf472b6,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      })
    );
    mainHalo.rotation.x = -Math.PI / 2;
    mainHalo.position.set(0, 0.025, 0);
    envGroup.add(mainHalo);

    const friendSlotCoords: [number, number, number][] = [
      [-2.4, 0.025, -1.25],
      [-1.18, 0.025, -1.75],
    ];
    friendSlotCoords.forEach(([fx, fy, fz]) => {
      const pad = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.49, 24),
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
        })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(fx, fy, fz);
      envGroup.add(pad);
    });

    // 4. Japanese Temple / Shrine (Left-Back)
    const shrineGroup = new THREE.Group();
    shrineGroup.position.set(-5.8, -0.1, -9.2);
    shrineGroup.rotation.y = 0.28;
    envGroup.add(shrineGroup);

    const darkTimberMat = new THREE.MeshStandardMaterial({ color: 0x281719, roughness: 0.75 });
    const shojiMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xfb923c,
      emissiveIntensity: 0.65,
      roughness: 0.4,
    });
    const pagodaRoofMat = new THREE.MeshStandardMaterial({
      color: 0x1e2538,
      roughness: 0.52,
      metalness: 0.25,
    });
    const vermilionMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.42,
      metalness: 0.22,
    });

    const shrineBase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.55, 4.4), rockMat);
    shrineBase.position.y = 0.25;
    const shrineBody = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 3.6), darkTimberMat);
    shrineBody.position.y = 1.6;
    const shojiFront = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 0.08), shojiMat);
    shojiFront.position.set(0, 1.55, 1.82);
    const roofTier1 = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.15, 4), pagodaRoofMat);
    roofTier1.rotation.y = Math.PI / 4;
    roofTier1.position.y = 3.2;
    const roofTier2 = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.05, 4), pagodaRoofMat);
    roofTier2.rotation.y = Math.PI / 4;
    roofTier2.position.y = 4.25;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.75, 8), vermilionMat);
    finial.position.y = 4.95;
    shrineGroup.add(shrineBase, shrineBody, shojiFront, roofTier1, roofTier2, finial);

    [-1.8, -0.6, 0.6, 1.8].forEach((lx) => {
      const eaveLantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xff8a7a })
      );
      eaveLantern.position.set(lx, 2.45, 2.0);
      shrineGroup.add(eaveLantern);
    });

    // 5. Red Arched Bridge & Vermilion Torii Gate (Right-Back)
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(3.2, -0.05, -5.6);
    bridgeGroup.rotation.y = -0.35;
    envGroup.add(bridgeGroup);

    const plankTex = makeWoodPlankTexture(texSize);
    const bridgeDeckMat = new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.72 });
    const bridgeSegments = 9;
    for (let i = 0; i < bridgeSegments; i++) {
      const t = (i / (bridgeSegments - 1)) * 2 - 1;
      const bz = -i * 0.56;
      const by = (1 - t * t) * 0.68;
      const slope = -t * 0.28;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.52), bridgeDeckMat);
      plank.position.set(0, by, bz);
      plank.rotation.x = slope;
      bridgeGroup.add(plank);

      [-0.98, 0.98].forEach((rx) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.1), vermilionMat);
        post.position.set(rx, by + 0.28, bz);
        bridgeGroup.add(post);
      });
    }

    const toriiGroup = new THREE.Group();
    toriiGroup.position.set(4.2, -0.1, -11.4);
    toriiGroup.rotation.y = -0.22;
    envGroup.add(toriiGroup);

    [-1.75, 1.75].forEach((tx) => {
      const baseStone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.65, 12), rockMat);
      baseStone.position.set(tx, 0.32, 0);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 4.6, 12), vermilionMat);
      col.position.set(tx, 2.6, 0);
      toriiGroup.add(baseStone, col);
    });
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 0.36), vermilionMat);
    kasagi.position.set(0, 4.85, 0);
    const kasagiCap = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, 0.42), darkTimberMat);
    kasagiCap.position.set(0, 5.02, 0);
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, 0.22), vermilionMat);
    nuki.position.set(0, 4.05, 0);
    const gakuzuka = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 0.24), darkTimberMat);
    gakuzuka.position.set(0, 4.45, 0);
    toriiGroup.add(kasagi, kasagiCap, nuki, gakuzuka);

    // 6. Large Sakura Trees (Left & Right) with Wind-Swaying Blossom Canopies
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x2b1d24, roughness: 0.9 });
    const sakuraCanopyLight = new THREE.MeshStandardMaterial({
      color: 0xfbcfe8,
      emissive: 0x831843,
      emissiveIntensity: 0.28,
      roughness: 0.72,
    });
    const sakuraCanopyDeep = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0x9d174d,
      emissiveIntensity: 0.32,
      roughness: 0.72,
    });

    const swayingCanopies: THREE.Object3D[] = [];
    const buildSakuraTree = (tx: number, tz: number, scale: number, flip: number) => {
      const tree = new THREE.Group();
      tree.position.set(tx, -0.1, tz);
      tree.scale.setScalar(scale);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 3.6, 10), barkMat);
      trunk.position.y = 1.8;
      trunk.rotation.z = flip * 0.16;
      trunk.castShadow = !isSoftwareGl;
      tree.add(trunk);

      const branchOffsets: [number, number, number, number][] = [
        [-flip * 1.15, 3.4, 0.3, 0.55 * flip],
        [flip * 0.85, 3.6, -0.25, -0.45 * flip],
        [-flip * 0.4, 4.1, 0.5, 0.25 * flip],
      ];
      branchOffsets.forEach(([bx, by, bz, rz]) => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 2.4, 8), barkMat);
        b.position.set(bx, by, bz);
        b.rotation.z = rz;
        tree.add(b);
      });

      const canopyGroup = new THREE.Group();
      const puffs: [number, number, number, number, boolean][] = [
        [-flip * 1.4, 4.3, 0.35, 1.35, false],
        [-flip * 0.3, 4.85, 0.15, 1.55, true],
        [flip * 0.95, 4.45, -0.2, 1.28, false],
        [-flip * 2.1, 3.7, 0.55, 1.05, true],
        [flip * 0.2, 4.15, 0.85, 1.1, false],
        [-flip * 0.9, 5.1, -0.35, 1.15, true],
      ];
      puffs.forEach(([px, py, pz, r, isLight]) => {
        const puff = new THREE.Mesh(
          new THREE.IcosahedronGeometry(r, 1),
          isLight ? sakuraCanopyLight : sakuraCanopyDeep
        );
        puff.scale.set(1.25, 0.78, 1.15);
        puff.position.set(px, py, pz);
        canopyGroup.add(puff);
      });
      tree.add(canopyGroup);
      swayingCanopies.push(canopyGroup);
      envGroup.add(tree);
    };

    buildSakuraTree(-5.2, -2.5, 1.15, -1);
    buildSakuraTree(5.4, -2.8, 1.12, 1);

    // 7. Glowing Chochin Lanterns Overhead + Stone Toro Lanterns + Sakura Banners
    const swayingLanterns: THREE.Group[] = [];
    const lanternColors = [0xff6b6b, 0xf472b6, 0xfb7185, 0xfda4af];
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const lx = THREE.MathUtils.lerp(-4.6, 4.6, t);
      const sag = Math.sin(t * Math.PI) * 0.55;
      const ly = 3.75 - sag;
      const lz = -1.8 - Math.sin(t * Math.PI) * 1.1;

      const lGroup = new THREE.Group();
      lGroup.position.set(lx, ly, lz);
      const col = lanternColors[i % lanternColors.length];
      const lanternBody = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 10),
        new THREE.MeshBasicMaterial({ color: col })
      );
      lanternBody.scale.set(0.85, 1.28, 0.85);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.05, 10), darkTimberMat);
      capTop.position.y = 0.27;
      const capBot = capTop.clone();
      capBot.position.y = -0.27;
      lGroup.add(lanternBody, capTop, capBot);
      envGroup.add(lGroup);
      swayingLanterns.push(lGroup);
    }

    // Stone Toro ground lanterns
    const buildStoneToro = (tx: number, tz: number) => {
      const toro = new THREE.Group();
      toro.position.set(tx, 0, tz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.25, 6), rockMat);
      base.position.y = 0.12;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 6), rockMat);
      post.position.y = 0.58;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.26, 0.26),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      box.position.y = 1.05;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 6), rockMat);
      roof.position.y = 1.3;
      toro.add(base, post, box, roof);
      envGroup.add(toro);
    };
    buildStoneToro(-3.65, -1.65);
    buildStoneToro(4.1, -1.9);

    // Sakura Festival Banners (foreground-left & foreground-right)
    const bannerTex = makeSakuraBannerTexture();
    const bannerMat = new THREE.MeshStandardMaterial({
      map: bannerTex,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const swayingBanners: THREE.Mesh[] = [];
    [
      [-3.35, 1.35, 0.28],
      [-2.75, 1.9, 0.35],
      [3.35, 1.25, -0.32],
    ].forEach(([bx, bz, ry]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.95, 8), darkTimberMat);
      pole.position.set(bx, 0.95, bz);
      const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 6), darkTimberMat);
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.set(bx, 1.82, bz);
      crossbar.rotation.y = ry;

      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 1.05), bannerMat);
      cloth.position.set(bx, 1.28, bz);
      cloth.rotation.y = ry;
      envGroup.add(pole, crossbar, cloth);
      swayingBanners.push(cloth);
    });

    // 8. Drifting Mist Planes Over Lake (skipped in Low-End Mode)
    const mistPlanes: THREE.Mesh[] = [];
    if (!lowQ) {
      const mistMat = new THREE.MeshBasicMaterial({
        color: 0xc4b5fd,
        transparent: true,
        opacity: 0.075,
        depthWrite: false,
      });
      [-4, 2.5].forEach((mx, idx) => {
        const mist = new THREE.Mesh(new THREE.PlaneGeometry(16, 4.5), mistMat);
        mist.rotation.x = -Math.PI / 2;
        mist.position.set(mx, 0.14 + idx * 0.12, -8.5 - idx * 3.5);
        envGroup.add(mist);
        mistPlanes.push(mist);
      });
    }

    // 9. Instanced Falling & Drifting Sakura Petals
    const petalCount = isSoftwareGl || lowQ ? 45 : 140;
    const petalGeo = new THREE.PlaneGeometry(0.095, 0.058);
    const petalMat = new THREE.MeshBasicMaterial({
      color: 0xfbcfe8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const petalInstanced = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
    const petalData = Array.from({ length: petalCount }, () => ({
      x: (Math.random() - 0.5) * 14,
      y: 0.2 + Math.random() * 7.5,
      z: -6.5 + Math.random() * 10.5,
      vy: 0.42 + Math.random() * 0.55,
      vx: 0.18 + Math.random() * 0.32,
      phase: Math.random() * Math.PI * 2,
      spin: 1.4 + Math.random() * 2.2,
    }));
    const dummy = new THREE.Object3D();
    envGroup.add(petalInstanced);

    // 10. Squad Character + Pet Container
    const squadRoot = new THREE.Group();
    scene.add(squadRoot);

    let mainRig: CharacterRig | null = null;
    let petMesh: THREE.Group | null = null;
    const teammateRigs: CharacterRig[] = [];

    const rebuildSquad = () => {
      while (squadRoot.children.length > 0) {
        const child = squadRoot.children[0];
        squadRoot.remove(child);
        disposeObject3D(child);
      }
      teammateRigs.length = 0;

      mainRig = createCharacterRig(equippedRef.current, false);
      mainRig.root.position.set(0, 0.04, 0);
      const weapon = createWeaponMesh(
        previewWeaponRef.current || 'sakura_katana',
        equippedRef.current.weaponSkinId,
        'scope_1x'
      );
      mainRig.weaponMount.add(weapon);
      squadRoot.add(mainRig.root);

      // Equipped 3D Pet hovering beside main character
      petMesh = createPetMesh(equippedRef.current.petId || 'pet_kitsune_drone');
      petMesh.position.set(0.86, 0.92, 0.25);
      squadRoot.add(petMesh);

      const others = partyRef.current.filter((m) => m.uid !== localUidRef.current).slice(0, 3);
      const offsets: [number, number, number][] = [
        [-2.4, 0.03, -1.25],
        [-1.18, 0.03, -1.75],
        [2.05, 0.03, -1.35],
      ];
      others.forEach((m, idx) => {
        const off = offsets[idx] || [2.05, 0.03, -1.35];
        const rig = createCharacterRig(
          {
            ...equippedRef.current,
            characterId: m.characterId || 'char_nyx',
            topId: idx === 0 ? 'top_sakura_ronin' : 'top_booyah_sakura',
            hatId: idx === 0 ? 'hat_valkyrie_ponytail' : 'hat_none',
          },
          true
        );
        rig.root.position.set(off[0], off[1], off[2]);
        rig.root.rotation.y = off[0] < 0 ? 0.24 : -0.24;
        const w = createWeaponMesh('kestrel9', 'wskin_factory');
        rig.weaponMount.add(w);
        squadRoot.add(rig.root);
        teammateRigs.push(rig);
      });
      rebuildFlagRef.current = false;
    };

    rebuildSquad();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let dragActive = false;
    let dragMoved = false;
    let lastX = 0;
    let lastY = 0;
    let targetYaw = 0.16;
    let currentYaw = 0.16;
    let targetCamY = 1.92;
    let currentCamY = 1.92;
    let targetCamZ = 5.45;
    let currentCamZ = 5.45;
    let lastResetHandled = resetCamRef.current;

    const canvas = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      dragActive = true;
      dragMoved = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragActive) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragMoved = true;
      targetYaw += dx * 0.011;
      targetCamY = THREE.MathUtils.clamp(targetCamY + dy * 0.004, 1.45, 2.55);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerUp = () => {
      if (dragActive && !dragMoved) {
        pulseEndRef.current = performance.now() + 1400;
        tapCbRef.current?.();
      }
      dragActive = false;
    };
    const onWheel = (e: WheelEvent) => {
      targetCamZ = THREE.MathUtils.clamp(targetCamZ + e.deltaY * 0.0025, 4.0, 6.4);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const projectVec = new THREE.Vector3();
    let lastProjSent = '';
    const emitSlotProjections = () => {
      if (!slotProjCbRef.current) return;
      let sig = '';
      const projected = friendSlotCoords.map(([fx, , fz]) => {
        projectVec.set(fx, 1.15, fz).project(camera);
        const visible = projectVec.z < 1 && projectVec.z > -1;
        const xPct = Number(THREE.MathUtils.clamp((projectVec.x * 0.5 + 0.5) * 100, 12, 88).toFixed(1));
        const yPct = Number(THREE.MathUtils.clamp((-projectVec.y * 0.5 + 0.5) * 100, 20, 78).toFixed(1));
        sig += `${xPct},${yPct},${visible ? 1 : 0};`;
        return { xPct, yPct, visible };
      });
      if (sig !== lastProjSent) {
        lastProjSent = sig;
        slotProjCbRef.current(projected);
      }
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      emitSlotProjections();
    };
    window.addEventListener('resize', onResize);
    emitSlotProjections();

    const stopLoop = createManagedFrameLoop({
      renderer,
      isSoftwareGl,
      getTargetFps: () => settingsRef.current.fpsLimit || 60,
      onFrame: (dt, elapsed, nowMs) => {
        if (rebuildFlagRef.current) {
          rebuildSquad();
        }

        if (resetCamRef.current !== lastResetHandled) {
          lastResetHandled = resetCamRef.current;
          targetYaw = 0.16;
          targetCamY = 1.92;
          targetCamZ = 5.45;
        }

        currentYaw = THREE.MathUtils.damp(currentYaw, targetYaw, 10, dt);
        currentCamY = THREE.MathUtils.damp(currentCamY, targetCamY, 8, dt);
        currentCamZ = THREE.MathUtils.damp(currentCamZ, targetCamZ, 8, dt);

        camera.position.set(Math.sin(elapsed * 0.18) * 0.08, currentCamY, currentCamZ);
        camera.lookAt(0, 1.08, -0.45);

        const isEmote = nowMs < emoteEndRef.current;
        const isPulsing = nowMs < pulseEndRef.current;

        if (mainRig) {
          mainRig.root.rotation.y = currentYaw;
          updateCharacterPose(mainRig, {
            mode: isEmote ? 'emote' : isPulsing ? 'select' : 'lobbyIdle',
            time: elapsed,
            dt,
          });
        }
        if (petMesh) {
          updatePetAnimation(petMesh, elapsed);
        }

        teammateRigs.forEach((rig, idx) => {
          updateCharacterPose(rig, {
            mode: 'lobbyIdle',
            time: elapsed + idx * 1.15,
            dt,
          });
        });

        // Wind & Lake & Petal animations (throttled sway on Low-End Mode)
        lakeUniforms.uTime.value = elapsed;
        if (!lowQ) {
          swayingCanopies.forEach((c, idx) => {
            c.rotation.z = Math.sin(elapsed * 1.15 + idx) * 0.025;
          });
          swayingLanterns.forEach((l, idx) => {
            l.rotation.z = Math.sin(elapsed * 1.8 + idx * 0.65) * 0.065;
          });
          swayingBanners.forEach((b, idx) => {
            b.rotation.x = Math.sin(elapsed * 2.1 + idx * 1.2) * 0.055;
          });
          mistPlanes.forEach((m, idx) => {
            m.position.x = Math.sin(elapsed * 0.15 + idx * 2.1) * 2.6;
          });
        }

        for (let i = 0; i < petalCount; i++) {
          const p = petalData[i];
          p.y -= p.vy * dt;
          p.x += (p.vx + Math.sin(elapsed * 1.4 + p.phase) * 0.25) * dt;
          if (p.y < -0.1) {
            p.y = 7.4;
            p.x = (Math.random() - 0.5) * 14;
          }
          if (p.x > 8) p.x = -8;
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(
            elapsed * p.spin + p.phase,
            elapsed * p.spin * 0.7,
            Math.sin(elapsed + p.phase) * 0.6
          );
          dummy.updateMatrix();
          petalInstanced.setMatrixAt(i, dummy.matrix);
        }
        petalInstanced.instanceMatrix.needsUpdate = true;

        emitSlotProjections();
        renderer.render(scene, camera);
      },
    });

    return () => {
      stopLoop();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      disposeObject3D(scene);
      envTex.dispose();
      renderer.dispose();
    };
  }, [
    settings.antiAliasing,
    settings.autoLowEndMode,
    settings.graphicsPreset,
    settings.resolutionScale,
    settings.shadowQuality,
    settings.textureQuality,
  ]);

  return (
    <div
      ref={mountRef}
      data-testid="lobby-3d-canvas"
      className="fixed inset-0 w-full h-full cursor-grab active:cursor-grabbing"
    />
  );
};
