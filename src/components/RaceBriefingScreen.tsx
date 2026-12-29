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
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-[#060a12]/80 backdrop-blur-sm animate-layer-in">
      {/* Unified Main Menu edge vignettes */}
      <div className="pointer-events-none absolute inset-0 menu-left-vignette opacity-80" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 menu-right-vignette opacity-70" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28"
        style={{ background: 'linear-gradient(180deg, rgba(6, 10, 18, 0.78) 0%, rgba(6, 10, 18, 0) 100%)' }}
        aria-hidden="true"
      />

      {/* Top Command Header */}
      <header className="relative z-10 w-full flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-4 sm:px-6 lg:px-8 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 bg-[#060a12]/65 backdrop-blur-sm border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick('uiClick');
              onBack();
            }}
            className="menu-row-chamfer group relative flex items-center gap-1.5 pl-3.5 pr-4 py-2 bg-[#0a101d]/65 hover:bg-[#0e172a]/90 text-slate-200 hover:text-amber-300 font-display font-bold text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span
              className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/85 group-hover:bg-amber-300 group-hover:shadow-[0_0_10px_rgba(251,191,36,0.85)] transition-all"
              aria-hidden="true"
            />
            <ChevronLeft className="w-4 h-4 text-amber-400" />
            <span>{t.backToMap}</span>
          </button>

          <div>
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.22em] text-slate-400">
              {t.levelLabel}
            </div>
            <h1 className="font-display text-lg md:text-2xl font-bold uppercase tracking-[0.06em] text-white leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
              {planet.name} <span className="text-amber-400">· {divInfo.division}</span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative garage-chamfer-card bg-[#0a101d]/55 px-3.5 py-1.5 text-right">
            <span
              className="absolute left-0 top-1 bottom-1 w-[3px] bg-emerald-400/90"
              aria-hidden="true"
            />
            <div className="text-[9px] font-mono-tabular uppercase tracking-[0.2em] text-slate-400">
              {t.availableCredits}
            </div>
            <div className="font-mono-tabular text-base sm:text-lg font-extrabold text-emerald-400 leading-tight">
              ${saveState.cash.toLocaleString()}
            </div>
          </div>
        </div>
      </header>

      {/* Main 3-Column Briefing Layout */}
      <div className="relative z-10 flex-1 min-h-0 px-4 sm:px-6 lg:px-8 py-4 overflow-y-auto tactical-scroll">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* Column 1: Track Hologram & Circuit Telemetry */}
          <section className="garage-modal-shell p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400">
                  {t.trackIntel}
                </span>
                <span className="font-mono-tabular text-[10px] tracking-[0.1em] text-cyan-300">
                  {planet.laps} {t.lapsLabel} · {planet.isBossDuel ? (lang === 'uk' ? 'ДУЕЛЬ 1v1' : '1v1 DUEL') : t.racersLabel}
                </span>
              </div>
              <div className="flex items-center gap-2 mb-3.5" aria-hidden="true">
                <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
              </div>

              {/* 3D-Perspective Hologram Display */}
              <div className="relative h-48 w-full garage-chamfer-card bg-[#060a12]/80 border border-cyan-400/25 p-4 mb-4 flex items-center justify-center overflow-hidden">
                <span
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-cyan-400/85 shadow-[0_0_8px_rgba(34,211,238,0.6)]"
                  aria-hidden="true"
                />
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
                <div className="absolute top-2.5 left-3.5 text-[10px] font-mono-tabular text-cyan-300">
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

              <div className="relative flex items-start gap-2.5 pl-4 pr-3 py-3 garage-chamfer-card bg-rose-950/35 border border-rose-500/25 text-xs text-rose-200 mb-4">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-rose-400/90"
                  aria-hidden="true"
                />
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{divInfo.hazardNote}</span>
              </div>
            </div>

            {/* Prize Table */}
            <div className="pt-3 border-t border-white/10">
              <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-slate-400 mb-2">
                {t.pursePayout}
              </div>
              <div className="grid grid-cols-4 gap-2 text-center font-mono-tabular text-xs">
                {planet.prizeTable.map((prize, idx) => (
                  <div
                    key={idx}
                    className={`relative p-2 garage-chamfer-card border ${
                      idx === 0
                        ? 'bg-amber-500/18 border-amber-400/45 text-amber-300'
                        : 'bg-[#0a101d]/60 border-white/10 text-slate-300'
                    }`}
                  >
                    {idx === 0 && (
                      <span
                        className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400"
                        aria-hidden="true"
                      />
                    )}
                    <div className="text-[10px] text-slate-400">#{idx + 1}</div>
                    <div className="font-bold">${prize}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Column 2: Rival Combat Dossiers */}
          <section className="garage-modal-shell p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400">
                  {planet.isBossDuel ? (lang === 'uk' ? 'ДУЕЛЬ ІЗ БОСОМ' : 'BOSS DUEL') : t.rivalGrid}
                </span>
                <span className="font-mono-tabular text-[10px] tracking-[0.1em] text-rose-300">
                  {planet.isBossDuel ? '1 vs 1' : t.opponentsCount}
                </span>
              </div>
              <div className="flex items-center gap-2 mb-3.5" aria-hidden="true">
                <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
              </div>

              {planet.isBossDuel ? (
                <div className="space-y-3">
                  <div className="relative pl-5 pr-4 py-4 garage-chamfer-card border border-rose-500/45 bg-gradient-to-b from-rose-950/55 to-[#060a12]/85 shadow-[0_0_24px_rgba(244,63,94,0.18)] space-y-3">
                    <span
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.75)]"
                      aria-hidden="true"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Skull className="w-5 h-5 text-rose-400" />
                        <span className="font-display text-xl font-bold text-white uppercase tracking-[0.04em]">
                          {planet.bossName ?? 'KRONOS REX'}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 bg-rose-600/90 text-[9px] font-mono-tabular font-extrabold text-white uppercase tracking-[0.1em]">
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

                  <div className="relative pl-4 pr-3.5 py-3.5 garage-chamfer-card border border-amber-400/40 bg-amber-500/12 space-y-1.5">
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400"
                      aria-hidden="true"
                    />
                    <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular font-extrabold uppercase tracking-[0.14em] text-amber-300">
                      <Crown className="w-4 h-4" />
                      <span>{lang === 'uk' ? 'НАГОРОДА ЗА ПЕРЕМОГУ' : 'VICTORY TROPHY'}</span>
                    </div>
                    <div className="text-xs font-display font-bold text-white uppercase tracking-[0.04em]">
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
                        className={`relative pl-4 pr-3.5 py-3.5 garage-chamfer-card border ${
                          isBoss
                            ? 'bg-rose-950/35 border-rose-500/40'
                            : 'bg-[#0a101d]/60 border-white/10'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] ${
                            isBoss ? 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.7)]' : 'bg-slate-400/60'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2">
                            <span className="font-display text-base font-bold text-white uppercase tracking-[0.04em]">
                              {rival.name}
                            </span>
                            {isBoss && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-rose-600/90 text-[9px] font-mono-tabular font-extrabold text-white uppercase">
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
          <section className="garage-modal-shell p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  {t.sponsorContract}
                </span>
                <span className="font-mono-tabular text-[10px] tracking-[0.1em] text-emerald-400">{t.bonusClause}</span>
              </div>
              <div className="flex items-center gap-2 mb-3.5" aria-hidden="true">
                <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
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
                        soundEngine.playUiClick('uiClick');
                        onSelectContract(contract.id);
                      }}
                      className={`menu-row-chamfer group relative w-full text-left pl-4 pr-3 py-3 transition-colors cursor-pointer border ${
                        selected
                          ? 'bg-cyan-500/18 border-cyan-400/45'
                          : 'bg-[#0a101d]/55 hover:bg-[#0e172a]/85 border-white/10'
                      }`}
                    >
                      <span
                        className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                          selected
                            ? 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]'
                            : 'bg-white/15 group-hover:bg-amber-400/80'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm text-white uppercase tracking-[0.04em]">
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
              <div className="relative pl-4 pr-3 py-3 garage-chamfer-card bg-[#060a12]/70 border border-white/10 space-y-1.5 text-xs mb-4">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-violet-400/85"
                  aria-hidden="true"
                />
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
                  soundEngine.playUiClick('confirm');
                  onLaunchRace();
                }}
                className="menu-cta-chamfer w-full py-3.5 px-5 flex items-center justify-between gap-2.5 text-base cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Play className="w-4 h-4 fill-white text-white" />
                  <span>{t.launchRace}</span>
                </span>
                <span className="menu-cta-badge">ENTER &gt;</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick('uiClick');
                  onOpenGarage();
                }}
                className="menu-row-chamfer group relative w-full py-2.5 pl-4 pr-4 bg-[#0a101d]/65 hover:bg-[#0e172a]/90 border border-white/10 text-slate-100 hover:text-violet-200 font-display font-bold text-xs uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-violet-400 group-hover:shadow-[0_0_10px_rgba(192,132,252,0.8)] transition-all"
                  aria-hidden="true"
                />
                <Wrench className="w-3.5 h-3.5 text-violet-400" />
                <span>{t.prepGarage}</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Status Strip */}
      <footer className="relative z-10 w-full flex items-center justify-between px-4 sm:px-6 lg:px-8 py-2 bg-[#060a12]/55 border-t border-white/10 text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-slate-400/80 shrink-0">
        <span className="flex items-center gap-1.5">
          <Award className="w-3.5 h-3.5 text-amber-400" />
          {t.footerHint}
        </span>
        <span className="hidden sm:inline text-cyan-300/90">{t.keyHint}</span>
      </footer>
    </div>
  );
};
