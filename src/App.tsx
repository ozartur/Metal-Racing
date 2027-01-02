import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Sparkles, Wrench } from 'lucide-react';
import { CareerMapScreen } from './components/CareerMapScreen';
import { DevInspectorOverlay } from './components/DevInspectorOverlay';
import { GalaxyPlanetsScreen } from './components/GalaxyPlanetsScreen';
import { GameHud } from './components/GameHud';
import { GarageModal } from './components/GarageModal';
import { InterplanetaryCutscene } from './components/InterplanetaryCutscene';
import { PauseModal } from './components/PauseModal';
import { PilotSettingsModal } from './components/PilotSettingsModal';
import { GraphicsSettings, loadGraphicsSettings } from './game/graphicsSettings';
import { PostRaceCascade } from './components/PostRaceCascade';
import { RaceBriefingScreen } from './components/RaceBriefingScreen';
import { GAMEPLAY_TIPS } from './components/RaceLoadingScreen';
import type { RaceLoadProgress } from './game/engine';
import { BlackTransitionScreen } from './components/BlackTransitionScreen';
import { StudioSplashScreen } from './components/StudioSplashScreen';
import { TitleIntroOverlay } from './components/TitleIntroOverlay';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { RockRacingEngine } from './game/engine';
import { yieldFrame } from './game/sceneLifecycle';
import {
  getCarInfo,
  getContractInfo,
  getFrontWeaponInfo,
  getHeadlightInfo,
  getLocale,
  getPaintName,
  getPlanetInfo,
  getRearWeaponInfo,
  getUpgradeInfo,
} from './game/i18n';
import {
  CAR_CATALOG,
  CarId,
  CareerWorldId,
  CONTRACT_CATALOG,
  ContractId,
  FRONT_WEAPONS,
  FrontWeaponId,
  GamePhase,
  HEADLIGHT_OPTIONS,
  HeadlightId,
  HudSnapshot,
  HullFinish,
  inferLaunchedWorlds,
  Language,
  loadMenuBackdropPlanetId,
  PAINT_OPTIONS,
  PaintId,
  PLANETS,
  PlanetId,
  saveMenuBackdropPlanetId,
  REAR_WEAPONS,
  RearWeaponId,
  SaveState,
  SPECIAL_CAR_IDS,
  UPGRADE_CONFIGS,
  UpgradeLevels,
} from './game/types';

const SAVE_KEY = 'rock_carnage_save_v2';

type ScreenId =
  | 'title'
  | 'galaxy_map'
  | 'career_map'
  | 'briefing'
  | 'garage'
  | 'settings'
  | 'playing'
  | 'post_race';

const DEFAULT_SAVE: SaveState = {
  cash: 600,
  wins: 0,
  takedowns: 0,
  selectedCar: 'dirt_devil',
  unlockedCars: ['dirt_devil', ...SPECIAL_CAR_IDS],
  selectedPlanet: 'chem_vi',
  unlockedPlanets: ['chem_vi', 'drakonis', 'aegir_ice_canyon', 'luna_crater', 'new_mojave'],
  selectedPaint: 'crimson',
  unlockedPaints: ['crimson', 'obsidian'],
  hullFinish: 'metallic',
  selectedHeadlight: 'halogen_oem',
  unlockedHeadlights: ['halogen_oem'],
  selectedFrontWeapon: 'plasma',
  unlockedFrontWeapons: ['plasma'],
  selectedRearWeapon: 'mine',
  unlockedRearWeapons: ['mine'],
  upgrades: {
    engine: 1,
    tires: 1,
    armor: 1,
    weapons: 1,
    nitro: 1,
  },
  pilotName: 'ACE DRIVER',
  selectedContract: 'takedowns_2',
  contractsCompleted: 0,
  planetProgress: {
    chem_vi: { wins: 0, bestPlace: null, races: 0 },
    drakonis: { wins: 0, bestPlace: null, races: 0 },
    rust_gorge: { wins: 0, bestPlace: null, races: 0 },
    cryo_spire: { wins: 0, bestPlace: null, races: 0 },
    canyon_monolith: { wins: 0, bestPlace: null, races: 0 },
    pine_hollow: { wins: 0, bestPlace: null, races: 0 },
    mist_timberline: { wins: 0, bestPlace: null, races: 0 },
    saguaro_dunes: { wins: 0, bestPlace: null, races: 0 },
    red_dust_storm: { wins: 0, bestPlace: null, races: 0 },
    frost_pines: { wins: 0, bestPlace: null, races: 0 },
    neon_metropolis: { wins: 0, bestPlace: null, races: 0 },
    fog_downtown: { wins: 0, bestPlace: null, races: 0 },
    midnight_glacier: { wins: 0, bestPlace: null, races: 0 },
    black_ridge_night: { wins: 0, bestPlace: null, races: 0 },
    terra_apex_boss: { wins: 0, bestPlace: null, races: 0 },
    aegir_ice_canyon: { wins: 0, bestPlace: null, races: 0 },
    luna_crater: { wins: 0, bestPlace: null, races: 0 },
    mare_tranquil: { wins: 0, bestPlace: null, races: 0 },
    helios_ring: { wins: 0, bestPlace: null, races: 0 },
    he3_refinery: { wins: 0, bestPlace: null, races: 0 },
    shackleton_ice: { wins: 0, bestPlace: null, races: 0 },
    tycho_basalt: { wins: 0, bestPlace: null, races: 0 },
    deep_relay: { wins: 0, bestPlace: null, races: 0 },
    apollo_dock: { wins: 0, bestPlace: null, races: 0 },
    mare_tranquil_rev: { wins: 0, bestPlace: null, races: 0 },
    cryo_rift: { wins: 0, bestPlace: null, races: 0 },
    kepler_domes: { wins: 0, bestPlace: null, races: 0 },
    helios_ring_rev: { wins: 0, bestPlace: null, races: 0 },
    selene_spire: { wins: 0, bestPlace: null, races: 0 },
    he3_refinery_rev: { wins: 0, bestPlace: null, races: 0 },
    tycho_basalt_rev: { wins: 0, bestPlace: null, races: 0 },
    gantry_orbit: { wins: 0, bestPlace: null, races: 0 },
    kepler_domes_rev: { wins: 0, bestPlace: null, races: 0 },
    deep_relay_rev: { wins: 0, bestPlace: null, races: 0 },
    luna_citadel_boss: { wins: 0, bestPlace: null, races: 0 },
    new_mojave: { wins: 0, bestPlace: null, races: 0 },
    olympus_domes: { wins: 0, bestPlace: null, races: 0 },
    marineris_rift: { wins: 0, bestPlace: null, races: 0 },
    iron_foundry: { wins: 0, bestPlace: null, races: 0 },
    elevator_ring: { wins: 0, bestPlace: null, races: 0 },
    obsidian_core: { wins: 0, bestPlace: null, races: 0 },
    phobos_plains: { wins: 0, bestPlace: null, races: 0 },
    tharsis_frost: { wins: 0, bestPlace: null, races: 0 },
    olympus_domes_rev: { wins: 0, bestPlace: null, races: 0 },
    marineris_rift_rev: { wins: 0, bestPlace: null, races: 0 },
    emerald_corridor: { wins: 0, bestPlace: null, races: 0 },
    caldera_foundry: { wins: 0, bestPlace: null, races: 0 },
    iron_foundry_rev: { wins: 0, bestPlace: null, races: 0 },
    phobos_plains_rev: { wins: 0, bestPlace: null, races: 0 },
    tharsis_frost_rev: { wins: 0, bestPlace: null, races: 0 },
    ares_olympus_boss: { wins: 0, bestPlace: null, races: 0 },
    kronos_citadel_gate: { wins: 0, bestPlace: null, races: 0 },
    kronos_ice_ring: { wins: 0, bestPlace: null, races: 0 },
    kronos_storm_eye: { wins: 0, bestPlace: null, races: 0 },
    kronos_hyper_rail: { wins: 0, bestPlace: null, races: 0 },
    kronos_shipyard: { wins: 0, bestPlace: null, races: 0 },
    kronos_prism_spire: { wins: 0, bestPlace: null, races: 0 },
    kronos_turbine_deck: { wins: 0, bestPlace: null, races: 0 },
    kronos_void_arch: { wins: 0, bestPlace: null, races: 0 },
    kronos_sky_bridges: { wins: 0, bestPlace: null, races: 0 },
    kronos_frost_shard: { wins: 0, bestPlace: null, races: 0 },
    kronos_tesla_ridge: { wins: 0, bestPlace: null, races: 0 },
    kronos_golden_arc: { wins: 0, bestPlace: null, races: 0 },
    kronos_freight_bay: { wins: 0, bestPlace: null, races: 0 },
    kronos_crystal_vein: { wins: 0, bestPlace: null, races: 0 },
    kronos_storm_archon: { wins: 0, bestPlace: null, races: 0 },
    kronos_aurora_belt: { wins: 0, bestPlace: null, races: 0 },
    kronos_monolith_spire: { wins: 0, bestPlace: null, races: 0 },
    kronos_ion_maelstrom: { wins: 0, bestPlace: null, races: 0 },
    kronos_chrono_rail: { wins: 0, bestPlace: null, races: 0 },
    kronos_dreadnought_yard: { wins: 0, bestPlace: null, races: 0 },
    kronos_obsidian_prism: { wins: 0, bestPlace: null, races: 0 },
    kronos_vortex_stators: { wins: 0, bestPlace: null, races: 0 },
    kronos_eclipse_gate: { wins: 0, bestPlace: null, races: 0 },
    kronos_celestial_arch: { wins: 0, bestPlace: null, races: 0 },
    kronos_cryo_comet: { wins: 0, bestPlace: null, races: 0 },
    kronos_lightning_anvil: { wins: 0, bestPlace: null, races: 0 },
    kronos_solar_slingshot: { wins: 0, bestPlace: null, races: 0 },
    kronos_leviathan_dock: { wins: 0, bestPlace: null, races: 0 },
    kronos_starlight_vein: { wins: 0, bestPlace: null, races: 0 },
    kronos_magma_turbine: { wins: 0, bestPlace: null, races: 0 },
    kronos_nexus_abyss: { wins: 0, bestPlace: null, races: 0 },
    kronos_imperial_crown: { wins: 0, bestPlace: null, races: 0 },
    kronos_omega_sovereign: { wins: 0, bestPlace: null, races: 0 },
  },
  defeatedBosses: [],
  bestTimes: {},
  claimedRewards: [],
  launchedWorlds: ['terra_prime'],
  language: 'en',
};

function loadSaveState(): SaveState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const rawUnlockedPlanets: PlanetId[] =
      Array.isArray(parsed.unlockedPlanets) && parsed.unlockedPlanets.length > 0
        ? parsed.unlockedPlanets
        : ['chem_vi', 'drakonis', 'aegir_ice_canyon', 'luna_crater', 'new_mojave', 'kronos_citadel_gate'];
    const mergedUnlockedPlanets = Array.from(
      new Set<PlanetId>([...rawUnlockedPlanets, 'aegir_ice_canyon', 'luna_crater', 'new_mojave', 'kronos_citadel_gate']),
    );
    const rawUnlockedCars: CarId[] =
      Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0
        ? parsed.unlockedCars
        : ['dirt_devil'];
    const mergedUnlockedCars = Array.from(
      new Set<CarId>([...rawUnlockedCars, ...SPECIAL_CAR_IDS]),
    );
    const mergedProgress = {
      ...DEFAULT_SAVE.planetProgress,
      ...(parsed.planetProgress ?? {}),
    };
    const mergedBosses = Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : [];
    const mergedLaunchedWorlds = inferLaunchedWorlds({
      launchedWorlds: Array.isArray(parsed.launchedWorlds) ? parsed.launchedWorlds : ['terra_prime'],
      planetProgress: mergedProgress,
      defeatedBosses: mergedBosses,
    });
    const cleanedUnlockedPlanets = mergedLaunchedWorlds.includes('kronos_v')
      ? mergedUnlockedPlanets
      : mergedUnlockedPlanets.filter((id) => {
          if (id === 'kronos_omega_sovereign' || id === 'kronos_imperial_crown') {
            return (mergedProgress[id]?.wins ?? 0) > 0;
          }
          return true;
        });
    const parsedSelectedPlanet = parsed.selectedPlanet ?? DEFAULT_SAVE.selectedPlanet;
    const selectedCfg = PLANETS.find((p) => p.id === parsedSelectedPlanet);
    const selectedWorld = selectedCfg?.worldId ?? 'terra_prime';
    const safeSelectedPlanet: PlanetId = mergedLaunchedWorlds.includes(selectedWorld)
      ? parsedSelectedPlanet
      : 'chem_vi';
    const finalUnlockedCars = [...mergedUnlockedCars];
    for (const p of PLANETS) {
      if (!p.isBossDuel || !p.bossRewardCarId) continue;
      if (mergedBosses.includes(p.id) || (mergedProgress[p.id]?.wins ?? 0) > 0) {
        if (!finalUnlockedCars.includes(p.bossRewardCarId)) {
          finalUnlockedCars.push(p.bossRewardCarId);
        }
      }
    }
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      selectedPlanet: safeSelectedPlanet,
      upgrades: {
        ...DEFAULT_SAVE.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      planetProgress: mergedProgress,
      defeatedBosses: mergedBosses,
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
      claimedRewards: Array.isArray(parsed.claimedRewards) ? parsed.claimedRewards : [],
      launchedWorlds: mergedLaunchedWorlds,
      unlockedCars: finalUnlockedCars,
      unlockedPlanets: cleanedUnlockedPlanets,
      unlockedPaints:
        Array.isArray(parsed.unlockedPaints) && parsed.unlockedPaints.length > 0
          ? Array.from(new Set([...parsed.unlockedPaints, 'obsidian']))
          : ['crimson', 'obsidian'],
      hullFinish:
        parsed.hullFinish === 'gloss' || parsed.hullFinish === 'metallic' || parsed.hullFinish === 'matte'
          ? parsed.hullFinish
          : 'metallic',
      unlockedHeadlights: (() => {
        const valid = new Set(HEADLIGHT_OPTIONS.map((h) => h.id));
        const raw = Array.isArray(parsed.unlockedHeadlights)
          ? parsed.unlockedHeadlights.filter((id): id is HeadlightId => valid.has(id))
          : [];
        return Array.from(new Set<HeadlightId>(['halogen_oem', ...raw]));
      })(),
      selectedHeadlight: (() => {
        const valid = new Set(HEADLIGHT_OPTIONS.map((h) => h.id));
        return parsed.selectedHeadlight && valid.has(parsed.selectedHeadlight)
          ? parsed.selectedHeadlight
          : 'halogen_oem';
      })(),
      unlockedFrontWeapons:
        Array.isArray(parsed.unlockedFrontWeapons) && parsed.unlockedFrontWeapons.length > 0
          ? parsed.unlockedFrontWeapons
          : ['plasma'],
      unlockedRearWeapons:
        Array.isArray(parsed.unlockedRearWeapons) && parsed.unlockedRearWeapons.length > 0
          ? parsed.unlockedRearWeapons
          : ['mine'],
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

function buildTestModeSave(language: Language): SaveState {
  const maxUpgrades: UpgradeLevels = {
    engine: 5,
    tires: 5,
    armor: 5,
    weapons: 5,
    nitro: 5,
  };
  return {
    ...DEFAULT_SAVE,
    cash: 99_999_999,
    pilotName: language === 'uk' ? 'ТЕСТ ПІЛОТ' : 'TEST PILOT',
    selectedCar: 'omega_archon',
    unlockedCars: CAR_CATALOG.map((c) => c.id),
    selectedPlanet: 'new_mojave',
    unlockedPlanets: PLANETS.map((p) => p.id),
    selectedPaint: 'cobalt',
    unlockedPaints: PAINT_OPTIONS.map((p) => p.id),
    selectedHeadlight: 'led_pure',
    unlockedHeadlights: HEADLIGHT_OPTIONS.map((h) => h.id),
    unlockedFrontWeapons: FRONT_WEAPONS.map((w) => w.id),
    unlockedRearWeapons: REAR_WEAPONS.map((w) => w.id),
    upgrades: maxUpgrades,
    launchedWorlds: ['terra_prime', 'luna_ix', 'ares_iv', 'kronos_v'],
    language,
  };
}

interface ToastItem {
  id: number;
  title: string;
  detail: string;
  tone: 'amber' | 'cyan' | 'emerald';
}

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RockRacingEngine | null>(null);
  const returnPhaseRef = useRef<GamePhase>('title');
  const toastIdRef = useRef(1);
  const normalSaveBackupRef = useRef<SaveState | null>(null);
  const lastLoadTipRef = useRef(-1);
  const transitioningRef = useRef(false);
  const transitionFadeTimerRef = useRef<number>(0);
  const garageReadyResolveRef = useRef<(() => void) | null>(null);
  const screenStackRef = useRef<ScreenId[]>(['title']);

  const [saveState, setSaveState] = useState<SaveState>(() => loadSaveState());
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(() =>
    loadGraphicsSettings(),
  );
  const [testMode, setTestMode] = useState(false);
  const [devMode, setDevMode] = useState(false);
  const [screenStack, setScreenStack] = useState<ScreenId[]>(['title']);
  const [activeCareerWorld, setActiveCareerWorld] = useState<CareerWorldId>('terra_prime');
  const [activeCutscene, setActiveCutscene] = useState<{
    from: CareerWorldId;
    to: CareerWorldId;
  } | null>(null);
  const [bootStage, setBootStage] = useState<'splash' | 'loading' | 'ready'>('splash');
  const bootStartedRef = useRef(false);
  const bootStageRef = useRef<'splash' | 'loading' | 'ready'>('splash');
  bootStageRef.current = bootStage;
  const [transition, setTransition] = useState<{
    visible: boolean;
    fadingOut: boolean;
    progress?: number;
    statusText?: string;
    hintText?: string;
  }>({ visible: false, fadingOut: false });
  const [muted, setMuted] = useState(false);
  const [introMuted, setIntroMuted] = useState(() => soundEngine.isIntroCutsceneMuted());
  const [musicTrackIdx, setMusicTrackIdx] = useState(() => soundEngine.getMenuThemeTrackIdx());
  const [menuThemeTrackIdx, setMenuThemeTrackIdx] = useState(() => soundEngine.getMenuThemeTrackIdx());
  const [menuBackdropId, setMenuBackdropId] = useState<PlanetId>(() => loadMenuBackdropPlanetId());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastSettlement, setLastSettlement] = useState<{
    contract: ContractId;
    passed: boolean;
    bonus: number;
    unlockedNextPlanet?: PlanetId;
    bossRewardText?: string;
  }>({ contract: 'none', passed: false, bonus: 0 });

  const activeScreen = screenStack[screenStack.length - 1] ?? 'title';
  screenStackRef.current = screenStack;

  const navigateTo = useCallback((screen: ScreenId) => {
    setScreenStack((prev) => {
      if (prev[prev.length - 1] === screen) return prev;
      return [...prev, screen];
    });
  }, []);

  const replaceStack = useCallback((stack: ScreenId[]) => {
    setScreenStack(stack.length > 0 ? stack : ['title']);
  }, []);

  const pushToast = useCallback((title: string, detail: string, tone: ToastItem['tone'] = 'cyan') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, title, detail, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const gfx = loadGraphicsSettings();
    return {
      phase: 'title',
      planetId: 'chem_vi',
      planetName: PLANETS[0].name,
      place: 4,
      totalRacers: 4,
      lap: 1,
      totalLaps: 3,
      countdown: -1,
      cash: saveState.cash,
      raceEarnings: 0,
      prizeCash: 0,
      playerWrecks: 0,
      raceElapsedSec: 0,
      speedKmh: 0,
      gear: 1,
      rpmRatio: 0,
      hp: 100,
      maxHp: 100,
      nitro: 100,
      jumpCharge: 100,
      empCharge: 100,
      driftCharge: 0,
      isMiniTurbo: false,
      photoFinish: false,
      rockets: 8,
      maxRockets: 8,
      mines: 4,
      maxMines: 4,
      frontWeaponName: FRONT_WEAPONS[0].name,
      rearWeaponName: REAR_WEAPONS[0].name,
      isDrifting: false,
      isBoosting: false,
      isAirborne: false,
      wrongWay: false,
      takedowns: 0,
      strikePoints: 0,
      chopperReady: false,
      chopperActive: 'none',
      musicTrackIdx: -1,
      cameraMode: 'cockpit',
      minimapPath: '',
      minimapDots: [],
      callout: null,
      bombAlert: null,
      threatAlert: null,
      routeChangerPrompt: null,
      cinematic: { active: false, mode: null, caption: '', tone: 'amber' },
      titleIntro: {
        active: gfx.introEnabled,
        sceneIndex: gfx.introEnabled ? 0 : 4,
        progress: gfx.introEnabled ? 0 : 1,
        blackAlpha: gfx.introEnabled ? 0.35 : 0,
        titleText: gfx.introEnabled ? 'TERRA PRIME · 02:40' : '',
        subtitleText: '',
      },
      standings: [],
    };
  });

  useEffect(() => {
    document.documentElement.lang = saveState.language;
    soundEngine.setLanguage(saveState.language);
    if (testMode) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saveState));
    } catch {
      // Ignore quota errors
    }
  }, [saveState, testMode]);

  const syncCashFromEngine = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const liveCash = engine.getCash();
    setSaveState((prev) => ({ ...prev, cash: liveCash }));
  }, []);

  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return;

    const initial = loadSaveState();
    const engine = new RockRacingEngine(
      container,
      initial,
      (snapshot) => {
        setHud(snapshot);
      },
      (requestedPhase) => {
        if (requestedPhase === 'shop') {
          returnPhaseRef.current = 'playing';
          const liveCash = engine.getCash();
          setSaveState((prev) => ({ ...prev, cash: liveCash }));
          void runSceneTransitionRef.current?.({ target: 'garage' });
          return;
        }
        if (requestedPhase === 'raceFinish') {
          setScreenStack(['title', 'galaxy_map', 'career_map', 'briefing', 'post_race']);
        }
        if (requestedPhase === 'raceFinish' || requestedPhase === 'paused') {
          const liveCash = engine.getCash();
          const liveTakedowns = engine.getTakedowns();
          setSaveState((prev) => ({
            ...prev,
            cash: liveCash,
            takedowns: prev.takedowns + (requestedPhase === 'raceFinish' ? liveTakedowns : 0),
          }));
        }
      },
      { deferBoot: true },
    );

    engine.setOnIntroComplete(() => {
      void runSceneTransitionRef.current?.({ target: 'title' });
    });

    soundEngine.setTrackChangeListener((idx) => {
      setMusicTrackIdx(idx);
      setHud((prev) => (prev.musicTrackIdx === idx ? prev : { ...prev, musicTrackIdx: idx }));
    });
    engineRef.current = engine;
    return () => {
      window.clearTimeout(transitionFadeTimerRef.current);
      engine.setOnIntroComplete(undefined);
      soundEngine.setTrackChangeListener(null);
      garageReadyResolveRef.current?.();
      garageReadyResolveRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // IMMUTABLE GLOBAL 4-PHASE CINEMATIC LOADING & J-CUT AUDIO CONSTANTS
  // (Applies permanently to Cold Boot -> Intro, Intro -> Menu, Menu <-> Garage, Menu/Garage -> Race, Race -> Menu)
  const JCUT_AUDIO_FADE_OUT_SEC = 0.8;
  const JCUT_SETTLE_BUFFER_MS = 3500;
  const JCUT_AUDIO_FADE_IN_SEC = 1.5;
  const JCUT_VISUAL_FADE_IN_MS = 800;

  const runJCutSettlePhase = useCallback(
    async (
      audioMode: 'intro' | 'menu' | 'garage' | 'race',
      engine: RockRacingEngine | null,
      statusText?: string,
      progress?: number,
      hintText?: string,
    ) => {
      if (statusText !== undefined) {
        setTransition({
          visible: true,
          fadingOut: false,
          progress,
          statusText,
          hintText,
        });
      }
      // Phase 3 J-Cut Pre-Lap: Incoming music fades IN over 1.5s RIGHT AT THE START of the 3.5s dark settle curtain
      soundEngine.startSceneMusicJCut(audioMode, JCUT_AUDIO_FADE_IN_SEC);
      setMusicTrackIdx(soundEngine.getCurrentTrackIdx());

      const settleStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
      let warmupCount = 0;
      let slowFrameHit = false;
      while ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - settleStart < JCUT_SETTLE_BUFFER_MS) {
        if (warmupCount < 3 && !slowFrameHit) {
          const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
          engine?.renderWarmupFrame();
          const dtMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
          warmupCount += 1;
          if (dtMs > 120) slowFrameHit = true;
          await new Promise<void>((resolve) => {
            window.setTimeout(() => {
              window.requestAnimationFrame(() => resolve());
            }, 0);
          });
        } else {
          await new Promise<void>((resolve) => {
            window.setTimeout(resolve, 60);
          });
        }
      }
    },
    [],
  );

  // Stage 1 -> Stage 2 -> Stage 3 Cold-Boot Startup Sequence (Immutable 4-Phase J-Cut Pipeline)
  const handleStudioSplashComplete = useCallback(async () => {
    if (bootStartedRef.current) return;
    bootStartedRef.current = true;
    setBootStage('loading');

    const engine = engineRef.current;
    const uk = saveState.language === 'uk';
    setTransition({
      visible: true,
      fadingOut: false,
      progress: 0,
      statusText: uk ? 'ІНІЦІАЛІЗАЦІЯ...' : 'INITIALIZING...',
    });

    // Phase 1: Instant solid black LOADING... curtain + smooth fade-out of any outgoing audio
    await Promise.all([
      soundEngine.fadeOutMusic(JCUT_AUDIO_FADE_OUT_SEC),
      (async () => {
        await yieldFrame();
        await yieldFrame();
      })(),
    ]);

    // Phase 2: Full preload & shader compilation behind black screen
    let introActive = false;
    if (engine) {
      introActive = await engine.prepareColdBootIntroAsync((info) => {
        setTransition({
          visible: true,
          fadingOut: false,
          progress: info.progress,
          statusText: info.statusText,
        });
      });
      await yieldFrame();
    }

    // Phase 3: Mandatory 3.5s GPU settle buffer + J-Cut audio pre-lap (1.5s fade-in in the dark)
    await runJCutSettlePhase(
      introActive ? 'intro' : 'menu',
      engine,
      uk ? 'СИНХРОНІЗАЦІЯ СЦЕНИ...' : 'SYNCHRONIZING SCENE...',
      1,
    );

    if (engine) {
      // Launch visual cutscene/menu from exact frame 0 right as the black curtain begins cross-dissolving
      engine.launchColdBoot({ deferMusic: true });
      setMusicTrackIdx(soundEngine.getCurrentTrackIdx());
    }

    // Phase 4: Smooth 0.8s visual cross-dissolve
    setBootStage('ready');
    setTransition((prev) => ({ ...prev, progress: 1, fadingOut: true }));
    window.clearTimeout(transitionFadeTimerRef.current);
    transitionFadeTimerRef.current = window.setTimeout(() => {
      setTransition({ visible: false, fadingOut: false });
    }, JCUT_VISUAL_FADE_IN_MS);
  }, [runJCutSettlePhase, saveState.language]);

  // Evaluate Sponsor Contract & Sector Medals on Race Finish
  const prevPhaseRef = useRef<GamePhase>('title');
  useEffect(() => {
    if (prevPhaseRef.current !== 'raceFinish' && hud.phase === 'raceFinish') {
      const contractId = saveState.selectedContract;
      const spec = CONTRACT_CATALOG.find((c) => c.id === contractId);
      const passed =
        contractId === 'takedowns_2'
          ? hud.takedowns >= 2
          : contractId === 'no_wrecks'
          ? hud.playerWrecks === 0
          : contractId === 'podium_1'
          ? hud.place === 1
          : false;
      const bonus = passed && spec ? spec.bonusCash : 0;

      if (bonus > 0) {
        engineRef.current?.awardBonusCash(bonus);
        const toastT = getLocale(saveState.language).toasts;
        const cInfo = getContractInfo(contractId, saveState.language);
        pushToast(toastT.contractCleared, `${cInfo.name} +$${bonus.toLocaleString()}`, 'emerald');
      }

      const finishedCfg = PLANETS.find((p) => p.id === hud.planetId);
      let unlockedNextPlanet: PlanetId | undefined;
      let bossRewardText: string | undefined;

      if (hud.place === 1 && finishedCfg) {
        const sameWorldTracks = PLANETS.filter(
          (p) => (p.worldId ?? 'terra_prime') === (finishedCfg.worldId ?? 'terra_prime'),
        ).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
        const curIdx = sameWorldTracks.findIndex((p) => p.id === finishedCfg.id);
        const nextTrack = curIdx >= 0 ? sameWorldTracks[curIdx + 1] : undefined;
        if (nextTrack && !saveState.unlockedPlanets.includes(nextTrack.id)) {
          unlockedNextPlanet = nextTrack.id;
          const nextInfo = getPlanetInfo(nextTrack.id, saveState.language);
          pushToast(
            saveState.language === 'uk' ? 'НОВА ТРАСА ВІДКРИТА' : 'NEW TRACK UNLOCKED',
            nextInfo.name,
            'cyan',
          );
        }

        if (finishedCfg.isBossDuel) {
          const rewardParts: string[] = [];
          if (finishedCfg.bossRewardCarId) {
            rewardParts.push(getCarInfo(finishedCfg.bossRewardCarId, saveState.language).name);
          }
          if (finishedCfg.bossRewardWeaponId) {
            rewardParts.push(getFrontWeaponInfo(finishedCfg.bossRewardWeaponId, saveState.language).name);
          }
          const rewardLabel = rewardParts.join(' + ');
          bossRewardText =
            saveState.language === 'uk'
              ? `Трофей Боса: ${rewardLabel}`
              : `Boss Trophy: ${rewardLabel}`;
          pushToast(
            saveState.language === 'uk' ? 'БОСА ПЕРЕМОЖЕНО!' : 'BOSS DEFEATED!',
            bossRewardText,
            'amber',
          );
        }
      }

      setLastSettlement({
        contract: contractId,
        passed,
        bonus,
        unlockedNextPlanet,
        bossRewardText,
      });

      setSaveState((prev) => {
        const curProg = prev.planetProgress[hud.planetId] ?? {
          wins: 0,
          bestPlace: null,
          races: 0,
        };
        const nextBest =
          curProg.bestPlace === null ? hud.place : Math.min(curProg.bestPlace, hud.place);

        const prevTime = prev.bestTimes?.[hud.planetId];
        const nextBestTimes =
          hud.raceElapsedSec > 5 && (prevTime === undefined || hud.raceElapsedSec < prevTime)
            ? { ...(prev.bestTimes ?? {}), [hud.planetId]: Math.round(hud.raceElapsedSec * 10) / 10 }
            : prev.bestTimes ?? {};

        const nextUnlockedPlanets =
          unlockedNextPlanet && !prev.unlockedPlanets.includes(unlockedNextPlanet)
            ? [...prev.unlockedPlanets, unlockedNextPlanet]
            : prev.unlockedPlanets;

        let nextUnlockedCars = prev.unlockedCars;
        let nextUnlockedFront = prev.unlockedFrontWeapons;
        let nextDefeatedBosses = prev.defeatedBosses ?? [];
        if (hud.place === 1 && finishedCfg?.isBossDuel) {
          if (!nextDefeatedBosses.includes(finishedCfg.id)) {
            nextDefeatedBosses = [...nextDefeatedBosses, finishedCfg.id];
          }
          if (finishedCfg.bossRewardCarId && !nextUnlockedCars.includes(finishedCfg.bossRewardCarId)) {
            nextUnlockedCars = [...nextUnlockedCars, finishedCfg.bossRewardCarId];
          }
          if (finishedCfg.bossRewardWeaponId && !nextUnlockedFront.includes(finishedCfg.bossRewardWeaponId)) {
            nextUnlockedFront = [...nextUnlockedFront, finishedCfg.bossRewardWeaponId];
          }
        }

        return {
          ...prev,
          cash: prev.cash + bonus,
          wins: prev.wins + (hud.place === 1 ? 1 : 0),
          contractsCompleted: prev.contractsCompleted + (passed ? 1 : 0),
          unlockedPlanets: nextUnlockedPlanets,
          unlockedCars: nextUnlockedCars,
          unlockedFrontWeapons: nextUnlockedFront,
          defeatedBosses: nextDefeatedBosses,
          bestTimes: nextBestTimes,
          planetProgress: {
            ...prev.planetProgress,
            [hud.planetId]: {
              wins: curProg.wins + (hud.place === 1 ? 1 : 0),
              bestPlace: nextBest,
              races: curProg.races + 1,
            },
          },
        };
      });
    }
    prevPhaseRef.current = hud.phase;
  }, [hud.phase, hud.place, hud.takedowns, hud.playerWrecks, hud.planetId, hud.raceElapsedSec, saveState.selectedContract, saveState.language, saveState.unlockedPlanets, pushToast]);

  const runSceneTransitionRef = useRef<
    ((req: {
      target: 'title' | 'garage' | 'race' | 'close_garage' | 'briefing' | 'career_map';
      planetId?: PlanetId;
      clearCutscene?: boolean;
      overrideStack?: ScreenId[];
    }) => Promise<void>) | null
  >(null);

  const handleGarageShowcaseReady = useCallback(() => {
    if (garageReadyResolveRef.current) {
      const resolve = garageReadyResolveRef.current;
      garageReadyResolveRef.current = null;
      resolve();
    }
  }, []);

  const runSceneTransition = useCallback(
    async (req: {
      target: 'title' | 'garage' | 'race' | 'close_garage' | 'briefing' | 'career_map';
      planetId?: PlanetId;
      clearCutscene?: boolean;
      overrideStack?: ScreenId[];
    }) => {
      if (transitioningRef.current) return;
      transitioningRef.current = true;
      window.clearTimeout(transitionFadeTimerRef.current);

      const engine = engineRef.current;
      const uk = saveState.language === 'uk';

      let raceHint: string | undefined;
      if (req.target === 'race' && GAMEPLAY_TIPS.length > 0) {
        const nextTip = (lastLoadTipRef.current + 1 + Math.floor(Math.random() * 2)) % GAMEPLAY_TIPS.length;
        lastLoadTipRef.current = nextTip;
        const tip = GAMEPLAY_TIPS[nextTip];
        raceHint = uk ? tip.uk : tip.en;
      }

      let incomingAudioMode: 'menu' | 'garage' | 'race' = 'menu';

      // PHASE 1: Instant pitch-black LOADING... curtain + smooth 0.8s outgoing audio fade-out
      setTransition({
        visible: true,
        fadingOut: false,
        progress: req.target === 'race' ? 0.02 : undefined,
        statusText: uk ? 'ОЧИЩЕННЯ ПАМ\'ЯТІ...' : 'CLEARING MEMORY...',
        hintText: raceHint,
      });
      await Promise.all([
        soundEngine.fadeOutMusic(JCUT_AUDIO_FADE_OUT_SEC),
        (async () => {
          await yieldFrame();
          await yieldFrame();
        })(),
      ]);

      try {
        // Complete GPU disposal of outgoing React 3D views & WebGL scene buffers
        if (req.clearCutscene) {
          setActiveCutscene(null);
        }

        const curStack = screenStackRef.current;
        if (req.target === 'close_garage') {
          const prevStack = curStack.slice(0, -1);
          setScreenStack(prevStack.length > 0 ? prevStack : ['title']);
        } else if (req.target === 'race' && curStack[curStack.length - 1] === 'garage') {
          setScreenStack(curStack.slice(0, -1).length > 0 ? curStack.slice(0, -1) : ['title']);
        }

        if (engine) {
          engine.wipeActiveScene();
        }
        setHud((prev) => ({
          ...prev,
          titleIntro: {
            active: false,
            sceneIndex: 4,
            progress: 1,
            blackAlpha: 0,
            titleText: '',
            subtitleText: '',
          },
        }));

        // Allow React unmount (e.g. Garage CarShowcase3D dispose) & GC to settle before allocating new scene
        await yieldFrame();
        await yieldFrame();

        // PHASE 2: Isolated full asset preload & shader pre-compilation behind the black screen
        if (req.target === 'garage') {
          incomingAudioMode = 'garage';
          setTransition({
            visible: true,
            fadingOut: false,
            statusText: uk ? 'ЗАВАНТАЖЕННЯ ГАРАЖУ...' : 'LOADING GARAGE...',
          });
          engine?.enterGaragePhase({ deferMusic: true });
          setHud((prev) => ({ ...prev, phase: 'shop' }));

          const readyPromise = new Promise<void>((resolve) => {
            garageReadyResolveRef.current = resolve;
            window.setTimeout(() => {
              if (garageReadyResolveRef.current === resolve) {
                garageReadyResolveRef.current = null;
                resolve();
              }
            }, 15000);
          });

          setScreenStack((prev) => (prev[prev.length - 1] === 'garage' ? prev : [...prev, 'garage']));
          await readyPromise;
          await yieldFrame();
        } else if (req.target === 'race') {
          incomingAudioMode = 'race';
          const targetPlanetId = req.planetId ?? saveState.selectedPlanet;
          if (engine) {
            await engine.prepareRaceAssets(
              targetPlanetId,
              (info: RaceLoadProgress) => {
                const statusLabel =
                  info.phase === 'clearing'
                    ? uk
                      ? 'ОЧИЩЕННЯ ПАМ\'ЯТІ...'
                      : 'CLEARING MEMORY...'
                    : info.phase === 'shaders'
                    ? uk
                      ? 'КОМПІЛЯЦІЯ ШЕЙДЕРІВ...'
                      : 'COMPILING SHADERS...'
                    : info.phase === 'ready'
                    ? uk
                      ? 'ГОТОВО'
                      : 'READY'
                    : uk
                    ? 'ЗАВАНТАЖЕННЯ ТРАСИ...'
                    : 'LOADING TRACK...';
                setTransition({
                  visible: true,
                  fadingOut: false,
                  progress: info.progress,
                  statusText: statusLabel,
                  hintText: raceHint,
                });
              },
              [],
            );
            await yieldFrame();
          }
          setScreenStack(['playing']);
        } else if (req.target === 'close_garage') {
          const prevStack = curStack.slice(0, -1);
          const parentScreen = prevStack[prevStack.length - 1] ?? 'title';
          if (parentScreen === 'playing' || parentScreen === 'post_race') {
            incomingAudioMode = 'race';
            setTransition({
              visible: true,
              fadingOut: false,
              progress: 0.05,
              statusText: uk ? 'ВІДНОВЛЕННЯ ТРАСИ...' : 'RELOADING TRACK...',
            });
            if (engine) {
              await engine.prepareRaceAssets(
                saveState.selectedPlanet,
                (info: RaceLoadProgress) => {
                  setTransition({
                    visible: true,
                    fadingOut: false,
                    progress: info.progress,
                    statusText:
                      info.phase === 'shaders'
                        ? uk
                          ? 'КОМПІЛЯЦІЯ ШЕЙДЕРІВ...'
                          : 'COMPILING SHADERS...'
                        : uk
                        ? 'ЗАВАНТАЖЕННЯ ТРАСИ...'
                        : 'LOADING TRACK...',
                  });
                },
                [],
              );
              await yieldFrame();
            }
            setScreenStack(['playing']);
          } else {
            incomingAudioMode = 'menu';
            setTransition({
              visible: true,
              fadingOut: false,
              statusText: uk ? 'ЗАВАНТАЖЕННЯ МЕНЮ...' : 'LOADING MENU...',
            });
            if (engine) {
              await engine.prepareTitleSceneAsync({ deferMusic: true });
            }
            setHud((prev) => ({ ...prev, phase: 'title' }));
          }
        } else {
          // 'title', 'briefing', or 'career_map'
          incomingAudioMode = 'menu';
          setTransition({
            visible: true,
            fadingOut: false,
            statusText: uk ? 'ЗАВАНТАЖЕННЯ МЕНЮ...' : 'LOADING MENU...',
          });
          if (engine) {
            await engine.prepareTitleSceneAsync({ deferMusic: true });
          }
          setHud((prev) => ({ ...prev, phase: 'title' }));
          if (req.overrideStack) {
            setScreenStack(req.overrideStack);
          } else if (req.target === 'briefing') {
            setScreenStack(['title', 'galaxy_map', 'career_map', 'briefing']);
          } else if (req.target === 'career_map') {
            setScreenStack(['title', 'galaxy_map', 'career_map']);
          } else {
            setScreenStack(['title']);
          }
        }

        // PHASE 3: Mandatory 3.5s GPU Settle Buffer + J-Cut Incoming Audio Pre-Lap (1.5s fade-in in the dark)
        await runJCutSettlePhase(
          incomingAudioMode,
          engine,
          uk ? 'СИНХРОНІЗАЦІЯ СЦЕНИ...' : 'SYNCHRONIZING SCENE...',
          incomingAudioMode === 'race' ? 1 : undefined,
          raceHint,
        );

        // Begin live simulation/gameplay right as the black curtain dissolves
        if (incomingAudioMode === 'race' && engine) {
          engine.startRace({ deferMusic: true });
          setMusicTrackIdx(soundEngine.getCurrentTrackIdx());
        }
        await yieldFrame();
      } finally {
        // PHASE 4: Smooth 0.8s visual cross-dissolve revealing the fully warmed-up 3D scene
        setTransition((prev) => ({ ...prev, fadingOut: true }));
        transitionFadeTimerRef.current = window.setTimeout(() => {
          setTransition({ visible: false, fadingOut: false });
          transitioningRef.current = false;
        }, JCUT_VISUAL_FADE_IN_MS);
      }
    },
    [runJCutSettlePhase, saveState.language, saveState.selectedPlanet],
  );
  runSceneTransitionRef.current = runSceneTransition;

  const handleStartRace = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiClick('confirm');
    void runSceneTransition({ target: 'race', planetId: saveState.selectedPlanet });
  }, [runSceneTransition, saveState.selectedPlanet]);

  const handleOpenGarage = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiClick('uiClick');
    syncCashFromEngine();
    returnPhaseRef.current = hud.phase === 'shop' ? returnPhaseRef.current : hud.phase;
    void runSceneTransition({ target: 'garage' });
  }, [hud.phase, runSceneTransition, syncCashFromEngine]);

  const handleCloseGarage = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiClick('uiClick');
    void runSceneTransition({ target: 'close_garage' });
  }, [runSceneTransition]);

  const handleGoBack = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playUiClick('uiClick');
    if (activeScreen === 'garage') {
      handleCloseGarage();
      return;
    }
    setScreenStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : ['title']));
  }, [activeScreen, handleCloseGarage]);

  const handleSkipIntro = useCallback(() => {
    soundEngine.unlock();
    void runSceneTransition({ target: 'title' });
  }, [runSceneTransition]);

  // Screen-aware Enter / Escape navigation outside active racing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (devMode) return;
      if (
        bootStageRef.current !== 'ready' ||
        transitioningRef.current ||
        (transition.visible && !transition.fadingOut)
      ) {
        if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'Space') {
          e.preventDefault();
        }
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (activeScreen === 'title' && hud.titleIntro?.active) {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          handleSkipIntro();
          return;
        }
      }
      if (e.code === 'Enter') {
        if (activeScreen === 'title') {
          e.preventDefault();
          soundEngine.unlock();
          soundEngine.playUiClick('confirm');
          navigateTo('galaxy_map');
        } else if (activeScreen === 'briefing') {
          e.preventDefault();
          handleStartRace();
        }
      } else if (e.code === 'Escape') {
        if (
          activeScreen === 'galaxy_map' ||
          activeScreen === 'career_map' ||
          activeScreen === 'briefing' ||
          activeScreen === 'garage' ||
          activeScreen === 'settings'
        ) {
          e.preventDefault();
          handleGoBack();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeScreen,
    devMode,
    handleGoBack,
    handleSkipIntro,
    handleStartRace,
    hud.titleIntro?.active,
    navigateTo,
    transition.fadingOut,
    transition.visible,
  ]);

  const handleOpenDevMode = useCallback(() => {
    setDevMode(true);
    engineRef.current?.enterDevMode(saveState.selectedPlanet);
  }, [saveState.selectedPlanet]);

  const handleExitDevMode = useCallback(() => {
    setDevMode(false);
    engineRef.current?.exitDevMode();
    replaceStack(['title']);
  }, [replaceStack]);

  const handlePause = () => {
    engineRef.current?.setPhase('paused');
  };

  const handleResume = () => {
    engineRef.current?.setPhase('playing');
  };

  const handleReturnToBriefing = () => {
    syncCashFromEngine();
    void runSceneTransition({ target: 'briefing' });
  };

  const handleQuitToTitle = () => {
    syncCashFromEngine();
    void runSceneTransition({ target: 'title' });
  };

  const handleToggleMute = () => {
    soundEngine.unlock();
    setMuted(soundEngine.toggleMuteAll());
  };

  const handleToggleIntroMute = useCallback(() => {
    soundEngine.unlock();
    setIntroMuted(soundEngine.toggleIntroCutsceneMute());
  }, []);

  const handleCycleMusic = () => {
    soundEngine.unlock();
    const idx = engineRef.current
      ? engineRef.current.cycleMusic()
      : soundEngine.cycleMusicTrack(hud.phase === 'title');
    setMusicTrackIdx(idx);
    setHud((prev) => ({ ...prev, musicTrackIdx: idx }));
  };

  const handleSelectMusic = (trackIdx: number) => {
    soundEngine.unlock();
    const idx = engineRef.current
      ? engineRef.current.selectMusic(trackIdx)
      : soundEngine.selectMusicTrack(trackIdx);
    setMusicTrackIdx(idx);
    setHud((prev) => ({ ...prev, musicTrackIdx: idx }));
  };

  const handleSelectMenuMusic = (trackIdx: number) => {
    soundEngine.unlock();
    const idx = soundEngine.setMenuThemeTrack(trackIdx, true);
    setMenuThemeTrackIdx(idx);
    setMusicTrackIdx(idx);
    setHud((prev) => ({ ...prev, musicTrackIdx: idx }));
  };

  const handleSelectMenuBackdrop = useCallback(
    (planetId: PlanetId) => {
      if (!testMode) return;
      saveMenuBackdropPlanetId(planetId);
      setMenuBackdropId(planetId);
      engineRef.current?.setMenuBackdropPlanetId(planetId);
      void runSceneTransition({ target: 'title' });
    },
    [runSceneTransition, testMode],
  );

  const handleUpdatePilotName = (name: string) => {
    const toastT = getLocale(saveState.language).toasts;
    setSaveState((prev) => ({ ...prev, pilotName: name }));
    pushToast(toastT.pilotUpdated, `${toastT.callsignPrefix}: ${name}`, 'cyan');
  };

  const handleChangeLanguage = (language: Language) => {
    const toastT = getLocale(language).toasts;
    setSaveState((prev) => {
      if (prev.language === language) return prev;
      const updated: SaveState = { ...prev, language };
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
    pushToast(toastT.languageChanged, toastT.languageDetail, 'cyan');
  };

  const handleExportSave = () => {
    try {
      const blob = new Blob([JSON.stringify(saveState, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `metal-racing-save-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      pushToast(
        saveState.language === 'uk' ? 'ФАЙЛ ЗБЕРЕЖЕНО' : 'SAVE EXPORTED',
        saveState.language === 'uk' ? 'Резервну копію завантажено (.json)' : 'Backup file downloaded (.json)',
        'emerald',
      );
    } catch {
      // Ignore download errors
    }
  };

  const handleImportSave = (rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<SaveState>;
      const mergedProgress = { ...DEFAULT_SAVE.planetProgress, ...(parsed.planetProgress ?? {}) };
      const mergedBosses = Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : [];
      const merged: SaveState = {
        ...DEFAULT_SAVE,
        ...parsed,
        upgrades: { ...DEFAULT_SAVE.upgrades, ...(parsed.upgrades ?? {}) },
        planetProgress: mergedProgress,
        defeatedBosses: mergedBosses,
        bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
        launchedWorlds: inferLaunchedWorlds({
          launchedWorlds: Array.isArray(parsed.launchedWorlds) ? parsed.launchedWorlds : ['terra_prime'],
          planetProgress: mergedProgress,
          defeatedBosses: mergedBosses,
        }),
        unlockedCars: Array.from(new Set<CarId>([...(parsed.unlockedCars ?? ['dirt_devil']), ...SPECIAL_CAR_IDS])),
        unlockedPlanets: Array.from(new Set<PlanetId>([...(parsed.unlockedPlanets ?? ['chem_vi', 'drakonis', 'luna_crater']), 'luna_crater'])),
        unlockedHeadlights: (() => {
          const valid = new Set(HEADLIGHT_OPTIONS.map((h) => h.id));
          const raw = Array.isArray(parsed.unlockedHeadlights)
            ? parsed.unlockedHeadlights.filter((id): id is HeadlightId => valid.has(id))
            : [];
          return Array.from(new Set<HeadlightId>(['halogen_oem', ...raw]));
        })(),
        selectedHeadlight: (() => {
          const valid = new Set(HEADLIGHT_OPTIONS.map((h) => h.id));
          return parsed.selectedHeadlight && valid.has(parsed.selectedHeadlight)
            ? parsed.selectedHeadlight
            : 'halogen_oem';
        })(),
      };
      setSaveState(merged);
      engineRef.current?.syncSaveState(merged);
      pushToast(
        saveState.language === 'uk' ? 'ЗБЕРЕЖЕННЯ ВІДНОВЛЕНО' : 'SAVE RESTORED',
        `${merged.pilotName} · $${merged.cash.toLocaleString()}`,
        'emerald',
      );
    } catch {
      pushToast(
        saveState.language === 'uk' ? 'ПОМИЛКА ФАЙЛУ' : 'INVALID SAVE FILE',
        saveState.language === 'uk' ? 'Невірний формат JSON' : 'Could not parse JSON backup',
        'amber',
      );
    }
  };

  const handleSelectContract = (contractId: ContractId) => {
    setSaveState((prev) => ({ ...prev, selectedContract: contractId }));
  };

  const handleBuyUpgrade = (key: keyof UpgradeLevels) => {
    soundEngine.unlock();
    const cfg = UPGRADE_CONFIGS.find((u) => u.key === key);
    if (!cfg) return;

    const curLevel = saveState.upgrades[key];
    if (curLevel >= cfg.maxLevel) return;
    const cost = cfg.costs[curLevel];
    if (saveState.cash < cost) return;

    const toastT = getLocale(saveState.language).toasts;
    const uInfo = getUpgradeInfo(cfg.key, saveState.language);
    pushToast(toastT.upgradeInstalled, `${uInfo.name} · ${toastT.levelLabel} ${curLevel + 1}/${cfg.maxLevel}`, 'cyan');

    setSaveState((prev) => {
      const level = prev.upgrades[key];
      if (level >= cfg.maxLevel) return prev;
      const nextCost = cfg.costs[level];
      if (prev.cash < nextCost) return prev;

      const updated: SaveState = {
        ...prev,
        cash: prev.cash - nextCost,
        upgrades: { ...prev.upgrades, [key]: level + 1 },
      };
      soundEngine.playGaragePurchase('upgrade');
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyCar = (carId: CarId) => {
    soundEngine.unlock();
    const car = CAR_CATALOG.find((c) => c.id === carId);
    if (!car) return;

    const toastT = getLocale(saveState.language).toasts;
    const carInfo = getCarInfo(carId, saveState.language);
    const alreadyOwned = saveState.unlockedCars.includes(carId);
    if (!alreadyOwned && car.unlockBossPlanetId) return;
    if (alreadyOwned && saveState.selectedCar !== carId) {
      pushToast(toastT.chassisSelected, `${carInfo.name} — ${toastT.readyForCombat}`, 'emerald');
    } else if (!alreadyOwned && saveState.cash >= car.price) {
      pushToast(toastT.newVehicleUnlocked, `${carInfo.name} — ${toastT.addedToGarage}`, 'amber');
    }

    setSaveState((prev) => {
      const owned = prev.unlockedCars.includes(carId);
      const sigWeapon = car.defaultFrontWeapon;
      const nextFrontWeapons = prev.unlockedFrontWeapons.includes(sigWeapon)
        ? prev.unlockedFrontWeapons
        : [...prev.unlockedFrontWeapons, sigWeapon];

      if (owned) {
        if (prev.selectedCar !== carId) {
          soundEngine.playUiClick();
        }
        const updated: SaveState = {
          ...prev,
          selectedCar: carId,
          selectedFrontWeapon: sigWeapon,
          unlockedFrontWeapons: nextFrontWeapons,
        };
        engineRef.current?.syncSaveState(updated);
        return updated;
      }
      if (car.unlockBossPlanetId || prev.cash < car.price) return prev;
      const updated: SaveState = {
        ...prev,
        cash: prev.cash - car.price,
        selectedCar: carId,
        unlockedCars: [...prev.unlockedCars, carId],
        selectedFrontWeapon: sigWeapon,
        unlockedFrontWeapons: nextFrontWeapons,
      };
      soundEngine.playGaragePurchase('major');
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyFrontWeapon = (weaponId: FrontWeaponId) => {
    soundEngine.unlock();
    const fw = FRONT_WEAPONS.find((w) => w.id === weaponId);
    if (!fw) return;

    const toastT = getLocale(saveState.language).toasts;
    const fwInfo = getFrontWeaponInfo(weaponId, saveState.language);
    const alreadyOwned = saveState.unlockedFrontWeapons.includes(weaponId);
    if (alreadyOwned && saveState.selectedFrontWeapon !== weaponId) {
      pushToast(toastT.primaryEquipped, fwInfo.name, 'cyan');
    } else if (!alreadyOwned && saveState.cash >= fw.price) {
      pushToast(toastT.ordnancePurchased, `${fwInfo.name} — ${toastT.mounted}`, 'amber');
    }

    setSaveState((prev) => {
      const owned = prev.unlockedFrontWeapons.includes(weaponId);
      if (owned) {
        if (prev.selectedFrontWeapon !== weaponId) {
          soundEngine.playUiClick();
        }
        const updated: SaveState = { ...prev, selectedFrontWeapon: weaponId };
        engineRef.current?.syncSaveState(updated);
        return updated;
      }
      if (prev.cash < fw.price) return prev;
      const updated: SaveState = {
        ...prev,
        cash: prev.cash - fw.price,
        selectedFrontWeapon: weaponId,
        unlockedFrontWeapons: [...prev.unlockedFrontWeapons, weaponId],
      };
      soundEngine.playGaragePurchase('major');
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyRearWeapon = (weaponId: RearWeaponId) => {
    soundEngine.unlock();
    const rw = REAR_WEAPONS.find((w) => w.id === weaponId);
    if (!rw) return;

    const toastT = getLocale(saveState.language).toasts;
    const rwInfo = getRearWeaponInfo(weaponId, saveState.language);
    const alreadyOwned = saveState.unlockedRearWeapons.includes(weaponId);
    if (alreadyOwned && saveState.selectedRearWeapon !== weaponId) {
      pushToast(toastT.rearTrapEquipped, rwInfo.name, 'cyan');
    } else if (!alreadyOwned && saveState.cash >= rw.price) {
      pushToast(toastT.trapPurchased, `${rwInfo.name} — ${toastT.armed}`, 'amber');
    }

    setSaveState((prev) => {
      const owned = prev.unlockedRearWeapons.includes(weaponId);
      if (owned) {
        if (prev.selectedRearWeapon !== weaponId) {
          soundEngine.playUiClick();
        }
        const updated: SaveState = { ...prev, selectedRearWeapon: weaponId };
        engineRef.current?.syncSaveState(updated);
        return updated;
      }
      if (prev.cash < rw.price) return prev;
      const updated: SaveState = {
        ...prev,
        cash: prev.cash - rw.price,
        selectedRearWeapon: weaponId,
        unlockedRearWeapons: [...prev.unlockedRearWeapons, weaponId],
      };
      soundEngine.playGaragePurchase('major');
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyPaint = (paintId: PaintId) => {
    soundEngine.unlock();
    const opt = PAINT_OPTIONS.find((p) => p.id === paintId);
    if (!opt) return;

    const toastT = getLocale(saveState.language).toasts;
    const pName = getPaintName(paintId, saveState.language);
    const alreadyOwned = saveState.unlockedPaints.includes(paintId);
    if (!alreadyOwned && saveState.cash >= opt.price) {
      pushToast(toastT.liveryUnlocked, pName, 'emerald');
    } else if (alreadyOwned && saveState.selectedPaint !== paintId) {
      pushToast(toastT.coatingApplied, pName, 'cyan');
    }

    setSaveState((prev) => {
      const owned = prev.unlockedPaints.includes(paintId);
      if (owned) {
        if (prev.selectedPaint !== paintId) {
          soundEngine.playUiClick();
        }
        const updated: SaveState = { ...prev, selectedPaint: paintId };
        engineRef.current?.syncSaveState(updated);
        return updated;
      }
      if (prev.cash < opt.price) return prev;
      const updated: SaveState = {
        ...prev,
        cash: prev.cash - opt.price,
        selectedPaint: paintId,
        unlockedPaints: [...prev.unlockedPaints, paintId],
      };
      soundEngine.playGaragePurchase('upgrade');
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectHullFinish = (finish: HullFinish) => {
    setSaveState((prev) => {
      if ((prev.hullFinish ?? 'metallic') === finish) return prev;
      const updated: SaveState = { ...prev, hullFinish: finish };
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyHeadlight = (headlightId: HeadlightId) => {
    soundEngine.unlock();
    const opt = HEADLIGHT_OPTIONS.find((h) => h.id === headlightId);
    if (!opt) return;

    const toastT = getLocale(saveState.language).toasts;
    const hInfo = getHeadlightInfo(headlightId, saveState.language);
    const unlockedList = saveState.unlockedHeadlights ?? ['halogen_oem'];
    const alreadyOwned = unlockedList.includes(headlightId) || opt.price === 0;
    if (!alreadyOwned && saveState.cash >= opt.price) {
      pushToast(toastT.headlightUnlocked, hInfo.name, 'emerald');
    } else if (alreadyOwned && (saveState.selectedHeadlight ?? 'halogen_oem') !== headlightId) {
      pushToast(toastT.headlightEquipped, hInfo.name, 'cyan');
    }

    setSaveState((prev) => {
      const prevUnlocked = Array.from(new Set<HeadlightId>(['halogen_oem', ...(prev.unlockedHeadlights ?? [])]));
      const owned = prevUnlocked.includes(headlightId) || opt.price === 0;
      if (owned) {
        if ((prev.selectedHeadlight ?? 'halogen_oem') !== headlightId) {
          soundEngine.playUiClick();
        }
        const updated: SaveState = {
          ...prev,
          selectedHeadlight: headlightId,
          unlockedHeadlights: prevUnlocked.includes(headlightId)
            ? prevUnlocked
            : [...prevUnlocked, headlightId],
        };
        engineRef.current?.syncSaveState(updated);
        return updated;
      }
      if (prev.cash < opt.price) return prev;
      const updated: SaveState = {
        ...prev,
        cash: prev.cash - opt.price,
        selectedHeadlight: headlightId,
        unlockedHeadlights: [...prevUnlocked, headlightId],
      };
      soundEngine.playGaragePurchase('upgrade');
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyPlanet = (planetId: PlanetId) => {
    soundEngine.unlock();
    const pl = PLANETS.find((p) => p.id === planetId);
    if (!pl) return;

    const toastT = getLocale(saveState.language).toasts;
    const pInfo = getPlanetInfo(planetId, saveState.language);
    const alreadyUnlocked = saveState.unlockedPlanets.includes(planetId);
    if (!alreadyUnlocked && saveState.cash >= pl.unlockPrice) {
      pushToast(toastT.circuitUnlocked, `${pInfo.name} — ${toastT.championshipOpen}`, 'amber');
    }

    setSaveState((prev) => {
      const owned = prev.unlockedPlanets.includes(planetId);
      if (owned) {
        if (prev.selectedPlanet !== planetId) {
          soundEngine.playUiClick();
        }
        const updated: SaveState = { ...prev, selectedPlanet: planetId };
        engineRef.current?.syncSaveState(updated);
        return updated;
      }
      if (prev.cash < pl.unlockPrice) return prev;
      const updated: SaveState = {
        ...prev,
        cash: prev.cash - pl.unlockPrice,
        selectedPlanet: planetId,
        unlockedPlanets: [...prev.unlockedPlanets, planetId],
      };
      soundEngine.playGaragePurchase('major');
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleLaunchTransfer = useCallback((from: CareerWorldId, to: CareerWorldId) => {
    void soundEngine.fadeOutMusic(0.8);
    setActiveCutscene({ from, to });
  }, []);

  const handleCompleteCutscene = useCallback(() => {
    if (!activeCutscene) return;
    const targetWorld = activeCutscene.to;
    const firstTrackByWorld: Record<CareerWorldId, PlanetId> = {
      terra_prime: 'chem_vi',
      glacius_vii: 'aegir_ice_canyon',
      luna_ix: 'luna_crater',
      ares_iv: 'new_mojave',
      kronos_v: 'kronos_citadel_gate',
    };
    const firstTrack = firstTrackByWorld[targetWorld];
    setSaveState((prev) => {
      const nextLaunched = Array.from(
        new Set<CareerWorldId>(['terra_prime', ...(prev.launchedWorlds ?? []), targetWorld]),
      );
      const nextUnlocked = Array.from(new Set<PlanetId>([...prev.unlockedPlanets, firstTrack]));
      const updated: SaveState = {
        ...prev,
        launchedWorlds: nextLaunched,
        unlockedPlanets: nextUnlocked,
        selectedPlanet: firstTrack,
      };
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
    setActiveCareerWorld(targetWorld);
    void runSceneTransition({ target: 'career_map', clearCutscene: true });
  }, [activeCutscene, runSceneTransition]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-slate-950">
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {/* OPENING HIGH-OCTANE 3D INTRO TEASER */}
      {activeScreen === 'title' && hud.phase === 'title' && hud.titleIntro?.active && (
        <TitleIntroOverlay
          intro={hud.titleIntro}
          language={saveState.language}
          introMuted={introMuted}
          onToggleIntroMute={handleToggleIntroMute}
          onSkip={handleSkipIntro}
        />
      )}

      {/* LEVEL 1: TITLE SCREEN / ATTRACT MODE */}
      {!devMode && activeScreen === 'title' && hud.phase === 'title' && !hud.titleIntro?.active && (
        <TitleScreen
          saveState={saveState}
          muted={muted}
          musicTrackIdx={hud.musicTrackIdx ?? musicTrackIdx}
          menuThemeTrackIdx={menuThemeTrackIdx}
          menuBackdropId={menuBackdropId}
          testMode={testMode}
          onOpenDevMode={handleOpenDevMode}
          onToggleTestMode={() => {
            if (!testMode) {
              normalSaveBackupRef.current = saveState;
              const testSave = buildTestModeSave(saveState.language);
              setTestMode(true);
              setSaveState(testSave);
              setMenuBackdropId('new_mojave');
              saveMenuBackdropPlanetId('new_mojave');
              engineRef.current?.setTestModeActive(true);
              engineRef.current?.setMenuBackdropPlanetId('new_mojave');
              engineRef.current?.syncSaveState(testSave);
              void runSceneTransition({ target: 'title' });
              pushToast(
                saveState.language === 'uk' ? 'ТЕСТОВИЙ РЕЖИМ' : 'TEST MODE',
                saveState.language === 'uk'
                  ? 'Все відкрито · $99,999,999 (збереження захищено)'
                  : 'All unlocked · $99,999,999 (real save protected)',
                'emerald',
              );
            } else {
              const restored = normalSaveBackupRef.current ?? loadSaveState();
              const synced: SaveState = { ...restored, language: saveState.language };
              normalSaveBackupRef.current = null;
              setTestMode(false);
              setSaveState(synced);
              engineRef.current?.setTestModeActive(false);
              engineRef.current?.syncSaveState(synced);
              void runSceneTransition({ target: 'title' });
              pushToast(
                saveState.language === 'uk' ? 'ЗВИЧАЙНИЙ РЕЖИМ' : 'NORMAL MODE',
                saveState.language === 'uk'
                  ? 'Основне збереження відновлено'
                  : 'Real career save restored',
                'cyan',
              );
            }
          }}
          onOpenCareerMap={() => navigateTo('galaxy_map')}
          onQuickRace={handleStartRace}
          onOpenGarage={handleOpenGarage}
          onOpenSettings={() => navigateTo('settings')}
          onToggleMute={handleToggleMute}
          onCycleMusic={handleCycleMusic}
          onSelectMenuMusic={handleSelectMenuMusic}
          onSelectMenuBackdrop={handleSelectMenuBackdrop}
          onHoverTarget={(target) => engineRef.current?.setTitleMenuHover(target)}
          onExitGame={() => {
            setTransition({ visible: true, fadingOut: false, progress: 1 });
            window.setTimeout(() => {
              window.location.reload();
            }, 220);
          }}
        />
      )}

      {/* LEVEL 2: COSMIC PLANETARY CAREER HUB (ANIMATED 3D PLANETS) */}
      {activeScreen === 'galaxy_map' && (
        <GalaxyPlanetsScreen
          saveState={saveState}
          onBack={handleGoBack}
          onOpenGarage={handleOpenGarage}
          onEnterWorldSectors={(worldId) => {
            if (worldId === 'glacius_vii') {
              setActiveCareerWorld('glacius_vii');
              handleSelectOrBuyPlanet('aegir_ice_canyon');
            } else if (worldId === 'luna_ix') {
              setActiveCareerWorld('luna_ix');
              handleSelectOrBuyPlanet('luna_crater');
            } else if (worldId === 'ares_iv') {
              setActiveCareerWorld('ares_iv');
              if (saveState.unlockedPlanets.includes('new_mojave')) {
                handleSelectOrBuyPlanet('new_mojave');
              }
            } else if (worldId === 'kronos_v') {
              setActiveCareerWorld('kronos_v');
              if (saveState.unlockedPlanets.includes('kronos_citadel_gate')) {
                handleSelectOrBuyPlanet('kronos_citadel_gate');
              }
            } else {
              setActiveCareerWorld('terra_prime');
              const cur = PLANETS.find((p) => p.id === saveState.selectedPlanet);
              if (!cur || cur.biomeTheme !== 'terra' || cur.worldId === 'glacius_vii') {
                handleSelectOrBuyPlanet('chem_vi');
              }
            }
            navigateTo('career_map');
          }}
          onLaunchTransfer={handleLaunchTransfer}
        />
      )}

      {/* LEVEL 3: TERRA PRIME (15 MAPS + BOSS), LUNA-IX & ARES IV SECTORS */}
      {activeScreen === 'career_map' && (
        <CareerMapScreen
          saveState={saveState}
          activeWorld={activeCareerWorld}
          onChangeWorld={(w) => setActiveCareerWorld(w)}
          onBack={handleGoBack}
          onOpenGarage={handleOpenGarage}
          onSelectPlanetForBriefing={(planetId) => {
            handleSelectOrBuyPlanet(planetId);
            navigateTo('briefing');
          }}
          onUnlockPlanet={(planetId) => {
            handleSelectOrBuyPlanet(planetId);
          }}
          onLaunchTransfer={handleLaunchTransfer}
        />
      )}

      {/* LEVEL 3: PRE-RACE BRIEFING & CONTRACTS */}
      {activeScreen === 'briefing' && (
        <RaceBriefingScreen
          saveState={saveState}
          onBack={handleGoBack}
          onOpenGarage={handleOpenGarage}
          onSelectContract={handleSelectContract}
          onLaunchRace={handleStartRace}
        />
      )}

      {/* PILOT PROFILE & SETTINGS */}
      {activeScreen === 'settings' && (
        <PilotSettingsModal
          saveState={saveState}
          graphicsSettings={graphicsSettings}
          muted={muted}
          musicTrackIdx={hud.musicTrackIdx ?? musicTrackIdx}
          onUpdatePilotName={handleUpdatePilotName}
          onChangeLanguage={handleChangeLanguage}
          onUpdateGraphics={(next) => {
            setGraphicsSettings(next);
            engineRef.current?.applyGraphicsSettings(next);
          }}
          onToggleMute={handleToggleMute}
          onCycleMusic={handleCycleMusic}
          onSelectMusic={handleSelectMusic}
          onExportSave={handleExportSave}
          onImportSave={handleImportSave}
          onBack={handleGoBack}
        />
      )}

      {/* LEVEL 4: FULL-SCREEN 3-TIER GARAGE / DEALERSHIP & ARMORY */}
      {activeScreen === 'garage' && (
        <GarageModal
          saveState={saveState}
          testMode={testMode}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectOrBuyCar={handleSelectOrBuyCar}
          onSelectOrBuyFrontWeapon={handleSelectOrBuyFrontWeapon}
          onSelectOrBuyRearWeapon={handleSelectOrBuyRearWeapon}
          onSelectOrBuyPaint={handleSelectOrBuyPaint}
          onSelectHullFinish={handleSelectHullFinish}
          onSelectOrBuyHeadlight={handleSelectOrBuyHeadlight}
          onSelectOrBuyPlanet={handleSelectOrBuyPlanet}
          onClose={handleCloseGarage}
          onShowcaseReady={handleGarageShowcaseReady}
        />
      )}

      {/* LEVEL 5: COMBAT HUD + TACTICAL PAUSE */}
      {!devMode && hud.phase === 'playing' && activeScreen !== 'garage' && (
        <GameHud
          hud={hud}
          muted={muted}
          language={saveState.language}
          selectedContract={saveState.selectedContract}
          onOpenShop={handleOpenGarage}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onCycleMusic={handleCycleMusic}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onVirtualInput={(t, s, d, n) => engineRef.current?.setVirtualInput(t, s, d, n)}
          onFire={() => engineRef.current?.triggerFire()}
          onMine={() => engineRef.current?.triggerMine()}
          onJump={() => engineRef.current?.triggerJump()}
          onEmp={() => engineRef.current?.triggerEmp()}
          onChopper={() => engineRef.current?.triggerChopper()}
          onDetonateRouteChanger={() => engineRef.current?.triggerDetonateRouteChanger()}
          onRearMirrorCanvas={(el) => engineRef.current?.setRearMirrorCanvas(el)}
        />
      )}

      {!devMode && hud.phase === 'paused' && activeScreen !== 'garage' && (
        <PauseModal
          hud={hud}
          muted={muted}
          language={saveState.language}
          selectedContract={saveState.selectedContract}
          onResume={handleResume}
          onRestart={handleStartRace}
          onOpenShop={handleOpenGarage}
          onCycleMusic={handleCycleMusic}
          onToggleMute={handleToggleMute}
          onReturnToBriefing={handleReturnToBriefing}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {/* DEVELOPER FREE-CAM, MARKER & 3D INSPECTOR */}
      {devMode && (
        <DevInspectorOverlay
          engineRef={engineRef}
          initialPlanetId={saveState.selectedPlanet}
          language={saveState.language}
          onExit={handleExitDevMode}
        />
      )}

      {/* LEVEL 6: 3-STEP POST-RACE CASCADE */}
      {hud.phase === 'raceFinish' && activeScreen === 'post_race' && (
        <PostRaceCascade
          hud={hud}
          saveState={saveState}
          raceContract={lastSettlement.contract}
          contractPassed={lastSettlement.passed}
          contractBonus={lastSettlement.bonus}
          bossRewardText={lastSettlement.bossRewardText}
          onNextRace={handleStartRace}
          onOpenGarage={handleOpenGarage}
          onOpenCareerMap={() => {
            syncCashFromEngine();
            void runSceneTransition({ target: 'career_map' });
          }}
          onQuitToTitle={handleQuitToTitle}
          onLaunchTransfer={handleLaunchTransfer}
        />
      )}

      {/* INTERPLANETARY SHUTTLE TRANSFER CUTSCENE */}
      {activeCutscene && (
        <InterplanetaryCutscene
          fromWorld={activeCutscene.from}
          toWorld={activeCutscene.to}
          carId={saveState.selectedCar}
          paintId={saveState.selectedPaint}
          language={saveState.language}
          onComplete={handleCompleteCutscene}
        />
      )}

      {/* STRICT PITCH-BLACK 4-STEP SCENE TRANSITION LOADING SCREEN */}
      <BlackTransitionScreen
        visible={bootStage === 'loading' || transition.visible}
        fadingOut={bootStage === 'loading' ? false : transition.fadingOut}
        progress={transition.progress}
        statusText={transition.statusText}
        hintText={transition.hintText}
      />

      {/* STAGE 1: COLD-BOOT STUDIO LOGO SPLASH SCREEN (z-10000, ~2.8s) */}
      {bootStage === 'splash' && (
        <StudioSplashScreen onComplete={() => void handleStudioSplashComplete()} />
      )}

      {/* Top-Right Tactical Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed top-20 right-4 z-[80] flex flex-col gap-2 pointer-events-none max-w-xs w-full">
          {toasts.map((toast) => {
            const borderCls =
              toast.tone === 'amber'
                ? 'border-amber-400/35 text-amber-300'
                : toast.tone === 'emerald'
                ? 'border-emerald-400/35 text-emerald-300'
                : 'border-cyan-400/35 text-cyan-300';
            const barCls =
              toast.tone === 'amber'
                ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]'
                : toast.tone === 'emerald'
                ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                : 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.75)]';
            return (
              <div
                key={toast.id}
                className={`relative garage-chamfer-card bg-[#0a101d]/90 backdrop-blur-md border pl-5 pr-4 py-2.5 shadow-2xl animate-toast-in flex items-center gap-3 ${borderCls}`}
              >
                <span className={`absolute left-0 top-1 bottom-1 w-[3px] ${barCls}`} aria-hidden="true" />
                {toast.tone === 'amber' ? (
                  <Sparkles className="w-4 h-4 shrink-0" />
                ) : toast.tone === 'emerald' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <Wrench className="w-4 h-4 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-display text-xs font-bold uppercase tracking-[0.12em] truncate">
                    {toast.title}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-300 truncate">
                    {toast.detail}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
