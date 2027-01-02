import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsRight,
  Crosshair,
  FlaskConical,
  Globe,
  Lock,
  Music,
  Palette,
  ScanSearch,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { setColorGradingEnabled, useColorGradingEnabled } from '../game/colorGrading';
import { getCarInfo, getLocale, getLocalizedRank, getPlanetInfo } from '../game/i18n';
import type { TitleMenuHoverTarget } from '../game/titleShowcase';
import { MENU_BACKDROP_OPTIONS, PlanetId, SaveState } from '../game/types';

interface TitleScreenProps {
  saveState: SaveState;
  muted: boolean;
  musicTrackIdx: number;
  menuThemeTrackIdx: number;
  menuBackdropId: PlanetId;
  testMode?: boolean;
  onToggleTestMode?: () => void;
  onOpenDevMode?: () => void;
  onOpenCareerMap: () => void;
  onQuickRace: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onCycleMusic: () => void;
  onSelectMenuMusic: (trackIdx: number) => void;
  onSelectMenuBackdrop: (planetId: PlanetId) => void;
  onHoverTarget?: (target: TitleMenuHoverTarget) => void;
  onExitGame?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveState,
  muted,
  musicTrackIdx,
  menuThemeTrackIdx,
  menuBackdropId,
  testMode = false,
  onToggleTestMode,
  onOpenDevMode,
  onOpenCareerMap,
  onQuickRace,
  onOpenGarage,
  onOpenSettings,
  onToggleMute,
  onCycleMusic,
  onSelectMenuMusic,
  onSelectMenuBackdrop,
  onHoverTarget,
  onExitGame,
}) => {
  const lang = saveState.language;
  const isUk = lang === 'uk';
  const t = getLocale(lang).title;
  const colorGradingEnabled = useColorGradingEnabled();
  const activeCar = getCarInfo(saveState.selectedCar, lang);
  const activePlanet = getPlanetInfo(saveState.selectedPlanet, lang);
  const rank = getLocalizedRank(saveState.wins, saveState.takedowns, lang);

  const [openDropdown, setOpenDropdown] = useState<'backdrop' | 'music' | null>(null);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const topControlsRef = useRef<HTMLDivElement | null>(null);

  const allTracks = useMemo(() => soundEngine.getAllMusicTracks(), []);
  const activeBackdrop =
    MENU_BACKDROP_OPTIONS.find((opt) => opt.id === menuBackdropId) ?? MENU_BACKDROP_OPTIONS[0];
  const activeTrackLabel = soundEngine.getTrackName(
    openDropdown === 'music' ? menuThemeTrackIdx : musicTrackIdx,
  );

  const onHoverTargetRef = useRef(onHoverTarget);
  onHoverTargetRef.current = onHoverTarget;

  // Reset showcase camera smoothly on unmount
  useEffect(() => {
    return () => {
      onHoverTargetRef.current?.('idle');
    };
  }, []);

  // Close open top-bar dropdown on click outside or Escape
  useEffect(() => {
    if (!openDropdown) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (topControlsRef.current && !topControlsRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpenDropdown(null);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [openDropdown]);

  // Toggle Escape exit overlay (closing any open top-bar dropdown first)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (openDropdown) return;
        e.preventDefault();
        e.stopPropagation();
        soundEngine.unlock();
        soundEngine.playUiClick('uiClick');
        setExitModalOpen((prev) => {
          const next = !prev;
          if (next) onHoverTargetRef.current?.('idle');
          return next;
        });
      } else if (exitModalOpen && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [openDropdown, exitModalOpen]);

  const handleHover = (target: TitleMenuHoverTarget) => {
    onHoverTarget?.(target);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden pointer-events-none select-none animate-layer-in">
      {/* Smooth full-height dark left gradient vignette (keeps 3D city & hover-car 100% open on right) */}
      <div className="fixed inset-0 menu-left-vignette pointer-events-none" aria-hidden="true" />
      <div
        className="fixed inset-x-0 top-0 h-24 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(6, 10, 18, 0.78) 0%, rgba(6, 10, 18, 0) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Ultra-clean minimalist Top Telemetry & Selector Strip */}
      <header className="relative z-30 w-full flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 py-2 bg-[#060a12]/65 backdrop-blur-sm border-b border-white/10 pointer-events-auto">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 text-[11px] sm:text-xs">
          <div className="flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="font-display font-bold text-white uppercase tracking-wide">
              {saveState.pilotName}
            </span>
            {testMode && (
              <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[9px] font-mono-tabular font-bold uppercase tracking-wider">
                {isUk ? 'ТЕСТ' : 'TEST'}
              </span>
            )}
            <span className="hidden sm:inline px-1.5 py-0.5 bg-white/5 border border-white/10 text-slate-300 text-[9px] font-mono-tabular uppercase tracking-wider">
              {rank.title}
            </span>
          </div>

          <span aria-hidden="true" className="hidden sm:inline h-3 w-px bg-white/15" />

          <div className="flex items-center gap-1.5">
            <Trophy className="w-3 h-3 text-amber-400 shrink-0" />
            <span className="text-slate-400 uppercase text-[10px] font-mono-tabular">{t.wins}</span>
            <strong className="font-mono-tabular text-amber-300">{saveState.wins}</strong>
          </div>

          <div className="flex items-center gap-1.5">
            <Crosshair className="w-3 h-3 text-orange-400 shrink-0" />
            <span className="text-slate-400 uppercase text-[10px] font-mono-tabular">{t.ko}</span>
            <strong className="font-mono-tabular text-orange-300">{saveState.takedowns}</strong>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 uppercase text-[10px] font-mono-tabular">{t.bank}:</span>
            <strong className="font-mono-tabular text-emerald-400">
              ${saveState.cash.toLocaleString()}
            </strong>
          </div>
        </div>

        <div ref={topControlsRef} className="flex items-center gap-2 sm:gap-2.5">
          {/* 3D Menu Backdrop Selector Dropdown (ФОН МЕНЮ) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiClick('uiClick');
                setOpenDropdown((prev) => (prev === 'backdrop' ? null : 'backdrop'));
              }}
              aria-expanded={openDropdown === 'backdrop'}
              className="menu-row-chamfer group relative py-1.5 pl-3.5 pr-2.5 flex items-center gap-2 bg-[#0a101d]/60 hover:bg-[#0e172a]/85 border border-white/10 text-slate-100 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <span
                className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/80 group-hover:bg-cyan-300 group-hover:shadow-[0_0_12px_rgba(34,211,238,0.95)] transition-all"
                aria-hidden="true"
              />
              <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="hidden md:inline font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-slate-400">
                {isUk ? 'ФОН МЕНЮ' : 'ENV'} //
              </span>
              <span className="font-display font-bold text-[11px] sm:text-xs uppercase tracking-[0.06em] max-w-[96px] sm:max-w-[125px] truncate">
                {testMode ? (isUk ? activeBackdrop.shortUk : activeBackdrop.shortEn) : activePlanet.name}
              </span>
              {testMode ? (
                <ChevronDown
                  className={`w-3.5 h-3.5 text-cyan-300/90 shrink-0 transition-transform ${
                    openDropdown === 'backdrop' ? 'rotate-180' : ''
                  }`}
                />
              ) : (
                <Lock className="w-3 h-3 text-slate-400 shrink-0" />
              )}
            </button>

            {openDropdown === 'backdrop' && (
              <div className="absolute right-0 top-full mt-2 w-[260px] sm:w-[285px] bg-[#0a101d]/92 backdrop-blur-md border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.82)] p-1.5 flex flex-col gap-1 animate-layer-in">
                <div className="px-3 py-1 font-mono-tabular text-[9px] uppercase tracking-[0.22em] text-cyan-300/80 border-b border-white/10 mb-0.5">
                  {testMode
                    ? isUk
                      ? 'Фон меню · 3D сцена'
                      : 'Menu Backdrop · 3D Scene'
                    : isUk
                      ? 'Активний сектор кар’єри'
                      : 'Active Career Sector'}
                </div>
                {testMode ? (
                  MENU_BACKDROP_OPTIONS.map((opt) => {
                    const isActive = opt.id === menuBackdropId;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playUiClick('uiClick');
                          setOpenDropdown(null);
                          if (opt.id !== menuBackdropId) {
                            onSelectMenuBackdrop(opt.id);
                          }
                        }}
                        className={`menu-row-chamfer group w-full py-2 pl-3.5 pr-3 flex items-center justify-between gap-2 text-left cursor-pointer ${
                          isActive
                            ? 'bg-[#0e172a]/95 text-white'
                            : 'bg-[#0a101d]/45 hover:bg-[#0e172a]/80 text-slate-200 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            isActive
                              ? 'bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                              : 'bg-cyan-400/50 group-hover:bg-cyan-300 group-hover:shadow-[0_0_10px_rgba(34,211,238,0.8)]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="flex flex-col min-w-0">
                          <span className="font-display text-xs font-bold uppercase tracking-[0.08em] truncate">
                            {isUk ? opt.labelUk : opt.labelEn}
                          </span>
                          {opt.isDefault && (
                            <span className="font-mono-tabular text-[9px] uppercase tracking-[0.14em] text-slate-400">
                              {isUk ? 'За замовчуванням' : 'Default'}
                            </span>
                          )}
                        </span>
                        {isActive && <Check className="w-3.5 h-3.5 text-cyan-300 shrink-0" />}
                      </button>
                    );
                  })
                ) : (
                  <div className="px-3 py-2 flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 text-white">
                      <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="font-display text-xs font-bold uppercase tracking-[0.08em] truncate">
                        {activePlanet.name}
                      </span>
                    </div>
                    <p className="font-mono-tabular text-[10px] leading-relaxed text-slate-400">
                      {isUk
                        ? 'У кар’єрі фон автоматично показує поточну планету. Увімкніть Тестовий режим для вільного вибору.'
                        : 'Career mode automatically shows your active planet. Enable Test Mode to switch freely.'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Persistent Menu Music Selector Dropdown (МУЗ МЕНЮ) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiClick('uiClick');
                setOpenDropdown((prev) => (prev === 'music' ? null : 'music'));
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                onCycleMusic();
              }}
              title={t.switchMusicHint}
              aria-expanded={openDropdown === 'music'}
              className="menu-row-chamfer group relative py-1.5 pl-3.5 pr-2.5 flex items-center gap-2 bg-[#0a101d]/60 hover:bg-[#19150b]/85 border border-white/10 text-slate-100 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <span
                className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/80 group-hover:bg-amber-300 group-hover:shadow-[0_0_12px_rgba(251,191,36,0.95)] transition-all"
                aria-hidden="true"
              />
              <Music className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-display font-bold text-[11px] sm:text-xs max-w-[115px] sm:max-w-[165px] truncate">
                {activeTrackLabel}
              </span>
              <kbd className="hidden xl:inline px-1 py-0.5 bg-white/8 border border-white/15 text-slate-300 font-mono-tabular text-[9px] font-bold">
                M
              </kbd>
              <ChevronDown
                className={`w-3.5 h-3.5 text-amber-300/90 shrink-0 transition-transform ${
                  openDropdown === 'music' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openDropdown === 'music' && (
              <div className="absolute right-0 top-full mt-2 w-[275px] sm:w-[315px] max-h-[340px] bg-[#0a101d]/92 backdrop-blur-md border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.82)] p-1.5 flex flex-col animate-layer-in">
                <div className="px-3 py-1 font-mono-tabular text-[9px] uppercase tracking-[0.22em] text-amber-300/85 border-b border-white/10 mb-1 flex items-center justify-between">
                  <span>{isUk ? 'Музика меню · Головна тема' : 'Menu Music · Main Theme'}</span>
                  <span className="text-slate-400">{allTracks.length}</span>
                </div>
                <div className="overflow-y-auto flex flex-col gap-1 pr-0.5">
                  {allTracks.map((track) => {
                    const isActive = track.idx === menuThemeTrackIdx;
                    return (
                      <button
                        key={track.idx}
                        type="button"
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playUiClick('uiClick');
                          setOpenDropdown(null);
                          onSelectMenuMusic(track.idx);
                        }}
                        className={`menu-row-chamfer group w-full py-2 pl-3.5 pr-3 flex items-center justify-between gap-2 text-left cursor-pointer shrink-0 ${
                          isActive
                            ? 'bg-amber-950/55 text-white'
                            : 'bg-[#0a101d]/45 hover:bg-[#1a150b]/85 text-slate-200 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            isActive
                              ? 'bg-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.95)]'
                              : 'bg-amber-500/45 group-hover:bg-amber-300 group-hover:shadow-[0_0_10px_rgba(251,191,36,0.8)]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="flex flex-col min-w-0">
                          <span className="font-display text-xs font-bold tracking-[0.04em] truncate">
                            {track.name}
                          </span>
                          {(track.isDefault || track.group === 'garage' || track.group === 'victory') && (
                            <span className="font-mono-tabular text-[9px] uppercase tracking-[0.14em] text-slate-400">
                              {track.isDefault
                                ? isUk
                                  ? 'За замовчуванням'
                                  : 'Default Theme'
                                : track.group === 'garage'
                                  ? isUk
                                    ? 'Тема гаражу'
                                    : 'Garage Theme'
                                  : isUk
                                    ? 'Тема перемоги'
                                    : 'Victory Theme'}
                            </span>
                          )}
                        </span>
                        {isActive && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <span aria-hidden="true" className="h-3.5 w-px bg-white/15" />

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? t.unmuteAudio : t.muteAudio}
            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            )}
            <span className="font-display font-bold uppercase tracking-wider text-[10px] sm:text-[11px]">
              {muted ? t.muted : t.audio}
            </span>
          </button>
        </div>
      </header>

      {/* Left-Side Frameless Cinematic Command Column */}
      <div className="relative z-20 flex-1 flex flex-col justify-center px-6 sm:px-10 lg:px-14 xl:px-16 pb-10 sm:pb-12">
        <div
          className="pointer-events-auto w-full max-w-[330px] sm:max-w-[360px] flex flex-col"
          onMouseLeave={() => handleHover('idle')}
        >
          {/* Title & Status Stack */}
          <div className="mb-7 sm:mb-8">
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.28em] text-slate-300/80 mb-2">
              {t.championship}
            </div>

            <div className="flex items-center gap-3 mb-2.5">
              <svg
                viewBox="0 0 64 64"
                className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 drop-shadow-[0_0_16px_rgba(245,158,11,0.45)]"
                aria-hidden="true"
              >
                <polygon
                  points="32,3 59,16 55,51 32,61 9,51 5,16"
                  fill="#0b1120"
                  stroke="#f59e0b"
                  strokeWidth="2.8"
                />
                <path d="M19 44 L29 14 L35 28 L45 14 L39 46 Z" fill="#f97316" />
                <path d="M16 49 H48" stroke="#00f0ff" strokeWidth="2.5" />
                <circle cx="32" cy="11" r="2.2" fill="#00f0ff" />
              </svg>
              <h1 className="font-display text-3xl sm:text-[40px] font-extrabold uppercase tracking-wide text-white leading-none whitespace-nowrap drop-shadow-[0_2px_18px_rgba(0,0,0,0.85)]">
                METAL{' '}
                <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 bg-clip-text text-transparent">
                  RACING
                </span>
              </h1>
            </div>

            {/* Single crisp telemetry status line */}
            <div className="font-mono-tabular text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-slate-300/80 flex items-center gap-1.5 truncate">
              <span className="text-slate-400">{t.rig}:</span>
              <span className="text-white font-semibold">{activeCar.name}</span>
              <span className="text-amber-400/75 mx-1">//</span>
              <span className="text-slate-400">{t.activeSector}:</span>
              <span className="text-cyan-300 font-semibold truncate">{activePlanet.name}</span>
            </div>

            {/* Futuristic chamfered divider accent with diagonal hazard stripes */}
            <div className="mt-3.5 flex items-center gap-2" aria-hidden="true">
              <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
              <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
            </div>
          </div>

          {/* Primary Dominator CTA — CAREER MODE */}
          <button
            type="button"
            onMouseEnter={() => handleHover('career')}
            onFocus={() => handleHover('career')}
            onBlur={() => handleHover('idle')}
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick('confirm');
              onOpenCareerMap();
            }}
            className="menu-cta-chamfer group w-full py-3.5 sm:py-4 pl-6 pr-4 mb-5 flex items-center justify-between text-left cursor-pointer"
          >
            <span className="relative z-10 font-display text-lg sm:text-[21px] font-extrabold uppercase tracking-[0.09em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
              {t.careerMode}
            </span>

            <span className="relative z-10 menu-cta-badge flex items-center gap-0.5 px-2.5 py-1 bg-[#0b0e14]/80 border border-amber-200/40 text-amber-200 font-mono-tabular text-[10px] font-extrabold tracking-widest group-hover:bg-[#0b0e14] transition-colors">
              <span>ENTER</span>
              <ChevronRight className="w-3 h-3 text-amber-300" />
            </span>
          </button>

          {/* Secondary Frameless Rows with 3px Glowing Left Accent Bars */}
          <nav className="flex flex-col gap-1.5" aria-label="Main Menu">
            {/* QUICK RACE — Cyan Accent */}
            <button
              type="button"
              onMouseEnter={() => handleHover('quick_race')}
              onFocus={() => handleHover('quick_race')}
              onBlur={() => handleHover('idle')}
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiClick('uiClick');
                onQuickRace();
              }}
              className="menu-row-chamfer group w-full py-3 pl-5 pr-4 flex items-center justify-between bg-[#0a101d]/40 hover:bg-[#0e172a]/80 text-slate-100 hover:text-white cursor-pointer"
            >
              <span
                className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/80 group-hover:bg-cyan-300 group-hover:shadow-[0_0_12px_rgba(34,211,238,0.95)] transition-all"
                aria-hidden="true"
              />
              <span className="flex items-center gap-3">
                <ChevronsRight className="w-4 h-4 text-cyan-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                <span className="font-display text-sm sm:text-[15px] font-bold uppercase tracking-[0.14em]">
                  {t.quickRace}
                </span>
              </span>
              <span
                className="w-4 h-[2px] bg-cyan-400/0 group-hover:bg-cyan-400/75 transition-all"
                aria-hidden="true"
              />
            </button>

            {/* GARAGE & ARMORY — Violet/Magenta Accent */}
            <button
              type="button"
              onMouseEnter={() => handleHover('garage')}
              onFocus={() => handleHover('garage')}
              onBlur={() => handleHover('idle')}
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiClick('uiClick');
                onOpenGarage();
              }}
              className="menu-row-chamfer group w-full py-3 pl-5 pr-4 flex items-center justify-between bg-[#0a101d]/40 hover:bg-[#1a1029]/80 text-slate-100 hover:text-white cursor-pointer"
            >
              <span
                className="absolute left-0 top-1 bottom-1 w-[3px] bg-fuchsia-500/80 group-hover:bg-fuchsia-400 group-hover:shadow-[0_0_12px_rgba(217,70,239,0.95)] transition-all"
                aria-hidden="true"
              />
              <span className="flex items-center gap-3">
                <Wrench className="w-4 h-4 text-fuchsia-400 group-hover:rotate-12 transition-transform shrink-0" />
                <span className="font-display text-sm sm:text-[15px] font-bold uppercase tracking-[0.14em]">
                  {t.garageArmory}
                </span>
              </span>
              <span
                className="w-4 h-[2px] bg-fuchsia-400/0 group-hover:bg-fuchsia-400/75 transition-all"
                aria-hidden="true"
              />
            </button>

            {/* PILOT & SETTINGS — Silver-Blue Accent */}
            <button
              type="button"
              onMouseEnter={() => handleHover('settings')}
              onFocus={() => handleHover('settings')}
              onBlur={() => handleHover('idle')}
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playUiClick('uiClick');
                onOpenSettings();
              }}
              className="menu-row-chamfer group w-full py-3 pl-5 pr-4 flex items-center justify-between bg-[#0a101d]/40 hover:bg-[#131b2c]/80 text-slate-200 hover:text-white cursor-pointer"
            >
              <span
                className="absolute left-0 top-1 bottom-1 w-[3px] bg-slate-300/65 group-hover:bg-sky-200 group-hover:shadow-[0_0_10px_rgba(186,230,253,0.8)] transition-all"
                aria-hidden="true"
              />
              <span className="flex items-center gap-3">
                <Settings className="w-4 h-4 text-slate-300 group-hover:rotate-45 transition-transform shrink-0" />
                <span className="font-display text-sm sm:text-[15px] font-bold uppercase tracking-[0.14em]">
                  {t.pilotSettings}
                </span>
              </span>
              <span
                className="w-4 h-[2px] bg-slate-300/0 group-hover:bg-sky-200/75 transition-all"
                aria-hidden="true"
              />
            </button>
          </nav>

          {/* Visible Test Mode & Dev Mode Controls (temporary dev build access) */}
          {(onToggleTestMode || onOpenDevMode) && (
            <div className="mt-3 pt-3 border-t border-white/10 flex flex-col gap-1.5">
              {onToggleTestMode && (
                <button
                  type="button"
                  onMouseEnter={() => handleHover('idle')}
                  onFocus={() => handleHover('idle')}
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('uiClick');
                    onToggleTestMode();
                  }}
                  className={`menu-row-chamfer group w-full py-2.5 pl-5 pr-4 flex items-center justify-between cursor-pointer transition-colors ${
                    testMode
                      ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100'
                      : 'bg-[#0a101d]/40 hover:bg-emerald-950/60 text-emerald-300 hover:text-emerald-100'
                  }`}
                >
                  <span
                    className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                      testMode
                        ? 'bg-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.95)]'
                        : 'bg-emerald-500/80 group-hover:bg-emerald-300 group-hover:shadow-[0_0_12px_rgba(52,211,153,0.95)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="flex items-center gap-3">
                    <FlaskConical className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="font-display text-xs sm:text-[13px] font-bold uppercase tracking-[0.14em]">
                      {testMode
                        ? lang === 'uk'
                          ? 'Вийти з тест-режиму'
                          : 'Exit Test Mode'
                        : lang === 'uk'
                          ? 'Тест-режим · Все відкрито'
                          : 'Test Mode · Unlock All'}
                    </span>
                  </span>
                  {testMode && (
                    <span className="px-1.5 py-0.5 bg-emerald-400/20 border border-emerald-400/50 text-emerald-200 font-mono-tabular text-[9px] font-bold tracking-wider uppercase">
                      ON
                    </span>
                  )}
                </button>
              )}

              {testMode && (
                <button
                  type="button"
                  onMouseEnter={() => handleHover('idle')}
                  onFocus={() => handleHover('idle')}
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('uiClick');
                    setColorGradingEnabled(!colorGradingEnabled);
                  }}
                  className={`menu-row-chamfer group w-full py-2 pl-5 pr-4 flex items-center justify-between cursor-pointer transition-colors ${
                    colorGradingEnabled
                      ? 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-100'
                      : 'bg-[#0a101d]/45 hover:bg-slate-800/75 text-slate-300 hover:text-white'
                  }`}
                >
                  <span
                    className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                      colorGradingEnabled
                        ? 'bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                        : 'bg-slate-400/60 group-hover:bg-slate-200'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="flex items-center gap-3">
                    <Palette className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span className="font-display text-xs sm:text-[13px] font-bold uppercase tracking-[0.12em]">
                      {lang === 'uk'
                        ? 'Кольорокорекція · Synth'
                        : 'Color Grading · Synth'}
                    </span>
                  </span>
                  <span
                    className={`px-1.5 py-0.5 border font-mono-tabular text-[9px] font-bold tracking-wider uppercase ${
                      colorGradingEnabled
                        ? 'bg-cyan-400/20 border-cyan-400/50 text-cyan-200'
                        : 'bg-slate-800/80 border-white/20 text-slate-300'
                    }`}
                  >
                    {colorGradingEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              )}

              {onOpenDevMode && (
                <button
                  type="button"
                  onMouseEnter={() => handleHover('idle')}
                  onFocus={() => handleHover('idle')}
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('uiClick');
                    onOpenDevMode();
                  }}
                  className="menu-row-chamfer group w-full py-2.5 pl-5 pr-4 flex items-center justify-between bg-[#0a101d]/40 hover:bg-amber-950/55 text-amber-300 hover:text-amber-100 cursor-pointer"
                >
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-500/80 group-hover:bg-amber-300 group-hover:shadow-[0_0_12px_rgba(251,191,36,0.95)] transition-all"
                    aria-hidden="true"
                  />
                  <span className="flex items-center gap-3">
                    <ScanSearch className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="font-display text-xs sm:text-[13px] font-bold uppercase tracking-[0.14em]">
                      {lang === 'uk'
                        ? 'Dev Mode · 3D огляд і маркер'
                        : 'Dev Mode · 3D Fly & Marker'}
                    </span>
                  </span>
                  <span
                    className="w-4 h-[2px] bg-amber-400/0 group-hover:bg-amber-400/75 transition-all"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          )}

          {/* Subtle angled bottom accent bar */}
          <div className="mt-7 flex items-center gap-2 opacity-60" aria-hidden="true">
            <div className="w-7 h-[2px] bg-amber-400/70" />
            <div className="w-2 h-[2px] bg-cyan-400/70" />
            <div className="w-20 h-[1px] bg-gradient-to-r from-white/30 to-transparent" />
          </div>
        </div>
      </div>

      {/* Escape Exit Confirmation Modal (styled after Loading screen + primary/secondary UX hierarchy) */}
      {exitModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-md pointer-events-auto animate-layer-in"
          role="dialog"
          aria-modal="true"
          aria-label={isUk ? 'Вийти з гри' : 'Exit game'}
          onClick={() => {
            soundEngine.unlock();
            soundEngine.playUiClick('uiClick');
            setExitModalOpen(false);
          }}
        >
          <div
            className="flex flex-col items-center gap-7 px-6 max-w-lg w-full text-center animate-submodal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center gap-3.5">
              <div className="flex items-center gap-3">
                <span
                  className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse"
                  aria-hidden="true"
                />
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[0.24em] text-white uppercase">
                  {isUk ? 'ВИЙТИ З ГРИ?' : 'EXIT GAME?'}
                </h2>
              </div>
              <div
                className="w-44 h-[2px] bg-gradient-to-r from-transparent via-amber-400/80 to-transparent"
                aria-hidden="true"
              />
            </div>

            <div className="flex items-center justify-center gap-4">
              {/* Primary CTA (100% base size: 52px high, 32px horizontal padding, bold 17px) */}
              <button
                type="button"
                autoFocus
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick('uiClick');
                  setExitModalOpen(false);
                }}
                className="menu-cta-chamfer h-[52px] px-8 flex items-center justify-center cursor-pointer"
              >
                <span className="relative z-10 font-display text-[17px] font-extrabold uppercase tracking-[0.09em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)] whitespace-nowrap">
                  {isUk ? 'ПОВЕРНУТИСЬ' : 'RESUME'}
                </span>
              </button>

              {/* Secondary CTA (~20% smaller: 42px high, 22px horizontal padding, semibold 14px) */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick('uiClick');
                  setExitModalOpen(false);
                  onExitGame?.();
                }}
                className="menu-cta-chamfer-secondary h-[42px] px-[22px] flex items-center justify-center cursor-pointer group"
              >
                <span className="relative z-10 font-display text-[14px] font-semibold uppercase tracking-[0.08em] text-slate-200 group-hover:text-white transition-colors whitespace-nowrap">
                  {isUk ? 'ВИЙТИ' : 'EXIT'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
