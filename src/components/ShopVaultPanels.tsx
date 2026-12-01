import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowLeft, Check, Coins, Gem, Smile } from 'lucide-react';
import {
  CATALOG_ITEMS,
  CHARACTERS,
} from '../game/catalog';
import { purchaseCatalogItem } from '../game/rules';
import {
  CatalogItem,
  ItemCategory,
  PlayerProfile,
} from '../game/types';
import { audioSys } from '../services/audioSystem';
import {
  applyEnvironmentMap,
  detectSoftwareWebGL,
} from '../engine/threeHelpers';
import {
  createBuggyMesh,
  createCharacterRig,
  createPetMesh,
  createWeaponMesh,
  disposeObject3D,
  updateCharacterPose,
  updatePetAnimation,
} from '../engine/threeModels';

const ItemPreview3D: React.FC<{ item: CatalogItem }> = ({ item }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 260, container.clientHeight || 200);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTex = applyEnvironmentMap(renderer, scene);
    const camera = new THREE.PerspectiveCamera(42, (container.clientWidth || 260) / (container.clientHeight || 200), 0.1, 40);

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.9);
    const key = new THREE.DirectionalLight(0xfff1d6, 1.8);
    key.position.set(3, 5, 4);
    scene.add(hemi, key);

    let subject: THREE.Object3D;
    let charRig: ReturnType<typeof createCharacterRig> | null = null;
    let isPetPreview = false;
    if (item.category === 'Pet') {
      subject = createPetMesh(item.id);
      isPetPreview = true;
      camera.position.set(0, 0.25, 1.35);
      camera.lookAt(0, 0.05, 0);
    } else if (item.category === 'Vehicle') {
      subject = createBuggyMesh(item.id);
      subject.scale.setScalar(0.58);
      camera.position.set(0, 1.8, 3.6);
      camera.lookAt(0, 0.5, 0);
    } else if (item.category === 'Weapon Skin') {
      subject = createWeaponMesh('vx47', item.id, 'scope_2x');
      subject.scale.setScalar(1.8);
      camera.position.set(0.3, 0.45, 1.5);
      camera.lookAt(0, 0.05, 0.2);
    } else {
      charRig = createCharacterRig({
        characterId: item.characterId || 'char_kael',
        topId: item.slot === 'top' ? item.id : 'top_barebone_raw',
        pantsId: item.slot === 'pants' ? item.id : 'pants_tactical',
        shoesId: item.slot === 'shoes' ? item.id : 'shoes_combat',
        hatId: item.slot === 'hat' ? item.id : 'hat_none',
        weaponSkinId: 'wskin_factory',
        emoteId: 'emote_salute',
        backpackId: item.slot === 'backpack' ? item.id : 'pack_standard',
        parachuteId: 'chute_vanguard',
        vehicleId: 'veh_sandrunner',
      });
      charRig.weaponMount.add(createWeaponMesh('vx47', 'wskin_factory', 'scope_1x'));
      subject = charRig.root;
      camera.position.set(0, 1.45, 3.0);
      camera.lookAt(0, 1.0, 0);
    }
    scene.add(subject);

    let frameId = 0;
    let angle = 0.4;
    let t = 0;
    let disposed = false;

    const renderOnce = () => {
      if (disposed) return;
      subject.rotation.y = angle;
      if (charRig) {
        updateCharacterPose(charRig, { mode: 'lobbyIdle', time: t, dt: 0.016 });
      }
      if (isPetPreview) {
        updatePetAnimation(subject as THREE.Group, t);
      }
      renderer.render(scene, camera);
    };

    if (isSoftwareGl) {
      renderOnce();
    } else {
      const tick = () => {
        if (disposed) return;
        angle += 0.014;
        t += 0.016;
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
  }, [item.id]);

  return <div ref={mountRef} className="w-full h-44 bg-[#0a0f18] border border-slate-700/80" />;
};

/* ---------------- CHARACTER SELECTION ---------------- */
export const CharacterPanel: React.FC<{
  profile: PlayerProfile;
  onEquipCharacter: (charId: string) => void;
  onUnlockItem: (item: CatalogItem, currency: 'coins' | 'diamonds') => void;
  onTriggerEmote?: () => void;
  onClose: () => void;
}> = ({ profile, onEquipCharacter, onUnlockItem, onTriggerEmote, onClose }) => {
  const activeCharItem =
    CATALOG_ITEMS.find((i) => i.characterId === profile.equipped.characterId) || CATALOG_ITEMS[0];

  return (
    <div className="fixed inset-y-0 right-0 z-30 w-full max-w-md bg-[#110c21]/96 border-l border-pink-500/45 flex flex-col p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Character Selection</h2>
          <p className="text-[11px] text-pink-300">Barebone Humanoid Anatomical Rig</p>
        </div>
        <div className="flex items-center gap-1.5">
          {onTriggerEmote && (
            <button
              type="button"
              onClick={onTriggerEmote}
              className="flex items-center gap-1 text-xs text-pink-200 hover:text-white px-2.5 py-1.5 border border-pink-500/50 bg-pink-500/15"
            >
              <Smile className="w-3.5 h-3.5" /> Emote
            </button>
          )}
          <button type="button" onClick={onClose} className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white px-2.5 py-1.5 border border-slate-700">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        </div>
      </div>
      <div className="mb-3">
        <ItemPreview3D item={activeCharItem} />
      </div>
      <div className="flex-1 overflow-y-auto ls-scroll space-y-3 pr-1">
        {CHARACTERS.map((ch) => {
          const owned = profile.ownedItems.includes(ch.id);
          const equipped = profile.equipped.characterId === ch.id;
          const catItem = CATALOG_ITEMS.find((i) => i.id === ch.id)!;
          return (
            <div key={ch.id} className={`border p-3.5 ${equipped ? 'border-amber-400 bg-amber-500/10' : 'border-slate-700 bg-slate-900/75'}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-base text-white">
                    {ch.name} "{ch.codename}"
                  </h3>
                  <p className="text-xs text-slate-400">{ch.role}</p>
                </div>
                <span className="w-4 h-4 border border-white/40" style={{ backgroundColor: ch.accentColor }} />
              </div>
              <p className="text-xs text-sky-300 mt-2">
                <span className="font-semibold">{ch.passiveName}:</span> {ch.passiveDesc}
              </p>
              <div className="mt-3 flex items-center justify-end gap-2">
                {owned ? (
                  <button
                    type="button"
                    disabled={equipped}
                    onClick={() => {
                      audioSys.playUiClick(1.2);
                      onEquipCharacter(ch.id);
                    }}
                    className={`px-4 py-1.5 text-xs font-semibold ${
                      equipped ? 'bg-slate-700 text-slate-300' : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {equipped ? 'Equipped' : 'Select'}
                  </button>
                ) : (
                  <>
                    {catItem.priceCoins !== undefined && (
                      <button
                        type="button"
                        onClick={() => onUnlockItem(catItem, 'coins')}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1"
                      >
                        <Coins className="w-3.5 h-3.5" /> {catItem.priceCoins}
                      </button>
                    )}
                    {catItem.priceDiamonds !== undefined && (
                      <button
                        type="button"
                        onClick={() => onUnlockItem(catItem, 'diamonds')}
                        className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold flex items-center gap-1"
                      >
                        <Gem className="w-3.5 h-3.5" /> {catItem.priceDiamonds}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ---------------- SHOP PANEL ---------------- */
const SHOP_CATEGORIES: ItemCategory[] = [
  'Character',
  'Outfit',
  'Weapon Skin',
  'Pet',
  'Emote',
  'Backpack',
  'Parachute',
  'Vehicle',
];

export const ShopPanel: React.FC<{
  profile: PlayerProfile;
  onPurchase: (updated: PlayerProfile, itemName: string) => void;
  onClose: () => void;
}> = ({ profile, onPurchase, onClose }) => {
  const [cat, setCat] = useState<ItemCategory>('Outfit');
  const items = CATALOG_ITEMS.filter((i) => i.category === cat && ((i.priceCoins ?? 0) > 0 || (i.priceDiamonds ?? 0) > 0));
  const [selected, setSelected] = useState<CatalogItem>(items[0] || CATALOG_ITEMS[0]);
  const [confirmItem, setConfirmItem] = useState<{ item: CatalogItem; currency: 'coins' | 'diamonds' } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const first = CATALOG_ITEMS.find((i) => i.category === cat && ((i.priceCoins ?? 0) > 0 || (i.priceDiamonds ?? 0) > 0));
    if (first) setSelected(first);
    setErrorMsg('');
  }, [cat]);

  const confirmBuy = () => {
    if (!confirmItem) return;
    const res = purchaseCatalogItem(profile, confirmItem.item, confirmItem.currency);
    if (!res.ok || !res.updated) {
      setErrorMsg(res.error || 'Pembelian gagal.');
      setConfirmItem(null);
      return;
    }
    audioSys.playVictory();
    onPurchase(res.updated, confirmItem.item.name);
    setConfirmItem(null);
    setErrorMsg('');
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#090e17]/95 flex flex-col p-5 md:p-7">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <button type="button" onClick={onClose} className="flex items-center gap-1.5 text-xs text-slate-200 border border-slate-700 px-3 py-1.5 hover:border-amber-400">
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
          <h2 className="font-display text-2xl font-bold text-white">Tactical Armory Shop</h2>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono-tabular font-bold">
          <span className="text-amber-400 flex items-center gap-1"><Coins className="w-4 h-4" /> {profile.coins.toLocaleString()}</span>
          <span className="text-sky-400 flex items-center gap-1"><Gem className="w-4 h-4" /> {profile.diamonds.toLocaleString()}</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4">
        {SHOP_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-3.5 py-2 text-xs font-semibold whitespace-nowrap ${
              cat === c ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="mb-3 bg-red-950/90 border border-red-500 px-4 py-2 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-5 min-h-0">
        <div className="md:col-span-2 overflow-y-auto ls-scroll grid grid-cols-1 sm:grid-cols-2 gap-3 pr-1 content-start">
          {items.map((item) => {
            const owned = profile.ownedItems.includes(item.id);
            const active = selected.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  audioSys.playUiClick();
                  setSelected(item);
                  setErrorMsg('');
                }}
                className={`text-left border p-3.5 transition-colors ${
                  active ? 'border-amber-400 bg-amber-500/10' : 'border-slate-700 bg-slate-900/75 hover:border-slate-500'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span>{item.rarity}</span>
                  {owned && <span className="text-emerald-400 font-semibold flex items-center gap-1"><Check className="w-3 h-3" /> Owned</span>}
                </div>
                <h3 className="font-display font-bold text-sm text-white">{item.name}</h3>
                <div className="flex items-center gap-3 mt-2 text-xs font-mono-tabular">
                  {item.priceCoins !== undefined && item.priceCoins > 0 && (
                    <span className="text-amber-400 flex items-center gap-1"><Coins className="w-3.5 h-3.5" /> {item.priceCoins}</span>
                  )}
                  {item.priceDiamonds !== undefined && item.priceDiamonds > 0 && (
                    <span className="text-sky-400 flex items-center gap-1"><Gem className="w-3.5 h-3.5" /> {item.priceDiamonds}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="bg-slate-900/90 border border-slate-700 p-4 flex flex-col justify-between">
          <div>
            <ItemPreview3D item={selected} />
            <div className="mt-4">
              <p className="text-xs text-amber-400 font-semibold">{selected.category} · {selected.rarity}</p>
              <h3 className="font-display text-lg font-bold text-white mt-0.5">{selected.name}</h3>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">{selected.description}</p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {profile.ownedItems.includes(selected.id) ? (
              <div className="w-full py-2.5 text-center bg-slate-800 text-emerald-400 text-xs font-semibold">
                Item Sudah Dimiliki (Cek Vault)
              </div>
            ) : (
              <div className="flex gap-2">
                {selected.priceCoins !== undefined && selected.priceCoins > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmItem({ item: selected, currency: 'coins' })}
                    className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Coins className="w-4 h-4" /> Buy {selected.priceCoins}
                  </button>
                )}
                {selected.priceDiamonds !== undefined && selected.priceDiamonds > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmItem({ item: selected, currency: 'diamonds' })}
                    className="flex-1 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Gem className="w-4 h-4" /> Buy {selected.priceDiamonds}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {confirmItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#0e1522] border border-amber-400 p-5 max-w-sm w-full">
            <h4 className="font-display text-lg font-bold text-white">Confirm Purchase</h4>
            <p className="text-xs text-slate-300 mt-2">
              Beli <span className="text-white font-semibold">{confirmItem.item.name}</span> seharga{' '}
              <span className="text-amber-400 font-bold">
                {confirmItem.currency === 'coins' ? `${confirmItem.item.priceCoins} Coins` : `${confirmItem.item.priceDiamonds} Diamonds`}
              </span>
              ?
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button type="button" onClick={() => setConfirmItem(null)} className="px-4 py-2 bg-slate-800 text-xs text-slate-200">
                Cancel
              </button>
              <button type="button" onClick={confirmBuy} className="px-4 py-2 bg-amber-500 text-slate-950 text-xs font-bold">
                Purchase
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ---------------- VAULT PANEL ---------------- */
export const VaultPanel: React.FC<{
  profile: PlayerProfile;
  onEquipItem: (item: CatalogItem) => void;
  onTriggerEmote?: () => void;
  onClose: () => void;
}> = ({ profile, onEquipItem, onTriggerEmote, onClose }) => {
  const [cat, setCat] = useState<ItemCategory>('Outfit');
  const ownedCatalog = CATALOG_ITEMS.filter(
    (i) => profile.ownedItems.includes(i.id) && i.category === cat
  );

  const isEquipped = (item: CatalogItem) => {
    const eq = profile.equipped;
    return (
      eq.characterId === item.id ||
      eq.topId === item.id ||
      eq.pantsId === item.id ||
      eq.shoesId === item.id ||
      eq.hatId === item.id ||
      eq.weaponSkinId === item.id ||
      eq.emoteId === item.id ||
      eq.backpackId === item.id ||
      eq.parachuteId === item.id ||
      eq.vehicleId === item.id ||
      eq.petId === item.id
    );
  };

  const previewVaultItem =
    ownedCatalog.find((item) => isEquipped(item)) ||
    ownedCatalog[0] ||
    CATALOG_ITEMS.find((i) => i.id === profile.equipped.topId) ||
    CATALOG_ITEMS[0];

  return (
    <div className="fixed inset-y-0 right-0 z-30 w-full max-w-lg bg-[#110c21]/96 border-l border-pink-500/45 flex flex-col p-5">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Vault & Inventory</h2>
          <p className="text-[11px] text-pink-300">Season 1 Sakura Loadout</p>
        </div>
        <div className="flex items-center gap-1.5">
          {onTriggerEmote && (
            <button
              type="button"
              onClick={onTriggerEmote}
              className="flex items-center gap-1 text-xs text-pink-200 border border-pink-500/50 bg-pink-500/15 px-2.5 py-1.5 hover:text-white"
            >
              <Smile className="w-3.5 h-3.5" /> Emote
            </button>
          )}
          <button type="button" onClick={onClose} className="flex items-center gap-1.5 text-xs text-slate-300 border border-slate-700 px-3 py-1.5 hover:border-amber-400">
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
        </div>
      </div>

      <div className="mb-3">
        <ItemPreview3D item={previewVaultItem} />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3">
        {SHOP_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              cat === c ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-700 text-slate-300'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto ls-scroll space-y-2.5 pr-1">
        {ownedCatalog.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">Belum ada item di kategori ini. Kunjungi Shop atau Lucky Royale!</p>
        ) : (
          ownedCatalog.map((item) => {
            const active = isEquipped(item);
            return (
              <div key={item.id} className={`border p-3 flex items-center justify-between gap-3 ${active ? 'border-amber-400 bg-amber-500/10' : 'border-slate-700 bg-slate-900/75'}`}>
                <div>
                  <p className="text-[11px] text-slate-400">{item.rarity}</p>
                  <h4 className="font-display font-bold text-sm text-white">{item.name}</h4>
                  <p className="text-xs text-slate-300 mt-0.5">{item.description}</p>
                </div>
                <button
                  type="button"
                  disabled={active}
                  onClick={() => {
                    audioSys.playUiClick(1.15);
                    onEquipItem(item);
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold shrink-0 ${
                    active ? 'bg-slate-700 text-emerald-300' : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }`}
                >
                  {active ? 'Equipped' : 'Equip'}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
