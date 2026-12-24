import React from 'react';
import {
  Award,
  Crosshair,
  Flame,
  FlaskConical,
  Map,
  Music,
  Play,
  ScanSearch,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { getCarInfo, getLocale, getLocalizedRank, getPlanetInfo } from '../game/i18n';
import { SaveState } from '../game/types';

interface TitleScreenProps {
  saveState: SaveState;
  muted: boolean;
  musicTrackIdx: number;
  testMode?: boolean;
  onToggleTestMode?: () => void;
  onOpenDevMode?: () => void;
  onOpenCareerMap: () => void;
  onQuickRace: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onCycleMusic: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveState,
  muted,
  musicTrackIdx,
  testMode = false,
  onToggleTestMode,
  onOpenDevMode,
  onOpenCareerMap,
  onQuickRace,
  onOpenGarage,
  onOpenSettings,
  onToggleMute,
  onCycleMusic,
}) => {
  const lang = saveState.language;
  const t = getLocale(lang).title;
  const activeCar = getCarInfo(saveState.selectedCar, lang);
  const activePlanet = getPlanetInfo(saveState.selectedPlanet, lang);
  const rank = getLocalizedRank(saveState.wins, saveState.takedowns, lang);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between gap-3 safe-inset-hud md:p-6 overflow-y-auto tactical-scroll pointer-events-auto tactical-scanlines animate-layer-in">
      {/* Top Telemetry & Audio Strip */}
      <header className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 shrink-0 pointer-events-auto">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 md:gap-4 px-3 sm:px-5 py-2 sm:py-2.5 cyber-chamfer-sm bg-slate-950/90 border border-amber-500/35 shadow-xl text-[11px] sm:text-xs md:text-sm">
          <div className="flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-display font-bold text-white uppercase">{saveState.pilotName}</span>
            {testMode && (
              <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 text-[10px] font-mono-tabular font-bold uppercase tracking-wider">
                {lang === 'uk' ? 'ТЕСТ' : 'TEST'}
              </span>
            )}
            <span className="text-slate-400 text-[11px] font-mono-tabular hidden sm:inline">
              · {rank.title}
            </span>
          </div>
          <span aria-hidden="true" className="text-slate-700">
            /
          </span>
          <div className="flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-slate-400 uppercase text-[11px] font-mono-tabular">{t.wins}</span>
            <strong className="font-mono-tabular text-amber-300">{saveState.wins}</strong>
          </div>
          <span aria-hidden="true" className="text-slate-700">
            /
          </span>
          <div className="flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5 text-orange-400" />
            <span className="text-slate-400 uppercase text-[11px] font-mono-tabular">{t.ko}</span>
            <strong className="font-mono-tabular text-orange-300">{saveState.takedowns}</strong>
          </div>
          <span aria-hidden="true" className="text-slate-700">
            /
          </span>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 uppercase text-[11px] font-mono-tabular">{t.bank}</span>
            <strong className="font-mono-tabular text-emerald-400">
              ${saveState.cash.toLocaleString()}
            </strong>
          </div>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onCycleMusic}
            title={t.switchMusicHint}
            className="flex items-center gap-1.5 sm:gap-2 min-h-[38px] px-3 sm:px-4 py-1.5 sm:py-2 cyber-btn-slant text-xs font-semibold text-slate-100 bg-slate-950/90 border border-amber-500/35 hover:border-amber-400 hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap shadow-lg"
          >
            <Music className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-display font-bold max-w-[115px] sm:max-w-none truncate">
              {soundEngine.getTrackName(musicTrackIdx)}
            </span>
            {musicTrackIdx >= 0 && (
              <span className="hidden sm:inline text-[10px] font-mono-tabular text-amber-300/90 shrink-0">
                {musicTrackIdx + 1}/{soundEngine.getTrackCount()}
              </span>
            )}
            <kbd className="hidden sm:inline px-1.5 py-0.5 bg-slate-800 border border-white/15 text-amber-300 font-mono-tabular text-[10px] font-bold">
              M
            </kbd>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? t.unmuteAudio : t.muteAudio}
            className="flex items-center gap-1.5 px-4 py-2 cyber-btn-slant text-xs font-semibold text-slate-100 bg-slate-950/90 border border-cyan-400/35 hover:border-cyan-400 hover:bg-slate-900 transition-colors cursor-pointer whitespace-nowrap shadow-lg"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-cyan-400" />
            )}
            <span className="font-display font-bold uppercase">{muted ? t.muted : t.audio}</span>
          </button>
        </div>
      </header>

      {/* Center Stage (Mobile) / Top-Left Under Telemetry Strip (Desktop): Metallic Title Logo & Command Stack */}
      <div className="my-auto py-3 flex flex-col items-center text-center lg:my-0 lg:mt-4 lg:mb-auto lg:py-0 lg:items-start lg:text-left pointer-events-none shrink-0">
        <div className="pointer-events-auto max-w-2xl lg:max-w-[450px] w-full cyber-panel overflow-hidden animate-submodal-in">
          <div className="h-2 lg:h-1.5 w-full hazard-stripes" />

          <div className="px-4 py-5 sm:px-6 sm:py-7 md:px-10 md:py-9 lg:px-6 lg:py-5 flex flex-col items-center">
            <div className="flex items-center gap-3 lg:gap-2.5 mb-3 lg:mb-2">
              <svg viewBox="0 0 64 64" className="w-12 h-12 md:w-14 md:h-14 lg:w-10 lg:h-10 shrink-0" aria-hidden="true">
                <polygon
                  points="32,3 59,16 55,51 32,61 9,51 5,16"
                  fill="#0b1120"
                  stroke="#ff9d00"
                  strokeWidth="2.5"
                />
                <path d="M19 44 L29 14 L35 28 L45 14 L39 46 Z" fill="#f97316" />
                <path d="M16 49 H48" stroke="#00f0ff" strokeWidth="2.5" />
                <circle cx="32" cy="11" r="2.2" fill="#00f0ff" />
              </svg>
              <div className="text-left">
                <div className="text-[11px] lg:text-[9px] font-mono-tabular uppercase tracking-[0.2em] lg:tracking-[0.18em] text-cyan-300 font-bold">
                  {t.championship}
                </div>
                <h1 className="font-display text-4xl sm:text-5xl md:text-6xl lg:text-4xl font-bold uppercase tracking-tight text-white leading-none">
                  METAL{' '}
                  <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-500 bg-clip-text text-transparent">
                    RACING
                  </span>
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 lg:gap-2 text-xs lg:text-[11px] font-mono-tabular text-slate-300 mb-6 lg:mb-4">
              <span className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 lg:w-3 lg:h-3 text-amber-400" />
                {t.rig}: <strong className="text-white">{activeCar.name}</strong>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                {t.activeSector}: <strong className="text-cyan-300">{activePlanet.name}</strong>
              </span>
            </div>

            {/* 4 Primary Matryoshka Entry Commands */}
            <div className="w-full max-w-md lg:max-w-none space-y-2.5 lg:space-y-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  onOpenCareerMap();
                }}
                className="btn-launch w-full py-4 px-6 lg:py-2.5 lg:px-4 flex items-center justify-between text-base md:text-lg lg:text-sm cursor-pointer shadow-[0_0_28px_rgba(255,157,0,0.42)]"
              >
                <span className="flex items-center gap-2.5 lg:gap-2">
                  <Map className="w-5 h-5 lg:w-4 lg:h-4" />
                  <span>{t.careerMode}</span>
                </span>
                <span className="px-2 py-0.5 lg:px-1.5 bg-slate-950/20 text-[10px] lg:text-[9px] font-mono-tabular font-extrabold">
                  ENTER
                </span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
                    onQuickRace();
                  }}
                  className="py-3 px-4 lg:py-2 lg:px-3 cyber-btn-slant bg-slate-900/95 hover:bg-slate-800 text-amber-300 border border-amber-500/45 hover:border-amber-400 font-display font-bold text-sm lg:text-xs uppercase tracking-wider flex items-center justify-center gap-2 lg:gap-1.5 transition-colors cursor-pointer"
                >
                  <Zap className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                  <span>{t.quickRace}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
                    onOpenGarage();
                  }}
                  className="py-3 px-4 lg:py-2 lg:px-3 cyber-btn-slant bg-slate-900/95 hover:bg-slate-800 text-cyan-300 border border-cyan-400/45 hover:border-cyan-300 font-display font-bold text-sm lg:text-xs uppercase tracking-wider flex items-center justify-center gap-2 lg:gap-1.5 transition-colors cursor-pointer"
                >
                  <Wrench className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                  <span>{t.garageArmory}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  onOpenSettings();
                }}
                className="w-full py-2.5 px-4 lg:py-1.5 lg:px-3 cyber-btn-slant bg-slate-950/85 hover:bg-slate-900 text-slate-300 hover:text-white border border-white/15 hover:border-white/35 font-display font-bold text-xs lg:text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 lg:gap-1.5 transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 lg:w-3 lg:h-3 text-slate-400" />
                <span>{t.pilotSettings}</span>
              </button>

              {onToggleTestMode && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
                    onToggleTestMode();
                  }}
                  className={`w-full py-2.5 px-4 lg:py-1.5 lg:px-3 cyber-btn-slant font-display font-bold text-xs lg:text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 lg:gap-1.5 transition-colors cursor-pointer border ${
                    testMode
                      ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.28)]'
                      : 'bg-slate-950/85 hover:bg-emerald-950/50 text-emerald-300 hover:text-emerald-200 border-emerald-500/40 hover:border-emerald-400'
                  }`}
                >
                  <FlaskConical className="w-3.5 h-3.5 lg:w-3 lg:h-3 text-emerald-400" />
                  <span>
                    {testMode
                      ? lang === 'uk'
                        ? 'Вийти з тест-режиму'
                        : 'Exit Test Mode'
                      : lang === 'uk'
                        ? 'Тестування · Все відкрито'
                        : 'Test Mode · Unlock All'}
                  </span>
                </button>
              )}

              {onOpenDevMode && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
                    onOpenDevMode();
                  }}
                  className="w-full py-2.5 px-4 lg:py-1.5 lg:px-3 cyber-btn-slant font-display font-bold text-xs lg:text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 lg:gap-1.5 transition-colors cursor-pointer border bg-slate-950/85 hover:bg-amber-950/45 text-amber-300 hover:text-amber-200 border-amber-500/45 hover:border-amber-400"
                >
                  <ScanSearch className="w-3.5 h-3.5 lg:w-3 lg:h-3 text-amber-400" />
                  <span>
                    {lang === 'uk'
                      ? 'Розробник · Огляд 3D і маркер'
                      : 'Dev Mode · 3D Fly & Marker'}
                  </span>
                </button>
              )}
            </div>

            <div className="mt-5 lg:mt-3.5 flex items-center gap-2 lg:gap-1.5 text-[11px] lg:text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-amber-300/85 animate-delta-pulse">
              <Play className="w-3 h-3 lg:w-2.5 lg:h-2.5 fill-amber-300" />
              <span>{t.pressEnterHint}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Compact Keyboard Strip */}
      <footer className="hidden sm:flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300 font-medium bg-slate-950/88 border border-amber-500/25 cyber-chamfer-sm px-4 py-2 self-center shadow-lg shrink-0 pointer-events-auto">
        <span>
          <kbd className="px-1.5 py-0.5 bg-slate-800 text-white font-mono-tabular text-[11px] mr-1">
            WASD
          </kbd>
          {t.keyDrive}
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-slate-800 text-white font-mono-tabular text-[11px] mr-1">
            SPACE
          </kbd>
          {t.keyDrift}
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-slate-800 text-white font-mono-tabular text-[11px] mr-1">
            SHIFT
          </kbd>
          {t.keyNitro}
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-slate-800 text-amber-300 font-mono-tabular text-[11px] mr-1">
            C
          </kbd>
          {t.keyJump}
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-slate-800 text-orange-300 font-mono-tabular text-[11px] mr-1">
            E
          </kbd>
          {t.keyFire}
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-slate-800 text-rose-300 font-mono-tabular text-[11px] mr-1">
            Q
          </kbd>
          {t.keyTrap}
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-slate-800 text-cyan-300 font-mono-tabular text-[11px] mr-1">
            R
          </kbd>
          {t.keyGunship}
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-slate-800 text-emerald-300 font-mono-tabular text-[11px] mr-1">
            M
          </kbd>
          {t.keyMusic}
        </span>
      </footer>
    </div>
  );
};
