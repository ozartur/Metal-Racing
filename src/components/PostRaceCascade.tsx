import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  Crosshair,
  Crown,
  Globe,
  Map,
  Play,
  Rocket,
  Skull,
  Sparkles,
  Trophy,
  Wrench,
  XCircle,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  formatOrdinalPlace,
  getCarInfo,
  getCareerWorldInfo,
  getContractInfo,
  getLocale,
  getLocalizedRank,
  getPlanetInfo,
} from '../game/i18n';
import {
  CAR_CATALOG,
  CareerWorldId,
  ContractId,
  getCareerWorldProgress,
  getNextCareerWorld,
  HudSnapshot,
  PLANETS,
  SaveState,
} from '../game/types';

interface PostRaceCascadeProps {
  hud: HudSnapshot;
  saveState: SaveState;
  raceContract: ContractId;
  contractPassed: boolean;
  contractBonus: number;
  bossRewardText?: string;
  onNextRace: () => void;
  onOpenGarage: () => void;
  onOpenCareerMap: () => void;
  onQuitToTitle: () => void;
  onLaunchTransfer?: (fromWorld: CareerWorldId, toWorld: CareerWorldId) => void;
}

export const PostRaceCascade: React.FC<PostRaceCascadeProps> = ({
  hud,
  saveState,
  raceContract,
  contractPassed,
  contractBonus,
  bossRewardText,
  onNextRace,
  onOpenGarage,
  onOpenCareerMap,
  onQuitToTitle,
  onLaunchTransfer,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [animatedTotal, setAnimatedTotal] = useState(0);

  const lang = saveState.language;
  const t = getLocale(lang).postRace;

  const podiumFirst = hud.standings.find((s) => s.place === 1);
  const podiumSecond = hud.standings.find((s) => s.place === 2);
  const podiumThird = hud.standings.find((s) => s.place === 3);

  const combatBonus = Math.max(0, hud.raceEarnings - hud.prizeCash);
  const totalSettlement = hud.raceEarnings + contractBonus;
  const contractSpec = getContractInfo(raceContract, lang);

  const rank = getLocalizedRank(saveState.wins, saveState.takedowns, lang);
  const planetProg = saveState.planetProgress[hud.planetId] ?? {
    wins: 0,
    bestPlace: null,
    races: 0,
  };
  const nextLockedPlanet = PLANETS.find((p) => !saveState.unlockedPlanets.includes(p.id));
  const nextLockedCar = CAR_CATALOG.find(
    (c) => !saveState.unlockedCars.includes(c.id) && !c.unlockBossPlanetId && saveState.cash >= c.price,
  );
  const currentPlanetCfg = PLANETS.find((p) => p.id === hud.planetId);
  const curWorldId: CareerWorldId = currentPlanetCfg?.worldId ?? 'terra_prime';
  const curWorldProg = getCareerWorldProgress(curWorldId, saveState);
  const nextWorldId = getNextCareerWorld(curWorldId);
  const launchedWorlds = saveState.launchedWorlds ?? ['terra_prime'];
  const transferReady =
    !!nextWorldId &&
    !launchedWorlds.includes(nextWorldId) &&
    curWorldProg.complete;
  const nextWorldInfo = nextWorldId ? getCareerWorldInfo(nextWorldId, lang) : null;

  useEffect(() => {
    if (step !== 2) return;
    let rafId = 0;
    const start = performance.now();
    const duration = 850;
    const animate = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedTotal(Math.round(totalSettlement * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      }
    };
    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [step, totalSettlement]);

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = (sec % 60).toFixed(1).padStart(4, '0');
    return `${mins}:${rem}`;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center safe-inset-hud md:p-6 bg-[#060a12]/80 backdrop-blur-md animate-layer-in">
      {/* Unified Main Menu edge vignettes */}
      <div className="pointer-events-none absolute inset-0 menu-left-vignette opacity-80" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 menu-right-vignette opacity-70" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-xl max-h-[92dvh] overflow-y-auto tactical-scroll garage-modal-shell animate-submodal-in">
        <div className="h-[3px] w-full bg-gradient-to-r from-amber-400 via-amber-400/50 to-transparent" aria-hidden="true" />

        <div className="p-5 sm:p-6">
          {/* Step Progress Indicator */}
          <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-amber-300 mb-2">
            <span>{t.stepLabel(step)}</span>
            <div className="flex gap-1.5">
              {[1, 2, 3].map((n) => (
                <span
                  key={n}
                  className={`w-7 h-1.5 transition-colors ${
                    n <= step
                      ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.65)]'
                      : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 mb-4" aria-hidden="true">
            <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
            <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
          </div>

          {/* === STEP 6.1: PODIUM & RACE STANDINGS === */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Trophy
                  className={`w-8 h-8 ${hud.place === 1 ? 'text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.55)]' : 'text-cyan-400'}`}
                />
                <div>
                  <h2 className="font-display text-2xl md:text-3xl font-bold uppercase tracking-[0.05em] text-white leading-tight">
                    {hud.place === 1 ? t.firstVictory : t.finishedPlace(hud.place)}
                  </h2>
                  <p className="text-xs font-mono-tabular text-slate-300">
                    {hud.planetName} · {t.time} {formatTime(hud.raceElapsedSec)} · {hud.takedowns} {t.takedowns}
                  </p>
                </div>
              </div>

              {hud.standings.length >= 3 && (
                <div className="grid grid-cols-3 gap-2.5 items-end pt-2">
                  {podiumSecond && (
                    <div
                      className={`relative garage-chamfer-card border px-2.5 py-2.5 text-center ${
                        podiumSecond.isPlayer
                          ? 'bg-amber-500/18 border-amber-400/45'
                          : 'bg-[#0a101d]/65 border-white/10'
                      }`}
                    >
                      {podiumSecond.isPlayer && (
                        <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400" aria-hidden="true" />
                      )}
                      <div className="font-mono-tabular text-xs font-bold text-slate-300 mb-0.5">
                        {formatOrdinalPlace(2, lang)}
                      </div>
                      <div className="font-display text-xs font-bold text-white truncate uppercase">
                        {podiumSecond.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {podiumSecond.vehicle}
                      </div>
                    </div>
                  )}

                  {podiumFirst && (
                    <div
                      className={`relative garage-chamfer-card border px-2.5 py-4 text-center shadow-lg ${
                        podiumFirst.isPlayer
                          ? 'bg-amber-500/22 border-amber-400/60'
                          : 'bg-amber-500/12 border-amber-500/40'
                      }`}
                    >
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]" aria-hidden="true" />
                      <Award className="w-5 h-5 text-amber-400 mx-auto mb-0.5" />
                      <div className="font-mono-tabular text-xs font-extrabold text-amber-300 mb-0.5">
                        {formatOrdinalPlace(1, lang)}
                      </div>
                      <div className="font-display text-sm font-bold text-white truncate uppercase">
                        {podiumFirst.name}
                      </div>
                      <div className="text-[10px] text-amber-200/80 truncate">
                        {podiumFirst.vehicle}
                      </div>
                    </div>
                  )}

                  {podiumThird && (
                    <div
                      className={`relative garage-chamfer-card border px-2.5 py-2 text-center ${
                        podiumThird.isPlayer
                          ? 'bg-amber-500/18 border-amber-400/45'
                          : 'bg-[#0a101d]/65 border-orange-500/25'
                      }`}
                    >
                      {podiumThird.isPlayer && (
                        <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400" aria-hidden="true" />
                      )}
                      <div className="font-mono-tabular text-xs font-bold text-orange-300 mb-0.5">
                        {formatOrdinalPlace(3, lang)}
                      </div>
                      <div className="font-display text-xs font-bold text-white truncate uppercase">
                        {podiumThird.name}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {podiumThird.vehicle}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                {hud.standings.map((row) => (
                  <div
                    key={row.name}
                    className={`relative flex items-center justify-between pl-4 pr-3.5 py-2 garage-chamfer-card text-sm border ${
                      row.isPlayer
                        ? 'bg-amber-500/18 border-amber-400/45 text-white font-bold'
                        : row.isNemesis
                        ? 'bg-rose-950/45 border-rose-500/35 text-rose-100'
                        : 'bg-[#0a101d]/60 border-white/10 text-slate-300'
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-1 bottom-1 w-[3px] ${
                        row.isPlayer
                          ? 'bg-amber-400'
                          : row.isNemesis
                          ? 'bg-rose-400'
                          : 'bg-slate-400/45'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-tabular text-xs w-5 text-amber-300">
                        #{row.place}
                      </span>
                      <span className="font-display uppercase">{row.name}</span>
                      {row.isNemesis && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-rose-600/90 text-[10px] font-extrabold text-white">
                          <Skull className="w-3 h-3" />
                          {t.nemesis}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono-tabular text-slate-400">{row.vehicle}</span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick('uiClick');
                  setStep(2);
                }}
                className="menu-cta-chamfer w-full py-3.5 px-5 text-base flex items-center justify-between gap-2 cursor-pointer"
              >
                <span>{t.continueSettlement}</span>
                <span className="menu-cta-badge">
                  <ChevronRight className="w-4 h-4 inline" />
                </span>
              </button>
            </div>
          )}

          {/* === STEP 6.2: ANIMATED CASH & CONTRACT SETTLEMENT === */}
          {step === 2 && (
            <div className="space-y-4 animate-submodal-in">
              <div>
                <h2 className="font-display text-2xl md:text-3xl font-bold uppercase tracking-[0.05em] text-white">
                  {t.settlementTitle}
                </h2>
                <p className="text-xs font-mono-tabular text-slate-400 mt-0.5">
                  {t.settlementSub}
                </p>
              </div>

              <div className="relative space-y-2.5 pl-5 pr-4 py-4 garage-chamfer-card bg-[#0a101d]/65 border border-cyan-400/25 text-sm font-mono-tabular">
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-cyan-400/90" aria-hidden="true" />
                <div className="flex items-center justify-between">
                  <span className="text-slate-300">{t.circuitPrize(hud.place)}</span>
                  <span className="text-amber-300 font-bold">+${hud.prizeCash.toLocaleString()}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Crosshair className="w-3.5 h-3.5 text-orange-400" />
                    {t.combatDestruction(hud.takedowns)}
                  </span>
                  <span className="text-orange-300 font-bold">+${combatBonus.toLocaleString()}</span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    {raceContract === 'none' ? (
                      t.sponsorContract
                    ) : contractPassed ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span className="text-emerald-300">
                          {contractSpec.name} ({t.cleared})
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-400" />
                        <span className="text-rose-300">
                          {contractSpec.name} ({t.failed})
                        </span>
                      </>
                    )}
                  </span>
                  <span
                    className={`font-bold ${
                      contractBonus > 0 ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    +${contractBonus.toLocaleString()}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-amber-400/30 text-base">
                  <span className="font-display font-bold text-white uppercase">{t.totalEarned}</span>
                  <span className="text-2xl font-extrabold text-emerald-400">
                    +${animatedTotal.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="relative flex items-center justify-between pl-5 pr-4 py-3 garage-chamfer-card bg-[#060a12]/80 border border-white/10 font-mono-tabular">
                <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/90" aria-hidden="true" />
                <span className="text-xs text-slate-400">{t.updatedBalance}</span>
                <span className="text-xl font-extrabold text-amber-300">
                  ${saveState.cash.toLocaleString()}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick('uiClick');
                  setStep(3);
                }}
                className="menu-cta-chamfer w-full py-3.5 px-5 text-base flex items-center justify-between gap-2 cursor-pointer"
              >
                <span>{t.viewRankUnlocks}</span>
                <span className="menu-cta-badge">
                  <ChevronRight className="w-4 h-4 inline" />
                </span>
              </button>
            </div>
          )}

          {/* === STEP 6.3: CAREER PROGRESSION & UNLOCKS === */}
          {step === 3 && (
            <div className="space-y-4 animate-submodal-in">
              <div>
                <h2 className="font-display text-2xl md:text-3xl font-bold uppercase tracking-[0.05em] text-white">
                  {t.progressionTitle}
                </h2>
                <p className="text-xs font-mono-tabular text-slate-400 mt-0.5">
                  {t.progressionSub}
                </p>
              </div>

              <div className="relative pl-5 pr-4 py-4 garage-chamfer-card bg-[#0a101d]/65 border border-amber-400/25 space-y-3">
                <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-amber-400/90" aria-hidden="true" />
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-slate-400">{t.pilotRank}</div>
                    <div className="font-display text-xl font-bold text-cyan-300 uppercase">
                      {rank.title}
                    </div>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <div className="text-[10px] text-slate-400">
                      {hud.planetName.toUpperCase()} {t.goldSuffix}
                    </div>
                    <div className="text-lg font-extrabold text-amber-300">
                      {Math.min(3, planetProg.wins)} / 3
                    </div>
                  </div>
                </div>

                <div className="garage-stat-track">
                  <div
                    className="garage-stat-fill bg-gradient-to-r from-amber-500 to-cyan-400"
                    style={{
                      width: `${Math.min(100, Math.round((rank.score / rank.nextAt) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              {bossRewardText && (
                <div className="relative pl-5 pr-4 py-4 garage-chamfer-card bg-gradient-to-r from-amber-500/20 via-rose-500/15 to-amber-500/15 border border-amber-400/60 shadow-[0_0_24px_rgba(251,191,36,0.22)] space-y-1">
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.85)]" aria-hidden="true" />
                  <div className="flex items-center gap-2 text-xs font-mono-tabular font-extrabold uppercase tracking-wider text-amber-300">
                    <Crown className="w-4 h-4 text-amber-300 shrink-0" />
                    <span>{lang === 'uk' ? 'БОСА ПЕРЕМОЖЕНО — ТРОФЕЙ ОТРИМАНО' : 'BOSS DEFEATED — TROPHY CLAIMED'}</span>
                  </div>
                  <div className="text-sm font-display font-bold text-white uppercase">
                    {bossRewardText}
                  </div>
                </div>
              )}

              {(nextLockedCar || nextLockedPlanet) && (
                <div className="relative pl-5 pr-4 py-4 garage-chamfer-card bg-cyan-500/10 border border-cyan-400/35 space-y-2">
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-cyan-400" aria-hidden="true" />
                  <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular font-bold uppercase tracking-[0.14em] text-cyan-300">
                    <Sparkles className="w-4 h-4" />
                    {t.availableInDealership}
                  </div>
                  {nextLockedCar && (
                    <div className="text-xs text-white font-mono-tabular">
                      {t.vehicleReadyUnlock}:{' '}
                      <strong className="text-amber-300">
                        {getCarInfo(nextLockedCar.id, lang).name}
                      </strong>{' '}
                      (${nextLockedCar.price.toLocaleString()})
                    </div>
                  )}
                  {nextLockedPlanet && (
                    <div className="text-xs text-white font-mono-tabular flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      {t.nextSector}:{' '}
                      <strong>{getPlanetInfo(nextLockedPlanet.id, lang).name}</strong> ($
                      {nextLockedPlanet.unlockPrice.toLocaleString()})
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                {transferReady && nextWorldId && nextWorldInfo && onLaunchTransfer && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playUiClick('confirm');
                      onLaunchTransfer(curWorldId, nextWorldId);
                    }}
                    className="menu-cta-chamfer w-full py-3.5 px-5 text-sm flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Rocket className="w-4 h-4" />
                      <span>
                        {lang === 'uk'
                          ? `ПЕРЕЙТИ НА ${nextWorldInfo.name}`
                          : `LAUNCH TO ${nextWorldInfo.name}`}
                      </span>
                    </span>
                    <span className="menu-cta-badge">&gt;</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('confirm');
                    onNextRace();
                  }}
                  className="menu-cta-chamfer w-full py-3.5 px-5 text-base flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Play className="w-4 h-4 fill-white text-white" />
                    <span>{t.raceAgain}</span>
                  </span>
                  <span className="menu-cta-badge">&gt;</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playUiClick('uiClick');
                      onOpenGarage();
                    }}
                    className="menu-row-chamfer group relative py-2.5 pl-4 pr-3 bg-[#0a101d]/65 hover:bg-[#0e172a]/90 border border-white/10 text-slate-100 hover:text-violet-200 font-display font-bold text-xs uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-violet-400" aria-hidden="true" />
                    <Wrench className="w-3.5 h-3.5 text-violet-400" />
                    <span>{t.toGarage}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playUiClick('uiClick');
                      onOpenCareerMap();
                    }}
                    className="menu-row-chamfer group relative py-2.5 pl-4 pr-3 bg-[#0a101d]/65 hover:bg-[#0e172a]/90 border border-white/10 text-slate-100 hover:text-cyan-200 font-display font-bold text-xs uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400" aria-hidden="true" />
                    <Map className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{t.careerMap}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onQuitToTitle}
                  className="menu-row-chamfer group relative w-full py-2 pl-4 pr-3 bg-transparent hover:bg-white/5 text-slate-400 hover:text-white font-display text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                >
                  <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-slate-500/40 group-hover:bg-slate-300" aria-hidden="true" />
                  {t.returnToTitle}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
