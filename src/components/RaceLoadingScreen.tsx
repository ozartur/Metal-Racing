import React, { useEffect, useMemo, useState } from 'react';
import { Crosshair } from 'lucide-react';
import type { RaceLoadProgress } from '../game/engine';
import { getPlanetInfo } from '../game/i18n';
import { Language, PlanetId } from '../game/types';
import { PoliceStrobeOverlay } from './PoliceStrobeOverlay';

export const LOADING_SPLASH_IMAGES = [
  '/assets/aistudio/1_98fcbf88.jpg',
  '/assets/aistudio/2_c1544ce9.jpg',
  '/assets/aistudio/3_70debf34.jpg',
  '/assets/aistudio/4_e4da84b4.jpg',
  '/assets/aistudio/5_52bdc129.jpg',
  '/assets/aistudio/6_6e68cd22.jpg',
  '/assets/aistudio/7_acb531d6.jpg',
] as const;

interface GameplayTip {
  uk: string;
  en: string;
}

export const GAMEPLAY_TIPS: GameplayTip[] = [
  {
    uk: 'Уникай ворожого та поліцейського вертольота — різко маневруй вліво/вправо або тисни нітро (SHIFT), коли він наводить лазер.',
    en: 'Evade hostile and police helicopters by weaving sharply left/right or hitting Nitro (SHIFT) when the laser locks on.',
  },
  {
    uk: 'Тримай SPACE у поворотах, щоб дрифтувати без втрати швидкості й точніше виходити на пряму.',
    en: 'Hold SPACE through corners to drift smoothly and hold higher exit speed onto straights.',
  },
  {
    uk: 'Коли зарядиться шкала підтримки, натискай R — викличеш союзний ударний вертоліт на суперника попереду.',
    en: 'When strike energy fills up, press R to call an allied gunship strike on the rival ahead.',
  },
  {
    uk: 'Стріляй передньою зброєю (E) і скидай задні міни чи пастки (Q), щоб вибивати опонентів із траси й заробляти бонуси K.O.',
    en: 'Fire front weapons (E) and drop rear mines or traps (Q) to smash rivals off-line and score K.O. bonuses.',
  },
  {
    uk: 'Використовуй стрибкові двигуни (C), щоб перелітати пастки, блокпости, шипи та секції мостів, що обвалюються.',
    en: 'Trigger Jump-Jets (C) to leap cleanly over traps, police roadblocks, spike strips, and collapsing bridge decks.',
  },
  {
    uk: 'Шукай ворота зміни маршруту — підривай їх поруч, щоб відкрити коротший шлях і навіть збити вертоліт поблизу.',
    en: 'Watch for Route-Changer gates — detonate them to open deadly shortcuts and even take down a nearby chopper.',
  },
  {
    uk: 'Перемагай боса планети, щоб безкоштовно отримати його унікальний болід у свій гараж.',
    en: 'Defeat each planet boss to unlock and claim their exclusive boss vehicle in your garage.',
  },
  {
    uk: 'Збирай на трасі контейнери з ремонтом, боєприпасами, нітро та готівкою — прокачуй броню, двигун і зброю в гаражі.',
    en: 'Grab repair, ammo, nitro, and cash crates on track — invest winnings in armor, engine, and weapon upgrades.',
  },
  {
    uk: 'Перемикай режим камери між видом із капота, близьким переслідуванням (Close-Chase) та широким оглядом траси.',
    en: 'Switch camera modes anytime between Hood, Close-Chase, and wide overhead track view.',
  },
  {
    uk: 'Під час погоні поліція ставить блокпости та перехоплювачі — тисни газ і тримай внутрішній радіус або стрибай через загородження.',
    en: 'During police pursuits, cruisers set roadblocks and interceptors flank you — hold the inside line or jump the barrier.',
  },
];

interface RaceLoadingScreenProps {
  planetId: PlanetId;
  imageIdx: number;
  tipStartIdx: number;
  language: Language;
  onPrepare: (
    planetId: PlanetId,
    onProgress: (info: RaceLoadProgress) => void,
  ) => Promise<void>;
  onComplete: () => void;
}

export const RaceLoadingScreen: React.FC<RaceLoadingScreenProps> = ({
  planetId,
  imageIdx = 0,
  tipStartIdx = 0,
  language,
  onPrepare,
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);
  const [tipOffset, setTipOffset] = useState(0);
  const [loadInfo, setLoadInfo] = useState<RaceLoadProgress>({
    phase: 'models',
    progress: 0,
    loaded: 0,
    total: 1,
    currentItem: '',
  });

  const planet = useMemo(() => getPlanetInfo(planetId, language), [planetId, language]);
  const safeImgIdx = Number.isFinite(imageIdx)
    ? ((Math.trunc(imageIdx) % LOADING_SPLASH_IMAGES.length) + LOADING_SPLASH_IMAGES.length) %
      LOADING_SPLASH_IMAGES.length
    : 0;
  const safeTipBase = Number.isFinite(tipStartIdx) ? Math.trunc(tipStartIdx) : 0;
  const safeTipIdx =
    (((safeTipBase + tipOffset) % GAMEPLAY_TIPS.length) + GAMEPLAY_TIPS.length) %
    GAMEPLAY_TIPS.length;
  const artwork = LOADING_SPLASH_IMAGES[safeImgIdx] ?? LOADING_SPLASH_IMAGES[0];
  const tip = GAMEPLAY_TIPS[safeTipIdx] ?? GAMEPLAY_TIPS[0];
  const uk = language === 'uk';

  // Rotate tips steadily while real assets are downloading & compiling
  useEffect(() => {
    const tipTimer = window.setInterval(() => {
      setTipOffset((prev) => prev + 1);
    }, 4200);
    return () => window.clearInterval(tipTimer);
  }, []);

  // Real blocking preloader: cannot be skipped until all assets + shaders finish
  useEffect(() => {
    let cancelled = false;
    let maxPct = 0;

    const handleProgress = (info: RaceLoadProgress) => {
      if (cancelled) return;
      maxPct = Math.max(maxPct, Math.min(1, info.progress));
      setProgress(maxPct);
      setLoadInfo(info);
    };

    Promise.resolve()
      .then(() => onPrepare(planetId, handleProgress))
      .catch((err) => {
        console.warn('[Metal Racing] Preload encountered error:', err);
      })
      .finally(() => {
        if (cancelled) return;
        maxPct = 1;
        setProgress(1);
        setLoadInfo((prev) => ({
          ...prev,
          phase: 'ready',
          progress: 1,
          loaded: Math.max(1, prev.total),
          total: Math.max(1, prev.total),
        }));
        window.setTimeout(() => {
          if (!cancelled) onComplete();
        }, 220);
      });

    return () => {
      cancelled = true;
    };
  }, [planetId, onPrepare, onComplete]);

  const pctInt = Math.round(progress * 100);
  const zoomScale = 1.0 + progress * 0.055;
  const phaseLabel = (() => {
    if (loadInfo.phase === 'ready') return uk ? 'ГОТОВО ДО СТАРТУ' : 'READY TO LAUNCH';
    if (loadInfo.phase === 'clearing') return uk ? "ОЧИЩЕННЯ ПАМ'ЯТІ" : 'CLEARING MEMORY';
    if (loadInfo.phase === 'shaders') return uk ? 'КОМПІЛЯЦІЯ ШЕЙДЕРІВ GPU' : 'COMPILING GPU SHADERS';
    if (loadInfo.phase === 'environment') return uk ? 'ЗАВАНТАЖЕННЯ HDRI-СЕРЕДОВИЩА' : 'LOADING HDRI ENVIRONMENT';
    if (loadInfo.phase === 'textures') return uk ? 'ЗАВАНТАЖЕННЯ 2K-ТЕКСТУР' : 'LOADING 2K TEXTURES';
    return uk ? 'ЗАВАНТАЖЕННЯ 3D-МОДЕЛЕЙ ТА АСЕТІВ' : 'LOADING 3D MODELS & ASSETS';
  })();

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex flex-col justify-between overflow-hidden select-none"
      role="status"
      aria-live="polite"
    >
      {/* Full-screen background splash artwork */}
      <img
        src={artwork}
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-cover transition-transform duration-100 ease-linear"
        style={{ transform: `scale(${zoomScale})` }}
      />
      {/* Subtle dark vignette for crisp letterbox blending */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/65 pointer-events-none" />

      {/* Top cinematic letterbox bar */}
      <div className="relative z-10 w-full bg-[#060a12]/90 backdrop-blur-sm border-b border-white/10 px-5 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-6 w-[3px] bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)] shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-[0.22em] text-slate-400 font-bold">
              {uk ? 'СЕКТОР ПІДГОТОВКИ' : 'DEPLOYMENT SECTOR'}
            </div>
            <div className="font-display text-lg sm:text-2xl font-bold uppercase tracking-[0.06em] text-white truncate leading-tight">
              {planet.name}
            </div>
          </div>
        </div>

        <div className="relative garage-chamfer-card text-[10px] sm:text-[11px] font-mono-tabular font-bold uppercase tracking-[0.2em] text-amber-300 bg-[#0a101d]/70 border border-white/10 pl-3.5 pr-3 py-1.5 shrink-0">
          <span className="absolute left-0 top-1 bottom-1 w-[3px] bg-amber-400" aria-hidden="true" />
          {uk ? 'ЗАВАНТАЖЕННЯ В ПАМ\'ЯТЬ' : 'PRELOADING TO RAM'}
        </div>
      </div>

      {/* Bottom cinematic letterbox bar with unified progress bar & rotating gameplay tips */}
      <div className="relative z-10 w-full bg-[#060a12]/92 backdrop-blur-sm border-t border-white/10 px-5 sm:px-8 pt-4 pb-5 sm:pt-5 sm:pb-6 flex flex-col gap-3 shrink-0">
        <div className="max-w-5xl w-full mx-auto flex flex-col gap-3">
          {/* Tip row */}
          <div className="flex items-start gap-2.5 min-h-[2.75rem]">
            <Crosshair className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[10px] font-mono-tabular font-bold uppercase tracking-[0.2em] text-amber-400 mr-2">
                {uk ? 'ПІДКАЗКА:' : 'TIP:'}
              </span>
              <span className="text-sm sm:text-base text-slate-100 font-medium leading-snug">
                {uk ? tip.uk : tip.en}
              </span>
            </div>
          </div>

          {/* Real loading stage + file counter + unified amber progress bar */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3 text-[11px] sm:text-xs font-mono-tabular font-bold uppercase tracking-[0.2em]">
              <span className="text-amber-300 truncate">
                {phaseLabel}...
                {loadInfo.currentItem && loadInfo.phase !== 'ready' && (
                  <span className="text-slate-400 font-normal ml-2 lowercase tracking-normal">
                    {loadInfo.currentItem}
                  </span>
                )}
              </span>
              <span className="text-cyan-300 shrink-0">
                {loadInfo.loaded}/{Math.max(1, loadInfo.total)} · {pctInt}%
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="garage-stat-track flex-1 h-2.5 sm:h-3">
                <div
                  className="garage-stat-fill bg-gradient-to-r from-amber-500 via-amber-400 to-cyan-400 shadow-[0_0_12px_rgba(251,191,36,0.55)] transition-[width] duration-150 ease-out"
                  style={{ width: `${pctInt}%` }}
                />
              </div>
              <div className="w-12 h-[5px] menu-stripe-accent opacity-80 shrink-0" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
      <div className="fixed inset-0 z-20 pointer-events-none" aria-hidden="true">
        <PoliceStrobeOverlay />
      </div>
    </div>
  );
};
