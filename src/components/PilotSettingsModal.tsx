import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  ChevronLeft,
  Cpu,
  Crosshair,
  Download,
  Gamepad2,
  Globe,
  Mic,
  Music,
  Save,
  Sliders,
  Trophy,
  Upload,
  User,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MENU_MUSIC_TRACK, RACE_MUSIC_TRACKS, soundEngine } from '../game/audio';
import { ConnectedGamepadInfo, getConnectedGamepadInfo, rumbleGamepad } from '../game/gamepad';
import {
  createPresetSettings,
  GRAPHICS_PRESETS,
  GraphicsPreset,
  GraphicsSettings,
  OverpassDetailMode,
  ShadowQuality,
} from '../game/graphicsSettings';
import { getLocale, getLocalizedRank } from '../game/i18n';
import { CAR_CATALOG, Language, PLANETS, SaveState } from '../game/types';

interface PilotSettingsModalProps {
  saveState: SaveState;
  graphicsSettings: GraphicsSettings;
  muted: boolean;
  musicTrackIdx: number;
  onUpdatePilotName: (name: string) => void;
  onChangeLanguage: (lang: Language) => void;
  onUpdateGraphics: (next: GraphicsSettings) => void;
  onToggleMute: () => void;
  onCycleMusic: () => void;
  onSelectMusic: (idx: number) => void;
  onExportSave: () => void;
  onImportSave: (rawJson: string) => void;
  onBack: () => void;
}

export const PilotSettingsModal: React.FC<PilotSettingsModalProps> = ({
  saveState,
  graphicsSettings,
  muted,
  musicTrackIdx,
  onUpdatePilotName,
  onChangeLanguage,
  onUpdateGraphics,
  onToggleMute,
  onCycleMusic,
  onSelectMusic,
  onExportSave,
  onImportSave,
  onBack,
}) => {
  const [musicVol, setMusicVol] = useState<number>(() => Math.round(soundEngine.getMusicVolume() * 100));
  const [sfxVol, setSfxVol] = useState<number>(() => Math.round(soundEngine.getSfxVolume() * 100));
  const [voiceVol, setVoiceVol] = useState<number>(() => Math.round(soundEngine.getVoiceVolume() * 100));
  const [gamepadInfo, setGamepadInfo] = useState<ConnectedGamepadInfo>(() => getConnectedGamepadInfo());
  const [callsign, setCallsign] = useState(saveState.pilotName);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const refresh = () => setGamepadInfo(getConnectedGamepadInfo());
    refresh();
    window.addEventListener('gamepadconnected', refresh);
    window.addEventListener('gamepaddisconnected', refresh);
    const id = window.setInterval(refresh, 1500);
    return () => {
      window.removeEventListener('gamepadconnected', refresh);
      window.removeEventListener('gamepaddisconnected', refresh);
      window.clearInterval(id);
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportSave(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const lang = saveState.language;
  const t = getLocale(lang).settings;
  const rank = getLocalizedRank(saveState.wins, saveState.takedowns, lang);

  const handleMusicChange = (val: number) => {
    setMusicVol(val);
    soundEngine.setMusicVolume(val / 100);
  };

  const handleSfxChange = (val: number) => {
    setSfxVol(val);
    soundEngine.setSfxVolume(val / 100);
  };

  const handleVoiceChange = (val: number) => {
    setVoiceVol(val);
    soundEngine.setVoiceVolume(val / 100);
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between overflow-hidden bg-[#060a12]/80 backdrop-blur-md animate-layer-in">
      {/* Smooth edge vignettes matching TitleScreen & Garage */}
      <div className="fixed inset-0 menu-left-vignette pointer-events-none" aria-hidden="true" />
      <div className="fixed inset-0 menu-right-vignette pointer-events-none" aria-hidden="true" />
      <div
        className="fixed inset-x-0 top-0 h-24 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(6, 10, 18, 0.78) 0%, rgba(6, 10, 18, 0) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Full-width Header matching TitleScreen.tsx verbatim */}
      <header className="relative z-20 w-full flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 bg-[#060a12]/65 backdrop-blur-sm border-b border-white/10 shrink-0">
        <div className="flex items-center gap-4 min-w-0">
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
              {t.subtitle}
            </div>
            <h1 className="font-display text-lg md:text-2xl font-extrabold uppercase tracking-wide text-white leading-tight truncate">
              {t.heading}
            </h1>
          </div>
        </div>
      </header>

      <div className="relative z-10 flex-1 min-h-0 px-4 sm:px-6 lg:px-8 py-4 sm:py-5 overflow-y-auto tactical-scroll">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left: Pilot Identity & Records */}
          <section className="garage-modal-shell p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  {t.identityTitle}
                </span>
                <span className="font-mono-tabular text-[11px] font-bold text-cyan-300 uppercase tracking-wider">
                  {rank.title}
                </span>
              </div>
              <div className="flex items-center gap-2" aria-hidden="true">
                <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
              </div>
            </div>

            <div>
              <label
                htmlFor="pilot-callsign"
                className="block text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-slate-400 mb-1.5"
              >
                {t.pilotCallsign}
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1 garage-chamfer-card bg-[#0a101d]/75">
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/80"
                    aria-hidden="true"
                  />
                  <input
                    id="pilot-callsign"
                    type="text"
                    maxLength={18}
                    value={callsign}
                    onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                    onBlur={() => onUpdatePilotName(callsign.trim() || 'ACE DRIVER')}
                    className="w-full bg-transparent pl-4 pr-3.5 py-2.5 text-sm font-display font-bold text-white uppercase tracking-wider focus:outline-none placeholder:text-slate-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('confirm');
                    onUpdatePilotName(callsign.trim() || 'ACE DRIVER');
                  }}
                  className="menu-cta-chamfer px-5 py-2.5 font-display text-xs font-extrabold uppercase tracking-[0.1em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)] cursor-pointer shrink-0"
                >
                  <span className="relative z-10">{t.save}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                  aria-hidden="true"
                />
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  {t.raceWins}
                </div>
                <div className="font-mono-tabular text-2xl font-extrabold text-amber-300 mt-1">
                  {saveState.wins}
                </div>
              </div>
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.5)]"
                  aria-hidden="true"
                />
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">
                  <Crosshair className="w-3.5 h-3.5 text-orange-400" />
                  {t.takedowns}
                </div>
                <div className="font-mono-tabular text-2xl font-extrabold text-orange-300 mt-1">
                  {saveState.takedowns}
                </div>
              </div>
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]"
                  aria-hidden="true"
                />
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">
                  <Award className="w-3.5 h-3.5 text-emerald-400" />
                  {t.contractsWon}
                </div>
                <div className="font-mono-tabular text-2xl font-extrabold text-emerald-400 mt-1">
                  {saveState.contractsCompleted}
                </div>
              </div>
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                  aria-hidden="true"
                />
                <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400">
                  {t.garageFleet}
                </div>
                <div className="font-mono-tabular text-2xl font-extrabold text-cyan-300 mt-1">
                  {saveState.unlockedCars.length}/{CAR_CATALOG.length}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <div className="flex justify-between text-[11px] font-mono-tabular text-slate-300 mb-1.5">
                <span className="uppercase tracking-wider">
                  {t.rankProgress} ({rank.title.toUpperCase()})
                </span>
                <span className="text-amber-300 font-bold">
                  {rank.score}/{rank.nextAt} {t.pts}
                </span>
              </div>
              <div className="h-2 garage-stat-track overflow-hidden">
                <div
                  className="h-full garage-stat-fill transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.round((rank.score / rank.nextAt) * 100))}%` }}
                />
              </div>
              <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400 mt-1.5">
                {t.sectorsUnlocked}: {saveState.unlockedPlanets.length}/{PLANETS.length}
              </div>
            </div>

            {/* Save File (.json) Export / Import */}
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-amber-300 font-bold">
                <span className="flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5" />
                  {lang === 'uk' ? 'Файл збереження (.json)' : 'Save File (.json)'}
                </span>
                <span className="text-slate-400">
                  {(saveState.defeatedBosses ?? []).length > 0
                    ? `${(saveState.defeatedBosses ?? []).length} BOSS`
                    : 'BACKUP'}
                </span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('uiClick');
                    onExportSave();
                  }}
                  className="menu-row-chamfer group py-2.5 pl-4 pr-3 bg-[#0a101d]/55 hover:bg-[#0c1d1a]/85 text-emerald-300 hover:text-white font-display text-xs font-bold uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-emerald-400/80 group-hover:bg-emerald-300 group-hover:shadow-[0_0_12px_rgba(52,211,153,0.9)] transition-all"
                    aria-hidden="true"
                  />
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{lang === 'uk' ? 'Зберегти файл' : 'Export JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('uiClick');
                    fileInputRef.current?.click();
                  }}
                  className="menu-row-chamfer group py-2.5 pl-4 pr-3 bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-cyan-300 hover:text-white font-display text-xs font-bold uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/80 group-hover:bg-cyan-300 group-hover:shadow-[0_0_12px_rgba(34,211,238,0.9)] transition-all"
                    aria-hidden="true"
                  />
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{lang === 'uk' ? 'Завантажити' : 'Import JSON'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Right: Language Switcher, Audio Mixer & Controls */}
          <section className="garage-modal-shell p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  {t.mixerTitle}
                </span>
              </div>
              <div className="flex items-center gap-2" aria-hidden="true">
                <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
              </div>
            </div>

            {/* Language Selector */}
            <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3.5 py-3.5 space-y-2.5">
              <span
                className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                aria-hidden="true"
              />
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-mono-tabular uppercase tracking-wider font-bold text-cyan-300">
                  <Globe className="w-3.5 h-3.5" />
                  {t.languageLabel}
                </span>
                <span className="text-[10px] font-mono-tabular text-slate-400">
                  {lang === 'uk' ? 'УКР' : 'ENG'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('uiClick');
                    onChangeLanguage('en');
                  }}
                  className={`py-2 px-3 font-display text-xs font-extrabold uppercase tracking-[0.1em] cursor-pointer ${
                    lang === 'en'
                      ? 'menu-cta-chamfer text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]'
                      : 'menu-row-chamfer group pl-4 bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-slate-300 hover:text-white'
                  }`}
                >
                  {lang !== 'en' && (
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-slate-400/40 group-hover:bg-cyan-400/80 transition-all"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">English (EN)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick('uiClick');
                    onChangeLanguage('uk');
                  }}
                  className={`py-2 px-3 font-display text-xs font-extrabold uppercase tracking-[0.1em] cursor-pointer ${
                    lang === 'uk'
                      ? 'menu-cta-chamfer text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]'
                      : 'menu-row-chamfer group pl-4 bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-slate-300 hover:text-white'
                  }`}
                >
                  {lang !== 'uk' && (
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-slate-400/40 group-hover:bg-amber-400/80 transition-all"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">Українська (UK)</span>
                </button>
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-400">{t.languageHint}</div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-mono-tabular mb-1.5">
                  <span className="text-slate-300 uppercase tracking-wider">{t.musicVolume}</span>
                  <span className="text-amber-300 font-bold">{musicVol}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={musicVol}
                  onChange={(e) => handleMusicChange(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono-tabular mb-1.5">
                  <span className="text-slate-300 uppercase tracking-wider">{t.sfxVolume}</span>
                  <span className="text-cyan-300 font-bold">{sfxVol}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sfxVol}
                  onChange={(e) => handleSfxChange(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono-tabular mb-1.5">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-emerald-400" />
                    {lang === 'uk' ? 'Коментатор і радіо' : 'Commentator & Radio'}
                  </span>
                  <span className="text-emerald-300 font-bold">{voiceVol}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={voiceVol}
                  onChange={(e) => handleVoiceChange(Number(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onCycleMusic}
                  className="flex-1 min-w-0 menu-row-chamfer group flex items-center justify-between gap-2 py-2.5 pl-4 pr-3 bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-xs font-display font-bold text-slate-100 hover:text-white cursor-pointer"
                >
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/80 group-hover:bg-amber-300 group-hover:shadow-[0_0_12px_rgba(245,158,11,0.9)] transition-all"
                    aria-hidden="true"
                  />
                  <span className="flex items-center gap-2 min-w-0">
                    <Music className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="truncate">{soundEngine.getTrackName(musicTrackIdx)}</span>
                  </span>
                  {musicTrackIdx >= 0 && (
                    <span className="text-[10px] font-mono-tabular text-amber-300 shrink-0">
                      {musicTrackIdx + 1}/{RACE_MUSIC_TRACKS.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  className="menu-row-chamfer group pl-4 pr-4 py-2.5 bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-xs font-display font-bold uppercase tracking-[0.1em] text-slate-100 hover:text-white flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span
                    className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                      muted
                        ? 'bg-rose-400/85 group-hover:bg-rose-300 group-hover:shadow-[0_0_12px_rgba(251,113,133,0.9)]'
                        : 'bg-cyan-400/80 group-hover:bg-cyan-300 group-hover:shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                    }`}
                    aria-hidden="true"
                  />
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-cyan-400" />
                  )}
                  <span>{muted ? t.unmute : t.mute}</span>
                </button>
              </div>

              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/75"
                  aria-hidden="true"
                />
                <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-amber-300 font-bold pb-2 mb-2 border-b border-white/10">
                  <span>{lang === 'uk' ? 'Саундтрек гри' : 'Soundtrack Playlist'}</span>
                  <span className="text-slate-400">{RACE_MUSIC_TRACKS.length + 1}</span>
                </div>
                <div className="max-h-40 overflow-y-auto tactical-scroll space-y-1 pr-1">
                  <button
                    type="button"
                    onClick={() => onSelectMusic(-1)}
                    className={`w-full menu-row-chamfer group flex items-center justify-between gap-2 pl-3.5 pr-2.5 py-1.5 text-left text-xs font-mono-tabular cursor-pointer ${
                      musicTrackIdx === -1
                        ? 'bg-amber-500/18 text-amber-200 font-bold'
                        : 'bg-[#0a101d]/45 hover:bg-[#0e172a]/85 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span
                      className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                        musicTrackIdx === -1
                          ? 'bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.8)]'
                          : 'bg-white/15 group-hover:bg-amber-400/75'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{MENU_MUSIC_TRACK.name}</span>
                    <span className="text-[10px] text-amber-300/85 shrink-0">
                      {lang === 'uk' ? 'МЕНЮ' : 'MENU'}
                    </span>
                  </button>
                  {RACE_MUSIC_TRACKS.map((track, idx) => (
                    <button
                      key={track.src}
                      type="button"
                      onClick={() => onSelectMusic(idx)}
                      className={`w-full menu-row-chamfer group flex items-center justify-between gap-2 pl-3.5 pr-2.5 py-1.5 text-left text-xs font-mono-tabular cursor-pointer ${
                        musicTrackIdx === idx
                          ? 'bg-amber-500/18 text-amber-200 font-bold'
                          : 'bg-[#0a101d]/45 hover:bg-[#0e172a]/85 text-slate-300 hover:text-white'
                      }`}
                    >
                      <span
                        className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                          musicTrackIdx === idx
                            ? 'bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.8)]'
                            : 'bg-white/15 group-hover:bg-amber-400/75'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {String(idx + 1).padStart(2, '0')}. {track.name}
                      </span>
                      {idx >= 7 && idx < 14 && (
                        <span className="text-[9px] uppercase text-emerald-300 shrink-0">
                          {lang === 'uk' ? 'NEW' : 'NEW'}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10">
              <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-slate-400 mb-2.5">
                {t.bindingsTitle}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs font-mono-tabular">
                {t.bindings.map(([key, action]) => (
                  <div
                    key={key}
                    className="relative garage-chamfer-card flex items-center justify-between gap-2 pl-3.5 pr-2.5 py-1.5 bg-[#0a101d]/55"
                  >
                    <span
                      className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/60"
                      aria-hidden="true"
                    />
                    <span className="text-amber-300 font-bold shrink-0">{key}</span>
                    <span className="text-slate-300 truncate">{action}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Full-width Graphics & Performance controls (keeps 100% of 3D elements) */}
          <section className="md:col-span-2 garage-modal-shell p-5 sm:p-6 space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  {lang === 'uk' ? 'Графіка та продуктивність (FPS)' : 'Graphics & Performance (FPS)'}
                </span>
                <span className="text-[10px] font-mono-tabular text-slate-400">
                  {lang === 'uk'
                    ? 'Усі 3D моделі та мости залишаються на місці — змінюється лише якість і пам’ять'
                    : 'All 3D models & bridges stay intact — only quality & VRAM scale change'}
                </span>
              </div>
              <div className="flex items-center gap-2" aria-hidden="true">
                <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
              </div>
            </div>

            {/* Presets */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  ['low', lang === 'uk' ? 'Низька (Макс FPS)' : 'Low (Max FPS)'],
                  ['medium', lang === 'uk' ? 'Середня (Баланс)' : 'Medium (Balanced)'],
                  ['high', lang === 'uk' ? 'Висока' : 'High'],
                  ['ultra', lang === 'uk' ? 'Ультра (PBR)' : 'Ultra (PBR)'],
                ] as [GraphicsPreset, string][]
              ).map(([preset, label]) => {
                const active = graphicsSettings.preset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playUiClick('uiClick');
                      const next: GraphicsSettings =
                        preset === 'low'
                          ? { ...graphicsSettings, preset, resolutionScale: 0.75, shadows: 'off' }
                          : preset === 'medium'
                            ? { ...graphicsSettings, preset, resolutionScale: 1.0 }
                            : preset === 'high'
                              ? {
                                  ...graphicsSettings,
                                  preset,
                                  resolutionScale: GRAPHICS_PRESETS.high.resolutionScale,
                                  shadows: GRAPHICS_PRESETS.high.shadows,
                                }
                              : createPresetSettings(preset);
                      onUpdateGraphics(next);
                    }}
                    className={`py-2.5 px-3 font-display text-xs font-extrabold uppercase tracking-[0.1em] cursor-pointer ${
                      active
                        ? 'menu-cta-chamfer text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]'
                        : 'menu-row-chamfer group pl-4 bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-slate-300 hover:text-white'
                    }`}
                  >
                    {!active && (
                      <span
                        className="absolute left-0 top-1 bottom-1 w-[3px] bg-emerald-400/60 group-hover:bg-emerald-300 group-hover:shadow-[0_0_10px_rgba(52,211,153,0.9)] transition-all"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs font-mono-tabular">
              {/* Shadows */}
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3 space-y-2">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/70"
                  aria-hidden="true"
                />
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {lang === 'uk' ? 'Тіні (Shadow Map)' : 'Shadows (Shadow Map)'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['off', lang === 'uk' ? 'Вимк.' : 'Off'],
                      ['standard', '1024'],
                      ['high', '2048'],
                    ] as [ShadowQuality, string][]
                  ).map(([val, label]) => {
                    const active = graphicsSettings.shadows === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateGraphics({ ...graphicsSettings, shadows: val })}
                        className={`menu-row-chamfer group py-1.5 pl-2.5 pr-1.5 text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-amber-500/22 text-amber-200'
                            : 'bg-[#0a101d]/70 hover:bg-[#0e172a]/90 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            active
                              ? 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.75)]'
                              : 'bg-white/15 group-hover:bg-cyan-400/70'
                          }`}
                          aria-hidden="true"
                        />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Resolution scale */}
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3 space-y-2">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/70"
                  aria-hidden="true"
                />
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {lang === 'uk' ? 'Масштаб рендеру' : 'Resolution Scale'}
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[0.75, 1.0, 1.25, 1.5, 2.0].map((val) => {
                    const active = Math.abs(graphicsSettings.resolutionScale - val) < 0.05;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateGraphics({ ...graphicsSettings, resolutionScale: val })}
                        className={`menu-row-chamfer group py-1.5 pl-1.5 pr-1 text-[10px] font-bold cursor-pointer ${
                          active
                            ? 'bg-amber-500/22 text-amber-200'
                            : 'bg-[#0a101d]/70 hover:bg-[#0e172a]/90 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[2px] transition-all ${
                            active
                              ? 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.75)]'
                              : 'bg-white/15 group-hover:bg-cyan-400/70'
                          }`}
                          aria-hidden="true"
                        />
                        {val}x
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* GLB Texture size */}
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3 space-y-2">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/70"
                  aria-hidden="true"
                />
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {lang === 'uk' ? 'Текстури 3D GLB (VRAM)' : '3D GLB Textures (VRAM)'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([512, 1024, 2048] as const).map((val) => {
                    const active = graphicsSettings.maxGlbTextureSize === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateGraphics({ ...graphicsSettings, maxGlbTextureSize: val })}
                        className={`menu-row-chamfer group py-1.5 pl-2.5 pr-1.5 text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-amber-500/22 text-amber-200'
                            : 'bg-[#0a101d]/70 hover:bg-[#0e172a]/90 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            active
                              ? 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.75)]'
                              : 'bg-white/15 group-hover:bg-amber-400/70'
                          }`}
                          aria-hidden="true"
                        />
                        {val}px
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Overpass Bridges */}
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3 space-y-2">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400/70"
                  aria-hidden="true"
                />
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {lang === 'uk' ? 'Деталізація мостів' : 'Overpass Bridges'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['lightweight', lang === 'uk' ? 'Легкі' : 'Light'],
                      ['shaded_glb', 'Shaded'],
                      ['pbr_glb', 'PBR'],
                    ] as [OverpassDetailMode, string][]
                  ).map(([val, label]) => {
                    const active = graphicsSettings.overpassMode === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateGraphics({ ...graphicsSettings, overpassMode: val })}
                        className={`menu-row-chamfer group py-1.5 pl-2.5 pr-1.5 text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-amber-500/22 text-amber-200'
                            : 'bg-[#0a101d]/70 hover:bg-[#0e172a]/90 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            active
                              ? 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.75)]'
                              : 'bg-white/15 group-hover:bg-amber-400/70'
                          }`}
                          aria-hidden="true"
                        />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Menu 3D Hero */}
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3 space-y-2">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/70"
                  aria-hidden="true"
                />
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {lang === 'uk' ? 'Фон меню (3D авто)' : 'Menu 3D Hero Car'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['lite', lang === 'uk' ? 'Легкий' : 'Lite'],
                      ['full', lang === 'uk' ? 'Повний' : 'Full'],
                    ] as const
                  ).map(([val, label]) => {
                    const active = graphicsSettings.menuBackdrop === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateGraphics({ ...graphicsSettings, menuBackdrop: val })}
                        className={`menu-row-chamfer group py-1.5 pl-3 pr-2 text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-amber-500/22 text-amber-200'
                            : 'bg-[#0a101d]/70 hover:bg-[#0e172a]/90 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            active
                              ? 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.75)]'
                              : 'bg-white/15 group-hover:bg-cyan-400/70'
                          }`}
                          aria-hidden="true"
                        />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Startup Intro */}
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-3 py-3 space-y-2">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/70"
                  aria-hidden="true"
                />
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {lang === 'uk' ? 'Інтро при запуску' : 'Startup Intro'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      [false, lang === 'uk' ? 'Вимк.' : 'Off'],
                      [true, lang === 'uk' ? 'Увімк.' : 'On'],
                    ] as const
                  ).map(([val, label]) => {
                    const active = graphicsSettings.introEnabled === val;
                    return (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() => onUpdateGraphics({ ...graphicsSettings, introEnabled: val })}
                        className={`menu-row-chamfer group py-1.5 pl-3 pr-2 text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-amber-500/22 text-amber-200'
                            : 'bg-[#0a101d]/70 hover:bg-[#0e172a]/90 text-slate-300 hover:text-white'
                        }`}
                      >
                        <span
                          className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                            active
                              ? 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.75)]'
                              : 'bg-white/15 group-hover:bg-cyan-400/70'
                          }`}
                          aria-hidden="true"
                        />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Camera Sensitivity */}
              <div className="relative garage-chamfer-card bg-[#0a101d]/55 pl-4 pr-4 py-3 space-y-2 sm:col-span-2 lg:col-span-3">
                <span
                  className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/70"
                  aria-hidden="true"
                />
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400">
                  <span>{lang === 'uk' ? 'Чутливість камери' : 'Camera Sensitivity'}</span>
                  <span className="text-cyan-300 font-bold">
                    {graphicsSettings.cameraSensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={graphicsSettings.cameraSensitivity}
                  onChange={(e) =>
                    onUpdateGraphics({
                      ...graphicsSettings,
                      cameraSensitivity: Number(e.target.value),
                    })
                  }
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </section>

          {/* Full-width Gamepad / Controller & Failsafe */}
          <section className="md:col-span-2 garage-modal-shell p-5 sm:p-6 space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-300 flex items-center gap-1.5">
                  <Gamepad2 className="w-4 h-4" />
                  {lang === 'uk'
                    ? 'Геймпад (Xbox / PlayStation) та захист від застрягання'
                    : 'Gamepad (Xbox / PlayStation) & Recovery Failsafe'}
                </span>
                <span
                  className={`relative garage-chamfer-card text-[10px] font-mono-tabular font-bold uppercase pl-3.5 pr-3 py-1 ${
                    gamepadInfo.connected
                      ? 'bg-emerald-500/18 text-emerald-300'
                      : 'bg-[#0a101d]/65 text-slate-400'
                  }`}
                >
                  <span
                    className={`absolute left-0 top-1 bottom-1 w-[3px] ${
                      gamepadInfo.connected ? 'bg-emerald-400' : 'bg-slate-400/40'
                    }`}
                    aria-hidden="true"
                  />
                  {gamepadInfo.connected
                    ? `${lang === 'uk' ? 'ПІДКЛЮЧЕНО' : 'CONNECTED'}: ${gamepadInfo.label}`
                    : lang === 'uk'
                      ? 'НАТИСНИ КНОПКУ НА ГЕЙМПАДІ'
                      : 'PRESS ANY BUTTON ON CONTROLLER'}
                </span>
              </div>
              <div className="flex items-center gap-2" aria-hidden="true">
                <div className="h-[2px] flex-1 bg-gradient-to-r from-amber-400/85 via-amber-400/35 to-transparent" />
                <div className="w-14 h-[5px] menu-stripe-accent opacity-80" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick('uiClick');
                  onUpdateGraphics({
                    ...graphicsSettings,
                    gamepadVibration: !graphicsSettings.gamepadVibration,
                  });
                }}
                className={`py-2 px-4 font-display text-xs font-extrabold uppercase tracking-[0.1em] flex items-center gap-1.5 cursor-pointer ${
                  graphicsSettings.gamepadVibration
                    ? 'menu-cta-chamfer text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]'
                    : 'menu-row-chamfer group pl-4 bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-slate-300 hover:text-white'
                }`}
              >
                {!graphicsSettings.gamepadVibration && (
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-emerald-400/60 group-hover:bg-emerald-300 transition-all"
                    aria-hidden="true"
                  />
                )}
                <Vibrate className="relative z-10 w-3.5 h-3.5" />
                <span className="relative z-10">
                  {lang === 'uk'
                    ? `Вібрація: ${graphicsSettings.gamepadVibration ? 'УВІМК.' : 'ВИМК.'}`
                    : `Vibration: ${graphicsSettings.gamepadVibration ? 'ON' : 'OFF'}`}
                </span>
              </button>

              <button
                type="button"
                disabled={!gamepadInfo.connected}
                onClick={() => rumbleGamepad(0.85, 0.65, 260, true)}
                className={`py-2 pl-4 pr-4 font-display text-xs font-bold uppercase tracking-[0.1em] ${
                  gamepadInfo.connected
                    ? 'menu-row-chamfer group bg-[#0a101d]/55 hover:bg-[#0e172a]/85 text-amber-300 hover:text-white cursor-pointer'
                    : 'relative garage-chamfer-card bg-[#0a101d]/40 text-slate-500 cursor-not-allowed'
                }`}
              >
                <span
                  className={`absolute left-0 top-1 bottom-1 w-[3px] transition-all ${
                    gamepadInfo.connected
                      ? 'bg-amber-400/80 group-hover:bg-amber-300 group-hover:shadow-[0_0_10px_rgba(245,158,11,0.9)]'
                      : 'bg-slate-600/40'
                  }`}
                  aria-hidden="true"
                />
                {lang === 'uk' ? 'Тест вібрації' : 'Test Vibration'}
              </button>

              <span className="text-[11px] font-mono-tabular text-slate-400">
                {lang === 'uk'
                  ? 'Автоповернення на трасу за 1.5с при застряганні / вильоті / перекиданні · Ручне: Backspace або D-Pad ←'
                  : 'Auto-recovery after 1.5s if stuck / off-track / flipped · Manual: Backspace or D-Pad ←'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 text-xs font-mono-tabular">
              {(
                lang === 'uk'
                  ? [
                      ['RT / LT', 'Газ / Гальмо'],
                      ['L-Stick', 'Кермо (аналог)'],
                      ['A / Cross / RB', 'Нітро'],
                      ['B / Circle / LB', 'Дрифт'],
                      ['X / Square', 'Зброя / Підрив (E)'],
                      ['Y / Triangle', 'Міна / Пастка'],
                      ['D-Pad ↑ / ↓', 'Стрибок / EMP'],
                      ['D-Pad → / ←', 'Гелікоптер / Ресет'],
                    ]
                  : [
                      ['RT / LT', 'Throttle / Brake'],
                      ['L-Stick', 'Analog Steer'],
                      ['A / Cross / RB', 'Nitro Boost'],
                      ['B / Circle / LB', 'Drift'],
                      ['X / Square', 'Fire / Detonate (E)'],
                      ['Y / Triangle', 'Rear Trap'],
                      ['D-Pad ↑ / ↓', 'Jump Jet / EMP'],
                      ['D-Pad → / ←', 'Chopper / Recover'],
                    ]
              ).map(([btn, desc]) => (
                <div
                  key={btn}
                  className="relative garage-chamfer-card flex items-center justify-between gap-2 pl-3.5 pr-2.5 py-1.5 bg-[#0a101d]/55"
                >
                  <span
                    className="absolute left-0 top-1 bottom-1 w-[3px] bg-cyan-400/60"
                    aria-hidden="true"
                  />
                  <span className="text-cyan-300 font-bold shrink-0">{btn}</span>
                  <span className="text-slate-300 truncate">{desc}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <footer className="relative z-20 text-center text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-slate-400/80 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] bg-[#060a12]/55 border-t border-white/10">
        {t.autoSaveFooter}
      </footer>
    </div>
  );
};
