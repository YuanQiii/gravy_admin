## Context

见 `proposal.md`。设计层面的约束只有两个：

- `validate --strict` 要求 `## MODIFIED Requirements` 承载原 Requirement 的**全部** Scenario（漏一个即报 "MODIFIED omits scenario(s)"）——本仓此前在这条上踩过坑，所以才有了「纠正文档里的错误主张用 `REMOVED + ADDED`」的既有惯例。
- openspec 的 delta 机制只按 **Requirement** 匹配，不覆盖 `## Purpose`；其 artifacts 指令明确要求改动 Purpose 时**直接编辑主规格**。

## Goals / Non-Goals

**Goals:**

- 让「询价单创建」Requirement 的 `status` 常量值与 `INQUIRY_STATUS`、与同文件「客户提交与取消权限边界」Requirement 一致。
- 让 Purpose 不再暗示状态只有四态。

**Non-Goals:**

- 不动任何代码、DTO、状态机矩阵或 `openapi/` 产物（它们早已是正确的 5 态）。
- 不借机重写「询价单创建」Requirement 的其他内容（例如地址快照与 `totalAmount` 派生条款）——它们与本次无关。

## Decisions

### 决策 1：用 `MODIFIED`，而不是 `REMOVED` + `ADDED`

既有的「用 `REMOVED + ADDED`」惯例针对的是**前提已不可达**的场景（错误主张只能靠换名淘汰）。本次不同：Requirement 的身份（`询价单创建`）没有变，11 个 Scenario 全部依然成立，错的只是一个枚举列表——换名会让 11 个场景在归档时被"删除又新增"，制造无意义的 diff，并让 `spec.md` 的历史失去连续性。

### 决策 2：delta 由脚本从主规格整块提取，不手抄

该 Requirement 有 66 行 / 11 个 Scenario，手抄的转写误差风险高于收益。做法是：从主规格取块 → 断言锚点 `常量值：draft/submitted/quoted/expired` 在块内**恰好命中 1 次** → 单点替换 → 写入 delta。脚本带断言，命中数不为 1 即报错退出，不会静默产生半截 delta。

### 决策 3：Purpose 直接改主规格并在 tasks 中留痕

既然 delta 机制不覆盖 Purpose，就按 artifacts 指令直接编辑，并在本变更的 `tasks.md` 里如实记录该动作发生在 delta 之外——避免后来者以为是 delta 带过去的。

## Risks / Trade-offs

- **[直接编辑主规格的 Purpose 可能被认为绕过了流水线]** → 这是工具自身指令要求的路径，且在 `tasks.md` 里显式留痕；`validate --specs` 仍会校验主规格整体合法。
- **[纯文本修正，无行为变更，因此没有回归测试可跑]** → 门禁改为 `openspec validate --strict`（变更级）+ `validate --specs`（全量），并对照 `INQUIRY_STATUS` 的取值人工核对枚举完整。

## Migration Plan

不涉及代码、数据与部署。归档后核对「主规格 = delta」与 Purpose 的实际文本即可。
