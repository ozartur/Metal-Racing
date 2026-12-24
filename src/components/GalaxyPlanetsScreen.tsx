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
    <div className="fixed inset-0 z-30 flex flex-col justify-between overflow-hidden bg-slate-950 tactical-scanlines animate-layer-in">
      {/* Live Full-Viewport 3D Space & Animated Planet Canvas (shifted slightly right on desktop) */}
      <div className="absolute inset-0 z-0">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 66% 48%, rgba(14, 116, 144, 0.22) 0%, rgba(15, 23, 42, 0.65) 45%, #040710 92%)',
          }}
        />
        <div className="w-full h-full lg:pl-[280px]">
          <PlanetOrbit3D worldId={activeWorld.id} unlocked={activeLaunched} />
        </div>
      </div>

      {/* Top Navigation Header */}
      <header className="relative z-20 mx-2.5 sm:mx-3 md:mx-6 mt-[max(0.5rem,env(safe-area-inset-top))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] flex flex-wrap items-center justify-between gap-2 sm:gap-3 cyber-topbar bg-slate-950/92 border-b-2 border-cyan-400 px-3 sm:px-4 md:px-6 py-2.5 sm:py-3 backdrop-blur-md shadow-2xl">
        <div className="flex items-center gap-3 md:gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              onBack();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-amber-500 text-amber-400 hover:text-slate-950 border border-amber-500/70 font-display font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer cyber-btn-slant whitespace-nowrap"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t.back}</span>
          </button>

          <div>
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-cyan-300">
              {t.levelLabel}
            </div>
            <h1 className="font-display text-lg md:text-2xl font-bold uppercase text-white leading-tight">
              {t.heading}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-3 text-xs font-mono-tabular">
            <span className="text-amber-300 font-bold flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              {totalGoldCount}/{PLANETS.length}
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
            className="flex items-center gap-1.5 px-4 py-2 cyber-btn-slant bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-400/50 font-display font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>{t.garage}</span>
          </button>
        </div>
      </header>

      {/* Main Split Stage: Orbital Route Selector (Left) + Live 3D Planet & Tactical Dossier Card (Right/Bottom) */}
      <div className="relative z-20 flex-1 flex flex-col lg:flex-row items-stretch justify-end lg:justify-between gap-2.5 lg:gap-4 px-2.5 sm:px-3 md:px-6 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))] lg:py-4 pointer-events-none overflow-hidden">
        {/* Mobile/Tablet switcher so the 3D planet remains visible */}
        <div className="lg:hidden pointer-events-auto self-center mt-auto flex items-center gap-1.5 bg-slate-950/90 border border-cyan-400/25 p-1 cyber-chamfer-sm backdrop-blur-md">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              setMobilePanel('route');
            }}
            className={`px-3.5 py-1.5 font-display text-[10px] font-bold uppercase tracking-wider cyber-btn-slant border cursor-pointer ${
              mobilePanel === 'route'
                ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                : 'bg-slate-900 text-slate-300 border-white/10'
            }`}
          >
            {t.orbitalRoute}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              setMobilePanel('dossier');
            }}
            className={`px-3.5 py-1.5 font-display text-[10px] font-bold uppercase tracking-wider cyber-btn-slant border cursor-pointer ${
              mobilePanel === 'dossier'
                ? 'bg-cyan-400 text-slate-950 border-cyan-200'
                : 'bg-slate-900 text-slate-300 border-white/10'
            }`}
          >
            {activeWorld.name}
          </button>
        </div>

        {/* Left: Cosmic Planet Route List */}
        <aside className={`${mobilePanel === 'route' ? 'flex' : 'hidden'} lg:flex pointer-events-auto w-full lg:w-[350px] max-h-[42dvh] lg:max-h-full cyber-panel p-3.5 sm:p-4 md:p-5 flex-col overflow-hidden`}>
          <div className="flex items-center justify-between border-b border-amber-500/30 pb-2 mb-3 shrink-0">
            <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400 flex items-center gap-1.5">
              <Orbit className="w-3.5 h-3.5" />
              {t.orbitalRoute}
            </span>
            <span className="font-mono-tabular text-[10px] text-cyan-300">
              {CAREER_WORLDS.filter((w) => isWorldLaunched(w.id)).length} / {CAREER_WORLDS.length}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto tactical-scroll pr-1 space-y-2.5">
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
                    soundEngine.playUiClick();
                    setSelectedWorldId(w.id);
                  }}
                  className={`w-full text-left p-3.5 cyber-chamfer-sm border transition-all cursor-pointer relative ${
                    selected
                      ? launched
                        ? 'bg-cyan-500/15 border-cyan-400 shadow-[0_0_20px_rgba(0,240,255,0.2)]'
                        : readyToLaunch
                        ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.28)]'
                        : 'bg-amber-500/12 border-amber-400/80'
                      : launched
                      ? 'bg-slate-900/80 border-white/15 hover:border-cyan-400/60'
                      : readyToLaunch
                      ? 'bg-amber-950/35 border-amber-400/60 hover:border-amber-300'
                      : 'bg-slate-900/55 border-white/8 opacity-80 hover:opacity-100 hover:border-amber-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 shrink-0 rounded-full border border-white/40"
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
                      <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-mono-tabular font-extrabold text-emerald-300 uppercase">
                        {t.activeOrbit}
                      </span>
                    ) : readyToLaunch ? (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-500/25 border border-amber-400 text-[9px] font-mono-tabular font-extrabold text-amber-200 uppercase animate-pulse">
                        <Rocket className="w-2.5 h-2.5 text-amber-300" />
                        {lang === 'uk' ? 'ГОТОВО ДО СТАРТУ' : 'READY TO LAUNCH'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-slate-800 border border-white/10 text-[9px] font-mono-tabular font-bold text-slate-400 uppercase">
                        <Lock className="w-2.5 h-2.5 text-amber-400" />
                        {t.lockedOrbit}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold uppercase text-white truncate">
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
          <div className="px-4 py-1.5 cyber-chamfer-sm bg-slate-950/75 border border-cyan-400/25 text-[10px] font-mono-tabular text-cyan-300 tracking-wider">
            {t.dragToSpin}
          </div>
        </div>

        {/* Right: Planetary Telemetry Card + Launch/Deploy Action */}
        <aside className={`${mobilePanel === 'dossier' ? 'flex' : 'hidden'} lg:flex pointer-events-auto w-full lg:w-[370px] max-h-[44dvh] lg:max-h-full cyber-panel-cyan p-4 sm:p-5 flex-col justify-between overflow-y-auto tactical-scroll`}>
          <div>
            <div className="flex items-center justify-between border-b border-cyan-400/30 pb-2 mb-3">
              <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-300 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                {activeWorld.code} · {activeWorld.designation}
              </span>
              {!activeLaunched && <Lock className="w-4 h-4 text-amber-400 shrink-0" />}
            </div>

            <h2 className="font-display text-2xl md:text-3xl font-bold uppercase text-white leading-tight">
              {activeWorld.name}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed mt-1.5 mb-4">
              {activeWorld.description}
            </p>

            {/* Telemetry Grid */}
            <div className="grid grid-cols-2 gap-2.5 mb-4 text-xs font-mono-tabular">
              <div className="p-2.5 cyber-chamfer-sm bg-slate-900/85 border border-white/10">
                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Radio className="w-3 h-3 text-cyan-400" />
                  {t.gravity}
                </div>
                <div className="text-white font-bold mt-0.5">{activeWorld.gravity}</div>
              </div>

              <div className="p-2.5 cyber-chamfer-sm bg-slate-900/85 border border-white/10">
                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Wind className="w-3 h-3 text-sky-400" />
                  {t.atmosphere}
                </div>
                <div className="text-white font-bold mt-0.5 truncate">{activeWorld.atmosphere}</div>
              </div>

              <div className="p-2.5 cyber-chamfer-sm bg-slate-900/85 border border-white/10">
                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Thermometer className="w-3 h-3 text-amber-400" />
                  {t.temperature}
                </div>
                <div className="text-amber-300 font-bold mt-0.5">{activeWorld.temperature}</div>
              </div>

              <div className="p-2.5 cyber-chamfer-sm bg-slate-900/85 border border-white/10">
                <div className="text-[10px] text-slate-400 flex items-center gap-1">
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
              <span className="font-mono-tabular text-[11px] text-slate-400">{t.threatLevel}</span>
              <div className="flex gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <span
                    key={i}
                    className={`w-4 h-2 cyber-btn-slant ${
                      i < activeWorld.threatLevel ? 'bg-rose-500' : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* CTA Section */}
          <div className="space-y-2.5 pt-3 border-t border-white/10">
            {activeLaunched ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
                    onEnterWorldSectors(activeWorld.id);
                  }}
                  className="btn-launch w-full py-3.5 px-5 flex items-center justify-center gap-2 text-sm md:text-base cursor-pointer shadow-[0_0_24px_rgba(255,157,0,0.45)]"
                >
                  <span>{t.enterPlanetSectors}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
                {canLaunchNextFromSelected && nextWorldId && nextWorldInfo && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playUiClick();
                      onLaunchTransfer(activeWorld.id, nextWorldId);
                    }}
                    className={`w-full py-3 px-4 cyber-btn-slant font-display text-xs md:text-sm font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      nextAlreadyLaunched
                        ? 'bg-slate-900 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-400/70'
                        : 'bg-gradient-to-r from-amber-500 via-orange-500 to-cyan-500 hover:brightness-110 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.45)]'
                    }`}
                  >
                    <Rocket className="w-4 h-4" />
                    <span>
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
                  soundEngine.playUiClick();
                  onLaunchTransfer(prevWorldId, activeWorld.id);
                }}
                className="w-full py-3.5 px-5 cyber-btn-slant bg-gradient-to-r from-amber-500 via-orange-500 to-cyan-400 hover:brightness-110 text-slate-950 font-display text-sm md:text-base font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-[0_0_28px_rgba(251,191,36,0.5)]"
              >
                <Rocket className="w-4 h-4" />
                <span>
                  {lang === 'uk'
                    ? `ЗАПУСТИТИ ШАТЛ · ${activeWorld.name}`
                    : `LAUNCH SHUTTLE · ${activeWorld.name}`}
                </span>
              </button>
            ) : (
              <>
                <div className="p-3 cyber-chamfer-sm bg-amber-500/10 border border-amber-400/40 text-[11px] text-amber-200 leading-snug">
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
                      soundEngine.playUiClick();
                      setSelectedWorldId(prevWorldId);
                    }}
                    className="w-full py-2.5 px-4 cyber-btn-slant bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                  >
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
      <footer className="relative z-20 hidden sm:flex items-center justify-between text-xs font-mono-tabular text-slate-400 px-4 md:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <span>{t.footerHint}</span>
      </footer>
    </div>
  );
};
