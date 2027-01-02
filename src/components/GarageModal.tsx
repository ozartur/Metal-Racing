import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crosshair,
  Flame,
  Globe,
  Info,
  Lightbulb,
  Lock,
  Palette,
  RotateCw,
  Search,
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
  getHeadlightInfo,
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
  HEADLIGHT_OPTIONS,
  HeadlightId,
  HeadlightOption,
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
import {
  getDiscoveredProceduralCatalog,
  probeGlbUrlExists,
  PROCEDURAL_CATEGORIES,
  ProceduralAssetCategory,
  resolveCatalogGlbInfo,
  ResolvedGlbInfo,
  suggestedPathToUrl,
} from '../game/proceduralCatalog';
import { CarShowcase3D } from './CarShowcase3D';
import {
  ProceduralAssetMetrics,
  ProceduralAssetShowcase3D,
} from './ProceduralAssetShowcase3D';

interface GarageModalProps {
  saveState: SaveState;
  testMode?: boolean;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onSelectOrBuyCar: (carId: CarId) => void;
  onSelectOrBuyFrontWeapon: (weaponId: FrontWeaponId) => void;
  onSelectOrBuyRearWeapon: (weaponId: RearWeaponId) => void;
  onSelectOrBuyPaint: (paintId: PaintId) => void;
  onSelectHullFinish?: (finish: HullFinish) => void;
  onSelectOrBuyHeadlight?: (headlightId: HeadlightId) => void;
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
  | { kind: 'headlight'; headlight: HeadlightOption; owned: boolean; cost: number }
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
  testMode = false,
  onBuyUpgrade,
  onSelectOrBuyCar,
  onSelectOrBuyFrontWeapon,
  onSelectOrBuyRearWeapon,
  onSelectOrBuyPaint,
  onSelectHullFinish,
  onSelectOrBuyHeadlight,
  onSelectOrBuyPlanet,
  onClose,
  onShowcaseReady,
}) => {
  const [activeTab, setActiveTab] = useState<GarageTab>('chassis');
  const [chassisFilter, setChassisFilter] = useState<'all' | 'racer' | 'special' | 'procedural'>('all');
  const [inspectCarId, setInspectCarId] = useState<CarId>(saveState.selectedCar);
  const [previewPaintId, setPreviewPaintId] = useState<PaintId>(saveState.selectedPaint);
  const [previewFrontWeaponId, setPreviewFrontWeaponId] = useState<FrontWeaponId>(
    saveState.selectedFrontWeapon,
  );
  const [hullFinish, setHullFinish] = useState<HullFinish>(saveState.hullFinish ?? 'metallic');
  const [previewHeadlightId, setPreviewHeadlightId] = useState<HeadlightId>(
    saveState.selectedHeadlight ?? 'halogen_oem',
  );
  const [demoActive, setDemoActive] = useState(true);
  const [subModal, setSubModal] = useState<SubModalTarget | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'controls' | 'telemetry' | 'hidden'>('controls');

  // Developer Test Mode: automatic procedural 3D asset catalog state
  const proceduralCatalog = useMemo(
    () => (testMode ? getDiscoveredProceduralCatalog() : []),
    [testMode],
  );
  const [procCategory, setProcCategory] = useState<'all' | ProceduralAssetCategory>('all');
  const [procGlbFilter, setProcGlbFilter] = useState<'all' | 'missing' | 'has_glb'>('all');
  const [procSearch, setProcSearch] = useState('');
  const [selectedProcId, setSelectedProcId] = useState<string>('chem_vi_capped_spire');
  const [procAutoRotate, setProcAutoRotate] = useState(true);
  const [procViewMode, setProcViewMode] = useState<'glb' | 'procedural'>('glb');
  const [procMetrics, setProcMetrics] = useState<ProceduralAssetMetrics | null>(null);
  const [liveFoundUrls, setLiveFoundUrls] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<'path' | 'brief' | null>(null);
  const [showProcInfoModal, setShowProcInfoModal] = useState(false);

  const showingProcedural =
    testMode && activeTab === 'chassis' && chassisFilter === 'procedural';

  // Synchronous ground-truth GLB lookup (virtual:3d-assets + REMOTE_PBR_MAP)
  const baseGlbMap = useMemo(() => {
    const map: Record<string, ResolvedGlbInfo> = {};
    for (const item of proceduralCatalog) {
      map[item.id] = resolveCatalogGlbInfo(item);
    }
    return map;
  }, [proceduralCatalog]);

  // Live HEAD check (rejecting SPA text/html) for newly dropped GLBs while dev server runs
  useEffect(() => {
    if (!showingProcedural) return;
    let cancelled = false;
    const missingItems = proceduralCatalog.filter((item) => !baseGlbMap[item.id]?.hasGlb);
    if (missingItems.length === 0) return;

    Promise.all(
      missingItems.map(async (item) => {
        const url = suggestedPathToUrl(item.suggestedGlbPath);
        const ok = await probeGlbUrlExists(url);
        return ok ? ([item.id, url] as const) : null;
      }),
    ).then((results) => {
      if (cancelled) return;
      const found: Record<string, string> = {};
      for (const pair of results) {
        if (pair) found[pair[0]] = pair[1];
      }
      setLiveFoundUrls(found);
    });
    return () => {
      cancelled = true;
    };
  }, [showingProcedural, proceduralCatalog, baseGlbMap]);

  const effectiveGlbMap = useMemo(() => {
    const map: Record<string, ResolvedGlbInfo> = {};
    for (const item of proceduralCatalog) {
      const base = baseGlbMap[item.id];
      if (base?.hasGlb) {
        map[item.id] = base;
      } else if (liveFoundUrls[item.id]) {
        map[item.id] = {
          state: 'drop_detected',
          hasGlb: true,
          resolvedUrl: liveFoundUrls[item.id],
          candidates: [liveFoundUrls[item.id]],
          isRemote: false,
        };
      } else {
        map[item.id] = base ?? {
          state: 'missing',
          hasGlb: false,
          resolvedUrl: null,
          candidates: [],
          isRemote: false,
        };
      }
    }
    return map;
  }, [proceduralCatalog, baseGlbMap, liveFoundUrls]);

  const hasGlbCount = useMemo(
    () => proceduralCatalog.filter((item) => effectiveGlbMap[item.id]?.hasGlb).length,
    [proceduralCatalog, effectiveGlbMap],
  );
  const missingGlbCount = proceduralCatalog.length - hasGlbCount;

  const filteredProcedural = useMemo(() => {
    const q = procSearch.trim().toLowerCase();
    return proceduralCatalog.filter((item) => {
      const glbInfo = effectiveGlbMap[item.id];
      if (procGlbFilter === 'missing' && glbInfo?.hasGlb) return false;
      if (procGlbFilter === 'has_glb' && !glbInfo?.hasGlb) return false;
      if (procCategory !== 'all' && item.category !== procCategory) return false;
      if (!q) return true;
      return (
        item.nameUk.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        item.builderName.toLowerCase().includes(q) ||
        item.whereUsedUk.toLowerCase().includes(q) ||
        item.whereUsedEn.toLowerCase().includes(q) ||
        item.suggestedGlbPath.toLowerCase().includes(q)
      );
    });
  }, [proceduralCatalog, effectiveGlbMap, procGlbFilter, procCategory, procSearch]);

  const activeProcAsset = useMemo(
    () =>
      proceduralCatalog.find((e) => e.id === selectedProcId) ??
      filteredProcedural[0] ??
      proceduralCatalog[0] ??
      null,
    [proceduralCatalog, filteredProcedural, selectedProcId],
  );

  const activeProcGlbInfo: ResolvedGlbInfo | null = activeProcAsset
    ? effectiveGlbMap[activeProcAsset.id] ?? null
    : null;

  // Auto-default preview to real GLB when available, procedural when missing
  useEffect(() => {
    setProcViewMode(activeProcGlbInfo?.hasGlb ? 'glb' : 'procedural');
  }, [activeProcAsset?.id, activeProcGlbInfo?.hasGlb]);

  const autoDetectedCount = useMemo(
    () => proceduralCatalog.filter((e) => e.status === 'auto_detected').length,
    [proceduralCatalog],
  );

  const buildProcImagePrompt = () => {
    if (!activeProcAsset) return '';
    return [
      isUk
        ? 'створи картинку віральну без порушення авторських прав треба для стилю кіберпанк віральні'
        : 'create a viral cyberpunk-style image without any copyright infringement',
      `OBJECT: ${activeProcAsset.nameUk} (${activeProcAsset.nameEn})`,
      procMetrics
        ? `SIZE (m): ${procMetrics.width} x ${procMetrics.height} x ${procMetrics.depth} (${procMetrics.triangles} tris)`
        : '',
      `WHERE USED: ${isUk ? activeProcAsset.whereUsedUk : activeProcAsset.whereUsedEn}`,
      `DESCRIPTION: ${isUk ? activeProcAsset.descriptionUk : activeProcAsset.descriptionEn}`,
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleCopyText = (text: string, key: 'path' | 'brief') => {
    soundEngine.unlock();
    soundEngine.playUiClick('uiClick');
    navigator.clipboard?.writeText(text).catch(() => {
      // ignore clipboard errors in restricted frames
    });
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
  };

  const lang = saveState.language;
  const isUk = lang === 'uk';
  const t = getLocale(lang).garage;

  const inspectedCar = getCarInfo(inspectCarId, lang);
  const equippedFront = getFrontWeaponInfo(saveState.selectedFrontWeapon, lang);
  const equippedRear = getRearWeaponInfo(saveState.selectedRearWeapon, lang);
  const previewFront = getFrontWeaponInfo(previewFrontWeaponId, lang);
  const activeHeadlight = getHeadlightInfo(saveState.selectedHeadlight ?? 'halogen_oem', lang);

  useEffect(() => {
    setPreviewHeadlightId(saveState.selectedHeadlight ?? 'halogen_oem');
  }, [saveState.selectedHeadlight]);

  const switchTab = (next: GarageTab) => {
    if (activeTab !== next) {
      soundEngine.unlock();
      soundEngine.playUiClick('latch');
      setActiveTab(next);
      setSubModal(null);
      if (next !== 'arsenal') {
        setPreviewFrontWeaponId(saveState.selectedFrontWeapon);
      }
      if (next !== 'chassis') {
        setInspectCarId(saveState.selectedCar);
        setPreviewPaintId(saveState.selectedPaint);
      }
      if (next !== 'upgrades') {
        setPreviewHeadlightId(saveState.selectedHeadlight ?? 'halogen_oem');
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
      case 'headlight':
        onSelectOrBuyHeadlight?.(subModal.headlight.id);
        setPreviewHeadlightId(subModal.headlight.id);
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
        {showingProcedural && activeProcAsset ? (
          <ProceduralAssetShowcase3D
            asset={activeProcAsset}
            resolvedGlbUrl={activeProcGlbInfo?.resolvedUrl ?? null}
            viewMode={activeProcGlbInfo?.hasGlb ? procViewMode : 'procedural'}
            autoRotate={procAutoRotate}
            onMetrics={setProcMetrics}
          />
        ) : (
          <CarShowcase3D
            carId={inspectCarId}
            paintId={previewPaintId}
            frontWeaponId={previewFrontWeaponId}
            finish={hullFinish}
            headlightId={previewHeadlightId}
            demoActive={demoActive}
            cameraZoom={activeTab === 'arsenal' ? 6.4 : inspectedCar.showcaseZoom ?? 7.0}
            highlightRoofGun={activeTab === 'arsenal'}
            language={lang}
            onReady={onShowcaseReady}
            onOpenTab={switchTab}
          />
        )}
        <div className="absolute inset-0 pointer-events-none menu-left-vignette" aria-hidden="true" />
        <div className="absolute inset-0 pointer-events-none menu-right-vignette" aria-hidden="true" />
        <div
          className="absolute inset-x-0 top-0 h-24 pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, rgba(6, 10, 18, 0.78) 0%, rgba(6, 10, 18, 0) 100%)',
          }}
          aria-hidden="true"
        />
      </div>

      {/* === DIEGETIC CALLOUT LEADER PINS AROUND 3D VEHICLE (DESKTOP) === */}
      {!showingProcedural && (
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
            <div className="garage-chamfer-card bg-[#0a101d]/55 backdrop-blur-sm pl-3.5 pr-3 py-1.5 text-[10px] font-mono-tabular">
              <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/85 shadow-[0_0_10px_rgba(34,211,238,0.85)]" aria-hidden="true" />
              <div className="text-cyan-300 font-bold uppercase tracking-[0.16em]">{t.roofMount}</div>
              <div className="text-white font-semibold">{previewFront.name}</div>
            </div>
          </div>
        )}

        <div className="absolute bottom-[25%] right-[31%] flex items-center gap-2">
          <div className="garage-chamfer-card bg-[#0a101d]/55 backdrop-blur-sm pl-3.5 pr-3 py-1.5 text-[10px] font-mono-tabular text-right">
            <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/85 shadow-[0_0_10px_rgba(245,158,11,0.85)]" aria-hidden="true" />
            <div className="text-amber-300 font-bold uppercase tracking-[0.16em]">{t.chassisIntegrity}</div>
            <div className="text-white font-semibold">
              {inspectedCar.maxHp + (saveState.upgrades.armor - 1) * 24} HP ·{' '}
              {(hullFinish === 'gloss' ? t.gloss : hullFinish === 'metallic' ? t.metallic : t.matte).toUpperCase()}
            </div>
          </div>
          <svg width="52" height="24" viewBox="0 0 52 24" className="overflow-visible">
            <polyline
              points="0,4 22,18 52,18"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="1.25"
              strokeOpacity="0.8"
            />
            <circle cx="0" cy="4" r="3" fill="#fef08a" />
          </svg>
        </div>
      </div>
      )}

      {/* === TIER 1: TOP COMMAND HEADER BAR (exact match to TitleScreen header) === */}
      <header className="relative z-20 w-full flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 bg-[#060a12]/65 backdrop-blur-sm border-b border-white/10">
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick('uiClick');
              onClose();
            }}
            className="menu-row-chamfer group flex items-center gap-2 min-h-[38px] pl-4 pr-4 py-1.5 bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-100 hover:text-white font-display font-bold text-xs uppercase tracking-[0.14em] cursor-pointer whitespace-nowrap"
          >
            <span
              className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/80 group-hover:bg-amber-300 group-hover:shadow-[0_0_12px_rgba(245,158,11,0.95)] transition-all"
              aria-hidden="true"
            />
            <ChevronLeft className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform shrink-0" />
            <span>{t.exitToCircuit}</span>
          </button>

          <div className="hidden sm:block">
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.22em] text-slate-300/75">
              {t.terminalSub}
            </div>
            <div className="font-display text-sm md:text-base font-extrabold text-white uppercase tracking-wide leading-tight">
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
                className={`group px-4 md:px-5 py-2 font-display text-xs font-bold uppercase tracking-[0.1em] cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'menu-cta-chamfer text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]'
                    : 'menu-row-chamfer bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-200 hover:text-white'
                }`}
              >
                {!active && (
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-slate-300/50 group-hover:bg-amber-400 group-hover:shadow-[0_0_12px_rgba(245,158,11,0.9)] transition-all"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Credits Readout */}
        <div className="order-2 lg:order-3 flex items-center gap-3 sm:gap-4 shrink-0">
          <div className="text-right">
            <div className="text-[9px] sm:text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-slate-400">
              {t.availableCredits}
            </div>
            <div className="font-mono-tabular text-base sm:text-lg md:text-xl font-extrabold text-emerald-400 leading-tight">
              ${saveState.cash.toLocaleString()}
            </div>
          </div>
        </div>
      </header>

      {/* === TIER 2: FRAMELESS LEFT & RIGHT COLUMNS OVER SMOOTH VIGNETTES === */}
      <div className="relative z-20 flex-1 flex flex-col lg:flex-row items-stretch justify-end lg:justify-between gap-2.5 lg:gap-4 px-4 sm:px-6 lg:px-8 pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:py-6 pointer-events-none overflow-hidden">
        {/* Mobile/Tablet compact panel switcher so 3D showcase stays visible above */}
        <div className="lg:hidden pointer-events-auto self-center mt-auto flex items-center gap-1.5 bg-[#060a12]/75 p-1 backdrop-blur-sm border border-white/10">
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
                soundEngine.playUiClick('uiClick');
                setMobilePanel(mode.id);
              }}
              className={`px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap ${
                mobilePanel === mode.id
                  ? 'menu-cta-chamfer text-white'
                  : 'menu-row-chamfer bg-[#0a101d]/40 text-slate-300'
              }`}
            >
              <span className="relative z-10">{mode.label}</span>
            </button>
          ))}
        </div>

        {/* LEFT MODULE STACK — floats directly over menu-left-vignette (no box) */}
        <aside className={`${mobilePanel === 'controls' ? 'flex' : 'hidden'} lg:flex pointer-events-auto w-full lg:w-[345px] max-h-[42dvh] lg:max-h-full bg-[#060a12]/70 lg:bg-transparent backdrop-blur-sm lg:backdrop-blur-none p-2 sm:p-3 lg:p-0 flex-col overflow-hidden`}>
          {activeTab === 'chassis' && (
            <div className="flex flex-col h-full overflow-y-auto tactical-scroll pr-2 space-y-4">
              <div>
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300/90">
                      {showingProcedural
                        ? isUk
                          ? 'ЧЕКЛІСТ 3D / GLB'
                          : '3D / GLB CHECKLIST'
                        : t.selectCombatRig}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-slate-400">
                      {showingProcedural
                        ? `${hasGlbCount} GLB · ${missingGlbCount} ${isUk ? 'ПОТР.' : 'TODO'}${
                            autoDetectedCount > 0 ? ` · +${autoDetectedCount} AUTO` : ''
                          }`
                        : `${saveState.unlockedCars.length}/${CAR_CATALOG.length} ${t.ownedCount}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2" aria-hidden="true">
                    <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                    <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
                  </div>
                </div>

                {/* Category Filter Tabs (ALL / RACERS / SPECIAL [+ 3D ASSETS in Test Mode]) */}
                <div className={`grid ${testMode ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'} gap-1.5 mb-3`}>
                  {(
                    [
                      { id: 'all' as const, label: t.filterAll },
                      { id: 'racer' as const, label: t.filterRacers },
                      { id: 'special' as const, label: t.filterSpecial },
                      ...(testMode
                        ? [
                            {
                              id: 'procedural' as const,
                              label: isUk ? '3D DEV' : '3D DEV',
                            },
                          ]
                        : []),
                    ]
                  ).map((f) => {
                    const active = chassisFilter === f.id;
                    const isDevTab = f.id === 'procedural';
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playUiClick('uiClick');
                          setChassisFilter(f.id);
                        }}
                        className={`menu-row-chamfer group py-1.5 pl-2.5 pr-1.5 font-display text-[10px] font-bold uppercase tracking-[0.09em] cursor-pointer whitespace-nowrap truncate ${
                          active
                            ? isDevTab
                              ? 'bg-emerald-950/80 text-emerald-200'
                              : 'bg-[#0e172a]/85 text-white'
                            : isDevTab
                            ? 'bg-[#071514]/55 hover:bg-emerald-950/75 text-emerald-300/85 hover:text-emerald-200'
                            : 'bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            active
                              ? isDevTab
                                ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.95)]'
                                : 'bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                              : isDevTab
                              ? 'bg-emerald-500/60 group-hover:bg-emerald-300'
                              : 'bg-slate-300/45 group-hover:bg-cyan-400/85'
                          }`}
                          aria-hidden="true"
                        />
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                {showingProcedural ? (
                  <div className="space-y-2.5">
                    {/* Search Input */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={procSearch}
                        onChange={(e) => setProcSearch(e.target.value)}
                        placeholder={isUk ? 'Пошук об’єкта або функції...' : 'Search object or builder...'}
                        className="w-full pl-8 pr-3 py-1.5 bg-[#0a101d]/75 border border-white/10 focus:border-emerald-400/60 outline-none text-xs text-white placeholder:text-slate-500 font-mono-tabular"
                      />
                    </div>

                    {/* Real GLB Status Filter (ALL / TODO / HAS GLB) */}
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'all' as const, label: isUk ? `ВСІ (${proceduralCatalog.length})` : `ALL (${proceduralCatalog.length})` },
                          { id: 'missing' as const, label: isUk ? `БЕЗ GLB (${missingGlbCount})` : `NEED GLB (${missingGlbCount})` },
                          { id: 'has_glb' as const, label: isUk ? `Є GLB (${hasGlbCount})` : `HAS GLB (${hasGlbCount})` },
                        ]
                      ).map((st) => {
                        const active = procGlbFilter === st.id;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setProcGlbFilter(st.id)}
                            className={`px-1.5 py-1 text-[9px] font-mono-tabular font-bold uppercase tracking-wider border cursor-pointer truncate ${
                              active
                                ? st.id === 'has_glb'
                                  ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                                  : st.id === 'missing'
                                  ? 'bg-rose-500/20 border-rose-400/70 text-rose-200'
                                  : 'bg-[#0e172a] border-cyan-400/70 text-white'
                                : 'bg-[#0a101d]/55 border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Category Chips */}
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => setProcCategory('all')}
                        className={`px-2 py-0.5 text-[9px] font-mono-tabular font-bold uppercase tracking-wider border cursor-pointer ${
                          procCategory === 'all'
                            ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                            : 'bg-[#0a101d]/55 border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {isUk ? 'ВСІ' : 'ALL'}
                      </button>
                      {PROCEDURAL_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setProcCategory(cat.id)}
                          className={`px-2 py-0.5 text-[9px] font-mono-tabular font-bold uppercase tracking-wider border cursor-pointer ${
                            procCategory === cat.id
                              ? 'bg-[#0e172a] border-cyan-400/70 text-white'
                              : 'bg-[#0a101d]/55 border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          {isUk ? cat.labelUk : cat.labelEn}
                        </button>
                      ))}
                    </div>

                    {/* Discovered Procedural Objects List */}
                    <div className="space-y-1.5">
                      {filteredProcedural.map((item) => {
                        const isSelected = activeProcAsset?.id === item.id;
                        const glbInfo = effectiveGlbMap[item.id];
                        const isAuto = item.status === 'auto_detected';
                        let statusLabel = isUk ? 'БЕЗ GLB' : 'NO GLB';
                        let statusColor = 'text-rose-300';
                        let barColor = 'bg-rose-400/55 group-hover:bg-rose-300';

                        if (glbInfo?.state === 'bound_local') {
                          statusLabel = 'GLB OK';
                          statusColor = 'text-emerald-300';
                          barColor = 'bg-emerald-400/75 group-hover:bg-emerald-300';
                        } else if (glbInfo?.state === 'bound_remote') {
                          statusLabel = 'GLB RAW';
                          statusColor = 'text-cyan-300';
                          barColor = 'bg-cyan-400/75 group-hover:bg-cyan-300';
                        } else if (glbInfo?.state === 'drop_detected') {
                          statusLabel = isUk ? 'GLB ГОТ.' : 'FOUND';
                          statusColor = 'text-emerald-200';
                          barColor = 'bg-emerald-300';
                        } else if (isAuto) {
                          statusLabel = isUk ? 'АВТО' : 'AUTO';
                          statusColor = 'text-amber-300';
                          barColor = 'bg-amber-400/70 group-hover:bg-amber-300';
                        }

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              soundEngine.unlock();
                              soundEngine.playUiClick();
                              setSelectedProcId(item.id);
                            }}
                            className={`menu-row-chamfer group w-full p-2.5 pl-4 pr-3 text-left cursor-pointer ${
                              isSelected
                                ? glbInfo?.hasGlb
                                  ? 'bg-emerald-950/60 text-white'
                                  : 'bg-[#1a121b]/80 text-white'
                                : 'bg-[#0a101d]/45 hover:bg-[#0e172a]/85 text-slate-200 hover:text-white'
                            }`}
                          >
                            <span
                              className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                                isSelected
                                  ? glbInfo?.hasGlb
                                    ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.95)]'
                                    : 'bg-rose-400 shadow-[0_0_12px_rgba(251,113,133,0.95)]'
                                  : barColor
                              }`}
                              aria-hidden="true"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display text-xs font-bold uppercase tracking-[0.04em] truncate flex items-center gap-1.5">
                                <Box
                                  className={`w-3 h-3 shrink-0 ${
                                    glbInfo?.hasGlb ? 'text-emerald-400' : 'text-cyan-400'
                                  }`}
                                />
                                <span className="truncate">{isUk ? item.nameUk : item.nameEn}</span>
                              </span>
                              <span className={`font-mono-tabular text-[9px] font-bold uppercase shrink-0 ${statusColor}`}>
                                {statusLabel}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] font-mono-tabular text-slate-400 truncate">
                              {glbInfo?.hasGlb
                                ? glbInfo.resolvedUrl?.replace(/^https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/[^/]+\/public/, 'raw:/') ?? item.builderName
                                : item.builderName}
                            </div>
                          </button>
                        );
                      })}
                      {filteredProcedural.length === 0 && (
                        <div className="px-3 py-4 text-center font-mono-tabular text-[11px] text-slate-400">
                          {isUk ? 'Нічого не знайдено' : 'No matching objects'}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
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
                        className={`menu-row-chamfer group p-3 pl-5 pr-4 cursor-pointer ${
                          equipped
                            ? 'bg-[#0e172a]/80 text-white'
                            : inspecting
                            ? 'bg-[#0e172a]/70 text-white'
                            : 'bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-100 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            equipped
                              ? 'bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.95)]'
                              : inspecting
                              ? 'bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                              : 'bg-slate-300/45 group-hover:bg-cyan-400 group-hover:shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-display font-bold text-sm text-white uppercase tracking-[0.06em] truncate">
                              {carInfo.name}
                            </span>
                            {car.isBossCar && (
                              <span className="shrink-0 px-1.5 py-0.5 bg-white/8 text-fuchsia-300 font-mono-tabular text-[9px] font-bold uppercase tracking-wider">
                                {lang === 'uk' ? 'БОС' : 'BOSS'}
                              </span>
                            )}
                            {isSpec && (
                              <span className="shrink-0 px-1.5 py-0.5 bg-white/8 text-cyan-300 font-mono-tabular text-[9px] font-bold uppercase tracking-wider">
                                {t.specialBadge}
                              </span>
                            )}
                          </div>
                          {equipped ? (
                            <span className="font-mono-tabular text-[10px] font-extrabold text-emerald-400 tracking-wider shrink-0">
                              {t.active}
                            </span>
                          ) : owned ? (
                            <span className="font-mono-tabular text-[10px] font-bold text-cyan-300 tracking-wider shrink-0">
                              {t.owned}
                            </span>
                          ) : isBossLocked ? (
                            <span className="font-mono-tabular text-[10px] font-bold text-fuchsia-300 flex items-center gap-1 shrink-0">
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
                          <div className="mt-2 w-full py-1.5 px-2.5 bg-[#060a12]/60 text-fuchsia-200 font-mono-tabular text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                            <Lock className="w-3 h-3 shrink-0 text-fuchsia-300" />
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
                            className="menu-cta-chamfer mt-2.5 w-full py-2 px-4 flex items-center justify-between text-white font-display text-[11px] font-extrabold uppercase tracking-[0.1em] cursor-pointer"
                          >
                            <span className="relative z-10 drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
                              {t.inspectUnlock}
                            </span>
                            <span className="relative z-10 menu-cta-badge px-2 py-0.5 bg-[#0b0e14]/80 border border-amber-200/40 text-amber-200 font-mono-tabular text-[10px] font-extrabold">
                              ${car.price.toLocaleString()}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                )}
              </div>

              {/* Hull Coating & Finish (locked for police units) */}
              {!showingProcedural && (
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
                            soundEngine.playUiClick('dial');
                            setHullFinish(mode);
                            onSelectHullFinish?.(mode);
                          }}
                          className={`menu-row-chamfer group pl-2.5 pr-2 py-0.5 text-[10px] font-mono-tabular font-bold uppercase cursor-pointer ${
                            hullFinish === mode
                              ? 'bg-[#0e172a]/85 text-white'
                              : 'bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-400 hover:text-white'
                          }`}
                        >
                          <span
                            className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                              hullFinish === mode
                                ? 'bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.9)]'
                                : 'bg-slate-300/40 group-hover:bg-cyan-400/80'
                            }`}
                            aria-hidden="true"
                          />
                          {mode === 'gloss' ? t.gloss : mode === 'metallic' ? t.metallic : t.matte}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {inspectCarId === 'spec_police_chopper' || inspectCarId === 'spec_police_car' ? (
                  <div className="garage-chamfer-card pl-4 pr-3 py-2.5 bg-[#0a101d]/45 flex items-center gap-2 text-[11px] font-mono-tabular uppercase tracking-wider text-slate-300">
                    <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/75" aria-hidden="true" />
                    <Lock className="w-3.5 h-3.5 shrink-0 text-cyan-400" />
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
                            soundEngine.playUiClick('dial');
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
                          className={`h-10 menu-cta-badge border flex flex-col items-center justify-center cursor-pointer transition-all ${
                            selected
                              ? 'border-amber-300 scale-105 shadow-[0_0_16px_rgba(245,158,11,0.55)]'
                              : isPureBlack
                              ? 'border-slate-500/70 hover:border-amber-400/70'
                              : 'border-white/20 hover:border-amber-400/70'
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
              )}
            </div>
          )}

          {activeTab === 'upgrades' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-y-auto tactical-scroll pr-2">
              <div className="mb-3 shrink-0">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300/90">
                    {t.perfTuning}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-cyan-300">{t.clickToInspect}</span>
                </div>
                <div className="flex items-center gap-2" aria-hidden="true">
                  <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                  <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
                </div>
              </div>

              <div className="space-y-2 shrink-0">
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
                        soundEngine.playUiClick('measure');
                        setSubModal({
                          kind: 'upgrade',
                          cfg,
                          level,
                          cost: nextCost,
                          isMax,
                        });
                      }}
                      className="menu-row-chamfer group w-full text-left p-3 pl-5 pr-4 bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-100 hover:text-white cursor-pointer"
                    >
                      <span
                        className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                          isMax
                            ? 'bg-emerald-400/85 group-hover:bg-emerald-300 group-hover:shadow-[0_0_12px_rgba(52,211,153,0.95)]'
                            : 'bg-amber-400/80 group-hover:bg-amber-300 group-hover:shadow-[0_0_12px_rgba(245,158,11,0.95)]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm text-white uppercase tracking-[0.06em]">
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
                            className={`h-2 flex-1 ${
                              i < level ? 'garage-stat-fill' : 'bg-[#0a101d]/80'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="text-[10px] font-mono-tabular text-cyan-300 mt-2 tracking-wide">
                        {isMax ? t.peakOutput : `LVL ${level}/${cfg.maxLevel} · ${t.inspectDelta} ►`}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Dedicated Headlight Optics Shop Section inside 02. TUNING */}
              <div
                className="mt-4 pt-3.5 border-t border-white/10 shrink-0 pb-2"
                onMouseLeave={() => {
                  if (!subModal) {
                    setPreviewHeadlightId(saveState.selectedHeadlight ?? 'halogen_oem');
                  }
                }}
              >
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300 flex items-center gap-1.5">
                    <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
                    {t.headlightOpticsSection}
                  </span>
                  <span className="font-mono-tabular text-[9px] font-bold text-cyan-300 tracking-wider">
                    {t.hoverPreviewHint} · {getHeadlightInfo(previewHeadlightId, lang).kelvin}K
                  </span>
                </div>
                <div className="flex items-center gap-2 mb-2.5" aria-hidden="true">
                  <div className="h-[2px] flex-1 bg-gradient-to-r from-cyan-400/80 via-amber-400/40 to-transparent" />
                  <div className="w-10 h-[4px] menu-stripe-accent opacity-75" />
                </div>

                <div className="space-y-2">
                  {HEADLIGHT_OPTIONS.map((opt) => {
                    const unlockedList = saveState.unlockedHeadlights ?? ['halogen_oem'];
                    const owned = unlockedList.includes(opt.id) || opt.price === 0;
                    const equipped = (saveState.selectedHeadlight ?? 'halogen_oem') === opt.id;
                    const previewing = previewHeadlightId === opt.id;
                    const canAfford = saveState.cash >= opt.price;
                    const hInfo = getHeadlightInfo(opt.id, lang);

                    return (
                      <div
                        key={opt.id}
                        role="button"
                        tabIndex={0}
                        onMouseEnter={() => {
                          setPreviewHeadlightId(opt.id);
                        }}
                        onFocus={() => {
                          setPreviewHeadlightId(opt.id);
                        }}
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playUiClick('dial');
                          setPreviewHeadlightId(opt.id);
                          setSubModal({
                            kind: 'headlight',
                            headlight: opt,
                            owned,
                            cost: owned ? 0 : opt.price,
                          });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setPreviewHeadlightId(opt.id);
                            setSubModal({
                              kind: 'headlight',
                              headlight: opt,
                              owned,
                              cost: owned ? 0 : opt.price,
                            });
                          }
                        }}
                        className={`menu-row-chamfer group relative w-full text-left p-3 pl-4 pr-3 cursor-pointer transition-all ${
                          equipped
                            ? 'bg-[#0e172a]/85 text-white'
                            : previewing
                            ? 'bg-[#0e172a]/75 text-white'
                            : 'bg-[#0a101d]/45 hover:bg-[#0e172a]/80 text-slate-200 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            equipped
                              ? 'bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.95)]'
                              : previewing
                              ? 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)]'
                              : 'bg-slate-400/40 group-hover:bg-cyan-400'
                          }`}
                          aria-hidden="true"
                        />

                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-white/50 shrink-0"
                              style={{
                                background: opt.swatchHex,
                                boxShadow: `0 0 12px ${opt.swatchHex}`,
                              }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="font-display font-bold text-xs text-white uppercase tracking-[0.05em] truncate">
                                {hInfo.name}
                              </div>
                              <div className="font-mono-tabular text-[10px] text-amber-300/90">
                                {opt.kelvin}K · {Math.round(opt.rangeScale * 100)}% {t.beamReach.toLowerCase()}
                              </div>
                            </div>
                          </div>

                          <span className="font-mono-tabular text-xs font-extrabold text-emerald-400 shrink-0">
                            {opt.price === 0 ? t.freeLabel : `$${opt.price.toLocaleString()}`}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-400 mt-1.5 leading-snug line-clamp-2">
                          {hInfo.description}
                        </p>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="font-mono-tabular text-[9px] uppercase tracking-wider text-emerald-300/90">
                            {t.antiGlareOptic}
                          </span>

                          {equipped ? (
                            <span className="px-2.5 py-1 bg-amber-500/20 border border-amber-400/45 text-amber-200 font-display text-[10px] font-extrabold uppercase tracking-[0.09em]">
                              {t.equippedOptic}
                            </span>
                          ) : owned ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                soundEngine.unlock();
                                soundEngine.playUiClick('dial');
                                setPreviewHeadlightId(opt.id);
                                onSelectOrBuyHeadlight?.(opt.id);
                              }}
                              className="px-3 py-1 bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/55 text-cyan-200 hover:text-white font-display text-[10px] font-extrabold uppercase tracking-[0.09em] cursor-pointer transition-colors"
                            >
                              {t.equipOptic}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={(e) => {
                                e.stopPropagation();
                                soundEngine.unlock();
                                if (!canAfford) return;
                                setPreviewHeadlightId(opt.id);
                                onSelectOrBuyHeadlight?.(opt.id);
                              }}
                              className={`px-3 py-1 font-display text-[10px] font-extrabold uppercase tracking-[0.09em] transition-all flex items-center gap-1 ${
                                canAfford
                                  ? 'menu-cta-chamfer text-white cursor-pointer'
                                  : 'bg-slate-800/80 border border-white/10 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <Lock className="w-2.5 h-2.5 relative z-10" />
                              <span className="relative z-10">
                                {canAfford
                                  ? `${t.buyOptic} · $${opt.price.toLocaleString()}`
                                  : `${t.needCash} $${opt.price.toLocaleString()}`}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'arsenal' && (
            <div className="flex flex-col h-full overflow-y-auto tactical-scroll pr-2 space-y-4">
              <div>
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300/90">
                      {t.primaryOrdnance}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-cyan-300">{t.turretLive}</span>
                  </div>
                  <div className="flex items-center gap-2" aria-hidden="true">
                    <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                    <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
                  </div>
                </div>

                <div className="space-y-1.5">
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
                          soundEngine.playUiClick('lock');
                          setPreviewFrontWeaponId(fw.id);
                          setSubModal({
                            kind: 'frontWeapon',
                            weapon: fw,
                            owned,
                            cost: owned ? 0 : fw.price,
                          });
                        }}
                        className={`menu-row-chamfer group w-full text-left p-3 pl-5 pr-4 cursor-pointer ${
                          equipped || previewing
                            ? 'bg-[#0e172a]/80 text-white'
                            : 'bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-100 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            equipped
                              ? 'bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.95)]'
                              : previewing
                              ? 'bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                              : 'bg-slate-300/45 group-hover:bg-cyan-400 group-hover:shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm text-white uppercase tracking-[0.06em]">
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
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300/90">
                      {t.rearTraps}
                    </span>
                  </div>
                  <div className="h-[2px] bg-gradient-to-r from-fuchsia-500/80 via-fuchsia-500/25 to-transparent" aria-hidden="true" />
                </div>

                <div className="space-y-1.5">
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
                          soundEngine.playUiClick('lid');
                          setSubModal({
                            kind: 'rearWeapon',
                            weapon: rw,
                            owned,
                            cost: owned ? 0 : rw.price,
                          });
                        }}
                        className={`menu-row-chamfer group w-full text-left p-3 pl-5 pr-4 cursor-pointer ${
                          equipped
                            ? 'bg-[#1a1029]/80 text-white'
                            : 'bg-[#0a101d]/40 hover:bg-[#1a1029]/80 text-slate-100 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            equipped
                              ? 'bg-fuchsia-400 shadow-[0_0_12px_rgba(217,70,239,0.95)]'
                              : 'bg-slate-300/45 group-hover:bg-fuchsia-400 group-hover:shadow-[0_0_12px_rgba(217,70,239,0.95)]'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm text-white uppercase tracking-[0.06em]">
                            {rwInfo.name}
                          </span>
                          <span
                            className={`font-mono-tabular text-xs font-extrabold shrink-0 ${
                              equipped ? 'text-fuchsia-300' : owned ? 'text-emerald-400' : 'text-cyan-300'
                            }`}
                          >
                            {equipped ? t.equipped : owned ? t.owned : `$${rw.price.toLocaleString()}`}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400 mt-1.5">
                          <span>
                            {t.dmg} {rw.damage} · {t.ammo} {rw.baseAmmo}
                          </span>
                          <span className="text-fuchsia-300">{t.inspectPayload} ►</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'circuits' && (
            <div className="flex flex-col h-full overflow-y-auto tactical-scroll pr-2">
              <div className="mb-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300/90">
                    {t.planetaryCircuits}
                  </span>
                  <span className="font-mono-tabular text-[10px] text-slate-400">
                    {saveState.unlockedPlanets.length}/{PLANETS.length} {t.activeCount}
                  </span>
                </div>
                <div className="flex items-center gap-2" aria-hidden="true">
                  <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                  <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
                </div>
              </div>

              <div className="space-y-1.5">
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
                      className={`menu-row-chamfer group w-full text-left p-3 pl-5 pr-4 cursor-pointer ${
                        selected
                          ? 'bg-[#0e172a]/80 text-white'
                          : 'bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-100 hover:text-white'
                      }`}
                    >
                      <span
                        className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                          selected
                            ? 'bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.95)]'
                            : 'bg-slate-300/45 group-hover:bg-cyan-400 group-hover:shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-12 shrink-0 bg-[#060a12]/80 border border-white/10 p-1">
                          <TrackPreviewSvg preview={preview} strokeHex={strokeHex} unlocked={unlocked} compact />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-sm text-white uppercase tracking-[0.06em]">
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
        <div className="hidden lg:flex flex-col items-center justify-end pb-1 pointer-events-none">
          <div className="flex items-center gap-3 pl-4 pr-2 py-1.5 bg-[#060a12]/65 backdrop-blur-sm border border-white/10 pointer-events-auto">
            <span className="font-mono-tabular text-[10px] tracking-[0.14em] uppercase text-slate-300/90">
              {t.orbitHint}
            </span>
            {showingProcedural && activeProcGlbInfo?.hasGlb && (
              <button
                type="button"
                onClick={() => setProcViewMode((m) => (m === 'glb' ? 'procedural' : 'glb'))}
                className={`menu-row-chamfer group flex items-center gap-1.5 pl-3 pr-2.5 py-1 text-[10px] font-mono-tabular font-bold uppercase tracking-wider cursor-pointer ${
                  procViewMode === 'glb'
                    ? 'bg-emerald-950/85 text-emerald-200'
                    : 'bg-amber-950/75 text-amber-200'
                }`}
              >
                <span
                  className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                    procViewMode === 'glb'
                      ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                      : 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.95)]'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {procViewMode === 'glb'
                    ? isUk
                      ? 'ПОКАЗ: GLB'
                      : 'VIEW: GLB'
                    : isUk
                    ? 'ПОКАЗ: РЕЗЕРВ'
                    : 'VIEW: FALLBACK'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                showingProcedural ? setProcAutoRotate((v) => !v) : setDemoActive((v) => !v)
              }
              className={`menu-row-chamfer group flex items-center gap-1.5 pl-3 pr-2.5 py-1 text-[10px] font-mono-tabular font-bold uppercase tracking-wider cursor-pointer ${
                (showingProcedural ? procAutoRotate : demoActive)
                  ? 'bg-[#0e172a]/85 text-cyan-200'
                  : 'bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-400 hover:text-white'
              }`}
            >
              <span
                className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                  (showingProcedural ? procAutoRotate : demoActive)
                    ? 'bg-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.95)]'
                    : 'bg-slate-300/40 group-hover:bg-cyan-400'
                }`}
                aria-hidden="true"
              />
              {showingProcedural ? (
                <>
                  <RotateCw className="w-3 h-3" />
                  <span>{procAutoRotate ? (isUk ? 'АВТООБЕРТ' : 'AUTO-SPIN') : (isUk ? 'ПАУЗА' : 'PAUSED')}</span>
                </>
              ) : (
                <>
                  <Zap className="w-3 h-3" />
                  <span>{demoActive ? t.nitroLive : t.idle}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* RIGHT LIVE TELEMETRY OR GLB SPEC CARD — floats directly over menu-right-vignette */}
        <aside className={`${mobilePanel === 'telemetry' ? 'flex' : 'hidden'} lg:flex pointer-events-auto w-full lg:w-[330px] max-h-[42dvh] lg:max-h-full bg-[#060a12]/70 lg:bg-transparent backdrop-blur-sm lg:backdrop-blur-none p-2 sm:p-3 lg:p-0 flex-col justify-between overflow-y-auto tactical-scroll`}>
          {showingProcedural && activeProcAsset ? (
            <div className="flex flex-col h-full justify-between gap-4">
              <div className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300">
                      {isUk ? 'СТАТУС ТА GLB СПЕЦИФІКАЦІЯ' : 'GLB STATUS & SPEC'}
                    </span>
                    <span
                      className={`font-mono-tabular text-[10px] tracking-wider uppercase font-bold ${
                        activeProcGlbInfo?.state === 'bound_local' || activeProcGlbInfo?.state === 'drop_detected'
                          ? 'text-emerald-300'
                          : activeProcGlbInfo?.state === 'bound_remote'
                          ? 'text-cyan-300'
                          : 'text-rose-300'
                      }`}
                    >
                      {activeProcGlbInfo?.state === 'bound_local'
                        ? isUk
                          ? 'GLB ПІДКЛЮЧЕНО'
                          : 'GLB BOUND (LOCAL)'
                        : activeProcGlbInfo?.state === 'bound_remote'
                        ? isUk
                          ? 'GLB (GITHUB RAW)'
                          : 'GLB (GITHUB RAW)'
                        : activeProcGlbInfo?.state === 'drop_detected'
                        ? isUk
                          ? 'ЗНАЙДЕНО НОВИЙ GLB'
                          : 'NEW GLB DETECTED'
                        : isUk
                        ? 'БЕЗ GLB МОДЕЛІ'
                        : 'NO GLB FILE'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2" aria-hidden="true">
                    <div className="h-[2px] flex-1 bg-gradient-to-r from-emerald-400/85 via-cyan-400/35 to-transparent" />
                    <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
                  </div>
                </div>

                <div>
                  <h2 className="font-display text-xl font-extrabold text-white uppercase tracking-[0.04em] leading-tight">
                    {isUk ? activeProcAsset.nameUk : activeProcAsset.nameEn}
                  </h2>
                  <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                    {isUk ? activeProcAsset.descriptionUk : activeProcAsset.descriptionEn}
                  </p>
                </div>

                <div className="garage-chamfer-card bg-[#0a101d]/60 p-3 pl-4 space-y-2 text-[11px] font-mono-tabular relative">
                  <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/80" aria-hidden="true" />
                  <div>
                    <div className="text-[9px] uppercase tracking-[0.16em] text-slate-400">
                      {isUk ? 'Де використовується' : 'Where used'}
                    </div>
                    <div className="text-slate-100 mt-0.5 leading-snug">
                      {isUk ? activeProcAsset.whereUsedUk : activeProcAsset.whereUsedEn}
                    </div>
                  </div>
                  <div className="pt-1.5 border-t border-white/10">
                    <div className="text-[9px] uppercase tracking-[0.16em] text-slate-400">
                      {isUk ? 'Код / функція' : 'Source / Builder'}
                    </div>
                    <div className="text-cyan-300 text-[10px] break-all mt-0.5">
                      {activeProcAsset.sourceFile} · {activeProcAsset.builderName}
                    </div>
                  </div>
                  <div className="pt-1.5 border-t border-white/10">
                    <div className="text-[9px] uppercase tracking-[0.16em] text-slate-400">
                      {isUk ? 'Геометрія зараз' : 'Current Geometry'}
                    </div>
                    <div className="text-slate-200 text-[10px] mt-0.5">
                      {activeProcAsset.geometryHint}
                    </div>
                  </div>
                </div>

                {procMetrics && (
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono-tabular">
                    <div className="bg-[#0a101d]/60 border border-white/10 p-2.5">
                      <div className="text-[9px] uppercase text-slate-400">
                        {isUk ? 'Розмір (Ш × В × Г)' : 'Size (W × H × D)'}
                      </div>
                      <div className="text-amber-300 font-bold mt-0.5">
                        {procMetrics.width} × {procMetrics.height} × {procMetrics.depth} м
                      </div>
                    </div>
                    <div className="bg-[#0a101d]/60 border border-white/10 p-2.5">
                      <div className="text-[9px] uppercase text-slate-400">
                        {isUk ? 'Полігони / Меші' : 'Tris / Meshes'}
                      </div>
                      <div className="text-cyan-300 font-bold mt-0.5">
                        {procMetrics.triangles.toLocaleString()} / {procMetrics.meshes}
                      </div>
                    </div>
                  </div>
                )}

                <div
                  className={`bg-[#0a101d]/70 border p-3 ${
                    activeProcGlbInfo?.hasGlb ? 'border-emerald-400/45' : 'border-rose-400/35'
                  }`}
                >
                  <div
                    className={`text-[9px] font-mono-tabular uppercase tracking-[0.16em] ${
                      activeProcGlbInfo?.hasGlb ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {activeProcGlbInfo?.hasGlb
                      ? activeProcGlbInfo.isRemote
                        ? isUk
                          ? 'Реальний GLB (GitHub Raw PBR)'
                          : 'Verified GLB (GitHub Raw PBR)'
                        : isUk
                        ? 'Реальний локальний GLB файл'
                        : 'Verified Local GLB File'
                      : isUk
                      ? 'Куди покласти новий GLB файл'
                      : 'Drop New GLB File Here'}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-white break-all mt-1">
                    {activeProcGlbInfo?.resolvedUrl ?? activeProcAsset.suggestedGlbPath}
                  </div>
                  {procMetrics?.glbLoadFailed && (
                    <div className="mt-1.5 text-[10px] font-mono-tabular text-rose-300">
                      {isUk
                        ? 'Помилка завантаження GLB — показано резервну процедурну модель.'
                        : 'GLB failed to load — showing procedural fallback.'}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('uiClick');
                    setShowProcInfoModal(true);
                  }}
                  className="menu-row-chamfer w-full py-2.5 px-4 flex items-center justify-between bg-[#0e172a]/85 hover:bg-cyan-950/80 text-white text-xs font-display font-bold uppercase tracking-wider cursor-pointer"
                >
                  <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400" aria-hidden="true" />
                  <span>{isUk ? 'ІНФО' : 'INFO'}</span>
                  <Info className="w-3.5 h-3.5 text-cyan-300" />
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyText(activeProcAsset.suggestedGlbPath, 'path')}
                  className="menu-row-chamfer w-full py-2.5 px-4 flex items-center justify-between bg-[#0e172a]/85 hover:bg-emerald-950/80 text-white text-xs font-display font-bold uppercase tracking-wider cursor-pointer"
                >
                  <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-emerald-400" aria-hidden="true" />
                  <span>
                    {copiedKey === 'path'
                      ? isUk
                        ? 'ШЛЯХ СКОПІЙОВАНО'
                        : 'PATH COPIED'
                      : isUk
                      ? 'КОПІЮВАТИ ШЛЯХ GLB'
                      : 'COPY GLB PATH'}
                  </span>
                  <Copy className="w-3.5 h-3.5 text-emerald-300" />
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyText(buildProcImagePrompt(), 'brief')}
                  className="menu-cta-chamfer w-full py-3 px-4 flex items-center justify-between text-white text-xs font-display font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  <span className="relative z-10">
                    {copiedKey === 'brief'
                      ? isUk
                        ? 'ТЗ СКОПІЙОВАНО!'
                        : 'BRIEF COPIED!'
                      : isUk
                      ? 'КОПІЮВАТИ ТЗ ДЛЯ 3D'
                      : 'COPY 3D SPEC BRIEF'}
                  </span>
                  <Copy className="relative z-10 w-3.5 h-3.5 text-amber-200" />
                </button>
              </div>
            </div>
          ) : (
          <>
          <div>
            <div className="mb-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300/90">
                  {t.chassisTelemetry}
                </span>
                <span className="font-mono-tabular text-[10px] text-slate-400 tracking-wider">
                  {saveState.selectedCar === inspectCarId ? t.activeRigTag : t.previewTag}
                </span>
              </div>
              <div className="flex items-center gap-2" aria-hidden="true">
                <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
              </div>
            </div>

            <h2 className="font-display text-xl md:text-2xl font-extrabold text-white uppercase tracking-[0.04em] leading-tight">
              {inspectedCar.name}
            </h2>
            <p className="text-xs text-slate-400 mt-1 mb-5">{inspectedCar.tagline}</p>

            {/* Telemetry Bars */}
            <div className="space-y-4">
              {telemetryRows.map((row) => {
                const basePct = Math.min(100, row.val * 10);
                const deltaPct = Math.min(100 - basePct, Math.max(0, row.delta * 10));
                return (
                  <div key={row.key}>
                    <div className="flex items-center justify-between text-[11px] font-mono-tabular mb-1.5 tracking-wider">
                      <span className="text-slate-300 font-semibold">{row.label}</span>
                      <span>
                        <span className="text-amber-200 font-bold">{row.val}</span>
                        <span className="text-slate-500">/10</span>
                        {row.delta > 0 && (
                          <span className="ml-1.5 text-cyan-300 font-extrabold animate-delta-pulse">
                            +{row.delta}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="relative h-2.5 garage-stat-track overflow-hidden">
                      <div
                        className="h-full garage-stat-fill transition-all duration-300"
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
          <div className="mt-4 pt-3.5 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-1.5 text-slate-400 shrink-0">
                <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
                {t.primary}
              </span>
              <span className="font-display font-bold text-white truncate">{equippedFront.name}</span>
            </div>
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-1.5 text-slate-400 shrink-0">
                <Flame className="w-3.5 h-3.5 text-fuchsia-400" />
                {t.rearTrap}
              </span>
              <span className="font-display font-bold text-white truncate">{equippedRear.name}</span>
            </div>
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-1.5 text-slate-400 shrink-0">
                <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
                {t.headlightLabel}
              </span>
              <span className="font-display font-bold text-white truncate flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/35 shrink-0"
                  style={{ background: activeHeadlight.swatchHex, boxShadow: `0 0 8px ${activeHeadlight.swatchHex}` }}
                  aria-hidden="true"
                />
                {activeHeadlight.name}
              </span>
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
                soundEngine.playUiClick('confirm');
                onClose();
              }}
              className="menu-cta-chamfer group mt-4 w-full py-3.5 sm:py-4 pl-6 pr-4 flex items-center justify-between text-left cursor-pointer"
            >
              <span className="relative z-10 font-display text-base sm:text-[17px] font-extrabold uppercase tracking-[0.09em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
                {t.readyForCombat}
              </span>
              <span className="relative z-10 menu-cta-badge flex items-center gap-0.5 px-2.5 py-1 bg-[#0b0e14]/80 border border-amber-200/40 text-amber-200 font-mono-tabular text-[10px] font-extrabold tracking-widest group-hover:bg-[#0b0e14] transition-colors">
                <span>ENTER</span>
                <ChevronRight className="w-3 h-3 text-amber-300" />
              </span>
            </button>
          </div>
          </>
          )}
        </aside>
      </div>

      {/* === TIER 3: NESTED INSPECTION & PURCHASE CONFIRMATION SUB-MODAL === */}
      {subModal && (
        <div
          className="fixed inset-0 z-60 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-layer-in"
          onClick={() => setSubModal(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto tactical-scroll garage-modal-shell p-4 sm:p-6 animate-submodal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-amber-300 tracking-[0.2em] uppercase mb-2">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {t.moduleSpec}
              </span>
              <button
                type="button"
                onClick={() => setSubModal(null)}
                aria-label={t.closeInspection}
                className="p-1 text-slate-400 hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 mb-3" aria-hidden="true">
              <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
              <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
            </div>

            {subModal.kind === 'upgrade' && (
              <>
                <h3 className="font-display text-2xl font-bold text-white uppercase">
                  {getUpgradeInfo(subModal.cfg.key, lang).name}
                </h3>
                <p className="text-xs text-slate-300 mt-1 mb-4">
                  {getUpgradeInfo(subModal.cfg.key, lang).statLabel}
                </p>

                <div className="relative garage-chamfer-card bg-[#0a101d]/55 p-3.5 pl-4 mb-4 space-y-2.5">
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                    aria-hidden="true"
                  />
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
                        className={`h-2.5 flex-1 ${
                          i < subModal.level
                            ? 'garage-stat-fill'
                            : !subModal.isMax && i === subModal.level
                            ? 'bg-cyan-400 animate-delta-pulse'
                            : 'bg-[#0a101d]/80'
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

                <div className="relative garage-chamfer-card bg-[#0a101d]/55 p-3.5 pl-4 mb-4 space-y-2 text-xs font-mono-tabular">
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                    aria-hidden="true"
                  />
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

                <div className="relative garage-chamfer-card bg-[#0a101d]/55 p-3.5 pl-4 mb-4 space-y-2 text-xs font-mono-tabular">
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-fuchsia-400 shadow-[0_0_10px_rgba(217,70,239,0.5)]"
                    aria-hidden="true"
                  />
                  <div className="flex justify-between">
                    <span className="text-slate-300">{t.blastDamage}</span>
                    <span className="text-fuchsia-300 font-bold">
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

                <div className="relative garage-chamfer-card bg-[#0a101d]/55 p-3.5 pl-4 mb-4 grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                    aria-hidden="true"
                  />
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
                  className="h-12 w-full garage-chamfer-card border border-white/15 mb-4"
                  style={{
                    background: `linear-gradient(120deg, ${subModal.paint.primary} 65%, ${subModal.paint.accent} 100%)`,
                  }}
                />
              </>
            )}

            {subModal.kind === 'headlight' && (
              <>
                <h3 className="font-display text-2xl font-bold text-white uppercase flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-amber-300" />
                  {getHeadlightInfo(subModal.headlight.id, lang).name} {t.headlightSuffix}
                </h3>
                <p className="text-xs text-slate-300 mt-1 mb-4">
                  {getHeadlightInfo(subModal.headlight.id, lang).description}
                </p>
                <div
                  className="h-9 w-full garage-chamfer-card border border-white/15 mb-4"
                  style={{
                    background: `linear-gradient(90deg, ${subModal.headlight.leftHex} 0%, ${subModal.headlight.swatchHex} 50%, ${subModal.headlight.rightHex} 100%)`,
                  }}
                />
                <div className="relative garage-chamfer-card bg-[#0a101d]/55 p-3.5 pl-4 mb-4 grid grid-cols-3 gap-2 text-xs font-mono-tabular">
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="text-slate-400 block text-[10px]">{t.colorTemp}</span>
                    <span className="text-amber-300 font-bold">{subModal.headlight.kelvin}K</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">{t.beamReach}</span>
                    <span className="text-cyan-300 font-bold">
                      {Math.round(subModal.headlight.rangeScale * 100)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">{t.antiGlareOptic}</span>
                    <span className="text-emerald-300 font-bold">{t.antiGlareActive}</span>
                  </div>
                </div>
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
                <div className="relative garage-chamfer-card bg-[#0a101d]/55 p-3.5 pl-4 mb-4 text-xs font-mono-tabular flex justify-between">
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                    aria-hidden="true"
                  />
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
                className="flex-1 py-2.5 pl-4 pr-4 menu-row-chamfer group bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-200 hover:text-white font-display text-xs font-bold uppercase tracking-[0.12em] cursor-pointer"
              >
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-slate-300/50 group-hover:bg-slate-200 transition-colors"
                  aria-hidden="true"
                />
                {t.abort}
              </button>

              {subModal.kind === 'upgrade' && subModal.isMax ? (
                <div className="relative flex-[2] py-2.5 pl-4 pr-4 text-center garage-chamfer-card bg-emerald-500/18 text-emerald-200 font-display text-xs font-bold uppercase tracking-[0.12em]">
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]"
                    aria-hidden="true"
                  />
                  {t.maxLevelInstalled}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={subModal.cost > 0 && saveState.cash < subModal.cost}
                  onClick={handleConfirmSubModal}
                  className={`flex-[2] py-2.5 font-display text-xs font-extrabold uppercase tracking-[0.1em] transition-all flex items-center justify-center gap-1.5 ${
                    subModal.cost === 0 || saveState.cash >= subModal.cost
                      ? 'menu-cta-chamfer text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)] cursor-pointer'
                      : 'garage-chamfer-card bg-slate-800/80 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Wrench className="relative z-10 w-3.5 h-3.5" />
                  <span className="relative z-10">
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

      {/* === DEVELOPER 3D ASSET INFO & PROMPT MODAL === */}
      {showProcInfoModal && showingProcedural && activeProcAsset && (
        <div
          className="fixed inset-0 z-60 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-layer-in"
          onClick={() => setShowProcInfoModal(false)}
        >
          <div
            className="w-full max-w-xl max-h-[90dvh] overflow-y-auto tactical-scroll garage-modal-shell p-4 sm:p-6 animate-submodal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-cyan-300 tracking-[0.2em] uppercase mb-2">
              <span className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />
                {isUk ? 'ІНФО ПРО ОБʼЄКТ ТА ПРОМТ' : 'OBJECT INFO & PROMPT'}
              </span>
              <button
                type="button"
                onClick={() => setShowProcInfoModal(false)}
                aria-label={isUk ? 'Закрити інфо' : 'Close info'}
                className="p-1 text-slate-400 hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2 mb-3" aria-hidden="true">
              <div className="h-[2px] flex-1 bg-gradient-to-r from-cyan-400/85 via-cyan-400/35 to-transparent" />
              <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
            </div>

            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white uppercase leading-tight">
                  {isUk ? activeProcAsset.nameUk : activeProcAsset.nameEn}
                </h3>
                <p className="text-[11px] font-mono-tabular text-slate-400 mt-0.5">
                  {isUk ? activeProcAsset.nameEn : activeProcAsset.nameUk}
                </p>
              </div>
              <span
                className={`shrink-0 px-2 py-1 text-[10px] font-mono-tabular font-bold uppercase tracking-wider border ${
                  activeProcGlbInfo?.hasGlb
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                }`}
              >
                {activeProcGlbInfo?.hasGlb
                  ? activeProcGlbInfo.isRemote
                    ? 'GLB RAW'
                    : activeProcGlbInfo.state === 'drop_detected'
                    ? isUk
                      ? 'GLB ГОТ.'
                      : 'GLB NEW'
                    : 'GLB OK'
                  : isUk
                  ? 'БЕЗ GLB'
                  : 'NO GLB'}
              </span>
            </div>

            <div className="relative garage-chamfer-card bg-[#0a101d]/55 p-3.5 pl-4 mb-4 space-y-2 text-[11px]">
              <span
                className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                aria-hidden="true"
              />
              <div>
                <div className="text-[9px] font-mono-tabular uppercase tracking-widest text-slate-400">
                  {isUk ? 'Де використовується' : 'Where Used'}
                </div>
                <div className="text-slate-100 mt-0.5">
                  {isUk ? activeProcAsset.whereUsedUk : activeProcAsset.whereUsedEn}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-white/10 font-mono-tabular">
                <div>
                  <div className="text-[9px] uppercase tracking-widest text-slate-400">
                    {isUk ? 'Розмір (Ш × В × Г)' : 'Size (W × H × D)'}
                  </div>
                  <div className="text-amber-300 font-bold mt-0.5">
                    {procMetrics
                      ? `${procMetrics.width} × ${procMetrics.height} × ${procMetrics.depth} ${isUk ? 'м' : 'm'}`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[9px] uppercase tracking-widest text-slate-400">
                    {isUk ? 'Полігони / Меші' : 'Triangles / Meshes'}
                  </div>
                  <div className="text-cyan-300 font-bold mt-0.5">
                    {procMetrics ? `${procMetrics.triangles} / ${procMetrics.meshes}` : '—'}
                  </div>
                </div>
              </div>
              <div className="pt-1.5 border-t border-white/10 font-mono-tabular">
                <div className="text-[9px] uppercase tracking-widest text-slate-400">
                  {isUk ? 'Код / Функція (для розробника)' : 'Code / Builder (dev only)'}
                </div>
                <div className="text-cyan-200 break-all mt-0.5">
                  {activeProcAsset.sourceFile} · {activeProcAsset.builderName}
                </div>
              </div>
              <div className="pt-1.5 border-t border-white/10 font-mono-tabular">
                <div className="text-[9px] uppercase tracking-widest text-slate-400">
                  {activeProcGlbInfo?.hasGlb
                    ? isUk
                      ? 'Підключений GLB'
                      : 'Resolved GLB'
                    : isUk
                    ? 'Цільовий шлях GLB'
                    : 'Target GLB Path'}
                </div>
                <div
                  className={`break-all mt-0.5 ${
                    activeProcGlbInfo?.hasGlb ? 'text-emerald-200' : 'text-rose-200'
                  }`}
                >
                  {activeProcGlbInfo?.resolvedUrl ?? activeProcAsset.suggestedGlbPath}
                </div>
              </div>
            </div>

            <div className="mb-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-mono-tabular uppercase tracking-widest text-amber-300 font-bold">
                  {isUk ? 'Готовий промт для ШІ (без шляхів до файлів)' : 'Ready AI Prompt (no file paths)'}
                </span>
              </div>
              <pre className="garage-chamfer-card bg-[#050912]/90 border border-white/10 p-3.5 text-[11px] font-mono-tabular text-slate-100 whitespace-pre-wrap break-words leading-relaxed">
                {buildProcImagePrompt()}
              </pre>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowProcInfoModal(false)}
                className="flex-1 py-2.5 pl-4 pr-4 menu-row-chamfer group bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-200 hover:text-white font-display text-xs font-bold uppercase tracking-[0.12em] cursor-pointer"
              >
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-slate-300/50 group-hover:bg-slate-200 transition-colors"
                  aria-hidden="true"
                />
                {isUk ? 'ЗАКРИТИ' : 'CLOSE'}
              </button>
              <button
                type="button"
                onClick={() => handleCopyText(buildProcImagePrompt(), 'brief')}
                className="flex-[2] py-2.5 px-4 menu-cta-chamfer text-white font-display text-xs font-extrabold uppercase tracking-[0.1em] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Copy className="relative z-10 w-3.5 h-3.5 text-amber-200" />
                <span className="relative z-10">
                  {copiedKey === 'brief'
                    ? isUk
                      ? 'ПРОМТ СКОПІЙОВАНО!'
                      : 'PROMPT COPIED!'
                    : isUk
                    ? 'КОПІЮВАТИ ПРОМТ'
                    : 'COPY PROMPT'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
