import React from 'react';
import { PoliceStrobeOverlay } from './PoliceStrobeOverlay';

export interface BlackTransitionScreenProps {
  visible: boolean;
  fadingOut: boolean;
  progress?: number;
  statusText?: string;
  hintText?: string;
}

export const BlackTransitionScreen: React.FC<BlackTransitionScreenProps> = ({
  visible,
  fadingOut,
  progress,
  statusText,
  hintText,
}) => {
  if (!visible) return null;

  const clamped =
    typeof progress === 'number' && Number.isFinite(progress)
      ? Math.max(0, Math.min(1, progress))
      : undefined;

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-black flex flex-col items-center justify-center select-none transition-opacity duration-[800ms] ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-live="polite"
      aria-busy={!fadingOut}
    >
      <div className="flex flex-col items-center gap-4 px-6 max-w-md w-full text-center">
        <div className="flex items-center gap-3">
          <span
            className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse"
            aria-hidden="true"
          />
          <h2 className="font-display text-2xl sm:text-3xl tracking-[0.28em] text-white uppercase">
            LOADING...
          </h2>
        </div>

        {clamped !== undefined && (
          <div className="w-60 sm:w-72 h-[2px] bg-white/15 overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-[width] duration-150 ease-out"
              style={{ width: `${Math.round(clamped * 100)}%` }}
            />
          </div>
        )}

        {statusText && (
          <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.2em] text-white/60">
            {statusText}
          </p>
        )}

        {hintText && (
          <p className="font-mono text-[10px] sm:text-[11px] tracking-[0.12em] text-white/35 mt-3 max-w-sm leading-relaxed">
            {hintText}
          </p>
        )}
      </div>
      <PoliceStrobeOverlay />
    </div>
  );
};
