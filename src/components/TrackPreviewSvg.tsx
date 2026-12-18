import React from 'react';
import { PlanetTrackPreview } from '../game/track';

interface TrackPreviewSvgProps {
  preview: PlanetTrackPreview;
  strokeHex: string;
  unlocked?: boolean;
  compact?: boolean;
  className?: string;
}

export const TrackPreviewSvg: React.FC<TrackPreviewSvgProps> = ({
  preview,
  strokeHex,
  unlocked = true,
  compact = false,
  className = 'w-full h-full',
}) => {
  const activeStroke = unlocked ? strokeHex : '#64748b';

  return (
    <svg viewBox="0 0 100 64" className={className}>
      {/* Shortcut outer casing */}
      {preview.shortcutPaths.map((scPath, idx) => (
        <path
          key={`sc-bg-${idx}`}
          d={scPath}
          fill="none"
          stroke="#0f172a"
          strokeWidth={compact ? 4.4 : 4.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      {/* Main track base casing with variable 2 / 3 / 4 lane width */}
      <path
        d={preview.path}
        fill="none"
        stroke="#1e293b"
        strokeWidth={compact ? 5.6 : 6.2}
        strokeLinejoin="round"
      />
      {preview.sectorPaths.map((sec, idx) => (
        <path
          key={`sec-base-${idx}`}
          d={sec.path}
          fill="none"
          stroke="#1e293b"
          strokeWidth={
            compact
              ? sec.lanes === 4
                ? 7.2
                : sec.lanes === 3
                ? 5.8
                : 4.4
              : sec.lanes === 4
              ? 8.4
              : sec.lanes === 3
              ? 6.6
              : 4.8
          }
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      {/* Main racing surface line */}
      {preview.sectorPaths.map((sec, idx) => (
        <path
          key={`sec-core-${idx}`}
          d={sec.path}
          fill="none"
          stroke={activeStroke}
          strokeWidth={
            compact
              ? sec.lanes === 4
                ? 2.8
                : sec.lanes === 3
                ? 2.2
                : 1.6
              : sec.lanes === 4
              ? 3.4
              : sec.lanes === 3
              ? 2.6
              : 1.9
          }
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      {/* Shortcut branches rendered in glowing dashed cyan */}
      {preview.shortcutPaths.map((scPath, idx) => (
        <path
          key={`sc-fg-${idx}`}
          d={scPath}
          fill="none"
          stroke={unlocked ? '#22d3ee' : '#64748b'}
          strokeOpacity={unlocked ? 0.92 : 0.65}
          strokeWidth={compact ? 2.0 : 2.3}
          strokeDasharray="2.8 1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      {/* Collapsing / fragile bridge decks (amber dashed highlights) */}
      {preview.collapsingPaths.map((colPath, idx) => (
        <path
          key={`col-${idx}`}
          d={colPath}
          fill="none"
          stroke="#f59e0b"
          strokeWidth={compact ? 3.2 : 3.8}
          strokeDasharray="1.8 1.2"
          strokeLinecap="butt"
          strokeLinejoin="round"
        />
      ))}

      {/* Permanent road gaps / broken bridges (dark abyss cutout + red warning edge) */}
      {preview.gapPaths.map((gap, idx) => (
        <g key={`gap-${idx}`}>
          <path
            d={gap.path}
            fill="none"
            stroke="#020617"
            strokeWidth={gap.kind === 'full' ? (compact ? 6.5 : 7.8) : compact ? 4.2 : 4.8}
            strokeLinecap="butt"
          />
          <path
            d={gap.path}
            fill="none"
            stroke="#ef4444"
            strokeWidth={compact ? 2.2 : 2.6}
            strokeDasharray={gap.kind === 'full' ? '1.6 1.4' : 'none'}
            strokeLinecap="butt"
          />
        </g>
      ))}

      {/* Start / Finish Gate */}
      <line
        x1={preview.startLine.x1}
        y1={preview.startLine.y1}
        x2={preview.startLine.x2}
        y2={preview.startLine.y2}
        stroke="#f8fafc"
        strokeWidth={compact ? 1.8 : 2.0}
        strokeLinecap="round"
      />
    </svg>
  );
};
