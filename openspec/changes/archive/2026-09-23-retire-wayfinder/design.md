## Context

见 `proposal.md`。设计层面的约束有三条：

- `validate --strict` 要求 `## MODIFIED Requirements` 承载原 Requirement 的**全部** Scenario（漏一个即报 "MODIFIED omits scenario(s)"）。本次的 Requirement 有 **3 个** Scenario，全部保留。
- openspec 的 delta 机制只按 **Requirement** 匹配，不覆盖 `## Purpose`；本次不动 Purpose。
- 本变更的"决策"主体在 ADR 0019（退役一个机制属架构/流程决策）；openspec 变更只负责它触及的那一条规格。两者的分工是"为什么"记 ADR、"契约怎么变"记规格。

## Goals / Non-Goals

**Goals:**

- 让 `docs:check` 的扫描范围与仓库实际目录一致——`wayfinder/` 删除后，规格里不再要求检查一个不存在的目录。
- 让"退役 wayfinder"的决策、依据与遗产去向有唯一可查的家（ADR 0019），而不是散在一张即将被删掉的 map 里。

**Non-Goals:**

- 不动任何业务代码、DTO、schema、迁移或运行时行为。
- 不顺手改 `docs/experience/`、`docs/adr/` 其他条目的既有内容。
- **不把 T03/T04 的未决问题"搬进"本变更的规格**（理由见决策 3）。

## Decisions

### 决策 1：用 `MODIFIED`，不是 `REMOVED` + `ADDED`

本仓既有惯例"用 `REMOVED + ADDED` 换名"针对的是**前提已不可达**的场景（错误主张只能靠换名淘汰）。本次不同：Requirement 的身份（`文档自检的覆盖范围与检查项`）没有变，3 个 Scenario 全部依然成立，错的只是覆盖清单里多了一个已删除的目录——换名会让 3 个场景在归档时被"删除又新增"，制造无意义的 diff，并让 `spec.md` 的历史失去连续性。

### 决策 2：delta 由脚本从主规格整块提取，不手抄

沿用本仓既有做法（见 `align-inquiry-status-enumeration` 决策 2）：从主规格取 Requirement 块 → **断言**「覆盖清单末尾的 wayfinder 项」这一片段在块内**恰好命中 1 次** → 单点替换 → 写入 delta。

实测：块 **19 行 / 3 个 Scenario**，锚点命中 **1 次**，且本次写入的 delta 与脚本产物 **逐字一致**（已 diff 校验）。脚本带断言，命中数不为 1 即报错退出，不会静默产生半截 delta。

### 决策 3：T03/T04 的实质内容不搬进本变更

"退役一个机制"与"决定它留下的问题怎么答"是两件事。逐个核对代码后的结论是：**四个 ticket 中三个的实质内容早已由代码落地**（T01 前提已过期；T03 三问均可在 `apps/mall/src/modules/customer-activity/` 与服务/控制器注释中读到答案；T04 四问中三问已落地）。唯一真开口是 mall 的 `touchSessionByJti` 三选一未定（接线 / 降级为仅统计 / 删除死代码）——那是**业务决策**，不属于"退役 wayfinder"这一变更的范围。

把它写成规格会凭空造出一条无人拍板的 SHALL，而 artifacts 指令明确禁止"invent a requirement just to satisfy validation"。故该项登记进 `AGENTS.md` 的「已知缺陷与待确认」，与本变更解耦。

### 决策 4：先改规格与扫描范围，再删目录

次序为：变更 delta → 主规格 → `check-docs.mjs` → workflow paths → 文档引用 → **最后**删目录。理由：任何一个中间态都不应该让 `docs:check` 扫到一个不存在的目录。先摘除依赖、再移除实体，次序本身没有代价。

### 决策 5：ADR 0019 不随目录删除而失去它的"禁止重开项"

map 的 `Out of scope` 里有两条本不该消失的 scoping 决定：① **无状态 access token / 状态化会话（Q5 已否决）**——5m TTL + RT 撤销已阻断续期，改状态化会动核心鉴权路径，属独立高风险 effort；② 非 mall 端修复不在该专题范围。这些是"某方案已被否决"的记录，价值恰恰在于**劝阻重新提出**。故随目录删除前先迁入 ADR 0019 的「禁止重开项」小节。同理，map 的 `Notes` 里"禁止重开：Q5 无状态 AT 语义不在本地图推翻"一并接收。

## Risks / Trade-offs

- **[删除后"未决问题"失去统一入口]** → 代价已显式写进 ADR 0019 的「后果」段：今后 T03 类问题只能靠 grep 代码，而不是读一张地图。接受的依据是 T03 已经证明——地图上的问题列表本身就滞后于代码。
- **[workflow 的 `paths` 若漏改，docs-check 将永不再触发]** → 本次把 2 处 `'wayfinder/**'` 一并移除，并在 `tasks.md` 留一条验证项（`grep -c "wayfinder" .github/workflows/` = 0）。
- **[纯机制/文档变更，无业务回归测试可跑]** → 门禁为 `docs:check` + `openspec validate --strict`（变更级）+ `openspec validate --specs`（全量）+ 四个 workspace typecheck。`check-docs.mjs` 是 `.mjs`，不参与 typecheck，其正确性由 `docs:check` 自身覆盖。
- **[本变更与 `docs/adr/0017` 的既有表述冲突]** → 0017 决策 3 把 `wayfinder/` 登记为 6 处知识载体之一；本次是其**减项**，需在 ADR 0019 的「关联」中显式指向 0017，避免后来者以为 0017 失效。

## Migration Plan

不涉及代码、数据与部署。归档后核对「主规格 = delta」即可，方法见 `tasks.md` 的 2.1。
