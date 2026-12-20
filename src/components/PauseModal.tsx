import React, { useState } from 'react';
import {
  FileText,
  Music,
  Play,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getContractInfo, getLocale } from '../game/i18n';
import { ContractId, HudSnapshot, Language } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  muted: boolean;
  language: Language;
  selectedContract: ContractId;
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
    <div className="fixed inset-0 z-40 flex items-center justify-center safe-inset-hud md:p-6 bg-slate-950/82 backdrop-blur-md tactical-scanlines animate-layer-in">
      <div className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto tactical-scroll cyber-panel animate-submodal-in">
        <div className="h-2 w-full hazard-stripes" />

        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/30 pb-3">
            <div>
              <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-cyan-300">
                {t.levelLabel}
              </div>
              <h2 className="font-display text-2xl md:text-3xl font-bold uppercase text-white leading-tight">
                {hud.planetName} · {t.lap} {hud.lap}/{hud.totalLaps}
              </h2>
            </div>

            <div className="text-right font-mono-tabular">
              <div className="text-[10px] text-slate-400">{t.currentPosition}</div>
              <div className="text-xl font-extrabold text-amber-300">
                #{hud.place} / {hud.totalRacers}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Live Standings + Contract */}
            <div className="space-y-3">
              <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-amber-400 font-bold">
                {t.liveStandings}
              </div>
              <div className="space-y-1.5">
                {hud.standings.map((row) => (
                  <div
                    key={row.name}
                    className={`flex items-center justify-between px-3 py-2 cyber-chamfer-sm text-xs ${
                      row.isPlayer
                        ? 'bg-amber-500/15 border border-amber-400/55 text-white font-bold'
                        : row.isNemesis
                        ? 'bg-rose-950/50 border border-rose-500/45 text-rose-100'
                        : 'bg-slate-900/80 border border-white/10 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-amber-300">#{row.place}</span>
                      <span className="font-display uppercase">{row.name}</span>
                    </div>
                    <span className="font-mono-tabular text-slate-400">{row.vehicle}</span>
                  </div>
                ))}
              </div>

              <div className="p-3 cyber-chamfer-sm bg-slate-900/90 border border-cyan-400/35">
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
              <div className="p-3.5 cyber-chamfer-sm bg-slate-900/85 border border-white/12 space-y-3">
                <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular uppercase tracking-wider text-amber-400 font-bold">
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

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onCycleMusic}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 cyber-btn-slant bg-slate-950 border border-amber-500/35 text-[11px] font-display font-bold text-white cursor-pointer truncate"
                  >
                    <Music className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{soundEngine.getTrackName(hud.musicTrackIdx)}</span>
                    {hud.musicTrackIdx >= 0 && (
                      <span className="text-[10px] font-mono-tabular text-amber-300 shrink-0">
                        {hud.musicTrackIdx + 1}/{soundEngine.getTrackCount()}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className="px-3 py-2 cyber-btn-slant bg-slate-950 border border-cyan-400/35 text-[11px] font-display font-bold text-white flex items-center gap-1 cursor-pointer"
                  >
                    {muted ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onResume}
                  className="btn-launch w-full py-3 text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-slate-950" />
                  <span>{t.resumeRace}</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onRestart}
                    className="py-2.5 cyber-btn-slant bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40 font-display text-xs font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.restart}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenShop}
                    className="py-2.5 cyber-btn-slant bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-400/40 font-display text-xs font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>{t.garage}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onReturnToBriefing}
                    className="py-2 cyber-btn-slant bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/15 font-display text-[11px] font-bold uppercase cursor-pointer"
                  >
                    {t.briefing}
                  </button>
                  <button
                    type="button"
                    onClick={onQuitToTitle}
                    className="py-2 cyber-btn-slant bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/15 font-display text-[11px] font-bold uppercase cursor-pointer"
                  >
                    {t.titleScreen}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
