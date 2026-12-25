import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  onRearMirrorCanvas?: (canvas: HTMLCanvasElement | null) => void;
}

type TouchControlKey = 'left' | 'right' | 'gas' | 'brake' | 'drift' | 'nitro';

interface ParsedKeycap {
  key: string;
  label: string;
}

function parseControlsBar(controlsBar: string): ParsedKeycap[] {
  return controlsBar
    .split(/\s*·\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const spaceIdx = part.indexOf(' ');
      if (spaceIdx === -1) return { key: part, label: '' };
      return {
        key: part.slice(0, spaceIdx),
        label: part.slice(spaceIdx + 1),
      };
    });
}

function describeArc(cx: number, cy: number, r: number, startAngleDeg: number, endAngleDeg: number): string {
  const startRad = ((startAngleDeg - 90) * Math.PI) / 180;
  const endRad = ((endAngleDeg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  const largeArc = Math.abs(endAngleDeg - startAngleDeg) > 180 ? 1 : 0;
  const sweep = endAngleDeg >= startAngleDeg ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} ${sweep} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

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
  onRearMirrorCanvas,
}) => {
  const t = getLocale(language).hud;
  const contractInfo = getContractInfo(selectedContract, language);
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const nitroPct = Math.max(0, Math.min(100, Math.round(hud.nitro)));
  const isHighSpeed = hud.speedKmh > 180;

  const keycaps = useMemo(() => parseControlsBar(t.controlsBar), [t.controlsBar]);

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

  // Curved multi-ring SVG radial gauge geometry (center 74,74 in 148x148 viewBox)
  const rpmClamped = Math.max(0, Math.min(1, hud.rpmRatio || Math.min(1, hud.speedKmh / 260)));
  const gaugeCx = 74;
  const gaugeCy = 74;

  // Sweep from 215° (bottom-left) clockwise through top to 475° (= 115°, bottom-right)
  const rpmStartDeg = 225;
  const rpmEndDeg = 465;
  const rpmSpanDeg = rpmEndDeg - rpmStartDeg;
  const rpmActiveEndDeg = rpmStartDeg + rpmSpanDeg * rpmClamped;

  // Outer upper-left segmented Nitro arc (254° -> 334°)
  const nitroArcStart = 254;
  const nitroArcSpan = 80;
  const nitroSegments = 8;

  // Outer lower-left segmented Hull/HP arc (182° -> 244°)
  const hullArcStart = 244;
  const hullArcSpan = 62;
  const hpArcSegments = 6;

  const rpmTicks = useMemo(() => {
    const list: Array<{
      index: number;
      major: boolean;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      lx: number;
      ly: number;
      pct: number;
    }> = [];
    const total = 24;
    for (let i = 0; i <= total; i++) {
      const pct = i / total;
      const deg = rpmStartDeg + rpmSpanDeg * pct;
      const rad = ((deg - 90) * Math.PI) / 180;
      const major = i % 3 === 0;
      const rIn = major ? 44 : 47;
      const rOut = 52;
      const rLbl = 37;
      list.push({
        index: i,
        major,
        x1: gaugeCx + rIn * Math.cos(rad),
        y1: gaugeCy + rIn * Math.sin(rad),
        x2: gaugeCx + rOut * Math.cos(rad),
        y2: gaugeCy + rOut * Math.sin(rad),
        lx: gaugeCx + rLbl * Math.cos(rad),
        ly: gaugeCy + rLbl * Math.sin(rad),
        pct,
      });
    }
    return list;
  }, [rpmStartDeg, rpmSpanDeg]);

  // Radar outer compass ticks
  const radarTicks = useMemo(() => {
    const out: Array<{ x1: number; y1: number; x2: number; y2: number; major: boolean }> = [];
    for (let i = 0; i < 36; i++) {
      const deg = i * 10;
      const rad = ((deg - 90) * Math.PI) / 180;
      const major = deg % 45 === 0;
      const rIn = major ? 44.2 : 46.8;
      const rOut = 49.4;
      out.push({
        x1: 50 + rIn * Math.cos(rad),
        y1: 50 + rIn * Math.sin(rad),
        x2: 50 + rOut * Math.cos(rad),
        y2: 50 + rOut * Math.sin(rad),
        major,
      });
    }
    return out;
  }, []);

  // Zoomed heading-up partial-track minimap transform (centered on player!)
  const playerDot = hud.minimapDots.find((d) => d.isPlayer);
  const px = playerDot?.x ?? 50;
  const py = playerDot?.y ?? 50;
  const headingRad = hud.playerHeadingRad ?? 0;
  // Engine forward is (sin(h), cos(h)). In SVG (+x right, +y down), clockwise angle from UP (0, -1) is atan2(sin(h), -cos(h)).
  const forwardAngleDeg = (Math.atan2(Math.sin(headingRad), -Math.cos(headingRad)) * 180) / Math.PI;
  const radarRotateDeg = -forwardAngleDeg;
  const radarZoom = 2.75;
  const radarMapTransform = `translate(50 54) rotate(${radarRotateDeg.toFixed(1)}) scale(${radarZoom}) translate(${(-px).toFixed(2)} ${(-py).toFixed(2)})`;

  // Cardinal compass labels positioned accurately relative to heading-up radar
  const compassLabels = useMemo(() => {
    const items: Array<{ label: string; worldAngleDeg: number }> = [
      { label: 'N', worldAngleDeg: 0 },
      { label: 'E', worldAngleDeg: 90 },
      { label: 'S', worldAngleDeg: 180 },
      { label: 'W', worldAngleDeg: 270 },
    ];
    return items.map((it) => {
      const deg = it.worldAngleDeg + radarRotateDeg;
      const rad = ((deg - 90) * Math.PI) / 180;
      const r = 42.5;
      return {
        label: it.label,
        x: 50 + r * Math.cos(rad),
        y: 50 + r * Math.sin(rad) + 1.9,
      };
    });
  }, [radarRotateDeg]);

  const rpmStrokeColor =
    hud.isBoosting || hud.isMiniTurbo
      ? '#00f0ff'
      : rpmClamped > 0.82
      ? '#ff2a55'
      : rpmClamped > 0.56
      ? '#ffaa00'
      : '#00f0ff';

  const calloutColors = {
    gold: 'text-amber-200 border-amber-400/80 bg-slate-950/78',
    cyan: 'text-cyan-200 border-cyan-400/80 bg-slate-950/78',
    red: 'text-rose-200 border-rose-500/85 bg-rose-950/80',
    emerald: 'text-emerald-200 border-emerald-400/80 bg-slate-950/78',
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

  const hasUrgentCenterBanner = Boolean(
    hud.wrongWay || hud.bombAlert || hud.threatAlert || hud.trafficAlert
  );

  // Determine active top-center visor-brow banner content cleanly
  const renderVisorBrowBanner = (
    text: string,
    tone: 'amber' | 'red',
    icon: React.ReactNode,
  ) => {
    const isRed = tone === 'red';
    return (
      <div
        className={`relative flex items-stretch hud-trapezoid-banner border-b-2 ${
          isRed
            ? 'border-rose-500 bg-rose-950/72 shadow-[0_6px_28px_rgba(255,42,85,0.34)]'
            : 'border-amber-400 bg-slate-950/74 shadow-[0_6px_28px_rgba(255,170,0,0.28)]'
        }`}
      >
        {/* Top glowing hairline */}
        <span
          className={`absolute top-0 left-0 right-0 h-[1px] ${
            isRed ? 'bg-rose-400/75' : 'bg-amber-300/75'
          }`}
        />
        {/* Integrated left hazard wing */}
        <div
          className={`hidden sm:block w-14 lg:w-20 shrink-0 hud-hazard-wing ${
            isRed ? 'hud-hazard-wing-red' : ''
          }`}
        />
        {/* Alert text core */}
        <div
          className={`flex items-center justify-center gap-2 px-4 sm:px-5 lg:px-7 py-1.5 lg:py-2 ${
            isRed ? 'text-rose-100' : 'text-amber-100'
          }`}
        >
          {icon}
          <span className="font-display text-[11px] sm:text-xs lg:text-[13px] font-bold tracking-[0.09em] uppercase whitespace-nowrap">
            {text}
          </span>
        </div>
        {/* Integrated right hazard wing */}
        <div
          className={`hidden sm:block w-14 lg:w-20 shrink-0 hud-hazard-wing ${
            isRed ? 'hud-hazard-wing-red' : ''
          }`}
        />
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none overflow-hidden">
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

      {/* Standard Gameplay HUD Wrapper */}
      <div
        className={`fixed inset-0 flex flex-col justify-between safe-inset-hud md:px-3 md:pt-2 md:pb-2.5 lg:px-4 lg:pt-2.5 lg:pb-3 transition-all duration-200 ${
          isCinematic ? 'opacity-0 invisible' : 'opacity-100 visible'
        }`}
      >
        {/* Panoramic Curved Helmet Visor Arc Frame & Edge Vignette */}
        <div className="fixed inset-0 pointer-events-none hud-visor-vignette" />
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          className="hidden lg:block fixed inset-0 w-full h-full pointer-events-none opacity-75"
        >
          <path
            d="M 0 10 Q 720 62 1440 10"
            fill="none"
            stroke="rgba(0, 240, 255, 0.28)"
            strokeWidth="1.2"
          />
          <path
            d="M 220 26 Q 720 64 1220 26"
            fill="none"
            stroke="rgba(255, 180, 0, 0.2)"
            strokeWidth="0.9"
          />
          <path
            d="M 0 886 Q 720 834 1440 886"
            fill="none"
            stroke="rgba(0, 240, 255, 0.22)"
            strokeWidth="1.1"
          />
          <path
            d="M 108 0 Q -28 450 108 900"
            fill="none"
            stroke="rgba(0, 240, 255, 0.16)"
            strokeWidth="1"
          />
          <path
            d="M 1332 0 Q 1468 450 1332 900"
            fill="none"
            stroke="rgba(0, 240, 255, 0.16)"
            strokeWidth="1"
          />
        </svg>

        {/* Top Row */}
        <div className="relative z-10 flex items-start justify-between gap-2 sm:gap-4">
          {/* Top-Left: Concave Inward-Tapering Modular Stacked Slats (exact 1:1 Screenshot 3 design) */}
          <div className="hud-corner-tl flex flex-col gap-[4px] min-w-[144px] sm:min-w-[196px] lg:w-[270px] shrink-0">
            {/* Top micro-accent tech line */}
            <div className="hidden lg:flex items-center gap-1.5 pl-0.5 mb-[1px]">
              <span className="w-8 h-[2px] bg-cyan-400/90" />
              <span className="w-3 h-[2px] bg-cyan-400/50" />
              <span className="w-1.5 h-[2px] bg-amber-400/80" />
            </div>

            {/* Slat 1: Place & Lap Header */}
            <div className="hud-visor-panel hud-header-clip px-2.5 py-1.5 sm:px-3 lg:px-3.5 lg:py-2 flex items-baseline justify-between gap-2">
              <div className="font-display text-xl sm:text-2xl lg:text-[36px] font-bold text-amber-400 hud-glow-amber leading-none tabular-nums tracking-tight">
                {formatOrdinalPlace(hud.place, language)}
                <span className="text-[11px] sm:text-sm lg:text-base text-slate-300/85 font-semibold ml-1">
                  /{hud.totalRacers}
                </span>
              </div>
              <div className="font-mono-tabular text-xs sm:text-sm font-bold text-cyan-200 hud-glow-cyan whitespace-nowrap tracking-wider">
                {t.lap} {hud.lap}/{hud.totalLaps}
              </div>
            </div>

            {/* Slat 2: Sector Name & Cash Ribbon */}
            <div className="hud-slat px-2.5 py-1 lg:px-3 lg:py-[5px] flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-display font-bold uppercase tracking-wider text-slate-100 truncate max-w-[92px] sm:max-w-[128px] lg:max-w-[138px]">
                  {hud.planetName}
                </span>
                {hud.isBossDuel && (
                  <span className="px-1 py-0 bg-rose-600/95 text-[8px] font-mono-tabular font-extrabold text-white shrink-0">
                    BOSS 1v1
                  </span>
                )}
              </div>
              <span className="font-mono-tabular text-cyan-200 font-bold text-[11px] sm:text-xs shrink-0 tabular-nums hud-glow-cyan">
                ${hud.cash.toLocaleString()}
              </span>
            </div>

            {/* Narrow portrait phone speed / gear / HP / nitro mini readout */}
            {showTouchControls && (
              <div className="sm:hidden hud-slat px-2.5 py-1.5 space-y-1">
                <div className="flex items-baseline justify-between font-mono-tabular text-[10px]">
                  <span className="text-white font-extrabold text-xs leading-none">
                    {hud.speedKmh}{' '}
                    <span className="text-[8px] text-cyan-300/80 font-semibold">KM/H</span>
                  </span>
                  <span className="text-amber-300 font-bold">{hud.gear === -1 ? 'R' : `G${hud.gear}`}</span>
                  <span className={hpPct < 35 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                    {hpPct}%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <div className="h-1 bg-slate-950/90 overflow-hidden">
                    <div
                      className={`h-full ${hpPct < 35 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                  <div className="h-1 bg-slate-950/90 overflow-hidden">
                    <div
                      className={`h-full ${hud.isBoosting ? 'bg-amber-400' : 'bg-cyan-400'}`}
                      style={{ width: `${nitroPct}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Slats 3..N: Individual Leaderboard Rows (each its own chamfered translucent strip with gaps!) */}
            <div className="hidden lg:flex flex-col gap-[3px] mt-[2px]">
              {hud.standings.map((st) => {
                const stHpPct = Math.round((st.hp / Math.max(1, st.maxHp)) * 100);
                return (
                  <div
                    key={st.name}
                    className={`hud-slat flex items-center justify-between gap-2 px-2.5 py-[3.5px] text-[11px] pr-3.5 ${
                      st.isPlayer
                        ? 'hud-slat-player'
                        : st.isNemesis
                        ? 'hud-slat-nemesis'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`truncate font-mono-tabular ${
                          st.isPlayer
                            ? 'font-bold text-amber-300'
                            : st.isNemesis
                            ? 'font-bold text-rose-200'
                            : 'text-slate-100'
                        }`}
                      >
                        {st.place}. {st.name}
                      </span>
                      {st.isNemesis && (
                        <span className="px-1 py-0 bg-rose-600/95 text-[8px] font-extrabold text-white tracking-wider shrink-0">
                          {t.nemesis}
                        </span>
                      )}
                    </div>
                    <div className="w-16 h-[4px] bg-slate-950/75 overflow-hidden shrink-0">
                      <div
                        className={`h-full transition-all duration-150 ${
                          st.respawning
                            ? 'bg-slate-600'
                            : st.isPlayer
                            ? 'bg-gradient-to-r from-amber-500 to-amber-300 shadow-[0_0_8px_rgba(255,175,0,0.85)]'
                            : st.isNemesis
                            ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                            : 'bg-gradient-to-r from-cyan-500/85 to-rose-400'
                        }`}
                        style={{ width: `${stHpPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Slat: Contract / Bounty Hunter */}
            {selectedContract !== 'none' && (
              <div className="hud-slat mt-[2px] px-2.5 py-[4.5px] pr-3.5 flex items-center justify-between gap-2 text-[10px] font-mono-tabular tracking-wider">
                <span className="text-slate-200 font-bold uppercase truncate">
                  {contractInfo.name}
                </span>
                {selectedContract === 'takedowns_2' && (
                  <span
                    className={
                      hud.takedowns >= 2 ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'
                    }
                  >
                    {hud.takedowns}/2 K.O.
                  </span>
                )}
                {selectedContract === 'no_wrecks' && (
                  <span
                    className={
                      hud.playerWrecks === 0 ? 'text-emerald-300 font-bold' : 'text-rose-400 font-bold'
                    }
                  >
                    {hud.playerWrecks === 0 ? t.hullIntact : `${hud.playerWrecks} ${t.wreck}`}
                  </span>
                )}
                {selectedContract === 'podium_1' && (
                  <span
                    className={
                      hud.place === 1 ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'
                    }
                  >
                    {t.pos} #{hud.place}/1
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Top-Center: Wide Shallow Visor-Brow Trapezoid Banner (exact 1:1 Screenshot 3 design) */}
          <div className="hud-brow-center flex flex-col items-center gap-1.5 -mt-0.5 max-w-[46vw] sm:max-w-[54vw]">
            {hud.photoFinish && (
              <div className="px-7 py-2 hud-trapezoid-banner bg-amber-400 text-slate-950 font-display text-xl md:text-2xl font-bold uppercase tracking-widest shadow-[0_0_28px_rgba(255,170,0,0.6)] border-b-2 border-amber-100">
                {t.photoFinish}
              </div>
            )}

            {hud.countdown > 0 && (
              <div className="px-10 py-2.5 hud-visor-panel hud-trapezoid-banner-sm">
                <div className="font-display text-5xl font-bold text-amber-400 hud-glow-amber tabular-nums leading-none">
                  {hud.countdown}
                </div>
              </div>
            )}

            {hud.wrongWay &&
              renderVisorBrowBanner(
                `${t.wrongWay}${
                  typeof hud.wrongWayResetSec === 'number'
                    ? ` · ${Math.max(1, Math.ceil(hud.wrongWayResetSec))}s`
                    : ''
                }`,
                'red',
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 animate-pulse" />,
              )}

            {hud.bombAlert &&
              renderVisorBrowBanner(
                `${t.clusterBomb} · ${hud.bombAlert.timer.toFixed(1)}s (${hud.bombAlert.dist}m)`,
                'red',
                <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-rose-400">
                  <g transform={`rotate(${hud.bombAlert.angleDeg} 12 12)`}>
                    <polygon points="12,2 20,20 12,16 4,20" fill="currentColor" />
                  </g>
                </svg>,
              )}

            {hud.threatAlert &&
              renderVisorBrowBanner(
                hud.threatAlert.kind === 'siege_missile'
                  ? `${t.threatSiegeMissile}${hud.threatAlert.dist > 0 ? ` · ${hud.threatAlert.dist}m` : ''}`
                  : hud.threatAlert.kind === 'cluster_barrage'
                  ? `${t.threatClusterBarrage}${hud.threatAlert.dist > 0 ? ` · ${hud.threatAlert.dist}m` : ''}`
                  : hud.threatAlert.kind === 'artillery'
                  ? t.threatArtillery
                  : hud.threatAlert.kind === 'drone'
                  ? `${t.threatDrone}${hud.threatAlert.dist > 0 ? ` · ${hud.threatAlert.dist}m` : ''}`
                  : `${t.threatRoadblock} · ${hud.threatAlert.dist}m · ${
                      hud.threatAlert.laneHint === 'left' ? t.keepLeft : t.keepRight
                    }`,
                hud.threatAlert.kind === 'roadblock' ? 'amber' : 'red',
                <AlertTriangle
                  className={`w-4 h-4 shrink-0 ${
                    hud.threatAlert.kind === 'roadblock' ? 'text-amber-300' : 'text-rose-400'
                  }`}
                />,
              )}

            {hud.trafficAlert &&
              renderVisorBrowBanner(
                hud.trafficAlert.kind === 'police_pursuit'
                  ? `${t.trafficPolicePursuit}${
                      hud.trafficAlert.activeCops && hud.trafficAlert.activeCops > 1
                        ? ` ×${hud.trafficAlert.activeCops}`
                        : ''
                    } · ${hud.trafficAlert.dist}m`
                  : `${t.cautionObstacle} · ${
                      hud.trafficAlert.kind === 'reversing_truck'
                        ? t.trafficTruck
                        : t.trafficExcavator
                    } · ${hud.trafficAlert.dist}m · ${
                      hud.trafficAlert.laneHint === 'left' ? t.keepLeft : t.keepRight
                    }`,
                hud.trafficAlert.kind === 'police_pursuit' ? 'red' : 'amber',
                hud.trafficAlert.kind === 'police_pursuit' ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                  </div>
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />
                ),
              )}

            {hud.policeBoxIn &&
              (hud.policeBoxIn.state === 'forming' ||
                hud.policeBoxIn.state === 'clamp' ||
                hud.policeBoxIn.blackoutActive ||
                (hud.policeBoxIn.evadePct ?? 0) > 0) && (
                <>
                  {/* 3 sleek red screen-edge tactical vectors for the Trident box-in formation */}
                  {(hud.policeBoxIn.state === 'forming' || hud.policeBoxIn.state === 'clamp') && (
                    <>
                      {hud.policeBoxIn.hasAnchor && (
                        <div
                          className={`fixed top-0 left-1/2 -translate-x-1/2 w-[38vw] h-[3px] pointer-events-none z-30 ${
                            hud.policeBoxIn.boxPhase >= 2
                              ? 'bg-gradient-to-r from-transparent via-rose-500 to-transparent animate-pulse'
                              : 'bg-gradient-to-r from-transparent via-rose-500/70 to-transparent'
                          }`}
                        />
                      )}
                      {hud.policeBoxIn.hasLeft && (
                        <div
                          className={`fixed left-0 top-1/2 -translate-y-1/2 h-[42vh] w-[4px] pointer-events-none z-30 ${
                            hud.policeBoxIn.boxPhase >= 2
                              ? 'bg-gradient-to-b from-transparent via-rose-500 to-transparent animate-pulse'
                              : 'bg-gradient-to-b from-transparent via-rose-500/70 to-transparent'
                          }`}
                        />
                      )}
                      {hud.policeBoxIn.hasRight && (
                        <div
                          className={`fixed right-0 top-1/2 -translate-y-1/2 h-[42vh] w-[4px] pointer-events-none z-30 ${
                            hud.policeBoxIn.boxPhase >= 2
                              ? 'bg-gradient-to-b from-transparent via-sky-400 to-transparent animate-pulse'
                              : 'bg-gradient-to-b from-transparent via-rose-500/70 to-transparent'
                          }`}
                        />
                      )}
                    </>
                  )}

                  {/* Compact chamfered Box-In / Evade / Blackout tactical bar */}
                  <div
                    className={`w-[260px] sm:w-[310px] px-3 py-1.5 hud-visor-panel hud-trapezoid-banner-sm border-b-2 bg-slate-950/78 ${
                      hud.policeBoxIn.blackoutActive
                        ? 'border-rose-500 animate-pulse'
                        : (hud.policeBoxIn.evadePct ?? 0) > 0 && hud.policeBoxIn.boxPhase === 0
                        ? 'border-emerald-400/90'
                        : 'border-rose-500/85'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-display font-bold uppercase tracking-[0.14em] mb-1">
                      <span
                        className={
                          hud.policeBoxIn.blackoutActive
                            ? 'text-rose-400'
                            : (hud.policeBoxIn.evadePct ?? 0) > 0 && hud.policeBoxIn.boxPhase === 0
                            ? 'text-emerald-300'
                            : hud.policeBoxIn.boxPhase === 3
                            ? 'text-rose-400 animate-pulse'
                            : hud.policeBoxIn.boxPhase >= 1
                            ? 'text-amber-300'
                            : 'text-cyan-300'
                        }
                      >
                        {hud.policeBoxIn.blackoutActive
                          ? language === 'uk'
                            ? 'ЗНЕСТРУМЛЕННЯ EMP'
                            : 'EMP BLACKOUT'
                          : (hud.policeBoxIn.evadePct ?? 0) > 0 && hud.policeBoxIn.boxPhase === 0
                          ? language === 'uk'
                            ? 'ВІДРИВ ВІД ПОГОНІ'
                            : 'EVADING PURSUIT'
                          : hud.policeBoxIn.boxPhase === 3
                          ? language === 'uk'
                            ? 'ЗАТРИМАННЯ EMP'
                            : 'EMP ARREST DRAIN'
                          : hud.policeBoxIn.boxPhase === 2
                          ? language === 'uk'
                            ? 'СИЛОВИЙ ЗАТИСК'
                            : 'TETHER SYNC LOCK'
                          : hud.policeBoxIn.boxPhase === 1
                          ? language === 'uk'
                            ? 'ОТОЧЕННЯ · ТРИЗУБ'
                            : 'TRIDENT LOCK-ON'
                          : language === 'uk'
                          ? 'ФОРМУВАННЯ ЗАТИСКУ'
                          : 'FORMING BOX-IN'}
                      </span>
                      <div className="flex items-center gap-1 font-mono-tabular">
                        <span
                          className={`w-1.5 h-1.5 rotate-45 ${
                            hud.policeBoxIn.hasLeft ? 'bg-rose-400' : 'bg-slate-600/60'
                          }`}
                        />
                        <span
                          className={`w-2 h-2 rotate-45 ${
                            hud.policeBoxIn.hasAnchor ? 'bg-rose-500' : 'bg-slate-600/60'
                          }`}
                        />
                        <span
                          className={`w-1.5 h-1.5 rotate-45 ${
                            hud.policeBoxIn.hasRight ? 'bg-sky-400' : 'bg-slate-600/60'
                          }`}
                        />
                        {hud.policeBoxIn.boxPhase === 3 && (
                          <span className="ml-1 text-rose-300">{hud.policeBoxIn.arrestPct}%</span>
                        )}
                        {(hud.policeBoxIn.evadePct ?? 0) > 0 &&
                          hud.policeBoxIn.boxPhase === 0 &&
                          !hud.policeBoxIn.blackoutActive && (
                            <span className="ml-1 text-emerald-300">{hud.policeBoxIn.evadePct}%</span>
                          )}
                      </div>
                    </div>
                    <div className="h-1.5 w-full bg-slate-900/90 overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-75 ${
                          hud.policeBoxIn.blackoutActive
                            ? 'bg-rose-500'
                            : (hud.policeBoxIn.evadePct ?? 0) > 0 && hud.policeBoxIn.boxPhase === 0
                            ? 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                            : hud.policeBoxIn.boxPhase === 3
                            ? 'bg-gradient-to-r from-amber-400 via-rose-500 to-rose-400'
                            : hud.policeBoxIn.boxPhase === 2
                            ? 'bg-gradient-to-r from-cyan-400 to-rose-500'
                            : 'bg-gradient-to-r from-cyan-400/70 to-amber-300'
                        }`}
                        style={{
                          width: `${
                            hud.policeBoxIn.blackoutActive
                              ? 100
                              : (hud.policeBoxIn.evadePct ?? 0) > 0 && hud.policeBoxIn.boxPhase === 0
                              ? hud.policeBoxIn.evadePct
                              : hud.policeBoxIn.boxPhase === 3
                              ? hud.policeBoxIn.arrestPct
                              : hud.policeBoxIn.boxPhase === 2
                              ? 52
                              : hud.policeBoxIn.boxPhase === 1
                              ? 26
                              : 12
                          }%`,
                        }}
                      />
                    </div>
                    {(hud.policeBoxIn.overheatPct > 12 || hud.policeBoxIn.rearTireWearPct > 12) && (
                      <div className="mt-1 flex items-center justify-between text-[9px] font-mono-tabular uppercase tracking-wider">
                        <span
                          className={
                            hud.policeBoxIn.overheatPct > 55 ? 'text-amber-300' : 'text-slate-400'
                          }
                        >
                          {language === 'uk' ? 'ПЕРЕГРІВ' : 'HEAT'} {hud.policeBoxIn.overheatPct}%
                        </span>
                        <span
                          className={
                            hud.policeBoxIn.rearTireWearPct > 55 ? 'text-sky-300' : 'text-slate-400'
                          }
                        >
                          {language === 'uk' ? 'ЗЧЕПЛЕННЯ' : 'REAR GRIP'}{' '}
                          {Math.max(0, 100 - hud.policeBoxIn.rearTireWearPct)}%
                        </span>
                      </div>
                    )}
                  </div>
                </>
              )}

            {/* Passive slim visor-brow bracket when no active warning */}
            {!hasUrgentCenterBanner && !hud.callout && hud.countdown === 0 && !hud.photoFinish && (
              <div className="hidden lg:flex items-center gap-2 opacity-50 mt-2">
                <span className="w-24 h-[1px] bg-gradient-to-r from-transparent to-cyan-400" />
                <span className="w-1.5 h-1.5 rotate-45 border border-cyan-400/90" />
                <span className="w-24 h-[1px] bg-gradient-to-l from-transparent to-cyan-400" />
              </div>
            )}

            {hud.callout && (
              <div
                className={`px-7 py-1.5 hud-trapezoid-banner-sm border-b-2 text-center animate-submodal-in ${calloutColors[hud.callout.tone]}`}
              >
                <div className="font-display text-sm sm:text-base lg:text-lg font-bold uppercase tracking-wider leading-tight">
                  {hud.callout.text}
                </div>
                {hud.callout.subtext && (
                  <div className="text-[10px] sm:text-[11px] font-mono-tabular text-slate-200/95 mt-0.5">
                    {hud.callout.subtext}
                  </div>
                )}
              </div>
            )}

            {/* Original Tactical Rear Optical Feed (Hood Camera Only) */}
            {hud.cameraMode === 'hood' &&
              !hud.cinematic.active &&
              !hud.photoFinish &&
              hud.countdown <= 0 &&
              (() => {
                const kc = hud.rearKillcam;
                const kcOpen = Boolean(kc?.active);
                const kcApproach = kcOpen && kc?.phase === 'approach';
                const alertActive = kcOpen || Boolean(hud.rearThreatActive);
                return (
                  <div
                    className="mt-1 transition-[filter] duration-200"
                    style={{
                      filter: kcOpen
                        ? kcApproach
                          ? 'drop-shadow(0 0 18px rgba(245,158,11,0.65))'
                          : 'drop-shadow(0 0 20px rgba(244,63,94,0.72))'
                        : hud.rearThreatActive
                        ? 'drop-shadow(0 0 12px rgba(244,63,94,0.58))'
                        : 'drop-shadow(0 6px 14px rgba(0,0,0,0.62))',
                    }}
                  >
                    <div
                      className={`relative hud-visor-panel cyber-chamfer-sm transition-[width,box-shadow] duration-300 ease-out ${
                        kcOpen
                          ? kcApproach
                            ? 'w-[min(640px,90vw)] shadow-[inset_0_0_0_1.5px_rgba(251,191,36,0.95)]'
                            : 'w-[min(640px,90vw)] shadow-[inset_0_0_0_1.5px_rgba(251,113,133,0.98)]'
                          : hud.rearThreatActive
                          ? 'w-[min(340px,78vw)] shadow-[inset_0_0_0_1px_rgba(244,63,94,0.95)]'
                          : 'w-[min(340px,78vw)] shadow-[inset_0_0_0_1px_rgba(0,240,255,0.45)]'
                      }`}
                    >
                      <div
                        className={`flex items-center justify-between px-2.5 py-0.5 border-b transition-colors duration-200 ${
                          kcOpen
                            ? kcApproach
                              ? 'bg-amber-950/80 border-amber-400/75'
                              : 'bg-rose-950/85 border-rose-400/80'
                            : hud.rearThreatActive
                            ? 'bg-rose-950/70 border-rose-400/60'
                            : 'bg-slate-950/60 border-cyan-400/25'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full transition-colors duration-200 ${
                              kcOpen
                                ? kcApproach
                                  ? 'bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.95)] animate-pulse'
                                  : 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.95)] animate-pulse'
                                : hud.rearThreatActive
                                ? 'bg-rose-400 shadow-[0_0_6px_rgba(244,63,94,0.95)] animate-pulse'
                                : 'bg-cyan-300 shadow-[0_0_6px_rgba(0,240,255,0.85)]'
                            }`}
                          />
                          <span
                            className={`font-display text-[9px] font-bold uppercase tracking-[0.2em] transition-colors duration-200 ${
                              kcOpen
                                ? kcApproach
                                  ? 'text-amber-100'
                                  : 'text-rose-100'
                                : hud.rearThreatActive
                                ? 'text-rose-200'
                                : 'text-cyan-200/90'
                            }`}
                          >
                            {kcOpen && kc?.label ? kc.label : 'REAR OPTICS'}
                          </span>
                        </div>
                        <span
                          className={`font-mono-tabular text-[8px] font-bold uppercase tracking-[0.16em] transition-colors duration-200 ${
                            kcOpen
                              ? kcApproach
                                ? 'text-amber-300 animate-pulse'
                                : 'text-rose-300 animate-pulse'
                              : hud.rearThreatActive
                              ? 'text-rose-300 animate-pulse'
                              : 'text-cyan-400/65'
                          }`}
                        >
                          {kcOpen
                            ? kcApproach
                              ? 'LOCK · 0.56×'
                              : 'ZOOM · 0.36×'
                            : hud.rearThreatActive
                            ? 'PROX'
                            : 'LIVE'}
                        </span>
                      </div>
                      <div
                        className={`relative w-full overflow-hidden bg-slate-950/90 transition-[height] duration-300 ease-out ${
                          kcOpen ? 'h-[160px]' : 'h-[84px]'
                        }`}
                      >
                        <canvas
                          ref={onRearMirrorCanvas}
                          width={512}
                          height={128}
                          className="block w-full h-full object-cover"
                          style={{ transform: 'scale(-1, -1)' }}
                        />
                        <div
                          className={`pointer-events-none absolute inset-0 border-t transition-colors duration-200 ${
                            kcOpen
                              ? kcApproach
                                ? 'border-amber-300/45 shadow-[inset_0_0_24px_rgba(245,158,11,0.32)]'
                                : 'border-rose-400/50 shadow-[inset_0_0_26px_rgba(244,63,94,0.38)]'
                              : alertActive
                              ? 'border-rose-400/35 shadow-[inset_0_0_20px_rgba(244,63,94,0.34)]'
                              : 'border-cyan-400/15 shadow-[inset_0_0_14px_rgba(0,240,255,0.12)]'
                          }`}
                        />
                        <div
                          className={`pointer-events-none absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent to-transparent transition-colors duration-200 ${
                            kcApproach
                              ? 'via-amber-300/30'
                              : alertActive
                              ? 'via-rose-400/25'
                              : 'via-cyan-300/15'
                          }`}
                        />
                        <div
                          className={`pointer-events-none absolute inset-y-2 left-1/2 w-px bg-gradient-to-b from-transparent to-transparent transition-colors duration-200 ${
                            kcApproach
                              ? 'via-amber-300/35'
                              : alertActive
                              ? 'via-rose-400/30'
                              : 'via-cyan-300/20'
                          }`}
                        />
                        <div
                          className={`pointer-events-none absolute left-2 top-1.5 w-2.5 h-2.5 border-l border-t transition-colors duration-200 ${
                            kcApproach
                              ? 'border-amber-300/85'
                              : alertActive
                              ? 'border-rose-400/75'
                              : 'border-cyan-300/45'
                          }`}
                        />
                        <div
                          className={`pointer-events-none absolute right-2 top-1.5 w-2.5 h-2.5 border-r border-t transition-colors duration-200 ${
                            kcApproach
                              ? 'border-amber-300/85'
                              : alertActive
                              ? 'border-rose-400/75'
                              : 'border-cyan-300/45'
                          }`}
                        />
                        <div
                          className={`pointer-events-none absolute left-2 bottom-1.5 w-2.5 h-2.5 border-l border-b transition-colors duration-200 ${
                            kcApproach
                              ? 'border-amber-300/85'
                              : alertActive
                              ? 'border-rose-400/75'
                              : 'border-cyan-300/45'
                          }`}
                        />
                        <div
                          className={`pointer-events-none absolute right-2 bottom-1.5 w-2.5 h-2.5 border-r border-b transition-colors duration-200 ${
                            kcApproach
                              ? 'border-amber-300/85'
                              : alertActive
                              ? 'border-rose-400/75'
                              : 'border-cyan-300/45'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}
          </div>

          {/* Top-Right: Concave Control Strip + ZOOMED Partial-Track Circular Holographic Radar */}
          <div className="hud-corner-tr flex flex-col items-end gap-2 sm:gap-2.5 shrink-0">
            <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
              <button
                type="button"
                onClick={onCycleCamera}
                title={t.switchCameraHint}
                className={`flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] lg:min-w-0 lg:min-h-0 px-2 sm:px-3 py-1.5 cyber-btn-slant text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  hud.cameraMode === 'cockpit'
                    ? 'bg-cyan-500/28 shadow-[inset_0_0_0_1px_rgba(0,240,255,0.88)] text-cyan-200'
                    : hud.cameraMode === 'hood'
                    ? 'bg-amber-500/28 shadow-[inset_0_0_0_1px_rgba(255,170,0,0.88)] text-amber-200'
                    : 'hud-glass-btn text-slate-100'
                }`}
              >
                <Eye className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-cyan-300 shrink-0" />
                <span className="hidden md:inline font-display font-bold uppercase tracking-wide text-[11px]">
                  {t.cameraModes[hud.cameraMode]}
                </span>
                <kbd className="hidden lg:inline px-1 py-[1px] bg-slate-950/70 border border-cyan-400/35 text-cyan-300 font-mono-tabular text-[9px] font-bold">
                  V
                </kbd>
              </button>

              <button
                type="button"
                onClick={onCycleMusic}
                title={t.switchMusicHint}
                className="flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] lg:min-w-0 lg:min-h-0 px-2 sm:px-3 py-1.5 cyber-btn-slant hud-glass-btn text-xs font-semibold text-slate-100 transition-all cursor-pointer whitespace-nowrap"
              >
                <Music className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-amber-400 shrink-0" />
                <span className="hidden xl:inline max-w-[140px] truncate font-display font-bold tracking-wide text-[11px]">
                  {soundEngine.getTrackName(hud.musicTrackIdx)}
                </span>
                <kbd className="hidden lg:inline px-1 py-[1px] bg-slate-950/70 border border-amber-400/35 text-amber-300 font-mono-tabular text-[9px] font-bold">
                  M
                </kbd>
              </button>

              <button
                type="button"
                onClick={onOpenShop}
                aria-label={t.garage}
                className="flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] lg:min-w-0 lg:min-h-0 px-2 sm:px-3 py-1.5 cyber-btn-slant hud-glass-btn text-[11px] font-display font-bold uppercase tracking-wide text-white transition-all cursor-pointer whitespace-nowrap"
              >
                <Wrench className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-cyan-300 shrink-0" />
                <span className="hidden sm:inline">{t.garage}</span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? t.unmute : t.mute}
                className="flex items-center justify-center min-w-[36px] min-h-[36px] lg:min-w-0 lg:min-h-0 p-1.5 cyber-chamfer-sm hud-glass-btn text-slate-100 transition-all cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-cyan-300" />
                )}
              </button>

              <button
                type="button"
                onClick={onPause}
                aria-label={t.pause}
                className="flex items-center justify-center min-w-[36px] min-h-[36px] lg:min-w-0 lg:min-h-0 p-1.5 cyber-chamfer-sm hud-glass-btn text-slate-100 transition-all cursor-pointer"
              >
                <Pause className="w-4 h-4 text-slate-100" />
              </button>
            </div>

            {/* Frameless Circular Holographic Cyan Radar — ZOOMED Local Partial Track, Heading-Up */}
            <div className="relative w-20 h-20 sm:w-28 sm:h-28 lg:w-44 lg:h-44 rounded-full bg-[radial-gradient(circle_at_center,rgba(0,235,255,0.16)_0%,rgba(5,18,30,0.52)_58%,rgba(3,10,18,0.68)_100%)] shadow-[0_0_24px_rgba(0,240,255,0.22),inset_0_0_18px_rgba(0,240,255,0.26)] border border-cyan-300/55 overflow-hidden">
              {/* Rotating radar sweep cone */}
              <div
                className="hud-radar-sweep absolute inset-0 rounded-full pointer-events-none"
                style={{
                  background:
                    'conic-gradient(from 0deg, rgba(0,240,255,0.22) 0deg, rgba(0,240,255,0.04) 44deg, transparent 74deg, transparent 360deg)',
                }}
              />
              <svg viewBox="0 0 100 100" className="relative z-10 w-full h-full">
                <defs>
                  <clipPath id="hud-radar-clip">
                    <circle cx="50" cy="50" r="45.5" />
                  </clipPath>
                </defs>

                {/* Concentric holographic range rings */}
                <circle cx="50" cy="50" r="48.6" fill="none" stroke="rgba(0,240,255,0.55)" strokeWidth="0.7" />
                <circle cx="50" cy="50" r="35" fill="none" stroke="rgba(0,240,255,0.26)" strokeWidth="0.6" strokeDasharray="2.2 2" />
                <circle cx="50" cy="50" r="21" fill="none" stroke="rgba(0,240,255,0.24)" strokeWidth="0.55" />
                {/* Crosshairs */}
                <line x1="50" y1="6" x2="50" y2="94" stroke="rgba(0,240,255,0.22)" strokeWidth="0.5" />
                <line x1="6" y1="50" x2="94" y2="50" stroke="rgba(0,240,255,0.22)" strokeWidth="0.5" />

                {/* Outer degree compass ticks */}
                {radarTicks.map((tk, i) => (
                  <line
                    key={i}
                    x1={tk.x1}
                    y1={tk.y1}
                    x2={tk.x2}
                    y2={tk.y2}
                    stroke={tk.major ? 'rgba(0,240,255,0.85)' : 'rgba(0,240,255,0.34)'}
                    strokeWidth={tk.major ? '0.95' : '0.5'}
                  />
                ))}

                {/* Clipped, Zoomed, Heading-Up Local Track Portion */}
                <g clipPath="url(#hud-radar-clip)">
                  <g transform={radarMapTransform}>
                    {/* Outer cyan holographic glow */}
                    <path
                      d={hud.minimapPath}
                      fill="none"
                      stroke="#00f0ff"
                      strokeOpacity="0.3"
                      strokeWidth="4.4"
                      strokeLinejoin="round"
                    />
                    {/* Dark inner road bed */}
                    <path
                      d={hud.minimapPath}
                      fill="none"
                      stroke="#071929"
                      strokeWidth="2.8"
                      strokeLinejoin="round"
                    />
                    {/* Crisp glowing cyan centerline/edges */}
                    <path
                      d={hud.minimapPath}
                      fill="none"
                      stroke="#67e8f9"
                      strokeOpacity="0.96"
                      strokeWidth="0.9"
                      strokeLinejoin="round"
                    />
                    {(hud.shortcutMinimapPaths ?? []).map((scPath, idx) => (
                      <path
                        key={`sc-${idx}`}
                        d={scPath}
                        fill="none"
                        stroke="#22d3ee"
                        strokeOpacity="0.9"
                        strokeWidth="0.9"
                        strokeDasharray="1.8 1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                    {/* Rival dots (player rendered as fixed upward arrow at center!) */}
                    {hud.minimapDots
                      .filter((d) => !d.isPlayer)
                      .map((dot, idx) => (
                        <g key={idx}>
                          <circle cx={dot.x} cy={dot.y} r="2.2" fill={dot.color} fillOpacity="0.28" />
                          <circle
                            cx={dot.x}
                            cy={dot.y}
                            r="1.35"
                            fill={dot.color}
                            stroke="#040b14"
                            strokeWidth="0.45"
                          />
                        </g>
                      ))}
                  </g>
                </g>

                {/* Crisp Center Player Heading-Up Arrow (exact Screenshot 3 marker!) */}
                <g transform="translate(50 54)">
                  <polygon
                    points="0,-5.4 3.4,3.4 0,1.6 -3.4,3.4"
                    fill="#f8fafc"
                    stroke="#00f0ff"
                    strokeWidth="0.8"
                    style={{ filter: 'drop-shadow(0 0 4px rgba(0,240,255,0.9))' }}
                  />
                </g>

                {/* Rotating Cardinal Compass Letters (True North!) */}
                {compassLabels.map((c) => (
                  <text
                    key={c.label}
                    x={c.x}
                    y={c.y}
                    textAnchor="middle"
                    fill={c.label === 'N' ? '#fde68a' : '#67e8f9'}
                    fontSize="5.4"
                    fontFamily="JetBrains Mono"
                    fontWeight="700"
                  >
                    {c.label}
                  </text>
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
              className="flex items-center gap-2.5 sm:gap-3 px-5 sm:px-6 py-2 hud-trapezoid-banner-sm bg-rose-950/90 hover:bg-rose-900/95 border-b-2 border-rose-500 shadow-[0_0_26px_rgba(244,63,94,0.58)] cursor-pointer transition-colors"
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
          <div className="relative z-10 flex items-end justify-between gap-2 sm:gap-4 w-full">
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
                      : 'bg-slate-950/72 text-cyan-300 border-cyan-400/50'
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
                      : 'bg-slate-950/72 text-rose-300 border-rose-400/45'
                  }`}
                >
                  {t.touchBrake}
                </button>
              </div>

              <div
                ref={steerPadRef}
                {...steerPadHandlers}
                className="touch-pad-btn flex items-stretch gap-1.5 p-1 bg-slate-950/65 border border-cyan-400/35 cyber-chamfer-sm"
              >
                <div
                  data-active={pressedState.left}
                  className={`touch-pad-btn w-16 h-16 sm:w-20 sm:h-20 cyber-chamfer-sm flex items-center justify-center border text-2xl sm:text-3xl font-bold select-none ${
                    pressedState.left
                      ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.5)]'
                      : 'bg-slate-900/80 text-cyan-100 border-cyan-400/25'
                  }`}
                >
                  ◀
                </div>
                <div
                  data-active={pressedState.right}
                  className={`touch-pad-btn w-16 h-16 sm:w-20 sm:h-20 cyber-chamfer-sm flex items-center justify-center border text-2xl sm:text-3xl font-bold select-none ${
                    pressedState.right
                      ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.5)]'
                      : 'bg-slate-900/80 text-cyan-100 border-cyan-400/25'
                  }`}
                >
                  ▶
                </div>
              </div>
            </div>

            {/* CENTER COMPACT TELEMETRY STRIP (tablets & landscape phones) */}
            <div className="hidden sm:flex flex-col items-center gap-1 px-3 py-2 hud-visor-panel cyber-chamfer-sm pointer-events-none shrink min-w-[116px] max-w-[190px]">
              <div className="flex items-baseline gap-1.5">
                <span className="font-mono-tabular text-2xl font-extrabold text-white leading-none hud-glow-cyan">
                  {hud.speedKmh}
                </span>
                <span className="text-[9px] font-mono-tabular text-cyan-300/80">KM/H</span>
                <span className="font-mono-tabular text-xs font-extrabold text-amber-300 ml-1">
                  {hud.gear === -1 ? 'R' : `G${hud.gear}`}
                </span>
              </div>
              <div className="w-full space-y-1">
                <div className="w-full h-1.5 bg-slate-900/90 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${hpPct < 35 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div className="w-full h-1.5 bg-slate-900/90 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${hud.isBoosting ? 'bg-amber-400' : 'bg-cyan-400'}`}
                    style={{ width: `${nitroPct}%` }}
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
                      : 'bg-slate-950/72 text-slate-400 border-cyan-400/25'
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
                      ? 'bg-sky-400 text-slate-950 border-sky-200'
                      : 'bg-slate-950/72 text-sky-300/70 border-sky-500/35'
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

              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  data-active={pressedState.nitro}
                  {...bindTouchKey('nitro')}
                  className={`touch-pad-btn relative overflow-hidden w-16 h-16 sm:w-20 sm:h-20 cyber-chamfer-sm border font-display text-[11px] sm:text-xs font-extrabold uppercase flex flex-col items-center justify-center gap-0.5 ${
                    pressedState.nitro || hud.isBoosting
                      ? 'bg-cyan-400 text-slate-950 border-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.55)]'
                      : hud.nitro > 10
                      ? 'bg-cyan-950/80 text-cyan-200 border-cyan-400/60'
                      : 'bg-slate-950/72 text-slate-500 border-white/15'
                  }`}
                >
                  <Zap className="w-5 h-5" />
                  <span>{t.touchNitro}</span>
                  <span className="font-mono-tabular text-[9px] leading-none">{nitroPct}%</span>
                </button>

                <button
                  type="button"
                  data-active={pressedState.gas}
                  {...bindTouchKey('gas')}
                  className={`touch-pad-btn w-20 h-16 sm:w-24 sm:h-20 cyber-chamfer-sm border-2 font-display text-xs sm:text-sm font-extrabold uppercase flex flex-col items-center justify-center gap-0.5 ${
                    pressedState.gas
                      ? 'bg-amber-300 text-slate-950 border-white shadow-[0_0_24px_rgba(255,157,0,0.65)]'
                      : 'bg-amber-500/95 text-slate-950 border-amber-200'
                  }`}
                >
                  <span className="text-xl leading-none">▲</span>
                  <span>{t.touchGas}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Desktop Concave Inward-Tapering Bottom Row */
          <div className="relative z-10 flex items-end justify-between gap-4">
            {/* Bottom-Left: Minimal Floating Translucent Keycap Prompts (taper cleanly inward!) */}
            <div
              className={`hud-corner-bl flex flex-wrap items-center gap-x-2.5 gap-y-1 max-w-[58vw] transition-opacity duration-300 ${
                isHighSpeed ? 'opacity-45' : 'opacity-90'
              }`}
            >
              {keycaps.map((item) => (
                <div key={`${item.key}-${item.label}`} className="flex items-center gap-1">
                  <kbd className="px-1.5 py-[2px] bg-slate-950/65 border border-cyan-400/45 text-cyan-200 font-mono-tabular text-[10px] font-bold tracking-wider uppercase">
                    {item.key}
                  </kbd>
                  {item.label && (
                    <span className="font-display text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-100/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                      {item.label}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Bottom-Right: Airy Curved Radial Tachometer + Chamfered Telemetry Wing (exact 1:1 Screenshot 3!) */}
            <div className="hud-corner-br flex items-end gap-0">
              {/* Open floating circular multi-ring SVG gauge */}
              <div className="relative w-[158px] h-[154px] shrink-0 flex items-center justify-center -mr-3 z-10">
                <svg viewBox="0 0 148 148" className="w-full h-full overflow-visible">
                  <circle
                    cx={gaugeCx}
                    cy={gaugeCy}
                    r="64"
                    fill="rgba(4, 14, 24, 0.56)"
                    stroke="rgba(0, 240, 255, 0.34)"
                    strokeWidth="1.1"
                  />

                  {/* Outer upper-left segmented Nitro arc */}
                  {Array.from({ length: nitroSegments }).map((_, idx) => {
                    const segStep = nitroArcSpan / nitroSegments;
                    const segStart = nitroArcStart + idx * segStep + 1.2;
                    const segEnd = nitroArcStart + (idx + 1) * segStep - 1.2;
                    const threshold = ((idx + 1) / nitroSegments) * 100;
                    const active = nitroPct >= threshold - 12;
                    return (
                      <path
                        key={`n-${idx}`}
                        d={describeArc(gaugeCx, gaugeCy, 60, segStart, segEnd)}
                        fill="none"
                        stroke={
                          active
                            ? hud.isBoosting
                              ? '#ffaa00'
                              : '#00f0ff'
                            : 'rgba(15, 28, 44, 0.72)'
                        }
                        strokeOpacity={active ? 0.96 : 0.65}
                        strokeWidth="4.4"
                      />
                    );
                  })}

                  {/* Outer lower-left segmented Hull/HP arc */}
                  {Array.from({ length: hpArcSegments }).map((_, idx) => {
                    const segStep = hullArcSpan / hpArcSegments;
                    const segEnd = hullArcStart - 8 - idx * segStep;
                    const segStart = segEnd - segStep + 2.2;
                    const threshold = ((idx + 1) / hpArcSegments) * 100;
                    const active = hpPct >= threshold - 12;
                    return (
                      <path
                        key={`h-${idx}`}
                        d={describeArc(gaugeCx, gaugeCy, 59, segStart, segEnd)}
                        fill="none"
                        stroke={
                          active
                            ? hpPct < 35
                              ? '#ff2a55'
                              : hpPct < 65
                              ? '#ffaa00'
                              : '#22d3ee'
                            : 'rgba(15, 28, 44, 0.72)'
                        }
                        strokeOpacity={active ? 0.92 : 0.6}
                        strokeWidth="3.4"
                      />
                    );
                  })}

                  {/* RPM base track */}
                  <path
                    d={describeArc(gaugeCx, gaugeCy, 49, rpmStartDeg, rpmEndDeg)}
                    fill="none"
                    stroke="rgba(12, 28, 44, 0.85)"
                    strokeWidth="6.5"
                  />
                  {/* Active RPM arc */}
                  {rpmClamped > 0.01 && (
                    <path
                      d={describeArc(gaugeCx, gaugeCy, 49, rpmStartDeg, rpmActiveEndDeg)}
                      fill="none"
                      stroke={rpmStrokeColor}
                      strokeWidth="6.5"
                      style={{ filter: `drop-shadow(0 0 6px ${rpmStrokeColor})` }}
                    />
                  )}

                  {/* Inner horizon circle */}
                  <circle
                    cx={gaugeCx}
                    cy={gaugeCy}
                    r="33"
                    fill="rgba(4, 14, 26, 0.56)"
                    stroke="rgba(0, 240, 255, 0.34)"
                    strokeWidth="1"
                  />

                  {/* RPM Ticks & 0-8 Labels */}
                  {rpmTicks.map((tk) => {
                    const active = tk.pct <= rpmClamped;
                    const color = !active
                      ? 'rgba(148, 163, 184, 0.42)'
                      : tk.pct > 0.82
                      ? '#ff2a55'
                      : tk.pct > 0.58
                      ? '#ffaa00'
                      : '#67e8f9';
                    return (
                      <g key={tk.index}>
                        <line
                          x1={tk.x1}
                          y1={tk.y1}
                          x2={tk.x2}
                          y2={tk.y2}
                          stroke={color}
                          strokeWidth={tk.major ? '1.8' : '1'}
                        />
                        {tk.major && (
                          <text
                            x={tk.lx}
                            y={tk.ly + 2.2}
                            textAnchor="middle"
                            fill={color}
                            fontSize="6.6"
                            fontFamily="JetBrains Mono"
                            fontWeight="700"
                          >
                            {Math.round(tk.index / 3)}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  <text
                    x="4"
                    y="24"
                    fill="#67e8f9"
                    fontSize="5.6"
                    fontFamily="Chakra Petch"
                    fontWeight="700"
                    letterSpacing="0.06em"
                  >
                    NITRO
                  </text>
                  <text
                    x="4"
                    y="130"
                    fill={hpPct < 35 ? '#fb7185' : '#67e8f9'}
                    fontSize="5.6"
                    fontFamily="Chakra Petch"
                    fontWeight="700"
                    letterSpacing="0.05em"
                  >
                    HP {hpPct}%
                  </text>
                </svg>

                {/* Central Digital Speed Readout */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
                  <span
                    className={`font-display text-[38px] font-bold leading-none tabular-nums ${
                      hud.isBoosting || hud.isMiniTurbo
                        ? 'text-cyan-300 hud-glow-cyan'
                        : 'text-white'
                    }`}
                  >
                    {hud.speedKmh}
                  </span>
                  <span className="text-[9px] font-mono-tabular font-semibold tracking-[0.22em] text-cyan-300/90 mt-1">
                    KM/H
                  </span>
                </div>
              </div>

              {/* Joined Right Telemetry Wing (chamfered cyan glass plate) */}
              <div className="hud-visor-panel hud-right-wing-clip pl-5 pr-3.5 py-2.5 min-w-[196px] space-y-1.5">
                <div className="grid grid-cols-3 gap-1.5 pb-1.5 border-b border-cyan-400/25">
                  <div className="flex flex-col">
                    <span className="text-[9px] font-mono-tabular text-cyan-200/75 uppercase tracking-wider">
                      {t.gear}
                    </span>
                    <span className="font-display text-lg font-bold text-amber-300 hud-glow-amber leading-tight tabular-nums">
                      {hud.gear === -1 ? 'R' : `G${hud.gear}`}
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[9px] font-mono-tabular text-cyan-200/75 uppercase tracking-wider">
                      {t.ko}
                    </span>
                    <span className="font-display text-lg font-bold text-orange-300 leading-tight tabular-nums">
                      {hud.takedowns}
                    </span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[9px] font-mono-tabular text-cyan-200/75 uppercase tracking-wider">
                      {t.hull}
                    </span>
                    <span
                      className={`font-mono-tabular text-xs font-bold leading-tight mt-0.5 tabular-nums ${
                        hpPct < 35 ? 'text-rose-400 hud-glow-red' : 'text-emerald-300'
                      }`}
                    >
                      {hud.hp} HP
                    </span>
                  </div>
                </div>

                {/* Hull / Shield bar */}
                <div className="flex items-center gap-1.5">
                  <Shield
                    className={`w-3 h-3 shrink-0 ${
                      hpPct < 35 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  />
                  <div className="flex-1 h-1.5 bg-slate-950/85 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        hpPct < 35
                          ? 'bg-gradient-to-r from-rose-600 to-rose-400'
                          : 'bg-gradient-to-r from-emerald-500 to-cyan-300'
                      }`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[10px] text-slate-100 w-8 text-right tabular-nums">
                    {hpPct}%
                  </span>
                </div>

                {/* Nitro bar */}
                <div className="flex items-center gap-1.5">
                  <Zap
                    className={`w-3 h-3 shrink-0 ${
                      hud.isBoosting ? 'text-amber-300' : 'text-cyan-400'
                    }`}
                  />
                  <div className="flex-1 h-1.5 bg-slate-950/85 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        hud.isBoosting
                          ? 'bg-gradient-to-r from-amber-500 to-amber-300'
                          : 'bg-gradient-to-r from-cyan-500 to-cyan-300'
                      }`}
                      style={{ width: `${nitroPct}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[10px] text-cyan-200 w-8 text-right tabular-nums">
                    {nitroPct}%
                  </span>
                </div>

                {/* Jump charge [C] */}
                <div className="flex items-center gap-1.5">
                  <ArrowUpCircle
                    className={`w-3 h-3 shrink-0 ${
                      hud.jumpCharge >= 100 ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  />
                  <div className="flex-1 h-1.5 bg-slate-950/85 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-100"
                      style={{ width: `${hud.jumpCharge}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[10px] text-amber-300 w-8 text-right">
                    [C]
                  </span>
                </div>

                {/* EMP Electro-Wave Charge [F] */}
                <div className="flex items-center gap-1.5 pointer-events-auto">
                  <Radio
                    className={`w-3 h-3 shrink-0 ${
                      hud.empCharge >= 100 ? 'text-cyan-300' : 'text-slate-500'
                    }`}
                  />
                  <div className="flex-1 h-1.5 bg-slate-950/85 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        hud.empCharge >= 100
                          ? 'bg-gradient-to-r from-cyan-500 to-cyan-200 shadow-[0_0_8px_rgba(0,240,255,0.6)]'
                          : 'bg-cyan-800/85'
                      }`}
                      style={{ width: `${hud.empCharge}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={onEmp}
                    disabled={hud.empCharge < 100}
                    className={`font-mono-tabular text-[10px] w-8 text-right cursor-pointer ${
                      hud.empCharge >= 100
                        ? 'text-cyan-300 font-bold hover:text-white hud-glow-cyan'
                        : 'text-slate-500'
                    }`}
                  >
                    [F]
                  </button>
                </div>

                {/* Drift Mini-Turbo Charge */}
                {(hud.isDrifting || hud.driftCharge > 0 || hud.isMiniTurbo) && (
                  <div className="flex items-center gap-1.5">
                    <Gauge
                      className={`w-3 h-3 shrink-0 ${
                        hud.isMiniTurbo
                          ? 'text-orange-400'
                          : hud.driftCharge >= 85
                          ? 'text-rose-400'
                          : 'text-cyan-400'
                      }`}
                    />
                    <div className="flex-1 h-1.5 bg-slate-950/85 overflow-hidden">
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
                    <span className="font-mono-tabular text-[10px] font-bold text-orange-300 w-8 text-right tabular-nums">
                      {hud.isMiniTurbo ? t.turbo : `${hud.driftCharge}%`}
                    </span>
                  </div>
                )}

                {/* Weapons / Ammo */}
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular pt-1 border-t border-cyan-400/20">
                  <span className="flex items-center gap-1 text-orange-300 font-semibold truncate">
                    <Rocket className="w-3 h-3 shrink-0" />
                    [E] {hud.rockets}/{hud.maxRockets}
                  </span>
                  <span className="flex items-center gap-1 text-rose-300 font-semibold truncate">
                    <Flame className="w-3 h-3 shrink-0" />
                    [Q] {hud.mines}/{hud.maxMines}
                  </span>
                </div>

                {/* Gunship Strike Charge / Call Button */}
                <div className="pt-1 border-t border-cyan-400/20 pointer-events-auto">
                  {hud.chopperActive === 'police' ? (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1 bg-slate-950/85 border border-blue-500/80 text-[10px] font-bold text-blue-200">
                      <span className="flex items-center gap-1.5 truncate">
                        <Crosshair className="w-3 h-3 text-rose-400 animate-pulse shrink-0" />
                        {t.policeChopper}
                      </span>
                      <span className="font-mono-tabular text-blue-300 shrink-0">{t.evade}</span>
                    </div>
                  ) : hud.chopperActive === 'hostile' ? (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1 bg-rose-950/85 border border-rose-500/80 text-[10px] font-bold text-rose-200">
                      <span className="flex items-center gap-1.5 truncate">
                        <Crosshair className="w-3 h-3 text-rose-400 shrink-0" />
                        {t.bountyChopper}
                      </span>
                      <span className="font-mono-tabular text-rose-300 shrink-0">{t.evade}</span>
                    </div>
                  ) : hud.chopperActive === 'allied' ? (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1 bg-cyan-950/85 border border-cyan-400/75 text-[10px] font-bold text-cyan-200">
                      <span className="flex items-center gap-1.5 truncate">
                        <Crosshair className="w-3 h-3 text-cyan-300 shrink-0" />
                        {t.gunshipHunting}
                      </span>
                      <span className="font-mono-tabular text-cyan-300 shrink-0">{t.active}</span>
                    </div>
                  ) : hud.chopperReady ? (
                    <button
                      type="button"
                      onClick={onChopper}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1 cyber-btn-slant bg-gradient-to-r from-amber-500 via-amber-400 to-amber-300 hover:brightness-110 text-slate-950 text-[10px] font-display font-extrabold uppercase tracking-wider shadow-[0_0_16px_rgba(255,170,0,0.4)] transition-all cursor-pointer"
                    >
                      <span className="flex items-center gap-1">
                        <Crosshair className="w-3 h-3" />
                        {t.callGunship}
                      </span>
                      <span className="font-mono-tabular">[R]</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Crosshair className="w-3 h-3 text-amber-400/80 shrink-0" />
                      <div className="flex-1 h-1.5 bg-slate-950/85 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-150"
                          style={{ width: `${Math.min(100, hud.strikePoints)}%` }}
                        />
                      </div>
                      <span className="font-mono-tabular text-[10px] text-amber-200 w-8 text-right tabular-nums">
                        {hud.strikePoints}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
