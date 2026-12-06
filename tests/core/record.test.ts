import { describe, expect, it } from 'vitest';
import { positionKey } from '../../src/core/hash';
import {
  buildRecord,
  parseRecord,
  recordToJson,
  replayMoves,
  replayRecord,
} from '../../src/core/record';
import { createInitialState } from '../../src/core/state';
import type { GameState, Piece, PieceKind, Team } from '../../src/core/types';
import { playMove } from '../../src/rules/session';
import { classicTopology } from '../../src/topology/classic';
import { threeTopology, threeWingAt } from '../../src/topology/three';

const cid = (file: number, rank: number): number => rank * 9 + file;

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

describe('F-05 棋谱导出与回放', () => {
  it('经典局：导出后从初始局面回放到相同棋盘', () => {
    let state = createInitialState('classic', classicTopology);
    state = playMove(state, classicTopology, cid(0, 3), cid(0, 4));
    state = playMove(state, classicTopology, cid(0, 6), cid(0, 5));
    state = playMove(state, classicTopology, cid(2, 3), cid(2, 4));
    state = playMove(state, classicTopology, cid(2, 6), cid(2, 5));

    const record = buildRecord(state);
    expect(record.moves).toHaveLength(4);
    expect(record.moves[0]!.text).toBeTruthy();

    const replayed = replayRecord(record, classicTopology);
    expect(replayed.cells).toEqual(state.cells);
    expect(replayed.turn).toBe(state.turn);
    expect(replayed.ply).toBe(state.ply);
    expect(replayed.positions).toEqual(state.positions);
    expect(replayed.status).toBe(state.status);
  });

  it('三人局：导出后回放得到相同棋盘与轮转', () => {
    let state = createInitialState('three', threeTopology);
    state = playMove(state, threeTopology, threeWingAt(0, 4, 3), threeWingAt(0, 4, 4));
    state = playMove(state, threeTopology, threeWingAt(1, 4, 3), threeWingAt(1, 4, 4));
    state = playMove(state, threeTopology, threeWingAt(2, 4, 3), threeWingAt(2, 4, 4));

    const record = buildRecord(state);
    const replayed = replayRecord(record, threeTopology);
    expect(replayed.cells).toEqual(state.cells);
    expect(replayed.order).toEqual(state.order);
    expect(replayed.turn).toBe(state.turn);
    expect(replayed.eliminations).toEqual(state.eliminations);
  });

  it('棋谱不携带悔棋快照（导出体积可控）', () => {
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
    expect(after.eliminations).toHaveLength(1);
    const json = recordToJson(buildRecord(after));
    expect(json).not.toContain('snapshot');
    expect(json).not.toContain('"cells"');
  });

  it('回放带收编的走法会重建 eliminate 事件（S-19）', () => {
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
    expect(after.eliminations).toHaveLength(1);

    const replayed = replayMoves(start, buildRecord(after).moves, threeTopology);
    expect(replayed.cells).toEqual(after.cells);
    expect(replayed.order).toEqual(after.order);
    expect(replayed.eliminations).toEqual(after.eliminations);
  });

  it('解析拒绝损坏/不匹配的棋谱', () => {
    const state = createInitialState('classic', classicTopology);
    const good = buildRecord(state);
    expect(parseRecord('{oops', classicTopology)).toBeNull();
    expect(parseRecord(recordToJson({ ...good, version: 2 as never }), classicTopology)).toBeNull();
    expect(parseRecord(recordToJson(good), threeTopology)).toBeNull();

    const bad = buildRecord(state);
    bad.moves.push({ from: 0, to: 999, piece: { team: 'red', kind: 'pawn' }, captured: null });
    expect(parseRecord(recordToJson(bad), classicTopology)).toBeNull();
  });

  it('回放非法手会抛错', () => {
    const state = createInitialState('classic', classicTopology);
    const record = buildRecord(state);
    record.moves.push({ from: 0, to: 80, piece: { team: 'red', kind: 'chariot' }, captured: null });
    expect(() => replayRecord(record, classicTopology)).toThrow(/无法回放/);
  });
});
