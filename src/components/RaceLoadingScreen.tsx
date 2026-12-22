import React, { useEffect, useMemo, useState } from 'react';
import { Crosshair } from 'lucide-react';
import { getPlanetInfo } from '../game/i18n';
import { Language, PlanetId } from '../game/types';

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

const GAMEPLAY_TIPS: GameplayTip[] = [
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

const LOAD_DURATION_MS = 12600;

interface RaceLoadingScreenProps {
  planetId: PlanetId;
  imageIdx: number;
  tipStartIdx: number;
  language: Language;
  onComplete: () => void;
}

export const RaceLoadingScreen: React.FC<RaceLoadingScreenProps> = ({
  planetId,
  imageIdx = 0,
  tipStartIdx = 0,
  language,
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);
  const [tipOffset, setTipOffset] = useState(0);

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

  useEffect(() => {
    let rafId = 0;
    let finished = false;
    const start = performance.now();

    const tick = (now: number) => {
      if (finished) return;
      const pct = Math.min(1, (now - start) / LOAD_DURATION_MS);
      setProgress(pct);
      setTipOffset(Math.min(2, Math.floor(pct * 3)));
      if (pct >= 1) {
        finished = true;
        onComplete();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      finished = true;
      cancelAnimationFrame(rafId);
    };
  }, [onComplete]);

  const pctInt = Math.round(progress * 100);
  const zoomScale = 1.0 + progress * 0.055;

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
      <div className="relative z-10 w-full bg-black border-b border-amber-500/40 px-5 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-6 w-1 bg-amber-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] sm:text-[11px] font-mono-tabular uppercase tracking-[0.22em] text-cyan-300 font-bold">
              {uk ? 'СЕКТОР ПІДГОТОВКИ' : 'DEPLOYMENT SECTOR'}
            </div>
            <div className="font-display text-lg sm:text-2xl font-bold uppercase tracking-wide text-white truncate leading-tight">
              {planet.name}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="px-3 py-1.5 text-[11px] font-mono-tabular font-bold uppercase tracking-widest text-slate-300 hover:text-white border border-white/20 hover:border-amber-400/70 bg-slate-950/70 transition-colors cursor-pointer shrink-0"
        >
          {uk ? 'ПРОПУСТИТИ' : 'SKIP'}
        </button>
      </div>

      {/* Bottom cinematic letterbox bar with hazard-stripes progress bar & rotating gameplay tips */}
      <div className="relative z-10 w-full bg-black border-t border-amber-500/40 px-5 sm:px-8 pt-4 pb-5 sm:pt-5 sm:pb-6 flex flex-col gap-3 shrink-0">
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

          {/* Loading label + hazard-stripes diagonal progress bar */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] sm:text-xs font-mono-tabular font-bold uppercase tracking-[0.22em]">
              <span className="text-amber-300">
                {uk ? 'ЗАВАНТАЖЕННЯ' : 'LOADING'}...
              </span>
              <span className="text-cyan-300">{pctInt}%</span>
            </div>

            <div className="w-full h-3.5 sm:h-4 bg-slate-900 border border-amber-500/45 overflow-hidden relative">
              <div
                className="h-full hazard-stripes transition-[width] duration-75 ease-linear"
                style={{ width: `${pctInt}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
