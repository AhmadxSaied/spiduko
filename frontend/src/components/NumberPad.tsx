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
  theme,
}) => {
  const isDark = theme === 'dark';

  const counts = new Map<number, number>();
  for (const row of board) {
    for (const val of row) {
      if (val >= 1 && val <= 9) {
        counts.set(val, (counts.get(val) ?? 0) + 1);
      }
    }
  }

  return (
    <div className="w-full max-w-[540px] flex flex-col gap-2">
      <div className="grid grid-cols-9 gap-1.5">
        {DIGITS.map((d) => {
          const remaining = Math.max(0, 9 - (counts.get(d) ?? 0));
          const exhausted = remaining === 0;
          return (
            <button
              key={d}
              type="button"
              disabled={disabled || exhausted}
              onClick={() => onDigit(d)}
              className={`flex flex-col items-center justify-center py-2 rounded-xl border transition focus:outline-none ${
                isDark
                  ? 'bg-slate-900 border-slate-800 hover:bg-slate-800 hover:border-slate-700 text-slate-100 disabled:opacity-30'
                  : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-900 shadow-xs disabled:opacity-35'
              } disabled:pointer-events-none`}
            >
              <span className="text-base sm:text-lg font-semibold leading-none">
                {d}
              </span>
              <span
                className={`text-[10px] font-mono mt-1 leading-none ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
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
          className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-medium transition ${
            isDark
              ? 'bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-300 disabled:opacity-30'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700 disabled:opacity-35'
          } disabled:pointer-events-none`}
        >
          <Undo2 className="w-3.5 h-3.5" />
          <span>Undo</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onErase}
          className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-medium transition ${
            isDark
              ? 'bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-300 disabled:opacity-30'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700 disabled:opacity-35'
          } disabled:pointer-events-none`}
        >
          <Eraser className="w-3.5 h-3.5" />
          <span>Erase</span>
        </button>

        <button
          type="button"
          disabled={!canRedo}
          onClick={onRedo}
          className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-medium transition ${
            isDark
              ? 'bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-300 disabled:opacity-30'
              : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700 disabled:opacity-35'
          } disabled:pointer-events-none`}
        >
          <Redo2 className="w-3.5 h-3.5" />
          <span>Redo</span>
        </button>
      </div>
    </div>
  );
};
