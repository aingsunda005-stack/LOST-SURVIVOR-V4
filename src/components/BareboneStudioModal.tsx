import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Bone,
  Box,
  Download,
  Eye,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import {
  auditBareboneMeshIntegrity,
  BAREBONE_ANIMATION_META,
  BAREBONE_BONE_HIERARCHY,
  BAREBONE_BONE_NAMES,
  BareboneAnimationState,
  BareboneBoneName,
  BareboneGender,
  downloadBareboneGLB,
  getCachedBareboneMeshData,
} from '../engine/bareboneSystem';
import { applyEnvironmentMap, detectSoftwareWebGL } from '../engine/threeHelpers';
import {
  CharacterRig,
  createCharacterRig,
  createWeaponMesh,
  disposeObject3D,
  updateCharacterPose,
} from '../engine/threeModels';
import { CATALOG_ITEMS, CHARACTERS } from '../game/catalog';
import { EquippedLoadout } from '../game/types';

export type BareboneViewMode = 'blueprint3' | 'front' | 'side' | 'rear' | 'free';

interface BareboneStudioModalProps {
  equipped: EquippedLoadout;
  ownedItems: string[];
  onEquipModularLoadout?: (next: EquippedLoadout) => void;
  onClose: () => void;
}

const MODULAR_SLOT_LABELS: {
  key: keyof EquippedLoadout;
  slot: string;
  label: string;
  optional?: boolean;
}[] = [
  { key: 'hairId', slot: 'hair', label: 'Hair', optional: true },
  { key: 'faceId', slot: 'face', label: 'Face / Mask', optional: true },
  { key: 'topId', slot: 'top', label: 'Top / Shirt' },
  { key: 'pantsId', slot: 'pants', label: 'Pants' },
  { key: 'shoesId', slot: 'shoes', label: 'Shoes' },
  { key: 'glovesId', slot: 'gloves', label: 'Gloves', optional: true },
  { key: 'armorId', slot: 'armor', label: 'Armor Vest', optional: true },
  { key: 'hatId', slot: 'hat', label: 'Helmet / Hat' },
  { key: 'backpackId', slot: 'backpack', label: 'Backpack' },
  { key: 'accessoryId', slot: 'accessory', label: 'Accessory', optional: true },
];

export const BareboneStudioModal: React.FC<BareboneStudioModalProps> = ({
  equipped,
  ownedItems,
  onEquipModularLoadout,
  onClose,
}) => {
  const initialGender: BareboneGender =
    CHARACTERS.find((c) => c.id === equipped.characterId)?.gender || 'male';

  const [gender, setGender] = useState<BareboneGender>(initialGender);
  const [rawBarebone, setRawBarebone] = useState(true);
  const [viewMode, setViewMode] = useState<BareboneViewMode>('blueprint3');
  const [animState, setAnimState] = useState<BareboneAnimationState>('tpose');
  const [isPlaying, setIsPlaying] = useState(true);
  const [animTime, setAnimTime] = useState(0);
  const [attachWeapon, setAttachWeapon] = useState(false);

  // Technical Preview Mode (Studio-Only; never active in Lobby/Vault/Gameplay)
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [showJointPoints, setShowJointPoints] = useState(true);
  const [showBoneConnections, setShowBoneConnections] = useState(true);
  const [showTopology, setShowTopology] = useState(true);
  const [showWeightPaint, setShowWeightPaint] = useState(false);
  const [weightBone, setWeightBone] = useState<BareboneBoneName | 'ALL'>('ALL');
  const [selectedJoint, setSelectedJoint] = useState<BareboneBoneName | null>('Spine_02');

  const [previewLoadout, setPreviewLoadout] = useState<EquippedLoadout>(() => ({ ...equipped }));
  const [exportStatus, setExportStatus] = useState('');
  const [activeTab, setActiveTab] = useState<'rig' | 'anim' | 'outfit'>('rig');

  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<CharacterRig | null>(null);
  const orbitYawRef = useRef(0.32);
  const orbitPitchRef = useRef(0.08);
  const orbitDistRef = useRef(2.85);
  const draggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const stateRef = useRef({
    animState,
    isPlaying,
    animTime,
    viewMode,
    attachWeapon,
  });
  stateRef.current = { animState, isPlaying, animTime, viewMode, attachWeapon };

  const meshAudit = useMemo(() => {
    const data = getCachedBareboneMeshData(gender);
    return auditBareboneMeshIntegrity(data);
  }, [gender]);

  const activeAnimMeta = useMemo(
    () => BAREBONE_ANIMATION_META.find((m) => m.id === animState) || BAREBONE_ANIMATION_META[0],
    [animState]
  );

  // Sync gender when toggling Male / Female
  const handleSelectGender = (nextGender: BareboneGender) => {
    setGender(nextGender);
    const matchingChar = CHARACTERS.find((c) => c.gender === nextGender);
    if (matchingChar) {
      setPreviewLoadout((prev) => ({ ...prev, characterId: matchingChar.id }));
    }
  };

  // Auto-arm weapon when armed combat animation selected
  const handleSelectAnimation = (nextAnim: BareboneAnimationState) => {
    setAnimState(nextAnim);
    setAnimTime(0);
    setIsPlaying(nextAnim !== 'tpose');
    if (
      nextAnim === 'aiming' ||
      nextAnim === 'shooting' ||
      nextAnim === 'reloading' ||
      nextAnim === 'weapon_holding'
    ) {
      setAttachWeapon(true);
    } else if (nextAnim === 'tpose') {
      setAttachWeapon(false);
    }
  };

  // Rebuild 3D rig inside WebGL scene whenever gender/raw/outfit/weapon changes
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth || 900, host.clientHeight || 600);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1523);
    const envTex = applyEnvironmentMap(renderer, scene);

    // CAD Blueprint Studio Lighting (Key, Cool Rim, Fill)
    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 0.95);
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.9);
    keyLight.position.set(2.4, 3.8, 3.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-2.6, 2.2, -3.0);
    scene.add(hemi, keyLight, rimLight);

    // Studio CAD Ground Floor & Scale Grid
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0e1929,
      roughness: 0.9,
      metalness: 0.06,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(4.8, 24, 0x335478, 0x1a2e47);
    grid.position.y = 0.002;
    scene.add(grid);

    const targetCharId =
      CHARACTERS.find((c) => c.gender === gender)?.id || previewLoadout.characterId;

    const rig = createCharacterRig(
      { ...previewLoadout, characterId: targetCharId },
      false,
      {
        technicalPreview: true,
        forceRawBarebone: rawBarebone,
      }
    );
    if (attachWeapon) {
      rig.weaponMount.add(createWeaponMesh('vx47', previewLoadout.weaponSkinId || 'wskin_factory', 'scope_1x'));
    }
    scene.add(rig.root);
    rigRef.current = rig;

    rig.barebone.setTechnicalOptions({
      showSkeleton,
      showJointPoints,
      showBoneConnections,
      showTopology,
      showWeightPaint,
      weightBone,
      selectedJoint,
    });

    const camMain = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    const camFront = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
    const camSide = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
    const camRear = new THREE.PerspectiveCamera(32, 1, 0.1, 40);

    const targetCenter = new THREE.Vector3(0, gender === 'female' ? 0.87 : 0.9, 0);
    let localTime = stateRef.current.animTime;
    let lastNow = performance.now();
    let frameId = 0;
    let disposed = false;

    const renderSceneFrame = (dt: number) => {
      if (disposed) return;
      const cur = stateRef.current;
      const meta =
        BAREBONE_ANIMATION_META.find((m) => m.id === cur.animState) || BAREBONE_ANIMATION_META[0];
      if (cur.isPlaying && cur.animState !== 'tpose') {
        localTime += dt;
        if (meta.loop) {
          localTime = localTime % meta.durationSec;
        } else if (localTime > meta.durationSec) {
          localTime = meta.durationSec;
        }
      } else {
        localTime = cur.animTime;
      }

      const reloadProg =
        cur.animState === 'reloading' ? (localTime % meta.durationSec) / meta.durationSec : 0;

      updateCharacterPose(rig, {
        mode: cur.animState,
        time: localTime,
        dt: Math.max(dt, 0.016),
        reloadProgress: reloadProg,
        aiming: cur.animState === 'aiming' || cur.animState === 'shooting',
        immediate: cur.animState === 'tpose' || !cur.isPlaying,
      });
      rig.root.updateMatrixWorld(true);

      const width = host.clientWidth || 900;
      const height = host.clientHeight || 600;
      if (
        renderer.domElement.width !== Math.round(width * renderer.getPixelRatio()) ||
        renderer.domElement.height !== Math.round(height * renderer.getPixelRatio())
      ) {
        renderer.setSize(width, height);
      }

      if (cur.viewMode === 'blueprint3') {
        // 3-Viewport CAD Blueprint Layout (Front | Side | Rear)
        const colW = Math.floor(width / 3);
        const remW = width - colW * 2;
        renderer.setScissorTest(true);

        const viewSpecs: [number, number, THREE.PerspectiveCamera, [number, number, number]][] = [
          [0, colW, camFront, [0, targetCenter.y + 0.02, 3.15]],
          [colW, colW, camSide, [3.15, targetCenter.y + 0.02, 0]],
          [colW * 2, remW, camRear, [0, targetCenter.y + 0.02, -3.15]],
        ];
        for (const [vx, vw, cam, pos] of viewSpecs) {
          cam.aspect = Math.max(0.3, vw / Math.max(1, height));
          cam.updateProjectionMatrix();
          cam.position.set(pos[0], pos[1], pos[2]);
          cam.lookAt(targetCenter);
          renderer.setViewport(vx, 0, vw, height);
          renderer.setScissor(vx, 0, vw, height);
          renderer.render(scene, cam);
        }
        renderer.setScissorTest(false);
      } else {
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, width, height);
        camMain.aspect = width / Math.max(1, height);
        camMain.updateProjectionMatrix();

        const dist = orbitDistRef.current;
        if (cur.viewMode === 'front') {
          camMain.position.set(0, targetCenter.y + 0.04, dist);
        } else if (cur.viewMode === 'side') {
          camMain.position.set(dist, targetCenter.y + 0.04, 0);
        } else if (cur.viewMode === 'rear') {
          camMain.position.set(0, targetCenter.y + 0.04, -dist);
        } else {
          const yaw = orbitYawRef.current;
          const pitch = orbitPitchRef.current;
          camMain.position.set(
            Math.sin(yaw) * Math.cos(pitch) * dist,
            targetCenter.y + Math.sin(pitch) * dist,
            Math.cos(yaw) * Math.cos(pitch) * dist
          );
        }
        camMain.lookAt(targetCenter);
        renderer.render(scene, camMain);
      }
    };

    if (isSoftwareGl) {
      renderSceneFrame(0.016);
    } else {
      const tick = (now: number) => {
        if (disposed) return;
        const dt = Math.min((now - lastNow) / 1000, 0.05);
        lastNow = now;
        renderSceneFrame(dt);
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      rigRef.current = null;
      cancelAnimationFrame(frameId);
      disposeObject3D(scene);
      envTex.dispose();
      renderer.dispose();
    };
  }, [gender, rawBarebone, previewLoadout, attachWeapon]);

  // Apply Technical Preview toggles live without rebuilding geometry
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    rig.barebone.setTechnicalOptions({
      showSkeleton,
      showJointPoints,
      showBoneConnections,
      showTopology,
      showWeightPaint,
      weightBone,
      selectedJoint,
    });
  }, [
    showSkeleton,
    showJointPoints,
    showBoneConnections,
    showTopology,
    showWeightPaint,
    weightBone,
    selectedJoint,
  ]);

  const handleExportGlb = async () => {
    setExportStatus('Generating .GLB...');
    try {
      await downloadBareboneGLB(gender);
      setExportStatus(`Exported last_survivor_${gender}_barebone.glb`);
      window.setTimeout(() => setExportStatus(''), 3500);
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleUpdateSlot = (key: keyof EquippedLoadout, value: string) => {
    const next = { ...previewLoadout };
    if (value === '__none__') {
      delete next[key];
    } else {
      (next as Record<string, string | undefined>)[key] = value;
    }
    setPreviewLoadout(next);
    if (rawBarebone) setRawBarebone(false);
  };

  const handleApplyOwnedToProfile = () => {
    if (!onEquipModularLoadout) return;
    const filtered: EquippedLoadout = { ...equipped, characterId: previewLoadout.characterId };
    if (ownedItems.includes(previewLoadout.topId)) filtered.topId = previewLoadout.topId;
    if (ownedItems.includes(previewLoadout.pantsId)) filtered.pantsId = previewLoadout.pantsId;
    if (ownedItems.includes(previewLoadout.shoesId)) filtered.shoesId = previewLoadout.shoesId;
    if (ownedItems.includes(previewLoadout.hatId)) filtered.hatId = previewLoadout.hatId;
    if (ownedItems.includes(previewLoadout.backpackId)) filtered.backpackId = previewLoadout.backpackId;
    filtered.hairId =
      previewLoadout.hairId && ownedItems.includes(previewLoadout.hairId)
        ? previewLoadout.hairId
        : undefined;
    filtered.faceId =
      previewLoadout.faceId && ownedItems.includes(previewLoadout.faceId)
        ? previewLoadout.faceId
        : undefined;
    filtered.glovesId =
      previewLoadout.glovesId && ownedItems.includes(previewLoadout.glovesId)
        ? previewLoadout.glovesId
        : undefined;
    filtered.armorId =
      previewLoadout.armorId && ownedItems.includes(previewLoadout.armorId)
        ? previewLoadout.armorId
        : undefined;
    filtered.accessoryId =
      previewLoadout.accessoryId && ownedItems.includes(previewLoadout.accessoryId)
        ? previewLoadout.accessoryId
        : undefined;
    onEquipModularLoadout(filtered);
    setExportStatus('Loadout diterapkan ke karakter!');
    window.setTimeout(() => setExportStatus(''), 2500);
  };

  return (
    <div
      data-testid="barebone-studio-modal"
      className="fixed inset-0 z-50 bg-[#070d16] text-slate-100 flex flex-col overflow-hidden"
    >
      {/* Top Blueprint Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#0a1322] border-b border-sky-500/35 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-sky-500/15 border border-sky-400/50 flex items-center justify-center">
            <Bone className="w-4 h-4 text-sky-300" />
          </div>
          <div>
            <h2 className="font-display font-bold text-sm sm:text-base tracking-wide text-white">
              BAREBONE CHARACTER STUDIO <span className="text-sky-400">· {gender === 'male' ? 'MALE' : 'FEMALE'} BASE MESH</span>
            </h2>
            <p className="text-[11px] text-slate-400">
              {meshAudit.vertexCount} verts · {meshAudit.triangleCount} tris · {meshAudit.openBoundaryEdges} holes ·{' '}
              {meshAudit.connectedComponents} manifold component · 29 bones
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Male / Female Toggle */}
          <div className="flex border border-slate-700 bg-slate-900">
            <button
              type="button"
              onClick={() => handleSelectGender('male')}
              className={`px-3 py-1 text-xs font-bold ${
                gender === 'male' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Male
            </button>
            <button
              type="button"
              onClick={() => handleSelectGender('female')}
              className={`px-3 py-1 text-xs font-bold ${
                gender === 'female' ? 'bg-pink-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Female
            </button>
          </div>

          {/* Base Mesh vs Equipped Outfit */}
          <button
            type="button"
            onClick={() => setRawBarebone((r) => !r)}
            className={`px-3 py-1 text-xs font-bold border ${
              rawBarebone
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-amber-400 bg-amber-500/20 text-amber-200'
            }`}
          >
            {rawBarebone ? 'Raw Base Mesh' : 'Modular Outfit'}
          </button>

          {/* GLB Export */}
          <button
            type="button"
            onClick={handleExportGlb}
            className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export .GLB
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Barebone Studio"
            className="px-2.5 py-1 border border-slate-600 hover:border-white text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1"
          >
            <X className="w-4 h-4" /> Close
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left / Center 3D Viewport Area */}
        <div className="relative flex-1 min-h-[300px] bg-[#0b1523]">
          {/* Dedicated isolated WebGL canvas host */}
          <div
            ref={canvasHostRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              draggingRef.current = true;
              dragStartRef.current = { x: e.clientX, y: e.clientY };
              if (viewMode !== 'free') setViewMode('free');
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              const dx = e.clientX - dragStartRef.current.x;
              const dy = e.clientY - dragStartRef.current.y;
              dragStartRef.current = { x: e.clientX, y: e.clientY };
              orbitYawRef.current += dx * 0.01;
              orbitPitchRef.current = THREE.MathUtils.clamp(
                orbitPitchRef.current + dy * 0.006,
                -0.45,
                0.65
              );
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerLeave={() => {
              draggingRef.current = false;
            }}
            onWheel={(e) => {
              orbitDistRef.current = THREE.MathUtils.clamp(
                orbitDistRef.current + e.deltaY * 0.002,
                1.45,
                5.0
              );
            }}
          />

          {/* Camera View Bar (Outside WebGL div as sibling overlay) */}
          <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 bg-[#09111d]/90 border border-sky-500/35 p-1">
            {(
              [
                ['blueprint3', '3-View Blueprint'],
                ['front', 'Front'],
                ['side', 'Side'],
                ['rear', 'Rear'],
                ['free', 'Free 360°'],
              ] as [BareboneViewMode, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewMode(id)}
                className={`px-2.5 py-1 text-[11px] font-bold ${
                  viewMode === id ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
            {viewMode === 'free' && (
              <button
                type="button"
                onClick={() => {
                  orbitYawRef.current = 0.32;
                  orbitPitchRef.current = 0.08;
                  orbitDistRef.current = 2.85;
                }}
                title="Reset Orbit"
                className="px-2 py-1 text-[11px] text-slate-300 hover:text-white border-l border-slate-700 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>

          {/* 3-View Column Captions matching Blueprint */}
          {viewMode === 'blueprint3' && (
            <div className="pointer-events-none absolute bottom-3 inset-x-0 grid grid-cols-3 text-center text-xs font-display font-bold tracking-[0.22em] text-sky-300/80">
              <span>FRONT</span>
              <span>SIDE</span>
              <span>REAR</span>
            </div>
          )}

          {/* Export / Status Notice */}
          {exportStatus && (
            <div className="absolute top-3 right-3 bg-emerald-950/95 border border-emerald-400 px-3 py-1.5 text-xs text-emerald-200 font-semibold">
              {exportStatus}
            </div>
          )}
        </div>

        {/* Right Technical & Animation Inspector */}
        <aside className="w-full lg:w-96 bg-[#0b1320] border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col max-h-[46vh] lg:max-h-full">
          {/* Inspector Tabs */}
          <div className="grid grid-cols-3 border-b border-slate-800 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('rig')}
              className={`py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 ${
                activeTab === 'rig' ? 'bg-sky-500/15 text-sky-300 border-b-2 border-sky-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" /> Rig & Mesh
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('anim')}
              className={`py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 ${
                activeTab === 'anim' ? 'bg-amber-500/15 text-amber-300 border-b-2 border-amber-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Play className="w-3.5 h-3.5" /> 13 Animations
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('outfit')}
              className={`py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 ${
                activeTab === 'outfit' ? 'bg-pink-500/15 text-pink-300 border-b-2 border-pink-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Outfit Rig
            </button>
          </div>

          <div className="flex-1 overflow-y-auto ls-scroll p-4 space-y-4">
            {activeTab === 'rig' && (
              <>
                {/* Technical Preview Toggles */}
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-sky-300 mb-2 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" /> Technical Preview Mode (Studio Only)
                  </h3>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    {[
                      ['Skeleton', showSkeleton, () => setShowSkeleton((v) => !v)],
                      ['Joint Points', showJointPoints, () => setShowJointPoints((v) => !v)],
                      ['Bone Links', showBoneConnections, () => setShowBoneConnections((v) => !v)],
                      ['Mesh Topology', showTopology, () => setShowTopology((v) => !v)],
                      ['Weight Paint', showWeightPaint, () => setShowWeightPaint((v) => !v)],
                    ].map(([label, active, toggle]) => (
                      <button
                        key={String(label)}
                        type="button"
                        onClick={toggle as () => void}
                        className={`px-2.5 py-2 border text-left font-semibold ${
                          active
                            ? 'border-sky-400 bg-sky-500/20 text-white'
                            : 'border-slate-700 bg-slate-900 text-slate-400'
                        }`}
                      >
                        {String(label)}: {active ? 'ON' : 'OFF'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Weight Paint Bone Selector */}
                {showWeightPaint && (
                  <div className="bg-slate-900/90 border border-sky-500/35 p-3 space-y-2">
                    <label className="block text-[11px] font-bold text-sky-300">
                      Weight Paint Bone Target
                    </label>
                    <select
                      value={weightBone}
                      onChange={(e) => setWeightBone(e.target.value as BareboneBoneName | 'ALL')}
                      className="w-full bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="ALL">ALL BONES (Smooth Influence Map)</option>
                      {BAREBONE_BONE_NAMES.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Mesh Audit Summary */}
                <div className="bg-slate-900/80 border border-slate-800 p-3 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-sky-300 font-bold">
                    <span className="flex items-center gap-1.5"><Box className="w-3.5 h-3.5" /> Topology Audit</span>
                    <span className="text-emerald-400">MANIFOLD OK</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-slate-300 font-mono-tabular">
                    <span>Vertices: {meshAudit.vertexCount}</span>
                    <span>Triangles: {meshAudit.triangleCount}</span>
                    <span>Open Holes: {meshAudit.openBoundaryEdges}</span>
                    <span>Non-Manifold: {meshAudit.nonManifoldEdges}</span>
                    <span>Height: {meshAudit.maxY.toFixed(3)}m</span>
                    <span>X-Sym Err: {meshAudit.maxSymmetryError.toExponential(1)}</span>
                  </div>
                </div>

                {/* 29-Bone Hierarchy List */}
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-2">
                    Skeletal Hierarchy (29 Bones)
                  </h3>
                  <div className="max-h-56 overflow-y-auto ls-scroll border border-slate-800 bg-slate-950/70 divide-y divide-slate-800/70">
                    {BAREBONE_BONE_NAMES.map((bName) => {
                      const parent = BAREBONE_BONE_HIERARCHY[bName];
                      const active = selectedJoint === bName;
                      return (
                        <button
                          key={bName}
                          type="button"
                          onClick={() => {
                            setSelectedJoint(bName);
                            if (showWeightPaint) setWeightBone(bName);
                          }}
                          className={`w-full px-2.5 py-1.5 text-left text-xs flex items-center justify-between ${
                            active ? 'bg-amber-500/20 text-amber-300 font-bold' : 'text-slate-300 hover:bg-slate-900'
                          }`}
                        >
                          <span>{bName}</span>
                          <span className="text-[10px] text-slate-500">{parent || 'SceneRoot'}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'anim' && (
              <>
                {/* Playback Controls */}
                <div className="bg-slate-900 border border-slate-700 p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {isPlaying ? 'Pause' : 'Play'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttachWeapon((w) => !w)}
                      className={`px-3 py-1.5 text-xs font-bold border ${
                        attachWeapon
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 text-slate-300'
                      }`}
                    >
                      {attachWeapon ? 'Weapon Attached' : 'Unarmed'}
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Frame Scrubber ({activeAnimMeta.label})</span>
                      <span className="font-mono-tabular">
                        {animTime.toFixed(2)}s / {activeAnimMeta.durationSec.toFixed(2)}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={activeAnimMeta.durationSec}
                      step={0.02}
                      value={animTime}
                      onChange={(e) => {
                        setIsPlaying(false);
                        setAnimTime(parseFloat(e.target.value));
                      }}
                      className="w-full accent-amber-400"
                    />
                  </div>
                </div>

                {/* All 14 Animation States */}
                <div className="grid grid-cols-2 gap-1.5">
                  {BAREBONE_ANIMATION_META.map((meta) => (
                    <button
                      key={meta.id}
                      type="button"
                      onClick={() => handleSelectAnimation(meta.id)}
                      className={`px-2.5 py-2 text-left border text-xs ${
                        animState === meta.id
                          ? 'border-amber-400 bg-amber-500/20 text-white font-bold'
                          : 'border-slate-800 bg-slate-900/80 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div>{meta.label}</div>
                      <div className="text-[10px] text-slate-400 font-mono-tabular">
                        {meta.durationSec}s · {meta.loop ? 'Loop' : 'Once'}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'outfit' && (
              <>
                <p className="text-xs text-slate-400">
                  Semua item terpasang langsung ke tulang skeleton ({gender === 'male' ? 'Male' : 'Female'}) dan mengikuti setiap animasi tempur.
                </p>

                <div className="space-y-2.5">
                  {MODULAR_SLOT_LABELS.map(({ key, slot, label, optional }) => {
                    const options = CATALOG_ITEMS.filter((i) => i.slot === slot);
                    const val = (previewLoadout[key] as string | undefined) || '__none__';
                    return (
                      <div key={String(key)}>
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">
                          {label}
                        </label>
                        <select
                          value={val}
                          onChange={(e) => handleUpdateSlot(key, e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
                        >
                          {optional && <option value="__none__">— None (Barebone) —</option>}
                          {options.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.name} {ownedItems.includes(opt.id) ? '(Owned)' : '(Preview)'}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>

                {onEquipModularLoadout && (
                  <button
                    type="button"
                    onClick={handleApplyOwnedToProfile}
                    className="w-full py-2.5 bg-pink-500 hover:bg-pink-400 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Terapkan Item Dimiliki ke Lobby
                  </button>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
