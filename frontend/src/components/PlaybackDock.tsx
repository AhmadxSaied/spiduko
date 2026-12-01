import React, { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { Snapshot, ThemeMode } from '../types';

export const PLAYBACK_SPEEDS = [0.5, 1, 2, 5] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

interface PlaybackDockProps {
  snapshots: Snapshot[];
  currentIndex: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  stepLabel: string;
  onTogglePlay: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onJumpStart: () => void;
  onJumpEnd: () => void;
  onScrub: (index: number) => void;
  onCycleSpeed: () => void;
  theme: ThemeMode;
}

export const PlaybackDock: React.FC<PlaybackDockProps> = ({
  snapshots,
  currentIndex,
  isPlaying,
  speed,
  stepLabel,
  onTogglePlay,
  onStepBack,
  onStepForward,
  onJumpStart,
  onJumpEnd,
  onScrub,
  onCycleSpeed,
  theme,
}) => {
  const isDark = theme === 'dark';
  const total = snapshots.length;
  const disabled = total === 0;

  const markers = useMemo(() => {
    if (total <= 1) return [];
    const stepStride = total > 160 ? Math.ceil(total / 160) : 1;
    const list: { pct: number; color: string }[] = [];
    for (let i = 0; i < total; i += stepStride) {
      const s = snapshots[i].step;
      let color = '';
      if (s.startsWith('AC3') || s.includes('ac3')) {
        color = 'bg-emerald-400/80';
      } else if (s === 'Assignment') {
        color = 'bg-violet-400/75';
      } else if (s === 'Backtrack' || s === 'Assignment Failed') {
        color = 'bg-rose-500/85';
      }
      if (color) {
        list.push({ pct: (i / (total - 1)) * 100, color });
      }
    }
    return list;
  }, [snapshots, total]);

  const badgeTone = disabled
    ? isDark
      ? 'bg-slate-800/70 text-slate-500 border-slate-800'
      : 'bg-slate-100 text-slate-400 border-slate-200'
    : stepLabel === 'Backtrack' || stepLabel === 'Dead End'
      ? 'bg-rose-500/15 text-rose-400 border-rose-500/35'
      : stepLabel === 'AC3 Reduction' || stepLabel === 'Solved'
        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
        : stepLabel === 'Assignment'
          ? 'bg-violet-500/15 text-violet-400 border-violet-500/35'
          : isDark
            ? 'bg-slate-800 text-slate-300 border-slate-700'
            : 'bg-slate-100 text-slate-700 border-slate-300';

  const btnClass = isDark
    ? 'p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-30'
    : 'p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-35';

  return (
    <footer
      className={`w-full max-w-[920px] rounded-2xl border px-4 py-3 backdrop-blur transition-colors ${
        isDark
          ? 'border-slate-800 bg-slate-900/90 shadow-xl shadow-black/40'
          : 'border-slate-200 bg-white/95 shadow-lg shadow-slate-200/60'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Transport Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onJumpStart}
            disabled={disabled || currentIndex <= 0}
            aria-label="Jump to Start"
            className={`${btnClass} disabled:pointer-events-none transition`}
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onStepBack}
            disabled={disabled || currentIndex <= 0}
            aria-label="Step Back"
            className={`${btnClass} disabled:pointer-events-none transition`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={disabled}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="p-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-35 disabled:pointer-events-none text-slate-950 font-medium transition"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={onStepForward}
            disabled={disabled || currentIndex >= total - 1}
            aria-label="Step Forward"
            className={`${btnClass} disabled:pointer-events-none transition`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onJumpEnd}
            disabled={disabled || currentIndex >= total - 1}
            aria-label="Jump to End"
            className={`${btnClass} disabled:pointer-events-none transition`}
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* Scrub Bar with Color-Coded Markers */}
        <div className="flex-1 min-w-[180px] flex flex-col gap-1.5">
          <div className="relative flex items-center">
            <div className="absolute inset-x-0 h-1.5 rounded-full overflow-hidden pointer-events-none">
              {markers.map((m, idx) => (
                <span
                  key={idx}
                  style={{ left: `${m.pct}%` }}
                  className={`absolute top-0 bottom-0 w-0.5 ${m.color}`}
                />
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0, total - 1)}
              value={disabled ? 0 : currentIndex}
              disabled={disabled}
              onChange={(e) => onScrub(Number(e.target.value))}
              aria-label="Playback Timeline"
              className="relative z-10 w-full accent-sky-400 cursor-pointer disabled:cursor-not-allowed h-1.5 bg-transparent rounded-lg"
            />
          </div>
        </div>

        {/* Step Badge + Speed */}
        <div className="flex items-center gap-2">
          <div
            className={`px-2.5 py-1 rounded-full border text-xs font-medium tracking-tight ${badgeTone}`}
          >
            {disabled
              ? 'Idle'
              : `${currentIndex + 1} / ${total} • ${stepLabel}`}
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={onCycleSpeed}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-mono font-semibold transition min-w-[46px] ${
              isDark
                ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-200 disabled:opacity-35'
                : 'bg-slate-100 border-slate-200 hover:bg-slate-200 text-slate-700 disabled:opacity-35'
            } disabled:pointer-events-none`}
          >
            {speed}x
          </button>
        </div>
      </div>
    </footer>
  );
};
