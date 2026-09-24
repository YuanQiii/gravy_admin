## Context

判定标准经盲测修正（"数量上限让位于逐条判定"，见 `reports/blindtest-regen-diff-20260924.md` 发现 2 与技能 `brownfield.md` 实证）。16 条规则原文已逐条过表（proposal.md），唯一缺口来自技能扫描器发现 + 人工核实：`@gvray/*` 共享不经 `package.json` 声明。

## Goals / Non-Goals

**Goals:** 判定落盘（报告 + 变更记录）；补 1 条共享解析规则；`docs:check` 全绿。

**Non-Goals:** 不删减、不下沉任何现有规则；不动"未机器强制"标注的位置（规格钉在根文件）；不给判定表建语料篇（判定是审计输出，落 `reports/`）。

## Decisions

1. **新规则并入 L49（tsconfig alias 条）而非独立成条**：两者同主题（跨包共享的解析与方向），拆开会造成"一个家两处"；L49 原文 +2 句。
2. **`skip_specs: true`**：新增规则不触及规格钉住的措辞（"未机器强制"标注位置、行数红线、语料结构均不受影响）。
3. **判定表落两处**：`reports/` 审计报告（完整版，gitignored）+ 本变更 proposal（归档后随 openspec 历史留存）。

## Risks / Trade-offs

- 规则增至 17 条后根文件 171 行——距 200 行红线尚有余量；下次增长按 ADR 0017 同款取舍处理。
- "Controller/Service 分层""错误英文"两条按"灾难性"标准属弱判定，保留理由是 1 行成本 + 每编码任务必读；若未来要收紧根文件，它们是第一候选——已在此记录，避免重新论证。
