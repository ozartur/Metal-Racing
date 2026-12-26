import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Crosshair,
  Flame,
  Globe,
  Lock,
  Palette,
  Shield,
  Sparkles,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  getCarInfo,
  getFrontWeaponInfo,
  getLocale,
  getPaintName,
  getPlanetInfo,
  getRearWeaponInfo,
  getUpgradeInfo,
} from '../game/i18n';
import { getPlanetTrackPreview } from '../game/track';
import { TrackPreviewSvg } from './TrackPreviewSvg';
import {
  CAR_CATALOG,
  CarId,
  CarSpec,
  FRONT_WEAPONS,
  FrontWeaponId,
  FrontWeaponSpec,
  HullFinish,
  PAINT_OPTIONS,
  PaintId,
  PaintOption,
  PLANETS,
  PlanetConfig,
  PlanetId,
  REAR_WEAPONS,
  RearWeaponId,
  RearWeaponSpec,
  SaveState,
  UPGRADE_CONFIGS,
  UpgradeConfig,
  UpgradeLevels,
} from '../game/types';
import { isCustomGlbCar } from '../game/models';
import { CarShowcase3D } from './CarShowcase3D';

interface GarageModalProps {
  saveState: SaveState;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onSelectOrBuyCar: (carId: CarId) => void;
  onSelectOrBuyFrontWeapon: (weaponId: FrontWeaponId) => void;
  onSelectOrBuyRearWeapon: (weaponId: RearWeaponId) => void;
  onSelectOrBuyPaint: (paintId: PaintId) => void;
  onSelectHullFinish?: (finish: HullFinish) => void;
  onSelectOrBuyPlanet: (planetId: PlanetId) => void;
  onClose: () => void;
  onShowcaseReady?: () => void;
}

type GarageTab = 'chassis' | 'upgrades' | 'arsenal' | 'circuits';

type SubModalTarget =
  | { kind: 'car'; car: CarSpec; owned: boolean; cost: number }
  | { kind: 'upgrade'; cfg: UpgradeConfig; level: number; cost: number; isMax: boolean }
  | { kind: 'frontWeapon'; weapon: FrontWeaponSpec; owned: boolean; cost: number }
  | { kind: 'rearWeapon'; weapon: RearWeaponSpec; owned: boolean; cost: number }
  | { kind: 'paint'; paint: PaintOption; owned: boolean; cost: number }
  | { kind: 'planet'; planet: PlanetConfig; unlocked: boolean; cost: number };

const UPGRADE_STAT_IMPACT: Record<
  keyof UpgradeLevels,
  { statKey: 'speed' | 'accel' | 'grip' | 'armor' | 'firepower'; delta: number }
> = {
  engine: { statKey: 'speed', delta: 0.9 },
  tires: { statKey: 'grip', delta: 0.85 },
  armor: { statKey: 'armor', delta: 1.0 },
  weapons: { statKey: 'firepower', delta: 1.1 },
  nitro: { statKey: 'accel', delta: 0.9 },
};

export const GarageModal: React.FC<GarageModalProps> = ({
  saveState,
  onBuyUpgrade,
  onSelectOrBuyCar,
  onSelectOrBuyFrontWeapon,
  onSelectOrBuyRearWeapon,
  onSelectOrBuyPaint,
  onSelectHullFinish,
  onSelectOrBuyPlanet,
  onClose,
  onShowcaseReady,
}) => {
  const [activeTab, setActiveTab] = useState<GarageTab>('chassis');
  const [chassisFilter, setChassisFilter] = useState<'all' | 'racer' | 'special'>('all');
  const [inspectCarId, setInspectCarId] = useState<CarId>(saveState.selectedCar);
  const [previewPaintId, setPreviewPaintId] = useState<PaintId>(saveState.selectedPaint);
  const [previewFrontWeaponId, setPreviewFrontWeaponId] = useState<FrontWeaponId>(
    saveState.selectedFrontWeapon,
  );
  const [hullFinish, setHullFinish] = useState<HullFinish>(saveState.hullFinish ?? 'metallic');
  const [demoActive, setDemoActive] = useState(true);
  const [subModal, setSubModal] = useState<SubModalTarget | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'controls' | 'telemetry' | 'hidden'>('controls');

  const lang = saveState.language;
  const t = getLocale(lang).garage;

  const inspectedCar = getCarInfo(inspectCarId, lang);
  const equippedFront = getFrontWeaponInfo(saveState.selectedFrontWeapon, lang);
  const equippedRear = getRearWeaponInfo(saveState.selectedRearWeapon, lang);
  const previewFront = getFrontWeaponInfo(previewFrontWeaponId, lang);

  const switchTab = (next: GarageTab) => {
    if (activeTab !== next) {
      soundEngine.unlock();
      soundEngine.playUiClick();
      setActiveTab(next);
      setSubModal(null);
      if (next !== 'arsenal') {
        setPreviewFrontWeaponId(saveState.selectedFrontWeapon);
      }
      if (next !== 'chassis') {
        setInspectCarId(saveState.selectedCar);
        setPreviewPaintId(saveState.selectedPaint);
      }
    }
  };

  // Compute current vehicle telemetry + optional Layer-3 preview delta ("Before -> After")
  const telemetryRows = useMemo(() => {
    const up = saveState.upgrades;
    const baseSpeed = Math.min(10, inspectedCar.baseSpeed * 0.8 + (up.engine - 1) * 0.55);
    const baseAccel = Math.min(10, inspectedCar.baseAccel * 0.8 + (up.nitro - 1) * 0.5 + (up.engine - 1) * 0.25);
    const baseGrip = Math.min(10, inspectedCar.baseHandling * 0.82 + (up.tires - 1) * 0.5);
    const baseArmor = Math.min(10, inspectedCar.baseArmor * 0.82 + (up.armor - 1) * 0.55);
    const baseFirepower = Math.min(
      10,
      Math.round(((equippedFront.damage * equippedFront.pellets) / 9 + (up.weapons - 1) * 0.75) * 10) / 10,
    );

    const deltas: Record<'speed' | 'accel' | 'grip' | 'armor' | 'firepower', number> = {
      speed: 0,
      accel: 0,
      grip: 0,
      armor: 0,
      firepower: 0,
    };

    if (subModal?.kind === 'upgrade' && !subModal.isMax) {
      const impact = UPGRADE_STAT_IMPACT[subModal.cfg.key];
      deltas[impact.statKey] = impact.delta;
    } else if (subModal?.kind === 'frontWeapon') {
      const nextScore = Math.min(
        10,
        (subModal.weapon.damage * subModal.weapon.pellets) / 9 + (up.weapons - 1) * 0.75,
      );
      deltas.firepower = Math.max(0, Number((nextScore - baseFirepower).toFixed(1)));
    }

    return [
      { key: 'speed' as const, label: t.statSpeed, val: Number(baseSpeed.toFixed(1)), delta: deltas.speed },
      { key: 'accel' as const, label: t.statAccel, val: Number(baseAccel.toFixed(1)), delta: deltas.accel },
      { key: 'grip' as const, label: t.statGrip, val: Number(baseGrip.toFixed(1)), delta: deltas.grip },
      { key: 'armor' as const, label: t.statArmor, val: Number(baseArmor.toFixed(1)), delta: deltas.armor },
      { key: 'firepower' as const, label: t.statFirepower, val: Number(baseFirepower.toFixed(1)), delta: deltas.firepower },
    ];
  }, [inspectedCar, saveState.upgrades, equippedFront, subModal, t]);

  const handleConfirmSubModal = () => {
    if (!subModal) return;
    if (subModal.cost > 0 && saveState.cash < subModal.cost) return;

    switch (subModal.kind) {
      case 'car':
        onSelectOrBuyCar(subModal.car.id);
        setInspectCarId(subModal.car.id);
        setPreviewFrontWeaponId(subModal.car.defaultFrontWeapon);
        break;
      case 'upgrade':
        if (!subModal.isMax) {
          onBuyUpgrade(subModal.cfg.key);
        }
        break;
      case 'frontWeapon':
        onSelectOrBuyFrontWeapon(subModal.weapon.id);
        setPreviewFrontWeaponId(subModal.weapon.id);
        break;
      case 'rearWeapon':
        onSelectOrBuyRearWeapon(subModal.weapon.id);
        break;
      case 'paint':
        onSelectOrBuyPaint(subModal.paint.id);
        setPreviewPaintId(subModal.paint.id);
        break;
      case 'planet':
        onSelectOrBuyPlanet(subModal.planet.id);
        break;
    }
    setSubModal(null);
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between overflow-hidden bg-slate-950 animate-layer-in">
      {/* === LAYER 0 / CENTER STAGE: FULL-VIEWPORT 3D SHOWROOM === */}
      <div className="absolute inset-0 z-0">
        <CarShowcase3D
          carId={inspectCarId}
          paintId={previewPaintId}
          frontWeaponId={previewFrontWeaponId}
          finish={hullFinish}
          demoActive={demoActive}
          cameraZoom={activeTab === 'arsenal' ? 6.4 : inspectedCar.showcaseZoom ?? 7.0}
          highlightRoofGun={activeTab === 'arsenal'}
          language={lang}
          onReady={onShowcaseReady}
        />
        <div className="absolute inset-0 pointer-events-none tactical-scanlines" />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, transparent 32%, rgba(5, 8, 15, 0.78) 88%)',
          }}
        />
      </div>

      {/* === DIEGETIC CALLOUT LEADER PINS AROUND 3D VEHICLE (DESKTOP) === */}
      <div className="hidden xl:block absolute inset-0 z-10 pointer-events-none">
        {!isCustomGlbCar(inspectCarId) && (
          <div className="absolute top-[24%] left-[44%] flex items-center gap-2">
            <svg width="58" height="28" viewBox="0 0 58 28" className="overflow-visible">
              <polyline
                points="58,26 32,6 0,6"
                fill="none"
                stroke="#00f0ff"
                strokeWidth="1.25"
                strokeOpacity="0.7"
              />
              <circle cx="58" cy="26" r="3" fill="#00f0ff" />
            </svg>
            <div className="cyber-chamfer-sm bg-slate-950/80 border border-cyan-400/40 px-2.5 py-1 text-[10px] font-mono-tabular">
              <div className="text-cyan-300 font-bold uppercase tracking-wider">{t.roofMount}</div>
              <div className="text-white font-semibold">{previewFront.name}</div>
            </div>
          </div>
        )}

        <div className="absolute bottom-[25%] right-[31%] flex items-center gap-2">
          <div className="cyber-chamfer-sm bg-slate-950/80 border border-amber-400/40 px-2.5 py-1 text-[10px] font-mono-tabular text-right">
            <div className="text-amber-300 font-bold uppercase tracking-wider">{t.chassisIntegrity}</div>
            <div className="text-white font-semibold">
              {inspectedCar.maxHp + (saveState.upgrades.armor - 1) * 24} HP ·{' '}
              {(hullFinish === 'gloss' ? t.gloss : hullFinish === 'metallic' ? t.metallic : t.matte).toUpperCase()}
            </div>
          </div>
          <svg width="52" height="24" viewBox="0 0 52 24" className="overflow-visible">
            <polyline
              points="0,4 22,18 52,18"
              fill="none"
              stroke="#ff9d00"
              strokeWidth="1.25"
              strokeOpacity="0.7"
            />
            <circle cx="0" cy="4" r="3" fill="#ff9d00" />
          </svg>
        </div>
      </div>

      {/* === TIER 1: TOP COMMAND HEADER BAR === */}
      <header className="relative z-20 mx-2.5 sm:mx-3 md:mx-6 mt-[max(0.5rem,env(safe-area-inset-top))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] flex flex-wrap items-center justify-between gap-2 sm:gap-3 bg-slate-950/92 border-b-2 border-amber-500 px-3 sm:px-4 md:px-6 py-2 sm:py-3 cyber-topbar backdrop-blur-md shadow-2xl">
        <div className="flex items-center gap-2.5 sm:gap-3 md:gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              onClose();
            }}
            className="flex items-center gap-1.5 min-h-[38px] px-3 sm:px-3.5 py-1.5 sm:py-2 bg-slate-900 hover:bg-amber-500 text-amber-400 hover:text-slate-950 border border-amber-500/70 font-display font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer cyber-btn-slant whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t.exitToCircuit}</span>
          </button>

          <div className="hidden sm:block">
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-amber-400/80">
              {t.terminalSub}
            </div>
            <div className="font-display text-sm md:text-base font-bold text-white uppercase tracking-wide">
              {inspectedCar.name}
            </div>
          </div>
        </div>

        {/* 4 Tier Tabs */}
        <nav className="order-3 lg:order-2 w-full lg:w-auto flex items-center gap-1.5 md:gap-2 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
          {(
            [
              { id: 'chassis', label: t.tabs.chassis },
              { id: 'upgrades', label: t.tabs.upgrades },
              { id: 'arsenal', label: t.tabs.arsenal },
              { id: 'circuits', label: t.tabs.circuits },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={`px-3.5 md:px-4 py-2 font-display text-xs font-bold uppercase tracking-wider transition-all cursor-pointer cyber-btn-slant whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-[0_0_20px_rgba(255,157,0,0.45)]'
                    : 'bg-slate-900/85 text-slate-300 border-white/15 hover:border-cyan-400/60 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Credits Readout */}
        <div className="order-2 lg:order-3 flex items-center gap-4 shrink-0">
          <div className="text-right">
            <div className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-slate-400">
              {t.availableCredits}
            </div>
            <div className="font-mono-tabular text-base sm:text-lg md:text-xl font-extrabold text-emerald-400 leading-tight">
              ${saveState.cash.toLocaleString()}
            </div>
          </div>
        </div>
      </header>

      {/* === TIER 2: FLOATING LEFT & RIGHT WORKSPACE PANELS === */}
      <div className="relative z-20 flex-1 flex flex-col lg:flex-row items-stretch justify-end lg:justify-between gap-2.5 lg:gap-4 px-2.5 sm:px-3 md:px-6 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] lg:py-4 pointer-events-none overflow-hidden">
        {/* Mobile/Tablet compact panel switcher so 3D showcase stays visible above */}
        <div className="lg:hidden pointer-events-auto self-center mt-auto flex items-center gap-1.5 bg-slate-950/90 border border-white/15 p-1 cyber-chamfer-sm backdrop-blur-md">
          {(
            [
              { id: 'controls', label: activeTab === 'chassis' ? t.tabs.chassis : activeTab === 'upgrades' ? t.tabs.upgrades : activeTab === 'arsenal' ? t.tabs.arsenal : t.tabs.circuits },
              { id: 'telemetry', label: t.chassisTelemetry },
              { id: 'hidden', label: '3D' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiClick();
                setMobilePanel(mode.id);
              }}
              className={`px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-wider cyber-btn-slant border cursor-pointer whitespace-nowrap ${
                mobilePanel === mode.id
                  ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                  : 'bg-slate-900 text-slate-300 border-white/10'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {/* LEFT MODULE STACK */}
        <aside className={`${mobilePanel === 'controls' ? 'flex' : 'hidden'} lg:flex pointer-events-auto w-full lg:w-[360px] max-h-[42dvh] lg:max-h-full cyber-panel p-3.5 sm:p-4 md:p-5 flex-col overflow-hidden`}>
          {activeTab === 'chassis' && (
            <div className="flex flex-col h-full overflow-y-auto tactical-scroll pr-1 space-y-4">
              <div>
                <div className="flex items-center justify-between border-b border-amber-500/30 pb-2 mb-2.5">
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
                    {t.selectCombatRig}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-slate-400">
                    {saveState.unlockedCars.length}/{CAR_CATALOG.length} {t.ownedCount}
                  </span>
                </div>

                {/* Category Filter Tabs (ALL / RACERS / SPECIAL) */}
                <div className="grid grid-cols-3 gap-1.5 mb-3">
                  {(
                    [
                      { id: 'all', label: t.filterAll },
                      { id: 'racer', label: t.filterRacers },
                      { id: 'special', label: t.filterSpecial },
                    ] as const
                  ).map((f) => {
                    const active = chassisFilter === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playUiClick();
                          setChassisFilter(f.id);
                        }}
                        className={`py-1.5 px-2 font-display text-[10px] font-bold uppercase tracking-wider border transition-colors cursor-pointer cyber-btn-slant ${
                          active
                            ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                            : 'bg-slate-900/80 text-slate-300 border-white/10 hover:border-cyan-400/50'
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  {CAR_CATALOG.filter((c) =>
                    chassisFilter === 'all'
                      ? true
                      : chassisFilter === 'special'
                      ? c.category === 'special'
                      : c.category !== 'special',
                  ).map((car) => {
                    const carInfo = getCarInfo(car.id, lang);
                    const owned = saveState.unlockedCars.includes(car.id);
                    const equipped = saveState.selectedCar === car.id;
                    const inspecting = inspectCarId === car.id;
                    const isSpec = car.category === 'special';
                    const isBossLocked = !owned && Boolean(car.unlockBossPlanetId);
                    const bossPlanetInfo = car.unlockBossPlanetId
                      ? getPlanetInfo(car.unlockBossPlanetId, lang)
                      : null;
                    return (
                      <div
                        key={car.id}
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playUiClick();
                          setInspectCarId(car.id);
                          setPreviewFrontWeaponId(car.defaultFrontWeapon);
                          if (owned && !equipped) {
                            onSelectOrBuyCar(car.id);
                          }
                        }}
                        className={`p-3 cyber-chamfer-sm border transition-all cursor-pointer ${
                          equipped
                            ? 'bg-amber-500/15 border-amber-400'
                            : inspecting
                            ? 'bg-cyan-500/12 border-cyan-400/70'
                            : 'bg-slate-900/75 border-white/10 hover:border-cyan-400/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-display font-bold text-sm text-white uppercase truncate">
                              {carInfo.name}
                            </span>
                            {car.isBossCar && (
                              <span className="shrink-0 px-1.5 py-0.5 bg-rose-500/20 border border-rose-400/50 text-rose-300 font-mono-tabular text-[9px] font-bold uppercase tracking-wider">
                                {lang === 'uk' ? 'БОС' : 'BOSS'}
                              </span>
                            )}
                            {isSpec && (
                              <span className="shrink-0 px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 font-mono-tabular text-[9px] font-bold uppercase tracking-wider">
                                {t.specialBadge}
                              </span>
                            )}
                          </div>
                          {equipped ? (
                            <span className="font-mono-tabular text-[10px] font-extrabold text-emerald-400 shrink-0">
                              {t.active}
                            </span>
                          ) : owned ? (
                            <span className="font-mono-tabular text-[10px] font-bold text-sky-300 shrink-0">
                              {t.owned}
                            </span>
                          ) : isBossLocked ? (
                            <span className="font-mono-tabular text-[10px] font-bold text-rose-300 flex items-center gap-1 shrink-0">
                              <Lock className="w-3 h-3" />
                              {lang === 'uk' ? 'ТРОФЕЙ' : 'TROPHY'}
                            </span>
                          ) : (
                            <span className="font-mono-tabular text-[11px] font-bold text-amber-300 flex items-center gap-1 shrink-0">
                              <Lock className="w-3 h-3" />${car.price.toLocaleString()}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{carInfo.tagline}</p>

                        {!owned && isBossLocked && (
                          <div className="mt-2 w-full py-1.5 px-2.5 cyber-btn-slant bg-rose-500/15 border border-rose-400/35 text-rose-200 font-mono-tabular text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                            <Lock className="w-3 h-3 shrink-0 text-rose-300" />
                            <span className="truncate">
                              {lang === 'uk'
                                ? `ПЕРЕМОЖИ БОСА · ${bossPlanetInfo?.name ?? ''}`
                                : `DEFEAT BOSS · ${bossPlanetInfo?.name ?? ''}`}
                            </span>
                          </div>
                        )}

                        {!owned && !isBossLocked && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              soundEngine.unlock();
                              soundEngine.playUiClick();
                              setInspectCarId(car.id);
                              setSubModal({
                                kind: 'car',
                                car,
                                owned: false,
                                cost: car.price,
                              });
                            }}
                            className="mt-2 w-full py-1.5 cyber-btn-slant bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 font-display text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                          >
                            {t.inspectUnlock} · ${car.price.toLocaleString()}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Hull Coating & Finish (locked for police units) */}
              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.16em] text-amber-400">
                    <Palette className="w-3.5 h-3.5" />
                    {t.hullCoating}
                  </span>
                  {inspectCarId !== 'spec_police_chopper' && inspectCarId !== 'spec_police_car' && (
                    <div className="flex items-center gap-1">
                      {(['gloss', 'metallic', 'matte'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            soundEngine.unlock();
                            soundEngine.playUiClick();
                            setHullFinish(mode);
                            onSelectHullFinish?.(mode);
                          }}
                          className={`px-2 py-0.5 text-[10px] font-mono-tabular font-bold uppercase cyber-btn-slant cursor-pointer border transition-colors ${
                            hullFinish === mode
                              ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                              : 'bg-slate-900 text-slate-400 border-white/15 hover:text-white'
                          }`}
                        >
                          {mode === 'gloss' ? t.gloss : mode === 'metallic' ? t.metallic : t.matte}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {inspectCarId === 'spec_police_chopper' || inspectCarId === 'spec_police_car' ? (
                  <div className="px-3 py-2.5 cyber-chamfer-sm border border-blue-500/40 bg-slate-900/80 flex items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-wider text-blue-300">
                    <Lock className="w-3.5 h-3.5 shrink-0 text-blue-400" />
                    <span>
                      {lang === 'uk'
                        ? 'Стандартна поліцейська ліврея — не перефарбовується'
                        : 'Standard police livery — locked'}
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-6 gap-1.5">
                    {PAINT_OPTIONS.map((opt) => {
                      const owned = saveState.unlockedPaints.includes(opt.id);
                      const selected = previewPaintId === opt.id;
                      const pName = getPaintName(opt.id, lang);
                      const isPureBlack = opt.primary.toLowerCase() === '#000000';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={owned ? pName : `${pName} ($${opt.price})`}
                          onClick={() => {
                            soundEngine.unlock();
                            soundEngine.playUiClick();
                            setPreviewPaintId(opt.id);
                            if (owned) {
                              onSelectOrBuyPaint(opt.id);
                            } else {
                              setSubModal({
                                kind: 'paint',
                                paint: opt,
                                owned: false,
                                cost: opt.price,
                              });
                            }
                          }}
                          className={`h-10 cyber-chamfer-sm border flex flex-col items-center justify-center cursor-pointer transition-transform ${
                            selected
                              ? 'border-amber-400 scale-105 shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                              : isPureBlack
                              ? 'border-slate-500/80 hover:border-cyan-400'
                              : 'border-white/25 hover:border-cyan-400'
                          }`}
                          style={{
                            background: isPureBlack
                              ? hullFinish === 'gloss'
                                ? 'linear-gradient(135deg, #000000 45%, #2b3445 55%, #000000 72%)'
                                : hullFinish === 'metallic'
                                ? 'linear-gradient(135deg, #000000 35%, #3f4b5e 65%, #05070b 100%)'
                                : '#050507'
                              : `linear-gradient(135deg, ${opt.primary} 60%, ${opt.accent} 100%)`,
                          }}
                        >
                          {selected ? (
                            <Check className="w-4 h-4 text-white drop-shadow" />
                          ) : !owned ? (
                            <Lock className="w-3 h-3 text-white/90 drop-shadow" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'upgrades' && (
            <div className="flex flex-col h-full overflow-y-auto tactical-scroll pr-1">
              <div className="flex items-center justify-between border-b border-amber-500/30 pb-2 mb-3">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
                  {t.perfTuning}
                </span>
                <span className="font-mono-tabular text-[10px] text-cyan-300">{t.clickToInspect}</span>
              </div>

              <div className="space-y-2.5">
                {UPGRADE_CONFIGS.map((cfg) => {
                  const uInfo = getUpgradeInfo(cfg.key, lang);
                  const level = saveState.upgrades[cfg.key];
                  const isMax = level >= cfg.maxLevel;
                  const nextCost = isMax ? 0 : cfg.costs[level];
                  return (
                    <button
                      key={cfg.key}
                      type="button"
                      onClick={() => {
                        soundEngine.unlock();
                        soundEngine.playUiClick();
                        setSubModal({
                          kind: 'upgrade',
                          cfg,
                          level,
                          cost: nextCost,
                          isMax,
                        });
                      }}
                      className="w-full text-left p-3 cyber-chamfer-sm bg-slate-900/75 hover:bg-slate-800/90 border border-white/12 hover:border-cyan-400/70 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm text-white uppercase">
                          {uInfo.name}
                        </span>
                        <span className="font-mono-tabular text-xs font-extrabold text-emerald-400">
                          {isMax ? t.maxed : `$${nextCost.toLocaleString()}`}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-400 mt-0.5">{uInfo.statLabel}</div>

                      <div className="flex gap-1.5 mt-2.5">
                        {Array.from({ length: cfg.maxLevel }).map((_, i) => (
                          <div
                            key={i}
                            className={`h-2 flex-1 cyber-btn-slant ${
                              i < level ? 'bg-amber-400' : 'bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="text-[10px] font-mono-tabular text-cyan-300 mt-2">
                        {isMax ? t.peakOutput : `LVL ${level}/${cfg.maxLevel} · ${t.inspectDelta} ►`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'arsenal' && (
            <div className="flex flex-col h-full overflow-y-auto tactical-scroll pr-1 space-y-4">
              <div>
                <div className="flex items-center justify-between border-b border-amber-500/30 pb-2 mb-2.5">
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
                    {t.primaryOrdnance}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-cyan-300">{t.turretLive}</span>
                </div>

                <div className="space-y-2">
                  {FRONT_WEAPONS.map((fw) => {
                    const fwInfo = getFrontWeaponInfo(fw.id, lang);
                    const owned = saveState.unlockedFrontWeapons.includes(fw.id);
                    const equipped = saveState.selectedFrontWeapon === fw.id;
                    const previewing = previewFrontWeaponId === fw.id;
                    return (
                      <button
                        key={fw.id}
                        type="button"
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playUiClick();
                          setPreviewFrontWeaponId(fw.id);
                          setSubModal({
                            kind: 'frontWeapon',
                            weapon: fw,
                            owned,
                            cost: owned ? 0 : fw.price,
                          });
                        }}
                        className={`w-full text-left p-3 cyber-chamfer-sm border transition-all cursor-pointer ${
                          equipped
                            ? 'bg-amber-500/15 border-amber-400'
                            : previewing
                            ? 'bg-cyan-500/12 border-cyan-400'
                            : 'bg-slate-900/75 border-white/12 hover:border-cyan-400/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm text-white uppercase">
                            {fwInfo.name}
                          </span>
                          <span
                            className={`font-mono-tabular text-xs font-extrabold shrink-0 ${
                              equipped ? 'text-amber-300' : owned ? 'text-emerald-400' : 'text-cyan-300'
                            }`}
                          >
                            {equipped ? t.equipped : owned ? t.owned : `$${fw.price.toLocaleString()}`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400 mt-1.5">
                          <span>
                            {t.dmg} {fw.damage * fw.pellets} · {t.ammo} {fw.baseAmmo}
                          </span>
                          <span className="text-cyan-300">{t.inspectBallistics} ►</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center justify-between border-b border-rose-500/30 pb-2 mb-2.5">
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-rose-400">
                    {t.rearTraps}
                  </span>
                </div>

                <div className="space-y-2">
                  {REAR_WEAPONS.map((rw) => {
                    const rwInfo = getRearWeaponInfo(rw.id, lang);
                    const owned = saveState.unlockedRearWeapons.includes(rw.id);
                    const equipped = saveState.selectedRearWeapon === rw.id;
                    return (
                      <button
                        key={rw.id}
                        type="button"
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playUiClick();
                          setSubModal({
                            kind: 'rearWeapon',
                            weapon: rw,
                            owned,
                            cost: owned ? 0 : rw.price,
                          });
                        }}
                        className={`w-full text-left p-3 cyber-chamfer-sm border transition-all cursor-pointer ${
                          equipped
                            ? 'bg-rose-500/15 border-rose-400'
                            : 'bg-slate-900/75 border-white/12 hover:border-cyan-400/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm text-white uppercase">
                            {rwInfo.name}
                          </span>
                          <span
                            className={`font-mono-tabular text-xs font-extrabold shrink-0 ${
                              equipped ? 'text-rose-300' : owned ? 'text-emerald-400' : 'text-cyan-300'
                            }`}
                          >
                            {equipped ? t.equipped : owned ? t.owned : `$${rw.price.toLocaleString()}`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400 mt-1.5">
                          <span>
                            {t.dmg} {rw.damage} · {t.ammo} {rw.baseAmmo}
                          </span>
                          <span className="text-cyan-300">{t.inspectPayload} ►</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'circuits' && (
            <div className="flex flex-col h-full overflow-y-auto tactical-scroll pr-1">
              <div className="flex items-center justify-between border-b border-amber-500/30 pb-2 mb-3">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
                  {t.planetaryCircuits}
                </span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {saveState.unlockedPlanets.length}/{PLANETS.length} {t.activeCount}
                </span>
              </div>

              <div className="space-y-3">
                {PLANETS.map((pl) => {
                  const pInfo = getPlanetInfo(pl.id, lang);
                  const unlocked = saveState.unlockedPlanets.includes(pl.id);
                  const selected = saveState.selectedPlanet === pl.id;
                  const preview = getPlanetTrackPreview(pl.id);
                  const strokeHex = `#${pl.accentHex.toString(16).padStart(6, '0')}`;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        soundEngine.unlock();
                        soundEngine.playUiClick();
                        if (unlocked) {
                          onSelectOrBuyPlanet(pl.id);
                        } else {
                          setSubModal({
                            kind: 'planet',
                            planet: pl,
                            unlocked: false,
                            cost: pl.unlockPrice,
                          });
                        }
                      }}
                      className={`w-full text-left p-3 cyber-chamfer-sm border transition-all cursor-pointer ${
                        selected
                          ? 'bg-amber-500/15 border-amber-400'
                          : 'bg-slate-900/75 border-white/12 hover:border-cyan-400/60'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-12 shrink-0 bg-slate-950/90 border border-white/10 p-1">
                          <TrackPreviewSvg preview={preview} strokeHex={strokeHex} unlocked={unlocked} compact />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-sm text-white uppercase">
                              {pInfo.name}
                            </span>
                            <span className="font-mono-tabular text-[11px] font-bold text-amber-300">
                              {selected ? t.selected : unlocked ? t.open : `$${pl.unlockPrice.toLocaleString()}`}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">{pInfo.subtitle}</div>
                          <div className="text-[10px] font-mono-tabular text-emerald-400 mt-1">
                            {t.firstPrize} ${pl.prizeTable[0].toLocaleString()} · {preview.ramps} {t.ramps}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* CENTER VIEWPORT CONTROLS HINT */}
        <div className="hidden lg:flex flex-col items-center justify-end pb-2 pointer-events-none">
          <div className="flex items-center gap-3 px-4 py-1.5 cyber-chamfer-sm bg-slate-950/75 border border-white/15 pointer-events-auto">
            <span className="font-mono-tabular text-[11px] text-slate-300">{t.orbitHint}</span>
            <button
              type="button"
              onClick={() => setDemoActive((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1 text-[10px] font-mono-tabular font-bold uppercase cursor-pointer cyber-btn-slant border ${
                demoActive
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50'
                  : 'bg-slate-900 text-slate-400 border-white/15'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>{demoActive ? t.nitroLive : t.idle}</span>
            </button>
          </div>
        </div>

        {/* RIGHT LIVE TELEMETRY PANEL */}
        <aside className={`${mobilePanel === 'telemetry' ? 'flex' : 'hidden'} lg:flex pointer-events-auto w-full lg:w-[340px] max-h-[42dvh] lg:max-h-full cyber-panel p-3.5 sm:p-4 md:p-5 flex-col justify-between overflow-y-auto tactical-scroll`}>
          <div>
            <div className="flex items-center justify-between border-b border-amber-500/30 pb-2 mb-3">
              <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
                {t.chassisTelemetry}
              </span>
              <span className="font-mono-tabular text-[10px] text-slate-400">
                {saveState.selectedCar === inspectCarId ? t.activeRigTag : t.previewTag}
              </span>
            </div>

            <h2 className="font-display text-xl md:text-2xl font-bold text-white uppercase leading-tight">
              {inspectedCar.name}
            </h2>
            <p className="text-xs text-slate-400 mt-1 mb-4">{inspectedCar.tagline}</p>

            {/* Telemetry Bars */}
            <div className="space-y-3.5">
              {telemetryRows.map((row) => {
                const basePct = Math.min(100, row.val * 10);
                const deltaPct = Math.min(100 - basePct, Math.max(0, row.delta * 10));
                return (
                  <div key={row.key}>
                    <div className="flex items-center justify-between text-xs font-mono-tabular mb-1.5">
                      <span className="text-slate-300 font-semibold">{row.label}</span>
                      <span>
                        <span className="text-amber-300 font-bold">{row.val}</span>
                        <span className="text-slate-500">/10</span>
                        {row.delta > 0 && (
                          <span className="ml-1.5 text-cyan-300 font-extrabold animate-delta-pulse">
                            +{row.delta}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="relative h-2.5 bg-slate-900 border border-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-300"
                        style={{ width: `${basePct}%` }}
                      />
                      {deltaPct > 0 && (
                        <div
                          className="absolute top-0 h-full bg-cyan-400 animate-delta-pulse"
                          style={{ left: `${basePct}%`, width: `${deltaPct}%` }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Loadout Summary */}
          <div className="mt-4 pt-3 border-t border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-1.5 text-slate-400 shrink-0">
                <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
                {t.primary}
              </span>
              <span className="font-display font-bold text-white truncate">{equippedFront.name}</span>
            </div>
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-1.5 text-slate-400 shrink-0">
                <Flame className="w-3.5 h-3.5 text-rose-400" />
                {t.rearTrap}
              </span>
              <span className="font-display font-bold text-white truncate">{equippedRear.name}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Shield className="w-3.5 h-3.5 text-emerald-400" />
                {t.maxHull}
              </span>
              <span className="font-mono-tabular font-bold text-emerald-300">
                {inspectedCar.maxHp + (saveState.upgrades.armor - 1) * 24} HP
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiClick();
                onClose();
              }}
              className="mt-3 w-full py-2.5 btn-launch text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{t.readyForCombat}</span>
            </button>
          </div>
        </aside>
      </div>

      {/* === TIER 3: NESTED INSPECTION & PURCHASE CONFIRMATION SUB-MODAL === */}
      {subModal && (
        <div
          className="fixed inset-0 z-60 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-layer-in"
          onClick={() => setSubModal(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto tactical-scroll cyber-panel-cyan p-4 sm:p-6 animate-submodal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-cyan-300 tracking-[0.16em] uppercase mb-3">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {t.moduleSpec}
              </span>
              <button
                type="button"
                onClick={() => setSubModal(null)}
                aria-label={t.closeInspection}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {subModal.kind === 'upgrade' && (
              <>
                <h3 className="font-display text-2xl font-bold text-white uppercase">
                  {getUpgradeInfo(subModal.cfg.key, lang).name}
                </h3>
                <p className="text-xs text-slate-300 mt-1 mb-4">
                  {getUpgradeInfo(subModal.cfg.key, lang).statLabel}
                </p>

                <div className="bg-cyan-500/10 border border-cyan-400/35 p-3.5 cyber-chamfer-sm mb-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono-tabular">
                    <span className="text-slate-300">{t.currentLevel}</span>
                    <span className="text-amber-300 font-bold">
                      LVL {subModal.level} / {subModal.cfg.maxLevel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono-tabular">
                    <span className="text-slate-300">{t.projectedGain}</span>
                    <span className="text-cyan-300 font-extrabold text-right">
                      {subModal.isMax
                        ? t.maxOutput
                        : `+${UPGRADE_STAT_IMPACT[subModal.cfg.key].delta} ${t.upgradeDeltaLabels[subModal.cfg.key]}`}
                    </span>
                  </div>
                  <div className="flex gap-1.5 pt-1">
                    {Array.from({ length: subModal.cfg.maxLevel }).map((_, i) => (
                      <div
                        key={i}
                        className={`h-2.5 flex-1 cyber-btn-slant ${
                          i < subModal.level
                            ? 'bg-amber-400'
                            : !subModal.isMax && i === subModal.level
                            ? 'bg-cyan-400 animate-delta-pulse'
                            : 'bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            {subModal.kind === 'frontWeapon' && (
              <>
                <h3 className="font-display text-2xl font-bold text-white uppercase">
                  {getFrontWeaponInfo(subModal.weapon.id, lang).name}
                </h3>
                <p className="text-xs text-slate-300 mt-1 mb-4">
                  {getFrontWeaponInfo(subModal.weapon.id, lang).description}
                </p>

                <div className="bg-cyan-500/10 border border-cyan-400/35 p-3.5 cyber-chamfer-sm mb-4 space-y-2 text-xs font-mono-tabular">
                  <div className="flex justify-between">
                    <span className="text-slate-300">{t.salvoDamage}</span>
                    <span className="text-cyan-300 font-bold">
                      {subModal.weapon.damage * subModal.weapon.pellets} {t.dmg}
                      {subModal.weapon.pellets > 1 ? ` (${subModal.weapon.pellets}x${subModal.weapon.damage})` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">{t.baseAmmoRack}</span>
                    <span className="text-amber-300 font-bold">
                      {subModal.weapon.baseAmmo} {t.rounds}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">{t.deliverySystem}</span>
                    <span className="text-white font-bold uppercase">
                      {subModal.weapon.delivery === 'instant_beam'
                        ? t.deliveryInstant
                        : subModal.weapon.homing
                        ? t.deliveryHoming
                        : t.deliveryBallistic}
                    </span>
                  </div>
                </div>
              </>
            )}

            {subModal.kind === 'rearWeapon' && (
              <>
                <h3 className="font-display text-2xl font-bold text-white uppercase">
                  {getRearWeaponInfo(subModal.weapon.id, lang).name}
                </h3>
                <p className="text-xs text-slate-300 mt-1 mb-4">
                  {getRearWeaponInfo(subModal.weapon.id, lang).description}
                </p>

                <div className="bg-cyan-500/10 border border-cyan-400/35 p-3.5 cyber-chamfer-sm mb-4 space-y-2 text-xs font-mono-tabular">
                  <div className="flex justify-between">
                    <span className="text-slate-300">{t.blastDamage}</span>
                    <span className="text-rose-300 font-bold">
                      {subModal.weapon.damage} {t.dmg}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">{t.trapCapacity}</span>
                    <span className="text-amber-300 font-bold">
                      {subModal.weapon.baseAmmo} {t.charges}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">{t.tacticalEffect}</span>
                    <span className="text-cyan-300 font-bold uppercase">
                      {t.effectNames[subModal.weapon.effect]}
                    </span>
                  </div>
                </div>
              </>
            )}

            {subModal.kind === 'car' && (
              <>
                <h3 className="font-display text-2xl font-bold text-white uppercase">
                  {getCarInfo(subModal.car.id, lang).name}
                </h3>
                <p className="text-xs text-slate-300 mt-1 mb-4">
                  {getCarInfo(subModal.car.id, lang).tagline}
                </p>

                <div className="bg-cyan-500/10 border border-cyan-400/35 p-3.5 cyber-chamfer-sm mb-4 grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                  <div>
                    <span className="text-slate-400 block text-[10px]">{t.speedLabel}</span>
                    <span className="text-amber-300 font-bold">{subModal.car.baseSpeed}/10</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">{t.armorLabel}</span>
                    <span className="text-emerald-300 font-bold">{subModal.car.maxHp} HP</span>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-white/10">
                    <span className="text-slate-400 block text-[10px]">{t.signatureWeapon}</span>
                    <span className="text-cyan-300 font-bold">
                      {getFrontWeaponInfo(subModal.car.defaultFrontWeapon, lang).name}
                    </span>
                  </div>
                </div>
              </>
            )}

            {subModal.kind === 'paint' && (
              <>
                <h3 className="font-display text-2xl font-bold text-white uppercase">
                  {getPaintName(subModal.paint.id, lang)} {t.liverySuffix}
                </h3>
                <p className="text-xs text-slate-300 mt-1 mb-4">{t.liveryDesc}</p>
                <div
                  className="h-12 w-full cyber-chamfer-sm border border-white/20 mb-4"
                  style={{
                    background: `linear-gradient(120deg, ${subModal.paint.primary} 65%, ${subModal.paint.accent} 100%)`,
                  }}
                />
              </>
            )}

            {subModal.kind === 'planet' && (
              <>
                <h3 className="font-display text-2xl font-bold text-white uppercase flex items-center gap-2">
                  <Globe className="w-5 h-5 text-cyan-400" />
                  {getPlanetInfo(subModal.planet.id, lang).name}
                </h3>
                <p className="text-xs text-slate-300 mt-1 mb-4">
                  {getPlanetInfo(subModal.planet.id, lang).subtitle}
                </p>
                <div className="bg-cyan-500/10 border border-cyan-400/35 p-3.5 cyber-chamfer-sm mb-4 text-xs font-mono-tabular flex justify-between">
                  <span className="text-slate-300">{t.champFirstPrize}</span>
                  <span className="text-emerald-400 font-bold">
                    ${subModal.planet.prizeTable[0].toLocaleString()}
                  </span>
                </div>
              </>
            )}

            {/* Layer 3 Action Buttons */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSubModal(null)}
                className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/20 font-display text-xs font-bold uppercase tracking-wider cursor-pointer cyber-btn-slant"
              >
                {t.abort}
              </button>

              {subModal.kind === 'upgrade' && subModal.isMax ? (
                <div className="flex-[2] py-2.5 text-center bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-display text-xs font-bold uppercase tracking-wider cyber-btn-slant">
                  {t.maxLevelInstalled}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={subModal.cost > 0 && saveState.cash < subModal.cost}
                  onClick={handleConfirmSubModal}
                  className={`flex-[2] py-2.5 font-display text-xs font-extrabold uppercase tracking-wider cursor-pointer cyber-btn-slant transition-all flex items-center justify-center gap-1.5 ${
                    subModal.cost === 0 || saveState.cash >= subModal.cost
                      ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>
                    {subModal.cost === 0
                      ? t.equipModule
                      : saveState.cash >= subModal.cost
                      ? `${t.installFor} · $${subModal.cost.toLocaleString()}`
                      : `${t.needCash} $${subModal.cost.toLocaleString()}`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
