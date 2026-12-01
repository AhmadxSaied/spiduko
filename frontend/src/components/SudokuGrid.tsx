import React, { useCallback } from 'react';
import type { Board, CellVisualKind, DomainsMap, ThemeMode } from '../types';

interface SudokuGridProps {
  board: Board;
  domains: DomainsMap;
  prunedDomains: DomainsMap;
  selected: [number, number] | null;
  onSelect: (pos: [number, number]) => void;
  onCellInput: (row: number, col: number, value: number) => void;
  getCellKind: (row: number, col: number) => CellVisualKind;
  showCandidates: boolean;
  isCellLocked: (row: number, col: number) => boolean;
  theme: ThemeMode;
}

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const SudokuGrid: React.FC<SudokuGridProps> = ({
  board,
  domains,
  prunedDomains,
  selected,
  onSelect,
  onCellInput,
  getCellKind,
  showCandidates,
  isCellLocked,
  theme,
}) => {
  const isDark = theme === 'dark';

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!selected) return;
      const [r, c] = selected;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        onSelect([(r + 8) % 9, c]);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        onSelect([(r + 1) % 9, c]);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onSelect([r, (c + 8) % 9]);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        onSelect([r, (c + 1) % 9]);
        return;
      }

      if (isCellLocked(r, c)) return;

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        onCellInput(r, c, Number(e.key));
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        onCellInput(r, c, 0);
      }
    },
    [selected, onSelect, onCellInput, isCellLocked]
  );

  const selectedBoxR = selected ? Math.floor(selected[0] / 3) : -1;
  const selectedBoxC = selected ? Math.floor(selected[1] / 3) : -1;
  const selectedVal = selected ? (board[selected[0]]?.[selected[1]] ?? 0) : 0;

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      role="grid"
      aria-label="Sudoku 9x9 Grid"
      className={`w-full max-w-[540px] aspect-square outline-none select-none rounded-2xl border-[3px] overflow-hidden shadow-2xl transition-colors ${
        isDark
          ? 'border-slate-500 bg-slate-900 shadow-black/60'
          : 'border-slate-700 bg-white shadow-slate-300/70'
      }`}
    >
      <div className="grid grid-cols-9 grid-rows-9 w-full h-full">
        {board.map((rowVals, r) =>
          rowVals.map((val, c) => {
            const isSelected = selected?.[0] === r && selected?.[1] === c;
            const inSamePeer =
              selected !== null &&
              !isSelected &&
              (selected[0] === r ||
                selected[1] === c ||
                (Math.floor(r / 3) === selectedBoxR &&
                  Math.floor(c / 3) === selectedBoxC));
            const isMatchingDigit =
              !isSelected && selectedVal !== 0 && val === selectedVal;

            const kind = getCellKind(r, c);
            const key = `${r},${c}`;
            const cellDomain = domains[key] ?? [];
            const newlyPruned = prunedDomains[key] ?? [];

            const borderRight =
              c === 8
                ? ''
                : c === 2 || c === 5
                  ? isDark
                    ? 'border-r-[3px] border-r-slate-500'
                    : 'border-r-[3px] border-r-slate-700'
                  : isDark
                    ? 'border-r border-r-slate-800'
                    : 'border-r border-r-slate-200';

            const borderBottom =
              r === 8
                ? ''
                : r === 2 || r === 5
                  ? isDark
                    ? 'border-b-[3px] border-b-slate-500'
                    : 'border-b-[3px] border-b-slate-700'
                  : isDark
                    ? 'border-b border-b-slate-800'
                    : 'border-b border-b-slate-200';

            let stateClasses = isDark
              ? 'bg-slate-950/60 text-slate-200 hover:bg-slate-800/70'
              : 'bg-white text-slate-800 hover:bg-slate-100';

            if (kind === 'fixed') {
              stateClasses = isDark
                ? 'bg-slate-800/75 text-white font-bold hover:bg-slate-800'
                : 'bg-slate-100 text-slate-900 font-bold hover:bg-slate-200/70';
            } else if (kind === 'user') {
              stateClasses = isDark
                ? 'text-sky-400 font-semibold hover:bg-slate-800/70'
                : 'text-sky-600 font-semibold hover:bg-sky-50';
            } else if (kind === 'ac3') {
              stateClasses = isDark
                ? 'bg-emerald-500/20 text-emerald-300 font-semibold ring-1 ring-inset ring-emerald-400/50 animate-ac3-pulse'
                : 'bg-emerald-100 text-emerald-800 font-semibold ring-1 ring-inset ring-emerald-500/50 animate-ac3-pulse';
            } else if (kind === 'backtrack_assign') {
              stateClasses = isDark
                ? 'bg-violet-500/20 text-violet-300 font-semibold ring-1 ring-inset ring-violet-400/40'
                : 'bg-violet-100 text-violet-800 font-semibold ring-1 ring-inset ring-violet-400/50';
            } else if (kind === 'conflict') {
              stateClasses = isDark
                ? 'bg-rose-500/25 text-rose-300 font-semibold ring-1 ring-inset ring-rose-500 animate-cell-shake'
                : 'bg-rose-100 text-rose-700 font-semibold ring-1 ring-inset ring-rose-500 animate-cell-shake';
            }

            let highlightClasses = '';
            if (isSelected) {
              highlightClasses = isDark
                ? 'ring-2 ring-inset ring-sky-400 bg-sky-500/20'
                : 'ring-2 ring-inset ring-sky-500 bg-sky-100';
            } else if (isMatchingDigit) {
              highlightClasses = isDark
                ? 'bg-sky-500/20 ring-1 ring-inset ring-sky-400/40'
                : 'bg-sky-100/90 ring-1 ring-inset ring-sky-400/50';
            } else if (inSamePeer && kind === 'empty') {
              highlightClasses = isDark ? 'bg-slate-800/45' : 'bg-slate-100/80';
            } else if (inSamePeer) {
              highlightClasses = isDark ? 'brightness-110' : 'brightness-95';
            }

            // Only show candidate micro-grid when pruned (< 9) or when digits were just pruned
            const shouldRenderMicroGrid =
              val === 0 &&
              showCandidates &&
              ((cellDomain.length > 0 && cellDomain.length < 9) ||
                newlyPruned.length > 0);

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => onSelect([r, c])}
                className={`relative flex items-center justify-center w-full h-full text-xl sm:text-2xl transition-colors duration-100 focus:outline-none ${borderRight} ${borderBottom} ${stateClasses} ${highlightClasses}`}
              >
                {val !== 0 ? (
                  <span>{val}</span>
                ) : shouldRenderMicroGrid ? (
                  <div className="grid grid-cols-3 grid-rows-3 w-full h-full p-0.5 sm:p-1 pointer-events-none">
                    {DIGITS.map((d) => {
                      const isActive = cellDomain.includes(d);
                      const isNewlyPruned = newlyPruned.includes(d);
                      return (
                        <span
                          key={d}
                          className={`flex items-center justify-center text-[10px] sm:text-[11px] leading-none font-medium ${
                            isNewlyPruned
                              ? 'text-rose-400 line-through font-bold animate-prune-flash'
                              : isActive
                                ? isDark
                                  ? 'text-slate-300'
                                  : 'text-slate-600'
                                : 'text-transparent'
                          }`}
                        >
                          {d}
                        </span>
                      );
                    })}
                  </div>
                ) : null}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
