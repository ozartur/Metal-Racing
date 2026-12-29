import React, { useEffect, useState } from 'react';

/**
 * Custom Studio Logo Override:
 * Drop your own transparent PNG into `/public/assets/studio-logo.png`
 * and change this constant to `'/assets/studio-logo.png'` to replace the
 * geometric placeholder emblem while keeping the exact same fade/pulse/exit animation.
 */
export const STUDIO_LOGO_SRC: string | null = '/assets/aistudio/IMG_6586_655af0c6.PNG';
const STUDIO_LOGO_SFX_SRC = '/assets/aistudio/sfx_studio_logo_opt.ogg';

export const STUDIO_SPLASH_DURATION_MS = 4200;

interface StudioSplashScreenProps {
  onComplete: () => void;
}

export const StudioSplashScreen: React.FC<StudioSplashScreenProps> = ({ onComplete }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const audio = new Audio(STUDIO_LOGO_SFX_SRC);
    audio.volume = 0.58;
    audio.preload = 'auto';
    const sfxTimer = window.setTimeout(() => {
      void audio.play().catch(() => {
        // Autoplay may be blocked on cold boot before user interaction; fail silently.
      });
    }, 80);

    const timer = window.setTimeout(() => {
      onComplete();
    }, STUDIO_SPLASH_DURATION_MS);

    return () => {
      window.clearTimeout(sfxTimer);
      window.clearTimeout(timer);
      audio.pause();
      audio.src = '';
    };
  }, [onComplete]);

  const showCustomLogo = Boolean(STUDIO_LOGO_SRC) && !imgFailed;

  return (
    <div
      className="fixed inset-0 z-[10000] bg-black flex flex-col items-center justify-center select-none overflow-hidden"
      aria-label="Studio Splash Screen"
    >
      {/* Subtle radial ambient glow behind emblem */}
      <div
        className="pointer-events-none absolute w-[420px] h-[420px] rounded-full studio-splash-glow"
        style={{
          background:
            'radial-gradient(circle, rgba(245,158,11,0.16) 0%, rgba(245,158,11,0.05) 38%, rgba(0,0,0,0) 70%)',
        }}
        aria-hidden="true"
      />

      <div className="relative flex flex-col items-center gap-6 px-6 text-center studio-splash-sequence">
        {showCustomLogo ? (
          <img
            src={STUDIO_LOGO_SRC!}
            alt="Logo"
            className="w-[188px] h-[188px] sm:w-[229px] sm:h-[229px] object-contain studio-emblem-pulse drop-shadow-[0_0_28px_rgba(245,158,11,0.28)]"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <div className="relative flex items-center justify-center w-24 h-24 sm:w-28 sm:h-28 studio-emblem-pulse">
            {/* Sleek geometric placeholder emblem */}
            <svg
              viewBox="0 0 120 120"
              className="w-full h-full drop-shadow-[0_0_22px_rgba(245,158,11,0.35)]"
              aria-hidden="true"
            >
              <polygon
                points="60,6 108,33 108,87 60,114 12,87 12,33"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
                strokeOpacity="0.92"
              />
              <polygon
                points="60,18 96,39 96,81 60,102 24,81 24,39"
                fill="rgba(245,158,11,0.06)"
                stroke="rgba(255,255,255,0.28)"
                strokeWidth="1.2"
              />
              <path
                d="M40 76 L60 32 L80 76 M48 62 L72 62"
                fill="none"
                stroke="#ffffff"
                strokeWidth="4.2"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
              <rect x="56" y="80" width="8" height="3.5" fill="#f59e0b" />
            </svg>
          </div>
        )}

        <div className="flex flex-col items-center gap-2">
          <div className="font-display text-lg sm:text-2xl font-bold tracking-[0.42em] text-white uppercase pl-[0.42em]">
            PRESENTS
          </div>
          <div className="w-28 h-[1px] bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />
        </div>
      </div>
    </div>
  );
};
