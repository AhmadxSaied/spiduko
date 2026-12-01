import React from 'react';
import { Eraser, Redo2, Undo2 } from 'lucide-react';
import type { Board, ThemeMode } from '../types';

interface NumberPadProps {
  board: Board;
  disabled: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onDigit: (digit: number) => void;
  onErase: () => void;
  onUndo: () => void;
  onRedo: () => void;
  showControlsHint?: boolean;
  theme: ThemeMode;
}

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const NumberPad: React.FC<NumberPadProps> = ({
  board,
  disabled,
  canUndo,
  canRedo,
  onDigit,
  onErase,
  onUndo,
  onRedo,
  showControlsHint = false,
  theme: _theme,
}) => {
  const counts = new Map<number, number>();
  for (const row of board) {
    for (const val of row) {
      if (val >= 1 && val <= 9) {
        counts.set(val, (counts.get(val) ?? 0) + 1);
      }
    }
  }

  return (
    <div className="w-full max-w-[var(--board-max-w)] flex flex-col gap-2">
      <div className="grid grid-cols-5 sm:grid-cols-9 gap-2">
        {DIGITS.map((d) => {
          const remaining = Math.max(0, 9 - (counts.get(d) ?? 0));
          const exhausted = remaining === 0;
          return (
            <button
              key={d}
              type="button"
              disabled={disabled || exhausted}
              onClick={() => onDigit(d)}
              aria-label={`Enter digit ${d}, ${remaining} remaining`}
              className="hud-btn hud-focus numpad-key flex flex-col items-center justify-center py-2 px-1"
            >
              <span className="text-lg font-bold tabular-nums leading-none">
                {d}
              </span>
              <span className="text-sm font-mono tabular-nums mt-1 leading-none text-[var(--text-muted)]">
                {remaining}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          className="hud-btn hud-focus inline-flex items-center justify-center gap-2 px-3"
        >
          <Undo2 className="w-4 h-4 shrink-0" />
          <span>Undo</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onErase}
          className="hud-btn hud-btn--danger-hover hud-focus inline-flex items-center justify-center gap-2 px-3"
        >
          <Eraser className="w-4 h-4 shrink-0" />
          <span>Erase</span>
        </button>

        <button
          type="button"
          disabled={!canRedo}
          onClick={onRedo}
          className="hud-btn hud-focus inline-flex items-center justify-center gap-2 px-3"
        >
          <Redo2 className="w-4 h-4 shrink-0" />
          <span>Redo</span>
        </button>
      </div>

      {/* Keyboard / D-Pad Shortcut Legend (only shown in editable tabs per Contextual HUD Visibility) */}
      {showControlsHint && (
        <div className="hud-subpanel w-full px-3 py-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm tabular-nums text-[var(--text-muted)]">
          <span>Move: Arrow Keys</span>
          <span>Row Ends: Home / End</span>
          <span>Fill: 1–9</span>
          <span>Clear: Backspace / Del</span>
        </div>
      )}
    </div>
  );
};
