import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Cpu, Crosshair, RotateCcw, Save, SlidersHorizontal, Smartphone, Sparkles, Zap } from 'lucide-react';
import { DEFAULT_HUD_LAYOUT, HUD_PRESETS } from '../game/catalog';
import { BOT_DIFFICULTY_CONFIG } from '../game/botAi';
import {
  applyLowEndModeSettings,
  applyPresetToSettings,
  CanonicalGraphicsPreset,
  computeAutoOptimizedSettings,
  detectDeviceCapabilities,
  normalizeGraphicsPreset,
} from '../game/performance';
import { mergeHudLayout } from '../game/rules';
import {
  BotDifficulty,
  EffectsQuality,
  FpsLimitOption,
  GraphicsPreset,
  HudButtonLayout,
  HudLayoutConfig,
  HudPresetId,
  PlayerProfile,
  PlayerSettings,
  SkyWeatherPreset,
  TextureQuality,
} from '../game/types';

type SettingsTab = 'Graphics' | 'Audio' | 'Controls' | 'HUD Layout' | 'Account';
type HudEditableKey =
  | 'joystick'
  | 'fireRight'
  | 'fireLeft'
  | 'aim'
  | 'jump'
  | 'crouch'
  | 'prone'
  | 'reload'
  | 'grenade'
  | 'melee'
  | 'interact'
  | 'sprint';

const HUD_BUTTON_META: { key: Exclude<HudEditableKey, 'joystick'>; label: string }[] = [
  { key: 'fireRight', label: 'Fire (R)' },
  { key: 'fireLeft', label: 'Fire (L)' },
  { key: 'aim', label: 'Aim' },
  { key: 'jump', label: 'Jump' },
  { key: 'crouch', label: 'Crouch' },
  { key: 'prone', label: 'Prone' },
  { key: 'reload', label: 'Reload' },
  { key: 'grenade', label: 'Frag' },
  { key: 'melee', label: 'Melee' },
  { key: 'interact', label: 'Interact' },
  { key: 'sprint', label: 'Sprint' },
];

export const HudLayoutEditor: React.FC<{
  initialLayout: HudLayoutConfig;
  onSave: (next: HudLayoutConfig) => void;
  onClose?: () => void;
}> = ({ initialLayout, onSave, onClose }) => {
  const [draftHud, setDraftHud] = useState<HudLayoutConfig>(() =>
    mergeHudLayout(initialLayout, DEFAULT_HUD_LAYOUT)
  );
  const [selectedKey, setSelectedKey] = useState<HudEditableKey>('fireRight');
  const [activePreset, setActivePreset] = useState<HudPresetId | null>(null);
  const [savedNotice, setSavedNotice] = useState('');
  const draggingRef = useRef<HudEditableKey | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const selectedSize =
    selectedKey === 'joystick'
      ? draftHud.joystickSize
      : (draftHud[selectedKey] as HudButtonLayout).size;
  const selectedOpacity =
    selectedKey === 'joystick'
      ? draftHud.joystickOpacity
      : (draftHud[selectedKey] as HudButtonLayout).opacity;

  const updateSelected = (patch: Partial<HudButtonLayout>) => {
    if (selectedKey === 'joystick') {
      setDraftHud((prev) => ({
        ...prev,
        joystickPos: {
          xPct: patch.xPct ?? prev.joystickPos.xPct,
          yPct: patch.yPct ?? prev.joystickPos.yPct,
        },
        joystickSize: patch.size ?? prev.joystickSize,
        joystickOpacity: patch.opacity ?? prev.joystickOpacity,
      }));
      return;
    }
    setDraftHud((prev) => ({
      ...prev,
      [selectedKey]: { ...(prev[selectedKey] as HudButtonLayout), ...patch },
    }));
  };

  const applyDragAt = (clientX: number, clientY: number) => {
    const key = draggingRef.current;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!key || !rect) return;
    const xPct = Math.round(Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.round(Math.max(10, Math.min(92, ((clientY - rect.top) / rect.height) * 100)));
    setDraftHud((prev) => {
      if (key === 'joystick') {
        return { ...prev, joystickPos: { xPct, yPct } };
      }
      return {
        ...prev,
        [key]: { ...(prev[key] as HudButtonLayout), xPct, yPct },
      };
    });
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['default', 'two_finger', 'three_finger', 'four_finger'] as HudPresetId[]).map((pid) => {
            const preset = HUD_PRESETS[pid];
            return (
              <button
                key={pid}
                type="button"
                data-testid={`hud-preset-${pid}`}
                onClick={() => {
                  const next = mergeHudLayout(preset.layout, DEFAULT_HUD_LAYOUT);
                  setDraftHud(next);
                  setActivePreset(pid);
                  setSavedNotice(`Preset ${preset.label} dimuat.`);
                }}
                className={`px-2.5 py-1.5 border font-semibold transition-colors ${
                  activePreset === pid
                    ? 'bg-amber-500 border-amber-300 text-slate-950'
                    : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-amber-400'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          {savedNotice && <span className="text-emerald-400 font-semibold">{savedNotice}</span>}
          <button
            type="button"
            data-testid="hud-editor-reset"
            onClick={() => {
              const resetLayout = mergeHudLayout(DEFAULT_HUD_LAYOUT, DEFAULT_HUD_LAYOUT);
              setDraftHud(resetLayout);
              setActivePreset('default');
              onSave(resetLayout);
              setSavedNotice('Layout direset ke default.');
            }}
            className="px-3 py-1.5 bg-slate-800 border border-slate-600 text-slate-200 flex items-center gap-1 hover:border-slate-400"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            type="button"
            data-testid="hud-editor-save"
            onClick={() => {
              onSave(draftHud);
              setSavedNotice('HUD layout disimpan.');
            }}
            className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1"
          >
            <Save className="w-3.5 h-3.5" /> Save Layout
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 bg-slate-800 border border-slate-600 text-white font-semibold"
            >
              Selesai
            </button>
          )}
        </div>
      </div>

      {/* Interactive Landscape Drag Preview */}
      <div
        ref={canvasRef}
        data-testid="hud-editor-canvas"
        onPointerMove={(e) => {
          if (draggingRef.current) applyDragAt(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          draggingRef.current = null;
        }}
        onPointerCancel={() => {
          draggingRef.current = null;
        }}
        className="relative w-full aspect-video max-h-64 bg-[#070b12] border border-slate-600 overflow-hidden touch-none select-none"
      >
        {/* Reference HUD guides (non-interactive) */}
        <div className="absolute top-2 left-2 w-12 h-12 rounded-full border border-slate-700/70 bg-slate-900/50 flex items-center justify-center text-[8px] text-slate-500">
          MAP
        </div>
        <div className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-0.5 border border-slate-700/70 text-[8px] text-slate-500">
          ALIVE | KILL · COMPASS
        </div>
        <div className="absolute top-2 right-2 px-3 py-1 border border-slate-700/70 text-[8px] text-slate-500">
          WEAPONS 30/120
        </div>
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-4 py-1 border border-slate-700/70 text-[8px] text-slate-500">
          EP / HP STATUS
        </div>

        {/* Draggable Analog Joystick */}
        <button
          type="button"
          data-testid="hud-drag-joystick"
          onPointerDown={(e) => {
            e.stopPropagation();
            draggingRef.current = 'joystick';
            setSelectedKey('joystick');
          }}
          style={{
            left: `${draftHud.joystickPos.xPct}%`,
            top: `${draftHud.joystickPos.yPct}%`,
            transform: `translate(-50%, -50%) scale(${draftHud.joystickSize})`,
            opacity: draftHud.joystickOpacity,
          }}
          className={`absolute w-16 h-16 rounded-full border-2 flex items-center justify-center text-[9px] font-bold cursor-move ${
            selectedKey === 'joystick'
              ? 'border-amber-400 bg-amber-500/25 text-white'
              : 'border-slate-400 bg-slate-800/70 text-slate-200'
          }`}
        >
          ANALOG
        </button>

        {/* Draggable Action Buttons */}
        {HUD_BUTTON_META.map(({ key, label }) => {
          const cfg = draftHud[key] as HudButtonLayout;
          const active = selectedKey === key;
          return (
            <button
              key={key}
              type="button"
              data-testid={`hud-drag-${key}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                draggingRef.current = key;
                setSelectedKey(key);
              }}
              style={{
                left: `${cfg.xPct}%`,
                top: `${cfg.yPct}%`,
                transform: `translate(-50%, -50%) scale(${cfg.size})`,
                opacity: cfg.opacity,
              }}
              className={`absolute w-11 h-11 rounded-full border-2 text-[9px] font-bold flex items-center justify-center cursor-move ${
                active
                  ? 'border-amber-400 bg-amber-500/35 text-white'
                  : 'border-slate-400 bg-slate-800/80 text-slate-200'
              }`}
            >
              {key === 'fireRight' ? <Crosshair className="w-4 h-4" /> : label}
            </button>
          );
        })}
      </div>

      {/* Selected Control Size & Opacity */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-950/70 border border-slate-800 p-3">
        <div>
          <span className="text-slate-400 block mb-1">Kontrol Terpilih</span>
          <span className="font-bold text-amber-300 text-sm uppercase">
            {selectedKey === 'joystick'
              ? 'Analog Joystick'
              : HUD_BUTTON_META.find((b) => b.key === selectedKey)?.label || selectedKey}
          </span>
          <span className="block text-[10px] text-slate-400 mt-0.5">
            Posisi:{' '}
            {selectedKey === 'joystick'
              ? `${draftHud.joystickPos.xPct}%, ${draftHud.joystickPos.yPct}%`
              : `${(draftHud[selectedKey] as HudButtonLayout).xPct}%, ${(draftHud[selectedKey] as HudButtonLayout).yPct}%`}
          </span>
        </div>
        <label className="block">
          <span className="text-slate-300 block mb-1">Size ({selectedSize.toFixed(2)}x)</span>
          <input
            type="range"
            min={0.7}
            max={1.5}
            step={0.05}
            value={selectedSize}
            onChange={(e) => updateSelected({ size: Number(e.target.value) })}
            className="w-full accent-amber-500"
          />
        </label>
        <label className="block">
          <span className="text-slate-300 block mb-1">Opacity ({Math.round(selectedOpacity * 100)}%)</span>
          <input
            type="range"
            min={0.3}
            max={1.0}
            step={0.05}
            value={selectedOpacity}
            onChange={(e) => updateSelected({ opacity: Number(e.target.value) })}
            className="w-full accent-amber-500"
          />
        </label>
      </div>
    </div>
  );
};

export const SettingsPanel: React.FC<{
  profile: PlayerProfile;
  onUpdateSettings: (next: PlayerSettings) => void;
  onUpdateHudLayout: (next: HudLayoutConfig) => void;
  onLinkGoogle: () => void;
  onLinkFacebook: () => void;
  onLogout: () => void;
  onClose: () => void;
}> = ({
  profile,
  onUpdateSettings,
  onUpdateHudLayout,
  onLinkGoogle,
  onLinkFacebook,
  onLogout,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>('Graphics');
  const [draftSettings, setDraftSettings] = useState<PlayerSettings>(profile.settings);
  const [savedNotice, setSavedNotice] = useState('');
  const deviceCaps = useMemo(() => detectDeviceCapabilities(), []);

  useEffect(() => {
    setDraftSettings(profile.settings);
  }, [profile.settings]);

  const commitSettings = (next: PlayerSettings, notice = '') => {
    setDraftSettings(next);
    if (notice) setSavedNotice(notice);
    onUpdateSettings(next);
  };

  const applyPreset = (preset: GraphicsPreset) => {
    const next = applyPresetToSettings(draftSettings, preset, deviceCaps);
    commitSettings(
      next,
      `Preset ${next.graphicsPreset} diterapkan (${next.fpsLimit} FPS · Render ${next.renderDistance}m)`
    );
  };

  const handleAutoOptimize = () => {
    const next = computeAutoOptimizedSettings(draftSettings, deviceCaps);
    commitSettings(
      next,
      `Auto Optimization selesai: ${next.graphicsPreset} · ${next.fpsLimit} FPS${
        next.autoLowEndMode ? ' (Low-End Mode Aktif)' : ''
      }`
    );
  };

  const handleToggleLowEndMode = (enabled: boolean) => {
    const next = enabled
      ? applyLowEndModeSettings(draftSettings, deviceCaps)
      : { ...draftSettings, autoLowEndMode: false };
    commitSettings(
      next,
      enabled
        ? `Auto Low-End Mode AKTIF (${next.fpsLimit} FPS · Shadow OFF · Hemat RAM)`
        : 'Auto Low-End Mode dinonaktifkan.'
    );
  };

  const updateSetting = <K extends keyof PlayerSettings>(key: K, val: PlayerSettings[K]) => {
    const next = { ...draftSettings, [key]: val };
    commitSettings(next);
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#090e17]/95 flex flex-col p-3 sm:p-5 md:p-7 ls-safe-area">
      <div className="flex items-center justify-between mb-2.5 sm:mb-4 gap-2">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <button type="button" onClick={onClose} className="flex items-center gap-1.5 text-xs text-slate-200 border border-slate-700 px-3 py-1.5 hover:border-amber-400 shrink-0">
            <ArrowLeft className="w-4 h-4" /> Lobby
          </button>
          <h2 className="font-display text-lg sm:text-2xl font-bold text-white truncate">Settings & Calibration</h2>
        </div>
        {savedNotice && <span className="text-[11px] sm:text-xs text-emerald-400 font-semibold truncate">{savedNotice}</span>}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1.5 mb-2.5 sm:mb-4 shrink-0">
        {(['Graphics', 'Audio', 'Controls', 'HUD Layout', 'Account'] as SettingsTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-xs font-semibold whitespace-nowrap ${
              tab === t ? 'bg-amber-500 text-slate-950' : 'bg-slate-900 border border-slate-700 text-slate-300'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto ls-scroll bg-slate-900/80 border border-slate-700 p-5">
        {tab === 'Graphics' && (
          <div className="space-y-5 max-w-3xl text-xs">
            {/* Auto Device Detection & One-Tap Optimization */}
            <div className="bg-slate-950/90 border border-slate-700 p-4 space-y-3" data-testid="device-capabilities-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-amber-400" />
                  <span className="font-bold text-white uppercase tracking-wider">
                    Auto Device Detection & Android 10+ Optimizer
                  </span>
                </div>
                <span className="px-2 py-0.5 bg-amber-500/15 border border-amber-400/50 text-amber-300 font-semibold uppercase text-[10px]">
                  Tier: {deviceCaps.recommendedTier}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="bg-slate-900/90 border border-slate-800 p-2">
                  <span className="text-slate-400 block">Platform / OS</span>
                  <span className="font-semibold text-white">
                    {deviceCaps.platform === 'android'
                      ? `Android ${deviceCaps.androidVersion ?? 10} (API ${deviceCaps.androidApiLevel ?? 29})`
                      : deviceCaps.platform === 'ios'
                      ? 'iOS'
                      : 'Desktop / WebGL'}
                  </span>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 p-2">
                  <span className="text-slate-400 block">RAM & CPU</span>
                  <span className="font-semibold text-white font-mono-tabular">
                    {deviceCaps.ramTier} ({deviceCaps.ramGb} GB) · {deviceCaps.cpuCores} Cores
                  </span>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 p-2">
                  <span className="text-slate-400 block">Screen & Ratio</span>
                  <span className="font-semibold text-white font-mono-tabular">
                    {deviceCaps.screenWidth}x{deviceCaps.screenHeight} · {deviceCaps.aspectRatioLabel}
                  </span>
                </div>
                <div className="bg-slate-900/90 border border-slate-800 p-2">
                  <span className="text-slate-400 block">GPU / API</span>
                  <span className="font-semibold text-sky-300 truncate block" title={deviceCaps.gpuRenderer}>
                    {deviceCaps.graphicsApi}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  data-testid="btn-auto-optimization"
                  onClick={handleAutoOptimize}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  AUTO OPTIMIZATION
                </button>

                <label className="flex items-center gap-2.5 cursor-pointer bg-slate-900 border border-slate-700 px-3 py-1.5">
                  <input
                    type="checkbox"
                    data-testid="toggle-auto-low-end-mode"
                    checked={Boolean(draftSettings.autoLowEndMode)}
                    onChange={(e) => handleToggleLowEndMode(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  <span className="font-semibold text-slate-100 flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                    AUTO LOW-END MODE (RAM 2GB / Anti-Lag)
                  </span>
                </label>
              </div>
            </div>

            {/* Graphics Presets */}
            <div>
              <p className="font-semibold text-white mb-1">Graphics Quality Preset</p>
              <p className="text-[11px] text-slate-400 mb-2">
                Low (Shadow OFF, AA OFF, Texture 128px, 30 FPS) · Medium (40 FPS) · High (60 FPS) · Ultra (90 FPS jika didukung)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['Low', 'Medium', 'High', 'Ultra'] as CanonicalGraphicsPreset[]).map((p) => {
                  const active = normalizeGraphicsPreset(draftSettings.graphicsPreset) === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      data-testid={`preset-${p.toLowerCase()}`}
                      onClick={() => applyPreset(p)}
                      className={`px-4 py-2 font-semibold border transition-colors ${
                        active
                          ? 'bg-amber-500 border-amber-300 text-slate-950'
                          : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-amber-400'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* FPS & Rendering Options */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-slate-300 block mb-1 flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-400" /> FPS Limit & Frame Pacing
                </span>
                <select
                  data-testid="select-fps-limit"
                  value={draftSettings.fpsLimit}
                  onChange={(e) => updateSetting('fpsLimit', Number(e.target.value) as FpsLimitOption)}
                  className="w-full bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                >
                  <option value={20}>20 FPS (Ultra Low · Hemat Baterai Maksimal)</option>
                  <option value={30}>30 FPS (Low · Default Perangkat Low-End)</option>
                  <option value={40}>40 FPS (Medium · Balanced)</option>
                  <option value={60}>60 FPS (High · Smooth)</option>
                  <option value={90}>
                    90 FPS (Ultra{deviceCaps.supportsHighRefresh ? ' · Supported' : ' · Auto-cap jika tidak didukung'})
                  </option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-300 block mb-1">Shadow Quality</span>
                <select
                  data-testid="select-shadow-quality"
                  value={draftSettings.shadowQuality}
                  onChange={(e) => updateSetting('shadowQuality', e.target.value as PlayerSettings['shadowQuality'])}
                  className="w-full bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="Off">Off (Best FPS & Low RAM)</option>
                  <option value="Low">Low (512px Soft Shadow)</option>
                  <option value="Medium">Medium (1024px)</option>
                  <option value="High">High (2048px)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-300 block mb-1">Texture Quality</span>
                <select
                  data-testid="select-texture-quality"
                  value={draftSettings.textureQuality}
                  onChange={(e) => updateSetting('textureQuality', e.target.value as TextureQuality)}
                  className="w-full bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="Low">Low (128px · Minimal VRAM)</option>
                  <option value="Medium">Medium (256px · Balanced)</option>
                  <option value="High">High (512px · Full Detail)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-300 block mb-1">Effects & Lighting Quality</span>
                <select
                  data-testid="select-effects-quality"
                  value={draftSettings.effectsQuality || 'Medium'}
                  onChange={(e) => updateSetting('effectsQuality', e.target.value as EffectsQuality)}
                  className="w-full bg-slate-950 border border-slate-700 px-3 py-2 text-white"
                >
                  <option value="Low">Low (Minimal Particles, Static Light)</option>
                  <option value="Medium">Medium (Standard Effects)</option>
                  <option value="High">High (Rich Sparks & Tracer)</option>
                  <option value="Ultra">Ultra (Dynamic Lighting & Full FX)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-300 block mb-1">Render Distance ({draftSettings.renderDistance}m)</span>
                <input
                  type="range"
                  min={120}
                  max={360}
                  step={20}
                  value={draftSettings.renderDistance}
                  onChange={(e) => updateSetting('renderDistance', Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>

              <label className="block">
                <span className="text-slate-300 block mb-1">Resolution Scale ({Math.round(draftSettings.resolutionScale * 100)}%)</span>
                <input
                  type="range"
                  min={0.55}
                  max={1.0}
                  step={0.05}
                  value={draftSettings.resolutionScale}
                  onChange={(e) => updateSetting('resolutionScale', Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>

              <label className="block">
                <span className="text-slate-300 block mb-1">
                  Particle Density ({Math.round((draftSettings.particleDensity ?? 0.75) * 100)}%)
                </span>
                <input
                  type="range"
                  min={0.25}
                  max={1.25}
                  step={0.05}
                  value={draftSettings.particleDensity ?? 0.75}
                  onChange={(e) => updateSetting('particleDensity', Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
            </div>

            {/* Anti-Lag Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-950/60 border border-slate-800 p-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSettings.antiAliasing}
                  onChange={(e) => updateSetting('antiAliasing', e.target.checked)}
                  className="accent-amber-500"
                />
                <span className="text-slate-200">
                  Anti-Aliasing (MSAA){!deviceCaps.supportsMsaa ? ' (Tidak disarankan di GPU ini)' : ''}
                </span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSettings.adaptiveFps ?? true}
                  onChange={(e) => updateSetting('adaptiveFps', e.target.checked)}
                  className="accent-amber-500"
                />
                <span className="text-slate-200">Adaptive Graphics (Kurangi efek otomatis saat FPS turun)</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSettings.dynamicResolution ?? true}
                  onChange={(e) => updateSetting('dynamicResolution', e.target.checked)}
                  className="accent-amber-500"
                />
                <span className="text-slate-200">Dynamic Resolution Scaling</span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSettings.vsyncEnabled ?? true}
                  onChange={(e) => updateSetting('vsyncEnabled', e.target.checked)}
                  className="accent-amber-500"
                />
                <span className="text-slate-200">V-Sync Frame Pacing</span>
              </label>
            </div>

            <div className="border-t border-slate-800 pt-4">
              <p className="font-semibold text-white mb-1">Skybox 360° Weather Preset (Bermuda)</p>
              <p className="text-[11px] text-slate-400 mb-2">
                Pilih suasana langit awal dan awan cumulonimbus 360° tanpa garis sambungan.
              </p>
              <div className="flex flex-wrap gap-2 mb-3">
                {(['Clear Sky', 'Cloudy Sky', 'Overcast Sky', 'Sunset', 'Night Sky'] as SkyWeatherPreset[]).map((sky) => (
                  <button
                    key={sky}
                    type="button"
                    onClick={() => updateSetting('skyPreset', sky)}
                    className={`px-3 py-1.5 font-semibold ${
                      (draftSettings.skyPreset || 'Cloudy Sky') === sky
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-slate-950 border border-slate-700 text-slate-200'
                    }`}
                  >
                    {sky}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftSettings.dynamicSkyCycle ?? true}
                  onChange={(e) => updateSetting('dynamicSkyCycle', e.target.checked)}
                  className="accent-sky-400"
                />
                <span className="text-slate-200">Dynamic Sky Time Cycle (Siang → Senja → Malam otomatis)</span>
              </label>
            </div>
          </div>
        )}

        {tab === 'Audio' && (
          <div className="space-y-4 max-w-lg text-xs">
            {(
              [
                ['masterVolume', 'Master Volume'],
                ['musicVolume', 'Lobby & Match Music'],
                ['sfxVolume', 'Weapons & Footsteps SFX'],
                ['uiVolume', 'UI Sound Effects'],
                ['voiceVolume', 'Squad Voice Chat'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="block">
                <div className="flex justify-between mb-1">
                  <span className="text-slate-200">{label}</span>
                  <span className="font-mono-tabular text-amber-400">{Math.round(draftSettings[k] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={draftSettings[k]}
                  onChange={(e) => updateSetting(k, Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </label>
            ))}
          </div>
        )}

        {tab === 'Controls' && (
          <div className="space-y-4 max-w-lg text-xs">
            <label className="block">
              <div className="flex justify-between mb-1">
                <span className="text-slate-200">Camera Sensitivity</span>
                <span className="font-mono-tabular text-amber-400">{draftSettings.cameraSensitivity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.05}
                value={draftSettings.cameraSensitivity}
                onChange={(e) => updateSetting('cameraSensitivity', Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block">
              <div className="flex justify-between mb-1">
                <span className="text-slate-200">ADS / Scope Aim Sensitivity</span>
                <span className="font-mono-tabular text-amber-400">{draftSettings.aimSensitivity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={1.8}
                step={0.05}
                value={draftSettings.aimSensitivity}
                onChange={(e) => updateSetting('aimSensitivity', Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draftSettings.gyroEnabled}
                onChange={(e) => updateSetting('gyroEnabled', e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-200">Gyroscope Aiming (Android Sensor)</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draftSettings.showLeftFireButton}
                onChange={(e) => updateSetting('showLeftFireButton', e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-200">Show Left Fire Button</span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draftSettings.autoSprint}
                onChange={(e) => updateSetting('autoSprint', e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-200">Auto-Sprint on Full Joystick Push</span>
            </label>

            <div className="pt-2 border-t border-slate-800">
              <p className="font-semibold text-white mb-2">Bot AI Difficulty (Match Balance)</p>
              <div className="grid grid-cols-3 gap-2">
                {(['Easy', 'Normal', 'Hard'] as BotDifficulty[]).map((diff) => {
                  const cfg = BOT_DIFFICULTY_CONFIG[diff];
                  const active = (draftSettings.botDifficulty || 'Normal') === diff;
                  return (
                    <button
                      key={diff}
                      type="button"
                      data-testid={`settings-bot-${diff.toLowerCase()}`}
                      onClick={() => updateSetting('botDifficulty', diff)}
                      className={`px-3 py-2 text-left border transition-colors ${
                        active
                          ? 'bg-amber-500 border-amber-300 text-slate-950'
                          : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <span className="block font-bold">{diff}</span>
                      <span className={`block text-[10px] font-mono-tabular ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                        DMG {cfg.damage} · {Math.round(cfg.accuracy * 100)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'HUD Layout' && (
          <HudLayoutEditor
            initialLayout={profile.hudLayout}
            onSave={onUpdateHudLayout}
          />
        )}

        {tab === 'Account' && (
          <div className="space-y-4 max-w-md text-xs">
            <div className="bg-slate-950 border border-slate-800 p-4 space-y-1">
              <p className="text-slate-400">Account Provider</p>
              <p className="text-white font-semibold">
                {profile.isGuest
                  ? 'Guest Profile (Upgradeable to Google / Facebook)'
                  : `${
                      profile.authProvider === 'facebook'
                        ? 'Firebase Facebook'
                        : profile.authProvider === 'vk'
                        ? 'VK OAuth 2.0'
                        : profile.authProvider === 'x'
                        ? 'X (Twitter) OAuth 2.0'
                        : 'Firebase Google'
                    } (${profile.email || profile.nickname})`}
              </p>
              <p className="text-slate-400 font-mono-tabular">UID: {profile.uid}</p>
            </div>

            <label className="block">
              <span className="text-slate-300 block mb-1">Language / Bahasa</span>
              <select
                value={draftSettings.language}
                onChange={(e) => updateSetting('language', e.target.value as 'id' | 'en')}
                className="w-full bg-slate-950 border border-slate-700 px-3 py-2 text-white"
              >
                <option value="id">Bahasa Indonesia</option>
                <option value="en">English</option>
              </select>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draftSettings.privacyHideMatchHistory}
                onChange={(e) => updateSetting('privacyHideMatchHistory', e.target.checked)}
                className="accent-amber-500"
              />
              <span className="text-slate-200">Hide Match History from Public Profile</span>
            </label>

            <div className="flex flex-wrap gap-2.5 pt-2">
              {profile.isGuest && (
                <>
                  <button
                    type="button"
                    onClick={onLinkGoogle}
                    className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold"
                  >
                    Upgrade / Link Google
                  </button>
                  <button
                    type="button"
                    onClick={onLinkFacebook}
                    className="px-4 py-2 bg-[#1877F2] hover:bg-[#166fe5] text-white font-bold"
                  >
                    Upgrade / Link Facebook
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onLogout}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold"
              >
                Logout Account
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- MATCHMAKING, PAUSE & GAMEOVER MODALS ---------------- */
export const MatchmakingModal: React.FC<{
  mode: string;
  teamSize?: string;
  elapsedSec: number;
  onCancel: () => void;
}> = ({ mode, teamSize = 'Squad', elapsedSec, onCancel }) => (
  <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
    <div className="bg-[#0e1522] border border-amber-400 p-6 max-w-sm w-full text-center space-y-4">
      <p className="text-xs font-semibold tracking-widest text-amber-400">
        {mode.toUpperCase()} {mode !== 'Training Ground' ? `· ${teamSize.toUpperCase()}` : ''} · BERMUDA
      </p>
      <h3 className="font-display text-2xl font-bold text-white">MATCHMAKING</h3>
      <p className="text-xs text-slate-300">Mencari pemain di antrean terpisah dan menyiapkan server...</p>
      <div className="font-mono-tabular text-3xl font-bold text-sky-400">{elapsedSec}s</div>
      <button
        type="button"
        onClick={onCancel}
        className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
      >
        Cancel Search
      </button>
    </div>
  </div>
);

export const PauseModal: React.FC<{
  settings?: PlayerSettings;
  onUpdateSettings?: (next: PlayerSettings) => void;
  onResume: () => void;
  onCustomizeHud: () => void;
  onLeave: () => void;
}> = ({ settings, onUpdateSettings, onResume, onCustomizeHud, onLeave }) => (
  <div data-testid="pause-modal" className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-2 sm:p-4 ls-safe-area">
    <div className="bg-[#0e1522] border border-slate-600 p-3.5 sm:p-5 max-w-sm w-full max-h-[94dvh] overflow-y-auto ls-scroll space-y-2 sm:space-y-3 text-center">
      <h3 className="font-display text-xl sm:text-2xl font-bold text-white">MATCH PAUSED</h3>
      <p className="text-[11px] sm:text-xs text-slate-400">Battleground simulation paused.</p>
      {settings && onUpdateSettings && (
        <div className="border border-slate-700/80 bg-slate-900/70 p-2.5 text-left space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-300 font-semibold">Sky Preset</span>
            <label className="flex items-center gap-1.5 text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.dynamicSkyCycle ?? true}
                onChange={(e) => onUpdateSettings({ ...settings, dynamicSkyCycle: e.target.checked })}
                className="accent-sky-400"
              />
              Auto Cycle
            </label>
          </div>
          <div className="flex flex-wrap gap-1">
            {(['Clear Sky', 'Cloudy Sky', 'Overcast Sky', 'Sunset', 'Night Sky'] as SkyWeatherPreset[]).map((sky) => (
              <button
                key={sky}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, skyPreset: sky })}
                className={`px-2 py-1 text-[10px] font-semibold ${
                  (settings.skyPreset || 'Cloudy Sky') === sky
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-slate-950 border border-slate-700 text-slate-300'
                }`}
              >
                {sky}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-300 font-semibold">Quality</span>
            <div className="flex gap-1">
              {(['Low', 'Medium', 'High', 'Ultra'] as CanonicalGraphicsPreset[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings(applyPresetToSettings(settings, q))}
                  className={`px-2 py-0.5 text-[10px] font-semibold ${
                    normalizeGraphicsPreset(settings.graphicsPreset) === q
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-950 border border-slate-700 text-slate-300'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="pt-1 space-y-2">
        <button type="button" onClick={onResume} className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs">
          Resume Match
        </button>
        <button
          type="button"
          onClick={onCustomizeHud}
          className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-xs flex items-center justify-center gap-1.5"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" /> Customize HUD Layout
        </button>
        <button type="button" onClick={onLeave} className="w-full py-2.5 bg-red-950/90 border border-red-600 text-red-200 font-semibold text-xs">
          Return to Lobby
        </button>
      </div>
    </div>
  </div>
);

export const HudEditorModal: React.FC<{
  initialLayout: HudLayoutConfig;
  onSave: (next: HudLayoutConfig) => void;
  onClose: () => void;
}> = ({ initialLayout, onSave, onClose }) => (
  <div data-testid="hud-editor-modal" className="fixed inset-0 z-50 bg-[#070b12]/95 flex flex-col p-4 sm:p-6 overflow-y-auto ls-scroll">
    <div className="max-w-5xl w-full mx-auto space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5 text-amber-400" /> Custom HUD Editor
        </h3>
        <span className="text-xs text-slate-400">Drag tombol atau pilih preset jari</span>
      </div>
      <div className="bg-slate-900/90 border border-slate-700 p-4">
        <HudLayoutEditor initialLayout={initialLayout} onSave={onSave} onClose={onClose} />
      </div>
    </div>
  </div>
);

export const MatchResultModal: React.FC<{
  result: {
    won: boolean;
    placement: number;
    totalPlayers: number;
    eliminations: number;
    damageDealt: number;
    survivalSeconds: number;
    xpEarned: number;
    coinsEarned: number;
    rankDelta: number;
  };
  onReturnLobby: () => void;
  onPlayAgain: () => void;
}> = ({ result, onReturnLobby, onPlayAgain }) => (
  <div data-testid="gameover-modal" className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-4">
    <div className="bg-[#0e1522] border border-amber-400 p-6 max-w-md w-full space-y-4">
      <div className="text-center">
        <p className="text-xs font-semibold tracking-widest text-amber-400">
          {result.won ? 'LAST SURVIVOR VICTORY' : 'ELIMINATED IN ACTION'}
        </p>
        <h3 className="font-display text-3xl font-bold text-white mt-1">
          RANK #{result.placement} / {result.totalPlayers}
        </h3>
      </div>

      <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
        <div className="bg-slate-900 border border-slate-700 p-3">
          <span className="text-slate-400 block">Eliminations</span>
          <span className="font-mono-tabular text-lg font-bold text-amber-400">{result.eliminations}</span>
        </div>
        <div className="bg-slate-900 border border-slate-700 p-3">
          <span className="text-slate-400 block">Damage</span>
          <span className="font-mono-tabular text-lg font-bold text-white">{result.damageDealt}</span>
        </div>
        <div className="bg-slate-900 border border-slate-700 p-3">
          <span className="text-slate-400 block">Survived</span>
          <span className="font-mono-tabular text-lg font-bold text-sky-400">{result.survivalSeconds}s</span>
        </div>
      </div>

      <div className="bg-slate-900/80 border border-slate-700 px-4 py-2.5 flex justify-between text-xs font-mono-tabular">
        <span className="text-emerald-400">+{result.xpEarned} XP</span>
        <span className="text-amber-400">+{result.coinsEarned} Coins</span>
        <span className={result.rankDelta >= 0 ? 'text-sky-400' : 'text-red-400'}>
          {result.rankDelta >= 0 ? `+${result.rankDelta}` : result.rankDelta} RP
        </span>
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={onReturnLobby} className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold">
          Back to Lobby
        </button>
        <button type="button" data-start="true" onClick={onPlayAgain} className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold">
          Play Again
        </button>
      </div>
    </div>
  </div>
);
