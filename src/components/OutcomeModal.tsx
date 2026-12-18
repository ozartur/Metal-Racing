import React from 'react';
import { Award, Skull, Trophy, Wrench } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface OutcomeModalProps {
  hud: HudSnapshot;
  onResume?: () => void;
  onRematch: () => void;
  onOpenShop: () => void;
  onQuitToTitle: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  hud,
  onResume,
  onRematch,
  onOpenShop,
  onQuitToTitle,
}) => {
  const isPaused = hud.phase === 'paused';
  const podiumFirst = hud.standings.find((s) => s.place === 1);
  const podiumSecond = hud.standings.find((s) => s.place === 2);
  const podiumThird = hud.standings.find((s) => s.place === 3);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/78">
      <div className="w-full max-w-lg bg-slate-900 border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-1.5">
          {!isPaused && (
            <Trophy className={`w-7 h-7 ${hud.place === 1 ? 'text-amber-400' : 'text-sky-400'}`} />
          )}
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-white tracking-tight">
            {isPaused
              ? 'Race Paused'
              : hud.place === 1
              ? '1st Place Victory!'
              : `Finished #${hud.place}`}
          </h2>
        </div>

        <p className="text-sm text-slate-300 mb-4">
          {isPaused
            ? `${hud.planetName} · Lap ${hud.lap} of ${hud.totalLaps}`
            : `Earned $${hud.raceEarnings.toLocaleString()} with ${hud.takedowns} combat takedowns on ${hud.planetName}.`}
        </p>

        {/* Top-3 Podium on Race Finish */}
        {!isPaused && hud.standings.length >= 3 && (
          <div className="grid grid-cols-3 gap-2 items-end mb-5 pt-2">
            {/* 2nd Place */}
            {podiumSecond && (
              <div
                className={`rounded-xl border px-2.5 py-2.5 text-center ${
                  podiumSecond.isPlayer
                    ? 'bg-amber-500/15 border-amber-400/60'
                    : 'bg-slate-950/80 border-slate-700/70'
                }`}
              >
                <div className="font-mono-tabular text-xs font-bold text-slate-300 mb-0.5">2ND</div>
                <div className="text-xs font-bold text-white truncate">{podiumSecond.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{podiumSecond.vehicle}</div>
              </div>
            )}

            {/* 1st Place */}
            {podiumFirst && (
              <div
                className={`rounded-xl border px-2.5 py-3.5 text-center shadow-lg ${
                  podiumFirst.isPlayer
                    ? 'bg-amber-500/20 border-amber-400'
                    : 'bg-amber-500/10 border-amber-500/50'
                }`}
              >
                <Award className="w-4 h-4 text-amber-400 mx-auto mb-0.5" />
                <div className="font-mono-tabular text-xs font-extrabold text-amber-300 mb-0.5">1ST</div>
                <div className="text-sm font-extrabold text-white truncate">{podiumFirst.name}</div>
                <div className="text-[10px] text-amber-200/80 truncate">{podiumFirst.vehicle}</div>
              </div>
            )}

            {/* 3rd Place */}
            {podiumThird && (
              <div
                className={`rounded-xl border px-2.5 py-2 text-center ${
                  podiumThird.isPlayer
                    ? 'bg-amber-500/15 border-amber-400/60'
                    : 'bg-slate-950/80 border-orange-900/60'
                }`}
              >
                <div className="font-mono-tabular text-xs font-bold text-orange-300 mb-0.5">3RD</div>
                <div className="text-xs font-bold text-white truncate">{podiumThird.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{podiumThird.vehicle}</div>
              </div>
            )}
          </div>
        )}

        {/* Standings Table */}
        <div className="space-y-1.5 mb-6">
          {hud.standings.map((row) => (
            <div
              key={row.name}
              className={`flex items-center justify-between px-3.5 py-2 rounded-lg text-sm ${
                row.isPlayer
                  ? 'bg-amber-500/15 border border-amber-400/50 text-white font-bold'
                  : row.isNemesis
                  ? 'bg-rose-950/50 border border-rose-500/40 text-rose-100'
                  : 'bg-slate-950/70 border border-white/5 text-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tabular text-xs w-5 text-amber-300">#{row.place}</span>
                <span>{row.name}</span>
                {row.isNemesis && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600 text-[10px] font-extrabold text-white">
                    <Skull className="w-3 h-3" />
                    NEMESIS
                  </span>
                )}
              </div>
              <span className="text-xs text-slate-400">{row.vehicle}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2.5">
          {isPaused && onResume && (
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-base transition-colors cursor-pointer"
            >
              Resume Race
            </button>
          )}

          {!isPaused && (
            <button
              type="button"
              onClick={onRematch}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-base transition-colors cursor-pointer"
            >
              Race Again
            </button>
          )}

          <button
            type="button"
            onClick={onOpenShop}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm border border-white/10 flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Wrench className="w-4 h-4 text-sky-400" />
            <span>Dealership &amp; Upgrades (${hud.cash.toLocaleString()})</span>
          </button>

          <button
            type="button"
            onClick={onQuitToTitle}
            className="w-full py-2.5 rounded-xl bg-transparent hover:bg-white/5 text-slate-300 font-medium text-sm transition-colors cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};
