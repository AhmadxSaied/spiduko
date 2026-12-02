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

export const PLAYBACK_SPEEDS = [0.5, 1, 2, 5, 10, 20, 50, 100] as const;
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
  theme: _theme,
}) => {
  const total = snapshots.length;
  const disabled = total === 0;

  const markers = useMemo(() => {
    if (total <= 1) return [];
    const stepStride = total > 160 ? Math.ceil(total / 160) : 1;
    const list: { pct: number; colorVar: string }[] = [];
    for (let i = 0; i < total; i += stepStride) {
      const s = snapshots[i].step;
      let colorVar = '';
      if (s.startsWith('AC3') || s.includes('ac3')) {
        colorVar = 'var(--accent-emerald)';
      } else if (s === 'Assignment') {
        colorVar = 'var(--accent-violet)';
      } else if (s === 'Backtrack' || s === 'Assignment Failed') {
        colorVar = 'var(--accent-crimson)';
      }
      if (colorVar) {
        list.push({ pct: (i / (total - 1)) * 100, colorVar });
      }
    }
    return list;
  }, [snapshots, total]);

  const badgeMeta = disabled
    ? { pillClass: 'status-pill status-pill--neutral', glyph: '■' }
    : stepLabel === 'Backtrack' || stepLabel === 'Dead End'
      ? { pillClass: 'status-pill status-pill--crimson', glyph: '▲' }
      : stepLabel === 'AC3 Reduction' ||
          stepLabel === 'AC3 Elimination' ||
          stepLabel === 'Solved'
        ? {
            pillClass: 'status-pill status-pill--emerald',
            glyph:
              stepLabel === 'Solved'
                ? '✓'
                : stepLabel === 'AC3 Elimination'
                  ? '⊘'
                  : '◆',
          }
        : stepLabel === 'Assignment'
          ? { pillClass: 'status-pill status-pill--violet', glyph: '●' }
          : { pillClass: 'status-pill status-pill--neutral', glyph: '◆' };

  return (
    <footer className="app-foreground hud-panel w-full max-w-[var(--layout-max-w)] px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Transport Controls (>=44x44px hit targets, 8px spacing) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onJumpStart}
            disabled={disabled || currentIndex <= 0}
            aria-label="Jump to Start"
            className="hud-btn hud-btn--icon hud-focus inline-flex items-center justify-center"
          >
            <SkipBack className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onStepBack}
            disabled={disabled || currentIndex <= 0}
            aria-label="Step Back"
            className="hud-btn hud-btn--icon hud-focus inline-flex items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={disabled}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="hud-btn hud-btn--icon hud-btn--crimson hud-focus inline-flex items-center justify-center"
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={onStepForward}
            disabled={disabled || currentIndex >= total - 1}
            aria-label="Step Forward"
            className="hud-btn hud-btn--icon hud-focus inline-flex items-center justify-center"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onJumpEnd}
            disabled={disabled || currentIndex >= total - 1}
            aria-label="Jump to End"
            className="hud-btn hud-btn--icon hud-focus inline-flex items-center justify-center"
          >
            <SkipForward className="w-5 h-5" />
          </button>
        </div>

        {/* Scrub Bar with Color-Coded Markers */}
        <div className="flex-1 min-w-[12rem] min-h-[var(--touch-min)] flex items-center">
          <div className="relative w-full flex items-center">
            <div
              className="absolute inset-x-0 h-2 rounded-full overflow-hidden pointer-events-none"
              style={{ backgroundColor: 'var(--slider-track)' }}
            >
              {markers.map((m, idx) => (
                <span
                  key={idx}
                  style={{ left: `${m.pct}%`, backgroundColor: m.colorVar }}
                  className="absolute top-0 bottom-0 w-0.5"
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
              className="hud-scrubber hud-focus relative z-10"
            />
          </div>
        </div>

        {/* Step Badge + Speed */}
        <div className="flex items-center gap-2">
          <div
            className={`${badgeMeta.pillClass} min-h-[var(--touch-min)] inline-flex items-center gap-1.5 px-3.5 tabular-nums tracking-tight`}
          >
            <span aria-hidden="true">{badgeMeta.glyph}</span>
            <span>
              {disabled ? 'Idle' : `${currentIndex + 1} / ${total} • ${stepLabel}`}
            </span>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={onCycleSpeed}
            aria-label={`Playback speed ${speed}x`}
            className="hud-btn hud-btn--muted hud-focus min-w-[3.5rem] px-3 font-mono font-bold tabular-nums"
          >
            {speed}x
          </button>
        </div>
      </div>
    </footer>
  );
};
