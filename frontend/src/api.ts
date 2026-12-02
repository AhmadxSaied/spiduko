import type {
  Board,
  GameStateResponse,
  MoveResponse,
  SolveResponse,
} from './types';

const API_BASE = 'http://localhost:8000/api/game';

async function postJson<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function generateGame(): Promise<GameStateResponse> {
  return postJson<GameStateResponse>('/generate');
}

export type PresetDifficulty = 'easy' | 'intermediate' | 'hard' | 'conflict';

export async function generatePreset(
  difficulty: PresetDifficulty
): Promise<{ ok: boolean; board: Board }> {
  return postJson<{ ok: boolean; board: Board }>('/preset', { difficulty });
}

export async function loadCustomBoard(board: Board): Promise<GameStateResponse> {
  return postJson<GameStateResponse>('/custom', { board });
}

export async function startInteractiveGame(
  board?: Board
): Promise<GameStateResponse> {
  return postJson<GameStateResponse>(
    '/interactive',
    board ? { board } : undefined
  );
}

export async function makeUserMove(
  row: number,
  col: number,
  value: number
): Promise<MoveResponse> {
  return postJson<MoveResponse>('/move', { row, col, value });
}

export async function solveWithAi(): Promise<SolveResponse> {
  return postJson<SolveResponse>('/solve');
}

export async function resetBoard(): Promise<GameStateResponse> {
  return postJson<GameStateResponse>('/reset');
}

export async function getGameState(): Promise<GameStateResponse> {
  const res = await fetch(`${API_BASE}/state`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json() as Promise<GameStateResponse>;
}
