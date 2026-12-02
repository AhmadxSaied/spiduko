import React from 'react';
import { Activity, Cpu, History, Layers } from 'lucide-react';
import type { Board, DomainsMap, Snapshot, StatusPill, ThemeMode } from '../types';

interface InspectorPanelProps {
  board: Board;
  domains: DomainsMap;
  prunedDomains: DomainsMap;
  selected: [number, number] | null;
  emptyCells: number;
  ac3PrunedCount: number;
  backtracksCount: number;
  solveTimeMs: number | null;
  statusPill: StatusPill;
  snapshots: Snapshot[];
  snapIndex: number;
  onJumpSnapshot: (index: number) => void;
  canEditSelected: boolean;
  onSelectDomainDigit: (digit: number) => void;
  theme: ThemeMode;
}

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function formatHistoryEvent(
  snap: Snapshot,
  idx: number
): {
  label: string;
  marker: string;
  toneClass: string;
} {
  const step = snap.step;
  const elimMatch = /AC3 eliminated (\d+) from \((\d+), (\d+)\)/.exec(step);
  if (elimMatch) {
    return {
      label: `Elim (${Number(elimMatch[2]) + 1},${Number(elimMatch[3]) + 1}) ≠ ${elimMatch[1]}`,
      marker: '⊘',
      toneClass: 'text-[var(--accent-emerald)]',
    };
  }
  const ac3Match = /AC3 reduced cell x = (\d+), y = (\d+) with the value: (\d+)/.exec(
    step
  );
  if (ac3Match) {
    return {
      label: `AC3 (${Number(ac3Match[1]) + 1},${Number(ac3Match[2]) + 1}) = ${ac3Match[3]}`,
      marker: '◆',
      toneClass: 'text-[var(--accent-emerald)]',
    };
  }
  if (step.includes('ac3')) {
    return {
      label: 'Initial AC-3',
      marker: '◆',
      toneClass: 'text-[var(--accent-emerald)]',
    };
  }
  if (step === 'Assignment') {
    return {
      label: `Assign #${idx + 1}`,
      marker: '●',
      toneClass: 'text-[var(--accent-violet)]',
    };
  }
  if (step === 'Assignment Failed') {
    return {
      label: 'Dead End',
      marker: '▲',
      toneClass: 'text-[var(--accent-crimson)]',
    };
  }
  if (step === 'Backtrack') {
    return {
      label: 'Backtrack',
      marker: '▲',
      toneClass: 'text-[var(--accent-crimson)]',
    };
  }
  return {
    label: step,
    marker: '■',
    toneClass: 'text-[var(--text-muted)]',
  };
}

function getPeerEliminatedDigits(
  board: Board,
  row: number,
  col: number
): Set<number> {
  const used = new Set<number>();
  if (board.length !== 9) return used;
  for (let i = 0; i < 9; i++) {
    if (board[row][i] !== 0) used.add(board[row][i]);
    if (board[i][col] !== 0) used.add(board[i][col]);
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r++) {
    for (let c = bc; c < bc + 3; c++) {
      if (board[r][c] !== 0) used.add(board[r][c]);
    }
  }
  return used;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  board,
  domains,
  prunedDomains,
  selected,
  emptyCells,
  ac3PrunedCount,
  backtracksCount,
  solveTimeMs,
  statusPill,
  snapshots,
  snapIndex,
  onJumpSnapshot,
  canEditSelected,
  onSelectDomainDigit,
  theme: _theme,
}) => {
  const selR = selected?.[0] ?? 0;
  const selC = selected?.[1] ?? 0;
  const selKey = `${selR},${selC}`;
  const selVal = board[selR]?.[selC] ?? 0;
  const selDomain = domains[selKey] ?? [];
  const selPruned = prunedDomains[selKey] ?? [];
  const peerUsed = getPeerEliminatedDigits(board, selR, selC);

  const statusMeta =
    statusPill.tone === 'emerald'
      ? { pillClass: 'status-pill status-pill--emerald', glyph: '✓' }
      : statusPill.tone === 'rose'
        ? { pillClass: 'status-pill status-pill--crimson', glyph: '▲' }
        : statusPill.tone === 'sky'
          ? { pillClass: 'status-pill status-pill--cobalt', glyph: '◆' }
          : { pillClass: 'status-pill status-pill--neutral', glyph: '●' };

  const visibleHistory = snapshots
    .map((s, idx) => ({ snap: s, idx }))
    .slice(Math.max(0, snapIndex - 7), Math.max(8, snapIndex + 1));

  return (
    <aside className="w-full max-w-[var(--board-max-w)] lg:w-[var(--inspector-w)] shrink-0 flex flex-col gap-3">
      {/* Live Solver Telemetry */}
      <div className="hud-panel p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)] hud-text">
            <Activity className="w-4 h-4 shrink-0 text-[var(--accent-cobalt)]" />
            <span>Telemetry</span>
          </div>
          <span
            className={`${statusMeta.pillClass} inline-flex items-center gap-1.5 px-3 py-1`}
          >
            <span aria-hidden="true">{statusMeta.glyph}</span>
            <span>{statusPill.label}</span>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="hud-subpanel px-3 py-2.5">
            <div className="text-sm text-[var(--text-muted)]">Empty Cells</div>
            <div className="text-2xl font-mono font-bold tabular-nums mt-0.5 text-[var(--text-primary)] hud-text">
              {emptyCells}
            </div>
          </div>

          <div className="hud-subpanel px-3 py-2.5">
            <div className="text-sm text-[var(--text-muted)]">AC-3 Pruned</div>
            <div className="text-2xl font-mono font-bold tabular-nums mt-0.5 text-[var(--accent-emerald)] hud-text">
              {ac3PrunedCount}
            </div>
          </div>

          <div className="hud-subpanel px-3 py-2.5">
            <div className="text-sm text-[var(--text-muted)]">Backtracks</div>
            <div className="text-2xl font-mono font-bold tabular-nums mt-0.5 text-[var(--accent-crimson)] hud-text">
              {backtracksCount}
            </div>
          </div>

          <div className="hud-subpanel px-3 py-2.5">
            <div className="text-sm text-[var(--text-muted)]">Solve Time</div>
            <div className="text-2xl font-mono font-bold tabular-nums mt-0.5 text-[var(--accent-cobalt)] hud-text">
              {solveTimeMs !== null ? `${solveTimeMs}ms` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Selected Cell Domain Inspector */}
      <div className="hud-panel p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)] hud-text">
            <Cpu className="w-4 h-4 shrink-0 text-[var(--accent-violet)]" />
            <span>Cell Domain</span>
          </div>
          <span className="text-sm font-mono font-bold tabular-nums text-[var(--accent-cobalt)]">
            R{selR + 1} • C{selC + 1}
          </span>
        </div>

        {selVal !== 0 ? (
          <div className="hud-subpanel py-3 px-3.5 flex items-center justify-between">
            <span className="text-sm text-[var(--text-muted)]">Assigned Value</span>
            <span className="text-2xl font-mono font-bold tabular-nums text-[var(--accent-cobalt)] hud-text">
              {selVal}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-5 gap-2">
            {DIGITS.map((d) => {
              const isNewlyPruned = selPruned.includes(d);
              const inDomain =
                selDomain.length > 0 ? selDomain.includes(d) : !peerUsed.has(d);
              const eliminatedByPeer = peerUsed.has(d) || !inDomain;

              const chipClass = isNewlyPruned
                ? 'domain-chip domain-chip--pruned animate-prune-flash'
                : inDomain
                  ? 'domain-chip domain-chip--available'
                  : 'domain-chip domain-chip--eliminated';

              return (
                <button
                  key={d}
                  type="button"
                  disabled={!canEditSelected || eliminatedByPeer}
                  onClick={() => onSelectDomainDigit(d)}
                  aria-label={
                    isNewlyPruned
                      ? `Digit ${d}, pruned`
                      : inDomain
                        ? `Select domain digit ${d}`
                        : `Digit ${d}, eliminated`
                  }
                  className={`${chipClass} hud-focus font-mono tabular-nums flex items-center justify-center`}
                >
                  <span>{d}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact Step History Feed */}
      <div className="hud-panel p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)] hud-text">
            <History className="w-4 h-4 shrink-0 text-[var(--accent-emerald)]" />
            <span>Step Feed</span>
          </div>
          <span className="text-sm font-mono tabular-nums text-[var(--text-muted)]">
            {snapshots.length > 0 ? `${snapIndex + 1}/${snapshots.length}` : '0/0'}
          </span>
        </div>

        <div className="flex flex-col gap-2 max-h-[15rem] overflow-y-auto pr-0.5">
          {snapshots.length === 0 ? (
            <div className="hud-subpanel py-4 px-3 flex items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
              <Layers className="w-4 h-4 opacity-70" />
              <span>No Trace Yet</span>
            </div>
          ) : (
            visibleHistory.map(({ snap, idx }) => {
              const info = formatHistoryEvent(snap, idx);
              const isActive = idx === snapIndex;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onJumpSnapshot(idx)}
                  className={`step-item hud-focus px-3 py-2 flex items-center justify-between gap-2 ${
                    isActive ? 'step-item--active' : ''
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      aria-hidden="true"
                      className={`shrink-0 font-bold ${info.toneClass}`}
                    >
                      {info.marker}
                    </span>
                    <span className="truncate font-medium">{info.label}</span>
                  </span>
                  <span className="text-sm font-mono tabular-nums shrink-0 text-[var(--text-muted)]">
                    #{idx + 1}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
};
