import React from 'react';
import {
  AlertTriangle,
  Award,
  ChevronLeft,
  Crosshair,
  Crown,
  FileText,
  Flame,
  Play,
  Shield,
  Skull,
  Wrench,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  getCarInfo,
  getContractInfo,
  getDivisionInfo,
  getFrontWeaponInfo,
  getLocale,
  getPlanetInfo,
  getRearWeaponInfo,
  getRivalInfo,
} from '../game/i18n';
import { getPlanetTrackPreview } from '../game/track';
import { CONTRACT_CATALOG, ContractId, RIVAL_DOSSIERS, SaveState } from '../game/types';
import { TrackPreviewSvg } from './TrackPreviewSvg';

interface RaceBriefingScreenProps {
  saveState: SaveState;
  onBack: () => void;
  onOpenGarage: () => void;
  onSelectContract: (id: ContractId) => void;
  onLaunchRace: () => void;
}

export const RaceBriefingScreen: React.FC<RaceBriefingScreenProps> = ({
  saveState,
  onBack,
  onOpenGarage,
  onSelectContract,
  onLaunchRace,
}) => {
  const lang = saveState.language;
  const t = getLocale(lang).briefing;

  const planet = getPlanetInfo(saveState.selectedPlanet, lang);
  const divInfo = getDivisionInfo(planet.id, lang);
  const preview = getPlanetTrackPreview(planet.id);
  const strokeHex = `#${planet.accentHex.toString(16).padStart(6, '0')}`;

  const activeCar = getCarInfo(saveState.selectedCar, lang);
  const activeFront = getFrontWeaponInfo(saveState.selectedFrontWeapon, lang);
  const activeRear = getRearWeaponInfo(saveState.selectedRearWeapon, lang);

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between safe-inset-hud md:p-6 bg-slate-950/82 backdrop-blur-sm tactical-scanlines animate-layer-in">
      {/* Top Command Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 cyber-topbar bg-slate-950/92 border-b-2 border-cyan-400 px-3 sm:px-5 py-2.5 sm:py-3 shadow-2xl shrink-0">
        <div className="flex items-center gap-4">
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
            <span>{t.backToMap}</span>
          </button>

          <div>
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-cyan-300">
              {t.levelLabel}
            </div>
            <h1 className="font-display text-lg md:text-2xl font-bold uppercase text-white leading-tight">
              {planet.name} · {divInfo.division}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">
              {t.availableCredits}
            </div>
            <div className="font-mono-tabular text-lg font-extrabold text-emerald-400">
              ${saveState.cash.toLocaleString()}
            </div>
          </div>
        </div>
      </header>

      {/* Main 3-Column Briefing Layout */}
      <div className="flex-1 min-h-0 py-3 overflow-y-auto tactical-scroll">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* Column 1: Track Hologram & Circuit Telemetry */}
          <section className="cyber-panel p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-amber-500/30 pb-2 mb-3">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
                  {t.trackIntel}
                </span>
                <span className="font-mono-tabular text-[10px] text-cyan-300">
                  {planet.laps} {t.lapsLabel} · {planet.isBossDuel ? (lang === 'uk' ? 'ДУЕЛЬ 1v1' : '1v1 DUEL') : t.racersLabel}
                </span>
              </div>

              {/* 3D-Perspective Hologram Display */}
              <div className="relative h-48 w-full bg-slate-950 border border-cyan-400/35 cyber-chamfer-sm p-4 mb-4 flex items-center justify-center overflow-hidden">
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={{
                    transform: 'perspective(520px) rotateX(34deg) rotateZ(-6deg)',
                  }}
                >
                  <TrackPreviewSvg
                    preview={preview}
                    strokeHex={strokeHex}
                    className="w-full h-full drop-shadow-[0_0_12px_rgba(0,240,255,0.45)]"
                  />
                </div>
                <div className="absolute top-2.5 left-3 text-[10px] font-mono-tabular text-cyan-300">
                  {t.elevation} {preview.minAlt}m..+{preview.maxAlt}m
                </div>
                <div className="absolute top-2.5 right-3 flex items-center gap-2 text-[9px] font-mono-tabular uppercase">
                  {preview.shortcutsCount > 0 || preview.gapsCount > 0 ? (
                    <>
                      <span className="text-cyan-300">{preview.shortcutsCount} {getLocale(lang).careerMap.mapLegendShortcuts}</span>
                      <span className="text-rose-400">{preview.gapsCount} {getLocale(lang).careerMap.mapLegendGaps}</span>
                    </>
                  ) : (
                    <span className="text-slate-300">{getLocale(lang).careerMap.classicCircuit}</span>
                  )}
                </div>
                <div className="absolute bottom-2.5 right-3 text-[10px] font-mono-tabular text-amber-300">
                  {preview.ramps} {t.launchRamps}
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 cyber-chamfer-sm bg-rose-950/35 border border-rose-500/35 text-xs text-rose-200 mb-4">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{divInfo.hazardNote}</span>
              </div>
            </div>

            {/* Prize Table */}
            <div className="pt-3 border-t border-white/10">
              <div className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-slate-400 mb-2">
                {t.pursePayout}
              </div>
              <div className="grid grid-cols-4 gap-2 text-center font-mono-tabular text-xs">
                {planet.prizeTable.map((prize, idx) => (
                  <div
                    key={idx}
                    className={`p-2 cyber-chamfer-sm border ${
                      idx === 0
                        ? 'bg-amber-500/15 border-amber-400/60 text-amber-300'
                        : 'bg-slate-900/80 border-white/10 text-slate-300'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400">#{idx + 1}</div>
                    <div className="font-bold">${prize}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Column 2: Rival Combat Dossiers */}
          <section className="cyber-panel p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-amber-500/30 pb-2 mb-3">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
                  {planet.isBossDuel ? (lang === 'uk' ? 'ДУЕЛЬ ІЗ БОСОМ' : 'BOSS DUEL') : t.rivalGrid}
                </span>
                <span className="font-mono-tabular text-[10px] text-rose-300">
                  {planet.isBossDuel ? '1 vs 1' : t.opponentsCount}
                </span>
              </div>

              {planet.isBossDuel ? (
                <div className="space-y-3">
                  <div className="p-4 cyber-chamfer-sm border border-rose-500/75 bg-gradient-to-b from-rose-950/60 to-slate-950/90 shadow-[0_0_24px_rgba(244,63,94,0.2)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Skull className="w-5 h-5 text-rose-400" />
                        <span className="font-display text-xl font-bold text-white uppercase">
                          {planet.bossName ?? 'KRONOS REX'}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 bg-rose-600 text-[9px] font-mono-tabular font-extrabold text-white uppercase">
                        {lang === 'uk' ? 'ЧЕМПІОН' : 'FINAL BOSS'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono-tabular border-t border-white/10 pt-2">
                      <span className="text-slate-400">{lang === 'uk' ? 'Машина боса' : 'Boss Machine'}</span>
                      <span className="text-amber-300 font-bold uppercase">Havoc Titan (Gold)</span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {lang === 'uk'
                        ? 'Володар земного чемпіонату з посиленою бронею (1.45× HP), іонним лазером та кластерними мінами. Переможи 1-на-1, щоб забрати його машину та зброю в гараж.'
                        : 'Earth championship overlord piloting an armored Havoc Titan (1.45× HP) armed with an Ion Laser and Cluster Bombs. Beat him 1v1 to claim his rig and weapon.'}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tabular text-slate-400 pt-2 border-t border-white/10">
                      <span className="text-cyan-300">{t.gunPrefix}: X-90 Ion Laser</span>
                      <span className="text-rose-300">{t.trapPrefix}: Cluster Bomb</span>
                    </div>
                  </div>

                  <div className="p-3.5 cyber-chamfer-sm border border-amber-400/55 bg-amber-500/12 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular font-extrabold uppercase text-amber-300">
                      <Crown className="w-4 h-4" />
                      <span>{lang === 'uk' ? 'НАГОРОДА ЗА ПЕРЕМОГУ' : 'VICTORY TROPHY'}</span>
                    </div>
                    <div className="text-xs font-display font-bold text-white uppercase">
                      {lang === 'uk'
                        ? 'Havoc Titan + Іонний лазер X-90'
                        : 'Havoc Titan + X-90 Ion Laser'}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {RIVAL_DOSSIERS.map((rawRival) => {
                    const rival = getRivalInfo(rawRival.name, lang);
                    const isBoss = divInfo.bossName === rival.name;
                    return (
                      <div
                        key={rival.name}
                        className={`p-3.5 cyber-chamfer-sm border ${
                          isBoss
                            ? 'bg-rose-950/35 border-rose-500/60'
                            : 'bg-slate-900/80 border-white/12'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-base font-bold text-white uppercase">
                              {rival.name}
                            </span>
                            {isBoss && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-rose-600 text-[9px] font-mono-tabular font-extrabold text-white uppercase">
                                <Skull className="w-3 h-3" />
                                {t.sectorAce}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono-tabular text-amber-300 font-bold">
                            {rival.vehicleName}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-300 leading-snug mb-2">{rival.bio}</p>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tabular text-slate-400 pt-1.5 border-t border-white/10">
                          <span className="text-cyan-300">{t.gunPrefix}: {rival.frontWeapon}</span>
                          <span className="text-rose-300">{t.trapPrefix}: {rival.rearWeapon}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-white/10 text-[11px] font-mono-tabular text-slate-400 flex items-center justify-between">
              <span>{t.nemesisMultiplier}</span>
              <span className="text-amber-300 font-bold">{t.tripleCash}</span>
            </div>
          </section>

          {/* Column 3: Sponsor Contract Selector & Launch Controls */}
          <section className="cyber-panel p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-amber-500/30 pb-2 mb-3">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  {t.sponsorContract}
                </span>
                <span className="font-mono-tabular text-[10px] text-emerald-400">{t.bonusClause}</span>
              </div>

              <div className="space-y-2 mb-4">
                {CONTRACT_CATALOG.map((rawContract) => {
                  const contract = getContractInfo(rawContract.id, lang);
                  const selected = saveState.selectedContract === contract.id;
                  return (
                    <button
                      key={contract.id}
                      type="button"
                      onClick={() => {
                        soundEngine.unlock();
                        soundEngine.playUiClick();
                        onSelectContract(contract.id);
                      }}
                      className={`w-full text-left p-3 cyber-chamfer-sm border transition-all cursor-pointer ${
                        selected
                          ? 'bg-cyan-500/15 border-cyan-400'
                          : 'bg-slate-900/75 border-white/12 hover:border-amber-400/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm text-white uppercase">
                          {contract.name}
                        </span>
                        <span
                          className={`font-mono-tabular text-xs font-extrabold ${
                            contract.bonusCash > 0 ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          {contract.bonusCash > 0 ? `+$${contract.bonusCash}` : '$0'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5">{contract.objective}</div>
                      <div className="text-[10px] font-mono-tabular text-cyan-300/80 mt-1">
                        {t.sponsorPrefix}: {contract.sponsor.toUpperCase()}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Loadout Verification */}
              <div className="p-3 cyber-chamfer-sm bg-slate-900/90 border border-white/10 space-y-1.5 text-xs mb-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    {t.rig}
                  </span>
                  <span className="font-display font-bold text-white uppercase">{activeCar.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
                    {t.primary}
                  </span>
                  <span className="font-display font-bold text-white uppercase truncate max-w-[190px]">
                    {activeFront.name}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <Shield className="w-3.5 h-3.5 text-rose-400" />
                    {t.rearTrap}
                  </span>
                  <span className="font-display font-bold text-white uppercase truncate max-w-[190px]">
                    {activeRear.name}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  onLaunchRace();
                }}
                className="btn-launch w-full py-3.5 px-5 flex items-center justify-center gap-2.5 text-base cursor-pointer shadow-[0_0_24px_rgba(255,157,0,0.45)]"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>{t.launchRace}</span>
                <span className="ml-1 px-1.5 py-0.5 bg-slate-950/20 text-[10px] font-mono-tabular font-bold">
                  ENTER
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  onOpenGarage();
                }}
                className="w-full py-2.5 px-4 cyber-btn-slant bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-400/45 font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>{t.prepGarage}</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Status Strip */}
      <footer className="flex items-center justify-between text-xs font-mono-tabular text-slate-400 px-2">
        <span className="flex items-center gap-1.5">
          <Award className="w-3.5 h-3.5 text-amber-400" />
          {t.footerHint}
        </span>
        <span className="hidden sm:inline text-cyan-300">{t.keyHint}</span>
      </footer>
    </div>
  );
};
