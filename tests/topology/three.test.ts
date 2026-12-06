import { describe, expect, it } from 'vitest';
import { threeBridges, threeTopology, threeWingAt } from '../../src/topology/three';

const topo = threeTopology;

describe('三人拓扑（三人地图）', () => {
  it('135 个交点：三翼各 45（9 列 × 5 行）', () => {
    expect(topo.nodes).toHaveLength(135);
    for (let s = 0; s < 3; s++) {
      expect(topo.nodes.filter((n) => n.wing === s)).toHaveLength(45);
    }
    for (let s = 0; s < 3; s++) {
      for (let r = 0; r < 5; r++) {
        for (let f = 0; f < 9; f++) {
          expect(threeWingAt(s, f, r)).toBeTypeOf('number');
        }
      }
    }
  });

  it('三个河道顶点两两相连（倒三角）', () => {
    const apexes = [0, 1, 2].map((s) => threeWingAt(s, 4, 4));
    for (const apex of apexes) {
      const partners = threeBridges.get(apex) ?? [];
      const others = partners.filter((p) => !apexes.includes(p));
      expect(others).toHaveLength(0);
      // 每个顶点至少连到另外两个顶点中的两个方向
      expect(partners.length).toBeGreaterThanOrEqual(2);
    }
    expect(new Set(apexes).size).toBe(3);
  });

  it('每条河沿点都至少有一条过河桥', () => {
    for (let s = 0; s < 3; s++) {
      for (let f = 0; f < 9; f++) {
        const id = threeWingAt(s, f, 4);
        expect(threeBridges.get(id)?.length ?? 0).toBeGreaterThan(0);
      }
    }
  });

  it('九宫各 9 点，位于翼内 file 3–5 × rank 0–2', () => {
    for (const team of ['red', 'black', 'white'] as const) {
      const palace = topo.palace(team);
      expect(palace.size).toBe(9);
      for (const id of palace) {
        const n = topo.nodes[id]!;
        expect(n.rank).toBeLessThanOrEqual(2);
        expect(n.file).toBeGreaterThanOrEqual(3);
        expect(n.file).toBeLessThanOrEqual(5);
      }
    }
  });

  it('开局 48 子，每翼 16 子，摆法与双人一致', () => {
    expect(topo.startLayout).toHaveLength(48);
    for (const team of ['red', 'black', 'white'] as const) {
      const own = topo.startLayout.filter((p) => p.piece.team === team);
      expect(own).toHaveLength(16);
      const wing = team === 'red' ? 0 : team === 'black' ? 1 : 2;
      const at = (f: number, r: number): string | undefined =>
        own.find((p) => p.node === threeWingAt(wing, f, r))?.piece.kind;
      expect(at(4, 0)).toBe('general');
      expect(at(0, 0)).toBe('chariot');
      expect(at(1, 2)).toBe('cannon');
      expect(at(4, 3)).toBe('pawn');
      expect(own.filter((p) => p.piece.kind === 'pawn')).toHaveLength(5);
    }
  });

  it('三个河道顶点聚成中心的小倒三角', () => {
    const apexes = [0, 1, 2].map((s) => topo.nodes[threeWingAt(s, 4, 4)]!);
    const cx = apexes.reduce((a, n) => a + n.x, 0) / 3;
    const cy = apexes.reduce((a, n) => a + n.y, 0) / 3;
    // 三角形中心 ≈ 棋盘中心（511, 511）
    expect(Math.hypot(cx - 511, cy - 511)).toBeLessThan(30);
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        const d = Math.hypot(apexes[i]!.x - apexes[j]!.x, apexes[i]!.y - apexes[j]!.y);
        expect(d).toBeGreaterThan(40);
        expect(d).toBeLessThan(90);
      }
    }
  });

  it('T-03 三翼 120° 旋转同构：平均残差 < 1.5 px', () => {
    const cx = 511;
    const cy = 511;
    const rotate = (x: number, y: number): [number, number] => {
      const t = (-120 * Math.PI) / 180;
      const dx = x - cx;
      const dy = y - cy;
      return [cx + dx * Math.cos(t) - dy * Math.sin(t), cy + dx * Math.sin(t) + dy * Math.cos(t)];
    };
    let total = 0;
    let count = 0;
    let max = 0;
    for (let s = 0; s < 3; s++) {
      const target = topo.nodes.filter((n) => n.wing === (s + 1) % 3);
      for (let f = 0; f < 9; f++) {
        for (let r = 0; r < 5; r++) {
          const n = topo.nodes[threeWingAt(s, f, r)]!;
          const [x, y] = rotate(n.x, n.y);
          let best = Infinity;
          for (const t of target) {
            const d = Math.hypot(t.x - x, t.y - y);
            if (d < best) best = d;
          }
          total += best;
          count++;
          if (best > max) max = best;
        }
      }
    }
    // 平均残差（手绘底图逐点标定，个别离群点放宽到 8 px）
    expect(total / count).toBeLessThan(1.5);
    expect(max).toBeLessThan(8);
  });

  it('T-07 三翼九宫中心到盘心的距离相等（差 < 1 px）', () => {
    const dists = (['red', 'black', 'white'] as const).map((team) => {
      const nodes = [...topo.palace(team)].map((id) => topo.nodes[id]!);
      const x = nodes.reduce((a, n) => a + n.x, 0) / nodes.length;
      const y = nodes.reduce((a, n) => a + n.y, 0) / nodes.length;
      return Math.hypot(x - 511, y - 511);
    });
    const spread = Math.max(...dists) - Math.min(...dists);
    expect(spread).toBeLessThan(1);
  });

  it('马的跳法必须对称：能跳过去就能跳回来', () => {
    const set = (id: number): Set<number> =>
      new Set((topo.jumps.get(id) ?? []).filter((j) => j.kind === 'horse').map((j) => j.target));
    const bad: string[] = [];
    for (let a = 0; a < topo.nodes.length; a++) {
      for (const b of set(a)) {
        if (!set(b).has(a)) bad.push(`${a}->${b}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('所有交点落在底图范围内，且互不重合', () => {
    for (const n of topo.nodes) {
      expect(n.x).toBeGreaterThan(0);
      expect(n.y).toBeGreaterThan(0);
      expect(n.x).toBeLessThan(topo.boardBox.w);
      expect(n.y).toBeLessThan(topo.boardBox.h);
    }
    let min = Infinity;
    for (let i = 0; i < topo.nodes.length; i++) {
      for (let j = i + 1; j < topo.nodes.length; j++) {
        const a = topo.nodes[i]!;
        const b = topo.nodes[j]!;
        min = Math.min(min, Math.hypot(a.x - b.x, a.y - b.y));
      }
    }
    expect(min).toBeGreaterThan(35);
  });
});
