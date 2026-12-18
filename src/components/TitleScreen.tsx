import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Flame,
  Lock,
  Music,
  Play,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getPlanetTrackPreview } from '../game/track';
import {
  CAR_CATALOG,
  CarId,
  FRONT_WEAPONS,
  PAINT_OPTIONS,
  PaintId,
  PLANETS,
  PlanetId,
  REAR_WEAPONS,
  SaveState,
} from '../game/types';
import { CarShowcase3D } from './CarShowcase3D';

interface TitleScreenProps {
  saveState: SaveState;
  muted: boolean;
  musicTrackIdx: number;
  onStartRace: () => void;
  onOpenShop: () => void;
  onSelectOrBuyPlanet: (id: PlanetId) => void;
  onSelectOrBuyCar: (id: CarId) => void;
  onSelectOrBuyPaint: (id: PaintId) => void;
  onToggleMute: () => void;
  onCycleMusic: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveState,
  muted,
  musicTrackIdx,
  onStartRace,
  onOpenShop,
  onSelectOrBuyPlanet,
  onSelectOrBuyCar,
  onSelectOrBuyPaint,
  onToggleMute,
  onCycleMusic,
}) => {
  const [inspectCarId, setInspectCarId] = useState<CarId>(saveState.selectedCar);
  const [demoActive, setDemoActive] = useState(true);

  const activeCar = CAR_CATALOG.find((c) => c.id === saveState.selectedCar) ?? CAR_CATALOG[0];
  const inspectedCar = CAR_CATALOG.find((c) => c.id === inspectCarId) ?? CAR_CATALOG[0];
  const inspectedIdx = CAR_CATALOG.findIndex((c) => c.id === inspectedCar.id);
  const activeFront = FRONT_WEAPONS.find((w) => w.id === saveState.selectedFrontWeapon) ?? FRONT_WEAPONS[0];
  const activeRear = REAR_WEAPONS.find((w) => w.id === saveState.selectedRearWeapon) ?? REAR_WEAPONS[0];

  const isOwned = saveState.unlockedCars.includes(inspectedCar.id);
  const isEquipped = saveState.selectedCar === inspectedCar.id;
  const canAfford = saveState.cash >= inspectedCar.price;

  const cycleInspectCar = (delta: number) => {
    const nextIdx = (inspectedIdx + delta + CAR_CATALOG.length) % CAR_CATALOG.length;
    const nextCar = CAR_CATALOG[nextIdx];
    setInspectCarId(nextCar.id);
    if (saveState.unlockedCars.includes(nextCar.id)) {
      onSelectOrBuyCar(nextCar.id);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-6 overflow-y-auto lg:overflow-hidden pointer-events-none">
      {/* Top Bar: Championship Telemetry + Audio Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-4 px-4 py-2 rounded-xl bg-slate-950/92 border border-white/12 shadow-lg pointer-events-auto text-xs md:text-sm">
          <div className="flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-slate-400">Wins</span>
            <strong className="font-mono-tabular text-amber-300">{saveState.wins}</strong>
          </div>
          <span aria-hidden="true" className="text-slate-700">|</span>
          <div className="flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5 text-orange-400" />
            <span className="text-slate-400">K.O.</span>
            <strong className="font-mono-tabular text-orange-300">{saveState.takedowns}</strong>
          </div>
          <span aria-hidden="true" className="text-slate-700">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Bank</span>
            <strong className="font-mono-tabular text-emerald-300">${saveState.cash.toLocaleString()}</strong>
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onCycleMusic}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-100 bg-slate-950/92 border border-white/15 hover:border-amber-400/50 hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap shadow-lg"
          >
            <Music className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-slate-400 hidden sm:inline">Track:</span>
            <span>{soundEngine.getTrackName(musicTrackIdx)}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-100 bg-slate-950/92 border border-white/15 hover:border-sky-400/50 hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap shadow-lg"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
            <span>{muted ? 'Muted' : 'Sound On'}</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid: Left Race Setup + Right Interactive 3D Vehicle Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,580px)_1fr] gap-5 items-center my-4 lg:my-auto">
        {/* Left Panel: Title & Circuit Selector */}
        <div className="rounded-2xl bg-slate-950/92 border border-white/15 shadow-2xl overflow-hidden pointer-events-auto">
          <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500" />

          <div className="p-5 md:p-6">
            <div className="flex items-center gap-4 mb-4">
              <svg viewBox="0 0 64 64" className="w-13 h-13 shrink-0" aria-hidden="true">
                <polygon
                  points="32,3 59,16 55,51 32,61 9,51 5,16"
                  fill="#0f172a"
                  stroke="#f59e0b"
                  strokeWidth="2.5"
                />
                <path d="M19 44 L29 14 L35 28 L45 14 L39 46 Z" fill="#f97316" />
                <path d="M16 49 H48" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />
                <circle cx="32" cy="11" r="2.2" fill="#38bdf8" />
              </svg>

              <div>
                <div className="text-[11px] font-mono-tabular uppercase tracking-[0.2em] text-amber-400/90 font-bold mb-1">
                  Interplanetary Combat Racing
                </div>
                <h1 className="font-display text-3xl md:text-5xl font-extrabold tracking-tight text-white leading-none">
                  ROCK N&apos;{' '}
                  <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 bg-clip-text text-transparent">
                    CARNAGE
                  </span>
                </h1>
              </div>
            </div>

            {/* Active Rig & Loadout Strip */}
            <div className="grid grid-cols-3 gap-2 mb-4 p-2.5 rounded-xl bg-slate-900/90 border border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Combat Rig</div>
                  <div className="text-xs font-bold text-white truncate">{activeCar.name}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 min-w-0 border-l border-white/10 pl-2">
                <Crosshair className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Primary</div>
                  <div className="text-xs font-bold text-white truncate">{activeFront.name}</div>
                </div>
              </div>
              <div className="flex items-center gap-2 min-w-0 border-l border-white/10 pl-2">
                <Shield className="w-4 h-4 text-rose-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">Rear Trap</div>
                  <div className="text-xs font-bold text-white truncate">{activeRear.name}</div>
                </div>
              </div>
            </div>

            {/* Planet Circuit Selector */}
            <div className="mb-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400 mb-2">
                <span>SELECT CHAMPIONSHIP CIRCUIT</span>
                <span className="font-mono-tabular text-slate-500">3 LAPS · 4 RACERS</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PLANETS.map((pl, idx) => {
                  const unlocked = saveState.unlockedPlanets.includes(pl.id);
                  const selected = saveState.selectedPlanet === pl.id;
                  const canAffordPl = saveState.cash >= pl.unlockPrice;
                  const preview = getPlanetTrackPreview(pl.id);
                  const strokeHex = `#${pl.accentHex.toString(16).padStart(6, '0')}`;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      disabled={!unlocked && !canAffordPl}
                      onClick={() => onSelectOrBuyPlanet(pl.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-amber-400 bg-slate-800/95 shadow-[0_0_24px_rgba(245,158,11,0.18)]'
                          : unlocked || canAffordPl
                          ? 'border-white/12 bg-slate-900/85 hover:border-white/35'
                          : 'border-white/5 bg-slate-900/40 opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <span className="font-display font-bold text-sm text-white">{pl.name}</span>
                        {!unlocked ? (
                          <Lock className="w-3.5 h-3.5 text-amber-400" />
                        ) : (
                          <span className="text-[10px] font-mono-tabular font-bold text-slate-400">
                            0{idx + 1}
                          </span>
                        )}
                      </div>

                      <div className="h-12 w-full rounded-lg bg-slate-950/90 border border-white/10 p-1.5 mb-1.5 flex items-center justify-center">
                        <svg viewBox="0 0 100 64" className="w-full h-full">
                          <path
                            d={preview.path}
                            fill="none"
                            stroke="#334155"
                            strokeWidth="6.5"
                            strokeLinejoin="round"
                          />
                          <path
                            d={preview.path}
                            fill="none"
                            stroke={selected ? strokeHex : '#94a3b8'}
                            strokeWidth="2.4"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>

                      <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400">
                        <span>{preview.minAlt}m..+{preview.maxAlt}m</span>
                        <span>{preview.ramps} Jumps</span>
                      </div>

                      <div className="text-[11px] text-amber-300 font-semibold mt-1 line-clamp-1">
                        {unlocked ? `1st Prize $${pl.prizeTable[0].toLocaleString()}` : `Unlock $${pl.unlockPrice.toLocaleString()}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartRace}
                className="flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:brightness-110 active:scale-[0.99] text-slate-950 font-display font-extrabold text-base tracking-tight transition-all shadow-lg cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>RACE NOW</span>
                <span className="ml-1 px-1.5 py-0.5 rounded bg-slate-950/15 text-[10px] font-mono-tabular font-bold">
                  ENTER
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenShop}
                className="flex items-center gap-2 px-5 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-100 font-semibold text-sm border border-white/15 hover:border-sky-400/40 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Wrench className="w-4 h-4 text-sky-400" />
                <span>Dealership &amp; Armory</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Panel: Interactive 3D Vehicle Selector & Inspector */}
        <div className="rounded-2xl bg-slate-950/92 border border-white/15 shadow-2xl overflow-hidden pointer-events-auto flex flex-col">
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg md:text-xl font-extrabold text-white truncate">
                  {inspectedCar.name}
                </h2>
                <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">
                  {inspectedIdx + 1} / {CAR_CATALOG.length}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">{inspectedCar.tagline}</p>
            </div>

            <button
              type="button"
              onClick={() => setDemoActive((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap border ${
                demoActive
                  ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                  : 'bg-slate-900 text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{demoActive ? 'Nitro & Steer On' : 'Preview Idle'}</span>
            </button>
          </div>

          {/* Interactive 3D Viewport */}
          <div className="relative h-56 sm:h-64 lg:h-72 bg-slate-950">
            <CarShowcase3D carId={inspectedCar.id} paintId={saveState.selectedPaint} demoActive={demoActive} />

            {/* Left / Right Vehicle Switchers */}
            <button
              type="button"
              onClick={() => cycleInspectCar(-1)}
              aria-label="Previous vehicle"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg bg-slate-950/85 border border-white/15 hover:border-amber-400/60 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => cycleInspectCar(1)}
              aria-label="Next vehicle"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg bg-slate-950/85 border border-white/15 hover:border-amber-400/60 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 text-[11px] font-mono-tabular text-slate-400 pointer-events-none whitespace-nowrap">
              Drag to orbit 360° · Scroll to zoom
            </div>
          </div>

          {/* Model Selector Tabs + Stats + Paint + Equip */}
          <div className="p-4 border-t border-white/10 space-y-3 bg-slate-950/85">
            <div className="grid grid-cols-5 gap-1.5">
              {CAR_CATALOG.map((car) => {
                const selectedView = car.id === inspectedCar.id;
                const owned = saveState.unlockedCars.includes(car.id);
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => {
                      setInspectCarId(car.id);
                      if (owned) onSelectOrBuyCar(car.id);
                    }}
                    className={`px-2 py-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer truncate border ${
                      selectedView
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : owned
                        ? 'bg-slate-900 text-slate-200 border-white/12 hover:border-white/30'
                        : 'bg-slate-900/60 text-slate-400 border-white/8 hover:text-slate-200'
                    }`}
                  >
                    {car.name}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-4 gap-2 text-[11px] text-slate-300">
              {[
                { label: 'Speed', val: inspectedCar.baseSpeed, bar: 'bg-sky-400' },
                { label: 'Accel', val: inspectedCar.baseAccel, bar: 'bg-amber-400' },
                { label: 'Grip', val: inspectedCar.baseHandling, bar: 'bg-emerald-400' },
                { label: 'Armor', val: inspectedCar.baseArmor, bar: 'bg-rose-400' },
              ].map((s) => (
                <div key={s.label}>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>{s.label}</span>
                    <span className="font-mono-tabular text-slate-200">{s.val}/10</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div className={`h-full ${s.bar}`} style={{ width: `${s.val * 10}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5">
                {PAINT_OPTIONS.map((opt) => {
                  const paintOwned = saveState.unlockedPaints.includes(opt.id);
                  const paintSelected = saveState.selectedPaint === opt.id;
                  const paintAfford = saveState.cash >= opt.price;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!paintOwned && !paintAfford}
                      title={paintOwned ? opt.name : `${opt.name} ($${opt.price})`}
                      onClick={() => onSelectOrBuyPaint(opt.id)}
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-transform ${
                        paintSelected
                          ? 'border-amber-400 scale-110'
                          : paintOwned || paintAfford
                          ? 'border-white/25 hover:scale-105'
                          : 'border-white/10 opacity-35 cursor-not-allowed'
                      }`}
                      style={{ backgroundColor: opt.primary }}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                disabled={!isOwned && !canAfford}
                onClick={() => onSelectOrBuyCar(inspectedCar.id)}
                className={`px-5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  isEquipped
                    ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/40'
                    : isOwned
                    ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                    : canAfford
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {isEquipped
                  ? 'Equipped for Race'
                  : isOwned
                  ? `Select ${inspectedCar.name}`
                  : `Unlock ${inspectedCar.name} · $${inspectedCar.price.toLocaleString()}`}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Compact Keyboard Legend */}
      <div className="hidden sm:flex flex-wrap items-center gap-3 text-xs text-slate-300 font-medium bg-slate-950/90 border border-white/12 rounded-xl px-4 py-2 self-start shadow-lg shrink-0">
        <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-white font-mono-tabular text-[11px] mr-1">WASD</kbd>Drive</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-white font-mono-tabular text-[11px] mr-1">SPACE</kbd>Drift</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-white font-mono-tabular text-[11px] mr-1">SHIFT</kbd>Nitro</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-mono-tabular text-[11px] mr-1">C</kbd>Jump-Jets</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-orange-300 font-mono-tabular text-[11px] mr-1">E</kbd>Fire</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-rose-300 font-mono-tabular text-[11px] mr-1">Q</kbd>Trap</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono-tabular text-[11px] mr-1">R</kbd>Gunship</span>
      </div>
    </div>
  );
};
