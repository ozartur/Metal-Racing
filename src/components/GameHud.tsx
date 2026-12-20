import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Crosshair,
  Eye,
  Flame,
  Gauge,
  Music,
  Pause,
  Radio,
  Rocket,
  Shield,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { formatOrdinalPlace, getContractInfo, getLocale } from '../game/i18n';
import { ContractId, HudSnapshot, Language } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  language: Language;
  selectedContract: ContractId;
  onOpenShop: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onCycleMusic: () => void;
  onCycleCamera: () => void;
  onVirtualInput: (throttle: number, steer: number, drift: boolean, nitro?: boolean) => void;
  onFire: () => void;
  onMine: () => void;
  onJump: () => void;
  onEmp: () => void;
  onChopper: () => void;
  onDetonateRouteChanger: () => void;
}

type TouchControlKey = 'left' | 'right' | 'gas' | 'brake' | 'drift' | 'nitro';

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  language,
  selectedContract,
  onOpenShop,
  onPause,
  onToggleMute,
  onCycleMusic,
  onCycleCamera,
  onVirtualInput,
  onFire,
  onMine,
  onJump,
  onEmp,
  onChopper,
  onDetonateRouteChanger,
}) => {
  const t = getLocale(language).hud;
  const contractInfo = getContractInfo(selectedContract, language);
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const showSpeedLines = hud.isBoosting || hud.isMiniTurbo || hud.speedKmh > 195;

  // Detect touch-first devices (phones/tablets in portrait or landscape) or narrow viewports
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    return coarse || window.innerWidth < 1024;
  });

  useEffect(() => {
    const syncTouchMode = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      setShowTouchControls(coarse || window.innerWidth < 1024);
    };
    window.addEventListener('resize', syncTouchMode);
    const mq = window.matchMedia?.('(pointer: coarse)');
    mq?.addEventListener?.('change', syncTouchMode);
    return () => {
      window.removeEventListener('resize', syncTouchMode);
      mq?.removeEventListener?.('change', syncTouchMode);
    };
  }, []);

  // Multi-touch active pointer tracking so simultaneous steer + gas + drift + nitro never conflict
  const activePointersRef = useRef<Map<number, TouchControlKey>>(new Map());
  const [pressedState, setPressedState] = useState<Record<TouchControlKey, boolean>>({
    left: false,
    right: false,
    gas: false,
    brake: false,
    drift: false,
    nitro: false,
  });

  const emitTouchState = useCallback(() => {
    const counts: Record<TouchControlKey, boolean> = {
      left: false,
      right: false,
      gas: false,
      brake: false,
      drift: false,
      nitro: false,
    };
    activePointersRef.current.forEach((key) => {
      counts[key] = true;
    });
    const throttle = (counts.gas ? 1 : 0) - (counts.brake ? 1 : 0);
    // In engine.ts: steer +1 turns LEFT, steer -1 turns RIGHT
    const steer = (counts.left ? 1 : 0) - (counts.right ? 1 : 0);
    onVirtualInput(throttle, steer, counts.drift, counts.nitro);
    setPressedState(counts);
  }, [onVirtualInput]);

  useEffect(() => {
    const clearAll = () => {
      if (activePointersRef.current.size === 0) return;
      activePointersRef.current.clear();
      emitTouchState();
    };
    window.addEventListener('blur', clearAll);
    window.addEventListener('visibilitychange', clearAll);
    return () => {
      window.removeEventListener('blur', clearAll);
      window.removeEventListener('visibilitychange', clearAll);
      clearAll();
    };
  }, [emitTouchState]);

  const bindTouchKey = (key: TouchControlKey) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      e.preventDefault();
      soundEngine.unlock();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      activePointersRef.current.set(e.pointerId, key);
      emitTouchState();
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      if (activePointersRef.current.delete(e.pointerId)) {
        emitTouchState();
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLElement>) => {
      if (activePointersRef.current.delete(e.pointerId)) {
        emitTouchState();
      }
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLElement>) => {
      if (activePointersRef.current.delete(e.pointerId)) {
        emitTouchState();
      }
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  // Slide-steering pad handler: slide thumb seamlessly between LEFT and RIGHT without lifting
  const steerPadRef = useRef<HTMLDivElement | null>(null);
  const resolveSteerFromClientX = (clientX: number): TouchControlKey => {
    const rect = steerPadRef.current?.getBoundingClientRect();
    if (!rect) return 'left';
    return clientX < rect.left + rect.width * 0.5 ? 'left' : 'right';
  };
  const steerPadHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      soundEngine.unlock();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      activePointersRef.current.set(e.pointerId, resolveSteerFromClientX(e.clientX));
      emitTouchState();
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      const next = resolveSteerFromClientX(e.clientX);
      if (activePointersRef.current.get(e.pointerId) !== next) {
        activePointersRef.current.set(e.pointerId, next);
        emitTouchState();
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointersRef.current.delete(e.pointerId)) {
        emitTouchState();
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointersRef.current.delete(e.pointerId)) {
        emitTouchState();
      }
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointersRef.current.delete(e.pointerId)) {
        emitTouchState();
      }
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  const triggerInstantTouch = (fn: () => void) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      soundEngine.unlock();
      fn();
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  // Arc tachometer geometry (230° sweep)
  const rpmClamped = Math.max(0, Math.min(1, hud.rpmRatio || Math.min(1, hud.speedKmh / 240)));
  const arcRadius = 46;
  const arcCirc = 2 * Math.PI * arcRadius;
  const sweepRatio = 230 / 360;
  const totalSweepLen = arcCirc * sweepRatio;
  const activeSweepLen = totalSweepLen * rpmClamped;

  const calloutColors = {
    gold: 'text-amber-300 border-amber-400/75 bg-slate-950/92',
    cyan: 'text-cyan-300 border-cyan-400/75 bg-slate-950/92',
    red: 'text-rose-300 border-rose-500/80 bg-slate-950/92',
    emerald: 'text-emerald-300 border-emerald-400/75 bg-slate-950/92',
  };

  const isCinematic = hud.cinematic.active;
  const barToneBorder =
    hud.cinematic.tone === 'red'
      ? 'border-rose-500/60'
      : hud.cinematic.tone === 'cyan'
      ? 'border-cyan-400/55'
      : 'border-amber-500/55';
  const captionToneClass =
    hud.cinematic.tone === 'red'
      ? 'text-rose-200 border-rose-500/70'
      : hud.cinematic.tone === 'cyan'
      ? 'text-cyan-200 border-cyan-400/65'
      : 'text-amber-200 border-amber-400/65';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Cinematic Letterbox Bars (11vh smooth slide) */}
      <div
        className={`fixed top-0 left-0 right-0 h-[11vh] bg-[#05070b] border-b ${barToneBorder} z-20 pointer-events-none transition-transform duration-[350ms] ease-out flex items-end justify-between px-6 pb-2.5 ${
          isCinematic ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="flex items-center gap-2 font-mono-tabular text-[11px] font-bold tracking-[0.22em] text-slate-300/90 uppercase">
          <span
            className={`w-2 h-2 rounded-full animate-pulse ${
              hud.cinematic.tone === 'red'
                ? 'bg-rose-500'
                : hud.cinematic.tone === 'cyan'
                ? 'bg-cyan-400'
                : 'bg-amber-400'
            }`}
          />
          <span>{t.cinematicRec}</span>
        </div>
        <div className="flex items-center gap-3 font-mono-tabular text-[10px] tracking-[0.2em] text-slate-400 uppercase">
          {hud.cinematic.autopilot && (
            <span className="px-2 py-0.5 bg-cyan-500/15 border border-cyan-400/50 text-cyan-300 font-bold tracking-[0.18em]">
              {t.autopilotActive}
            </span>
          )}
          <span>{hud.planetName}</span>
        </div>
      </div>

      <div
        className={`fixed bottom-0 left-0 right-0 h-[11vh] bg-[#05070b] border-t ${barToneBorder} z-20 pointer-events-none transition-transform duration-[350ms] ease-out ${
          isCinematic ? 'translate-y-0' : 'translate-y-full'
        }`}
      />

      {/* Cinematic Tactical Caption */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 bottom-[13vh] z-20 pointer-events-none transition-all duration-300 ${
          isCinematic && hud.cinematic.caption
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-2'
        }`}
      >
        <div
          className={`px-4 sm:px-6 py-2 cyber-chamfer-sm bg-slate-950/92 border shadow-2xl font-display text-xs sm:text-sm md:text-base font-bold uppercase tracking-[0.14em] max-w-[92vw] text-center whitespace-normal sm:whitespace-nowrap ${captionToneClass}`}
        >
          {hud.cinematic.caption}
        </div>
      </div>

      {/* Standard Gameplay HUD Wrapper (hidden during active cutscenes) */}
      <div
        className={`fixed inset-0 flex flex-col justify-between safe-inset-hud md:p-4 transition-all duration-200 ${
          isCinematic ? 'opacity-0 invisible' : 'opacity-100 visible'
        }`}
      >
      {/* Peripheral Speed Lines Overlay */}
      {showSpeedLines && (
        <div
          className={`fixed inset-0 pointer-events-none transition-opacity duration-150 ${
            hud.isMiniTurbo || hud.isBoosting ? 'opacity-80' : 'opacity-40'
          }`}
        >
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="w-full h-full animate-pulse"
          >
            <g
              stroke={hud.isMiniTurbo ? '#ff9d00' : '#00f0ff'}
              strokeLinecap="round"
              opacity="0.55"
            >
              <line x1="120" y1="80" x2="-40" y2="-40" strokeWidth="3" />
              <line x1="260" y1="60" x2="180" y2="-50" strokeWidth="2.5" />
              <line x1="740" y1="60" x2="820" y2="-50" strokeWidth="2.5" />
              <line x1="880" y1="80" x2="1040" y2="-40" strokeWidth="3" />
              <line x1="90" y1="260" x2="-60" y2="200" strokeWidth="2.5" />
              <line x1="910" y1="260" x2="1060" y2="200" strokeWidth="2.5" />
              <line x1="75" y1="500" x2="-80" y2="500" strokeWidth="3.5" />
              <line x1="925" y1="500" x2="1080" y2="500" strokeWidth="3.5" />
              <line x1="90" y1="740" x2="-60" y2="800" strokeWidth="2.5" />
              <line x1="910" y1="740" x2="1060" y2="800" strokeWidth="2.5" />
              <line x1="120" y1="920" x2="-40" y2="1040" strokeWidth="3" />
              <line x1="280" y1="940" x2="200" y2="1060" strokeWidth="2.5" />
              <line x1="720" y1="940" x2="800" y2="1060" strokeWidth="2.5" />
              <line x1="880" y1="920" x2="1040" y2="1040" strokeWidth="3" />
            </g>
          </svg>
        </div>
      )}

      {/* Top Row */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left Standing, Lap, Rival HP Strip (compact on mobile/tablet) */}
        <div className="cyber-panel px-2.5 py-2 sm:px-3.5 sm:py-2.5 lg:px-4 lg:py-3 min-w-[138px] sm:min-w-[190px] lg:min-w-[242px]">
          <div className="flex items-baseline justify-between gap-2 sm:gap-4">
            <div className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-amber-400 leading-none tabular-nums">
              {formatOrdinalPlace(hud.place, language)}
              <span className="text-[11px] sm:text-sm text-slate-400 font-semibold ml-1">/ {hud.totalRacers}</span>
            </div>
            <div className="font-mono-tabular text-xs sm:text-sm font-bold text-cyan-300 whitespace-nowrap">
              {t.lap} {hud.lap}/{hud.totalLaps}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[10px] sm:text-xs text-slate-300 mt-1.5 pt-1.5 lg:mt-2 lg:pt-2 border-t border-white/10">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display font-bold uppercase tracking-wide text-slate-200 truncate max-w-[92px] sm:max-w-[130px] lg:max-w-none">
                {hud.planetName}
              </span>
              {hud.isBossDuel && (
                <span className="px-1 py-0.5 bg-rose-600/90 text-[8px] sm:text-[9px] font-mono-tabular font-extrabold text-white shrink-0">
                  BOSS 1v1
                </span>
              )}
            </div>
            <span className="font-mono-tabular text-emerald-400 font-bold text-xs sm:text-sm shrink-0">
              ${hud.cash.toLocaleString()}
            </span>
          </div>

          {/* Narrow portrait phone speed / gear / HP / nitro mini readout */}
          {showTouchControls && (
            <div className="sm:hidden mt-1.5 pt-1.5 border-t border-white/10 space-y-1">
              <div className="flex items-baseline justify-between font-mono-tabular text-[10px]">
                <span className="text-white font-extrabold text-xs leading-none">
                  {hud.speedKmh} <span className="text-[8px] text-slate-400 font-semibold">KM/H</span>
                </span>
                <span className="text-amber-300 font-bold">G{hud.gear}</span>
                <span className={hpPct < 35 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                  {hpPct}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <div className="h-1 bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${hpPct < 35 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div className="h-1 bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${hud.isBoosting ? 'bg-amber-400' : 'bg-cyan-400'}`}
                    style={{ width: `${hud.nitro}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Live Compact Standings (desktop / large tablets only to keep mobile track view open) */}
          <div className="hidden lg:block mt-2 pt-2 border-t border-white/10 space-y-1.5">
            {hud.standings.map((st) => (
              <div key={st.name} className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`truncate font-mono-tabular ${
                      st.isPlayer
                        ? 'font-bold text-amber-300'
                        : st.isNemesis
                        ? 'font-bold text-rose-300'
                        : 'text-slate-300'
                    }`}
                  >
                    {st.place}. {st.name}
                  </span>
                  {st.isNemesis && (
                    <span className="px-1 py-0.2 bg-rose-600/90 text-[9px] font-extrabold text-white tracking-wider shrink-0">
                      {t.nemesis}
                    </span>
                  )}
                </div>
                <div className="w-16 h-1.5 bg-slate-800 overflow-hidden shrink-0">
                  <div
                    className={`h-full ${
                      st.respawning
                        ? 'bg-slate-600'
                        : st.isPlayer
                        ? 'bg-amber-400'
                        : st.isNemesis
                        ? 'bg-rose-500'
                        : 'bg-rose-400'
                    }`}
                    style={{ width: `${Math.round((st.hp / Math.max(1, st.maxHp)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {selectedContract !== 'none' && (
            <div className="mt-2 pt-2 border-t border-cyan-400/25 flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
              <span className="text-cyan-300 font-bold uppercase truncate">
                {contractInfo.name}
              </span>
              {selectedContract === 'takedowns_2' && (
                <span className={hud.takedowns >= 2 ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                  {hud.takedowns}/2 K.O.
                </span>
              )}
              {selectedContract === 'no_wrecks' && (
                <span className={hud.playerWrecks === 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {hud.playerWrecks === 0 ? t.hullIntact : `${hud.playerWrecks} ${t.wreck}`}
                </span>
              )}
              {selectedContract === 'podium_1' && (
                <span className={hud.place === 1 ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                  {t.pos} #{hud.place}/1
                </span>
              )}
            </div>
          )}
        </div>

        {/* Center Countdown & Tactical Callouts */}
        <div className="flex flex-col items-center gap-2 mt-1">
          {hud.photoFinish && (
            <div className="px-6 py-2 cyber-btn-slant bg-amber-400 text-slate-950 font-display text-xl md:text-2xl font-bold uppercase tracking-widest shadow-2xl border border-amber-200">
              {t.photoFinish}
            </div>
          )}

          {hud.countdown > 0 && (
            <div className="px-8 py-3 cyber-panel-cyan shadow-2xl">
              <div className="font-display text-5xl font-bold text-amber-400 tabular-nums leading-none">
                {hud.countdown}
              </div>
            </div>
          )}

          {hud.wrongWay && (
            <div className="px-5 py-2 cyber-chamfer-sm bg-rose-950/95 border border-rose-500 text-rose-200 font-display text-lg font-bold uppercase tracking-wide shadow-2xl flex items-center gap-2.5">
              <span>{t.wrongWay}</span>
              {typeof hud.wrongWayResetSec === 'number' && (
                <span className="font-mono-tabular px-2 py-0.5 bg-rose-600 text-white text-sm">
                  {Math.max(1, Math.ceil(hud.wrongWayResetSec))}s
                </span>
              )}
            </div>
          )}

          {hud.bombAlert && (
            <div
              className={`flex items-center gap-2.5 px-4 py-1.5 cyber-chamfer-sm border shadow-2xl ${
                hud.bombAlert.timer <= 1.5
                  ? 'bg-rose-950/95 border-rose-400 text-rose-100 animate-pulse'
                  : 'bg-slate-950/92 border-orange-500/80 text-orange-200'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 text-rose-400">
                <g transform={`rotate(${hud.bombAlert.angleDeg} 12 12)`}>
                  <polygon points="12,2 20,20 12,16 4,20" fill="currentColor" />
                </g>
              </svg>
              <span className="font-display text-xs md:text-sm font-bold tracking-wide uppercase">
                {t.clusterBomb} · {hud.bombAlert.timer.toFixed(1)}s ({hud.bombAlert.dist}m)
              </span>
            </div>
          )}

          {hud.threatAlert && (
            <div
              className={`flex items-center gap-2.5 px-4 py-1.5 cyber-chamfer-sm border shadow-2xl ${
                hud.threatAlert.kind === 'roadblock'
                  ? 'bg-slate-950/95 border-amber-400 text-amber-200 animate-pulse'
                  : 'bg-rose-950/95 border-rose-400 text-rose-100 animate-pulse'
              }`}
            >
              <AlertTriangle
                className={`w-4 h-4 shrink-0 ${
                  hud.threatAlert.kind === 'roadblock' ? 'text-amber-400' : 'text-rose-400'
                }`}
              />
              <span className="font-display text-xs md:text-sm font-bold tracking-wide uppercase">
                {hud.threatAlert.kind === 'siege_missile'
                  ? `${t.threatSiegeMissile}${hud.threatAlert.dist > 0 ? ` · ${hud.threatAlert.dist}m` : ''}`
                  : hud.threatAlert.kind === 'cluster_barrage'
                  ? `${t.threatClusterBarrage}${hud.threatAlert.dist > 0 ? ` · ${hud.threatAlert.dist}m` : ''}`
                  : hud.threatAlert.kind === 'artillery'
                  ? t.threatArtillery
                  : hud.threatAlert.kind === 'drone'
                  ? `${t.threatDrone}${hud.threatAlert.dist > 0 ? ` · ${hud.threatAlert.dist}m` : ''}`
                  : `${t.threatRoadblock} · ${hud.threatAlert.dist}m · ${
                      hud.threatAlert.laneHint === 'left' ? t.keepLeft : t.keepRight
                    }`}
              </span>
            </div>
          )}

          {hud.trafficAlert && (
            <div
              className={`flex items-center gap-2.5 px-4 py-1.5 cyber-chamfer-sm border shadow-2xl ${
                hud.trafficAlert.kind === 'police_pursuit'
                  ? 'bg-slate-950/95 border-rose-500 text-rose-100'
                  : 'bg-amber-950/95 border-amber-400 text-amber-100 animate-pulse'
              }`}
            >
              {hud.trafficAlert.kind === 'police_pursuit' ? (
                <div className="flex items-center gap-1 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                </div>
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />
              )}
              <span className="font-display text-xs md:text-sm font-bold tracking-wide uppercase">
                {hud.trafficAlert.kind === 'police_pursuit'
                  ? `${t.trafficPolicePursuit}${
                      hud.trafficAlert.activeCops && hud.trafficAlert.activeCops > 1
                        ? ` ×${hud.trafficAlert.activeCops}`
                        : ''
                    } · ${hud.trafficAlert.dist}m`
                  : `${t.cautionObstacle} · ${
                      hud.trafficAlert.kind === 'reversing_truck' ? t.trafficTruck : t.trafficExcavator
                    } · ${hud.trafficAlert.dist}m · ${
                      hud.trafficAlert.laneHint === 'left' ? t.keepLeft : t.keepRight
                    }`}
              </span>
            </div>
          )}

          {hud.callout && (
            <div
              className={`px-6 py-2.5 cyber-chamfer-md border shadow-2xl text-center animate-submodal-in ${calloutColors[hud.callout.tone]}`}
            >
              <div className="font-display text-lg md:text-xl font-bold uppercase tracking-wide leading-tight">
                {hud.callout.text}
              </div>
              {hud.callout.subtext && (
                <div className="text-xs font-mono-tabular text-slate-200 mt-0.5">
                  {hud.callout.subtext}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Minimap & Audio/Utility Controls */}
        <div className="flex flex-col items-end gap-1.5 sm:gap-2 shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={onCycleCamera}
              title={t.switchCameraHint}
              className={`flex items-center justify-center gap-1.5 min-w-[38px] min-h-[38px] lg:min-w-0 lg:min-h-0 px-2 sm:px-3 py-2 cyber-btn-slant border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                hud.cameraMode === 'cockpit'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : hud.cameraMode === 'hood'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-950/90 hover:bg-slate-800 border-white/15 hover:border-cyan-400 text-slate-100'
              }`}
            >
              <Eye className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-cyan-400 shrink-0" />
              <span className="hidden md:inline font-display font-bold uppercase">
                {t.cameraModes[hud.cameraMode]}
              </span>
              <kbd className="hidden lg:inline px-1.5 py-0.5 bg-slate-800 border border-white/10 text-cyan-300 font-mono-tabular text-[10px] font-bold">
                V
              </kbd>
            </button>

            <button
              type="button"
              onClick={onCycleMusic}
              title={t.switchMusicHint}
              className="flex items-center justify-center gap-1.5 min-w-[38px] min-h-[38px] lg:min-w-0 lg:min-h-0 px-2 sm:px-3 py-2 cyber-btn-slant bg-slate-950/90 hover:bg-slate-800 border border-amber-500/35 hover:border-amber-400 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Music className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-amber-400 shrink-0" />
              <span className="hidden xl:inline max-w-[165px] truncate font-display font-bold">
                {soundEngine.getTrackName(hud.musicTrackIdx)}
              </span>
              <kbd className="hidden lg:inline px-1.5 py-0.5 bg-slate-800 border border-white/10 text-amber-300 font-mono-tabular text-[10px] font-bold">
                M
              </kbd>
            </button>

            <button
              type="button"
              onClick={onOpenShop}
              aria-label={t.garage}
              className="flex items-center justify-center gap-1.5 min-w-[38px] min-h-[38px] lg:min-w-0 lg:min-h-0 px-2 sm:px-3 lg:px-3.5 py-2 cyber-btn-slant bg-slate-950/90 hover:bg-slate-800 border border-cyan-400/40 text-xs font-display font-bold uppercase text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-cyan-400 shrink-0" />
              <span className="hidden sm:inline">{t.garage}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? t.unmute : t.mute}
              className="flex items-center justify-center min-w-[38px] min-h-[38px] lg:min-w-0 lg:min-h-0 p-2 cyber-chamfer-sm bg-slate-950/90 hover:bg-slate-800 border border-white/15 text-slate-100 transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-400" />
              )}
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label={t.pause}
              className="flex items-center justify-center min-w-[38px] min-h-[38px] lg:min-w-0 lg:min-h-0 p-2 cyber-chamfer-sm bg-slate-950/90 hover:bg-slate-800 border border-white/15 text-slate-100 transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="w-20 h-20 sm:w-24 sm:h-24 lg:w-32 lg:h-32 cyber-panel p-1.5 sm:p-2 lg:p-2.5">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              <path
                d={hud.minimapPath}
                fill="none"
                stroke="#334155"
                strokeWidth="7"
                strokeLinejoin="round"
              />
              <path
                d={hud.minimapPath}
                fill="none"
                stroke="#00f0ff"
                strokeOpacity="0.65"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {(hud.shortcutMinimapPaths ?? []).map((scPath, idx) => (
                <path
                  key={`sc-${idx}`}
                  d={scPath}
                  fill="none"
                  stroke="#22d3ee"
                  strokeOpacity="0.88"
                  strokeWidth="2.4"
                  strokeDasharray="3.2 2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {hud.minimapDots.map((dot, idx) => (
                <circle
                  key={idx}
                  cx={dot.x}
                  cy={dot.y}
                  r={dot.isPlayer ? 5.0 : 3.4}
                  fill={dot.color}
                  stroke="#090d16"
                  strokeWidth="1.2"
                />
              ))}
            </svg>
          </div>
        </div>
      </div>

      {/* Route Changer Remote Detonation Prompt (Stage 4) */}
      {hud.routeChangerPrompt && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-20 pointer-events-auto ${
            showTouchControls ? 'bottom-40 sm:bottom-36' : 'bottom-24 md:bottom-16'
          }`}
        >
          <button
            type="button"
            onClick={onDetonateRouteChanger}
            className="flex items-center gap-2.5 sm:gap-3 px-4 sm:px-5 py-2.5 cyber-chamfer-sm bg-rose-950/92 hover:bg-rose-900/95 border-2 border-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.55)] cursor-pointer transition-colors"
          >
            <Flame className="w-5 h-5 text-amber-300 animate-pulse shrink-0" />
            <div className="text-left">
              <div className="font-display text-xs md:text-sm font-extrabold uppercase tracking-wider text-rose-100">
                {hud.routeChangerPrompt.targetKind === 'chopper'
                  ? language === 'uk'
                    ? '[E] ЗБИТИ ВЕРТОЛІТ ОБВАЛОМ!'
                    : '[E] CRUSH CHOPPER WITH COLLAPSE!'
                  : hud.routeChangerPrompt.targetKind === 'building'
                  ? language === 'uk'
                    ? '[E] ПІДІРВАТИ ХМАРОЧОС'
                    : '[E] DEMOLISH SKYSCRAPER'
                  : hud.routeChangerPrompt.targetKind === 'lunar_tower'
                  ? language === 'uk'
                    ? '[E] ПІДІРВАТИ СОНЯЧНУ ВЕЖУ'
                    : '[E] DEMOLISH SOLAR RELAY'
                  : hud.routeChangerPrompt.targetKind === 'mars_cliff'
                  ? language === 'uk'
                    ? '[E] ОБВАЛИТИ ВУЛКАНІЧНУ СКЕЛЮ'
                    : '[E] COLLAPSE BASALT CLIFF'
                  : hud.routeChangerPrompt.targetKind === 'station'
                  ? language === 'uk'
                    ? '[E] ОБВАЛИТИ СТАНЦІЮ НА ТРАСУ'
                    : '[E] COLLAPSE ORBITAL STATION'
                  : t.detonateCharge}
              </div>
              <div className="font-mono-tabular text-[10px] sm:text-[11px] text-amber-300/95">
                {hud.routeChangerPrompt.targetKind === 'chopper'
                  ? language === 'uk'
                    ? 'Підриває споруду та збиває вертоліт у повітрі'
                    : 'Collapses structure to blast chopper out of the sky'
                  : hud.routeChangerPrompt.targetKind === 'building'
                  ? language === 'uk'
                    ? 'Обвалить 13-поверхівку, перекриє дорогу й створить новий шлях'
                    : 'Topples 13-story tower to block main road & build shortcut'
                  : hud.routeChangerPrompt.targetKind === 'lunar_tower'
                  ? language === 'uk'
                    ? 'Знесе орбітальний ретранслятор, перекриє трасу й відкриє сонячний міст'
                    : 'Topples orbital relay to seal main road & open solar bridge'
                  : hud.routeChangerPrompt.targetKind === 'mars_cliff'
                  ? language === 'uk'
                    ? 'Обвалить базальтову скелю з лавою та відкриє альтернативний міст'
                    : 'Collapses magma basalt cliff to block main road & build bridge'
                  : hud.routeChangerPrompt.targetKind === 'station'
                  ? language === 'uk'
                    ? 'Перекриє дорогу і відкриє об’їзд через відсік'
                    : 'Seals main road & opens station hull detour'
                  : hud.routeChangerPrompt.kind === 'hangar'
                  ? t.detonateHangarSub
                  : t.detonateOverpassSub}{' '}
                · {hud.routeChangerPrompt.dist}m
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Bottom Row */}
      {showTouchControls ? (
        <div className="flex items-end justify-between gap-2 sm:gap-4 w-full">
          {/* LEFT THUMB ZONE: Slide-to-steer pad + Drift / Reverse */}
          <div className="flex flex-col gap-2 pointer-events-auto touch-none shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-active={pressedState.drift}
                {...bindTouchKey('drift')}
                className={`touch-pad-btn h-11 sm:h-12 px-3.5 sm:px-4 cyber-btn-slant border font-display text-[11px] sm:text-xs font-extrabold uppercase tracking-wider ${
                  pressedState.drift
                    ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                    : 'bg-slate-950/85 text-cyan-300 border-cyan-400/50'
                }`}
              >
                {t.touchDrift}
              </button>
              <button
                type="button"
                data-active={pressedState.brake}
                {...bindTouchKey('brake')}
                className={`touch-pad-btn h-11 sm:h-12 px-3.5 sm:px-4 cyber-btn-slant border font-display text-[11px] sm:text-xs font-extrabold uppercase tracking-wider ${
                  pressedState.brake
                    ? 'bg-rose-500 text-white border-rose-300'
                    : 'bg-slate-950/85 text-rose-300 border-rose-400/45'
                }`}
              >
                {t.touchBrake}
              </button>
            </div>

            <div
              ref={steerPadRef}
              {...steerPadHandlers}
              className="touch-pad-btn flex items-stretch gap-1.5 p-1 bg-slate-950/65 border border-white/15 backdrop-blur-sm cyber-chamfer-sm"
            >
              <div
                data-active={pressedState.left}
                className={`touch-pad-btn w-16 h-16 sm:w-20 sm:h-20 cyber-chamfer-sm flex items-center justify-center border text-2xl sm:text-3xl font-bold select-none ${
                  pressedState.left
                    ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.5)]'
                    : 'bg-slate-900/90 text-white border-white/20'
                }`}
              >
                ◀
              </div>
              <div
                data-active={pressedState.right}
                className={`touch-pad-btn w-16 h-16 sm:w-20 sm:h-20 cyber-chamfer-sm flex items-center justify-center border text-2xl sm:text-3xl font-bold select-none ${
                  pressedState.right
                    ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.5)]'
                    : 'bg-slate-900/90 text-white border-white/20'
                }`}
              >
                ▶
              </div>
            </div>
          </div>

          {/* CENTER COMPACT TELEMETRY STRIP (tablets & landscape phones) */}
          <div className="hidden sm:flex flex-col items-center gap-1 px-3 py-2 cyber-panel pointer-events-none shrink min-w-[116px] max-w-[190px]">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono-tabular text-2xl font-extrabold text-white leading-none">
                {hud.speedKmh}
              </span>
              <span className="text-[9px] font-mono-tabular text-slate-400">KM/H</span>
              <span className="font-mono-tabular text-xs font-extrabold text-amber-300 ml-1">
                G{hud.gear}
              </span>
            </div>
            <div className="w-full space-y-1">
              <div className="w-full h-1.5 bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${hpPct < 35 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <div className="w-full h-1.5 bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${hud.isBoosting ? 'bg-amber-400' : 'bg-cyan-400'}`}
                  style={{ width: `${hud.nitro}%` }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between w-full text-[9px] font-mono-tabular text-slate-300">
              <span>{hpPct}% HP</span>
              <span className="text-orange-300">{hud.takedowns} K.O.</span>
            </div>
          </div>

          {/* RIGHT THUMB ZONE: Combat Triggers + Nitro + Gas */}
          <div className="flex flex-col items-end gap-2 pointer-events-auto touch-none shrink-0">
            {/* Combat action bar */}
            <div className="flex items-center justify-end gap-1.5 flex-wrap max-w-[230px] sm:max-w-none">
              {hud.chopperReady && hud.chopperActive === 'none' && (
                <button
                  type="button"
                  {...triggerInstantTouch(onChopper)}
                  className="touch-pad-btn h-11 px-3 cyber-btn-slant bg-amber-400 text-slate-950 border border-amber-200 font-display text-[10px] sm:text-[11px] font-extrabold uppercase flex items-center gap-1 shadow-[0_0_16px_rgba(251,191,36,0.55)]"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>{t.touchChopper}</span>
                </button>
              )}

              <button
                type="button"
                {...triggerInstantTouch(onEmp)}
                className={`touch-pad-btn h-11 min-w-[48px] px-2.5 cyber-chamfer-sm border font-display text-[10px] sm:text-[11px] font-extrabold uppercase flex items-center justify-center gap-1 ${
                  hud.empCharge >= 100
                    ? 'bg-cyan-400 text-slate-950 border-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.5)]'
                    : 'bg-slate-950/80 text-slate-400 border-white/15'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                <span>{t.touchEmp}</span>
              </button>

              <button
                type="button"
                {...triggerInstantTouch(onJump)}
                className={`touch-pad-btn h-11 min-w-[50px] px-2.5 cyber-chamfer-sm border font-display text-[10px] sm:text-[11px] font-extrabold uppercase flex items-center justify-center gap-1 ${
                  hud.jumpCharge >= 100
                    ? 'bg-sky-500 text-slate-950 border-sky-200'
                    : 'bg-slate-950/80 text-sky-300/70 border-sky-500/35'
                }`}
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                <span>{t.touchJump}</span>
              </button>

              <button
                type="button"
                {...triggerInstantTouch(onMine)}
                className="touch-pad-btn h-11 min-w-[52px] px-2.5 cyber-chamfer-sm bg-orange-600/90 border border-orange-300/60 text-white font-display text-[10px] sm:text-[11px] font-extrabold uppercase flex flex-col items-center justify-center leading-none"
              >
                <span>{t.touchTrap}</span>
                <span className="font-mono-tabular text-[9px] text-orange-100 mt-0.5">{hud.mines}</span>
              </button>

              <button
                type="button"
                {...triggerInstantTouch(onFire)}
                className="touch-pad-btn h-11 min-w-[56px] px-3 cyber-chamfer-sm bg-rose-600/95 border border-rose-300/70 text-white font-display text-[10px] sm:text-[11px] font-extrabold uppercase flex flex-col items-center justify-center leading-none shadow-[0_0_14px_rgba(244,63,94,0.4)]"
              >
                <span>{t.touchFire}</span>
                <span className="font-mono-tabular text-[9px] text-rose-100 mt-0.5">{hud.rockets}</span>
              </button>
            </div>

            {/* Primary Pedals: Nitro + Gas */}
            <div className="flex items-stretch gap-2">
              <button
                type="button"
                data-active={pressedState.nitro}
                {...bindTouchKey('nitro')}
                className={`touch-pad-btn relative overflow-hidden w-16 h-16 sm:w-20 sm:h-20 cyber-chamfer-sm border font-display text-[11px] sm:text-xs font-extrabold uppercase flex flex-col items-center justify-center gap-0.5 ${
                  pressedState.nitro || hud.isBoosting
                    ? 'bg-cyan-400 text-slate-950 border-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.55)]'
                    : hud.nitro > 10
                    ? 'bg-cyan-950/90 text-cyan-200 border-cyan-400/60'
                    : 'bg-slate-950/80 text-slate-500 border-white/15'
                }`}
              >
                <Zap className="w-5 h-5" />
                <span>{t.touchNitro}</span>
                <span className="font-mono-tabular text-[9px] leading-none">{hud.nitro}%</span>
              </button>

              <button
                type="button"
                data-active={pressedState.gas}
                {...bindTouchKey('gas')}
                className={`touch-pad-btn w-20 h-16 sm:w-24 sm:h-20 cyber-chamfer-sm border-2 font-display text-xs sm:text-sm font-extrabold uppercase flex flex-col items-center justify-center gap-0.5 ${
                  pressedState.gas
                    ? 'bg-amber-300 text-slate-950 border-white shadow-[0_0_24px_rgba(255,157,0,0.65)]'
                    : 'bg-amber-500 text-slate-950 border-amber-200'
                }`}
              >
                <span className="text-xl leading-none">▲</span>
                <span>{t.touchGas}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
      <div className="flex items-end justify-between gap-4">
        <div className="text-xs font-mono-tabular text-slate-300/90 bg-slate-950/85 border border-amber-500/25 cyber-chamfer-sm px-3.5 py-1.5">
          {t.controlsBar}
        </div>

        {/* Bottom-Right Arc Tachometer + Combat Rig Telemetry */}
        <div className="cyber-panel px-4 py-3 min-w-[285px]">
          <div className="flex items-center justify-between gap-3 mb-2">
            {/* SVG Arc Tachometer & Speedometer */}
            <div className="relative w-28 h-24 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 120 105" className="w-full h-full overflow-visible">
                <g transform="translate(60,60) rotate(145)">
                  <circle
                    r={arcRadius}
                    fill="none"
                    stroke="rgba(30, 41, 59, 0.9)"
                    strokeWidth="8"
                    strokeDasharray={`${totalSweepLen} ${arcCirc}`}
                    strokeLinecap="butt"
                  />
                  <circle
                    r={arcRadius}
                    fill="none"
                    stroke={
                      hud.isBoosting || hud.isMiniTurbo
                        ? '#00f0ff'
                        : rpmClamped > 0.82
                        ? '#ff2a4b'
                        : '#ff9d00'
                    }
                    strokeWidth="8"
                    strokeDasharray={`${activeSweepLen} ${arcCirc}`}
                    strokeLinecap="butt"
                    style={{ transition: 'stroke-dasharray 75ms linear' }}
                  />
                </g>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
                <span className="font-mono-tabular text-2xl font-extrabold text-white leading-none">
                  {hud.speedKmh}
                </span>
                <span className="text-[9px] font-mono-tabular text-slate-400 mt-0.5">KM/H</span>
              </div>
            </div>

            <div className="flex-1 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono-tabular">
                <span className="text-slate-400">{t.gear}</span>
                <span className="text-amber-300 font-extrabold text-sm">G{hud.gear}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono-tabular">
                <span className="text-slate-400">{t.ko}</span>
                <span className="text-orange-300 font-extrabold text-sm">{hud.takedowns}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                <span className="text-slate-400">{t.hull}</span>
                <span className={`font-bold ${hpPct < 35 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {hud.hp} HP
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 mb-1.5">
            <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <div className="flex-1 h-2 bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${hpPct < 35 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[11px] text-slate-300 w-9 text-right">
              {hpPct}%
            </span>
          </div>

          <div className="flex items-center gap-2 mb-1.5">
            <Zap
              className={`w-3.5 h-3.5 shrink-0 ${hud.isBoosting ? 'text-amber-300' : 'text-cyan-400'}`}
            />
            <div className="flex-1 h-2 bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.isBoosting ? 'bg-amber-400' : 'bg-cyan-400'
                }`}
                style={{ width: `${hud.nitro}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[11px] text-slate-300 w-9 text-right">
              {hud.nitro}%
            </span>
          </div>

          <div className="flex items-center gap-2 mb-1.5">
            <ArrowUpCircle
              className={`w-3.5 h-3.5 shrink-0 ${
                hud.jumpCharge >= 100 ? 'text-amber-400' : 'text-slate-500'
              }`}
            />
            <div className="flex-1 h-1.5 bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-100"
                style={{ width: `${hud.jumpCharge}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[10px] text-amber-300 w-9 text-right">
              [C]
            </span>
          </div>

          {/* EMP Electro-Wave Charge */}
          <div className="flex items-center gap-2 mb-1.5 pointer-events-auto">
            <Radio
              className={`w-3.5 h-3.5 shrink-0 ${
                hud.empCharge >= 100 ? 'text-cyan-400' : 'text-slate-500'
              }`}
            />
            <div className="flex-1 h-1.5 bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.empCharge >= 100 ? 'bg-cyan-400' : 'bg-cyan-700'
                }`}
                style={{ width: `${hud.empCharge}%` }}
              />
            </div>
            <button
              type="button"
              onClick={onEmp}
              disabled={hud.empCharge < 100}
              className={`font-mono-tabular text-[10px] w-9 text-right cursor-pointer ${
                hud.empCharge >= 100 ? 'text-cyan-300 font-bold hover:text-white' : 'text-slate-500'
              }`}
            >
              [F]
            </button>
          </div>

          {/* Drift Mini-Turbo Charge */}
          {(hud.isDrifting || hud.driftCharge > 0 || hud.isMiniTurbo) && (
            <div className="flex items-center gap-2 mb-2">
              <Gauge
                className={`w-3.5 h-3.5 shrink-0 ${
                  hud.isMiniTurbo
                    ? 'text-orange-400'
                    : hud.driftCharge >= 85
                    ? 'text-rose-400'
                    : 'text-cyan-400'
                }`}
              />
              <div className="flex-1 h-1.5 bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    hud.isMiniTurbo
                      ? 'bg-orange-400'
                      : hud.driftCharge >= 85
                      ? 'bg-rose-500'
                      : 'bg-cyan-400'
                  }`}
                  style={{ width: `${hud.isMiniTurbo ? 100 : hud.driftCharge}%` }}
                />
              </div>
              <span className="font-mono-tabular text-[10px] font-bold text-orange-300 w-9 text-right">
                {hud.isMiniTurbo ? t.turbo : `${hud.driftCharge}%`}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular pt-2 border-t border-white/10">
            <span className="flex items-center gap-1 text-orange-300 font-semibold truncate">
              <Rocket className="w-3.5 h-3.5 shrink-0" />
              [E] {hud.rockets}/{hud.maxRockets}
            </span>
            <span className="flex items-center gap-1 text-rose-300 font-semibold truncate">
              <Flame className="w-3.5 h-3.5 shrink-0" />
              [Q] {hud.mines}/{hud.maxMines}
            </span>
          </div>

          {/* Gunship Strike Charge / Call Button */}
          <div className="mt-2 pt-2 border-t border-white/10 pointer-events-auto">
            {hud.chopperActive === 'police' ? (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 cyber-chamfer-sm bg-slate-950 border border-blue-500/80 text-[11px] font-bold text-blue-200">
                <span className="flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 text-rose-400 animate-pulse" />
                  {t.policeChopper}
                </span>
                <span className="font-mono-tabular text-blue-300">{t.evade}</span>
              </div>
            ) : hud.chopperActive === 'hostile' ? (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 cyber-chamfer-sm bg-rose-950 border border-rose-500/70 text-[11px] font-bold text-rose-200">
                <span className="flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 text-rose-400" />
                  {t.bountyChopper}
                </span>
                <span className="font-mono-tabular text-rose-300">{t.evade}</span>
              </div>
            ) : hud.chopperActive === 'allied' ? (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 cyber-chamfer-sm bg-cyan-950 border border-cyan-400/60 text-[11px] font-bold text-cyan-200">
                <span className="flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
                  {t.gunshipHunting}
                </span>
                <span className="font-mono-tabular text-cyan-300">{t.active}</span>
              </div>
            ) : hud.chopperReady ? (
              <button
                type="button"
                onClick={onChopper}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 cyber-btn-slant bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-display font-extrabold uppercase tracking-wide transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5" />
                  {t.callGunship}
                </span>
                <span className="font-mono-tabular">[R]</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <Crosshair className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <div className="flex-1 h-1.5 bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-150"
                    style={{ width: `${Math.min(100, hud.strikePoints)}%` }}
                  />
                </div>
                <span className="font-mono-tabular text-[10px] text-slate-300 w-9 text-right">
                  {hud.strikePoints}%
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
      )}
      </div>
    </div>
  );
};
