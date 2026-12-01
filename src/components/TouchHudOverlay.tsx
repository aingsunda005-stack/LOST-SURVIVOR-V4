import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  Crosshair,
  Flame,
  HeartPulse,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Pause,
  RotateCw,
  Send,
  Settings,
  Shield,
  SlidersHorizontal,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ArenaControlBridge } from '../engine/BattleArena3D';
import {
  BERMUDA_BRIDGES,
  BERMUDA_REGIONS,
  BERMUDA_ROADS,
  getIslandCoastRadiusAt,
  getRiverChannelAtZ,
} from '../game/bermudaMap';
import { SCOPES, WEAPONS } from '../game/catalog';
import { isScopeCompatible } from '../game/rules';
import { GameMode, HudLayoutConfig, MatchHudSnapshot, PlayerSettings, ScopeId } from '../game/types';

function buildCoastPath(size: number): string {
  const half = size / 2;
  const scale = size / 360;
  const pts: string[] = [];
  const segs = 72;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    let r = 172;
    for (let it = 0; it < 2; it++) {
      r = getIslandCoastRadiusAt(Math.cos(a) * r, Math.sin(a) * r);
    }
    const wx = Math.cos(a) * r;
    const wz = Math.sin(a) * r;
    pts.push(`${i === 0 ? 'M' : 'L'}${(half + wx * scale).toFixed(1)},${(half + wz * scale).toFixed(1)}`);
  }
  return `${pts.join(' ')} Z`;
}

function buildRiverPath(size: number): string {
  const half = size / 2;
  const scale = size / 360;
  const cmds: string[] = [];
  for (let z = -152; z <= 134; z += 6) {
    const ch = getRiverChannelAtZ(z);
    const sx = (half + ch.centerX * scale).toFixed(1);
    const sy = (half + z * scale).toFixed(1);
    cmds.push(`${cmds.length === 0 ? 'M' : 'L'}${sx},${sy}`);
  }
  return cmds.join(' ');
}

const MINI_COAST_PATH = buildCoastPath(124);
const MINI_RIVER_PATH = buildRiverPath(124);
const FULL_COAST_PATH = buildCoastPath(360);
const FULL_RIVER_PATH = buildRiverPath(360);

const WeaponSilhouette: React.FC<{ category: string; className?: string }> = ({ category, className = 'w-14 h-6' }) => {
  if (category === 'Sniper') {
    return (
      <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
        <path d="M4 15h14l4-3h12l2-4h14v4h24v3H50l-2 3h-8l-3 6h-5l2-6H22l-4 3H4v-6z" />
        <rect x="33" y="5" width="16" height="3" rx="1" />
      </svg>
    );
  }
  if (category === 'Pistol') {
    return (
      <svg viewBox="0 0 48 28" className={className} fill="currentColor" aria-hidden="true">
        <path d="M8 8h28v6H23l-4 10h-7l3-10H8V8z" />
      </svg>
    );
  }
  if (category === 'Shotgun') {
    return (
      <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
        <path d="M4 16l14-4h48v4H42l-4 3H24l-5 4H4v-7z" />
        <rect x="38" y="16" width="18" height="3" rx="1" />
      </svg>
    );
  }
  if (category === 'SMG') {
    return (
      <svg viewBox="0 0 68 28" className={className} fill="currentColor" aria-hidden="true">
        <path d="M6 12h10l3-3h26v4h14v3H45l-2 3h-6l-2 6h-5l1-6H22l-4 4h-5l2-4H6v-7z" />
      </svg>
    );
  }
  if (category === 'Melee') {
    return (
      <svg viewBox="0 0 68 28" className={className} fill="currentColor" aria-hidden="true">
        <path d="M8 19l8-4 38-8 6 2-40 10-8 4-4-4z" />
      </svg>
    );
  }
  if (category === 'Throwable') {
    return (
      <svg viewBox="0 0 36 28" className={className} fill="currentColor" aria-hidden="true">
        <rect x="14" y="4" width="8" height="4" rx="1" />
        <circle cx="18" cy="17" r="8" />
      </svg>
    );
  }
  // Assault Rifle default
  return (
    <svg viewBox="0 0 80 28" className={className} fill="currentColor" aria-hidden="true">
      <path d="M4 15l12-3h18l2-3h14l2 3h22v3H52l-3 3h-5l2 7h-6l-3-7H25l-4 4H4v-7z" />
      <rect x="34" y="6" width="12" height="3" rx="1" />
    </svg>
  );
};

interface TouchHudOverlayProps {
  hud: MatchHudSnapshot | null;
  mode: GameMode;
  nickname: string;
  hudLayout: HudLayoutConfig;
  settings: PlayerSettings;
  controlBridgeRef: React.MutableRefObject<ArenaControlBridge>;
  muted: boolean;
  voiceActive: boolean;
  teamChatMessages: { id: string; senderNickname: string; text: string; ts: number }[];
  onToggleMute: () => void;
  onToggleVoice: () => void;
  onSendTeamChat: (text: string) => void;
  onPause: () => void;
  onOpenHudEditor: () => void;
}

const COMPASS_POINTS: { deg: number; label: string }[] = [
  { deg: 0, label: 'N' },
  { deg: 45, label: 'NE' },
  { deg: 90, label: 'E' },
  { deg: 135, label: 'SE' },
  { deg: 180, label: 'S' },
  { deg: 225, label: 'SW' },
  { deg: 270, label: 'W' },
  { deg: 315, label: 'NW' },
];

function shortestAngleDiff(a: number, b: number): number {
  let d = ((a - b + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

export const TouchHudOverlay: React.FC<TouchHudOverlayProps> = ({
  hud,
  mode,
  nickname,
  hudLayout,
  settings,
  controlBridgeRef,
  muted,
  voiceActive,
  teamChatMessages,
  onToggleMute,
  onToggleVoice,
  onSendTeamChat,
  onPause,
  onOpenHudEditor,
}) => {
  const [showFullMap, setShowFullMap] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [showTeamChat, setShowTeamChat] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [mapMarker, setMapMarker] = useState<{ x: number; z: number } | null>(null);
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const stickPointerId = useRef<number | null>(null);
  const stickOrigin = useRef({ x: 0, y: 0 });
  const fireAimPointerId = useRef<number | null>(null);
  const fireAimLast = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const sprintHoldTimer = useRef<number | null>(null);

  const updateMarker = (next: { x: number; z: number } | null) => {
    setMapMarker(next);
    controlBridgeRef.current.mapMarker = next;
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      if (e.key.toLowerCase() === 'm') setShowFullMap((v) => !v);
      if (e.key.toLowerCase() === 'i' || e.key === 'Tab') {
        e.preventDefault();
        setShowInventory((v) => !v);
      }
      if (e.key.toLowerCase() === 't') {
        setShowTeamChat((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!hud) return null;

  const activeWeapon = hud.weapons[hud.activeSlotIndex] || hud.weapons[0];
  const activeWeaponDef = WEAPONS[activeWeapon?.weaponId || 'vx47'] || WEAPONS.vx47;
  const activeScopeDef = SCOPES[hud.activeScopeId || 'none'] || SCOPES.none;
  const uniqueBagScopes: ScopeId[] = Array.from(new Set(hud.scopeInventory || []));
  const supportsScopes = activeWeaponDef.compatibleScopes && activeWeaponDef.compatibleScopes.length > 0;
  const showOpticalReticle =
    hud.dropPhase === 'grounded' &&
    hud.isAiming &&
    hud.adsTransition > 0.12 &&
    hud.activeScopeId !== 'none';

  const joySizeScale = hudLayout.joystickSize ?? 1.05;
  const maxJoyRadius = 56 * joySizeScale;
  const joyPosX = hudLayout.joystickPos?.xPct ?? 16;
  const joyPosY = hudLayout.joystickPos?.yPct ?? 77;

  const handleStickDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    stickPointerId.current = e.pointerId;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    stickOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateStick(e.clientX, e.clientY);
  };

  const updateStick = (cx: number, cy: number) => {
    const dx = cx - stickOrigin.current.x;
    const dy = cy - stickOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxJoyRadius, dist);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0.001 ? Math.cos(angle) * clamped : 0;
    const ny = dist > 0.001 ? Math.sin(angle) * clamped : 0;
    setStickOffset({ x: nx, y: ny });
    controlBridgeRef.current.moveX = nx / maxJoyRadius;
    controlBridgeRef.current.moveY = -ny / maxJoyRadius;
  };

  const handleStickMove = (e: React.PointerEvent) => {
    if (stickPointerId.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent) => {
    if (stickPointerId.current !== e.pointerId) return;
    stickPointerId.current = null;
    setStickOffset({ x: 0, y: 0 });
    controlBridgeRef.current.moveX = 0;
    controlBridgeRef.current.moveY = 0;
  };

  // Fire button that also supports aim-dragging while firing
  const handleFireDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    fireAimPointerId.current = e.pointerId;
    fireAimLast.current = { x: e.clientX, y: e.clientY };
    controlBridgeRef.current.firing = true;
  };
  const handleFireMove = (e: React.PointerEvent) => {
    if (fireAimPointerId.current !== e.pointerId) return;
    controlBridgeRef.current.aimDeltaX += e.clientX - fireAimLast.current.x;
    controlBridgeRef.current.aimDeltaY += e.clientY - fireAimLast.current.y;
    fireAimLast.current = { x: e.clientX, y: e.clientY };
  };
  const handleFireUp = (e: React.PointerEvent) => {
    if (fireAimPointerId.current !== e.pointerId) return;
    fireAimPointerId.current = null;
    controlBridgeRef.current.firing = false;
  };

  // Right-side touch look surface
  const handleLookDown = (e: React.PointerEvent) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };
  const handleLookMove = (e: React.PointerEvent) => {
    if (lookPointerId.current !== e.pointerId) return;
    controlBridgeRef.current.aimDeltaX += e.clientX - lookLast.current.x;
    controlBridgeRef.current.aimDeltaY += e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };
  const handleLookUp = (e: React.PointerEvent) => {
    if (lookPointerId.current === e.pointerId) {
      lookPointerId.current = null;
    }
  };

  const mapWorldToMinimap = (wx: number, wz: number, size: number) => {
    const scale = size / 360;
    return {
      x: size / 2 + wx * scale,
      y: size / 2 + wz * scale,
    };
  };

  const miniPos = mapWorldToMinimap(hud.playerPos.x, hud.playerPos.z, 124);
  const miniZone = mapWorldToMinimap(hud.safeZone.centerX, hud.safeZone.centerZ, 124);
  const miniNextZone = mapWorldToMinimap(hud.safeZone.nextCenterX, hud.safeZone.nextCenterZ, 124);
  const miniZoneR = (hud.safeZone.currentRadius / 360) * 124;
  const miniNextZoneR = (hud.safeZone.targetRadius / 360) * 124;
  const playerHeadingDeg = (-hud.playerPos.yaw * 180) / Math.PI;
  const compassHeading = hud.compassHeadingDeg ?? ((playerHeadingDeg % 360) + 360) % 360;
  const markerDistMeters = mapMarker
    ? Math.round(Math.hypot(mapMarker.x - hud.playerPos.x, mapMarker.z - hud.playerPos.z))
    : null;
  const markerBearingDeg = mapMarker
    ? ((Math.atan2(mapMarker.x - hud.playerPos.x, -(mapMarker.z - hud.playerPos.z)) * 180) / Math.PI + 360) % 360
    : null;

  const pingQualityColor =
    hud.pingMs <= 55 ? 'text-emerald-400' : hud.pingMs <= 110 ? 'text-amber-400' : 'text-red-400';
  const pingBarsActive = hud.pingMs <= 45 ? 4 : hud.pingMs <= 80 ? 3 : hud.pingMs <= 130 ? 2 : 1;

  const squadPalette = ['#facc15', '#a855f7', '#ec4899', '#38bdf8'];
  const grenadeBtn = hudLayout.grenade ?? { xPct: 75, yPct: 90, size: 0.86, opacity: 0.88 };
  const meleeBtn = hudLayout.melee ?? { xPct: 67, yPct: 79, size: 0.86, opacity: 0.88 };

  const submitChat = (txt: string) => {
    const clean = txt.trim();
    if (!clean) return;
    onSendTeamChat(clean);
    setChatInput('');
  };

  return (
    <div
      data-testid="battle-hud"
      className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden ls-safe-area"
    >
      {/* Touch look capture zone on right half */}
      <div
        className="absolute top-0 right-0 w-1/2 h-full pointer-events-auto"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
      />
      <div className="relative w-full h-full pointer-events-none">

      {/* Danger / Outside Zone Border */}
      {hud.outsideZone && hud.dropPhase === 'grounded' && (
        <div className="absolute inset-0 border-4 border-red-500/75 pointer-events-none" />
      )}

      {/* Match Intro Cinematic & Drop Overlay */}
      {hud.dropPhase !== 'grounded' && (
        <div className="fixed inset-x-0 top-24 flex flex-col items-center gap-2 pointer-events-none z-30">
          {hud.introSubtitle && (
            <div
              data-testid="intro-subtitle"
              className="bg-[#090e18]/90 border border-amber-400/80 px-6 py-2 text-center shadow-xl"
            >
              <p className="text-[10px] font-semibold tracking-[0.25em] text-amber-300">
                TRANSPORT AIRCRAFT · BERMUDA
              </p>
              <p className="font-display text-2xl sm:text-3xl font-bold tracking-wider text-white">
                "{hud.introSubtitle}"
              </p>
            </div>
          )}

          {hud.dropPhase === 'aircraft' && hud.introCountdownSec > 0 && (
            <div className="bg-black/75 border border-slate-600 px-4 py-1 text-xs font-mono-tabular text-sky-300">
              Drop Bay Opens in {hud.introCountdownSec}s
            </div>
          )}

          {(hud.dropPhase === 'skydiving' || hud.dropPhase === 'parachute') && (
            <div className="bg-black/75 border border-slate-600 px-4 py-1 text-xs font-mono-tabular text-emerald-300">
              {hud.dropPhase === 'parachute' ? 'PARACHUTE GLIDE' : 'FREEFALL'} · ALT {hud.altitudeMeters}m
            </div>
          )}

          <div className="flex items-center gap-3 pointer-events-auto mt-1">
            {hud.canJumpFromPlane && (
              <button
                type="button"
                data-testid="btn-plane-jump"
                onClick={() => {
                  controlBridgeRef.current.jumpFromPlaneRequested = true;
                }}
                className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wider shadow-lg"
              >
                JUMP / EJECT [SPACE]
              </button>
            )}
            {hud.canDeployParachute && (
              <button
                type="button"
                data-testid="btn-deploy-chute"
                onClick={() => {
                  controlBridgeRef.current.deployParachuteRequested = true;
                }}
                className="px-6 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-sm tracking-wider shadow-lg"
              >
                OPEN PARACHUTE [SPACE]
              </button>
            )}
          </div>
        </div>
      )}

      {/* Optical Scope 1x–4x ADS Reticle Overlay */}
      {showOpticalReticle && (
        <div
          data-testid="scope-reticle-overlay"
          data-scope={hud.activeScopeId}
          className="fixed inset-0 pointer-events-none flex items-center justify-center z-10"
          style={{
            opacity: Math.min(1, hud.adsTransition * 1.15),
            background:
              hud.activeScopeId === 'scope_1x'
                ? 'radial-gradient(circle at center, transparent 58%, rgba(6, 10, 18, 0.25) 100%)'
                : hud.activeScopeId === 'scope_2x'
                ? 'radial-gradient(circle at center, transparent 34%, rgba(5, 9, 16, 0.88) 54%, rgba(3, 6, 12, 0.96) 100%)'
                : 'radial-gradient(circle at center, transparent 28%, rgba(4, 7, 13, 0.92) 45%, rgba(2, 4, 9, 0.98) 100%)',
          }}
        >
          <div
            style={{ transform: `scale(${0.86 + hud.adsTransition * 0.14})` }}
            className="relative flex items-center justify-center"
          >
            {hud.activeScopeId === 'scope_1x' && (
              <svg viewBox="0 0 180 180" className="w-40 h-40">
                <rect x="44" y="44" width="92" height="92" rx="16" fill="none" stroke="#94a3b8" strokeWidth="2.5" strokeOpacity="0.65" />
                <circle cx="90" cy="90" r="24" fill="none" stroke="#ef4444" strokeWidth="1.2" strokeOpacity="0.45" strokeDasharray="4 4" />
                <line x1="90" y1="54" x2="90" y2="72" stroke="#ef4444" strokeWidth="1.5" strokeOpacity="0.7" />
                <line x1="90" y1="108" x2="90" y2="126" stroke="#ef4444" strokeWidth="1.5" strokeOpacity="0.7" />
                <line x1="54" y1="90" x2="72" y2="90" stroke="#ef4444" strokeWidth="1.5" strokeOpacity="0.7" />
                <line x1="108" y1="90" x2="126" y2="90" stroke="#ef4444" strokeWidth="1.5" strokeOpacity="0.7" />
                <circle cx="90" cy="90" r="3.2" fill="#ef4444" />
              </svg>
            )}
            {hud.activeScopeId === 'scope_2x' && (
              <svg viewBox="0 0 260 260" className="w-64 h-64">
                <circle cx="130" cy="130" r="108" fill="none" stroke="#334155" strokeWidth="4" />
                <circle cx="130" cy="130" r="104" fill="none" stroke="#10b981" strokeWidth="1.5" strokeOpacity="0.55" />
                <path d="M 102 130 A 28 28 0 1 1 158 130" fill="none" stroke="#34d399" strokeWidth="2" strokeOpacity="0.85" />
                <path d="M 122 136 L 130 128 L 138 136" fill="none" stroke="#34d399" strokeWidth="2.2" />
                <line x1="130" y1="142" x2="130" y2="176" stroke="#34d399" strokeWidth="1.4" />
                <line x1="124" y1="154" x2="136" y2="154" stroke="#34d399" strokeWidth="1.4" />
                <line x1="126" y1="166" x2="134" y2="166" stroke="#34d399" strokeWidth="1.4" />
                <line x1="42" y1="130" x2="88" y2="130" stroke="#34d399" strokeWidth="1.5" strokeOpacity="0.7" />
                <line x1="172" y1="130" x2="218" y2="130" stroke="#34d399" strokeWidth="1.5" strokeOpacity="0.7" />
                <circle cx="130" cy="130" r="2.2" fill="#6ee7b7" />
              </svg>
            )}
            {hud.activeScopeId === 'scope_3x' && (
              <svg viewBox="0 0 280 280" className="w-72 h-72">
                <circle cx="140" cy="140" r="120" fill="none" stroke="#1e293b" strokeWidth="5" />
                <circle cx="140" cy="140" r="115" fill="none" stroke="#f59e0b" strokeWidth="1.4" strokeOpacity="0.5" />
                <path d="M 118 140 A 22 22 0 1 1 162 140" fill="none" stroke="#fbbf24" strokeWidth="2.2" />
                <path d="M 133 145 L 140 137 L 147 145" fill="none" stroke="#fbbf24" strokeWidth="2.2" />
                <line x1="140" y1="146" x2="140" y2="232" stroke="#f8fafc" strokeWidth="1.5" />
                <line x1="132" y1="162" x2="148" y2="162" stroke="#fbbf24" strokeWidth="1.5" />
                <line x1="128" y1="180" x2="152" y2="180" stroke="#fbbf24" strokeWidth="1.5" />
                <line x1="124" y1="198" x2="156" y2="198" stroke="#fbbf24" strokeWidth="1.5" />
                <line x1="35" y1="140" x2="104" y2="140" stroke="#f8fafc" strokeWidth="1.6" />
                <line x1="176" y1="140" x2="245" y2="140" stroke="#f8fafc" strokeWidth="1.6" />
                <line x1="140" y1="35" x2="140" y2="106" stroke="#f8fafc" strokeWidth="1.4" strokeOpacity="0.6" />
              </svg>
            )}
            {hud.activeScopeId === 'scope_4x' && (
              <svg viewBox="0 0 300 300" className="w-80 h-80">
                <circle cx="150" cy="150" r="134" fill="none" stroke="#0f172a" strokeWidth="6" />
                <circle cx="150" cy="150" r="128" fill="none" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.45" />
                <line x1="22" y1="150" x2="132" y2="150" stroke="#e2e8f0" strokeWidth="1.4" />
                <line x1="168" y1="150" x2="278" y2="150" stroke="#e2e8f0" strokeWidth="1.4" />
                <line x1="150" y1="22" x2="150" y2="132" stroke="#e2e8f0" strokeWidth="1.4" />
                <line x1="150" y1="156" x2="150" y2="278" stroke="#e2e8f0" strokeWidth="1.6" />
                {[60, 82, 104, 120, 180, 196, 218, 240].map((px) => (
                  <circle key={px} cx={px} cy="150" r="1.8" fill="#38bdf8" />
                ))}
                {[172, 192, 214, 236].map((py, i) => (
                  <line
                    key={py}
                    x1={144 - i * 2}
                    y1={py}
                    x2={156 + i * 2}
                    y2={py}
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                  />
                ))}
                <path d="M 143 156 L 150 148 L 157 156" fill="none" stroke="#ef4444" strokeWidth="2.4" />
                <circle cx="150" cy="150" r="1.8" fill="#ef4444" />
              </svg>
            )}
            <div className="absolute -bottom-5 bg-[#090e18]/90 border border-slate-700 px-2.5 py-0.5 text-[10px] font-mono-tabular text-sky-300 tracking-wider">
              {activeScopeDef.name} · {hud.effectiveZoom.toFixed(1)}x
            </div>
          </div>
        </div>
      )}

      {/* Exact Center Crosshair (only when grounded and no optical scope ADS active) */}
      {hud.dropPhase === 'grounded' && !showOpticalReticle && (
        <div
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        >
          <div className="relative w-7 h-7 flex items-center justify-center">
            <span className="absolute top-0 w-0.5 h-2 bg-white shadow" />
            <span className="absolute bottom-0 w-0.5 h-2 bg-white shadow" />
            <span className="absolute left-0 h-0.5 w-2 bg-white shadow" />
            <span className="absolute right-0 h-0.5 w-2 bg-white shadow" />
            <span className="w-1 h-1 rounded-full bg-amber-400" />
          </div>
        </div>
      )}

      {/* ==================== TOP-LEFT: CIRCULAR MINIMAP + COMMS RAIL + TEAM STATUS ==================== */}
      <div className="absolute top-2.5 left-2.5 flex items-start gap-2 pointer-events-auto">
        {/* Circular Radar Minimap + Location Pill */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            tabIndex={-1}
            data-testid="minimap-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowFullMap(true);
            }}
            aria-label="Open Tactical Map"
            className="relative w-[112px] h-[112px] sm:w-[124px] sm:h-[124px] rounded-full bg-[#0b1f2e] border-2 border-slate-300/80 shadow-xl overflow-hidden shrink-0"
          >
            <svg viewBox="0 0 124 124" className="w-full h-full">
              <defs>
                <linearGradient id="ls-fov-grad" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <rect width="124" height="124" fill="#0b3248" />
              <path d={MINI_COAST_PATH} fill="#1b3428" stroke="#c7b27c" strokeWidth="1.2" />
              <ellipse cx="88" cy="96" rx="20" ry="10" fill="#c7b27c" opacity="0.58" />
              <circle cx="62" cy="29" r="13" fill="#475569" opacity="0.55" />
              <circle cx="95" cy="66" r="10" fill="#475569" opacity="0.45" />

              <path d={MINI_RIVER_PATH} fill="none" stroke="#1884b8" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />

              {BERMUDA_ROADS.map((rd) => {
                const a = mapWorldToMinimap(rd.ax, rd.az, 124);
                const b = mapWorldToMinimap(rd.bx, rd.bz, 124);
                return (
                  <line
                    key={rd.id}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="#64748b"
                    strokeWidth="1.4"
                    strokeOpacity="0.85"
                  />
                );
              })}

              {BERMUDA_BRIDGES.map((br) => {
                const p = mapWorldToMinimap(br.x, br.z, 124);
                const hl = (br.length * 0.5 * 124) / 360;
                const dx = Math.sin(br.yaw) * hl;
                const dz = Math.cos(br.yaw) * hl;
                return (
                  <line
                    key={br.id}
                    x1={p.x - dx}
                    y1={p.y - dz}
                    x2={p.x + dx}
                    y2={p.y + dz}
                    stroke="#cbd5e1"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                );
              })}

              {BERMUDA_REGIONS.map((reg) => {
                const p = mapWorldToMinimap(reg.x, reg.z, 124);
                return (
                  <g key={reg.id} transform={`translate(${p.x}, ${p.y})`}>
                    <circle r="1.2" fill={reg.accentHex} />
                    <text y="-2.5" textAnchor="middle" fill="#cbd5e1" fontSize="4.2" fontWeight="600">
                      {reg.shortName}
                    </text>
                  </g>
                );
              })}

              {hud.flightPath && hud.dropPhase !== 'grounded' && (
                <line
                  x1={mapWorldToMinimap(hud.flightPath.startX, hud.flightPath.startZ, 124).x}
                  y1={mapWorldToMinimap(hud.flightPath.startX, hud.flightPath.startZ, 124).y}
                  x2={mapWorldToMinimap(hud.flightPath.endX, hud.flightPath.endZ, 124).x}
                  y2={mapWorldToMinimap(hud.flightPath.endX, hud.flightPath.endZ, 124).y}
                  stroke="#f59e0b"
                  strokeDasharray="3 3"
                  strokeWidth="1.4"
                />
              )}

              {mode !== 'Training Ground' && (
                <>
                  {/* Danger Zone Red Tint Outside Safe Zone */}
                  <circle
                    cx={miniZone.x}
                    cy={miniZone.y}
                    r={Math.max(4, miniZoneR) + 50}
                    fill="none"
                    stroke="#ef4444"
                    strokeOpacity="0.18"
                    strokeWidth="100"
                  />
                  <circle
                    cx={miniZone.x}
                    cy={miniZone.y}
                    r={Math.max(4, miniZoneR)}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={miniNextZone.x}
                    cy={miniNextZone.y}
                    r={Math.max(3, miniNextZoneR)}
                    fill="none"
                    stroke="#ffffff"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                </>
              )}

              {hud.supplyDrops.map((sd) => {
                const p = mapWorldToMinimap(sd.x, sd.z, 124);
                return <rect key={sd.id} x={p.x - 2} y={p.y - 2} width="4" height="4" fill="#ef4444" />;
              })}

              {/* Teammates on Radar */}
              {hud.teammates.map((tm, i) => {
                const p = mapWorldToMinimap(tm.x, tm.z, 124);
                const alive = tm.stance !== 'eliminated' && tm.hp > 0;
                return (
                  <circle
                    key={tm.id}
                    cx={p.x}
                    cy={p.y}
                    r="2.8"
                    fill={alive ? squadPalette[(i + 1) % squadPalette.length] : '#64748b'}
                    stroke="#0f172a"
                    strokeWidth="0.7"
                  />
                );
              })}

              {/* Selected Map Marker */}
              {mapMarker && (
                <g
                  transform={`translate(${mapWorldToMinimap(mapMarker.x, mapMarker.z, 124).x}, ${
                    mapWorldToMinimap(mapMarker.x, mapMarker.z, 124).y
                  })`}
                >
                  <circle r="3.6" fill="none" stroke="#f59e0b" strokeWidth="1.2" />
                  <circle r="1.5" fill="#fbbf24" />
                </g>
              )}

              {/* Player FOV View Cone + Arrow */}
              <g transform={`translate(${miniPos.x}, ${miniPos.y}) rotate(${playerHeadingDeg})`}>
                <path d="M 0,0 L -14,-28 A 30,30 0 0,1 14,-28 Z" fill="url(#ls-fov-grad)" />
                <polygon points="0,-5.5 3.6,3.5 0,1.4 -3.6,3.5" fill="#fbbf24" stroke="#0f172a" strokeWidth="0.7" />
              </g>
            </svg>

            {/* Cardinal Radar Bearings */}
            <span className="absolute top-0.5 left-1/2 -translate-x-1/2 text-[9px] font-bold text-red-400 leading-none">
              N
            </span>
            <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[8px] font-bold text-slate-200 leading-none">
              S
            </span>
            <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[8px] font-bold text-slate-200 leading-none">
              W
            </span>
            <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[8px] font-bold text-slate-200 leading-none">
              E
            </span>
            <span className="absolute bottom-1.5 right-2.5 text-[9px] font-bold text-amber-300 bg-black/75 px-1 rounded">
              [M]
            </span>
          </button>

          <div
            data-testid="hud-region-name"
            className="w-[116px] sm:w-[126px] bg-[#0b111c]/88 border border-slate-700/80 px-2 py-0.5 text-[10px] font-semibold text-amber-300 flex items-center justify-between rounded-sm"
          >
            <span className="truncate">{hud.currentRegionName || 'Bermuda'}</span>
            {markerDistMeters !== null && (
              <span className="font-mono-tabular text-sky-300 shrink-0">{markerDistMeters}m</span>
            )}
          </div>
        </div>

        {/* Vertical Comms & Pin Rail */}
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            data-testid="btn-hud-mic"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleVoice();
            }}
            aria-label="Toggle Microphone"
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
              voiceActive
                ? 'bg-emerald-500/85 border-emerald-200 text-slate-950'
                : 'bg-[#0b111c]/80 border-slate-400/60 text-slate-200 hover:border-amber-400'
            }`}
          >
            {voiceActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="btn-hud-speaker"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label="Toggle Speaker Audio"
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
              muted
                ? 'bg-red-900/80 border-red-400 text-red-200'
                : 'bg-[#0b111c]/80 border-slate-400/60 text-slate-200 hover:border-amber-400'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="btn-hud-pin"
            onClick={(e) => {
              e.currentTarget.blur();
              if (mapMarker) {
                updateMarker(null);
              } else {
                const fwdX = Math.round(hud.playerPos.x - Math.sin(hud.playerPos.yaw) * 28);
                const fwdZ = Math.round(hud.playerPos.z - Math.cos(hud.playerPos.yaw) * 28);
                updateMarker({ x: fwdX, z: fwdZ });
              }
            }}
            aria-label="Quick Location Marker"
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
              mapMarker
                ? 'bg-amber-500 border-amber-200 text-slate-950'
                : 'bg-[#0b111c]/80 border-slate-400/60 text-slate-200 hover:border-amber-400'
            }`}
          >
            <MapPin className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="btn-hud-chat"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowTeamChat((v) => !v);
            }}
            aria-label="Toggle Team Chat"
            className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors ${
              showTeamChat
                ? 'bg-pink-500 border-pink-200 text-white'
                : 'bg-[#0b111c]/80 border-slate-400/60 text-slate-200 hover:border-amber-400'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
          </button>
        </div>

        {/* Left Team Status List (up to 4 members) */}
        <div data-testid="hud-team-status" className="hidden sm:flex flex-col gap-1 w-44">
          {/* Player #1 */}
          <div className="bg-[#0b111c]/78 border border-slate-600/70 px-1.5 py-1 flex items-center gap-1.5">
            <span className="w-4 h-4 text-[10px] font-bold bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              1
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[10px] leading-tight mb-0.5">
                <span className="font-semibold text-amber-200 truncate">{nickname}</span>
                {voiceActive && <Mic className="w-2.5 h-2.5 text-emerald-400 shrink-0" />}
              </div>
              <div className="w-full h-1 bg-slate-800">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Squadmates #2..#4 */}
          {hud.teammates.slice(0, 3).map((tm, idx) => {
            const isEliminated = tm.stance === 'eliminated' || tm.hp <= 0;
            const isDowned = tm.stance === 'downed';
            const badgeColor = squadPalette[(idx + 1) % squadPalette.length];
            return (
              <div
                key={tm.id}
                className={`border px-1.5 py-1 flex items-center gap-1.5 transition-opacity ${
                  isEliminated
                    ? 'bg-slate-950/65 border-slate-800 opacity-60'
                    : 'bg-[#0b111c]/75 border-slate-600/60'
                }`}
              >
                <span
                  style={{ backgroundColor: isEliminated ? '#475569' : badgeColor }}
                  className="w-4 h-4 text-[10px] font-bold text-slate-950 flex items-center justify-center shrink-0"
                >
                  {tm.index}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[10px] leading-tight mb-0.5 gap-1">
                    <span className={`truncate font-semibold ${isEliminated ? 'line-through text-slate-400' : 'text-slate-100'}`}>
                      {tm.nickname}
                    </span>
                    <span className="font-mono-tabular text-[9px] text-slate-300 shrink-0">
                      {isEliminated ? 'KO' : isDowned ? 'DOWN' : `${tm.distanceMeters}m`}
                    </span>
                    {!isEliminated && tm.voiceActive && <Mic className="w-2.5 h-2.5 text-emerald-400 shrink-0" />}
                  </div>
                  <div className="w-full h-1 bg-slate-800">
                    <div
                      className={`h-full ${isEliminated ? 'bg-slate-600' : isDowned ? 'bg-red-500' : 'bg-sky-400'}`}
                      style={{ width: `${Math.max(0, (tm.hp / Math.max(1, tm.maxHp)) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Team Chat Floating Panel */}
      {showTeamChat && (
        <div
          data-testid="hud-team-chat-panel"
          className="absolute top-36 left-2.5 w-64 bg-[#0b111c]/92 border border-pink-500/60 p-2.5 pointer-events-auto z-30 shadow-xl"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-pink-300">TEAM CHAT</span>
            <button type="button" onClick={() => setShowTeamChat(false)} className="text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="max-h-24 overflow-y-auto ls-scroll space-y-1 text-[10px] mb-2">
            {teamChatMessages.length === 0 ? (
              <p className="text-slate-400">Belum ada pesan tim.</p>
            ) : (
              teamChatMessages.slice(-6).map((msg) => (
                <div key={msg.id} className="text-slate-200">
                  <span className="text-amber-300 font-semibold">{msg.senderNickname}: </span>
                  <span>{msg.text}</span>
                </div>
              ))
            )}
          </div>
          <div className="flex flex-wrap gap-1 mb-1.5">
            {['Kumpul ke Zona!', 'Musuh terlihat!', 'Butuh Medkit!'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => submitChat(preset)}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-[9px] text-slate-200 border border-slate-700"
              >
                {preset}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitChat(chatInput);
            }}
            className="flex gap-1"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Kirim pesan squad..."
              className="flex-1 bg-slate-950 border border-slate-700 px-2 py-1 text-[10px] text-white outline-none"
            />
            <button type="submit" className="px-2 py-1 bg-amber-500 text-slate-950 font-bold">
              <Send className="w-3 h-3" />
            </button>
          </form>
        </div>
      )}

      {/* ==================== TOP-CENTER: ALIVE, KILLS, SAFE ZONE DISTANCE & COMPASS ==================== */}
      <div className="absolute top-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 w-[min(360px,54vw)]">
        {/* ALIVE & KILL Banner */}
        <div className="bg-[#0b111c]/82 border border-slate-600/80 px-4 py-1 flex items-center gap-4 text-xs shadow-lg">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] font-bold tracking-wider text-slate-300">ALIVE:</span>
            <span className="font-mono-tabular text-sm sm:text-base font-bold text-white" data-testid="hud-alive">
              {hud.aliveCount}
            </span>
          </div>
          <span className="text-slate-600">|</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] font-bold tracking-wider text-slate-300">KILL:</span>
            <span className="font-mono-tabular text-sm sm:text-base font-bold text-amber-400" data-testid="hud-kills">
              {hud.kills}
            </span>
          </div>
        </div>

        {/* Next Safe Zone Countdown & Distance */}
        {mode !== 'Training Ground' ? (
          <div
            data-testid="hud-zone-banner"
            className={`px-3 py-0.5 text-[10px] sm:text-[11px] font-semibold border flex items-center gap-2 ${
              hud.outsideZone
                ? 'bg-red-950/90 border-red-400 text-red-200'
                : 'bg-[#0b111c]/75 border-slate-700/80 text-slate-100'
            }`}
          >
            <span className="text-amber-300">
              {hud.safeZone.isShrinking ? `Zona ${hud.safeZone.phase} Menyusut` : 'Zona aman berikutnya'}
            </span>
            <span className="font-mono-tabular text-amber-400 font-bold">
              {hud.nextZoneDistanceMeters}m
            </span>
            <span className="text-slate-500">·</span>
            <span className="font-mono-tabular text-sky-300">
              {Math.ceil(hud.safeZone.phaseTimeRemaining)}s
            </span>
          </div>
        ) : (
          <div className="bg-[#0b111c]/75 border border-slate-700/80 px-3 py-0.5 text-[10px] text-sky-300 font-semibold">
            TRAINING GROUND · {hud.timeOfDayLabel}
          </div>
        )}

        {/* Real-Time Horizontal Compass Strip */}
        <div
          data-testid="hud-compass"
          className="relative w-56 sm:w-72 h-6 bg-[#0b111c]/65 border-b border-slate-500/60 overflow-hidden flex items-center justify-center"
        >
          <span className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-r-[4px] border-t-[5px] border-l-transparent border-r-transparent border-t-amber-400" />
          <div className="relative w-full h-full">
            {COMPASS_POINTS.map((pt) => {
              const diff = shortestAngleDiff(pt.deg, compassHeading);
              if (Math.abs(diff) > 78) return null;
              const leftPct = 50 + (diff / 78) * 48;
              return (
                <div
                  key={pt.label}
                  style={{ left: `${leftPct}%` }}
                  className="absolute top-1.5 -translate-x-1/2 flex flex-col items-center"
                >
                  <span
                    className={`text-[10px] font-bold leading-none ${
                      pt.label === 'N' ? 'text-amber-400' : 'text-slate-100'
                    }`}
                  >
                    {pt.label}
                  </span>
                  <span className="w-px h-1.5 bg-slate-400/70 mt-0.5" />
                </div>
              );
            })}
            {markerBearingDeg !== null && (() => {
              const mDiff = shortestAngleDiff(markerBearingDeg, compassHeading);
              if (Math.abs(mDiff) > 78) return null;
              return (
                <span
                  style={{ left: `${50 + (mDiff / 78) * 48}%` }}
                  className="absolute bottom-0.5 -translate-x-1/2 text-[9px] font-bold text-amber-300"
                >
                  ▼
                </span>
              );
            })()}
          </div>
          <span className="absolute right-1.5 bottom-0.5 font-mono-tabular text-[9px] text-slate-300">
            {Math.round(compassHeading)}°
          </span>
        </div>

        {/* Compact Kill Feed */}
        {hud.killFeed.length > 0 && (
          <div className="flex flex-col items-center gap-0.5">
            {hud.killFeed.slice(0, 2).map((kf) => (
              <div key={kf.id} className="bg-black/70 px-2.5 py-0.5 text-[10px] text-slate-200">
                <span className="text-amber-300 font-semibold">{kf.killer}</span>
                <span className="text-slate-400 mx-1">[{kf.weapon}]</span>
                <span className="text-red-300">{kf.victim}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ==================== TOP-RIGHT: SETTINGS, PING & WEAPON DISPLAY ==================== */}
      <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1.5 pointer-events-auto">
        {/* Settings Gear, HUD Editor Shortcut & Network Ping */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="btn-hud-customize"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenHudEditor();
            }}
            aria-label="Customize HUD Layout"
            className="w-8 h-8 rounded-full bg-[#0b111c]/82 border border-slate-500/70 text-slate-200 hover:border-amber-400 flex items-center justify-center"
            title="HUD Editor"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="btn-hud-pause"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause and Settings"
            className="w-8 h-8 rounded-full bg-[#0b111c]/82 border border-slate-500/70 text-slate-200 hover:border-amber-400 flex items-center justify-center"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause Match"
            className="w-8 h-8 rounded-full bg-[#0b111c]/82 border border-slate-500/70 text-slate-200 hover:border-amber-400 flex items-center justify-center"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
          <div
            data-testid="hud-ping"
            className="bg-[#0b111c]/80 border border-slate-700/80 px-2 py-1 flex items-center gap-1.5 text-[11px]"
          >
            <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
              {[1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  style={{ height: `${bar * 3}px` }}
                  className={`w-0.5 ${bar <= pingBarsActive ? 'bg-emerald-400' : 'bg-slate-600'}`}
                />
              ))}
            </span>
            <span className={`font-mono-tabular font-bold ${pingQualityColor}`}>{hud.pingMs}ms</span>
          </div>
        </div>

        {/* Active Weapon + Weapon Slots Panel (matches reference Top-Right card) */}
        <div
          data-testid="hud-weapon-panel"
          className="w-48 sm:w-56 flex flex-col gap-1"
        >
          {/* Active Weapon Card */}
          <div className="bg-[#0b111c]/82 border border-slate-600/80 px-2.5 py-1.5 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-semibold text-slate-300 truncate">
                  {activeWeaponDef.name}
                </span>
                <span className="text-[9px] text-amber-300">
                  {activeScopeDef.id !== 'none' ? `${activeScopeDef.shortLabel} Optic` : 'Ganti senjata'}
                </span>
              </div>
              <WeaponSilhouette category={activeWeaponDef.category} className="w-16 h-6 text-slate-100 shrink-0" />
            </div>
            <div className="flex items-center justify-between border-t border-slate-700/70 pt-1">
              {activeWeaponDef.category === 'Melee' ? (
                <span className="font-mono-tabular text-sm font-bold text-pink-300">MELEE READY</span>
              ) : (
                <div className="font-mono-tabular leading-none" data-testid="hud-active-ammo">
                  <span className="text-base sm:text-lg font-bold text-white">{activeWeapon.ammoInMag}</span>
                  <span className="text-xs text-slate-400">/{activeWeapon.reserveAmmo}</span>
                </div>
              )}
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  controlBridgeRef.current.reloadRequested = true;
                }}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[9px] font-semibold text-amber-300 flex items-center gap-1"
              >
                <RotateCw className="w-2.5 h-2.5" /> Reload
              </button>
            </div>
          </div>

          {/* Weapon Quick Switch Row: Primary [1], Secondary/Pistol [2], Melee [3] */}
          <div className="grid grid-cols-3 gap-1">
            {[0, 1, 2].map((idx) => {
              const slot = hud.weapons[idx];
              if (!slot) return null;
              const def = WEAPONS[slot.weaponId] || WEAPONS.vx47;
              const active = idx === hud.activeSlotIndex;
              return (
                <button
                  key={`${slot.weaponId}_${idx}`}
                  type="button"
                  tabIndex={-1}
                  data-testid={`weapon-slot-${idx}`}
                  onClick={() => {
                    controlBridgeRef.current.switchSlotRequested = idx;
                  }}
                  className={`px-1.5 py-1 border flex flex-col items-center justify-between min-h-[44px] transition-colors ${
                    active
                      ? 'bg-amber-500/25 border-amber-400 text-white'
                      : 'bg-[#0b111c]/80 border-slate-600/80 text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <WeaponSilhouette category={def.category} className="w-9 h-4 text-current" />
                  <div className="w-full flex items-center justify-between text-[9px] font-mono-tabular leading-none mt-0.5">
                    <span className="truncate max-w-[34px]">{def.category === 'Melee' ? 'Melee' : def.name.split(' ')[0]}</span>
                    {def.category !== 'Melee' && (
                      <span className="text-amber-300 font-bold">
                        {slot.ammoInMag}/{slot.reserveAmmo}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ==================== LEFT-BOTTOM: QUICK INVENTORY RAIL ==================== */}
      {hud.dropPhase === 'grounded' && (
        <div
          data-testid="hud-inventory-rail"
          className="absolute left-2.5 top-1/2 -translate-y-1/2 sm:top-[44%] flex flex-col gap-2 pointer-events-auto"
        >
          {/* Backpack Drawer Toggle */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="btn-hud-backpack"
            onClick={() => setShowInventory((v) => !v)}
            aria-label="Open Backpack Inventory"
            className="relative w-12 h-12 rounded-full bg-[#0b111c]/82 border-2 border-amber-400/80 text-amber-300 hover:bg-slate-800 flex items-center justify-center shadow-lg"
          >
            <Backpack className="w-5 h-5" />
            <span className="absolute -bottom-1 -right-1 bg-amber-500 text-slate-950 text-[9px] font-bold px-1 rounded">
              Lv{hud.backpackTier}
            </span>
          </button>

          {/* Quick Medkit */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="btn-hud-medkit"
            disabled={hud.medkits <= 0}
            onClick={() => {
              controlBridgeRef.current.useMedkitRequested = true;
            }}
            aria-label="Use Medkit"
            className="relative w-12 h-12 rounded-full bg-[#0b111c]/82 border border-slate-400/75 text-emerald-300 hover:border-emerald-400 disabled:opacity-45 flex items-center justify-center shadow-lg"
          >
            <HeartPulse className="w-5 h-5" />
            <span className="absolute -bottom-1 -right-1 bg-emerald-600 text-white text-[9px] font-mono-tabular font-bold px-1 rounded">
              {hud.medkits}
            </span>
          </button>

          {/* Quick Bandage / Recovery */}
          <button
            type="button"
            tabIndex={-1}
            data-testid="btn-hud-bandage"
            disabled={hud.bandages <= 0}
            onClick={() => {
              controlBridgeRef.current.useBandageRequested = true;
            }}
            aria-label="Use Bandage"
            className="relative w-12 h-12 rounded-full bg-[#0b111c]/82 border border-slate-400/75 text-sky-300 hover:border-sky-400 disabled:opacity-45 flex flex-col items-center justify-center shadow-lg text-[9px] font-bold"
          >
            <span>BAND</span>
            <span className="absolute -bottom-1 -right-1 bg-sky-600 text-white text-[9px] font-mono-tabular font-bold px-1 rounded">
              {hud.bandages}
            </span>
          </button>
        </div>
      )}

      {/* ==================== BOTTOM-CENTER: PLAYER STATUS (NICKNAME, GEAR, EP, HP) ==================== */}
      {hud.dropPhase === 'grounded' && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-auto w-[min(320px,46vw)]">
          {/* Contextual Interact Banner */}
          {(hud.nearbyLoot || hud.nearbyReviveTarget || hud.nearbyVehicle || hud.inVehicle) && (
            <button
              type="button"
              data-testid="btn-interact-banner"
              onClick={() => {
                controlBridgeRef.current.interactRequested = true;
              }}
              className="bg-amber-500 text-slate-950 font-bold text-[11px] px-3.5 py-1 shadow-lg hover:bg-amber-400 whitespace-nowrap"
            >
              {hud.inVehicle
                ? 'Keluar Kendaraan [F]'
                : hud.nearbyReviveTarget
                ? `Revive ${hud.nearbyReviveTarget.nickname} [F]`
                : hud.nearbyLoot
                ? `Ambil ${hud.nearbyLoot.label} [F]`
                : 'Naik Tactical Buggy [F]'}
            </button>
          )}

          {/* Quick Scope Strip */}
          {supportsScopes && (hud.activeScopeId !== 'none' || uniqueBagScopes.length > 0) && (
            <div
              data-testid="quick-scope-bar"
              className="flex items-center justify-center gap-1 bg-[#0b111c]/88 border border-slate-700/80 px-2 py-0.5 text-[10px]"
            >
              <span className="text-slate-400 mr-0.5">SCOPE:</span>
              {(['scope_1x', 'scope_2x', 'scope_3x', 'scope_4x'] as ScopeId[]).map((sId) => {
                const isEquipped = hud.activeScopeId === sId;
                const inBag = hud.scopeInventory.includes(sId);
                const compatible = isScopeCompatible(activeWeapon.weaponId, sId);
                if (!isEquipped && !inBag) return null;
                return (
                  <button
                    key={sId}
                    type="button"
                    tabIndex={-1}
                    disabled={!isEquipped && !compatible}
                    onClick={() => {
                      if (isEquipped) {
                        controlBridgeRef.current.detachScopeRequested = true;
                      } else if (compatible) {
                        controlBridgeRef.current.attachScopeRequested = sId;
                      }
                    }}
                    className={`px-1.5 py-0.5 font-semibold border transition-colors ${
                      isEquipped
                        ? 'bg-amber-500 border-amber-300 text-slate-950'
                        : compatible
                        ? 'bg-slate-800 border-slate-600 text-slate-200 hover:border-amber-400'
                        : 'bg-slate-900/60 border-slate-800 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    {SCOPES[sId].shortLabel}
                  </button>
                );
              })}
              {hud.activeScopeId !== 'none' && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => {
                    controlBridgeRef.current.detachScopeRequested = true;
                  }}
                  className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 text-slate-300 hover:text-white"
                >
                  Iron
                </button>
              )}
            </div>
          )}

          {/* Reload Progress */}
          {hud.isReloading && (
            <div className="bg-black/80 border border-amber-500/60 px-3 py-1 w-48">
              <div className="flex justify-between text-[10px] font-semibold text-amber-300 mb-0.5">
                <span>Reloading {activeWeaponDef.name}</span>
                <span className="font-mono-tabular">{Math.round(hud.reloadProgress * 100)}%</span>
              </div>
              <div className="w-full h-1 bg-slate-800">
                <div className="h-full bg-amber-400" style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }} />
              </div>
            </div>
          )}

          {/* Player Nickname + Gear Badges + EP + HP + Armor Panel */}
          <div
            data-testid="hud-player-status"
            className="w-full bg-[#0b111c]/82 border border-slate-600/80 px-3 py-1.5 flex flex-col gap-1"
          >
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <span className="font-bold text-amber-300 truncate max-w-[120px]">{nickname}</span>
              <div className="flex items-center gap-1.5 font-mono-tabular text-[10px]">
                <span className="px-1 bg-slate-800 border border-slate-600 text-slate-200">
                  H.{hud.helmetTier}
                </span>
                <span className="px-1 bg-slate-800 border border-slate-600 text-sky-300 flex items-center gap-0.5">
                  <Shield className="w-2.5 h-2.5" /> V.{hud.armorTier} ({hud.armor})
                </span>
                <span className="px-1 bg-slate-800 border border-slate-600 text-amber-300">
                  B.{hud.backpackTier}
                </span>
              </div>
            </div>

            {/* EP Bar (Yellow) */}
            <div className="flex items-center gap-2">
              <span
                data-testid="hud-ep"
                className="font-mono-tabular text-[10px] font-bold text-amber-400 w-20 shrink-0"
              >
                EP {hud.ep}/{hud.maxEp}
              </span>
              <div className="flex-1 h-1.5 bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-150"
                  style={{ width: `${Math.max(0, (hud.ep / Math.max(1, hud.maxEp)) * 100)}%` }}
                />
              </div>
            </div>

            {/* HP Bar (White/Emerald) */}
            <div className="flex items-center gap-2">
              <span
                data-testid="hud-hp"
                className="font-mono-tabular text-[10px] sm:text-[11px] font-bold text-white w-20 shrink-0"
              >
                HP {hud.hp}/{hud.maxHp}
              </span>
              <div className="flex-1 h-2 bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-150 ${
                    hud.hp < 30 ? 'bg-red-500' : 'bg-slate-100'
                  }`}
                  style={{ width: `${Math.max(0, (hud.hp / Math.max(1, hud.maxHp)) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== LARGE 360° VIRTUAL ANALOG JOYSTICK ==================== */}
      <div
        data-testid="touch-joystick"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        style={{
          left: `${joyPosX}%`,
          top: `${joyPosY}%`,
          transform: 'translate(-50%, -50%)',
          width: `${176 * joySizeScale}px`,
          height: `${176 * joySizeScale}px`,
          opacity: hudLayout.joystickOpacity,
        }}
        className="fixed flex items-center justify-center pointer-events-auto touch-none"
      >
        <div
          style={{
            width: `${122 * joySizeScale}px`,
            height: `${122 * joySizeScale}px`,
          }}
          className="rounded-full border-2 border-slate-300/60 bg-slate-900/45 flex items-center justify-center relative shadow-lg"
        >
          {/* 4-direction touch guides */}
          <span className="absolute top-1.5 text-[9px] text-slate-300/70">▲</span>
          <span className="absolute bottom-1.5 text-[9px] text-slate-300/70">▼</span>
          <span className="absolute left-2 text-[9px] text-slate-300/70">◀</span>
          <span className="absolute right-2 text-[9px] text-slate-300/70">▶</span>
          <div
            style={{
              transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
            }}
            className="w-12 h-12 rounded-full bg-slate-200/85 border-2 border-amber-400 shadow-lg"
          />
        </div>
      </div>

      {/* ==================== GROUND-COMBAT ACTION BUTTONS (CUSTOMIZABLE) ==================== */}
      {hud.dropPhase === 'grounded' && (
        <>
          {/* Sprint Button (supports tap toggle & hold) */}
          <button
            type="button"
            data-testid="btn-sprint"
            onPointerDown={() => {
              sprintHoldTimer.current = window.setTimeout(() => {
                controlBridgeRef.current.sprintHeld = true;
              }, 220);
            }}
            onClick={() => {
              if (sprintHoldTimer.current) {
                clearTimeout(sprintHoldTimer.current);
                sprintHoldTimer.current = null;
              }
              controlBridgeRef.current.sprintHeld = !controlBridgeRef.current.sprintHeld;
            }}
            style={{
              left: `${hudLayout.sprint?.xPct ?? 24}%`,
              top: `${hudLayout.sprint?.yPct ?? 51}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.sprint?.size ?? 0.94})`,
              opacity: hudLayout.sprint?.opacity ?? 0.9,
            }}
            className={`fixed w-13 h-13 rounded-full border-2 text-[10px] font-bold pointer-events-auto transition-colors flex flex-col items-center justify-center shadow-lg ${
              hud.isSprinting || controlBridgeRef.current.sprintHeld
                ? 'bg-emerald-500 border-white text-slate-950'
                : 'bg-[#0b111c]/82 border-slate-300/80 text-white'
            }`}
          >
            <span>RUN</span>
          </button>

          {/* Right Primary Fire Button (Draggable in HUD Editor, Aim-Drag supported) */}
          <button
            type="button"
            data-testid="btn-fire-right"
            aria-label="Fire Weapon"
            onPointerDown={handleFireDown}
            onPointerMove={handleFireMove}
            onPointerUp={handleFireUp}
            onPointerCancel={handleFireUp}
            style={{
              left: `${hudLayout.fireRight.xPct}%`,
              top: `${hudLayout.fireRight.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.fireRight.size})`,
              opacity: hudLayout.fireRight.opacity,
            }}
            className="fixed w-18 h-18 rounded-full bg-amber-500/88 border-2 border-white text-slate-950 font-bold text-xs flex flex-col items-center justify-center pointer-events-auto shadow-xl active:scale-95"
          >
            <Crosshair className="w-7 h-7" />
            <span className="text-[9px] font-extrabold leading-none mt-0.5">FIRE</span>
          </button>

          {/* Optional Left Fire Button */}
          {settings.showLeftFireButton && (
            <button
              type="button"
              data-testid="btn-fire-left"
              aria-label="Left Fire Weapon"
              onPointerDown={handleFireDown}
              onPointerMove={handleFireMove}
              onPointerUp={handleFireUp}
              onPointerCancel={handleFireUp}
              style={{
                left: `${hudLayout.fireLeft.xPct}%`,
                top: `${hudLayout.fireLeft.yPct}%`,
                transform: `translate(-50%, -50%) scale(${hudLayout.fireLeft.size})`,
                opacity: hudLayout.fireLeft.opacity,
              }}
              className="fixed w-14 h-14 rounded-full bg-amber-500/78 border-2 border-amber-200 text-slate-950 font-bold text-[10px] flex flex-col items-center justify-center pointer-events-auto shadow-lg"
            >
              <Crosshair className="w-5 h-5" />
              <span>FIRE</span>
            </button>
          )}

          {/* Aim / Scope Button */}
          <button
            type="button"
            data-testid="btn-aim"
            onClick={() => {
              controlBridgeRef.current.aiming = !controlBridgeRef.current.aiming;
            }}
            style={{
              left: `${hudLayout.aim.xPct}%`,
              top: `${hudLayout.aim.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.aim.size})`,
              opacity: hudLayout.aim.opacity,
            }}
            className={`fixed w-13 h-13 rounded-full border-2 text-[10px] font-bold pointer-events-auto transition-colors flex flex-col items-center justify-center shadow-lg ${
              hud.isAiming
                ? 'bg-amber-500 border-white text-slate-950'
                : 'bg-[#0b111c]/82 border-slate-300/80 text-white'
            }`}
          >
            <Crosshair className="w-4 h-4" />
            <span>{hud.activeScopeId !== 'none' ? activeScopeDef.shortLabel : 'AIM'}</span>
          </button>

          {/* Jump */}
          <button
            type="button"
            data-testid="btn-jump"
            onClick={() => {
              controlBridgeRef.current.jumpRequested = true;
            }}
            style={{
              left: `${hudLayout.jump.xPct}%`,
              top: `${hudLayout.jump.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.jump.size})`,
              opacity: hudLayout.jump.opacity,
            }}
            className="fixed w-12 h-12 rounded-full bg-[#0b111c]/82 border-2 border-slate-300/80 text-white text-[10px] font-bold pointer-events-auto shadow-lg flex items-center justify-center"
          >
            JUMP
          </button>

          {/* Crouch */}
          <button
            type="button"
            data-testid="btn-crouch"
            onClick={() => {
              controlBridgeRef.current.crouchRequested = true;
            }}
            style={{
              left: `${hudLayout.crouch.xPct}%`,
              top: `${hudLayout.crouch.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.crouch.size})`,
              opacity: hudLayout.crouch.opacity,
            }}
            className={`fixed w-12 h-12 rounded-full border-2 text-[10px] font-bold pointer-events-auto shadow-lg flex items-center justify-center ${
              hud.stance === 'crouch'
                ? 'bg-sky-500 border-white text-slate-950'
                : 'bg-[#0b111c]/82 border-slate-300/80 text-white'
            }`}
          >
            CROUCH
          </button>

          {/* Prone */}
          <button
            type="button"
            data-testid="btn-prone"
            onClick={() => {
              controlBridgeRef.current.proneRequested = true;
            }}
            style={{
              left: `${hudLayout.prone.xPct}%`,
              top: `${hudLayout.prone.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.prone.size})`,
              opacity: hudLayout.prone.opacity,
            }}
            className={`fixed w-12 h-12 rounded-full border-2 text-[10px] font-bold pointer-events-auto shadow-lg flex items-center justify-center ${
              hud.stance === 'prone'
                ? 'bg-sky-500 border-white text-slate-950'
                : 'bg-[#0b111c]/82 border-slate-300/80 text-white'
            }`}
          >
            PRONE
          </button>

          {/* Reload */}
          <button
            type="button"
            data-testid="btn-reload"
            onClick={() => {
              controlBridgeRef.current.reloadRequested = true;
            }}
            style={{
              left: `${hudLayout.reload.xPct}%`,
              top: `${hudLayout.reload.yPct}%`,
              transform: `translate(-50%, -50%) scale(${hudLayout.reload.size})`,
              opacity: hudLayout.reload.opacity,
            }}
            className="fixed w-12 h-12 rounded-full bg-[#0b111c]/82 border-2 border-amber-400/85 text-amber-300 text-[9px] font-bold pointer-events-auto shadow-lg flex flex-col items-center justify-center"
          >
            <RotateCw className="w-4 h-4" />
            <span>RELOAD</span>
          </button>

          {/* Grenade Slot Action */}
          <button
            type="button"
            data-testid="btn-grenade"
            onClick={() => {
              controlBridgeRef.current.throwGrenadeRequested = true;
            }}
            style={{
              left: `${grenadeBtn.xPct}%`,
              top: `${grenadeBtn.yPct}%`,
              transform: `translate(-50%, -50%) scale(${grenadeBtn.size})`,
              opacity: grenadeBtn.opacity,
            }}
            className={`fixed w-12 h-12 rounded-full border-2 text-[9px] font-bold pointer-events-auto shadow-lg flex flex-col items-center justify-center ${
              hud.activeSlotIndex === 3
                ? 'bg-orange-500 border-white text-slate-950'
                : 'bg-[#0b111c]/82 border-orange-400/80 text-orange-300'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>FRAG {hud.throwables}</span>
          </button>

          {/* Melee Quick Action */}
          <button
            type="button"
            data-testid="btn-melee"
            onClick={() => {
              controlBridgeRef.current.quickMeleeRequested = true;
            }}
            style={{
              left: `${meleeBtn.xPct}%`,
              top: `${meleeBtn.yPct}%`,
              transform: `translate(-50%, -50%) scale(${meleeBtn.size})`,
              opacity: meleeBtn.opacity,
            }}
            className={`fixed w-12 h-12 rounded-full border-2 text-[9px] font-bold pointer-events-auto shadow-lg flex flex-col items-center justify-center ${
              hud.activeSlotIndex === 2
                ? 'bg-pink-500 border-white text-white'
                : 'bg-[#0b111c]/82 border-pink-400/80 text-pink-200'
            }`}
          >
            <Swords className="w-4 h-4" />
            <span>MELEE</span>
          </button>

          {/* Contextual Interaction Button (customizable position via hudLayout.interact) */}
          {(hud.nearbyLoot || hud.nearbyReviveTarget || hud.nearbyVehicle || hud.inVehicle) && (
            <button
              type="button"
              data-testid="btn-interact"
              onClick={() => {
                controlBridgeRef.current.interactRequested = true;
              }}
              style={{
                left: `${hudLayout.interact.xPct}%`,
                top: `${hudLayout.interact.yPct}%`,
                transform: `translate(-50%, -50%) scale(${hudLayout.interact.size})`,
                opacity: hudLayout.interact.opacity,
              }}
              className="fixed px-3.5 py-2 rounded-full bg-amber-500 border-2 border-white text-slate-950 font-bold text-[10px] pointer-events-auto shadow-xl"
            >
              {hud.inVehicle
                ? 'EXIT [F]'
                : hud.nearbyReviveTarget
                ? 'REVIVE [F]'
                : hud.nearbyLoot
                ? 'LOOT [F]'
                : 'DRIVE [F]'}
            </button>
          )}
        </>
      )}

      {/* ==================== FULL BERMUDA TACTICAL MAP MODAL ==================== */}
      {showFullMap && (
        <div
          data-testid="full-map-modal"
          className="fixed inset-0 z-40 bg-black/82 flex items-center justify-center p-4 sm:p-6 pointer-events-auto"
        >
          <div className="bg-[#0e1522] border border-slate-600 p-4 sm:p-5 w-full max-w-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <MapIcon className="w-5 h-5 text-amber-400" /> Bermuda Tactical Map · 8 Regions
                </h3>
                <p className="text-[11px] text-slate-400">
                  Lokasi saat ini: <span className="text-amber-300 font-semibold">{hud.currentRegionName || 'Bermuda'}</span> · Klik peta atau pilih wilayah untuk pasang marker
                </p>
              </div>
              <div className="flex items-center gap-2">
                {mapMarker && (
                  <button
                    type="button"
                    data-testid="btn-clear-marker"
                    onClick={() => updateMarker(null)}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] text-amber-300 font-semibold flex items-center gap-1"
                  >
                    <MapPin className="w-3.5 h-3.5" /> Hapus Marker ({markerDistMeters}m)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowFullMap(false)}
                  aria-label="Close Full Map"
                  className="p-1.5 text-slate-300 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <svg
              viewBox="0 0 360 360"
              data-testid="full-map-svg"
              onClick={(e) => {
                const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
                const svgX = ((e.clientX - rect.left) / rect.width) * 360;
                const svgY = ((e.clientY - rect.top) / rect.height) * 360;
                updateMarker({
                  x: Math.round(svgX - 180),
                  z: Math.round(svgY - 180),
                });
              }}
              className="aspect-square w-[min(56vh,420px)] max-w-full mx-auto block bg-[#0d354b] border border-slate-700 cursor-crosshair"
            >
              <rect width="360" height="360" fill="#0b3248" />
              <path d={FULL_COAST_PATH} fill="none" stroke="#1884b8" strokeOpacity="0.4" strokeWidth="10" />
              <path d={FULL_COAST_PATH} fill="#1a3427" stroke="#c7b27c" strokeWidth="3.2" />
              <ellipse cx="256" cy="280" rx="58" ry="26" fill="#c7b27c" opacity="0.55" />
              <circle cx="180" cy="84" r="42" fill="#475569" opacity="0.45" />
              <circle cx="168" cy="54" r="24" fill="#64748b" opacity="0.35" />
              <circle cx="276" cy="192" r="34" fill="#475569" opacity="0.4" />

              <path d={FULL_RIVER_PATH} fill="none" stroke="#0f5e84" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
              <path d={FULL_RIVER_PATH} fill="none" stroke="#2299cc" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" />

              {BERMUDA_ROADS.map((rd) => (
                <line
                  key={rd.id}
                  x1={180 + rd.ax}
                  y1={180 + rd.az}
                  x2={180 + rd.bx}
                  y2={180 + rd.bz}
                  stroke={rd.style === 'cobble' ? '#94a3b8' : '#475569'}
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
              ))}

              {BERMUDA_BRIDGES.map((br) => {
                const hl = br.length * 0.5;
                const dx = Math.sin(br.yaw) * hl;
                const dz = Math.cos(br.yaw) * hl;
                return (
                  <g key={br.id}>
                    <line x1={180 + br.x - dx} y1={180 + br.z - dz} x2={180 + br.x + dx} y2={180 + br.z + dz} stroke="#334155" strokeWidth="7.2" strokeLinecap="butt" />
                    <line x1={180 + br.x - dx} y1={180 + br.z - dz} x2={180 + br.x + dx} y2={180 + br.z + dz} stroke="#cbd5e1" strokeWidth="4.6" strokeLinecap="butt" />
                  </g>
                );
              })}
              <line x1={180 + 78} y1={180 + 104} x2={180 + 78} y2={180 + 126} stroke="#b48a5a" strokeWidth="4.5" />

              {hud.flightPath && (
                <line
                  x1={180 + hud.flightPath.startX}
                  y1={180 + hud.flightPath.startZ}
                  x2={180 + hud.flightPath.endX}
                  y2={180 + hud.flightPath.endZ}
                  stroke="#f59e0b"
                  strokeDasharray="6 4"
                  strokeWidth="2.2"
                />
              )}

              {BERMUDA_REGIONS.map((reg) => (
                <g key={reg.id} transform={`translate(${180 + reg.x}, ${180 + reg.z})`}>
                  <circle r="14" fill={reg.accentHex} fillOpacity="0.14" stroke={reg.accentHex} strokeOpacity="0.45" strokeWidth="1" />
                  <circle r="3.6" fill={reg.accentHex} />
                  <text y="-8" textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontWeight="700" stroke="#0c1926" strokeWidth="2.6" paintOrder="stroke">
                    {reg.name}
                  </text>
                  <text y="12" textAnchor="middle" fill="#cbd5e1" fontSize="6.2" stroke="#0c1926" strokeWidth="2.2" paintOrder="stroke">
                    {reg.biome}
                  </text>
                </g>
              ))}

              {mode !== 'Training Ground' && (
                <>
                  <circle cx={180 + hud.safeZone.centerX} cy={180 + hud.safeZone.centerZ} r={hud.safeZone.currentRadius} fill="none" stroke="#38bdf8" strokeWidth="2.4" />
                  <circle cx={180 + hud.safeZone.nextCenterX} cy={180 + hud.safeZone.nextCenterZ} r={hud.safeZone.targetRadius} fill="none" stroke="#ffffff" strokeDasharray="5 5" strokeWidth="1.5" />
                </>
              )}

              {hud.supplyDrops.map((sd) => (
                <rect key={sd.id} x={180 + sd.x - 3} y={180 + sd.z - 3} width="6" height="6" fill="#ef4444" stroke="#fff" strokeWidth="0.7" />
              ))}

              {hud.teammates.map((tm, idx) => (
                <circle
                  key={tm.id}
                  cx={180 + tm.x}
                  cy={180 + tm.z}
                  r="4.5"
                  fill={tm.stance === 'eliminated' ? '#64748b' : squadPalette[(idx + 1) % squadPalette.length]}
                  stroke="#0f172a"
                  strokeWidth="1"
                />
              ))}

              {mapMarker && (
                <g data-testid="full-map-marker" transform={`translate(${180 + mapMarker.x}, ${180 + mapMarker.z})`}>
                  <circle r="10" fill="#f59e0b" fillOpacity="0.22" stroke="#fbbf24" strokeWidth="1.6" />
                  <path d="M0,-12 C4,-12 6,-9 6,-6 C6,-2 0,4 0,4 C0,4 -6,-2 -6,-6 C-6,-9 -4,-12 0,-12 Z" fill="#f59e0b" stroke="#0f172a" strokeWidth="1" />
                  <circle cy="-6" r="2" fill="#0f172a" />
                </g>
              )}

              <g transform={`translate(${180 + hud.playerPos.x}, ${180 + hud.playerPos.z}) rotate(${playerHeadingDeg})`}>
                <polygon points="0,-8 5.5,6 0,2.5 -5.5,6" fill="#fbbf24" stroke="#000" strokeWidth="1.2" />
              </g>
            </svg>

            <div className="grid grid-cols-4 gap-1.5 mt-3">
              {BERMUDA_REGIONS.map((reg) => (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => updateMarker({ x: reg.x, z: reg.z })}
                  className="px-2 py-1 text-[10px] font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-400 text-slate-200 truncate"
                >
                  Pin {reg.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== INVENTORY DRAWER ==================== */}
      {showInventory && (
        <div
          data-testid="inventory-drawer"
          className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4 sm:p-6 pointer-events-auto"
        >
          <div className="bg-[#0e1522] border border-slate-600 p-5 w-full max-w-lg max-h-[90vh] overflow-y-auto ls-scroll">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-white">Battlefield Inventory</h3>
              <button type="button" onClick={() => setShowInventory(false)} className="p-1.5 text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs mb-4">
              <div className="bg-slate-900 border border-slate-700 p-3">
                <p className="text-slate-400">Armor Vest</p>
                <p className="font-semibold text-white mt-1">Lv.{hud.armorTier} ({hud.armor})</p>
              </div>
              <div className="bg-slate-900 border border-slate-700 p-3">
                <p className="text-slate-400">Helmet</p>
                <p className="font-semibold text-white mt-1">Lv.{hud.helmetTier} ({hud.helmet})</p>
              </div>
              <div className="bg-slate-900 border border-slate-700 p-3">
                <p className="text-slate-400">Backpack</p>
                <p className="font-semibold text-white mt-1">Lv.{hud.backpackTier}</p>
              </div>
            </div>

            <div className="bg-slate-900/90 border border-slate-700 p-3 mb-4 text-xs">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="text-slate-400">Active Weapon Optic ({activeWeaponDef.name})</p>
                  <p className="font-semibold text-amber-300 mt-0.5">
                    {activeScopeDef.name} · Zoom {hud.effectiveZoom.toFixed(1)}x · ADS Sens {Math.round(hud.aimSensitivityScale * 100)}%
                  </p>
                </div>
                {hud.activeScopeId !== 'none' && (
                  <button
                    type="button"
                    onClick={() => {
                      controlBridgeRef.current.detachScopeRequested = true;
                    }}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-semibold"
                  >
                    Unequip
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-400 mb-2">
                Compatible: {activeWeaponDef.compatibleScopes.length > 0 ? activeWeaponDef.compatibleScopes.map((id) => SCOPES[id].shortLabel).join(', ') : 'None'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['scope_1x', 'scope_2x', 'scope_3x', 'scope_4x'] as ScopeId[]).map((sId) => {
                  const def = SCOPES[sId];
                  const countInBag = hud.scopeInventory.filter((x) => x === sId).length;
                  const equipped = hud.activeScopeId === sId;
                  const compatible = isScopeCompatible(activeWeapon.weaponId, sId);
                  return (
                    <div
                      key={sId}
                      className={`border px-2.5 py-2 flex items-center justify-between ${
                        equipped ? 'border-amber-400 bg-amber-500/10' : 'border-slate-700 bg-slate-950/60'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="font-semibold text-white truncate">{def.name}</p>
                        <p className="text-[10px] text-slate-400">
                          {equipped ? 'Equipped' : `Bag: ${countInBag}`} · {!compatible ? 'Incompatible' : `${def.zoomMultiplier}x`}
                        </p>
                      </div>
                      {equipped ? (
                        <span className="text-[10px] font-bold text-amber-300 shrink-0">ACTIVE</span>
                      ) : (
                        <button
                          type="button"
                          disabled={countInBag === 0 || !compatible}
                          onClick={() => {
                            controlBridgeRef.current.attachScopeRequested = sId;
                          }}
                          className="px-2 py-1 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 font-semibold shrink-0"
                        >
                          Equip
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between bg-slate-900 border border-slate-700 px-3 py-2">
                <span>Field Medkit (+60 HP, +25 EP) · Stock: {hud.medkits}</span>
                <button
                  type="button"
                  onClick={() => {
                    controlBridgeRef.current.useMedkitRequested = true;
                  }}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1 font-semibold"
                >
                  Use
                </button>
              </div>
              <div className="flex items-center justify-between bg-slate-900 border border-slate-700 px-3 py-2">
                <span>Bandage (+20 HP, +15 EP) · Stock: {hud.bandages}</span>
                <button
                  type="button"
                  onClick={() => {
                    controlBridgeRef.current.useBandageRequested = true;
                  }}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1 font-semibold"
                >
                  Use
                </button>
              </div>
              <div className="flex items-center justify-between bg-slate-900 border border-slate-700 px-3 py-2">
                <span>Pulse Frag Grenade · Stock: {hud.throwables}</span>
                <button
                  type="button"
                  onClick={() => {
                    controlBridgeRef.current.throwGrenadeRequested = true;
                    setShowInventory(false);
                  }}
                  className="bg-orange-600 hover:bg-orange-500 text-white px-3 py-1 font-semibold"
                >
                  Throw
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
