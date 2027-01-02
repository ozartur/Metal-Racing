import React, { useState } from 'react';
import {
  FileText,
  Music,
  Palette,
  Play,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { setColorGradingEnabled, useColorGradingEnabled } from '../game/colorGrading';
import { getContractInfo, getLocale } from '../game/i18n';
import { ContractId, HudSnapshot, Language } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  muted: boolean;
  language: Language;
  selectedContract: ContractId;
  testMode?: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenShop: () => void;
  onCycleMusic: () => void;
  onToggleMute: () => void;
  onReturnToBriefing: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  muted,
  language,
  selectedContract,
  testMode = false,
  onResume,
  onRestart,
  onOpenShop,
  onCycleMusic,
  onToggleMute,
  onReturnToBriefing,
  onQuitToTitle,
}) => {
  const [musicVol, setMusicVol] = useState<number>(() => Math.round(soundEngine.getMusicVolume() * 100));
  const [sfxVol, setSfxVol] = useState<number>(() => Math.round(soundEngine.getSfxVolume() * 100));
  const colorGradingEnabled = useColorGradingEnabled();

  const t = getLocale(language).pause;
  const contractSpec = getContractInfo(selectedContract, language);

  const contractStatusText =
    selectedContract === 'takedowns_2'
      ? t.takedownsProgress(hud.takedowns)
      : selectedContract === 'no_wrecks'
      ? hud.playerWrecks === 0
        ? t.hullIntact
        : t.failedWrecks(hud.playerWrecks)
      : selectedContract === 'podium_1'
      ? hud.place === 1
        ? t.leadingTarget
        : t.currentPosNeed1(hud.place)
      : t.noActiveContract;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center safe-inset-hud md:p-6 bg-black/68 backdrop-blur-md animate-layer-in">
      <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto tactical-scroll garage-modal-shell animate-submodal-in">
        <div className="p-5 sm:p-7 space-y-5">
          {/* Header */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono-tabular uppercase tracking-[0.26em] text-cyan-300/90 mb-1">
                  {t.levelLabel}
                </div>
                <h2 className="font-display text-2xl md:text-3xl font-extrabold uppercase tracking-wide text-white leading-none drop-shadow-[0_2px_14px_rgba(0,0,0,0.8)]">
                  {hud.planetName}{' '}
                  <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 bg-clip-text text-transparent">
                    · {t.lap} {hud.lap}/{hud.totalLaps}
                  </span>
                </h2>
              </div>

              <div className="text-right font-mono-tabular">
                <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400">
                  {t.currentPosition}
                </div>
                <div className="text-xl font-extrabold text-amber-300 leading-tight">
                  #{hud.place}{' '}
                  <span className="text-slate-400 font-bold text-base">/ {hud.totalRacers}</span>
                </div>
              </div>
            </div>

            {/* Unified Main Menu divider accent */}
            <div className="flex items-center gap-2" aria-hidden="true">
              <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
              <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Live Standings + Contract */}
            <div className="space-y-3">
              <div className="text-[10px] font-mono-tabular uppercase tracking-[0.22em] text-amber-300 font-bold">
                {t.liveStandings}
              </div>
              <div className="space-y-1.5">
                {hud.standings.map((row) => (
                  <div
                    key={row.name}
                    className={`relative garage-chamfer-card flex items-center justify-between pl-4 pr-3.5 py-2.5 text-xs ${
                      row.isPlayer
                        ? 'bg-amber-500/18 text-white font-bold'
                        : row.isNemesis
                        ? 'bg-rose-950/55 text-rose-100'
                        : 'bg-[#0a101d]/55 text-slate-200'
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-1 bottom-1 w-[3px] ${
                        row.isPlayer
                          ? 'bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.75)]'
                          : row.isNemesis
                          ? 'bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.65)]'
                          : 'bg-slate-400/40'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-tabular text-amber-300 font-bold shrink-0">
                        #{row.place}
                      </span>
                      <span className="font-display uppercase tracking-wide truncate">
                        {row.name}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0 ml-2">
                      {row.vehicle}
                    </span>
                  </div>
                ))}
              </div>

              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3.5 py-3">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.55)]"
                  aria-hidden="true"
                />
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-cyan-300 font-bold mb-1">
                  <span className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    {contractSpec.name}
                  </span>
                  {contractSpec.bonusCash > 0 && (
                    <span className="text-emerald-400">+${contractSpec.bonusCash}</span>
                  )}
                </div>
                <div className="text-xs text-slate-200 font-mono-tabular">{contractStatusText}</div>
              </div>
            </div>

            {/* Audio Mixer & Quick Actions */}
            <div className="space-y-4">
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-4 py-3.5 space-y-3">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/80 shadow-[0_0_10px_rgba(245,158,11,0.4)]"
                  aria-hidden="true"
                />
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-[0.22em] text-amber-300 font-bold">
                  <Sliders className="w-3.5 h-3.5" />
                  {t.audioMixer}
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono-tabular mb-1">
                    <span className="text-slate-300">{t.music}</span>
                    <span className="text-amber-300 font-bold">{musicVol}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={musicVol}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setMusicVol(v);
                      soundEngine.setMusicVolume(v / 100);
                    }}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono-tabular mb-1">
                    <span className="text-slate-300">{t.sfxEngine}</span>
                    <span className="text-cyan-300 font-bold">{sfxVol}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sfxVol}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setSfxVol(v);
                      soundEngine.setSfxVolume(v / 100);
                    }}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div className="flex gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={onCycleMusic}
                    className="flex-1 min-w-0 menu-row-chamfer group flex items-center justify-between gap-2 py-2 pl-4 pr-3 bg-[#0a101d]/65 hover:bg-[#0e172a]/90 text-[11px] font-display font-bold text-slate-100 hover:text-white cursor-pointer"
                  >
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/80 group-hover:bg-amber-300 group-hover:shadow-[0_0_10px_rgba(245,158,11,0.9)] transition-all"
                      aria-hidden="true"
                    />
                    <span className="flex items-center gap-1.5 min-w-0">
                      <Music className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="truncate">{soundEngine.getTrackName(hud.musicTrackIdx)}</span>
                    </span>
                    {hud.musicTrackIdx >= 0 && (
                      <span className="text-[10px] font-mono-tabular text-amber-300 shrink-0">
                        {hud.musicTrackIdx + 1}/{soundEngine.getTrackCount()}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={muted ? 'Unmute' : 'Mute'}
                    className="menu-row-chamfer group pl-4 pr-3.5 py-2 bg-[#0a101d]/65 hover:bg-[#0e172a]/90 text-[11px] font-display font-bold text-white flex items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                        muted
                          ? 'bg-rose-400/85 group-hover:bg-rose-300 group-hover:shadow-[0_0_10px_rgba(251,113,133,0.9)]'
                          : 'bg-cyan-400/80 group-hover:bg-cyan-300 group-hover:shadow-[0_0_10px_rgba(34,211,238,0.95)]'
                      }`}
                      aria-hidden="true"
                    />
                    {muted ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {/* Primary CTA — exact Main Menu golden chamfered button */}
                <button
                  type="button"
                  onClick={onResume}
                  className="menu-cta-chamfer group w-full py-3.5 pl-6 pr-4 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="relative z-10 font-display text-base sm:text-lg font-extrabold uppercase tracking-[0.09em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
                    {t.resumeRace}
                  </span>
                  <span className="relative z-10 menu-cta-badge flex items-center gap-1 px-2.5 py-1 bg-[#0b0e14]/80 border border-amber-200/40 text-amber-200 font-mono-tabular text-[10px] font-extrabold tracking-widest group-hover:bg-[#0b0e14] transition-colors">
                    <Play className="w-3 h-3 text-amber-300 fill-amber-300" />
                  </span>
                </button>

                {/* Secondary Menu Rows — exact Main Menu frameless rows with gapped 3px accent bar */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={onRestart}
                    className="menu-row-chamfer group py-2.5 pl-4 pr-3 bg-[#0a101d]/50 hover:bg-[#0e172a]/85 text-slate-100 hover:text-white font-display text-xs font-bold uppercase tracking-[0.12em] flex items-center gap-2 cursor-pointer"
                  >
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/80 group-hover:bg-amber-300 group-hover:shadow-[0_0_12px_rgba(245,158,11,0.9)] transition-all"
                      aria-hidden="true"
                    />
                    <RotateCcw className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{t.restart}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenShop}
                    className="menu-row-chamfer group py-2.5 pl-4 pr-3 bg-[#0a101d]/50 hover:bg-[#1a1029]/85 text-slate-100 hover:text-white font-display text-xs font-bold uppercase tracking-[0.12em] flex items-center gap-2 cursor-pointer"
                  >
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-fuchsia-500/80 group-hover:bg-fuchsia-400 group-hover:shadow-[0_0_12px_rgba(217,70,239,0.95)] transition-all"
                      aria-hidden="true"
                    />
                    <Wrench className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                    <span className="truncate">{t.garage}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={onReturnToBriefing}
                    className="menu-row-chamfer group py-2.5 pl-4 pr-3 bg-[#0a101d]/50 hover:bg-[#0e172a]/85 text-slate-200 hover:text-white font-display text-[11px] font-bold uppercase tracking-[0.12em] flex items-center justify-start cursor-pointer"
                  >
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/80 group-hover:bg-cyan-300 group-hover:shadow-[0_0_12px_rgba(34,211,238,0.95)] transition-all"
                      aria-hidden="true"
                    />
                    <span className="truncate">{t.briefing}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onQuitToTitle}
                    className="menu-row-chamfer group py-2.5 pl-4 pr-3 bg-[#0a101d]/50 hover:bg-[#0e172a]/85 text-slate-200 hover:text-white font-display text-[11px] font-bold uppercase tracking-[0.12em] flex items-center justify-start cursor-pointer"
                  >
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-slate-300/65 group-hover:bg-white group-hover:shadow-[0_0_12px_rgba(226,232,240,0.85)] transition-all"
                      aria-hidden="true"
                    />
                    <span className="truncate">{t.titleScreen}</span>
                  </button>
                </div>

                {testMode && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playUiClick('uiClick');
                      setColorGradingEnabled(!colorGradingEnabled);
                    }}
                    className={`menu-row-chamfer group w-full py-2 pl-4 pr-3 flex items-center justify-between text-[11px] font-display font-bold uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                      colorGradingEnabled
                        ? 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-100'
                        : 'bg-[#0a101d]/55 hover:bg-slate-800/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                        colorGradingEnabled
                          ? 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)]'
                          : 'bg-slate-400/60 group-hover:bg-slate-200'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="flex items-center gap-2 min-w-0">
                      <Palette className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      <span className="truncate">
                        {language === 'uk'
                          ? 'Тест · Кольорокорекція'
                          : 'Test · Color Grading'}
                      </span>
                    </span>
                    <span
                      className={`px-1.5 py-0.5 border font-mono-tabular text-[9px] font-bold tracking-wider uppercase shrink-0 ${
                        colorGradingEnabled
                          ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-200'
                          : 'bg-slate-800/80 border-white/20 text-slate-300'
                      }`}
                    >
                      {colorGradingEnabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
