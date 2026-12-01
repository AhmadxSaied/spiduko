import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eraser,
  Eye,
  Gamepad2,
  Grid3X3,
  Moon,
  RotateCcw,
  Shuffle,
  Sparkles,
  Sun,
  Wand2,
} from 'lucide-react';
import {
  generateGame,
  loadCustomBoard,
  makeUserMove,
  resetBoard,
  solveWithAi,
  startInteractiveGame,
} from './api';
import { InspectorPanel } from './components/InspectorPanel';
import { NumberPad } from './components/NumberPad';
import {
  PlaybackDock,
  PLAYBACK_SPEEDS,
  type PlaybackSpeed,
} from './components/PlaybackDock';
import { SudokuGrid } from './components/SudokuGrid';
import type {
  Board,
  CellVisualKind,
  DomainsMap,
  Snapshot,
  StatusPill,
  ThemeMode,
  UIMode,
} from './types';

const PRESET_EASY =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079';
const PRESET_HARD =
  '800000000003600000070090200050007000000045700000100030001000068008500010090000400';
const PRESET_CONFLICT =
  '550070000600195000098000060800060003400803001700020006060000280000419005000080079';

function createEmptyBoard(): Board {
  return Array.from({ length: 9 }, () => Array<number>(9).fill(0));
}

function cloneBoard(b: Board): Board {
  return b.map((row) => [...row]);
}

function parseBoardString(raw: string): Board | null {
  const cleaned = raw.trim().replace(/\./g, '0').replace(/\s+/g, '');
  if (!/^[0-9]{81}$/.test(cleaned)) return null;
  const board: Board = [];
  for (let r = 0; r < 9; r++) {
    const row: number[] = [];
    for (let c = 0; c < 9; c++) {
      row.push(Number(cleaned[r * 9 + c]));
    }
    board.push(row);
  }
  return board;
}

function classifyStep(step: string, isFinalSolved: boolean): string {
  if (isFinalSolved) return 'Solved';
  if (step.startsWith('AC3 reduced')) return 'AC3 Reduction';
  if (step.includes('ac3')) return 'Initial AC3';
  if (step === 'Assignment') return 'Assignment';
  if (step === 'Assignment Failed') return 'Dead End';
  if (step === 'Backtrack') return 'Backtrack';
  return step || 'Step';
}

function parseAc3Cell(step: string): [number, number] | null {
  const match = /AC3 reduced cell x = (\d+), y = (\d+)/.exec(step);
  if (!match) return null;
  return [Number(match[1]), Number(match[2])];
}

function isBoardComplete(board: Board): boolean {
  return board.length === 9 && board.every((row) => row.every((v) => v !== 0));
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [mode, setMode] = useState<UIMode>('ai_auto');
  const [board, setBoard] = useState<Board>(createEmptyBoard);
  const [initialBoard, setInitialBoard] = useState<Board>(createEmptyBoard);
  const [domains, setDomains] = useState<DomainsMap>({});
  const [solutionBoard, setSolutionBoard] = useState<Board | null>(null);
  const [selected, setSelected] = useState<[number, number] | null>([0, 0]);
  const [showSolution, setShowSolution] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);

  // Undo / Redo stacks for Custom Board & Play Live
  const [undoStack, setUndoStack] = useState<Board[]>([]);
  const [redoStack, setRedoStack] = useState<Board[]>([]);

  // Custom Board string input
  const [pasteInput, setPasteInput] = useState<string>('');

  // Playback & Telemetry state
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [snapIndex, setSnapIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [solveSucceeded, setSolveSucceeded] = useState<boolean>(false);
  const [solveTimeMs, setSolveTimeMs] = useState<number | null>(null);

  // Transient visual feedback
  const [conflictCell, setConflictCell] = useState<[number, number] | null>(null);
  const [liveStatus, setLiveStatus] = useState<StatusPill>({
    label: 'Ready',
    tone: 'slate',
  });
  const conflictTimerRef = useRef<number | null>(null);

  const isDark = theme === 'dark';

  const triggerConflict = useCallback(
    (row: number, col: number, pill: StatusPill) => {
      setConflictCell([row, col]);
      setLiveStatus(pill);
      if (conflictTimerRef.current !== null) {
        window.clearTimeout(conflictTimerRef.current);
      }
      conflictTimerRef.current = window.setTimeout(() => {
        setConflictCell(null);
      }, 650);
    },
    []
  );

  const clearPlayback = useCallback(() => {
    setIsPlaying(false);
    setSnapshots([]);
    setSnapIndex(0);
    setSolveSucceeded(false);
    setSolveTimeMs(null);
  }, []);

  const resetSolutionPreview = useCallback(() => {
    setSolutionBoard(null);
    setShowSolution(false);
  }, []);

  const clearHistory = useCallback(() => {
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  const applyServerState = useCallback(
    (res: { board: Board; initial_board: Board; domains: DomainsMap }) => {
      setBoard(res.board.length ? res.board : createEmptyBoard());
      setInitialBoard(
        res.initial_board.length ? res.initial_board : createEmptyBoard()
      );
      setDomains(res.domains ?? {});
    },
    []
  );

  // Initial load: AI Auto puzzle
  useEffect(() => {
    let mounted = true;
    generateGame()
      .then((res) => {
        if (!mounted) return;
        applyServerState(res);
      })
      .catch(() => {
        if (!mounted) return;
        setLiveStatus({ label: 'Conflict', tone: 'rose' });
      });
    return () => {
      mounted = false;
    };
  }, [applyServerState]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying || snapshots.length === 0) return;
    if (snapIndex >= snapshots.length - 1) {
      setIsPlaying(false);
      return;
    }
    const delay = Math.max(40, Math.round(500 / speed));
    const id = window.setTimeout(() => {
      setSnapIndex((prev) => Math.min(prev + 1, snapshots.length - 1));
    }, delay);
    return () => window.clearTimeout(id);
  }, [isPlaying, snapIndex, snapshots.length, speed]);

  // Precompute which cells were reduced by AC3 up to current snapshot
  const ac3CellsUpToCurrent = useMemo(() => {
    const set = new Set<string>();
    if (snapshots.length === 0) return set;
    for (let i = 0; i <= snapIndex && i < snapshots.length; i++) {
      const cell = parseAc3Cell(snapshots[i].step);
      if (cell) set.add(`${cell[0]},${cell[1]}`);
    }
    return set;
  }, [snapshots, snapIndex]);

  // Active board & domains
  const activeSnapshot = snapshots.length > 0 ? snapshots[snapIndex] : null;
  const prevSnapshot =
    snapshots.length > 0 && snapIndex > 0 ? snapshots[snapIndex - 1] : null;
  const displayBoard = activeSnapshot ? activeSnapshot.board : board;
  const displayDomains = activeSnapshot ? activeSnapshot.domains : domains;

  // Newly pruned digits between prevSnapshot and activeSnapshot
  const prunedDomains = useMemo<DomainsMap>(() => {
    if (!activeSnapshot || !prevSnapshot) return {};
    const diff: DomainsMap = {};
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (activeSnapshot.board[r]?.[c] !== 0) continue;
        const key = `${r},${c}`;
        const prevD = prevSnapshot.domains[key] ?? [];
        const currD = activeSnapshot.domains[key] ?? [];
        const removed = prevD.filter((d) => !currD.includes(d));
        if (removed.length > 0) diff[key] = removed;
      }
    }
    return diff;
  }, [activeSnapshot, prevSnapshot]);

  const isFinalSolved =
    activeSnapshot !== null &&
    solveSucceeded &&
    snapIndex === snapshots.length - 1 &&
    isBoardComplete(displayBoard);

  const stepLabel = activeSnapshot
    ? classifyStep(activeSnapshot.step, isFinalSolved)
    : '';

  // Telemetry KPIs
  const emptyCells = useMemo(() => {
    let count = 0;
    for (const row of displayBoard) {
      for (const v of row) {
        if (v === 0) count++;
      }
    }
    return count;
  }, [displayBoard]);

  const ac3PrunedCount = useMemo(() => {
    if (activeSnapshot) {
      let eliminated = 0;
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (activeSnapshot.board[r]?.[c] === 0) {
            const dLen = activeSnapshot.domains[`${r},${c}`]?.length ?? 9;
            eliminated += Math.max(0, 9 - dLen);
          }
        }
      }
      return eliminated;
    }
    let eliminated = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (displayBoard[r]?.[c] === 0) {
          const dom = displayDomains[`${r},${c}`];
          if (dom && dom.length < 9) {
            eliminated += 9 - dom.length;
          }
        }
      }
    }
    return eliminated;
  }, [activeSnapshot, displayBoard, displayDomains]);

  const backtracksCount = useMemo(() => {
    if (snapshots.length === 0) return 0;
    let count = 0;
    for (let i = 0; i <= snapIndex && i < snapshots.length; i++) {
      const s = snapshots[i].step;
      if (s === 'Backtrack' || s === 'Assignment Failed') count++;
    }
    return count;
  }, [snapshots, snapIndex]);

  const activeStatusPill: StatusPill = useMemo(() => {
    if (activeSnapshot) {
      if (isFinalSolved) return { label: 'Solved', tone: 'emerald' };
      if (
        activeSnapshot.step === 'Assignment Failed' ||
        activeSnapshot.step === 'Backtrack'
      ) {
        return { label: 'Conflict', tone: 'rose' };
      }
      if (!solveSucceeded && snapIndex === snapshots.length - 1) {
        return { label: 'Unsolvable', tone: 'rose' };
      }
      return { label: 'AC-3 Propagating', tone: 'sky' };
    }
    return liveStatus;
  }, [
    activeSnapshot,
    isFinalSolved,
    solveSucceeded,
    snapIndex,
    snapshots.length,
    liveStatus,
  ]);

  const handleModeSwitch = async (nextMode: UIMode) => {
    setMode(nextMode);
    clearPlayback();
    clearHistory();
    resetSolutionPreview();
    setLiveStatus({ label: 'Ready', tone: 'slate' });
    setConflictCell(null);
    setBusy(true);
    try {
      if (nextMode === 'ai_auto') {
        const res = await generateGame();
        applyServerState(res);
      } else if (nextMode === 'custom') {
        const empty = createEmptyBoard();
        setBoard(empty);
        setInitialBoard(empty);
        setDomains({});
      } else {
        const res = await startInteractiveGame();
        applyServerState(res);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleNewPuzzle = async () => {
    clearPlayback();
    clearHistory();
    resetSolutionPreview();
    setLiveStatus({ label: 'Ready', tone: 'slate' });
    setConflictCell(null);
    setBusy(true);
    try {
      const res =
        mode === 'play_live'
          ? await startInteractiveGame()
          : await generateGame();
      applyServerState(res);
      if (mode === 'custom') setMode('ai_auto');
    } finally {
      setBusy(false);
    }
  };

  const handleSolve = async () => {
    clearPlayback();
    setLiveStatus({ label: 'AC-3 Propagating', tone: 'sky' });
    setConflictCell(null);
    setBusy(true);
    try {
      if (mode === 'custom') {
        const loaded = await loadCustomBoard(board);
        if (!loaded.ok) {
          setLiveStatus({ label: 'Conflict', tone: 'rose' });
          return;
        }
        applyServerState(loaded);
      }
      const t0 = performance.now();
      const res = await solveWithAi();
      const elapsed = Math.max(1, Math.round(performance.now() - t0));
      setSolveTimeMs(elapsed);

      const snaps = res.snapshots ?? [];
      setSolveSucceeded(Boolean(res.ok));
      if (res.ok && res.solved_board) {
        setSolutionBoard(res.solved_board);
      }
      if (snaps.length > 0) {
        setSnapshots(snaps);
        setSnapIndex(0);
        setIsPlaying(true);
      } else if (!res.ok) {
        setLiveStatus({ label: 'Unsolvable', tone: 'rose' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleShowSolution = async () => {
    if (showSolution) {
      setShowSolution(false);
      return;
    }
    if (solutionBoard) {
      setShowSolution(true);
      return;
    }
    setBusy(true);
    try {
      if (mode === 'custom') {
        const loaded = await loadCustomBoard(board);
        if (!loaded.ok) {
          setLiveStatus({ label: 'Conflict', tone: 'rose' });
          return;
        }
      }
      const res = await solveWithAi();
      if (res.ok && res.solved_board) {
        setSolutionBoard(res.solved_board);
        setShowSolution(true);
        // Restore backend board state so Play Live / Solve AI stays in sync
        await resetBoard();
        if (mode === 'play_live') {
          for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
              const val = board[r]?.[c] ?? 0;
              if (val !== 0 && val !== (initialBoard[r]?.[c] ?? 0)) {
                await makeUserMove(r, c, val);
              }
            }
          }
        }
      } else {
        setLiveStatus({ label: 'Unsolvable', tone: 'rose' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    clearPlayback();
    clearHistory();
    setLiveStatus({ label: 'Ready', tone: 'slate' });
    setConflictCell(null);
    if (mode === 'custom') {
      const empty = createEmptyBoard();
      setBoard(empty);
      setInitialBoard(empty);
      setDomains({});
      return;
    }
    setBusy(true);
    try {
      const res = await resetBoard();
      if (res.ok) applyServerState(res);
    } finally {
      setBusy(false);
    }
  };

  const handleClearCustom = () => {
    clearPlayback();
    clearHistory();
    resetSolutionPreview();
    setLiveStatus({ label: 'Ready', tone: 'slate' });
    setConflictCell(null);
    const empty = createEmptyBoard();
    setBoard(empty);
    setInitialBoard(empty);
    setDomains({});
  };

  const handleLoadPreset = (presetStr: string) => {
    const parsed = parseBoardString(presetStr);
    if (!parsed) return;
    clearPlayback();
    clearHistory();
    resetSolutionPreview();
    setLiveStatus({ label: 'Ready', tone: 'slate' });
    setConflictCell(null);
    setBoard(parsed);
    setInitialBoard(createEmptyBoard());
    setDomains({});
  };

  const handleApplyPaste = () => {
    const parsed = parseBoardString(pasteInput);
    if (!parsed) {
      setLiveStatus({ label: 'Conflict', tone: 'rose' });
      return;
    }
    handleLoadPreset(pasteInput);
    setPasteInput('');
  };

  const handleCellInput = useCallback(
    async (row: number, col: number, value: number) => {
      if (snapshots.length > 0) return;

      if (mode === 'custom') {
        if (board[row][col] === value) return;
        resetSolutionPreview();
        setUndoStack((u) => [...u, cloneBoard(board)]);
        setRedoStack([]);
        setLiveStatus({ label: 'Ready', tone: 'slate' });
        setBoard((prev) =>
          prev.map((rVals, r) =>
            r === row ? rVals.map((v, c) => (c === col ? value : v)) : rVals
          )
        );
        return;
      }

      if (mode === 'play_live') {
        if (initialBoard[row]?.[col] !== 0) return;
        const snapshotBefore = cloneBoard(board);
        setBusy(true);
        try {
          const res = await makeUserMove(row, col, value);
          applyServerState(res);
          if (res.valid_rules === false) {
            triggerConflict(row, col, { label: 'Conflict', tone: 'rose' });
          } else {
            setUndoStack((u) => [...u, snapshotBefore]);
            setRedoStack([]);
            if (res.completed) {
              setLiveStatus({ label: 'Solved', tone: 'emerald' });
            } else if (res.solvable === false) {
              triggerConflict(row, col, { label: 'Dead End', tone: 'rose' });
            } else {
              setLiveStatus({ label: 'Ready', tone: 'slate' });
            }
          }
        } finally {
          setBusy(false);
        }
      }
    },
    [
      snapshots.length,
      mode,
      board,
      initialBoard,
      applyServerState,
      triggerConflict,
    ]
  );

  const handleUndo = async () => {
    if (undoStack.length === 0 || snapshots.length > 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, cloneBoard(board)]);
    if (mode === 'custom') {
      setBoard(prev);
      return;
    }
    if (mode === 'play_live') {
      setBoard(prev);
    }
  };

  const handleRedo = async () => {
    if (redoStack.length === 0 || snapshots.length > 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, cloneBoard(board)]);
    setBoard(next);
  };

  const isCellLocked = useCallback(
    (row: number, col: number): boolean => {
      if (snapshots.length > 0) return true;
      if (mode === 'ai_auto') return true;
      if (mode === 'play_live') return (initialBoard[row]?.[col] ?? 0) !== 0;
      return false;
    },
    [snapshots.length, mode, initialBoard]
  );

  const getCellKind = useCallback(
    (row: number, col: number): CellVisualKind => {
      if (conflictCell && conflictCell[0] === row && conflictCell[1] === col) {
        return 'conflict';
      }

      const val = displayBoard[row]?.[col] ?? 0;

      if (activeSnapshot) {
        const step = activeSnapshot.step;
        if (
          (step === 'Assignment Failed' || step === 'Backtrack') &&
          snapIndex > 0
        ) {
          const prevVal = snapshots[snapIndex - 1].board[row]?.[col] ?? 0;
          if (prevVal !== val) return 'conflict';
        }
        if ((initialBoard[row]?.[col] ?? 0) !== 0) return 'fixed';
        if (val === 0) return 'empty';
        if (ac3CellsUpToCurrent.has(`${row},${col}`)) return 'ac3';
        return 'backtrack_assign';
      }

      if (mode === 'custom') {
        return val !== 0 ? 'user' : 'empty';
      }

      if ((initialBoard[row]?.[col] ?? 0) !== 0) return 'fixed';
      if (val !== 0) return 'user';
      return 'empty';
    },
    [
      conflictCell,
      displayBoard,
      activeSnapshot,
      snapIndex,
      snapshots,
      initialBoard,
      ac3CellsUpToCurrent,
      mode,
    ]
  );

  const cycleSpeed = () => {
    const idx = PLAYBACK_SPEEDS.indexOf(speed);
    setSpeed(PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length]);
  };

  const selectedLocked = selected
    ? isCellLocked(selected[0], selected[1])
    : true;

  return (
    <div
      className={`min-h-screen transition-colors flex flex-col items-center px-4 py-5 gap-4 ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Top Header Bar */}
      <header
        className={`w-full max-w-[920px] rounded-2xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 ${
          isDark
            ? 'bg-slate-900/90 border-slate-800 shadow-lg shadow-black/30'
            : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span className="text-sm sm:text-base font-bold tracking-tight">
            Sudoku CSP Studio
          </span>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border ${
              isDark
                ? 'bg-sky-500/10 border-sky-500/30 text-sky-400'
                : 'bg-sky-50 border-sky-200 text-sky-700'
            }`}
          >
            AC-3 + MAC
          </span>
        </div>

        {/* 3-Tab Mode Switcher */}
        <nav
          aria-label="Game Modes"
          className={`inline-flex items-center p-1 rounded-xl border ${
            isDark
              ? 'bg-slate-950 border-slate-800'
              : 'bg-slate-100 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => handleModeSwitch('ai_auto')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              mode === 'ai_auto'
                ? 'bg-sky-500 text-slate-950 shadow-xs'
                : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Auto</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('custom')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              mode === 'custom'
                ? 'bg-sky-500 text-slate-950 shadow-xs'
                : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>Custom Board</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('play_live')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              mode === 'play_live'
                ? 'bg-sky-500 text-slate-950 shadow-xs'
                : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Play Live</span>
          </button>
        </nav>

        {/* Right Header Controls: Show Solution + Theme */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            disabled={busy}
            aria-checked={showSolution}
            onClick={handleToggleShowSolution}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition disabled:opacity-50 ${
              showSolution
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                : isDark
                  ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Show Solution</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label="Toggle Theme"
            className={`p-2 rounded-xl border transition ${
              isDark
                ? 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Two-Column Studio Stage */}
      <main className="w-full max-w-[920px] flex flex-col lg:flex-row items-center lg:items-start justify-center gap-5">
        {/* Left / Center Stage */}
        <section className="w-full max-w-[540px] flex flex-col items-center gap-3">
          {/* Action Strip */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {mode !== 'custom' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleNewPuzzle}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition disabled:opacity-50 ${
                    isDark
                      ? 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
                      : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5 text-sky-400" />
                  <span>New Puzzle</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleClearCustom}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition disabled:opacity-50 ${
                    isDark
                      ? 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-200'
                      : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5 text-slate-400" />
                  <span>Clear</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleSolve}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-semibold text-emerald-400 transition disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{mode === 'custom' ? 'Load & Solve' : 'Solve AI'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleReset}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition disabled:opacity-50 ${
                  isDark
                    ? 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
                    : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Custom Board Quick-Load Presets + 81-char Paste */}
          {mode === 'custom' && (
            <div
              className={`w-full rounded-xl border p-2.5 flex flex-wrap items-center justify-between gap-2 ${
                isDark
                  ? 'bg-slate-900/80 border-slate-800'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleLoadPreset(PRESET_EASY)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-semibold text-emerald-400 transition"
                >
                  Easy
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadPreset(PRESET_HARD)}
                  className="px-2.5 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-[11px] font-semibold text-violet-400 transition"
                >
                  Hard
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadPreset(PRESET_CONFLICT)}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[11px] font-semibold text-rose-400 transition"
                >
                  Invalid Conflict
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-1 min-w-[190px]">
                <input
                  type="text"
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  placeholder="Paste 81-char string"
                  className={`flex-1 px-2.5 py-1 rounded-lg border text-xs font-mono outline-none ${
                    isDark
                      ? 'bg-slate-950 border-slate-800 text-slate-200 placeholder:text-slate-600 focus:border-sky-500'
                      : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-sky-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleApplyPaste}
                  className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-semibold transition"
                >
                  Apply
                </button>
              </div>
            </div>
          )}

          {/* 540x540 9x9 Sudoku Grid */}
          <SudokuGrid
            board={displayBoard}
            solutionBoard={solutionBoard}
            showSolution={showSolution}
            selected={selected}
            onSelect={setSelected}
            onCellInput={handleCellInput}
            getCellKind={getCellKind}
            isCellLocked={isCellLocked}
            theme={theme}
          />

          {/* On-Screen Number Pad */}
          <NumberPad
            board={displayBoard}
            disabled={busy || selectedLocked || selected === null}
            canUndo={undoStack.length > 0 && snapshots.length === 0}
            canRedo={redoStack.length > 0 && snapshots.length === 0}
            onDigit={(d) => {
              if (selected) handleCellInput(selected[0], selected[1], d);
            }}
            onErase={() => {
              if (selected) handleCellInput(selected[0], selected[1], 0);
            }}
            onUndo={handleUndo}
            onRedo={handleRedo}
            theme={theme}
          />
        </section>

        {/* Right Side Inspector & Telemetry Panel */}
        <InspectorPanel
          board={displayBoard}
          domains={displayDomains}
          prunedDomains={prunedDomains}
          selected={selected}
          emptyCells={emptyCells}
          ac3PrunedCount={ac3PrunedCount}
          backtracksCount={backtracksCount}
          solveTimeMs={solveTimeMs}
          statusPill={activeStatusPill}
          snapshots={snapshots}
          snapIndex={snapIndex}
          onJumpSnapshot={(idx) => {
            setIsPlaying(false);
            setSnapIndex(idx);
          }}
          canEditSelected={!selectedLocked && !busy && snapshots.length === 0}
          onSelectDomainDigit={(d) => {
            if (selected) handleCellInput(selected[0], selected[1], d);
          }}
          theme={theme}
        />
      </main>

      {/* Bottom Playback Timeline Bar (Always Visible) */}
      <PlaybackDock
        snapshots={snapshots}
        currentIndex={snapIndex}
        isPlaying={isPlaying}
        speed={speed}
        stepLabel={stepLabel}
        onTogglePlay={() => {
          if (snapIndex >= snapshots.length - 1) {
            setSnapIndex(0);
            setIsPlaying(true);
          } else {
            setIsPlaying((p) => !p);
          }
        }}
        onStepBack={() => {
          setIsPlaying(false);
          setSnapIndex((i) => Math.max(0, i - 1));
        }}
        onStepForward={() => {
          setIsPlaying(false);
          setSnapIndex((i) => Math.min(snapshots.length - 1, i + 1));
        }}
        onJumpStart={() => {
          setIsPlaying(false);
          setSnapIndex(0);
        }}
        onJumpEnd={() => {
          setIsPlaying(false);
          setSnapIndex(Math.max(0, snapshots.length - 1));
        }}
        onScrub={(idx) => {
          setIsPlaying(false);
          setSnapIndex(idx);
        }}
        onCycleSpeed={cycleSpeed}
        theme={theme}
      />
    </div>
  );
}
