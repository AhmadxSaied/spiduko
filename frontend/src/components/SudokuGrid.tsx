import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Board, CellVisualKind, DomainsMap, ThemeMode } from '../types';

interface SudokuGridProps {
  board: Board;
  domains: DomainsMap;
  prunedDomains: DomainsMap;
  solutionBoard: Board | null;
  showSolution: boolean;
  selected: [number, number] | null;
  onSelect: (pos: [number, number]) => void;
  onCellInput: (row: number, col: number, value: number) => void;
  getCellKind: (row: number, col: number) => CellVisualKind;
  isCellLocked: (row: number, col: number) => boolean;
  theme: ThemeMode;
}

function hasCompleteSet(values: number[]): boolean {
  if (values.length !== 9) return false;
  const seen = new Set<number>();
  for (const v of values) {
    if (v < 1 || v > 9 || seen.has(v)) return false;
    seen.add(v);
  }
  return seen.size === 9;
}

export const SudokuGrid: React.FC<SudokuGridProps> = ({
  board,
  domains,
  prunedDomains,
  solutionBoard,
  showSolution,
  selected,
  onSelect,
  onCellInput,
  getCellKind,
  isCellLocked,
  theme: _theme,
}) => {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const cellRefs = useRef<(HTMLButtonElement | null)[][]>(
    Array.from({ length: 9 }, () => Array<HTMLButtonElement | null>(9).fill(null))
  );

  const completedUnits = useMemo(() => {
    const keys = new Set<string>();

    if (board.length === 9) {
      for (let r = 0; r < 9; r++) {
        if (hasCompleteSet(board[r] ?? [])) keys.add(`r-${r}`);
      }
      for (let c = 0; c < 9; c++) {
        const colVals = board.map((row) => row[c] ?? 0);
        if (hasCompleteSet(colVals)) keys.add(`c-${c}`);
      }
      for (let br = 0; br < 3; br++) {
        for (let bc = 0; bc < 3; bc++) {
          const boxVals: number[] = [];
          for (let dr = 0; dr < 3; dr++) {
            for (let dc = 0; dc < 3; dc++) {
              boxVals.push(board[br * 3 + dr]?.[bc * 3 + dc] ?? 0);
            }
          }
          if (hasCompleteSet(boxVals)) keys.add(`b-${br},${bc}`);
        }
      }
    }

    return keys;
  }, [board]);

  const prevCompletedRef = useRef<Set<string>>(new Set());
  const [freshCompleted, setFreshCompleted] = useState<Set<string>>(new Set());

  useEffect(() => {
    const prev = prevCompletedRef.current;
    const newlyAdded = new Set<string>();
    for (const key of completedUnits) {
      if (!prev.has(key)) newlyAdded.add(key);
    }
    prevCompletedRef.current = new Set(completedUnits);

    if (newlyAdded.size === 0) return;

    setFreshCompleted(newlyAdded);
    const id = window.setTimeout(() => {
      setFreshCompleted(new Set());
    }, 280);
    return () => window.clearTimeout(id);
  }, [completedUnits]);

  const moveSelection = useCallback(
    (nextR: number, nextC: number) => {
      onSelect([nextR, nextC]);
      if (gridRef.current?.contains(document.activeElement)) {
        cellRefs.current[nextR]?.[nextC]?.focus();
      }
    },
    [onSelect]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!selected) return;
      const [r, c] = selected;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveSelection((r + 8) % 9, c);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveSelection((r + 1) % 9, c);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveSelection(r, (c + 8) % 9);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveSelection(r, (c + 1) % 9);
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        moveSelection(r, 0);
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        moveSelection(r, 8);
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
    [selected, moveSelection, onCellInput, isCellLocked]
  );

  const selectedBoxR = selected ? Math.floor(selected[0] / 3) : -1;
  const selectedBoxC = selected ? Math.floor(selected[1] / 3) : -1;
  const selectedVal = selected ? (board[selected[0]]?.[selected[1]] ?? 0) : 0;

  return (
    <div
      ref={gridRef}
      onKeyDown={handleKeyDown}
      role="grid"
      aria-label="Sudoku 9x9 Grid"
      className="sudoku-grid-frame aspect-square select-none"
    >
      <div className="grid grid-cols-9 grid-rows-9 w-full h-full">
        {board.map((rowVals, r) =>
          rowVals.map((val, c) => {
            const isSelected = selected?.[0] === r && selected?.[1] === c;
            const isTabStop = selected ? isSelected : r === 0 && c === 0;
            const boxR = Math.floor(r / 3);
            const boxC = Math.floor(c / 3);
            const inSamePeer =
              selected !== null &&
              !isSelected &&
              (selected[0] === r ||
                selected[1] === c ||
                (boxR === selectedBoxR && boxC === selectedBoxC));
            const isMatchingDigit =
              !isSelected && selectedVal !== 0 && val === selectedVal;

            const kind = getCellKind(r, c);
            const locked = isCellLocked(r, c);
            const solutionVal = solutionBoard?.[r]?.[c] ?? 0;
            const showHintVal = val === 0 && showSolution && solutionVal !== 0;
            const cellKey = `${r},${c}`;
            const cellDomain = domains[cellKey];
            const cellPruned = prunedDomains[cellKey] ?? [];

            const rowKey = `r-${r}`;
            const colKey = `c-${c}`;
            const boxKey = `b-${boxR},${boxC}`;

            const isUnitComplete =
              val !== 0 &&
              (completedUnits.has(rowKey) ||
                completedUnits.has(colKey) ||
                completedUnits.has(boxKey));

            const isFreshComplete =
              freshCompleted.has(rowKey) ||
              freshCompleted.has(colKey) ||
              freshCompleted.has(boxKey);

            const classes = ['grid-cell'];
            if (c === 8) classes.push('grid-cell--col-end');
            else if (c === 2 || c === 5) classes.push('grid-cell--box-right');

            if (r === 8) classes.push('grid-cell--row-end');
            else if (r === 2 || r === 5) classes.push('grid-cell--box-bottom');

            if (kind === 'fixed') classes.push('grid-cell--fixed');
            else if (kind === 'user') classes.push('grid-cell--user');
            else if (kind === 'ac3')
              classes.push('grid-cell--ac3', 'animate-spider-ac3');
            else if (kind === 'backtrack_assign')
              classes.push('grid-cell--backtrack');
            else if (kind === 'conflict')
              classes.push('grid-cell--conflict', 'animate-spider-alert');
            else classes.push('grid-cell--empty');

            if (inSamePeer) classes.push('grid-cell--peer');
            if (isMatchingDigit) classes.push('grid-cell--match');
            if (isUnitComplete) classes.push('grid-cell--unit-complete');
            if (isFreshComplete && kind !== 'conflict')
              classes.push('animate-spider-complete');
            if (val === 0 && cellPruned.length > 0)
              classes.push('grid-cell--pruned');
            if (isSelected) classes.push('grid-cell--selected');

            const stateDesc =
              kind === 'fixed'
                ? `fixed ${val}`
                : kind === 'conflict'
                  ? `conflict ${val}`
                  : kind === 'ac3'
                    ? `deduced ${val}`
                    : kind === 'backtrack_assign'
                      ? `assigned ${val}`
                      : val !== 0
                        ? `entered ${val}`
                        : showHintVal
                          ? `hint ${solutionVal}`
                          : 'empty';

            return (
              <button
                key={`${r}-${c}`}
                ref={(el) => {
                  cellRefs.current[r][c] = el;
                }}
                type="button"
                role="gridcell"
                tabIndex={isTabStop ? 0 : -1}
                aria-selected={isSelected}
                aria-readonly={locked}
                aria-label={`Row ${r + 1} Column ${c + 1}, ${stateDesc}`}
                onClick={() => onSelect([r, c])}
                className={classes.join(' ')}
              >
                {/* Non-color geometric markers for colorblind safety */}
                {kind === 'fixed' && (
                  <span aria-hidden="true" className="cell-marker cell-marker--fixed" />
                )}
                {kind === 'ac3' && (
                  <span aria-hidden="true" className="cell-marker cell-marker--ac3" />
                )}
                {kind === 'backtrack_assign' && (
                  <span
                    aria-hidden="true"
                    className="cell-marker cell-marker--backtrack"
                  />
                )}
                {kind === 'conflict' && (
                  <span
                    aria-hidden="true"
                    className="cell-marker cell-marker--conflict"
                  />
                )}

                {val !== 0 ? (
                  <span
                    key={kind === 'fixed' ? 'fixed' : `v-${val}`}
                    className={
                      kind === 'fixed'
                        ? 'hud-text'
                        : 'hud-text animate-digit-enter'
                    }
                  >
                    {val}
                  </span>
                ) : showHintVal ? (
                  <span className="cell-hint">{solutionVal}</span>
                ) : cellDomain !== undefined ? (
                  <span aria-hidden="true" className="cell-domain-grid">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                      const isNewlyPruned = cellPruned.includes(d);
                      const inDomain = cellDomain.includes(d);
                      if (isNewlyPruned) {
                        return (
                          <span
                            key={d}
                            className="cell-cand cell-cand--pruned animate-prune-flash"
                          >
                            {d}
                          </span>
                        );
                      }
                      if (inDomain) {
                        return (
                          <span key={d} className="cell-cand cell-cand--available">
                            {d}
                          </span>
                        );
                      }
                      return (
                        <span key={d} className="cell-cand cell-cand--gone">
                          {d}
                        </span>
                      );
                    })}
                  </span>
                ) : null}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
