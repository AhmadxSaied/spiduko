import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eraser,
  Eye,
  Gamepad2,
  Grid3X3,
  RotateCcw,
  Shuffle,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  generateGame,
  generatePreset,
  loadCustomBoard,
  makeUserMove,
  resetBoard,
  solveWithAi,
  startInteractiveGame,
  type PresetDifficulty,
} from './api';
import { InspectorPanel } from './components/InspectorPanel';
import { NumberPad } from './components/NumberPad';
import {
  PlaybackDock,
  PLAYBACK_SPEEDS,
  type PlaybackSpeed,
} from './components/PlaybackDock';
import { SpiderEmblem, SpiderWebBackdrop } from './components/SpiderWebBackdrop';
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

const KEYFRAME_INTERVAL = 200;

interface SnapshotKeyframe {
  index: number;
  board: Board;
  domains: DomainsMap;
}

function createEmptyBoard(): Board {
  return Array.from({ length: 9 }, () => Array<number>(9).fill(0));
}

function cloneBoard(b: Board): Board {
  return b.map((row) => [...row]);
}

function cloneDomains(d: DomainsMap): DomainsMap {
  const copy: DomainsMap = {};
  for (const [k, v] of Object.entries(d)) {
    copy[k] = [...v];
  }
  return copy;
}

function applySnapshotDiff(
  targetBoard: Board,
  targetDomains: DomainsMap,
  snap: Snapshot
): void {
  for (const [r, c, val] of snap.board_diffs) {
    targetBoard[r][c] = val;
  }
  for (const [key, vals] of Object.entries(snap.domain_diffs)) {
    targetDomains[key] = [...vals];
  }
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
  if (step.startsWith('AC3 eliminated')) return 'AC3 Elimination';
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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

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
    const rawDelay = 500 / speed;
    const stepStride = rawDelay < 40 ? Math.max(1, Math.round((40 * speed) / 500)) : 1;
    const delay = Math.max(16, Math.round(rawDelay * stepStride));
    const id = window.setTimeout(() => {
      setSnapIndex((prev) => Math.min(prev + stepStride, snapshots.length - 1));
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

  // Build keyframes (every 200 snapshots) once when snapshots load
  const snapshotKeyframes = useMemo<SnapshotKeyframe[]>(() => {
    if (snapshots.length === 0) return [];
    const keyframes: SnapshotKeyframe[] = [];
    const runningBoard = createEmptyBoard();
    const runningDomains: DomainsMap = {};
    for (let i = 0; i < snapshots.length; i++) {
      applySnapshotDiff(runningBoard, runningDomains, snapshots[i]);
      if (i % KEYFRAME_INTERVAL === 0) {
        keyframes.push({
          index: i,
          board: cloneBoard(runningBoard),
          domains: cloneDomains(runningDomains),
        });
      }
    }
    return keyframes;
  }, [snapshots]);

  // Reconstruct active and previous snapshot state from nearest earlier keyframe
  const { activeBoard, activeDomains, prevBoard, prevDomains } = useMemo(() => {
    if (snapshots.length === 0 || snapshotKeyframes.length === 0) {
      return {
        activeBoard: null as Board | null,
        activeDomains: null as DomainsMap | null,
        prevBoard: null as Board | null,
        prevDomains: null as DomainsMap | null,
      };
    }
    const clampedIdx = Math.min(Math.max(0, snapIndex), snapshots.length - 1);
    const kfIdx = Math.floor(clampedIdx / KEYFRAME_INTERVAL);
    const kf = snapshotKeyframes[kfIdx];
    const currBoard = cloneBoard(kf.board);
    const currDomains = cloneDomains(kf.domains);

    let pBoard: Board | null = null;
    let pDomains: DomainsMap | null = null;

    if (clampedIdx > kf.index) {
      for (let i = kf.index + 1; i < clampedIdx; i++) {
        applySnapshotDiff(currBoard, currDomains, snapshots[i]);
      }
      pBoard = cloneBoard(currBoard);
      pDomains = cloneDomains(currDomains);
      applySnapshotDiff(currBoard, currDomains, snapshots[clampedIdx]);
    } else if (clampedIdx > 0) {
      // clampedIdx === kf.index > 0: reconstruct previous state from previous keyframe
      const prevKf = snapshotKeyframes[kfIdx - 1];
      const tmpBoard = cloneBoard(prevKf.board);
      const tmpDomains = cloneDomains(prevKf.domains);
      for (let i = prevKf.index + 1; i < clampedIdx; i++) {
        applySnapshotDiff(tmpBoard, tmpDomains, snapshots[i]);
      }
      pBoard = tmpBoard;
      pDomains = tmpDomains;
    }

    return {
      activeBoard: currBoard,
      activeDomains: currDomains,
      prevBoard: pBoard,
      prevDomains: pDomains,
    };
  }, [snapshots, snapshotKeyframes, snapIndex]);

  // Active board & domains
  const activeSnapshot = snapshots.length > 0 ? snapshots[snapIndex] : null;
  const displayBoard = activeBoard ?? board;
  const displayDomains = activeDomains ?? domains;

  // Newly pruned digits between prevSnapshot and activeSnapshot
  const prunedDomains = useMemo<DomainsMap>(() => {
    if (!activeSnapshot || !activeBoard || !prevDomains || !activeDomains) {
      return {};
    }
    const diff: DomainsMap = {};
    for (const key of Object.keys(activeSnapshot.domain_diffs)) {
      const [rStr, cStr] = key.split(',');
      const r = Number(rStr);
      const c = Number(cStr);
      if (activeBoard[r]?.[c] !== 0) continue;
      const prevD = prevDomains[key] ?? [];
      const currD = activeDomains[key] ?? [];
      const removed = prevD.filter((d) => !currD.includes(d));
      if (removed.length > 0) diff[key] = removed;
    }
    return diff;
  }, [activeSnapshot, activeBoard, prevDomains, activeDomains]);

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
    if (activeBoard && activeDomains) {
      let eliminated = 0;
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (activeBoard[r]?.[c] === 0) {
            const dLen = activeDomains[`${r},${c}`]?.length ?? 9;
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
  }, [activeBoard, activeDomains, displayBoard, displayDomains]);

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

  const applyCustomBoardDraft = (parsed: Board) => {
    clearPlayback();
    clearHistory();
    resetSolutionPreview();
    setLiveStatus({ label: 'Ready', tone: 'slate' });
    setConflictCell(null);
    setBoard(parsed);
    setInitialBoard(createEmptyBoard());
    setDomains({});
  };

  const handleGeneratePreset = async (difficulty: PresetDifficulty) => {
    setBusy(true);
    try {
      const res = await generatePreset(difficulty);
      if (res.ok && res.board.length === 9) {
        applyCustomBoardDraft(res.board);
      }
    } catch {
      setLiveStatus({ label: 'Unsolvable', tone: 'rose' });
    } finally {
      setBusy(false);
    }
  };

  const handleApplyPaste = () => {
    const parsed = parseBoardString(pasteInput);
    if (!parsed) {
      setLiveStatus({ label: 'Conflict', tone: 'rose' });
      return;
    }
    applyCustomBoardDraft(parsed);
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
          snapIndex > 0 &&
          prevBoard
        ) {
          const prevVal = prevBoard[row]?.[col] ?? 0;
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
      prevBoard,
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
      data-theme={theme}
      className="app-shell flex flex-col items-center gap-4"
    >
      <SpiderWebBackdrop />

      {/* Top Header Bar */}
      <header className="app-foreground hud-panel w-full max-w-[var(--layout-max-w)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <SpiderEmblem statusTone={activeStatusPill.tone} is2099={isDark} />
          <span className="text-base sm:text-lg font-extrabold tracking-tight hud-text">
            {isDark ? 'Sudoku 2099' : 'Sudoku Miles'}
          </span>
          <span className="hud-chip-cobalt px-2.5 py-1 rounded-[var(--radius-sm)] text-sm font-mono font-bold">
            AC-3 + MAC
          </span>
        </div>

        {/* 3-Tab Mode Switcher */}
        <div
          role="tablist"
          aria-label="Game Modes"
          className="hud-tablist inline-flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'ai_auto'}
            onClick={() => handleModeSwitch('ai_auto')}
            className="hud-tab hud-focus flex items-center gap-2 px-3.5"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>AI Auto</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'custom'}
            onClick={() => handleModeSwitch('custom')}
            className="hud-tab hud-focus flex items-center gap-2 px-3.5"
          >
            <Grid3X3 className="w-4 h-4 shrink-0" />
            <span>Custom Board</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'play_live'}
            onClick={() => handleModeSwitch('play_live')}
            className="hud-tab hud-focus flex items-center gap-2 px-3.5"
          >
            <Gamepad2 className="w-4 h-4 shrink-0" />
            <span>Play Live</span>
          </button>
        </div>

        {/* Right Header Controls: Show Solution + Theme */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="switch"
            disabled={busy}
            aria-checked={showSolution}
            onClick={handleToggleShowSolution}
            className={`hud-btn hud-focus inline-flex items-center gap-2 px-3.5 ${
              showSolution ? 'hud-btn--amber-active' : 'hud-btn--muted'
            }`}
          >
            <Eye className="w-4 h-4 shrink-0" />
            <span>Show Solution</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={
              isDark ? 'Switch to Miles Morales Suit Theme' : 'Switch to Spider-Man 2099 Suit Theme'
            }
            className="hud-btn hud-btn--muted hud-focus inline-flex items-center gap-2 px-3.5"
          >
            <Zap
              className={`w-4 h-4 shrink-0 ${
                isDark ? 'text-[var(--accent-cobalt)]' : 'text-[var(--accent-crimson)]'
              }`}
            />
            <span>{isDark ? '2099' : 'Miles'}</span>
          </button>
        </div>
      </header>

      {/* Two-Column Studio Stage */}
      <main className="app-foreground w-full max-w-[var(--layout-max-w)] flex flex-col lg:flex-row items-center lg:items-start justify-center gap-6">
        {/* Left / Center Stage */}
        <section className="w-full max-w-[var(--board-max-w)] flex flex-col items-center gap-3">
          {/* Action Strip */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {mode !== 'custom' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleNewPuzzle}
                  className="hud-btn hud-focus inline-flex items-center gap-2 px-4"
                >
                  <Shuffle className="w-4 h-4 shrink-0 text-[var(--accent-cobalt)]" />
                  <span>New Puzzle</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleClearCustom}
                  className="hud-btn hud-btn--danger-hover hud-focus inline-flex items-center gap-2 px-4"
                >
                  <Eraser className="w-4 h-4 shrink-0" />
                  <span>Clear</span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleSolve}
                className="hud-btn hud-btn--cobalt-soft hud-focus inline-flex items-center gap-2 px-4 font-bold"
              >
                <Wand2 className="w-4 h-4 shrink-0" />
                <span>{mode === 'custom' ? 'Load & Solve' : 'Solve AI'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleReset}
                className="hud-btn hud-btn--danger-hover hud-focus inline-flex items-center gap-2 px-4"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Custom Board Quick-Load Presets + 81-char Paste */}
          {mode === 'custom' && (
            <div className="hud-panel w-full p-3 flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleGeneratePreset('easy')}
                  disabled={busy}
                  className="hud-btn hud-btn--emerald-soft hud-focus inline-flex items-center justify-center px-3 font-bold"
                >
                  Easy
                </button>
                <button
                  type="button"
                  onClick={() => handleGeneratePreset('intermediate')}
                  disabled={busy}
                  className="hud-btn hud-btn--cobalt-soft hud-focus inline-flex items-center justify-center px-3 font-bold"
                >
                  Intermediate
                </button>
                <button
                  type="button"
                  onClick={() => handleGeneratePreset('hard')}
                  disabled={busy}
                  className="hud-btn hud-btn--violet-soft hud-focus inline-flex items-center justify-center px-3 font-bold"
                >
                  Hard
                </button>
                <button
                  type="button"
                  onClick={() => handleGeneratePreset('conflict')}
                  disabled={busy}
                  className="hud-btn hud-btn--crimson-soft hud-focus inline-flex items-center justify-center px-3 font-bold"
                >
                  Invalid Conflict
                </button>
              </div>

              <div className="w-full flex items-center gap-2">
                <input
                  type="text"
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleApplyPaste();
                    }
                  }}
                  placeholder="Paste 81-char string"
                  aria-label="Paste 81-character Sudoku string"
                  className="hud-input hud-focus min-w-0 flex-1 px-3 font-mono tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleApplyPaste}
                  className="hud-btn hud-btn--cobalt-solid hud-focus shrink-0 inline-flex items-center justify-center px-4 font-bold"
                >
                  Apply
                </button>
              </div>
            </div>
          )}

          {/* 540x540 9x9 Sudoku Grid */}
          <SudokuGrid
            board={displayBoard}
            domains={activeSnapshot ? displayDomains : {}}
            prunedDomains={prunedDomains}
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
            showControlsHint={mode !== 'ai_auto' && snapshots.length === 0}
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
