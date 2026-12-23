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
    <div className="fixed inset-0 z-40 flex flex-col justify-between safe-inset-hud md:p-6 bg-slate-950/85 backdrop-blur-md tactical-scanlines animate-layer-in">
      <header className="flex items-center justify-between gap-3 cyber-topbar bg-slate-950/92 border-b-2 border-cyan-400 px-3 sm:px-5 py-2.5 sm:py-3 shadow-2xl shrink-0">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playUiClick();
              onBack();
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-amber-500 text-amber-400 hover:text-slate-950 border border-amber-500/70 font-display font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer cyber-btn-slant"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{t.back}</span>
          </button>
          <div>
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-cyan-300">
              {t.subtitle}
            </div>
            <h1 className="font-display text-lg md:text-2xl font-bold uppercase text-white">
              {t.heading}
            </h1>
          </div>
        </div>
      </header>

      <div className="flex-1 min-h-0 py-3 overflow-y-auto tactical-scroll">
        <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left: Pilot Identity & Records */}
          <section className="cyber-panel p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-amber-500/30 pb-2">
              <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                {t.identityTitle}
              </span>
              <span className="font-mono-tabular text-xs font-bold text-cyan-300">{rank.title}</span>
            </div>

            <div>
              <label
                htmlFor="pilot-callsign"
                className="block text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400 mb-1.5"
              >
                {t.pilotCallsign}
              </label>
              <div className="flex gap-2">
                <input
                  id="pilot-callsign"
                  type="text"
                  maxLength={18}
                  value={callsign}
                  onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                  onBlur={() => onUpdatePilotName(callsign.trim() || 'ACE DRIVER')}
                  className="flex-1 bg-slate-900 border border-cyan-400/40 px-3.5 py-2 text-sm font-display font-bold text-white uppercase focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
                    onUpdatePilotName(callsign.trim() || 'ACE DRIVER');
                  }}
                  className="px-4 py-2 cyber-btn-slant bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display text-xs font-extrabold uppercase cursor-pointer"
                >
                  {t.save}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 cyber-chamfer-sm bg-slate-900/80 border border-white/10">
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular text-slate-400">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  {t.raceWins}
                </div>
                <div className="font-mono-tabular text-2xl font-extrabold text-amber-300 mt-1">
                  {saveState.wins}
                </div>
              </div>
              <div className="p-3 cyber-chamfer-sm bg-slate-900/80 border border-white/10">
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular text-slate-400">
                  <Crosshair className="w-3.5 h-3.5 text-orange-400" />
                  {t.takedowns}
                </div>
                <div className="font-mono-tabular text-2xl font-extrabold text-orange-300 mt-1">
                  {saveState.takedowns}
                </div>
              </div>
              <div className="p-3 cyber-chamfer-sm bg-slate-900/80 border border-white/10">
                <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular text-slate-400">
                  <Award className="w-3.5 h-3.5 text-emerald-400" />
                  {t.contractsWon}
                </div>
                <div className="font-mono-tabular text-2xl font-extrabold text-emerald-400 mt-1">
                  {saveState.contractsCompleted}
                </div>
              </div>
              <div className="p-3 cyber-chamfer-sm bg-slate-900/80 border border-white/10">
                <div className="text-[10px] font-mono-tabular text-slate-400">{t.garageFleet}</div>
                <div className="font-mono-tabular text-2xl font-extrabold text-cyan-300 mt-1">
                  {saveState.unlockedCars.length}/{CAR_CATALOG.length}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <div className="flex justify-between text-[11px] font-mono-tabular text-slate-400 mb-1.5">
                <span>
                  {t.rankProgress} ({rank.title.toUpperCase()})
                </span>
                <span className="text-cyan-300">
                  {rank.score}/{rank.nextAt} {t.pts}
                </span>
              </div>
              <div className="h-2 bg-slate-900 border border-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-cyan-400"
                  style={{ width: `${Math.min(100, Math.round((rank.score / rank.nextAt) * 100))}%` }}
                />
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-500 mt-1.5">
                {t.sectorsUnlocked}: {saveState.unlockedPlanets.length}/{PLANETS.length}
              </div>
            </div>

            {/* Save File (.json) Export / Import */}
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-amber-300">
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
                    soundEngine.playUiClick();
                    onExportSave();
                  }}
                  className="py-2 px-3 cyber-btn-slant bg-slate-900 hover:bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-display text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === 'uk' ? 'Зберегти файл' : 'Export JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
                    fileInputRef.current?.click();
                  }}
                  className="py-2 px-3 cyber-btn-slant bg-slate-900 hover:bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 font-display text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{lang === 'uk' ? 'Завантажити' : 'Import JSON'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Right: Language Switcher, Audio Mixer & Controls */}
          <section className="cyber-panel p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-amber-500/30 pb-2">
              <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" />
                {t.mixerTitle}
              </span>
            </div>

            {/* Language Selector */}
            <div className="p-3.5 cyber-chamfer-sm bg-slate-900/85 border border-cyan-400/35 space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-cyan-300">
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
                    soundEngine.playUiClick();
                    onChangeLanguage('en');
                  }}
                  className={`py-2 px-3 cyber-btn-slant font-display text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                    lang === 'en'
                      ? 'bg-cyan-400 text-slate-950 border-cyan-300 shadow-[0_0_16px_rgba(0,240,255,0.35)]'
                      : 'bg-slate-950 text-slate-300 border-white/15 hover:border-cyan-400/50 hover:text-white'
                  }`}
                >
                  English (EN)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
                    onChangeLanguage('uk');
                  }}
                  className={`py-2 px-3 cyber-btn-slant font-display text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                    lang === 'uk'
                      ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-[0_0_16px_rgba(255,157,0,0.35)]'
                      : 'bg-slate-950 text-slate-300 border-white/15 hover:border-amber-400/50 hover:text-white'
                  }`}
                >
                  Українська (UK)
                </button>
              </div>
              <div className="text-[10px] font-mono-tabular text-slate-400">{t.languageHint}</div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-mono-tabular mb-1.5">
                  <span className="text-slate-300">{t.musicVolume}</span>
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
                  <span className="text-slate-300">{t.sfxVolume}</span>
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

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onCycleMusic}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 cyber-btn-slant bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-xs font-display font-bold text-white cursor-pointer"
                >
                  <Music className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="truncate">{soundEngine.getTrackName(musicTrackIdx)}</span>
                  {musicTrackIdx >= 0 && (
                    <span className="text-[10px] font-mono-tabular text-amber-300 shrink-0">
                      {musicTrackIdx + 1}/{RACE_MUSIC_TRACKS.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  className="px-4 py-2.5 cyber-btn-slant bg-slate-900 hover:bg-slate-800 border border-cyan-400/40 text-xs font-display font-bold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-cyan-400" />
                  )}
                  <span>{muted ? t.unmute : t.mute}</span>
                </button>
              </div>

              <div className="border border-white/10 bg-slate-950/75 cyber-chamfer-sm p-2">
                <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase tracking-[0.14em] text-amber-300 px-1 pb-1.5 border-b border-white/10 mb-1.5">
                  <span>{lang === 'uk' ? 'Саундтрек гри' : 'Soundtrack Playlist'}</span>
                  <span className="text-slate-400">{RACE_MUSIC_TRACKS.length + 1}</span>
                </div>
                <div className="max-h-40 overflow-y-auto tactical-scroll space-y-1 pr-1">
                  <button
                    type="button"
                    onClick={() => onSelectMusic(-1)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 text-left text-xs font-mono-tabular border transition-colors cursor-pointer ${
                      musicTrackIdx === -1
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                        : 'bg-slate-900/60 border-transparent hover:border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    <span className="truncate">{MENU_MUSIC_TRACK.name}</span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {lang === 'uk' ? 'МЕНЮ' : 'MENU'}
                    </span>
                  </button>
                  {RACE_MUSIC_TRACKS.map((track, idx) => (
                    <button
                      key={track.src}
                      type="button"
                      onClick={() => onSelectMusic(idx)}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 text-left text-xs font-mono-tabular border transition-colors cursor-pointer ${
                        musicTrackIdx === idx
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                          : 'bg-slate-900/60 border-transparent hover:border-white/15 text-slate-300 hover:text-white'
                      }`}
                    >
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
              <div className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-slate-400 mb-2.5">
                {t.bindingsTitle}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular">
                {t.bindings.map(([key, action]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-900/80 border border-white/8"
                  >
                    <span className="text-amber-300 font-bold shrink-0">{key}</span>
                    <span className="text-slate-300 truncate">{action}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Full-width Graphics & Performance controls (keeps 100% of 3D elements) */}
          <section className="md:col-span-2 cyber-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-400/30 pb-2">
              <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-300 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" />
                {lang === 'uk' ? 'Графіка та продуктивність (FPS)' : 'Graphics & Performance (FPS)'}
              </span>
              <span className="text-[10px] font-mono-tabular text-slate-400">
                {lang === 'uk'
                  ? 'Усі 3D моделі та мости залишаються на місці — змінюється лише якість і пам’ять'
                  : 'All 3D models & bridges stay intact — only quality & VRAM scale change'}
              </span>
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
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playUiClick();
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
                  className={`py-2 px-3 cyber-btn-slant font-display text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                    graphicsSettings.preset === preset
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.35)]'
                      : 'bg-slate-950 text-slate-300 border-white/15 hover:border-emerald-400/50 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs font-mono-tabular">
              {/* Shadows */}
              <div className="p-3 bg-slate-900/75 border border-white/10 space-y-2">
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
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateGraphics({ ...graphicsSettings, shadows: val })}
                      className={`py-1.5 border text-[11px] font-bold cursor-pointer transition-colors ${
                        graphicsSettings.shadows === val
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 text-slate-300 border-white/10 hover:border-cyan-400/40'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Resolution scale */}
              <div className="p-3 bg-slate-900/75 border border-white/10 space-y-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {lang === 'uk' ? 'Масштаб рендеру' : 'Resolution Scale'}
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[0.75, 1.0, 1.25, 1.5, 2.0].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateGraphics({ ...graphicsSettings, resolutionScale: val })}
                      className={`py-1.5 border text-[10px] font-bold cursor-pointer transition-colors ${
                        Math.abs(graphicsSettings.resolutionScale - val) < 0.05
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 text-slate-300 border-white/10 hover:border-cyan-400/40'
                      }`}
                    >
                      {val}x
                    </button>
                  ))}
                </div>
              </div>

              {/* GLB Texture size */}
              <div className="p-3 bg-slate-900/75 border border-white/10 space-y-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {lang === 'uk' ? 'Текстури 3D GLB (VRAM)' : '3D GLB Textures (VRAM)'}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([512, 1024, 2048] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateGraphics({ ...graphicsSettings, maxGlbTextureSize: val })}
                      className={`py-1.5 border text-[11px] font-bold cursor-pointer transition-colors ${
                        graphicsSettings.maxGlbTextureSize === val
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-950 text-slate-300 border-white/10 hover:border-amber-400/40'
                      }`}
                    >
                      {val}px
                    </button>
                  ))}
                </div>
              </div>

              {/* Overpass Bridges */}
              <div className="p-3 bg-slate-900/75 border border-white/10 space-y-2">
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
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateGraphics({ ...graphicsSettings, overpassMode: val })}
                      className={`py-1.5 border text-[11px] font-bold cursor-pointer transition-colors ${
                        graphicsSettings.overpassMode === val
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-950 text-slate-300 border-white/10 hover:border-amber-400/40'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Menu 3D Hero */}
              <div className="p-3 bg-slate-900/75 border border-white/10 space-y-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {lang === 'uk' ? 'Фон меню (3D авто)' : 'Menu 3D Hero Car'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['lite', lang === 'uk' ? 'Легкий' : 'Lite'],
                      ['full', lang === 'uk' ? 'Повний' : 'Full'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateGraphics({ ...graphicsSettings, menuBackdrop: val })}
                      className={`py-1.5 border text-[11px] font-bold cursor-pointer transition-colors ${
                        graphicsSettings.menuBackdrop === val
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 text-slate-300 border-white/10 hover:border-cyan-400/40'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Startup Intro */}
              <div className="p-3 bg-slate-900/75 border border-white/10 space-y-2">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {lang === 'uk' ? 'Інтро при запуску' : 'Startup Intro'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      [false, lang === 'uk' ? 'Вимк.' : 'Off'],
                      [true, lang === 'uk' ? 'Увімк.' : 'On'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={String(val)}
                      type="button"
                      onClick={() => onUpdateGraphics({ ...graphicsSettings, introEnabled: val })}
                      className={`py-1.5 border text-[11px] font-bold cursor-pointer transition-colors ${
                        graphicsSettings.introEnabled === val
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 text-slate-300 border-white/10 hover:border-cyan-400/40'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {/* Camera Sensitivity */}
              <div className="p-3 bg-slate-900/75 border border-white/10 space-y-2 sm:col-span-2 lg:col-span-3">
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
          <section className="md:col-span-2 cyber-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-400/30 pb-2">
              <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-300 flex items-center gap-1.5">
                <Gamepad2 className="w-4 h-4" />
                {lang === 'uk'
                  ? 'Геймпад (Xbox / PlayStation) та захист від застрягання'
                  : 'Gamepad (Xbox / PlayStation) & Recovery Failsafe'}
              </span>
              <span
                className={`text-[10px] font-mono-tabular font-bold uppercase px-2 py-0.5 border ${
                  gamepadInfo.connected
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                    : 'bg-slate-900 text-slate-400 border-white/15'
                }`}
              >
                {gamepadInfo.connected
                  ? `${lang === 'uk' ? 'ПІДКЛЮЧЕНО' : 'CONNECTED'}: ${gamepadInfo.label}`
                  : lang === 'uk'
                    ? 'НАТИСНИ КНОПКУ НА ГЕЙМПАДІ'
                    : 'PRESS ANY BUTTON ON CONTROLLER'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playUiClick();
                  onUpdateGraphics({
                    ...graphicsSettings,
                    gamepadVibration: !graphicsSettings.gamepadVibration,
                  });
                }}
                className={`py-2 px-4 cyber-btn-slant font-display text-xs font-bold uppercase tracking-wider border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  graphicsSettings.gamepadVibration
                    ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                    : 'bg-slate-950 text-slate-300 border-white/15 hover:border-emerald-400/40'
                }`}
              >
                <Vibrate className="w-3.5 h-3.5" />
                <span>
                  {lang === 'uk'
                    ? `Вібрація: ${graphicsSettings.gamepadVibration ? 'УВІМК.' : 'ВИМК.'}`
                    : `Vibration: ${graphicsSettings.gamepadVibration ? 'ON' : 'OFF'}`}
                </span>
              </button>

              <button
                type="button"
                disabled={!gamepadInfo.connected}
                onClick={() => rumbleGamepad(0.85, 0.65, 260, true)}
                className={`py-2 px-4 cyber-btn-slant font-display text-xs font-bold uppercase tracking-wider border transition-colors ${
                  gamepadInfo.connected
                    ? 'bg-slate-900 hover:bg-amber-500/20 border-amber-400/60 text-amber-300 cursor-pointer'
                    : 'bg-slate-950/60 border-white/10 text-slate-500 cursor-not-allowed'
                }`}
              >
                {lang === 'uk' ? 'Тест вібрації' : 'Test Vibration'}
              </button>

              <span className="text-[11px] font-mono-tabular text-slate-400">
                {lang === 'uk'
                  ? 'Автоповернення на трасу за 1.5с при застряганні / вильоті / перекиданні · Ручне: Backspace або D-Pad ←'
                  : 'Auto-recovery after 1.5s if stuck / off-track / flipped · Manual: Backspace or D-Pad ←'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-xs font-mono-tabular">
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
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-900/80 border border-white/10"
                >
                  <span className="text-cyan-300 font-bold shrink-0">{btn}</span>
                  <span className="text-slate-300 truncate">{desc}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <footer className="text-center text-[11px] font-mono-tabular text-slate-500">
        {t.autoSaveFooter}
      </footer>
    </div>
  );
};
