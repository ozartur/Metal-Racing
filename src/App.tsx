import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GarageModal } from './components/GarageModal';
import { OutcomeModal } from './components/OutcomeModal';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { RockRacingEngine } from './game/engine';
import {
  CAR_CATALOG,
  CarId,
  FRONT_WEAPONS,
  FrontWeaponId,
  GamePhase,
  HudSnapshot,
  PAINT_OPTIONS,
  PaintId,
  PLANETS,
  PlanetId,
  REAR_WEAPONS,
  RearWeaponId,
  SaveState,
  UPGRADE_CONFIGS,
  UpgradeLevels,
} from './game/types';

const SAVE_KEY = 'rock_carnage_save_v2';

const DEFAULT_SAVE: SaveState = {
  cash: 600,
  wins: 0,
  takedowns: 0,
  selectedCar: 'dirt_devil',
  unlockedCars: ['dirt_devil'],
  selectedPlanet: 'chem_vi',
  unlockedPlanets: ['chem_vi', 'drakonis'],
  selectedPaint: 'crimson',
  unlockedPaints: ['crimson'],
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
};

function loadSaveState(): SaveState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      upgrades: {
        ...DEFAULT_SAVE.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      unlockedCars: Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0
        ? parsed.unlockedCars
        : ['dirt_devil'],
      unlockedPlanets: Array.isArray(parsed.unlockedPlanets) && parsed.unlockedPlanets.length > 0
        ? parsed.unlockedPlanets
        : ['chem_vi', 'drakonis'],
      unlockedPaints: Array.isArray(parsed.unlockedPaints) && parsed.unlockedPaints.length > 0
        ? parsed.unlockedPaints
        : ['crimson'],
      unlockedFrontWeapons: Array.isArray(parsed.unlockedFrontWeapons) && parsed.unlockedFrontWeapons.length > 0
        ? parsed.unlockedFrontWeapons
        : ['plasma'],
      unlockedRearWeapons: Array.isArray(parsed.unlockedRearWeapons) && parsed.unlockedRearWeapons.length > 0
        ? parsed.unlockedRearWeapons
        : ['mine'],
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RockRacingEngine | null>(null);
  const returnPhaseRef = useRef<GamePhase>('title');

  const [saveState, setSaveState] = useState<SaveState>(() => loadSaveState());
  const [muted, setMuted] = useState(false);
  const [musicTrackIdx, setMusicTrackIdx] = useState(-1);
  const [hud, setHud] = useState<HudSnapshot>({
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
    minimapPath: '',
    minimapDots: [],
    callout: null,
    bombAlert: null,
    standings: [],
  });

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(saveState));
    } catch {
      // Ignore quota errors
    }
  }, [saveState]);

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
        }
        if (
          requestedPhase === 'raceFinish' ||
          requestedPhase === 'paused' ||
          requestedPhase === 'shop'
        ) {
          const liveCash = engine.getCash();
          const liveTakedowns = engine.getTakedowns();
          setSaveState((prev) => ({
            ...prev,
            cash: liveCash,
            takedowns: prev.takedowns + (requestedPhase === 'raceFinish' ? liveTakedowns : 0),
          }));
        }
      },
    );

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const prevPhaseRef = useRef<GamePhase>('title');
  useEffect(() => {
    if (prevPhaseRef.current !== 'raceFinish' && hud.phase === 'raceFinish' && hud.place === 1) {
      setSaveState((prev) => ({ ...prev, wins: prev.wins + 1 }));
    }
    prevPhaseRef.current = hud.phase;
  }, [hud.phase, hud.place]);

  const handleStartRace = () => {
    soundEngine.unlock();
    engineRef.current?.startRace();
    setMusicTrackIdx(soundEngine.getCurrentTrackIdx());
  };

  const handleOpenShop = () => {
    soundEngine.unlock();
    syncCashFromEngine();
    returnPhaseRef.current = hud.phase === 'shop' ? returnPhaseRef.current : hud.phase;
    engineRef.current?.setPhase('shop');
  };

  const handleCloseShop = () => {
    const prev = returnPhaseRef.current;
    const targetPhase: GamePhase =
      prev === 'title' || prev === 'raceFinish' || prev === 'paused' ? prev : 'playing';
    engineRef.current?.setPhase(targetPhase);
  };

  const handlePause = () => {
    engineRef.current?.setPhase('paused');
  };

  const handleResume = () => {
    engineRef.current?.setPhase('playing');
  };

  const handleQuitToTitle = () => {
    syncCashFromEngine();
    engineRef.current?.setPhase('title');
    setMusicTrackIdx(soundEngine.getCurrentTrackIdx());
  };

  const handleToggleMute = () => {
    soundEngine.unlock();
    setMuted(soundEngine.toggleMuteAll());
  };

  const handleCycleMusic = () => {
    soundEngine.unlock();
    const idx = soundEngine.cycleMusicTrack(hud.phase === 'title');
    setMusicTrackIdx(idx);
    setHud((prev) => ({ ...prev, musicTrackIdx: idx }));
  };

  const handleBuyUpgrade = (key: keyof UpgradeLevels) => {
    soundEngine.unlock();
    const cfg = UPGRADE_CONFIGS.find((u) => u.key === key);
    if (!cfg) return;

    setSaveState((prev) => {
      const level = prev.upgrades[key];
      if (level >= cfg.maxLevel) return prev;
      const cost = cfg.costs[level];
      if (prev.cash < cost) return prev;

      const updated: SaveState = {
        ...prev,
        cash: prev.cash - cost,
        upgrades: { ...prev.upgrades, [key]: level + 1 },
      };
      soundEngine.playPickup();
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyCar = (carId: CarId) => {
    soundEngine.unlock();
    const car = CAR_CATALOG.find((c) => c.id === carId);
    if (!car) return;

    setSaveState((prev) => {
      const owned = prev.unlockedCars.includes(carId);
      const sigWeapon = car.defaultFrontWeapon;
      const nextFrontWeapons = prev.unlockedFrontWeapons.includes(sigWeapon)
        ? prev.unlockedFrontWeapons
        : [...prev.unlockedFrontWeapons, sigWeapon];

      if (owned) {
        const updated: SaveState = {
          ...prev,
          selectedCar: carId,
          selectedFrontWeapon: sigWeapon,
          unlockedFrontWeapons: nextFrontWeapons,
        };
        engineRef.current?.syncSaveState(updated);
        return updated;
      }
      if (prev.cash < car.price) return prev;
      const updated: SaveState = {
        ...prev,
        cash: prev.cash - car.price,
        selectedCar: carId,
        unlockedCars: [...prev.unlockedCars, carId],
        selectedFrontWeapon: sigWeapon,
        unlockedFrontWeapons: nextFrontWeapons,
      };
      soundEngine.playPickup();
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyFrontWeapon = (weaponId: FrontWeaponId) => {
    soundEngine.unlock();
    const fw = FRONT_WEAPONS.find((w) => w.id === weaponId);
    if (!fw) return;

    setSaveState((prev) => {
      const owned = prev.unlockedFrontWeapons.includes(weaponId);
      if (owned) {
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
      soundEngine.playPickup();
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyRearWeapon = (weaponId: RearWeaponId) => {
    soundEngine.unlock();
    const rw = REAR_WEAPONS.find((w) => w.id === weaponId);
    if (!rw) return;

    setSaveState((prev) => {
      const owned = prev.unlockedRearWeapons.includes(weaponId);
      if (owned) {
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
      soundEngine.playPickup();
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyPaint = (paintId: PaintId) => {
    soundEngine.unlock();
    const opt = PAINT_OPTIONS.find((p) => p.id === paintId);
    if (!opt) return;

    setSaveState((prev) => {
      const owned = prev.unlockedPaints.includes(paintId);
      if (owned) {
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
      soundEngine.playPickup();
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  const handleSelectOrBuyPlanet = (planetId: PlanetId) => {
    soundEngine.unlock();
    const pl = PLANETS.find((p) => p.id === planetId);
    if (!pl) return;

    setSaveState((prev) => {
      const owned = prev.unlockedPlanets.includes(planetId);
      if (owned) {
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
      soundEngine.playPickup();
      engineRef.current?.syncSaveState(updated);
      return updated;
    });
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-slate-950">
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {hud.phase === 'title' && (
        <TitleScreen
          saveState={saveState}
          muted={muted}
          musicTrackIdx={hud.musicTrackIdx ?? musicTrackIdx}
          onStartRace={handleStartRace}
          onOpenShop={handleOpenShop}
          onSelectOrBuyPlanet={handleSelectOrBuyPlanet}
          onSelectOrBuyCar={handleSelectOrBuyCar}
          onSelectOrBuyPaint={handleSelectOrBuyPaint}
          onToggleMute={handleToggleMute}
          onCycleMusic={handleCycleMusic}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          muted={muted}
          onOpenShop={handleOpenShop}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onCycleMusic={handleCycleMusic}
          onVirtualInput={(t, s, d) => engineRef.current?.setVirtualInput(t, s, d)}
          onFire={() => engineRef.current?.triggerFire()}
          onMine={() => engineRef.current?.triggerMine()}
          onJump={() => engineRef.current?.triggerJump()}
          onEmp={() => engineRef.current?.triggerEmp()}
          onChopper={() => engineRef.current?.triggerChopper()}
        />
      )}

      {hud.phase === 'shop' && (
        <GarageModal
          saveState={saveState}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectOrBuyCar={handleSelectOrBuyCar}
          onSelectOrBuyFrontWeapon={handleSelectOrBuyFrontWeapon}
          onSelectOrBuyRearWeapon={handleSelectOrBuyRearWeapon}
          onSelectOrBuyPaint={handleSelectOrBuyPaint}
          onSelectOrBuyPlanet={handleSelectOrBuyPlanet}
          onClose={handleCloseShop}
        />
      )}

      {(hud.phase === 'paused' || hud.phase === 'raceFinish') && (
        <OutcomeModal
          hud={hud}
          onResume={hud.phase === 'paused' ? handleResume : undefined}
          onRematch={handleStartRace}
          onOpenShop={handleOpenShop}
          onQuitToTitle={handleQuitToTitle}
        />
      )}
    </main>
  );
}
