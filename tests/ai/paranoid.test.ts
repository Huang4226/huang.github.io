import { describe, expect, it } from 'vitest';
import { positionKey } from '../../src/core/hash';
import { createInitialState } from '../../src/core/state';
import type { GameState, Piece, PieceKind, Team } from '../../src/core/types';
import { chooseMove, THREE_LEVELS } from '../../src/ai';
import { legalMovesFrom } from '../../src/rules/check';
import { playMove } from '../../src/rules/session';
import { threeTopology, threeWingAt } from '../../src/topology/three';

const topo = threeTopology;

type Spec = [node: number, team: Team, kind: PieceKind, crossed?: boolean];

function board(specs: Spec[], turn: Team): GameState {
  const base = createInitialState('three', topo);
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

const isLegal = (state: GameState, from: number, to: number): boolean =>
  legalMovesFrom(state, topo, from).includes(to);

describe('三人 AI · paranoid', () => {
  it('易档至少看一层应手（不会把将白送）', () => {
    expect(THREE_LEVELS.easy.maxDepth).toBeGreaterThanOrEqual(2);
  });

  it('易/中两档都能给出合法招', () => {
    const state = createInitialState('three', topo);
    for (const level of ['easy', 'normal'] as const) {
      const result = chooseMove(state, topo, level);
      expect(result.move).not.toBeNull();
      expect(isLegal(state, result.move!.from, result.move!.to)).toBe(true);
    }
  });

  it('难档在 4 秒内给出合法招', () => {
    const state = createInitialState('three', topo);
    const t0 = performance.now();
    const result = chooseMove(state, topo, 'hard');
    const ms = performance.now() - t0;
    expect(result.move).not.toBeNull();
    expect(isLegal(state, result.move!.from, result.move!.to)).toBe(true);
    expect(ms).toBeLessThan(4000);
  });

  it('会白吃一车（无补偿的免费吃子）', () => {
    const state = board(
      [
        [threeWingAt(0, 4, 0), 'red', 'general'],
        [threeWingAt(0, 4, 1), 'red', 'chariot'],
        [threeWingAt(0, 4, 2), 'black', 'chariot'],
        [threeWingAt(1, 4, 0), 'black', 'general'],
        [threeWingAt(2, 3, 0), 'white', 'general'],
      ],
      'red',
    );
    const result = chooseMove(state, topo, 'normal');
    expect(result.move).toEqual({ from: threeWingAt(0, 4, 1), to: threeWingAt(0, 4, 2) });
  });

  it('自我对弈 6 手，每手都合法', () => {
    let state = createInitialState('three', topo);
    for (let i = 0; i < 6 && state.status === 'playing'; i++) {
      const result = chooseMove(state, topo, 'easy');
      if (!result.move) break;
      expect(isLegal(state, result.move.from, result.move.to)).toBe(true);
      state = playMove(state, topo, result.move.from, result.move.to);
    }
    expect(state.history.length).toBeGreaterThan(0);
  });
});
