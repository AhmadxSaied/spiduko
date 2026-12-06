export type UIMode = 'ai_auto' | 'custom' | 'play_live';
export type ThemeMode = 'dark' | 'light';

export type Board = number[][];
export type DomainsMap = Record<string, number[]>;

export type BoardDiff = [number, number, number];

export interface Snapshot {
  step: string;
  board_diffs: BoardDiff[];
  domain_diffs: DomainsMap;
}

export interface GameStateResponse {
  ok?: boolean;
  error?: string;
  mode: string;
  board: Board;
  initial_board: Board;
  domains: DomainsMap;
}

export interface MoveResponse extends GameStateResponse {
  valid_rules?: boolean;
  solvable?: boolean;
  completed?: boolean;
  message?: string;
}

export interface SolveResponse {
  ok: boolean;
  error?: string;
  solved_board?: Board;
  snapshots?: Snapshot[];
}

export type CellVisualKind =
  | 'fixed'
  | 'user'
  | 'ac3'
  | 'backtrack_assign'
  | 'conflict'
  | 'empty';

export type StatusPill =
  | { label: 'Ready'; tone: 'slate' }
  | { label: 'AC-3 Propagating'; tone: 'sky' }
  | { label: 'Solved'; tone: 'emerald' }
  | { label: 'Conflict'; tone: 'rose' }
  | { label: 'Dead End'; tone: 'rose' }
  | { label: 'Unsolvable'; tone: 'rose' };
