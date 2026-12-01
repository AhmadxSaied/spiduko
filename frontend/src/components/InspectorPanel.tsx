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

function formatHistoryEvent(snap: Snapshot, idx: number): {
  label: string;
  tone: 'emerald' | 'violet' | 'rose' | 'slate';
} {
  const step = snap.step;
  const ac3Match = /AC3 reduced cell x = (\d+), y = (\d+) with the value: (\d+)/.exec(step);
  if (ac3Match) {
    return {
      label: `AC3 Singleton (${Number(ac3Match[1]) + 1},${Number(ac3Match[2]) + 1}) = ${ac3Match[3]}`,
      tone: 'emerald',
    };
  }
  if (step.includes('ac3')) {
    return { label: 'Initial AC-3', tone: 'emerald' };
  }
  if (step === 'Assignment') {
    return { label: `Assign #${idx + 1}`, tone: 'violet' };
  }
  if (step === 'Assignment Failed') {
    return { label: 'Dead End', tone: 'rose' };
  }
  if (step === 'Backtrack') {
    return { label: 'Backtrack', tone: 'rose' };
  }
  return { label: step, tone: 'slate' };
}

function getPeerEliminatedDigits(board: Board, row: number, col: number): Set<number> {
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
  theme,
}) => {
  const isDark = theme === 'dark';

  const cardClass = isDark
    ? 'bg-slate-900/90 border-slate-800'
    : 'bg-white border-slate-200 shadow-xs';
  const subCardClass = isDark
    ? 'bg-slate-950/70 border-slate-800/80'
    : 'bg-slate-50 border-slate-200/80';

  const selR = selected?.[0] ?? 0;
  const selC = selected?.[1] ?? 0;
  const selKey = `${selR},${selC}`;
  const selVal = board[selR]?.[selC] ?? 0;
  const selDomain = domains[selKey] ?? [];
  const selPruned = prunedDomains[selKey] ?? [];
  const peerUsed = getPeerEliminatedDigits(board, selR, selC);

  const pillToneClass =
    statusPill.tone === 'emerald'
      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
      : statusPill.tone === 'rose'
        ? 'bg-rose-500/15 text-rose-400 border-rose-500/35'
        : statusPill.tone === 'sky'
          ? 'bg-sky-500/15 text-sky-400 border-sky-500/35'
          : isDark
            ? 'bg-slate-800 text-slate-300 border-slate-700'
            : 'bg-slate-100 text-slate-600 border-slate-300';

  const visibleHistory = snapshots
    .map((s, idx) => ({ snap: s, idx }))
    .slice(Math.max(0, snapIndex - 7), Math.max(8, snapIndex + 1));

  return (
    <aside className="w-full lg:w-[320px] shrink-0 flex flex-col gap-3">
      {/* Live Solver Stats Cards */}
      <div className={`rounded-2xl border p-3.5 flex flex-col gap-3 ${cardClass}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Activity className="w-3.5 h-3.5 text-sky-400" />
            <span>Telemetry</span>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${pillToneClass}`}
          >
            {statusPill.label}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className={`rounded-xl border px-3 py-2 ${subCardClass}`}>
            <div className="text-[11px] text-slate-400">Empty Cells</div>
            <div className="text-lg font-mono font-bold mt-0.5">{emptyCells}</div>
          </div>

          <div className={`rounded-xl border px-3 py-2 ${subCardClass}`}>
            <div className="text-[11px] text-slate-400">AC-3 Pruned</div>
            <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">
              {ac3PrunedCount}
            </div>
          </div>

          <div className={`rounded-xl border px-3 py-2 ${subCardClass}`}>
            <div className="text-[11px] text-slate-400">Backtracks</div>
            <div className="text-lg font-mono font-bold text-rose-400 mt-0.5">
              {backtracksCount}
            </div>
          </div>

          <div className={`rounded-xl border px-3 py-2 ${subCardClass}`}>
            <div className="text-[11px] text-slate-400">Solve Time</div>
            <div className="text-lg font-mono font-bold text-sky-400 mt-0.5">
              {solveTimeMs !== null ? `${solveTimeMs}ms` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Selected Cell Domain Inspector */}
      <div className={`rounded-2xl border p-3.5 flex flex-col gap-2.5 ${cardClass}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Cpu className="w-3.5 h-3.5 text-violet-400" />
            <span>Cell Domain</span>
          </div>
          <span className="text-xs font-mono font-semibold text-sky-400">
            R{selR + 1} • C{selC + 1}
          </span>
        </div>

        {selVal !== 0 ? (
          <div
            className={`rounded-xl border py-2.5 px-3 flex items-center justify-between ${subCardClass}`}
          >
            <span className="text-xs text-slate-400">Assigned</span>
            <span className="text-base font-mono font-bold text-sky-400">
              {selVal}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-9 gap-1">
            {DIGITS.map((d) => {
              const isNewlyPruned = selPruned.includes(d);
              const inDomain =
                selDomain.length > 0 ? selDomain.includes(d) : !peerUsed.has(d);
              const eliminatedByPeer = peerUsed.has(d) || !inDomain;

              return (
                <button
                  key={d}
                  type="button"
                  disabled={!canEditSelected || eliminatedByPeer}
                  onClick={() => onSelectDomainDigit(d)}
                  className={`h-8 rounded-lg font-mono text-xs font-semibold border transition flex items-center justify-center ${
                    isNewlyPruned
                      ? 'bg-rose-500/20 border-rose-500/50 text-rose-400 line-through animate-prune-flash'
                      : inDomain
                        ? isDark
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                        : isDark
                          ? 'bg-slate-950/50 border-slate-800/60 text-slate-600 line-through'
                          : 'bg-slate-100 border-slate-200 text-slate-400 line-through'
                  } disabled:cursor-default`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact Step History Feed */}
      <div className={`rounded-2xl border p-3.5 flex flex-col gap-2.5 ${cardClass}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <History className="w-3.5 h-3.5 text-emerald-400" />
            <span>Step Feed</span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            {snapshots.length > 0 ? `${snapIndex + 1}/${snapshots.length}` : '0/0'}
          </span>
        </div>

        <div className="flex flex-col gap-1 max-h-[190px] overflow-y-auto pr-0.5">
          {snapshots.length === 0 ? (
            <div
              className={`rounded-xl border py-4 px-3 flex items-center justify-center gap-2 text-xs text-slate-400 ${subCardClass}`}
            >
              <Layers className="w-3.5 h-3.5 opacity-60" />
              <span>No Trace</span>
            </div>
          ) : (
            visibleHistory.map(({ snap, idx }) => {
              const info = formatHistoryEvent(snap, idx);
              const isActive = idx === snapIndex;
              const dotClass =
                info.tone === 'emerald'
                  ? 'bg-emerald-400'
                  : info.tone === 'violet'
                    ? 'bg-violet-400'
                    : info.tone === 'rose'
                      ? 'bg-rose-400'
                      : 'bg-slate-400';

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onJumpSnapshot(idx)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-2 transition ${
                    isActive
                      ? isDark
                        ? 'bg-sky-500/15 border-sky-500/40 text-sky-200 font-medium'
                        : 'bg-sky-50 border-sky-300 text-sky-900 font-medium'
                      : isDark
                        ? 'bg-slate-950/50 border-slate-800/70 text-slate-300 hover:bg-slate-800/70'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
                    <span className="truncate">{info.label}</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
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
