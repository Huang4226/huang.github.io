# 逐鹿 · 象棋

一个纯前端的象棋小游戏：首页两个模式入口 —— **经典双人**（标准 9×10 中国象棋）与 **三人逐鹿**（三翼棋盘 135 交点 + 渡口过河 + 杀将收编）。

设计规格见 [docs/设计文档.md](docs/设计文档.md)，验收条目见 [docs/验收标准.md](docs/验收标准.md)。

---

## 最近更新（2026-12-09）

- **终局观战**：吃掉最后一家的将后不再收编/清子，棋盘保持原样；结果弹窗新增「查看棋盘」，HUD「结果」可随时恢复。
- **交互修正**：认输先弹「确定认输吗？」确认层，取消不结束对局；去掉走子/灭国的中央提示（之前会遮挡棋盘），只保留非法落点、被将军、导出等交互提示；去掉常驻的"最近一手"高亮；修复对手下拉选项白底白字。
- **三人 AI 体验**：电脑每走一手间隔约 1 s，靠落子动画与侧栏棋谱观看，不再弹中央提示；易档搜索深度 1→2（三档 2/3/4 层），避免一着把将送给下家。
- **三人 AI 上线**：paranoid 搜索（把另外两家视为联盟），三人局可选「黑+白由电脑、玩家执红」，三档难度。
- **补齐 P1 缺口**：刷新恢复对局（M2-06）、棋谱 JSON 导出与回放（F-05 / M2-04）、三人局认输（S-12）、悔棋跨收编（S-13）、T-03/T-07 直接断言。
- 自动化 **11 个文件 / 155 条**全绿，无头 Edge e2e **28/28**；设计文档 v2.8 / 验收标准 v1.9。

---

## 快速开始

```bash
pnpm install        # 首次
pnpm dev            # 开发服务器（默认 http://127.0.0.1:5173）
pnpm build          # 产物输出到 dist/（纯静态，可直接托管）
pnpm build:single   # 再产出一份 dist-single/index.html（单文件，双击即玩）
pnpm preview        # 预览构建产物
pnpm test           # 单元测试（拓扑 / 规则 / 收编 / AI / 记谱）
pnpm typecheck      # tsc --noEmit
pnpm ai:bench       # AI 对随机走子的胜率基准
```

端到端冒烟（无头 Edge 真实点击，需要先 build 并起静态服务）：

```bash
pnpm build
npx serve dist -l 5188       # 或任意静态服务器
pnpm e2e                     # 28 项交互断言 + 截图到 debug/
```

> 本项目在 `pnpm-workspace.yaml` 里设置了 `nodeLinker: hoisted`。原因是本机 pnpm 默认创建的
> junction 链接在 Windows 上无法被 Node 的 ESM 解析器 realpath，导致 vitest/vite 找不到自己的
> 依赖（`Cannot find package 'std-env'`）。改用扁平 node_modules 后一切正常，代价只是依赖树不再严格隔离。

---

## 目录结构

```
├─ index.html
├─ picture/                 原始素材（21 枚棋子贴图 + 2 张棋盘图），只读引用
├─ src/
│  ├─ core/                 类型、对局状态、悔棋、存档、棋谱导出/回放
│  ├─ topology/             棋盘拓扑：几何常量、经典 9×10、射线/跳跃表
│  ├─ ui/                   首页、对局页、Canvas 渲染器、素材加载
│  └─ styles/
├─ tests/                   Vitest：拓扑断言 + 状态机断言
├─ scripts/
│  ├─ export-topology.ts    导出交点/线段为 JSON，用于离线标定核对
│  ├─ calib-three.py        三人地图标定①：泛洪找 96 个格子中心并排出行列
│  ├─ refine-three.py       三人地图标定②：逐点吸附出 135 个交点 → three-coords.ts
│  ├─ overlay-three.py      三人地图标定③：把交点叠回底图核对
│  ├─ shot.mjs              无头 Edge 截图/查错
│  └─ e2e-smoke.mjs         CDP 驱动的真实点击冒烟
└─ docs/                    设计文档与验收标准
```

---

## 当前进度

| 阶段 | 内容 | 状态 |
|---|---|---|
| M0 | 脚手架、首页双模式入口、素材管线、hash 路由 | ✅ 完成 |
| M1 | 经典棋盘渲染、选中/落子、悔棋、重开 | ✅ 完成 |
| M2 | 规则引擎：七兵种走法、将军/将死/困毙、长将、60 回合判和 | ✅ 完成 |
| M3 | 双人 AI：negamax + alpha-beta + 迭代加深，三档难度 | ✅ 完成 |
| M4 | 三人棋盘拓扑（三翼 135 交点 + 渡口过河）与跨区走法 | ✅ 完成 |
| M5 | 三人回合/收编/淘汰/终局 + 三家 UI + 中央 toast | ✅ 完成 |
| M6 | 中文记谱、落子动画、音效、单文件构建 | ✅ 完成 |
| 二期 | 三人 AI（paranoid 搜索，黑/白可交给电脑） | ✅ 完成 |

**已知缺口**：功能性缺口已清零。剩余为人工/性能验收：F-02 首屏耗时、F-03 动画流畅度、F-04 音效听感、F-06 三浏览器兼容、F-08 三人 AI 不自残、M1-07 窄屏布局、NFR 指标测量（见 `docs/验收标准.md` 第 8、12 节）。

### 已验证项

| 验收条目 | 结果 | 证据 |
|---|---|---|
| M0-01 `pnpm build` 成功 | ✅ | `dist/` 合计 **1.04 MB**（其中 `三人地图.png` 597 kB）；JS 48 kB（gzip 18 kB）、CSS 8.6 kB |
| M0-03/04/05 首页两入口 + hash 路由 | ✅ | `debug/e2e-home.png` |
| M1-01 拓扑节点 90 / 射线共线等距 / 行列点数 | ✅ | `tests/topology/classic.test.ts`（17 条） |
| M1-02 棋盘与底图对齐（误差 ≤ 2 px） | ✅ | `debug/overlay.png` |
| 三人棋盘交点与底图对齐（误差 ≈ 1 px） | ✅ | 逐点标定 → `src/topology/three-coords.ts`；核对图 `debug/overlay-snapped.png` |
| M1-03 开局布局正确 | ✅ | 单测 + `debug/classic.png` |
| 落子 / 回合交替 / 不能吃己方子 / 悔棋 | ✅ | `tests/core/state.test.ts` + CDP 断言 |
| M2 兵种走法 22 条 + 终局 7 条 | ✅ | `tests/rules/moves.test.ts`（35 条） |
| M2 非法走法被 UI 拒绝、合法走法生效 | ✅ | `pnpm e2e`：红车越不过自家兵；马走日成功 |
| M2 认输 → 确认 → 终局遮罩 | ✅ | `debug/e2e-result.png` |
| AI-01 对随机走子胜率 ≥ 80% | ✅ **95.0%**（19 胜 1 负 / 20 局） | `pnpm ai:bench`（单步均 19 ms，最慢 111 ms） |
| AI-02 白吃一车必吃 / 一步杀必杀 | ✅ | `tests/ai/search.test.ts` |
| AI-05 每步必合法 | ✅ | 30 手随机对局断言 |
| T-01/T-02 三人拓扑 135 交点、渡口连通、中心小三角 | ✅ | `tests/topology/three.test.ts`（10 条） |
| T-04 任意两交点不重合 | ✅ | 同上（最短间距 > 35 px） |
| T-03 三翼 120° 旋转同构 | ✅ | 平均残差 < 1.5 px（个别标定点 ≤ 8 px）；`tests/topology/three.test.ts` |
| T-07 三翼九宫中心对称 | ✅ | 三翼九宫中心到盘心距离差 < 1 px；同上 |
| X-01…X-24 跨区走法（车马炮兵相士、过河与马腿） | ✅ | `tests/rules/three.test.ts`（X 用例 24 条；本文件含照面/应将共 30 条） |
| B-01…B-05 隔河照面 | ✅ | `tests/rules/three.test.ts`（5 条）：中线清空即照面、有子挡住不算、帅仍走不出九宫、三家互见、开局中兵挡住 |
| X-09…X-12 河道不断线（车炮直接过河、渡口马斜日） | ✅ | `tests/rules/three.test.ts`（4 条）+ `debug/viz.png` |
| X-13…X-15 马的路线（一落点一条腿、顶点可落脚、无自环；跳法对称） | ✅ | `tests/rules/three.test.ts`（3 条）+ `tests/topology/three.test.ts`「马的跳法必须对称」+ `debug/viz-horse.png` |
| 兵的河道/深入/掉头规则（三人局） | ✅ | X-16…X-24：河道边可横走/续过桥/深入；深入后不可回退；所在翼将死后才能掉头转战第三翼 |
| S-01…S-09 / S-12 / S-13 / S-17…S-20 收编 / 淘汰 / 计分 / 认输 / 悔棋 | ✅ | `tests/rules/convert.test.ts`（18 条） |
| 渡口顶点马被中线牵制时会说明原因 | ✅ | 选中却无落点时 toast「这子暂时走不动（被牵制或有子挡着）」；中线有子挡着时恢复 12 个落点（实测） |
| 三人局真实点击落子 | ✅ | `debug/e2e-three-selected.png`、`debug/e2e-three-moved.png` |
| 人机对局电脑自动应招 | ✅ | `debug/e2e-ai.png`（手数 1 → 2） |
| 三人 AI（paranoid） | ✅ | `tests/ai/paranoid.test.ts`（5 条：易档深度、三档合法、免费吃子、自我对弈）+ e2e「三人局黑/白电脑连续应招」 |
| M2-06 刷新恢复对局 | ✅ | `tests/core/persist.test.ts`（5 条）+ e2e「刷新后恢复对局」 |
| F-05 / M2-04 棋谱导出与回放 | ✅ | `tests/core/record.test.ts`（6 条：导出→解析→回放同局面、含收编回放）+ e2e「导出棋谱有提示」 |
| 中央 toast（3 秒自动消失） | ✅ | `src/ui/toast.ts` + `docs/设计文档.md` 10.4 |
| 终局查看棋盘 / 恢复结果 | ✅ | 结果弹窗「查看棋盘」+ HUD「结果」；e2e 2 条 |
| 中文记谱（炮八平五 / 卒5进1 / 前炮进二） | ✅ | `tests/core/notation.test.ts`（11 条）+ e2e 断言"马八进七" |
| 落子动画（180ms easeOutCubic） | ✅ | `BoardView.beginAnim`；e2e 截图逐帧可复现 |
| 音效（WebAudio 合成，无音频文件） | ✅ | `src/ui/sound.ts`：走子/吃子/将军/终局四种，可开关并记忆 |
| 单文件构建（双击即玩） | ✅ | `pnpm build:single` → `dist-single/index.html` **1.44 MB**（1,405 KiB，23 张图全内联）；已用 `file://` 无头浏览器验证（`debug/single-file-classic.png`） |
| 自动化总量 | ✅ | 11 个测试文件 **155 条**全绿 + e2e **28/28**（2026-12-09 复跑） |

---

## 素材与版权

- `picture/双人地图.png`、`picture/*.png` 棋子贴图：项目自带素材，直接引用。
- `picture/地图.jpg`（昵图网付费素材，带水印）**已删除**，从未参与构建。
- 棋子贴图为 46×46。双人局按格距（≈50.1 px）的 0.92× 绘制；三人局格距疏密不均（38–116 px），统一取 `gap = 57 px` 的 0.74× 绘制，整体缩放上限 1.2×。

> 三方棋盘的 `picture/三人地图.png` 来源请自行确认授权；若不希望公开，可把 `picture/` 换成自绘版本（`src/topology/three.ts` 里已预留矢量渲染分支）。

---

## 开源协议

本项目采用 [MIT License](LICENSE)，Copyright (c) 2026 Huang4226。

仓库：<https://github.com/Huang4226/huang.github.io>

