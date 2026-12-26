import React from 'react';
import { FastForward } from 'lucide-react';
import { Language } from '../game/types';
import { TitleIntroSnapshot } from '../game/titleIntroTeaser';

interface TitleIntroOverlayProps {
  intro: TitleIntroSnapshot;
  language: Language;
  onSkip: () => void;
}

export const TitleIntroOverlay: React.FC<TitleIntroOverlayProps> = ({
  intro,
  language,
  onSkip,
}) => {
  if (!intro.active) return null;

  const isUk = language === 'uk';
  const isTitleCard = intro.sceneIndex === 4;
  const captionOpacity = Math.max(0, 1 - intro.blackAlpha * 1.45);

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-auto select-none overflow-hidden cursor-pointer"
      onClick={onSkip}
    >
      {/* Dip-to-black film transition layer */}
      <div
        className="absolute inset-0 z-10 bg-black pointer-events-none transition-opacity duration-75"
        style={{ opacity: intro.blackAlpha }}
      />

      {/* Center hero title flash on final reveal shot */}
      {isTitleCard && (
        <div
          className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-6"
          style={{ opacity: captionOpacity }}
        >
          <div className="text-[11px] sm:text-xs font-display tracking-[0.42em] uppercase text-cyan-300/90 mb-2">
            {isUk ? 'Міжпланетний бойовий чемпіонат' : 'Interplanetary Combat Championship'}
          </div>
          <h1 className="font-display text-5xl sm:text-7xl lg:text-8xl font-black italic tracking-tight text-white">
            METAL <span className="text-amber-400">RACING</span>
          </h1>
        </div>
      )}

      {/* Top cinema letterbox bar */}
      <div className="absolute top-0 inset-x-0 z-50 h-[9vh] min-h-[48px] max-h-[82px] bg-black flex items-center justify-end px-4 sm:px-7 pointer-events-auto">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
          }}
          onClick={(e) => {
            e.stopPropagation();
            onSkip();
          }}
          className="menu-cta-chamfer group relative z-50 py-2 pl-5 pr-3 flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="relative z-10 font-display text-xs sm:text-sm font-extrabold uppercase tracking-[0.1em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
            {isUk ? 'Пропустити' : 'Skip'}
          </span>
          <span className="relative z-10 menu-cta-badge flex items-center gap-1 px-2 py-0.5 bg-[#0b0e14]/80 border border-amber-200/40 text-amber-200 font-mono-tabular text-[10px] font-extrabold tracking-widest group-hover:bg-[#0b0e14] transition-colors">
            <span className="hidden sm:inline">SPACE</span>
            <FastForward className="w-3 h-3 text-amber-300" />
          </span>
        </button>
      </div>

      {/* Bottom cinema letterbox bar with scene caption */}
      <div className="absolute bottom-0 inset-x-0 z-50 h-[10vh] min-h-[52px] max-h-[92px] bg-black flex flex-col items-center justify-center px-6">
        {!isTitleCard && (
          <div
            className="text-center transition-opacity duration-200"
            style={{ opacity: captionOpacity }}
          >
            <div className="font-display text-sm sm:text-lg font-extrabold uppercase tracking-[0.28em] text-white">
              {intro.titleText}
            </div>
            {intro.subtitleText && (
              <div className="font-mono-tabular text-[10px] sm:text-xs uppercase tracking-[0.18em] text-slate-300/80 mt-0.5">
                {intro.subtitleText}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
