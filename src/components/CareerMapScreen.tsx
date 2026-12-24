import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CloudFog,
  Crown,
  Globe,
  Lock,
  Moon,
  Mountain,
  ShieldAlert,
  Skull,
  Snowflake,
  Sun,
  Sunset,
  Trees,
  Trophy,
  Wind,
  Wrench,
  X,
  Building2,
  Factory,
  Flame,
  Orbit,
  Radio,
  Rocket,
  Sparkles,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getCarInfo, getCareerWorldInfo, getDivisionInfo, getLocale, getPlanetInfo } from '../game/i18n';
import { getPlanetTheme } from '../game/planetTheme';
import { getPlanetTrackPreview } from '../game/track';
import {
  EnvironmentBiome,
  getCareerWorldProgress,
  getNextCareerWorld,
  getPrevCareerWorld,
  PLANETS,
  PlanetConfig,
  PlanetId,
  SaveState,
} from '../game/types';
import { TrackPreviewSvg } from './TrackPreviewSvg';

type ActiveCareerWorld = 'terra_prime' | 'glacius_vii' | 'luna_ix' | 'ares_iv' | 'kronos_v';

interface CareerMapScreenProps {
  saveState: SaveState;
  activeWorld: ActiveCareerWorld;
  onChangeWorld: (w: ActiveCareerWorld) => void;
  onBack: () => void;
  onOpenGarage: () => void;
  onSelectPlanetForBriefing: (planetId: PlanetId) => void;
  onUnlockPlanet: (planetId: PlanetId) => void;
  onLaunchTransfer: (fromWorld: ActiveCareerWorld, toWorld: ActiveCareerWorld) => void;
}

const WORLD_TABS: Array<{ id: ActiveCareerWorld; labelEn: string; labelUk: string }> = [
  { id: 'terra_prime', labelEn: 'TERRA · 15', labelUk: 'ЗЕМЛЯ · 15' },
  { id: 'glacius_vii', labelEn: 'GLACIUS · 1', labelUk: 'ГЛАСІУС · 1' },
  { id: 'luna_ix', labelEn: 'LUNA-IX · 19', labelUk: 'МІСЯЦЬ · 19' },
  { id: 'ares_iv', labelEn: 'ARES IV · 16', labelUk: 'МАРС · 16' },
  { id: 'kronos_v', labelEn: 'KRONOS-V · 33', labelUk: 'КРОНОС · 33' },
];

function getEnvBiomeMeta(biome: EnvironmentBiome | undefined, lang: 'en' | 'uk') {
  switch (biome) {
    case 'cliffs':
      return {
        label: lang === 'uk' ? 'Скелі' : 'Cliffs',
        cls: 'bg-stone-500/20 border-stone-400/50 text-stone-200',
        Icon: Mountain,
      };
    case 'forest':
      return {
        label: lang === 'uk' ? 'Ліс' : 'Forest',
        cls: 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300',
        Icon: Trees,
      };
    case 'city':
      return {
        label: lang === 'uk' ? 'Місто' : 'City',
        cls: 'bg-violet-500/15 border-violet-400/45 text-violet-300',
        Icon: Building2,
      };
    case 'desert':
      return {
        label: lang === 'uk' ? 'Пустеля' : 'Desert',
        cls: 'bg-orange-500/15 border-orange-400/45 text-orange-300',
        Icon: Sun,
      };
    case 'snow':
      return {
        label: lang === 'uk' ? 'Сніг' : 'Snow',
        cls: 'bg-sky-500/15 border-sky-400/45 text-sky-200',
        Icon: Snowflake,
      };
    case 'crater_colony':
      return {
        label: lang === 'uk' ? 'Біокуполи' : 'Colony',
        cls: 'bg-amber-500/20 border-amber-400/55 text-amber-200',
        Icon: Globe,
      };
    case 'orbital_ring':
      return {
        label: lang === 'uk' ? 'Кільце' : 'Orbital Ring',
        cls: 'bg-yellow-500/20 border-yellow-400/55 text-yellow-200',
        Icon: Orbit,
      };
    case 'helium_mines':
      return {
        label: lang === 'uk' ? 'Гелій-3' : 'He-3 Mines',
        cls: 'bg-orange-500/20 border-orange-400/55 text-orange-200',
        Icon: Factory,
      };
    case 'polar_ice':
      return {
        label: lang === 'uk' ? 'Поляр. лід' : 'Polar Ice',
        cls: 'bg-cyan-500/20 border-cyan-400/55 text-cyan-200',
        Icon: Snowflake,
      };
    case 'lava_tubes':
      return {
        label: lang === 'uk' ? 'Тунелі' : 'Lava Tubes',
        cls: 'bg-rose-500/20 border-rose-400/55 text-rose-200',
        Icon: Flame,
      };
    case 'radar_array':
      return {
        label: lang === 'uk' ? 'Радари' : 'Radar Array',
        cls: 'bg-blue-500/20 border-blue-400/55 text-blue-200',
        Icon: Radio,
      };
    case 'spaceport_dock':
      return {
        label: lang === 'uk' ? 'Космопорт' : 'Spaceport',
        cls: 'bg-indigo-500/20 border-indigo-400/55 text-indigo-200',
        Icon: Rocket,
      };
    case 'mare_dunes':
      return {
        label: lang === 'uk' ? 'Реголіт' : 'Dust Sea',
        cls: 'bg-slate-500/25 border-slate-400/50 text-slate-200',
        Icon: Sparkles,
      };
    case 'mars_volcano':
      return {
        label: lang === 'uk' ? 'Вулкан' : 'Caldera',
        cls: 'bg-orange-500/25 border-orange-400/60 text-orange-200',
        Icon: Flame,
      };
    case 'mars_biodomes':
      return {
        label: lang === 'uk' ? 'Біокуполи' : 'Biodomes',
        cls: 'bg-lime-500/20 border-lime-400/55 text-lime-200',
        Icon: Globe,
      };
    case 'mars_rift':
      return {
        label: lang === 'uk' ? 'Розлом' : 'Rift Canyon',
        cls: 'bg-red-500/20 border-red-400/55 text-red-200',
        Icon: Mountain,
      };
    case 'mars_forge':
      return {
        label: lang === 'uk' ? 'Плавильня' : 'Smelter',
        cls: 'bg-amber-500/25 border-amber-400/60 text-amber-200',
        Icon: Factory,
      };
    case 'mars_elevator':
      return {
        label: lang === 'uk' ? 'Ліфт' : 'Elevator',
        cls: 'bg-yellow-500/20 border-yellow-400/55 text-yellow-200',
        Icon: Orbit,
      };
    case 'mars_dustsea':
      return {
        label: lang === 'uk' ? 'Плато' : 'Mesas',
        cls: 'bg-rose-500/20 border-rose-400/55 text-rose-200',
        Icon: Sun,
      };
    case 'mars_polar':
      return {
        label: lang === 'uk' ? 'Сухий лід' : 'Dry Ice',
        cls: 'bg-sky-500/20 border-sky-300/55 text-sky-200',
        Icon: Snowflake,
      };
    case 'kronos_citadel':
      return {
        label: lang === 'uk' ? 'Цитадель' : 'Citadel',
        cls: 'bg-purple-500/25 border-amber-400/60 text-amber-200',
        Icon: Crown,
      };
    case 'kronos_rings':
      return {
        label: lang === 'uk' ? 'Криж. кільця' : 'Ice Rings',
        cls: 'bg-sky-500/25 border-cyan-300/60 text-cyan-100',
        Icon: Orbit,
      };
    case 'kronos_storm':
      return {
        label: lang === 'uk' ? 'Шторм' : 'Plasma Storm',
        cls: 'bg-violet-500/25 border-fuchsia-400/60 text-fuchsia-200',
        Icon: Sparkles,
      };
    case 'kronos_hyperrail':
      return {
        label: lang === 'uk' ? 'Гіперрейка' : 'Hyper-Rail',
        cls: 'bg-amber-500/25 border-yellow-300/60 text-yellow-200',
        Icon: Orbit,
      };
    case 'kronos_dock':
      return {
        label: lang === 'uk' ? 'Верф' : 'Drydock',
        cls: 'bg-cyan-500/25 border-sky-400/60 text-sky-200',
        Icon: Rocket,
      };
    case 'kronos_prism':
      return {
        label: lang === 'uk' ? 'Призми' : 'Prism',
        cls: 'bg-fuchsia-500/25 border-pink-400/60 text-pink-200',
        Icon: Sparkles,
      };
    case 'kronos_turbine':
      return {
        label: lang === 'uk' ? 'Турбіни' : 'Turbines',
        cls: 'bg-orange-500/25 border-amber-400/60 text-amber-200',
        Icon: Wind,
      };
    case 'kronos_voidgate':
      return {
        label: lang === 'uk' ? 'Портал' : 'Void Gate',
        cls: 'bg-indigo-500/25 border-purple-400/60 text-purple-200',
        Icon: Radio,
      };
    default:
      return {
        label: lang === 'uk' ? 'Індустрія' : 'Industrial',
        cls: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
        Icon: Factory,
      };
  }
}

function formatBestTime(sec: number) {
  const mins = Math.floor(sec / 60);
  const rem = (sec % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${rem}`;
}

export const CareerMapScreen: React.FC<CareerMapScreenProps> = ({
  saveState,
  activeWorld,
  onChangeWorld,
  onBack,
  onOpenGarage,
  onSelectPlanetForBriefing,
  onUnlockPlanet,
  onLaunchTransfer,
}) => {
  const [unlockTarget, setUnlockTarget] = useState<PlanetConfig | null>(null);
  const lang = saveState.language;
  const t = getLocale(lang).careerMap;
  const activeCar = getCarInfo(saveState.selectedCar, lang);

  const launchedWorlds = saveState.launchedWorlds ?? ['terra_prime'];
  const isWorldLaunched = (wId: ActiveCareerWorld) =>
    wId === 'terra_prime' || wId === 'glacius_vii' || launchedWorlds.includes(wId);
  const getWorldProg = (wId: ActiveCareerWorld) => getCareerWorldProgress(wId, saveState);

  const worldPlanets = PLANETS.filter(
    (p) => (p.worldId ?? 'terra_prime') === activeWorld,
  ).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  const activeProg = getWorldProg(activeWorld);
  const nextWorld = getNextCareerWorld(activeWorld);
  const nextWorldInfo = nextWorld ? getCareerWorldInfo(nextWorld, lang) : null;
  const nextWorldLocked = !!nextWorld && !isWorldLaunched(nextWorld);

  const totalGoldMedals = Object.values(saveState.planetProgress).reduce(
    (sum, p) => sum + (p.wins > 0 ? 1 : 0),
    0,
  );
  const defeatedBosses = saveState.defeatedBosses ?? [];

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between safe-inset-hud md:p-6 bg-slate-950/78 backdrop-blur-sm tactical-scanlines animate-layer-in">
      {/* Top Navigation Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 cyber-topbar bg-slate-950/92 border-b-2 border-amber-500 px-3 sm:px-5 py-2.5 sm:py-3 shadow-2xl">
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              onBack();
            }}
            className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 bg-slate-900 hover:bg-amber-500 text-amber-400 hover:text-slate-950 border border-amber-500/70 font-display font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer cyber-btn-slant whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t.back}</span>
          </button>

          <div>
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-cyan-300">
              {t.levelLabel}
            </div>
            <h1 className="font-display text-base sm:text-lg md:text-2xl font-bold uppercase text-white leading-tight">
              {t.heading}
            </h1>
          </div>
        </div>

        {/* World Switcher Tabs */}
        <div className="flex items-center gap-1.5 order-3 w-full sm:order-2 sm:w-auto justify-center">
          {WORLD_TABS.map((tab) => {
            const active = activeWorld === tab.id;
            const launched = isWorldLaunched(tab.id);
            const prevW = getPrevCareerWorld(tab.id);
            const readyToLaunch = !launched && !!prevW && isWorldLaunched(prevW) && getWorldProg(prevW).complete;
            const { won, total: count } = getWorldProg(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  if (launched) {
                    onChangeWorld(tab.id);
                  } else if (readyToLaunch && prevW) {
                    onLaunchTransfer(prevW, tab.id);
                  }
                }}
                disabled={!launched && !readyToLaunch}
                className={`px-3 py-1.5 cyber-btn-slant border text-[10px] sm:text-xs font-display font-bold uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  active
                    ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.35)] cursor-pointer'
                    : readyToLaunch
                    ? 'bg-amber-500/20 text-amber-200 border-amber-400 hover:bg-amber-400 hover:text-slate-950 cursor-pointer animate-pulse'
                    : launched
                    ? 'bg-slate-900/90 text-slate-300 border-white/15 hover:border-cyan-400/50 hover:text-white cursor-pointer'
                    : 'bg-slate-950/70 text-slate-500 border-white/10 opacity-70 cursor-not-allowed'
                }`}
              >
                {!launched && (
                  readyToLaunch ? <Rocket className="w-3 h-3 shrink-0" /> : <Lock className="w-3 h-3 shrink-0" />
                )}
                <span>{lang === 'uk' ? tab.labelUk : tab.labelEn}</span>
                <span
                  className={`font-mono-tabular text-[9px] ${
                    active ? 'text-slate-900/80' : launched ? 'text-cyan-300/80' : 'text-slate-500'
                  }`}
                >
                  {won}/{count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 sm:gap-4 order-2 sm:order-3">
          <div className="hidden md:flex items-center gap-3 text-xs font-mono-tabular">
            <span className="text-amber-300 font-bold flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              {totalGoldMedals}/{PLANETS.length} {t.sectorsWon}
            </span>
            <span className="text-slate-600">/</span>
            <span className="text-emerald-400 font-extrabold text-sm">
              ${saveState.cash.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              onOpenGarage();
            }}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-2 cyber-btn-slant bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-400/50 font-display font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>{t.garage}</span>
          </button>
        </div>
      </header>

      {/* Center Sector Map Nodes */}
      <div className="flex-1 min-h-0 py-4 overflow-y-auto tactical-scroll">
        {/* Interplanetary Shuttle Transfer Card */}
        {nextWorld && nextWorldInfo && (nextWorldLocked || activeProg.complete) && (
          <div className="max-w-6xl mx-auto mb-4">
            {activeProg.complete ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  onLaunchTransfer(activeWorld, nextWorld);
                }}
                className={`w-full p-4 cyber-chamfer-sm transition-all flex flex-wrap items-center justify-between gap-3 cursor-pointer ${
                  nextWorldLocked
                    ? 'bg-gradient-to-r from-amber-500/25 via-orange-500/20 to-cyan-500/25 border-2 border-amber-400 hover:brightness-110 shadow-[0_0_28px_rgba(251,191,36,0.3)]'
                    : 'bg-slate-900/90 border border-amber-400/60 hover:border-amber-300 hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 text-left">
                  <span className="w-11 h-11 cyber-btn-slant bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                    <Rocket className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="text-[10px] font-mono-tabular font-extrabold uppercase tracking-[0.2em] text-amber-300">
                      {lang === 'uk'
                        ? nextWorldLocked
                          ? 'ТРАНСФЕР РОЗБЛОКОВАНО'
                          : 'ПЛАНЕТУ ПРОЙДЕНО · ПОВТОР ПЕРЕЛЬОТУ'
                        : nextWorldLocked
                        ? 'TRANSFER FLIGHT READY'
                        : 'WORLD COMPLETE · REPLAY FLIGHT'}
                    </div>
                    <div className="font-display text-lg sm:text-xl font-bold uppercase text-white">
                      {lang === 'uk'
                        ? `ПЕРЕЛІТ ШАТЛОМ → ${nextWorldInfo.name}`
                        : `LAUNCH SHUTTLE → ${nextWorldInfo.name}`}
                    </div>
                  </div>
                </div>
                <span className="px-4 py-2 cyber-btn-slant bg-amber-400 text-slate-950 font-display text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                  <span>{lang === 'uk' ? 'ЗАПУСК ШАТЛА' : 'LAUNCH SHUTTLE'}</span>
                  <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            ) : (
              <div className="w-full px-4 py-3 cyber-chamfer-sm bg-slate-900/80 border border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
                <span className="flex items-center gap-2 text-slate-300">
                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  {lang === 'uk'
                    ? `Переліт на ${nextWorldInfo.name}: пройдіть усі траси або переможіть боса цієї планети`
                    : `Transfer to ${nextWorldInfo.name}: complete all tracks or defeat this planet's boss`}
                </span>
                <span className="text-amber-300 font-bold">
                  {activeProg.won} / {activeProg.total}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch pb-2">
          {worldPlanets.map((planet, idx) => {
            const pInfo = getPlanetInfo(planet.id, lang);
            const divInfo = getDivisionInfo(planet.id, lang);
            const theme = getPlanetTheme(planet.biomeTheme);
            const envMeta = getEnvBiomeMeta(planet.envBiome, lang);
            const EnvIcon = envMeta.Icon;
            const unlocked = saveState.unlockedPlanets.includes(planet.id);
            const selected = saveState.selectedPlanet === planet.id;
            const isBoss = Boolean(planet.isBossDuel);
            const bossDefeated = defeatedBosses.includes(planet.id);
            const prog = saveState.planetProgress[planet.id] ?? {
              wins: 0,
              bestPlace: null,
              races: 0,
            };
            const bestTime = saveState.bestTimes?.[planet.id];
            const preview = getPlanetTrackPreview(planet.id);
            const strokeHex = `#${planet.accentHex.toString(16).padStart(6, '0')}`;
            const goldTarget = Math.min(3, prog.wins);
            const numLabel = `${String(idx + 1).padStart(2, '0')} / ${String(worldPlanets.length).padStart(2, '0')}`;

            return (
              <div
                key={planet.id}
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  if (unlocked) {
                    onSelectPlanetForBriefing(planet.id);
                  } else {
                    setUnlockTarget(planet);
                  }
                }}
                className={`flex flex-col justify-between transition-all cursor-pointer group ${
                  isBoss
                    ? 'cyber-panel ring-1 ring-rose-500/80 bg-gradient-to-b from-rose-950/55 via-slate-950/92 to-amber-950/35 shadow-[0_0_28px_rgba(244,63,94,0.22)] hover:-translate-y-1'
                    : `cyber-panel ${
                        selected
                          ? 'ring-1 ring-amber-400/80'
                          : unlocked
                          ? 'hover:-translate-y-1'
                          : 'opacity-90 hover:opacity-100'
                      }`
                }`}
              >
                <div
                  className={`h-1.5 w-full ${
                    isBoss
                      ? 'bg-gradient-to-r from-rose-500 via-amber-400 to-rose-500'
                      : unlocked
                      ? 'hazard-stripes'
                      : 'bg-slate-800'
                  }`}
                />

                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-[0.18em] mb-1.5">
                      <span className={`font-bold ${isBoss ? 'text-rose-300' : 'text-cyan-300'}`}>
                        {divInfo.division}
                      </span>
                      <span className="text-slate-400">{numLabel}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-white uppercase leading-tight">
                        {pInfo.name}
                      </h2>
                      {isBoss && bossDefeated ? (
                        <span className="flex items-center gap-1 text-[10px] font-mono-tabular font-extrabold text-amber-300 shrink-0 bg-amber-500/20 border border-amber-400/50 px-1.5 py-0.5">
                          <Crown className="w-3.5 h-3.5" />
                          {lang === 'uk' ? 'ПЕРЕМОЖЕНО' : 'DEFEATED'}
                        </span>
                      ) : !unlocked ? (
                        <Lock className="w-5 h-5 text-amber-400 shrink-0" />
                      ) : prog.wins > 0 ? (
                        <span className="flex items-center gap-1 text-xs font-mono-tabular font-bold text-amber-300 shrink-0">
                          <Trophy className="w-4 h-4" />
                          {goldTarget}/3 {t.gold}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mb-2 text-[9px] font-mono-tabular uppercase tracking-wider">
                      {isBoss && (
                        <span className="px-1.5 py-0.5 border bg-rose-600/30 border-rose-400 text-rose-100 font-extrabold flex items-center gap-1">
                          <Skull className="w-3 h-3" />
                          {lang === 'uk' ? 'БОС 1 НА 1' : 'BOSS 1v1'}
                        </span>
                      )}
                      {planet.isReverse && (
                        <span className="px-1.5 py-0.5 border bg-amber-500/20 border-amber-400/60 text-amber-200 font-bold">
                          {lang === 'uk' ? '↺ РЕВЕРС' : '↺ REVERSE'}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 border bg-slate-900 border-cyan-400/35 text-cyan-200 font-bold">
                        {planet.laps} {lang === 'uk' ? (planet.laps >= 5 ? 'КІЛ' : 'КОЛА') : 'LAPS'}
                      </span>
                      <span className={`px-1.5 py-0.5 border flex items-center gap-1 ${envMeta.cls}`}>
                        <EnvIcon className="w-3 h-3" />
                        {envMeta.label}
                      </span>
                      {planet.timeOfDay === 'night' && (
                        <span className="px-1.5 py-0.5 border bg-indigo-500/20 border-indigo-400/50 text-indigo-200 flex items-center gap-1">
                          <Moon className="w-3 h-3" />
                          {lang === 'uk' ? 'НІЧ' : 'NIGHT'}
                        </span>
                      )}
                      {planet.timeOfDay === 'dusk' && (
                        <span className="px-1.5 py-0.5 border bg-orange-500/20 border-orange-400/45 text-orange-200 flex items-center gap-1">
                          <Sunset className="w-3 h-3" />
                          {lang === 'uk' ? 'СУТІНКИ' : 'DUSK'}
                        </span>
                      )}
                      {planet.weather === 'fog' && (
                        <span className="px-1.5 py-0.5 border bg-slate-500/25 border-slate-300/40 text-slate-200 flex items-center gap-1">
                          <CloudFog className="w-3 h-3" />
                          {lang === 'uk' ? 'ТУМАН' : 'FOG'}
                        </span>
                      )}
                      {planet.weather === 'blizzard' && (
                        <span className="px-1.5 py-0.5 border bg-cyan-500/20 border-cyan-300/50 text-cyan-100 flex items-center gap-1">
                          <Snowflake className="w-3 h-3" />
                          {lang === 'uk' ? 'ХУРТОВИНА' : 'BLIZZARD'}
                        </span>
                      )}
                      {planet.weather === 'sandstorm' && (
                        <span className="px-1.5 py-0.5 border bg-amber-600/25 border-amber-400/50 text-amber-200 flex items-center gap-1">
                          <Wind className="w-3 h-3" />
                          {lang === 'uk' ? 'БУРЯ' : 'STORM'}
                        </span>
                      )}
                      {activeWorld !== 'terra_prime' && (
                        <span className="px-1.5 py-0.5 bg-slate-900 border border-white/15 text-slate-300">
                          {theme.gravityTag}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed mb-4">
                      {pInfo.subtitle}
                    </p>

                    {/* Track Hologram Box */}
                    <div className="relative h-36 w-full bg-slate-950/90 border border-white/12 p-3 pt-5 pb-6 mb-4 flex items-center justify-center">
                      <div className="absolute top-1.5 left-2.5 right-2.5 flex items-center justify-between text-[9px] font-mono-tabular uppercase tracking-wider text-slate-400">
                        {preview.shortcutsCount > 0 || preview.gapsCount > 0 || preview.collapsingCount > 0 ? (
                          <>
                            <span className="flex items-center gap-1 text-cyan-300">
                              <span className="inline-block w-3 border-t-2 border-dashed border-cyan-400" />
                              {preview.shortcutsCount} {t.mapLegendShortcuts}
                            </span>
                            <span className="flex items-center gap-2.5">
                              <span className="flex items-center gap-1 text-rose-400">
                                <span className="inline-block w-2 h-1.5 bg-rose-500" />
                                {preview.gapsCount} {t.mapLegendGaps}
                              </span>
                              <span className="flex items-center gap-1 text-amber-400">
                                <span className="inline-block w-2 h-1.5 bg-amber-400" />
                                {preview.collapsingCount} {t.mapLegendFragile}
                              </span>
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="text-slate-300">{t.classicCircuit}</span>
                            <span className="text-emerald-400/90">●</span>
                          </>
                        )}
                      </div>
                      <TrackPreviewSvg preview={preview} strokeHex={strokeHex} unlocked={unlocked} />
                      <div className="absolute bottom-1.5 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono-tabular text-slate-400">
                        <span>{t.alt} {preview.minAlt}m..+{preview.maxAlt}m</span>
                        <span>{preview.ramps} {t.jumpRamps}</span>
                      </div>
                    </div>

                    {/* Sector Intel */}
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 font-mono-tabular text-[11px]">{t.threatLevel}</span>
                        <div className="flex gap-1">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <span
                              key={i}
                              className={`w-3.5 h-2 cyber-btn-slant ${
                                i < divInfo.threatLevel ? 'bg-rose-500' : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 font-mono-tabular text-[11px] flex items-center gap-1">
                          <Skull className="w-3.5 h-3.5 text-rose-400" />
                          {isBoss ? (lang === 'uk' ? 'Фінальний бос' : 'Final Boss') : t.sectorAce}
                        </span>
                        <span className={`font-display font-bold uppercase ${isBoss ? 'text-amber-300' : 'text-rose-300'}`}>
                          {divInfo.bossName}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 font-mono-tabular text-[11px]">
                          {t.firstPlacePurse}
                        </span>
                        <span className="font-mono-tabular font-extrabold text-emerald-400">
                          ${planet.prizeTable[0].toLocaleString()}
                        </span>
                      </div>

                      {typeof bestTime === 'number' && (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400 font-mono-tabular text-[11px]">
                            {lang === 'uk' ? 'Рекорд часу' : 'Best Time'}
                          </span>
                          <span className="font-mono-tabular font-bold text-cyan-300">
                            {formatBestTime(bestTime)}
                          </span>
                        </div>
                      )}

                      <div className="flex items-start gap-1.5 pt-2 border-t border-white/10 text-[11px] text-slate-400">
                        <ShieldAlert className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isBoss ? 'text-rose-400' : 'text-amber-400'}`} />
                        <span>{divInfo.hazardNote}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`w-full py-3 font-display text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      unlocked
                        ? isBoss
                          ? 'cyber-btn-slant bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white shadow-[0_0_18px_rgba(244,63,94,0.4)]'
                          : 'btn-launch'
                        : saveState.cash >= planet.unlockPrice
                        ? 'cyber-btn-slant bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                        : 'cyber-btn-slant bg-slate-800 text-slate-400 border border-white/10'
                    }`}
                  >
                    {unlocked ? (
                      <>
                        <span>
                          {isBoss
                            ? lang === 'uk'
                              ? 'КИНУТИ ВИКЛИК БОСУ'
                              : 'CHALLENGE BOSS'
                            : t.enterBriefing}
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>{t.unlockSector} · ${planet.unlockPrice.toLocaleString()}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Sector Progression Footer */}
      <footer className="flex items-center justify-between text-xs font-mono-tabular text-slate-400 px-2">
        <span>{t.footerHint}</span>
        <span className="hidden sm:inline text-cyan-300">
          {t.activeRig}: {activeCar.name.toUpperCase()}
        </span>
      </footer>

      {/* Layer-3 Sector Unlock Confirmation Sub-Modal */}
      {unlockTarget && (
        <div
          className="fixed inset-0 z-60 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-layer-in"
          onClick={() => setUnlockTarget(null)}
        >
          <div
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto tactical-scroll cyber-panel-cyan p-4 sm:p-6 animate-submodal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-cyan-300 tracking-[0.16em] uppercase mb-3">
              <span className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                {t.licenseHeader}
              </span>
              <button
                type="button"
                onClick={() => setUnlockTarget(null)}
                aria-label={t.close}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h3 className="font-display text-2xl font-bold text-white uppercase">
              {getPlanetInfo(unlockTarget.id, lang).name}
            </h3>
            <p className="text-xs text-slate-300 mt-1 mb-4">
              {getPlanetInfo(unlockTarget.id, lang).subtitle}
            </p>

            <div className="bg-cyan-500/10 border border-cyan-400/35 p-3.5 cyber-chamfer-sm mb-5 space-y-2 text-xs font-mono-tabular">
              <div className="flex justify-between">
                <span className="text-slate-300">{t.division}</span>
                <span className="text-cyan-300 font-bold">
                  {getDivisionInfo(unlockTarget.id, lang).division}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">{t.firstPrize}</span>
                <span className="text-emerald-400 font-bold">
                  ${unlockTarget.prizeTable[0].toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">{t.licenseFee}</span>
                <span className="text-amber-300 font-bold">
                  ${unlockTarget.unlockPrice.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setUnlockTarget(null)}
                className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/20 font-display text-xs font-bold uppercase tracking-wider cursor-pointer cyber-btn-slant"
              >
                {t.abort}
              </button>
              <button
                type="button"
                disabled={saveState.cash < unlockTarget.unlockPrice}
                onClick={() => {
                  const id = unlockTarget.id;
                  setUnlockTarget(null);
                  onUnlockPlanet(id);
                  onSelectPlanetForBriefing(id);
                }}
                className={`flex-[2] py-2.5 font-display text-xs font-extrabold uppercase tracking-wider cursor-pointer cyber-btn-slant ${
                  saveState.cash >= unlockTarget.unlockPrice
                    ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {saveState.cash >= unlockTarget.unlockPrice
                  ? `${t.unlockAndEnter} · $${unlockTarget.unlockPrice.toLocaleString()}`
                  : `${t.needCash} $${unlockTarget.unlockPrice.toLocaleString()}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
