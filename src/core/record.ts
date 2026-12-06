import type { GameMode, GameState, Piece, Team } from './types';
import { createInitialState } from './state';
import { playMove } from '../rules/session';
import type { Topology } from '../topology/types';

/** 棋谱文件格式（设计文档 12 章 / 验收 F-05） */
export interface RecordMove {
  from: number;
  to: number;
  piece: Piece;
  captured: Piece | null;
  text?: string;
  gaveCheck?: boolean;
}

export interface GameRecord {
  version: 1;
  mode: GameMode;
  topology: string;
  moves: RecordMove[];
  result: {
    winner: Team | null;
    endReason: string | null;
  };
}

export function buildRecord(state: GameState): GameRecord {
  return {
    version: 1,
    mode: state.mode,
    topology: state.topology,
    moves: state.history.map((m) => ({
      from: m.from,
      to: m.to,
      piece: m.piece,
      captured: m.captured,
      ...(m.text === undefined ? {} : { text: m.text }),
      ...(m.gaveCheck === undefined ? {} : { gaveCheck: m.gaveCheck }),
    })),
    result: { winner: state.winner, endReason: state.endReason },
  };
}

export function recordToJson(record: GameRecord, pretty = true): string {
  return JSON.stringify(record, null, pretty ? 2 : 0);
}

function isMove(x: unknown, nodeCount: number): x is RecordMove {
  if (!x || typeof x !== 'object') return false;
  const m = x as Record<string, unknown>;
  return (
    Number.isInteger(m.from) &&
    Number.isInteger(m.to) &&
    (m.from as number) >= 0 &&
    (m.to as number) >= 0 &&
    (m.from as number) < nodeCount &&
    (m.to as number) < nodeCount
  );
}

/** 解析并校验棋谱；返回 null 表示格式不可用 */
export function parseRecord(raw: string, topo: Topology): GameRecord | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const rec = data as Record<string, unknown>;
  if (rec.version !== 1) return null;
  if (rec.mode !== 'classic' && rec.mode !== 'three') return null;
  if (rec.topology !== topo.name) return null;
  if (rec.mode !== (topo.name === 'three' ? 'three' : 'classic')) return null;
  if (!Array.isArray(rec.moves) || !rec.moves.every((m) => isMove(m, topo.nodes.length))) {
    return null;
  }
  const result = rec.result;
  if (!result || typeof result !== 'object') return null;
  const r = result as Record<string, unknown>;
  if (r.winner !== null && r.winner !== 'red' && r.winner !== 'black' && r.winner !== 'white') {
    return null;
  }
  if (r.endReason !== null && typeof r.endReason !== 'string') return null;

  return {
    version: 1,
    mode: rec.mode,
    topology: rec.topology as string,
    moves: rec.moves as RecordMove[],
    result: { winner: r.winner as Team | null, endReason: r.endReason as string | null },
  };
}

/** 从给定局面重放一串走法；任何一手非法都会抛错 */
export function replayMoves(
  initial: GameState,
  moves: readonly RecordMove[],
  topo: Topology,
): GameState {
  let state = initial;
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i]!;
    try {
      state = playMove(state, topo, m.from, m.to);
    } catch (err) {
      throw new Error(`第 ${i + 1} 手无法回放：${(err as Error).message}`);
    }
  }
  return state;
}

/** 从初始局面重放整局；任何一手非法都会抛错 */
export function replayRecord(record: GameRecord, topo: Topology): GameState {
  if (record.topology !== topo.name) {
    throw new Error(`棋谱拓扑 ${record.topology} 与棋盘 ${topo.name} 不匹配`);
  }
  return replayMoves(createInitialState(record.mode, topo), record.moves, topo);
}
