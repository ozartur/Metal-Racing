import React from 'react';
import {
  ArrowUpCircle,
  Crosshair,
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
import { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onOpenShop: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onCycleMusic: () => void;
  onVirtualInput: (throttle: number, steer: number, drift: boolean) => void;
  onFire: () => void;
  onMine: () => void;
  onJump: () => void;
  onEmp: () => void;
  onChopper: () => void;
}

function formatOrdinal(place: number): string {
  if (place === 1) return '1ST';
  if (place === 2) return '2ND';
  if (place === 3) return '3RD';
  return `${place}TH`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onOpenShop,
  onPause,
  onToggleMute,
  onCycleMusic,
  onVirtualInput,
  onFire,
  onMine,
  onJump,
  onEmp,
  onChopper,
}) => {
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const showSpeedLines = hud.isBoosting || hud.isMiniTurbo || hud.speedKmh > 195;

  const calloutColors = {
    gold: 'text-amber-300 border-amber-400/60 bg-slate-950/92',
    cyan: 'text-sky-300 border-sky-400/60 bg-slate-950/92',
    red: 'text-rose-300 border-rose-400/60 bg-slate-950/92',
    emerald: 'text-emerald-300 border-emerald-400/60 bg-slate-950/92',
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3.5 md:p-4">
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
              stroke={hud.isMiniTurbo ? '#fb923c' : '#38bdf8'}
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
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Standing, Lap, Rival HP Strip */}
        <div className="bg-slate-950/88 border border-white/12 rounded-xl px-4 py-3 min-w-[235px] shadow-xl">
          <div className="flex items-baseline justify-between gap-4">
            <div className="font-display text-3xl font-extrabold text-amber-400 leading-none tabular-nums">
              {formatOrdinal(hud.place)}
              <span className="text-sm text-slate-400 font-semibold ml-1">/ {hud.totalRacers}</span>
            </div>
            <div className="font-mono-tabular text-sm font-bold text-white">
              LAP {hud.lap}/{hud.totalLaps}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-300 mt-2 pt-2 border-t border-white/10">
            <span className="font-semibold text-slate-200">{hud.planetName}</span>
            <span className="font-mono-tabular text-amber-300 font-bold text-sm">
              ${hud.cash.toLocaleString()}
            </span>
          </div>

          {/* Live Compact Standings */}
          <div className="mt-2 pt-2 border-t border-white/10 space-y-1">
            {hud.standings.map((st) => (
              <div key={st.name} className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`truncate ${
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
                    <span className="px-1 py-0.2 rounded bg-rose-600/90 text-[9px] font-extrabold text-white tracking-wider shrink-0">
                      NEMESIS
                    </span>
                  )}
                </div>
                <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden shrink-0">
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
        </div>

        {/* Center Countdown & Callouts */}
        <div className="flex flex-col items-center gap-2 mt-1">
          {hud.photoFinish && (
            <div className="px-6 py-2 rounded-xl bg-amber-400 text-slate-950 font-display text-xl md:text-2xl font-extrabold tracking-widest shadow-2xl border border-amber-200">
              PHOTO FINISH!
            </div>
          )}

          {hud.countdown > 0 && (
            <div className="px-7 py-3 rounded-2xl bg-slate-950/92 border border-amber-400/70 shadow-2xl">
              <div className="font-display text-5xl font-extrabold text-amber-400 tabular-nums leading-none">
                {hud.countdown}
              </div>
            </div>
          )}

          {hud.wrongWay && (
            <div className="px-5 py-2 rounded-xl bg-rose-950/95 border border-rose-500 text-rose-200 font-display text-lg font-extrabold tracking-wide shadow-2xl">
              WRONG WAY! TURN AROUND
            </div>
          )}

          {hud.bombAlert && (
            <div
              className={`flex items-center gap-2.5 px-4 py-1.5 rounded-xl border shadow-2xl ${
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
              <span className="font-display text-xs md:text-sm font-extrabold tracking-wide uppercase">
                CLUSTER BOMB · {hud.bombAlert.timer.toFixed(1)}s ({hud.bombAlert.dist}m)
              </span>
            </div>
          )}

          {hud.callout && (
            <div className={`px-5 py-2.5 rounded-xl border shadow-2xl text-center ${calloutColors[hud.callout.tone]}`}>
              <div className="font-display text-lg md:text-xl font-extrabold tracking-tight leading-tight">
                {hud.callout.text}
              </div>
              {hud.callout.subtext && (
                <div className="text-xs text-slate-200 mt-0.5">{hud.callout.subtext}</div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Minimap & Audio/Utility Controls */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={onCycleMusic}
              title="Switch Rock Track"
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-950/88 hover:bg-slate-800 border border-white/15 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Music className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">{soundEngine.getTrackName(hud.musicTrackIdx)}</span>
            </button>

            <button
              type="button"
              onClick={onOpenShop}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-950/88 hover:bg-slate-800 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5 text-sky-400" />
              <span>Garage</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="p-2 rounded-lg bg-slate-950/88 hover:bg-slate-800 border border-white/15 text-slate-100 transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="Pause"
              className="p-2 rounded-lg bg-slate-950/88 hover:bg-slate-800 border border-white/15 text-slate-100 transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="w-28 h-28 md:w-32 md:h-32 rounded-xl bg-slate-950/86 border border-white/12 p-2 shadow-xl">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              <path
                d={hud.minimapPath}
                fill="none"
                stroke="#475569"
                strokeWidth="7"
                strokeLinejoin="round"
              />
              <path
                d={hud.minimapPath}
                fill="none"
                stroke="#94a3b8"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {hud.minimapDots.map((dot, idx) => (
                <circle
                  key={idx}
                  cx={dot.x}
                  cy={dot.y}
                  r={dot.isPlayer ? 4.8 : 3.4}
                  fill={dot.color}
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
              ))}
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="flex items-end justify-between gap-4">
        <div className="flex md:hidden items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onTouchStart={() => onVirtualInput(1, 1, false)}
            onTouchEnd={() => onVirtualInput(0, 0, false)}
            className="w-10 h-10 rounded-xl bg-slate-950/85 border border-white/20 text-white font-bold"
          >
            ◀
          </button>
          <button
            type="button"
            onTouchStart={() => onVirtualInput(1, 0, false)}
            onTouchEnd={() => onVirtualInput(0, 0, false)}
            className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 font-bold"
          >
            ▲
          </button>
          <button
            type="button"
            onTouchStart={() => onVirtualInput(1, -1, false)}
            onTouchEnd={() => onVirtualInput(0, 0, false)}
            className="w-10 h-10 rounded-xl bg-slate-950/85 border border-white/20 text-white font-bold"
          >
            ▶
          </button>
          <button
            type="button"
            onTouchStart={onFire}
            className="px-2.5 h-10 rounded-xl bg-rose-600 text-white text-xs font-bold"
          >
            FIRE
          </button>
          <button
            type="button"
            onTouchStart={onMine}
            className="px-2.5 h-10 rounded-xl bg-orange-600 text-white text-xs font-bold"
          >
            TRAP
          </button>
          <button
            type="button"
            onTouchStart={onJump}
            className="px-2.5 h-10 rounded-xl bg-sky-600 text-white text-xs font-bold"
          >
            JUMP
          </button>
          <button
            type="button"
            onTouchStart={onEmp}
            className={`px-2.5 h-10 rounded-xl text-xs font-bold ${
              hud.empCharge >= 100
                ? 'bg-cyan-400 text-slate-950'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            EMP
          </button>
          {hud.chopperReady && (
            <button
              type="button"
              onTouchStart={onChopper}
              className="px-2.5 h-10 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold"
            >
              CHOPPER
            </button>
          )}
        </div>

        <div className="hidden md:block text-xs text-slate-300/85 bg-slate-950/78 border border-white/10 rounded-lg px-3 py-1.5">
          WASD Drive · Space Drift · Shift Nitro · C Jump · E Fire · Q Trap · F EMP · R Gunship
        </div>

        {/* Bottom-Right Speedometer, Gear, HP, Nitro, Jumpers, Weapons */}
        <div className="bg-slate-950/88 border border-white/12 rounded-xl px-4 py-3 min-w-[260px] shadow-xl">
          <div className="flex items-baseline justify-between mb-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono-tabular text-3xl font-bold text-white leading-none">
                {hud.speedKmh}
              </span>
              <span className="text-xs text-slate-400 font-semibold">KM/H</span>
              <span className="font-mono-tabular text-xs font-bold text-amber-300 ml-1">
                G{hud.gear}
              </span>
            </div>
            <div className="text-xs font-mono-tabular text-orange-300 font-semibold">
              KO: {hud.takedowns}
            </div>
          </div>

          <div className="flex items-center gap-2 mb-1.5">
            <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${hpPct < 35 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[11px] text-slate-300 w-9 text-right">
              {hud.hp}
            </span>
          </div>

          <div className="flex items-center gap-2 mb-1.5">
            <Zap className={`w-3.5 h-3.5 shrink-0 ${hud.isBoosting ? 'text-amber-300' : 'text-sky-400'}`} />
            <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${hud.isBoosting ? 'bg-amber-400' : 'bg-sky-400'}`}
                style={{ width: `${hud.nitro}%` }}
              />
            </div>
            <span className="font-mono-tabular text-[11px] text-slate-300 w-9 text-right">
              {hud.nitro}%
            </span>
          </div>

          <div className="flex items-center gap-2 mb-1.5">
            <ArrowUpCircle className={`w-3.5 h-3.5 shrink-0 ${hud.jumpCharge >= 100 ? 'text-amber-400' : 'text-slate-500'}`} />
            <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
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
            <Radio className={`w-3.5 h-3.5 shrink-0 ${hud.empCharge >= 100 ? 'text-cyan-400' : 'text-slate-500'}`} />
            <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${hud.empCharge >= 100 ? 'bg-cyan-400' : 'bg-cyan-700'}`}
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
                    : 'text-sky-400'
                }`}
              />
              <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    hud.isMiniTurbo
                      ? 'bg-orange-400'
                      : hud.driftCharge >= 85
                      ? 'bg-rose-500'
                      : 'bg-sky-400'
                  }`}
                  style={{ width: `${hud.isMiniTurbo ? 100 : hud.driftCharge}%` }}
                />
              </div>
              <span className="font-mono-tabular text-[10px] font-bold text-orange-300 w-9 text-right">
                {hud.isMiniTurbo ? 'TURBO' : `${hud.driftCharge}%`}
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
            {hud.chopperActive === 'hostile' ? (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-rose-950 border border-rose-500/70 text-[11px] font-bold text-rose-200">
                <span className="flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 text-rose-400" />
                  BOUNTY CHOPPER!
                </span>
                <span className="font-mono-tabular text-rose-300">EVADE</span>
              </div>
            ) : hud.chopperActive === 'allied' ? (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-sky-950 border border-sky-400/60 text-[11px] font-bold text-sky-200">
                <span className="flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5 text-sky-400" />
                  GUNSHIP HUNTING
                </span>
                <span className="font-mono-tabular text-sky-300">ACTIVE</span>
              </div>
            ) : hud.chopperReady ? (
              <button
                type="button"
                onClick={onChopper}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold tracking-wide transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5" />
                  CALL GUNSHIP
                </span>
                <span className="font-mono-tabular">[R]</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <Crosshair className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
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
    </div>
  );
};
