import type { GameMode, GameState, Piece, PieceKind, Team } from './types';
import type { Topology } from '../topology/types';

/** 未完成对局的存档键（设计文档 12 章 / 验收 M2-06） */
export const SAVE_KEY = 'srxq.save';
const SAVE_VERSION = 1;

export type SavedAiLevel = 'easy' | 'normal' | 'hard';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LoadedGame {
  state: GameState;
  aiLevel: SavedAiLevel | null;
}

const TEAMS: readonly Team[] = ['red', 'black', 'white'];
const KINDS: readonly PieceKind[] = [
  'general',
  'advisor',
  'elephant',
  'horse',
  'chariot',
  'cannon',
  'pawn',
];
const AI_LEVELS: readonly string[] = ['easy', 'normal', 'hard'];

function isTeam(x: unknown): x is Team {
  return typeof x === 'string' && (TEAMS as readonly string[]).includes(x);
}

function isKind(x: unknown): x is PieceKind {
  return typeof x === 'string' && (KINDS as readonly string[]).includes(x);
}

function validPiece(x: unknown): x is Piece {
  if (!x || typeof x !== 'object') return false;
  const p = x as Record<string, unknown>;
  if (!isTeam(p.team) || !isKind(p.kind)) return false;
  if (p.crossed !== undefined && typeof p.crossed !== 'boolean') return false;
  return true;
}

/** 存档结构校验：版本、模式、拓扑、棋盘规模、轮转与历史长度必须自洽 */
export function parseSavedGame(raw: string, mode: GameMode, topo: Topology): LoadedGame | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const save = data as Record<string, unknown>;
  if (save.version !== SAVE_VERSION) return null;
  if (save.mode !== mode) return null;
  if (save.topology !== topo.name) return null;

  const s = save.state;
  if (!s || typeof s !== 'object') return null;
  const st = s as Record<string, unknown>;
  if (st.mode !== mode || st.topology !== topo.name) return null;
  if (!Array.isArray(st.cells) || st.cells.length !== topo.nodes.length) return null;
  if (!st.cells.every((c) => c === null || validPiece(c))) return null;
  if (!isTeam(st.turn)) return null;
  if (!Array.isArray(st.order) || st.order.length === 0 || !st.order.every(isTeam)) return null;
  if (st.status !== 'playing' && st.status !== 'over') return null;
  if (!Array.isArray(st.history) || !Array.isArray(st.positions)) return null;
  if (st.positions.length !== st.history.length + 1) return null;
  if (!Array.isArray(st.eliminations) || !Array.isArray(st.captured)) return null;
  if (!st.captured.every((p) => validPiece(p))) return null;
  if (typeof st.ply !== 'number' || typeof st.quiet !== 'number') return null;
  if (st.winner !== null && !isTeam(st.winner)) return null;
  if (st.endReason !== null && typeof st.endReason !== 'string') return null;

  const aiLevel =
    typeof save.aiLevel === 'string' && AI_LEVELS.includes(save.aiLevel)
      ? (save.aiLevel as SavedAiLevel)
      : null;
  return { state: st as unknown as GameState, aiLevel };
}

export function serializeSavedGame(state: GameState, aiLevel: SavedAiLevel | null): string {
  return JSON.stringify({
    version: SAVE_VERSION,
    mode: state.mode,
    topology: state.topology,
    aiLevel,
    state,
  });
}

export function writeSavedGame(
  storage: StorageLike | null | undefined,
  state: GameState,
  aiLevel: SavedAiLevel | null,
): void {
  if (!storage) return;
  try {
    storage.setItem(SAVE_KEY, serializeSavedGame(state, aiLevel));
  } catch {
    /* 隐私模式 / 配额满：静默失败，不阻断对局 */
  }
}

export function loadSavedGame(
  storage: StorageLike | null | undefined,
  mode: GameMode,
  topo: Topology,
): LoadedGame | null {
  if (!storage) return null;
  let raw: string | null = null;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  return parseSavedGame(raw, mode, topo);
}

export function clearSavedGame(storage: StorageLike | null | undefined): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    /* 忽略 */
  }
}
