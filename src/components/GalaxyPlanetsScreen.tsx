import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Globe,
  Lock,
  Orbit,
  Radio,
  Rocket,
  Thermometer,
  Trophy,
  Wind,
  Wrench,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getCareerWorldInfo, getLocale } from '../game/i18n';
import {
  CAREER_WORLDS,
  CareerWorldId,
  getCareerWorldProgress,
  getNextCareerWorld,
  getPrevCareerWorld,
  PLANETS,
  SaveState,
} from '../game/types';
import { PlanetOrbit3D } from './PlanetOrbit3D';

interface GalaxyPlanetsScreenProps {
  saveState: SaveState;
  onBack: () => void;
  onOpenGarage: () => void;
  onEnterWorldSectors: (worldId: CareerWorldId) => void;
  onLaunchTransfer: (fromWorld: CareerWorldId, toWorld: CareerWorldId) => void;
}

export const GalaxyPlanetsScreen: React.FC<GalaxyPlanetsScreenProps> = ({
  saveState,
  onBack,
  onOpenGarage,
  onEnterWorldSectors,
  onLaunchTransfer,
}) => {
  const [selectedWorldId, setSelectedWorldId] = useState<CareerWorldId>('terra_prime');
  const [mobilePanel, setMobilePanel] = useState<'route' | 'dossier'>('route');

  const lang = saveState.language;
  const t = getLocale(lang).galaxyMap;

  const launchedWorlds = saveState.launchedWorlds ?? ['terra_prime'];
  const isWorldLaunched = (wId: CareerWorldId) =>
    wId === 'terra_prime' || wId === 'glacius_vii' || launchedWorlds.includes(wId);
  const getWorldProgress = (wId: CareerWorldId) => getCareerWorldProgress(wId, saveState);

  const activeWorld = getCareerWorldInfo(selectedWorldId, lang);
  const activeLaunched = isWorldLaunched(selectedWorldId);
  const activeProg = getWorldProgress(selectedWorldId);
  const prevWorldId = getPrevCareerWorld(selectedWorldId);
  const prevProg = prevWorldId ? getWorldProgress(prevWorldId) : null;
  const prevWorldInfo = prevWorldId ? getCareerWorldInfo(prevWorldId, lang) : null;
  const nextWorldId = getNextCareerWorld(selectedWorldId);
  const nextWorldInfo = nextWorldId ? getCareerWorldInfo(nextWorldId, lang) : null;
  const canLaunchNextFromSelected = activeLaunched && !!nextWorldId && activeProg.complete;
  const nextAlreadyLaunched = !!nextWorldId && isWorldLaunched(nextWorldId);
  const canLaunchSelectedFromPrev =
    !activeLaunched && !!prevWorldId && isWorldLaunched(prevWorldId) && !!prevProg?.complete;

  const totalGoldCount = Object.values(saveState.planetProgress).reduce(
    (sum, p) => sum + (p.wins > 0 ? 1 : 0),
    0,
  );
  const worldGoldCount = activeProg.won;

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden bg-[#060a12] animate-layer-in">
      {/* Live Full-Viewport 3D Space & Animated Planet Canvas (shifted slightly right on desktop) */}
      <div className="absolute inset-0 z-0">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 66% 48%, rgba(14, 116, 144, 0.22) 0%, rgba(10, 16, 29, 0.65) 45%, #060a12 92%)',
          }}
        />
        <div className="w-full h-full">
          <PlanetOrbit3D worldId={activeWorld.id} unlocked={activeLaunched} />
        </div>
      </div>

      {/* Smooth edge vignettes matching TitleScreen & Garage */}
      <div className="fixed inset-0 menu-left-vignette pointer-events-none z-10" aria-hidden="true" />
      <div className="fixed inset-0 menu-right-vignette pointer-events-none z-10" aria-hidden="true" />
      <div
        className="fixed inset-x-0 top-0 h-24 pointer-events-none z-10"
        style={{
          background: 'linear-gradient(180deg, rgba(6, 10, 18, 0.78) 0%, rgba(6, 10, 18, 0) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Full-width Header matching TitleScreen.tsx verbatim */}
      <header className="relative z-20 w-full flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 lg:px-8 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 bg-[#060a12]/65 backdrop-blur-sm border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 md:gap-4 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick('uiClick');
              onBack();
            }}
            className="menu-row-chamfer group flex items-center gap-1.5 pl-4 pr-4 py-2 bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-amber-300 hover:text-white font-display font-bold text-xs uppercase tracking-[0.12em] cursor-pointer whitespace-nowrap shrink-0"
          >
            <span
              className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/80 group-hover:bg-amber-300 group-hover:shadow-[0_0_12px_rgba(245,158,11,0.95)] transition-all"
              aria-hidden="true"
            />
            <ChevronLeft className="w-4 h-4 shrink-0" />
            <span>{t.back}</span>
          </button>

          <div className="min-w-0">
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.22em] text-cyan-300/90 truncate">
              {t.levelLabel}
            </div>
            <h1 className="font-display text-lg md:text-2xl font-extrabold uppercase tracking-wide text-white leading-tight truncate">
              {t.heading}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:gap-4">
          <div className="hidden sm:flex items-center gap-3 text-xs font-mono-tabular">
            <span className="text-amber-300 font-bold flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              {totalGoldCount}/{PLANETS.length}
            </span>
            <span aria-hidden="true" className="h-3 w-px bg-white/15" />
            <span className="text-emerald-400 font-extrabold text-sm">
              ${saveState.cash.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick('uiClick');
              onOpenGarage();
            }}
            className="menu-row-chamfer group flex items-center gap-1.5 pl-4 pr-4 py-2 bg-[#0a101d]/55 hover:bg-[#1a1029]/85 text-slate-100 hover:text-white font-display font-bold text-xs uppercase tracking-[0.12em] cursor-pointer whitespace-nowrap"
          >
            <span
              className="absolute left-0 top-1 bottom-1 w-[3px] bg-fuchsia-500/80 group-hover:bg-fuchsia-400 group-hover:shadow-[0_0_12px_rgba(217,70,239,0.95)] transition-all"
              aria-hidden="true"
            />
            <Wrench className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
            <span>{t.garage}</span>
          </button>
        </div>
      </header>

      {/* Main Split Stage: Orbital Route Selector (Left) + Live 3D Planet & Tactical Dossier Card (Right/Bottom) */}
      <div className="relative z-20 flex-1 flex flex-col lg:flex-row items-stretch justify-end lg:justify-between gap-2.5 lg:gap-4 px-4 sm:px-6 lg:px-8 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] lg:py-4 pointer-events-none overflow-hidden">
        {/* Mobile/Tablet switcher so the 3D planet remains visible */}
        <div className="lg:hidden pointer-events-auto self-center mt-auto flex items-center gap-1.5 bg-[#060a12]/80 p-1 garage-chamfer-card backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick('uiClick');
              setMobilePanel('route');
            }}
            className={`px-3.5 py-1.5 font-display text-[10px] font-extrabold uppercase tracking-[0.1em] cursor-pointer ${
              mobilePanel === 'route'
                ? 'menu-cta-chamfer text-white'
                : 'menu-row-chamfer bg-[#0a101d]/60 text-slate-300'
            }`}
          >
            <span className="relative z-10">{t.orbitalRoute}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick('uiClick');
              setMobilePanel('dossier');
            }}
            className={`px-3.5 py-1.5 font-display text-[10px] font-extrabold uppercase tracking-[0.1em] cursor-pointer ${
              mobilePanel === 'dossier'
                ? 'menu-cta-chamfer text-white'
                : 'menu-row-chamfer bg-[#0a101d]/60 text-slate-300'
            }`}
          >
            <span className="relative z-10">{activeWorld.name}</span>
          </button>
        </div>

        {/* Left: Cosmic Planet Route List floating cleanly over left vignette */}
        <aside className={`${mobilePanel === 'route' ? 'flex' : 'hidden'} lg:flex pointer-events-auto w-full lg:w-[340px] max-h-[42dvh] lg:max-h-full bg-[#060a12]/85 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none p-3.5 sm:p-4 lg:p-0 flex-col overflow-hidden`}>
          <div className="space-y-2 mb-3 shrink-0">
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300 flex items-center gap-1.5">
                <Orbit className="w-3.5 h-3.5" />
                {t.orbitalRoute}
              </span>
              <span className="font-mono-tabular text-[10px] text-cyan-300">
                {CAREER_WORLDS.filter((w) => isWorldLaunched(w.id)).length} / {CAREER_WORLDS.length}
              </span>
            </div>
            <div className="flex items-center gap-2" aria-hidden="true">
              <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
              <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto tactical-scroll pr-1 space-y-1.5">
            {CAREER_WORLDS.map((rawWorld, index) => {
              const w = getCareerWorldInfo(rawWorld.id, lang);
              const launched = isWorldLaunched(w.id);
              const prevW = getPrevCareerWorld(w.id);
              const readyToLaunch = !launched && !!prevW && isWorldLaunched(prevW) && getWorldProgress(prevW).complete;
              const selected = selectedWorldId === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('uiClick');
                    setSelectedWorldId(w.id);
                  }}
                  className={`w-full text-left pl-4 pr-3.5 py-3 menu-row-chamfer group cursor-pointer ${
                    selected
                      ? launched
                        ? 'bg-cyan-500/18 text-white'
                        : readyToLaunch
                        ? 'bg-amber-500/20 text-white'
                        : 'bg-amber-500/14 text-white'
                      : launched
                      ? 'bg-[#0a101d]/45 hover:bg-[#0e172a]/80 text-slate-100'
                      : readyToLaunch
                      ? 'bg-amber-950/40 hover:bg-amber-950/65 text-amber-100'
                      : 'bg-[#0a101d]/35 hover:bg-[#0e172a]/65 opacity-80 hover:opacity-100 text-slate-300'
                  }`}
                >
                  <span
                    className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                      selected
                        ? launched
                          ? 'bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                          : 'bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.95)]'
                        : readyToLaunch
                        ? 'bg-amber-400/80 group-hover:bg-amber-300'
                        : launched
                        ? 'bg-white/15 group-hover:bg-cyan-400/80'
                        : 'bg-white/10 group-hover:bg-amber-400/60'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: w.accentHex,
                          boxShadow: `0 0 10px ${w.accentHex}`,
                        }}
                      />
                      <span className="font-mono-tabular text-[10px] text-slate-400">
                        0{index + 1} · {w.code}
                      </span>
                    </div>

                    {launched ? (
                      <span className="text-[9px] font-mono-tabular font-extrabold text-emerald-300 uppercase tracking-wider">
                        {t.activeOrbit}
                      </span>
                    ) : readyToLaunch ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-mono-tabular font-extrabold text-amber-300 uppercase animate-pulse">
                        <Rocket className="w-2.5 h-2.5 text-amber-300" />
                        {lang === 'uk' ? 'ГОТОВО ДО СТАРТУ' : 'READY TO LAUNCH'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[9px] font-mono-tabular font-bold text-slate-400 uppercase">
                        <Lock className="w-2.5 h-2.5 text-amber-400" />
                        {t.lockedOrbit}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white truncate">
                      {w.name}
                    </h2>
                    <span className="text-[10px] font-mono-tabular text-cyan-300 shrink-0">
                      {w.gravity}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">{w.designation}</div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center 3D Space Planet Hint */}
        <div className="hidden lg:flex flex-col items-center justify-end pb-2 pointer-events-none flex-1">
          <div className="px-4 py-1.5 garage-chamfer-card bg-[#0a101d]/60 backdrop-blur-sm text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-cyan-300/90">
            {t.dragToSpin}
          </div>
        </div>

        {/* Right: Planetary Telemetry floating cleanly over right vignette */}
        <aside className={`${mobilePanel === 'dossier' ? 'flex' : 'hidden'} lg:flex pointer-events-auto w-full lg:w-[360px] max-h-[44dvh] lg:max-h-full bg-[#060a12]/85 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none p-4 sm:p-5 lg:p-0 flex-col justify-between overflow-y-auto overflow-x-hidden tactical-scroll`}>
          <div>
            <div className="space-y-2 mb-3">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-300 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  {activeWorld.code} · {activeWorld.designation}
                </span>
                {!activeLaunched && <Lock className="w-4 h-4 text-amber-400 shrink-0" />}
              </div>
              <div className="flex items-center gap-2" aria-hidden="true">
                <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
              </div>
            </div>

            <h2 className="font-display text-2xl md:text-3xl font-extrabold uppercase tracking-wide text-white leading-tight drop-shadow-[0_2px_14px_rgba(0,0,0,0.85)]">
              {activeWorld.name}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed mt-1.5 mb-4">
              {activeWorld.description}
            </p>

            {/* Telemetry Grid */}
            <div className="grid grid-cols-2 gap-2 mb-4 text-xs font-mono-tabular">
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-3.5 pr-2.5 py-2.5">
                <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/80" aria-hidden="true" />
                <div className="text-[10px] text-slate-400 flex items-center gap-1 uppercase">
                  <Radio className="w-3 h-3 text-cyan-400" />
                  {t.gravity}
                </div>
                <div className="text-white font-bold mt-0.5">{activeWorld.gravity}</div>
              </div>

              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-3.5 pr-2.5 py-2.5">
                <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-sky-400/80" aria-hidden="true" />
                <div className="text-[10px] text-slate-400 flex items-center gap-1 uppercase">
                  <Wind className="w-3 h-3 text-sky-400" />
                  {t.atmosphere}
                </div>
                <div className="text-white font-bold mt-0.5 truncate">{activeWorld.atmosphere}</div>
              </div>

              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-3.5 pr-2.5 py-2.5">
                <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/80" aria-hidden="true" />
                <div className="text-[10px] text-slate-400 flex items-center gap-1 uppercase">
                  <Thermometer className="w-3 h-3 text-amber-400" />
                  {t.temperature}
                </div>
                <div className="text-amber-300 font-bold mt-0.5">{activeWorld.temperature}</div>
              </div>

              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-3.5 pr-2.5 py-2.5">
                <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-emerald-400/80" aria-hidden="true" />
                <div className="text-[10px] text-slate-400 flex items-center gap-1 uppercase">
                  <Trophy className="w-3 h-3 text-emerald-400" />
                  {activeLaunched ? t.sectorsCleared : t.tracksCount}
                </div>
                <div className="text-emerald-400 font-bold mt-0.5">
                  {activeLaunched
                    ? `${worldGoldCount} / ${activeProg.total}`
                    : `${activeProg.total}`}
                </div>
              </div>
            </div>

            {/* Threat Bar */}
            <div className="flex items-center justify-between text-xs mb-4">
              <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-slate-400">
                {t.threatLevel}
              </span>
              <div className="flex gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <span
                    key={i}
                    className={`w-4 h-2 ${
                      i < activeWorld.threatLevel
                        ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.65)]'
                        : 'bg-[#0a101d]/80'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* CTA Section */}
          <div className="space-y-2 pt-3 border-t border-white/10">
            {activeLaunched ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('confirm');
                    onEnterWorldSectors(activeWorld.id);
                  }}
                  className="menu-cta-chamfer group w-full py-3.5 pl-6 pr-4 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="relative z-10 font-display text-sm md:text-base font-extrabold uppercase tracking-[0.09em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
                    {t.enterPlanetSectors}
                  </span>
                  <span className="relative z-10 menu-cta-badge flex items-center gap-0.5 px-2.5 py-1 bg-[#0b0e14]/80 border border-amber-200/40 text-amber-200 font-mono-tabular text-[10px] font-extrabold tracking-widest group-hover:bg-[#0b0e14] transition-colors">
                    <ChevronRight className="w-3.5 h-3.5 text-amber-300" />
                  </span>
                </button>
                {canLaunchNextFromSelected && nextWorldId && nextWorldInfo && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playUiClick('uiClick');
                      onLaunchTransfer(activeWorld.id, nextWorldId);
                    }}
                    className="menu-row-chamfer group w-full py-3 pl-5 pr-4 bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-amber-300 hover:text-white font-display text-xs md:text-sm font-extrabold uppercase tracking-[0.1em] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/80 group-hover:bg-amber-300 group-hover:shadow-[0_0_12px_rgba(245,158,11,0.95)] transition-all"
                      aria-hidden="true"
                    />
                    <Rocket className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {lang === 'uk'
                        ? nextAlreadyLaunched
                          ? `ПЕРЕЛІТ ШАТЛОМ → ${nextWorldInfo.name}`
                          : `ПЕРЕЛІТ НА ${nextWorldInfo.name}`
                        : nextAlreadyLaunched
                        ? `FLY SHUTTLE → ${nextWorldInfo.name}`
                        : `LAUNCH TO ${nextWorldInfo.name}`}
                    </span>
                  </button>
                )}
              </>
            ) : canLaunchSelectedFromPrev && prevWorldId ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick('confirm');
                  onLaunchTransfer(prevWorldId, activeWorld.id);
                }}
                className="menu-cta-chamfer group w-full py-3.5 pl-6 pr-4 flex items-center justify-between text-left cursor-pointer"
              >
                <span className="relative z-10 flex items-center gap-2 font-display text-sm md:text-base font-extrabold uppercase tracking-[0.09em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
                  <Rocket className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {lang === 'uk'
                      ? `ЗАПУСТИТИ ШАТЛ · ${activeWorld.name}`
                      : `LAUNCH SHUTTLE · ${activeWorld.name}`}
                  </span>
                </span>
                <span className="relative z-10 menu-cta-badge flex items-center gap-0.5 px-2.5 py-1 bg-[#0b0e14]/80 border border-amber-200/40 text-amber-200 font-mono-tabular text-[10px] font-extrabold tracking-widest">
                  <ChevronRight className="w-3.5 h-3.5 text-amber-300" />
                </span>
              </button>
            ) : (
              <>
                <div className="relative garage-chamfer-card bg-[#0a101d]/60 pl-4 pr-3 py-3 text-[11px] text-amber-200 leading-snug">
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                    aria-hidden="true"
                  />
                  <div className="font-mono-tabular font-bold text-amber-300 uppercase mb-1 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    {lang === 'uk' ? 'ОРБІТА ЗАКРИТА' : 'ORBIT LOCKED'}
                  </div>
                  <span>
                    {prevWorldInfo && prevProg
                      ? lang === 'uk'
                        ? `Щоб відкрити переліт на ${activeWorld.name}, пройдіть усі траси або переможіть боса на ${prevWorldInfo.name} (${prevProg.won}/${prevProg.total}).`
                        : `Complete all tracks or defeat the boss on ${prevWorldInfo.name} (${prevProg.won}/${prevProg.total}) to launch transfer flight to ${activeWorld.name}.`
                      : t.lockedNotice}
                  </span>
                </div>
                {prevWorldId && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playUiClick('uiClick');
                      setSelectedWorldId(prevWorldId);
                    }}
                    className="menu-row-chamfer group w-full py-2.5 pl-4 pr-4 bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-cyan-300 hover:text-white font-display text-xs font-extrabold uppercase tracking-[0.12em] cursor-pointer"
                  >
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/80 group-hover:bg-cyan-300 group-hover:shadow-[0_0_12px_rgba(34,211,238,0.95)] transition-all"
                      aria-hidden="true"
                    />
                    {prevWorldInfo
                      ? lang === 'uk'
                        ? `ДО ${prevWorldInfo.name}`
                        : `GO TO ${prevWorldInfo.name}`
                      : t.returnToTerra}
                  </button>
                )}
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Footer */}
      <footer className="relative z-20 hidden sm:flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-slate-400/80 px-4 sm:px-6 lg:px-8 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <span>{t.footerHint}</span>
      </footer>
    </div>
  );
};
