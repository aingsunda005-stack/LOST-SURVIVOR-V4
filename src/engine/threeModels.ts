import * as THREE from 'three';
import { CATALOG_ITEMS, CHARACTERS, WEAPONS } from '../game/catalog';
import { EquippedLoadout, ScopeId } from '../game/types';
import { makeBoneTexture, makeContactShadowTexture } from './threeHelpers';
import {
  BareboneAnimationState,
  BareboneGender,
  BareboneSkinnedRig,
  createBareboneSkinnedRig,
  updateBareboneSkeletonPose,
} from './bareboneSystem';

let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedBoneTex: THREE.CanvasTexture | null = null;

function getContactShadowTexture() {
  if (!sharedShadowTex) sharedShadowTex = makeContactShadowTexture();
  return sharedShadowTex;
}

function getBoneTextures() {
  if (!sharedBoneTex) sharedBoneTex = makeBoneTexture();
  return { boneMap: sharedBoneTex };
}

export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const renderable = obj as THREE.Mesh | THREE.LineSegments;
    if ((renderable as THREE.Mesh).isMesh || (renderable as THREE.LineSegments).isLineSegments) {
      renderable.geometry?.dispose();
      if (Array.isArray(renderable.material)) {
        renderable.material.forEach((m) => m.dispose());
      } else {
        renderable.material?.dispose();
      }
    }
  });
}

export interface CharacterRig {
  root: THREE.Group;
  barebone: BareboneSkinnedRig;
  gender: BareboneGender;
  bodyPivot: THREE.Group;
  pelvis: THREE.Object3D;
  torso: THREE.Object3D;
  neck: THREE.Object3D;
  head: THREE.Object3D;
  jaw: THREE.Object3D;
  leftArm: THREE.Object3D;
  leftForearm: THREE.Object3D;
  rightArm: THREE.Object3D;
  rightForearm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  leftShin: THREE.Object3D;
  rightLeg: THREE.Object3D;
  rightShin: THREE.Object3D;
  weaponMount: THREE.Group;
  backpackMount: THREE.Group;
  muzzlePoint: THREE.Object3D;
}

export function createWeaponMesh(
  weaponId: string,
  weaponSkinId = 'wskin_factory',
  scopeId: ScopeId = 'none'
): THREE.Group {
  const def = WEAPONS[weaponId] || WEAPONS.vx47;
  const skin = CATALOG_ITEMS.find((i) => i.id === weaponSkinId);
  const primaryHex = skin ? new THREE.Color(skin.primaryColor) : new THREE.Color(def.colorPrimary);
  const accentHex = skin ? new THREE.Color(skin.accentColor) : new THREE.Color(def.colorAccent);

  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: primaryHex,
    roughness: 0.35,
    metalness: 0.72,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.85,
    metalness: 0.12,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.25,
    metalness: 0.65,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.7,
    roughness: 0.1,
    metalness: 0.85,
  });
  const redDotMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.2,
    roughness: 0.15,
    metalness: 0.5,
  });

  if (def.category === 'Melee') {
    if (weaponId === 'sakura_katana') {
      const katanaBladeMat = new THREE.MeshStandardMaterial({
        color: 0xfdf2f8,
        emissive: 0xf472b6,
        emissiveIntensity: 1.15,
        roughness: 0.16,
        metalness: 0.85,
      });
      const spineMat = new THREE.MeshStandardMaterial({
        color: 0x1f1224,
        roughness: 0.3,
        metalness: 0.78,
      });
      const tsubaMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.25,
        metalness: 0.88,
      });
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.24, 10), gripMat);
      const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 12), tsubaMat);
      tsuba.position.y = 0.125;
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.68, 0.024), spineMat);
      spine.position.set(0, 0.47, -0.01);
      const plasmaEdge = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.69, 0.026), katanaBladeMat);
      plasmaEdge.position.set(0, 0.475, 0.012);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.1, 4), katanaBladeMat);
      tip.position.set(0, 0.86, 0.004);
      tip.rotation.y = Math.PI / 4;
      group.add(hilt, tsuba, spine, plasmaEdge, tip);
      group.rotation.x = Math.PI * 0.56;
      return group;
    }

    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.18, 10), gripMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.04), accentMat);
    guard.position.y = 0.095;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.42, 0.065), metalMat);
    blade.position.y = 0.31;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.41, 0.015), accentMat);
    edge.position.set(0, 0.31, 0.036);
    group.add(hilt, guard, blade, edge);
    group.rotation.x = Math.PI / 2;
    return group;
  }

  if (def.category === 'Throwable') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.16, 12), metalMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.01, 8, 16), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.05), gripMat);
    cap.position.y = 0.095;
    group.add(body, ring, cap);
    return group;
  }

  const mountOptic = (targetGroup: THREE.Group, yRail: number, zRail: number) => {
    const effectiveScope =
      scopeId !== 'none' && def.compatibleScopes.includes(scopeId) ? scopeId : 'none';
    if (effectiveScope === 'none') {
      // Iron sights
      const rear = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.016, 0.02), gripMat);
      rear.position.set(0, yRail, zRail - 0.08);
      const front = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.018, 0.015), accentMat);
      front.position.set(0, yRail, zRail + 0.18);
      targetGroup.add(rear, front);
      return;
    }

    const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.1), gripMat);
    railBase.position.set(0, yRail, zRail);
    targetGroup.add(railBase);

    if (effectiveScope === 'scope_1x') {
      // Open Red Dot Reflex Hood
      const hoodL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.036, 0.055), gripMat);
      hoodL.position.set(-0.018, yRail + 0.022, zRail);
      const hoodR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.036, 0.055), gripMat);
      hoodR.position.set(0.018, yRail + 0.022, zRail);
      const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.008, 0.055), gripMat);
      hoodTop.position.set(0, yRail + 0.04, zRail);
      const dotGlass = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 0.006), redDotMat);
      dotGlass.position.set(0, yRail + 0.022, zRail + 0.01);
      targetGroup.add(hoodL, hoodR, hoodTop, dotGlass);
    } else if (effectiveScope === 'scope_2x') {
      // 2x Compact Prism Tube
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10), gripMat);
      body.rotation.x = Math.PI / 2;
      body.position.set(0, yRail + 0.026, zRail);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), accentMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, yRail + 0.026, zRail + 0.03);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, yRail + 0.026, zRail + 0.055);
      targetGroup.add(body, ring, lens);
    } else if (effectiveScope === 'scope_3x') {
      // 3x Tactical Mid Scope + Turret
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.17, 12), gripMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, yRail + 0.028, zRail + 0.01);
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 8), accentMat);
      turret.position.set(0, yRail + 0.052, zRail);
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.023, 0.05, 12), gripMat);
      bell.rotation.x = Math.PI / 2;
      bell.position.set(0, yRail + 0.028, zRail + 0.09);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 12), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, yRail + 0.028, zRail + 0.115);
      targetGroup.add(tube, turret, bell, lens);
    } else {
      // 4x Precision Long ACOG Scope + Sunshade
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.026, 0.23, 12), gripMat);
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, yRail + 0.03, zRail + 0.02);
      const ringA = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.018, 12), accentMat);
      ringA.rotation.x = Math.PI / 2;
      ringA.position.set(0, yRail + 0.03, zRail - 0.03);
      const ringB = ringA.clone();
      ringB.position.z = zRail + 0.05;
      const objBell = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.07, 12), gripMat);
      objBell.rotation.x = Math.PI / 2;
      objBell.position.set(0, yRail + 0.03, zRail + 0.14);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, yRail + 0.03, zRail + 0.175);
      targetGroup.add(tube, ringA, ringB, objBell, lens);
    }
  };

  if (def.category === 'Pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.24), metalMat);
    slide.position.set(0, 0.04, 0.06);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.03, 0.21), gripMat);
    frame.position.set(0, 0.005, 0.05);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.12, 0.055), gripMat);
    grip.position.set(0, -0.06, -0.03);
    grip.rotation.x = 0.22;
    const mag = new THREE.Group();
    mag.name = 'magazine';
    const magMesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.045), accentMat);
    magMesh.position.set(0, -0.065, -0.03);
    mag.add(magMesh);
    group.add(slide, frame, grip, mag);
    mountOptic(group, 0.072, 0.05);
    return group;
  }

  // Long guns: AR, SMG, Shotgun, Sniper
  const lengthScale =
    def.category === 'Sniper' ? 1.38 : def.category === 'Shotgun' ? 1.1 : def.category === 'SMG' ? 0.72 : 1.0;

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.09, 0.34 * lengthScale), metalMat);
  receiver.position.set(0, 0.02, 0.08);

  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.07, 0.28 * lengthScale), accentMat);
  handguard.position.set(0, 0.025, 0.36 * lengthScale);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.34 * lengthScale, 10), metalMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.03, 0.56 * lengthScale);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.11, 0.24), gripMat);
  stock.position.set(0, 0.0, -0.19);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.055), gripMat);
  grip.position.set(0, -0.075, -0.02);
  grip.rotation.x = 0.26;

  const magGroup = new THREE.Group();
  magGroup.name = 'magazine';
  const magMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, def.category === 'SMG' ? 0.19 : 0.15, 0.065),
    gripMat
  );
  magMesh.position.set(0, -0.09, 0.15);
  magMesh.rotation.x = -0.18;
  magGroup.add(magMesh);

  group.add(receiver, handguard, barrel, stock, grip, magGroup);
  mountOptic(group, 0.074, 0.09);

  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
    }
  });
  return group;
}

/**
 * Builds the unified Male or Female Barebone SkinnedMesh + 29-Bone Skeleton rig
 * with modular bone-attached Hair, Face, Outfit, Shirt, Pants, Shoes, Gloves, Armor, Backpack, & Accessories.
 */
export function createCharacterRig(
  equipped: EquippedLoadout,
  isTeammate = false,
  rigOptions?: {
    technicalPreview?: boolean;
    forceRawBarebone?: boolean;
  }
): CharacterRig {
  const charDef = CHARACTERS.find((c) => c.id === equipped.characterId) || CHARACTERS[0];
  const gender: BareboneGender = charDef.gender || 'male';
  const topItem = CATALOG_ITEMS.find((i) => i.id === equipped.topId);
  const pantsItem = CATALOG_ITEMS.find((i) => i.id === equipped.pantsId);
  const shoesItem = CATALOG_ITEMS.find((i) => i.id === equipped.shoesId);
  const hatItem = CATALOG_ITEMS.find((i) => i.id === equipped.hatId);
  const hairItem = equipped.hairId ? CATALOG_ITEMS.find((i) => i.id === equipped.hairId) : undefined;
  const faceItem = equipped.faceId ? CATALOG_ITEMS.find((i) => i.id === equipped.faceId) : undefined;
  const glovesItem = equipped.glovesId ? CATALOG_ITEMS.find((i) => i.id === equipped.glovesId) : undefined;
  const armorItem = equipped.armorId ? CATALOG_ITEMS.find((i) => i.id === equipped.armorId) : undefined;
  const accItem = equipped.accessoryId ? CATALOG_ITEMS.find((i) => i.id === equipped.accessoryId) : undefined;
  const packItem = CATALOG_ITEMS.find((i) => i.id === equipped.backpackId);

  const forceRaw = Boolean(rigOptions?.forceRawBarebone);
  const isRawTop = forceRaw || equipped.topId === 'top_barebone_raw';
  const isRawPants = forceRaw || equipped.pantsId === 'pants_barebone_raw';
  const isRawShoes = forceRaw || equipped.shoesId === 'shoes_barebone_raw';
  const isPureRawBarebone =
    forceRaw ||
    (isRawTop &&
      isRawPants &&
      isRawShoes &&
      !armorItem &&
      !hairItem &&
      !faceItem &&
      !glovesItem &&
      !accItem);

  const barebone = createBareboneSkinnedRig(gender, {
    materialColor: 0x9fa6b0,
    roughness: 0.78,
    metalness: 0.04,
    enableTechnicalOverlay: Boolean(rigOptions?.technicalPreview),
  });

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.add(barebone.root);
  root.add(bodyPivot);

  // Ground Contact Shadow (feet sit flush at y = 0.000)
  const shadowPlane = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 24),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.004;
  root.add(shadowPlane);

  const topColor = topItem?.primaryColor || charDef.primaryColor;
  const accentColor = isTeammate ? '#38bdf8' : topItem?.accentColor || charDef.accentColor;
  const pantsColor = pantsItem?.primaryColor || '#1f2937';
  const bootColor = shoesItem?.primaryColor || '#111827';

  const armorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(topColor),
    roughness: 0.52,
    metalness: 0.26,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor),
    roughness: 0.26,
    metalness: 0.72,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pantsColor),
    roughness: 0.82,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(bootColor),
    roughness: 0.72,
    metalness: 0.16,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isTeammate ? '#38bdf8' : charDef.visorColor),
    emissive: new THREE.Color(isTeammate ? '#0ea5e9' : charDef.visorColor),
    emissiveIntensity: 0.95,
    roughness: 0.12,
    metalness: 0.82,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.75,
    metalness: 0.15,
  });

  const { bones } = barebone;
  const isFemale = gender === 'female';
  const chestW = isFemale ? 0.31 : 0.38;
  const chestD = isFemale ? 0.22 : 0.255;

  const isShadowJacket =
    !isRawTop &&
    (equipped.topId === 'top_shadow_strike' ||
      equipped.topId === 'top_valkyrie_violet' ||
      equipped.topId === 'top_incubator_prism' ||
      equipped.topId === 'top_booyah_sakura' ||
      equipped.topId === 'top_sakura_ronin');

  // Helper to orient sleeve/leg cylinder meshes cleanly along a bone-to-child offset vector
  const addBoneOrientedLimbArmor = (
    parentBone: THREE.Bone,
    childBone: THREE.Bone,
    rTop: number,
    rBot: number,
    lenFrac: number,
    mat: THREE.Material
  ) => {
    const offset = childBone.position.clone();
    const len = offset.length();
    if (len < 0.02) return;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, len * lenFrac, 10),
      mat
    );
    mesh.position.copy(offset).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), offset.clone().normalize());
    parentBone.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. TORSO / SHIRT / JACKET / ARMOR (Attached to Spine_01, Spine_02, Arms)
  // =========================================================================
  if (!isPureRawBarebone) {
    if (!isRawTop) {
      if (isShadowJacket) {
        const neonGlowMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(accentColor),
          emissive: new THREE.Color(accentColor),
          emissiveIntensity: 1.0,
          roughness: 0.22,
          metalness: 0.55,
        });
        const shirtMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(chestW * 0.48, chestW * 0.4, 0.32, 12),
          darkMat
        );
        shirtMesh.scale.set(1.0, 1.0, chestD / chestW);
        shirtMesh.position.set(0, 0.04, 0);
        bones.Spine_01.add(shirtMesh);

        const jacketShell = new THREE.Mesh(
          new THREE.BoxGeometry(chestW * 1.04, 0.31, chestD * 1.04),
          armorMat
        );
        jacketShell.position.set(0, -0.02, 0);
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.115, 0.135, 0.095, 10, 1, true),
          armorMat
        );
        collar.material.side = THREE.DoubleSide;
        collar.position.set(0, 0.13, -0.01);
        const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.26, 0.025), neonGlowMat);
        trimL.position.set(chestW * 0.28, -0.01, chestD * 0.53);
        const trimR = trimL.clone();
        trimR.position.x = -chestW * 0.28;
        bones.Spine_02.add(jacketShell, collar, trimL, trimR);

        // Sleeves attached cleanly to UpperArm & Forearm bones
        addBoneOrientedLimbArmor(bones.Left_UpperArm, bones.Left_Forearm, 0.06, 0.052, 0.92, armorMat);
        addBoneOrientedLimbArmor(bones.Left_Forearm, bones.Left_Hand, 0.05, 0.04, 0.88, armorMat);
        const rSleeveMat =
          equipped.topId === 'top_shadow_strike'
            ? new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.22 })
            : armorMat;
        addBoneOrientedLimbArmor(bones.Right_UpperArm, bones.Right_Forearm, 0.06, 0.052, 0.92, rSleeveMat);
        addBoneOrientedLimbArmor(bones.Right_Forearm, bones.Right_Hand, 0.05, 0.04, 0.88, armorMat);

        if (equipped.topId === 'top_sakura_ronin') {
          const obi = new THREE.Mesh(new THREE.BoxGeometry(chestW * 0.96, 0.085, chestD * 1.02), accentMat);
          obi.position.set(0, -0.04, 0);
          bones.Spine.add(obi);
        }
      } else {
        // Tactical combat shirt / harness plates attached cleanly to Spine_01 / Spine_02 / Shoulders
        const torsoVest = new THREE.Mesh(
          new THREE.BoxGeometry(chestW * 0.92, 0.28, chestD * 0.98),
          armorMat
        );
        torsoVest.position.set(0, -0.01, 0);
        const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.028), accentMat);
        chestBadge.position.set(0, 0.03, chestD * 0.51);
        bones.Spine_02.add(torsoVest, chestBadge);

        const pauldronGeo = new THREE.SphereGeometry(0.066, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
        const pL = new THREE.Mesh(pauldronGeo, accentMat);
        pL.position.set(0.015, 0.01, 0);
        pL.rotation.z = -0.35;
        bones.Left_UpperArm.add(pL);
        const pR = new THREE.Mesh(pauldronGeo, accentMat);
        pR.position.set(-0.015, 0.01, 0);
        pR.rotation.z = 0.35;
        bones.Right_UpperArm.add(pR);

        addBoneOrientedLimbArmor(bones.Left_UpperArm, bones.Left_Forearm, 0.056, 0.048, 0.85, armorMat);
        addBoneOrientedLimbArmor(bones.Right_UpperArm, bones.Right_Forearm, 0.056, 0.048, 0.85, armorMat);
      }
    }

    // Modular Armor Vest slot (Armor customization)
    if (armorItem) {
      const vestMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(armorItem.primaryColor),
        roughness: 0.44,
        metalness: 0.42,
      });
      const vestTrimMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(armorItem.accentColor),
        roughness: 0.3,
        metalness: 0.72,
      });
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(chestW * 1.06, 0.28, chestD * 1.1),
        vestMat
      );
      plate.position.set(0, -0.02, 0.005);
      const rigBar = new THREE.Mesh(new THREE.BoxGeometry(chestW * 0.6, 0.04, chestD * 1.15), vestTrimMat);
      rigBar.position.set(0, 0.02, 0.01);
      bones.Spine_02.add(plate, rigBar);
    }

    // =======================================================================
    // 2. PANTS & UTILITY BELT (Attached to Hips, Thighs, Calves)
    // =======================================================================
    if (!isRawPants) {
      const waistW = isFemale ? 0.295 : 0.34;
      const waistD = isFemale ? 0.22 : 0.23;
      const hipBrief = new THREE.Mesh(new THREE.BoxGeometry(waistW, 0.14, waistD), pantsMat);
      hipBrief.position.set(0, 0.0, 0);
      const belt = new THREE.Mesh(new THREE.BoxGeometry(waistW * 1.04, 0.048, waistD * 1.06), bootMat);
      belt.position.set(0, 0.06, 0);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.052, 0.03), accentMat);
      buckle.position.set(0, 0.06, waistD * 0.54);
      bones.Hips.add(hipBrief, belt, buckle);

      const thighR = isFemale ? 0.084 : 0.089;
      const calfR = isFemale ? 0.058 : 0.063;
      addBoneOrientedLimbArmor(bones.Left_Thigh, bones.Left_Knee, thighR, thighR * 0.8, 0.94, pantsMat);
      addBoneOrientedLimbArmor(bones.Right_Thigh, bones.Right_Knee, thighR, thighR * 0.8, 0.94, pantsMat);
      addBoneOrientedLimbArmor(bones.Left_Knee, bones.Left_Ankle, calfR * 1.05, calfR * 0.78, 0.92, pantsMat);
      addBoneOrientedLimbArmor(bones.Right_Knee, bones.Right_Ankle, calfR * 1.05, calfR * 0.78, 0.92, pantsMat);
    }

    // =======================================================================
    // 3. SHOES / COMBAT BOOTS (Attached to Left_Foot & Right_Foot, sole y=0)
    // =======================================================================
    if (!isRawShoes) {
      const isNeonBoot = equipped.shoesId === 'shoes_shadow_strike';
      const soleMat = isNeonBoot
        ? new THREE.MeshStandardMaterial({
            color: new THREE.Color(shoesItem?.accentColor || '#c084fc'),
            emissive: new THREE.Color(shoesItem?.accentColor || '#a855f7'),
            emissiveIntensity: 1.0,
            roughness: 0.25,
            metalness: 0.4,
          })
        : bootMat;
      const footLen = isFemale ? 0.23 : 0.252;
      const footW = isFemale ? 0.098 : 0.108;

      [bones.Left_Foot, bones.Right_Foot].forEach((fBone) => {
        const upper = new THREE.Mesh(new THREE.BoxGeometry(footW, 0.068, footLen), bootMat);
        upper.position.set(0, 0.012, 0.032);
        const sole = new THREE.Mesh(new THREE.BoxGeometry(footW * 1.06, 0.024, footLen * 1.04), soleMat);
        sole.position.set(0, -0.024, 0.032);
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.09, 10), bootMat);
        cuff.position.set(0, 0.075, -0.055);
        fBone.add(upper, sole, cuff);
      });
    }

    // =======================================================================
    // 4. GLOVES (Attached to Left_Hand & Right_Hand)
    // =======================================================================
    if (glovesItem) {
      const gloveMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(glovesItem.primaryColor),
        roughness: 0.62,
        metalness: 0.25,
      });
      const gloveAccent = new THREE.MeshStandardMaterial({
        color: new THREE.Color(glovesItem.accentColor),
        roughness: 0.3,
        metalness: 0.65,
      });
      [
        [bones.Left_Hand, bones.Left_Fingers, 1],
        [bones.Right_Hand, bones.Right_Fingers, -1],
      ].forEach(([hBone, fBone]) => {
        addBoneOrientedLimbArmor(hBone as THREE.Bone, fBone as THREE.Bone, 0.036, 0.032, 0.72, gloveMat);
        const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.024, 0.05), gloveAccent);
        knuckle.position.set(0, 0.01, 0);
        (hBone as THREE.Bone).add(knuckle);
      });
    }
  }

  // =========================================================================
  // 5. BACKPACK MOUNT (Attached to Spine_02)
  // =========================================================================
  const backpackMount = new THREE.Group();
  backpackMount.position.set(0, 0.02, -chestD * 0.65);
  bones.Spine_02.add(backpackMount);

  if (!isPureRawBarebone) {
    const packMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(packItem?.primaryColor || '#374151'),
      roughness: 0.55,
      metalness: 0.32,
    });
    const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.34, 0.13), packMat);
    const packTop = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.105, 0.23, 10), packMat);
    packTop.rotation.z = Math.PI / 2;
    packTop.position.y = 0.17;
    const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.055, 0.145), accentMat);
    packTrim.position.y = 0.07;
    backpackMount.add(packBody, packTop, packTrim);

    if (equipped.backpackId === 'pack_shadow_aura') {
      const wingMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(packItem?.accentColor || '#a855f7'),
        emissive: new THREE.Color(packItem?.accentColor || '#a855f7'),
        emissiveIntensity: 0.9,
        roughness: 0.22,
        metalness: 0.7,
      });
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.035), wingMat);
      wingL.position.set(0.17, 0.1, -0.04);
      wingL.rotation.z = -0.38;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.38, 0.035), wingMat);
      wingR.position.set(-0.17, 0.1, -0.04);
      wingR.rotation.z = 0.38;
      backpackMount.add(wingL, wingR);
    } else if (equipped.backpackId === 'pack_token_cube') {
      const cubeMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.85,
        roughness: 0.18,
        metalness: 0.82,
      });
      const cube = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), cubeMat);
      cube.position.set(0, 0.04, -0.04);
      cube.rotation.set(0.45, 0.65, 0);
      backpackMount.add(cube);
    }
  }

  // =========================================================================
  // 6. HEAD CUSTOMIZATION: HAIR, FACE, HELMET, HAT, & ACCESSORIES (bones.Head)
  // =========================================================================
  if (!isPureRawBarebone) {
    // Hair slot
    if (hairItem) {
      const hMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(hairItem.primaryColor),
        roughness: 0.46,
        metalness: 0.16,
      });
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(isFemale ? 0.095 : 0.102, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hMat
      );
      cap.position.set(0, 0.125, -0.008);
      bones.Head.add(cap);
      if (hairItem.id === 'hair_nyx_bob') {
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.11), hMat);
        sideL.position.set(0.088, 0.085, 0.01);
        const sideR = sideL.clone();
        sideR.position.x = -0.088;
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.045), hMat);
        back.position.set(0, 0.08, -0.088);
        bones.Head.add(sideL, sideR, back);
      }
    }

    // Face visor / tactical mask slot
    if (faceItem) {
      const maskMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(faceItem.primaryColor),
        roughness: 0.55,
        metalness: 0.3,
      });
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.068, 0.078), maskMat);
      mask.position.set(0, 0.048, 0.065);
      const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.012, 0.014), visorMat);
      glowStrip.position.set(0, 0.048, 0.105);
      bones.Head.add(mask, glowStrip);
    }

    // Accessory goggles slot
    if (accItem) {
      const frameMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(accItem.primaryColor),
        roughness: 0.35,
        metalness: 0.65,
      });
      const goggle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.038, 0.048), frameMat);
      goggle.position.set(0, 0.115, 0.09);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.025, 0.016), visorMat);
      lens.position.set(0, 0.115, 0.112);
      bones.Head.add(goggle, lens);
    }

    // Headgear / Hat / Helmet slot
    if (hatItem && hatItem.id !== 'hat_none') {
      const helmetMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(hatItem.primaryColor),
        roughness: 0.42,
        metalness: 0.45,
      });
      if (hatItem.id === 'hat_shadow_hair') {
        const hairMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.22 });
        const hairCap = new THREE.Mesh(
          new THREE.SphereGeometry(0.104, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
          hairMat
        );
        hairCap.position.set(0, 0.128, -0.01);
        [
          [-0.06, 0.21, 0.03, 0.36, 0.24],
          [0.06, 0.21, 0.03, 0.36, -0.24],
          [0, 0.235, 0.01, 0.18, 0],
          [-0.045, 0.2, -0.06, -0.4, 0.25],
          [0.045, 0.2, -0.06, -0.4, -0.25],
        ].forEach(([sx, sy, sz, rx, rz]) => {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.125, 6), hairMat);
          sp.position.set(sx, sy, sz);
          sp.rotation.set(rx, 0, rz);
          bones.Head.add(sp);
        });
        const mask = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.075, 0.085), darkMat);
        mask.position.set(0, 0.048, 0.064);
        const eyeBand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.016), visorMat);
        eyeBand.position.set(0, 0.115, 0.098);
        bones.Head.add(hairCap, mask, eyeBand);
      } else if (hatItem.id === 'hat_valkyrie_ponytail') {
        const darkHairMat = new THREE.MeshStandardMaterial({ color: 0x1a102b, roughness: 0.45, metalness: 0.2 });
        const hairCap = new THREE.Mesh(
          new THREE.SphereGeometry(0.102, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
          darkHairMat
        );
        hairCap.position.set(0, 0.125, -0.01);
        const ponyBand = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.01, 6, 12), accentMat);
        ponyBand.position.set(0, 0.19, -0.1);
        ponyBand.rotation.x = 0.65;
        const ponytail = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.28, 8), darkHairMat);
        ponytail.position.set(0, 0.08, -0.17);
        ponytail.rotation.x = 2.65;
        bones.Head.add(hairCap, ponyBand, ponytail);
      } else if (hatItem.id === 'hat_incubator_crown') {
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.014, 8, 20), accentMat);
        halo.rotation.x = Math.PI / 2 - 0.18;
        halo.position.set(0, 0.22, -0.01);
        const visorBand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.09), visorMat);
        visorBand.position.set(0, 0.115, 0.072);
        bones.Head.add(halo, visorBand);
      } else if (hatItem.id === 'hat_sakura_oni') {
        const oniMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.32 });
        const hornMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.25, metalness: 0.72 });
        const facePlate = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.155, 0.065), oniMat);
        facePlate.position.set(0, 0.085, 0.078);
        const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.11, 8), hornMat);
        hornL.position.set(0.052, 0.205, 0.072);
        hornL.rotation.set(0.28, 0, -0.22);
        const hornR = hornL.clone();
        hornR.position.x = -0.052;
        hornR.rotation.z = 0.22;
        bones.Head.add(facePlate, hornL, hornR);
      } else {
        const beret = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.46),
          helmetMat
        );
        beret.position.set(0.012, 0.15, -0.008);
        beret.rotation.z = -0.18;
        const badge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.018), accentMat);
        badge.position.set(0.032, 0.195, 0.088);
        bones.Head.add(beret, badge);
      }
    }
  }

  // =========================================================================
  // 7. WEAPON MOUNT & MUZZLE POINT (Attached to Right_Hand bone)
  // =========================================================================
  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.025, -0.025, 0.032);
  weaponMount.rotation.set(0.18, 0.06, -0.22);
  bones.Right_Hand.add(weaponMount);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.04, 0.72);
  weaponMount.add(muzzlePoint);

  const jawDummy = new THREE.Group();
  bones.Head.add(jawDummy);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && obj !== shadowPlane && !obj.userData.isTechnicalBone && !obj.userData.isTechnicalJoint) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // Initialize standing Idle pose cleanly on frame 0
  updateBareboneSkeletonPose(barebone, {
    state: 'idle',
    time: 0,
    immediate: true,
    hasWeapon: false,
  });

  return {
    root,
    barebone,
    gender,
    bodyPivot,
    pelvis: bones.Hips,
    torso: bones.Spine_01,
    neck: bones.Neck,
    head: bones.Head,
    jaw: jawDummy,
    leftArm: bones.Left_UpperArm,
    leftForearm: bones.Left_Forearm,
    rightArm: bones.Right_UpperArm,
    rightForearm: bones.Right_Forearm,
    leftLeg: bones.Left_Thigh,
    leftShin: bones.Left_Knee,
    rightLeg: bones.Right_Thigh,
    rightShin: bones.Right_Knee,
    weaponMount,
    backpackMount,
    muzzlePoint,
  };
}

export type CharacterPoseMode =
  | 'lobbyIdle'
  | 'select'
  | 'emote'
  | 'walk'
  | 'run'
  | 'jump'
  | 'crouch'
  | 'prone'
  | 'downed'
  | 'victory'
  | BareboneAnimationState;

export function updateCharacterPose(
  rig: CharacterRig,
  params: {
    mode: CharacterPoseMode;
    time: number;
    dt?: number;
    distancePhase?: number;
    aiming?: boolean;
    equipProgress?: number;
    reloadProgress?: number;
    immediate?: boolean;
  }
) {
  const t = params.time;
  const dt = Math.min(params.dt ?? 0.016, 0.05);
  const hasWeapon = rig.weaponMount.children.some((c) => c !== rig.muzzlePoint);

  let mappedState: BareboneAnimationState = 'idle';
  switch (params.mode) {
    case 'lobbyIdle':
    case 'idle':
      mappedState = hasWeapon ? 'weapon_holding' : 'idle';
      break;
    case 'walk':
    case 'walking':
      mappedState = 'walking';
      break;
    case 'run':
    case 'running':
      mappedState = 'running';
      break;
    case 'jump':
    case 'jumping':
      mappedState = 'jumping';
      break;
    case 'crouch':
    case 'crouching':
      mappedState = 'crouching';
      break;
    case 'downed':
    case 'death':
      mappedState = 'death';
      break;
    case 'select':
      mappedState = hasWeapon ? 'weapon_holding' : 'idle';
      break;
    case 'emote':
    case 'victory':
      mappedState = 'idle';
      break;
    default:
      mappedState = params.mode as BareboneAnimationState;
      break;
  }

  updateBareboneSkeletonPose(rig.barebone, {
    state: mappedState,
    time: t,
    dt,
    distancePhase: params.distancePhase,
    aiming: params.aiming,
    equipProgress: params.equipProgress,
    reloadProgress: params.reloadProgress,
    hasWeapon,
    immediate: params.immediate,
  });

  // Expressive Lobby/Victory overlays layered softly onto the 29-bone skeleton
  const { bones } = rig.barebone;
  const blend = 14;
  if (params.mode === 'emote') {
    bones.Right_UpperArm.rotation.x = THREE.MathUtils.damp(bones.Right_UpperArm.rotation.x, -1.55 + Math.sin(t * 6) * 0.18, blend, dt);
    bones.Right_Forearm.rotation.x = THREE.MathUtils.damp(bones.Right_Forearm.rotation.x, -1.1, blend, dt);
    bones.Left_UpperArm.rotation.z = THREE.MathUtils.damp(bones.Left_UpperArm.rotation.z, -0.22 + Math.cos(t * 5) * 0.14, blend, dt);
  } else if (params.mode === 'victory') {
    rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, Math.abs(Math.sin(t * 4)) * 0.11, blend, dt);
    bones.Right_UpperArm.rotation.x = THREE.MathUtils.damp(bones.Right_UpperArm.rotation.x, -1.85, blend, dt);
    bones.Left_UpperArm.rotation.x = THREE.MathUtils.damp(bones.Left_UpperArm.rotation.x, -1.75, blend, dt);
  } else if (params.mode === 'select') {
    bones.Spine_02.rotation.y = THREE.MathUtils.damp(bones.Spine_02.rotation.y, Math.sin(t * 4) * 0.18, blend, dt);
    rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, 0, blend, dt);
  } else {
    rig.bodyPivot.position.y = THREE.MathUtils.damp(rig.bodyPivot.position.y, 0, blend, dt);
  }

  // Animate 3D magazine mesh during reload if present
  const reloadP = params.reloadProgress ?? 0;
  const magDropY = reloadP > 0 && reloadP < 0.72 ? -Math.sin((reloadP / 0.72) * Math.PI) * 0.18 : 0;
  const magObj = rig.weaponMount.getObjectByName('magazine');
  if (magObj) {
    magObj.position.y = THREE.MathUtils.damp(magObj.position.y, magDropY, 22, dt);
  }
}

export function createBuggyMesh(vehicleSkinId = 'veh_sandrunner'): THREE.Group {
  const skin = CATALOG_ITEMS.find((i) => i.id === vehicleSkinId);
  const bodyColor = new THREE.Color(skin?.primaryColor || '#3f3f46');
  const accentColor = new THREE.Color(skin?.accentColor || '#f59e0b');

  const buggy = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.5, metalness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.3, metalness: 0.7 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.8 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 3.8), bodyMat);
  chassis.position.y = 0.65;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.32, 1.3), accentMat);
  hood.position.set(0, 0.95, 1.05);
  const cageTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 1.9), accentMat);
  cageTop.position.set(0, 1.85, -0.2);

  // Roll cage pillars
  const pillarGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8);
  [
    [-0.82, 1.35, 0.65],
    [0.82, 1.35, 0.65],
    [-0.82, 1.35, -1.05],
    [0.82, 1.35, -1.05],
  ].forEach(([x, y, z]) => {
    const p = new THREE.Mesh(pillarGeo, bodyMat);
    p.position.set(x, y, z);
    buggy.add(p);
  });

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.48, 0.06), glassMat);
  windshield.position.set(0, 1.42, 0.65);
  windshield.rotation.x = -0.35;

  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.36, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.38, 12);
  rimGeo.rotateZ(Math.PI / 2);

  [
    [-1.12, 0.48, 1.25],
    [1.12, 0.48, 1.25],
    [-1.12, 0.48, -1.25],
    [1.12, 0.48, -1.25],
  ].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(x, y, z);
    const r = new THREE.Mesh(rimGeo, rimMat);
    r.position.set(x, y, z);
    buggy.add(w, r);
  });

  buggy.add(chassis, hood, cageTop, windshield);
  buggy.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return buggy;
}

export function createTransportAircraftMesh(): {
  group: THREE.Group;
  propellers: THREE.Object3D[];
} {
  const group = new THREE.Group();
  const propellers: THREE.Object3D[] = [];

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.65,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.45,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.35,
    metalness: 0.5,
  });
  const cockpitMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.85,
  });
  const cargoLightMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
  });

  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 13.5), bellyMat);
  floor.position.set(0, -1.1, 0);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.4, 12.6), hullMat);
  roof.position.set(0, 1.35, 0.4);

  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 12.2), hullMat);
  sideL.position.set(-1.8, 0.15, 0.4);

  const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.5, 12.2), hullMat);
  sideR.position.set(1.8, 0.15, 0.4);

  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.85, 3.6, 12), hullMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.0, 8.2);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.75, 1.3), cockpitMat);
  windshield.position.set(0, 0.75, 7.6);
  windshield.rotation.x = 0.35;

  const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 3.2), stripeMat);
  ramp.position.set(0, -1.65, -7.8);
  ramp.rotation.x = -0.35;

  const wing = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.36, 3.2), hullMat);
  wing.position.set(0, 1.2, 1.4);
  const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.12, 0.65), stripeMat);
  wingStripe.position.set(0, 1.38, 1.4);

  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.8, 2.6), hullMat);
  vTail.position.set(0, 3.0, -5.2);
  const hTail = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.25, 1.8), hullMat);
  hTail.position.set(0, 1.6, -5.6);

  const bayLight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 8.5), cargoLightMat);
  bayLight.position.set(0, 1.1, 0);
  group.add(floor, roof, sideL, sideR, nose, windshield, ramp, wing, wingStripe, vTail, hTail, bayLight);

  // 4 Barebone Operators seated inside transport bay
  const { boneMap } = getBoneTextures();
  const seatBoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: boneMap, roughness: 0.6 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.85 });
  const soldierPositions: [number, number][] = [
    [-1.15, -2.6],
    [-1.15, -0.4],
    [1.15, -2.6],
    [1.15, -0.4],
  ];
  soldierPositions.forEach(([sx, sz]) => {
    const op = new THREE.Group();
    op.position.set(sx, -0.6, sz);
    op.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.58, 0.22), seatBoneMat);
    torso.position.y = 0.45;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), seatBoneMat);
    head.position.y = 0.94;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.08), visorMat);
    visor.position.set(0, 0.94, 0.12);
    op.add(torso, head, visor);
    group.add(op);
  });

  [-6.8, -3.6, 3.6, 6.8].forEach((ex) => {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 2.2, 10), bellyMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(ex, 0.95, 2.5);
    const propPivot = new THREE.Group();
    propPivot.position.set(ex, 0.95, 3.7);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.05), stripeMat);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.05), stripeMat);
    propPivot.add(bladeA, bladeB);
    propellers.push(propPivot);
    group.add(nacelle, propPivot);
  });

  return { group, propellers };
}

export function createParachuteMesh(parachuteSkinId = 'chute_vanguard'): THREE.Group {
  const skin = CATALOG_ITEMS.find((i) => i.id === parachuteSkinId);
  const primary = new THREE.Color(skin?.primaryColor || '#1e293b');
  const accent = new THREE.Color(skin?.accentColor || '#f59e0b');

  const chute = new THREE.Group();
  const canopyMat = new THREE.MeshStandardMaterial({
    color: primary,
    roughness: 0.7,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accent,
    roughness: 0.5,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });

  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    canopyMat
  );
  canopy.scale.set(1.25, 0.65, 0.95);
  canopy.position.y = 2.85;

  const band = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.08, 6, 20), trimMat);
  band.rotation.x = Math.PI / 2;
  band.scale.set(1.25, 0.95, 1);
  band.position.y = 2.85;

  chute.add(canopy, band);

  [
    [-1.8, -0.9],
    [1.8, -0.9],
    [-1.8, 0.9],
    [1.8, 0.9],
  ].forEach(([cx, cz]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.6, 4), cordMat);
    cord.position.set(cx * 0.45, 1.85, cz * 0.45);
    cord.rotation.z = cx > 0 ? 0.34 : -0.34;
    cord.rotation.x = cz > 0 ? -0.18 : 0.18;
    chute.add(cord);
  });

  return chute;
}

export function createPetMesh(petId = 'pet_kitsune_drone'): THREE.Group {
  const pet = new THREE.Group();
  const bodyRoot = new THREE.Group();
  bodyRoot.name = 'petBody';
  pet.add(bodyRoot);

  const shadowPlane = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 16),
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.38;
  pet.add(shadowPlane);

  if (petId === 'pet_sakura_shiba') {
    const furMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65, metalness: 0.08 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72, metalness: 0.05 });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xbe185d,
      emissiveIntensity: 0.35,
      roughness: 0.45,
    });
    const bellMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.32), furMat);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.19, 0.09), creamMat);
    chest.position.set(0, -0.02, 0.14);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.21, 0.22), furMat);
    head.position.set(0, 0.19, 0.12);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.1), creamMat);
    muzzle.position.set(0, 0.15, 0.22);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 4), furMat);
    earL.position.set(-0.075, 0.33, 0.11);
    const earR = earL.clone();
    earR.position.x = 0.075;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeMat);
    eyeL.position.set(-0.055, 0.21, 0.23);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.055;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 8, 16), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.09, 0.12);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), bellMat);
    bell.position.set(0, 0.05, 0.22);
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.028, 6, 12, Math.PI * 1.3), furMat);
    tail.position.set(0, 0.1, -0.17);
    tail.rotation.y = Math.PI / 2;
    tail.name = 'petTail';

    bodyRoot.add(body, chest, head, muzzle, earL, earR, eyeL, eyeR, scarf, bell, tail);
  } else if (petId === 'pet_shadow_owl') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.35, metalness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.28, metalness: 0.65 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc084fc,
      emissiveIntensity: 1.35,
      roughness: 0.15,
    });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.32, 10), bodyMat);
    const crestL = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 4), trimMat);
    crestL.position.set(-0.075, 0.21, 0.05);
    crestL.rotation.z = 0.35;
    const crestR = crestL.clone();
    crestR.position.x = 0.075;
    crestR.rotation.z = -0.35;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat);
    eyeL.position.set(-0.055, 0.1, 0.115);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.055;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 4), trimMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.06, 0.14);

    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.22), trimMat);
    wingL.position.set(-0.19, 0.02, -0.02);
    wingL.name = 'wingL';
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.22), trimMat);
    wingR.position.set(0.19, 0.02, -0.02);
    wingR.name = 'wingR';

    bodyRoot.add(torso, crestL, crestR, eyeL, eyeR, beak, wingL, wingR);
  } else {
    // Default: Kitsune Holo-Drone
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x311b3f, roughness: 0.32, metalness: 0.72 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfdf2f8, roughness: 0.4, metalness: 0.25 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 1.25,
      roughness: 0.15,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), whiteMat);
    core.scale.set(1.05, 0.88, 1.15);
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.22), shellMat);
    cowl.position.set(0, -0.04, -0.02);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.06), visorMat);
    visor.position.set(0, 0.02, 0.15);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.15, 4), shellMat);
    earL.position.set(-0.085, 0.16, 0.02);
    earL.rotation.z = 0.22;
    const earTipL = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.07, 4), visorMat);
    earTipL.position.set(-0.098, 0.21, 0.02);
    earTipL.rotation.z = 0.22;
    const earR = earL.clone();
    earR.position.x = 0.085;
    earR.rotation.z = -0.22;
    const earTipR = earTipL.clone();
    earTipR.position.x = 0.098;
    earTipR.rotation.z = -0.22;
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.015, 8, 24), goldMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.set(0, -0.16, 0);
    haloRing.name = 'haloRing';
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 6), visorMat);
    tail.rotation.x = -Math.PI * 0.45;
    tail.position.set(0, 0.02, -0.24);
    tail.name = 'petTail';

    bodyRoot.add(core, cowl, visor, earL, earTipL, earR, earTipR, haloRing, tail);
  }

  pet.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== shadowPlane) {
      o.castShadow = true;
    }
  });
  return pet;
}

export function updatePetAnimation(petGroup: THREE.Group, elapsed: number) {
  const body = petGroup.getObjectByName('petBody');
  if (body) {
    body.position.y = Math.sin(elapsed * 2.5) * 0.085;
    body.rotation.y = Math.sin(elapsed * 1.1) * 0.16;
  }
  const wingL = petGroup.getObjectByName('wingL');
  const wingR = petGroup.getObjectByName('wingR');
  if (wingL && wingR) {
    const flap = Math.sin(elapsed * 6.5) * 0.35;
    wingL.rotation.z = flap;
    wingR.rotation.z = -flap;
  }
  const tail = petGroup.getObjectByName('petTail');
  if (tail) {
    tail.rotation.y = Math.sin(elapsed * 5.2) * 0.24;
  }
  const ring = petGroup.getObjectByName('haloRing');
  if (ring) {
    ring.rotation.z = elapsed * 1.8;
  }
}

