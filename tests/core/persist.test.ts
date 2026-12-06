import { describe, expect, it } from 'vitest';
import { positionKey } from '../../src/core/hash';
import {
  clearSavedGame,
  loadSavedGame,
  parseSavedGame,
  SAVE_KEY,
  serializeSavedGame,
  writeSavedGame,
  type StorageLike,
} from '../../src/core/persist';
import { createInitialState, undoMove } from '../../src/core/state';
import type { GameState, Piece, PieceKind, Team } from '../../src/core/types';
import { playMove } from '../../src/rules/session';
import { classicTopology } from '../../src/topology/classic';
import { threeTopology, threeWingAt } from '../../src/topology/three';

class MemStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

type Spec = [node: number, team: Team, kind: PieceKind, crossed?: boolean];

function board(specs: Spec[], turn: Team): GameState {
  const base = createInitialState('three', threeTopology);
  const cells: (Piece | null)[] = base.cells.map(() => null);
  for (const [node, team, kind, crossed] of specs) {
    cells[node] = crossed === undefined ? { team, kind } : { team, kind, crossed };
  }
  return {
    ...base,
    cells,
    turn,
    history: [],
    captured: [],
    ply: 0,
    quiet: 0,
    positions: [positionKey({ cells, turn })],
    eliminations: [],
    status: 'playing',
    winner: null,
    endReason: null,
  };
}

describe('M2-06 对局存档', () => {
  it('经典局：写入后能原样读回（含 AI 难度）', () => {
    const state = createInitialState('classic', classicTopology);
    const storage = new MemStorage();
    writeSavedGame(storage, state, 'normal');
    const loaded = loadSavedGame(storage, 'classic', classicTopology);
    expect(loaded).not.toBeNull();
    expect(loaded!.state).toEqual(state);
    expect(loaded!.aiLevel).toBe('normal');
  });

  it('三人局：收编后存档保留快照，读回仍能跨收编悔棋', () => {
    const start = board(
      [
        [threeWingAt(0, 4, 0), 'red', 'general'],
        [threeWingAt(1, 4, 0), 'black', 'general'],
        [threeWingAt(1, 4, 1), 'red', 'chariot'],
        [threeWingAt(2, 3, 0), 'white', 'general'],
      ],
      'red',
    );
    const after = playMove(start, threeTopology, threeWingAt(1, 4, 1), threeWingAt(1, 4, 0));
    expect(after.order).toEqual(['red', 'white']);

    const storage = new MemStorage();
    writeSavedGame(storage, after, null);
    const loaded = loadSavedGame(storage, 'three', threeTopology);
    expect(loaded).not.toBeNull();
    expect(loaded!.state.eliminations).toHaveLength(1);

    const undone = undoMove(loaded!.state);
    expect(undone.cells).toEqual(start.cells);
    expect(undone.order).toEqual(['red', 'black', 'white']);
    expect(undone.eliminations).toEqual([]);
  });

  it('拒绝模式/拓扑/棋盘规模不匹配的存档', () => {
    const state = createInitialState('classic', classicTopology);
    const raw = serializeSavedGame(state, null);

    expect(parseSavedGame(raw, 'three', classicTopology)).toBeNull();
    expect(parseSavedGame(raw, 'classic', threeTopology)).toBeNull();

    const data = JSON.parse(raw) as Record<string, unknown>;
    data.version = 99;
    expect(parseSavedGame(JSON.stringify(data), 'classic', classicTopology)).toBeNull();

    const badCells = JSON.parse(raw) as { state: { cells: unknown[] } };
    badCells.state.cells = [];
    expect(parseSavedGame(JSON.stringify(badCells), 'classic', classicTopology)).toBeNull();
  });

  it('拒绝损坏的 JSON，且存储异常不抛出', () => {
    expect(parseSavedGame('{not json', 'classic', classicTopology)).toBeNull();
    const throwing: StorageLike = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('denied');
      },
      removeItem() {
        throw new Error('denied');
      },
    };
    expect(loadSavedGame(throwing, 'classic', classicTopology)).toBeNull();
    expect(() => writeSavedGame(throwing, createInitialState('classic', classicTopology), null)).not.toThrow();
    expect(() => clearSavedGame(throwing)).not.toThrow();
  });

  it('clearSavedGame 删除存档', () => {
    const storage = new MemStorage();
    const state = createInitialState('classic', classicTopology);
    writeSavedGame(storage, state, null);
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
    clearSavedGame(storage);
    expect(storage.getItem(SAVE_KEY)).toBeNull();
  });
});
