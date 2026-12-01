import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowLeft, Check, Coins, Crosshair, Gem, PawPrint, Sparkles } from 'lucide-react';
import { CATALOG_ITEMS, SCOPES, WEAPONS } from '../game/catalog';
import { purchaseCatalogItem } from '../game/rules';
import { CatalogItem, PlayerProfile, WeaponDef } from '../game/types';
import { audioSys } from '../services/audioSystem';
import { applyEnvironmentMap, detectSoftwareWebGL } from '../engine/threeHelpers';
import {
  createPetMesh,
  createWeaponMesh,
  disposeObject3D,
  updatePetAnimation,
} from '../engine/threeModels';

const PetPreview3D: React.FC<{ petId: string }> = ({ petId }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 280, container.clientHeight || 190);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTex = applyEnvironmentMap(renderer, scene);
    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 280) / (container.clientHeight || 190),
      0.1,
      30
    );
    camera.position.set(0, 0.25, 1.35);
    camera.lookAt(0, 0.05, 0);

    const hemi = new THREE.HemisphereLight(0xfbcfe8, 0x1e1b4b, 1.0);
    const key = new THREE.DirectionalLight(0xfff1d6, 1.9);
    key.position.set(2.5, 4, 3.5);
    scene.add(hemi, key);

    const petMesh = createPetMesh(petId);
    scene.add(petMesh);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const renderOnce = () => {
      if (disposed) return;
      const elapsed = clock.getElapsedTime();
      petMesh.rotation.y = elapsed * 0.65;
      updatePetAnimation(petMesh, elapsed);
      renderer.render(scene, camera);
    };

    if (isSoftwareGl) {
      renderOnce();
    } else {
      const tick = () => {
        if (disposed) return;
        renderOnce();
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      disposeObject3D(scene);
      envTex.dispose();
      renderer.dispose();
    };
  }, [petId]);

  return (
    <div
      ref={mountRef}
      className="w-full h-44 bg-[#110c21] border border-pink-500/40"
    />
  );
};

const WeaponPreview3D: React.FC<{ weaponId: string; weaponSkinId: string }> = ({
  weaponId,
  weaponSkinId,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 300, container.clientHeight || 200);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTex = applyEnvironmentMap(renderer, scene);
    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 300) / (container.clientHeight || 200),
      0.1,
      40
    );

    const def = WEAPONS[weaponId] || WEAPONS.vx47;
    const scope = def.compatibleScopes.includes('scope_2x') ? 'scope_2x' : 'none';
    const weaponMesh = createWeaponMesh(weaponId, weaponSkinId, scope);
    if (def.category === 'Melee') {
      weaponMesh.scale.setScalar(1.35);
      weaponMesh.rotation.set(0.25, 0.3, Math.PI / 2 - 0.3);
      camera.position.set(0.1, 0.35, 1.45);
      camera.lookAt(0, 0.25, 0);
    } else {
      weaponMesh.scale.setScalar(1.85);
      camera.position.set(0.35, 0.42, 1.55);
      camera.lookAt(0, 0.04, 0.22);
    }
    scene.add(weaponMesh);

    const hemi = new THREE.HemisphereLight(0xfbcfe8, 0x1e1b4b, 0.95);
    const key = new THREE.DirectionalLight(0xfff1d6, 1.9);
    key.position.set(3, 5, 4);
    scene.add(hemi, key);

    let frameId = 0;
    let angle = 0.45;
    let disposed = false;

    const renderOnce = () => {
      if (disposed) return;
      weaponMesh.rotation.y = angle;
      renderer.render(scene, camera);
    };

    if (isSoftwareGl) {
      renderOnce();
    } else {
      const tick = () => {
        if (disposed) return;
        angle += 0.012;
        renderOnce();
        frameId = requestAnimationFrame(tick);
      };
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      disposeObject3D(scene);
      envTex.dispose();
      renderer.dispose();
    };
  }, [weaponId, weaponSkinId]);

  return (
    <div
      ref={mountRef}
      className="w-full h-44 bg-[#110c21] border border-pink-500/40"
    />
  );
};

/* ---------------- PET COMPANION PANEL ---------------- */
export const PetPanel: React.FC<{
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
  onClose: () => void;
}> = ({ profile, onUpdateProfile, onClose }) => {
  const petItems = CATALOG_ITEMS.filter((i) => i.category === 'Pet');
  const activePetId = profile.equipped.petId || 'pet_kitsune_drone';
  const [selected, setSelected] = useState<CatalogItem>(
    petItems.find((i) => i.id === activePetId) || petItems[0]
  );
  const [notice, setNotice] = useState('');

  const handleEquip = (item: CatalogItem) => {
    audioSys.playUiClick(1.2);
    onUpdateProfile({
      ...profile,
      equipped: { ...profile.equipped, petId: item.id },
    });
    setNotice(`${item.name} sekarang aktif di Lobby 3D Sakura!`);
  };

  const handleBuy = (item: CatalogItem, currency: 'coins' | 'diamonds') => {
    const res = purchaseCatalogItem(profile, item, currency);
    if (!res.ok || !res.updated) {
      setNotice(res.error || 'Saldo tidak mencukupi.');
      return;
    }
    audioSys.playVictory();
    onUpdateProfile({
      ...res.updated,
      equipped: { ...res.updated.equipped, petId: item.id },
    });
    setNotice(`Berhasil membuka & memasang ${item.name}!`);
  };

  const owned = profile.ownedItems.includes(selected.id);
  const equipped = activePetId === selected.id;

  return (
    <div className="fixed inset-y-0 right-0 z-30 w-full max-w-md bg-[#110c21]/96 border-l border-pink-500/45 flex flex-col p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
            <PawPrint className="w-5 h-5 text-pink-400" /> Pet Companion 3D
          </h2>
          <p className="text-[11px] text-pink-300">Pendamping Taktis di Lobby Sakura</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 text-xs text-slate-200 border border-slate-700 hover:border-amber-400 px-3 py-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Lobby
        </button>
      </div>

      <PetPreview3D petId={selected.id} />

      <div className="mt-3 mb-2">
        <p className="text-[11px] text-amber-300 font-semibold">{selected.rarity}</p>
        <h3 className="font-display text-lg font-bold text-white">{selected.name}</h3>
        <p className="text-xs text-slate-300 mt-1">{selected.description}</p>
      </div>

      {notice && (
        <div className="mb-2 bg-pink-950/70 border border-pink-400/50 px-3 py-1.5 text-xs text-pink-100">
          {notice}
        </div>
      )}

      <div className="flex-1 overflow-y-auto ls-scroll space-y-2 pr-1 mt-1">
        {petItems.map((pet) => {
          const isOwned = profile.ownedItems.includes(pet.id);
          const isEq = activePetId === pet.id;
          const isSel = selected.id === pet.id;
          return (
            <button
              key={pet.id}
              type="button"
              onClick={() => {
                audioSys.playUiClick();
                setSelected(pet);
                setNotice('');
              }}
              className={`w-full text-left border p-3 flex items-center justify-between transition-colors ${
                isSel
                  ? 'border-pink-400 bg-pink-500/15'
                  : 'border-slate-700 bg-slate-900/80 hover:border-slate-500'
              }`}
            >
              <div>
                <p className="font-display font-bold text-sm text-white">{pet.name}</p>
                <p className="text-[11px] text-slate-400">{pet.rarity}</p>
              </div>
              <div className="text-right text-xs">
                {isEq ? (
                  <span className="text-emerald-400 font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Aktif
                  </span>
                ) : isOwned ? (
                  <span className="text-amber-300 font-semibold">Dimiliki</span>
                ) : (
                  <span className="text-sky-300 font-mono-tabular">
                    {pet.priceCoins ? `${pet.priceCoins} G` : `${pet.priceDiamonds} Dia`}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="pt-3 border-t border-slate-800 flex gap-2">
        {owned ? (
          <button
            type="button"
            disabled={equipped}
            onClick={() => handleEquip(selected)}
            className={`w-full py-2.5 text-xs font-bold uppercase tracking-wider ${
              equipped
                ? 'bg-slate-800 text-emerald-400'
                : 'bg-gradient-to-r from-pink-500 to-amber-500 text-slate-950 hover:opacity-95'
            }`}
          >
            {equipped ? 'Sedang Aktif di Lobby' : 'Pasang Pet ke Lobby'}
          </button>
        ) : (
          <>
            {selected.priceCoins !== undefined && selected.priceCoins > 0 && (
              <button
                type="button"
                onClick={() => handleBuy(selected, 'coins')}
                className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Coins className="w-4 h-4" /> Beli {selected.priceCoins}
              </button>
            )}
            {selected.priceDiamonds !== undefined && selected.priceDiamonds > 0 && (
              <button
                type="button"
                onClick={() => handleBuy(selected, 'diamonds')}
                className="flex-1 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Gem className="w-4 h-4" /> Beli {selected.priceDiamonds}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

/* ---------------- WEAPONS ARMORY & LOBBY WEAPON PANEL ---------------- */
export const WeaponsArmoryPanel: React.FC<{
  profile: PlayerProfile;
  onUpdateProfile: (next: PlayerProfile) => void;
  onClose: () => void;
}> = ({ profile, onUpdateProfile, onClose }) => {
  const weaponList: WeaponDef[] = Object.values(WEAPONS);
  const currentLobbyWeapon = profile.equipped.lobbyWeaponId || 'sakura_katana';
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponDef>(
    WEAPONS[currentLobbyWeapon] || weaponList[0]
  );

  const ownedSkins = CATALOG_ITEMS.filter(
    (i) => i.category === 'Weapon Skin' && profile.ownedItems.includes(i.id)
  );

  const equipLobbyWeapon = (weaponId: string) => {
    audioSys.playUiClick(1.2);
    onUpdateProfile({
      ...profile,
      equipped: { ...profile.equipped, lobbyWeaponId: weaponId },
    });
  };

  const equipWeaponSkin = (skinId: string) => {
    audioSys.playUiClick(1.1);
    onUpdateProfile({
      ...profile,
      equipped: { ...profile.equipped, weaponSkinId: skinId },
    });
  };

  const fireRateDisplay =
    selectedWeapon.fireRateMs > 0
      ? Math.min(100, Math.round((120 / selectedWeapon.fireRateMs) * 65))
      : 50;

  return (
    <div className="fixed inset-0 z-30 bg-[#0d0919]/96 flex flex-col p-4 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 text-xs text-slate-200 border border-slate-700 hover:border-amber-400 px-3 py-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <Crosshair className="w-5 h-5 text-amber-400" /> Weapons Armory & Showcase
            </h2>
            <p className="text-[11px] text-pink-300">
              Inspeksi statistik balistik, ganti Weapon Skin, dan pasang senjata ke karakter Lobby 3D
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 min-h-0">
        {/* Weapon Grid */}
        <div className="md:col-span-2 overflow-y-auto ls-scroll grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1 content-start">
          {weaponList.map((w) => {
            const isSelected = selectedWeapon.id === w.id;
            const isLobbyEquipped = currentLobbyWeapon === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  audioSys.playUiClick();
                  setSelectedWeapon(w);
                }}
                className={`text-left border p-3.5 transition-colors ${
                  isSelected
                    ? 'border-amber-400 bg-amber-500/12'
                    : 'border-slate-700 bg-slate-900/80 hover:border-pink-400/70'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-pink-300 font-semibold">{w.category}</span>
                  {isLobbyEquipped && (
                    <span className="bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 px-1.5 py-0.5 text-[10px] font-bold">
                      Di Tangan Lobby
                    </span>
                  )}
                </div>
                <h3 className="font-display font-bold text-base text-white">{w.name}</h3>
                <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-300 font-mono-tabular">
                  <span>DMG {w.damage}</span>
                  <span>·</span>
                  <span>RNG {w.range}m</span>
                  <span>·</span>
                  <span>MAG {w.magazineSize}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Weapon Inspector + Skins */}
        <div className="bg-slate-900/90 border border-pink-500/35 p-4 flex flex-col justify-between min-h-0 overflow-y-auto ls-scroll">
          <div>
            <WeaponPreview3D
              weaponId={selectedWeapon.id}
              weaponSkinId={profile.equipped.weaponSkinId}
            />
            <div className="mt-3">
              <p className="text-[11px] text-amber-400 font-semibold">
                {selectedWeapon.category} · Ammo {selectedWeapon.ammoType}
              </p>
              <h3 className="font-display text-lg font-bold text-white">{selectedWeapon.name}</h3>

              {/* Stat Bars */}
              <div className="space-y-2 mt-3 text-xs">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300 mb-0.5">
                    <span>Damage</span>
                    <span className="font-mono-tabular text-amber-300">{selectedWeapon.damage}</span>
                  </div>
                  <div className="h-1.5 bg-slate-800">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${Math.min(100, selectedWeapon.damage)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300 mb-0.5">
                    <span>Fire Rate</span>
                    <span className="font-mono-tabular text-pink-300">{fireRateDisplay}</span>
                  </div>
                  <div className="h-1.5 bg-slate-800">
                    <div className="h-full bg-pink-400" style={{ width: `${fireRateDisplay}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300 mb-0.5">
                    <span>Effective Range</span>
                    <span className="font-mono-tabular text-sky-300">{selectedWeapon.range} m</span>
                  </div>
                  <div className="h-1.5 bg-slate-800">
                    <div
                      className="h-full bg-sky-400"
                      style={{ width: `${Math.min(100, Math.round((selectedWeapon.range / 260) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              {selectedWeapon.compatibleScopes.length > 0 && (
                <p className="text-[11px] text-slate-400 mt-3">
                  Optik kompatibel:{' '}
                  <span className="text-slate-200">
                    {selectedWeapon.compatibleScopes.map((s) => SCOPES[s].shortLabel).join(', ')}
                  </span>
                </p>
              )}

              {/* Owned Weapon Skins */}
              <div className="mt-4">
                <p className="text-xs font-bold text-white flex items-center gap-1.5 mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-pink-400" /> Weapon Skins Dimiliki
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ownedSkins.map((sk) => {
                    const active = profile.equipped.weaponSkinId === sk.id;
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => equipWeaponSkin(sk.id)}
                        className={`px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                          active
                            ? 'border-pink-400 bg-pink-500/20 text-white'
                            : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {sk.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={currentLobbyWeapon === selectedWeapon.id}
            onClick={() => equipLobbyWeapon(selectedWeapon.id)}
            className={`mt-4 w-full py-2.5 text-xs font-bold uppercase tracking-wider ${
              currentLobbyWeapon === selectedWeapon.id
                ? 'bg-slate-800 text-emerald-400'
                : 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950'
            }`}
          >
            {currentLobbyWeapon === selectedWeapon.id
              ? 'Terpasang di Karakter Lobby'
              : 'Pegang Senjata di Lobby 3D'}
          </button>
        </div>
      </div>
    </div>
  );
};
